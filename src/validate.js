import {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
  CONTEXT_MENU_SCOPES,
} from './constants.js';
import { isValidPluginId, isValidTrackId } from './uri.js';

const CAPABILITY_SET = new Set(CAPABILITIES);
const QUALITY_SET = new Set(AUDIO_QUALITIES);
const FIELD_TYPE_SET = new Set(CONFIG_FIELD_TYPES);
const MENU_SCOPE_SET = new Set(CONTEXT_MENU_SCOPES);
const SAFE_SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,63}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const HOST_PATTERN_RE = /^(\*|\*\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|[a-z0-9-]+(?:\.[a-z0-9-]+)*)$/i;

function isValidIpv4Literal(raw) {
  const parts = raw.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return false;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return false;
  }
  return true;
}

function isValidIpv6Literal(raw) {
  if (!raw || !raw.includes(':') || raw.includes('%') || raw.includes('/')) return false;
  const doubleColonParts = raw.split('::');
  if (doubleColonParts.length > 2) return false;

  const countSide = (side) => {
    if (!side) return 0;
    const tokens = side.split(':');
    let count = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1 || !isValidIpv4Literal(tok)) return -1;
        count += 2;
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(tok)) return -1;
        count += 1;
      }
    }
    return count;
  };

  const left = countSide(doubleColonParts[0]);
  if (left < 0) return false;
  if (doubleColonParts.length === 1) return left === 8;
  const right = countSide(doubleColonParts[1]);
  if (right < 0) return false;
  return left + right < 8;
}

function normalizeNetworkHostPattern(pattern) {
  if (typeof pattern !== 'string') return null;
  const trimmed = pattern.trim().toLowerCase();
  if (!trimmed) return null;
  if (HOST_PATTERN_RE.test(trimmed)) return trimmed;

  const hasLeadingBracket = trimmed.startsWith('[');
  const hasTrailingBracket = trimmed.endsWith(']');
  if (hasLeadingBracket !== hasTrailingBracket) return null;
  const candidate = hasLeadingBracket ? trimmed.slice(1, -1) : trimmed;
  if (isValidIpv6Literal(candidate)) return candidate;
  return null;
}

function normalizeEntityId(rawId) {
  if (typeof rawId === 'string') return rawId.trim();
  if (typeof rawId === 'number' && Number.isFinite(rawId)) return String(rawId);
  return '';
}

function trimString(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeOptionalString(val, maxLen = 500) {
  if (typeof val !== 'string') return null;
  const s = val.trim().slice(0, maxLen);
  return s.length > 0 ? s : null;
}

function sanitizeHttpUrl(val, maxLen = 2048) {
  if (typeof val !== 'string') return null;
  const s = val.trim().slice(0, maxLen);
  if (!s) return null;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {}
  return null;
}

function sanitizeHeaders(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 32) break;
    if (typeof k !== 'string' || typeof v !== 'string') continue;
    const key = k.trim();
    if (!key || key.length > 128 || /[\r\n]/.test(key) || /[\r\n]/.test(v)) continue;
    out[key] = v.slice(0, 4096);
    count++;
  }
  return count > 0 ? out : undefined;
}

function sanitizeExtra(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 24) break;
    if (typeof k !== 'string' || !k || k.length > 64) continue;
    if (v === null || typeof v === 'boolean' || typeof v === 'number') {
      if (typeof v === 'number' && !Number.isFinite(v)) continue;
      out[k] = v;
      count++;
    } else if (typeof v === 'string') {
      out[k] = v.slice(0, 1024);
      count++;
    }
  }
  return count > 0 ? out : undefined;
}

