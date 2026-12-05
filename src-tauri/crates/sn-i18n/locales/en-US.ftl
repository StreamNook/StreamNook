# StreamNook canonical English (en-US) localization catalog
#
# Translator guidelines:
# - Never translate words 1:1 out of context. Match how Twitch, Kick, and
#   streaming communities naturally phrase concepts in your language.
# - Read the `#` context comments above ambiguous keys (e.g., "Offline chat"
#   means chatting in a channel whose streamer is offline, not a network outage;
#   "Input" under Chat means the chat text composer, not audio input).
# - Keep short UI controls (tabs, buttons, narrow composer labels) concise so
#   they fit without wrapping or clipping.

# Language picker (top corner of onboarding, Interface/Theme settings, Command Palette)
lang-picker-aria = Change language
lang-picker-tooltip = App language
# Dropdown option that tracks the operating system's language automatically.
lang-follow-device = Follow device language ({ $language })
lang-follow-device-short = Follow device language

# Desktop system tray and background mode
# Background mode ("Missing badges") farms Twitch global badges via Drops while closed.
tray-show = Show StreamNook
tray-open-multichat = Open MultiChat
# Lets clicks pass to or interact with floating transparent chat overlay windows.
tray-overlay-clickable = Make chat overlays clickable
tray-automations-resume = Resume automations
tray-automations-pause = Pause automations
# Presence toggle for chat automations (e.g., away auto-replies).
tray-automations-back = I'm back
tray-automations-away = Set away
tray-quit = Quit StreamNook
# Status line while waiting for a badge campaign to start in the background.
tray-bg-waiting = Waiting for missing badges
# Status line while actively watching/collecting a badge drop for N of M minutes.
tray-bg-collecting = Collecting { $name }, { $cur } of { $req } min
# Status line when background badge collection is paused by the user.
tray-bg-paused = Missing badges paused
tray-bg-signed-out = Sign in to Drops to collect badges
tray-bg-consent = { $provider } needs your OK to use Twitch
tray-bg-update-ready = Update ready
tray-bg-open = Open StreamNook
tray-tooltip-status = StreamNook: { $status }
# System notification shown the first time the window closes into the tray for badge farming.
tray-told-notice = StreamNook keeps collecting missing badges in the tray. Quit from the tray icon to stop.
# System notification shown when background badge collection finishes/stops and the app exits.
tray-closing-notice = Missing badges stopped, so StreamNook is closing.
tray-action-open = Open

# Setup Wizard (Onboarding)
setup-swipe-hint = Swipe sideways to move between pages
setup-welcome-title-top = Welcome to
setup-welcome-title-brand = StreamNook
setup-welcome-subtitle = Yeah yeah, another setup wizard. A few clicks and we'll get out of your way, promise.
setup-cta-get-started = Get started
setup-components-ready-title = Components ready
setup-components-ready-subtitle = The ad blocker is in place. Moving on.
setup-components-working-title = Setting things up
setup-components-working-subtitle = Installing the ad blocker. This only takes a moment.
setup-components-adblocker = TTV LOL ad blocker
setup-accounts-signed-in-title = You're signed in
setup-accounts-connect-title = Connect your accounts
setup-accounts-signed-in-subtitle = Your follows, chat, and channel actions are connected.
setup-accounts-connect-subtitle = Connect the platforms you watch on to see your follows, chat, and use channel features.
setup-login-failed = Login failed: { $error }
setup-login-start-failed = Failed to start login: { $error }
setup-waiting-sign-in = Waiting for sign-in
setup-sign-in-twitch = Sign in with Twitch
setup-cta-continue = Continue
setup-cta-skip = Skip
setup-cta-start-watching = Start watching
setup-cta-back = Back
setup-step-aria = Step { $step }
setup-theme-title = Pick your look
setup-theme-subtitle = Choose a theme to start with. Tap one to try it on. There are more options, fonts, and a theme builder in Settings later.
setup-sidebar-title = Set up your sidebar
setup-sidebar-subtitle = This is where your followed channels live. Pick how much of it you want on screen.
setup-sidebar-expanded = Expanded
setup-sidebar-expanded-desc = Full channel list with names and previews
setup-sidebar-compact = Compact
setup-sidebar-compact-desc = Avatars only, expands on hover
setup-sidebar-hidden = Hidden
setup-sidebar-hidden-desc = Slides out from the left edge on hover
setup-sidebar-off = Off
setup-sidebar-off-desc = No sidebar at all
setup-notifications-title = Notifications
setup-notifications-subtitle = Choose what StreamNook alerts you about. You can change these any time in Settings.
setup-notif-show-in = Show them in
setup-notif-mode-island = Dynamic Island
setup-notif-mode-island-desc = Top of the window
setup-notif-mode-toast = Toasts
setup-notif-mode-toast-desc = In a corner you pick
setup-notif-mode-both = Both
setup-notif-mode-both-desc = Island and toast
setup-notif-macos-refused = Notifications are turned off for StreamNook in macOS settings, so these alerts will not reach you outside StreamNook until you allow them there.
setup-notif-open-macos = Open macOS settings
setup-notif-android-refused = Notifications are turned off for StreamNook in Android settings, so these alerts will not arrive until you allow them there.
setup-notif-open-android = Open Android settings
setup-notif-away-title = Mentions while you're away
setup-notif-away-detail = StreamNook's server watches chat in channels you follow for your name and replies, and keeps your mentions and highlights the same on all your devices. Kept 7 days.
setup-done-title = You're all set
setup-done-subtitle = StreamNook is ready. Pick a stream and dive in.
setup-done-skipped = skipped
setup-done-shortcut-prefix = Press
setup-done-shortcut-suffix = anytime to search everything
setup-toast-complete = Setup complete!
setup-toast-save-failed = Failed to save settings

