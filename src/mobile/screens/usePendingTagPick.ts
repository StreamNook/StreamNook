// An Enter, or a tap on the typed row, in a phone tag box (SN-298). Only an
// answer from Rust for exactly the text on screen decides (enterPick); before
// it lands the press waits and acts once it does, so nothing is ever picked
// from an answer for older text or from text Rust would refuse.
import { useCallback, useEffect, useState } from 'react';
import type { TagView } from '../../utils/tagFilter';
import { enterPick, type EnterPick } from '../../utils/streamTags';

type Waiting = { text: string; typedRow: boolean } | null;

export function usePendingTagPick(
  view: TagView | null,
  query: string,
  onPick: (tag: string) => void,
  onNone: (why: 'invalid' | 'failed') => void,
): { enter: () => void; tapTyped: () => void } {
  const [waiting, setWaiting] = useState<Waiting>(null);

  // Enter takes the first label, else the typed offer; the typed row takes the offer.
  const decide = useCallback(
    (typedRow: boolean): EnterPick => {
      const pick = enterPick(view, query);
      if (!typedRow || pick.kind !== 'pick') return pick;
      if (view?.typed) return { kind: 'pick', tag: view.typed };
      return { kind: 'none', why: view?.failed ? 'failed' : 'invalid' };
    },
    [view, query],
  );

  const act = useCallback(
    (pick: EnterPick, typedRow: boolean) => {
      if (pick.kind === 'pick') onPick(pick.tag);
      else if (pick.kind === 'wait') setWaiting({ text: query, typedRow });
      else onNone(pick.why);
    },
    [onPick, onNone, query],
  );

  useEffect(() => {
    if (waiting === null) return;
    // New text: the wait was for older text, so it goes.
    if (waiting.text !== query) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWaiting(null);
      return;
    }
    const pick = decide(waiting.typedRow);
    if (pick.kind === 'wait') return;
    setWaiting(null);
    act(pick, waiting.typedRow);
  }, [waiting, query, decide, act]);

  const enter = useCallback(() => act(decide(false), false), [act, decide]);
  const tapTyped = useCallback(() => act(decide(true), true), [act, decide]);
  return { enter, tapTyped };
}
