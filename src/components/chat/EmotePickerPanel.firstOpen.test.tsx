// @vitest-environment happy-dom
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, className }: { children?: ReactNode; className?: string }) => <div className={className}>{children}</div>,
  },
}));
vi.mock('@tauri-apps/api/core',() => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('../../services/favoriteEmoteService', () => ({
  loadFavoriteEmotes: vi.fn(async () => []),
  isFavoriteEmote: vi.fn(() => false),
  addFavoriteEmote: vi.fn(async () => {}),
  removeFavoriteEmote: vi.fn(async () => {}),
}));
vi.mock('../../services/emoteService', () => ({
  enhanceRustEmotes: (rows: unknown[]) => rows,
  getCachedEmoteUrl: () => null,
  queueEmoteForDisplayCaching: vi.fn(),
  setEmoteCacheBurst: vi.fn(),
  inlineEmoteTier: () => '2x',
  sevenTvTierUrl: (id: string) => `https://cdn.7tv.app/emote/${id}/2x.webp`,
}));
vi.mock('../../services/emoteMatch', () => ({
  matchEmotes: vi.fn(async () => ({ rows: [], total: 0, ready: true, counts: {} })),
  personalEmoteOverrides: vi.fn(async () => new Map()),
}));
vi.mock('../../services/gifService', () => ({
  getGifPickerStatus: vi.fn(async () => ({ is_enabled: false, can_use: false })),
  searchGifs: vi.fn(async () => []),
  sendGifMessage: vi.fn(async () => ({ sent: false })),
  gifSendMessage: () => '',
}));

import { EmotePickerPanel } from './EmotePickerPanel';
import { PICKER_KEEP_WARM_MS } from './pickerKeepWarm';

function Host() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button id="toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)} />
      <EmotePickerPanel open={open} onClose={() => setOpen(false)} emotes={null} isTwitch isKick={false} channelId="1" channelLogin="room" isLoadingEmotes={false} onInsert={() => {}} />
    </>
  );
}

let host: HTMLDivElement;
let root: Root;
const toggle = () => act(async () => host.querySelector<HTMLButtonElement>('#toggle')!.click());
const panelShown = () => host.querySelector('input[placeholder^="Search"]') !== null;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

it('opens on the first click after chat has been up longer than the keep-warm window', async () => {
  await act(async () => root.render(<Host />));
  await act(async () => vi.advanceTimersByTime(PICKER_KEEP_WARM_MS * 2));
  expect(panelShown()).toBe(false);
  await toggle();
  expect(panelShown()).toBe(true);
});

it('Escape in its own search box closes it', async () => {
  await act(async () => root.render(<Host />));
  await toggle();
  const search = host.querySelector<HTMLInputElement>('input[placeholder^="Search"]')!;
  await act(async () => void search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  expect(host.querySelector('#toggle')!.getAttribute('aria-expanded')).toBe('false');
});