export function validateConfigSchema(rawSchema) {
  const errors = [];
  if (rawSchema === undefined) return { valid: true, errors, value: [] };
  if (!Array.isArray(rawSchema)) {
    return { valid: false, errors: ['configSchema must be an array'], value: [] };
  }

  const seenKeys = new Set();
  const normalized = [];
  for (let i = 0; i < rawSchema.length; i++) {
    const field = rawSchema[i];
    if (!field || typeof field !== 'object' || Array.isArray(field)) {
      errors.push(`configSchema[${i}] must be an object`);
      continue;
    }
    const key = trimString(field.key, 64);
    if (!key || !/^[a-zA-Z0-9_.-]+$/.test(key)) {
      errors.push(`configSchema[${i}].key is invalid`);
      continue;
    }
    if (seenKeys.has(key)) {
      errors.push(`Duplicate configSchema key: ${key}`);
      continue;
    }
    seenKeys.add(key);

    if (!FIELD_TYPE_SET.has(field.type)) {
      errors.push(`configSchema[${i}].type must be one of: ${CONFIG_FIELD_TYPES.join(', ')}`);
      continue;
    }
    const label = trimString(field.label, 120);
    if (!label) {
      errors.push(`configSchema[${i}].label is required`);
      continue;
    }

    const entry = {
      key,
      type: field.type,
      label,
      description: sanitizeOptionalString(field.description, 400) || undefined,
      placeholder: sanitizeOptionalString(field.placeholder, 200) || undefined,
      required: field.required === true,
      secret: field.secret === true || field.type === 'password',
    };

    if (field.type === 'select') {
      if (!Array.isArray(field.options) || field.options.length === 0) {
        errors.push(`configSchema[${i}].options must be a non-empty array for select`);
        continue;
      }
      entry.options = field.options
        .filter((o) => o && typeof o === 'object' && typeof o.value === 'string')
        .map((o) => ({
          value: o.value.slice(0, 128),
          label: trimString(o.label || o.value, 120),
        }));
      if (entry.options.length === 0) {
        errors.push(`configSchema[${i}].options has no valid options`);
        continue;
      }
    }

    if (field.default !== undefined) entry.default = field.default;
    if (field.type === 'number') {
      if (Number.isFinite(field.min)) entry.min = field.min;
      if (Number.isFinite(field.max)) entry.max = field.max;
      if (Number.isFinite(field.step)) entry.step = field.step;
    }
    normalized.push(entry);
  }

  return { valid: errors.length === 0, errors, value: normalized };
}

