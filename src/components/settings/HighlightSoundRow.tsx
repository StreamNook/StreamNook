import { useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Dropdown } from '../ui/Dropdown';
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
  const commitSeqRef = useRef(0);
  const liveVolume = draftVolume ?? savedVolume;

  const handleVolumeChange = (next: number) => {
    draggingRef.current = true;
    setDraftVolume(next);
  };

  const handleVolumeCommit = async (next: number) => {
    draggingRef.current = false;
    const seq = ++commitSeqRef.current;
    setDraftVolume(next);
    try {
      await onVolumeCommit(next);
    } catch {
      return;
    } finally {
      if (commitSeqRef.current === seq && !draggingRef.current) {
        setDraftVolume(null);
      }
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${IS_MOBILE ? 'pl-0' : 'pl-11'} text-xs text-textSecondary`}
    >
      <label className="inline-flex min-w-0 max-w-full items-center gap-2">
        <span className="shrink-0">Sound</span>
        <Dropdown
          value={soundId ?? ''}
          onChange={(v) => onSoundChange(v === '' ? null : (v as SoundRef))}
          ariaLabel={`${labelPrefix} sound`}
          className="min-w-0 max-w-full"
          options={soundOptions}
        />
      </label>

      {soundId && (
        <>
          <button
            type="button"
            disabled={liveVolume === 0}
            onClick={() => playSound(soundId, liveVolume)}
            title={liveVolume === 0 ? 'Muted at 0%' : 'Preview sound'}
            aria-label={liveVolume === 0 ? 'Muted at 0%' : 'Preview sound'}
            className={`inline-flex items-center gap-1 text-textSecondary hover:text-textPrimary disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${IS_MOBILE ? 'min-h-[36px] px-2 py-1.5' : ''}`}
          >
            {liveVolume === 0 ? <VolumeX size={12} /> : <Volume2 size={12} />}
            <span>Preview</span>
          </button>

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
