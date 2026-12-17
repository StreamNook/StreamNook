import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from '../stores/AppStore';
import { didAnnounceNookmasThisSession, NOOKMAS_ACCOLADE_ID } from '../themes/themeUnlocks';
import { t as translate } from '../i18n';

/**
 * Shown even when routine toasts are muted, since a new earn is not routine.
 * Granting only unlocks the look; the member applies it themselves.
 *
 * Mount ONCE, in the main window only: every window hears the event, and a
 * second listener would say it twice.
 */
export function useRewardGrantedToast(): void {
  useEffect(() => {
    const unlisten = listen<{ reward_id: string; title: string | null }>('reward-granted', (event) => {
      if (event.payload.reward_id === NOOKMAS_ACCOLADE_ID) {
        if (didAnnounceNookmasThisSession()) return;
        useAppStore
          .getState()
          .addToast(
            translate('use-reward-granted-toast-nookmas'),
            'success',
            undefined,
            { alwaysShow: true },
          );
        return;
      }
      useAppStore
        .getState()
        .addToast(
          event.payload.title
            ? translate('use-reward-granted-toast-achievement', { title: event.payload.title })
            : translate('use-reward-granted-toast-achievement-default'),
          'success',
          undefined,
          { alwaysShow: true },
        );
    });
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, []);
}
