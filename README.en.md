# dreamisle-plugin-sdk

[中文](./README.md)

Zero-dependency official SDK for the Dreamisle music player plugin ecosystem: plugin contract helpers, manifest/payload validators, unified track URI utilities, typed errors, and full TypeScript declarations.

## Capabilities & Permissions (`apiVersion: 1`)

- **Capabilities**: `music-source`, `lyrics-provider`, `lyrics-transformer`, `stream-fallback`, `auth`, `lifecycle`, `player-controller`, `ui-extension`, `audio-presets`.
- **Explicit Permissions (`manifest.permissions`)**: `network`, `allowLocalNetwork`, `secrets`, `playerRead`, `playerControl`, `queueWrite`, `libraryRead`, `playlistsRead`, `playlistsWrite`, `ui`, `files` (jailed per-plugin private files directory). Undeclared host RPC calls are rejected with `PERMISSION_DENIED`.
- **Declarative UI Slots**: Context menu actions (`when: 'all' | 'local' | 'plugin' | 'own-plugin'`), collapsible left-drawer sections, plugin card commands, structured detail panels (`text`, `kv`, `list`, `tracks`), toasts, and 10-band EQ presets — all rendered natively by Dreamisle with zero renderer JS injection.

## Quick Start

```js
import { definePlugin, PluginError } from 'dreamisle-plugin-sdk';

export default definePlugin({
  async activate(ctx) {
    ctx.logger.info('plugin activated');
  },
  source: {
    async searchTracks(query, { page, pageSize }) {
      return { items: [], hasMore: false };
    },
    async resolveStream(track, { quality }) {
      throw new PluginError('NOT_FOUND', 'Track unavailable');
    },
  },
});
```

## Example Plugin

See [`examples/demo-music-plugin/`](./examples/demo-music-plugin/) for a complete runnable reference plugin covering `music-source`, `lyrics-provider` (including local track fallback matching), `auth` (QR + credential form), and `lifecycle` hooks.

## Testing

```bash
npm test
```

## License

MIT
