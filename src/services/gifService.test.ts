import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

import { getLocaleSnapshot } from '../i18n';
import { gifSendMessage } from './gifService';

const t = getLocaleSnapshot().t;

describe('gifSendMessage', () => {
  it('says nothing for a GIF that went out', () => {
    expect(gifSendMessage({ sent: true, error: null, seconds_until_can_send: 0 }, t)).toBe('');
  });

  it("names Twitch's security check when it refused the send", () => {
    expect(gifSendMessage({ sent: false, error: 'IntegrityCheckFailed', seconds_until_can_send: 0 }, t)).toMatch(/security check/);
  });

  it('keeps the cooldown and the generic refusal', () => {
    expect(gifSendMessage({ sent: false, error: 'RATE_LIMITED', seconds_until_can_send: 9 }, t)).toMatch(/9/);
    expect(gifSendMessage({ sent: false, error: 'GRAPHQL_ERROR', seconds_until_can_send: 0 }, t)).toBe('That GIF could not be sent.');
  });

  it('speaks through the translator, never fixed English', () => {
    const keys: string[] = [];
    const spy = Object.assign((id: string) => (keys.push(id), `[${id}]`), { or: (id: string) => id });
    gifSendMessage({ sent: false, error: 'TEMPORARILY_UNAVAILABLE', seconds_until_can_send: 0 }, spy);
    gifSendMessage({ sent: false, error: 'IntegrityCheckFailed', seconds_until_can_send: 0 }, spy);
    gifSendMessage({ sent: false, error: 'RATE_LIMITED', seconds_until_can_send: 3 }, spy);
    gifSendMessage({ sent: false, error: 'GRAPHQL_ERROR', seconds_until_can_send: 0 }, spy);
    expect(keys).toEqual([
      'emote-menu-gifs-send-unavailable',
      'emote-menu-gifs-send-integrity',
      'emote-menu-gifs-send-cooldown',
      'emote-menu-gifs-send-failed',
    ]);
  });
});
