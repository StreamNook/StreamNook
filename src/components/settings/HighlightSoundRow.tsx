import { useLayoutEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Dropdown } from '../ui/Dropdown';
import { Tooltip } from '../ui/Tooltip';
import { useSoundOptions } from '../../hooks/useSoundOptions';
import { playSound, type SoundRef } from '../../utils/notificationSound';
import { IS_MOBILE } from '../../utils/platform';
import { EntryInput, type SaveText } from './entryInput';
import { SoundVolume } from './SoundControls';

const DEFAULT_COOLDOWN_SECONDS = 3;

export interface HighlightSoundRowProps {
  soundId: string | null | undefined;
  soundVolume: number | null | undefined;
  cooldownSeconds: number | null | undefined;
  onSoundChange: (next: SoundRef | null) => void;
  onVolumeCommit: (next: number) => Promise<unknown> | void;
  onCooldownSave: SaveText;
  labelPrefix: string;
}

export function HighlightSoundRow({
  soundId,
  soundVolume,
  cooldownSeconds,
  onSoundChange,
  onVolumeCommit,
  onCooldownSave,
  labelPrefix,
}: HighlightSoundRowProps) {
  const soundOptions = useSoundOptions({ noneLabel: 'None' });
  const savedVolume = soundVolume ?? 100;
  const [draftVolume, setDraftVolume] = useState<number | null>(null);
  const draggingRef = useRef(false);
  const commitBusyRef = useRef(false);
  const queuedVolumeRef = useRef<number | null>(null);
  const onVolumeCommitRef = useRef(onVolumeCommit);
  const liveVolume = draftVolume ?? savedVolume;

  useLayoutEffect(() => {
    onVolumeCommitRef.current = onVolumeCommit;
  });

  const handleVolumeChange = (next: number) => {
    draggingRef.current = true;
    queuedVolumeRef.current = null;
    setDraftVolume(next);
  };

  const handleVolumeCommit = async (next: number) => {
    draggingRef.current = false;
    setDraftVolume(next);
    queuedVolumeRef.current = next;
    if (commitBusyRef.current) return;
    commitBusyRef.current = true;
    try {
      while (queuedVolumeRef.current !== null) {
        const target = queuedVolumeRef.current;
        queuedVolumeRef.current = null;
        try {
          const result = onVolumeCommitRef.current(target);
          if (result != null && typeof result.then === 'function') {
            await result;
          }
        } catch {
          continue;
        }
      }
    } finally {
      commitBusyRef.current = false;
      if (!draggingRef.current && queuedVolumeRef.current === null) {
        setDraftVolume(null);
      }
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${IS_MOBILE ? 'pl-0' : 'pl-11'} text-xs text-textSecondary`}
    >
      <div className="inline-flex min-w-0 max-w-full items-center gap-2">
        <span className="shrink-0">Sound</span>
        <Dropdown
          value={soundId ?? ''}
          onChange={(v) => onSoundChange(v === '' ? null : (v as SoundRef))}
          ariaLabel={`${labelPrefix} sound`}
          className="min-w-0 max-w-full"
          options={soundOptions}
        />
      </div>

      {soundId && (
        <>
          <Tooltip content={liveVolume === 0 ? 'Muted at 0%' : 'Preview sound'} delay={200}>
            <span className="inline-flex">
              <button
                type="button"
                disabled={liveVolume === 0}
                onClick={() => playSound(soundId, liveVolume)}
                aria-label={liveVolume === 0 ? 'Muted at 0%' : 'Preview sound'}
                className={`inline-flex items-center gap-1 text-textSecondary hover:text-textPrimary disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${IS_MOBILE ? 'min-h-[36px] px-2 py-1.5' : ''}`}
              >
                {liveVolume === 0 ? <VolumeX size={12} /> : <Volume2 size={12} />}
                <span>Preview</span>
              </button>
            </span>
          </Tooltip>

          <label className="inline-flex items-center gap-2">
            <span className="shrink-0">Cooldown</span>
            <EntryInput
              type="number"
              min={0}
              max={60}
              step={1}
              value={String(cooldownSeconds ?? DEFAULT_COOLDOWN_SECONDS)}
              save={onCooldownSave}
              className="glass-input text-textPrimary text-xs px-2 py-1 w-16 text-right"
            />
            <span>s</span>
          </label>

          <div className={IS_MOBILE ? 'flex w-full items-center gap-2' : 'inline-flex items-center gap-2'}>
            <span className="shrink-0">Volume</span>
            <SoundVolume
              value={liveVolume}
              onChange={handleVolumeChange}
              onCommit={handleVolumeCommit}
              sound={soundId}
              label={`${labelPrefix} sound volume`}
            />
          </div>
        </>
      )}
    </div>
  );
}
