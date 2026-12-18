// Mobile navigation state: active bottom tab, sheet stack, the settings
// drill-in, and the Android back-button chain. The native side (MainActivity
// OnBackPressedCallback) calls window.__SN_BACK__(); a `true` return means the
// web layer consumed the press, `false` means native should moveTaskToBack
// (background, never kill).
import { create } from 'zustand';
import { useAppStore } from '../stores/AppStore';
import { useBadgeSpotlightStore } from '../stores/badgeSpotlightStore';
import { categoryAnswerOutcome, forgetFailedLinkedCategory, getLinkedCategory } from '../utils/linkedCategory';
import { startTab } from './phonePrefs';
import { runBackClaim } from '../utils/backClaim';
import { nextChat, type VerticalChatState } from './watch/verticalView';
import { MAX_PAGE_TAGS, normalizePageTags } from '../utils/streamTags';
import type { TwitchCategory } from '../types';

export type MobileTab = 'following' | 'browse' | 'chats' | 'rewards' | 'you';

/** Where an opened settings page should land: a section by its heading, and
 *  the row inside it when the page draws one by that title. */
export interface SettingsTarget {
  section: string;
  title?: string;
}

interface MobileNavState {
  activeTab: MobileTab;
  /** Open sheet ids, bottom-most first. Sheets self-register on open. */
  sheetStack: string[];
  /** Settings panel: the open tab id, or null (the section list lives on You). */
  settingsView: string | null;
  /** The section the open settings page scrolls to once it has drawn. Cleared
   *  by the page when it lands (or gives up on a page without anchors). */
  settingsTarget: SettingsTarget | null;
  /** The settings page a page was opened FROM (Changed settings opening a
   *  row's page), so back returns there instead of out to the You tab. */
  settingsReturn: string | null;
  /** Browse category drill: the open category's streams screen, or null. */
  browseCategory: TwitchCategory | null;
  /** Browse tag screen: the picked tags (1 to 5), or null while closed. It
   *  sits over the category drill (same z, mounted after it) and under the watch layer;
   *  every link closes it. */
  browseTags: string[] | null;
  cosmeticsOpen: boolean;
  /** The mentions inbox, over everything else (it opens from the chat too). */
  mentionsOpen: boolean;
  /** The whisper conversation shown in the open inbox (the chat's inbox sheet,
   *  or You > Inbox) in place of its list, by its key. */
  whisperKey: string | null;
  /** Your songs, over everything else like Mentions (a song card in any chat
   *  opens it too). */
  songsOpen: boolean;
  /** The song open in its detail, by its history key; null shows the list. */
  songsFocus: string | null;
  /** You > Your clips: the clips made in StreamNook on this account. */
  myClipsOpen: boolean;
  /** Watch presentation: full screen, or the draggable in-app mini player
   *  (the tab shell stays live behind it). System PiP is separate: that hands
   *  the whole activity to the OS window. */
  playerMode: 'full' | 'mini';
  /** The tall layout is up (SN-40: a tall picture on an upright phone in the
   *  full player); the watch layer keeps it. */
  verticalTall: boolean;
  /** The tall layout's chat: the lower third, cleared (pure video) or grown up
   *  the screen. Entered from `fullscreen_chat.vertical_open`; the grown chat
   *  is never remembered. */
  verticalChat: VerticalChatState;
  setVerticalTall: (tall: boolean) => void;
  setVerticalChat: (state: VerticalChatState) => void;
  watchChatVisible: boolean;
  inPip: boolean;
  setWatchChatSurface: (surface: { watchChatVisible: boolean; inPip: boolean }) => void;
  /** Campaign the Activity screen should scroll to and flash, set when you
   *  tap the live drop progress while watching. Cleared once consumed. */
  focusDropCampaignId: string | null;
  /** The badge a link asked Rewards to open, `<set>/<version>`; null otherwise. */
  badgeLinkKey: string | null;
  /** The tab Chats was opened from: Chats is a full-screen surface with no
   *  tab bar, and leaving it (the grabber, a slide down, back) returns here. */
  chatsReturnTab: MobileTab;
  /** How far above the bottom edge the Chats composer (and any banner over
   *  it) starts while a chat shows there, in CSS px; null elsewhere. Chats has
   *  no tab bar, so the mini player rests above this instead. */
  chatsFloor: number | null;
  setChatsFloor: (px: number | null) => void;
  exitChats: () => void;
  setTab: (tab: MobileTab) => void;
  /** Tap-through from the watch surface: shrink the player so playback (and
   *  the drop you are earning) keeps running, then land on that campaign. */
  openDropCampaign: (campaignId: string) => void;
  clearDropFocus: () => void;
  /** Pending Rewards segment jump (emote picker link, notification tap, inbound link). */
  rewardsSegmentAsk: { segment: 'drops' | 'badges' | 'emotes'; query?: string; seq: number } | null;
  openRewardsSegment: (segment: 'drops' | 'badges' | 'emotes', query?: string) => void;
  clearRewardsSegmentAsk: (seq: number) => void;
  /** A streamnook:///badge/... link (`<set>/<version>`): shrink the player,
   *  close every layer and sheet, and land on Rewards with the key set for
   *  RewardsScreen to open. */
  openBadgeLink: (key: string) => void;
  /** Nulls the link key, only while it still equals `key` (a newer link keeps its own). */
  clearBadgeLink: (key: string) => void;
  /** Bumped by every link that closes a badge sheet (`closeLinkSheet`, `openCategoryLink`): RewardsScreen closes a
   *  sheet it took from a link but MobileSheet has not pushed onto `sheetStack` yet, which the walk cannot see. */
  linkSheetSeq: number;
  /** A watch link: close every sheet and layer that would sit over the stream, a badge sheet a link opened
   *  included. The player and the tab stay, and so does an open category: the stream plays over it. */
  closeLinkSheet: () => void;
  /** A category link: close every sheet and layer, shrink the player and land on Browse on that category, named
   *  at once when the name is known, else nameless (the screen asks for its own name). */
  openCategoryLink: (id: string) => void;
  /** The name and art a lookup found, written only while the shown category is still the nameless copy of `id`. */
  fillBrowseCategory: (id: string, found: TwitchCategory) => void;
  pushSheet: (id: string) => void;
  popSheet: (id?: string) => void;
  openSettings: (tab: string, target?: SettingsTarget) => void;
  /** Back out of the open settings page: to the page it was opened from, if
   *  any, else to the You tab. */
  closeSettings: () => void;
  clearSettingsTarget: () => void;
  openBrowseCategory: (category: TwitchCategory | null) => void;
  /** Opens the Tag screen on these tags (spaces removed, case duplicates
   *  dropped, at most 5): the player shrinks so the stream keeps playing, and
   *  Browse is the tab under it. No tags left: nothing happens. */
  openTagScreen: (tags: string[]) => void;
  /** The Tag screen's picks changed: [] closes it; more than 5 writes nothing
   *  and answers false (the screen says "Up to 5 tags"). */
  setBrowseTags: (tags: string[]) => boolean;
  setCosmeticsOpen: (open: boolean) => void;
  setMentionsOpen: (open: boolean) => void;
  /** The open inbox turns into this conversation (whisperInbox's
   *  `openWhisperByKey` also opens an inbox when none is). */
  openWhisper: (key: string) => void;
  closeWhisper: () => void;
  /** Your songs, on one song's detail when `focus` is given. */
  openSongs: (focus?: string | null) => void;
  closeSongs: () => void;
  setSongsFocus: (key: string | null) => void;
  setMyClipsOpen: (open: boolean) => void;
  setPlayerMode: (mode: 'full' | 'mini') => void;
  /** Back chain: top sheet (the inbox sheet steps from a conversation to its list first) -> a song's detail -> songs -> inbox (a conversation, then the list) -> your clips -> settings -> cosmetics -> the tall layout's grown chat folds -> minimize the watch layer
   *  -> category drill -> a tab other than the start tab -> not consumed
   *  (native backgrounds the task). */
  handleBack: () => boolean;
}

