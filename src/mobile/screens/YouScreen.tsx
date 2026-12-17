// The You tab: your identity card as the screen's header (no title above it:
// the card says whose tab this is, and its Edit profile row is the way in to
// every picture, name and cosmetic), the accounts you are signed in with (each
// with its own sign in / sign out), then settings sections inline.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowCircleDown, MusicNotes, Scissors, Tray } from 'phosphor-react';
import { useMentionsStore } from '../mentions/mentionInbox';
import { ChevronRight, Clock } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { useMobileNavStore, type MobileTab } from '../navStore';
import { usePhonePrefs } from '../phonePrefs';
import { SegmentedControl, type Segment } from '../ui/SegmentedControl';
import { checkForAndroidUpdate, openAndroidUpdate, type AndroidUpdate } from '../updateCheck';
import { OwnIdentityCard, SignedOutIdentityCard } from '../profile/OwnIdentityHeader';
import { SettingsDirectory } from './SettingsSearch';
import { AccountsCard } from '../profile/AccountsCard';
import { RecapYouRow, RecapYouSeason } from '../recap/RecapYouSection';
import { useRecapYou } from '../recap/useRecapYou';
import { WatchSheet, type WatchSheetState } from '../profile/WatchSheet';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

export const YouScreen: React.FC = () => {
  const t = useT();
  const fmt = useFormat();
  const startTabs: Segment<MobileTab>[] = [
    { value: 'following', label: t('nav-tab-following') },
    { value: 'browse', label: t('nav-tab-browse') },
    { value: 'chats', label: t('nav-tab-chats') },
    { value: 'rewards', label: t('nav-tab-rewards') },
    { value: 'you', label: t('nav-tab-you') },
  ];
  const currentUser = useAppStore((s) => s.currentUser);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const setCosmeticsOpen = useMobileNavStore((s) => s.setCosmeticsOpen);
  const setMentionsOpen = useMobileNavStore((s) => s.setMentionsOpen);
  const inboxUnread = useMentionsStore((s) => s.unreadTotal);
  const openSongs = useMobileNavStore((s) => s.openSongs);
  const setMyClipsOpen = useMobileNavStore((s) => s.setMyClipsOpen);
  const startTab = usePhonePrefs((s) => s.startTab);
  const setStartTab = usePhonePrefs((s) => s.setStartTab);
  const addToast = useAppStore((s) => s.addToast);
  // Your Twitch Recap years (empty while signed out) and the story's sheet.
  const recap = useRecapYou();
  const [watch, setWatch] = useState<WatchSheetState | null>(null);
  const watchOpens = useRef(0);

  // Checked once when this tab mounts rather than at boot: a sideloaded app has
  // no store to notify anyone, but an update prompt is also not worth delaying
  // startup or interrupting a stream for. You is where app-level things live.
  const [update, setUpdate] = useState<AndroidUpdate | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const found = await checkForAndroidUpdate();
      if (!cancelled) setUpdate(found);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="sn-mobile-screen sn-tabbar-clearance">
      <div className="px-4 pt-2 pb-5">
        {currentUser?.user_id ? (
          <OwnIdentityCard
            userId={currentUser.user_id}
            displayName={currentUser.display_name || currentUser.username || currentUser.login || ''}
            login={currentUser.login}
            platformUrl={currentUser.profile_image_url}
            onEdit={() => setCosmeticsOpen(true)}
          />
        ) : (
          <SignedOutIdentityCard waiting={isAuthenticated} />
        )}
      </div>

      {/* Twitch's new Recap year, under your card while it is news. */}
      <RecapYouSeason years={recap.years} onOpen={recap.open} />

      {/* Only rendered when there is genuinely a newer build. Sideloaded apps
          get no store notification, so without this nobody ever learns an
          update exists. Tapping opens the public download page and Android's
          package installer takes it from there. */}
      {update && (
        <div className="px-3 mb-2">
          <button
            onClick={() =>
              void openAndroidUpdate().then((ok) => {
                if (!ok) addToast(t('you-screen-download-failed'), 'error');
              })
            }
            className="w-full flex items-center gap-3 px-3 py-3 rounded-lg bg-accent/10 active:bg-accent/20 text-left"
          >
            <ArrowCircleDown size={20} weight="fill" className="text-accent shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-textPrimary">
                {t('you-screen-update-to', { version: update.latest })}
              </span>
              <span className="block text-[12.5px] text-textMuted truncate">
                {update.size
                  ? t('you-screen-you-are-on-size', {
                      version: update.current,
                      size: fmt.number(update.size / 1048576, { maximumFractionDigits: 0 }),
                    })
                  : t('you-screen-you-are-on', { version: update.current })}
              </span>
            </span>
            <ChevronRight size={16} className="text-accent shrink-0" />
          </button>
        </div>
      )}

      {/* Your inbox (mentions, replies, highlights, and your Twitch whispers
          when Twitch is signed in), first among the things that are about you,
          then the songs you identified. The dot is the only mark unread gets
          here. */}
      <div className="px-4 mb-4">
        <div className="glass-panel w-full overflow-hidden">
          <button
            onClick={() => setMentionsOpen(true)}
            className="w-full flex items-center gap-3 px-3.5 py-3 text-left active:bg-surface-active"
          >
            <Tray size={20} className="text-textSecondary shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-medium text-textPrimary">{t('you-screen-inbox')}</span>
              <span className="block text-[12.5px] text-textMuted truncate">
                {currentUser?.user_id ? t('you-screen-inbox-whispers') : t('you-screen-inbox-replies')}
              </span>
            </span>
            {inboxUnread > 0 && (
              <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-label={t('you-screen-inbox-unread')} />
            )}
            <ChevronRight size={16} className="text-textMuted shrink-0" />
          </button>
          <div className="ml-[46px] border-t border-borderSubtle" />
          <button
            onClick={() => openSongs()}
            className="w-full flex items-center gap-3 px-3.5 py-3 text-left active:bg-surface-active"
          >
            <MusicNotes size={20} className="text-textSecondary shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-medium text-textPrimary">{t('you-screen-songs')}</span>
              <span className="block text-[12.5px] text-textMuted truncate">{t('you-screen-songs-detail')}</span>
            </span>
            <ChevronRight size={16} className="text-textMuted shrink-0" />
          </button>
        </div>
      </div>

      {/* Sign-in and sign-out live on each account's own row, so the action
          reads as acting on the account beside it, and nothing about signing
          out is hidden behind the floating tab bar. */}
      <div className="text-[12px] font-semibold text-textMuted uppercase tracking-wide px-4 mb-1">
        {t('you-screen-accounts')}
      </div>
      <div className="px-4 mb-4">
        <AccountsCard />
      </div>

      {/* Your Twitch: the clips you made and your Twitch Recap years, after
          Accounts. Both need a Twitch account, so the section waits for one. */}
      {currentUser?.user_id && (
        <>
          <div className="text-[12px] font-semibold text-textMuted uppercase tracking-wide px-4 mb-1">
            {t('you-screen-your-twitch')}
          </div>
          <div className="px-4 mb-4">
            <div className="glass-panel w-full overflow-hidden">
              <button
                onClick={() => setMyClipsOpen(true)}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-left active:bg-surface-active"
              >
                <Scissors size={20} className="text-textSecondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-medium text-textPrimary">{t('you-screen-your-clips')}</span>
                  <span className="block text-[12.5px] text-textMuted truncate">{t('you-screen-your-clips-detail')}</span>
                </span>
                <ChevronRight size={16} className="text-textMuted shrink-0" />
              </button>
              {recap.years.length > 0 && (
                <>
                  <div className="ml-[46px] border-t border-borderSubtle" />
                  <RecapYouRow years={recap.years} onOpen={recap.open} />
                </>
              )}
            </div>
          </div>
          <div className="px-4 mb-4">
            <div className="glass-panel w-full overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  watchOpens.current += 1;
                  setWatch({ seq: watchOpens.current });
                }}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-left active:bg-surface-active"
              >
                <Clock size={20} className="text-textSecondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-medium text-textPrimary">{t('you-screen-how-you-watch')}</span>
                  <span className="block text-[12.5px] text-textMuted truncate">{t('you-screen-how-you-watch-detail')}</span>
                </span>
                <ChevronRight size={16} className="text-textMuted shrink-0" />
              </button>
            </div>
          </div>
        </>
      )}
      {recap.sheet}
      <WatchSheet watch={watch} expectedId={currentUser?.user_id} onClose={() => setWatch(null)} />

      {/* Where the app lands on open. Following is the right default for most
          people, but someone who lives in Browse or checks drops first should
          not have to swipe past it every time; back unwinds to this tab too. */}
      <div className="text-[12px] font-semibold text-textMuted uppercase tracking-wide px-4 mb-1">
        {t('you-screen-open-on')}
      </div>
      {/* The segments share the row's width, so the track ends where the
          cards above and below it end; each is sized to its label, so all five
          fit on one line. */}
      <div className="px-4 mb-4">
        <SegmentedControl<MobileTab>
          label={t('you-screen-open-on')}
          value={startTab}
          onChange={setStartTab}
          segments={startTabs}
          fill
        />
      </div>

      <div className="text-[12px] font-semibold text-textMuted uppercase tracking-wide px-4 mb-1">
        {t('common-settings')}
      </div>
      {/* The search field over the section rows; while something is typed
          the rows give way to the settings that match. */}
      <SettingsDirectory />
    </div>
  );
};
