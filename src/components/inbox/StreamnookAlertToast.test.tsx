// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StreamnookUserAlert } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p, Channel: class {} }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

import { StreamnookAlertToast } from './StreamnookAlertToast';

const alert = (patch: Partial<StreamnookUserAlert> = {}): StreamnookUserAlert => ({
  id: 'msg-1',
  room: 'symfuhny',
  open_key: 'symfuhny',
  watch_url: 'https://twitch.tv/symfuhny',
  provider: 'twitch',
  channel: 'symfuhny',
  user_id: '101',
  display_name: 'BobTheBuilder',
  member_number: 1,
  tier: 'mythic',
  body: 'yo check this out',
  mode: 'toast',
  silent: true,
  arrival_at_ms: 1760000000000,
  ...patch,
});

describe('StreamnookAlertToast', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('leads with the tier badge, then the name over the channel, then the message on its own line', () => {
    act(() => root.render(<StreamnookAlertToast alert={alert()} />));
    const badge = host.querySelector('[data-tier]');
    expect(badge?.getAttribute('data-tier')).toBe('mythic');
    expect(badge?.querySelector('img')).not.toBeNull();
    const title = host.querySelector('.truncate')!;
    const [name, channel] = [...title.children] as HTMLElement[];
    expect(name.textContent).toBe('BobTheBuilder');
    expect(name.className).toContain('font-semibold');
    expect(name.className).toContain('text-textPrimary');
    expect(channel.textContent).toBe(' in #symfuhny');
    expect(channel.className).toContain('text-textSecondary');
    expect(title.nextElementSibling?.textContent).toBe('yo check this out');
    expect(host.textContent).not.toContain('(StreamNook)');
  });

  it('draws no message line for an empty body and no tier mark for an unknown tier', () => {
    act(() => root.render(<StreamnookAlertToast alert={alert({ body: '  ', tier: 'other' })} />));
    expect(host.querySelector('.truncate')?.nextElementSibling).toBeNull();
    expect(host.querySelector('[data-tier]')).toBeNull();
  });
});