# Alert types (keys match alert_types.json IDs)
alert-type-live-title = Live channels
alert-type-live-detail = When a channel you follow goes live
alert-type-favorite_live-title = Favorite channels live
alert-type-favorite_live-detail = When a channel you favorited goes live
# Alert when a favorited streamer switches the game or category they are streaming
# (NOT a favorited category itself changing).
alert-type-favorite_category-title = Favorite category changes
alert-type-favorite_category-detail = When a live favorite switches to another category
alert-type-mentions-title = Mentions and replies
alert-type-mentions-detail = When someone mentions or replies to you
alert-type-whispers-title = Whispers
alert-type-whispers-detail = When someone whispers you
alert-type-drops-title = Drops
alert-type-drops-detail = Campaign progress and claimable rewards
alert-type-badges-title = New badges
alert-type-badges-detail = When a new global badge becomes available
alert-type-gift_subs-title = Gift subs
alert-type-gift_subs-detail = When someone gifts you a sub
alert-type-twitch_rewards-title = Earned rewards
alert-type-twitch_rewards-detail = When Twitch names a badge or drop reward you earned
alert-type-channel_points-title = Channel points
alert-type-channel_points-detail = Bonus chests, raids, watch streaks and prediction results
alert-type-predictions-title = Predictions
alert-type-predictions-detail = When a prediction opens on a channel you are watching
alert-type-updates-title = App updates
alert-type-updates-detail = When a new StreamNook version is out

# Navigation and Titlebar
# Mobile bottom bar tab for followed live channels.
nav-tab-following = Following
# Mobile bottom bar tab for browsing/discovering streams and categories.
nav-tab-browse = Browse
nav-tab-chats = Chats
nav-tab-rewards = Rewards
# Mobile bottom bar tab opening the user's profile and Settings hub (use "Profile"/"My Page" where literal "You" sounds unnatural).
nav-tab-you = You
nav-sidebar-favorites = Favorites
nav-sidebar-followed = Followed
nav-sidebar-recommended = Recommended
nav-sidebar-offline = Offline
nav-sidebar-show-more = Show more
nav-sidebar-show-less = Show less
nav-sidebar-empty = No live channels
nav-search-placeholder = Search channels, categories...
nav-settings = Settings
nav-multichat = MultiChat
nav-multinook = MultiNook

# Home and Browse
home-tab-following = Following
# Main tab to discover recommended/popular live streams (use natural streaming-app idiom, not scientific "discovery").
home-tab-discover = Discover
home-tab-categories = Categories
home-tab-results = Results
home-tab-channels = Channels
home-tab-tags = Tags
home-search-placeholder = Search streams, channels, categories...
home-search-tags = Search tags
home-following-empty = No followed channels are live right now.
home-discover-empty = No live streams found.
home-offline-channels = Offline channels
home-live-now = Live now
home-tags-on-streams = Tags on these streams
home-streams-tagged = Streams tagged

