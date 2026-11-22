import { beforeEach, describe, expect, it, vi } from 'vitest';
import golden from '../utils/clipSession.golden.json';

const invoke = vi.fn(async (_cmd: string, _args?: Record<string, unknown>): Promise<unknown> => null);
vi.mock('@tauri-apps/api/core', () => ({ invoke: (cmd: string, args?: Record<string, unknown>) => invoke(cmd, args) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({ listen: async () => () => {} }),
}));

const { applyClipState, sendClipDraft, finishClip, useClipSessionStore, SESSION_VIEW_KEYS } = await import(
  './clipSessionStore'
);

const view = (id: number, phase = 'editing') => ({ ...golden.entries[1].view!, id, phase }) as never;

beforeEach(() => {
  useClipSessionStore.setState({ state: { rev: 0, view: null, finishing: 0 } });
  invoke.mockReset();
});

describe('the clip session mirror', () => {
  it('keeps the newest revision, whichever arrives first (an event or a read)', () => {
    applyClipState({ rev: 5, view: view(1, 'made'), finishing: 0 });
    // A read answered before the event but delivered after it: older, dropped.
    applyClipState({ rev: 3, view: view(1, 'preparing'), finishing: 0 });
    expect(useClipSessionStore.getState().state.view?.phase).toBe('made');
    // A close is newer even though it carries no view.
    applyClipState({ rev: 6, view: null, finishing: 0 });
    expect(useClipSessionStore.getState().state.view).toBeNull();
    applyClipState({ rev: 6, view: view(2), finishing: 0 });
    expect(useClipSessionStore.getState().state.view).toBeNull();
  });

  it('knows every key Rust sends (the golden every shell decodes)', () => {
    const keys = new Set<string>();
    for (const e of golden.entries) for (const k of Object.keys(e.view ?? {})) keys.add(k);
    for (const k of Object.keys(golden.entries[3].view?.made ?? {})) void k;
    expect([...keys].sort()).toEqual([...SESSION_VIEW_KEYS].sort());
  });

  it('sends drafts and the finish one after another, numbered per editor', async () => {
    const order: string[] = [];
    let release: () => void = () => {};
    invoke.mockImplementation(async (cmd: string, args?: Record<string, unknown>) => {
      order.push(`${cmd}:${String(args?.seq ?? '')}`);
      if (cmd === 'clip_draft' && args?.seq === 1) await new Promise<void>((r) => (release = r));
      return { rev: order.length, view: null, finishing: 0 };
    });
    const first = sendClipDraft(9, { start: 10, end: 40 });
    const second = sendClipDraft(9, { title: 'x' });
    const done = finishClip(9, 10, 30, 'x');
    await Promise.resolve();
    expect(order).toEqual(['clip_draft:1']);
    release();
    await Promise.all([first, second, done]);
    expect(order).toEqual(['clip_draft:1', 'clip_draft:2', 'clip_finish:']);
  });

  it('never sends a number JSON cannot carry', async () => {
    invoke.mockResolvedValue({ rev: 1, view: null, finishing: 0 });
    await finishClip(3, NaN, Infinity, 't');
    expect(invoke).toHaveBeenCalledWith('clip_finish', { id: 3, start: null, length: null, title: 't' });
  });
});
