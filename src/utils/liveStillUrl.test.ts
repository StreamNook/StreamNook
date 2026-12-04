import { describe, expect, it } from 'vitest';
import { liveStillUrl } from './mediaGlow';

// macOS reads a live stream's colour from this image instead of the live
// picture (the watch page freeze), so it has to be one Rust will fetch.
describe('liveStillUrl', () => {
  it('is the Twitch preview for the login, lowercased, on a host Rust samples', () => {
    expect(liveStillUrl('twitch', 'FlasH_Sr')).toBe(
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_flash_sr-320x180.jpg',
    );
  });

  it('is null where the address is not known from the login alone', () => {
    expect(liveStillUrl('kick', 'someone')).toBeNull();
    expect(liveStillUrl('twitch', '')).toBeNull();
    expect(liveStillUrl(undefined, 'someone')).toBeNull();
  });
});