/** What takes Back before the full player shrinks, in handleBack's order: an
 *  open sheet, Songs, the inbox, Your clips, Settings, Cosmetics. The watch
 *  layer's claim on chat's screen edge reads it too (SN-30), so a new Back
 *  consumer ahead of the player belongs here as well as in handleBack. */
export function backTakenBeforePlayer(s: {
  sheetStack: string[];
  songsOpen: boolean;
  mentionsOpen: boolean;
  myClipsOpen: boolean;
  settingsView: string | null;
  cosmeticsOpen: boolean;
}): boolean {
  return (
    s.sheetStack.length > 0 || s.songsOpen || s.mentionsOpen || s.myClipsOpen || !!s.settingsView || s.cosmeticsOpen
  );
}

const LAYERS_CLOSED = {
  browseTags: null,
  settingsView: null,
  settingsTarget: null,
  settingsReturn: null,
  cosmeticsOpen: false,
  mentionsOpen: false,
  whisperKey: null,
  songsOpen: false,
  songsFocus: null,
  myClipsOpen: false,
} as const;

// Pushed sheets close the way they close themselves: each id in a snapshot gets
// `sn:dismiss-sheet` (each pops itself in its effect cleanup, so the live stack
// is never iterated). `sheetStack: []` would leave them on screen. A chat badge
// sheet still waiting on Rust is not on the stack yet; its request is closed so
// it never pops up over what the link opens.
function dismissEverySheet(stack: readonly string[]): void {
  for (const id of [...stack].reverse()) {
    window.dispatchEvent(new CustomEvent('sn:dismiss-sheet', { detail: id }));
  }
  useBadgeSpotlightStore.getState().close();
}

