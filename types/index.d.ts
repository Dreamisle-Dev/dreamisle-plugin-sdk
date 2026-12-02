export declare const API_VERSION: 1;
export declare const PLUGIN_ID_REGEX: RegExp;
export declare const TRACK_URI_SCHEME: 'dream-track:';
export declare const MEDIA_URI_SCHEME: 'dream-media:';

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
export type ConfigFieldType = 'string' | 'password' | 'textarea' | 'number' | 'boolean' | 'select';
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

export declare const CAPABILITIES: readonly PluginCapability[];
export declare const PERMISSION_FLAGS: readonly PluginPermissionFlag[];
export declare const CONTEXT_MENU_SCOPES: readonly ContextMenuScope[];
export declare const PLAY_MODES: readonly PlayMode[];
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
  onTrackError?(event: {
    track: LifecycleTrackInfo;
    error: SerializedPluginError;
  }): void | Promise<void>;
}

export interface HostTrackSummary {
  uri: string;
  source: 'local' | 'plugin';
  pluginId?: string;
  trackId?: string;
  title: string;
  artist: string;
  album?: string | null;
  duration?: number | null;
  bitrate?: number | null;
  sampleRate?: number | null;
  bitsPerSample?: number | null;
  codec?: string | null;
  artworkUrl?: string | null;
}

export interface PlayerStateSnapshot {
  playing: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  playMode: PlayMode;
  currentIndex: number;
  queueLength: number;
  track: HostTrackSummary | null;
}

export interface QueueSnapshot {
  activeQueue: Record<string, unknown>;
  sortMode: string;
  currentIndex: number;
  tracks: HostTrackSummary[];
}

export interface HostPlayStats {
  plays: Record<string, { full: number; loop: number; lastPlayedAt?: number }>;
  daily: Record<string, number>;
  meta?: Record<string, unknown>;
}

export interface HostPlaylist {
  id: string;
  name: string;
  createdAt: number;
  songs: HostTrackSummary[];
}

export interface PluginFileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  mtimeMs: number;
}

export type PluginTrackInput = string | { uri: string } | PluginTrack;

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
        body?: string | Uint8Array | ArrayBufferView | ArrayBuffer;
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
  player: {
    getState(): Promise<PlayerStateSnapshot>;
    play(): Promise<void>;
    pause(): Promise<void>;
    toggle(): Promise<void>;
    next(): Promise<void>;
    prev(): Promise<void>;
    seek(seconds: number): Promise<void>;
    setVolume(volume: number): Promise<void>;
    setPlayMode(mode: PlayMode): Promise<void>;
  };
  queue: {
    get(): Promise<QueueSnapshot>;
    playTracks(
      tracks: PluginTrackInput[],
      opts?: { startIndex?: number; queueId?: string; queueTitle?: string }
    ): Promise<void>;
    playTrack(track: PluginTrackInput): Promise<void>;
    insertNext(track: PluginTrackInput): Promise<string>;
    append(tracks: PluginTrackInput[]): Promise<number>;
    remove(indexOrUri: number | string): Promise<boolean>;
    clear(): Promise<void>;
  };
  library: {
    getSongs(): Promise<HostTrackSummary[]>;
    getStats(): Promise<HostPlayStats>;
  };
  playlists: {
    list(): Promise<HostPlaylist[]>;
    create(name?: string): Promise<HostPlaylist>;
    rename(id: string, name: string): Promise<HostPlaylist | null>;
    delete(id: string): Promise<boolean>;
    addSong(
      playlistId: string,
      track: PluginTrackInput
    ): Promise<{ ok: boolean; duplicate: boolean }>;
    removeSong(playlistId: string, uri: string): Promise<boolean>;
  };
  ui: {
    toast(message: string): Promise<void>;
    showDetail(panel: PluginDetailPanel): Promise<void>;
    setContextMenuItems(items: ContextMenuItem[]): Promise<void>;
    setDrawerSections(sections: DrawerSection[]): Promise<void>;
    setCommands(commands: PluginCommand[]): Promise<void>;
    setEqPresets(presets: PluginEqPreset[]): Promise<void>;
  };
  files: {
    readText(relPath: string): Promise<string | null>;
    writeText(relPath: string, content: string): Promise<void>;
    readBytes(relPath: string): Promise<Uint8Array | null>;
    writeBytes(
      relPath: string,
      data: Uint8Array | ArrayBufferView | ArrayBuffer | string
    ): Promise<void>;
    delete(relPath: string): Promise<boolean>;
    list(relDir?: string): Promise<PluginFileEntry[]>;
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
  ): Promise<{ album: PluginAlbum | null; tracks: PluginTrack[] }>;
  getPlaylistTracks?(
    playlistId: string,
    opts: { page: number; pageSize: number; signal?: AbortSignal }
  ): Promise<{ playlist: PluginPlaylist | null; tracks: PageResult<PluginTrack> }>;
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
  resolveFallbackStream?(
    track: LifecycleTrackInfo,
    opts: {
      failedPluginId: string;
      errorCode: string;
      quality: AudioQuality;
      signal?: AbortSignal;
    }
  ): Promise<StreamSource | null>;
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
  transformLyrics?(
    payload: LyricsPayload,
    context: { track: LifecycleTrackInfo; signal?: AbortSignal }
  ): Promise<LyricsPayload | null | undefined>;
}

export interface PluginUiHandlers {
  onContextMenuAction?(event: {
    actionId: string;
    track: LifecycleTrackInfo;
  }): void | Promise<void>;
  onDrawerItemClick?(event: {
    sectionId: string;
    itemId: string;
  }): void | Promise<void>;
  onCommand?(event: { commandId: string }): void | Promise<void>;
  onDetailAction?(event: { actionId: string; payload?: string }): void | Promise<void>;
}

export interface DreamislePlugin {
  activate?(ctx: PluginContext): void | Promise<void>;
  deactivate?(): void | Promise<void>;
  source?: MusicSourceMethods;
  lyrics?: LyricsProviderMethods;
  auth?: AuthMethods;
  lifecycle?: PlaybackLifecycleHooks;
  ui?: PluginUiHandlers;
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
): { pluginId: string; trackId: string; quality?: AudioQuality } | null;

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
export declare function validateContextMenuItem(raw: unknown): ContextMenuItem | null;
export declare function validateDrawerSection(raw: unknown): DrawerSection | null;
export declare function validateCommand(raw: unknown): PluginCommand | null;
export declare function validateDetailPanel(raw: unknown): PluginDetailPanel | null;
export declare function validateEqPreset(raw: unknown): PluginEqPreset | null;

export default definePlugin;
