import {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
} from './constants.js';
import { isValidPluginId, isValidTrackId } from './uri.js';

const CAPABILITY_SET = new Set(CAPABILITIES);
const QUALITY_SET = new Set(AUDIO_QUALITIES);
const FIELD_TYPE_SET = new Set(CONFIG_FIELD_TYPES);
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const HOST_PATTERN_RE = /^(\*|\*\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|[a-z0-9-]+(?:\.[a-z0-9-]+)*)$/i;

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
  if (
    !entry ||
    entry.includes('..') ||
    entry.startsWith('/') ||
    entry.startsWith('\\') ||
    /^[a-zA-Z]:/.test(entry)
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

  const rawPerm = raw.permissions && typeof raw.permissions === 'object' ? raw.permissions : {};
  const network = [];
  if (rawPerm.network !== undefined) {
    if (!Array.isArray(rawPerm.network)) {
      errors.push('permissions.network must be an array of host patterns');
    } else {
      for (const pattern of rawPerm.network) {
        if (typeof pattern !== 'string' || !HOST_PATTERN_RE.test(pattern.trim())) {
          errors.push(`Invalid network host pattern: ${String(pattern)}`);
        } else {
          const clean = pattern.trim().toLowerCase();
          if (!network.includes(clean)) network.push(clean);
        }
      }
    }
  }

  const configCheck = validateConfigSchema(raw.configSchema);
  if (!configCheck.valid) errors.push(...configCheck.errors);

  if (errors.length > 0) {
    return { valid: false, errors, value: null };
  }

  return {
    valid: true,
    errors: [],
    value: {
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
        secrets: rawPerm.secrets === true,
      },
      configSchema: configCheck.value,
    },
  };
}

export function validateTrack(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : String(raw.id ?? '').trim();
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
  const id = typeof raw.id === 'string' ? raw.id.trim() : String(raw.id ?? '').trim();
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
  const id = typeof raw.id === 'string' ? raw.id.trim() : String(raw.id ?? '').trim();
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
      Number.isFinite(raw.expiresAt) && raw.expiresAt > Date.now() ? raw.expiresAt : undefined,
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
            .map((w) => ({
              time: Math.max(0, Math.round(w.time)),
              endTime: Math.max(Math.round(w.time), Math.round(w.endTime)),
              text: w.text,
            }));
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
