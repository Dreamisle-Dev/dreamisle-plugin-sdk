export const API_VERSION = 1 as const;

export const PLUGIN_ID_REGEX = /^[a-z0-9][a-z0-9-]{1,62}$/;

export const TRACK_URI_SCHEME = 'dream-track:' as const;
export const MEDIA_URI_SCHEME = 'dream-media:' as const;

export type PluginCapability =
  | 'music-source'
  | 'lyrics-provider'
  | 'auth'
  | 'lifecycle'
  | 'player-controller'
  | 'ui-extension'
  | 'lyrics-transformer'
  | 'stream-fallback'
  | 'audio-presets';

export type AudioQuality = 'standard' | 'high' | 'lossless' | 'hires';

export type ConfigFieldType =
  | 'string'
  | 'password'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select';

export type ContextMenuScope = 'all' | 'local' | 'plugin' | 'own-plugin';

export type PlayMode = 'loop' | 'one' | 'shuffle';

export type PluginPermissionFlag =
  | 'allowLocalNetwork'
  | 'allowInsecureHttp'
  | 'secrets'
  | 'playerRead'
  | 'playerControl'
  | 'queueWrite'
  | 'libraryRead'
  | 'playlistsRead'
  | 'playlistsWrite'
  | 'ui'
  | 'files';

export type PluginErrorCode =
  | 'AUTH_REQUIRED'
  | 'VIP_REQUIRED'
  | 'GEO_BLOCKED'
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'STREAM_EXPIRED'
  | 'NETWORK_ERROR'
  | 'PERMISSION_DENIED'
  | 'INVALID_CONFIG'
  | 'UNSUPPORTED'
  | 'TIMEOUT'
  | 'INTERNAL_ERROR';

export const CAPABILITIES: readonly PluginCapability[] = Object.freeze([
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

export const PERMISSION_FLAGS: readonly PluginPermissionFlag[] = Object.freeze([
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

export const CONTEXT_MENU_SCOPES: readonly ContextMenuScope[] = Object.freeze([
  'all',
  'local',
  'plugin',
  'own-plugin',
]);

export const PLAY_MODES: readonly PlayMode[] = Object.freeze(['loop', 'one', 'shuffle']);

export const AUDIO_QUALITIES: readonly AudioQuality[] = Object.freeze([
  'standard',
  'high',
  'lossless',
  'hires',
]);

export const CONFIG_FIELD_TYPES: readonly ConfigFieldType[] = Object.freeze([
  'string',
  'password',
  'textarea',
  'number',
  'boolean',
  'select',
]);

export const ERROR_CODES: readonly PluginErrorCode[] = Object.freeze([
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