function foundCopy(id: string): TwitchCategory | null {
  const record = getLinkedCategory(id);
  return record?.state === 'found' && record.category
    ? { id, name: record.category.name, box_art_url: record.category.box_art_url }
    : null;
}

export const useMobileNavStore = create<MobileNavState>((set, get) => ({
  // The chosen start tab, read synchronously so the very first frame is the
  // right tab rather than Following flashing before an effect corrects it.
  activeTab: startTab(),
  sheetStack: [],
  settingsView: null,
  settingsTarget: null,
  settingsReturn: null,
  browseCategory: null,
  browseTags: null,
  cosmeticsOpen: false,
  mentionsOpen: false,
  whisperKey: null,
  songsOpen: false,
  songsFocus: null,
  myClipsOpen: false,
  playerMode: 'full',
  verticalTall: false,
  verticalChat: 'lower',
  setVerticalTall: (tall) => set((s) => (s.verticalTall === tall ? s : { verticalTall: tall })),
  setVerticalChat: (state) => set((s) => (s.verticalChat === state ? s : { verticalChat: state })),
  watchChatVisible: false,
  inPip: false,
  setWatchChatSurface: ({ watchChatVisible, inPip }) =>
    set((s) =>
      s.watchChatVisible === watchChatVisible && s.inPip === inPip
        ? s
        : { watchChatVisible, inPip },
    ),
  focusDropCampaignId: null,
  rewardsSegmentAsk: null,
  badgeLinkKey: null,
  linkSheetSeq: 0,
  chatsReturnTab: startTab() === 'chats' ? 'following' : startTab(),
  chatsFloor: null,
  setChatsFloor: (px) => set((s) => (s.chatsFloor === px ? s : { chatsFloor: px })),

  setTab: (tab) =>
    set((s) =>
      tab === 'chats' && s.activeTab !== 'chats'
        ? { activeTab: tab, chatsReturnTab: s.activeTab }
        : { activeTab: tab },
    ),

  exitChats: () =>
    set((s) => (s.activeTab === 'chats' ? { activeTab: s.chatsReturnTab } : s)),

  openDropCampaign: (campaignId) =>
    set({
      playerMode: 'mini',
      activeTab: 'rewards',
      focusDropCampaignId: campaignId,
      // The category and Tag screens are layers over every tab; left open they would hide Rewards.
      browseCategory: null,
      browseTags: null,
    }),
  clearDropFocus: () => set({ focusDropCampaignId: null }),

  openRewardsSegment: (segment, query) => {
    dismissEverySheet(get().sheetStack);
    set((s) => ({
      playerMode: 'mini',
      ...LAYERS_CLOSED,
      browseCategory: null,
      activeTab: 'rewards',
      rewardsSegmentAsk: {
        segment,
        query,
        seq: (s.rewardsSegmentAsk?.seq ?? 0) + 1,
      },
    }));
  },
  clearRewardsSegmentAsk: (seq) =>
    set((s) => (s.rewardsSegmentAsk?.seq === seq ? { rewardsSegmentAsk: null } : s)),

  openBadgeLink: (key) => {
    dismissEverySheet(get().sheetStack);
    set({
      playerMode: 'mini',
      ...LAYERS_CLOSED,
      // The category screen is a layer over every tab; left open it would stand
      // between the badge sheet and Rewards once the sheet closes.
      browseCategory: null,
      activeTab: 'rewards',
      badgeLinkKey: key,
    });
  },
  closeLinkSheet: () => {
    dismissEverySheet(get().sheetStack);
    set((s) => ({ ...LAYERS_CLOSED, badgeLinkKey: null, linkSheetSeq: s.linkSheetSeq + 1 }));
  },
  openCategoryLink: (id) => {
    // A new link is a fresh attempt: a failed or missing record for the id goes,
    // so the screen asks again.
    forgetFailedLinkedCategory(id);
    dismissEverySheet(get().sheetStack);
    set((s) => ({
      playerMode: 'mini',
      ...LAYERS_CLOSED,
      activeTab: 'browse',
      badgeLinkKey: null,
      linkSheetSeq: s.linkSheetSeq + 1,
      // The category already shown keeps its name; a found record names a new
      // copy at once; anything else opens nameless and names itself.
      browseCategory:
        s.browseCategory?.id === id && s.browseCategory.name !== ''
          ? s.browseCategory
          : (foundCopy(id) ?? { id, name: '', box_art_url: '' }),
    }));
  },
  fillBrowseCategory: (id, found) =>
    set((s) => {
      const filled = categoryAnswerOutcome(s.browseCategory, id, { state: 'found', category: found });
      return filled ? { browseCategory: filled } : s;
    }),
  clearBadgeLink: (key) =>
    set((s) => (s.badgeLinkKey === key ? { badgeLinkKey: null } : s)),

  pushSheet: (id) =>
    set((s) => (s.sheetStack.includes(id) ? s : { sheetStack: [...s.sheetStack, id] })),

  popSheet: (id) =>
    set((s) => ({
      sheetStack: id ? s.sheetStack.filter((x) => x !== id) : s.sheetStack.slice(0, -1),
    })),

  openSettings: (tab, target) =>
    set((s) => ({
      settingsView: tab,
      settingsTarget: target ?? null,
      // One step of return is all the pages need: only Changed settings opens
      // another page from inside the layer.
      settingsReturn: s.settingsView && s.settingsView !== tab ? s.settingsView : null,
    })),
  closeSettings: () =>
    set((s) => ({ settingsView: s.settingsReturn, settingsReturn: null, settingsTarget: null })),
  clearSettingsTarget: () => set({ settingsTarget: null }),
  // The Tag screen draws over the category drill, so a category opened from a
  // Tag screen card would open under it, out of sight: the Tag screen goes.
  openBrowseCategory: (category) => set({ browseCategory: category, browseTags: null }),
  openTagScreen: (tags) => {
    const picked = normalizePageTags(tags).slice(0, MAX_PAGE_TAGS);
    if (picked.length === 0) return;
    set({ playerMode: 'mini', activeTab: 'browse', browseTags: picked });
  },
  setBrowseTags: (tags) => {
    const picked = normalizePageTags(tags);
    if (picked.length > MAX_PAGE_TAGS) return false;
    set({ browseTags: picked.length > 0 ? picked : null });
    return true;
  },
  setCosmeticsOpen: (open) => set({ cosmeticsOpen: open }),
  // A conversation shown in You > Inbox goes with it.
  setMentionsOpen: (open) => set(open ? { mentionsOpen: true } : { mentionsOpen: false, whisperKey: null }),
  openWhisper: (key) => set({ whisperKey: key }),
  closeWhisper: () => set({ whisperKey: null }),
  openSongs: (focus = null) => set({ songsOpen: true, songsFocus: focus }),
  closeSongs: () => set({ songsOpen: false, songsFocus: null }),
  setSongsFocus: (key) => set({ songsFocus: key }),
  setMyClipsOpen: (open) => set({ myClipsOpen: open }),
  setPlayerMode: (mode) => set({ playerMode: mode }),

  handleBack: () => {
    const { sheetStack, activeTab, settingsView, browseCategory, cosmeticsOpen, mentionsOpen, playerMode } =
      get();
    // Only what backTakenBeforePlayer lists may take Back before the player: a
    // consumer added here without it never runs, so the watch layer's claim on
    // chat's edge cannot drift from this list.
    if (backTakenBeforePlayer(get())) {
      if (sheetStack.length > 0) {
        const top = sheetStack[sheetStack.length - 1];
        window.dispatchEvent(new CustomEvent('sn:close-sheet', { detail: top }));
        return true;
      }
      if (get().songsOpen) {
        if (get().songsFocus) set({ songsFocus: null });
        else get().closeSongs();
        return true;
      }
      if (mentionsOpen) {
        // A conversation steps back to the list first.
        set(get().whisperKey ? { whisperKey: null } : { mentionsOpen: false });
        return true;
      }
      if (get().myClipsOpen) {
        set({ myClipsOpen: false });
        return true;
      }
      if (settingsView) {
        // Something inside Settings claimed Back first (a badge row picked up).
        if (runBackClaim()) return true;
        get().closeSettings();
        return true;
      }
      if (cosmeticsOpen) {
        set({ cosmeticsOpen: false });
        return true;
      }
      return true;
    }
    // Top-level overlays mounted outside the shell (SetupWizard at z-[60],
    // SN-584) claim Back here so hardware/gesture Back steps backward instead
    // of backgrounding the app.
    if (runBackClaim()) return true;
    // Back from the full watch view shrinks into the in-app mini player, so
    // browsing continues with the stream alive. Closing is the mini player's X.
    // The tall layout's grown chat folds back to the lower third first (SN-40).
    const app = useAppStore.getState();
    const watchUp = !!(app.streamUrl || app.isLoading) && playerMode === 'full';
    if (watchUp && get().verticalTall && get().verticalChat === 'expanded') {
      set({ verticalChat: nextChat('expanded', 'back') });
      return true;
    }
    if (watchUp) {
      set({ playerMode: 'mini' });
      return true;
    }
    // Chats is a surface over the tabs (and over a category page left open on
    // Browse): back leaves it for the tab it came from, category and all.
    if (activeTab === 'chats') {
      get().exitChats();
      return true;
    }
    // The Tag screen sits over the category drill: Back closes it first.
    if (get().browseTags) {
      set({ browseTags: null });
      return true;
    }
    if (browseCategory) {
      set({ browseCategory: null });
      return true;
    }
    // Back unwinds to the tab the app OPENS on, not to Following: someone who
    // starts on Browse expects back from Following to land on Browse, the
    // same way it would if they had never changed the default.
    const home = startTab();
    if (activeTab !== home) {
      set({ activeTab: home });
      return true;
    }
    return false;
  },
}));

export function installBackHandler(): () => void {
  const w = window as Window & { __SN_BACK__?: () => boolean };
  w.__SN_BACK__ = () => useMobileNavStore.getState().handleBack();
  return () => {
    delete w.__SN_BACK__;
  };
}
