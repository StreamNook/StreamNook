// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import {
  useLocalChatViewStore,
  useLocalR9kActive,
  useLocalViewFilterIds,
} from './localChatViewStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  useLocalChatViewStore.setState({ views: {} });
});

function renderHook<T>(hook: () => T): { current: () => T; unmount: () => void } {
  let latest: T;
  function Probe() {
    latest = hook();
    return null;
  }
  const el = document.createElement('div');
  const root = createRoot(el);
  act(() => {
    root.render(createElement(Probe));
  });
  return {
    current: () => latest!,
    unmount: () => {
      act(() => {
        root.unmount();
      });
    },
  };
}

describe('localChatViewStore', () => {
  it('filters r9k out of useLocalViewFilterIds when combined with rust local views', () => {
    useLocalChatViewStore.getState().setView('Xqc', 'mod', true);
    useLocalChatViewStore.getState().setView('xqc', 'r9k', true);

    const filters = renderHook(() => useLocalViewFilterIds('XQC'));
    const r9k = renderHook(() => useLocalR9kActive('XQC'));

    expect(filters.current()).toEqual(['local:mod']);
    expect(filters.current().join(',')).toBe('local:mod');
    expect(r9k.current()).toBe(true);

    act(() => {
      useLocalChatViewStore.getState().setView('xqc', 'r9k', false);
    });
    expect(filters.current()).toEqual(['local:mod']);
    expect(r9k.current()).toBe(false);

    filters.unmount();
    r9k.unmount();
  });

  it('tracks r9k independently on composite provider keys like kick:slug', () => {
    const twitchR9k = renderHook(() => useLocalR9kActive('slug'));
    const kickR9k = renderHook(() => useLocalR9kActive('kick:Slug'));
    const kickFilters = renderHook(() => useLocalViewFilterIds('kick:slug'));

    act(() => {
      useLocalChatViewStore.getState().setView('kick:Slug', 'r9k', true);
    });
    expect(twitchR9k.current()).toBe(false);
    expect(kickR9k.current()).toBe(true);
    expect(kickFilters.current()).toEqual([]);

    act(() => {
      useLocalChatViewStore.getState().setView('kick:slug', 'r9k', false);
    });
    expect(kickR9k.current()).toBe(false);

    twitchR9k.unmount();
    kickR9k.unmount();
    kickFilters.unmount();
  });

  it('returns empty results when channel is null or undefined', () => {
    const filters = renderHook(() => useLocalViewFilterIds(null));
    const r9k = renderHook(() => useLocalR9kActive(undefined));
    expect(filters.current()).toEqual([]);
    expect(r9k.current()).toBe(false);
    filters.unmount();
    r9k.unmount();
  });
});
