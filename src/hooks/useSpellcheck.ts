import { useEffect, useState } from 'react';

import { checkText, type SpellContext } from '../utils/spellcheck';
import { useAppStore } from '../stores/AppStore';

/** Long enough that a fast typist doesn't trigger a check per keystroke, short
 *  enough that the underline lands before they've moved on. */
const DEBOUNCE_MS = 250;

const NO_RANGES: Array<[number, number]> = [];

export interface UseSpellcheckOptions extends SpellContext {
  enabled: boolean;
}

/**
 * Misspelled ranges in `text`, as [start, end) pairs. Results are returned only
 * while the text they were computed from is current: offsets from a previous
 * keystroke point at the wrong characters, so a mismatch means no underlines.
 */
export function useSpellcheck(
  text: string,
  { enabled, emoteKey }: UseSpellcheckOptions,
): Array<[number, number]> {
  const [result, setResult] = useState<{
    text: string;
    ranges: Array<[number, number]>;
  }>({ text: '', ranges: NO_RANGES });

  // Adding a word to the dictionary has to clear its underline immediately,
  // including in a MultiChat popout that received the change by broadcast.
  const customWords = useAppStore((s) => s.settings?.chat_input?.spellcheck_custom_words);

  useEffect(() => {
    if (!enabled || text.length === 0) return;

    let current = true;

    const timer = setTimeout(() => {
      void checkText(text, { emoteKey }).then((ranges) => {
        if (current) setResult({ text, ranges });
      });
    }, DEBOUNCE_MS);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, enabled, emoteKey, customWords]);

  return enabled && result.text === text ? result.ranges : NO_RANGES;
}
