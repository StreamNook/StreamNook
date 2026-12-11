// @vitest-environment happy-dom
// Run with: npm test
//
// SN-299 in Settings > Chat > Chat Behavior: the Hover pause switch and its
// Resume after line (desktop only), and the rows of that section writing one
// path each through a draft that settles by its own write number.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  // A fresh install's defaults hold no chat_render (a frontend-owned group), so each row's fallback applies.
  invoke: vi.fn(async (cmd: string) => (cmd === 'get_default_settings' ? {} : null)),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
  emitTo: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: class {},
  getCurrentWebviewWindow: () => ({ label: 'main', listen: vi.fn() }),
}));
vi.mock('../../utils/platform', async (original) => ({
  ...(await original<typeof import('../../utils/platform')>()),
  IS_MOBILE: false,
}));
type Write = { changes: Record<string, unknown>; order?: { stream: string; n: number }; done: (ok: boolean) => void };
const writes = vi.hoisted(() => [] as Write[]);
vi.mock('../../utils/settingsFields', () => ({
  setSettingsFields: (changes: Record<string, unknown>, order?: { stream: string; n: number }) =>
    new Promise<void>((resolve, reject) => {
      writes.push({ changes, order, done: (ok) => (ok ? resolve() : reject(new Error('refused'))) });
    }),
  fieldsIn: (group: string, changes: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(changes).map(([k, v]) => [`${group}.${k}`, v ?? null])),
}));
// The page's other sections and previews play no part here, and some of them
// measure layout happy-dom does not have: each draws nothing.
vi.mock('./LiveChatPreview', async (o) => ({ ...(await o<typeof import('./LiveChatPreview')>()), LiveChatPreview: () => null }));
vi.mock('../plugins/PanelChannelList', async (o) => ({ ...(await o<typeof import('../plugins/PanelChannelList')>()), default: () => null }));
vi.mock('./HighlightPhrasesSettings', async (o) => ({ ...(await o<typeof import('./HighlightPhrasesSettings')>()), default: () => null }));
vi.mock('./BuiltInHighlightsSettings', async (o) => ({ ...(await o<typeof import('./BuiltInHighlightsSettings')>()), default: () => null }));
vi.mock('./UserHighlightsSettings', async (o) => ({ ...(await o<typeof import('./UserHighlightsSettings')>()), default: () => null }));
vi.mock('./BadgeHighlightsSettings', async (o) => ({ ...(await o<typeof import('./BadgeHighlightsSettings')>()), default: () => null }));
vi.mock('./HighlightAppearanceSettings', async (o) => ({ ...(await o<typeof import('./HighlightAppearanceSettings')>()), default: () => null }));
vi.mock('./UserOverridesSettings', async (o) => ({ ...(await o<typeof import('./UserOverridesSettings')>()), default: () => null }));
vi.mock('./UserCommandsSettings', async (o) => ({ ...(await o<typeof import('./UserCommandsSettings')>()), default: () => null }));
vi.mock('./ChatBurstSettings', async (o) => ({ ...(await o<typeof import('./ChatBurstSettings')>()), default: () => null }));
vi.mock('./RemindersSettings', async (o) => ({ ...(await o<typeof import('./RemindersSettings')>()), default: () => null }));
vi.mock('./SpellcheckDictionary', async (o) => ({ ...(await o<typeof import('./SpellcheckDictionary')>()), default: () => null }));
vi.mock('./IgnoredPhrasesSettings', async (o) => ({ ...(await o<typeof import('./IgnoredPhrasesSettings')>()), default: () => null }));
vi.mock('./CustomSoundsSettings', async (o) => ({ ...(await o<typeof import('./CustomSoundsSettings')>()), default: () => null }));
vi.mock('./ImageUploadSettings', async (o) => ({ ...(await o<typeof import('./ImageUploadSettings')>()), default: () => null }));
vi.mock('./SavedFiltersSettings', async (o) => ({ ...(await o<typeof import('./SavedFiltersSettings')>()), default: () => null }));
vi.mock('../mentions/MentionPins', async (o) => ({ ...(await o<typeof import('../mentions/MentionPins')>()), MentionPinsBlock: () => null }));
vi.mock('./ProfilePicturePreview', async (o) => ({ ...(await o<typeof import('./ProfilePicturePreview')>()), ProfilePicturePreview: () => null }));
vi.mock('./ChatPreview', async (o) => ({
  ...(await o<typeof import('./ChatPreview')>()),
  BadgeFoldPreview: () => null,
  DeletedMessagePreview: () => null,
  EmoteWordsPreview: () => null,
  EventRowPreview: () => null,
  InboxButtonPreview: () => null,
  MentionPreview: () => null,
  MentionRowPreview: () => null,
  MessageLayoutPreview: () => null,
  RedemptionRowPreview: () => null,
  RoomModesPreview: () => null,
  SettingPreview: () => null,
}));

