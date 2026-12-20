import {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
  CONTEXT_MENU_SCOPES,
  ERROR_CODES,
  MEDIA_URI_SCHEME,
  PERMISSION_FLAGS,
  PLAY_MODES,
  PLUGIN_ID_REGEX,
  TRACK_URI_SCHEME,
  type AudioQuality,
  type ConfigFieldType,
  type ContextMenuScope,
  type PlayMode,
  type PluginCapability,
  type PluginErrorCode,
  type PluginPermissionFlag,
} from './constants.js';
import {
  PluginError,
  deserializePluginError,
  serializePluginError,
  type SerializedPluginError,
} from './errors.js';
import {
  formatMediaUrl,
  formatTrackUri,
  isTrackUri,
  isValidPluginId,
  isValidTrackId,
  parseMediaUrl,
  parseTrackUri,
} from './uri.js';
import {
  validateAlbum,
  validateAuthAccount,
  validateBrowseSection,
  validateCommand,
  validateConfigSchema,
  validateContextMenuItem,
  validateCoverSource,
  validateDetailPanel,
  validateDrawerSection,
  validateEqPreset,
  validateLyricsPayload,
  validateManifest,
  validatePlaylist,
  validateStreamSource,
  validateTrack,
  type AuthAccount,
  type BrowseSection,
  type ConfigFieldSchema,
  type ConfigSelectOption,
  type ContextMenuItem,
  type CoverSource,
  type DetailPanelBlock,
  type DrawerSection,
  type DrawerSectionItem,
  type LyricWord,
  type LyricsPayload,
  type PluginAlbum,
  type PluginCommand,
  type PluginDetailPanel,
  type PluginEqPreset,
  type PluginManifest,
  type PluginManifestContributions,
  type PluginPermissions,
  type PluginPlaylist,
  type PluginTrack,
  type StreamSource,
  type StructuredLyricLine,
} from './validate.js';

export interface PageResult<T> {
  items: T[];
  hasMore: boolean;
  total?: number;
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

/**
 * Identity helper for authoring Dreamisle plugins with TypeScript/JSDoc IntelliSense.
 */
export function definePlugin(definition: DreamislePlugin): DreamislePlugin {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
    throw new TypeError('definePlugin expects a plugin definition object');
  }
  return definition;
}

export type {
  PluginCapability,
  AudioQuality,
  ConfigFieldType,
  ContextMenuScope,
  PlayMode,
  PluginPermissionFlag,
  PluginErrorCode,
  SerializedPluginError,
  ConfigSelectOption,
  ConfigFieldSchema,
  PluginPermissions,
  ContextMenuItem,
  DrawerSectionItem,
  DrawerSection,
  PluginCommand,
  DetailPanelBlock,
  PluginDetailPanel,
  PluginEqPreset,
  PluginManifestContributions,
  PluginManifest,
  PluginTrack,
  PluginAlbum,
  PluginPlaylist,
  StreamSource,
  CoverSource,
  LyricWord,
  StructuredLyricLine,
  LyricsPayload,
  BrowseSection,
  AuthAccount,
};

export {
  API_VERSION,
  AUDIO_QUALITIES,
  CAPABILITIES,
  CONFIG_FIELD_TYPES,
  CONTEXT_MENU_SCOPES,
  ERROR_CODES,
  MEDIA_URI_SCHEME,
  PERMISSION_FLAGS,
  PLAY_MODES,
  PLUGIN_ID_REGEX,
  TRACK_URI_SCHEME,
  PluginError,
  serializePluginError,
  deserializePluginError,
  formatTrackUri,
  parseTrackUri,
  isTrackUri,
  formatMediaUrl,
  parseMediaUrl,
  isValidPluginId,
  isValidTrackId,
  validateManifest,
  validateConfigSchema,
  validateTrack,
  validateAlbum,
  validatePlaylist,
  validateStreamSource,
  validateCoverSource,
  validateLyricsPayload,
  validateBrowseSection,
  validateAuthAccount,
  validateContextMenuItem,
  validateDrawerSection,
  validateCommand,
  validateDetailPanel,
  validateEqPreset,
};

export default definePlugin;
