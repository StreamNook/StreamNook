// An event handler that keeps one identity for the life of its component and
// always runs the newest render's function.
//
// A useCallback holds the whole render it was made in. Two that rebuild on
// different renders hold each other's older copies, so every render between them
// stays in memory with whatever it was showing. This one holds only a ref.
import { useInsertionEffect, useRef, useState, type RefObject } from 'react';

function callLatest<A extends unknown[], R>(latest: RefObject<(...args: A) => R>): (...args: A) => R {
  return (...args) => latest.current(...args);
}

/** For handlers and effects only: during a render it still runs the last one. */
export function useStableHandler<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  const latest = useRef(handler);
  useInsertionEffect(() => {
    latest.current = handler;
  });
  const [stable] = useState(() => callLatest(latest));
  return stable;
}
