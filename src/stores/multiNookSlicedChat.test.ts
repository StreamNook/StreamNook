import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MultiNookSlot } from '../types';
import { slicesHaveOwnChat } from './multiNookStore';

function slot(id: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return { id, channelLogin: id, volume: 1, muted: true, isFocused: false, ...over };
}

const two = [slot('a'), slot('b')];

describe('Sliced gives each tile its own chat, so the docked chat steps aside (SN-826)', () => {
  it('owns the chat with two tiles in Sliced', () => {
    expect(slicesHaveOwnChat({ slots: two, maximizedSlotId: null }, 'sliced')).toBe(true);
  });

  it('hands the chat back while one tile fills the space', () => {
    expect(slicesHaveOwnChat({ slots: two, maximizedSlotId: 'a' }, 'sliced')).toBe(false);
  });

  it('keeps owning it when the filling tile is popped out and another is still on the grid', () => {
    const slots = [slot('a', { poppedOut: true }), slot('b')];
    expect(slicesHaveOwnChat({ slots, maximizedSlotId: 'a' }, 'sliced')).toBe(true);
  });

  it('does not own it with no tile on the grid', () => {
    const slots = [slot('a', { isMinimized: true }), slot('b', { poppedOut: true })];
    expect(slicesHaveOwnChat({ slots, maximizedSlotId: null }, 'sliced')).toBe(false);
  });

  it('does not own it in the other layouts', () => {
    expect(slicesHaveOwnChat({ slots: two, maximizedSlotId: null }, 'main_row')).toBe(false);
    expect(slicesHaveOwnChat({ slots: two, maximizedSlotId: null }, undefined)).toBe(false);
  });

  it('never mounts the docked chat next to the slice chats', () => {
    const app = readFileSync(resolve(__dirname, '../App.tsx'), 'utf8');
    expect(app).toContain('slicesHaveOwnChat(s, nookLayoutMode)');
    expect(app).toMatch(/const slicesOwnChat = isMultiNookActive && nookSlicesHaveChat;/);
    expect(app).toMatch(/\{!slicesOwnChat && \(\s*<ErrorBoundary componentName="Chat"/);
    expect(app).toMatch(/autoHideActive && !slicesOwnChat \?/);
  });
});
