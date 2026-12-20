import {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
  CONTEXT_MENU_SCOPES,
  type AudioQuality,
  type ConfigFieldType,
  type ContextMenuScope,
  type PluginCapability,
} from './constants.js';
import { isValidPluginId, isValidTrackId } from './uri.js';

export interface ConfigSelectOption {
  value: string;
  label: string;
}

export interface ConfigFieldSchema {
  key: string;
  type: ConfigFieldType;
  label: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  secret?: boolean;
  default?: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: ConfigSelectOption[];
}

export interface PluginPermissions {
  /** Allowed host patterns, e.g. ['music.163.com', '*.music.126.net'] or ['*']. */
  network?: string[];
  /** Explicit opt-in to access localhost / LAN hosts (e.g. Navidrome / Subsonic). Also permits http://. */
  allowLocalNetwork?: boolean;
  /** Explicit opt-in to allow plaintext http:// requests on public hosts (defaults to HTTPS-only). */
  allowInsecureHttp?: boolean;
  /** Whether the plugin uses OS-encrypted secret storage (ctx.secrets). */
  secrets?: boolean;
  /** Read current playback state and play queue (ctx.player.getState, ctx.queue.get). */
  playerRead?: boolean;
  /** Control playback (play, pause, toggle, next, prev, seek, volume, playMode). */
  playerControl?: boolean;
  /** Mutate play queue (playTracks, playTrack, insertNext, append, remove, clear). */
  queueWrite?: boolean;
  /** Read local library songs and playback statistics (ctx.library.*). */
  libraryRead?: boolean;
  /** Read Dreamisle user playlists (ctx.playlists.list). */
  playlistsRead?: boolean;
  /** Create, rename, delete, or modify Dreamisle user playlists (ctx.playlists.*). */
  playlistsWrite?: boolean;
  /** Register declarative UI contributions and show toasts or detail modals (ctx.ui.*). */
  ui?: boolean;
  /** Sandboxed file read/write inside the plugin's private files directory (ctx.files.*). */
  files?: boolean;
}

export interface ContextMenuItem {
  id: string;
  label: string;
  /** Restrict menu item visibility by track origin (default: 'all'). */
  when?: ContextMenuScope;
  danger?: boolean;
}

export interface DrawerSectionItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  active?: boolean;
}

export interface DrawerSection {
  id: string;
  title: string;
  collapsible?: boolean;
  items: DrawerSectionItem[];
}

export interface PluginCommand {
  id: string;
  label: string;
  description?: string;
}

export type DetailPanelBlock =
  | { type: 'text'; heading?: string; text: string }
  | { type: 'kv'; heading?: string; items: Array<{ key: string; value: string }> }
  | {
      type: 'list';
      heading?: string;
      items: Array<{
        title: string;
        subtitle?: string;
        body?: string;
        meta?: string;
        actionId?: string;
        actionPayload?: string;
      }>;
    }
  | { type: 'tracks'; heading?: string; tracks: PluginTrack[] };

export interface PluginDetailPanel {
  title: string;
  subtitle?: string;
  blocks: DetailPanelBlock[];
  actions?: Array<{ id: string; label: string; primary?: boolean }>;
}

export interface PluginEqPreset {
  id: string;
  name: string;
  /** 10-band gain array (31Hz -> 16kHz), clamped to [-12, 12] in 0.5 dB steps. */
  gains: [number, number, number, number, number, number, number, number, number, number];
}

export interface PluginManifestContributions {
  eqPresets?: PluginEqPreset[];
  commands?: PluginCommand[];
  contextMenu?: ContextMenuItem[];
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  apiVersion: 1;
  description?: string;
  author?: string;
  homepage?: string;
  entry: string;
  capabilities: PluginCapability[];
  permissions: PluginPermissions;
  configSchema: ConfigFieldSchema[];
  contributions?: PluginManifestContributions;
}

export interface PluginTrack {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
  trackNo?: number | null;
  discNo?: number | null;
  year?: number | null;
  artworkUrl?: string | null;
  qualities?: AudioQuality[];
  extra?: Record<string, string | number | boolean | null>;
}

