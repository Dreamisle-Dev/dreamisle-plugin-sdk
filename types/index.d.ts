export declare const API_VERSION: 1;
export declare const PLUGIN_ID_REGEX: RegExp;
export declare const TRACK_URI_SCHEME: 'dream-track:';
export declare const MEDIA_URI_SCHEME: 'dream-media:';

export type PluginCapability = 'music-source' | 'lyrics-provider' | 'auth' | 'lifecycle';
export type AudioQuality = 'standard' | 'high' | 'lossless' | 'hires';
export type ConfigFieldType = 'string' | 'password' | 'textarea' | 'number' | 'boolean' | 'select';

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

export declare const CAPABILITIES: readonly PluginCapability[];
export declare const AUDIO_QUALITIES: readonly AudioQuality[];
export declare const CONFIG_FIELD_TYPES: readonly ConfigFieldType[];
export declare const ERROR_CODES: readonly PluginErrorCode[];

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
  network: string[];
  /** Explicit opt-in to access localhost / LAN hosts (e.g. Navidrome / Subsonic). */
  allowLocalNetwork?: boolean;
  /** Whether the plugin uses OS-encrypted secret storage (ctx.secrets). */
  secrets?: boolean;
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

export interface PageResult<T> {
  items: T[];
  hasMore: boolean;
  total?: number;
}

export interface StreamSource {
  url: string;
  headers?: Record<string, string>;
  mimeType?: string;
  quality?: AudioQuality;
  bitrate?: number;
  sampleRate?: number;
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

export interface QrLoginStartResult {
  key: string;
  qrText?: string;
  qrDataUrl?: string;
  expiresInSec?: number;
  tip?: string;
}

export interface QrLoginPollResult {
  status: 'pending' | 'scanned' | 'confirmed' | 'expired';
  message?: string;
  account?: AuthAccount;
}

export interface AuthMethods {
  getAccount(): Promise<AuthAccount>;
  logout(): Promise<void>;
  qr?: {
    start(): Promise<QrLoginStartResult>;
    poll(key: string): Promise<QrLoginPollResult>;
  };
  form?: {
    fields: ConfigFieldSchema[];
    submit(values: Record<string, string | boolean | number>): Promise<AuthAccount>;
  };
}

export interface LifecycleTrackInfo {
  uri: string;
  source: 'local' | 'plugin';
  pluginId?: string;
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
}

export interface PlaybackLifecycleHooks {
  onTrackChange?(event: { track: LifecycleTrackInfo | null }): void | Promise<void>;
  onPlaybackState?(event: {
    playing: boolean;
    currentTimeSec: number;
    durationSec: number;
  }): void | Promise<void>;
  onTrackComplete?(event: {
    track: LifecycleTrackInfo;
    kind: 'full' | 'loop';
    completedAt: number;
  }): void | Promise<void>;
}

export interface HttpResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  setCookies: string[];
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface PluginContext {
  readonly pluginId: string;
  readonly apiVersion: 1;
  readonly locale: string;
  http: {
    fetch(
      url: string,
      init?: {
        method?: string;
        headers?: Record<string, string>;
        body?: string | Uint8Array;
        timeoutMs?: number;
        signal?: AbortSignal;
      }
    ): Promise<HttpResponse>;
  };
  storage: {
    get<T = unknown>(key: string): Promise<T | undefined>;
    set(key: string, value: unknown): Promise<void>;
    delete(key: string): Promise<void>;
    clear(): Promise<void>;
  };
  secrets: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
    delete(key: string): Promise<void>;
  };
  config: {
    getAll(): Promise<Record<string, unknown>>;
    get<T = unknown>(key: string): Promise<T | undefined>;
    onChange(listener: (next: Record<string, unknown>) => void): () => void;
  };
  logger: {
    debug(msg: string, meta?: unknown): void;
    info(msg: string, meta?: unknown): void;
    warn(msg: string, meta?: unknown): void;
    error(msg: string, meta?: unknown): void;
  };
}

