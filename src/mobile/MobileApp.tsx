// Mobile shell root. The phone counterpart of App.tsx: same stores, same
// services, same theme system, phone-shaped chrome (bottom tabs, sheets,
// safe-area frame). Boot orchestration is deliberately replicated, not shared;
// see boot/useMobileBoot.ts for the contract with App.tsx.
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRevealRise } from './ui/revealRise';
import { AnimatePresence, motion } from 'framer-motion';
import './mobile.css';
import { registerMobileSettingsDelegate, useAppStore } from '../stores/AppStore';
import { applyNativeInsetsOnce } from './nativeInsets';
import { useThemeBoot } from '../boot/useThemeBoot';
import { useMobileBoot } from './boot/useMobileBoot';
import { useKeyboardInsets } from './ui/useKeyboardInsets';
import { useCurrentStreamStats } from '../utils/useCurrentStreamStats';
import { installBackHandler, useMobileNavStore } from './navStore';
import { installLifecycle } from './lifecycle';
import { installVideoCap } from './videoCap';
import { installLowPower } from './lowPower';
import { installAppPresence } from './appPresence';
import { usePageState } from './ui/usePageState';
import { focusUnder, refuseFocusIn, watchLayerUp } from './ui/coveredSurface';
import { MobileTabBar } from './MobileTabBar';
import { MobileOnboarding } from './MobileOnboarding';
// The real wizard, not a phone-shaped rewrite of it. SetupWizard is already
// mobile-adapted from the in-place-shell days: swipe navigation (framer `drag`),
// mobile padding and safe areas, a mobile back control, the pagination dots as a
// swipeable carousel, and MOBILE_SKIPPED_STEPS to drop steps that configure
// surfaces a phone does not have. Lazy so its ~1100 lines stay out of the main
// chunk for everyone past first run.
const SetupWizard = lazy(() => import('../components/SetupWizard'));
import { FollowingScreen } from './screens/FollowingScreen';
import { BrowseScreen } from './screens/BrowseScreen';
import { YouScreen } from './screens/YouScreen';
import { WatchScreen } from './screens/WatchScreen';
import { MobileNook } from './nook/MobileNook';
import { DualBridge } from './dual/DualBridge';
import { ChatsScreen } from './screens/ChatsScreen';
import { KeptSurface } from './KeptSurface';
import { useChatsLifecycle } from './chat/useChatsLifecycle';
import { SettingsScreen } from './screens/SettingsScreen';
import { CategoryStreamsScreen } from './screens/CategoryStreamsScreen';
import { TagScreen } from './screens/TagScreen';
import { RewardsScreen } from './screens/RewardsScreen';
import { CosmeticsScreen } from './screens/CosmeticsScreen';
import { MentionsScreen } from './screens/MentionsScreen';
import { MyClipsScreen } from './screens/MyClipsScreen';
import { InboxArrival } from './mentions/InboxArrival';
import { InboxSheet } from './mentions/InboxSheet';
import { installMentionInbox } from './mentions/mentionInbox';
import { SongsScreen } from './screens/SongsScreen';
import { installWhisperInbox } from './whispers/whisperInbox';
import { MobileClipSheet } from './watch/MobileClipSheet';
import { StreamQueueSheet } from './ui/StreamQueueSheet';
import { MobileClipEditor } from './watch/MobileClipEditor';
import { MobileChannelSheet } from './watch/MobileChannelSheet';
import { ChannelHoldSheet } from './ui/ChannelHold';
import { BadgeSheet } from './chat/BadgeSheet';
import LoadingWidget from '../components/LoadingWidget';
import { useT } from '../i18n';
import DeviceLoginOverlay from '../components/DeviceLoginOverlay';
import ToastManager from '../components/ToastManager';
import { usePlatformAccountSync } from '../hooks/usePlatformAccountSync';
import { useTwitchSignInPrompt } from '../hooks/useTwitchSignInPrompt';
import { useMentionPing } from '../hooks/useMentionPing';
import { useAutomationStatus } from '../hooks/useAutomationStatus';
import { useAutomationNotify } from '../hooks/useAutomationNotify';

const TAB_ORDER = ['following', 'browse', 'chats', 'rewards', 'you'] as const;

