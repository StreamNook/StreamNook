// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.fn<(...args: unknown[]) => Promise<null>>(async () => null);
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invokeMock(...args) }));

import ErrorBoundary from '../components/ErrorBoundary';
import { forwardToRust, serializeLogData } from './logService';

describe('logService serializeLogData', () => {
  it('preserves name, message, and stack for DOMException instead of [{}]', () => {
    const err = new DOMException(
      "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
      'NotFoundError',
    );
    const json = serializeLogData([err]);
    expect(json).not.toBe('[{}]');
    const parsed = JSON.parse(json) as Array<Record<string, unknown>>;
    expect(parsed).toHaveLength(1);
    expect(parsed[0].name).toBe('NotFoundError');
    expect(String(parsed[0].message)).toContain('insertBefore');
    expect(typeof parsed[0].stack).toBe('string');
  });

  it('preserves name, message, stack, nested cause, and AggregateError.errors', () => {
    const rootCause = new TypeError('inner boom');
    const outer = new Error('outer failure', { cause: rootCause });
    const parsed = JSON.parse(serializeLogData([outer])) as Array<Record<string, unknown>>;
    expect(parsed[0].name).toBe('Error');
    expect(parsed[0].message).toBe('outer failure');
    expect(typeof parsed[0].stack).toBe('string');
    expect((parsed[0].cause as Record<string, unknown>).name).toBe('TypeError');
    expect((parsed[0].cause as Record<string, unknown>).message).toBe('inner boom');

    const agg = new AggregateError([new Error('e1'), new RangeError('e2')], 'all failed');
    const aggParsed = JSON.parse(serializeLogData([agg])) as Array<Record<string, unknown>>;
    expect(aggParsed[0].name).toBe('AggregateError');
    const innerErrors = aggParsed[0].errors as Array<Record<string, unknown>>;
    expect(innerErrors).toHaveLength(2);
    expect(innerErrors[0].message).toBe('e1');
    expect(innerErrors[1].name).toBe('RangeError');
  });

  it('preserves Date, URL, RegExp, and custom prototype toJSON() instead of [{}]', () => {
    class CustomToken {
      constructor(private readonly id: string) {}
      toJSON() {
        return { tokenId: this.id };
      }
    }
    const iso = '2026-12-14T00:00:00.000Z';
    const parsed = JSON.parse(
      serializeLogData([new Date(iso), new URL('https://twitch.tv/test'), /foo\d+/i, new CustomToken('abc')]),
    ) as unknown[];
    expect(parsed[0]).toBe(iso);
    expect(parsed[1]).toBe('https://twitch.tv/test');
    expect(parsed[2]).toBe('/foo\\d+/i');
    expect(parsed[3]).toEqual({ tokenId: 'abc' });
  });

  it('handles circular references, shared DAG refs, BigInt, Symbol, undefined, and throwing Symbol.toStringTag', () => {
    const shared = { id: 7 };
    const cyclic: Record<string, unknown> = { label: 'loop', count: BigInt(42), a: shared, b: shared };
    cyclic.self = cyclic;
    const parsed = JSON.parse(serializeLogData([cyclic])) as Array<Record<string, unknown>>;
    expect(parsed[0].label).toBe('loop');
    expect(parsed[0].count).toBe('42');
    expect(parsed[0].self).toBe('[Circular]');
    // Shared non-circular references must NOT be mislabeled [Circular]
    expect(parsed[0].a).toEqual({ id: 7 });
    expect(parsed[0].b).toEqual({ id: 7 });

    const hostile = {
      get [Symbol.toStringTag]() {
        throw new Error('tag boom');
      },
      ok: true,
    };
    const hostileParsed = JSON.parse(serializeLogData([hostile])) as Array<Record<string, unknown>>;
    expect(hostileParsed[0].ok).toBe(true);

    expect(serializeLogData(undefined)).toBe('null');
    expect(JSON.parse(serializeLogData(Symbol('sym')))).toBe('Symbol(sym)');
  });

  it('short-circuits DOM elements (with React fiber props) and caps deep nesting without stalling', () => {
    const video = document.createElement('video');
    (video as unknown as Record<string, unknown>).__reactFiber$test = { huge: 'fiber-tree' };
    const domJson = serializeLogData([video]);
    expect(JSON.parse(domJson)).toEqual(['[Element <video>]']);
    expect(domJson).not.toContain('fiber-tree');

    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i++) {
      deep = { next: deep };
    }
    const deepJson = serializeLogData([deep]);
    expect(deepJson).toContain('[MaxDepth]');
    expect(deepJson.length).toBeLessThan(1024);
  });
});