import ChatSettings from './ChatSettings';
import { setPrimitiveTranslator } from './_primitives';
import { useSettingsFieldDraft } from './useSettingsFieldDraft';
import { useAppStore } from '../../stores/AppStore';
import { useClientCapabilities } from '../../stores/clientCapabilitiesStore';
import type { ChatRenderSettings, Settings } from '../../types';

let host: HTMLElement;
let root: Root;
const loadSettings = vi.fn(async () => {});
const DEFAULT_TRANSLATE = (_id: string, fallback: string) => fallback;

const setRender = (render: Partial<ChatRenderSettings>) =>
  act(() =>
    useAppStore.setState((s) => ({
      settings: { ...s.settings, chat_render: { ...s.settings.chat_render, ...render } } as Settings,
    })),
  );

beforeEach(() => {
  writes.length = 0;
  loadSettings.mockClear();
  useAppStore.setState({ loadSettings });
  setRender({
    pause_on: 'scroll',
    pause_resume_ms: 750,
    pause_hold_while_hovered: false,
    smooth_scroll_on_resume: true,
    message_buffer_cap: 100,
  });
  act(() => useClientCapabilities.setState({ hover_pause: true }));
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  setPrimitiveTranslator(
    () => () => {},
    () => DEFAULT_TRANSLATE,
  );
  vi.restoreAllMocks();
});

const mount = () => act(() => root.render(<ChatSettings hidePlacement />));
const row = (title: string) => host.querySelector(`[data-setting-row^="${title}"]`) as HTMLElement | null;
const toggle = (title: string) => row(title)!.querySelector('[role="switch"]') as HTMLButtonElement;
const checked = (title: string) => toggle(title).getAttribute('aria-checked');
const click = (el: Element) => act(() => (el as HTMLElement).click());
const settle = (w: Write, ok = true) =>
  act(async () => {
    w.done(ok);
  });
