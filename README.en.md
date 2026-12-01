# dreamisle-plugin-sdk

[中文](./README.md)

Official zero-dependency ESM SDK for the Dreamisle music player plugin ecosystem (`apiVersion: 1`, package version `0.1.0`). Provides plugin contract helpers, manifest and payload validators, unified track URI utilities, typed structured errors, and complete TypeScript definitions (`types/index.d.ts`).

## Table of Contents

- [dreamisle-plugin-sdk](#dreamisle-plugin-sdk)
  - [Table of Contents](#table-of-contents)
  - [1. Architecture \& Security Model](#1-architecture--security-model)
  - [2. Quick Start \& Installation](#2-quick-start--installation)
    - [Minimal Directory Layout](#minimal-directory-layout)
    - [Installing \& Debugging](#installing--debugging)
  - [3. `manifest.json` Reference](#3-manifestjson-reference)
    - [3.1 Core Fields](#31-core-fields)
    - [3.2 Capabilities](#32-capabilities)
    - [3.3 Granular Permissions](#33-granular-permissions)
    - [3.4 Config Schema](#34-config-schema)
    - [3.5 Static Contributions](#35-static-contributions)
  - [4. `PluginContext` (`ctx`) API Reference](#4-plugincontext-ctx-api-reference)
  - [5. Plugin Contract (`definePlugin`)](#5-plugin-contract-defineplugin)
  - [6. Practical Examples](#6-practical-examples)
    - [Lyrics Post-Processing (`lyrics-transformer`)](#lyrics-post-processing-lyrics-transformer)
    - [Cross-Plugin Stream Fallback (`stream-fallback`)](#cross-plugin-stream-fallback-stream-fallback)
    - [Guarded Auto-Skip Policy (`lifecycle` + `player-controller`)](#guarded-auto-skip-policy-lifecycle--player-controller)
  - [7. Utilities, Validators \& Error Codes](#7-utilities-validators--error-codes)
    - [Subpath Exports](#subpath-exports)
    - [Unified URIs](#unified-uris)
    - [Error Codes (`ERROR_CODES`)](#error-codes-error_codes)
  - [8. Best Practices](#8-best-practices)
  - [Testing](#testing)
  - [License](#license)

---

## 1. Architecture & Security Model

Dreamisle enforces a strict **Host Kernel vs. Plugin Extension** boundary:

- **Process isolation**: Each enabled plugin runs in its own Electron `utilityProcess`. A plugin crash cannot crash the player UI, and zero extra processes spawn when no plugins are enabled.
- **No renderer JS/DOM injection**: Plugins never access the renderer DOM. All UI extensions (context menu items, collapsible left-drawer sections, quick commands, structured detail modals, EQ presets) are declared as validated JSON and rendered natively by Dreamisle.
- **Built-in SDK resolution**: Dreamisle registers an ESM loader hook inside the plugin worker so installed plugins do **not** need to bundle `node_modules` to `import { definePlugin, PluginError } from 'dreamisle-plugin-sdk'`.
- **Host API permission declarations**: Host RPC calls (`ctx.http` — HTTPS-only by default unless `allowInsecureHttp` or `allowLocalNetwork` is declared — `ctx.secrets`, `ctx.player`, `ctx.queue`, `ctx.library`, `ctx.playlists`, `ctx.ui`, `ctx.files`) are checked in the main process against `manifest.permissions`, returning `PluginError('PERMISSION_DENIED')` when undeclared. Note that `utilityProcess` provides crash isolation and a host API contract rather than an OS security sandbox—plugin code executes in a full Node.js runtime with the current user's privileges and should be treated as trusted local code.
- **Zero-leftover cleanup**: When a plugin is disabled, crashes, or is uninstalled, all of its UI contributions are immediately cleared.

---

## 2. Quick Start & Installation

### Minimal Directory Layout

```text
my-plugin/
├── manifest.json   # Manifest, capabilities, permissions, config schema
└── index.js        # ESM entry: export default definePlugin({ ... })
```

`manifest.json`:

```json
{
  "apiVersion": 1,
  "id": "my-hello-plugin",
  "name": "Hello Plugin",
  "version": "0.1.0",
  "author": "Your Name",
  "description": "Minimal Dreamisle plugin example",
  "entry": "./index.js",
  "capabilities": ["ui-extension"],
  "permissions": {
    "network": [],
    "ui": true
  }
}
```

`index.js`:

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

let hostCtx = null;

export default definePlugin({
  async activate(ctx) {
    hostCtx = ctx;
    await ctx.ui.setCommands([
      { id: 'say-hi', label: 'Say Hello', description: 'Show a host toast notification' },
    ]);
    ctx.logger.info('Hello Plugin activated');
  },

  async deactivate() {
    hostCtx = null;
  },

  ui: {
    async onCommand({ commandId }) {
      if (commandId === 'say-hi') {
        await hostCtx.ui.toast('Hello from Dreamisle SDK!');
      }
    },
  },
});
```

### Installing & Debugging

1. Open Dreamisle and press `Ctrl+,` (`⌘,` on macOS) → **Settings → 05 · Plugins & Extensions**.
2. Click **Install folder** and pick your plugin directory (or package as `.zip` / `.dplugin` and use **Install archive**).
   - Installed plugins live under `%APPDATA%\dreamisle\plugins\<id>\` (Windows) or `~/Library/Application Support/dreamisle/plugins/<id>/` (macOS).
   - Re-selecting **Install folder** overwrites and restarts the plugin in place.
3. Click **Logs** on the plugin card to inspect `ctx.logger.*` and `stderr` output (last 100 entries). Declared permissions are rendered directly on each card.

See [`NetEaseMusic-Plugin`](https://github.com/HuanMeng-official/NetEaseMusic-Plugin) for a complete runnable reference plugin.

---

## 3. `manifest.json` Reference

### 3.1 Core Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `apiVersion` | `1` | Yes | Must be `1` |
| `id` | `string` | Yes | Unique plugin ID matching `/^[a-z0-9][a-z0-9-]{1,62}$/` |
| `name` | `string` | Yes | Display name (max 80 chars) |
| `version` | `string` | Yes | Valid SemVer string (e.g. `1.0.0`) |
| `entry` | `string` | Yes | Safe relative ESM path (e.g. `./index.js`; no `..` or absolute paths) |
| `capabilities` | `string[]` | Yes | Non-empty capability array (see below) |
| `permissions` | `object` | No | Permission declaration object (defaults to `network: []`, all booleans `false`) |
| `description` | `string` | No | Summary (max 400 chars) |
| `author` | `string` | No | Author name (max 100 chars) |
| `homepage` | `string` | No | `http(s)://` URL |
| `configSchema` | `ConfigFieldSchema[]` | No | Declarative settings form rendered under the card's **Configure** panel |
| `contributions` | `object` | No | Static `eqPresets`, `commands`, or `contextMenu` declarations |

### 3.2 Capabilities

| Capability | Purpose | Plugin Hooks |
| --- | --- | --- |
| `music-source` | Online music catalog, stream resolution, covers & local cover fallback | `source.*` |
| `lyrics-provider` | Online track lyrics & local missing-lyrics fallback matching | `lyrics.getLyrics` / `lyrics.matchLyrics` |
| `lyrics-transformer` | Post-processing pipeline for local or online lyrics (translation, romaji, cleanup) | `lyrics.transformLyrics` |
| `stream-fallback` | Cross-plugin fallback stream rescue when another source fails | `source.resolveFallbackStream` |
| `auth` | Declarative QR and/or credential-form sign-in | `auth.*` |
| `lifecycle` | Playback event hooks (track change, state, completion, errors) | `lifecycle.*` |
| `player-controller` | Active playback & queue control (FM, sleep timer, auto-skip, remote) | `ctx.player` / `ctx.queue` |
| `ui-extension` | Context menu items, drawer sections, commands, detail modals, toasts | `ui.*` + `ctx.ui.*` |
| `audio-presets` | Declarative 10-band EQ presets | `contributions.eqPresets` / `ctx.ui.setEqPresets` |

### 3.3 Granular Permissions

All boolean flags default to `false` and are shown transparently on the plugin card:

| Flag | Type | Unlocks |
| --- | --- | --- |
| `network` | `string[]` | Host allowlist for `ctx.http.fetch`, audio streams, and covers (`example.com`, `*.example.com`, or `*`) |
| `allowLocalNetwork` | `boolean` | Opt-in for localhost / LAN private IPs (e.g. Navidrome / Subsonic); blocked by default against SSRF |
| `secrets` | `boolean` | OS-encrypted secret storage `ctx.secrets` (DPAPI / Keychain) |
| `playerRead` | `boolean` | `ctx.player.getState()`, `ctx.queue.get()` |
| `playerControl` | `boolean` | `ctx.player.play/pause/toggle/next/prev/seek/setVolume/setPlayMode` |
| `queueWrite` | `boolean` | `ctx.queue.playTracks/playTrack/insertNext/append/remove/clear` |
| `libraryRead` | `boolean` | `ctx.library.getSongs()`, `ctx.library.getStats()` |
| `playlistsRead` | `boolean` | `ctx.playlists.list()` |
| `playlistsWrite` | `boolean` | `ctx.playlists.create/rename/delete/addSong/removeSong` |
| `ui` | `boolean` | `ctx.ui.*` (toasts, detail modals, dynamic menu/drawer/command/EQ contributions) |
| `files` | `boolean` | Sandboxed `ctx.files.*` inside `plugin-data/<pluginId>/files/` |

### 3.4 Config Schema

Supported `type` values: `string`, `password`, `textarea`, `number` (with optional `min`/`max`/`step`), `boolean`, `select` (with `options: [{ value, label }]`). Fields with `type: "password"` or `secret: true` are stored encrypted via `safeStorage` instead of plain `config.json`.

### 3.5 Static Contributions

Static `manifest.contributions` allows zero-boilerplate declarations (for example, a pure JSON EQ preset pack without requesting `permissions.ui`):

```json
"contributions": {
  "eqPresets": [
    { "id": "warm-air", "name": "Warm Air", "gains": [2, 1.5, 0, -1.5, -1, 0, 1, 2, 2, 3.5] }
  ],
  "commands": [
    { "id": "sync-now", "label": "Sync Now", "description": "Refresh external data" }
  ],
  "contextMenu": [
    { "id": "inspect", "label": "Inspect Track", "when": "all" }
  ]
}
```

Dynamic `ctx.ui.setEqPresets` / `setCommands` / `setContextMenuItems` override the corresponding static slot. EQ `gains` must have 10 numbers (`31Hz` → `16kHz`), clamped to `[-12, 12]` in `0.5 dB` steps.

---

## 4. `PluginContext` (`ctx`) API Reference

- **Metadata & Config**: `ctx.pluginId`, `ctx.apiVersion` (`1`), `ctx.locale`, `ctx.logger.{debug,info,warn,error}(msg, meta?)`, `ctx.config.{getAll,get,onChange}`.
- **Scoped HTTP (`ctx.http.fetch`)**: Enforces `permissions.network` and SSRF rules, 10MB max response body, returns `{ status, ok, headers, setCookies, text(), json(), arrayBuffer() }`.
- **Storage & Secrets**:
  - `ctx.storage.{get,set,delete,clear}`: per-plugin `storage.json` (max 500 keys / 2MB).
  - `ctx.secrets.{get,set,delete}` (`secrets`): OS-encrypted `secrets.enc.json` (max 64 keys / 32KB per value).
- **Private Files (`ctx.files`, requires `files`)**: Jailed to `plugin-data/<pluginId>/files/` with traversal & symlink protection (max 10MB/file, 50MB total, 200 files):
  - `readText(relPath)`, `writeText(relPath, content)`, `readBytes(relPath)`, `writeBytes(relPath, data)`, `delete(relPath)`, `list(relDir?)`.
- **Player (`ctx.player`)**:
  - `getState()` (`playerRead`): `{ playing, currentTimeSec, durationSec, volume, playMode, currentIndex, queueLength, track }`.
  - `play()`, `pause()`, `toggle()`, `next()`, `prev()`, `seek(seconds)`, `setVolume(0..1)`, `setPlayMode('loop' | 'one' | 'shuffle')` (`playerControl`).
- **Queue (`ctx.queue`)**:
  - `PluginTrackInput` accepts a `PluginTrack` owned by this plugin, a verified local library URI, or an existing `dream-track://` URI.
  - `get()` (`playerRead`): `{ activeQueue, sortMode, currentIndex, tracks }`.
  - `playTracks(tracks, { startIndex?, queueId?, queueTitle? })`, `playTrack(track)`, `insertNext(track)`, `append(tracks)`, `remove(indexOrUri)`, `clear()` (`queueWrite`).
  - When `append(tracks)` targets an active `online-playlist` owned by this plugin (created via `playTracks(..., { queueId })`), Dreamisle deduplicates and preserves the `online-playlist` queue identity (ideal for endless Personal FM or paginated playlists).
- **Library & Playlists (`ctx.library`, `ctx.playlists`)**:
  - `ctx.library.getSongs()`, `ctx.library.getStats()` (`libraryRead`).
  - `ctx.playlists.list()` (`playlistsRead`).
  - `ctx.playlists.{create,rename,delete,addSong,removeSong}` (`playlistsWrite`; automatically syncs the renderer UI).
- **Declarative UI (`ctx.ui`, requires `ui`)**:
  - `toast(message)` (max 240 chars)
  - `setContextMenuItems(items)` (`when`: `'all' | 'local' | 'plugin' | 'own-plugin'`, max 24)
  - `setDrawerSections(sections)` (collapsible sections in the left drawer, max 8 sections × 100 items)
  - `setCommands(commands)` (quick action buttons on the plugin's Settings card, max 24)
  - `setEqPresets(presets)` (max 32)
  - `showDetail({ title, subtitle?, blocks, actions? })`: opens a native glassmorphic detail modal supporting 4 safe block types (`text`, `kv`, `list` with optional `actionId`/`actionPayload`, and clickable `tracks`).

---

## 5. Plugin Contract (`definePlugin`)

```js
export default definePlugin({
  activate(ctx) {},      // 10s activation timeout — keep heavy network sync async/non-blocking
  deactivate() {},       // 2s graceful shutdown timeout
  source: {
    searchTracks, searchAlbums, searchPlaylists,
    getAlbumTracks, getPlaylistTracks, getHomeSections,
    getUserPlaylists, getUserAlbums,
    resolveStream, getCover, matchCover,
    resolveFallbackStream, // capability: 'stream-fallback'
  },
  lyrics: {
    getLyrics, matchLyrics,
    transformLyrics,       // capability: 'lyrics-transformer'
  },
  auth: { getAccount, logout, qr: { start, poll }, form: { fields, submit } },
  lifecycle: { onTrackChange, onPlaybackState, onTrackComplete, onTrackError },
  ui: { onContextMenuAction, onDrawerItemClick, onCommand, onDetailAction },
});
```

**Important `StreamSource` units**:
- `bitrate` MUST be in **bits per second (bps)** (e.g. `320000` for 320 kbps, `960000` for lossless FLAC).
- `sampleRate` is in **Hz** (e.g. `44100`, `96000`); `bitsPerSample` is bit depth (`16`, `24`).
- `url` must satisfy the returning plugin's `permissions.network`. On HTTP `403`/`410`, Dreamisle invalidates the stream cache and retries `resolveStream` once automatically.

---

## 6. Practical Examples

### Lyrics Post-Processing (`lyrics-transformer`)

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

export default definePlugin({
  lyrics: {
    async transformLyrics(payload, { track }) {
      if (!payload.lrc || payload.tlyric) return null;
      const tlyric = await translateLrc(payload.lrc, track);
      return { ...payload, tlyric };
    },
  },
});
```

### Cross-Plugin Stream Fallback (`stream-fallback`)

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

export default definePlugin({
  source: {
    async resolveFallbackStream(track, { errorCode, quality, signal }) {
      if (errorCode !== 'VIP_REQUIRED' && errorCode !== 'GEO_BLOCKED') return null;
      return findAlternativeStream(track.title, track.artist, quality, signal);
    },
  },
});
```

### Guarded Auto-Skip Policy (`lifecycle` + `player-controller`)

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

let ctx = null;
let skips = 0;
let windowStart = 0;

export default definePlugin({
  activate(pluginCtx) {
    ctx = pluginCtx;
  },
  lifecycle: {
    async onTrackError({ track, error }) {
      if (track.pluginId !== ctx.pluginId) return;
      if (!['VIP_REQUIRED', 'GEO_BLOCKED', 'NOT_FOUND'].includes(error?.code)) return;
      const now = Date.now();
      if (now - windowStart > 15000) {
        windowStart = now;
        skips = 0;
      }
      if (skips >= 5) return;
      const st = await ctx.player.getState();
      if (st.queueLength <= 1 || st.playMode === 'one') return;
      skips++;
      await ctx.ui.toast(`Skipped unplayable track: ${track.title}`);
      await ctx.player.next();
    },
  },
});
```

---

## 7. Utilities, Validators & Error Codes

### Subpath Exports

- `dreamisle-plugin-sdk`: Full exports (`definePlugin`, constants, URI helpers, validators, `PluginError`).
- `dreamisle-plugin-sdk/uri`: `formatTrackUri`, `parseTrackUri`, `isTrackUri`, `formatMediaUrl`, `parseMediaUrl`, `isValidPluginId`, `isValidTrackId`.
- `dreamisle-plugin-sdk/validate`: `validateManifest`, `validateConfigSchema`, `validateTrack`, `validateAlbum`, `validatePlaylist`, `validateStreamSource`, `validateCoverSource`, `validateLyricsPayload`, `validateBrowseSection`, `validateAuthAccount`, `validateContextMenuItem`, `validateDrawerSection`, `validateCommand`, `validateDetailPanel`, `validateEqPreset`.
- `dreamisle-plugin-sdk/errors`: `PluginError`, `serializePluginError`, `deserializePluginError`.

### Unified URIs

- Track identity: `dream-track://<pluginId>/<encodeURIComponent(trackId)>`
- Proxied audio stream: `dream-media://audio/<pluginId>/<encodeURIComponent(trackId)>`

### Error Codes (`ERROR_CODES`)

`AUTH_REQUIRED` (`401`), `VIP_REQUIRED` (`402`), `GEO_BLOCKED` (`403`), `PERMISSION_DENIED` (`403`), `NOT_FOUND` (`404`), `RATE_LIMITED` (`429`), `STREAM_EXPIRED` (`502`), `NETWORK_ERROR` (`502`), `INVALID_CONFIG` (`502`), `UNSUPPORTED` (`502`), `TIMEOUT` (`504`), `INTERNAL_ERROR` (`502`).

---

## 8. Best Practices

1. **Keep `activate(ctx)` fast**: Activation times out after 10s. Fire slow network sync (like fetching playlists for the left drawer) asynchronously without blocking `activate`.
2. **Always return `bitrate` in bps**: e.g. `320000` for 320 kbps, not `320`.
3. **Request least-privilege permissions**: Only declare the flags and host patterns your plugin genuinely uses.
4. **Propagate `AbortSignal`**: Forward `signal` into `ctx.http.fetch` so rapid track switches or search typing cancel stale requests cleanly.
5. **Rate-limit automated skips**: Always guard `ctx.player.next()` inside `onTrackError` against single-track queues, single-loop mode, and consecutive unplayable tracks.

## Testing

```bash
npm test
```

## License

MIT
