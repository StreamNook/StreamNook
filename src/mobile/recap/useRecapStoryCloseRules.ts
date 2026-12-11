// The Recap story is a full-screen cover: anything that moves the app under it
// must close it, or that thing opens out of sight. Links and tapped channels
// close it via navStore's dismissEverySheet; this adds what does not go through
// that door: another tab, the inbox opening, and the Twitch account changing or
// signing out.
import { useEffect } from 'react';
import { useAppStore } from '../../stores/AppStore';
import { useMobileNavStore } from '../navStore';

export function useRecapStoryCloseRules(open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const nav = useMobileNavStore.getState();
    const tab = nav.activeTab;
    const inboxWasOpen = nav.mentionsOpen;
    const user = useAppStore.getState().currentUser?.user_id ?? null;
    const offNav = useMobileNavStore.subscribe((s) => {
      if (s.activeTab !== tab || (s.mentionsOpen && !inboxWasOpen)) close();
    });
    const offApp = useAppStore.subscribe((s) => {
      if (!s.isAuthenticated || (s.currentUser?.user_id ?? null) !== user) close();
    });
    return () => {
      offNav();
      offApp();
    };
  }, [open, close]);
}