const setRange = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('the Hover pause row', () => {
  // Fails if phones draw a hover setting, or it is a segmented control.
  it('is a switch, off by default, only where the build has hover pause', () => {
    act(() => useClientCapabilities.setState({ hover_pause: false }));
    mount();
    expect(row('Hover pause')).toBeNull();
    act(() => useClientCapabilities.setState({ hover_pause: true }));
    expect(row('Hover pause')).not.toBeNull();
    expect(checked('Hover pause')).toBe('false');
    expect(host.textContent).not.toContain('Resume after');
  });

  // Fails if it writes the whole group, or the delay line shows while off.
  it('turns on by writing its one path, numbered, and shows Resume after while on', () => {
    mount();
    click(toggle('Hover pause'));
    expect(writes).toHaveLength(1);
    expect(writes[0].changes).toEqual({ 'chat_render.pause_on': 'hover' });
    expect(writes[0].order?.stream.startsWith('chat_render.pause_on:')).toBe(true);
    expect(checked('Hover pause')).toBe('true');
    expect(host.textContent).toContain('Resume after');
  });

  // Fails if a string lands in settings and the Rust default (a number) disagrees.
  it('stores the delay as a number', () => {
    setRender({ pause_on: 'hover' });
    mount();
    const option = Array.from(row('Hover pause')!.querySelectorAll('button')).find((b) => b.textContent === '2.5s')!;
    click(option);
    expect(writes.at(-1)?.changes).toEqual({ 'chat_render.pause_resume_ms': 2500 });
  });

  it('hides Stay paused while hovered while Hover pause is off, writes its path on toggle, and flips dynamic descriptions with live en-US.ftl', () => {
    const ftl = readFileSync(resolve(__dirname, '../../../src-tauri/crates/sn-i18n/locales/en-US.ftl'), 'utf8');
    const catalog = new Map<string, string>();
    for (const line of ftl.split(/\r?\n/)) {
      const m = /^([a-z0-9-]+)\s*=\s*(.+)$/.exec(line);
      if (m) catalog.set(m[1], m[2]);
    }
    const translate = (id: string, fallback: string) => catalog.get(id) ?? fallback;
    setPrimitiveTranslator(
      () => () => {},
      () => translate,
    );

    mount();
    expect(row('Stay paused while hovered')).toBeNull();
    expect(row('Hover pause')!.textContent).toContain('once you move away or keep still.');

    setRender({ pause_on: 'hover', pause_hold_while_hovered: false });
    expect(row('Stay paused while hovered')).not.toBeNull();
    expect(checked('Stay paused while hovered')).toBe('false');
    expect(row('Hover pause')!.textContent).toContain('once you move away or keep still.');
    expect(row('Resume after')!.textContent).toContain('after your mouse stops or leaves before it moves again.');

    click(toggle('Stay paused while hovered'));
    expect(writes.at(-1)?.changes).toEqual({ 'chat_render.pause_hold_while_hovered': true });
    expect(checked('Stay paused while hovered')).toBe('true');
    expect(row('Hover pause')!.textContent).toContain('then picks up again once you move away.');
    expect(row('Hover pause')!.textContent).not.toContain('or keep still');
    expect(row('Resume after')!.textContent).toContain('after your mouse leaves before it moves again.');
    expect(row('Resume after')!.textContent).not.toContain('stops or leaves');
  });

  it('prefers descKey over slug keys on SubControl so dynamic descriptions never get shadowed', () => {
    const ftl = readFileSync(resolve(__dirname, '../../../src-tauri/crates/sn-i18n/locales/en-US.ftl'), 'utf8');
    const catalog = new Map<string, string>();
    for (const line of ftl.split(/\r?\n/)) {
      const m = /^([a-z0-9-]+)\s*=\s*(.+)$/.exec(line);
      if (m) catalog.set(m[1], m[2]);
    }
    catalog.set('settings-sub-resume-after-desc', 'SHADOWED_SLUG_DESC');
    const translate = (id: string, fallback: string) => catalog.get(id) ?? fallback;
    setPrimitiveTranslator(
      () => () => {},
      () => translate,
    );

    setRender({ pause_on: 'hover', pause_hold_while_hovered: true });
    mount();
    expect(row('Resume after')!.textContent).toContain('after your mouse leaves before it moves again.');
    expect(row('Resume after')!.textContent).not.toContain('SHADOWED_SLUG_DESC');
  });
});

