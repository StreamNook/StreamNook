import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { MobileSheet } from '../ui/MobileSheet';
import { useT } from '../../i18n';

const ChatSettings = lazy(() => import('../../components/settings/ChatSettings'));

const ScrollToSectionOnMount: React.FC<{
  hostRef: React.RefObject<HTMLDivElement | null>;
  sectionId?: string | null;
}> = ({ hostRef, sectionId }) => {
  useEffect(() => {
    if (!sectionId) return;
    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      if (cancelled) return;
      const host = hostRef.current;
      if (!host) return;
      const target = host.querySelector<HTMLElement>(`#${CSS.escape(sectionId)}`);
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [hostRef, sectionId]);
  return null;
};

export const ChatSettingsSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  initialSectionId?: string | null;
}> = ({ open, onClose, initialSectionId }) => {
  const t = useT();
  const hostRef = useRef<HTMLDivElement | null>(null);
  return (
    <MobileSheet open={open} onClose={onClose} title={t('m-chat-settings-sheet-title')} maxHeightFraction={0.72} fill>
      <div ref={hostRef} className="pt-2">
        <Suspense fallback={<div className="py-10 text-center text-sm text-textMuted">{t('common-loading')}</div>}>
          <ChatSettings />
          {open && initialSectionId && (
            <ScrollToSectionOnMount hostRef={hostRef} sectionId={initialSectionId} />
          )}
        </Suspense>
      </div>
    </MobileSheet>
  );
};