export interface MusicSourceMethods {
  searchTracks?(
    query: string,
    opts: { page: number; pageSize: number; signal?: AbortSignal }
  ): Promise<PageResult<PluginTrack>>;
  searchAlbums?(
    query: string,
    opts: { page: number; pageSize: number; signal?: AbortSignal }
  ): Promise<PageResult<PluginAlbum>>;
  searchPlaylists?(
    query: string,
    opts: { page: number; pageSize: number; signal?: AbortSignal }
  ): Promise<PageResult<PluginPlaylist>>;
  getAlbumTracks?(
    albumId: string,
    opts: { signal?: AbortSignal }
  ): Promise<{ album: PluginAlbum; tracks: PluginTrack[] }>;
  getPlaylistTracks?(
    playlistId: string,
    opts: { page: number; pageSize: number; signal?: AbortSignal }
  ): Promise<{ playlist: PluginPlaylist; tracks: PageResult<PluginTrack> }>;
  getHomeSections?(opts: { signal?: AbortSignal }): Promise<BrowseSection[]>;
  getUserPlaylists?(opts: { signal?: AbortSignal }): Promise<PluginPlaylist[]>;
  getUserAlbums?(opts: { signal?: AbortSignal }): Promise<PluginAlbum[]>;
  resolveStream(
    track: PluginTrack,
    opts: { quality: AudioQuality; signal?: AbortSignal }
  ): Promise<StreamSource>;
  getCover?(track: PluginTrack, opts: { signal?: AbortSignal }): Promise<CoverSource | null>;
  matchCover?(
    query: {
      title: string;
      artist: string;
      album?: string | null;
      duration?: number | null;
    },
    opts: { signal?: AbortSignal }
  ): Promise<CoverSource | null>;
}

export interface LyricsProviderMethods {
  getLyrics?(track: PluginTrack, opts: { signal?: AbortSignal }): Promise<LyricsPayload | null>;
  matchLyrics?(
    query: {
      title: string;
      artist: string;
      album?: string | null;
      duration?: number | null;
    },
    opts: { signal?: AbortSignal }
  ): Promise<LyricsPayload | null>;
}

export interface DreamislePlugin {
  activate?(ctx: PluginContext): void | Promise<void>;
  deactivate?(): void | Promise<void>;
  source?: MusicSourceMethods;
  lyrics?: LyricsProviderMethods;
  auth?: AuthMethods;
  lifecycle?: PlaybackLifecycleHooks;
}

export declare class PluginError extends Error {
  code: PluginErrorCode;
  details?: unknown;
  constructor(code: PluginErrorCode, message?: string, details?: unknown);
}

export interface SerializedPluginError {
  isPluginError: boolean;
  code: PluginErrorCode;
  message: string;
  details?: unknown;
}

export declare function definePlugin(definition: DreamislePlugin): DreamislePlugin;
export declare function serializePluginError(err: unknown): SerializedPluginError;
export declare function deserializePluginError(payload: SerializedPluginError): PluginError;

export declare function isValidPluginId(pluginId: unknown): pluginId is string;
export declare function isValidTrackId(trackId: unknown): trackId is string;
export declare function formatTrackUri(pluginId: string, trackId: string): string;
export declare function isTrackUri(value: unknown): value is string;
export declare function parseTrackUri(uri: string): { pluginId: string; trackId: string } | null;
export declare function formatMediaUrl(pluginId: string, trackId: string): string;
export declare function parseMediaUrl(
  rawUrl: string
): { pluginId: string; trackId: string; quality?: string } | null;

export declare function validateManifest(raw: unknown): {
  valid: boolean;
  errors: string[];
  value: PluginManifest | null;
};
export declare function validateConfigSchema(rawSchema: unknown): {
  valid: boolean;
  errors: string[];
  value: ConfigFieldSchema[];
};
export declare function validateTrack(raw: unknown): PluginTrack | null;
export declare function validateAlbum(raw: unknown): PluginAlbum | null;
export declare function validatePlaylist(raw: unknown): PluginPlaylist | null;
export declare function validateStreamSource(raw: unknown): StreamSource | null;
export declare function validateCoverSource(raw: unknown): CoverSource | null;
export declare function validateLyricsPayload(raw: unknown): LyricsPayload | null;
export declare function validateBrowseSection(raw: unknown): BrowseSection | null;
export declare function validateAuthAccount(raw: unknown): AuthAccount;

export default definePlugin;