export function validateManifest(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Manifest must be a JSON object'], value: null };
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!isValidPluginId(id)) {
    errors.push('id must match /^[a-z0-9][a-z0-9-]{1,62}$/');
  }

  const name = trimString(raw.name, 80);
  if (!name) errors.push('name is required');

  const version = typeof raw.version === 'string' ? raw.version.trim() : '';
  if (!SEMVER_RE.test(version)) {
    errors.push('version must be valid semver (e.g. 1.0.0)');
  }

  if (raw.apiVersion !== API_VERSION) {
    errors.push(`apiVersion must be ${API_VERSION}`);
  }

  const entry = typeof raw.entry === 'string' ? raw.entry.trim() : '';
  const entrySegments = entry.replace(/\\/g, '/').split('/');
  if (
    !entry ||
    entry.includes('\0') ||
    entry.startsWith('/') ||
    entry.startsWith('\\') ||
    /^[a-zA-Z]:/.test(entry) ||
    entrySegments.some((seg) => seg === '..')
  ) {
    errors.push('entry must be a safe relative path (e.g. ./index.js)');
  }

  if (!Array.isArray(raw.capabilities) || raw.capabilities.length === 0) {
    errors.push('capabilities must be a non-empty array');
  }
  const capabilities = [];
  if (Array.isArray(raw.capabilities)) {
    for (const cap of raw.capabilities) {
      if (!CAPABILITY_SET.has(cap)) {
        errors.push(`Unknown capability: ${String(cap)}`);
      } else if (!capabilities.includes(cap)) {
        capabilities.push(cap);
      }
    }
  }

  if (
    raw.permissions !== undefined &&
    (!raw.permissions || typeof raw.permissions !== 'object' || Array.isArray(raw.permissions))
  ) {
    errors.push('permissions must be an object');
  }
  const rawPerm =
    raw.permissions && typeof raw.permissions === 'object' && !Array.isArray(raw.permissions)
      ? raw.permissions
      : {};
  const network = [];
  if (rawPerm.network !== undefined) {
    if (!Array.isArray(rawPerm.network)) {
      errors.push('permissions.network must be an array of host patterns');
    } else {
      for (const pattern of rawPerm.network) {
        const clean = normalizeNetworkHostPattern(pattern);
        if (!clean) {
          errors.push(`Invalid network host pattern: ${String(pattern)}`);
        } else if (!network.includes(clean)) {
          network.push(clean);
        }
      }
    }
  }

  const configCheck = validateConfigSchema(raw.configSchema);
  if (!configCheck.valid) errors.push(...configCheck.errors);

  let contributions;
  if (raw.contributions !== undefined) {
    if (!raw.contributions || typeof raw.contributions !== 'object' || Array.isArray(raw.contributions)) {
      errors.push('contributions must be an object');
    } else {
      const normalizedContrib = {};
      if (raw.contributions.eqPresets !== undefined) {
        if (!Array.isArray(raw.contributions.eqPresets)) {
          errors.push('contributions.eqPresets must be an array');
        } else {
          const eqPresets = [];
          const seenEq = new Set();
          for (let i = 0; i < raw.contributions.eqPresets.length && eqPresets.length < 32; i++) {
            const p = validateEqPreset(raw.contributions.eqPresets[i]);
            if (!p) {
              errors.push(`contributions.eqPresets[${i}] is invalid`);
            } else if (!seenEq.has(p.id)) {
              seenEq.add(p.id);
              eqPresets.push(p);
            }
          }
          if (eqPresets.length > 0) normalizedContrib.eqPresets = eqPresets;
        }
      }
      if (raw.contributions.commands !== undefined) {
        if (!Array.isArray(raw.contributions.commands)) {
          errors.push('contributions.commands must be an array');
        } else {
          const commands = [];
          const seenCmd = new Set();
          for (let i = 0; i < raw.contributions.commands.length && commands.length < 24; i++) {
            const c = validateCommand(raw.contributions.commands[i]);
            if (!c) {
              errors.push(`contributions.commands[${i}] is invalid`);
            } else if (!seenCmd.has(c.id)) {
              seenCmd.add(c.id);
              commands.push(c);
            }
          }
          if (commands.length > 0) normalizedContrib.commands = commands;
        }
      }
      if (raw.contributions.contextMenu !== undefined) {
        if (!Array.isArray(raw.contributions.contextMenu)) {
          errors.push('contributions.contextMenu must be an array');
        } else {
          const contextMenu = [];
          const seenMenu = new Set();
          for (let i = 0; i < raw.contributions.contextMenu.length && contextMenu.length < 24; i++) {
            const item = validateContextMenuItem(raw.contributions.contextMenu[i]);
            if (!item) {
              errors.push(`contributions.contextMenu[${i}] is invalid`);
            } else if (!seenMenu.has(item.id)) {
              seenMenu.add(item.id);
              contextMenu.push(item);
            }
          }
          if (contextMenu.length > 0) normalizedContrib.contextMenu = contextMenu;
        }
      }
      if (Object.keys(normalizedContrib).length > 0) {
        contributions = normalizedContrib;
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, value: null };
  }

  const manifestValue = {
    id,
    name,
    version,
    apiVersion: API_VERSION,
    description: trimString(raw.description, 400),
    author: trimString(raw.author, 100),
    homepage: sanitizeHttpUrl(raw.homepage) || undefined,
    entry,
    capabilities,
    permissions: {
      network,
      allowLocalNetwork: rawPerm.allowLocalNetwork === true,
      allowInsecureHttp: rawPerm.allowInsecureHttp === true,
      secrets: rawPerm.secrets === true,
      playerRead: rawPerm.playerRead === true,
      playerControl: rawPerm.playerControl === true,
      queueWrite: rawPerm.queueWrite === true,
      libraryRead: rawPerm.libraryRead === true,
      playlistsRead: rawPerm.playlistsRead === true,
      playlistsWrite: rawPerm.playlistsWrite === true,
      ui: rawPerm.ui === true,
      files: rawPerm.files === true,
    },
    configSchema: configCheck.value,
  };
  if (contributions) manifestValue.contributions = contributions;

  return {
    valid: true,
    errors: [],
    value: manifestValue,
  };
}

