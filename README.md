# dreamisle-plugin-sdk

[English](./README.en.md)

Dreamisle（音梦屿）插件生态的官方零依赖 ESM SDK（当前 `apiVersion: 1`，包版本 `0.1.0`）。提供插件定义辅助函数、Manifest 与数据载荷校验器、统一曲目 URI 工具、结构化错误类型以及完整的 TypeScript 类型声明（`types/index.d.ts`）。

## 目录

- [1. 架构与安全模型](#1-架构与安全模型)
- [2. 快速上手与安装调试](#2-快速上手与安装调试)
- [3. `manifest.json` 完整规范](#3-manifestjson-完整规范)
  - [3.1 基础字段](#31-基础字段)
  - [3.2 能力列表（`capabilities`）](#32-能力列表capabilities)
  - [3.3 细粒度权限（`permissions`）](#33-细粒度权限permissions)
  - [3.4 配置表单（`configSchema`）](#34-配置表单configschema)
  - [3.5 静态贡献（`contributions`）](#35-静态贡献contributions)
- [4. 宿主上下文 `PluginContext`（`ctx`）API 参考](#4-宿主上下文-plugincontextctxapi-参考)
- [5. 插件导出契约 `definePlugin(...)`](#5-插件导出契约-defineplugin)
- [6. 常见插件类型实战示例](#6-常见插件类型实战示例)
- [7. 工具函数、校验器与错误码](#7-工具函数校验器与错误码)
- [8. 开发规范与避坑指南](#8-开发规范与避坑指南)

---

## 1. 架构与安全模型

Dreamisle 采用「**内核归本体，领域归插件，交互走契约**」的设计：

- **独立进程隔离**：每个已启用的插件运行在独立的 Electron `utilityProcess` 中；插件异常崩溃不会拖垮主界面，未启用插件时零进程开销。
- **渲染器零注入**：插件不接触主窗口 DOM，也无法注入前端 JS；所有扩展 UI（右键菜单、左抽屉分组、快捷命令、结构化详情弹层、EQ 预设）均通过声明式 JSON 描述，由宿主统一按主题样式渲染。
- **内置模块解析**：宿主在插件子进程内注册了 ESM 解析钩子，插件安装到用户目录后**无需附带 `node_modules`**，即可直接 `import { definePlugin, PluginError } from 'dreamisle-plugin-sdk'`。
- **宿主 API 权限声明**：通过 `ctx.http`（默认仅允许 HTTPS，需 `allowInsecureHttp` 或 `allowLocalNetwork` 才放行明文 HTTP）、`ctx.secrets`、`ctx.player`、`ctx.queue`、`ctx.library`、`ctx.playlists`、`ctx.ui`、`ctx.files` 发起的宿主调用均在主进程按 `manifest.permissions` 校验，未声明的调用会返回 `PluginError('PERMISSION_DENIED')`。注意 `utilityProcess` 提供的是进程崩溃隔离与宿主 API 边界；插件入口运行在完整 Node.js 环境中，具备当前用户权限，应视为可信本地代码。
- **自动清理**：插件停用、崩溃或卸载时，其注册的右键菜单、左抽屉分组、快捷命令与 EQ 预设会被宿主立即清空，不留任何界面残留。

---

## 2. 快速上手与安装调试

### 目录结构

一个最简插件仅需两个文件：

```text
my-plugin/
├── manifest.json   # 插件清单、能力、权限与配置表单
└── index.js        # ESM 入口，export default definePlugin({ ... })
```

### 最小示例

`manifest.json`：

```json
{
  "apiVersion": 1,
  "id": "my-hello-plugin",
  "name": "Hello Plugin",
  "version": "0.1.0",
  "author": "Your Name",
  "description": "最小插件示例",
  "entry": "./index.js",
  "capabilities": ["ui-extension"],
  "permissions": {
    "network": [],
    "ui": true
  }
}
```

`index.js`：

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

let hostCtx = null;

export default definePlugin({
  async activate(ctx) {
    hostCtx = ctx;
    await ctx.ui.setCommands([
      { id: 'say-hi', label: '打个招呼', description: '向宿主弹出一条提示' },
    ]);
    ctx.logger.info('Hello Plugin 已启动');
  },

  async deactivate() {
    hostCtx = null;
  },

  ui: {
    async onCommand({ commandId }) {
      if (commandId === 'say-hi') {
        await hostCtx.ui.toast('你好，Dreamisle！');
      }
    },
  },
});
```

### 安装与调试

1. 打开 Dreamisle，按 `Ctrl+,`（macOS 为 `⌘,`）进入 **设置 → 05 · 插件与扩展**。
2. 点击 **安装文件夹** 选择插件目录（或打包为 `.zip` / `.dplugin` 点击 **安装压缩包**）。
   - 插件会被复制到 `%APPDATA%\dreamisle\plugins\<id>\`（macOS 为 `~/Library/Application Support/dreamisle/plugins/<id>/`）。
   - 修改本地插件源码后，重新点击 **安装文件夹** 覆盖安装即可热重启生效。
3. 在插件卡片中点击 **日志** 可实时查看 `ctx.logger.*` 与 `stderr` 输出（保留最近 100 条）；权限栏会自动展示当前插件声明的所有权限。

完整在线音源参考实现位于 [`NetEaseMusic-Plugin`](https://github.com/HuanMeng-official/NetEaseMusic-Plugin)。

---

## 3. `manifest.json` 完整规范

### 3.1 基础字段

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `apiVersion` | `1` | 是 | 必须为 `1`（当前 SDK 主协议版本） |
| `id` | `string` | 是 | 全局唯一插件 ID，正则 `/^[a-z0-9][a-z0-9-]{1,62}$/` |
| `name` | `string` | 是 | 插件显示名（最长 80 字符） |
| `version` | `string` | 是 | 标准 SemVer 版本号（如 `1.0.0`） |
| `entry` | `string` | 是 | 相对插件目录的安全 ESM 入口路径（如 `./index.js`，禁止 `..` 与绝对路径） |
| `capabilities` | `string[]` | 是 | 非空能力数组，见下表 |
| `permissions` | `object` | 否 | 权限声明对象，见下表（默认无网络权限且所有开关为 `false`） |
| `description` | `string` | 否 | 简介（最长 400 字符） |
| `author` | `string` | 否 | 作者名（最长 100 字符） |
| `homepage` | `string` | 否 | `http(s)://` 主页链接 |
| `configSchema` | `ConfigFieldSchema[]` | 否 | 声明式设置表单，自动渲染在设置页插件卡片的「配置」子面板中 |
| `contributions` | `object` | 否 | 静态声明的 `eqPresets` / `commands` / `contextMenu` |

### 3.2 能力列表（`capabilities`）

| 能力标识 | 含义 | 对应插件钩子 |
| --- | --- | --- |
| `music-source` | 在线音源（搜索、首页探索、专辑/歌单曲目、流解析、封面与本地封面匹配） | `source.*` |
| `lyrics-provider` | 歌词提供者（在线曲目歌词、本地无歌词曲目在线匹配） | `lyrics.getLyrics` / `lyrics.matchLyrics` |
| `lyrics-transformer` | 歌词后处理管线（对本地或在线歌词做翻译、注音、清洗等二次加工） | `lyrics.transformLyrics` |
| `stream-fallback` | 跨插件流兜底换源（其他音源流失败时尝试匹配并接管播放流） | `source.resolveFallbackStream` |
| `auth` | 账号系统（扫码登录 / 表单登录 / 登录态查询 / 退出登录） | `auth.*` |
| `lifecycle` | 播放生命周期监听（切歌、播放状态、完播、播放出错） | `lifecycle.*` |
| `player-controller` | 播控与队列控制类扩展（如私人 FM、睡眠定时、远程控制、失败自动跳过） | 配合 `ctx.player` / `ctx.queue` |
| `ui-extension` | 声明式界面扩展（右键菜单、左抽屉分组、快捷命令、详情弹层、Toast） | `ui.*` + `ctx.ui.*` |
| `audio-presets` | 声学 EQ 预设包（可纯静态通过 `manifest.contributions.eqPresets` 提供） | `contributions.eqPresets` / `ctx.ui.setEqPresets` |

### 3.3 细粒度权限（`permissions`）

除 `network` 外，其余字段均为可选布尔值，**默认为 `false`**。所有声明的权限都会清晰展示在 Dreamisle 设置页的插件卡片中：

| 权限字段 | 类型 | 解锁的能力 |
| --- | --- | --- |
| `network` | `string[]` | 允许 `ctx.http.fetch`、音频流与封面访问的域名白名单，支持精确域名、通配子域（`*.example.com`）或 `*` |
| `allowLocalNetwork` | `boolean` | 允许访问本机回环（`localhost` / `127.0.0.1` / `::1`）及局域网私有 IP（如 Navidrome / Subsonic 自建服）；默认阻断防 SSRF |
| `secrets` | `boolean` | 允许读写系统级加密凭据存储 `ctx.secrets`（Windows DPAPI / macOS Keychain） |
| `playerRead` | `boolean` | 允许调用 `ctx.player.getState()`、`ctx.queue.get()` |
| `playerControl` | `boolean` | 允许调用 `ctx.player.play/pause/toggle/next/prev/seek/setVolume/setPlayMode` |
| `queueWrite` | `boolean` | 允许调用 `ctx.queue.playTracks/playTrack/insertNext/append/remove/clear` |
| `libraryRead` | `boolean` | 允许调用 `ctx.library.getSongs()`、`ctx.library.getStats()` |
| `playlistsRead` | `boolean` | 允许调用 `ctx.playlists.list()` |
| `playlistsWrite` | `boolean` | 允许调用 `ctx.playlists.create/rename/delete/addSong/removeSong` |
| `ui` | `boolean` | 允许调用 `ctx.ui.*`（Toast、详情弹层、动态注册右键菜单/左抽屉/快捷命令/EQ 预设） |
| `files` | `boolean` | 允许调用 `ctx.files.*`，在插件私有目录 `plugin-data/<pluginId>/files/` 内安全读写文件 |

### 3.4 配置表单（`configSchema`）

支持 6 种字段类型：`string`、`password`、`textarea`、`number`、`boolean`、`select`。

```json
"configSchema": [
  {
    "key": "quality",
    "type": "select",
    "label": "偏好音质",
    "description": "音频流解析时的默认音质档位",
    "default": "lossless",
    "options": [
      { "value": "high", "label": "极高 (320k)" },
      { "value": "lossless", "label": "无损 (FLAC)" }
    ]
  },
  {
    "key": "apiToken",
    "type": "password",
    "label": "API Token",
    "secret": true,
    "placeholder": "留空则保持不变"
  },
  {
    "key": "maxItems",
    "type": "number",
    "label": "单次拉取数量",
    "default": 50,
    "min": 10,
    "max": 200,
    "step": 10
  },
  {
    "key": "autoTranslate",
    "type": "boolean",
    "label": "启用歌词自动翻译",
    "default": true
  }
]
```

> 说明：`type: "password"` 或 `secret: true` 的配置项不会写入明文 `config.json`，而是由宿主自动加密存入 `secrets.enc.json` 并在运行时安全注入 `ctx.config`。

### 3.5 静态贡献（`contributions`）

适用于启动即固定的轻量扩展（例如纯 JSON 调音预设包，无需申请 `permissions.ui`）：

```json
{
  "apiVersion": 1,
  "id": "studio-eq-pack",
  "name": "录音室调音预设包",
  "version": "1.0.0",
  "entry": "./index.js",
  "capabilities": ["audio-presets"],
  "permissions": { "network": [] },
  "contributions": {
    "eqPresets": [
      {
        "id": "warm-air",
        "name": "暖声空气感",
        "gains": [2, 1.5, 0, -1.5, -1, 0, 1, 2, 2, 3.5]
      }
    ],
    "commands": [
      { "id": "about", "label": "关于预设", "description": "查看说明" }
    ],
    "contextMenu": [
      { "id": "inspect", "label": "查看曲目信息", "when": "all" }
    ]
  }
}
```

> 动态调用 `ctx.ui.setEqPresets` / `setCommands` / `setContextMenuItems` 会覆盖对应的静态贡献。EQ `gains` 为 10 段数值（对应 `31Hz` → `16kHz`），自动裁剪到 `[-12, 12]` 并按 `0.5 dB` 步进对齐。

---

## 4. 宿主上下文 `PluginContext`（`ctx`）API 参考

`activate(ctx)` 接收 `ctx` 对象，建议在插件模块顶层保存引用并在 `deactivate()` 中置空。

### 基础属性与日志 / 配置

- `ctx.pluginId`：当前插件 ID（只读）
- `ctx.apiVersion`：固定为 `1`（只读）
- `ctx.locale`：当前宿主界面语言（如 `'zh-CN'`、`'en'`，切换语言时实时更新）
- `ctx.logger.debug / info / warn / error(msg, meta?)`：写入插件日志缓冲区，可在设置页查看
- `ctx.config.getAll()` / `ctx.config.get(key)` / `ctx.config.onChange(listener)`：读取当前生效配置（含默认值与敏感配置），`onChange` 返回取消订阅函数

### 受控网络 `ctx.http`

```js
const res = await ctx.http.fetch('https://api.example.com/search', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ q: 'Dream' }), // 支持 string 或 Uint8Array
  timeoutMs: 12000, // 范围 1000..30000
  signal, // 可选 AbortSignal
});
// res: { status, ok, headers, setCookies: string[], text(), json(), arrayBuffer() }
```

- 目标域名必须匹配 `manifest.permissions.network`，且默认禁止回环/私有网段（除非 `allowLocalNetwork: true`）；响应体上限 10MB。

### 持久化存储 `ctx.storage` 与加密凭据 `ctx.secrets`

- `ctx.storage`（无需额外权限，落盘 `plugin-data/<id>/storage.json`，上限 500 键 / 2MB）：
  - `get(key)` / `set(key, value)` / `delete(key)` / `clear()`
- `ctx.secrets`（需 `permissions.secrets: true`，经 Electron `safeStorage` 加密存储，上限 64 键 / 单值 32KB）：
  - `get(key)` / `set(key, stringValue)` / `delete(key)`

### 私有沙箱文件 `ctx.files`（需 `permissions.files: true`）

严格限制在 `userData/plugin-data/<pluginId>/files/` 内，自动拦截 `..`、绝对路径、盘符与符号链接越狱；单文件上限 10MB，总配额 50MB，最多 200 个文件：

- `readText(relPath)` → `Promise<string | null>`
- `writeText(relPath, content)` → `Promise<void>`（自动创建父目录、原子写入）
- `readBytes(relPath)` → `Promise<Uint8Array | null>`
- `writeBytes(relPath, uint8ArrayOrArrayBuffer)` → `Promise<void>`
- `delete(relPath)` → `Promise<boolean>`
- `list(relDir?)` → `Promise<Array<{ name, path, isDir, size, mtimeMs }>>`

### 播放控制 `ctx.player`

| 方法 | 所需权限 | 说明 |
| --- | --- | --- |
| `getState()` | `playerRead` | 返回 `{ playing, currentTimeSec, durationSec, volume, playMode, currentIndex, queueLength, track }` |
| `play()` / `pause()` / `toggle()` | `playerControl` | 播放、暂停或切换 |
| `next()` / `prev()` | `playerControl` | 下一曲 / 上一曲 |
| `seek(seconds)` | `playerControl` | 跳转到指定秒数（自动夹紧到 `[0, duration]`） |
| `setVolume(volume)` | `playerControl` | 设置音量（`0` ~ `1`） |
| `setPlayMode(mode)` | `playerControl` | 设置播放模式：`'loop'` \| `'one'` \| `'shuffle'` |

### 播放队列 `ctx.queue`

`PluginTrackInput` 可传入：本插件的 `PluginTrack` 对象、本地曲库曲目 URI（必须属于用户已配置的音乐文件夹），或已有的 `dream-track://` URI。

| 方法 | 所需权限 | 说明 |
| --- | --- | --- |
| `get()` | `playerRead` | 返回 `{ activeQueue, sortMode, currentIndex, tracks }` |
| `playTracks(tracks, opts?)` | `queueWrite` | 替换播放队列并播放；`opts`: `{ startIndex?, queueId?, queueTitle? }`。传入 `queueId` 时队列标记为该插件的 `online-playlist` |
| `playTrack(track)` | `queueWrite` | 单曲即时插播（若已在队列则跳转，否则插到当前曲后并播放，不破坏原队列） |
| `insertNext(track)` | `queueWrite` | 设为「下一首播放」 |
| `append(tracks)` | `queueWrite` | 追加曲目到队列末尾；若当前队列正好是本插件的 `online-playlist`，自动去重追加并**保留 `online-playlist` 身份**（适合私人 FM 无限续播与歌单翻页） |
| `remove(indexOrUri)` | `queueWrite` | 按下标或 URI 从队列移除（不移除当前正在播放的曲目） |
| `clear()` | `queueWrite` | 清空当前播放队列 |

### 曲库与自建歌单 `ctx.library` / `ctx.playlists`

- `ctx.library.getSongs()`（`libraryRead`）：读取本地曲库曲目摘要数组 `HostTrackSummary[]`
- `ctx.library.getStats()`（`libraryRead`）：读取播放统计快照 `{ plays, daily, meta? }`
- `ctx.playlists.list()`（`playlistsRead`）：读取 Dreamisle 自建歌单列表
- `ctx.playlists.create(name?)` / `rename(id, name)` / `delete(id)` / `addSong(playlistId, track)` / `removeSong(playlistId, uri)`（`playlistsWrite`）：修改后自动推送同步渲染进程抽屉

### 声明式 UI 槽位 `ctx.ui`（需 `permissions.ui: true`）

- `toast(message)`：显示一条轻提示（最长 240 字符）
- `setContextMenuItems(items)`：注册歌曲右键菜单项（最多 24 项），每项 `{ id, label, when?: 'all' | 'local' | 'plugin' | 'own-plugin', danger?: boolean }`
- `setDrawerSections(sections)`：在左抽屉底部注册可折叠分组（最多 8 个分组，每组最多 100 项），每组 `{ id, title, collapsible?, items: [{ id, title, subtitle?, badge?, active? }] }`
- `setCommands(commands)`：在设置页本插件卡片上注册快捷命令按钮（最多 24 项），每项 `{ id, label, description? }`
- `setEqPresets(presets)`：动态注册 10 段 EQ 预设（最多 32 项）
- `showDetail(panel)`：打开 Dreamisle 原生毛玻璃结构化详情弹层，所有文本自动转义，零 XSS 风险：

```js
await ctx.ui.showDetail({
  title: '曲目详情',
  subtitle: '歌手名',
  blocks: [
    { type: 'text', heading: '简介', text: '纯文本段落，支持换行' },
    { type: 'kv', heading: '规格', items: [{ key: '码率', value: '960 kbps' }] },
    {
      type: 'list',
      heading: '评论',
      items: [
        {
          title: '用户名',
          subtitle: '2026-11-28',
          body: '评论正文内容',
          meta: '1.2w 赞',
          actionId: 'click-comment',     // 可选：点击触发 ui.onDetailAction
          actionPayload: 'comment-123',
        },
      ],
    },
    {
      type: 'tracks',
      heading: '推荐曲目',
      tracks: [{ id: '1001', title: '歌名', artist: '歌手', album: '专辑' }], // 点击即播，支持右键菜单
    },
  ],
  actions: [{ id: 'refresh', label: '刷新', primary: true }], // 底部操作按钮（最多 6 个）
});
```

---

## 5. 插件导出契约 `definePlugin(...)`

```js
export default definePlugin({
  activate(ctx) {},      // 启动初始化（超时上限 10s，耗时网络拉取请异步非阻塞发起）
  deactivate() {},       // 停用/重启/退出前清理资源（优雅关闭超时 2s）
  source: { /* music-source / stream-fallback */ },
  lyrics: { /* lyrics-provider / lyrics-transformer */ },
  auth: { /* auth */ },
  lifecycle: { /* lifecycle */ },
  ui: { /* ui-extension */ },
});
```

### `source`（音源与流兜底）

| 方法 | 说明 |
| --- | --- |
| `searchTracks(query, { page, pageSize, signal })` | 搜索单曲，返回 `PageResult<PluginTrack>` |
| `searchAlbums(query, { page, pageSize, signal })` | 搜索专辑，返回 `PageResult<PluginAlbum>` |
| `searchPlaylists(query, { page, pageSize, signal })` | 搜索歌单，返回 `PageResult<PluginPlaylist>` |
| `getAlbumTracks(albumId, { signal })` | 返回 `{ album: PluginAlbum, tracks: PluginTrack[] }` |
| `getPlaylistTracks(playlistId, { page, pageSize, signal })` | 返回 `{ playlist: PluginPlaylist, tracks: PageResult<PluginTrack> }` |
| `getHomeSections({ signal })` | 返回探索首页 `BrowseSection[]`（`kind`: `'tracks' \| 'albums' \| 'playlists'`） |
| `getUserPlaylists({ signal })` | 返回当前登录用户的歌单列表 `PluginPlaylist[]` |
| `getUserAlbums({ signal })` | 返回当前登录用户的专辑列表（用于 Cover Flow 插件专辑标签页） |
| `resolveStream(track, { quality, signal })` | **必需（`music-source`）**。返回 `StreamSource` |
| `getCover(track, { signal })` | 获取插件曲目封面 `CoverSource \| null`（`url` + 可选防盗链 `headers`） |
| `matchCover(query, { signal })` | 为本地无内嵌封面曲目兜底匹配封面 |
| `resolveFallbackStream(track, { failedPluginId, errorCode, quality, signal })` | **（`stream-fallback`）** 其他插件流失败时调用；返回的 `url` 须符合**本插件**的 `permissions.network` |

**`StreamSource` 字段规范（重要）**：

```js
{
  url: 'https://cdn.example.com/track.flac', // 必须符合 permissions.network
  headers: { Referer: 'https://example.com/' },
  mimeType: 'audio/flac',
  quality: 'lossless',     // 'standard' | 'high' | 'lossless' | 'hires'
  bitrate: 960000,         // 注意：单位是 bps（不是 kbps！320k 填 320000）
  sampleRate: 44100,       // 单位 Hz
  bitsPerSample: 16,       // 位深（如 16 / 24）
  codec: 'FLAC',
  expiresAt: Date.now() + 900_000, // 过期时间戳（ms）；403/410 宿主会自动失效缓存并重试解析一次
}
```

### `lyrics`（歌词提供与后处理）

| 方法 | 说明 |
| --- | --- |
| `getLyrics(track, { signal })` | 获取本插件曲目歌词，返回 `LyricsPayload \| null`（`lrc` / `tlyric` / `romalrc` / 逐词 `lines`） |
| `matchLyrics(query, { signal })` | 为本地无歌词曲目兜底匹配歌词（命中后宿主自动缓存到 `lyrics-cache/`） |
| `transformLyrics(payload, { track, signal })` | **（`lyrics-transformer`）** 对任意本地/在线曲目的歌词执行后处理，返回修改后的 `LyricsPayload` 或 `null`（不修改） |

### `auth`（声明式账号登录）

- `getAccount()` → `Promise<{ loggedIn, displayName?, avatarUrl?, badge? }>`
- `logout()` → `Promise<void>`
- `qr: { start(), poll(key) }`：设置页自动展示二维码与轮询状态（`pending` / `scanned` / `confirmed` / `expired`）
- `form: { fields: ConfigFieldSchema[], submit(values) }`：设置页自动渲染表单并提交登录

### `lifecycle`（播放生命周期钩子，非阻塞 3s 超时）

- `onTrackChange({ track })`：当前曲目变化（`track` 为 `LifecycleTrackInfo | null`）
- `onPlaybackState({ playing, currentTimeSec, durationSec })`：播放/暂停/拖动进度变化
- `onTrackComplete({ track, kind, completedAt })`：完整播放（`'full'`）或单曲循环（`'loop'`）完成，适合 Last.fm / ListenBrainz Scrobble
- `onTrackError({ track, error })`：音频流或播放出错（携带完整 `SerializedPluginError`，如 `VIP_REQUIRED` / `GEO_BLOCKED`）

### `ui`（声明式 UI 交互回调）

- `onContextMenuAction({ actionId, track })`：用户点击右键菜单扩展项
- `onDrawerItemClick({ sectionId, itemId })`：用户点击左抽屉分组中的条目
- `onCommand({ commandId })`：用户点击设置页插件卡片中的快捷命令按钮
- `onDetailAction({ actionId, payload? })`：用户点击详情弹层底部按钮或带 `actionId` 的列表项

---

## 6. 常见插件类型实战示例

### 场景 A：歌词后处理管线（`lyrics-transformer`）

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

export default definePlugin({
  lyrics: {
    async transformLyrics(payload, { track }) {
      if (!payload.lrc || payload.tlyric) return null; // 已有翻译则跳过
      const translated = await translateLrc(payload.lrc, track);
      return { ...payload, tlyric: translated };
    },
  },
});
```

### 场景 B：跨插件无版权 / VIP 兜底换源（`stream-fallback`）

```js
import { definePlugin } from 'dreamisle-plugin-sdk';

export default definePlugin({
  source: {
    async resolveFallbackStream(track, { failedPluginId, errorCode, quality, signal }) {
      if (errorCode !== 'VIP_REQUIRED' && errorCode !== 'GEO_BLOCKED') return null;
      const alt = await findAlternativeStream(track.title, track.artist, quality, signal);
      return alt; // 返回标准 StreamSource 或 null
    },
  },
});
```

### 场景 C：失败自动跳歌策略（`lifecycle` + `player-controller`）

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
      if (skips >= 5) return; // 防整张歌单不可播时死循环
      const st = await ctx.player.getState();
      if (st.queueLength <= 1 || st.playMode === 'one') return;
      skips++;
      await ctx.ui.toast(`「${track.title}」无法播放，已自动跳过`);
      await ctx.player.next();
    },
  },
});
```

---

## 7. 工具函数、校验器与错误码

### 子路径导出

| 导入路径 | 内容 |
| --- | --- |
| `dreamisle-plugin-sdk` | 全量导出（`definePlugin`、常量、URI、校验器、`PluginError`） |
| `dreamisle-plugin-sdk/uri` | `formatTrackUri`、`parseTrackUri`、`isTrackUri`、`formatMediaUrl`、`parseMediaUrl`、`isValidPluginId`、`isValidTrackId` |
| `dreamisle-plugin-sdk/validate` | `validateManifest`、`validateConfigSchema`、`validateTrack`、`validateAlbum`、`validatePlaylist`、`validateStreamSource`、`validateCoverSource`、`validateLyricsPayload`、`validateBrowseSection`、`validateAuthAccount`、`validateContextMenuItem`、`validateDrawerSection`、`validateCommand`、`validateDetailPanel`、`validateEqPreset` |
| `dreamisle-plugin-sdk/errors` | `PluginError`、`serializePluginError`、`deserializePluginError` |

### 统一 URI 格式

- 曲目逻辑身份：`dream-track://<pluginId>/<encodeURIComponent(trackId)>`
- 流媒体代理地址：`dream-media://audio/<pluginId>/<encodeURIComponent(trackId)>`

### 结构化错误码（`ERROR_CODES`）

| 错误码 | 语义 | 流代理 HTTP 状态 |
| --- | --- | --- |
| `AUTH_REQUIRED` | 需要登录对应平台账号 | `401` |
| `VIP_REQUIRED` | 需要会员或购买权限 | `402` |
| `GEO_BLOCKED` | 地区或版权限制 | `403` |
| `PERMISSION_DENIED` | 未在 `manifest.permissions` 声明对应权限或越界访问 | `403` |
| `NOT_FOUND` | 曲目/歌单/音频流不存在 | `404` |
| `RATE_LIMITED` | 上游限流或风控拦截 | `429` |
| `STREAM_EXPIRED` | 直链过期 | `502` |
| `NETWORK_ERROR` | 网络连接失败或响应异常 | `502` |
| `INVALID_CONFIG` | 参数不合法或插件配置不完整 | `502` |
| `UNSUPPORTED` | 插件未实现该接口或当前不可用 | `502` |
| `TIMEOUT` | 请求或 RPC 超时 | `504` |
| `INTERNAL_ERROR` | 插件内部未知异常 | `502` |

---

## 8. 开发规范与避坑指南

1. **不要阻塞 `activate(ctx)`**：宿主激活超时为 10 秒。注册静态/轻量 UI 项可以 `await`，但拉取远端歌单、刷新账号等网络请求应异步触发（`.catch(() => {})`），避免弱网导致插件激活超时被标记为崩溃。
2. **`bitrate` 单位固定为 `bps`**：例如 320 kbps 应返回 `320000`，无损 FLAC 约 `900000`；宿主统计页严格按 bps 换算显示。
3. **坚持最小权限**：只在 `manifest.permissions` 中声明实际用到的权限与域名，用户能在设置页直接审查权限列表。
4. **善用 `AbortSignal`**：`source.*` 与 `lyrics.*` 均会透传 `signal`，将其传给 `ctx.http.fetch(..., { signal })` 可在快速切歌或翻页时及时取消在途请求。
5. **自动切歌必须带熔断计数**：在 `lifecycle.onTrackError` 中调用 `ctx.player.next()` 时，务必判断 `queueLength > 1`、`playMode !== 'one'` 并限制短时间连续跳过次数。

## 测试

```bash
npm test
```

## 开源协议

MIT