# Core Chat chrome
# Chat socket lost connection to the server.
chat-status-disconnected = Disconnected
# Chat room of an active live broadcast.
chat-status-stream = Stream chat
# Chat room of a channel whose streamer is currently offline (NOT a network disconnect).
chat-status-offline = Offline chat
# Multi-platform merged chat room.
chat-status-combined = Combined chat
# Twitch Shared Chat (two or more streamers sharing a live chat).
chat-status-shared = Shared stream chat
chat-paused = Chat Paused
chat-resume = Resume
chat-send-placeholder = Send a message
chat-send-narrow = Message
chat-connect-kick = Connect your Kick account to send
chat-connect-youtube = Connect your YouTube account to send
chat-connect-tiktok = Connect your TikTok account to send
chat-connect-narrow = Sign in
chat-signin-again = Sign in again to chat
chat-watch-streak = Add a message to your watch streak
chat-resub = Add a message to your resub
chat-sub-only = Subscriber-Only Mode
chat-sub-only-narrow = Sub-only
chat-reconnect = Reconnect
chat-signin-banner = Sign in to chat

# Settings shell, Interface, Mobile Settings, and Command Palette
settings-search-placeholder = Search settings
settings-search-empty = No setting matches "{ $query }".
settings-reset-default = Reset to default
settings-more-info = More about this setting
settings-changelog = Changelog
settings-sign-out = Sign out
settings-back = Back
settings-loading = Loading...
settings-group-watching = Watching
settings-group-chat = Chat
# Settings group for streamer and power-user tools (moderation, overlays, automations, shortcuts).
settings-group-creator = Creator & Power
settings-group-app = App & Data
settings-page-player = Player
# Ad-blocking / ad-free stream relay settings.
settings-page-ad-free = Ad-free
settings-page-interface = Interface
settings-page-theme = Theme
settings-page-chat = Chat
settings-page-chat-layout = Appearance & Layout
settings-page-chat-events = Events & Cards
# Highlighted chat messages and keyword rules (not VOD highlight clips).
settings-page-chat-highlights = Highlights & Filters
# Chat text composer / typing bar settings (NOT audio or controller input).
settings-page-chat-input = Input & Tools
settings-page-moderation = Moderation
settings-page-notifications = Notifications
settings-page-automations = Automations
settings-page-shortcuts = Shortcuts
settings-page-overlay = Stream Overlay
settings-page-integrations = Integrations
settings-page-plugins = Plugins
settings-page-storage = Storage & Backup
settings-page-cache = Cache
settings-page-backup = Backup
settings-page-support = Support
settings-page-changed = Changed settings
settings-page-whats-new = What's New
settings-page-profile = Profile
settings-mobile-desc-player = Video quality, latency, and behavior
settings-mobile-desc-ad-free = How streams are served and which relays are used
settings-mobile-desc-chat = Chat design and behavior
# "user card" = profile popup card opened when tapping a chatter's username.
settings-mobile-desc-moderation = Swipe to moderate and user card buttons
# "glass" = frosted-glass translucency / blur effect on surfaces.
settings-mobile-desc-theme = Color theme, language, glass, and fonts
settings-mobile-desc-notifications = System alerts for live channels and drops
settings-mobile-desc-automations = Rules that reply, alert and moderate for you
settings-mobile-desc-cache = Emote, badge, and metadata caches
settings-mobile-desc-support = Logs, diagnostics, and feedback
settings-mobile-desc-changed = Everything you set differently from a fresh install
settings-mobile-desc-backup = Daily copies, restore, and a file you can keep
settings-mobile-desc-whats-new = Recent releases
settings-section-language = Language
settings-section-language-desc = Choose the language used across StreamNook's interface and menus.
settings-app-language-title = App language
settings-app-language-desc = Follows your device language until you pick one.
settings-section-hidden-channels = Hidden channels
settings-section-sidebar = Sidebar
settings-section-discover = Discover
settings-section-performance-mode = Performance mode
# UI animation intensity and reduced-motion accessibility setting.
settings-section-motion = Animations
settings-section-window = Window
settings-section-compact-view = Compact View
settings-discover-languages-title = Languages
settings-discover-languages-desc = Streams in Discover and Kick browse. Your device language until you pick some.
settings-palette-change-language = Change language: { $language }
settings-palette-app-language = App language
