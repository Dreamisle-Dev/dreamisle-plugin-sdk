# dreamisle-plugin-sdk

[中文](./README.md)

Zero-dependency official SDK for the Dreamisle music player plugin ecosystem: plugin contract helpers, manifest/payload validators, unified track URI utilities, typed errors, and full TypeScript declarations.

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
