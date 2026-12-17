import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { usePlatformAccountStore } from '../stores/platformAccountStore';
import { useFollowsStore } from '../stores/followsStore';
import { useAppStore } from '../stores/AppStore';
import { providerLabel, type ProviderId } from '../types/providers';
import { useVisibleInterval } from '../utils/useVisibleInterval';
import { Logger } from '../utils/logger';
import type { AccountRoster } from '../stores/accountRosterStore';
import { setMemberAliases } from '../utils/memberIdentity';
import { t as translate } from '../i18n';

/**
 * The events do the fast work; the slow backstop poll guarantees convergence
 * when a listener attached after an emit, an emit path was missed, or the
 * backend restarted. Any of those would otherwise leave the composer disabled
 * with no way back.
 */

const BACKSTOP_MS = 30_000;

let mounted = 0;

export function usePlatformAccountSync(): void {
  useEffect(() => {
    mounted += 1;
    if (mounted > 1) {
      Logger.warn(
        `[platform] usePlatformAccountSync mounted ${mounted} times in one window; it should be exactly one`,
      );
    }

    const refresh = () => {
      const wasYoutubeConnected = usePlatformAccountStore.getState().youtube.connected;
      void usePlatformAccountStore
        .getState()
        .refresh()
        .then(() => {
          if (wasYoutubeConnected && !usePlatformAccountStore.getState().youtube.connected) {
            useFollowsStore.getState().clearProviderLive('youtube');
          }
        });
    };

    refresh();

    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen('platform-account-changed', refresh).then((fn) => {
      // The listener can resolve after unmount; drop it immediately if so.
      if (disposed) fn();
      else unlisten = fn;
    });

    // The whole roster, pushed by Rust whenever any credential changes,
    // including Twitch, drops and 7TV, which have no event of their own here.
    let unlistenRoster: (() => void) | undefined;
    void listen<AccountRoster>('account-roster-changed', (e) => {
      usePlatformAccountStore.getState().applyRoster(e.payload);
    }).then((fn) => {
      if (disposed) fn();
      else unlistenRoster = fn;
    });

    // A session that died on its own (expired or revoked), as opposed to the
    // user signing out. Say so out loud: the silent version of this is the app
    // looking connected while nothing works, which reads as "nobody is live".
    let unlistenExpired: (() => void) | undefined;
    void listen<string>('platform-session-expired', (e) => {
      const provider = e.payload as ProviderId;
      Logger.info(`[platform] ${provider} session expired`);
      // Kick liveness keeps flowing on the app token, so its rows stay. YouTube
      // liveness needs the session, so its last-known rows are now unknowable;
      // keeping them would be exactly the false reading being fixed here.
      if (provider === 'youtube') {
        useFollowsStore.getState().clearProviderLive(provider);
      }
      const accounts = usePlatformAccountStore.getState();
      const reconnect =
        (provider === 'kick' || provider === 'youtube' || provider === 'tiktok') && accounts[provider].canSignIn
          ? { label: translate('use-platform-account-sync-reconnect'), onClick: () => void accounts.connect(provider) }
          : undefined;
      useAppStore
        .getState()
        .addToast(
          translate('use-platform-account-sync-session-expired', { provider: providerLabel(provider) }),
          'warning',
          reconnect,
        );
      refresh();
    }).then((fn) => {
      if (disposed) fn();
      else unlistenExpired = fn;
    });

    // Rust told StreamNook's account database about one of our own linked
    // accounts: every member alias this page cached (including a "nobody" for
    // our own Kick or YouTube account) is stale now.
    let unlistenAliases: (() => void) | undefined;
    void listen<string>('member-aliases-invalidated', () => {
      setMemberAliases(new Map());
    }).then((fn) => {
      if (disposed) fn();
      else unlistenAliases = fn;
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      mounted -= 1;
      unlisten?.();
      unlistenExpired?.();
      unlistenRoster?.();
      unlistenAliases?.();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useVisibleInterval(() => {
    void usePlatformAccountStore.getState().refresh();
  }, BACKSTOP_MS);
}
