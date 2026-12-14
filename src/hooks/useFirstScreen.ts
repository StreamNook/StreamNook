// Long lists open on their first screenful; the rest is built in a background render that
// yields to input and animation, so opening a surface never waits for rows nobody can see.
import { useDeferredValue } from 'react';

const NOTHING_SHOWN = Symbol('nothing shown yet');

/** Whether everything in `view` may be drawn. False for the first paint after the surface opens
 *  or `view` changes. */
export function useAllDrawn(view: string, everythingNow = false): boolean {
  const drawn = useDeferredValue<string | symbol>(view, everythingNow ? view : NOTHING_SHOWN);
  return drawn === view;
}

export function useFirstScreen<T>(items: T[], first: number, view: string, everythingNow = false): T[] {
  const all = useAllDrawn(view, everythingNow);
  return all || items.length <= first ? items : items.slice(0, first);
}

/** The same for a list read from its end, like chat: the newest `last` rows first. */
export function useNewestFirst<T>(items: T[], last: number, view: string, everythingNow = false): T[] {
  const all = useAllDrawn(view, everythingNow);
  return all || items.length <= last ? items : items.slice(-last);
}
