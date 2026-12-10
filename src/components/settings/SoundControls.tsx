import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { playSound } from '../../utils/notificationSound';
import { IS_MOBILE } from '../../utils/platform';

const VALUE_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/** Volume as a percent of the sound's own level, shared by every place a sound
 *  is chosen so every slider means the same thing. Letting go of the slider
 *  plays the sound at the new level. */
export function SoundVolume({
  value,
  onChange,
  onCommit,
  sound,
  label,
}: {
  value: number;
  onChange: (next: number) => void;
  onCommit?: (next: number) => void;
  sound: string | null | undefined;
  label: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef(value);
  const dirtyRef = useRef(false);
  const keyDownRef = useRef(false);
  const soundRef = useRef(sound);
  const onCommitRef = useRef(onCommit);

  useLayoutEffect(() => {
    onCommitRef.current = onCommit;
    soundRef.current = sound;
    if (!dirtyRef.current) liveRef.current = value;
  });

  const commitIfDirty = useCallback((val: number, preview: boolean) => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    liveRef.current = val;
    onCommitRef.current?.(val);
    if (preview && val > 0) playSound(soundRef.current, val);
  }, []);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onNativeChange = () => {
      if (keyDownRef.current) return;
      commitIfDirty(input.valueAsNumber, true);
    };
    input.addEventListener('change', onNativeChange);
    return () => {
      input.removeEventListener('change', onNativeChange);
      if (dirtyRef.current) {
        dirtyRef.current = false;
        onCommitRef.current?.(liveRef.current);
      }
    };
  }, [commitIfDirty]);

  return (
    <div className={IS_MOBILE ? 'flex min-w-0 flex-1 w-full items-center gap-2' : 'flex items-center gap-2'}>
      <input
        ref={inputRef}
        type="range"
        min={0}
        max={200}
        step={5}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          dirtyRef.current = true;
          liveRef.current = next;
          onChange(next);
        }}
        onPointerUp={(e) => {
          if (dirtyRef.current) {
            commitIfDirty(e.currentTarget.valueAsNumber, true);
          } else if (liveRef.current > 0) {
            playSound(soundRef.current, liveRef.current);
          }
        }}
        onPointerCancel={(e) => commitIfDirty(e.currentTarget.valueAsNumber, false)}
        onKeyDown={(e) => {
          if (VALUE_KEYS.has(e.key)) keyDownRef.current = true;
        }}
        onKeyUp={(e) => {
          if (VALUE_KEYS.has(e.key)) {
            keyDownRef.current = false;
            commitIfDirty(e.currentTarget.valueAsNumber, true);
          }
        }}
        onBlur={() => {
          keyDownRef.current = false;
          commitIfDirty(liveRef.current, false);
        }}
        className={IS_MOBILE ? 'min-w-0 flex-1 basis-28 touch-none accent-accent' : 'w-32 accent-accent'}
        aria-label={label}
        aria-valuetext={value === 0 ? '0%, muted' : `${value}%`}
      />
      <span aria-hidden="true" className="w-11 text-right text-[12px] tabular-nums text-textMuted">
        {value}%
      </span>
    </div>
  );
}
