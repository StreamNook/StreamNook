import { IS_MOBILE } from '../../utils/platform';
import { settingNeedMet } from '../../utils/settingNeeds';
import {
  conceptsRequired,
  fieldHasAlike,
  normalizeSearchText,
  queryConcepts,
  searchField,
  type SearchConcept,
  type SearchField,
} from './searchWords';
export interface SettingsIndexEntry {
  tab: string;
  section: string;
  sectionId?: string;
  title: string;
  /** The row this setting is nested under, for a sub-setting drawn with
   *  SubControl. Search shows it in the trail and lands inside that row. */
  parent?: string;
  description?: string;
  /** A need (utils/settingNeeds.ts) this window must meet before the setting is
   *  offered: a row drawn only for some accounts. Search and the update-notes
   *  links skip the entry while the need is unmet. */
  needs?: string;
  /** A plugin row: choosing it opens the plugin's home or Marketplace page. */
  plugin?: { id: string; action: 'home' | 'detail' };
}

/** An entry's searchable texts, read once (the index never changes). */
interface PreparedEntry {
  title: SearchField;
  parent: SearchField;
  description: SearchField;
  section: SearchField;
  tab: SearchField;
  haystack: string;
  /** Every field's words, space-padded, to tell a word's start from its middle. */
  padded: string;
}

const prepared = new WeakMap<SettingsIndexEntry, PreparedEntry>();

const prepare = (entry: SettingsIndexEntry): PreparedEntry => {
  let p = prepared.get(entry);
  if (!p) {
    const title = searchField(entry.title);
    const parent = searchField(entry.parent);
    const description = searchField(entry.description);
    const section = searchField(entry.section);
    const tab = searchField(entry.tab);
    p = {
      title,
      parent,
      description,
      section,
      tab,
      haystack: `${title.raw} ${parent.raw} ${description.raw} ${section.raw} ${tab.raw}`,
      padded: `${title.padded}${parent.padded}${description.padded}${section.padded}${tab.padded}`,
    };
    prepared.set(entry, p);
  }
  return p;
};

/** Points for a concept typed exactly as the entry says it, or -1 when it does not.
 *  Found only inside a longer word ("ads" in "uploads") it still counts, last. */
const literalPoints = (p: PreparedEntry, token: string): number => {
  if (!p.haystack.includes(token)) return -1;
  const key = normalizeSearchText(token);
  if (key && !p.padded.includes(` ${key}`)) return 1;
  if (p.title.raw.startsWith(token)) return 100;
  if (p.title.raw.includes(token)) return 50;
  if (p.parent.raw.includes(token)) return 30;
  if (p.section.raw.includes(token)) return 20;
  if (p.description.raw.includes(token)) return 10;
  if (p.tab.raw.includes(token)) return 5;
  return 0;
};

/** Points for a concept the entry says in other words: three quarters of an exact hit. */
const alikePoints = (p: PreparedEntry, concept: SearchConcept): number => {
  if (concept.alike.length === 0) return 0;
  const fields: [SearchField, number][] = [
    [p.title, 50],
    [p.parent, 30],
    [p.section, 20],
    [p.description, 10],
    [p.tab, 5],
  ];
  for (const [field, points] of fields) {
    if (fieldHasAlike(field, concept)) return Math.round((points * 3) / 4);
  }
  return 0;
};

export const searchSettings = (
  query: string,
  limit = 50,
  // Optional whitelist of source tabs. Lets a scoped surface (e.g. the MultiChat
  // settings, which only has the Chat panel) search just its own settings.
  allowTabs?: string[],
): SettingsIndexEntry[] => {
  const concepts = queryConcepts(query);
  if (concepts.length === 0) return [];
  const required = conceptsRequired(concepts.length);

  const scored: { entry: SettingsIndexEntry; score: number; matched: number; exact: number }[] = [];

  for (const entry of SETTINGS_INDEX) {
    if (allowTabs && !allowTabs.includes(entry.tab)) continue;
    if (entry.needs && !settingNeedMet(entry.needs)) continue;
    const p = prepare(entry);

    let matched = 0;
    let exact = 0;
    let score = 0;
    for (const concept of concepts) {
      const lit = literalPoints(p, concept.literal);
      if (lit >= 0) {
        matched++;
        exact++;
        score += lit;
        continue;
      }
      const alike = alikePoints(p, concept);
      if (alike > 0) {
        matched++;
        score += alike;
      }
    }

    if (matched >= required) scored.push({ entry, score, matched, exact });
  }

  // Most ideas answered first, then most typed exactly as the row says them,
  // then where they landed (title over description).
  scored.sort((a, b) => b.matched - a.matched || b.exact - a.exact || b.score - a.score);
  return scored.slice(0, limit).map((s) => s.entry);
};

/** The entry a link names (by row title, on its tab when one is given), skipping
 *  a setting this window cannot show right now. */
export const findSettingsEntry = (title: string, tab?: string | null): SettingsIndexEntry | undefined =>
  SETTINGS_INDEX.find(
    (e) => e.title === title && (!tab || e.tab === tab) && (!e.needs || settingNeedMet(e.needs)),
  );

