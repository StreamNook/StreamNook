import { useMemo } from 'react';
import { useAppStore } from '../stores/AppStore';
import { BUILT_IN_SOUNDS, SOUND_LABELS, type SoundId } from '../utils/notificationSound';
import type { CustomSound } from '../types';

const NO_CUSTOM: CustomSound[] = [];

/** `noneLabel` adds an "off" choice whose value is the empty string. */
export function useSoundOptions({ defaultId, noneLabel }: { defaultId?: SoundId; noneLabel?: string } = {}) {
  const custom = useAppStore((s) => s.settings.chat_highlights?.custom_sounds ?? NO_CUSTOM);
  return useMemo(
    () => [
      ...(noneLabel ? [{ value: '', label: noneLabel }] : []),
      ...BUILT_IN_SOUNDS.map((id) => ({ value: id, label: id === defaultId ? `${SOUND_LABELS[id]} (Default)` : SOUND_LABELS[id] })),
      ...custom.map((c) => ({ value: c.id, label: c.name || 'Custom sound' })),
    ],
    [custom, defaultId, noneLabel],
  );
}
