// A press that arms on the first press and acts on a second within `windowMs`;
// it disarms when the window passes or the caller calls `disarm`. For hard-to-undo
// one-click actions. A list of controls passes each row's key, so only the row
// pressed is armed.
import { useCallback, useEffect, useRef, useState } from 'react';

export const CONFIRM_WINDOW_MS = 3000;

export const ARMED_DANGER_CLASS = '!bg-error/25 ring-1 ring-inset ring-error/70';

export function useConfirmPress(windowMs = CONFIRM_WINDOW_MS) {
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const disarm = useCallback(() => {
    clear();
    setArmedKey(null);
  }, []);

  /** True when this press should act; false when it only armed `key`. */
  const press = useCallback(
    (key = ''): boolean => {
      clear();
      if (armedKey === key) {
        setArmedKey(null);
        return true;
      }
      setArmedKey(key);
      timer.current = setTimeout(() => {
        timer.current = null;
        setArmedKey(null);
      }, windowMs);
      return false;
    },
    [armedKey, windowMs],
  );

  useEffect(() => clear, []);

  return { armed: armedKey !== null, armedKey, press, disarm };
}