export function validateTrack(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = normalizeEntityId(raw.id);
  if (!isValidTrackId(id)) return null;
  const title = trimString(raw.title, 500);
  if (!title) return null;

  const qualities = Array.isArray(raw.qualities)
    ? raw.qualities.filter((q) => QUALITY_SET.has(q))
    : undefined;

  return {
    id,
    title,
    artist: trimString(raw.artist, 500) || 'Unknown',
    album: sanitizeOptionalString(raw.album, 500),
    duration:
      Number.isFinite(raw.duration) && raw.duration >= 0 ? Math.round(raw.duration) : null,
    trackNo: Number.isInteger(raw.trackNo) && raw.trackNo > 0 ? raw.trackNo : null,
    discNo: Number.isInteger(raw.discNo) && raw.discNo > 0 ? raw.discNo : null,
    year: Number.isInteger(raw.year) && raw.year > 1900 && raw.year < 2200 ? raw.year : null,
    artworkUrl: sanitizeHttpUrl(raw.artworkUrl),
    qualities: qualities && qualities.length > 0 ? [...new Set(qualities)] : undefined,
    extra: sanitizeExtra(raw.extra),
  };
}

export function validateAlbum(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = normalizeEntityId(raw.id);
  if (!isValidTrackId(id)) return null;
  const title = trimString(raw.title, 500);
  if (!title) return null;
  return {
    id,
    title,
    artist: trimString(raw.artist, 500) || 'Unknown',
    year: Number.isInteger(raw.year) && raw.year > 1900 && raw.year < 2200 ? raw.year : null,
    artworkUrl: sanitizeHttpUrl(raw.artworkUrl),
    trackCount: Number.isInteger(raw.trackCount) && raw.trackCount >= 0 ? raw.trackCount : null,
    description: sanitizeOptionalString(raw.description, 2000),
  };
}

export function validatePlaylist(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = normalizeEntityId(raw.id);
  if (!isValidTrackId(id)) return null;
  const title = trimString(raw.title, 500);
  if (!title) return null;
  return {
    id,
    title,
    creator: sanitizeOptionalString(raw.creator, 200),
    artworkUrl: sanitizeHttpUrl(raw.artworkUrl),
    trackCount: Number.isInteger(raw.trackCount) && raw.trackCount >= 0 ? raw.trackCount : null,
    description: sanitizeOptionalString(raw.description, 2000),
  };
}

export function validateStreamSource(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const url = sanitizeHttpUrl(raw.url, 4096);
  if (!url) return null;

  return {
    url,
    headers: sanitizeHeaders(raw.headers),
    mimeType: sanitizeOptionalString(raw.mimeType, 128) || undefined,
    quality: QUALITY_SET.has(raw.quality) ? raw.quality : undefined,
    bitrate: Number.isFinite(raw.bitrate) && raw.bitrate > 0 ? Math.round(raw.bitrate) : undefined,
    sampleRate:
      Number.isFinite(raw.sampleRate) && raw.sampleRate > 0 ? Math.round(raw.sampleRate) : undefined,
    bitsPerSample:
      Number.isInteger(raw.bitsPerSample) && raw.bitsPerSample > 0 ? raw.bitsPerSample : undefined,
    codec: sanitizeOptionalString(raw.codec, 64) || undefined,
    expiresAt:
      Number.isFinite(raw.expiresAt) && raw.expiresAt > 0 ? Math.round(raw.expiresAt) : undefined,
  };
}

export function validateCoverSource(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const url = sanitizeHttpUrl(raw);
    return url ? { url } : null;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const url = sanitizeHttpUrl(raw.url);
  if (!url) return null;
  return {
    url,
    headers: sanitizeHeaders(raw.headers),
  };
}

