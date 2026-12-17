// Own "How you watch" sheet opened from the You tab. Uses MobileSheet `fill`
// so late stats never resize the sheet under the user's finger, and keys the
// body on `<uid>:<seq>` so every open asks Rust again (Rust serves from its
// <60 s cache when fresh).

import React, { useEffect, useState } from 'react';
import { getProfilePrefs } from '../../services/supabaseService';
import { isStatHidden } from '../../services/profileVisibility';
import { useFlat, useLowPower } from '../../utils/lowPower';
import { WatchSection } from '../../components/profile/watch/WatchSection';
import { useWatchSection } from '../../components/profile/watch/useWatchSection';
import { MobileSheet } from '../ui/MobileSheet';
import { useT } from '../../i18n';

export interface WatchSheetState {
  seq: number;
}

export function WatchBody({ expectedId, seq }: { expectedId: string; seq: number }) {
  const t = useT();
  const flat = useFlat();
  const lowPower = useLowPower();
  const cheap = flat || lowPower;
  const [hoursPublic, setHoursPublic] = useState(true);
  const { status, answer, retry } = useWatchSection({
    mode: 'owner',
    expectedId,
    resetKey: `${expectedId}:${seq}`,
  });

  useEffect(() => {
    let cancelled = false;
    void getProfilePrefs(expectedId)
      .then((prefs) => {
        if (!cancelled && prefs) setHoursPublic(!isStatHidden(prefs.hiddenSections, 'hours'));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [expectedId]);

  if (status === 'loading' || status === 'idle') {
    return <div data-watch-loading="true" className="h-[120px] rounded-[14px] glaze-inset bg-surface/40" aria-busy="true" />;
  }

  if (status === 'none') {
    return (
      <div className="h-[120px] rounded-[14px] glaze-inset bg-surface/30 flex items-center justify-center px-4 text-center text-[13px] text-textSecondary">
        {t('m-watch-sheet-empty')}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="h-[120px] rounded-[14px] glaze-inset bg-surface/30 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="text-[13px] text-textSecondary">{t('m-watch-sheet-error')}</span>
        <button type="button" onClick={retry} className="glass-button px-3.5 py-1.5 text-[13px] font-medium text-textPrimary">
          {t('common-try-again')}
        </button>
      </div>
    );
  }

  if (!answer || answer.state !== 'shown') return null;

  return (
    <WatchSection
      answer={answer}
      mode="owner"
      skin="mobile"
      cheap={cheap}
      head="lockLineOnly"
      hoursPublic={hoursPublic}
    />
  );
}

export const WatchSheet: React.FC<{
  watch: WatchSheetState | null;
  expectedId: string | null | undefined;
  onClose: () => void;
}> = ({ watch, expectedId, onClose }) => {
  const t = useT();
  return (
    <MobileSheet open={watch !== null} fill title={t('m-watch-sheet-title')} onClose={onClose}>
      {watch && expectedId && <WatchBody key={`${expectedId}:${watch.seq}`} expectedId={expectedId} seq={watch.seq} />}
    </MobileSheet>
  );
};
