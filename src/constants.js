export const API_VERSION = 1;

export const PLUGIN_ID_REGEX = /^[a-z0-9][a-z0-9-]{1,62}$/;

export const TRACK_URI_SCHEME = 'dream-track:';
export const MEDIA_URI_SCHEME = 'dream-media:';

export const CAPABILITIES = Object.freeze([
  'music-source',
  'lyrics-provider',
  'auth',
  'lifecycle',
  'player-controller',
  'ui-extension',
  'lyrics-transformer',
  'stream-fallback',
  'audio-presets',
]);

export const PERMISSION_FLAGS = Object.freeze([
  'allowLocalNetwork',
  'allowInsecureHttp',
  'secrets',
  'playerRead',
  'playerControl',
  'queueWrite',
  'libraryRead',
  'playlistsRead',
  'playlistsWrite',
  'ui',
  'files',
]);

export const CONTEXT_MENU_SCOPES = Object.freeze(['all', 'local', 'plugin', 'own-plugin']);

export const PLAY_MODES = Object.freeze(['loop', 'one', 'shuffle']);

export const AUDIO_QUALITIES = Object.freeze(['standard', 'high', 'lossless', 'hires']);

export const CONFIG_FIELD_TYPES = Object.freeze([
  'string',
  'password',
  'textarea',
  'number',
  'boolean',
  'select',
]);

export const ERROR_CODES = Object.freeze([
  'AUTH_REQUIRED',
  'VIP_REQUIRED',
  'GEO_BLOCKED',
  'RATE_LIMITED',
  'NOT_FOUND',
  'STREAM_EXPIRED',
  'NETWORK_ERROR',
  'PERMISSION_DENIED',
  'INVALID_CONFIG',
  'UNSUPPORTED',
  'TIMEOUT',
  'INTERNAL_ERROR',
]);
