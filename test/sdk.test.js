import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import definePlugin, {
  API_VERSION,
  CAPABILITIES,
  PERMISSION_FLAGS,
  PluginError,
  deserializePluginError,
  formatMediaUrl,
  formatTrackUri,
  isTrackUri,
  parseMediaUrl,
  parseTrackUri,
  serializePluginError,
  validateAlbum,
  validateAuthAccount,
  validateBrowseSection,
  validateCommand,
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
} from '../dist/index.js';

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

  it('keeps API_VERSION at 1 and validates expanded v1 capabilities, permissions, and contributions', () => {
    assert.equal(API_VERSION, 1);
    assert.ok(CAPABILITIES.includes('ui-extension'));
    assert.ok(CAPABILITIES.includes('player-controller'));
    assert.ok(CAPABILITIES.includes('lyrics-transformer'));
    assert.ok(CAPABILITIES.includes('stream-fallback'));
    assert.ok(CAPABILITIES.includes('audio-presets'));
    assert.ok(PERMISSION_FLAGS.includes('playerControl'));
    assert.ok(PERMISSION_FLAGS.includes('files'));

    const res = validateManifest({
      id: 'smart-dj',
      name: 'Smart DJ',
      version: '0.1.0',
      apiVersion: 1,
      entry: './index.js',
      capabilities: ['player-controller', 'ui-extension', 'audio-presets'],
      permissions: {
        playerRead: true,
        playerControl: true,
        queueWrite: true,
        libraryRead: true,
        playlistsRead: true,
        playlistsWrite: true,
        ui: true,
        files: true,
      },
      contributions: {
        eqPresets: [
          {
            id: 'warm-studio',
            name: 'Warm Studio',
            gains: [2, 1.4, 0, -1, -0.5, 0, 1, 2, 1.6, 20],
          },
        ],
        commands: [{ id: 'start-fm', label: 'Start FM', description: 'Queue recommendations' }],
        contextMenu: [{ id: 'show-info', label: 'Track Info', when: 'plugin' }],
      },
    });
    assert.equal(res.valid, true, res.errors.join('; '));
    assert.deepEqual(res.value.permissions.network, []);
    assert.equal(res.value.permissions.playerControl, true);
    assert.equal(res.value.permissions.files, true);
    assert.equal(res.value.permissions.secrets, false);
    assert.deepEqual(res.value.contributions.eqPresets[0].gains, [
      2, 1.5, 0, -1, -0.5, 0, 1, 2, 1.5, 12,
    ]);
    assert.equal(res.value.contributions.commands[0].id, 'start-fm');
    assert.equal(res.value.contributions.contextMenu[0].when, 'plugin');
  });

  it('validates UI extension payloads and EQ presets strictly', () => {
    assert.deepEqual(
      validateContextMenuItem({ id: 'like', label: 'Like Track', when: 'own-plugin' }),
      { id: 'like', label: 'Like Track', when: 'own-plugin', danger: false }
    );
    assert.equal(validateContextMenuItem({ id: 'bad id!', label: 'Oops' }), null);

    const sec = validateDrawerSection({
      id: 'my-lists',
      title: 'My Lists',
      items: [
        { id: 'pl-1', title: 'Favorites', badge: '42' },
        { id: 'pl-1', title: 'Duplicate ignored' },
      ],
    });
    assert.equal(sec.items.length, 1);
    assert.equal(sec.collapsible, true);

    assert.deepEqual(validateCommand({ id: 'sync', label: 'Sync Now' }), {
      id: 'sync',
      label: 'Sync Now',
    });

    const panel = validateDetailPanel({
      title: 'Hot Comments',
      subtitle: 'Track A',
      blocks: [
        { type: 'text', text: 'Summary paragraph' },
        { type: 'kv', items: [{ key: 'Bitrate', value: '960 kbps' }] },
        {
          type: 'list',
          items: [
            { title: 'Alice', body: 'Great song!', meta: '120 likes', actionId: 'open-user' },
          ],
        },
        {
          type: 'tracks',
          tracks: [{ id: 't1', title: 'Song 1', artist: 'Artist 1' }],
        },
      ],
      actions: [{ id: 'refresh', label: 'Refresh', primary: true }],
    });
    assert.equal(panel.blocks.length, 4);
    assert.equal(panel.actions.length, 1);

    const eq = validateEqPreset({
      id: 'airy',
      name: 'Airy',
      gains: [-20, -0.2, 0, 0, 0, 0, 0, 0, 0, 3.26],
    });
    assert.deepEqual(eq.gains, [-12, 0, 0, 0, 0, 0, 0, 0, 0, 3.5]);
    assert.equal(validateEqPreset({ id: 'short', name: 'Bad', gains: [0, 1] }), null);
  });

  it('enforces regression edge cases for URIs, manifest, payloads, lyrics, and error serialization', () => {
    // parseMediaUrl ignores invalid quality values
    assert.deepEqual(parseMediaUrl('dream-media://audio/subsonic/tr-42?q=invalid'), {
      pluginId: 'subsonic',
      trackId: 'tr-42',
      quality: undefined,
    });

    // validateManifest allows IPv6 literals and double-dot filenames, rejects Array permissions
    const okManifest = validateManifest({
      id: 'lan-music',
      name: 'LAN Music',
      version: '1.0.0',
      apiVersion: API_VERSION,
      entry: './dist/foo..bar.js',
      capabilities: ['music-source'],
      permissions: {
        network: ['::1', '[fe80::1]', '2001:db8::1'],
        allowLocalNetwork: true,
      },
    });
    assert.equal(okManifest.valid, true, okManifest.errors.join('; '));
    assert.deepEqual(okManifest.value.permissions.network, ['::1', 'fe80::1', '2001:db8::1']);

    const badPermManifest = validateManifest({
      id: 'bad-perm',
      name: 'Bad Perm',
      version: '1.0.0',
      apiVersion: API_VERSION,
      entry: './index.js',
      capabilities: ['music-source'],
      permissions: ['not-an-object'],
    });
    assert.equal(badPermManifest.valid, false);
    assert.ok(badPermManifest.errors.some((e) => e.includes('permissions')));

    const badTraversalManifest = validateManifest({
      id: 'bad-entry',
      name: 'Bad Entry',
      version: '1.0.0',
      apiVersion: API_VERSION,
      entry: 'a/../b.js',
      capabilities: ['music-source'],
    });
    assert.equal(badTraversalManifest.valid, false);

    // validateTrack/Album/Playlist reject non-string/non-number IDs like {}
    assert.equal(validateTrack({ id: {}, title: 'Track' }), null);
    assert.equal(validateAlbum({ id: {}, title: 'Album' }), null);
    assert.equal(validatePlaylist({ id: {}, title: 'Playlist' }), null);
    assert.equal(validateTrack({ id: 42, title: 'Numeric ID' }).id, '42');

    // validateStreamSource preserves finite past expiresAt > 0
    const pastTs = 1000;
    const expiredStream = validateStreamSource({
      url: 'https://cdn.example.com/a.mp3',
      expiresAt: pastTs,
    });
    assert.equal(expiredStream.expiresAt, pastTs);

    // validateLyricsPayload clamps negative word times consistently (endTime >= time >= 0)
    const lyrics = validateLyricsPayload({
      lines: [
        {
          time: -100,
          text: 'hi',
          words: [{ time: -500, endTime: -100, text: 'hi' }],
        },
      ],
    });
    assert.equal(lyrics.lines[0].time, 0);
    assert.equal(lyrics.lines[0].words[0].time, 0);
    assert.equal(lyrics.lines[0].words[0].endTime, 0);

    // serializePluginError produces structuredClone-safe details even with circular/function/Error values
    const circular = { ok: 1, fn: () => {}, err: new Error('boom') };
    circular.self = circular;
    const ser = serializePluginError(new PluginError('NETWORK_ERROR', 'net fail', circular));
    const cloned = structuredClone(ser);
    assert.equal(cloned.details.ok, 1);
    assert.equal(cloned.details.self, '[Circular]');
    assert.equal(cloned.details.err.message, 'boom');
    assert.equal('fn' in cloned.details, false);
  });
});
