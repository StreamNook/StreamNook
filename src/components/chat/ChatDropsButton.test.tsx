// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

import { applyWatchDrops, resetWatchDropsForTest, type WatchDropsSnapshot } from '../../stores/watchDropsStore';
import ChatDropsButton from './ChatDropsButton';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const snapshot = (rev: number, percent: number) =>
  ({
    rev,
    view: {
      channel_id: '2', login: 'papaplatte', game_id: '1', game_name: 'Rust', more: 0, more_art: [], campaigns: [],
      lead: {
        campaign_id: 'c', drop_id: 'a', instance_id: null, name: 'Rust hoodie', image: '', trailing: '', status: '34m to watch',
        line: '', percent, complete: percent === 100, claim_label: 'Claim', spoken: 'Rust hoodie, 34 minutes left',
      },
    },
  }) as unknown as WatchDropsSnapshot;

let host: HTMLDivElement;
let root: Root;
const button = () => document.querySelector('[data-chat-drops-button]');
const mount = (channelId: string, login: string) =>
  act(async () => root.render(<ChatDropsButton channelId={channelId} login={login} />));

beforeEach(() => {
  resetWatchDropsForTest();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it('is absent until there is something to earn here', async () => {
  await mount('2', 'papaplatte');
  expect(button()).toBeNull();
  await act(async () => void applyWatchDrops(snapshot(1, 72)));
  expect(button()?.textContent).toBe('72%');
  expect(button()?.getAttribute('aria-label')).toBe('Rust hoodie, 34 minutes left');
});

it("never shows another channel's drops", async () => {
  await mount('3', 'someone');
  await act(async () => void applyWatchDrops(snapshot(1, 72)));
  expect(button()).toBeNull();
});
