// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));

import ErrorBoundary from './ErrorBoundary';

/**
 * Simulates Plyr's real DOM mutation: wrapping `<video>` inside
 * `<div class="plyr"><div class="plyr__video-wrapper"><video /></div></div>`
 * directly inside `<video>`'s current parentElement.
 */
function simulatePlyrReparent(video: HTMLVideoElement): void {
  const parent = video.parentNode;
  if (!parent) throw new Error('expected video to be attached before Plyr init');
  const plyr = document.createElement('div');
  plyr.className = 'plyr plyr--video';
  const wrapper = document.createElement('div');
  wrapper.className = 'plyr__video-wrapper';
  parent.insertBefore(plyr, video);
  wrapper.appendChild(video);
  plyr.appendChild(wrapper);
}

let host: HTMLElement;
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

describe('VideoPlayer Plyr host isolation (Ticket #0009)', () => {
  it('survives toggling immersive true -> false -> true after Plyr reparents <video>', () => {
    function IsolatedPlayer({ immersive }: { immersive: boolean }) {
      const videoRef = useRef<HTMLVideoElement | null>(null);
      return (
        <div className="video-player-container">
          {immersive && (
            <div className="sn-immersive-clip" aria-hidden="true">
              <div className="sn-immersive-frame" />
            </div>
          )}
          <div data-plyr-host className="w-full h-full min-w-0 min-h-0 flex items-center justify-center">
            <video ref={videoRef} className="w-full h-full" playsInline />
          </div>
        </div>
      );
    }

    const onBoundaryError = vi.fn();
    act(() =>
      root.render(
        <ErrorBoundary componentName="Video" onError={onBoundaryError}>
          <IsolatedPlayer immersive={true} />
        </ErrorBoundary>,
      ),
    );

    const video = host.querySelector('video') as HTMLVideoElement;
    expect(video).not.toBeNull();
    simulatePlyrReparent(video);

    // Performance mode in background: flat=true -> immersive=false unmounts .sn-immersive-clip
    act(() =>
      root.render(
        <ErrorBoundary componentName="Video" onError={onBoundaryError}>
          <IsolatedPlayer immersive={false} />
        </ErrorBoundary>,
      ),
    );
    expect(host.querySelector('.sn-immersive-clip')).toBeNull();

    // Clicking back into StreamNook: immersive=true remounts .sn-immersive-clip before [data-plyr-host]
    act(() =>
      root.render(
        <ErrorBoundary componentName="Video" onError={onBoundaryError}>
          <IsolatedPlayer immersive={true} />
        </ErrorBoundary>,
      ),
    );

    expect(onBoundaryError).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('Video stopped responding');
    const container = host.querySelector('.video-player-container') as HTMLElement;
    const clip = host.querySelector('.sn-immersive-clip') as HTMLElement;
    const plyrHost = host.querySelector('[data-plyr-host]') as HTMLElement;
    expect(clip).not.toBeNull();
    expect(container.firstElementChild).toBe(clip);
    expect(clip.nextElementSibling).toBe(plyrHost);
    expect(plyrHost.querySelector('.plyr > .plyr__video-wrapper > video')).toBe(video);

    // Repeat toggle off -> on to prove multiple focus switches stay healthy
    act(() =>
      root.render(
        <ErrorBoundary componentName="Video" onError={onBoundaryError}>
          <IsolatedPlayer immersive={false} />
        </ErrorBoundary>,
      ),
    );
    act(() =>
      root.render(
        <ErrorBoundary componentName="Video" onError={onBoundaryError}>
          <IsolatedPlayer immersive={true} />
        </ErrorBoundary>,
      ),
    );
    expect(onBoundaryError).not.toHaveBeenCalled();
    expect(host.querySelector('.sn-immersive-clip')).not.toBeNull();
  });

  it('reproduces NotFoundError on insertBefore when <video> is NOT isolated from a conditional sibling before it', () => {
    function UnisolatedPlayer({ immersive }: { immersive: boolean }) {
      return (
        <div className="video-player-container">
          {immersive && <div className="sn-immersive-clip" />}
          <video className="w-full h-full" playsInline />
        </div>
      );
    }

    const consoleErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onBoundaryError = vi.fn();
    let caughtError: Error | undefined;
    try {
      act(() =>
        root.render(
          <ErrorBoundary
            componentName="Video"
            onError={onBoundaryError}
            fallbackRender={({ error }) => {
              caughtError = error;
              return <div data-crashed="true" />;
            }}
          >
            <UnisolatedPlayer immersive={true} />
          </ErrorBoundary>,
        ),
      );
      const video = host.querySelector('video') as HTMLVideoElement;
      simulatePlyrReparent(video);

      act(() =>
        root.render(
          <ErrorBoundary
            componentName="Video"
            onError={onBoundaryError}
            fallbackRender={({ error }) => {
              caughtError = error;
              return <div data-crashed="true" />;
            }}
          >
            <UnisolatedPlayer immersive={false} />
          </ErrorBoundary>,
        ),
      );
      act(() =>
        root.render(
          <ErrorBoundary
            componentName="Video"
            onError={onBoundaryError}
            fallbackRender={({ error }) => {
              caughtError = error;
              return <div data-crashed="true" />;
            }}
          >
            <UnisolatedPlayer immersive={true} />
          </ErrorBoundary>,
        ),
      );

      expect(onBoundaryError).toHaveBeenCalledTimes(1);
      expect(caughtError).toBeDefined();
      expect(caughtError!.message).toContain('insertBefore');
    } finally {
      consoleErr.mockRestore();
    }
  });

  it.each([
    ['components/VideoPlayer.tsx'],
    ['components/multi-nook/MultiNookCell.tsx'],
    ['components/multi-nook/NookPopoutWindow.tsx'],
  ])('%s wraps <video> as the sole child inside a static, unkeyed, stacking-context-free [data-plyr-host]', (relPath) => {
    const src = readFileSync(resolve(__dirname, '..', relPath), 'utf8');
    const hostMatch = src.match(/<div\s+data-plyr-host\s+className="([^"]+)"\s*>\s*<video\b[\s\S]*?\/>\s*<\/div>/);
    expect(hostMatch, `${relPath} must isolate <video> as the sole child inside <div data-plyr-host>`).not.toBeNull();
    const classes = hostMatch![1];
    expect(classes).toContain('w-full');
    expect(classes).toContain('h-full');
    expect(classes).toContain('min-w-0');
    expect(classes).toContain('min-h-0');
    // Must never introduce a stacking context or positioning containing block
    // that traps .plyr--fullscreen-fallback or .plyr absolute positioning.
    expect(classes).not.toMatch(/\b(relative|absolute|fixed|sticky|isolate|transform|opacity-|blur|z-)/);
  });

  it('globals.css lifts fullscreen overlays for .plyr--fullscreen-fallback, shifts for pushed chat, hides on idle, and keeps fullscreen letterbox opaque', () => {
    const css = readFileSync(resolve(__dirname, '../styles/globals.css'), 'utf8');
    expect(css).toContain('.video-player-container:has(.plyr--fullscreen-fallback) .subscribe-overlay');
    expect(css).toContain('.video-player-container:has(.plyr--fullscreen-fallback) .stream-title-overlay');
    expect(css).toContain(
      'html[data-fs-chat-push="right"] .video-player-container:has(.plyr--fullscreen-fallback) .subscribe-overlay',
    );
    expect(css).toContain(
      'html[data-fs-chat-push="right"] .video-player-container:has(.plyr--fullscreen-fallback) .stream-title-overlay',
    );
    expect(css).toContain(
      'html[data-fs-chat-push="left"] .video-player-container:has(.plyr--fullscreen-fallback) .stream-title-overlay',
    );
    expect(css).toContain(
      '.video-player-container:not([data-always-show-overlay="true"]):has(.plyr--fullscreen-fallback.plyr--hide-controls) .stream-title-overlay',
    );
    expect(css).toContain(
      '.video-player-container[data-always-show-overlay="true"] .plyr--hide-controls .plyr__controls',
    );
    expect(css).toContain(
      '.video-player-container[data-always-show-overlay="true"] .plyr--hide-controls .plyr__controls:not(:empty) ~ .plyr__captions',
    );
    expect(css).toContain('.video-player-container[data-immersive="true"] .plyr--fullscreen-fallback');
  });
});