export function validateLyricsPayload(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed ? { lrc: trimmed } : null;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;

  const lrc = typeof raw.lrc === 'string' && raw.lrc.trim() ? raw.lrc : undefined;
  const tlyric = typeof raw.tlyric === 'string' && raw.tlyric.trim() ? raw.tlyric : undefined;
  const romalrc = typeof raw.romalrc === 'string' && raw.romalrc.trim() ? raw.romalrc : undefined;

  let lines;
  if (Array.isArray(raw.lines) && raw.lines.length > 0) {
    lines = raw.lines
      .filter((l) => l && typeof l === 'object' && Number.isFinite(l.time))
      .map((l) => {
        const entry = {
          time: Math.max(0, Math.round(l.time)),
          text: typeof l.text === 'string' ? l.text : '',
        };
        if (typeof l.translation === 'string' && l.translation.trim()) {
          entry.translation = l.translation;
        }
        if (Array.isArray(l.words) && l.words.length > 0) {
          const words = l.words
            .filter(
              (w) =>
                w &&
                typeof w === 'object' &&
                Number.isFinite(w.time) &&
                Number.isFinite(w.endTime) &&
                typeof w.text === 'string'
            )
            .map((w) => {
              const safeTime = Math.max(0, Math.round(w.time));
              return {
                time: safeTime,
                endTime: Math.max(safeTime, Math.round(w.endTime)),
                text: w.text,
              };
            });
          if (words.length > 0) entry.words = words;
        }
        return entry;
      });
    if (lines.length === 0) lines = undefined;
  }

  if (!lrc && !tlyric && !romalrc && !lines) return null;
  return { lrc, tlyric, romalrc, lines };
}

export function validateBrowseSection(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = trimString(raw.id, 128);
  const title = trimString(raw.title, 120);
  if (!id || !title) return null;
  if (!['tracks', 'albums', 'playlists'].includes(raw.kind) || !Array.isArray(raw.items)) {
    return null;
  }
  const validator =
    raw.kind === 'tracks'
      ? validateTrack
      : raw.kind === 'albums'
        ? validateAlbum
        : validatePlaylist;
  const items = raw.items.map(validator).filter(Boolean);
  return { id, title, kind: raw.kind, items };
}

export function validateAuthAccount(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { loggedIn: false };
  }
  return {
    loggedIn: raw.loggedIn === true,
    displayName: sanitizeOptionalString(raw.displayName, 120) || undefined,
    avatarUrl: sanitizeHttpUrl(raw.avatarUrl) || undefined,
    badge: sanitizeOptionalString(raw.badge, 40) || undefined,
  };
}

export function validateContextMenuItem(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = trimString(raw.id, 64);
  const label = trimString(raw.label, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !label) return null;
  const when = MENU_SCOPE_SET.has(raw.when) ? raw.when : 'all';
  return {
    id,
    label,
    when,
    danger: raw.danger === true,
  };
}

export function validateDrawerSection(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = trimString(raw.id, 64);
  const title = trimString(raw.title, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !title || !Array.isArray(raw.items)) return null;
  const items = [];
  const seen = new Set();
  for (const item of raw.items) {
    if (items.length >= 100) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const itemId = trimString(item.id, 128);
    const itemTitle = trimString(item.title, 120);
    if (!itemId || !itemTitle || seen.has(itemId)) continue;
    seen.add(itemId);
    const normalized = { id: itemId, title: itemTitle };
    const subtitle = sanitizeOptionalString(item.subtitle, 120);
    if (subtitle) normalized.subtitle = subtitle;
    const badge = sanitizeOptionalString(item.badge, 24);
    if (badge) normalized.badge = badge;
    if (item.active === true) normalized.active = true;
    items.push(normalized);
  }
  return {
    id,
    title,
    collapsible: raw.collapsible !== false,
    items,
  };
}

