import { useMemo } from 'react';
import { useAppStore } from '../stores/AppStore';
import { BUILT_IN_SOUNDS, SOUND_LABELS, type SoundId } from '../utils/notificationSound';
import type { CustomSound } from '../types';
import { useT } from '../i18n';

const NO_CUSTOM: CustomSound[] = [];

/** `noneLabel` adds an "off" choice whose value is the empty string. */
export function useSoundOptions({ defaultId, noneLabel }: { defaultId?: SoundId; noneLabel?: string } = {}) {
  const t = useT();
  const custom = useAppStore((s) => s.settings.chat_highlights?.custom_sounds ?? NO_CUSTOM);
  return useMemo(
    () => [
      ...(noneLabel ? [{ value: '', label: noneLabel }] : []),
      ...BUILT_IN_SOUNDS.map((id) => ({
        value: id,
        label: id === defaultId
          ? t('use-sound-options-with-default', { name: SOUND_LABELS[id] })
          : SOUND_LABELS[id],
      })),
      ...custom.map((c) => ({ value: c.id, label: c.name || t('use-sound-options-custom-sound') })),
    ],
    [custom, defaultId, noneLabel, t],
  );
}
