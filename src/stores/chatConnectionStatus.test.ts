// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(() => new Promise(() => {})) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));

import { chatConnectionStatus } from './chatConnectionStore';

describe('chatConnectionStatus', () => {
  it('reads Connecting before the first connect, so a cold open never says Disconnected', () => {
    expect(chatConnectionStatus({ isConnected: false, everConnected: false, error: null })).toBe('connecting');
  });
  it('reads Reconnecting once a chat that was up drops', () => {
    expect(chatConnectionStatus({ isConnected: false, everConnected: true, error: 'Connection lost' })).toBe('reconnecting');
    expect(chatConnectionStatus({ isConnected: false, everConnected: true, error: null })).toBe('reconnecting');
  });
  it('reads Disconnected when the first connect failed', () => {
    expect(chatConnectionStatus({ isConnected: false, everConnected: false, error: 'start_chat timed out' })).toBe('disconnected');
  });
  it('reads connected while up', () => {
    expect(chatConnectionStatus({ isConnected: true, everConnected: true, error: null })).toBe('connected');
  });
});
