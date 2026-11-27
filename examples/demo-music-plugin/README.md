# Dreamisle Demo Source Plugin

This is a complete, runnable reference plugin for the **Dreamisle Plugin Ecosystem** (`apiVersion: 1`).

## What It Demonstrates

- **`manifest.json`**: Declaring capabilities (`music-source`, `lyrics-provider`, `auth`, `lifecycle`), explicit host-allowlisted `permissions`, and `configSchema` rendered natively inside Dreamisle's Settings.
- **`dreamisle-plugin-sdk` bare-specifier import**: Importing `definePlugin` and `PluginError` without bundling `node_modules` — Dreamisle's isolated `utilityProcess` worker resolves `dreamisle-plugin-sdk` automatically.
- **`source`**: Searching tracks/albums/playlists, home explore sections, user playlists, authenticated/custom-header audio stream resolution (served to `<audio>` through `dream-media://` with Range support & zero CORS taint), and covers (served through `dream-thumb://`).
- **`lyrics`**: Providing online lyrics for plugin tracks (`getLyrics`) as well as fallback matching for local files without lyrics (`matchLyrics`).
- **`auth`**: Both QR code login (`auth.qr`) and credential form login (`auth.form`), storing session tokens in Electron `safeStorage` via `ctx.secrets`.
- **`lifecycle`**: Observing `onTrackChange`, `onPlaybackState`, and `onTrackComplete` for integrations such as Discord Rich Presence or Last.fm scrobbling.

## How to Install Locally

1. Open Dreamisle → **Settings** (`Ctrl+,` / `⌘,`) → **Plugins**.
2. Click **Install folder** and pick `examples/demo-music-plugin/` (or zip its contents and click **Install archive**).
3. Toggle the plugin on, adjust settings or sign in, and open **Online Sources** from the left Playlists drawer (`Hold Left Ctrl`).

## Building a Real Platform Plugin (NetEase Cloud Music, Navidrome, Bilibili, etc.)

1. Copy this folder and change `id`, `name`, `author`, and `permissions.network` to the target platform's API & CDN hostnames (e.g., `["music.163.com", "*.126.net"]`).
2. Keep `allowLocalNetwork: false` unless connecting to a self-hosted server (like Navidrome / Subsonic / Jellyfin).
3. Replace the `/api/*` `ctx.http.fetch(...)` calls with the target platform's endpoints and map responses to SDK shapes (`PluginTrack`, `PluginAlbum`, `PluginPlaylist`, `PluginStreamSource`, `PluginLyricsPayload`).
4. Never pass raw cookies or tokens in URLs when headers work — return `headers: { Referer, Cookie }` from `resolveStream()` and `getCover()` so Dreamisle's Main Process attaches them safely.
