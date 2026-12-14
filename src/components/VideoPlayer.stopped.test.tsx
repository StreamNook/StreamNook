// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import { StreamStoppedCard } from './VideoPlayer';

const OLD = 'http://localhost/old.m3u8';
const NEW = 'http://localhost/new.m3u8';

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  useAppStore.setState({ streamUrl: OLD, isPlayerFullscreen: false, isRestartingStream: false, isHomeActive: false });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function Player({ onReload }: { onReload: (url: string) => void }) {
  return (
    <div className="video-player-container">
      <StreamStoppedCard stoppedUrl={OLD} onReload={onReload} />
    </div>
  );
}

describe('StreamStoppedCard', () => {
  it('says the stream stopped inside the player and reloads that stream', () => {
    const onReload = vi.fn();
    act(() => root.render(<Player onReload={onReload} />));
    const card = host.querySelector('.video-player-container [data-stream-stopped]');
    expect(card?.textContent).toContain('The stream stopped and could not restart on its own.');
    act(() => (card?.querySelector('button') as HTMLButtonElement).click());
    expect(onReload).toHaveBeenCalledWith(OLD);
  });

  it('leaves its full-screen place to globals.css, with no inline lift', () => {
    useAppStore.setState({ isPlayerFullscreen: true });
    act(() => root.render(<Player onReload={() => {}} />));
    const card = host.querySelector<HTMLElement>('[data-stream-stopped]');
    expect(card?.getAttribute('style') ?? '').not.toContain('fixed');
    expect(card?.style.zIndex).toBe('');
  });

  it('centers on the picture beside full-screen chat, by the same insets the full-screen player uses', () => {
    const css = readFileSync(resolve(__dirname, '../styles/globals.css'), 'utf8').replace(/\r\n/g, '\n');
    const card = '.video-player-container:has(.plyr--fullscreen-fallback) [data-stream-stopped]';
    expect(css).toContain(`${card} {\n  position: fixed;\n  inset: 0;\n  z-index: var(--sn-z-player-fs-badge);\n}`);
    expect(css).toContain(`html[data-fs-chat-push="right"] ${card} {\n  right: var(--fs-chat-width, 340px);\n}`);
    expect(css).toContain(`html[data-fs-chat-push="left"] ${card} {\n  left: var(--fs-chat-width, 340px);\n}`);
    const src = readFileSync(resolve(__dirname, 'VideoPlayer.tsx'), 'utf8');
    const stopped = src.slice(src.indexOf('export function StreamStoppedCard'), src.indexOf('function StreamReconnectingPill'));
    expect(stopped).not.toContain('isPlayerFullscreen');
    expect(stopped).not.toContain('--sn-z-player-fs-badge');
  });

  it('says Reloading with the button off while the restart runs', () => {
    useAppStore.setState({ isRestartingStream: true });
    act(() => root.render(<Player onReload={() => {}} />));
    const card = host.querySelector('[data-stream-stopped]');
    expect(card?.textContent).toContain('Reloading');
    expect(card?.textContent).not.toContain('could not restart');
    expect((card?.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('comes back with its stopped words when the restart settles on the same stream', () => {
    useAppStore.setState({ isRestartingStream: true });
    act(() => root.render(<Player onReload={() => {}} />));
    act(() => useAppStore.setState({ isRestartingStream: false }));
    const card = host.querySelector('[data-stream-stopped]');
    expect(card?.textContent).toContain('The stream stopped and could not restart on its own.');
    expect((card?.querySelector('button') as HTMLButtonElement).disabled).toBe(false);
  });

  it('never draws while Home covers the player', () => {
    useAppStore.setState({ isHomeActive: true });
    act(() => root.render(<Player onReload={() => {}} />));
    expect(host.querySelector('[data-stream-stopped]')).toBeNull();
    act(() => useAppStore.setState({ isHomeActive: false }));
    expect(host.querySelector('[data-stream-stopped]')).not.toBeNull();
  });

  it('a new stream URL clears it', async () => {
    act(() => root.render(<Player onReload={() => {}} />));
    expect(host.querySelector('[data-stream-stopped]')).not.toBeNull();
    act(() => useAppStore.setState({ streamUrl: NEW }));
    await act(async () => {
      await new Promise((done) => setTimeout(done, 500));
    });
    expect(host.querySelector('[data-stream-stopped]')).toBeNull();
  });
});

describe('VideoPlayer give-up (source pins)', () => {
  const src = readFileSync(resolve(__dirname, 'VideoPlayer.tsx'), 'utf8');

  it('draws the stopped state in the player, not a toast', () => {
    expect(src).not.toContain("title: 'Stream stopped'");
    expect(src).toContain('setStoppedUrl(useAppStore.getState().streamUrl ?? null);');
    expect(src).toContain('<StreamStoppedCard');
  });

  it('forgets the stopped state when the stream changes, and Reload asks for the stream that stopped', () => {
    expect(src).toContain('if (stoppedUrl !== null && stoppedUrl !== streamUrl) setStoppedUrl(null);');
    expect(src).toContain('restartStream({ ifUrl: url })');
  });

  it("marks where the picture froze in the recovery's stop, for the stuck check after each restart", () => {
    expect(src.replace(/\r\n/g, '\n')).toMatch(/\n {8}stop: \(\) => \{\n {10}stoppedAt = video\.currentTime;\n/);
    expect(src).toContain('playerStillStuck(video, stoppedAt)');
  });

  it('keeps the card up through Reload, so a failed restart leaves it showing', () => {
    const start = src.indexOf('onReload={(url) => {');
    const restart = src.indexOf('restartStream({ ifUrl: url })', start);
    expect(start).toBeGreaterThan(-1);
    expect(restart).toBeGreaterThan(-1);
    const end = src.indexOf('}}', restart);
    expect(end).toBeGreaterThan(-1);
    const reload = src.slice(start, end + 2);
    expect(reload).toContain('restartStream({ ifUrl: url })');
    expect(reload).not.toContain('setStoppedUrl(null)');
  });
});
