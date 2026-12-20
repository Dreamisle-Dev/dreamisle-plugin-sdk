import {
  AUDIO_QUALITIES,
  MEDIA_URI_SCHEME,
  PLUGIN_ID_REGEX,
  TRACK_URI_SCHEME,
  type AudioQuality,
} from './constants.js';

export type { AudioQuality };

const MAX_TRACK_ID_LENGTH = 512;
const QUALITY_SET: ReadonlySet<string> = new Set(AUDIO_QUALITIES);

function isAudioQuality(value: unknown): value is AudioQuality {
  return typeof value === 'string' && QUALITY_SET.has(value);
}

export function isValidPluginId(pluginId: unknown): pluginId is string {
  return typeof pluginId === 'string' && PLUGIN_ID_REGEX.test(pluginId);
}

export function isValidTrackId(trackId: unknown): trackId is string {
  return (
    typeof trackId === 'string' &&
    trackId.length > 0 &&
    trackId.length <= MAX_TRACK_ID_LENGTH &&
    !trackId.includes('\0')
  );
}

/**
 * Format a canonical Dreamisle plugin track URI: `dream-track://<pluginId>/<encodedTrackId>`.
 */
export function formatTrackUri(pluginId: string, trackId: string): string {
  if (!isValidPluginId(pluginId)) {
    throw new TypeError(`Invalid pluginId: ${String(pluginId)}`);
  }
  if (!isValidTrackId(trackId)) {
    throw new TypeError(`Invalid trackId: ${String(trackId)}`);
  }
  return `${TRACK_URI_SCHEME}//${pluginId}/${encodeURIComponent(trackId)}`;
}

/**
 * Quick check whether a string is a Dreamisle plugin track URI.
 */
export function isTrackUri(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(`${TRACK_URI_SCHEME}//`);
}

/**
 * Parse a `dream-track://<pluginId>/<encodedTrackId>` URI. Returns `null` if malformed.
 */
export function parseTrackUri(uri: string): { pluginId: string; trackId: string } | null {
  if (!isTrackUri(uri)) return null;
  const rest = uri.slice(`${TRACK_URI_SCHEME}//`.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0 || slashIdx === rest.length - 1) return null;

  const pluginId = rest.slice(0, slashIdx);
  const encodedTrackId = rest.slice(slashIdx + 1);
  if (!isValidPluginId(pluginId) || encodedTrackId.includes('/')) return null;

  let trackId: string;
  try {
    trackId = decodeURIComponent(encodedTrackId);
  } catch {
    return null;
  }
  if (!isValidTrackId(trackId)) return null;
  return { pluginId, trackId };
}

/**
 * Format a main-process proxied audio URL: `dream-media://audio/<pluginId>/<encodedTrackId>`.
 */
export function formatMediaUrl(pluginId: string, trackId: string): string {
  if (!isValidPluginId(pluginId)) {
    throw new TypeError(`Invalid pluginId: ${String(pluginId)}`);
  }
  if (!isValidTrackId(trackId)) {
    throw new TypeError(`Invalid trackId: ${String(trackId)}`);
  }
  return `${MEDIA_URI_SCHEME}//audio/${pluginId}/${encodeURIComponent(trackId)}`;
}

/**
 * Parse a `dream-media://audio/<pluginId>/<encodedTrackId>` URL. Returns `null` if malformed.
 */
export function parseMediaUrl(
  rawUrl: string
): { pluginId: string; trackId: string; quality?: AudioQuality } | null {
  if (typeof rawUrl !== 'string' || !rawUrl.startsWith(`${MEDIA_URI_SCHEME}//`)) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== MEDIA_URI_SCHEME || parsed.hostname !== 'audio') return null;
    const segments = parsed.pathname.replace(/^\/+/, '').split('/');
    if (segments.length !== 2) return null;
    const [pluginId, encodedTrackId] = segments;
    if (!isValidPluginId(pluginId) || !encodedTrackId) return null;
    const trackId = decodeURIComponent(encodedTrackId);
    if (!isValidTrackId(trackId)) return null;
    const rawQuality = parsed.searchParams.get('q');
    const quality = rawQuality && isAudioQuality(rawQuality) ? rawQuality : undefined;
    return { pluginId, trackId, quality };
  } catch {
    return null;
  }
}
