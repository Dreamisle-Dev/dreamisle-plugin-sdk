import { definePlugin, PluginError } from 'dreamisle-plugin-sdk';

const TOKEN_SECRET_KEY = 'demo-auth-token';
const ACCOUNT_STORAGE_KEY = 'demo-account';
const LIFECYCLE_STORAGE_KEY = 'demo-lifecycle-events';

let ctx = null;
let currentConfig = {};

function normalizeBaseUrl(raw) {
  const value = typeof raw === 'string' && raw.trim() ? raw.trim() : 'http://127.0.0.1:43123';
  return value.replace(/\/+$/, '');
}

async function getConfigSnapshot() {
  if (!ctx) return currentConfig;
  currentConfig = (await ctx.config.getAll()) || {};
  return currentConfig;
}

async function fetchJson(pathname, { method = 'GET', body, headers = {}, signal } = {}) {
  const cfg = await getConfigSnapshot();
  const baseUrl = normalizeBaseUrl(cfg.serverUrl);
  const token = await ctx.secrets.get(TOKEN_SECRET_KEY);
  const reqHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (token) reqHeaders['X-Demo-Token'] = token;
  if (cfg.apiKey) reqHeaders['X-Demo-Api-Key'] = String(cfg.apiKey);
  if (body !== undefined) reqHeaders['Content-Type'] = 'application/json';

  let res;
  try {
    res = await ctx.http.fetch(`${baseUrl}${pathname}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err instanceof PluginError) throw err;
    throw new PluginError('NETWORK_ERROR', `Failed to reach demo server: ${err?.message || err}`, {
      cause: err,
    });
  }

  if (res.status === 401) throw new PluginError('AUTH_REQUIRED', 'Please sign in first');
  if (res.status === 402) throw new PluginError('VIP_REQUIRED', 'VIP membership required');
  if (res.status === 403) throw new PluginError('GEO_BLOCKED', 'Track unavailable');
  if (res.status === 404) throw new PluginError('NOT_FOUND', 'Resource not found');
  if (res.status === 429) throw new PluginError('RATE_LIMITED', 'Too many requests');
  if (!res.ok) {
    throw new PluginError('NETWORK_ERROR', `Demo server returned HTTP ${res.status}`);
  }
  return res.json();
}

async function recordLifecycle(event) {
  if (!ctx) return;
  const prev = (await ctx.storage.get(LIFECYCLE_STORAGE_KEY)) || [];
  const next = [...(Array.isArray(prev) ? prev.slice(-29) : []), event];
  await ctx.storage.set(LIFECYCLE_STORAGE_KEY, next);
  fetchJson('/api/lifecycle', { method: 'POST', body: event }).catch(() => {});
}

export default definePlugin({
  async activate(pluginCtx) {
    ctx = pluginCtx;
    currentConfig = (await ctx.config.getAll()) || {};
    ctx.config.onChange((next) => {
      currentConfig = next || {};
      ctx.logger.info('Demo plugin config updated', {
        serverUrl: normalizeBaseUrl(currentConfig.serverUrl),
        formatPreference: currentConfig.formatPreference,
      });
    });
    ctx.logger.info('Dreamisle Demo Source activated', {
      serverUrl: normalizeBaseUrl(currentConfig.serverUrl),
      locale: ctx.locale,
    });
  },

  async deactivate() {
    if (ctx) ctx.logger.info('Dreamisle Demo Source deactivated');
    ctx = null;
  },

  source: {
    async searchTracks(query, { page = 1, pageSize = 30, signal } = {}) {
      const qs = new URLSearchParams({
        q: query || '',
        page: String(page),
        pageSize: String(pageSize),
      });
      return fetchJson(`/api/search/tracks?${qs.toString()}`, { signal });
    },

    async searchAlbums(query, { page = 1, pageSize = 20, signal } = {}) {
      const qs = new URLSearchParams({
        q: query || '',
        page: String(page),
        pageSize: String(pageSize),
      });
      return fetchJson(`/api/search/albums?${qs.toString()}`, { signal });
    },

    async searchPlaylists(query, { page = 1, pageSize = 20, signal } = {}) {
      const qs = new URLSearchParams({
        q: query || '',
        page: String(page),
        pageSize: String(pageSize),
      });
      return fetchJson(`/api/search/playlists?${qs.toString()}`, { signal });
    },

    async getAlbumTracks(albumId, { signal } = {}) {
      return fetchJson(`/api/albums/${encodeURIComponent(albumId)}`, { signal });
    },

    async getPlaylistTracks(playlistId, { page = 1, pageSize = 50, signal } = {}) {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      return fetchJson(`/api/playlists/${encodeURIComponent(playlistId)}?${qs.toString()}`, {
        signal,
      });
    },

    async getHomeSections({ signal } = {}) {
      return fetchJson('/api/home', { signal });
    },

    async getUserPlaylists({ signal } = {}) {
      return fetchJson('/api/user/playlists', { signal });
    },

    async resolveStream(track, { quality, signal } = {}) {
      const cfg = await getConfigSnapshot();
      const baseUrl = normalizeBaseUrl(cfg.serverUrl);
      const targetQuality = String(cfg.preferredQuality || quality || 'lossless');
      const qs = new URLSearchParams({
        quality: targetQuality,
        format: String(cfg.formatPreference || 'wav'),
      });
      const data = await fetchJson(`/api/stream/${encodeURIComponent(track.id)}?${qs.toString()}`, {
        signal,
      });
      const token = await ctx.secrets.get(TOKEN_SECRET_KEY);
      return {
        url: data.url,
        headers: {
          Referer: `${baseUrl}/`,
          ...(token ? { 'X-Demo-Token': token } : {}),
          ...(data.headers || {}),
        },
        mimeType: data.mimeType || 'audio/wav',
        quality: data.quality || targetQuality,
        bitrate: data.bitrate || 1411,
        sampleRate: data.sampleRate || 44100,
        bitsPerSample: data.bitsPerSample || 16,
        codec: data.codec || 'WAV',
        expiresAt: data.expiresAt || Date.now() + 10 * 60 * 1000,
      };
    },

    async getCover(track) {
      const cfg = await getConfigSnapshot();
      const baseUrl = normalizeBaseUrl(cfg.serverUrl);
      const url = track.artworkUrl || `${baseUrl}/cover/${encodeURIComponent(track.id)}.png`;
      return {
        url,
        headers: {
          Referer: `${baseUrl}/`,
        },
      };
    },
  },

  lyrics: {
    async getLyrics(track, { signal } = {}) {
      return fetchJson(`/api/lyrics/${encodeURIComponent(track.id)}`, { signal });
    },

    async matchLyrics(query, { signal } = {}) {
      const cfg = await getConfigSnapshot();
      if (cfg.enableLocalMatch === false) return null;
      const qs = new URLSearchParams({
        title: query.title || '',
        artist: query.artist || '',
      });
      if (query.album) qs.set('album', query.album);
      if (query.duration != null) qs.set('duration', String(query.duration));
      return fetchJson(`/api/lyrics/match?${qs.toString()}`, { signal });
    },
  },

  auth: {
    async getAccount() {
      const token = await ctx.secrets.get(TOKEN_SECRET_KEY);
      if (!token) return { loggedIn: false };
      const cached = await ctx.storage.get(ACCOUNT_STORAGE_KEY);
      if (cached && cached.loggedIn) return cached;
      try {
        const account = await fetchJson('/api/auth/account');
        if (account && account.loggedIn) {
          await ctx.storage.set(ACCOUNT_STORAGE_KEY, account);
          return account;
        }
      } catch {}
      return { loggedIn: true, displayName: 'Demo User', badge: 'DEMO' };
    },

    async logout() {
      await ctx.secrets.delete(TOKEN_SECRET_KEY);
      await ctx.storage.delete(ACCOUNT_STORAGE_KEY);
    },

    qr: {
      async start() {
        const data = await fetchJson('/api/auth/qr/start', { method: 'POST' });
        return {
          key: data.key,
          qrText: data.qrText,
          qrDataUrl: data.qrDataUrl,
          expiresInSec: data.expiresInSec || 120,
          tip: data.tip,
        };
      },

      async poll(key) {
        const data = await fetchJson(`/api/auth/qr/poll?key=${encodeURIComponent(key)}`);
        if (data.status === 'confirmed' && data.token) {
          await ctx.secrets.set(TOKEN_SECRET_KEY, data.token);
          if (data.account) await ctx.storage.set(ACCOUNT_STORAGE_KEY, data.account);
        }
        return {
          status: data.status,
          message: data.message,
          account: data.account,
        };
      },
    },

    form: {
      fields: [
        {
          key: 'username',
          type: 'string',
          label: 'Username',
          placeholder: 'demo',
          required: true,
        },
        {
          key: 'password',
          type: 'password',
          label: 'Password / Cookie',
          placeholder: 'secret',
          required: true,
        },
      ],

      async submit(values) {
        const data = await fetchJson('/api/auth/login', {
          method: 'POST',
          body: values,
        });
        if (!data.token || !data.account?.loggedIn) {
          throw new PluginError('AUTH_REQUIRED', 'Invalid credentials');
        }
        await ctx.secrets.set(TOKEN_SECRET_KEY, data.token);
        await ctx.storage.set(ACCOUNT_STORAGE_KEY, data.account);
        return data.account;
      },
    },
  },

  lifecycle: {
    async onTrackChange(event) {
      await recordLifecycle({ type: 'track-change', ...event, at: Date.now() });
    },

    async onPlaybackState(event) {
      await recordLifecycle({ type: 'playback-state', ...event, at: Date.now() });
    },

    async onTrackComplete(event) {
      await recordLifecycle({ type: 'track-complete', ...event, at: Date.now() });
    },
  },
});
