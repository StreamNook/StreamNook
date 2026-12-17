import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import type { AdSource } from '../stores/AppStore';
import type { PlaybackStreamStatus } from '../stores/playbackStatus';
import { adNote, shouldReshowNote, statsSourceLabel } from './adNote';
import loadingWidgetSource from '../components/LoadingWidget.tsx?raw';

const plugin: AdSource = { mode: 'plugin', entitled: false };
const live = (over: Partial<PlaybackStreamStatus>): PlaybackStreamStatus => ({
  stream_id: 'solo',
  channel: 'chan',
  state: 'protected',
  via: 'shared',
  ...over,
});

describe('adNote rows', () => {
  it('protected', () => {
    expect(adNote(plugin, live({}), '1080p60', '1080p60', t)).toEqual({
      tone: 'good',
      title: 'Ad-free',
      body: 'Ads are blocked on this stream.',
      extra: null,
    });
  });

  it('protected through your own proxy or own server', () => {
    const n = adNote(plugin, live({ via: 'own' }), null, null, t);
    expect([n.title, n.body]).toEqual(['Ad-free', 'Ads are blocked through your own proxy.']);
    const server = adNote(plugin, live({ via: 'own-server' }), null, null, t);
    expect([server.title, server.body]).toEqual(['Ad-free', 'Ads are blocked through your own proxy.']);
  });

  it('protected on a backup', () => {
    const n = adNote(plugin, live({ via: 'backup' }), null, null, t);
    expect([n.tone, n.title, n.body]).toEqual(['good', 'Ad-free', 'Ad break skipped.']);
  });

  it('exposed with no source', () => {
    const n = adNote(plugin, live({ state: 'exposed', reason: 'no-source' }), null, null, t);
    expect([n.tone, n.title, n.body]).toEqual([
      'warn',
      'Ads may show',
      "Ad-Free couldn't reach a clean source for this stream.",
    ]);
  });

  it('exposed while an ad is showing', () => {
    const n = adNote(plugin, live({ state: 'exposed', reason: 'showing-ad' }), null, null, t);
    expect([n.tone, n.title, n.body]).toEqual(['warn', 'Ads may show', 'An ad got through on this break.']);
  });

  it('an old plugin reporting no-source without a live status', () => {
    const n = adNote({ ...plugin, reason: 'no-source' }, null, null, null, t);
    expect([n.tone, n.title, n.body]).toEqual([
      'warn',
      'Ads may show',
      "Ad-Free couldn't reach a clean source for this stream.",
    ]);
  });

  it('off', () => {
    const n = adNote({ mode: 'auth-only', entitled: false }, live({ state: 'off' }), null, null, t);
    expect([n.title, n.body]).toEqual(['Direct stream', 'Ad-Free is off, so ads may appear.']);
  });

  it('plugin mode with no live status keeps the old words', () => {
    const n = adNote(plugin, null, null, null, t);
    expect([n.tone, n.title, n.body]).toEqual(['good', 'Ad-free', 'Ads are blocked on this stream.']);
  });

  it('auth-only with no plugin', () => {
    const n = adNote({ mode: 'auth-only', entitled: false }, null, null, null, t);
    expect([n.title, n.body]).toEqual(['Direct stream', 'Ads may appear on this stream.']);
  });

  it('turbo and subscribed', () => {
    const turbo = adNote({ mode: 'turbo', entitled: true }, null, null, null, t);
    expect([turbo.tone, turbo.title, turbo.body]).toEqual([
      'good',
      'Ad-free via Twitch Turbo',
      'Playing straight from Twitch.',
    ]);
    const sub = adNote({ mode: 'subscribed', entitled: true }, null, null, null, t);
    expect(sub.title).toBe('Ad-free via your subscription');
  });

  it('the quality fallback line', () => {
    expect(adNote(plugin, null, '720p60', '1080p60', t).extra).toBe("Playing 720p60. 1080p60 isn't offered on this stream.");
    expect(adNote(plugin, null, '480p30', '480', t).extra).toBeNull();
  });
});

describe('stats labels', () => {
  it('names every state', () => {
    expect(statsSourceLabel(plugin, live({}), t)).toBe('Ad-free');
    expect(statsSourceLabel(plugin, live({ via: 'backup' }), t)).toBe('Ad-free (backup)');
    expect(statsSourceLabel(plugin, live({ state: 'exposed', reason: 'no-source' }), t)).toBe('Ads may show');
    expect(statsSourceLabel({ mode: 'turbo', entitled: true }, null, t)).toBe('Turbo (direct)');
    expect(statsSourceLabel({ mode: 'subscribed', entitled: true }, null, t)).toBe('Sub (direct)');
    expect(statsSourceLabel({ mode: 'auth-only', entitled: false }, null, t)).toBe('Direct (ads)');
  });
});

describe('the note re-show', () => {
  const GAP = 60_000;

  it('fires only when things get worse', () => {
    expect(shouldReshowNote('good', 'warn', 0, GAP)).toBe(true);
  });

  it('never fires on recovery', () => {
    expect(shouldReshowNote('warn', 'good', 0, GAP * 10)).toBe(false);
  });

  it('never fires when the tone is unchanged, as with counter-only changes', () => {
    expect(shouldReshowNote('good', 'good', 0, GAP * 10)).toBe(false);
    expect(shouldReshowNote('warn', 'warn', 0, GAP * 10)).toBe(false);
  });

  it('fires at most once per 60 seconds', () => {
    expect(shouldReshowNote('good', 'warn', 0, GAP - 1)).toBe(false);
  });

  it('does not fire for the first note of a stream', () => {
    expect(shouldReshowNote(null, 'warn', 0, GAP * 10)).toBe(false);
  });
});

describe('LoadingWidget', () => {
  it('has no showProxyNote', () => {
    expect(loadingWidgetSource).not.toContain('showProxyNote');
    expect(loadingWidgetSource).not.toContain('TTV LOL');
  });

  it('does not blur the video behind the loading screen (SN-711)', () => {
    expect(loadingWidgetSource).not.toContain('backdrop-blur');
  });
});
