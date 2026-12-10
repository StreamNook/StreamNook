// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import {
  paneScopeKey,
  passesLocalViews,
  useActiveLocalViews,
  useLocalChatViewStore,
  useLocalR9kActive,
  useLocalViewFilterIds,
} from './localChatViewStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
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

  it('isolates panes by composite surfaceId::channelKey without cross-channel or cross-split leakage', () => {
    expect(paneScopeKey('Forsen', 'dock')).toBe('dock::forsen');
    expect(paneScopeKey('Forsen', null)).toBe('forsen');

    const dockForsen = renderHook(() => useLocalViewFilterIds('forsen', 'dock'));
    const dockXqc = renderHook(() => useLocalViewFilterIds('xqc', 'dock'));
    const split1 = renderHook(() => useLocalViewFilterIds('forsen', 'pane:leaf1'));
    const split2 = renderHook(() => useLocalViewFilterIds('forsen', 'pane:leaf2'));

    act(() => {
      useLocalChatViewStore.getState().toggleView('forsen', 'mod', 'dock');
      useLocalChatViewStore.getState().toggleView('forsen', 'nobots', 'pane:leaf1');
    });

    expect(dockForsen.current()).toEqual(['local:mod']);
    expect(dockXqc.current()).toEqual([]);
    expect(split1.current()).toEqual(['!local:bot']);
    expect(split2.current()).toEqual([]);

    dockForsen.unmount();
    dockXqc.unmount();
    split1.unmount();
    split2.unmount();
  });

  it('keeps selector references stable across unrelated store updates and lets pane UI clear slash views', () => {
    useLocalChatViewStore.getState().setView('forsen', 'mod', true);
    const active = renderHook(() => useActiveLocalViews('forsen', 'main-chat'));
    const filterIds = renderHook(() => useLocalViewFilterIds('forsen', 'main-chat'));

    const firstActiveRef = active.current();
    const firstFilterRef = filterIds.current();
    expect(firstActiveRef).toEqual(['mod']);
    expect(firstFilterRef).toEqual(['local:mod']);

    act(() => {
      useLocalChatViewStore.getState().toggleView('otherchan', 'sub', 'dock');
    });
    expect(active.current()).toBe(firstActiveRef);
    expect(filterIds.current()).toBe(firstFilterRef);

    act(() => {
      useLocalChatViewStore.getState().toggleView('forsen', 'mod', 'main-chat');
    });
    expect(active.current()).toEqual([]);
    expect(useLocalChatViewStore.getState().views['forsen']).toEqual([]);

    act(() => {
      useLocalChatViewStore.getState().setView('forsen', 'r9k', true);
      useLocalChatViewStore.getState().setView('forsen', 'sub', true);
      useLocalChatViewStore.getState().toggleView('forsen', 'nocmds', 'main-chat');
      useLocalChatViewStore.getState().clearViews('forsen', 'main-chat');
    });
    expect(active.current()).toEqual(['r9k']);
    expect(filterIds.current()).toEqual([]);

    active.unmount();
    filterIds.unmount();
  });

  it('evaluates positive and negated local filter ids while exempting system, held, and own_send rows', () => {
    const botRow = { metadata: { rules_evaluated: true, filter_ids: ['local:bot'] } };
    const cmdRow = { metadata: { rules_evaluated: true, filter_ids: ['local:cmd'] } };
    const modRow = { metadata: { rules_evaluated: true, filter_ids: ['local:mod'] } };
    const systemRow = { metadata: { rules_evaluated: false, filter_ids: ['local:bot'] } };
    const heldRow = { automodHeld: true, metadata: { rules_evaluated: true, filter_ids: ['local:bot'] } };
    const ownSendRow = { own_send: true, metadata: { rules_evaluated: true, filter_ids: ['local:cmd'] } };

    expect(passesLocalViews(botRow, ['!local:bot'])).toBe(false);
    expect(passesLocalViews(cmdRow, ['!local:cmd'])).toBe(false);
    expect(passesLocalViews(modRow, ['local:mod', '!local:bot', '!local:cmd'])).toBe(true);
    expect(passesLocalViews(systemRow, ['local:mod', '!local:bot'])).toBe(true);
    expect(passesLocalViews(heldRow, ['local:mod', '!local:bot'])).toBe(true);
    expect(passesLocalViews(ownSendRow, ['local:mod', '!local:cmd'])).toBe(true);
  });
});
