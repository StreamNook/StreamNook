// The phone cards' preview stamp: Twitch's preview CDN gets it, so a refreshed
// list shows fresh frames; Kick's thumbnail endpoint answers 400 to a query it
// does not know, so its previews never get it (SN-755).
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('../utils/logger', () => ({ Logger: { debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { previewStamp, stampedPreview } from './followRefresh';

describe('stampedPreview', () => {
  it('sizes and stamps a Twitch preview', () => {
    expect(
      stampedPreview('https://static-cdn.jtvnw.net/previews-ttv/live_user_xqc-{width}x{height}.jpg'),
    ).toBe(`https://static-cdn.jtvnw.net/previews-ttv/live_user_xqc-640x360.jpg?sn=${previewStamp()}`);
  });

  it('leaves a Kick preview exactly as Kick gave it (SN-755)', () => {
    const kick = 'https://web.kick.com/api/v1/channels/715/thumbnail.jpeg?height=720';
    expect(stampedPreview(kick)).toBe(kick);
  });

  it('leaves an empty or unparsable URL alone', () => {
    expect(stampedPreview('')).toBe('');
    expect(stampedPreview('not a url')).toBe('not a url');
  });
});
