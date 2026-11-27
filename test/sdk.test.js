import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import definePlugin, {
  API_VERSION,
  PluginError,
  deserializePluginError,
  formatMediaUrl,
  formatTrackUri,
  isTrackUri,
  parseMediaUrl,
  parseTrackUri,
  serializePluginError,
  validateAuthAccount,
  validateBrowseSection,
  validateCoverSource,
  validateLyricsPayload,
  validateManifest,
  validateStreamSource,
  validateTrack,
} from '../src/index.js';

describe('URI helpers', () => {
  it('formats and parses dream-track:// URIs including reserved characters', () => {
    const uri = formatTrackUri('netease-music', 'song/186016?p=1');
    assert.equal(uri, 'dream-track://netease-music/song%2F186016%3Fp%3D1');
    assert.equal(isTrackUri(uri), true);
    assert.deepEqual(parseTrackUri(uri), {
      pluginId: 'netease-music',
      trackId: 'song/186016?p=1',
    });
  });

  it('rejects malformed or traversal URIs', () => {
    assert.equal(parseTrackUri('dream-track://../evil/1'), null);
    assert.equal(parseTrackUri('dream-track://BAD_ID/123'), null);
    assert.equal(parseTrackUri('dream-track://ok/a/b'), null);
    assert.equal(parseTrackUri('C:\\Music\\song.flac'), null);
    assert.throws(() => formatTrackUri('Bad_Id', '1'), TypeError);
  });

  it('formats and parses dream-media:// URLs', () => {
    const url = formatMediaUrl('subsonic', 'tr-42');
    assert.equal(url, 'dream-media://audio/subsonic/tr-42');
    assert.deepEqual(parseMediaUrl(`${url}?q=lossless`), {
      pluginId: 'subsonic',
      trackId: 'tr-42',
      quality: 'lossless',
    });
    assert.equal(parseMediaUrl('https://example.com/a.mp3'), null);
  });
});

describe('Manifest & payload validation', () => {
  it('validates a complete manifest', () => {
    const res = validateManifest({
      id: 'netease-music',
      name: 'NetEase Cloud Music',
      version: '1.0.0',
      apiVersion: API_VERSION,
      entry: './index.js',
      capabilities: ['music-source', 'lyrics-provider', 'auth'],
      permissions: {
        network: ['music.163.com', '*.music.126.net'],
        secrets: true,
      },
      configSchema: [
        {
          key: 'quality',
          type: 'select',
          label: 'Preferred Quality',
          options: [
            { value: 'high', label: 'High' },
            { value: 'lossless', label: 'Lossless' },
          ],
          default: 'lossless',
        },
      ],
    });
    assert.equal(res.valid, true, res.errors.join('; '));
    assert.equal(res.value.id, 'netease-music');
    assert.deepEqual(res.value.permissions.network, ['music.163.com', '*.music.126.net']);
  });

  it('rejects path-traversal entry and invalid host patterns', () => {
    const res = validateManifest({
      id: 'demo',
      name: 'Demo',
      version: '1.0.0',
      apiVersion: API_VERSION,
      entry: '../outside.js',
      capabilities: ['music-source'],
      permissions: { network: ['https://bad/path'] },
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.includes('entry')));
    assert.ok(res.errors.some((e) => e.includes('host pattern')));
  });

  it('sanitizes tracks, stream sources, covers, lyrics, browse sections, and accounts', () => {
    const track = validateTrack({
      id: '123',
      title: 'Test Track',
      artist: 'Tester',
      duration: 215.4,
      artworkUrl: 'https://cdn.example.com/a.jpg',
      qualities: ['lossless', 'invalid-q'],
      extra: { cid: 99, flag: true },
    });
    assert.equal(track.duration, 215);
    assert.deepEqual(track.qualities, ['lossless']);
    assert.deepEqual(track.extra, { cid: 99, flag: true });

    const stream = validateStreamSource({
      url: 'https://cdn.example.com/a.flac',
      headers: { Referer: 'https://music.163.com', Bad: 'a\r\nb' },
      bitrate: 960000,
      quality: 'lossless',
    });
    assert.equal(stream.url, 'https://cdn.example.com/a.flac');
    assert.deepEqual(stream.headers, { Referer: 'https://music.163.com' });
    assert.equal(validateStreamSource({ url: 'file:///etc/passwd' }), null);

    assert.deepEqual(validateCoverSource('https://cdn.example.com/c.jpg'), {
      url: 'https://cdn.example.com/c.jpg',
    });
    assert.equal(validateCoverSource('javascript:alert(1)'), null);

    const lyrics = validateLyricsPayload({
      lrc: '[00:01.00]Hello',
      tlyric: '[00:01.00]你好',
    });
    assert.equal(lyrics.lrc, '[00:01.00]Hello');
    assert.equal(lyrics.tlyric, '[00:01.00]你好');

    const section = validateBrowseSection({
      id: 'daily',
      title: 'Daily',
      kind: 'tracks',
      items: [track, { id: '', title: '' }],
    });
    assert.equal(section.items.length, 1);

    const acct = validateAuthAccount({ loggedIn: true, displayName: 'Alice', badge: 'VIP' });
    assert.equal(acct.loggedIn, true);
    assert.equal(acct.displayName, 'Alice');
  });

  it('serializes and deserializes PluginError cleanly', () => {
    const err = new PluginError('VIP_REQUIRED', 'VIP required');
    const ser = serializePluginError(err);
    assert.equal(ser.isPluginError, true);
    assert.equal(ser.code, 'VIP_REQUIRED');
    const restored = deserializePluginError(ser);
    assert.ok(restored instanceof PluginError);
    assert.equal(restored.code, 'VIP_REQUIRED');
    assert.equal(restored.message, 'VIP required');
  });

  it('definePlugin validates input object', () => {
    const def = definePlugin({ activate() {} });
    assert.equal(typeof def.activate, 'function');
    assert.throws(() => definePlugin(null), TypeError);
  });
});
