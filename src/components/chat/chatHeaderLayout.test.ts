import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHAT_HEADER,
  chatHeaderGroups,
  chatHeaderHidden,
  chatHeaderRows,
  pickedChatHeader,
  savedChatHeader,
  type ChatHeaderWidget,
} from './chatHeaderLayout';

describe('the bar above chat', () => {
  it('is the shipped one until something is saved', () => {
    expect(pickedChatHeader(undefined)).toBe(DEFAULT_CHAT_HEADER);
    expect(pickedChatHeader(null)).toBe(DEFAULT_CHAT_HEADER);
    expect(chatHeaderHidden(undefined)).toBe(false);
    expect(chatHeaderHidden(null)).toBe(false);
  });

  it('drops names it does not know and repeats', () => {
    expect(pickedChatHeader(['speed', 'search', 'viewers', 'search', 'toString', 'menu'])).toEqual(['search', 'viewers']);
  });

  it('can show nothing but More without being hidden', () => {
    const saved = savedChatHeader([]);
    expect(pickedChatHeader(saved)).toEqual([]);
    expect(chatHeaderHidden(saved)).toBe(false);
  });

  it('keeps what was picked while it is hidden', () => {
    const picked: ChatHeaderWidget[] = ['search', 'viewers'];
    const saved = savedChatHeader(picked, true);
    expect(chatHeaderHidden(saved)).toBe(true);
    expect(pickedChatHeader(saved)).toEqual(picked);
    expect(chatHeaderHidden(savedChatHeader(picked))).toBe(false);
    expect(chatHeaderHidden([])).toBe(true);
  });

  it('saves the usual bar as nothing, so it follows what StreamNook ships', () => {
    expect(savedChatHeader(DEFAULT_CHAT_HEADER)).toBeNull();
  });

  it('lists every widget, the hidden ones where they normally sit', () => {
    expect(chatHeaderRows(DEFAULT_CHAT_HEADER)).toEqual([
      'platforms', 'viewers', 'look', 'profile', 'closet', 'pinned', 'translate', 'search', 'popout',
    ]);
    expect(chatHeaderRows(['popout', 'viewers'])).toEqual([
      'platforms', 'popout', 'viewers', 'look', 'profile', 'closet', 'pinned', 'translate', 'search',
    ]);
    expect(chatHeaderRows([])).toHaveLength(9);
  });

  it('ships as three capsules, so the buttons read as one set', () => {
    expect(chatHeaderGroups([...DEFAULT_CHAT_HEADER, 'menu']).map((group) => group.widgets)).toEqual([
      ['platforms'],
      ['viewers'],
      ['look', 'pinned', 'menu'],
    ]);
  });

  it('shares a capsule between neighbours of one kind', () => {
    expect(chatHeaderGroups(['platforms', 'look', 'search', 'viewers', 'uptime', 'pinned', 'menu'])).toEqual([
      { key: 'platforms', kind: 'own', widgets: ['platforms'] },
      { key: 'buttons-0', kind: 'buttons', widgets: ['look', 'search'] },
      { key: 'numbers-0', kind: 'numbers', widgets: ['viewers', 'uptime'] },
      { key: 'buttons-1', kind: 'buttons', widgets: ['pinned', 'menu'] },
    ]);
  });

  it('puts viewers without a count among the buttons', () => {
    expect(chatHeaderGroups(['look', 'viewers', 'menu'], false).map((group) => group.widgets)).toEqual([
      ['look', 'viewers', 'menu'],
    ]);
  });
});
