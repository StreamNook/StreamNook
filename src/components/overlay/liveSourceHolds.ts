// Which chat channels the builder's live preview holds. A Twitch source is acquired only
// after its broadcaster id resolves, so dropping it before then must neither release a
// reference this preview never took (another view's) nor acquire once the id lands (a leak).

export interface SourceHoldOps {
  acquire(key: string, channelId: string | null): void;
  release(key: string): void;
}

export interface SourceHolds {
  /** New keys call `start(key)`, which acquires through `take`; keys no longer wanted are released if they were taken. */
  want(keys: Iterable<string>, start: (key: string) => void): void;
  take(key: string, channelId: string | null): void;
  dropAll(): void;
  readonly held: ReadonlySet<string>;
}

export function createSourceHolds(ops: SourceHoldOps): SourceHolds {
  const wanted = new Set<string>();
  const held = new Set<string>();
  return {
    held,
    want(keys, start) {
      const next = new Set(keys);
      for (const k of next) {
        if (wanted.has(k)) continue;
        wanted.add(k);
        start(k);
      }
      for (const k of Array.from(wanted)) {
        if (next.has(k)) continue;
        wanted.delete(k);
        if (held.delete(k)) ops.release(k);
      }
    },
    take(key, channelId) {
      if (!wanted.has(key) || held.has(key)) return;
      held.add(key);
      ops.acquire(key, channelId);
    },
    dropAll() {
      for (const k of Array.from(held)) ops.release(k);
      held.clear();
      wanted.clear();
    },
  };
}