// Manual index for the in-Settings search box. Mirrors the rendered
// <SettingsSection>/<SettingsRow> tree in src/components/settings/. `sectionId`
// must equal the DOM id on the matching <SettingsSection> (or its wrapper) so a
// hit scrolls to it; sections with no id just switch tabs. `description` is part
// of the haystack, so pack synonyms in. Keep this in sync with the command
// palette catalog in src/utils/commandPaletteSources.ts.
export const SETTINGS_INDEX: SettingsIndexEntry[] = [
  {
    tab: 'Player',
    section: 'Player Buttons',
    title: 'Player Buttons',
    description: 'Choose which action buttons (follow, subscribe, create clip, songs, share, clips & vods, add to multinook, refresh, close) appear in the top-right of the video player. Songs identifies the song playing and opens your songs. Previously "Player Overlay Buttons".'
  },
  {
    tab: 'Player',
    section: 'Mouse Controls',
    sectionId: 'settings-section-mouse-controls',
    title: 'Scroll volume',
    description: 'Scroll the mouse wheel over the video to change volume up or down, louder quieter, one handed mouse only control. Previously "Scroll to change volume".'
  },
  {
    tab: 'Player',
    section: 'Mouse Controls',
    sectionId: 'settings-section-mouse-controls',
    title: 'Scroll for About',
    description: "Scroll down over the player (with Shift when the wheel is set to volume) to slide the channel's About panel up over the stream. Previously \"Scroll to open Channel About\"."
  },
  {
    tab: 'Player',
    section: 'Mouse Controls',
    sectionId: 'settings-section-mouse-controls',
    title: 'Click to pause',
    description: 'Click the video to pause or play the stream. Turn it off and a click only leaves the chat box, so Space, M and the other player keys work without pausing.'
  },
  {
    tab: 'Player',
    section: 'Mouse Controls',
    sectionId: 'settings-section-mouse-controls',
    title: 'Middle-click mute',
    description: 'Click the scroll wheel or middle mouse button over the player to mute and unmute the stream without the keyboard. Previously "Middle-click to mute".'
  },
  {
    tab: 'Player',
    section: 'Second screen',
    sectionId: 'settings-section-second-screen',
    title: 'Use second screen',
    description: 'On a device with two screens, such as a dual screen handheld, MultiNook streams, chat and controls go on the second screen. Turn off if a monitor or other display is connected and should not be used.'
  },
  {
    tab: 'Player',
    section: 'Mouse Controls',
    sectionId: 'settings-section-mouse-controls',
    title: 'Middle-click opens MultiNook',
    description: 'Click the scroll wheel or middle mouse button on a stream card in Home or a sidebar channel to open it in MultiNook, multi view, watch several streams side by side, alongside the stream you are watching.'
  },
  {
    tab: 'Player',
    section: 'Mouse Controls',
    sectionId: 'settings-section-mouse-controls',
    title: 'Step',
    parent: 'Scroll volume',
    description: 'How much one mouse wheel notch changes the volume, from 1 to 25 percent. Also used by the volume up and volume down keyboard shortcuts. Previously "Volume Step".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'When you unpause',
    description: 'Where a paused live stream starts again: where you paused, or jump to live. Unpause, resume, play again after a pause, go live, jump to the live edge, catch up to live, stay behind, delay after pausing, live latency after pause.'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Resume VODs',
    description: 'Reopening a past broadcast picks up at your last position, and Home keeps a Continue Watching row. Previously "Resume VODs where you left off".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Device sync',
    parent: 'Resume VODs',
    description: 'Keep Continue Watching and your place in each VOD the same on every StreamNook you sign in to, and in Twitch apps.'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Live streams',
    parent: 'Resume VODs',
    description: 'Continue Watching also shows live streams you left partway through, each opening its recording where you left. Resume a livestream, pick up a stream where I left off, live resume.'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Auto-Switch',
    description: 'When a stream goes offline, automatically switch to another stream.'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Stream switching',
    description: 'When the channel you are watching goes offline, StreamNook picks a new live stream and starts it for you. Previously "Move to another stream when this one ends".'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Destination',
    parent: 'Stream switching',
    description: 'The most-watched live stream in the same category, or one of your followed channels that is live right now. Previously "Where to go next".'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Notice',
    parent: 'Stream switching',
    description: 'A toast names the new channel each time StreamNook switches for you. Previously "Tell me when it switches".'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Follow raids',
    description: 'When the streamer raids another channel, StreamNook jumps there with them (you need to be signed in). Previously "Follow raids automatically".'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Advance queue when stream ends',
    description: 'Automatically load the next channel in your Stream Queue when the current stream goes offline. Up next, stream queue, auto advance.'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Switch queue if category changes',
    description: 'Automatically advance to the next channel in your Stream Queue if the streamer switches to a different game or category. Drop farming, game switch.'
  },
  {
    tab: 'Player',
    section: 'Auto-Switch',
    sectionId: 'settings-section-auto-switch',
    title: 'Skip offline queued streams',
    description: 'Pass over offline channels in your Stream Queue until a live stream is found, leaving offline entries in place. Live only.'
  },
  {
    tab: 'Player',
    section: 'Offline Chat',
    sectionId: 'settings-section-offline-chat',
    title: 'Offline Chat',
    description: "A channel's chat while it is not streaming: its offline screen, its latest broadcast, and the stream itself when it starts."
  },
  {
    tab: 'Player',
    section: 'Offline Chat',
    sectionId: 'settings-section-offline-chat',
    title: 'Stay in chat',
    description: "When the stream you are watching ends, you stay in the channel's chat instead of being switched away. Previously \"Stay in chat after the stream ends\"."
  },

  {
    tab: 'Player',
    section: 'Connection & Codecs',
    sectionId: 'settings-section-streaming',
    title: 'Connection & Codecs',
    description: 'Codec preferences and stream resolve timing: connection timeout and auto-retry delay. Previously "Streaming".'
  },
  {
    tab: 'Player',
    section: 'Connection & Codecs',
    sectionId: 'settings-section-streaming',
    title: 'Video codecs',
    description: 'Asks Twitch for AV1 and h265 (HEVC) versions of the stream alongside h264, which some channels offer at better quality for the same bandwidth. Previously "AV1 & h265" and "Allow AV1 and h265 streams".'
  },
  {
    tab: 'Player',
    section: 'Connection & Codecs',
    sectionId: 'settings-section-streaming',
    title: 'Start timeout',
    description: 'How long StreamNook keeps trying to open a stream before giving up, which helps when a channel has only just gone live. Previously "Keep trying for a set time".'
  },
  {
    tab: 'Player',
    section: 'Connection & Codecs',
    sectionId: 'settings-section-streaming',
    title: 'Retry delay',
    description: 'How long to wait between attempts while a stream has not started yet (0 means a single attempt). Previously "Pause between attempts".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Playback',
    description: 'Playback behavior: autoplay, live edge, low latency, buffer, quality, volume, aspect ratio, mute. Previously "Video Player".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Autoplay',
    description: 'The stream starts playing the moment it loads, with no need to press play. Previously "Play as soon as a stream opens".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Media keys',
    description: 'The keyboard play/pause key controls the stream. Turn it off so the media keys go to your music player instead; applies after a restart. Ignore media keys, hardware keys, Windows media controls.'
  },
  {
    tab: 'Player',
    section: 'Latency & Buffering',
    sectionId: 'settings-section-latency',
    title: 'Target latency',
    description: 'How far behind the live edge the player rides; lower is closer to live (reopen the stream to apply). Previously "How close to live to stay".'
  },
  {
    tab: 'Player',
    section: 'Latency & Buffering',
    sectionId: 'settings-section-latency',
    title: 'Low latency',
    description: 'Uses the low-latency engine to hold a tight live edge gap smoothly on channels that support it. Previously "Low Latency".'
  },
  {
    tab: 'Player',
    section: 'Latency & Buffering',
    sectionId: 'settings-section-latency',
    title: 'Stream-bar latency pill',
    description: 'Shows live latency beside the LIVE button on the player bar with health state and click-to-jump-live. Live delay, latency readout, stream bar stats.'
  },
  {
    tab: 'Player',
    section: 'Latency & Buffering',
    sectionId: 'settings-section-latency',
    title: 'Buffer',
    description: 'How much video the player keeps loaded ahead of playback; more is steadier on a shaky connection but adds delay. Previously "Buffer up to a set length".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Flip video horizontally',
    description: 'Mirrors the stream picture left to right without flipping controls or overlays.'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Start quality',
    description: 'Every stream opens at this quality, and you can change it anytime from the player controls. Auto steps down when your connection struggles, so the stream keeps playing, and back up when it recovers. Adaptive, bitrate, buffering, slow connection. Previously "Quality to start streams at", "Auto (Source)".'
  },
  {
    tab: 'Player',
    section: 'Picture',
    title: '16:9 window',
    description: "Resizing the window snaps to the video's shape, so you never see black bars around the picture. Previously \"Keep the window at 16:9\"."
  },
  {
    tab: 'Player',
    section: 'Picture',
    title: 'Cinema mode',
    description: 'Letterbox bar color. Cinema Mode uses classic black bars; off matches the bars to your theme background so the video floats. Black bars, color-matched, immersive, pillarbox. Previously "Cinema Mode".'
  },
  {
    tab: 'Player',
    section: 'Picture',
    title: 'Title bar auto-hide',
    description: 'The title bar slides away while a stream plays, so the picture fills the window; move the mouse to the top edge to bring it back. Hide title bar while watching, auto-hide top bar, hover toolbar, borderless, distraction-free, edge to edge, without full screen.'
  },
  {
    tab: 'Player',
    section: 'Picture',
    title: 'Always show stream info',
    description: 'Keeps the stream title, tags, action buttons, and bottom player bar visible without hovering the video.'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Start muted',
    description: 'Every stream opens silent until you unmute it. Previously "Start streams muted".'
  },
  {
    tab: 'Player',
    section: 'Playback',
    sectionId: 'settings-section-video-player',
    title: 'Start volume',
    description: 'The volume every stream opens at before you adjust it. Previously "Starting volume".'
  },
  {
    tab: 'Player',
    section: 'Audio Boost',
    sectionId: 'settings-section-audio-boost',
    title: 'Audio Boost',
    description: 'Compressor and makeup gain to even out loud and quiet moments and make the stream louder without clipping.'
  },
  {
    tab: 'Player',
    section: 'Audio Boost',
    sectionId: 'settings-section-audio-boost',
    title: 'Volume leveling',
    description: "Evens out the stream's loudness and lifts it, on top of the normal volume slider. Previously \"Leveling\" and \"Turn on Audio Boost\"."
  },
  {
    tab: 'Player',
    section: 'Audio Boost',
    sectionId: 'settings-section-audio-boost',
    title: 'Boost',
    parent: 'Volume leveling',
    description: 'How much louder to make the stream after compression (volume boost / gain).'
  },
  {
    tab: 'Player',
    section: 'Audio Boost',
    sectionId: 'settings-section-audio-boost',
    title: 'Compressor',
    parent: 'Volume leveling',
    description: 'Threshold, ratio, knee, attack and release controls for the audio compressor. Previously "Advanced Compressor Controls".'
  },
  {
    tab: 'Player',
    section: 'Song Identification',
    sectionId: 'settings-section-song-id',
    title: 'Song Identification',
    description: 'Identify the music playing in a stream (what song is this). Powers the /song chat command and the player music button; names the track and links it on Spotify, Apple Music, YouTube Music, Deezer, Tidal and more. Shazam, recognize, now playing.'
  },
  {
    tab: 'Player',
    section: 'Song Identification',
    sectionId: 'settings-section-song-id',
    title: 'Your songs',
    description: 'Every song you identified, newest first, with its links and where you heard it. Song history, a list of identified songs, remember song names.'
  },
  {
    tab: 'Player',
    section: 'Song Identification',
    sectionId: 'settings-section-song-id',
    title: 'Listen time',
    description: 'How many seconds of audio to fingerprint; longer matches more reliably over talking or noise, but the result takes a little longer to appear.'
  },
  {
    tab: 'Player',
    section: 'Song Identification',
    sectionId: 'settings-section-song-id',
    title: 'Retries',
    description: 'If the first listen finds nothing, StreamNook listens again this many times. Previously "Retries when nothing matches".'
  },
  {
    tab: 'Player',
    section: 'Picture',
    title: 'Ambient glow',
    description: 'The player glows with the stream, picking up the color of whatever is on screen, so a neon game and a talk show look different. Glow with the stream, ambient light, backdrop color, bias lighting.'
  },
  {
    tab: 'Player',
    section: 'Latency & Buffering',
    sectionId: 'settings-section-latency',
    title: 'Latency & Buffering',
    description: 'How close to live the player rides, low latency, and how much video it keeps loaded ahead. Delay, live edge, buffering, stutter.'
  },
  {
    tab: 'Player',
    section: 'Picture',
    title: 'Picture',
    description: 'The window shape and what surrounds the video: 16:9 window, cinema mode letterbox bars, ambient glow.'
  },
  {
    tab: 'Theme',
    section: 'Theme',
    title: 'Theme',
    description: 'Pick a color theme or build your own. Themes set the palette only; font and glassiness are chosen separately, so you can use any font with any theme. Signature themes: Frosted Glass, Standard Issue, OLED, Prism (spectral dispersion, refracted light, iridescent, optical).'
  },
  {
    tab: 'Theme',
    section: 'Glassiness',
    title: 'Glassiness',
    description: 'How see-through and frosted every surface is, for every theme. 100% is the signature glass; 0% removes all transparency and blur for a completely flat, solid, opaque look.'
  },
  {
    tab: 'Theme',
    section: 'Font',
    sectionId: 'settings-section-font',
    title: 'Font',
    description: 'Interface font, independent of the theme. Choose any font with any theme. Satoshi, Twitch (Inter), Geist, Manrope, Outfit, Space Grotesk, Serif, System, or a custom font of your own.'
  },
  {
    tab: 'Theme',
    section: 'Font',
    sectionId: 'settings-section-font',
    title: 'Custom font',
    // A phone draws only fonts the app downloads; a PC also has its installed ones.
    description: IS_MOBILE
      ? 'Use any font you want for the app. Type a name like Poppins, Bebas Neue, or Rubik and it loads automatically.'
      : 'Use any font you want for the app. Type a name like Poppins, Bebas Neue, or Rubik and it loads automatically, or type the name of a font already installed on this PC.'
  },
  {
    tab: 'Chat',
    section: 'Chat Profiles',
    sectionId: 'settings-section-chat-profiles',
    title: 'Chat profiles',
    description: 'Saved ways for chat to look and filter, like Watching, Streaming, Modding and Fast Chat, that you can switch between. Presets.'
  },
  {
    tab: 'Chat',
    section: 'Chat Profiles',
    sectionId: 'settings-section-chat-profiles',
    title: 'Auto-switch when broadcasting',
    description: 'Automatically switch to a chat profile while OBS, Streamlabs, or Prism Live Studio is running, even when Streamer Mode is off.'
  },
  {
    tab: 'Chat',
    section: 'Chat Header',
    sectionId: 'settings-section-chat-header',
    title: 'Show the bar',
    description: 'Show or hide the bar above chat (the chat header), choose what is on it and drag it in order: linked chats, look and filter, chat profile, closet, viewers, pinned message, translate, search, pop out.'
  },
  {
    tab: 'Chat',
    section: 'Chat Translation',
    sectionId: 'settings-section-chat-translation',
    title: 'Show Translate on messages',
    description: 'Show a Translate action on chat messages so individual lines can be translated on demand while preserving emotes, mentions, and links.'
  },
  {
    tab: 'Chat',
    section: 'Chat Translation',
    sectionId: 'settings-section-chat-translation',
    title: 'Translate into',
    description: 'Choose the language chat messages translate into, or follow your app and device language automatically.'
  },
  {
    tab: 'Chat',
    section: 'Chat Translation',
    sectionId: 'settings-section-chat-translation',
    title: 'Translate every chat',
    description: 'Automatically translate (auto-translate) new messages in every open chat, and see which chats you turned on one by one.'
  },
  {
    tab: 'Chat',
    section: 'Chat Translation',
    sectionId: 'settings-section-chat-translation',
    title: 'Translate from',
    description: 'Translate every language, only the languages you pick, or all except the ones you already read.'
  },
  {
    tab: 'Chat',
    section: 'Chat Translation',
    sectionId: 'settings-section-chat-translation',
    title: 'Languages on this device',
    description: 'The languages downloaded for translating chat, how much space each takes, and a way to download more ahead of time or remove them. Translation is private and works offline.'
  },
  {
    tab: 'Chat',
    section: 'Combined Chat',
    sectionId: 'settings-section-combined-chat',
    title: 'Merged feed',
    description: 'Merge the Twitch, YouTube, Kick and TikTok chat of one streamer into a single feed. Combined chat, multi platform chat, multistream chat, see youtube chat in twitch chat, kick chat together, tiktok chat together, unified chat, cross platform chat, merged chat. Previously "Combine chat across platforms".'
  },
  {
    tab: 'Chat',
    section: 'Combined Chat',
    sectionId: 'settings-section-combined-chat',
    title: 'Suggestions',
    parent: 'Merged feed',
    description: 'Look for a Kick or YouTube channel of the same name when you open a stream; anything found waits behind the + in the chat header. Link channels, same streamer on another platform, connect kick to twitch channel, find youtube channel, auto detect, multistreamer. Previously "Suggest links".'
  },
  {
    tab: 'Chat',
    section: 'Combined Chat',
    sectionId: 'settings-section-combined-chat',
    title: 'Platform marks',
    parent: 'Merged feed',
    description: 'Show a small platform logo on messages from another platform. Platform badge, source icon, which platform, provider logo in chat. Previously "Mark where a message came from".'
  },
  {
    tab: 'Chat',
    section: 'Combined Chat',
    sectionId: 'settings-section-combined-chat',
    title: 'Platforms',
    parent: 'Merged feed',
    description: 'Choose which platforms may join a combined feed. Twitch, YouTube, Kick, TikTok, turn off a platform, exclude platform. Previously "Platforms to include".'
  },
  {
    tab: 'Chat',
    section: 'Chat Placement',
    title: 'Chat Placement',
    description: 'Choose where to display the chat window (right, bottom) or hide it completely.'
  },
  {
    tab: 'Chat',
    section: 'Chat Placement',
    title: 'Position',
    description: 'Dock chat to the left, right, or bottom of the player, or hide it to give the video the whole window. Previously "Where chat sits".'
  },
  {
    tab: 'Chat',
    section: 'Channel Points',
    title: 'Channel Points',
    description: 'Auto-claim the bonus chest on the stream you are watching. Channel points and bonus claim.'
  },
  {
    tab: 'Chat',
    section: 'Channel Points',
    title: 'Bonus chests',
    description: 'Collects the bonus chest on the stream you are watching the moment it appears. Previously "Auto-claim bonus chests".'
  },
  {
    tab: 'Chat',
    section: 'Drops',
    title: 'Drops',
    description: 'Your progress toward drops on the channel you are watching, in chat. Drops bar, drop progress, rewards, claim.'
  },
  {
    tab: 'Chat',
    section: 'Drops',
    title: 'Drops progress',
    description: 'A slim bar above the message box shows the next drop you are earning on this channel. Click it to see every reward you can earn here and claim the ones that are ready.'
  },
  {
    tab: 'Chat',
    section: 'YouTube Chat',
    sectionId: 'settings-section-youtube-chat',
    title: 'Feed',
    description: "Live chat shows everything, while Top chat is YouTube's own filtered view that keeps a very fast chat readable. Previously \"Which chat to read\"."
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Chat Events',
    description: 'What live channel activity shows while you watch: polls, predictions, and channel point redemptions. Turn any off to keep chat clean.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Polls',
    description: 'Show a live poll card at the top of chat when the streamer runs one, with the running vote tally.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Predictions',
    description: 'Show a live prediction card at the top of chat, with the outcomes and how points are stacking up.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Starting a poll or prediction',
    description: 'On your own channel, the Tools button beside the message box has Start a poll and Start a prediction, which open a builder with outcomes, a duration, channel-point voting and a live preview. Also reachable with /poll and /prediction. Previously the chart button.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Top card',
    parent: 'Predictions',
    description: 'Pick which card sits on top when a poll and a prediction run at the same time. Previously "When both are running".'
  },
  {
    tab: 'Chat',
    section: 'Hype Train',
    title: 'Hype Train bar',
    description: 'Show the hype train progress bar at the top of chat while a hype train runs. Hide hype train, hype train banner, progress bar.'
  },
  {
    tab: 'Chat',
    section: 'Hype Train',
    title: 'Level-up confetti',
    description: 'Throws confetti down chat whenever a hype train levels up. Turn off to disable confetti altogether. Disable confetti, turn off confetti, stop confetti, hype train confetti.'
  },
  {
    tab: 'Chat',
    section: 'Hype Train',
    title: 'Confetti cleanup',
    description: 'Hype train confetti that lands on the message box fades away a few seconds after it settles; off, it stays until you brush it away. Clear confetti on its own, auto clear, remove confetti, confetti stays, level up confetti.'
  },
  {
    tab: 'Chat',
    section: 'Hype Train',
    title: 'Delay',
    parent: 'Confetti cleanup',
    description: 'How many seconds landed confetti rests before it fades, from 0 to 15 (0s stops confetti from landing on the message box). Confetti timer, how long confetti stays.'
  },
  {
    tab: 'Chat',
    section: 'Fundraisers',
    title: 'Fundraiser card',
    description: 'A card at the top of chat while a channel raises money for charity on Twitch: the charity, how much has been raised, and Donate. Donate, donation, charity, fundraiser, Together for Good.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Redemptions',
    description: 'Shows a chat row when someone redeems a reward that does not post its own message, like a no-input reward. Previously "Channel point redemptions".'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Redemption style',
    description: 'How channel points messages, like Highlight My Message, stand out: a banded wash (Gradient), one even tint (Solid), or a bar down the left side (Edge). Highlighted message style.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Redemption color',
    description: 'The tint behind channel points messages, like Highlight My Message. Highlighted message color, redeem color, channel points color.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Gift sub batches',
    description: "Shows one 'gifting N subs' row with the recipients attached when someone gifts a batch, instead of a row per gift. Previously \"Collapse gift-sub floods\"."
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Show all recipients',
    parent: 'Gift sub batches',
    description: "Lists every gifted viewer in a collapsed gift-sub batch by default, instead of hiding names behind '+N more'. Your own name is always highlighted."
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Clip chat replay',
    description: 'Shows the chat that was live while a clip was recorded, beside the clip. Previously "Chat replay on clips".'
  },
  {
    tab: 'Chat',
    section: 'Chat Logging',
    title: 'Chat Logging',
    description: 'Save chat to plain text files as you watch: one folder per channel, one file per day. Log folder, per-channel filter, timestamps, events and moderation.'
  },
  {
    tab: 'Chat',
    section: 'Chat Logging',
    title: 'Save logs',
    description: 'Writes chat to plain text files as you watch: one folder per channel, one file per day. Previously "Save chat logs".'
  },
  {
    tab: 'Chat',
    section: 'Chat Logging',
    title: 'Folder',
    parent: 'Save logs',
    description: 'Where the files are written. Browse to pick your own folder, Reset to go back to the default. Previously "Log folder".'
  },
  {
    tab: 'Chat',
    section: 'Chat Logging',
    title: 'Channels',
    parent: 'Save logs',
    description: 'Restrict logging to specific channels. Leave empty to log every channel you open. Previously "Only log these channels".'
  },
  {
    tab: 'Chat',
    section: 'Chat Logging',
    title: 'Events',
    parent: 'Save logs',
    description: 'Also log subscriptions, raids, announcements, timeouts, and deleted messages. Previously "Events and moderation".'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Message Layout',
    description: 'How chat messages are laid out: dividers, striped rows, spacing, text size and weight, timestamps, message animation, history opacity.'
  },
  {
    tab: 'Chat',
    section: 'Pinned Messages',
    title: 'Pinned Messages',
    description: 'How a pinned message shows at the top of chat: open or collapsed when you arrive, and whether a collapsed pin is a thin bar or hidden.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Names & Badges',
    description: 'How chatter names look: name prefix and style, readable colors, badges and add-on badges, profile pictures, the @ before names, 7TV paints and cosmetics.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Keep tinted',
    parent: 'Highlight',
    description: 'Hold the mention or reply color behind the whole message for as long as it is on screen, instead of only a flash. Highlight replies to me, mention background, persistent highlight, tint whole message.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Fill',
    parent: 'Highlight',
    description: 'Choose whether a tinted mention or reply uses a fading wash or a full dimmed row background. Full fill, solid background, mention highlight style.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Mentions & Replies',
    description: 'How a message that mentions you stands out, the mention and reply colors, the mention sound, how @mentions look (weight, italic, pill, color), inline paint on @mentions, and how a reply shows its parent.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Pin mentions',
    description: "A mention, a reply to you, a highlight word or a gift sub stays pinned at the top of the chat you're reading, in case you were away when it landed. Click a pin to jump to it; X puts one away and Clear all puts them all away. A pin's time counts while you're using StreamNook. Pinned highlights, keep mentions on top, missed mentions."
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'For',
    parent: 'Pin mentions',
    description: 'How long a pin counts down while you use StreamNook: 1, 2, 5, 10, 15, 30 or 60 minutes, or until you close it. Pin duration, how long mentions stay pinned, until I close them.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Most at once',
    parent: 'Pin mentions',
    description: 'The most pins at the top of a chat, 1 to 25. When a new one would pass it, the oldest ends. Pin limit, maximum pinned mentions.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Mention sound',
    description: 'A sound when someone @s you or replies to you, in any chat you have open. Ping, notification sound for mentions, with its own volume.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: '@name style',
    description: 'How @mentions look in chat: weight (regular, medium, bold), italic, plain or pill shape, and their own name color or one color. Bold mentions, italic mentions.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Dividers',
    description: 'Draws a thin line between messages so a fast chat is easier to scan. Previously "Lines between messages".'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Message animation',
    description: 'Chat animation for how a new message arrives: instant, fade, slide or rise. The entrance motion as each message lands.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Striped rows',
    description: "Gives every other message a slightly different background, in your theme's colors, so rows are easier to follow. Previously \"Striped message rows\"."
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Chat background',
    description: 'Adds a subtle theme-matched pattern or glow behind chat messages: soft glow, dot grid, fine grid, aurora mesh or vignette. Backdrop, wallpaper.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Spacing',
    description: 'Blank space between one message and the next; more room means fewer messages on screen. Previously "Message spacing".'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Padding style',
    description: 'How much room each message gets: Cozy, Compact or Twitch. Density, spacing, padding.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Text size',
    description: 'Size of message text, with room to go large when MultiChat fills a whole monitor.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Activity feed size',
    description: 'Text size for the MultiChat activity feed, where subs, raids, and gifts land.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Text weight',
    description: 'How heavy the message text is, from light to bold.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Italic /me messages',
    description: "A /me message is written in the chatter's name color and slants, as on Twitch. Off keeps it upright. /me, action, italics, slanted, upright."
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Paint /me messages',
    description: "A /me message's text wears the chatter's 7TV paint too. Off writes it in their Twitch name color, and only the name keeps its paint. /me, action, 7tv paint, name color."
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Flash',
    parent: 'Highlight',
    description: 'Briefly flashes any message that mentions or replies to you, so you spot it in a fast chat. Previously "Flash when you are mentioned".'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Timestamps',
    description: 'Shows the time each message was sent, next to the name. Previously "Show timestamps".'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Position',
    parent: 'Timestamps',
    description: 'Beside the name, or on its own line above the message.'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Seconds',
    parent: 'Timestamps',
    description: 'Shows seconds too, so 7:42 PM reads 7:42:30 PM. Previously "Include seconds".'
  },
  {
    tab: 'Chat',
    section: 'Pinned Messages',
    title: 'Collapsed',
    description: 'Shows the pinned message as a compact one-line bar when you enter a channel. Previously "Pins start collapsed".'
  },
  {
    tab: 'Chat',
    section: 'Pinned Messages',
    title: 'Style',
    parent: 'Collapsed',
    description: 'Shrinks a collapsed pin to a thin one-line bar you can click to expand, or hides it completely. Previously "Collapsed pin style".'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Separator',
    parent: 'Name style',
    description: 'The mark between a name and its message, like a colon or an arrow. Previously "Name separator".'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Name style',
    description: 'How names stand out from the message: plain, or with a bar, chip, brackets, or dot.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Prefix color',
    parent: 'Name style',
    description: "Colors the separator, bar, dot, brackets, or chip with the chatter's own color or your theme accent."
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Highlight',
    description: 'The highlight color on messages that mention you. Previously "Mention color".'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Thread color',
    description: 'The color that marks replies in a thread. Previously "Reply thread color".'
  },
  {
    tab: 'Chat',
    section: 'Links',
    title: 'Links',
    description: 'Show rich preview cards when links are posted in chat. Unfurl, embed, trusted sources, shorten links. Previously "Link Previews".'
  },
  {
    tab: 'Chat',
    section: 'Links',
    title: 'Link previews',
    description: 'Off keeps links as plain text, Card + Link adds a preview card under the link, and Clean shows only the card. Previously "Style" and "How links show".'
  },
  {
    tab: 'Chat',
    section: 'Links',
    title: 'Short links',
    description: 'Shows each link as a compact label, the site plus a short path, instead of the full raw URL. Previously "Shorten links".'
  },
  {
    tab: 'Chat',
    section: 'Links',
    title: 'Trusted sites',
    parent: 'Link previews',
    description: 'Links from trusted sites expand into a preview on their own; every other link shows a Load preview button instead.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Emotes',
    description: 'Customize emote display: inline size, hover preview size, and spacing.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Size',
    description: 'Scales emotes in chat relative to the text, with 1.00x being the default size. Previously "Emote size".'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Hover size',
    description: 'How large an emote grows when you hover it, in chat and in the emote menu. Previously "Emote hover size".'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Spacing',
    description: 'Space on each side of an emote; go negative to let neighboring emotes overlap. Previously "Emote spacing".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Chat Input',
    description: 'Quality-of-life behavior for the message composer: duplicate-message bypass and quick send.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Duplicate sends',
    description: 'Adds an invisible character when you repeat a message, so Twitch does not reject the second send. Previously "Send the same message twice".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Ctrl+Enter',
    description: 'Sends the message and leaves it in the box, so you can send it again straight away. Previously "Ctrl+Enter sends and keeps the text".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Spellcheck',
    description: 'Underline misspelled words in the message box and offer corrections when you right-click one. Emotes, chatters, commands and links are left alone. Previously "Check spelling as you type".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Dictionary',
    parent: 'Spellcheck',
    description: 'Words you have taught the spell checker so it stops flagging them. Add or remove entries here. Previously "Spell check dictionary".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Chat modes',
    description: 'Tells you when a channel limits who can chat and it stops you: emote-only, followers-only, subscriber-only, slow mode and unique chat, named in place of Send a message with what to do (Follow to chat, You can chat in 4 minutes), or always as a chip (Style), with a countdown on the send button during slow mode. Room mode bar, chat restrictions, emote only chat, follower only, sub only.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Style',
    parent: 'Chat modes',
    description: 'When it limits you names the mode in place of Send a message only while it stops you from chatting. Always keeps one small chip at the end of the message box whenever a mode is on. Previously "Chip" and "Placeholder". Chat mode chip, room mode icon, slow mode placeholder, follow to chat.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Hide placeholder',
    description: 'Leave the message box empty instead of prompting you to send a message. Notices you can act on, like read-only or subscriber-only mode, still show. Previously "Hide the placeholder text".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Match chat font size',
    description: 'Scales the message box text to match your chat font size instead of staying at 14px. Composer text size, input font, bigger message box.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Emote preview in message box',
    description: 'Shows recognized emotes in a compact strip above the message box as you type, so you can confirm they matched before sending. Emote strip, typed emotes preview.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Hide emote button',
    description: 'Remove the emote button (the smiley, or the emote chat is using most) from inside the message box, and with it the menu of emotes, GIFs and commands (the command list moved into that menu; "Hide command button" is gone). Tab completion, : search and typing / still work. Previously "Hide the emote button".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Default emote tab',
    description: 'Which tab the emote picker opens on first. Falls back to the channel default when that tab is not available. Emote picker, starting tab, open tab, recent, favorites, 7TV.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Wallet balance',
    description: 'Show your channel points and bits beside the wallet button next to the message box always, only on hover, or hide the button. Hidden still brings it back whenever a bonus chest is waiting. Previously "Points balance", before that "Channel points balance".'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Show gains',
    parent: 'Wallet balance',
    description: 'A "+N" rises off the wallet button for every points gain (watching, the bonus chest, predictions) and for bits you buy, or only for the bonus chest. Hover the button to see why your points went up.'
  },
  {
    tab: 'Chat',
    section: 'Chat Input',
    title: 'Hide bits balance',
    parent: 'Wallet balance',
    description: 'Hides your bits balance on the wallet button and hover card while keeping channel points visible. Hide bits, bits balance, wallet.'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Autocomplete',
    description: 'Tab cycles forward through matching emotes in the chat input, Shift+Tab cycles back. Previously "Tab Completion" and "Emote Tab Completion".'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Emotes',
    description: 'Press Tab to complete the emote you are typing, in a carousel or a list. Previously "Complete emote names with Tab".'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Style',
    parent: 'Emotes',
    description: 'Carousel completes in place and cycles; List shows every emote you can use and narrows as you type. Previously "What Tab opens".'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Colon emotes',
    description: 'Type : and a letter to open the emote menu and see where each emote comes from. Previously "Colon list" and "Show the emote list when you type :".'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Suggest while typing',
    description: 'Shows matching emotes as soon as you type 3 or more letters of an emote name, without needing : first. Press Tab to complete. Emote suggestions, inline emote search.'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Live picker search',
    description: 'Filters the open emote picker as you type in the message box. Picking an emote replaces the word you were typing. Emote picker, live search.'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Colon & suggestion matching',
    description: 'Starts With needs the emote to begin with what you typed; Contains matches it anywhere in the name when typing after a colon or inline.'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Matching',
    parent: 'Emotes',
    description: 'Starts With needs the emote to begin with what you typed; Contains matches it anywhere in the name. Previously "How names match".'
  },
  {
    tab: 'Chat',
    section: 'Autocomplete',
    sectionId: 'settings-section-emote-tab-completion',
    title: 'Chatter names',
    description: 'Also cycles through the names of people currently in chat. Previously "Complete chatter names too".'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Chat Behavior',
    description: 'Deleted messages, shared chat messages, pausing chat on hover, the smooth scroll on Resume, and how many messages chat keeps.'
  },
  {
    tab: 'Chat',
    section: 'Docked Chats',
    title: 'Docked Chats',
    description: 'Chats you keep open beside the stream, and how you switch between them.'
  },
  {
    tab: 'Chat',
    section: 'Docked Chats',
    title: 'Menu style',
    description: 'Switch docked chats from a list or a row of tabs under the chat header. Dock tabs, one click per chat.'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Deleted messages',
    description: 'How a message looks once a moderator deletes it or times out or bans its sender: crossed out, dimmed, in italics with a reason tag, left as is, or removed.'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Hide shared chat',
    description: "Hides messages that came from the other channel in a Twitch Shared Chat, so you only see this channel's own chatters. Previously \"Hide shared chat messages\"."
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Hover pause',
    description: 'Chat also pauses while your mouse is over it, then picks up again on its own once you move away or keep still; scrolling up always pauses chat. Pause on hover, pause chat while I hover, mouseover pause, freeze chat, stop chat scrolling.'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Stay paused while hovered',
    parent: 'Hover pause',
    description: 'Keep chat paused for as long as your mouse stays over it, and start counting down only once it leaves. Until mouse leaves, hold while hovered.'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Resume after',
    parent: 'Hover pause',
    description: 'How long chat waits after your mouse stops or leaves before it moves again. Hover delay, resume delay.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: '7TV paint',
    description: "Draws a mentioned name in that person's 7TV paint instead of a flat color. Previously \"Paint @mentions inline\"."
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Compact',
    parent: 'Hover size',
    description: 'Show just the emote name on hover instead of the full hint. Previously "Compact emote tooltips".'
  },
  {
    tab: 'Chat',
    section: 'Emote Effects',
    title: 'FFZ effects',
    description: 'Applies FrankerFaceZ modifiers (wide, flips, rainbow, shake) to the emote before them, the way FFZ does. Previously "FFZ emote effects".'
  },
  {
    tab: 'Chat',
    section: 'Emote Effects',
    title: 'BetterTTV modifiers',
    description: 'Applies BetterTTV modifiers (w! wide, h! and v! flips, c! cursed, p! party, s! shake) to the emote after them, the way BetterTTV does. Previously "BetterTTV emote modifiers".'
  },
  {
    tab: 'Chat',
    section: 'Emote Effects',
    title: 'Show emote modifier text',
    description: 'Shows hidden emote modifier codes like w! or c! beside modified emotes while keeping their visual effects.'
  },
  {
    tab: 'Chat',
    section: 'Emote Effects',
    title: 'Giant emotes',
    description: 'Draws the last emote of a "Gigantify an Emote" power-up message at 4x below the message, like Twitch does.'
  },
  {
    tab: 'Chat',
    section: 'Hidden Messages',
    sectionId: 'settings-section-chat-filters',
    title: 'Known bots',
    description: 'Hide chat messages from StreamElements, Nightbot, Moobot and other well-known bots in every channel. Local only; nothing is sent to the platform. Previously "Hide known bots".'
  },
  {
    tab: 'Chat',
    section: 'Hidden Messages',
    sectionId: 'settings-section-chat-filters',
    title: 'Hidden everywhere',
    description: 'Users whose messages never appear in your chat, on any platform. Add names here or from a user card in chat. Previously "Everywhere".'
  },
  {
    tab: 'Chat',
    section: 'Hidden Messages',
    sectionId: 'settings-section-chat-filters',
    title: 'Hidden per channel',
    description: 'Users hidden only in a single channel, added from their user card while watching. Remove a name to see their messages again. Previously "Per channel" and "Hidden in one channel".'
  },
  {
    tab: 'Chat',
    section: 'Hidden Messages',
    sectionId: 'settings-section-chat-filters',
    title: 'Ignored phrases',
    description: 'Hide any message containing a word, phrase or regular expression, in every channel. Evaluated before the message reaches chat.'
  },
  {
    tab: 'Chat',
    section: 'Filters & Search',
    sectionId: 'settings-section-chat-query',
    title: 'Filters',
    description: 'Saved message filters (mods only, subs only, mentions, redemptions, links, custom expressions). Apply one to a chat pane from its header. Previously "Saved filters".'
  },
  {
    tab: 'Chat',
    section: 'Filters & Search',
    sectionId: 'settings-section-chat-query',
    title: 'Search depth',
    description: 'How many recent messages per channel Ctrl+F can search. Kept in the Rust backend, not in the chat view. Previously "How far back search reaches".'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Collapse repeats',
    description: 'Collapse or fold a run of the same message into one row with a count like x12, just number them in place, or leave repeats alone. Helps when a copypasta wave or one emote floods chat. Previously "Mode" and "When a message repeats".'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Match',
    parent: 'Collapse repeats',
    description: 'Whether nearly-identical messages count as repeats, ignoring capitals, extra spaces and trailing punctuation, or only exactly identical ones. Previously "How closely they must match".'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Minimum',
    parent: 'Collapse repeats',
    description: 'How many copies before the counter shows, how long copies keep joining the same run, and what colour the counter is. Previously "Repeat counter threshold, window and colour".'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Mod & VIP exemption',
    parent: 'Collapse repeats',
    description: 'Keep messages from the broadcaster, moderators and VIPs on their own rows, and optionally show everything in channels you moderate so nothing you might need to action is hidden. Previously "Never fold mods, VIPs or the streamer".'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Messages first',
    description: 'Whether clicking someone in chat opens their recent messages first or their profile first. The card switches between the two either way. Previously "Open on their messages".'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Join date',
    description: 'Pick the rows the user card displays: joined Twitch, following since, channels they follow, chatters, past subscriber, last live, how long ago, and the 7TV profile link. Hide fields you never read. Previously "Which details show on the card".'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: '7TV notices',
    description: 'Shows a chat notice when a mod adds, removes, or renames a 7TV emote in the channel. Previously "7TV emote update notices".'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Smooth resume',
    description: 'Animates the scroll back to the bottom when you click Resume or a hover pause ends; auto-scroll for new messages stays instant. Previously "Smooth scroll on Resume".'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Message history',
    description: 'How many messages each chat keeps on screen to scroll back through; more history uses more memory. Previously "Scrollback" and "Message buffer".'
  },
  {
    tab: 'Chat',
    section: 'Chat Behavior',
    title: 'Message batching',
    description: 'Groups incoming messages over a short window so very fast chats stay easier to read while moderation and your own messages still appear right away.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Paint shadows',
    description: 'Some paints stack several drop shadows for readability; keep them all, just one, or none if names look too noisy. Previously "Paint drop shadows". Visual controls for 7TV-rendered usernames (paints), including drop shadows.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Atmospheres',
    description: "A StreamNook member's atmosphere behind their messages. Off keeps every message plain; their profile still shows it. Hide atmospheres in chat, message backgrounds, Cologne look, member wash."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Profile pictures',
    description: "Choose whose picture shows across the app: 7TV (the picture someone set on 7TV, otherwise their platform's) or Twitch (always the platform's own picture, no 7TV lookups). Previously \"7TV profile pictures\". Picture source, animated avatars, custom avatar, pfp, Twitch pfp, 7TV pfp."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Animation',
    parent: 'Profile pictures',
    description: 'Animate profile pictures: Always moves every 7TV picture, On hover moves profile cards and moves a list picture while you point at its card, Never keeps them all still. Separate from the Motion setting. Animated avatars, moving pfp, GIF avatars.'
  },
  {
    tab: 'Chat',
    section: 'Highlight Appearance',
    title: 'Highlight Appearance',
    description: 'How highlights look across every highlight type: phrases, usernames, badges, and built-in events. Display style, tint opacity, flash window title, scrollbar marks.'
  },
  {
    tab: 'Chat',
    section: 'Highlight Appearance',
    title: 'Style',
    description: 'How a highlighted message is emphasized (standard tint and other styles). Previously "Display style".'
  },
  {
    tab: 'Chat',
    section: 'Highlight Appearance',
    title: 'Opacity',
    parent: 'Style',
    description: 'Strength of the highlight tint behind a matched message. Previously "Tint opacity".'
  },
  {
    tab: 'Chat',
    section: 'Highlight Appearance',
    title: 'Title flash',
    description: 'Flash the window title bar when a highlight fires while the app is in the background. Previously "Flash window title when unfocused".'
  },
  {
    tab: 'Chat',
    section: 'Highlight Appearance',
    title: 'Scrollbar marks',
    description: 'Colored ticks on the chat scrollbar where mentions, pings, subs, announcements, pinned messages and highlights are, so you can see what you missed while scrolled up. Scroll bar highlights, missed messages.'
  },
  {
    tab: 'Chat',
    section: 'Highlight Appearance',
    title: 'Kinds',
    parent: 'Scrollbar marks',
    description: 'Which messages get a scrollbar tick: mentions and replies, highlights, pinned, announcements, subs, redeems, raids, first messages.'
  },
  {
    tab: 'Chat',
    section: 'StreamNook',
    title: 'StreamNook',
    description: 'StreamNook-native chat highlights for Ethereal and Mythic tier holders and cross-channel alerts when another StreamNook member chats.'
  },
  {
    tab: 'Chat',
    section: 'StreamNook',
    title: 'Tier highlights',
    description: 'Adds a subtle colored edge and wash to Ethereal (#1) and Mythic (#2-#10) StreamNook badge holders in chat, with no flash or sound.'
  },
  {
    tab: 'Chat',
    section: 'StreamNook',
    title: 'StreamNook user alerts',
    description: 'Tells you when another StreamNook member chats in a channel you have open but are not looking at, so you can jump to it.'
  },
  {
    tab: 'Chat',
    section: 'Highlight Phrases',
    title: 'Highlight Phrases',
    description: 'Highlight chat messages that match specific words, names, or patterns, with a flash or, with Keep tinted, a color that stays. Mentions of your own name and replies to you are always highlighted; these are extra. Supports per-phrase sound, volume, and cooldown.'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Chatter Highlights',
    description: 'Auto-highlight messages from certain kinds of chatters: first-time chatters, returning chatters, your own messages, and raid announcements. Previously "Event Highlights" and "Built-in Event Highlights".'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'First-time chatters',
    description: "Highlight a chatter's very first message in the channel."
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Returning chatters',
    description: 'Highlight the first message from a returning chatter.'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Your own messages',
    description: 'Highlight messages you send.'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Raid announcements',
    description: 'Highlight raid announcement messages.'
  },
  {
    tab: 'Chat',
    section: 'Username Highlights',
    title: 'Username Highlights',
    description: 'Always highlight messages from specific users by login. Match is case-insensitive. Supports per-user sound, volume, and cooldown.'
  },
  {
    tab: 'Chat',
    section: 'Badge Highlights',
    title: 'Badge Highlights',
    description: 'Highlight every message from users carrying a specific Twitch badge. Use name/version (e.g. moderator/1) or name/* to match any version. Supports per-badge sound, volume, and cooldown.'
  },
  {
    tab: 'Chat',
    section: 'Custom Commands',
    title: 'Custom Commands',
    description: 'Define your own chat commands with expansions and auto-fill.'
  },
  {
    tab: 'Chat',
    section: 'Reminders',
    sectionId: 'reminders',
    title: 'Reminders',
    description: 'Auto-post a message into chat to remind the streamer: every N minutes, after a delay, at a clock time, at a stream uptime, or when a keyword appears. Repeat it several times so it lands. Also settable from chat with /remind.'
  },
  {
    tab: 'Chat',
    section: 'Reminders',
    sectionId: 'reminders',
    title: 'Auto message timer',
    description: 'Schedule a recurring or one-off chat message with the /remind command.'
  },
  {
    tab: 'Chat',
    section: 'Nicknames',
    title: 'Nicknames',
    description: "Nicknames you've set for individual chatters. Only visible to you. Set or clear a nickname from the user's profile card in chat. Previously \"User Overrides\"."
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Clock',
    parent: 'Timestamps',
    description: '12-hour or 24-hour timestamps next to chat messages.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Animation',
    description: 'Play animated emotes always, only on hover, or never (first frame). Never is lightest on the GPU. Previously "Animate emotes".'
  },
  {
    tab: 'Chat',
    section: 'Message Layout',
    title: 'Older messages',
    description: 'Dim the older messages (scrollback) loaded when you join a chat so live messages stand out. Previously "History opacity".'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    title: 'Pronouns',
    description: 'Show pronouns from pronouns.alejo.io on the user card. Off by default; one small third-party request per person.'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    title: 'Private notes',
    description: 'A private note on each user, kept across renames, shown on the user card.'
  },
  {
    tab: 'Chat',
    section: 'Custom Sounds',
    sectionId: 'settings-section-custom-sounds',
    title: 'Custom highlight sounds',
    description: 'Use your own audio files as highlight sounds; they appear in every highlight sound picker.'
  },
  {
    tab: 'Chat',
    section: 'Image Uploads',
    sectionId: 'settings-section-image-uploads',
    title: 'Images tab',
    description: 'Upload a picture from the emote menu and its link goes in your message. Photo, picture, screenshot, send image, attach image, upload.'
  },
  {
    tab: 'Chat',
    section: 'Image Uploads',
    sectionId: 'settings-section-image-uploads',
    title: 'Paste upload',
    description: 'Paste a screenshot into the chat box and StreamNook uploads it to the host you pick and inserts the link. Previously "Paste images to upload".'
  },
  {
    tab: 'Chat',
    section: 'Image Uploads',
    sectionId: 'settings-section-image-uploads',
    title: 'Where images go',
    description: 'Choose where your pictures are uploaded: i.nuuls.com, kappa.lol, imgdrip.com, catbox.moe, Litterbox (72 h), uguu.se (3 h), or your own uploader. Image host. Previously "Image host".'
  },
  {
    tab: 'Chat',
    section: 'Chat Placement',
    title: 'Hover reveal',
    parent: 'Position',
    description: 'Keep chat tucked against its left or right edge and slide it out when you move toward that side, in the window and in Theater mode. Reveal on hover, auto hide chat, peek, slide out.'
  },
  {
    tab: 'Chat',
    section: 'Chat Placement',
    title: 'Vertical screens',
    description: 'When the window is taller than it is wide, only the video and chat stay on screen: the video fills the width and chat fills the space underneath. Vertical mode, portrait monitor, rotated screen, chat under video, stacked layout.'
  },
  {
    tab: 'Chat',
    section: 'Chat Placement',
    title: 'Hide title bar',
    parent: 'Vertical screens',
    description: 'In the vertical layout, tuck the title bar away until you move to the top edge. Clean, distraction free.'
  },
  {
    tab: 'Chat',
    section: 'Chat Placement',
    title: 'Hide sidebar',
    parent: 'Vertical screens',
    description: 'In the vertical layout, tuck the sidebar away until you move to the left edge. Clean, distraction free.'
  },
  {
    tab: 'Chat',
    section: 'Full Screen Chat',
    title: 'Full Screen Chat',
    description: 'Bring chat up over the player\'s full screen without leaving it: the chat button in the player\'s controls, or C. Chat floats over the video as a translucent column. Previously "Fullscreen Chat", "Overlay", "Chat over fullscreen video".'
  },
  {
    tab: 'Chat',
    section: 'Full Screen Chat',
    title: 'Background',
    description: 'How solid the full screen chat column is behind the messages; lower lets more video show through. Previously "Opacity". Overlay opacity, transparency, see-through.'
  },
  {
    tab: 'Chat',
    section: 'Full Screen Chat',
    title: 'Width',
    description: 'Full screen chat column width, 240 to 640 pixels. Overlay width.'
  },
  {
    tab: 'Chat',
    section: 'Full Screen Chat',
    title: 'Side',
    description: 'Which edge the full screen chat column comes up on; Auto follows Chat Placement. Overlay side, left, right.'
  },
  {
    tab: 'Chat',
    section: 'Full Screen Chat',
    title: 'Keep beside video',
    description: 'Shifts the video aside so full screen chat sits next to the stream instead of covering it. Drag the inner edge of full screen chat to resize it. Push video, side by side, do not cover the stream.'
  },
  {
    tab: 'Chat',
    section: 'Full Screen Chat',
    title: 'Auto-hide',
    description: 'The full screen chat column fades out with the player controls and comes back when you move the mouse. Off, it stays up until you put it away. Hide with the player controls.'
  },
  {
    tab: 'Chat',
    section: 'YouTube Chat',
    sectionId: 'settings-section-youtube-chat',
    title: 'Currency',
    description: 'Show Super Chat amounts converted to one currency, or as sent. Super Chat currency, money, dollars, euros, convert.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Polls & Predictions',
    description: 'The live poll and prediction cards at the top of chat: show or hide each, start polls collapsed, and which card sits on top.'
  },
  {
    tab: 'Chat',
    section: 'Hype Train',
    title: 'Hype Train',
    description: 'The hype train bar at the top of chat and its level-up confetti: whether landed confetti clears itself, and how soon.'
  },
  {
    tab: 'Chat',
    section: 'Fundraisers',
    title: 'Fundraisers',
    description: 'The fundraiser card at the top of chat while a channel raises money for charity on Twitch, with Donate.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Collapsed',
    parent: 'Polls',
    description: 'Opens live polls as their header bar instead of expanded, so a poll never takes over the top of chat. Polls start collapsed, minimize poll.'
  },
  {
    tab: 'Chat',
    section: 'Polls & Predictions',
    title: 'Collapsed',
    parent: 'Predictions',
    description: 'Opens live predictions as their header bar instead of expanded. A prediction already closed and waiting for the result opens collapsed either way. Predictions start collapsed, minimize prediction.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Event style',
    description: 'How subs, resubs, gifts, bits, and watch streaks look: tinted cards, a plain row with a ring (outline), or a plain row without highlighting. Unhighlight subs, plain event rows. Previously "Style".'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Outline color',
    parent: 'Event style',
    description: 'The ring color for outlined event rows. Leave it on the default to follow the theme accent.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Arrival effect',
    description: 'A short highlight when an event row lands: a sheen, a pulse, or a spark around the edge. Event glint, shimmer, animation. Previously "Glint".'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Loop',
    parent: 'Arrival effect',
    description: 'Keep the event arrival effect going instead of playing it once. Keep the glint going, repeat, loop animation.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Cheers',
    description: 'Bits cheers as their own card with the cheer gem, or as an ordinary message with the cheermotes inline. Bits cheers, cheer display.'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Event text',
    description: 'Your own sentence for each kind of event, with tokens like {username} and {months}. Custom event text, template. Previously "Wording".'
  },
  {
    tab: 'Chat',
    section: 'Chat Events',
    sectionId: 'settings-section-chat-events',
    title: 'Shown events',
    description: 'Choose which events show in chat per platform (Twitch, YouTube, Kick, TikTok): subs, resubs, gifts, bits, cheers, raids, and watch streaks. Hide subs, hide watch streaks, hide resubs. Previously "Platforms".'
  },
  {
    tab: 'Chat',
    section: 'Chat Logging',
    title: 'Timestamps',
    parent: 'Save logs',
    description: 'Start each chat log line with the time it was sent. Log timestamps.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Volume',
    parent: 'Mention sound',
    description: 'How loud the mention sound plays. Mention sound volume, quieter, louder.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Reply sound',
    description: 'Plays when someone replies to one of your messages: the mention sound, no sound, or a sound of its own. Replies to you, reply ping.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Volume',
    parent: 'Reply sound',
    description: 'How loud a reply sound of its own plays. Reply sound volume, quieter, louder.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Weight',
    parent: '@name style',
    description: 'How heavy an @name reads inside a message: regular, medium or bold. @name weight, bold mentions.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Italic',
    parent: '@name style',
    description: 'Whether an @name slants: like the message, never, or always. @name italic.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Shape',
    parent: '@name style',
    description: 'Plain colored text, or a soft pill behind the name. @name shape, pill mention.'
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Color',
    parent: '@name style',
    description: "Each person's own name color, or one color for every @name. @name color, mention text color."
  },
  {
    tab: 'Chat',
    section: 'Mentions & Replies',
    title: 'Reply preview',
    description: 'How a reply shows the message it answers: a context line above it, an @name at the start, or nothing. How replies show their parent, reply style, replying to. Previously "Context".'
  },
  {
    tab: 'Chat',
    section: 'Links',
    title: 'Color',
    description: 'The color of links in chat; leave it on the default to follow the theme. Link color, hyperlink, url color.'
  },
  {
    tab: 'Chat',
    section: 'Links',
    title: 'Underline',
    description: 'Underline links in chat, or leave them colored without a line. Underline links.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Emoji style',
    description: 'Which set draws the emoji in messages: Apple, Google, Twitter, Facebook, or your system emoji.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Smiley style',
    needs: 'smiley_style',
    description: 'Which art your text faces :) ;) <3 are drawn in: Robots, Purple or Monkeys (Purple and Monkeys come with Twitch Prime or Turbo). Changes your Twitch account. Smilies, smiley, faces, emoticons, robots, purple, monkeys, prime, turbo.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Personal emotes',
    description: "Emotes from a chatter's own 7TV personal set; off shows the text they typed. 7TV personal emotes."
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Blur unlisted 7TV emotes',
    description: 'Blur 7TV emotes not approved for listing on 7tv.app. Select a blurred emote to reveal it. Unlisted emotes, blur 7tv, unapproved emotes.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Emote words',
    description: 'Show the word typed with each emote, under it, after it or in a chip, so emote-heavy chat reads as sentences. Emote names, emote labels, emote captions, readable chat, 7TV readability, the name beside each emote.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Word size',
    parent: 'Emote words',
    description: 'How big the word beside each emote is, smaller or larger than its look draws it. Emote word text size, caption size.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Sentences only',
    parent: 'Emote words',
    description: 'Word only the emotes of messages that also have plain words; messages of nothing but emotes stay as they are. Emote spam.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'GIFs',
    description: 'Show Twitch GIFs posted by Tier 2 and Tier 3 subscribers, or swap each for a chip you click to reveal. Show GIFs in chat.'
  },
  {
    tab: 'Chat',
    section: 'Emotes',
    title: 'Size',
    parent: 'GIFs',
    description: 'How big GIFs draw in chat, from half to twice their usual size. GIF size, GIF scale.'
  },
  {
    tab: 'Chat',
    section: 'Emote Effects',
    title: 'Emote Effects',
    description: 'Emote modifiers from FFZ and BetterTTV, and Twitch giant power-up emotes.'
  },
  {
    tab: 'Chat',
    section: 'Emote Effects',
    title: 'Position',
    parent: 'Giant emotes',
    description: 'Where a giant emote sits: under the message on the left, centered, on the right, or in the text. Where the giant emote sits, align.'
  },
  {
    tab: 'Chat',
    section: 'Hidden Messages',
    sectionId: 'settings-section-chat-filters',
    title: 'Bot commands',
    description: 'Hide messages that are bot commands, so a chat full of !drops and !uptime reads as a chat. Hide commands, exclamation mark.'
  },
  {
    tab: 'Chat',
    section: 'Hidden Messages',
    sectionId: 'settings-section-chat-filters',
    title: 'Patterns',
    parent: 'Bot commands',
    description: 'Which commands get hidden: a prefix hides every command starting with it, an exact pattern only that word. Command patterns.'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Window',
    parent: 'Collapse repeats',
    description: 'How long copies keep joining the same run before the next one starts fresh. Group copies sent within, seconds.'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Counter color',
    parent: 'Collapse repeats',
    description: 'The color of the little x12 counter next to a folded message. Counter colour.'
  },
  {
    tab: 'Chat',
    section: 'Repeated Messages',
    sectionId: 'settings-section-repeated-messages',
    title: 'Moderated channels',
    parent: 'Collapse repeats',
    description: "Turns folding off wherever you're a mod, so a hidden copy is never a message you needed to action. Show everything in channels you moderate."
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Following since',
    description: 'Show when they followed this channel on the user card. Followage, follow age.'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Follow count',
    description: 'Show how many channels this person follows on the user card. Channels they follow.'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Viewer count',
    description: "Show how many people are in this person's own chat right now. Chatter count, live viewers. Previously \"Chatters\"."
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Past subscriber',
    description: 'Show total months subscribed for people who are not subscribed now.'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Last live',
    description: 'Show when they last streamed on the user card.'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Relative dates',
    description: 'Adds a plain-English age next to dates, so "Mar 3, 2019" also reads "(6y ago)". Show how long ago.'
  },
  {
    tab: 'Chat',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: '7TV profile link',
    description: 'A 7TV chip next to their name that opens their 7TV profile.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Readable colors',
    description: "Nudges a chatter's color lighter on a dark theme or darker on a light one so it stands out. Keep name colors readable, contrast, dark names."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Badges',
    description: "The platform's own badges next to names: moderator, subscriber, VIP and the rest. Show badges."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Badge size',
    description: 'How big badges draw, relative to the text. Badge scale.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Collapse badges',
    description: "Collapse add-on badges past this limit into a +N pill you can hover (tap on phones) to see. Badge limit, fold badges, badge overflow. Twitch's own badges always show. Previously \"Badges before +N\"."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Add-on badges',
    description: 'Badges from 7TV, FFZ, Chatterino, Homies, Limerino, JilChat, BadgeHQ, Chatlee and the other badge services, plus StreamNook membership badges. Third-party badges.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Badge order',
    description: 'The order badges sit in next to names, left to right, and which badge services show. Drag, swap, rearrange, move or reorder badges; badge services, badge providers.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'My badge',
    parent: 'Add-on badges',
    description: 'Your StreamNook badge beside your own name on your screen, in chat and on your profile. Turn it off for clean screenshots. Hide my badge, unequip StreamNook badge.'
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Custom mod & VIP badges',
    parent: 'Badges',
    description: "A channel's own moderator and VIP badges from FrankerFaceZ (FFZ) instead of the standard ones. Custom moderator and VIP badges, channel mod badge, custom VIP badge."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: 'Pictures in chat',
    description: "On YouTube and TikTok, the chatter's picture leads their message. Previously \"Profile pictures\". Profile pictures beside names, avatars, pfp in chat."
  },
  {
    tab: 'Chat',
    section: 'Names & Badges',
    title: '@ prefix',
    description: 'Writes every name as @name. @ before names, at sign.'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Style',
    parent: 'First-time chatters',
    description: "A tinted wash with a bar down the left, or a ring around a first-time chatter's message. First-time look."
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Ring fill',
    parent: 'First-time chatters',
    description: 'A faint color-matched fill inside the first-time ring. Fill inside the ring.'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Arrival effect',
    parent: 'First-time chatters',
    description: 'A short highlight as a first-time message lands: a sheen, a pulse, or a spark around the edge. First-time glint. Previously "Glint".'
  },
  {
    tab: 'Chat',
    section: 'Chatter Highlights',
    title: 'Loop',
    parent: 'First-time chatters',
    description: 'Keep the first-time glint going instead of playing it once. Keep the glint going.'
  },
  {
    tab: 'Chat',
    section: 'Image Uploads',
    sectionId: 'settings-section-image-uploads',
    title: 'Custom host',
    parent: 'Where images go',
    description: 'Upload address, file field name, extra form fields and where the link sits in the reply, for your own image host. Host details, self-hosted uploader.'
  },
  {
    tab: 'Chat',
    section: 'Image Uploads',
    sectionId: 'settings-section-image-uploads',
    title: 'Test upload',
    description: 'Sends a 1-pixel test image to the host you picked and shows the link it came back with. Try it.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Timeout lengths',
    parent: 'Hover buttons',
    description: 'The lengths the arrow beside the quick 10m timeout opens on a hovered message, shortest first. Pick from the list or type your own (45m, 1h30m, 2d). Previously "Timeout presets", typed in seconds.'
  },
  {
    tab: 'Moderation',
    section: 'Streamer Mode',
    sectionId: 'settings-section-streamer-mode',
    title: 'Activation',
    description: 'Hide viewer counts, link previews, restricted users and highlight sounds while live. Auto-detects OBS, Streamlabs, XSplit, Twitch Studio and vMix. Previously "Streamer mode".'
  },
  {
    tab: 'Moderation',
    section: 'Streamer Mode',
    sectionId: 'settings-section-streamer-mode',
    title: 'Auto-switch profile when live',
    description: 'Switches to a chat profile by itself while OBS, Streamlabs or Prism Live Studio is running, even with Streamer Mode off.'
  },
  {
    tab: 'Moderation',
    section: 'AutoMod',
    title: 'AutoMod held messages',
    description: 'Messages AutoMod is holding show in a strip above the chat input for moderators, with Allow and Deny. Restricted and monitored chatters are labelled in chat.'
  },
  {
    tab: 'Moderation',
    section: 'Mod Reasons',
    sectionId: 'settings-section-mod-reasons',
    title: '/nuke reason',
    description: 'The reason written against every ban and timeout that /nuke issues, shown in the channel mod view. Defaults to "/nuke". Previously "Reason for /nuke".'
  },
  {
    tab: 'Moderation',
    section: 'Mod Reasons',
    sectionId: 'settings-section-mod-reasons',
    title: 'Saved reasons',
    description: 'Your list of ban and timeout reasons, offered when you moderate from a user card or a message. The first one is prefilled for you.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Moderation Actions',
    description: 'How you ban, time out or delete straight from a message: what sits on its left edge (slider or line buttons) and the hover buttons in its corner. Also called Action Style or Method.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Hover buttons',
    description: 'Ban, Delete and a quick 10 minute timeout in the corner of the message under your pointer, with the other lengths one click away. Copy and Pin are always there. Also called mod buttons or the hover dock. Previously "Method: Buttons".'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Ban confirmation',
    description: 'Ban waits for a second press, so a slip never bans anyone: the user card, the hover buttons, the line buttons and the B key. The slider is never asked. Also called confirm ban, ban twice, are you sure, accidental ban.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Quick mod',
    description: 'What sits at the left edge of a message you can act on. Slider: drag it right through Delete, timeouts from short to long, then Ban, and let go to apply. Line buttons: Delete, timeouts and Ban as small buttons on every line, one click each. Off: nothing. No ban or timeout on your own messages, the owner\'s, or other mods\'. Also called mod slider, swipe to moderate, drag to moderate, grab handle, inline mod buttons, one-click moderation. Previously "Message edge", "Slider", "Tiles" and "Method: Drag".'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Show',
    parent: 'Quick mod',
    description: 'When the line buttons show: On hover puts them on the line under your pointer only, pushing its text over; Always keeps them on every line. Scroll over a timeout button to walk its length through your slider Steps. Also called hover line buttons.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Buttons',
    parent: 'Quick mod',
    description: 'Which line buttons each message gets: turn Delete and Ban on or off and pick the timeout lengths, or type your own (45m, 1h30m, 2d). They run from mildest to harshest, left to right.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Style',
    parent: 'Quick mod',
    description: 'How the slider looks while you drag. Preview: the message stays put, struck through in the color of the step, with a chip naming the step. Rail: every step laid out on a bar over the message. Capsule: the message slides aside for a capsule that names the step. Also called slider look or slider design.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Length',
    parent: 'Quick mod',
    description: 'How far you drag for each step, the same at every chat width: Short is closest together, Long is easiest to land on exactly. A narrow chat squeezes them to fit. Also called slider distance or spacing.'
  },
  {
    tab: 'Moderation',
    section: 'Moderation Actions',
    title: 'Steps',
    parent: 'Quick mod',
    description: 'Which steps the slider offers: turn Delete and Ban on or off and pick the timeout lengths, or type your own (45m, 1h30m, 2d). They always run from mildest to harshest.'
  },
  {
    tab: 'Moderation',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'User Cards',
    description: 'The moderator buttons on a user card: four timeout lengths, Ban or Unban, Warn when your sign-in allows it, and your own buttons. Also called viewer card, mod card or card actions.'
  },
  {
    tab: 'Moderation',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Timeout lengths',
    description: 'The four timeout lengths on a user card, shared with the first four hover button lengths. Pick one to change it.'
  },
  {
    tab: 'Moderation',
    section: 'User Cards',
    sectionId: 'settings-section-user-cards',
    title: 'Card buttons',
    description: 'Up to six of your own user card buttons, each a timeout, ban, unban or warning with an optional reason sent along. A warning with no saved reason asks for one each time. Also called custom mod buttons.'
  },
  {
    tab: 'Moderation',
    section: 'Mod Rooms',
    title: 'Mod Rooms',
    description: 'Private, encrypted chat rooms for the mod teams of channels you moderate. Manage the one-time Twitch consent: see which account is connected, connect, or disconnect.'
  },
  {
    tab: 'Moderation',
    section: 'Mod Rooms',
    title: 'Connection',
    description: 'Which account mod rooms are connected as. Connect the one-time consent or disconnect to switch accounts or revoke access.'
  },
  {
    tab: 'Moderation',
    section: 'Mod Logs',
    title: 'Mod Logs',
    description: 'Control moderation action visibility.'
  },
  {
    tab: 'Moderation',
    section: 'Mod Logs',
    title: 'Log panel',
    description: 'Adds a panel inside chat that lists recent timeouts, bans, and deleted messages as they happen. Previously "Show the mod log beside chat".'
  },
  {
    tab: 'Moderation',
    section: 'Removed Messages',
    title: 'Removed Messages',
    description: 'Control how removed messages are shown in chat. Previously "Message Visibility".'
  },
  {
    tab: 'Moderation',
    section: 'Removed Messages',
    title: 'Action notices',
    description: 'Show ban, timeout, and deletion notices inline in chat as an extra system row when a mod times someone out, bans, or deletes a message (on top of the strikethrough you already see). Previously "Announce mod actions inline".'
  },
  {
    tab: 'Moderation',
    section: 'Removed Messages',
    title: 'Hide strikethrough',
    description: 'Banned, timed-out, and deleted messages stay exactly as they were, with no line through them. Previously "Hide strikethrough on removed messages".'
  },
  {
    tab: 'Moderation',
    section: 'Log Highlights',
    title: 'Log Highlights',
    description: 'Color-code mod-log entries by severity. Choose how the highlight shows, then customize any category color.'
  },
  {
    tab: 'Moderation',
    section: 'Log Highlights',
    title: 'Style',
    description: 'How each mod-log entry is emphasized by severity. Previously "Highlight style".'
  },
  {
    tab: 'Moderation',
    section: 'Mass Actions',
    title: 'Mass Actions',
    description: 'Mods can sweep a phrase or pattern across the current channel using these commands in the chat input.'
  },
  {
    tab: 'Moderation',
    section: 'Mass Actions',
    title: '/nuke',
    description: 'Bans, times out, or deletes every recent message that matches a word or /regex/flags, typed as /nuke <pattern> <action> <past[:future]>.'
  },
  {
    tab: 'Moderation',
    section: 'Mass Actions',
    title: '/undo',
    description: 'Reverses the most recent /nuke in this channel. Bans and timeouts are lifted; deleted messages stay gone because Twitch cannot restore them.'
  },
  {
    tab: 'Overlay',
    section: 'Stream Overlay',
    title: 'Stream Overlay',
    description: 'Design a chat overlay for OBS, StreamElements, and Streamlabs browser sources. Put your multi-platform stream chat on screen with emotes, 7TV paints, badges, and cosmetics. On-stream chat widget, alerts, chat box.'
  },
  {
    tab: 'Overlay',
    section: 'Stream Overlay',
    title: 'Overlay profiles',
    description: 'Run multiple overlays in different styles, each with its own OBS link. Create, duplicate, rename, and delete overlay profiles.'
  },
  {
    tab: 'Overlay',
    section: 'Stream Overlay',
    title: 'Undo and redo',
    description: 'Step back through your overlay edits, and forward again. Put back a value you changed. Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, history, revert.'
  },
  {
    tab: 'Overlay',
    section: 'Sources',
    title: 'Sources',
    description: 'Choose which platforms feed the overlay (Twitch, Kick, YouTube, TikTok) and whether to tag each message with its source platform. Add a channel from any platform, or paste its link.'
  },
  {
    tab: 'Overlay',
    section: 'Sources',
    title: 'Platforms',
    description: "Hide a platform's messages without removing its source: Twitch, Kick, YouTube, TikTok. Previously \"Platform filter\"."
  },
  {
    tab: 'Overlay',
    section: 'Sources',
    title: 'Source tag',
    description: 'Shows which platform each message came from, as a dot, an icon, or the platform name.'
  },
  {
    tab: 'Overlay',
    section: 'Layout',
    title: 'Presets',
    description: 'Common sizes to start from, then fine-tune below. Overlay size, 1080p, vertical, OBS browser source size.'
  },
  {
    tab: 'Overlay',
    section: 'Layout',
    title: 'Width',
    description: 'How wide the overlay is; long messages wrap sooner in a narrow one.'
  },
  {
    tab: 'Overlay',
    section: 'Layout',
    title: 'Height',
    description: 'Taller fits more chat on screen at once. Overlay height.'
  },
  {
    tab: 'Overlay',
    section: 'Layout',
    title: 'Background',
    description: 'Transparent lets your scene show through; Solid draws a panel behind the chat. Overlay background.'
  },
  {
    tab: 'Overlay',
    section: 'Layout',
    title: 'Color',
    parent: 'Background',
    description: 'The solid background color behind the overlay chat. Previously "Background color".'
  },
  {
    tab: 'Overlay',
    section: 'Layout',
    title: 'Opacity',
    parent: 'Background',
    description: 'How see-through the solid overlay background is. Previously "Background opacity".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Text',
    description: 'Overlay font family, font size, line height, and spacing between messages. Make overlay message text bold, light, italic, or strikethrough. Font weight, slant, crossed out, line through.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Font',
    description: 'Overlay font family, from the list or your own. Typeface, Google Fonts.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Custom font',
    parent: 'Font',
    description: 'Any free font from fonts.google.com by its exact name, or one installed on your streaming PC. Poppins, Bebas Neue, own font.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Size',
    description: 'Overlay font size. Previously "Font size".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Line height',
    description: 'Spacing within a wrapped overlay message.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Spacing',
    description: 'Gap between overlay messages. Previously "Message spacing".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Alignment',
    description: 'Left, center, or right; event cards line up the same way. Previously "Text alignment".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Weight',
    description: 'How heavy the overlay text is: light, regular, bold. Usernames stay bold either way. Previously "Text weight".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Italic',
    description: 'Slant overlay message text. Actions (/me) are italic either way.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Strikethrough',
    description: 'Draw a line through overlay message text. Crossed out, line through.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Color',
    description: 'The overlay message text color. Previously "Text color".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Shadow',
    description: 'Shadow behind overlay text for legibility over any scene: color, size, blur, spread, opacity, strength. Outline, stroke, drop shadow, contrast, readable. Previously "Text shadow".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Color',
    parent: 'Shadow',
    description: 'The overlay text shadow color. Previously "Shadow color".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Size',
    parent: 'Shadow',
    description: 'How far the overlay text shadow spreads; 0 turns it off. Previously "Shadow size".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Strength',
    parent: 'Shadow',
    description: 'How solid the overlay text shadow is. Previously "Shadow strength".'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Text',
    parent: 'Shadow',
    description: 'The overlay shadow behind message and event text. Text shadow.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Names',
    parent: 'Shadow',
    description: 'The overlay shadow behind usernames, 7TV paints included. Name shadow, username shadow.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Badges',
    parent: 'Shadow',
    description: 'The overlay shadow behind badges, in each badge\'s own shape. Badge shadow.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Dark',
    parent: 'Text',
    description: 'A heavier, darker overlay shadow behind message text. Thick shadow, outline, bold.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Dark',
    parent: 'Names',
    description: 'A heavier, darker overlay shadow behind usernames. Thick shadow, outline, bold.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Dark',
    parent: 'Badges',
    description: 'A heavier, darker overlay shadow behind badges. Thick shadow, outline, bold.'
  },
  {
    tab: 'Overlay',
    section: 'Text',
    title: 'Emoji style',
    description: 'One consistent emoji set across every platform on the overlay, or your system emoji.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Emotes & Badges',
    description: 'Emote size on the overlay and whether chatter badges are shown: platform badges, third-party badges (7TV, FFZ, Chatterino), the StreamNook member badge, 7TV paints, and atmospheres.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Emote size',
    description: 'How big emotes draw on the overlay. Emote scale.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Giant emotes',
    description: 'Render the last emote of a Gigantify power-up message at 4x below the message on the overlay.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Placement',
    parent: 'Giant emotes',
    description: 'Where a Gigantify power-up emote lands on the overlay: left, centered, or right below the message, or inline next to the username. Previously "Giant emote placement".'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'GIFs',
    description: 'GIFs that Tier 2 and Tier 3 subscribers post in chat, drawn big on the overlay like a gigantified emote. Previously "Chat GIFs".'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Size',
    parent: 'GIFs',
    description: 'How big GIFs draw on the overlay, from half to twice their usual size, on top of Emote size. GIF size, GIF scale.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Uploaded images',
    description: 'Pictures chatters send with StreamNook draw in the message instead of their link. Images on stream, picture links.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'From',
    parent: 'Uploaded images',
    description: 'Whose pictures draw on your overlay: trusted chatters (the streamer, mods, VIPs and subscribers) or everyone.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Size',
    parent: 'Uploaded images',
    description: 'How tall uploaded pictures draw on your overlay, from half to three times their usual size.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Personal emotes',
    description: "Show or hide 7TV personal emotes on the overlay. A subscriber's own set works in every channel, so chatters show emotes your channel never added. Unknown emotes, random emotes, emotes not in my channel. Previously \"7TV personal emotes\"."
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Blur unlisted 7TV emotes',
    description: 'Blur 7TV emotes not approved for listing on 7tv.app on the stream overlay. Unlisted emotes, blur 7tv, unapproved emotes.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Badges',
    description: 'Badges the platform sends on the overlay: subscriber, moderator, VIP, and the rest. Previously "Show badges".'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Twitch badges',
    parent: 'Badges',
    description: 'Hide kinds of Twitch badges on the overlay: subscriber and founder, prediction, gifted subs, bits and cheer, Blossom, Bloom, mod and VIP, and everything else. Hide prediction badges, badge categories.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Custom mod & VIP badges',
    parent: 'Badges',
    description: "Show your channel's own FrankerFaceZ moderator and VIP badge art on the overlay. Off shows Twitch's standard moderator and VIP badges. FFZ mod badge, custom VIP badge, room badges."
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Badge size',
    description: 'How big badges draw on the overlay. Badge scale.'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Collapse badges',
    description: "Collapse add-on badges past this limit into a +N pill on the overlay. Badge limit, fold badges, badge overflow. Twitch's own badges always show. Previously \"Badges before +N\"."
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Add-on badges',
    description: 'Third-party badges on the overlay: 7TV, FFZ, Chatterino, and more, plus the StreamNook member badge. Previously "Third-party badges".'
  },
  {
    tab: 'Overlay',
    section: 'Emotes & Badges',
    title: 'Services',
    parent: 'Add-on badges',
    description: 'Pick which badge services show on the overlay: StreamNook, 7TV, FFZ, Chatterino and the rest. Previously "Badge providers".'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Profile pictures',
    description: 'Show or hide chatter avatars (profile pictures) on the overlay. YouTube and TikTok send them. Pfp, user photo, author image.'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: '@ prefix',
    description: 'Show or strip the leading @ on usernames on the overlay. YouTube handles arrive as @name; turn off to remove the at sign. Previously "@ before usernames".'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Readable colors',
    description: 'Brighten chatter name colors that are too dark to read on the overlay. Dark names, navy, maroon, contrast, legibility, lighten. Previously "Readable name colors".'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Paints',
    description: '7TV paints: colored and animated username gradients on the overlay.'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Atmospheres',
    description: "A StreamNook member's animated wash behind their own messages on the overlay."
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'First-time chatters',
    description: 'Mark the first message someone ever sends in the channel on the overlay: Twitch style (pink outline like Twitch chat) or StreamNook style (purple highlight like the app chat). First message highlight, new chatter, first time chat border.'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Color',
    parent: 'First-time chatters',
    description: 'Custom accent color for the first-time chatter highlight on the overlay (outline, fill, bar, and label together). Default is Twitch pink or StreamNook purple. Previously "Highlight color".'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Fill',
    parent: 'First-time chatters',
    description: 'Nearly transparent color-matched tint inside the first-time chatter outline on the overlay. Fill, background tint, highlight. Previously "Fill the highlight".'
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Animation',
    parent: 'First-time chatters',
    description: "Border accent when a first-time chatter's message lands on the overlay: Sheen (glint sweep), Pulse (border breathes), or Chase (spark orbits the ring). Plays once, or repeats every 5 seconds with the repeat toggle. Animation, sweep, shimmer, border flash, loop."
  },
  {
    tab: 'Overlay',
    section: 'Chatters',
    title: 'Loop',
    parent: 'First-time chatters',
    description: 'Keep the first-time animation going while the message is on screen. Previously "Repeat the animation".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Replies',
    description: 'How a reply renders on the overlay: the "Replying to" context line, just the @username in front of the message the way old Twitch chat did, or nothing. Reply thread, reply preview, reply context.'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Links',
    description: 'Give links on the overlay their own accent color or leave them in the body text color, and turn the underline on or off. Blue links, url color, hyperlink styling.'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Color',
    parent: 'Links',
    description: 'The accent color for links on the overlay. Previously "Link color".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Underline',
    parent: 'Links',
    description: 'Underline links on the overlay, or leave them plain. Previously "Underline links".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Timestamps',
    description: 'Show the time beside each overlay message. Previously "Show timestamps".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Bubbles',
    description: 'Each overlay chat message sits in its own bubble with adjustable shape (rounded, pill, speech), corner radius, color, and opacity. Chat bubble, pill, messenger style, message background. Previously "Message bubbles".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Shape',
    parent: 'Bubbles',
    description: 'Rounded, pill, or speech bubble for overlay messages. Previously "Bubble shape".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Corner radius',
    parent: 'Bubbles',
    description: 'How round the overlay message bubbles are.'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Color',
    parent: 'Bubbles',
    description: 'The overlay message bubble color. Previously "Bubble color".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Opacity',
    parent: 'Bubbles',
    description: 'How see-through the overlay message bubbles are. Previously "Bubble opacity".'
  },
  {
    tab: 'Overlay',
    section: 'Messages',
    title: 'Max lines',
    description: "Clamp long overlay messages to a number of lines with an ellipsis so walls of text and copypasta can't fill the canvas. Truncate, line limit. Previously \"Max lines per message\"."
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Behavior',
    description: 'Whether new messages appear at the bottom or top, message entrance animation (fade, slide, drift, rise, pop, stamp), and the maximum messages kept on screen.'
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Auto-clear',
    description: 'Takes a message off the overlay once it has been up this long, so a quiet stream never shows stale chat. Expire, hide after inactivity. Previously "Lifetime" and "Remove messages after".'
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Restore on reload',
    description: 'Bring back the last on-screen messages after an OBS browser source reload instead of clearing. Off by default: clear on reopen, restart, stream start; a mid-stream reload (refresh, scene switch) within 2 minutes keeps them anyway. Keep buffer, persistence, blank overlay. Previously "Restore chat on reload".'
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Recent chat',
    description: 'Fill the overlay with the Twitch channel’s recent messages when it starts, instead of an empty overlay. Chat history, backlog, previous messages, load history. Previously "Recent chat on start".'
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Mod commands',
    description: 'Let the broadcaster and moderators type !refreshoverlay or !clearoverlay in chat to reload or clear the overlay without opening OBS. Chat command, refresh overlay, reload chat, clear overlay.'
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Direction',
    description: 'Whether new overlay messages appear at the bottom or the top. Previously "New messages".'
  },
  {
    tab: 'Overlay',
    section: 'Behavior',
    title: 'Entrance',
    description: 'How each new overlay message arrives: fade, slide, drift, rise, pop, or stamp. Entrance animation.'
  },
  {
    tab: 'Overlay',
    section: 'Filters',
    title: 'Hide bots',
    description: 'Keep Nightbot, StreamElements, other known bots, and anyone with a bot badge off the overlay. Previously "Hide bot messages".'
  },
  {
    tab: 'Overlay',
    section: 'Filters',
    title: 'Hide commands',
    description: 'Keeps chat commands like !title off the overlay; choose which ones below. Previously "Hide command messages".'
  },
  {
    tab: 'Overlay',
    section: 'Filters',
    title: 'Commands',
    parent: 'Hide commands',
    description: 'Which chat commands stay off the overlay. Previously "Commands to hide".'
  },
  {
    tab: 'Overlay',
    section: 'Filters',
    title: 'Phrases',
    description: 'Hide overlay messages containing chosen words or phrases, case-insensitive. Profanity filter, banned words, phrase blocklist, spoiler shield. Previously "Hide messages containing".'
  },
  {
    tab: 'Overlay',
    section: 'Filters',
    title: 'Hide link-only messages',
    description: 'Hides an overlay message that is just a link; a link sent with other words still shows. URL, link spam, bare links.'
  },
  {
    tab: 'Overlay',
    section: 'Hidden Accounts',
    title: 'Hidden Accounts',
    description: 'Hide specific people on each overlay source, by username or display name. Block a user, ignore, bot by name.'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Cheers',
    description: 'Show a Twitch cheer on the overlay inline like a normal message, or promote it to an event card like subs and raids. Bits, cheer, gem, tier. Previously "Bits messages".'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Emote changes',
    description: 'Show a row on the overlay when an emote is added to, removed from or renamed in your 7TV emote set, with who made the change. 7TV emote set, added emote, removed emote.'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Event style',
    description: 'How subs, gifts, raids, and other events look on the overlay: Plain per-platform tint, Outline thin ring in the platform color, or the StreamNook signature gradient wash. Previously "Style".'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Outline color',
    parent: 'Event style',
    description: "One fixed ring color for Outline-style events on the overlay, or the default where each event uses its platform's color."
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Fill',
    parent: 'Event style',
    description: 'Nearly transparent color-matched tint inside the Outline event ring on the overlay. Fill, background tint. Previously "Fill the outline".'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Animation',
    parent: 'Event style',
    description: 'Border accent when an Outline-style event lands on the overlay: Sheen (glint sweep), Pulse (border breathes), or Chase (spark orbits the ring). Plays once, or repeats every 5 seconds with the repeat toggle. Animation, sweep, shimmer, border flash, loop.'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Loop',
    parent: 'Event style',
    description: 'Keep the event outline animation going while the event is on screen. Previously "Repeat the animation".'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Event text',
    description: 'Write your own wording for subs, gifts, raids, bits, milestones, follows and announcements on the overlay, using {username}, {months}, {streak}, {tier}, {recipient}, {count}, {bits} and {viewers} tokens. Custom message, event template, resub message, welcome message. Previously "Wording" and "Custom event text".'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Shown events',
    description: 'Per-source event filter: choose which event types each platform shows on the overlay, separately for Twitch, YouTube, TikTok, and Kick. Hide subs, gifts, raids, bits, follows, watch streaks, milestones, or announcements per platform. Previously "Platforms" and "Show events".'
  },
  {
    tab: 'Overlay',
    section: 'Events',
    title: 'Super Chat currency',
    description: 'Convert every YouTube Super Chat on the overlay into one currency, or show each as it was sent.'
  },
  {
    tab: 'Interface',
    section: 'Language',
    sectionId: 'settings-section-language',
    title: 'App language',
    description: 'Choose the language used across StreamNook interface and menus. language langue idioma sprache português 言語 locale'
  },
  {
    tab: 'Interface',
    section: 'Sidebar',
    sectionId: 'settings-section-sidebar',
    title: 'Sidebar',
    description: 'Control the appearance of the stream list sidebar: display mode, expand on hover, recommended streams.'
  },
  {
    tab: 'Interface',
    section: 'Sidebar',
    sectionId: 'settings-section-sidebar',
    title: 'Style',
    description: 'Choose Expanded, Compact (profile pictures only, hover for details), Hidden (slides in from the left edge), or Disabled. Previously "How the sidebar appears".'
  },
  {
    tab: 'Interface',
    section: 'Sidebar',
    sectionId: 'settings-section-sidebar',
    title: 'Hover expand',
    parent: 'Style',
    description: 'Move your cursor over the compact sidebar to open it fully, and it folds back when you leave. Previously "Expand when you hover".'
  },
  {
    tab: 'Interface',
    section: 'Sidebar',
    sectionId: 'settings-section-sidebar',
    title: 'Recommended',
    description: 'Show the Recommended section in the sidebar. Turn this off to keep only your followed channels and favorites. Previously "Show recommended streams".'
  },
  {
    tab: 'Interface',
    section: 'Discover',
    sectionId: 'settings-section-discover',
    title: 'Personalized',
    description: 'Opt in to account-personalized Discover recommendations, or stay anonymous. Privacy, tracking, tailored suggestions. Previously "Personalized recommendations".'
  },
  {
    tab: 'Interface',
    section: 'Discover',
    sectionId: 'settings-section-discover',
    title: 'Languages',
    description: 'Which languages Discover, the sidebar recommendations and Kick browse show: your device language by default, the languages you pick, or any language. Foreign streams, english only, stream language filter, broadcast language. Previously "Empty means any language".'
  },
  {
    tab: 'Interface',
    section: 'Hidden channels',
    sectionId: 'settings-section-hidden-channels',
    title: 'Also hide from',
    description: 'Where a channel you hide is hidden besides Discover and categories: their chat messages, search results, and follows, favorites and live alerts. Hide user everywhere, mute streamer, block chatter.'
  },
  {
    tab: 'Interface',
    section: 'Hidden channels',
    sectionId: 'settings-section-hidden-channels',
    title: 'Channels',
    description: 'Every channel you hid, with where each one is hidden. Show one again, or block a Twitch channel on Twitch too. Block a stream, hide streamer, never see, not interested, blocklist, hidden channels.'
  },
  {
    tab: 'Interface',
    section: 'Performance mode',
    sectionId: 'settings-section-performance-mode',
    title: 'Activation',
    description: 'A lighter look for when a game runs next to StreamNook: no frosted blur, no player glow, no looping effects, and menus that open at once. Off, In the background (once another app has been in front for 10 seconds) or Always. Game mode, low-end PC, fps, frame drops, CPU, GPU, lag, stutter, battery. Previously "Mode".'
  },
  {
    tab: 'Interface',
    section: 'Performance mode',
    sectionId: 'settings-section-performance-mode',
    title: 'Freeze emotes',
    parent: 'Activation',
    description: 'While Performance mode is on, animated emotes, 7TV paints, animated badges and profile pictures hold their first frame, and chat GIFs show as a button you click to play. Still emotes, stop emote animations.'
  },
  {
    tab: 'Interface',
    section: 'Animations',
    sectionId: 'settings-section-motion',
    title: 'Animation level',
    description: 'Full plays every animation, Reduced keeps quick fades only, Off makes everything instant. Reduce motion. Previously "Motion", "Amount", and "How much the interface animates".'
  },
  {
    tab: 'Interface',
    section: 'Animations',
    sectionId: 'settings-section-motion',
    title: 'Leaderboard shimmer',
    description: 'Animates the gold, silver, and bronze shimmer on the top three channels in the Stats points leaderboard.'
  },
  {
    tab: 'Interface',
    section: 'Window',
    sectionId: 'settings-section-window',
    title: 'Close button',
    description: 'Closing the window quits StreamNook, unless MultiChat popouts are still open, in which case it minimizes to the system tray so they keep working. Previously "What the close button does".'
  },
  {
    tab: 'Interface',
    section: 'Window',
    sectionId: 'settings-section-window',
    title: 'Theater mode',
    description: 'Theater mode (F11) fills the screen with the app; with this on, the title bar and sidebar tuck away while you watch, leaving the stream and its docked chat. Move your cursor to the top edge to bring the title bar back, or to the side edge for the sidebar. Previously "Full screen", "Show only the stream and chat". Theatre.'
  },
  {
    tab: 'Interface',
    section: 'Compact View',
    sectionId: 'settings-section-compact',
    title: 'Keep on top',
    description: 'While Compact View is active, the small player floats above other apps so clicking your browser does not bury it. Previously "Keep on top in Compact View".'
  },
  {
    tab: 'Interface',
    section: 'Compact View',
    sectionId: 'settings-section-compact',
    title: 'Keep chat',
    description: 'Compact View keeps chat where you dock it instead of hiding it; the window stays the size you picked and the picture makes room. Chat in Compact View, compact mode with chat.'
  },
  {
    tab: 'Interface',
    section: 'Window',
    sectionId: 'settings-section-window',
    title: 'Centered settings',
    description: 'Settings open in a centered window; turn this off to open them as a full page that fills the app. Previously "Keep settings in a centered window".'
  },
  {
    tab: 'Interface',
    section: 'Compact View',
    sectionId: 'settings-section-compact',
    title: 'Compact View',
    description: 'Choose the window size when entering Compact View mode. Perfect for fitting the app on a second monitor.'
  },
  {
    tab: 'Interface',
    section: 'Window',
    sectionId: 'settings-section-window',
    title: 'Window',
    description: 'What the close button does (minimize to tray or quit), whether settings open in a centered window, and what full screen hides.'
  },
  {
    tab: 'Profile',
    section: 'Accounts',
    title: 'Platform accounts',
    description: 'Connect or disconnect Kick and YouTube. Sign in, link platform, add account, multi-platform, Kick account, YouTube account, followed channels, subscriptions.'
  },
  {
    tab: 'Integrations',
    section: 'Discord Rich Presence',
    title: 'Discord Rich Presence',
    description: "Show what you're watching on your Discord profile. Discord RPC, activity, status."
  },
  { tab: 'Integrations', section: 'Presets', sectionId: 'discord-status-editor', title: 'Presets', description: 'Discord status looks: Classic, Spotlight, Low-key. Customize your Discord Rich Presence.' },
  { tab: 'Integrations', section: 'Pictures', sectionId: 'discord-status-editor', title: 'Big picture', description: "The large image on your Discord status: category art, the streamer's profile picture (pfp, avatar) or StreamNook." },
  { tab: 'Integrations', section: 'Pictures', sectionId: 'discord-status-editor', title: 'Small badge', description: 'The small circle on your Discord status picture: platform logo, streamer picture, category or none.' },
  { tab: 'Integrations', section: 'Text', sectionId: 'discord-status-editor', title: 'Top line', description: 'Your Discord status text, first line. Tokens like {streamer}, {title}, {category}.' },
  { tab: 'Integrations', section: 'Text', sectionId: 'discord-status-editor', title: 'Bottom line', description: 'Your Discord status text, second line.' },
  { tab: 'Integrations', section: 'Text', sectionId: 'discord-status-editor', title: 'Show', description: 'Your Discord status while browsing: fun phrases, your own text, or nothing.' },
  { tab: 'Integrations', section: 'Text', sectionId: 'discord-status-editor', parent: 'Show', title: 'Text', description: 'Your own Discord status text while browsing.' },
  { tab: 'Integrations', section: 'Status', sectionId: 'discord-status-editor', title: 'Activity', description: 'Watching, Playing or Listening on your Discord status.' },
  { tab: 'Integrations', section: 'Status', sectionId: 'discord-status-editor', title: 'Member list', description: "What a server's member list shows under your name." },
  { tab: 'Integrations', section: 'Status', sectionId: 'discord-status-editor', title: 'Timer', description: 'Your Discord status timer: time watching, stream uptime, or off.' },
  { tab: 'Integrations', section: 'Status', sectionId: 'discord-status-editor', title: 'Show in the tray', description: 'Keep or hide your Discord status while StreamNook runs only in the tray, like Autopilot in the background with every window closed.' },
  { tab: 'Integrations', section: 'Buttons', sectionId: 'discord-status-editor', title: 'Watch button', description: 'A button friends click to open the stream, VOD or clip.' },
  { tab: 'Integrations', section: 'Buttons', sectionId: 'discord-status-editor', parent: 'Watch button', title: 'Label', description: 'The Watch button text.' },
  { tab: 'Integrations', section: 'Buttons', sectionId: 'discord-status-editor', title: 'StreamNook button', description: 'The streamnook.app button on your Discord status. Subscribers can turn it off.' },
  { tab: 'Integrations', section: 'Status', sectionId: 'discord-status-editor', title: 'Shown as', description: 'Watching Twitch instead of Watching StreamNook on your Discord status, with the platform mark. Subscribers only.' },
  { tab: 'Integrations', section: 'Links', sectionId: 'discord-status-editor', title: 'Clickable text', description: 'Your Discord status text links to the channel.' },
  {
    tab: 'Integrations',
    section: 'Ad Blocking',
    title: 'Ad-Free',
    description: "Block ads on streams you don't already get ad-free. Plugin panels appear here once installed."
  },
  // "Notify me about" rows are drawn from Rust's alert type list
  // (src-tauri/src/services/alert_types.json, the desktop ones), with its
  // titles; searchIndex.coverage.test.ts reads that list to check them.
  {
    tab: 'Notifications',
    section: 'Notifications',
    title: 'Notifications',
    description: 'Turn every notification on or off at once; your choices stay saved for when you turn them back on. Master switch, mute all, silence everything. Previously "All notifications".'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'Display',
    description: 'Choose how to display notifications: Dynamic Island, toasts, toast position, edge spacing, system notifications. Previously "Notification Methods".'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'Dynamic Island',
    description: 'Notifications appear in the notification center at the top of the window. Previously "Show in the Dynamic Island".'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'Toasts',
    description: 'Each notification also pops up as a small card at the edge of the window you choose below. Previously "Show toast popups".'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'Position',
    parent: 'Toasts',
    description: 'Click a spot on the mini screen to move toasts to that corner or edge. Previously "Where toasts appear".'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'Edge distance',
    parent: 'Toasts',
    description: 'How far toasts sit from the top or bottom edge of the window; raise it to push them further in. Previously "Distance from the edge".'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'System notifications',
    description: 'Windows, macOS or desktop notifications while you are in another app, or StreamNook is minimized or in the tray. Native notifications, Action Center, notification popups outside the app, macOS permission, allow notifications.'
  },
  {
    tab: 'Notifications',
    section: 'Display',
    title: 'Try one',
    parent: 'System notifications',
    description: 'Sends a sample system notification so you can see how it looks.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Notify me about',
    description: 'Pick which events are worth a notification: live channels, favorites, mentions, whispers, drops, badges, gift subs, rewards, channel points, predictions, app updates. Previously "Notification Types".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Live channels',
    description: 'When a channel you follow goes live, the moment it starts streaming, and clicking it opens the stream. Going live, followed channels. Previously "Followed channels".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Which channels',
    parent: 'Live channels',
    description: 'Turn live alerts off for single channels you follow or favorited, or copy every channel whose notification bell is off on Twitch. Mute alerts, mute a channel, silence a streamer, bell.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: "Streamer's message",
    parent: 'Live channels',
    description: "A Twitch go-live alert shows the message the streamer wrote for their followers' notifications instead of the stream title, when they wrote one. Go live notification text, custom go-live message."
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Favorite channels live',
    description: 'When a channel you favorited goes live, even one you do not follow on Twitch. Favorites. Previously "Favorite channels".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Favorite category changes',
    description: 'When a live favorite switches to another category, saying what it switched from and to. Game change, category switch, stream changed game. Off until turned on.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Mentions and replies',
    description: 'When someone mentions or replies to you while that chat is not on screen, and clicking it opens the chat at that message. @ mentions, pings. Previously "Notify me" under Mentions and replies.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Whispers',
    description: 'When someone whispers you, and clicking it opens the conversation. DM, direct message. Previously "When you get a whisper".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Drops',
    description: 'Campaign progress and claimable rewards: a notification confirms each drop StreamNook claims for you. Previously "Claimed drops".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'New drops',
    parent: 'Drops',
    description: 'At startup, StreamNook checks your favorite categories and tells you when they have new drops to earn. Previously "New drops in favorite categories".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Emote drops',
    description: 'When a new emote you can earn appears, and before one you started closes. Clicking it opens the Emotes tab with what you can earn now.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'New badges',
    description: 'When a new global badge becomes available to earn. Previously "When new badges appear".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Ending-soon badges',
    description: 'Before an earnable badge you do not own closes'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    parent: 'Ending-soon badges',
    title: 'Reminder timing',
    description: 'When to warn before a badge closes'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Gift subs',
    description: 'When someone gifts you a sub, even for a channel you were not watching.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Earned rewards',
    description: 'When Twitch names a badge or drop reward you earned: which badge, or which drop reward is waiting, by name.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Channel points',
    description: 'Bonus chests, raids, watch streaks and prediction results, with the channel\'s face and its own name for its points. Points for watching update quietly in Action Center. Previously "When channel points are claimed".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Rewards button',
    parent: 'Channel points',
    description: 'A Rewards button on the Windows channel points notification that opens the channel\'s rewards, and a right-click item for these settings.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Next reward',
    parent: 'Channel points',
    description: 'A progress bar on the Windows channel points notification toward the cheapest reward you cannot afford yet.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Try one',
    parent: 'Channel points',
    description: 'Shows a sample channel points notification with the extras you turned on. Nothing is spent.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Predictions',
    description: 'When a prediction opens on a channel you are watching while StreamNook is in the background, with its choices and how long betting stays open.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Try one',
    parent: 'Predictions',
    description: 'Shows a sample prediction notification. Nothing is bet.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Emote Chests',
    description: 'When you get an Emote Chest to open, within a few minutes and on any device. Clicking it opens your Emote Collection. Legendary Emotes.'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'App updates',
    description: 'When a new StreamNook version is out, and clicking it opens the changelog to what is new. Previously "When an app update is ready".'
  },
  {
    tab: 'Notifications',
    section: 'Notify me about',
    title: 'Update straight from the toast',
    description: 'Clicking the update toast starts installing right away instead of opening the Updates page first.'
  },
  // "Small notices" rows are drawn from Rust's notice list
  // (src-tauri/src/services/notice_types.json, the desktop ones).
  {
    tab: 'Notifications',
    section: 'Small notices',
    title: 'Small notices',
    description: 'Switch off single confirmations you can do without, one by one: Welcome back, Drop claimed, Copied, quality changes, stream restarted, resumed video. Errors always show.'
  },
  { tab: 'Notifications', section: 'Small notices', title: 'Welcome back', description: 'The "Welcome back" greeting toast when StreamNook opens signed in.' },
  { tab: 'Notifications', section: 'Small notices', title: 'Drop claimed', description: 'The Drop claimed notice, toast, island entry and system notification, when a drop reward is claimed by you or for you.' },
  { tab: 'Notifications', section: 'Small notices', title: 'Copied', description: 'The Copied toast when a link, emote or name is copied to the clipboard.' },
  { tab: 'Notifications', section: 'Small notices', title: 'Quality changes', description: 'The "Quality changed to" toast when the stream quality switches.' },
  { tab: 'Notifications', section: 'Small notices', title: 'Stream restarted', description: 'The "Stream restarted with new settings" toast when a player setting restarts the stream.' },
  { tab: 'Notifications', section: 'Small notices', title: 'Resumed video', description: 'The "Resumed from" toast when a VOD picks up where you left off.' },
  {
    tab: 'Notifications',
    section: 'Sound',
    title: 'Sound',
    description: 'Configure notification sounds.'
  },
  {
    tab: 'Notifications',
    section: 'Sound',
    title: 'Sound',
    description: 'A soft sound plays with each notification, in the style you pick below. Previously "Play a sound".'
  },
  {
    tab: 'Notifications',
    section: 'Sound',
    title: 'Tone',
    parent: 'Sound',
    description: 'Every option is soft and short, so none of them will startle you. Previously "Which sound to play".'
  },
  {
    tab: 'Notifications',
    section: 'Sound',
    title: 'Volume',
    parent: 'Sound',
    description: 'How loud the notification sound plays. Notification volume, quieter, louder.'
  },
  {
    tab: 'Notifications',
    section: 'Sound',
    title: 'Test notification',
    description: 'Fires a sample notification so you can check the position, sound, and style you picked. Previously "Send a test".'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: 'Mentions',
    description: 'Everything that mentions or replies to you is kept in the Dynamic Island\'s notification history. @ mentions, replies to you, pings. Previously "Mentions and replies".'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: 'Counts as a mention',
    description: 'Your @name always counts as a mention. Choose what else does, for notifications and in the Dynamic Island\'s notification history.'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: 'Name without @',
    parent: 'Counts as a mention',
    description: 'Your login written as a word, without the @ in front, counts as a mention.'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: 'Display name',
    parent: 'Counts as a mention',
    description: 'Your display name counts as a mention when it differs from your login.'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: 'Highlight words',
    parent: 'Counts as a mention',
    description: 'Messages that match one of your highlight phrases count as mentions: they can notify you and are kept in the notification history.'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: 'Muted chats',
    description: 'Chats whose mentions never notify you or are kept in the Dynamic Island\'s notification history. Unmute them here. Silence, ignore a channel.'
  },
  {
    tab: 'Notifications',
    section: 'Mentions',
    title: "Mentions while you're away",
    description: "StreamNook's server watches chat in channels you follow for your name and replies, and keeps your mentions and highlights the same on all your devices. Kept 7 days. Away, closed app, mentions in other chats, offline mentions, sync, every device."
  },
  {
    tab: 'Notifications',
    section: 'About',
    title: 'About',
    description: 'About notifications and how to use them.'
  },
  {
    tab: 'Automations',
    section: 'Status',
    title: 'Status',
    description: 'Automations on, off or in Test: rules that reply, alert and moderate for you through your own accounts (away replies, welcomes, raid and sub thanks, badge news). Test writes what rules would do to Activity and sends nothing. Auto reply, autoresponder, bot, pause, resume.'
  },
  {
    tab: 'Automations',
    section: 'Status',
    title: 'Away',
    description: 'Set or clear away on this device, the same as /afk and /back. Rules set to answer only while you are away use it.'
  },
  {
    tab: 'Automations',
    section: 'Limits',
    title: 'Messages a minute',
    description: 'The most messages your rules send in a minute, across all your devices. Pace, rate, messages per minute, limit.'
  },
  {
    tab: 'Automations',
    section: 'Limits',
    title: 'Post in other channels',
    description: "Rules may post in chats that aren't yours, at most once per chat in each gap."
  },
  {
    tab: 'Automations',
    section: 'Limits',
    title: 'Gap',
    parent: 'Post in other channels',
    description: "How long rules wait between messages in one chat that isn't yours."
  },
  {
    tab: 'Automations',
    section: 'Limits',
    title: 'Chat notes',
    description: 'A line only you see in chat when a rule acts, or would act in Test.'
  },
  {
    tab: 'Automations',
    section: 'Limits',
    title: 'New people to whisper a day',
    description: 'The most new people your rules may whisper in a day, across all your devices.'
  },
  {
    tab: 'Automations',
    section: 'Limits',
    title: "This device's name",
    description: 'The name your other devices show when this one answers first. Device name.'
  },
  {
    tab: 'Automations',
    section: 'Rules',
    title: 'Rules',
    description: 'Your rules: when something happens in chat, check the conditions, then reply, post or notify you. Add a rule, or start from a template: away reply, welcome first-timers, raid thanks, sub and gift thanks, badge news.'
  },
  {
    tab: 'Automations',
    section: 'Reminders',
    title: 'Reminders',
    description: 'Your reminders in one list, each with its own switch. Make a reminder into a rule to give it conditions, Test and Activity, and turn it back on later. Timer, repeat, keyword.'
  },
  {
    tab: 'Automations',
    section: 'Activity',
    title: 'Activity',
    description: 'What your rules did, would have done in Test, and skipped, today and earlier. Try a message: a sample message, sender or event against your rules, to see which would act and what they would post. Log, history, test, preview.'
  },
  {
    tab: 'Cache',
    section: 'Cache',
    title: 'Cache',
    description: 'Manage cached emotes and badges.'
  },
  {
    tab: 'Cache',
    section: 'Cache',
    title: 'Disk cache',
    description: 'Stores a copy on this device after the first download so later channel loads are near instant. Off means every launch fetches them again. Previously "Load emotes and badges from disk".'
  },
  {
    tab: 'Cache',
    section: 'Cache',
    title: 'Refresh after',
    description: 'Anything older than this is fetched again the next time it is needed, so new emotes and badge art show up on their own. Previously "Refresh stored data after a number of days".'
  },
  {
    tab: 'Cache',
    section: 'Cache',
    title: 'Storage',
    description: 'View cache info shows a count of what is on disk, Open folder reveals the files, and Clear cache deletes every stored emote and badge so they download fresh. Previously "See what is stored, or clear it".'
  },
  {
    tab: 'Cache',
    section: 'Preload Emotes',
    title: 'Preload Emotes',
    description: 'Download every emote from all the channels you follow so the emote menu opens instantly. Dedupes shared emotes and skips anything already cached. Prefetch, warm cache, scan follows. Previously "Emote Prefetch".'
  },
  {
    tab: 'Cache',
    section: 'Preload Emotes',
    title: 'Followed channels',
    description: 'Scan your follows to see how many emotes are missing and how much space they need, then download them in the background while you do something else. Previously "Download emotes for every channel you follow".'
  },
  {
    tab: 'Command Palette',
    section: 'Keyboard Shortcuts',
    sectionId: 'settings-section-keyboard',
    title: 'Keyboard Shortcuts',
    description: 'Keyboard controls for the command palette (Ctrl+K, arrows, Enter, Esc, Home, End).'
  },
  {
    tab: 'Command Palette',
    section: 'Palette Sections',
    title: 'Palette Sections',
    description: 'Overview of palette sections and available actions: quick actions, current stream, share, settings, categories, snippets. Previously "What lives in the palette".'
  },
  {
    tab: 'Command Palette',
    section: 'Palette Sections',
    title: 'Settings',
    description: "Every settings tab and section is searchable. Type 'ad block' to land on the ad blocking panel under Integrations."
  },
  {
    tab: 'Command Palette',
    section: 'Palette Sections',
    title: 'Streamers',
    description: 'Live and offline Twitch channels matching what you typed. Results appear once you have typed 2 or more characters.'
  },
  {
    tab: 'Command Palette',
    section: 'Snippet Manager',
    sectionId: 'settings-section-snippets',
    title: 'Snippet Manager',
    description: 'Star the snippets you use most, bind aliases for instant matching, and add your own copypastas.'
  },
  {
    tab: 'Keybindings',
    section: 'Application',
    title: 'Application',
    description: 'App-wide keyboard shortcuts available everywhere. Hotkeys, binds, combos, rebind, customize.'
  },
  {
    tab: 'Keybindings',
    section: 'Navigation',
    title: 'Navigation',
    description: 'Keyboard shortcuts to jump between the main surfaces of StreamNook. Hotkeys, binds, combos.'
  },
  {
    tab: 'Keybindings',
    section: 'Player',
    title: 'Player Shortcuts',
    description: 'Keyboard shortcuts active while a stream or VOD is playing: play, pause, mute, fullscreen, volume. Hotkeys, binds, combos.'
  },
  {
    tab: 'Keybindings',
    section: 'Moderation',
    title: 'Moderation Shortcuts',
    description: 'Keyboard shortcuts for channels you moderate. Focus a message with J/K, then act on it. Hotkeys, binds, combos.'
  },
  {
    tab: 'Keybindings',
    section: 'Chat',
    title: 'Chat Shortcuts',
    description: 'Keyboard shortcuts for the chat compose field. Hotkeys, binds, combos.'
  },
  {
    tab: 'Keybindings',
    section: 'Multi-view',
    title: 'Multi-view Shortcuts',
    description: 'Keyboard shortcuts for MultiChat windows. Hotkeys, binds, combos.'
  },
  {
    tab: 'Support',
    section: 'Community Discord',
    title: 'Community Discord',
    description: 'Join the StreamNook community for help, feature requests, updates, and chat with other users.'
  },
  {
    tab: 'Support',
    section: 'Community Discord',
    title: 'Join the Discord',
    description: 'Open the StreamNook community Discord invite.'
  },
  {
    tab: 'Support',
    section: 'Diagnostics',
    title: 'Detailed log',
    description: 'Records connection, playback, and chat activity to streamnook.log on this device so a problem can be traced after the fact. Previously "Keep a detailed log for bug reports".'
  },
  {
    tab: 'Support',
    section: 'Diagnostics',
    title: 'Log folder',
    description: 'Opens the folder that holds streamnook.log so you can attach it to a bug report. Previously "Find the log file".'
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Channels and emotes',
    description: 'Counts how long you watch each channel and which emotes you use to fill in your profile stats and unlock accolades. Privacy: running totals, plus a one-day minute log for event rewards; nothing is counted while signed out.'
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Activity counts',
    description: 'Counts the messages you send, streams you watch and channel points you collect for your profile stats. Only the numbers; profile stats are public.'
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Version and platform',
    description: 'Records which build you are on, your operating system, when the app was last open, and whether your updater is working, so a client that quietly stopped updating is visible.'
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Linked accounts',
    description: 'Records which other platforms you have connected so they survive a reinstall.'
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'VOD positions',
    description: 'With Device sync on, keeps where you left off in each VOD you open so Continue Watching follows you to your other devices. Privacy: only VODs you open yourself, kept 90 days.'
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Missed mentions',
    description: "With Mentions while you're away on, StreamNook's server watches your followed channels' chat for messages that mention or reply to you and holds each one 7 days until your app picks it up. Your apps also share the mentions and highlight matches they catch, and what you read or clear, so every device shows the same inbox."
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Chat translation',
    description: "Chat is translated on this device, so no chat line is sent anywhere. Only the language files are downloaded, from StreamNook's server. Privacy."
  },
  {
    tab: 'Support',
    section: 'Account Data',
    title: 'Privacy policy',
    description: 'Opens streamnook.app/privacy: everything StreamNook keeps, who can see it, and how to have it deleted.'
  },
  {
    tab: 'Backup',
    section: 'Backup & Restore',
    title: 'Backup & Restore',
    description: 'Export your settings to a file, or import a saved backup to restore them after a reset, reinstall, or move to a new PC. Previously "Backup and restore".'
  },
  {
    tab: 'Backup',
    section: 'Backup & Restore',
    title: 'Backup',
    description: 'Writes a copy of your settings file wherever you like, such as a USB drive or a cloud-synced folder. Previously "Save a backup".'
  },
  {
    tab: 'Backup',
    section: 'Backup & Restore',
    title: 'Restore',
    description: 'Pick a backup file and StreamNook swaps in those preferences, then reloads itself so everything picks them up. Previously "Restore from a backup".'
  },
  {
    tab: 'Backup',
    section: 'Settings File',
    title: 'Location',
    description: 'The folder on this device that holds your settings file. Previously "Where your settings file lives".'
  },
  {
    tab: 'Chat',
    section: 'Spam & Pyramid',
    sectionId: 'settings-section-spam-pyramid',
    title: 'Speed',
    description: 'Time between lines for /spam and /pyramid, 10 ms to 5 s, default 1 s. Going faster than Twitch allows for your role gets lines dropped. Spam speed, pyramid speed, delay.'
  },
  {
    tab: 'Chat',
    section: 'Spam & Pyramid',
    sectionId: 'settings-section-spam-pyramid',
    title: 'Vary repeats',
    description: 'Adds invisible characters to a repeated /spam line so Twitch does not drop it as a duplicate. Vary repeated messages, duplicate filter.'
  },
];