export interface PluginAlbum {
  id: string;
  title: string;
  artist: string;
  year?: number | null;
  artworkUrl?: string | null;
  trackCount?: number | null;
  description?: string | null;
}

export interface PluginPlaylist {
  id: string;
  title: string;
  creator?: string | null;
  artworkUrl?: string | null;
  trackCount?: number | null;
  description?: string | null;
}

export interface StreamSource {
  url: string;
  headers?: Record<string, string>;
  mimeType?: string;
  quality?: AudioQuality;
  /** Audio bitrate in bits per second (bps), e.g. 320000 or 960000. */
  bitrate?: number;
  /** Audio sample rate in Hz, e.g. 44100 or 96000. */
  sampleRate?: number;
  /** Audio bit depth, e.g. 16 or 24. */
  bitsPerSample?: number;
  codec?: string;
  expiresAt?: number;
}

export interface CoverSource {
  url: string;
  headers?: Record<string, string>;
}

export interface LyricWord {
  time: number;
  endTime: number;
  text: string;
}

export interface StructuredLyricLine {
  time: number;
  text: string;
  translation?: string;
  words?: LyricWord[];
}

export interface LyricsPayload {
  lrc?: string;
  tlyric?: string;
  romalrc?: string;
  lines?: StructuredLyricLine[];
}

export interface BrowseSection {
  id: string;
  title: string;
  kind: 'tracks' | 'albums' | 'playlists';
  items: PluginTrack[] | PluginAlbum[] | PluginPlaylist[];
}

export interface AuthAccount {
  loggedIn: boolean;
  displayName?: string;
  avatarUrl?: string;
  badge?: string;
}

const CAPABILITY_SET: ReadonlySet<string> = new Set(CAPABILITIES);
const QUALITY_SET: ReadonlySet<string> = new Set(AUDIO_QUALITIES);
const FIELD_TYPE_SET: ReadonlySet<string> = new Set(CONFIG_FIELD_TYPES);
const MENU_SCOPE_SET: ReadonlySet<string> = new Set(CONTEXT_MENU_SCOPES);
const SAFE_SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,63}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const HOST_PATTERN_RE = /^(\*|\*\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|[a-z0-9-]+(?:\.[a-z0-9-]+)*)$/i;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isCapability(val: unknown): val is PluginCapability {
  return typeof val === 'string' && CAPABILITY_SET.has(val);
}

function isAudioQuality(val: unknown): val is AudioQuality {
  return typeof val === 'string' && QUALITY_SET.has(val);
}

function isConfigFieldType(val: unknown): val is ConfigFieldType {
  return typeof val === 'string' && FIELD_TYPE_SET.has(val);
}

function isContextMenuScope(val: unknown): val is ContextMenuScope {
  return typeof val === 'string' && MENU_SCOPE_SET.has(val);
}

function isValidIpv4Literal(raw: string): boolean {
  const parts = raw.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return false;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return false;
  }
  return true;
}

