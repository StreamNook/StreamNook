import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn((..._args: unknown[]) => Promise.resolve(null));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args) }));
vi.mock('../../stores/AppStore', () => ({ useAppStore: { getState: () => ({}) } }));

const { netKindOf, reportFirstFrame, reportLoad, watchNetworkKind } = await import('./linkAdapt');

/** The `report_playback_health` arguments sent so far. */
const reports = () =>
  invoke.mock.calls
    .filter(([cmd]) => cmd === 'report_playback_health')
    .map(([, args]) => args as Record<string, unknown>);

beforeEach(() => invoke.mockClear());

describe('a load and its first frame', () => {
  it('gives every load its own rising number, sent as loadId', () => {
    const a = reportLoad();
    const b = reportLoad();
    expect(b).toBe(a + 1);
    reportFirstFrame(b);
    const sent = reports();
    expect(sent.map((r) => [r.event, r.loadId])).toEqual([
      ['load', a],
      ['load', b],
      ['first_frame', b],
    ]);
    expect(sent[0]).toHaveProperty('streamId', null);
  });
});

describe('the network kind', () => {
  it('maps the WebView connection types to what Rust plans a start around', () => {
    expect(netKindOf('cellular')).toBe('cellular');
    expect(netKindOf('wifi')).toBe('wifi');
    expect(netKindOf('ethernet')).toBe('wifi');
    expect(netKindOf('wimax')).toBe('wifi');
    expect(netKindOf('bluetooth')).toBe('unknown');
    expect(netKindOf(undefined)).toBe('unknown');
  });

  it('reports now and on every change, and stops', () => {
    const connection = Object.assign(new EventTarget(), { type: 'wifi' });
    const stop = watchNetworkKind(connection);
    connection.type = 'cellular';
    connection.dispatchEvent(new Event('change'));
    stop();
    connection.type = 'wifi';
    connection.dispatchEvent(new Event('change'));
    expect(reports().map((r) => [r.event, r.kind])).toEqual([
      ['network', 'wifi'],
      ['network', 'cellular'],
    ]);
  });

  it('says unknown once when the WebView has no network API', () => {
    watchNetworkKind(undefined);
    expect(reports().map((r) => r.kind)).toEqual(['unknown']);
  });
});

// The engine is a hook bound to hls.js and a video element; these pin where its reports sit.
const engine = readFileSync(fileURLToPath(new URL('./useMobileHlsEngine.ts', import.meta.url)), 'utf8');
const body = (from: string, to: string) => {
  const start = engine.indexOf(from);
  return engine.slice(start, engine.indexOf(to, start));
};

describe('the engine reports each load once', () => {
  it('numbers the load inside build(), the one place a source is loaded', () => {
    const build = body('const build = (ll: boolean) => {', 'hls.loadSource(');
    expect(build).toContain('const loadId = reportLoad();');
    expect(engine.match(/hls\.loadSource\(/g)?.length).toBe(1);
    // Every rebuild goes through build(): the fallback, the timed reload, a long pause, a restart.
    expect(engine.match(/\bbuild\((false|lowLatency|ll|[a-zA-Z.]+)\)/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it('sends the first frame once per build, where firstFrame flips', () => {
    const playing = body('const onPlaying = () => {', 'const onWaiting');
    expect(playing).toMatch(/if \(!firstFrame\) \{\s+firstFrame = true;[\s\S]*reportFirstFrame\(loadId\);\s+\}/);
  });

  it('reports no stall before the first frame', () => {
    const waiting = body('const onWaiting = () => {', 'setState(\'stalled\')');
    expect(waiting).toContain('if (firstFrame && !video.paused && !video.seeking && video.currentTime > 0) stalls.begin();');
  });
});
