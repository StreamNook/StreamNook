import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('nativeBridge setChatSwipeExclusion', () => {
  const pushSpy = vi.fn();
  const prevWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    vi.resetModules();
    pushSpy.mockReset();
    (globalThis as { window?: unknown }).window = {
      SNInsets: {
        setBackExclusion: vi.fn(),
        setChatSwipeExclusion: pushSpy,
      },
    };
  });

  afterEach(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('clears on module load, isolates dual owners by recency, and falls back when newest releases', async () => {
    const { setChatSwipeExclusion } = await import('./nativeBridge');
    expect(pushSpy).toHaveBeenLastCalledWith(0, 0, 0, 0);

    setChatSwipeExclusion('chats-pane', { left: { top: 100, bottom: 500 }, right: null });
    expect(pushSpy).toHaveBeenLastCalledWith(100, 500, 0, 0);

    setChatSwipeExclusion('watch-pane', { left: null, right: { top: 240, bottom: 720 } });
    expect(pushSpy).toHaveBeenLastCalledWith(0, 0, 240, 720);

    setChatSwipeExclusion('chats-pane', { left: { top: 120, bottom: 520 }, right: { top: 120, bottom: 520 } });
    expect(pushSpy).toHaveBeenLastCalledWith(120, 520, 120, 520);

    setChatSwipeExclusion('chats-pane', null);
    expect(pushSpy).toHaveBeenLastCalledWith(0, 0, 240, 720);

    setChatSwipeExclusion('watch-pane', null);
    expect(pushSpy).toHaveBeenLastCalledWith(0, 0, 0, 0);
  });

  it('is safe to import and call in Node with no window', async () => {
    delete (globalThis as { window?: unknown }).window;
    const { setChatSwipeExclusion } = await import('./nativeBridge');
    expect(() => setChatSwipeExclusion('node-owner', { left: { top: 10, bottom: 200 } })).not.toThrow();
    expect(() => setChatSwipeExclusion('node-owner', null)).not.toThrow();
  });

  it('matches MainActivity.kt InsetsBridge method and 200dp bottom-anchored cap', () => {
    const rootDir = resolve(__dirname, '..', '..');
    const bridge = readFileSync(resolve(rootDir, 'src/mobile/nativeBridge.ts'), 'utf8');
    const kt = readFileSync(
      resolve(rootDir, 'src-tauri/gen/android/app/src/main/java/app/streamnook/MainActivity.kt'),
      'utf8',
    ).replace(/\r\n/g, '\n');

    expect(bridge).toContain('  setChatSwipeExclusion?(lt: number, lb: number, rt: number, rb: number): void;');
    expect(kt).toContain('@JavascriptInterface\n    fun setChatSwipeExclusion(');
    expect(kt).toContain('if (view.width == 0 || view.height == 0)');
    expect(kt).toContain('val maxBandPx = (200 * density).toInt()');
    expect(kt).toContain('val top = maxOf(rawTop, rawBottom - maxBandPx)');
  });
});