describe('drafts settle by write number', () => {
  // Fails if a store-compare clear flips back on the first answer, or never clears when the store differs.
  it('Smooth resume shows each quick click at once and clears only with its latest write', async () => {
    mount();
    click(toggle('Smooth resume'));
    click(toggle('Smooth resume'));
    click(toggle('Smooth resume'));
    expect(writes.map((w) => w.changes)).toEqual([
      { 'chat_render.smooth_scroll_on_resume': false },
      { 'chat_render.smooth_scroll_on_resume': true },
      { 'chat_render.smooth_scroll_on_resume': false },
    ]);
    expect(writes[1].order!.n).toBe(writes[0].order!.n + 1);
    expect(writes[2].order!.n).toBe(writes[1].order!.n + 1);
    expect(new Set(writes.map((w) => w.order!.stream)).size).toBe(1);
    expect(checked('Smooth resume')).toBe('false');
    // Older writes answering, done or refused, leave the latest choice drawn.
    await settle(writes[0]);
    expect(checked('Smooth resume')).toBe('false');
    await settle(writes[1], false);
    expect(checked('Smooth resume')).toBe('false');
    expect(loadSettings).not.toHaveBeenCalled();
    // The store says otherwise meanwhile: the draft still wins until its own write answers.
    setRender({ smooth_scroll_on_resume: true });
    expect(checked('Smooth resume')).toBe('false');
    await settle(writes[2]);
    expect(loadSettings).toHaveBeenCalledTimes(1);
    expect(checked('Smooth resume')).toBe('true');
    // A refused latest write clears too.
    click(toggle('Smooth resume'));
    expect(checked('Smooth resume')).toBe('false');
    await settle(writes[3], false);
    expect(checked('Smooth resume')).toBe('true');
  });

  // Fails if a reset shows the stale draft, or numbers below the writes before it.
  it('Message history drags on one stream and its reset arrow writes the default with the next number', async () => {
    setRender({ message_buffer_cap: 300 });
    mount();
    const slider = row('Message history')!.querySelector('input[type="range"]') as HTMLInputElement;
    setRange(slider, '500');
    expect(writes.at(-1)?.changes).toEqual({ 'chat_render.message_buffer_cap': 500 });
    expect(row('Message history')!.getAttribute('data-setting-row')).toBe('Message history: 500 messages');
    const reset = row('Message history')!.querySelector('button[aria-label="Reset to default"]') as HTMLButtonElement;
    click(reset);
    expect(writes.at(-1)?.changes).toEqual({ 'chat_render.message_buffer_cap': 100 });
    expect(writes.at(-1)!.order!.n).toBe(writes.at(-2)!.order!.n + 1);
    expect(row('Message history')!.getAttribute('data-setting-row')).toBe('Message history: 100 messages');
  });

  // Fails if the copy does not say a hover thaw glides too.
  it('Smooth resume says a hover pause ending glides too, where there is one', () => {
    mount();
    expect(row('Smooth resume')!.textContent).toContain('a hover pause ends');
    act(() => useClientCapabilities.setState({ hover_pause: false }));
    expect(row('Smooth resume')!.textContent).toContain('when you click Resume; auto-scroll');
  });
});

describe('the draft hook', () => {
  let hook: { draft: number | null; write: (value: number) => void } | null = null;
  function Probe() {
    const value = useSettingsFieldDraft<number>('chat_render.message_buffer_cap');
    useLayoutEffect(() => {
      hook = value;
    });
    return null;
  }

  // Fails if render mints ids or reads the clock, or two pages share a stream.
  it('mints its stream and first number in the first write, one stream per page', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(5_000);
    const uuid = vi
      .spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000002');
    act(() => root.render(<Probe />));
    act(() => root.render(<Probe />));
    expect(now).not.toHaveBeenCalled();
    expect(uuid).not.toHaveBeenCalled();
    act(() => hook!.write(300));
    act(() => hook!.write(310));
    expect(writes.map((w) => w.order)).toEqual([
      { stream: 'chat_render.message_buffer_cap:00000000-0000-4000-8000-000000000001', n: 5_001 },
      { stream: 'chat_render.message_buffer_cap:00000000-0000-4000-8000-000000000001', n: 5_002 },
    ]);
    act(() => root.render(<span />));
    act(() => root.render(<Probe />));
    act(() => hook!.write(320));
    expect(writes[2].order!.stream).toBe('chat_render.message_buffer_cap:00000000-0000-4000-8000-000000000002');
    expect(hook!.draft).toBe(320);
  });
});

describe('no group writes in Chat Behavior', () => {
  const read = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');

  // Guard: a popout's stale copy must never write the group back.
  it('writes each chat_render path through its own draft', () => {
    const page = read('ChatSettings.tsx');
    expect(page).not.toContain('chat_render: { ...settings.chat_render');
    expect(page).not.toContain('setRender');
    for (const path of [
      'chat_render.pause_on',
      'chat_render.pause_hold_while_hovered',
      'chat_render.pause_resume_ms',
      'chat_render.smooth_scroll_on_resume',
      'chat_render.message_buffer_cap',
      'chat_render.batch_duration_ms',
    ]) {
      expect(page).toMatch(new RegExp(`useSettingsFieldDraft<\\w+>\\('${path.replace('.', '\\.')}'\\)`));
    }
    const hook = read('useSettingsFieldDraft.ts');
    expect(hook).toContain('setSettingsFields({ [path]: value }, order)');
    const write = hook.slice(hook.indexOf('const write = useCallback('));
    for (const impure of ['Date.now(', 'randomUUID(']) {
      expect(hook.indexOf(impure)).toBeGreaterThan(hook.indexOf('const write = useCallback('));
      expect(write).toContain(impure);
    }
    expect(hook).not.toContain('startTransition');
  });
});
