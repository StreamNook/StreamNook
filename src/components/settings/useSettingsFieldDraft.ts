import { useCallback, useRef, useState } from 'react';
import { useAppStore } from '../../stores/AppStore';
import { randomUuid } from '../../utils/randomUuid';
import { setSettingsFields, type WriteOrder } from '../../utils/settingsFields';

/**
 * One settings field a page writes on its own path (never its whole group): the
 * value the viewer just chose stays drawn until that write is answered and this
 * window has re-read its settings, so a quick second change starts from what
 * the viewer sees and the control never flicks back to the old value.
 *
 * Writes are numbered on this page's own stream (the path, a colon and a fresh
 * id, numbered from the clock like discord/discordDraft.ts): Rust drops an
 * older write that lands after a newer one, and two windows never share a
 * stream. Both are minted inside the first write, never in render. The draft
 * clears only when its own latest write settles, never by comparing with the
 * store.
 */
export function useSettingsFieldDraft<T>(path: string): { draft: T | null; write: (value: T) => void } {
  const [draft, setDraft] = useState<T | null>(null);
  const lastRef = useRef<WriteOrder | null>(null);
  const write = useCallback(
    (value: T) => {
      setDraft(value);
      const prev = lastRef.current;
      const order: WriteOrder = prev
        ? { stream: prev.stream, n: prev.n + 1 }
        : { stream: `${path}:${randomUuid()}`, n: Date.now() + 1 };
      lastRef.current = order;
      const settle = () => {
        if (lastRef.current === order) setDraft(null);
      };
      setSettingsFields({ [path]: value }, order).then(() => {
        if (lastRef.current !== order) return;
        // This window's own copy first, so the control shows the saved value at once.
        useAppStore.getState().loadSettings().then(settle, settle);
      }, settle);
    },
    [path],
  );
  return { draft, write };
}
