import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHAT_HEADER,
  lookWidgets,
  addChatHeaderWidget,
  chatHeaderGroups,
  chatHeaderLayout,
  hiddenChatHeaderWidgets,
  placeChatHeaderWidget,
} from './chatHeaderLayout';

describe('the chat header layout', () => {
  it('is the shipped one until something is saved, and empty when saved empty', () => {
    expect(chatHeaderLayout(undefined)).toBe(DEFAULT_CHAT_HEADER);
    expect(chatHeaderLayout(null)).toBe(DEFAULT_CHAT_HEADER);
    expect(chatHeaderLayout([])).toEqual([]);
  });

  it('drops names it does not know and repeats', () => {
    expect(chatHeaderLayout(['menu', 'gone', 'viewers', 'menu', 'toString'])).toEqual(['menu', 'viewers']);
  });

  it('shares a capsule between neighbours of one kind', () => {
    expect(chatHeaderGroups(['platforms', 'filter', 'menu', 'viewers', 'uptime', 'pinned'])).toEqual([
      { key: 'platforms', kind: 'own', widgets: ['platforms'] },
      { key: 'buttons-0', kind: 'buttons', widgets: ['filter', 'menu'] },
      { key: 'numbers-0', kind: 'numbers', widgets: ['viewers', 'uptime'] },
      { key: 'buttons-1', kind: 'buttons', widgets: ['pinned'] },
    ]);
  });

  it('puts viewers without a count among the buttons', () => {
    expect(chatHeaderGroups(['filter', 'viewers', 'menu'], false).map((group) => group.widgets)).toEqual([
      ['filter', 'viewers', 'menu'],
    ]);
  });

  it('moves, adds and takes out', () => {
    expect(placeChatHeaderWidget(['filter', 'viewers', 'menu'], 'menu', 0)).toEqual(['menu', 'filter', 'viewers']);
    expect(placeChatHeaderWidget(['filter'], 'translate', 1)).toEqual(['filter', 'translate']);
    expect(placeChatHeaderWidget(['filter', 'menu'], 'filter', null)).toEqual(['menu']);
    expect(hiddenChatHeaderWidgets(DEFAULT_CHAT_HEADER)).toEqual([
      'identity', 'profiles', 'filter', 'uptime', 'speed', 'drops', 'translate', 'search', 'textsize', 'dock', 'popout', 'float',
    ]);
  });

  it('keeps in "Look and filter" only what has no button of its own', () => {
    expect(lookWidgets(DEFAULT_CHAT_HEADER)).toEqual(['identity', 'profiles', 'filter']);
    expect(lookWidgets(['look', 'filter', 'menu'])).toEqual(['identity', 'profiles']);
  });

  it('adds a piece beside its own kind and before More', () => {
    expect(addChatHeaderWidget(['filter', 'viewers', 'menu'], 'speed')).toEqual(['filter', 'viewers', 'speed', 'menu']);
    expect(addChatHeaderWidget(['filter', 'viewers', 'menu'], 'search')).toEqual(['filter', 'search', 'viewers', 'menu']);
    expect(addChatHeaderWidget(['viewers', 'menu'], 'drops')).toEqual(['viewers', 'drops', 'menu']);
    expect(addChatHeaderWidget(['filter'], 'menu')).toEqual(['filter', 'menu']);
    expect(addChatHeaderWidget([], 'menu')).toEqual(['menu']);
  });
});