function isValidIpv6Literal(raw: string): boolean {
  if (!raw || !raw.includes(':') || raw.includes('%') || raw.includes('/')) return false;
  const doubleColonParts = raw.split('::');
  if (doubleColonParts.length > 2) return false;

  const countSide = (side: string): number => {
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

function normalizeNetworkHostPattern(pattern: unknown): string | null {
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

function normalizeEntityId(rawId: unknown): string {
  if (typeof rawId === 'string') return rawId.trim();
  if (typeof rawId === 'number' && Number.isFinite(rawId)) return String(rawId);
  return '';
}

function trimString(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeOptionalString(val: unknown, maxLen = 500): string | null {
  if (typeof val !== 'string') return null;
  const s = val.trim().slice(0, maxLen);
  return s.length > 0 ? s : null;
}

function sanitizeHttpUrl(val: unknown, maxLen = 2048): string | null {
  if (typeof val !== 'string') return null;
  const s = val.trim().slice(0, maxLen);
  if (!s) return null;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {}
  return null;
}

function sanitizeHeaders(raw: unknown): Record<string, string> | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: Record<string, string> = {};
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

function sanitizeExtra(
  raw: unknown
): Record<string, string | number | boolean | null> | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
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

export function validateConfigSchema(rawSchema: unknown): {
  valid: boolean;
  errors: string[];
  value: ConfigFieldSchema[];
} {
  const errors: string[] = [];
  if (rawSchema === undefined) return { valid: true, errors, value: [] };
  if (!Array.isArray(rawSchema)) {
    return { valid: false, errors: ['configSchema must be an array'], value: [] };
  }

  const seenKeys = new Set<string>();
  const normalized: ConfigFieldSchema[] = [];
  for (let i = 0; i < rawSchema.length; i++) {
    const field = rawSchema[i];
    if (!isPlainObject(field)) {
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

    if (!isConfigFieldType(field.type)) {
      errors.push(`configSchema[${i}].type must be one of: ${CONFIG_FIELD_TYPES.join(', ')}`);
      continue;
    }
    const label = trimString(field.label, 120);
    if (!label) {
      errors.push(`configSchema[${i}].label is required`);
      continue;
    }

    const entry: ConfigFieldSchema = {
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
        .filter(
          (o): o is { value: string; label?: unknown } =>
            Boolean(o) && typeof o === 'object' && typeof (o as Record<string, unknown>).value === 'string'
        )
        .map((o) => ({
          value: o.value.slice(0, 128),
          label: trimString(o.label || o.value, 120),
        }));
      if (entry.options.length === 0) {
        errors.push(`configSchema[${i}].options has no valid options`);
        continue;
      }
    }

    if (field.default !== undefined) {
      entry.default = field.default as ConfigFieldSchema['default'];
    }
    if (field.type === 'number') {
      if (typeof field.min === 'number' && Number.isFinite(field.min)) entry.min = field.min;
      if (typeof field.max === 'number' && Number.isFinite(field.max)) entry.max = field.max;
      if (typeof field.step === 'number' && Number.isFinite(field.step)) entry.step = field.step;
    }
    normalized.push(entry);
  }

  return { valid: errors.length === 0, errors, value: normalized };
}

export function validateManifest(raw: unknown): {
  valid: boolean;
  errors: string[];
  value: PluginManifest | null;
} {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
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
  const capabilities: PluginCapability[] = [];
  if (Array.isArray(raw.capabilities)) {
    for (const cap of raw.capabilities) {
      if (!isCapability(cap)) {
        errors.push(`Unknown capability: ${String(cap)}`);
      } else if (!capabilities.includes(cap)) {
        capabilities.push(cap);
      }
    }
  }

  if (raw.permissions !== undefined && !isPlainObject(raw.permissions)) {
    errors.push('permissions must be an object');
  }
  const rawPerm: Record<string, unknown> = isPlainObject(raw.permissions) ? raw.permissions : {};
  const network: string[] = [];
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

  let contributions: PluginManifestContributions | undefined;
  if (raw.contributions !== undefined) {
    if (!isPlainObject(raw.contributions)) {
      errors.push('contributions must be an object');
    } else {
      const normalizedContrib: PluginManifestContributions = {};
      if (raw.contributions.eqPresets !== undefined) {
        if (!Array.isArray(raw.contributions.eqPresets)) {
          errors.push('contributions.eqPresets must be an array');
        } else {
          const eqPresets: PluginEqPreset[] = [];
          const seenEq = new Set<string>();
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
          const commands: PluginCommand[] = [];
          const seenCmd = new Set<string>();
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
          const contextMenu: ContextMenuItem[] = [];
          const seenMenu = new Set<string>();
          for (
            let i = 0;
            i < raw.contributions.contextMenu.length && contextMenu.length < 24;
            i++
          ) {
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

  const manifestValue: PluginManifest = {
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

export function validateTrack(raw: unknown): PluginTrack | null {
  if (!isPlainObject(raw)) return null;
  const id = normalizeEntityId(raw.id);
  if (!isValidTrackId(id)) return null;
  const title = trimString(raw.title, 500);
  if (!title) return null;

  const qualities = Array.isArray(raw.qualities)
    ? raw.qualities.filter(isAudioQuality)
    : undefined;

  return {
    id,
    title,
    artist: trimString(raw.artist, 500) || 'Unknown',
    album: sanitizeOptionalString(raw.album, 500),
    duration:
      typeof raw.duration === 'number' && Number.isFinite(raw.duration) && raw.duration >= 0
        ? Math.round(raw.duration)
        : null,
    trackNo:
      typeof raw.trackNo === 'number' && Number.isInteger(raw.trackNo) && raw.trackNo > 0
        ? raw.trackNo
        : null,
    discNo:
      typeof raw.discNo === 'number' && Number.isInteger(raw.discNo) && raw.discNo > 0
        ? raw.discNo
        : null,
    year:
      typeof raw.year === 'number' &&
      Number.isInteger(raw.year) &&
      raw.year > 1900 &&
      raw.year < 2200
        ? raw.year
        : null,
    artworkUrl: sanitizeHttpUrl(raw.artworkUrl),
    qualities: qualities && qualities.length > 0 ? [...new Set(qualities)] : undefined,
    extra: sanitizeExtra(raw.extra),
  };
}

export function validateAlbum(raw: unknown): PluginAlbum | null {
  if (!isPlainObject(raw)) return null;
  const id = normalizeEntityId(raw.id);
  if (!isValidTrackId(id)) return null;
  const title = trimString(raw.title, 500);
  if (!title) return null;
  return {
    id,
    title,
    artist: trimString(raw.artist, 500) || 'Unknown',
    year:
      typeof raw.year === 'number' &&
      Number.isInteger(raw.year) &&
      raw.year > 1900 &&
      raw.year < 2200
        ? raw.year
        : null,
    artworkUrl: sanitizeHttpUrl(raw.artworkUrl),
    trackCount:
      typeof raw.trackCount === 'number' && Number.isInteger(raw.trackCount) && raw.trackCount >= 0
        ? raw.trackCount
        : null,
    description: sanitizeOptionalString(raw.description, 2000),
  };
}

export function validatePlaylist(raw: unknown): PluginPlaylist | null {
  if (!isPlainObject(raw)) return null;
  const id = normalizeEntityId(raw.id);
  if (!isValidTrackId(id)) return null;
  const title = trimString(raw.title, 500);
  if (!title) return null;
  return {
    id,
    title,
    creator: sanitizeOptionalString(raw.creator, 200),
    artworkUrl: sanitizeHttpUrl(raw.artworkUrl),
    trackCount:
      typeof raw.trackCount === 'number' && Number.isInteger(raw.trackCount) && raw.trackCount >= 0
        ? raw.trackCount
        : null,
    description: sanitizeOptionalString(raw.description, 2000),
  };
}

export function validateStreamSource(raw: unknown): StreamSource | null {
  if (!isPlainObject(raw)) return null;
  const url = sanitizeHttpUrl(raw.url, 4096);
  if (!url) return null;

  return {
    url,
    headers: sanitizeHeaders(raw.headers),
    mimeType: sanitizeOptionalString(raw.mimeType, 128) || undefined,
    quality: isAudioQuality(raw.quality) ? raw.quality : undefined,
    bitrate:
      typeof raw.bitrate === 'number' && Number.isFinite(raw.bitrate) && raw.bitrate > 0
        ? Math.round(raw.bitrate)
        : undefined,
    sampleRate:
      typeof raw.sampleRate === 'number' && Number.isFinite(raw.sampleRate) && raw.sampleRate > 0
        ? Math.round(raw.sampleRate)
        : undefined,
    bitsPerSample:
      typeof raw.bitsPerSample === 'number' &&
      Number.isInteger(raw.bitsPerSample) &&
      raw.bitsPerSample > 0
        ? raw.bitsPerSample
        : undefined,
    codec: sanitizeOptionalString(raw.codec, 64) || undefined,
    expiresAt:
      typeof raw.expiresAt === 'number' && Number.isFinite(raw.expiresAt) && raw.expiresAt > 0
        ? Math.round(raw.expiresAt)
        : undefined,
  };
}

export function validateCoverSource(raw: unknown): CoverSource | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const url = sanitizeHttpUrl(raw);
    return url ? { url } : null;
  }
  if (!isPlainObject(raw)) return null;
  const url = sanitizeHttpUrl(raw.url);
  if (!url) return null;
  return {
    url,
    headers: sanitizeHeaders(raw.headers),
  };
}

export function validateLyricsPayload(raw: unknown): LyricsPayload | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed ? { lrc: trimmed } : null;
  }
  if (!isPlainObject(raw)) return null;

  const lrc = typeof raw.lrc === 'string' && raw.lrc.trim() ? raw.lrc : undefined;
  const tlyric = typeof raw.tlyric === 'string' && raw.tlyric.trim() ? raw.tlyric : undefined;
  const romalrc = typeof raw.romalrc === 'string' && raw.romalrc.trim() ? raw.romalrc : undefined;

  let lines: StructuredLyricLine[] | undefined;
  if (Array.isArray(raw.lines) && raw.lines.length > 0) {
    lines = raw.lines
      .filter(
        (l): l is Record<string, unknown> & { time: number } =>
          Boolean(l) &&
          typeof l === 'object' &&
          typeof (l as Record<string, unknown>).time === 'number' &&
          Number.isFinite((l as Record<string, unknown>).time)
      )
      .map((l): StructuredLyricLine => {
        const entry: StructuredLyricLine = {
          time: Math.max(0, Math.round(l.time)),
          text: typeof l.text === 'string' ? l.text : '',
        };
        if (typeof l.translation === 'string' && l.translation.trim()) {
          entry.translation = l.translation;
        }
        if (Array.isArray(l.words) && l.words.length > 0) {
          const words = l.words
            .filter(
              (w): w is { time: number; endTime: number; text: string } =>
                Boolean(w) &&
                typeof w === 'object' &&
                typeof (w as Record<string, unknown>).time === 'number' &&
                Number.isFinite((w as Record<string, unknown>).time) &&
                typeof (w as Record<string, unknown>).endTime === 'number' &&
                Number.isFinite((w as Record<string, unknown>).endTime) &&
                typeof (w as Record<string, unknown>).text === 'string'
            )
            .map((w): LyricWord => {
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

export function validateBrowseSection(raw: unknown): BrowseSection | null {
  if (!isPlainObject(raw)) return null;
  const id = trimString(raw.id, 128);
  const title = trimString(raw.title, 120);
  if (!id || !title || !Array.isArray(raw.items)) return null;
  if (raw.kind === 'tracks') {
    const items = raw.items.map(validateTrack).filter((item): item is PluginTrack => item !== null);
    return { id, title, kind: 'tracks', items };
  }
  if (raw.kind === 'albums') {
    const items = raw.items.map(validateAlbum).filter((item): item is PluginAlbum => item !== null);
    return { id, title, kind: 'albums', items };
  }
  if (raw.kind === 'playlists') {
    const items = raw.items
      .map(validatePlaylist)
      .filter((item): item is PluginPlaylist => item !== null);
    return { id, title, kind: 'playlists', items };
  }
  return null;
}

export function validateAuthAccount(raw: unknown): AuthAccount {
  if (!isPlainObject(raw)) {
    return { loggedIn: false };
  }
  return {
    loggedIn: raw.loggedIn === true,
    displayName: sanitizeOptionalString(raw.displayName, 120) || undefined,
    avatarUrl: sanitizeHttpUrl(raw.avatarUrl) || undefined,
    badge: sanitizeOptionalString(raw.badge, 40) || undefined,
  };
}

export function validateContextMenuItem(raw: unknown): ContextMenuItem | null {
  if (!isPlainObject(raw)) return null;
  const id = trimString(raw.id, 64);
  const label = trimString(raw.label, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !label) return null;
  const when: ContextMenuScope = isContextMenuScope(raw.when) ? raw.when : 'all';
  return {
    id,
    label,
    when,
    danger: raw.danger === true,
  };
}

export function validateDrawerSection(raw: unknown): DrawerSection | null {
  if (!isPlainObject(raw)) return null;
  const id = trimString(raw.id, 64);
  const title = trimString(raw.title, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !title || !Array.isArray(raw.items)) return null;
  const items: DrawerSectionItem[] = [];
  const seen = new Set<string>();
  for (const item of raw.items) {
    if (items.length >= 100) break;
    if (!isPlainObject(item)) continue;
    const itemId = trimString(item.id, 128);
    const itemTitle = trimString(item.title, 120);
    if (!itemId || !itemTitle || seen.has(itemId)) continue;
    seen.add(itemId);
    const normalized: DrawerSectionItem = { id: itemId, title: itemTitle };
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

export function validateCommand(raw: unknown): PluginCommand | null {
  if (!isPlainObject(raw)) return null;
  const id = trimString(raw.id, 64);
  const label = trimString(raw.label, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !label) return null;
  const description = sanitizeOptionalString(raw.description, 200) || undefined;
  return { id, label, ...(description ? { description } : {}) };
}

export function validateDetailPanel(raw: unknown): PluginDetailPanel | null {
  if (!isPlainObject(raw)) return null;
  const title = trimString(raw.title, 160);
  if (!title || !Array.isArray(raw.blocks)) return null;
  const subtitle = sanitizeOptionalString(raw.subtitle, 240) || undefined;

  const blocks: DetailPanelBlock[] = [];
  for (const b of raw.blocks) {
    if (blocks.length >= 100) break;
    if (!isPlainObject(b)) continue;
    const heading = sanitizeOptionalString(b.heading, 120) || undefined;
    if (b.type === 'text') {
      const text = trimString(b.text, 4000);
      if (!text) continue;
      blocks.push({ type: 'text', ...(heading ? { heading } : {}), text });
    } else if (b.type === 'kv' && Array.isArray(b.items)) {
      const items: Array<{ key: string; value: string }> = [];
      for (const pair of b.items) {
        if (items.length >= 40) break;
        if (!isPlainObject(pair)) continue;
        const key = trimString(pair.key, 80);
        const value = trimString(pair.value, 500);
        if (key && value) items.push({ key, value });
      }
      if (items.length > 0) blocks.push({ type: 'kv', ...(heading ? { heading } : {}), items });
    } else if (b.type === 'list' && Array.isArray(b.items)) {
      type ListItem = Extract<DetailPanelBlock, { type: 'list' }>['items'][number];
      const items: ListItem[] = [];
      for (const entry of b.items) {
        if (items.length >= 100) break;
        if (!isPlainObject(entry)) continue;
        const itemTitle = trimString(entry.title, 200);
        if (!itemTitle) continue;
        const norm: ListItem = { title: itemTitle };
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
      const tracks = b.tracks
        .slice(0, 200)
        .map(validateTrack)
        .filter((track): track is PluginTrack => track !== null);
      if (tracks.length > 0) {
        blocks.push({ type: 'tracks', ...(heading ? { heading } : {}), tracks });
      }
    }
  }

  let actions: Array<{ id: string; label: string; primary?: boolean }> | undefined;
  if (Array.isArray(raw.actions)) {
    const validActions: Array<{ id: string; label: string; primary?: boolean }> = [];
    const seen = new Set<string>();
    for (const act of raw.actions) {
      if (validActions.length >= 6) break;
      if (!isPlainObject(act)) continue;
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

export function validateEqPreset(raw: unknown): PluginEqPreset | null {
  if (!isPlainObject(raw)) return null;
  const id = trimString(raw.id, 64);
  const name = trimString(raw.name, 60);
  if (!id || !SAFE_SLUG_RE.test(id) || !name) return null;
  if (!Array.isArray(raw.gains) || raw.gains.length !== 10) return null;
  const gains: number[] = [];
  for (const g of raw.gains) {
    if (typeof g !== 'number' || !Number.isFinite(g)) return null;
    const clamped = Math.min(12, Math.max(-12, g));
    const stepped = Math.round(clamped * 2) / 2;
    gains.push(stepped === 0 ? 0 : stepped);
  }
  return { id, name, gains: gains as PluginEqPreset['gains'] };
}