describe('ErrorBoundary + forwardToRust crash logging', () => {
  let host: HTMLElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    invokeMock.mockClear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
  });

  it('logs error name and message in the headline and serializes DOMException fields to Rust', async () => {
    const boom = new DOMException('Not a child of this node', 'NotFoundError');
    function Crasher(): null {
      throw boom;
    }

    const consoleErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      act(() =>
        root.render(
          <ErrorBoundary componentName="Video" reportToLogService>
            <Crasher />
          </ErrorBoundary>,
        ),
      );

      await vi.advanceTimersByTimeAsync(600);
      await Promise.resolve();

      const batchCalls = invokeMock.mock.calls.filter(([cmd]) => cmd === 'log_messages_batch');
      expect(batchCalls.length).toBeGreaterThan(0);
      const allEntries = batchCalls.flatMap(
        ([, payload]) =>
          (payload as { entries: Array<{ level: string; category: string; message: string; data: string | null }> })
            .entries,
      );
      const boundaryLine = allEntries.find(
        (e) => e.category === 'Video' && e.message.includes('Critical error caught by boundary'),
      );
      expect(boundaryLine).toBeDefined();
      expect(boundaryLine!.level).toBe('error');
      expect(boundaryLine!.message).toContain('NotFoundError: Not a child of this node');
      expect(boundaryLine!.data).not.toBe('[{}]');
      const dataParsed = JSON.parse(boundaryLine!.data!) as Array<Record<string, unknown>>;
      expect(dataParsed[0].name).toBe('NotFoundError');
      expect(dataParsed[0].message).toBe('Not a child of this node');
      expect(typeof dataParsed[0].stack).toBe('string');
    } finally {
      consoleErr.mockRestore();
    }
  });

  it('logs warn (not error) with JS stack on reportToLogService={false} and avoids Error: Error on empty message', async () => {
    function EmptyCrasher(): null {
      throw new Error('');
    }

    const consoleErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      act(() =>
        root.render(
          <ErrorBoundary componentName="Sidebar" reportToLogService={false}>
            <EmptyCrasher />
          </ErrorBoundary>,
        ),
      );

      await vi.advanceTimersByTimeAsync(600);
      await Promise.resolve();

      const entries = invokeMock.mock.calls
        .filter(([cmd]) => cmd === 'log_messages_batch')
        .flatMap(
          ([, payload]) =>
            (payload as { entries: Array<{ level: string; category: string; message: string; data: string | null }> })
              .entries,
        );
      const warnLine = entries.find(
        (e) => e.category === 'Sidebar' && e.message.includes('Error caught and handled by boundary'),
      );
      expect(warnLine).toBeDefined();
      expect(warnLine!.level).toBe('warn');
      expect(warnLine!.message).toContain('boundary: Error');
      expect(warnLine!.message).not.toContain('Error: Error');
      const dataParsed = JSON.parse(warnLine!.data!) as Array<Record<string, unknown>>;
      expect(dataParsed[0].name).toBe('Error');
      expect(typeof dataParsed[0].stack).toBe('string');
    } finally {
      consoleErr.mockRestore();
    }
  });

  it('preserves stack/data for single-arg DOMException and avoids [object Object] category for plain objects', async () => {
    const domErr = new DOMException('Not a child', 'NotFoundError');
    await forwardToRust('error', [domErr]);
    await forwardToRust('error', [{ reason: 'bad', code: 500 }]);
    await forwardToRust('error', ['[Test] failed', new RangeError('bad bounds')]);
    await vi.advanceTimersByTimeAsync(600);
    await Promise.resolve();

    const entries = invokeMock.mock.calls
      .filter(([cmd]) => cmd === 'log_messages_batch')
      .flatMap(
        ([, payload]) =>
          (payload as { entries: Array<{ category: string; message: string; data: string | null }> }).entries,
      );

    const singleErrLine = entries.find((e) => e.category === 'App' && e.message === 'NotFoundError: Not a child');
    expect(singleErrLine).toBeDefined();
    const singleErrData = JSON.parse(singleErrLine!.data!) as Array<Record<string, unknown>>;
    expect(singleErrData[0].name).toBe('NotFoundError');
    expect(typeof singleErrData[0].stack).toBe('string');

    const objLine = entries.find((e) => e.category === 'App' && e.data?.includes('"reason":"bad"'));
    expect(objLine).toBeDefined();
    expect(entries.some((e) => e.category === 'object Object')).toBe(false);

    const prefixedLine = entries.find((e) => e.category === 'Test' && e.message === 'failed');
    expect(prefixedLine).toBeDefined();
    const prefixedData = JSON.parse(prefixedLine!.data!) as Array<Record<string, unknown>>;
    expect(prefixedData[0].name).toBe('RangeError');
    expect(prefixedData[0].message).toBe('bad bounds');
  });
});