const MobileApp: React.FC = () => {
  const t = useT();
  useThemeBoot();
  useMobileBoot();
  // Kick account state (connected, name, busy) for the composer and Accounts.
  // Mounted exactly once; the hook warns on a second mount.
  usePlatformAccountSync();
  // Keeps this shell signed out while Rust says Twitch needs a new sign-in;
  // the sign-in screen itself says why.
  useTwitchSignInPrompt();
  useKeyboardInsets();
  // Shared with the desktop shell: the watched stream's viewer count is written
  // once at playback start and never refreshed without this.
  useCurrentStreamStats();
  // The chats outside any one screen: the stream tab, the saved chats, and
  // leaving the rooms after a while in the background.
  useChatsLifecycle();
  // Plays the mention and reply sounds Rust picks (Chat > Mentions & Replies),
  // as the desktop's main window does.
  useMentionPing();
  // Automations: the dot on the room tab and the channel line, and the Notify
  // actions' toasts and sounds.
  useAutomationStatus();
  useAutomationNotify();

  const isBooting = useAppStore((s) => s.isBooting);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const setupComplete = useAppStore((s) => s.settings.setup_complete);
  const [wizardDismissed, setWizardDismissed] = useState(false);
  const activeTab = useMobileNavStore((s) => s.activeTab);

  // Is the tab shell completely hidden behind the full-screen watch layer?
  //
  // The shell stays MOUNTED while you watch (so the back gesture and scroll
  // position survive), which means its stream cards keep animating their live
  // dots and hype-train shine forever, on a list nobody can see. Measured on
  // device: 29 `animate-ping` halos plus a hype-train badge, all running with
  // `iteration-count: infinite`, 24 of them off-screen, costing ~4.6% of a CPU
  // core. Each animating element is its own composited layer, so the compositor
  // services all of them every frame.
  //
  // Only in `full`. In `mini` the shell is genuinely visible behind the small
  // player, and the dots have to keep moving there.
  const playerMode = useMobileNavStore((s) => s.playerMode);
  const streamUrl = useAppStore((s) => s.streamUrl);
  const shellCovered = playerMode === 'full' && !!streamUrl && streamUrl !== 'offline';
  // PiP shows nothing of the shell either. Kept apart from shellCovered so the
  // tab bar does not re-enter around a PiP round trip.
  const page = usePageState();
  const shellHidden = shellCovered || page.pip;
  // A layer over the tabs (the inbox screen, settings, cosmetics, songs): the
  // browsing card waits for the tabs to show again.
  const layerOverTabs = useMobileNavStore(
    (s) => s.mentionsOpen || !!s.settingsView || s.cosmeticsOpen || s.songsOpen || s.myClipsOpen,
  );
  // The watch layer is up at full size over the shell: a stream, one still loading, or an offline
  // room (WatchScreen shows on `streamUrl || isLoading`), from the layer's first frame. Input
  // follows this one: the keyboard and the menus left open under the layer. The rests
  // (`data-sn-covered`: glass off, animations paused) keep `shellHidden`, which only turns on
  // once a stream is known, after the layer's fade-in, so nothing visible changes mid-fade.
  const isLoading = useAppStore((s) => s.isLoading);
  const shellOutOfSight = watchLayerUp(playerMode, streamUrl, isLoading) || page.pip;
  // When the layer covers the shell, a field typed in under it gives up the keyboard: a mention,
  // an alert or a link opens the player without the tap rule that would have put it away. Focus
  // that arrives while it is covered is refused too (a sheet above it picking a command focuses
  // the composer under the player).
  // State, not a ref: the shell only renders signed in, and a remounted shell must get the
  // listener again.
  const [shellEl, setShellEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!shellOutOfSight || !shellEl) return;
    const field = focusUnder<Element>(shellEl, document.activeElement);
    if (field instanceof HTMLElement) field.blur();
    return refuseFocusIn(shellEl);
  }, [shellOutOfSight, shellEl]);

  // Same backstop the desktop gate uses, and it matters MORE here: the wizard's
  // own comment records that `setup_complete` has been seen reverting to false
  // between launches ON ANDROID specifically, which reopens the wizard forever
  // and makes the app unusable. The wizard writes this key itself on finish, so
  // reading it is all that is needed. Key must match SETUP_COMPLETE_MARKER in
  // App.tsx.
  const setupMarked = (() => {
    try {
      return localStorage.getItem('streamnook-setup-complete') === 'true';
    } catch {
      return false;
    }
  })();
  const needsSetup = !setupComplete && !setupMarked && !wizardDismissed;

  // Slide direction for the tab transition: toward the newly selected tab.
  // Adjust-state-during-render idiom (no refs in render, no extra effect pass).
  const tabIndex = TAB_ORDER.indexOf(activeTab);
  const [prevTabIndex, setPrevTabIndex] = React.useState(tabIndex);
  const [direction, setDirection] = React.useState(1);
  if (prevTabIndex !== tabIndex) {
    setDirection(tabIndex >= prevTabIndex ? 1 : -1);
    setPrevTabIndex(tabIndex);
  }

  // The Chats tab stays mounted once opened, hidden and paused while another
  // tab is in front. Unmounting it slid the whole chat list (rows, emotes,
  // animated paints) out while the next tab mounted, and dropped frames on
  // every switch away; coming back rebuilt every row. Shown again, it eases in
  // on opacity and transform only, like the other tabs' slide.
  const [chatsKept, setChatsKept] = useState(activeTab === 'chats');
  if (activeTab === 'chats' && !chatsKept) setChatsKept(true);
  const chatsShown = activeTab === 'chats';
  const chatsRef = useRef<HTMLDivElement | null>(null);
  // Chats shown while the full player covered the shell (Close video lands
  // there) is already in place when the player fades: it does not rise as well
  // (revealRise.ts reads "covered" from the render before).
  const [chatsRise] = useState(() => createRevealRise(chatsShown, shellHidden));
  useEffect(() => {
    if (!chatsRise(chatsShown, shellHidden) || !chatsRef.current) return;
    // A surface over the tabs (no tab bar there), so it rises into place.
    chatsRef.current.animate(
      [
        { opacity: 0, transform: 'translateY(32px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }, [chatsRise, chatsShown, shellHidden]);

  useEffect(() => {
    document.body.dataset.snMobile = 'true';
    return () => {
      delete document.body.dataset.snMobile;
    };
  }, []);

  useEffect(() => installBackHandler(), []);
  useEffect(() => {
    registerMobileSettingsDelegate({
      open: (initialTab, initialSection, initialRow) => {
        const nav = useMobileNavStore.getState();
        const tabToMobileView: Record<string, string> = {
          player: 'Player',
          chat: 'Chat',
          moderation: 'Moderation',
          theme: 'Theme',
          notifications: 'Notifications',
          automations: 'Automations',
          cache: 'Cache',
          support: 'Support',
          backup: 'Backup',
          adfree: 'Ad-free',
          'ad-free': 'Ad-free',
          'whats-new': "What's New",
        };
        const view = (initialTab && tabToMobileView[initialTab.toLowerCase()]) || nav.settingsView || 'Player';
        nav.openSettings(view, initialSection ? { section: initialSection, title: initialRow } : undefined);
      },
      close: () => {
        useMobileNavStore.getState().closeSettings();
      },
    });
    return () => registerMobileSettingsDelegate(null);
  }, []);
  useEffect(() => installLifecycle(), []);
  useEffect(() => installMentionInbox(), []);
  useEffect(() => installWhisperInbox(), []);
  // Teach the resolver what this screen can show, before any stream resolves.
  useEffect(() => installVideoCap(), []);
  // Follow the system Battery Saver: still emotes, decorative motion off, 60 Hz.
  useEffect(() => installLowPower(), []);
  // The core's presence snapshot: the player reads whether Rust parked the relay.
  useEffect(() => installAppPresence(), []);
  useEffect(() => {
    applyNativeInsetsOnce();
  }, []);

  return (
    <div className="sn-mobile bg-background text-textPrimary">
      {isBooting ? (
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <LoadingWidget fullScreen={false} message={t('m-mobile-app-loading')} size={56} />
        </div>
      ) : needsSetup ? (
        /* FIRST RUN WINS OVER AUTH, and the order here is the whole point: the
           wizard performs the Twitch sign-in as one of its own steps (it calls
           loginToTwitch directly). Gating it behind `isAuthenticated` — which is
           what this did at first — means a signed-out first-run user can never
           reach it, and lands on the bare sign-in screen instead. Desktop gates
           purely on setup_complete for exactly this reason.
           `wizardDismissed` is the escape hatch so closing without finishing
           does not trap you here. */
        <Suspense
          fallback={
            <div className="flex-1 min-h-0 flex items-center justify-center">
              <LoadingWidget fullScreen={false} size={56} />
            </div>
          }
        >
          <SetupWizard isOpen onClose={() => setWizardDismissed(true)} />
        </Suspense>
      ) : !isAuthenticated ? (
        /* Signed out AFTER setup: a sign-out, a token expiry, a forced re-auth.
           Setup is already done, so re-running the wizard would be wrong; this
           is just the way back in. */
        <MobileOnboarding />
      ) : (
        <>
          <div
            ref={setShellEl}
            className="flex-1 min-h-0 flex flex-col relative overflow-hidden"
            data-sn-covered={shellHidden ? 'true' : undefined}
            data-sn-out-of-sight={shellOutOfSight ? 'true' : undefined}
            style={{ paddingTop: 'var(--sn-safe-t, 0px)' }}
          >
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={activeTab}
                className="flex-1 min-h-0 flex flex-col"
                initial={{ opacity: 0, x: 28 * direction }}
                animate={{ opacity: 1, x: 0, pointerEvents: 'auto' }}
                exit={{ opacity: 0, x: -28 * direction, pointerEvents: 'none' }}
                transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {activeTab === 'following' && <FollowingScreen />}
                {activeTab === 'browse' && <BrowseScreen />}
                {activeTab === 'rewards' && <RewardsScreen />}
                {activeTab === 'you' && <YouScreen />}
              </motion.div>
            </AnimatePresence>
            {chatsKept && (
              <KeptSurface ref={chatsRef} shown={chatsShown} style={{ paddingTop: 'var(--sn-safe-t, 0px)' }}>
                <ChatsScreen shown={chatsShown} idle={shellHidden || !page.visible} />
              </KeptSurface>
            )}
          </div>
          {/* Chats is a full-screen surface: no tab bar there. */}
          <MobileTabBar hidden={shellCovered || chatsShown} />
          {/* Browsing (no chat on screen): a new mention's or whisper's card
              rises over the tab bar, as it does over a chat's composer, and
              folds into the title row's inbox count. Its edges line up with
              the bar's. */}
          {isAuthenticated && !shellOutOfSight && !chatsShown && !layerOverTabs && page.visible && (
            <div
              className="fixed z-30 h-[70px] pointer-events-none [&>button]:pointer-events-auto"
              style={{
                left: 'calc(var(--sn-safe-l, 0px) + 10px)',
                right: 'calc(var(--sn-safe-r, 0px) + 10px)',
                bottom: 'calc(var(--sn-safe-b, 0px) + 14px + var(--sn-tabbar-h, 56px) + 6px)',
              }}
            >
              <InboxArrival side="right" surface="home" />
            </div>
          )}
          <InboxSheet surface="home" />
          <CategoryStreamsScreen />
          {/* Over the category drill (same z, later in the page), under Chats and the watch layer. */}
          <TagScreen />
          <WatchScreen />
          {/* Dual-screen handhelds: the desktop's MultiNook over the shell. */}
          <MobileNook />
          <DualBridge />
          <CosmeticsScreen />
          <MyClipsScreen />
          <SettingsScreen />
          {/* Over settings and the watch layer: the chat menu opens it too. */}
          <MentionsScreen />
          {/* Over Whispers: a song card in any chat opens it too. */}
          <SongsScreen />
          {/* Consumes the same `clipModal` store field the desktop <ClipModal />
              does. Without a mobile consumer, tapping a clip in chat flipped
              that state and rendered nothing. Portals to z-[9000] via
              MobileSheet, so it clears the watch layer regardless of position
              here. */}
          <MobileClipSheet />
          <MobileClipEditor />
          <MobileChannelSheet />
          {/* A held card's sheet: one for every card, so a card that moves or
              goes away after a press never takes the sheet with it. */}
          <ChannelHoldSheet />
          <StreamQueueSheet />
          <BadgeSheet />
        </>
      )}

      {/* Always mounted: device-code login fallback + toasts. */}
      <DeviceLoginOverlay />
      <ToastManager />
    </div>
  );
};

export default MobileApp;