export function validateCommand(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = trimString(raw.id, 64);
  const label = trimString(raw.label, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !label) return null;
  const description = sanitizeOptionalString(raw.description, 200) || undefined;
  return { id, label, ...(description ? { description } : {}) };
}

export function validateDetailPanel(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const title = trimString(raw.title, 160);
  if (!title || !Array.isArray(raw.blocks)) return null;
  const subtitle = sanitizeOptionalString(raw.subtitle, 240) || undefined;

  const blocks = [];
  for (const b of raw.blocks) {
    if (blocks.length >= 100) break;
    if (!b || typeof b !== 'object' || Array.isArray(b)) continue;
    const heading = sanitizeOptionalString(b.heading, 120) || undefined;
    if (b.type === 'text') {
      const text = trimString(b.text, 4000);
      if (!text) continue;
      blocks.push({ type: 'text', ...(heading ? { heading } : {}), text });
    } else if (b.type === 'kv' && Array.isArray(b.items)) {
      const items = [];
      for (const pair of b.items) {
        if (items.length >= 40) break;
        if (!pair || typeof pair !== 'object' || Array.isArray(pair)) continue;
        const key = trimString(pair.key, 80);
        const value = trimString(pair.value, 500);
        if (key && value) items.push({ key, value });
      }
      if (items.length > 0) blocks.push({ type: 'kv', ...(heading ? { heading } : {}), items });
    } else if (b.type === 'list' && Array.isArray(b.items)) {
      const items = [];
      for (const entry of b.items) {
        if (items.length >= 100) break;
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const itemTitle = trimString(entry.title, 200);
        if (!itemTitle) continue;
        const norm = { title: itemTitle };
        const sub = sanitizeOptionalString(entry.subtitle, 240);
        if (sub) norm.subtitle = sub;
        const body = sanitizeOptionalString(entry.body, 2000);
        if (body) norm.body = body;
        const meta = sanitizeOptionalString(entry.meta, 120);
        if (meta) norm.meta = meta;
        const actionId = trimString(entry.actionId, 64);
        if (actionId && SAFE_SLUG_RE.test(actionId)) {
          norm.actionId = actionId;
          const payload = sanitizeOptionalString(entry.actionPayload, 256);
          if (payload) norm.actionPayload = payload;
        }
        items.push(norm);
      }
      if (items.length > 0) blocks.push({ type: 'list', ...(heading ? { heading } : {}), items });
    } else if (b.type === 'tracks' && Array.isArray(b.tracks)) {
      const tracks = b.tracks.slice(0, 200).map(validateTrack).filter(Boolean);
      if (tracks.length > 0) {
        blocks.push({ type: 'tracks', ...(heading ? { heading } : {}), tracks });
      }
    }
  }

  let actions;
  if (Array.isArray(raw.actions)) {
    const validActions = [];
    const seen = new Set();
    for (const act of raw.actions) {
      if (validActions.length >= 6) break;
      if (!act || typeof act !== 'object' || Array.isArray(act)) continue;
      const id = trimString(act.id, 64);
      const label = trimString(act.label, 40);
      if (!id || !SAFE_SLUG_RE.test(id) || !label || seen.has(id)) continue;
      seen.add(id);
      validActions.push({ id, label, primary: act.primary === true });
    }
    if (validActions.length > 0) actions = validActions;
  }

  return {
    title,
    ...(subtitle ? { subtitle } : {}),
    blocks,
    ...(actions ? { actions } : {}),
  };
}

export function validateEqPreset(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = trimString(raw.id, 64);
  const name = trimString(raw.name, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !name) return null;
  if (!Array.isArray(raw.gains) || raw.gains.length !== 10) return null;
  const gains = [];
  for (const g of raw.gains) {
    if (typeof g !== 'number' || !Number.isFinite(g)) return null;
    const clamped = Math.min(12, Math.max(-12, g));
    const stepped = Math.round(clamped * 2) / 2;
    gains.push(stepped === 0 ? 0 : stepped);
  }
  return { id, name, gains };
}
