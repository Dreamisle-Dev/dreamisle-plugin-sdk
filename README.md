# dreamisle-plugin-sdk

[English](./README.en.md)

Dreamisle 音乐播放器插件生态的官方零依赖 SDK，提供插件定义辅助函数、Manifest 与数据载荷校验器、统一曲目 URI 工具、结构化错误类型与完整的 TypeScript 类型声明。

## 特性

- **零依赖 ESM**：纯标准 JavaScript（Node.js >= 20），附带完整 `types/index.d.ts`。
- **统一曲目 URI**：规范化生成与解析 `dream-track://<pluginId>/<trackId>` 与 `dream-media://audio/<pluginId>/<trackId>`。
- **可扩展能力契约（`apiVersion: 1`）**：
  - 音源与歌词：`music-source`、`lyrics-provider`、`lyrics-transformer`（歌词后处理管线）、`stream-fallback`（跨插件流兜底换源）
  - 账号与联动：`auth`（扫码 / 表单）、`lifecycle`（含 `onTrackChange` / `onPlaybackState` / `onTrackComplete` / `onTrackError`）
  - 播控、界面与声学：`player-controller`、`ui-extension`（右键菜单 / 左抽屉分组 / 快捷命令 / 结构化详情弹层 / Toast）、`audio-presets`（声明式 10 段 EQ 预设）
- **显式权限网关**：通过 `manifest.permissions` 精细声明 `network`、`allowLocalNetwork`、`secrets`、`playerRead`、`playerControl`、`queueWrite`、`libraryRead`、`playlistsRead`、`playlistsWrite`、`ui`、`files`（插件私有沙箱目录），未声明权限的调用由宿主拦截并返回 `PERMISSION_DENIED`。
- **结构化错误**：`PluginError` 支持 `AUTH_REQUIRED`、`VIP_REQUIRED`、`GEO_BLOCKED`、`RATE_LIMITED`、`PERMISSION_DENIED` 等语义错误码。

## 快速上手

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

## 示例插件

完整可运行的参考插件位于 [`examples/demo-music-plugin/`](./examples/demo-music-plugin/)，涵盖 `music-source`、`lyrics-provider`（含本地无歌词在线匹配）、`auth`（扫码 + 表单登录）与 `lifecycle` 播放生命周期钩子。

## 测试

```bash
npm test
```

## 开源协议

MIT
