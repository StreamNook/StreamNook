import { describe, expect, it, vi } from 'vitest';
import type { ChannelState } from '../types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(() => Promise.resolve(() => {})) }));

import { invoke } from '@tauri-apps/api/core';
import { newestSections, useChannelStateStore, watchChannel } from './channelStateStore';

const blank = (login: string): ChannelState => ({
  login,
  channel_id: '1',
  viewer_count: null,
  started_at: null,
  title: null,
  game_name: null,
  tags: null,
  viewers_at: null,
  points: null,
  points_at: null,
  bits: null,
  bits_at: null,
  pinned: [],
  pinned_at: null,
  collab: null,
  shared_chat: null,
  collab_at: null,
  relationship: null,
  relationship_at: null,
  charity: null,
  charity_at: null,
});

describe('channel state store', () => {
  it('keeps a live update that arrives before the watch call answers', async () => {
    let answer!: (s: ChannelState) => void;
    vi.mocked(invoke).mockImplementation(() => new Promise((r) => (answer = r as (s: ChannelState) => void)));
    const watching = watchChannel('summit1g', '26490481', true);
    // Rust's first fetch, announced while the watch call is still in flight.
    useChannelStateStore.getState().apply({
      section: 'viewers',
      login: 'summit1g',
      viewer_count: 5000,
      started_at: '2026-10-03T20:00:00Z',
      title: 'live',
      game_name: 'Just Chatting',
      tags: null,
      at: 10,
    });
    answer(blank('summit1g'));
    await watching;
    const s = useChannelStateStore.getState().channels.get('summit1g');
    expect(s?.viewer_count).toBe(5000);
    expect(s?.viewers_at).toBe(10);
  });

  it('a channel first seen through an update starts with unknown tags', () => {
    // Fails without `tags: null` in emptyState: a hint-less channel would read as known-none.
    expect(blank('x').tags).toBeNull();
    useChannelStateStore.setState({ channels: new Map() });
    vi.mocked(invoke).mockImplementation(() => new Promise(() => {}));
    void watchChannel('fresh', '1', true);
    useChannelStateStore.getState().apply({ section: 'points', login: 'fresh', points: null, at: 1 });
    expect(useChannelStateStore.getState().channels.get('fresh')?.tags).toBeNull();
  });

  it('ignores updates for channels this window does not watch', () => {
    useChannelStateStore.getState().apply({ section: 'points', login: 'nobody', points: null, at: 1 });
    expect(useChannelStateStore.getState().channels.has('nobody')).toBe(false);
  });

  it('a newer answer replaces an older section', () => {
    const prev = { ...blank('a'), viewer_count: 1, viewers_at: 5 };
    const incoming = { ...blank('a'), viewer_count: 2, viewers_at: 9 };
    expect(newestSections(prev, incoming).viewer_count).toBe(2);
    expect(newestSections(incoming, prev).viewer_count).toBe(2);
  });

  it('keeps a relationship push newer than the watch answer', () => {
    const rel = { following: true, subscribed: false, has_sub_history: false, cumulative_months: 0, badge_url: null };
    const prev = { ...blank('a'), relationship: rel, relationship_at: 9 };
    const incoming = { ...blank('a'), relationship: { ...rel, following: false }, relationship_at: 4 };
    expect(newestSections(prev, incoming).relationship?.following).toBe(true);
    expect(newestSections(prev, incoming).relationship_at).toBe(9);
  });

  const viewers = (login: string, tags: string[] | null, at: number) => ({
    section: 'viewers' as const,
    login,
    viewer_count: 10,
    started_at: '2026-11-23T10:00:00Z',
    title: 't',
    game_name: 'Art',
    tags,
    at,
  });

  it('a viewers update sets the tags and keeps an equal list by identity', () => {
    // Fails without the field: `apply` drops the tags, or a fresh array each minute collapses an expanded row.
    useChannelStateStore.setState({ channels: new Map([['tagged', blank('tagged')]]) });
    useChannelStateStore.getState().apply(viewers('tagged', ['English', 'Chill'], 1));
    const first = useChannelStateStore.getState().channels.get('tagged')?.tags;
    expect(first).toEqual(['English', 'Chill']);
    useChannelStateStore.getState().apply(viewers('tagged', ['English', 'Chill'], 2));
    expect(useChannelStateStore.getState().channels.get('tagged')?.tags).toBe(first);
    useChannelStateStore.getState().apply(viewers('tagged', ['English'], 3));
    expect(useChannelStateStore.getState().channels.get('tagged')?.tags).toEqual(['English']);
    useChannelStateStore.getState().apply(viewers('tagged', null, 4));
    expect(useChannelStateStore.getState().channels.get('tagged')?.tags).toBeNull();
  });

  it('newestSections keeps the newer tags, and an equal list by identity', () => {
    const tags = ['English'];
    const prev = { ...blank('a'), tags, viewers_at: 9 };
    const older = { ...blank('a'), tags: ['Old'], viewers_at: 4 };
    expect(newestSections(prev, older).tags).toBe(tags);
    const newer = { ...blank('a'), tags: ['English'], viewers_at: 12 };
    expect(newestSections(prev, newer).tags).toBe(tags);
    const changed = { ...blank('a'), tags: ['Chill'], viewers_at: 12 };
    expect(newestSections(prev, changed).tags).toEqual(['Chill']);
  });
});
