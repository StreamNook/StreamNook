// @vitest-environment happy-dom
// The Closet list: press a look to wear it, see which one is on, save without typing a name.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ExternalPickerView, StreamNookPickerView } from '../../types/profileView';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invoke = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined as unknown));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));

import { ClosetLooks } from './ClosetLooks';
import { useAppStore } from '../../stores/AppStore';
import {
  isWearingLook,
  suggestLookName,
  useCosmeticsClosetStore,
  wornLookId,
  type CosmeticLook,
} from '../../stores/cosmeticsClosetStore';
import { usePicksStore } from '../../mobile/profile/picksStore';
import { t } from '../../i18n';

const keep = { mode: 'keep' } as const;
const look = (id: string, parts: Partial<CosmeticLook>): CosmeticLook => ({
  id,
  name: id,
  twitchBadge: keep,
  seventvBadge: keep,
  seventvPaint: keep,
  chatColor: keep,
  streamnookBadge: keep,
  createdAtMs: 1,
  updatedAtMs: 1,
  ...parts,
});

const ext = {
  seventv_signed_in: true,
  seventv_user_id: '7',
  paints: [
    { id: 'p1', name: 'Neon', def: { data: { layers: [], shadows: [] } }, worn: true },
    { id: 'p2', name: 'Frost', def: { data: { layers: [], shadows: [] } }, worn: false },
  ],
  seventv_badges: [],
  drops_signed_in: true,
  twitch_selectable: [{ id: 'sub', version: '3', title: 'Subscriber', image_url: 'x', is_selected: true }],
  twitch_earned: [],
  chat_clients: [],
  chat_color: '#1E90FF',
  named_colors: [],
} as unknown as ExternalPickerView;
const sn = { badges: [{ slug: 'founder', name: 'F', image_url: '', worn: true }], badge_hidden: false } as unknown as StreamNookPickerView;

const neon = look('neon', { seventvPaint: { mode: 'set', value: { id: 'p1' } } });
const full = look('full', {
  seventvPaint: { mode: 'set', value: { id: 'p1' } },
  seventvBadge: { mode: 'clear' },
  twitchBadge: { mode: 'set', value: { setId: 'sub', version: '3' } },
  chatColor: { mode: 'set', value: 'dodger_blue' },
  streamnookBadge: { mode: 'set', value: 'founder' },
});
const frost = look('frost', { seventvPaint: { mode: 'set', value: { id: 'p2' } } });

let host: HTMLElement;
let root: Root;
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const press = (el: HTMLElement) => act(async () => el.click());

beforeEach(async () => {
  invoke.mockReset();
  useAppStore.setState({ currentUser: { user_id: 'u1', login: 'me' } as never, toasts: [] });
  useCosmeticsClosetStore.setState({ looks: [frost, neon, full], applyingLookId: null });
  usePicksStore.setState({ userId: 'u1', ext, sn });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<ClosetLooks userId="u1" login="me" displayName="Me" fallbackColor="#fff" />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it('knows which look is on, and prefers the one that says the most', () => {
  expect(isWearingLook(neon, ext, sn)).toBe(true);
  expect(isWearingLook(full, ext, sn)).toBe(true);
  expect(isWearingLook(frost, ext, sn)).toBe(false);
  expect(wornLookId([frost, neon, full], ext, sn)).toBe('full');
  expect(isWearingLook(look('blank', {}), ext, sn)).toBe(false);
  expect(isWearingLook(look('bare', { streamnookBadge: { mode: 'clear' } }), ext, { ...sn, badge_hidden: true })).toBe(true);
});

it('never claims a look is on before it knows what you wear', () => {
  expect(wornLookId([neon, full], null, null)).toBeNull();
  expect(isWearingLook(look('bare', { seventvPaint: { mode: 'clear' } }), { ...ext, seventv_signed_in: false }, sn)).toBe(false);
});

it('marks the look you wear, and a press puts another one on', async () => {
  expect(host.querySelectorAll('[data-wearing="true"]')).toHaveLength(1);
  expect(button('Wearing full')?.textContent).toContain('Wearing');
  invoke.mockResolvedValueOnce({
    lookId: 'frost', lookName: 'frost', userId: 'u1', applied: ['seventv_paint'], skipped: [], failed: [],
    seventvPaint: { status: 'set', id: 'p2' }, seventvBadge: { status: 'unchanged' }, streamnookBadge: { status: 'unchanged' },
  });
  await press(button('Wear frost')!);
  expect(invoke).toHaveBeenCalledWith('cosmetics_closet_apply', { id: 'frost', userId: 'u1', login: 'me' });
  expect(button('Wearing frost')).not.toBeNull();
  expect(button('Wear full')).not.toBeNull();
});

it('saves without a name typed, under one that is free', async () => {
  expect(suggestLookName([look('x', { name: 'Neon' })], ext, t)).toBe('Neon 2');
  expect(suggestLookName([], null, t)).toBe('My look');
  invoke.mockImplementation(async (cmd, args) =>
    cmd === 'cosmetics_closet_save' ? [(args as { look: CosmeticLook }).look] : undefined,
  );
  await press(button('Save current look')!);
  const saved = invoke.mock.calls.find(([cmd]) => cmd === 'cosmetics_closet_save')![1] as { look: CosmeticLook };
  expect(saved.look.name).toBe('Neon');
});

it('puts a deleted look back where it was', async () => {
  invoke.mockImplementation(async (cmd) =>
    cmd === 'cosmetics_closet_delete' ? [neon, full] : cmd === 'cosmetics_closet_save' ? [neon, full, frost] : [frost, neon, full],
  );
  await press(button('Delete frost')!);
  const toast = useAppStore.getState().toasts.at(-1)!;
  await act(async () => toast.action!.onClick());
  expect(invoke).toHaveBeenCalledWith('cosmetics_closet_reorder', { orderedIds: ['frost', 'neon', 'full'] });
});
