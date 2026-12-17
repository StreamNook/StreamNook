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
tray-bg-autopilot-paused = Autopilot paused
tray-bg-autopilot-waiting = Waiting for a drop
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
# Chat lost its connection and is retrying on its own.
chat-status-reconnecting = Reconnecting
# Chat has not connected yet since it opened.
chat-status-connecting = Connecting
# Chat room of an active live broadcast.
chat-status-stream = Stream chat
# Chat room of a channel whose streamer is currently offline (NOT a network disconnect).
chat-status-offline = Offline chat
# Multi-platform merged chat room.
chat-status-combined = Combined chat
# Twitch Shared Chat (two or more streamers sharing a live chat).
chat-status-shared = Shared stream chat
# A folded one-line chat header: the channel's stream has ended.
chat-glance-offline = Offline
# MultiNook Sliced layout switch: hide the toolbar and fold each chat header to one line.
multinook-tuck-label = Make room for chat
multinook-tuck-detail = Hides the control bar and shrinks each chat's header to one line. Point just above the streams for the controls.
# Accessible name of the thin band at the top of the streams that brings the hidden MultiNook toolbar back.
multinook-tuck-show-controls = Show MultiNook controls
multinook-tuck-docked-one = 1 docked stream. Point here to see it.
multinook-tuck-docked-many = { $count } docked streams. Point here to see them.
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

# Phase 2: Complete Settings, Overlays, Context Menus, and Command Palette

common-cancel = Cancel
common-close = Close
common-save = Save
settings-not-signed-in = Not signed in
# Shown after the 'Ctrl K' keycap badge in the Settings sidebar.
settings-search-hint = searches from anywhere
settings-search-title = Search
settings-search-results-for = Results for "{ $query }"
settings-search-empty-hint = Try a shorter word, or another name for what you're looking for.
settings-page-profile-desc = Account, identity, and 7TV cosmetics
settings-page-player-desc = Streamlink, video player, and auto-switch
settings-page-interface-desc = Sidebar, animations, window, and performance
# Glassiness = frosted-glass translucency/blur effect on surfaces.
settings-page-theme-desc = Color theme, glassiness, and fonts
settings-page-chat-layout-desc = Message layout, names, badges, emotes, and placement
settings-page-chat-events-desc = Subs, watch streaks, raids, polls, hype trains, and drops
settings-page-chat-highlights-desc = Mentions, chatter highlights, sounds, bots, and spam
# Composer = the chat message typing bar.
settings-page-chat-input-desc = Composer, autocomplete, behavior, commands, and logs
settings-page-moderation-desc = Mod actions, streamer mode, logs, and mass actions
settings-page-overlay-desc = Design a chat overlay for OBS and StreamElements
settings-page-automations-desc = Rules that reply, alert, and moderate for you
settings-page-notifications-desc = Toasts, Dynamic Island, sounds, and alerts
settings-page-shortcuts-desc = Keyboard shortcuts, Ctrl+K palette, and snippets
settings-page-integrations-desc = Discord Rich Presence and ad blocking
settings-page-storage-desc = Disk cache, emote prefetch, backups, and settings file
settings-page-support-desc = Discord community, diagnostics, and account data
# Checkbox under 'Also hide from' for a hidden channel.
settings-hidden-realm-chat = Their chat messages
settings-hidden-realm-search = Search results
settings-hidden-realm-follows = Follows, favorites and live alerts
# Short filter chip label for hiding a channel's chat messages.
settings-opt-chat = Chat
# Short filter chip label for hiding a channel from search results.
settings-opt-search = Search
# Short filter chip label for hiding a channel from follows/favorites/live alerts.
settings-opt-follows = Follows
settings-hidden-channels-list-desc = Tap a chip to change where a channel is hidden, or Show to bring it back.
settings-hidden-channels-empty = No hidden channels.
settings-hidden-blocked-twitch = Blocked on Twitch
settings-hidden-block = Block on Twitch
settings-hidden-unblock = Unblock
# Button to unhide a hidden channel.
settings-hidden-show = Show
# Sidebar mode tile title.
settings-sidebar-expanded = Expanded
settings-sidebar-expanded-hint = Always show full sidebar
# Sidebar mode tile title.
settings-sidebar-compact = Compact
settings-sidebar-compact-hint = Show avatars only
# Sidebar mode tile title.
settings-sidebar-hidden = Hidden
settings-sidebar-hidden-hint = Show on hover only
# Sidebar mode tile title.
settings-sidebar-disabled = Disabled
settings-sidebar-disabled-hint = Completely hidden
settings-sidebar-expanded-desc = Sidebar stays open with stream names and details.
settings-sidebar-compact-hover-desc = Only profile pictures show, and hovering reveals the full details.
settings-sidebar-compact-arrow-desc = Only profile pictures show. Use the arrow button to expand.
settings-sidebar-hidden-desc = Move your mouse to the left edge to reveal the sidebar.
settings-sidebar-disabled-desc = Sidebar is off. Browse streams from the Home page.
# Empty-selection label in the Discover stream languages multi-select.
settings-discover-device-language = Device language
# Option in Discover stream languages multi-select to disable language filtering.
settings-discover-any-language = Any language
# Option for other broadcast languages.
settings-discover-other-language = Other
settings-perf-off-desc = Full visual effects at all times.
settings-perf-background-desc = Switches to the lighter look whenever another app is in front, so games get the full GPU.
settings-perf-always-desc = Keeps the lighter look on even while StreamNook is in front.
# Animation level tile title.
settings-motion-full = Full
settings-motion-full-hint = Every transition
# Animation level tile title.
settings-motion-reduced = Reduced
settings-motion-reduced-hint = Fades only
# Animation level tile title.
settings-motion-off = Off
settings-motion-off-hint = Instant, snappy
settings-motion-full-desc = Smooth springs, slides, and hover effects throughout the app.
settings-motion-reduced-desc = Gentle fades without sliding or bouncing movement.
settings-motion-off-desc = Instant updates with no transitions. Snappiest feel and lowest CPU use.
settings-close-tray-always-desc = Closing the window keeps StreamNook running in the system tray.
settings-close-tray-never-desc = Closing the window quits StreamNook.
settings-close-tray-popouts-desc = Closing the window minimizes to the tray only while a chat popout is open; otherwise it quits.
settings-close-tray-badges-note = While automatic missing-badge collection is running, StreamNook stays in the tray either way.
settings-interface-theater-mode-desc = Press { $key } while watching a stream to hide the title bar and sidebar so only the stream and chat stay on screen.
settings-compact-preset-sizes = Preset Sizes
settings-compact-custom-presets = Custom Presets
settings-compact-name-optional = Name (optional)
settings-compact-name-placeholder = e.g., Side Monitor
settings-compact-width = Width (px)
settings-compact-height = Height (px)
settings-compact-edit-preset = Edit preset
settings-compact-delete-preset = Delete preset
settings-compact-add-preset = Add Custom Preset
settings-compact-add-custom = Add Custom Size
settings-compact-info-1 = Compact View shrinks StreamNook to a focused player window using the size above.
settings-compact-info-2 = Toggle it from the title bar or press Ctrl+Shift+C anytime.
# Toast corner position.
settings-opt-top-left = Top left
# Toast edge position.
settings-opt-top-center = Top center
# Toast corner position.
settings-opt-top-right = Top right
# Toast corner position.
settings-opt-bottom-left = Bottom left
# Toast edge position.
settings-opt-bottom-center = Bottom center
# Toast corner position.
settings-opt-bottom-right = Bottom right
settings-notif-toast-picker-hint = Click a spot to move toasts there
# Button that sends a sample test notification.
settings-notif-send = Send
settings-notif-enabled-desc = StreamNook can alert you about the categories below.
settings-notif-disabled-desc = All StreamNook notifications are off.
settings-notif-display-desc = Where notifications show up: in the Dynamic Island at the top of the window, as toast popups, and as { $system } notifications while you are elsewhere.
settings-notif-system-desc = While you are in another app, or StreamNook is minimized or in the tray, notifications also show as { $system } notifications.
drops-overlay-title = Drops & Channel Points
# Label on live Twitch poll banner in chat.
chat-card-poll = Poll
# Label on live Twitch Channel Points prediction banner in chat.
chat-card-prediction = Prediction
# Action button to wager channel points on a prediction outcome.
chat-card-predict = Predict
# Input label for channel points wager amount.
chat-card-amount = Amount
ctx-cut = Cut
ctx-copy = Copy
ctx-search-web-for = Search Google for "{$query}"
ctx-paste = Paste
ctx-select-all = Select All
ctx-checking-spelling = Checking spelling...
ctx-add-dictionary = Add to dictionary
# Open the channel's chat in a separate window.
ctx-popout-chat = Pop out chat
ctx-view-profile = View Profile
ctx-share = Share
ctx-link-copied = Link copied!
ctx-add-multinook = Add to MultiNook
# Shown when MultiNook already has 4 streams open.
ctx-grid-full = Grid Full (4/4)
ctx-checking = Checking...
ctx-unfollow = Unfollow
ctx-follow = Follow
ctx-unfavorite = Remove from Favorites
ctx-favorite = Add to Favorites
# Unhide a previously hidden channel.
ctx-show-channel = Show channel
# Hide a channel from Discover and sidebar.
ctx-hide-channel = Hide channel
palette-placeholder = Jump to a stream, chatter, setting, or action...
# Footer shortcut hint next to arrow keys.
palette-hint-navigate = navigate
# Footer shortcut hint next to Enter key.
palette-hint-open = open
palette-result-count = { $count } results
palette-empty-hint = Try a channel name, a setting like 'font', or a command like 'mute'.
palette-section-recent = Recent
palette-section-now-playing = Now Playing
palette-section-jump-to = Jump To
palette-section-tips = Tips
palette-section-quick-actions = Quick Actions
palette-section-current-stream = Current Stream
palette-section-share = Share
palette-section-snippets = Snippets
palette-section-categories = Categories
palette-section-tags = Tags
palette-section-settings = Settings
palette-section-followed-channels = Followed Channels
palette-section-recent-chatters = Recent Chatters
palette-section-streamers = Streamers
changelog-signoff-prompt = Did we miss something or break a corner you love?
changelog-signoff-wish = Tell us in the Discord
# Keep this channel's chat open beside whichever stream plays next.
chat-menu-dock = Dock chat
# Stop keeping this channel's chat open beside other streams.
chat-menu-undock = Undock chat
chat-menu-dock-desc = Keep this chat open beside whatever you watch next
chat-menu-undock-desc = Stop keeping this chat open beside other streams
chat-menu-dock-list = Docked chats
chat-menu-dock-list-desc = Choose which extra chats sit beside this one
chat-menu-dock-another = Dock another chat
chat-menu-dock-another-desc = Watch a second channel's chat side by side
chat-menu-popout-all = Pop out all chats
chat-menu-popout-desc = Open chat in its own movable window
chat-menu-float = Float chat over desktop
chat-menu-float-desc = Transparent always-on-top chat overlay
chat-connecting = Connecting to chat...
chat-drop-upload = Drop to upload image
settings-opt-a-channel-goes-live-or-offline = A channel goes live or offline
settings-opt-a-cheer = A cheer
settings-opt-a-gift-bomb = A gift bomb
settings-opt-a-gifted-sub = A gifted sub
settings-opt-a-new-sub = A new sub
settings-opt-a-new-twitch-badge-drops = A new Twitch badge drops
settings-opt-a-raid = A raid
settings-opt-a-random-line = A random line
settings-opt-a-resub = A resub
settings-opt-accent-bar = Accent bar
settings-opt-acted = Acted
settings-opt-activity = Activity
settings-opt-add-to-multinook = Add to MultiNook
settings-opt-after = After
settings-opt-all = All
settings-opt-all-of-these-words = All of these words
settings-opt-alpha = Alpha
settings-opt-always = Always
settings-opt-always-minimize = Always minimize
settings-opt-always-quit = Always quit
settings-opt-an-announcement = An announcement
settings-opt-animated = Animated
settings-opt-announced = Announced
settings-opt-any-chat-you-have-open = Any chat you have open
settings-opt-any-of-these-words = Any of these words
# Username separator style in chat: 'name ›'. Keep the arrow punctuation.
settings-opt-arrow-name = Arrow name ›
settings-opt-as-sent = As sent
settings-opt-audio-only = Audio Only
settings-opt-auto = Auto
settings-opt-bar = Bar
settings-opt-beside = Beside
settings-opt-beside-the-video = Beside the video
settings-opt-beta = Beta
settings-opt-bold = Bold
settings-opt-bonus-chest-only = Bonus chest only
settings-opt-both = Both
settings-opt-bottom = Bottom
settings-opt-bottom-line = Bottom line
# Username style in chat: '[name]'. Keep the brackets.
settings-opt-brackets-name = Brackets [name]
settings-opt-browsing = Browsing
# Rounded capsule-shaped button/badge style.
settings-opt-capsule = Capsule
settings-opt-card = Card
settings-opt-card-link = Card + Link
settings-opt-cards = Cards
settings-opt-carousel = Carousel
settings-opt-category = Category
settings-opt-center = Center
# Animated chasing-light border/effect.
settings-opt-chase = Chase
settings-opt-chip-tag = Chip / tag
settings-opt-chips = Chips
settings-opt-clean = Clean
settings-opt-clips-vods = Clips & VODs
settings-opt-close-stream = Close Stream
# Username separator style in chat: 'name:'. Keep the ':' punctuation.
settings-opt-colon-name = Colon name:
settings-opt-color-dot = Color dot
settings-opt-contains = Contains
settings-opt-contains-this = Contains this
settings-opt-context-line = Context line
settings-opt-create-clip = Create Clip
settings-opt-current-channel = Current channel
settings-opt-custom = Custom
settings-opt-dark = Dark
# Username separator style in chat: 'name –'. Keep the dash punctuation.
settings-opt-dash-name = Dash name –
settings-opt-delay = Delay
settings-opt-delete = Delete
settings-opt-dimmed = Dimmed
settings-opt-dot = Dot
# Username separator style in chat: 'name ·'. Keep the middot punctuation.
settings-opt-dot-name = Dot name ·
settings-opt-duplicate = Duplicate
settings-opt-each-line-once-then-again = Each line once, then again
settings-opt-earnable = Earnable
settings-opt-edge = Edge
settings-opt-edit-in-reminders = Edit in Reminders
settings-opt-every-gain = Every gain
settings-opt-everyone = Everyone
settings-opt-exact = Exact
settings-opt-exact-command = Exact command
settings-opt-exactly-the-same = Exactly the same
settings-opt-fade = Fade
# Collapse repeated messages/events into one line.
settings-opt-fold-into-one = Fold into one
settings-opt-follow-unfollow = Follow / Unfollow
settings-opt-followed-streams = Followed Streams
settings-opt-friday = Friday
settings-opt-fun-phrases = Fun phrases
settings-opt-gamma = Gamma
settings-opt-gradient = Gradient
settings-opt-hidden = Hidden
settings-opt-huge = Huge
settings-opt-icon = Icon
settings-opt-in-order = In order
settings-opt-in-the-background = In the background
settings-opt-in-the-text = In the text
settings-opt-instant = Instant
settings-opt-interval = Interval
settings-opt-italic = Italic
settings-opt-jump-to-live = Jump to live
settings-opt-just-count-them = Just count them
settings-opt-keep = Keep
settings-opt-keyword = Keyword
settings-opt-label = Label
settings-opt-large = Large
settings-opt-left = Left
settings-opt-light = Light
settings-opt-like-the-message = Like the message
settings-opt-line-buttons = Line buttons
settings-opt-list = List
settings-opt-listening = Listening
settings-opt-live = Live
# Chatting while a streamer is live.
settings-opt-live-chat = Live chat
settings-opt-long = Long
settings-opt-make-it-a-rule = Make it a rule
settings-opt-medium = Medium
settings-opt-message = Message
settings-opt-minimal = Minimal
settings-opt-monday = Monday
settings-opt-move-down = Move down
settings-opt-move-up = Move up
settings-opt-my-own-link = My own link
# Display style showing @username mentions as '@name'. Keep '@name' or natural local equivalent.
settings-opt-name = @name
settings-opt-nearly-the-same = Nearly the same
settings-opt-never = Never
settings-opt-no-link = No link
settings-opt-no-sound = No sound
settings-opt-none = None
settings-opt-nothing = Nothing
settings-opt-off = Off
# Chatting in a channel whose streamer is currently offline (NOT a network disconnect).
settings-opt-offline-chat = Offline chat
settings-opt-on = On
settings-opt-on-hover = On hover
settings-opt-one = One
settings-opt-one-color = One color
settings-opt-only-with-popouts = Only with popouts
settings-opt-outline = Outline
settings-opt-over-the-video = Over the video
settings-opt-own-line = Own line
# Rounded pill-shaped badge/chip style.
settings-opt-pill = Pill
# Username separator style in chat: 'name |'. Keep the pipe punctuation.
settings-opt-pipe-name = Pipe name |
settings-opt-plain = Plain
settings-opt-platform = Platform
settings-opt-playing = Playing
settings-opt-poll = Poll
settings-opt-prediction = Prediction
settings-opt-prefix = Prefix
settings-opt-preview = Preview
settings-opt-pulse = Pulse
# Thin vertical side rail navigation/indicator style.
settings-opt-rail = Rail
settings-opt-refresh = Refresh
settings-opt-regular = Regular
settings-opt-regular-expression = Regular expression
settings-opt-remove-this-step = Remove this step
settings-opt-right = Right
settings-opt-ring = Ring
settings-opt-rise = Rise
settings-opt-same-as-mentions = Same as mentions
settings-opt-same-category = Same Category
settings-opt-sample = Sample
settings-opt-saturday = Saturday
settings-opt-scene = Scene
settings-opt-share = Share
# Glossy light reflection effect on surfaces.
settings-opt-sheen = Sheen
settings-opt-short = Short
settings-opt-show-all = Show all
settings-opt-skipped = Skipped
settings-opt-slide = Slide
settings-opt-slider = Slider
settings-opt-small = Small
settings-opt-solid = Solid
settings-opt-someone-chats-for-the-first-time = Someone chats for the first time
settings-opt-someone-follows-you = Someone follows you
settings-opt-someone-mentions-you = Someone mentions you
settings-opt-someone-redeems-a-reward = Someone redeems a reward
settings-opt-someone-says-certain-words = Someone says certain words
settings-opt-someone-subs-gifts-raids-or-cheers = Someone subs, gifts, raids or cheers
settings-opt-songs = Songs
# Highest native broadcast video quality ('Source' on Twitch).
settings-opt-source = Source
settings-opt-specific-channel = Specific channel
settings-opt-standard = Standard
settings-opt-starts-with = Starts With
settings-opt-starts-with-this = Starts with this
# Static/non-animated state (opposite of animated).
settings-opt-still = Still
# Third-party badge/stream lookup database label.
settings-opt-stream-database = Stream Database
settings-opt-streamer = Streamer
settings-opt-streamnook-badge-page = StreamNook badge page
settings-opt-strikethrough = Strikethrough
settings-opt-subscribe-gift = Subscribe / Gift
settings-opt-sunday = Sunday
settings-opt-system = System
settings-opt-tabs = Tabs
settings-opt-test = Test
settings-opt-the-platform = The platform
settings-opt-the-stream-youre-watching = The stream you're watching
settings-opt-the-whole-message = The whole message
settings-opt-their-color = Their color
settings-opt-theme-accent = Theme accent
settings-opt-these-channels = These channels
settings-opt-this-phrase = This phrase
settings-opt-thursday = Thursday
settings-opt-time = Time
settings-opt-time-watching = Time watching
settings-opt-top = Top
# YouTube's filtered 'Top chat' mode (vs 'Live chat' showing all messages).
settings-opt-top-chat = Top chat
settings-opt-top-line = Top line
settings-opt-transparent = Transparent
settings-opt-trusted-chatters = Trusted chatters
settings-opt-try-a-message = Try a message
settings-opt-tuesday = Tuesday
settings-opt-turn-back-on = Turn back on
settings-opt-under = Under
settings-opt-uptime = Uptime
settings-opt-user-color = User color
settings-opt-vod-clips = VOD & clips
# Subtle tinted background wash style.
settings-opt-wash = Wash
settings-opt-watching = Watching
settings-opt-wednesday = Wednesday
settings-opt-when-it-limits-you = When it limits you
settings-opt-where-you-paused = Where you paused
settings-opt-you-start-a-poll = You start a poll
settings-opt-you-start-a-prediction = You start a prediction
settings-opt-your-channel = Your channel
settings-row-16-9-window = 16:9 window
settings-row-16-9-window-desc = Keeps the window at 16:9: resizing snaps to the video's shape, so you never see black bars around the picture.
settings-row-action-notices = Action notices
settings-row-action-notices-desc = Announces mod actions inline: an extra row in chat when a mod times someone out, bans, or deletes a message. Stacks on top of the strikethrough you already see.
settings-row-activation = Activation
settings-row-activation-desc = Streamer mode off, always on, or automatic while broadcasting software is running.
settings-row-activation-help = The lighter look turns off the frosted-glass blur and the glow around the player, holds looping effects still, and shows menus and new chat lines at once instead of animating them in. Loading spinners keep spinning, and the stream is never touched.
settings-row-activity = Activity
settings-row-activity-counts = Activity counts
settings-row-activity-counts-desc = Counts the messages you send, streams you watch and channel points you collect, for your profile stats.
settings-row-activity-counts-help = Only the numbers. Your profile stats are public, like a Twitch profile.
settings-row-activity-desc = The word Discord puts before StreamNook.
settings-row-add-on-badges = Add-on badges
settings-row-add-on-badges-desc = Third-party badges: 7TV, FFZ, Chatterino, and more.
settings-row-add-on-badges-help = Native platform badges follow the Badges toggle above.
settings-row-alignment = Alignment
settings-row-alignment-desc = Left, center, or right; event cards line up the same way.
settings-row-also-hide-from = Also hide from
settings-row-also-hide-from-desc = Where a channel you hide next is hidden too. Each channel below can be changed on its own.
settings-row-also-on-your-other-devices = Also on your other devices
settings-row-ambient-glow = Ambient glow
settings-row-ambient-glow-desc = The player glows with the stream, picking up the color of whatever is on screen, so a neon game and a talk show don't look the same.
settings-row-animation = Animation
settings-row-animation-help = Sheen sweeps a glint across it. Pulse breathes it brighter. Chase sends a spark around it.
settings-row-animation-level = Animation level
settings-row-animation-level-help = Off is the best choice on a low-end PC, since the frosted-glass blur is expensive to animate.
settings-row-app-language = App language
settings-row-arrival-effect = Arrival effect
settings-row-arrival-effect-desc = A short highlight when an event row lands: a sheen across it, a pulse, or a spark that runs around the edge.
settings-row-arrival-effect-help = Loop keeps the glint going; off plays it once as the row arrives.
settings-row-auto-clear = Auto-clear
settings-row-auto-clear-desc = Removes a message from the overlay once it has been up this long, so a quiet stream never shows stale chat.
settings-row-autoplay = Autoplay
settings-row-autoplay-desc = A stream starts playing as soon as it opens, with no need to press play.
settings-row-background = Background
settings-row-background-play = Background play
settings-row-backup = Backup
settings-row-backup-desc = Writes a copy of your settings file wherever you like, such as a USB drive or a cloud-synced folder.
settings-row-badge-size = Badge size
settings-row-badges = Badges
settings-row-badges-help = These arrive with each message from Twitch, Kick, YouTube and TikTok. Chat-client badges and the StreamNook member badge are separate, on the Add-on badges switch below, so turning this off leaves those showing.
settings-row-ban-confirmation = Ban confirmation
settings-row-big-picture = Big picture
settings-row-big-picture-desc = The large image on your status.
settings-row-bonus-chests = Bonus chests
settings-row-bonus-chests-desc = Collects the bonus chest on the stream you are watching the moment it appears.
settings-row-bonus-chests-help = When this is off, a claim button appears on the points icon so you can grab it yourself. Only the channel you are watching is claimed.
settings-row-bot-commands = Bot commands
settings-row-bot-commands-desc = Hides messages that are bot commands, so a chat full of !drops and !uptime reads as a chat.
settings-row-bot-commands-help = Patterns: a prefix hides every command starting with it; an exact pattern hides only that word at the start of a message. With no patterns, anything starting with ! is hidden. Your own messages are never hidden.
settings-row-bottom-line = Bottom line
settings-row-brightness-and-volume-swipes = Brightness and volume swipes
settings-row-brightness-and-volume-swipes-desc = On its side, swipe up or down on the left of the video for brightness, on the right for volume. Off keeps a swipe across the screen from changing either.
settings-row-bubbles = Bubbles
settings-row-bubbles-desc = Each message in its own bubble. Reads better over busy gameplay.
settings-row-bubbles-help = A member's atmosphere replaces the bubble on their rows.
settings-row-card-buttons = Card buttons
settings-row-card-buttons-desc = Your own buttons under the lengths: a timeout, ban, unban or warning, with a reason sent along.
settings-row-centered-settings = Centered settings
settings-row-centered-settings-desc = Settings open in a centered window; turn this off to open them as a full page that fills the app.
settings-row-centered-settings-help = The full page gives long tabs more room, so you see more options at once with less scrolling.
settings-row-channels = Channels
settings-row-channels-and-emotes = Channels and emotes
settings-row-channels-and-emotes-desc = Counts how long you watch each channel and which emotes you use, which is what fills in your profile stats and unlocks accolades.
settings-row-channels-and-emotes-help = Kept as running totals per channel and per emote. Each minute you watch is also logged with its channel for one day (longer while an event runs) so event rewards never count a minute twice. Signed out, nothing is counted.
settings-row-chat-events-cheers-desc = Bits cheers as their own card with the cheer gem, or as an ordinary message with the cheermotes inline.
settings-row-chat-events-event-style-desc = Subs, gifts, bits and milestones as tinted cards, as a plain row with a ring, or as a plain row.
settings-row-chat-events-event-style-help = With Outline, Outline color sets the ring. Leave it on the default to follow the theme accent.
settings-row-chat-events-event-text-desc = Your own sentence for each kind of event. Tokens in braces fill in from the event; if one is missing, the platform's wording is used.
# Keep the literal placeholder tokens like {"{"}username{"}"} EXACTLY unchanged in English! Only translate the prose around them.
settings-row-chat-events-event-text-help = Tokens: {"{"}username{"}"} {"{"}tier{"}"} {"{"}months{"}"} {"{"}years{"}"} {"{"}streak{"}"} {"{"}recipient{"}"} {"{"}count{"}"} {"{"}bits{"}"} {"{"}viewers{"}"} {"{"}channel{"}"} {"{"}platform{"}"} {"{"}time{"}"} {"{"}default{"}"}. Leave a box empty to keep the platform's wording.
settings-row-chat-events-shown-events-desc = Choose which events show in chat per platform: subs, resubs, gifts, bits, cheers, raids, and watch streaks.
settings-row-chat-notes = Chat notes
settings-row-chat-notes-desc = A line only you see in chat when a rule acts, or would act in Test.
settings-row-chatter-names = Chatter names
settings-row-chatters-animation-desc = Plays on the border when the message lands.
settings-row-chatters-fill-desc = A faint tint inside the outline.
settings-row-chatters-loop-desc = Keep the animation going while the message is on screen.
settings-row-cheers = Cheers
settings-row-cinema-mode = Cinema mode
settings-row-cinema-mode-desc = Use solid black letterbox bars. When off, the bars match your theme color so the video appears to float.
settings-row-click-to-pause = Click to pause
settings-row-click-to-pause-desc = Click the video to pause or play it. Off, a click only leaves the chat box, so Space, M and the other player keys work.
settings-row-click-to-pause-help = Double-click still goes full screen. A paused stream stops downloading however you pause it.
settings-row-clickable-text = Clickable text
settings-row-clickable-text-desc = The top line, and a streamer picture, open the channel.
settings-row-clip-chat-replay = Clip chat replay
settings-row-clip-chat-replay-desc = Shows the chat that was live while a clip was recorded, beside the clip.
settings-row-clip-chat-replay-help = Needs the original broadcast to still be up, so older clips may have no replay.
settings-row-close-button = Close button
settings-row-collapse-badges = Collapse badges
settings-row-collapse-badges-desc = Collapse add-on badges past this limit into a +N pill on the overlay. Twitch's own badges always show.
settings-row-collapse-repeats = Collapse repeats
settings-row-collapse-repeats-help = Match: "Nearly the same" ignores capitals, extra spaces and trailing punctuation, so "LULW!!" joins "lulw". Minimum is how many copies it takes before the counter appears. Window is how long a run stays open; after that the next copy starts a fresh run. Counter color is the little x12. Mod & VIP exemption keeps mods, VIPs and the streamer on their own rows. Moderated channels turns folding off wherever you are a mod, so a hidden copy is never a message you needed to action.
settings-row-colon-emotes = Colon emotes
settings-row-colon-emotes-desc = Type : and a letter to open the emote menu and see where each emote comes from.
settings-row-color = Color
settings-row-color-desc = Default matches the style: Twitch pink or StreamNook purple.
settings-row-color-help = One color drives the outline, fill, bar, and label together.
settings-row-commands = Commands
settings-row-connection = Connection
settings-row-corner-radius = Corner radius
settings-row-counts-as-a-mention = Counts as a mention
settings-row-counts-as-a-mention-desc = Your @name always counts. These count too, for notifications and in that history.
settings-row-custom-font = Custom font
settings-row-custom-font-desc = Loads automatically, here and on your overlay.
settings-row-custom-host = Custom host
settings-row-custom-host-desc = What most self-hosted uploaders ask for. If the host answers with the link as plain text, leave the last box empty.
settings-row-custom-mod-vip-badges = Custom mod & VIP badges
settings-row-custom-mod-vip-badges-desc = Show your channel's own FrankerFaceZ moderator and VIP badges.
settings-row-custom-mod-vip-badges-help = Off shows Twitch's standard moderator and VIP badges. A channel's custom art can be anything, so it stays off until you turn it on.
settings-row-dark = Dark
settings-row-dark-desc = A heavier, darker outline.
settings-row-deleted-messages = Deleted messages
settings-row-deleted-messages-desc = How a message looks once a moderator deletes it or times out or bans its sender.
settings-row-detailed-log = Detailed log
settings-row-detailed-log-desc = Records connection, playback, and chat activity to streamnook.log on this device so a problem can be traced after the fact.
settings-row-detailed-log-help = Leave it on if you might report a bug; with it off the log holds almost nothing worth sending. The file stays on your device until you choose to share it.
settings-row-direction = Direction
settings-row-direction-desc = Where new messages appear.
settings-row-disk-cache = Disk cache
settings-row-drops-progress = Drops progress
settings-row-drops-progress-help = It only shows while the channel you are watching can earn you a drop. The title bar badge and the Drops page keep working when this is off.
settings-row-dynamic-island = Dynamic Island
settings-row-dynamic-island-desc = Notifications appear in the notification center at the top of the window.
settings-row-emoji-style = Emoji style
settings-row-emoji-style-desc = One consistent emoji set across every platform.
settings-row-emoji-style-help = System uses your machine's own emoji font instead.
settings-row-emote-size = Emote size
settings-row-emotes-badges-badges-desc = Badges the platform sends: subscriber, moderator, VIP, and the rest.
settings-row-emotes-badges-size-desc = How tall uploaded pictures draw on your overlay.
settings-row-entrance = Entrance
settings-row-entrance-desc = How each new message arrives.
settings-row-entrance-help = Slide snaps in from the left. Drift floats in diagonally. Rise springs up. Pop scales up. Stamp slams down and settles.
settings-row-event-style = Event style
settings-row-event-text = Event text
settings-row-events-animation-desc = Plays on the ring when the event lands.
settings-row-events-cheers-desc = Show a bits cheer inline like a normal message, or as an event card like subs and raids.
settings-row-events-event-style-desc = A subtle tint, a thin platform-colored ring, or the StreamNook gradient wash.
settings-row-events-event-style-help = Every style shows the sender's badges and paint name.
settings-row-events-event-text-desc = Custom event text: your own wording for each event, with tokens for the details.
settings-row-events-event-text-help = Leave one blank to keep what the platform sends. Click a token to drop it in at the cursor, or open the full list to see everything you can reference.
settings-row-events-fill-desc = A nearly transparent tint inside the ring, matched to the outline's color.
settings-row-events-loop-desc = Keep the animation going while the event is on screen.
settings-row-events-shown-events-desc = Which events show, set per platform. Each platform filters on its own.
settings-row-fill = Fill
settings-row-fill-help = Color-matched to the outline, so the message reads highlighted instead of just bordered. The StreamNook style has its own wash.
settings-row-filters = Filters
settings-row-filters-desc = Mods only, subs only, mentions, links, or anything you can describe. Start from a preset, then choose the filter from the funnel in a chat's header. Switching filters never loses messages.
settings-row-filters-help = Filters are short expressions like message.content contains 'giveaway' or author.subbed, combined with and, or and parentheses. Each message is checked once as it arrives, in the backend, so a filter costs nothing per window.
settings-row-first-time-chatters = First-time chatters
settings-row-first-time-chatters-desc = Mark someone's first-ever message in the channel.
settings-row-first-time-chatters-help = Twitch draws the outline and label Twitch chat uses. StreamNook uses the app chat's purple highlight. Only Twitch sends the signal, so it never fires on other platforms.
settings-row-follow-raids = Follow raids
settings-row-follow-raids-desc = When the streamer raids another channel, StreamNook jumps there with them (you need to be signed in).
settings-row-followed-channels = Followed channels
settings-row-followed-channels-desc = Scan your follows to see how many emotes are missing and how much space they need, then download them in the background while you do something else.
settings-row-followed-channels-help = 1. Scan follows. 2. Check the count and size. 3. Download. Shared emotes are stored once and anything already cached is skipped, so a rerun only fetches what is new. Best started when you are away from your desk.
settings-row-font = Font
settings-row-from = From
settings-row-from-desc = Whose pictures draw on your overlay.
settings-row-full-screen-chat-background-desc = How solid the column is behind the messages. Lower lets more of the video show through; the messages stay sharp.
settings-row-full-screen-chat-width-desc = How wide the chat column is over the video.
settings-row-giant-emotes = Giant emotes
settings-row-giant-emotes-desc = The Gigantify an Emote power-up, drawn at 4x like Twitch does.
settings-row-giant-emotes-help = The last emote of a gigantified message renders at 4x below the message.
settings-row-gifs = GIFs
settings-row-gifs-desc = GIFs that Tier 2 and Tier 3 subscribers post in chat, drawn big like a gigantified emote.
settings-row-gifs-help = Each GIF sits right after the name, where it was typed, like the words of a message. Off shows the short description Twitch sends in its place.
settings-row-gift-sub-batches = Gift sub batches
settings-row-gift-sub-batches-desc = One 'gifting N subs' row with the recipients attached when someone gifts a batch, instead of a row per gift.
settings-row-gift-sub-batches-help = Turn this off to see every gift as its own row.
settings-row-glassiness = Glassiness
settings-row-glassiness-desc = How see-through and frosted every surface is, for every theme.
settings-row-glassiness-help = 100% is the signature glass; 0% removes all transparency and blur for a completely flat, solid look.
settings-row-height = Height
settings-row-height-desc = Taller fits more chat on screen at once.
settings-row-hidden-everywhere = Hidden everywhere
settings-row-hidden-everywhere-desc = Messages from these names never appear, on any platform. Add someone here, or from their user card in chat.
settings-row-hidden-per-channel = Hidden per channel
settings-row-hidden-per-channel-desc = Added from user cards while watching. Removing a name shows their messages again in that channel.
settings-row-hide-bots = Hide bots
settings-row-hide-bots-desc = Nightbot, StreamElements, other known bots, and anyone with a bot badge.
settings-row-hide-bots-help = Channel bots vary and some slip through. Hide any it misses by name under Hidden Accounts.
settings-row-hide-commands = Hide commands
settings-row-hide-commands-desc = Keeps chat commands like !title off the overlay; choose which ones below.
settings-row-hide-link-only-messages = Hide link-only messages
settings-row-hide-link-only-messages-desc = Hides a message that is just a link. A link sent with other words still shows.
settings-row-hide-link-only-messages-help = A picture the overlay draws under Uploaded images is not a bare link, so it still shows. Events are unaffected.
settings-row-hide-shared-chat = Hide shared chat
settings-row-hide-shared-chat-desc = Hides messages that came from the other channel in a Twitch Shared Chat, so you only see this channel's own chatters.
settings-row-hide-strikethrough = Hide strikethrough
settings-row-hide-strikethrough-desc = Banned, timed-out, and deleted messages stay exactly as they were, with no line through them.
settings-row-highlight-appearance-style-help = Opacity is how bright the row tint appears, in the Standard style only. 20% matches the original look.
settings-row-hold-menu-buttons = Hold menu buttons
settings-row-hold-menu-buttons-desc = Delete, Timeout and Ban in the press-and-hold menu.
settings-row-hover-buttons = Hover buttons
settings-row-hover-buttons-desc = Ban, Delete and a 10 minute timeout in the corner of the message under your pointer, with the other lengths one click away. Copy and Pin are always there.
settings-row-hover-pause = Hover pause
settings-desc-chat-also-pauses-while-your-b127 = Chat also pauses while your mouse is over it, then picks up again on its own once you move away or keep still. Scrolling up always pauses chat.
settings-desc-chat-also-pauses-while-your-2af8 = Chat also pauses while your mouse is over it, then picks up again once you move away. Scrolling up always pauses chat.
settings-row-ignored-phrases = Ignored phrases
settings-row-ignored-phrases-desc = Never see messages that contain these words, in any chat. The sender is not told. Plain words work; turn on regex or whole-word per phrase when you need precision.
settings-row-images-tab = Images tab
settings-row-images-tab-desc = The Images tab in the emote menu, for choosing a picture to send.
settings-row-images-tab-help = The first time you send a picture to a host, StreamNook asks once. Links from every host here show as pictures in StreamNook chat.
settings-row-italic = Italic
settings-row-italic-desc = Slant message text. Actions (/me) are italic either way.
settings-row-keep-chat = Keep chat
settings-row-keep-chat-desc = Compact View keeps chat where you dock it instead of hiding it. The window stays the size you picked, and the picture makes room for chat.
settings-row-keep-chat-help = Chat beside the picture keeps the window's width and makes it shorter; chat below keeps its height and makes it narrower, so the video never gets black bars. Chat that slides out on hover takes no room. Off, Compact View shows the picture alone.
settings-row-keep-on-top = Keep on top
settings-row-keep-on-top-desc = While Compact View is active, the small player floats above other apps so clicking your browser does not bury it.
settings-row-keep-on-top-help = The window drops back to normal as soon as you leave Compact View.
settings-row-known-bots = Known bots
settings-row-known-bots-desc = Hides StreamElements, Nightbot, Moobot and the other well-known chat bots, in every channel.
settings-row-languages = Languages
settings-row-languages-desc = Streams in Discover and Kick browse. Your device language until you pick some.
settings-row-layout-background-desc = Transparent lets your scene show through. Solid draws a panel behind the chat.
settings-row-layout-width-desc = How wide the overlay is; long messages wrap sooner in a narrow one.
settings-row-left-handed-swipes = Left-handed swipes
settings-row-left-handed-swipes-desc = Swipe left on a message to moderate it and right to reply, the other way round from the usual.
settings-row-length = Length
settings-row-line-height = Line height
settings-row-line-height-desc = Spacing within a wrapped message.
settings-row-linked-accounts = Linked accounts
settings-row-linked-accounts-desc = Records which other platforms you have connected, so they survive a reinstall.
settings-row-links = Links
settings-row-links-desc = Accent gives links their own color. Body text leaves them as the rest of the message.
settings-row-location = Location
settings-row-location-help = Theme, chat layout, keybindings, highlight phrases, custom commands, player and notification preferences, and your custom themes are all in this one file.
settings-row-log-export = Log export
settings-row-log-export-desc = Saves your logs as one zip in Downloads, or sends it straight to an app, so you can attach it to a bug report.
settings-row-log-folder = Log folder
settings-row-log-folder-desc = Opens the folder that holds streamnook.log so you can attach it to a bug report.
settings-row-log-panel = Log panel
settings-row-log-panel-desc = Shows the mod log beside chat: a panel listing recent timeouts, bans, and deleted messages as they happen.
settings-row-loop = Loop
settings-row-loop-help = Sheen and Pulse replay every 5 seconds. Chase spins continuously.
settings-row-low-latency = Low latency
settings-row-low-latency-desc = Rides as close to live as the Twitch site on channels that support it. On by default.
settings-row-low-latency-help = Off falls back to the wider whole-segment path. If a stream stutters or refuses to play, turn this off first.
settings-row-max-lines = Max lines
settings-row-max-lines-desc = Lines per message; long ones are cut off so one wall of text can't eat the canvas.
settings-row-media-keys = Media keys
settings-row-media-keys-desc = Your keyboard's play/pause key pauses and plays the stream. Turn it off to keep the media keys for your music player. A change applies after StreamNook restarts.
settings-row-media-keys-help = Off, StreamNook also leaves the Windows media panel. Windows reads this when StreamNook starts, so closing to the tray does not apply it: restart from here, or quit from the tray and open StreamNook again.
settings-row-member-list = Member list
settings-row-member-list-desc = The line under your name in a server's member list.
settings-row-mentions-while-youre-away = Mentions while you're away
settings-row-mentions-while-youre-away-desc = StreamNook's server watches chat in channels you follow for your name and replies, and keeps your mentions and highlights the same on all your devices. Kept 7 days.
settings-row-menu-style = Menu style
settings-row-menu-style-desc = A list that opens from the chat name, or a row of tabs under the chat header so each chat is one click away.
settings-row-messages-a-minute = Messages a minute
settings-row-messages-a-minute-desc = The most messages your rules send in a minute, across all your devices.
settings-row-messages-first = Messages first
settings-row-messages-first-desc = Opens on the person's recent chat history straight away. Off opens the profile first, with their badges and stats. Either way the card switches between the two.
settings-row-middle-click-mute = Middle-click mute
settings-row-middle-click-mute-desc = Click the scroll wheel over the player to mute or unmute.
settings-row-middle-click-opens-multinook = Middle-click opens MultiNook
settings-row-middle-click-opens-multinook-desc = Click the scroll wheel on a stream in Home or the sidebar to open it in MultiNook.
settings-row-middle-click-opens-multinook-help = A stream you are already watching moves into the grid beside it.
settings-row-missed-mentions = Missed mentions
settings-row-missed-mentions-desc = With Mentions while you're away on, StreamNook's server watches your followed channels' chat for messages that mention or reply to you, and holds each one until your app picks it up. Your apps also hand it the mentions and highlight matches they catch, and what you read or clear, so every device shows the same inbox. Your highlight phrases never leave the device.
settings-row-missed-mentions-help = Each mention is kept 7 days. Turning it off deletes what the server holds for you at once.
settings-row-mod-commands = Mod commands
settings-row-mod-commands-desc = Mods can reload or clear the overlay from chat.
settings-row-mod-commands-help = The broadcaster and moderators type !refreshoverlay to reload it or !clearoverlay to empty it. The command itself never shows on the overlay.
settings-row-moderating-messages-ban-confirmation-desc = Ban on a user card waits for a second tap, so a slip never bans anyone. Swipe already asks for a hold.
settings-row-moderation-actions-ban-confirmation-desc = Ban waits for a second press, so a slip never bans anyone. Covers the user card, the hover buttons, the line buttons and the B key; dragging the slider to Ban is already deliberate.
settings-row-muted-chats = Muted chats
settings-row-names = Names
settings-row-names-desc = Behind usernames, 7TV paints included.
settings-row-new-people-to-whisper-a-day = New people to whisper a day
settings-row-new-people-to-whisper-a-day-desc = The most new people your rules may whisper in a day, across all your devices.
settings-row-notifications = Notifications
settings-row-nuke = /nuke
settings-row-nuke-desc = Bans, times out, or deletes every recent message that matches a word or /regex/flags, typed as /nuke <pattern> <action> <past[:future]>.
settings-row-nuke-help = Pattern is the text to match. Action is delete, ban, or a duration like 10m. Past is how far back to look; add :future to keep catching new matches for that long after.
settings-row-nuke-reason = /nuke reason
settings-row-nuke-reason-desc = Written against every ban and timeout a /nuke issues. Leave empty to record just “/nuke”.
settings-row-oled-accent = OLED accent
settings-row-oled-accent-desc = The glow color on pure black
settings-row-opacity = Opacity
settings-row-outline-color = Outline color
settings-row-outline-color-desc = One fixed ring color for every event. Default gives each event its own platform's color.
settings-row-paste-upload = Paste upload
settings-row-paste-upload-desc = Paste a screenshot into the message box to upload it. Off by default, since a paste can be an accident.
settings-row-paste-upload-help = Only images pasted into the chat box are sent, and only while this is on. Text pastes are never touched.
settings-row-personal-emotes = Personal emotes
settings-row-personal-emotes-desc = Emotes a 7TV subscriber brings into every channel from their personal set.
settings-row-personal-emotes-help = A subscriber's personal 7TV set works in every channel, so chatters can show emotes your channel never added. Off renders those as the word that was typed. Your channel's own 7TV emotes are unaffected.
settings-row-personalized = Personalized
settings-row-personalized-desc = Use your Twitch account to tailor Discover to what you watch. When off, recommendations are anonymous and based only on your region.
settings-row-phrases = Phrases
settings-row-phrases-desc = Hide messages containing these words or phrases.
settings-row-phrases-help = Matched anywhere in the message, in any case, whatever channel moderation does. Events are unaffected.
settings-row-picture-in-picture = Picture-in-picture
settings-row-picture-in-picture-desc = Leaving the app while a stream plays floats the video in a small window.
settings-row-picture-in-picture-help = Off, the stream goes straight to Background play, or pauses when that is off.
settings-row-placement = Placement
settings-row-placement-desc = Where the big emote sits.
settings-row-placement-help = Left, Center, and Right give it its own line below the message. Inline leaves it where it was typed, so an emote-only message shows it right after the name.
settings-row-platforms = Platforms
settings-row-platforms-desc = Hide a platform's messages without removing its source.
settings-row-position = Position
settings-row-position-desc = Dock chat to the left, right, or bottom of the player, or hide it to give the video the whole window. Applies in the window and in Theater mode.
settings-row-position-help = Hover reveal (left or right only) keeps chat tucked against its edge and slides it out when you move toward that side. The player shrinks to make room, the same as dragging the chat open. The player's own full screen has its own chat, under Full Screen Chat below.
settings-row-post-in-other-channels = Post in other channels
settings-row-post-in-other-channels-desc = Rules may post in chats that aren't yours, at most once per chat in each gap.
settings-row-prefix = @ prefix
settings-row-prefix-desc = Keep the @ before YouTube usernames.
settings-row-prefix-help = YouTube names arrive as @handles. Off drops the leading @ from every name.
settings-row-presets = Presets
settings-row-presets-desc = Common sizes to start from, then fine-tune below.
settings-row-privacy-policy = Privacy policy
settings-row-privacy-policy-desc = Everything StreamNook keeps, who can see it, and how to have it deleted.
settings-row-profile-pictures = Profile pictures
settings-row-profile-pictures-desc = Avatars beside names.
settings-row-profile-pictures-help = YouTube and TikTok send avatars. Twitch and Kick don't have them, so nothing changes there.
settings-row-quick-mod = Quick mod
settings-row-quick-mod-help = The slider and the line buttons appear on messages from other chatters. On your own messages, the channel owner's, and other moderators' (unless it is your channel) there is nothing to ban or time out, so they stay away. Each slider step is the same distance at every chat width, set by Length; a narrow chat squeezes them to fit. Every timeout and ban has an Undo in its notice. Chat holds still while your pointer is on a message you can act on, so it cannot scroll away mid-aim; it catches up when you move off. Timeouts follow each platform: Kick rounds up to whole minutes and stops at a week, YouTube has one 5 minute timeout.
settings-row-readable-colors = Readable colors
settings-row-readable-colors-desc = Brighten name colors too dark to read.
settings-row-readable-colors-help = Walks a chatter's own color lighter until it stands out against your bubbles, your background, or the stream. The hue stays the same, and 7TV paints are never changed.
settings-row-recent-chat = Recent chat
settings-row-recent-chat-desc = Open with the channel's last messages when the overlay starts.
settings-row-recent-chat-help = When the overlay starts, it fills with up to 40 recent Twitch messages instead of waiting for new ones. Deleted messages stay gone.
settings-row-recommended = Recommended
settings-row-recommended-desc = Shows the Recommended section in the sidebar. Turn this off to keep only your followed channels and favorites.
settings-row-redemption-color = Redemption color
settings-row-redemption-color-desc = The tint behind channel points messages, like Highlight My Message.
settings-row-redemption-color-help = Until you pick one, they wear your theme's cyan and blue.
settings-row-redemption-style = Redemption style
settings-row-redemption-style-desc = How channel points messages, like Highlight My Message, stand out: a banded wash, one even tint, or a bar down the left side.
settings-row-redemption-style-help = Redemption color sets the tint for all three.
settings-row-redemptions = Redemptions
settings-row-redemptions-desc = A chat row when someone redeems a channel point reward that does not post its own message, like a no-input reward.
settings-row-redemptions-help = Rewards that already post to chat are unaffected.
settings-row-replies = Replies
settings-row-replies-desc = How a reply shows the message it answers.
settings-row-replies-help = Context line shows who they answered and what was said on a thin line above the reply. @username shows just that name, as a small tag after the sender's name. Off shows the message on its own.
settings-row-restore = Restore
settings-row-restore-desc = Pick a backup file and StreamNook swaps in those preferences, then reloads itself so everything picks them up.
settings-row-restore-help = Your current preferences are replaced, so export first if you want a way back. Your Twitch login is left untouched.
settings-row-restore-on-reload = Restore on reload
settings-row-restore-on-reload-desc = Bring back the last chat messages when the OBS source reloads.
settings-row-restore-on-reload-help = Off clears the overlay when you reopen OBS or start a stream. A reload in the middle of a stream (a refresh or scene switch within 2 minutes) still keeps the last messages.
settings-row-resume-vods = Resume VODs
settings-row-save-logs = Save logs
settings-row-save-logs-desc = Writes chat to plain text files as you watch: one folder per channel, one file per day.
settings-row-save-logs-help = The files grow with the chat, so a busy channel adds up over weeks; delete old days from the folder any time. Folder is where they are written (Browse to pick your own; the arrow beside it puts the default back). Channels limits logging to the ones listed; empty logs every channel you open. Timestamps starts each line with the time it was sent. Events also logs subscriptions, raids, announcements, timeouts and deleted messages.
settings-row-saved-reasons = Saved reasons
settings-row-saved-reasons-desc = Offered when you ban or time someone out from their card or a message. One per line; the first is filled in for you.
settings-row-scroll-for-about = Scroll for About
settings-row-scroll-volume = Scroll volume
settings-row-scroll-volume-desc = Scroll the wheel over the player to turn the stream up and down.
settings-row-scroll-volume-help = Step is how far one wheel notch moves the volume.
settings-row-scrollbar-marks = Scrollbar marks
settings-row-scrollbar-marks-desc = Small ticks on the chat scrollbar show where mentions, subs, announcements and pinned messages are, so you can find what you missed while reading back.
settings-row-scrollbar-marks-help = A tick takes its message's highlight color where it has one. A run of one kind, like a gift bomb, joins into one bar, and mentions draw on top of everything else.
settings-row-search-depth = Search depth
settings-row-search-depth-desc = How far back Ctrl+F search reaches: messages remembered per chat. Higher finds older messages; 1000 is roughly a megabyte per open chat.
settings-row-search-depth-help = Kept in the backend, not in the chat view, so scrolling stays smooth no matter what you set. Range 200 to 5000.
settings-row-services = Services
settings-row-services-desc = Turn badge services on or off one by one.
settings-row-services-help = StreamNook is the member badge. The rest are third-party. Newly added services start off.
settings-row-shadow = Shadow
settings-row-shadow-desc = A shadow so text, names, and badges stay readable over any scene.
settings-row-shape = Shape
settings-row-shape-desc = Rounded, pill, or speech bubble.
settings-row-shape-help = Rounded uses the corner radius below. Pill fully rounds the ends. Speech tucks in the bottom-left corner like a messenger bubble.
settings-row-show = Show
settings-row-show-desc = Your status while you look for something to watch.
settings-row-show-in-the-tray = Show in the tray
settings-row-show-in-the-tray-desc = Keeps your status up while every StreamNook window is closed and it runs on in the tray.
settings-row-shown-as = Shown as
settings-row-shown-events = Shown events
settings-row-sidebar-style-help = Hover expand (Compact only) opens the sidebar fully while your cursor is over it, and folds it back when you leave.
settings-row-size = Size
settings-row-size-help = 1.00x is the size GIFs have always drawn at. It sits on top of Emote size, so a bigger Emote size makes GIFs bigger too.
settings-row-small-badge = Small badge
settings-row-small-badge-desc = The small circle on the big picture's corner.
settings-row-smooth-resume = Smooth resume
settings-row-sound = Sound
settings-row-sound-desc = Plays a soft sound with each notification.
settings-row-sound-help = Every tone is soft and short, so none of them will startle you. Volume: let go of the slider to hear it.
settings-row-source-tag = Source tag
settings-row-source-tag-desc = Shows which platform each message came from, as a dot, an icon, or the platform name.
settings-row-spacing = Spacing
settings-row-spacing-desc = Gap between messages.
settings-row-speed = Speed
settings-row-speed-help = 1 second is the pace Twitch allows a regular viewer in one channel. Moderators, VIPs and the broadcaster may go faster. Going faster than your role allows gets lines dropped and can silence you for an hour, and moderators may time you out for spam. A run stops by itself if Twitch drops three lines in a row or says you're timed out.
settings-row-start-muted = Start muted
settings-row-start-muted-desc = Every stream opens silent until you unmute it.
settings-row-start-quality = Start quality
settings-row-start-quality-desc = Every stream opens at this quality, and you can change it anytime from the player controls. Auto steps down when your connection struggles, so the stream keeps playing, and back up when it recovers.
settings-row-stay-in-chat = Stay in chat
settings-row-stay-in-chat-desc = When the stream you are watching ends, you stay in the channel's chat instead of being switched away.
settings-row-steps = Steps
settings-row-steps-desc = What the swipe offers, mildest first. Tap a length to take it out.
settings-row-storage = Storage
settings-row-storage-help = Clearing is safe and does not touch your settings or login. Chat will feel slower for the first visit to each channel while the cache refills.
settings-row-stream-switching = Stream switching
settings-row-stream-switching-desc = When the channel you are watching goes offline, StreamNook picks a new live stream and starts it for you.
settings-row-stream-switching-help = Destination: Same Category picks the most-watched live stream in the same game or category; Followed Streams picks one of your followed channels that is live. Notice shows a toast naming the new channel each time it switches.
settings-row-streamnook-button = StreamNook button
settings-row-strength = Strength
settings-row-strength-desc = How solid the shadow is.
settings-row-strikethrough = Strikethrough
settings-row-strikethrough-desc = Draw a line through message text.
# Visual layout/appearance style of this UI element.
settings-row-style = Style
settings-row-style-desc = How each entry is emphasized by severity. The previews use a sample event.
settings-row-suggest-while-typing = Suggest while typing
settings-row-suggest-while-typing-desc = Shows matching emotes as soon as you type 3+ letters of an emote name (start or middle), without needing : first. Press Tab to complete.
settings-row-super-chat-currency = Super Chat currency
settings-row-super-chat-currency-desc = Convert every YouTube Super Chat into one currency, or show each as it was sent.
settings-row-swipe-to-moderate = Swipe to moderate
settings-row-system-notifications = System notifications
settings-row-test-notification = Test notification
settings-row-test-notification-desc = Fires a sample notification so you can check the position, sound, and style you picked.
settings-row-test-upload = Test upload
settings-row-test-upload-desc = Sends a 1-pixel test image to the host you picked and shows the link it came back with.
settings-row-text = Text
settings-row-text-badges-desc = Behind badges, in each badge's own shape.
settings-row-text-desc = Behind message and event text.
settings-row-text-size-desc = How far the shadow spreads. 0 turns it off.
settings-row-theater-mode = Theater mode
settings-row-theater-mode-help = Off, Theater mode keeps the title bar and sidebar on screen. Home keeps its title bar either way, since its tabs and search live there. This is not the player's own full screen (its button, F, or a double-click on the video), which shows only the video; bring chat up over that one with the chat button or C.
settings-row-theme = Theme
settings-row-this-device = This device
settings-row-this-devices-name = This device's name
settings-row-this-devices-name-desc = Shown on your other devices when this one answers first.
settings-row-timeout-lengths = Timeout lengths
settings-row-timer = Timer
settings-row-timer-desc = Uptime counts from when the stream went live.
settings-row-timestamps = Timestamps
settings-row-title-bar-auto-hide = Title bar auto-hide
settings-row-title-bar-auto-hide-desc = Slides away while a stream plays, so the picture fills the window; move the mouse to the top edge to bring it back.
settings-row-title-flash = Title flash
settings-row-title-flash-desc = Flashes the window title when a highlight lands while StreamNook is in the background, until you tab back.
settings-row-title-flash-help = Chat history loaded when you join a channel never flashes.
settings-row-toasts = Toasts
settings-row-toasts-desc = Each notification also pops up as a small card at the edge of the window.
settings-row-toasts-help = Position: click a spot on the mini screen to move toasts to that corner or edge. Edge distance is how far they sit from the top or bottom edge of the window; raise it to push them further in.
settings-row-top-line = Top line
settings-row-twitch-badges = Twitch badges
settings-row-twitch-badges-desc = Turn kinds of Twitch badges off.
settings-row-twitch-badges-help = Prediction is every blue, pink and gray pick. Gifted subs is gift leaders and sub gifter badges. Bits is bits leaders and cheer badges. Authority roles is lead mod, mod and VIP. Everything else covers Prime, Turbo, and event and game badges. Your own broadcaster badge always shows.
settings-row-underline = Underline
settings-row-undo = /undo
settings-row-undo-desc = Reverses the most recent /nuke in this channel. Bans and timeouts are lifted; deleted messages stay gone because Twitch cannot restore them.
settings-row-uploaded-images = Uploaded images
settings-row-uploaded-images-desc = Pictures chatters send with StreamNook draw in the message instead of their link.
settings-row-uploaded-images-help = Only links to StreamNook's image hosts draw. Trusted chatters means the streamer, mods, VIPs and subscribers. Deleted messages still leave the overlay.
settings-row-vary-repeats = Vary repeats
settings-row-vary-repeats-desc = Adds invisible characters to a line that repeats the one before it, so Twitch doesn't drop it as a duplicate.
settings-row-vary-repeats-help = Twitch drops a message identical to your previous one sent less than 30 seconds earlier. With this off, /spam sends your text exactly as typed and repeats may be dropped.
settings-row-version-and-platform = Version and platform
settings-row-version-and-platform-desc = Records which build you are on, your operating system, when the app was last open, and whether update checks are getting through.
settings-row-version-and-platform-help = This is how a broken update path becomes visible. Without it a client that quietly stopped updating looks identical to one that is already current.
settings-row-vertical-screens = Vertical screens
settings-row-vertical-screens-desc = When the window is taller than it is wide, only the video and chat stay on screen: the video fills the width and chat fills the space underneath, whatever Position says.
settings-row-vertical-screens-help = Made for a monitor turned on its side: maximize StreamNook there and the stream sits on top with chat below, while the title bar and sidebar tuck away and slide back in when you move to the top or left edge. It follows the window's shape, so a tall window on a wide screen gets it too, and going back to a wide window puts everything back. Hidden chat stays hidden, and Compact View keeps its own layout. While the window is tall, the aspect-ratio lock stands down, since chat takes whatever the video leaves.
settings-row-video-codecs = Video codecs
settings-row-vod-positions = VOD positions
settings-row-vod-positions-help = Only past broadcasts you open yourself, never live watching. Kept for 90 days. Turn off Device sync under Player > Resume VODs and nothing more is sent.
settings-row-volume-leveling = Volume leveling
settings-row-volume-leveling-desc = Evens out the stream's loudness and lifts it, on top of the normal volume slider.
settings-row-volume-leveling-help = The audio runs through a compressor and then a boost stage. Boost is how much louder the stream gets after compression; 100% is no extra boost. Compressor shapes exactly how it responds; hover a label for what each control does. The defaults give a clean, balanced lift.
settings-row-watch-button = Watch button
settings-row-watch-button-desc = Opens the channel, VOD or clip for friends who click it.
settings-row-weight = Weight
settings-row-weight-desc = How heavy the text is. Usernames stay bold either way.
settings-row-when-you-unpause = When you unpause
settings-row-when-you-unpause-desc = Where a paused live stream starts again. Where you paused picks up there; Jump to live goes straight to the live edge.
settings-row-when-you-unpause-help = Where you paused: a stream paused for about 30 seconds or more has moved on, so it jumps to live anyway. Jump to live: even a short pause comes back live, a little behind where you stopped. VODs always pick up where you paused.
settings-row-where-images-go = Where images go
settings-row-where-images-go-desc = The host your pictures are sent to. Anyone with a link can see the picture.
settings-row-width = Width
settings-row-your-songs = Your songs
settings-row-your-songs-desc = Every song you identified, newest first, with its links and where you heard it.
settings-row-zoom-to-fill = Zoom to fill
settings-row-zoom-to-fill-desc = On its side, the stream fills a long screen by trimming a little off the top and bottom. A pinch on the video switches it too.
settings-section-about = About
settings-section-account-data = Account Data
settings-section-account-data-desc = Signed in, StreamNook keeps a few things against your account. Your chat messages and anything you type are not among them; chat goes straight between you and the platform.
settings-section-activity = Activity
settings-section-animations = Animations
settings-section-animations-desc = How much the interface moves, from full animation to instant.
settings-section-audio-boost = Audio Boost
settings-section-auto-switch = Auto-Switch
settings-section-auto-switch-desc = What happens when the stream you are watching ends, and where StreamNook takes you next.
settings-section-autocomplete = Autocomplete
settings-section-backup-restore = Backup & Restore
settings-section-backup-restore-desc = Keep a copy of your setup so you can bring it back after a reset, a reinstall, or a move to a new PC.
settings-section-badge-highlights = Badge Highlights
settings-section-badge-highlights-desc = Highlight every message from users carrying a specific Twitch badge. Use name/version (e.g. moderator/1) or name/* to match any version.
settings-section-behavior = Behavior
settings-section-behavior-desc = How chat flows: where new messages land, how long they stay, and what happens on reload.
settings-section-buttons = Buttons
settings-section-cache = Cache
settings-section-cache-desc = Keeps emotes, badges, and channel details on disk so chat loads without fetching them again. Come here to check how much is stored or start fresh.
settings-section-channel-points = Channel Points
settings-section-channel-points-desc = Bonus chest pickup on the channel you are watching.
settings-section-chat-behavior = Chat Behavior
# Stream chat events: subs, resubs, gift subs, raids, cheers, watch streaks.
settings-section-chat-events = Chat Events
settings-section-chat-events-desc = What live channel activity shows while you watch. Turn any of these off to keep chat clean.
settings-section-chat-input = Chat Input
settings-section-chat-input-desc = Small conveniences in the box where you type, and which buttons sit around it.
settings-section-chat-logging = Chat Logging
settings-section-chat-logging-desc = Keep a text copy of chat on your disk, for searching later or feeding another tool.
settings-section-chat-placement = Chat Placement
settings-section-chat-placement-desc = Where chat sits next to the player.
settings-section-chatter-highlights = Chatter Highlights
settings-section-chatter-highlights-desc = Highlight messages from certain kinds of chatters. Works alongside your phrase highlights and never changes the mention or reply flash.
settings-section-chatters = Chatters
settings-section-chatters-desc = Picture, name, and cosmetics of the person behind each message.
settings-section-combined-chat = Combined Chat
settings-section-combined-chat-desc = Show a streamer's chat from their other platforms alongside the one you are watching.
settings-section-compact-view-desc = The small player you can park on a second monitor: whether it stays on top, and the window size it snaps to.
settings-section-connection-codecs = Connection & Codecs
settings-section-connection-codecs-desc = How StreamNook fetches the stream from Twitch, and how patient it is when a channel is slow to start.
settings-section-custom-commands = Custom Commands
settings-section-custom-sounds = Custom Sounds
settings-section-custom-sounds-desc = Your own audio files, up to 2 MB each. Once added, they appear in every sound picker next to the built-in tones: highlights, mentions and notifications. StreamNook keeps its own copy, so moving the original never breaks it.
settings-section-develop = Develop
settings-section-develop-desc = Load a plugin you are building straight from its folder (the one containing plugin.toml). It shows as Dev, skips signature checks, and still asks for the same permissions as a store plugin.
settings-section-devices = Devices
settings-section-diagnostics = Diagnostics
settings-section-diagnostics-desc = How much StreamNook writes to its log file, and where to find that file when someone asks you for it.
settings-section-discover-desc = What the Discover tab and the sidebar's Recommended section show.
settings-section-display = Display
settings-section-docked-chats = Docked Chats
settings-section-docked-chats-desc = Chats you keep open beside the stream, and how you switch between them.
settings-section-drops = Drops
settings-section-drops-desc = Your progress toward drops on the channel you are watching.
settings-section-emotes-badges = Emotes & Badges
settings-section-emotes-badges-desc = Emote sizing and every badge type.
settings-section-events = Events
settings-section-events-desc = Subs, gifts, raids, and more. How they look, and which ones each source shows.
settings-section-filters = Filters
settings-section-filters-desc = Keep bots, commands and bare links out of the overlay.
settings-section-filters-search = Filters & Search
settings-section-filters-search-desc = Cut a busy chat down to what you care about, and find things you saw earlier. Filters live here; you apply one to a chat from the funnel in its header. Ctrl+F opens search in any chat.
settings-section-full-screen-chat = Full Screen Chat
settings-section-hidden-accounts = Hidden Accounts
settings-section-hidden-accounts-desc = Hide specific people on each source, by username or display name.
settings-section-hidden-channels-desc = A channel you hide never shows in Discover, categories or Recommended. Right-click any stream and pick Hide channel.
settings-section-hidden-messages = Hidden Messages
settings-section-hidden-messages-desc = Keep chosen users, bots, commands and phrases out of your chat. Only affects what you see; nothing is sent to the platform, and your own messages are never hidden.
settings-section-highlight-appearance = Highlight Appearance
settings-section-highlight-appearance-desc = Applies to every highlight type below: phrases, usernames, badges, and chatter types.
settings-section-highlight-phrases = Highlight Phrases
settings-section-highlight-phrases-desc = Highlight chat messages that match specific words, names, or patterns, with a flash or, with Keep tinted, a color that stays. Mentions of your own name and replies to you are always highlighted; these are extra.
settings-section-image-uploads = Image Uploads
settings-section-image-uploads-desc = Send a picture to chat from the emote menu's Images tab. It goes to the host you pick here, and its link lands in your message.
settings-section-installed = Installed
settings-section-installed-desc = Plugins add features to StreamNook. Each one can only do what its card lists.
settings-section-keyboard-shortcuts = Keyboard Shortcuts
settings-section-landscape-chat = Landscape Chat
settings-section-landscape-chat-desc = How chat shares the screen when the phone is on its side.
settings-section-latency-buffering = Latency & Buffering
settings-section-latency-buffering-desc = How close to live the player rides, and how much it keeps loaded ahead.
settings-section-layout = Layout
settings-section-layout-desc = The overlay's size and background; set your OBS Browser Source to the same width and height.
settings-section-limits = Limits
settings-section-links = Links
settings-section-log-highlights = Log Highlights
settings-section-log-highlights-desc = Color-code mod-log entries by severity. Choose how the highlight shows, then customize any category's color.
settings-section-mass-actions = Mass Actions
settings-section-mass-actions-desc = Commands you type in any chat box to act on many messages at once. They only work in channels where you are a mod; elsewhere they do nothing.
settings-section-mentions = Mentions
settings-section-mentions-desc = Everything that mentions or replies to you is kept in the Dynamic Island's notification history.
settings-section-messages = Messages
settings-section-messages-desc = How each message looks.
settings-section-mod-logs = Mod Logs
settings-section-mod-logs-desc = A running list of timeouts, bans, and deletions in the channel you are watching, so you can see what the mod team is doing.
settings-section-mod-reasons = Mod Reasons
settings-section-mod-reasons-desc = What gets recorded against a ban or timeout. Twitch shows these in the channel's mod view.
settings-section-mod-rooms = Mod Rooms
settings-section-mod-rooms-desc = Private, encrypted chat rooms for the mod teams of channels you moderate, unlocked by a separate one-time Twitch consent that only proves which channels you moderate and cannot act on your account.
settings-section-moderating-messages = Moderating Messages
settings-section-moderating-messages-desc = Two ways to delete, time out or ban from a message in a channel you moderate. With both off, the user card’s Moderate row still has every action.
settings-section-moderation-actions = Moderation Actions
settings-section-moderation-actions-desc = Ban, time out or delete straight from a message. Only in channels where you are a mod or the broadcaster, and never against yourself, the channel owner, or other moderators unless it is your channel.
settings-section-mouse-controls = Mouse Controls
settings-section-mouse-controls-desc = Drive the player one-handed with the mouse. The player controls apply to the main player and to each MultiNook tile.
settings-section-nicknames = Nicknames
settings-section-nicknames-desc = Nicknames you've set for individual chatters. Only visible to you. Set or clear a nickname from the user's profile card in chat.
settings-section-notifications = Notifications
settings-section-notify-me-about = Notify me about
settings-section-notify-me-about-desc = Pick which events are worth a notification.
settings-section-offline-chat = Offline Chat
settings-section-offline-chat-desc = A channel's chat while it is not streaming: its offline screen, its latest broadcast, and the stream itself when it starts.
settings-section-palette-sections = Palette Sections
settings-section-performance-mode-desc = A lighter look that saves your CPU and graphics card while StreamNook plays next to a game. The stream itself never changes.
settings-section-picture = Picture
settings-section-picture-desc = The window shape and what surrounds the video.
settings-section-pictures = Pictures
settings-section-playback = Playback
settings-section-playback-desc = How every stream starts; you can still change most of this from the player itself.
settings-section-player-buttons = Player Buttons
settings-section-player-buttons-desc = Choose which action buttons appear in the top-right of the video player. Each still only shows when it applies (Clip when clippable, MultiNook and Refresh on live streams, and so on).
settings-section-preload-emotes = Preload Emotes
settings-section-preload-emotes-desc = Download every emote from the channels you follow ahead of time, so the emote menu opens instantly in any of their chats.
settings-section-presets = Presets
settings-section-reminders = Reminders
settings-section-reminders-desc = Lines posted on a timer, or when someone says a word. They follow their own switches, not the status above.
settings-section-removed-messages = Removed Messages
settings-section-removed-messages-desc = How timeouts, bans, and deletions show up inside the chat itself. By default a removed message stays in place with a strikethrough.
settings-section-repeated-messages = Repeated Messages
settings-section-repeated-messages-desc = When several people post the same thing at once, fold the run into one row with a count instead of repeating it down the whole chat.
settings-section-rules = Rules
settings-section-rules-desc = Each rule waits for something, checks its conditions, then acts. New rules start in Test.
settings-section-settings-file = Settings File
settings-section-settings-file-desc = Everything you customize in StreamNook lives in one file on this device, and your Twitch login is stored separately so it never ends up in a backup.
settings-section-sidebar-desc = How much of the streams list stays on screen while you watch.
settings-section-small-notices = Small notices
settings-section-small-notices-desc = Short confirmations you can do without. Errors always show.
settings-section-song-identification = Song Identification
settings-section-sound = Sound
settings-section-sound-desc = A quiet sound with each notification, if you want one.
settings-section-sources = Sources
settings-section-sources-desc = The channels this overlay reads chat from, on any mix of platforms.
settings-section-spam-pyramid = Spam & Pyramid
settings-section-spam-pyramid-desc = How /spam and /pyramid send their lines.
settings-section-status = Status
settings-section-streamer-mode = Streamer Mode
settings-section-streamer-mode-desc = While you are live, hide what should not be on stream: viewer counts in the chat header, link previews are muted, rows from restricted (low-trust) users are hidden, and highlight sounds stay silent. Auto watches for OBS, Streamlabs, XSplit, Twitch Studio and vMix.
settings-section-text = Text
settings-section-text-desc = Font, sizing, and legibility of the message text.
settings-section-theme = Theme
settings-section-user-cards = User Cards
settings-section-user-cards-desc = The card that opens when you click someone in chat.
settings-section-username-highlights = Username Highlights
settings-section-username-highlights-desc = Always highlight messages from specific users by login. Match is case-insensitive.
settings-section-window-desc = What the close button does, how settings open, and what Theater mode hides.
settings-section-your-themes = Your Themes
settings-section-your-themes-desc = Your own creations
settings-section-youtube-chat = YouTube Chat
settings-section-youtube-chat-desc = Settings that only apply to YouTube chat: which of its two feeds you read, and how Super Chat amounts show.
settings-sub-animation = Animation
settings-sub-arrival-effect = Arrival effect
settings-sub-background = Background
settings-sub-boost = Boost
settings-sub-buttons = Buttons
settings-sub-channels = Channels
settings-sub-clock = Clock
settings-sub-collapsed = Collapsed
settings-sub-color = Color
settings-sub-compact = Compact
settings-sub-compressor = Compressor
settings-sub-counter-color = Counter color
settings-sub-custom-mod-vip-badges = Custom mod & VIP badges
settings-sub-delay = Delay
settings-sub-destination = Destination
settings-sub-device-sync = Device sync
settings-sub-dictionary = Dictionary
settings-sub-display-name = Display name
settings-sub-edge-distance = Edge distance
settings-sub-events = Events
settings-sub-flash = Flash
settings-sub-folder = Folder
settings-sub-for = For
settings-sub-freeze-emotes = Freeze emotes
settings-sub-gap = Gap
settings-sub-hide-sidebar = Hide sidebar
settings-sub-hide-sidebar-desc = Slides in when you move to the left edge.
settings-sub-hide-title-bar = Hide title bar
settings-sub-hide-title-bar-desc = Slides down when you move to the top edge.
settings-sub-highlight-words = Highlight words
settings-sub-hover-expand = Hover expand
settings-sub-hover-reveal = Hover reveal
settings-sub-italic = Italic
settings-sub-keep-tinted = Keep tinted
settings-sub-kinds = Kinds
settings-sub-label = Label
settings-sub-length = Length
settings-sub-live-streams = Live streams
settings-sub-loop = Loop
settings-sub-match = Match
settings-sub-matching = Matching
settings-sub-minimum = Minimum
settings-sub-mod-vip-exemption = Mod & VIP exemption
settings-sub-moderated-channels = Moderated channels
settings-sub-most-at-once = Most at once
settings-sub-my-badge = My badge
settings-sub-name-without = Name without @
settings-sub-new-drops = New drops
settings-sub-next-reward = Next reward
settings-sub-notice = Notice
settings-sub-only-after-a-colon = Only after a colon
settings-sub-opacity = Opacity
settings-sub-outline-color = Outline color
settings-sub-patterns = Patterns
settings-sub-platform-marks = Platform marks
settings-sub-platforms = Platforms
settings-sub-position = Position
settings-sub-prefix-color = Prefix color
settings-sub-resume-after = Resume after
settings-desc-how-long-chat-waits-after-c887 = How long chat waits after your mouse stops or leaves before it moves again.
settings-desc-how-long-chat-waits-after-09d3 = How long chat waits after your mouse leaves before it moves again.
settings-sub-rewards-button = Rewards button
settings-sub-ring-fill = Ring fill
settings-sub-seconds = Seconds
settings-sub-sentences-only = Sentences only
settings-sub-separator = Separator
settings-sub-shape = Shape
settings-sub-show = Show
settings-sub-show-all-recipients = Show all recipients
settings-sub-show-all-recipients-desc = List every gifted viewer by default. Turn off to cap at 8 with a '+N more' button. Your own name is always highlighted.
settings-sub-show-gains = Show gains
settings-sub-side = Side
settings-sub-size = Size
settings-sub-stay-paused-while-hovered = Stay paused while hovered
settings-sub-stay-paused-while-hovered-desc = Keep chat paused for as long as your mouse stays over it, and start counting down only once it leaves.
settings-sub-step = Step
settings-sub-steps = Steps
settings-sub-streamers-message = Streamer's message
settings-sub-style = Style
settings-sub-suggestions = Suggestions
settings-sub-text = Text
settings-sub-timeout-lengths = Timeout lengths
settings-sub-timestamps = Timestamps
settings-sub-tone = Tone
settings-sub-top-card = Top card
settings-sub-trusted-sites = Trusted sites
settings-sub-try-one = Try one
settings-sub-volume = Volume
settings-sub-weight = Weight
settings-sub-which-channels = Which channels
settings-sub-width = Width
settings-sub-window = Window
settings-sub-word-size = Word size

# Phase 2b: Dynamic, conditional, slider, and data-driven Settings copy

settings-desc-a-7tv-chip-next-to-ebfe = A 7TV chip next to their name that opens their 7TV profile in your browser.
settings-desc-a-card-at-the-top-3d34 = A card at the top of chat shows the next drop you are earning on this channel and how far along it is.
settings-desc-a-copy-is-stored-after-1b55 = A copy is stored after the first download; off fetches them again on every launch. Uses a little disk space in the app data folder and nothing else. Turning it off does not delete what is already stored; use Clear cache below for that.
settings-desc-a-link-to-streamnook-app-2322 = A link to streamnook.app with a rotating label.
settings-desc-a-link-to-streamnook-app-6167 = A link to streamnook.app. Subscribers can turn it off.
settings-desc-a-note-only-you-can-689f = A note only you can see, kept with the user across renames. Handy for moderators.
settings-desc-a-notification-confirms-each-drop-620a = A notification confirms each drop StreamNook claims for you. New drops: at startup, StreamNook checks your favorite categories and tells you when they have new drops to earn.
settings-desc-a-slim-bar-above-the-e63f = A slim bar above the message box shows the next drop you are earning on this channel. Click it to see every reward you can earn here and claim the ones that are ready.
settings-desc-act-on-chat-in-channels-aa9f = Act on chat in channels you moderate: move the focus with J and K, then press an action key on the focused message.
settings-desc-adds-a-plain-english-age-a6d1 = Adds a plain-English age next to dates, so "Mar 3, 2019" also reads "(6y ago)".
settings-desc-also-cycles-through-the-names-7f90 = Also cycles through the names of people currently in chat.
settings-desc-also-suggest-display-names-of-a234 = Also suggest display names of users currently in chat.
settings-desc-animates-the-scroll-back-to-1387 = Animates the scroll back to the bottom when you click Resume or a hover pause ends; auto-scroll for new messages stays instant.
settings-desc-asks-twitch-for-av1-and-3dbf = Asks Twitch for AV1 and h265 (HEVC) versions of a stream alongside h264.
settings-desc-asks-twitch-for-av1-and-7291 = Asks Twitch for AV1 and h265 (HEVC) versions of the stream alongside h264, which some channels offer at better quality for the same bandwidth.
settings-desc-bring-chat-up-without-leaving-bcb0 = Bring chat up without leaving the player's full screen: press the chat button in the player's controls, or C.
settings-desc-chat-placement-is-hidden-so-03c3 = Chat Placement is Hidden, so there is no chat to bring up in full screen.
settings-desc-clicking-one-or-its-button-fd09 = Clicking one, or its button, opens StreamNook on what it is about. They stay silent, since StreamNook already plays your sound. While this is on they take the place of the cards in MultiChat.
settings-desc-colored-left-border-only-no-ad40 = Colored left border only, no row tint.
settings-desc-control-playback-while-a-stream-f419 = Control playback while a stream or VOD is playing.
settings-desc-delete-a-timeout-and-ban-f478 = Delete, a timeout and Ban as small buttons at the start of a message, one click each. Scroll over the timeout to make it longer or shorter.
settings-desc-deleted-messages-shared-chat-hover-73d3 = Deleted messages, shared chat, hover pause and scrolling, and how much chat is kept.
settings-desc-deleted-messages-shared-chat-scrolling-cd86 = Deleted messages, shared chat, scrolling, and how much chat is kept.
settings-desc-each-new-whisper-clicking-it-d256 = Each new whisper. Clicking it opens the conversation.
settings-desc-even-a-favorite-you-do-e5d7 = Even a favorite you do not follow on Twitch. Clicking it opens the stream.
settings-desc-even-for-a-channel-you-906f = Even for a channel you were not watching at the time.
settings-desc-highlight-a-users-first-ever-207e = Highlight a user's first ever message in this channel.
settings-desc-highlight-a-users-first-ever-e03c = Highlight a user's first ever message in this channel (Twitch first-msg tag). Already on by default with the purple gradient; toggle off or re-color from here.
settings-desc-highlight-someones-first-message-ever-13e7 = Highlight someone's first message ever in this channel, in purple. Turn it off or change the color here.
settings-desc-highlight-messages-from-streamers-and-3f40 = Highlight messages from streamers and channels you follow when they chat.
settings-desc-highlight-the-x-is-raiding-a57f = Highlight the "X is raiding with Y viewers" notice row when a raid lands.
settings-desc-highlight-users-coming-back-after-0efb = Highlight users coming back after a long absence (Twitch returning-chatter tag).
settings-desc-highlight-users-coming-back-after-a1d9 = Highlight users coming back after a long absence.
settings-desc-hold-shift-and-scroll-down-23cd = Hold Shift and scroll down over the player to slide the channel's About panel up over the stream.
settings-desc-how-close-to-live-the-64c7 = How close to live the player stays: how far behind the live edge it rides; lower is closer to live. Auto picks a gap that suits each channel (reopen the stream to apply).
settings-desc-how-far-behind-the-live-1820 = How far behind the live edge the player rides; lower is closer to live. Auto picks a gap per channel.
settings-desc-how-many-channels-this-person-8ab3 = How many channels this person follows.
settings-desc-how-many-messages-each-chat-53c0 = How many messages each chat keeps on screen to scroll back through; more history uses more memory.
settings-desc-how-many-messages-each-chat-ce9f = How many messages each chat keeps to scroll back through. Phones stop at 300: more than that costs memory and smoothness with nothing extra to see.
settings-desc-how-many-people-are-in-aa8d = How many people are in this person's own chat right now.
settings-desc-it-opens-the-changelog-to-1356 = It opens the changelog to what is new. Turning this off leaves the update button in the title bar and Check for updates in the changelog.
settings-desc-jump-between-the-main-screens-8a4c = Jump between the main screens of StreamNook without reaching for the mouse.
settings-desc-keeps-emotes-and-badges-on-9f16 = Keeps emotes and badges on this phone so channels load near instantly.
settings-desc-keeps-the-first-one-and-af0f = Keeps the first one and counts the rest onto it.
settings-desc-leave-the-app-or-lock-779d = Leave the app or lock the phone and the audio keeps going behind a media notification.
settings-desc-leaves-every-message-in-chat-4c3c = Leaves every message in chat and just numbers them, so nothing is hidden.
settings-desc-leaving-the-app-floats-the-88a4 = Leaving the app floats the video in picture-in-picture. Closing the window ends the stream; locking the phone pauses it.
settings-desc-leaving-the-app-floats-the-9986 = Leaving the app floats the video in picture-in-picture. Close the window or lock the phone and the audio keeps going behind a media notification.
settings-desc-leaving-the-app-or-locking-7a3c = Leaving the app or locking the phone pauses the stream.
settings-desc-loads-emotes-and-badges-from-1ffc = Loads emotes and badges from disk: a copy is stored on this device after the first download so later channel loads are near instant. Off means every launch fetches them again.
settings-desc-none-nothing-said-in-a-1e4a = None. Nothing said in a chat you mute notifies you or is kept in that history.
settings-desc-not-connected-grant-the-one-375b = Not connected. Grant the one-time consent to unlock rooms for the channels you moderate.
settings-desc-nothing-drawn-on-the-row-7bc2 = Nothing drawn on the row.
settings-desc-nothing-drawn-the-sound-and-3b77 = Nothing drawn. The sound and title flash still play.
settings-desc-nothing-on-the-left-edge-489d = Nothing on the left edge. Use the hover buttons below, or the keyboard.
settings-desc-nothing-said-in-these-chats-e155 = Nothing said in these chats notifies you or is kept in that history.
settings-desc-off-starts-every-vod-from-d5fb = Off starts every VOD from the beginning and hides the Continue Watching row; positions are still remembered for the video cards. Live streams adds the streams you left partway through to the row, each opening its recording where you left; a stream you watched to the end or only flipped past for a couple of minutes stays off. Device sync keeps your Continue Watching row and your place in each VOD the same on every StreamNook you sign in to, and saves your place to your Twitch account for Twitch's own apps.
settings-desc-off-starts-every-vod-from-df3f = Off starts every VOD from the beginning. Only past broadcasts you open yourself are remembered, never a live stream you were watching. Device sync keeps your place in each VOD the same on every StreamNook you sign in to, and saves it to your Twitch account for Twitch's own apps.
settings-desc-only-after-a-colon-a-f83b = Only after a colon: a plain word gets no suggestions. Start it with a colon, like :lul, to see matching emotes, or with @ to see chatters.
settings-desc-press-tab-to-complete-the-557e = Press Tab to complete the emote you are typing, or type : and a letter to see every emote you can use.
settings-desc-press-the-dotted-handle-on-c2ca = Press the dotted handle on a message's left edge and drag right: Delete, then longer timeouts, then Ban, which waits for a short pause. Let go to apply. Drag back, move off the message or press Esc to cancel.
settings-desc-reopen-the-stream-to-apply-ecbf = Reopen the stream to apply a change.
settings-desc-reopening-a-past-broadcast-picks-b3b2 = Reopening a past broadcast picks up where you left off, and Home keeps a Continue Watching row.
settings-desc-reopening-a-past-broadcast-picks-fd7f = Reopening a past broadcast picks up where you left off.
settings-desc-repeats-are-left-completely-alone-fc41 = Repeats are left completely alone.
settings-desc-resolving-location-5497 = Resolving location...
settings-desc-says-what-it-switched-from-ad23 = Says what it switched from and to, at most once every few minutes per channel. Clicking it opens the stream.
settings-desc-scroll-down-over-the-player-abb7 = Scroll down over the player to slide the channel's About panel up over the stream.
settings-desc-shift-is-needed-because-the-0a29 = Shift is needed because the plain wheel is set to volume. Turn Scroll volume off and a plain scroll down opens it instead.
settings-desc-shortcuts-inside-multichat-windows-these-02d4 = Shortcuts inside MultiChat windows. These are fixed for now and cannot be rebound.
settings-desc-shortcuts-inside-the-chat-box-da10 = Shortcuts inside the chat box. These are fixed for now and cannot be rebound.
settings-desc-shortcuts-that-work-anywhere-in-d3ff = Shortcuts that work anywhere in StreamNook.
settings-desc-some-channels-offer-them-at-a47d = Some channels offer them at better quality for the same bandwidth. Turn this off if you see decode errors or a black picture on older hardware. The change applies the next time a stream loads, no restart needed.
settings-desc-style-carousel-puts-the-best-c4e4 = Style: Carousel puts the best match straight into your message, and each Tab after that swaps in the next one (Shift+Tab goes back; on an empty spot it starts with your favorites and this channel's emotes). List opens every emote you can use with where it comes from; arrows move, Tab or Enter inserts, Esc closes. Matching: Starts With needs the emote to begin with what you typed, Contains matches anywhere in the name. The : list and Suggest while typing always look anywhere inside names, so peepo finds widepeepoHappy.
settings-desc-style-is-a-tinted-wash-0e9f = Style is a tinted wash with a bar down the left, or a ring around the message; Ring fill adds a faint color-matched fill inside it. Glint is a short highlight as the row lands (a sheen, a pulse, or a spark around the edge), and Loop keeps it going.
settings-desc-subscribers-can-show-the-platform-63f0 = Subscribers can show the platform instead, like "Watching Twitch".
settings-desc-the-about-pill-that-appears-49ff = The About pill that appears when you hover the player always opens it too.
settings-desc-the-bell-beside-it-turns-9eb3 = The bell beside it turns live alerts on or off for that channel.
settings-desc-the-greeting-when-streamnook-opens-b6c8 = The greeting when StreamNook opens signed in
settings-desc-the-moment-it-starts-streaming-77b9 = The moment it starts streaming. Clicking it opens the stream.
settings-desc-the-music-note-identifies-the-328d = The music note identifies the song playing, and the arrow beside it opens your songs.
settings-desc-the-name-after-the-activity-7554 = The name after the activity word. Twitch and YouTube get their mark in Discord too.
settings-desc-their-pronouns-from-pronouns-alejo-8c58 = Their pronouns from pronouns.alejo.io, where chatters set them once for every chat client. One small request per person, cached for six hours. Off by default because it is a third-party lookup.
settings-desc-they-stay-silent-since-streamnook-17dd = They stay silent, since StreamNook already plays your sound. While this is on they take the place of the cards in MultiChat.
settings-desc-tint-your-own-outgoing-messages-8512 = Tint your own outgoing messages so they're easy to spot in fast chats.
settings-desc-tinted-row-background-plus-colored-5a7c = Tinted row background plus colored left border.
settings-desc-total-months-subscribed-for-people-0bd3 = Total months subscribed, for people who are not subscribed now.
settings-desc-turn-this-off-if-you-53c6 = Turn this off if you see decode errors or a black picture on older hardware. The change applies the next time a stream loads, no restart needed.
settings-desc-type-part-of-an-emote-0132 = Type part of an emote name in chat to see matching emotes above the input. Swipe the strip to see more, tap one to use it. With Only after a colon on, start the word with a colon.
settings-desc-uses-a-little-disk-space-84ae = Uses a little disk space in the app data folder and nothing else. Turning it off does not delete what is already stored; use Clear cache below for that.
settings-desc-view-cache-info-shows-a-5ad1 = View cache info shows a count of what is on disk, Open folder reveals the files, and Clear cache deletes every stored emote and badge so they download fresh.
settings-desc-view-cache-info-shows-a-891d = View cache info shows a count of what is on disk, and Clear cache deletes every stored emote and badge so they download fresh.
settings-desc-when-a-drop-reward-is-8906 = When a drop reward is claimed, by you or for you
settings-desc-when-a-link-emote-or-ffee = When a link, emote or name is copied
settings-desc-when-a-player-setting-restarts-b1de = When a player setting restarts the stream
settings-desc-when-a-video-picks-up-c7f8 = When a video picks up where you left off
settings-desc-when-the-streams-quality-switches-595f = When the stream's quality switches
settings-desc-when-their-twitch-account-was-75b8 = When their Twitch account was created.
settings-desc-when-they-followed-this-channel-dcab = When they followed this channel. Twitch shares this with a channel's moderators, and for your own account.
settings-desc-when-they-last-streamed-if-069d = When they last streamed, if they ever have.
settings-desc-which-badge-you-earned-or-ecb7 = Which badge you earned or which drop reward is waiting, by name, however it was earned.
settings-desc-while-streamnook-is-in-the-75b4 = While StreamNook is in the background, with its choices and how long betting stays open. Clicking it opens the stream.
settings-desc-while-that-chat-is-not-527b = While that chat is not on screen. Clicking it opens the chat at that message.
settings-desc-with-device-sync-on-keeps-a93f = With Device sync on, keeps where you left off in each VOD you open, so Continue Watching follows you to your other devices.
settings-desc-with-device-sync-on-keeps-ccd7 = With Device sync on, keeps where you left off in each VOD you open, so your place follows you to your other devices.
settings-desc-with-only-after-a-colon-e8e7 = With Only after a colon on, names show only for a word that starts with @. Matching: Starts With needs the name to begin with what you typed; Contains matches it anywhere in the name.
settings-row-7tv-profile-link = 7TV profile link
settings-row-buffer = Buffer
settings-row-buffer-desc = How much video the player keeps loaded ahead of playback; more is steadier on a shaky connection but adds delay.
settings-row-copied = Copied
settings-row-drop-claimed = Drop claimed
settings-row-follow-count = Follow count
settings-row-follow-unfollow = Follow / Unfollow
settings-row-followed-users = Followed users
settings-row-following-since = Following since
settings-row-join-date = Join date
settings-row-last-live = Last live
settings-row-listen-time = Listen time
settings-row-listen-time-desc = How many seconds of audio to fingerprint; longer matches more reliably over talking or noise, but the result takes a little longer to appear.
settings-row-message-history = Message history
settings-row-past-subscriber = Past subscriber
settings-row-private-notes = Private notes
settings-row-pronouns = Pronouns
settings-row-quality-changes = Quality changes
settings-row-raid-announcements = Raid announcements
settings-row-refresh-after = Refresh after
settings-row-refresh-after-desc = Anything older than this is fetched again the next time it is needed, so new emotes and badge art show up on their own.
settings-row-refresh-after-help = 1 to 30 days, 7 by default. A shorter window keeps you current at the cost of more downloads; a longer one saves bandwidth.
settings-row-relative-dates = Relative dates
settings-row-resumed-video = Resumed video
settings-row-retries = Retries
settings-row-retries-desc = If the first listen matches nothing, StreamNook listens again this many times.
settings-row-retries-help = Each retry listens to a fresh window, so an ad break or quiet moment gets another shot.
settings-row-retry-delay = Retry delay
settings-row-retry-delay-desc = How long to wait between attempts while a stream has not started yet (0 means a single attempt).
settings-row-returning-chatters = Returning chatters
settings-row-songs = Songs
settings-row-start-timeout = Start timeout
settings-row-start-timeout-desc = How long StreamNook keeps trying to open a stream before giving up, which helps when a channel has only just gone live.
settings-row-start-volume = Start volume
settings-row-start-volume-desc = The volume every stream opens at before you adjust it.
settings-row-stream-restarted = Stream restarted
settings-row-viewer-count = Viewer count
settings-row-welcome-back = Welcome back
settings-row-your-own-messages = Your own messages

# Complete settings, theme, home, platform switcher, and automations coverage (SN-816 / SN-818)
settings-desc-style-is-a-fading-wash-f9f0 = Style is a fading wash with a bar down the left, a full dimmed fill across the whole row, or a ring around the message; Ring fill adds a faint color-matched fill inside it. Glint is a short highlight as the row lands (a sheen, a pulse, or a spark around the edge), and Loop keeps it going.
settings-desc-choose-which-events-show-in-8eaa = Choose which events show in chat per platform: subs, resubs, gifts, bits, cheers, raids, and watch streaks.
settings-desc-subs-gifts-bits-and-milestones-f136 = Subs, gifts, bits and milestones as tinted cards, as a plain row with a ring, or as a plain row.
settings-desc-with-outline-outline-color-sets-643d = With Outline, Outline color sets the ring. Leave it on the default to follow the theme accent.
settings-desc-bits-cheers-as-their-own-726c = Bits cheers as their own card with the cheer gem, or as an ordinary message with the cheermotes inline.
settings-desc-your-own-sentence-for-each-5cd3 = Your own sentence for each kind of event. Tokens in braces fill in from the event; if one is missing, the platform's wording is used.
settings-desc-tokens-username-tier-months-years-b2af = Tokens: {"{"}username{"}"} {"{"}tier{"}"} {"{"}months{"}"} {"{"}years{"}"} {"{"}streak{"}"} {"{"}recipient{"}"} {"{"}count{"}"} {"{"}bits{"}"} {"{"}viewers{"}"} {"{"}channel{"}"} {"{"}platform{"}"} {"{"}time{"}"} {"{"}default{"}"}. Leave a box empty to keep the platform's wording.
settings-desc-how-solid-the-column-is-c01e = How solid the column is behind the messages. Lower lets more of the video show through; the messages stay sharp.
settings-desc-how-wide-the-chat-column-0059 = How wide the chat column is over the video.
settings-row-side = Side
settings-desc-which-edge-of-the-screen-f8f6 = Which edge of the screen chat comes up on. Auto follows Chat Placement; a bottom-docked chat comes up on the right.
settings-row-keep-beside-video = Keep beside video
settings-desc-shifts-the-video-aside-so-247c = Shifts the video aside so full screen chat sits next to the stream instead of covering it. You can also drag the inner edge of full screen chat to resize it.
settings-row-auto-hide = Auto-hide
settings-desc-chat-fades-out-with-the-afbf = Chat fades out with the player controls and comes back when you move the mouse. Off, it stays up until you put it away.
settings-desc-pointing-at-chat-or-typing-c012 = Pointing at chat or typing in it keeps it up either way.
settings-row-layout = Layout
settings-desc-turn-the-phone-sideways-and-d386 = Turn the phone sideways and tap the chat button on the player. Chat floats over the video, or takes a column beside it.
settings-desc-drag-the-columns-edge-to-e46c = Drag the column's edge to resize it either way. Floating chat is read-only; tap its edge for the background slider. A lower background lets more of the video show through.
settings-row-merged-feed = Merged feed
settings-desc-when-a-streamer-you-are-f61c = When a streamer you are watching also streams elsewhere, their other chats join this one in a single feed, each message marked with where it came from.
settings-desc-off-by-default-and-inactive-2d39 = Off by default, and inactive while off: no extra connections and nothing extra fetched. Suggestions look for a Kick or YouTube channel of the same name when you open a stream and wait behind the + in the chat header; YouTube is only found while it is live, and nothing is linked without you. Platform marks put a small logo on messages from the other platforms. Platforms sets which ones may ever join; the marks in the chat header drop one for just this channel. You chat on the platform you are watching, but a reply to someone elsewhere goes back there. Saved filters about sub length or bits only match Twitch messages.
settings-row-feed = Feed
settings-desc-live-chat-shows-everything-while-1cd7 = Live chat shows everything, while Top chat is YouTube's own filtered view that keeps a very fast chat readable.
settings-desc-top-chat-drops-messages-youtube-f2a8 = Top chat drops messages YouTube judges low quality and most of one person's repeats, so you see less but can miss some.
settings-row-currency = Currency
settings-desc-show-super-chat-amounts-converted-4cdf = Show Super Chat amounts converted to one currency. Rates refresh daily; until they load the amount shows as sent.
settings-section-polls-predictions = Polls & Predictions
settings-desc-the-live-cards-at-the-bcb1 = The live cards at the top of chat while the streamer runs a poll or a prediction.
settings-row-polls = Polls
settings-desc-a-live-poll-card-with-66e1 = A live poll card with the running vote tally.
settings-desc-collapsed-opens-a-poll-as-e898 = Collapsed opens a poll as its header bar, so it never takes over the top of chat; tap the header to expand it. Collapsing a poll sticks: it no longer reopens every time somebody votes.
settings-row-predictions = Predictions
settings-desc-a-live-prediction-card-with-6eee = A live prediction card with the outcomes and how points are stacking up.
settings-desc-collapsed-opens-a-prediction-as-66f9 = Collapsed opens a prediction as its header bar; tap the header to expand it. A prediction that is already closed and waiting for the result opens collapsed either way. Top card picks which one sits on top when a poll and a prediction run at the same time. Both cards show either way, stacked.
settings-section-chats-tab = Chats Tab
settings-desc-reading-your-chats-with-no-3c66 = Reading your chats with no stream playing.
settings-row-keep-screen-on = Keep screen on
settings-desc-the-screen-stays-on-while-cffa = The screen stays on while the Chats tab is open, until 30 minutes pass without a touch.
settings-section-hype-train = Hype Train
settings-desc-the-bar-at-the-top-1da3 = The bar at the top of chat while a channel's hype train runs, and the confetti when it levels up.
settings-row-level-up-confetti = Level-up confetti
settings-desc-throws-confetti-down-chat-whenever-92e1 = Throws confetti down chat whenever a hype train levels up. Turn off to disable confetti altogether.
settings-row-confetti-cleanup = Confetti cleanup
settings-desc-confetti-that-lands-on-the-72fe = Confetti that lands on the message box fades away a few seconds after it settles. Off, it stays until you brush it away.
settings-desc-each-piece-starts-its-own-25c2 = Each piece starts its own clock when it lands, so a new level-up never keeps older confetti around longer. Set Delay to 0s to stop confetti from landing on the message box at all.
settings-section-fundraisers = Fundraisers
settings-desc-the-card-at-the-top-d007 = The card at the top of chat while a channel raises money for charity on Twitch.
settings-row-fundraiser-card = Fundraiser card
settings-desc-shows-the-charity-how-much-0f7c = Shows the charity, how much has been raised and a Donate button, in one line you can open.
settings-desc-donate-opens-twitchs-own-donate-c552 = Donate opens Twitch's own donate page, where you choose the amount. The card steps aside while a hype train, poll, prediction, drop or mention card is up, and comes back after.
settings-section-pinned-messages = Pinned Messages
settings-desc-how-a-pinned-message-shows-0b1b = How a pinned message shows at the top of chat.
settings-row-collapsed = Collapsed
settings-desc-shows-the-pinned-message-as-3c4c = Shows the pinned message as a compact one-line bar when you enter a channel.
settings-section-message-layout = Message Layout
settings-desc-spacing-text-size-animation-and-5174 = Spacing, text size, animation and timestamps.
settings-row-dividers = Dividers
settings-desc-a-thin-line-between-messages-0a65 = A thin line between messages so a fast chat is easier to scan.
settings-row-striped-rows = Striped rows
settings-desc-gives-every-other-message-a-d47e = Gives every other message a slightly different background, in your theme's colors, so rows are easier to follow.
settings-desc-blank-space-between-messages-more-d112 = Blank space between messages; more room means fewer messages on screen.
settings-row-text-size = Text size
settings-desc-size-of-message-text-194d = Size of message text.
settings-desc-size-of-message-text-with-8d45 = Size of message text, with room to go large when MultiChat fills a whole monitor.
settings-row-activity-feed-size = Activity feed size
settings-desc-text-size-for-the-multichat-fb1d = Text size for the MultiChat activity feed, where subs, raids, and gifts land.
settings-row-text-weight = Text weight
settings-desc-how-heavy-the-message-text-4a1b = How heavy the message text is, from light to bold.
settings-row-italic-me-messages = Italic /me messages
settings-desc-a-me-message-is-written-29bb = A /me message is written in the chatter's name color and slants, as on Twitch. Off keeps it upright.
settings-row-paint-me-messages = Paint /me messages
settings-desc-a-me-messages-text-wears-91b1 = A /me message's text wears the chatter's 7TV paint too. Off writes it in their Twitch name color, and only the name keeps its paint.
settings-row-message-animation = Message animation
settings-desc-how-a-new-message-arrives-7c81 = How a new message arrives: a short fade or slide as each one lands. History loaded on join never animates, and it is skipped when motion is reduced.
settings-row-older-messages = Older messages
settings-desc-dim-the-older-messages-that-5f5d = Dim the older messages that load when you join a chat, so live messages stand out.
settings-desc-shows-the-time-each-message-db7a = Shows the time each message was sent, next to the name.
settings-desc-position-puts-the-time-beside-73e3 = Position puts the time beside the name, or on its own line above the message. Clock is 12-hour (7:42 PM) or 24-hour (19:42). Seconds turns 7:42 PM into 7:42:30 PM.
settings-section-names-badges = Names & Badges
settings-desc-how-chatter-names-badges-7tv-914f = How chatter names, badges, 7TV paints and atmospheres look.
settings-row-name-style = Name style
settings-desc-how-names-stand-out-from-23fd = How names stand out from the message: plain, or with a bar, chip, brackets, or dot.
settings-desc-separator-is-the-mark-between-9a36 = Separator is the mark between a name and its message, like a colon or an arrow; /me messages never get one. Prefix color paints the separator, bar, dot, brackets, or chip with the chatter's own color or your theme accent.
settings-desc-nudges-a-chatters-color-lighter-88e9 = Nudges a chatter's color lighter or darker until it stands out from your theme.
settings-desc-nudges-a-chatters-color-lighter-79d4 = Nudges a chatter's color lighter on a dark theme, or darker on a light one, until it stands out from the background. The hue stays theirs. Off shows colors exactly as they set them.
settings-desc-lighter-on-a-dark-theme-30cd = Lighter on a dark theme, darker on a light one. The hue stays theirs. Off shows colors exactly as they set them.
settings-desc-the-platforms-own-badges-next-a09d = The platform's own badges next to names: moderator, subscriber, VIP and the rest.
settings-desc-the-platforms-own-badges-next-e3d8 = The platform's own badges next to names: moderator, subscriber, VIP and the rest. Custom mod & VIP badges are a channel's own art from FrankerFaceZ.
settings-desc-a-channel-that-uploads-its-70f0 = A channel that uploads its own moderator and VIP badges to FrankerFaceZ shows them in its chat instead of the standard ones. Who is a moderator or VIP still comes from Twitch. Turn it off to see the standard badges everywhere.
settings-desc-how-big-badges-draw-relative-d892 = How big badges draw, relative to the text.
settings-desc-collapse-add-on-badges-past-fa2d = Collapse add-on badges past this limit into a +N pill you can hover (tap on phones) to see. Twitch's own badges always show.
settings-desc-the-n-wears-a-foil-cdf2 = The +N wears a foil by how many add-on badges someone has in all, whatever this is set to: silver from 2, gold from 3, cosmos from 5, and rainbow from 8.
settings-desc-badges-from-7tv-ffz-chatterino-093a = Badges from 7TV, FFZ, Chatterino, Homies, Limerino, JilChat and the other badge services, plus StreamNook membership badges.
settings-desc-badge-order-below-turns-single-1f34 = Badge order below turns single services on or off. My badge takes your StreamNook badge off your own name on your screen, for clean screenshots.
settings-row-badge-order = Badge order
settings-desc-the-order-badges-sit-in-61e1 = The order badges sit in next to names, left to right. Drag a handle to move one, or tap two handles to swap them.
settings-desc-the-order-badges-sit-in-84c4 = The order badges sit in next to names, left to right. Drag a handle to move one, or click two handles to swap them.
settings-desc-twitchs-own-badges-kicks-and-77ee = Twitch's own badges (Kick's and YouTube's on their rows) move as one block. A service you turn off keeps its place for when you turn it back on. User cards and profiles follow this order. With Badges before +N set, your StreamNook badge and then the add-on badges furthest left stay out of the +N.
settings-desc-7tv-shows-the-picture-someone-ca3d = 7TV shows the picture someone set on 7TV when they have one; Twitch always shows the platform's own, across the app.
settings-desc-twitch-shows-the-picture-each-19f8 = Twitch shows the picture each platform has for the chatter and never asks 7TV for one; paints and badges stay. Animation has its own choice below and does not follow your Motion setting.
settings-row-pictures-in-chat = Pictures in chat
settings-desc-on-platforms-that-send-one-12db = On platforms that send one (YouTube, TikTok), the chatter's picture leads their message.
settings-desc-writes-every-name-as-name-924a = Writes every name as @name.
settings-row-paint-shadows = Paint shadows
settings-desc-some-paints-stack-several-drop-d517 = Some paints stack several drop shadows for readability; keep them all, just one, or none if names look too noisy.
settings-row-atmospheres = Atmospheres
settings-desc-a-streamnook-members-atmosphere-behind-7ab7 = A StreamNook member's atmosphere behind their messages. Off keeps every message plain; their profile still shows it.
settings-section-mentions-replies = Mentions & Replies
settings-desc-how-a-message-that-mentions-fd2f = How a message that mentions you, and a reply, stand out, and how an @name reads in chat.
settings-row-mention-sound = Mention sound
settings-desc-plays-when-someone-s-you-8dac = Plays when someone @s you in any chat you have open.
settings-desc-at-most-once-every-few-572c = At most once every few seconds per chat, and never in streamer mode. Add your own sounds under Custom Sounds.
settings-row-reply-sound = Reply sound
settings-desc-plays-when-someone-replies-to-80bf = Plays when someone replies to one of your messages.
settings-desc-same-as-mentions-plays-your-0d79 = Same as mentions plays your mention sound at its volume. Pick a sound to give replies their own.
settings-desc-how-an-mention-reads-in-056a = How an @mention reads in chat.
settings-desc-how-an-mention-reads-in-6a2d = How an @mention reads in chat. Hover an option to see it in the preview.
settings-desc-a-me-message-is-italic-7b76 = A /me message is italic as a whole: Like the message keeps a mention in it italic too, Never keeps it upright.
settings-row-highlight = Highlight
settings-desc-the-color-that-marks-a-e603 = The color that marks a message mentioning or replying to you.
settings-desc-flash-briefly-lights-the-message-3f8f = Flash briefly lights the message up as it lands, so you spot it in a fast chat. Keep tinted holds the color behind the whole message for as long as it is on screen. The color edge stays either way.
settings-row-pin-mentions = Pin mentions
settings-desc-a-mention-a-reply-to-3c78 = A mention, a reply to you, a highlight word or a gift sub stays pinned at the top of the chat you're reading, in case you were away when it landed.
settings-desc-tap-a-pin-to-jump-1c84 = Tap a pin to jump to it. The X puts one away, and Clear all puts them all away. A pin's time counts while you're using StreamNook.
settings-desc-click-a-pin-to-jump-edc7 = Click a pin to jump to it. The X puts one away in every window, and Clear all puts them all away. A pin's time counts while you're using StreamNook.
settings-row-vibration = Vibration
settings-desc-a-short-buzz-when-a-6d0f = A short buzz when a message says your name, on top of the highlight.
settings-row-paint = Paint
settings-row-7tv-paint = 7TV paint
settings-desc-draws-a-mentioned-name-in-84ad = Draws a mentioned name in that person's 7TV paint instead of a flat color.
settings-desc-off-shows-mentions-in-the-0bc4 = Off shows mentions in the chatter's plain name color.
settings-row-thread-color = Thread color
settings-desc-the-color-that-marks-replies-2f0c = The color that marks replies in a thread.
settings-row-reply-preview = Reply preview
settings-desc-how-a-reply-shows-the-b010 = How a reply shows the message it answers: a context line above it, an @name at the start, or nothing.
settings-desc-how-links-in-chat-look-42e2 = How links in chat look, and which sites expand into a preview card on their own.
settings-row-link-previews = Link previews
settings-desc-off-keeps-links-as-plain-0594 = Off keeps links as plain text, Card + Link adds a preview card under the link, and Clean shows only the card.
settings-desc-in-clean-tap-the-card-d8e8 = In Clean, tap the card to open where it goes. StreamNook fetches the page from your phone to build the card, so the site sees a visit from you. Trusted sites expand on their own; every other link shows a Load preview button, and the shield beside it trusts the site from chat. Popular sites are trusted out of the box.
settings-desc-in-clean-hover-the-card-a4e8 = In Clean, hover the card to see where it goes. StreamNook fetches the page from your PC to build the card, so the site sees a visit from you. Trusted sites expand on their own; every other link shows a Load preview button, and the shield on that button trusts the site from chat. Popular sites are trusted out of the box.
settings-row-short-links = Short links
settings-desc-shows-each-link-as-a-37f4 = Shows each link as a compact label, the site plus a short path, instead of the full raw URL.
settings-desc-the-full-link-still-opens-a491 = The full link still opens on tap and shows when you press and hold.
settings-desc-the-full-link-still-opens-66f9 = The full link still opens on click and shows on hover.
settings-desc-the-color-of-links-in-a153 = The color of links in chat. Leave it on the default to follow the theme.
settings-desc-off-leaves-links-colored-but-cee1 = Off leaves links colored but not underlined.
settings-section-emotes = Emotes
settings-desc-how-big-emotes-are-how-4214 = How big emotes are, how they animate, and how much they grow when you press and hold one.
settings-desc-how-big-emotes-are-how-5851 = How big emotes are, how they animate, and how much they grow when you hover one.
settings-desc-which-set-draws-the-emoji-024b = Which set draws the emoji in messages. System uses your device's own.
settings-row-smiley-style = Smiley style
settings-desc-how-3-look-when-you-08b2 = How :) ;) <3 look when you type them. This changes your Twitch account, so everyone sees your pick.
settings-desc-twitch-keeps-this-on-your-6200 = Twitch keeps this on your account, the same choice its Prime and Turbo settings make, so twitch.tv and other apps show it too.
settings-desc-emotes-from-a-chatters-own-4886 = Emotes from a chatter's own 7TV personal set. Off shows the text they typed instead.
settings-row-emote-words = Emote words
settings-desc-shows-the-word-that-was-aa27 = Shows the word that was typed with each emote, so a message made mostly of emotes still reads as a sentence.
settings-desc-under-puts-the-word-in-643a = Under puts the word in small print beneath the emote, After follows the emote with it, and Chips pairs a small emote with the word in a pill. Word size makes the word smaller or larger than its look's own size; the preview shows it as you drag. Sentences only leaves messages that are nothing but emotes as they are.
settings-desc-play-animated-emotes-or-show-9503 = Play animated emotes, or show only their first frame. Never is the lightest on the GPU in a fast chat.
settings-desc-play-animated-emotes-always-only-1e68 = Play animated emotes always, only while you hover a message, or never (first frame). Never is the lightest on the GPU in a fast chat.
settings-desc-gifs-also-follow-animation-never-046b = GIFs also follow Animation: Never shows the chip instead.
settings-desc-gifs-also-follow-animation-never-d4e5 = GIFs also follow Animation: Never shows the chip, On hover plays them while you hover the message.
settings-desc-scales-emotes-in-chat-relative-b5cc = Scales emotes in chat relative to the text, with 1.00x being the default size.
settings-row-hover-size = Hover size
settings-desc-off-while-compact-is-on-025c = Off while Compact is on, since that replaces the hover card with just the emote name.
settings-desc-how-large-an-emote-grows-b032 = How large an emote grows when you hover it, in chat and in the emote menu.
settings-desc-hover-the-sample-below-to-e9a5 = Hover the sample below to try the chosen size. The size of emotes in the message still follows Size above. Compact shows just the emote name on hover instead of the card and its "Right-click to copy" hint.
settings-desc-space-on-each-side-of-2780 = Space on each side of an emote; go negative to let neighboring emotes overlap.
settings-row-notices = Notices
settings-row-7tv-notices = 7TV notices
settings-desc-shows-a-chat-notice-when-388b = Shows a chat notice when a mod adds, removes, or renames a 7TV emote in the channel.
settings-desc-the-new-emote-is-usable-f352 = The new emote is usable right away either way.
settings-section-emote-effects = Emote Effects
settings-desc-emotes-that-change-the-emote-6b61 = Emotes that change the emote beside them, and Twitch's giant power-up emotes.
settings-row-effects = Effects
settings-row-ffz-effects = FFZ effects
settings-desc-applies-frankerfacez-modifiers-wide-flips-f76f = Applies FrankerFaceZ modifiers (wide, flips, rainbow, shake) to the emote before them, the way FFZ does.
settings-desc-off-shows-modifier-emotes-as-573b = Off shows modifier emotes as plain overlay emotes.
settings-row-modifiers = Modifiers
settings-row-betterttv-modifiers = BetterTTV modifiers
settings-desc-applies-betterttv-modifiers-w-wide-0230 = Applies BetterTTV modifiers (w! wide, h! and v! flips, c! cursed, p! party, s! shake) to the emote after them, the way BetterTTV does.
settings-desc-off-shows-the-modifiers-as-ca1e = Off shows the modifiers as plain emotes.
settings-desc-draws-the-last-emote-of-459d = Draws the last emote of a "Gigantify an Emote" power-up message at 4x below the message, like Twitch does.
settings-desc-off-shows-the-emote-inline-ed61 = Off shows the emote inline at its normal size. Position puts it under the message on the left, centered or on the right, or keeps it in the text at its normal size.
settings-row-duplicate-sends = Duplicate sends
settings-desc-lets-you-send-the-same-be30 = Lets you send the same message twice in a row by adding an invisible character, so Twitch does not reject the second send.
settings-desc-twitch-normally-blocks-identical-messages-e7d3 = Twitch normally blocks identical messages sent back to back. Handy for repeating an emote.
settings-row-ctrl-enter = Ctrl+Enter
settings-desc-sends-the-message-and-keeps-2afa = Sends the message and keeps the text in the box, so you can send it again straight away.
settings-desc-plain-enter-still-sends-and-d1b6 = Plain Enter still sends and clears the box as normal.
settings-row-spellcheck = Spellcheck
settings-desc-underlines-misspelled-words-as-you-1143 = Underlines misspelled words as you type and offers corrections when you tap one.
settings-desc-underlines-misspelled-words-as-you-d930 = Underlines misspelled words as you type and offers corrections when you right-click one. Emotes, chatters, commands and links are left alone.
settings-desc-dictionary-holds-the-words-you-2518 = Dictionary holds the words you have taught it, added when you pick Add to dictionary on a word in chat. Remove one here after a mis-click.
settings-row-chat-modes = Chat modes
settings-desc-shows-when-a-channel-limits-59c0 = Shows when a channel limits who can chat, like emote-only or slow mode.
settings-desc-tells-you-when-a-channels-be70 = Tells you when a channel's chat limits stop you from chatting, like followers-only, subscriber-only or slow mode.
settings-desc-while-a-mode-stops-you-07cb = While a mode stops you from chatting, the message box names it in place of Send a message and says what to do, like Follow to chat or You can chat in 4 minutes. A mode that spares you, say as a moderator or a long-time follower, shows nothing. The chat menu lists every mode that is on. During slow mode the send button counts down until you can send again. Shown for Twitch and Kick.
settings-desc-when-it-limits-you-names-360c = When it limits you names the mode in place of Send a message only while it stops you from chatting, and says what to do, like Follow to chat or You can chat in 4 minutes. A mode that spares you, say as a moderator or a long-time follower, shows nothing. Always keeps one small chip at the end of the message box whenever a mode is on; hover or tap it for every mode. During slow mode the send button counts down until you can send again. Shown for Twitch and Kick.
settings-row-hide-placeholder = Hide placeholder
settings-desc-leaves-the-message-box-empty-28f7 = Leaves the message box empty instead of prompting you to send a message. Notices you can act on, like read-only or subscriber-only mode, still show.
settings-row-match-chat-font-size = Match chat font size
settings-desc-scales-the-message-box-text-68f7 = Scales the message box text to match your chat font size instead of staying at 14px.
settings-row-emote-preview-in-message-box = Emote preview in message box
settings-desc-shows-recognized-emotes-in-a-d878 = Shows recognized emotes in a compact strip above the message box as you type so you can confirm they matched before sending.
settings-row-hide-emote-button = Hide emote button
settings-desc-removes-the-emote-button-from-310e = Removes the emote button from inside the message box, and with it the emote picker. Emote suggestions still show above the box.
settings-desc-removes-the-emote-button-from-cf89 = Removes the emote button from inside the message box, and with it the menu of emotes, GIFs and commands. Tab completion, : search and typing / still work.
settings-desc-the-emote-button-opens-one-e932 = The emote button opens one menu for everything that goes into a message: Emotes, GIFs where the channel allows them, and Commands, a browsable list of every command you can run here with examples you can click into the box. It wears the emote chat is using most right now, and hovering it shows the GIF and command cards behind it.
settings-row-inbox-button = Inbox button
settings-desc-which-end-of-the-message-682d = Which end of the message bar the inbox sits at. Right swaps it with the chat menu, for a right thumb.
settings-row-wallet-balance = Wallet balance
settings-desc-always-shows-your-balance-beside-f9a5 = Always shows your balance beside the wallet button in the message box. Hidden keeps just the icon, and the wallet shows your balance when you open it.
settings-desc-always-shows-your-channel-points-d7ec = Always shows your channel points and bits beside the wallet button next to the message box. Hidden removes the button, which still comes back whenever a bonus chest is waiting.
settings-desc-the-wallet-holds-what-you-e353 = The wallet holds what you can spend in a channel: its channel points rewards, and bits where the channel takes cheers.
settings-desc-the-wallet-holds-what-you-cf92 = The wallet holds what you can spend in a channel: its channel points rewards, and bits where the channel takes cheers. Hover the button for your exact balances.
settings-row-emotes = Emotes
settings-desc-suggest-matching-emotes-as-you-1a0e = Suggest matching emotes as you type.
settings-desc-press-tab-to-complete-the-79ca = Press Tab to complete the emote you are typing, in a carousel or a list.
settings-desc-opacity-is-how-bright-the-75be = Opacity is how bright the row tint appears, in Standard and Full fill styles. 20% matches the original look.
settings-desc-hover-expand-compact-only-opens-546f = Hover expand (Compact only) opens the sidebar fully while your cursor is over it, and folds it back when you leave.
settings-desc-ban-on-a-user-card-585a = Ban on a user card waits for a second tap, so a slip never bans anyone. Swipe already asks for a hold.
settings-desc-the-buttons-on-a-user-03e2 = The buttons on a user card in channels you moderate. Ban, and Warn when your sign-in allows it, always follow the lengths.
settings-desc-ban-waits-for-a-second-79ca = Ban waits for a second press, so a slip never bans anyone. Covers the user card, the hover buttons, the line buttons and the B key; dragging the slider to Ban is already deliberate.
settings-row-gift-sub-preview = Gift sub preview
settings-desc-development-builds-only-shows-the-4c73 = Development builds only. Shows the gift sub row using a real one from your Twitch feed when there is one.
settings-row-reward-preview = Reward preview
settings-desc-development-builds-only-shows-the-f11c = Development builds only. Shows the newest real badge or drop reward from your Twitch feed.
settings-row-target-latency = Target latency
settings-desc-what-discover-and-kick-browse-350f = What Discover and Kick browse show you.
settings-desc-where-streamnook-looks-for-plugins-a4c1 = Where StreamNook looks for plugins to install. Add only community sources you trust, because StreamNook does not review or host what they list.
settings-desc-how-wide-the-overlay-is-0df7 = How wide the overlay is; long messages wrap sooner in a narrow one.
settings-desc-transparent-lets-your-scene-show-2a16 = Transparent lets your scene show through. Solid draws a panel behind the chat.
settings-desc-behind-badges-in-each-badges-b8c1 = Behind badges, in each badge's own shape.
settings-desc-how-far-the-shadow-spreads-e213 = How far the shadow spreads. 0 turns it off.
settings-desc-how-big-gifs-draw-on-9256 = How big GIFs draw on your overlay.
settings-desc-how-tall-uploaded-pictures-draw-f733 = How tall uploaded pictures draw on your overlay.
settings-desc-badges-the-platform-sends-subscriber-8ffe = Badges the platform sends: subscriber, moderator, VIP, and the rest.
settings-desc-colored-and-animated-username-gradients-52f4 = Colored and animated username gradients.
settings-desc-a-members-animated-wash-behind-47b2 = A member's animated wash behind their own messages.
settings-desc-separate-from-event-styles-and-20b6 = Separate from event styles and your overlay's background.
settings-desc-a-faint-tint-inside-the-65ae = A faint tint inside the outline.
settings-desc-plays-on-the-border-when-56f4 = Plays on the border when the message lands.
settings-desc-keep-the-animation-going-while-61fd = Keep the animation going while the message is on screen.
settings-desc-show-a-bits-cheer-inline-e185 = Show a bits cheer inline like a normal message, or as an event card like subs and raids.
settings-desc-show-when-an-emote-is-36e8 = Show when an emote is added to, removed from or renamed in your 7TV set.
settings-desc-each-change-shows-who-made-e8f4 = Each change shows who made it and the emote, styled like your other events.
settings-desc-a-subtle-tint-a-thin-5828 = A subtle tint, a thin platform-colored ring, or the StreamNook gradient wash.
settings-desc-every-style-shows-the-senders-844f = Every style shows the sender's badges and paint name.
settings-desc-a-nearly-transparent-tint-inside-a614 = A nearly transparent tint inside the ring, matched to the outline's color.
settings-desc-plays-on-the-ring-when-dd8d = Plays on the ring when the event lands.
settings-desc-keep-the-animation-going-while-b606 = Keep the animation going while the event is on screen.
settings-desc-custom-event-text-your-own-e60a = Custom event text: your own wording for each event, with tokens for the details.
settings-desc-leave-one-blank-to-keep-9c99 = Leave one blank to keep what the platform sends. Click a token to drop it in at the cursor, or open the full list to see everything you can reference.
settings-desc-which-events-show-set-per-b928 = Which events show, set per platform. Each platform filters on its own.
settings-desc-turn-a-type-off-and-5359 = Turn a type off and that platform's version of it never reaches the overlay. The other platforms are untouched.
settings-desc-add-sources-and-this-narrows-2a3d = Add sources and this narrows to just those platforms. Turning a type off hides only that platform's version of it.
settings-desc-full-dimmed-row-background-plus-1dd7 = Full dimmed row background plus colored left border.
settings-desc-even-out-loud-and-quiet-2f4f = Even out loud and quiet moments and push the stream a little louder than the source, without the harsh clipping you get from raising volume past 100%.
settings-desc-the-song-command-and-the-6cdb = The /song command and the player's music button listen to a few seconds of the stream and name the track.
settings-desc-away-reply-974b = Away reply
settings-desc-answers-people-who-mention-you-e72d = Answers people who mention you while you're away on this device
settings-desc-when-someone-mentions-you-or-31f4 = When someone mentions you or replies to you in any chat you have open while you're away: reply
settings-desc-welcome-first-timers-9e36 = Welcome first-timers
settings-desc-says-hello-to-someones-first-f397 = Says hello to someone's first message in your chat while you're live
settings-desc-when-someone-chats-for-the-f9aa = When someone chats for the first time in your channel while you're live: reply
settings-desc-raid-thanks-969a = Raid thanks
settings-desc-thanks-a-raider-and-welcomes-0de3 = Thanks a raider and welcomes their viewers
settings-desc-on-a-raid-in-your-f97c = On a raid in your channel: send a message
settings-desc-sub-and-gift-thanks-4c97 = Sub and gift thanks
settings-desc-thanks-new-subs-resubs-and-98a0 = Thanks new subs, resubs and gifted subs
settings-desc-on-a-new-sub-a-0103 = On a new sub, a resub, a gifted sub or a batch of gifted subs in your channel: send a message
settings-desc-badge-news-174f = Badge news
settings-desc-posts-each-new-twitch-badge-700f = Posts each new Twitch badge in your chat while you're live
settings-desc-when-a-new-twitch-badge-6bad = When a new Twitch badge is announced or can be earned in your channel while you're live: send a message
settings-desc-friend-goes-live-77a1 = Friend goes live
settings-desc-shows-you-a-card-when-676e = Shows you a card when a channel you pick goes live. Your go-live alerts still show as before
settings-desc-when-a-channel-you-pick-ea07 = When a channel you pick goes live: notify you
settings-row-subscribe-gift = Subscribe / Gift
settings-row-create-clip = Create Clip
settings-row-share = Share
settings-row-clips-vods = Clips & VODs
settings-row-add-to-multinook = Add to MultiNook
settings-row-refresh = Refresh
settings-row-close-stream = Close Stream
theme-cat-signature = Signature
theme-cat-signature-desc = The StreamNook originals
theme-cat-universal = Universal
theme-cat-universal-desc = The Big Three - most popular everywhere
theme-cat-modern = Modern & Soothing
theme-cat-modern-desc = Atmospheric and moody
theme-cat-classic = Classics
theme-cat-classic-desc = Strict and functional
theme-cat-cozy = Cozy & Pastel
theme-cat-cozy-desc = Soft aesthetic vibes
theme-desc-winters-glass = Cool, frosted glass with icy blue accents. The original StreamNook look, shaped by Winters.
theme-desc-antidepressants-tactical = Military aesthetic with olive greens, tan, and warm browns. Stark and grounding. A nod to Antidepressant.
theme-desc-prince0fdubai-oled = Pure black for OLED screens, with an accent color you choose. A nod to prince0fdubai.
theme-desc-prism = Ivory on near-black, colorless on purpose. Refracted light reaches the glass in places: a defocused wash in a dialog corner, an icy edge on focus, a cyan-to-amber sliver under the cursor.
theme-desc-nookmas = A monospace Christmas Eve night of falling snow, evergreen pines, a lit cabin, presents, and holly-red and snow-white accents with December cursors.
theme-desc-dracula = High contrast, vampiric theme with neon pink, green, and purple accents.
theme-desc-nord = Arctic, cool, and professional with icy blue and frost-colored accents.
theme-desc-gruvbox = Retro, earthy, and warm with browns, greens, and mustard yellows.
theme-desc-material-theme = Google's Material Design with vibrant teal, purple, and amber accents.
theme-desc-ayu-dark = Sublime, minimalist theme with perfect contrast and warm orange accents.
theme-desc-night-owl = Fine-tuned for those who code late into the night with blue accents.
theme-desc-synthwave84 = Neon-soaked cyberpunk vibes with hot pink, electric blue, and neon green.
theme-desc-rose-pine = Classy, organic, and soft with pine, foam, gold, and rose colors.
theme-desc-tokyo-night = Cyberpunk, neon city vibes with deep blues and bright neon accents.
theme-desc-kanagawa = Feudal Japan aesthetic inspired by "The Great Wave" painting.
theme-desc-github-dark = Clean, professional dark theme inspired by GitHub's interface.
theme-desc-solarized-dark = Mathematical precision with a unique teal background and low contrast.
theme-desc-monokai = The iconic code aesthetic with vibrant yellow, pink, and green.
theme-desc-one-dark = The balanced, corporate-safe theme from Atom that works everywhere.
theme-desc-solarized-sand = Warm sandy desert aesthetic inspired by Solarized with beige and tan tones.
theme-desc-catppuccin-mocha = Soft, warm, and whimsical with pastel accents like flamingo and lavender.
theme-desc-catppuccin-latte = Soft, creamy light theme with layered surfaces and gentle, low-glare contrast.
theme-desc-everforest = Nature-inspired with mossy greens, sage, and calming earth tones.
settings-compact-preset-1080x608 = 1080p Second Monitor
settings-compact-preset-1920x1080 = 4K Monitor Compact
settings-compact-preset-1280x720 = 1440p Monitor Compact
settings-compact-preset-1366x768 = Laptop HD
settings-compact-preset-960x540 = Small Compact
settings-compact-preset-854x480 = Mini
settings-player-controls-hint = Every player control lives on the player itself. These are the background preferences.
settings-theme-create = Create Theme
settings-section-glassiness = Glassiness
settings-theme-solid = Solid
settings-theme-frosted-glass = Frosted glass
settings-theme-glassiness-desc = How see-through and frosted every surface is, for every theme. 100% is the signature glass; 0% removes all transparency and blur for a completely flat, solid look.
settings-row-blur-behind-glass = Blur behind glass
settings-row-blur-behind-glass-desc = Frosts whatever shows through your glass. Turn it off if the app feels slow.
settings-section-font = Font
settings-theme-your-themes = Your Themes
settings-theme-your-creations = Your own creations
settings-theme-oled-glow-desc = The glow color on pure black
settings-theme-custom-tip = Create a custom theme to match your setup exactly.
home-last-live = Last live { $ago }
home-offline = Offline
time-just-now = just now
time-minutes-ago = { $count }m ago
time-hours-ago = { $count }h ago
time-yesterday = yesterday
time-days-ago = { $count }d ago
time-months-ago = { $count }mo ago
time-years-ago = { $count }y ago
platform-all = All platforms
platform-live-count = { $count } live
platform-followed-live = { $count } followed live
platform-sign-in-again = sign in again
platform-not-connected = not connected
platform-connect = Connect
platform-watching-on = Watching on { $provider }
settings-opt-light-300 = Light (300)
settings-opt-normal-400 = Normal (400)
settings-opt-medium-500 = Medium (500)
settings-opt-semi-bold-600 = Semi-Bold (600)
settings-opt-bold-700 = Bold (700)
automations-tag-live = Live
automations-tag-test = Test
automations-where-mobile = Rules run while StreamNook is open on this phone.
automations-where-mac-menu-bar = Rules keep running from the menu bar.
automations-where-tray = Rules keep running from the tray.
automations-where-open = Rules run while StreamNook is open.
automations-multi-device-note = On more than one device, the first to see something answers.
automations-limits-title = Limits and this device
automations-limits-spm = { $count } messages a minute
automations-limits-whispers = { $count } whispers a day
automations-limits-other-channels = other channels too
automations-limits-own-channels = your channels only
automations-limits-notes-on = chat notes on
automations-limits-notes-off = chat notes off
automations-outage = Can't reach StreamNook right now; rules wait.
automations-busy = StreamNook is busy; rules wait a moment.
automations-run-opt-off = Off
automations-run-opt-test = Test
automations-run-opt-on = On
automations-run-off-title = Automations are off
automations-run-test-title = Automations are in Test
automations-run-on-title = Automations are on
automations-run-off-desc = Nothing runs. Your rules keep their switches for when you turn this on.
automations-run-test-desc = Rules write what they would do to Activity and send nothing.
automations-run-on-desc = Rules set to Live act for you. Rules in Test only write to Activity.
automations-kept-chats-one = Rules keep 1 chat open to listen in.
automations-kept-chats-many = Rules keep { $count } chats open to listen in.
automations-away = Away
automations-away-for = Away for { $span }
automations-away-desc = Rules marked "Only while you're away" answer for you. /afk and /back work too.
automations-im-back = I'm back
automations-away-message = Away message
automations-away-default = Back soon
automations-set-away = Set away
automations-new-reminder = New reminder
automations-what-your-rules-did = What your rules did
automations-reminder-edit = Edit in Reminders
automations-reminder-turn-back-on = Turn back on
automations-reminder-turn-back-on-help = Posts as a reminder again
automations-reminder-make-rule = Make it a rule
automations-reminder-make-rule-help = A new rule in Test; this reminder turns off
automations-reminder-now-a-rule = Now a rule
automations-reminder-not-posted = Not posted yet
automations-reminder-last-posted = Last posted { $ago }
automations-reminder-open-rule = Open rule
automations-reminders-empty = No reminders yet. Add one with New reminder, or type /remind in chat.
automations-rule-move-up = Move up
automations-rule-move-down = Move down
automations-rule-duplicate = Duplicate
automations-rule-delete = Delete
automations-rule-keep = Keep
automations-rule-untitled = Untitled rule
automations-rule-newer-version = Made by a newer StreamNook. Update to edit it.
automations-rules-loading = Loading your rules
automations-rules-empty = No rules yet. Start from a template, or make your own with New rule.
automations-rules-signin = Sign in with Twitch to make rules.
automations-templates = Templates
automations-new-rule = New rule
automations-templates-loading = Loading templates
automations-adding = Adding
automations-add = Add
automations-templates-note = Templates start in Test, so you can see what they would do first.
automations-activity-reminder-tag = Reminder
automations-activity-empty-all = Nothing yet. When a rule acts, or would act in Test, it shows here.
automations-activity-empty-acted = No rule has acted yet.
automations-activity-empty-test = No Test results yet.
automations-activity-empty-skipped = Nothing was skipped.
automations-activity-today = Today
automations-activity-earlier = Earlier
automations-activity-show-all = Show all activity
automations-activity-show-older = Show older
automations-activity-clear-all = Clear all activity
automations-activity-keep-it = Keep it
automations-activity-clear = Clear
automations-activity-filter-all = All
automations-activity-filter-acted = Acted
automations-activity-filter-test = Test
automations-activity-filter-skipped = Skipped
automations-tab-activity = Activity
automations-tab-try = Try a message
automations-activity-show = Show
automations-time-just-now = just now
automations-time-min-ago = { $count } min ago
automations-time-h-ago = { $count } h ago
automations-time-yesterday = yesterday
automations-time-days-ago = { $count } days ago
automations-span-under-min = less than a minute
automations-span-one-min = 1 minute
automations-span-mins = { $count } minutes
automations-span-one-hour = 1 hour
automations-span-hours = { $count } hours
automations-not-acted-yet = Hasn't acted yet
automations-acted-once = Acted once, last { $ago }
automations-acted-many = Acted { $count } times, last { $ago }
settings-desc-removes-ads-before-the-video-b51e = Removes ads before the video plays, so streams run a few seconds behind live.
home-offline-chat = Chat
home-offline-vod = VOD
home-offline-vod-tip = Watch the latest broadcast
home-offline-profile = Profile
home-offline-chat-aria = Open { $user }'s chat
home-offline-chat-streak-aria = Open { $user }'s chat, { $count }-stream watch streak
home-offline-vod-aria = Watch { $user }'s latest broadcast
home-offline-profile-aria = View { $user }'s profile
viewers-count =
    { $count ->
        [one] { $count } viewer
       *[other] { $count } viewers
    }
viewers-live-aria =
    { $count ->
        [one] Live, { $count } viewer
       *[other] Live, { $count } viewers
    }
viewers-watching-now = Watching now
viewers-together = { $total } watching together
viewers-together-here = { $total } watching together ({ $here } here)
chat-viewers-back = Back to chat
chat-viewers-see-who = See who is watching
chat-viewers-see-who-detail = { $detail } · See who is watching
chat-viewers-list = Viewers list
chat-viewers-list-detail = Viewers list ({ $detail })
chat-toast-signin-send = Sign in to Twitch to send messages in chat.
chat-toast-profile-loading = Not sent: your Twitch profile is still loading.
chat-signin-twitch-to-chat = Sign in to Twitch to chat
chat-reply-placeholder = Reply to @{ $user } in #{ $channel }...
chat-reply-to = Reply to { $name }
chat-reply-replying-to = Replying to
chat-reply-on = on
chat-reply-cancel = Cancel reply
chat-reply-you = You
chat-reply-removed = Message removed
chat-reply-open = Show the message from { $name }
chat-reply-view-conversation = View conversation
chat-thread-heading = Conversation
chat-thread-count = { $count ->
        [one] { $count } message
       *[other] { $count } messages
    }
chat-thread-title = Conversation · { $count ->
        [one] { $count } message
       *[other] { $count } messages
    }
chat-thread-reply = Reply
chat-thread-close = Close conversation
chat-thread-jump = { $name }: { $text }. Shows this message in chat
chat-thread-left-chat-tag = no longer in chat
chat-thread-left-chat = This message is no longer in chat
chat-thread-earlier-message = Earlier message
chat-hint-message-short = Message
chat-hint-slash = Type / for commands
chat-hint-slash-short = Type /
chat-hint-gif = Search a GIF
chat-hint-gif-short = Find a GIF
chat-dock-pin = Pin message
chat-dock-unpin = Unpin message
chat-dock-pinned = Pinned message
chat-dock-unpinned = Unpinned message
chat-dock-pin-failed = Couldn't pin that message
chat-dock-unpin-failed = Couldn't unpin that message
chat-dock-translate = Translate message
chat-dock-show-original = Show original
chat-dock-show-translation = Show translation
chat-dock-copy-to-box = Copy to chatbox
chat-dock-copy-to-box-tip = Copy to chatbox (keeps clipboard)
chat-dock-copy = Copy to clipboard
chat-dock-copied = Copied message to clipboard
chat-dock-copy-failed = Could not access clipboard
chat-dock-reply = Reply
chat-dock-reply-hint = or right-click the message
chat-mod-ban = Ban { $name }
chat-mod-ban-tip = Ban { $name }. Shift-click to add a reason.
chat-mod-ban-confirm = Press again to ban { $name }
chat-mod-alt-reason = Alt-click to pick a reason.
chat-mod-delete = Delete this message
chat-mod-timeout-for = Time out for { $length }
chat-mod-timeout-user = Time out { $name } for { $length }
chat-mod-timeout-tip = Time out { $name } for { $length }. Shift-click to add a reason.
chat-mod-close-lengths = Close lengths
chat-mod-other-lengths = Other timeout lengths
chat-not-sent = Not sent: { $why }
chat-why-profile-loading = your Twitch profile is still loading
chat-why-signin-send = sign in to Twitch to send messages
chat-why-not-connected = chat is not connected
chat-why-refused = the room refused it
chat-retry = Retry
chat-discard = Discard
palette-chatter-seen = @{ $user } · seen in current chat
browse-categories-retry = Could not load more categories · Tap to retry
browse-categories-capped = Showing top { $count } categories · Use search to find more
ad-free-note-turbo = A Turbo subscription or a sub to the channel is already ad-free through Twitch itself, and gives you the highest quality tiers. Those streams skip the relay.
ad-free-note-latency = Expect to be a few seconds behind live while this is on. The ads are taken out through a public relay before the video reaches you, so Low Latency stays off.
settings-section-good-to-know = Good to know
settings-row-stream-bar-latency-pill = Stream-bar latency pill
settings-row-stream-bar-latency-pill-desc = Shows live latency beside the LIVE button on the player bar with health state and click-to-jump-live. Live delay, latency readout, stream bar stats.
settings-desc-shows-live-latency-right-next-384d = Shows live latency right next to the LIVE button on the player bar. Click to jump live, or Shift+click / right-click to toggle stats.
emote-prefetch-scan = Scan follows
emote-prefetch-scanning = Scanning your follows…
emote-prefetch-channels-progress = { $done } / { $total } channels
emote-prefetch-emotes-found =
    { $count ->
        [one] { $count } emote found
       *[other] { $count } emotes found
    }
emote-prefetch-all-cached = All { $emotes } emotes across { $channels } channels are already cached.
emote-prefetch-plan =
    { $count ->
        [one] { $count } emote to download (~{ $size }) across { $channels } channels. { $cached } already cached.
       *[other] { $count } emotes to download (~{ $size }) across { $channels } channels. { $cached } already cached.
    }
emote-prefetch-download =
    { $count ->
        [one] Download { $count } emote
       *[other] Download { $count } emotes
    }
emote-prefetch-rescan = Rescan
emote-prefetch-downloading = Downloading emotes…
emote-prefetch-stop = Stop
emote-prefetch-failed = { $count } failed
emote-prefetch-finished-errors = Finished with errors.
emote-prefetch-complete = Prefetch complete.
emote-prefetch-stopped = Stopped.
emote-prefetch-result-downloaded =
    { $count ->
        [one] Downloaded { $count } emote
       *[other] Downloaded { $count } emotes
    }
emote-prefetch-result-cached = { $count } already cached
emote-prefetch-scan-again = Scan again

# Twitch Legendary Emotes. Tier words are Twitch's rarity names. "Emote Chest" is
# Twitch's name for the box legendary emotes come from: never shorten it to
# "chest" (Channel Points has bonus chests of its own).
legendary-tier-uncommon = Uncommon
legendary-tier-rare = Rare
legendary-tier-epic = Epic
legendary-tier-divine = Divine
# Chat card when a chatter shares what they pulled. $name is the chatter.
chat-legendary-share = { $name } opened an Emote Chest
# Emote menu section titles.
emote-picker-section-legendary = Legendary Emotes
emote-picker-section-global = Global Emotes
emote-picker-section-bits = Bits Emotes
emote-picker-section-follower = Follower Emotes
emote-picker-section-channel-points = Channel Points Emotes
# A channel's sub emotes while its name is still loading. $id is the channel's number.
emote-picker-section-channel = Channel { $id }
# The viewer's own 7TV emotes.
emote-picker-section-personal = Personal
# Third-party emotes grouped by how wide the image is.
emote-picker-section-standard = Standard
emote-picker-section-wide = Wide
emote-picker-section-ultra-wide = Ultra Wide
emote-picker-section-most-used = Most used
emote-picker-section-recent = Recently used
emote-search-placeholder = Search emotes…
emote-search-placeholder-gifs = Search GIFs…
emote-list-hint-move = move
emote-list-hint-insert = insert
emote-list-hint-close = close
# Emote hover and click cards: what kind of emote it is.
emote-kind-sub = Sub emote
emote-kind-follower = Follower emote
emote-kind-bits = Bits emote
emote-kind-channel-points = Channel Points emote
emote-kind-hype-train = Hype Train emote
emote-kind-prime = Prime emote
emote-kind-turbo = Turbo emote
emote-kind-global = Global emote
emote-kind-reward = Reward emote
emote-kind-legendary = Legendary emote
# $tier is a tier word (legendary-tier-*).
emote-kind-legendary-tier = Legendary emote · { $tier }
emote-kind-personal = Personal emote
emote-kind-channel = Channel emote
# The same kinds with the site the emote comes from. $provider is Twitch, 7TV,
# BetterTTV or FrankerFaceZ.
emote-card-kind-sub = { $provider } sub emote
emote-card-kind-follower = { $provider } follower emote
emote-card-kind-bits = { $provider } Bits emote
emote-card-kind-channel-points = { $provider } Channel Points emote
emote-card-kind-hype-train = { $provider } Hype Train emote
emote-card-kind-prime = { $provider } Prime emote
emote-card-kind-turbo = { $provider } Turbo emote
emote-card-kind-global = { $provider } global emote
emote-card-kind-reward = { $provider } reward emote
emote-card-kind-legendary = { $provider } Legendary emote
emote-card-kind-legendary-tier = { $provider } Legendary emote · { $tier }
emote-card-kind-personal = { $provider } personal emote
emote-card-kind-channel = { $provider } channel emote
# The channel shows the emote under its own name. $name is the emote's real name,
# $kind the kind line above (emote-card-kind-*).
emote-card-alias-of = Alias of { $name } · { $kind }
# Button opening the emote's page. $site is 7TV, BetterTTV or FrankerFaceZ.
emote-card-open-on = Open on { $site }
# Where a creator's chip goes. $site is Twitch, 7TV, BetterTTV or FrankerFaceZ.
emote-card-profile = { $site } profile
emote-card-nobody-listed = { $site } doesn't list who made this one.
# Small labels over a creator's chip: who drew it, who uploaded it, its Twitch channel.
emote-card-role-artist = Art by
emote-card-role-uploader = Made by
emote-card-role-channel = From the channel
# The emote hover card's lines: who drew, owns or added it, and an alias's real name.
emote-hover-art-by = Art by { $name }
emote-hover-from = From { $name }
emote-hover-added-by = Added by { $name }
emote-hover-by = by { $name }
emote-hover-alias = Alias of { $name }
# Event switches in Chat settings and the overlay builder, one per kind of chat event.
chat-event-category-subscription = Subscriptions
chat-event-category-gift = Gifts
chat-event-category-raid = Raids
chat-event-category-cheer = Bits & Super Chats
chat-event-category-milestone = Milestones
chat-event-category-redemption = Channel points
chat-event-category-follow = Follows
chat-event-category-announcement = Announcements
chat-event-category-legendary = Emote Chests
# The cheer switch as each platform names it.
chat-event-category-twitch-cheer = Bits
chat-event-category-youtube-cheer = Super Chats
chat-event-category-tiktok-cheer = Coins

# Common words shared by every screen (buttons and short labels)
common-remove = Remove
common-try-again = Try again
common-retry = Retry
common-add = Add
common-dismiss = Dismiss
common-back = Back
common-delete = Delete
common-copy = Copy
common-copied = Copied
common-copy-link = Copy link
common-share = Share
common-connect = Connect
common-disconnect = Disconnect
common-clear = Clear
common-clear-all = Clear all
common-clear-search = Clear search
common-none = None
common-show = Show
common-hide = Hide
common-preview = Preview
common-undo = Undo
common-move-up = Move up
common-move-down = Move down
common-custom = Custom
common-default = Default
common-loading = Loading…
common-edit = Edit
common-search = Search
common-stop = Stop
common-reset = Reset
common-open = Open
common-change = Change
common-done = Done
common-apply = Apply
common-confirm = Confirm
common-turn-on = Turn on
common-turn-off = Turn off
common-on = On
common-off = Off
common-next = Next
common-skip = Skip
common-more = More
common-learn-more = Learn more
common-settings = Settings
common-sign-in = Sign in
common-sign-out = Sign out
common-all = All
common-favorite = Favorite
common-unknown-error = Something went wrong
common-saved = Saved
common-archive = Archive
common-refresh = Refresh
common-watch = Watch
common-more-options = More options

# Root components: About, badges, changelog, channel points, chat clients
about-widget-title = About { $name }
about-widget-tagline = A modern streaming companion for Twitch, Kick, and YouTube.
about-widget-made-by = Made by <author>Winters</author> with <heart>♥</heart>
about-widget-thanks = Special thanks and love to
about-widget-streamdatabase-tip = StreamDatabase: badges, emotes and more for viewers
about-widget-built-with = Built With
about-widget-other-devices = Also on your other devices
about-widget-version = { $platform } · Version { $version }
about-widget-github-tip = View on GitHub
audio-boost-faders-title = Audio Boost
audio-boost-faders-reset = Reset to defaults
badge-detail-overlay-loading = Loading badge
badge-detail-overlay-badge-link = Badge link
badge-detail-overlay-kind = Twitch Chat Badge
badge-detail-overlay-back = Back to badges
badge-detail-overlay-available-now = Available Now
badge-detail-overlay-coming-soon = Coming Soon
badge-detail-overlay-view-image = View { $size }px image
badge-detail-overlay-how-to-earn = How to earn
badge-detail-overlay-participating = Participating channels
badge-detail-overlay-channel-count =
    { $count ->
        [one] { $count } channel
       *[other] { $count } channels
    }
badge-detail-overlay-see-live-subscribe = See which are live, then subscribe on one
badge-detail-overlay-see-live-watch = See which are live to watch
badge-detail-overlay-drops-event = Drops event
badge-detail-overlay-view-campaign = View the drops campaign
badge-detail-overlay-finding-category = Finding category…
badge-detail-overlay-all-tiers = All tiers
# { $when } is a date or a short time ago, for example "Oct 5, 2025"
badge-detail-overlay-added = Added { $when }
badge-detail-overlay-twitch-drops = Twitch Drops
badge-detail-overlay-technical = Technical details
badge-detail-overlay-id = ID
badge-detail-overlay-version = Version
badge-detail-overlay-title = Title
badge-detail-overlay-click-action = Click action
badge-detail-overlay-click-url = Click URL
badge-detail-overlay-loading-more = Loading additional badge info...
badge-spotlight-owned = You have this
badge-spotlight-holders =
    { $count ->
        [one] { $count } holder
       *[other] { $count } holders
    }
badge-spotlight-open-badges = Open in Badges
badge-spotlight-open-website = Open website
badges-overlay-sort-newest = Newest
badges-overlay-sort-oldest = Oldest
badges-overlay-sort-most-used = Most used
badges-overlay-sort-least-used = Least used
badges-overlay-sort-available = Available now
badges-overlay-sort-coming-soon = Coming soon
badges-overlay-7tv-badges-failed = Failed to load 7TV badges
badges-overlay-7tv-paints-failed = Failed to load 7TV paints
badges-overlay-chat-clients-failed = Failed to load chat-client badges
badges-overlay-load-failed = Failed to load badges. Please try again.
badges-overlay-refresh-failed = Failed to refresh badges. Please try again.
badges-overlay-none-available = No badges are available to collect right now.
badges-overlay-none-upcoming = No upcoming badges have been announced yet.
badges-overlay-none-found = No badges found
badges-overlay-tab-badges = Badges
badges-overlay-tab-paints = Paints
badges-overlay-tab-chat-clients = Chat Clients
badges-overlay-sort = Sort
badges-overlay-sort-badges = Sort badges
badges-overlay-checking = Checking Twitch for new badges
badges-overlay-checked-ago =
    { $count ->
        [one] Checked { $count } day ago. Check Twitch again
       *[other] Checked { $count } days ago. Check Twitch again
    }
badges-overlay-check = Check Twitch for new badges
badges-overlay-search-paints = Search paints
badges-overlay-search-badges = Search badges
badges-overlay-loading = Loading badges...
badges-overlay-loading-data = Loading badge data
badges-overlay-getting-new =
    { $count ->
        [one] Getting { $count } new badge
       *[other] Getting { $count } new badges
    }
badges-overlay-collected-tip = { $title } (Collected!)
badges-overlay-loading-7tv-badges = Loading 7TV badges...
badges-overlay-no-7tv-badges = No 7TV badges found
badges-overlay-sort-label = Sort:
badges-overlay-newest-first = Newest First
badges-overlay-oldest-first = Oldest First
badges-overlay-a-z = A-Z
badges-overlay-badge-count =
    { $count ->
        [one] { $count } badge
       *[other] { $count } badges
    }
badges-overlay-loading-7tv-paints = Loading 7TV paints...
badges-overlay-no-7tv-paints = No 7TV paints found
badges-overlay-most-used = Most Used
badges-overlay-least-used = Least Used
badges-overlay-filter-label = Filter:
badges-overlay-animated = Animated
badges-overlay-static = Static
badges-overlay-paint-count =
    { $count ->
        [one] { $count } paint
       *[other] { $count } paints
    }
badges-overlay-community-identity = Community Identity Badge
badges-overlay-community-identity-desc = A permanent rank by join order, with a tier label tied to it. Hover any badge in chat to reveal the rank. Visible only to other members.
badges-overlay-atmospheres = Atmospheres
badges-overlay-collected = Collected
badges-overlay-loading-atmospheres = Loading atmospheres...
badges-overlay-secret-tip = A secret. Keep using StreamNook to discover how to unlock it.
badges-overlay-hidden-challenge = Hidden challenge
badges-overlay-included-tip = Included with a StreamNook subscription.
badges-overlay-subscriber = Subscriber
# { $name } is the accolade's name, for example "Founder"
badges-overlay-accolade = { $name } accolade
badges-overlay-subscribe = Subscribe
badges-overlay-loading-bttv = Loading BetterTTV badges...
badges-overlay-no-bttv = No BetterTTV badges found
badges-overlay-title-users =
    { $count ->
        [one] { $title } · { $count } user
       *[other] { $title } · { $count } users
    }
badges-overlay-description = Description
badges-overlay-added = Added
badges-overlay-animated-badge = Animated Badge
badges-overlay-your-name = YourName
badges-overlay-usage = Usage
badges-overlay-worn-by =
    { $count ->
        [one] Worn by { $count } user
       *[other] Worn by { $count } users
    }
badges-overlay-tags = Tags
badges-overlay-acquire-free = Free for every StreamNook member
badges-overlay-acquire-contribution =
    { $count ->
        [one] Earned with { $count } point from bug reports and feature requests in the StreamNook Discord that shipped
       *[other] Earned with { $count } points from bug reports and feature requests in the StreamNook Discord that shipped
    }
badges-overlay-acquire-subscription = Awarded for an active monthly subscription
badges-overlay-acquire-donation = Awarded for a one-time donation
badges-overlay-how-to-acquire = How to acquire
badges-overlay-your-progress = Your progress
badges-overlay-unequip = Unequip
badges-overlay-equip = Equip
badges-overlay-support = Support StreamNook
badges-overlay-have-of-collected = <num>{ $have }</num> of { $total } collected
badges-overlay-have-of-owned = <num>{ $have }</num> of { $total } owned
broadcast-timeline-label = Broadcast timeline
broadcast-timeline-live = LIVE
broadcast-timeline-left-here = You left here · { $time }
changelog-overlay-load-failed = Failed to load release notes
changelog-overlay-stat-new = <num>{ $count }</num> new
changelog-overlay-stat-fixed =
    { $count ->
        [one] <num>{ $count }</num> fix
       *[other] <num>{ $count }</num> fixes
    }
changelog-overlay-stat-people = shaped by <num>{ $count }</num> of you
changelog-overlay-update-ready = StreamNook { $version } is ready
changelog-overlay-current-version = You're on { $version }
changelog-overlay-behind =
    { $count ->
        [one] at least { $count } release behind
       *[other] at least { $count } releases behind
    }
changelog-overlay-see-whats-in-it = See what's in it
changelog-overlay-starting = Starting…
changelog-overlay-install = Install
changelog-overlay-checking = Checking…
changelog-overlay-no-notes = No release notes available
changelog-overlay-full = Full changelog
changelog-overlay-up-to-date = Up to date
changelog-overlay-check = Check for updates
channel-about-reveal-back = Back to stream
channel-about-reveal-clips-vods = Clips & VODs
channel-about-reveal-about = About
channel-points-leaderboard-empty = No channel points data yet
channel-points-leaderboard-empty-hint = Watch streams to start earning points
channel-points-leaderboard-title = Channel Points Leaderboard
channel-points-leaderboard-refresh-all = Refresh every followed channel
channel-points-leaderboard-watch = Watch { $name }
# Short for "points" under a balance number
channel-points-leaderboard-pts = pts
channel-points-leaderboard-total-streamers = Total Streamers
channel-points-leaderboard-total-points = Total Points
channel-points-menu-mod-bw = Black & White
channel-points-menu-mod-bw-desc = Grayscale version
channel-points-menu-mod-hf = Flipped
channel-points-menu-mod-hf-desc = Horizontally mirrored
channel-points-menu-mod-sg = Sunglasses
channel-points-menu-mod-sg-desc = Wearing cool shades
channel-points-menu-mod-sq = Squashed
channel-points-menu-mod-sq-desc = Vertically squished
channel-points-menu-mod-tk = Thinking
channel-points-menu-mod-tk-desc = With thinking hand
channel-points-menu-mod-cv = Cursed
channel-points-menu-mod-cv-desc = Spooky distortion
channel-points-menu-load-failed = Failed to load rewards
# Label on a reward that disappeared from the channel's list
channel-points-menu-gone = Gone
channel-points-menu-gone-detail = This reward is no longer offered
channel-points-menu-emotes-failed = Failed to load emotes
channel-points-menu-redeem-failed = Redemption failed
channel-points-menu-pick-emote-modifier = Please select an emote and modifier
channel-points-menu-modify-failed = Failed to modify emote
channel-points-menu-pick-emote = Please select an emote
channel-points-menu-unlock-failed = Failed to unlock emote
channel-points-menu-default-name = Channel Points
channel-points-menu-empty = No rewards available
channel-points-menu-empty-hint = This channel hasn't set up any rewards yet
# { $name } is the channel's points name, for example "Channel Points"
channel-points-menu-refresh-balance = Refresh { $name } balance
channel-points-menu-click-refresh = Click to refresh
# Screen reader label: the points name, the balance, then the refresh action
channel-points-menu-balance-refresh = { $name }: { $balance }. Refresh
channel-points-menu-balance-unknown = unknown
channel-points-menu-find = Find a reward
channel-points-menu-loading = Loading rewards
channel-points-menu-no-match = No rewards match “{ $query }”
channel-points-menu-asks-message = Asks for a message
channel-points-menu-back = Back to rewards
channel-points-menu-rewards = Rewards
channel-points-menu-answer-placeholder = Type your answer...
channel-points-menu-message-placeholder = Type your message...
channel-points-menu-irreversible = Can't be undone
channel-points-menu-unlocked = 🎉 You unlocked an emote! 🎉
channel-points-menu-tap-dismiss = Tap to dismiss
channel-points-menu-select-emote = Select an Emote
channel-points-menu-choose-modification = Choose Modification
channel-points-menu-loading-emotes = Loading emotes...
channel-points-menu-no-emotes-modify = No emotes available to modify
channel-points-menu-mod-default-desc = Modified emote
channel-points-menu-selected = Selected: { $name }
channel-points-menu-unknown = Unknown
channel-points-menu-click-emote = Click an emote to select it
channel-points-menu-effect = Effect: { $name }
channel-points-menu-choose-effect = Choose a modification effect
channel-points-menu-unlocking = Unlocking...
channel-points-menu-choose-emote = Choose an Emote
channel-points-menu-no-emotes-unlock = No emotes available to unlock
channel-points-menu-unlock = Unlock
chat-clients-gallery-blurb-chatterino = Developers, contributors and supporters of the Chatterino desktop client.
chat-clients-gallery-blurb-homies = The Chatterino Homies fork: its developers, founders and supporters.
chat-clients-gallery-blurb-moltorino = Supporter tiers from the Moltorino fork of Chatterino.
chat-clients-gallery-blurb-limerino = A native Twitch chat app for iPhone.
chat-clients-gallery-blurb-jilchat = A Twitch chat app for iPhone, and a Chatterino fork.
chat-clients-gallery-blurb-bchat = Admins and supporters of the bChat stream chat overlay.
chat-clients-gallery-blurb-ffz = FrankerFaceZ developer, supporter and bot badges.
chat-clients-gallery-blurb-dankchat = Badges from the DankChat Android client.
chat-clients-gallery-blurb-chatsen = Patreon tiers from the Chatsen mobile client.
chat-clients-gallery-blurb-chatty = Chatty supporter colors, plus the FrankerFaceZ badges it re-hosts.
chat-clients-gallery-blurb-badgehq = Supporter, seasonal and community badges from BadgeHQ. Their public feed lists the badges you currently have equipped.
chat-clients-gallery-blurb-chatlee = Supporter and event badges from the Chatlee client. Their public feed lists the badge you currently have equipped.
chat-clients-gallery-yours = Yours
chat-clients-gallery-badge-count =
    { $count ->
        [one] { $count } badge
       *[other] { $count } badges
    }
# How many of this client's badges the signed-in person owns
chat-clients-gallery-owned-count = { $count } yours
chat-clients-gallery-open = Open { $name }
chat-clients-gallery-loading = Loading chat-client badges...
chat-clients-gallery-no-match = No chat-client badges match "{ $query }"
chat-clients-gallery-none = No chat-client badges found
chat-clients-gallery-intro = Badges other chat clients award their developers and supporters. When a holder chats, the badge shows beside their name in StreamNook.

# Settings: account identity, backup, cache, highlights, chat profiles
account-identity-editor-connected = 7TV connected for this account
account-identity-editor-login-failed = Could not open 7TV login
account-identity-editor-disconnected = 7TV disconnected
account-identity-editor-disconnect-failed = Could not disconnect 7TV
account-identity-editor-paint-failed = Could not change paint
account-identity-editor-badge-failed = Could not change badge
account-identity-editor-badges-save-failed = Could not save badges
account-identity-editor-editing = Editing identity · @{ $login }
account-identity-editor-connect-intro = Connect this account's 7TV to manage its paint and badge. A separate sign-in window opens. Sign in to Twitch as <name>@{ $login }</name> there; your main is not affected.
account-identity-editor-waiting = Waiting for sign-in…
account-identity-editor-connect = Connect 7TV
# A 7TV name paint (the colored or animated fill on a username)
account-identity-editor-paint = Paint
account-identity-editor-no-paints = No paints owned on this account.
account-identity-editor-badge = Badge
account-identity-editor-no-badges = No badges owned on this account.
account-identity-editor-other-badges = Other badges
account-identity-editor-other-badges-hint = Pick which appear next to this account's name in chat for other StreamNook users.
automations-settings-people-a-day = People a day
backup-settings-open-failed = Could not open the settings folder.
backup-settings-export-title = Export StreamNook settings
backup-settings-file-filter = StreamNook settings
backup-settings-exported = Settings exported.
backup-settings-export-failed = Export failed: { $error }
backup-settings-import-title = Import StreamNook settings
backup-settings-imported = Settings imported. Reloading...
backup-settings-import-failed = Import failed: { $error }
backup-settings-open-folder = Open folder
backup-settings-export = Export
backup-settings-import = Import
backup-settings-resolving = Resolving location...
badge-highlights-settings-broadcaster = Broadcaster
badge-highlights-settings-moderator = Moderator
badge-highlights-settings-any-subscriber = Any subscriber
badge-highlights-settings-twitch-staff = Twitch staff
badge-highlights-settings-twitch-admin = Twitch admin
badge-highlights-settings-partner = Partner
badge-highlights-settings-empty = No badge highlights yet.
badge-highlights-settings-add-custom-first = Add a custom badge
badge-highlights-settings-disable = Disable badge highlight
badge-highlights-settings-enable = Enable badge highlight
badge-highlights-settings-key-placeholder = moderator/1 or subscriber/*
badge-highlights-settings-color = Highlight color
badge-highlights-settings-delete = Delete badge highlight
badge-highlights-settings-keep-tinted = Keep tinted
badge-highlights-settings-add-custom = Add custom badge
built-in-highlights-settings-color = Highlight color
settings-opt-full-fill = Full fill
cache-settings-refresh-after =
    Refresh after: { $count ->
        [one] { $count } day
       *[other] { $count } days
    }
cache-settings-empty = empty
cache-settings-stats-failed = Failed to get cache statistics: { $error }
cache-settings-view-info = View cache info
cache-settings-open-failed = Failed to open cache folder: { $error }
cache-settings-open-folder = Open folder
cache-settings-cleared = Cache cleared successfully!
cache-settings-clear-failed = Failed to clear cache: { $error }
cache-settings-clear = Clear cache
cache-settings-currently-cached = Currently cached: <info>{ $info }</info>
channel-picker-choose = Choose a channel
channel-picker-search = Search channels
chat-burst-settings-speed-desc = One line every { $delay }. Add --delay <ms> to a command to change it for one run.
chat-burst-settings-ms-between = Milliseconds between lines
settings-section-chat-profiles = Chat Profiles
settings-section-chat-profiles-desc = Saved ways for chat to look and filter that you can switch between. Your normal chat settings stay as they are.
settings-row-chat-profiles = Chat profiles
settings-row-chat-profiles-desc = Pick one to use, or edit one. Anything you leave unset follows your normal chat settings.
settings-row-auto-switch-when-broadcasting = Auto-switch when broadcasting
settings-row-auto-switch-when-broadcasting-desc = Switches to a chat profile by itself while OBS, Streamlabs or Prism Live Studio is running, even with Streamer Mode off.
chat-profiles-settings-same-as-normal = Same as normal
chat-profiles-settings-mods-only = Mods only
chat-profiles-settings-subs-only = Subs only
chat-profiles-settings-ascii-only = ASCII only
chat-profiles-settings-saved-filter = Saved: { $name }
chat-profiles-settings-default-hint = Your normal chat settings, unchanged
chat-profiles-settings-new = New profile
chat-profiles-settings-builtin = Built-in
chat-profiles-settings-active-auto = Active (Auto)
chat-profiles-settings-active = Active
chat-profiles-settings-done-editing = Done editing
chat-profiles-settings-edit-profile = Edit profile
chat-profiles-settings-edit-named = Edit { $name }
chat-profiles-settings-duplicate-profile = Duplicate profile
chat-profiles-settings-duplicate-named = Duplicate { $name }
chat-profiles-settings-reset-to-defaults = Reset to defaults
chat-profiles-settings-reset-named = Reset { $name } to defaults
chat-profiles-settings-delete-profile = Delete profile
chat-profiles-settings-delete-named = Delete { $name }
chat-profiles-settings-name = Name
chat-profiles-settings-icon-accent = Icon & accent
chat-profiles-settings-icon-named = Icon { $icon }
chat-profiles-settings-default-accent = Default accent color
chat-profiles-settings-accent-named = Accent { $color }
chat-profiles-settings-text-size-aria = Profile text size
chat-profiles-settings-spacing-aria = Profile message spacing
# Follow the normal chat setting instead of this profile's own value
chat-profiles-settings-inherit = Inherit
chat-profiles-settings-inherit-px = Inherit ({ $px }px)
chat-profiles-settings-field-hype-train-bar = Hype Train bar
chat-profiles-settings-field-mod-notices = Mod action notices
chat-profiles-settings-field-mod-line-buttons = Mod line buttons
chat-profiles-settings-field-mute-highlight-sounds = Mute highlight sounds
chat-profiles-settings-conflict-both = Hide bots and Hide commands are on for every chat under Hidden Messages, so those messages stay hidden here too.
chat-profiles-settings-conflict-bots = Hide bots is on for every chat under Hidden Messages, so those messages stay hidden here too.
chat-profiles-settings-conflict-commands = Hide commands is on for every chat under Hidden Messages, so those messages stay hidden here too.
chat-profiles-settings-repeated-messages = Repeated messages
chat-profiles-settings-repeated-messages-aria = Profile repeated messages
# Group repeated messages into one line
chat-profiles-settings-collapse = Collapse
chat-profiles-settings-deleted-messages-aria = Profile deleted messages
chat-profiles-settings-animated-emotes = Animated emotes
chat-profiles-settings-animated-emotes-aria = Profile animated emotes
chat-profiles-settings-highlight-display = Highlight display
chat-profiles-settings-highlight-display-aria = Profile highlight display
chat-profiles-settings-emote-words-aria = Profile emote words
chat-profiles-settings-filter-preset = Filter preset
chat-profiles-settings-filter-preset-aria = Profile filter preset

# Core services: badge standing words, evolution, image uploads, membership, profile visibility, 7TV, updates
atmospheres-unlock-accolade = Earned with the { $name } accolade
atmospheres-unlock-hidden = Hidden challenge
atmospheres-unlock-subscriber = Subscriber reward
channel-lookup-failed = Couldn't look that { $platform } channel up. Please try again.
emote-credit-fallback-provider = Emote
emote-service-members-only = Members only
evolution-auto-swap-label = Auto swap
evolution-auto-swap-detail = When today's minutes are in, the next Pokémon takes a turn. The one you pick goes first each day.
evolution-save-failed = Couldn't save that. Try again in a moment.
evolution-closed-toast = Evolution hidden until the next Pokémon event
evolution-all-evolved = All evolved
evolution-needs = Needs { $name }
evolution-done-today = Done for today
evolution-evolving = Evolving
evolution-from = From { $name }
evolution-days-to-evolve =
    { $count ->
        [one] { $count } day to evolve
       *[other] { $count } days to evolve
    }
image-upload-service-filter-name = Images
image-upload-service-file-unreadable = That file could not be opened.
image-upload-service-consent-body = Images you upload go to { $host }, and anyone with the link can see them.
image-upload-service-consent-title = Send images to this host?
image-upload-service-consent-ok = Upload
image-upload-service-failed = Image upload failed.
image-upload-service-resend-failed = Sending it again failed.
image-upload-service-delete-failed = Deleting it failed.
image-upload-service-uploading = Uploading image to { $host }…
membership-status-label-gifted = Gifted
membership-status-label-past-due = Past due
membership-status-label-ending = Ending
membership-status-label-paid = Paid
membership-status-label-boost = Boost
membership-status-gifted-ends = Gifted membership · ends { $date }
membership-status-boost-runs-until = Your free month for boosting runs until { $date }, then your gifted months begin.
membership-status-boost-runs-first = Your free month for boosting runs first, then your gifted months begin.
membership-status-gifted-permanent = Gifted membership · permanent
membership-status-gifted-starts-ends = Gifted membership · starts { $start }, ends { $end }
membership-status-billing-paused-resumes = Your billing is paused and resumes on its own on { $date }.
membership-status-billing-paused = Your billing is paused for the gift.
membership-status-billing-paypal = Your PayPal billing continues as usual.
membership-status-billing-card = Your card billing continues as usual.
membership-status-billing-cancel = Your paid membership is set to cancel, so nothing will be charged.
membership-status-billing-none-permanent = No billing set up, nothing is ever charged.
membership-status-billing-none-ends = No billing set up, it simply ends then.
membership-status-paid-past-due = Paid membership · last payment did not go through
membership-status-paid-past-due-detail = Update your payment method to keep it.
membership-status-paid-ends = Paid membership · ends { $date }
membership-status-paid-ending = Paid membership · ending
membership-status-paid-ending-detail = Nothing more will be charged.
membership-status-paid-renews = Paid membership · renews { $date }
membership-status-paid = Paid membership
membership-status-boost-ends = Free month for boosting · ends { $date }
membership-status-boost = Free month for boosting
membership-status-boost-detail = Thanks for boosting the StreamNook Discord. Nothing is charged, and the Uplift badge is yours to keep.
profile-visibility-hours-watched = Hours watched
profile-visibility-roast-line = The line about your hours
profile-visibility-twitch = Twitch
profile-visibility-twitch-age = Twitch account age
profile-visibility-followers = Followers
profile-visibility-account-type = Account type
profile-visibility-lifetime = Lifetime
profile-visibility-messages-sent = Messages sent
profile-visibility-streams-watched = Streams watched
profile-visibility-top-channels = Top channels
profile-visibility-subs-gifted = Subs gifted
profile-visibility-cosmetics-count = Cosmetics count
profile-visibility-member-rank = Member rank
profile-visibility-top-emotes = Top emotes
profile-visibility-accolades = Accolades
profile-visibility-profile-views = Profile views
profile-visibility-collection = Collection
profile-visibility-joined = When you joined StreamNook
profile-visibility-relics = Relics
profile-visibility-badge-collection = Badge collection
profile-visibility-paints = 7TV paints
profile-visibility-how-you-watch = How you watch
profile-visibility-watch-platforms = Hours by platform
profile-visibility-watch-rhythm = Your day and rhythm
profile-visibility-watch-week = Your week
profile-visibility-watch-streak = Longest streak
seventv-editor-session-expired = Your 7TV session has expired. Reconnect your 7TV account.
seventv-editor-request-failed = A 7TV request failed.
seventv-editor-personal-emotes = Personal Emotes
seventv-event-switched-set-to = { $actor } switched the 7TV emote set to { $set }
seventv-event-switched-set = { $actor } switched the 7TV emote set
seventv-event-renamed-emote = { $actor } renamed the emote { $old } to { $name }
seventv-event-added-emote = { $actor } added the emote { $name }
seventv-event-removed-emote = { $actor } removed the emote { $name }
seventv-wear-later = { $name } needs a 7TV subscription to wear
seventv-wear-later-unnamed = This one needs a 7TV subscription to wear
stream-manager-read-failed = Could not read the channel
supabase-service-equip-failed = Could not equip that badge.
update-status-timeout = The update server did not answer in time. Check your connection and try again.
update-status-dns = Could not look up streamnook.app. That is usually a DNS or VPN filter on this network.
update-status-unreachable = Could not reach the update server. Check your connection, VPN or firewall.
update-status-server-error = The update server answered with an error. This is on our side; try again shortly.
update-status-unreadable = The update information could not be read. This is on our side; try again shortly.
update-status-unknown = The update check failed for an unknown reason.
reward-earn-watch = Watch
reward-earn-watch-days = { $base } × { $days }d
reward-earn-subs =
    { $count ->
        [one] { $count } sub
       *[other] { $count } subs
    }
reward-earn-sub = Sub
reward-earn-ticket = Ticket
reward-earn-paid = Paid
reward-earn-creator = Creator
reward-earn-in-person = In person
reward-earn-special = Special
reward-earn-minutes = { $count } min
reward-earn-hours = { $count } hr
reward-earn-hint-watch-campaign = Watch during the campaign
reward-earn-hint-watch = Watch { $time }
reward-earn-hint-watch-days = Watch { $time } on { $days } different days
reward-earn-hint-subscribe =
    { $count ->
        [one] Subscribe or gift { $count } subscription
       *[other] Subscribe or gift { $count } subscriptions
    }
reward-earn-hint-subscribe-one = Subscribe or gift a subscription
reward-earn-hint-ticket = Granted with a ticket purchase
reward-earn-hint-purchase = Granted with a purchase
reward-earn-hint-cheer = Cheer with Bits
reward-earn-hint-create = Something you do as a creator
reward-earn-hint-attend = Be there in person
reward-earn-hint-other = See the details
reward-strip-ending = ending
reward-strip-days-left = { $count }d left
reward-strip-hours-left = { $count }h left
reward-strip-ends-soon = ends soon
reward-strip-closes-in-days = in { $count }d
reward-strip-closes-in-hours = in { $count }h
reward-strip-closes-soon = soon
reward-strip-watch-minutes = { $minutes }m
reward-strip-watch-hours-minutes = { $hours }h { $minutes }m
reward-strip-watch-hours = { $hours }h
reward-strip-watch-days-hours = { $days }d { $hours }h
reward-strip-watch-days = { $days }d

# Root components: Home, Hype Train bar, live alerts, error panel, unlock note
emote-spotlight-login-failed = 7TV login failed to open
entitlement-unlock-note-title = { $name } unlocked
entitlement-unlock-note-body = Your badge and perks are active now. Thanks for supporting StreamNook.
# { $name } is the name of the panel that stopped, such as Home or Chat
error-boundary-title = { $name } stopped responding
error-boundary-body = Reloading this panel usually clears it. The rest of the app keeps running.
# { $name } is the name of the panel to reload
error-boundary-reload = Reload { $name }
live-alert-bell-on = Live alerts on for { $name }
live-alert-bell-off = Live alerts off for { $name }
live-alert-bell-turn-off = Turn off live alerts for { $name }
live-alert-bell-turn-on = Turn on live alerts for { $name }
live-alert-island-action-label = Live alerts for { $name }
live-alert-island-action-turn-off = Turn off alerts for { $name }
live-alert-island-action-turn-on = Turn on alerts for { $name }
live-alert-menu-row-title = Live alerts
live-alert-menu-row-loading = Loading
hype-train-banner-all-time-high = All-time high
# The level number is drawn in place of the n tag
hype-train-banner-level = Level <n></n>
hype-train-banner-level-label = Level { $level }
# { $name } is the kind of train, such as Golden Kappa Train
hype-train-banner-named-level-label = { $name }, level { $level }
# { $bits } is an already shortened count such as 1.2K; the sub count picks the plural
hype-train-banner-to-go-label =
    { $subs ->
        [one] { $bits } bits or { $subs } sub to go
       *[other] { $bits } bits or { $subs } subs to go
    }
hype-train-banner-to-go = to go
hype-train-banner-level-up-incoming = Level up incoming
# { $time } is the time left, such as 2:35
hype-train-banner-time-left = { $time } left
hype-train-banner-level-up-lead = Level { $level }!
hype-train-banner-message-1 = HYYYYPE! 🚂
hype-train-banner-message-2 = CHOO CHOO! ALL ABOARD! 🚂💨
hype-train-banner-message-3 = ALL ABOARD THE HYPE TRAIN LET'S GOOO 🎉
hype-train-banner-message-4 = WE EATING GOOD TONIGHT 🍽️🔥
hype-train-banner-message-5 = POGGERS IN CHAT 🐸
hype-train-banner-message-6 = TRAIN HAS LEFT THE STATION AND IT'S ON FIRE 🚂🔥
hype-train-banner-message-7 = LET'S GOOOOOOOOOOOOO 🔥
hype-train-banner-message-8 = CHAT POPPIN OFF RN 📈
hype-train-banner-message-9 = THIS IS THE ENERGY WE CAME FOR 🙌
hype-train-banner-message-10 = TURN IT UP TO ELEVEN 🔊✨
hype-train-banner-message-11 = CHAT IS GLOWING RIGHT NOW 🌟
hype-train-banner-message-12 = THE VIBES ARE IMMACULATE 🤩✨
hype-train-banner-message-13 = BIGGEST W OF THE NIGHT 🏆
hype-train-banner-message-14 = EVERYBODY IS SO BACK 🙌🔥
hype-train-banner-message-15 = THIS IS PEAK PERFORMANCE 📈💯
hype-train-banner-message-16 = CHAT YOU ARE INCREDIBLE 💖
hype-train-banner-message-17 = MAXIMUM HYPE ACHIEVED 🚀
hype-train-banner-message-18 = WE ARE SO LOCKED IN 🔒🔥
hype-train-banner-message-19 = GREATEST TIMELINE CONFIRMED ✨
hype-train-banner-message-20 = CHAT IS UNSTOPPABLE TONIGHT 💪
hype-train-banner-message-21 = THIS IS WHAT DREAMS LOOK LIKE 🌈
hype-train-banner-message-22 = FULL STEAM AHEAD! 🚂💨
hype-train-banner-message-23 = NEXT STOP: THE STRATOSPHERE 🚂🌌
hype-train-banner-message-24 = THIS TRAIN HAS NO BRAKES 🚂⚡
hype-train-banner-message-25 = ENGINE'S REDLINING AND WE LOVE IT 🚂🔥
hype-train-banner-message-26 = BUCKLE UP, WE'RE GOING UP 🚂📈
hype-train-banner-message-27 = CONDUCTOR SAID ONE MORE LEVEL 🚂🎩
hype-train-banner-message-28 = RIDE THIS TRAIN TO THE MOON 🚂🌙
hype-train-banner-message-29 = ALL ABOARD THE STREAMNOOK HYPE TRAIN! 🎉
hype-train-banner-message-30 = STREAMNOOK FAM LET'S GOOO 🔥
hype-train-banner-message-31 = POGGERS IN THE NOOK 🐸🏠
hype-train-banner-message-32 = TRAIN HAS LEFT THE STATION AND STREAMNOOK IS DRIVING 🚂🌪️
hype-train-banner-message-33 = CHAT POPPIN OFF IN STREAMNOOK RN 📈
hype-train-banner-message-34 = STREAMNOOK ENERGY IS UNMATCHED 🙌
hype-train-banner-message-35 = COZIEST HYPE IN THE NOOK TONIGHT 🛋️🚂
hype-train-banner-message-36 = THE NOOK IS GLOWING ✨🏠
hype-train-banner-message-37 = NOBODY DOES IT LIKE THE NOOK 💯
hype-train-banner-message-38 = STREAMNOOK FAM ON TOP AS USUAL 🏆
hype-train-banner-message-39 = THIS NOOK MOMENT IS LEGENDARY 🌟🚂
hype-train-banner-message-40 = WELCOME TO THE BEST SEAT IN THE NOOK 🛋️🔥
home-add-to-multinook = Add to MultiNook
# { $query } is what the person typed into search
home-tags-matching = Tags matching "{ $query }"
# { $scope } is the tab the search was started from: Following, Categories or Discover
home-recent-searches = Recent · { $scope }
# Label on a recent search: what kind of thing it was
home-search-kind-category = Category
home-search-kind-tag = Tag
home-search-kind-channel = Channel
home-remove-recent = Remove { $query }
home-automation-stop-failed = Failed to stop automation drops
# { $game } is the game the drops belong to
home-automation-started = Started automation drops for { $game }
home-automation-start-failed = Failed to start automation drops
home-queued-in-multinook = Queued in MultiNook
home-recall-from-multinook = Recall from MultiNook
# Small uppercase chip on a card
home-drops-chip = DROPS
# Small uppercase chip on the category page
home-drops-enabled = DROPS ENABLED
# { $provider } is a platform name such as Kick or YouTube
home-unfollow-press-again = Press again to unfollow on { $provider }
home-unfollow-on = Unfollow on { $provider }
home-follow-on = Follow on { $provider }
home-favorite-remove = Remove from favorites
home-favorite-add = Add to favorites
home-favorite-remove-named = Remove { $name } from favorites
home-favorite-add-named = Add { $name } to favorites
# { $name } is the game the drops belong to
home-automation-stop-tip = Click to stop automation for { $name }
home-automation-start-tip = Start automation for { $name }
home-automation = Automation
home-collect-drops = Collect Drops
# { $name } is the person who made the clip
home-clipped-by = Clipped by { $name }
home-search-channels = Search channels
home-nook-return-to-streams = Return to streams
home-nook-enjoy-the-scene = Enjoy the scene
home-close-search = Close search
home-category-missing = There's no Twitch category with this id.
home-category-load-failed = Couldn't load this category
home-category-loading = Loading category
# { $name } is the category name
home-favorite-category-aria = Favorite { $name }
home-link-copied = Link copied!
home-copy-category-link = Copy a link to this category
home-share-category = Share category
# { $shown } is a shortened count such as 1.2K; { $count } picks the plural
home-followers =
    { $count ->
        [one] { $shown } Follower
       *[other] { $shown } Followers
    }
home-read-more = Read more
home-show-less = Show less
home-no-description = No description available
# { $shown } is a shortened count such as 1.2K; { $count } picks the plural
home-viewers-shown =
    { $count ->
        [one] { $shown } viewer
       *[other] { $shown } viewers
    }
home-all-categories = ← All categories
home-favorites = Favorites
home-loading-categories = Loading categories…
home-categories-empty-title = No categories found
home-categories-empty-body = Could not load categories.
home-other-platforms = On other platforms
home-no-more-categories = No more categories
home-category-tab-live = Live
home-category-tab-clips = Clips
home-category-tab-videos = Videos
home-search-clips-placeholder = Search clips…
home-search-videos-placeholder = Search videos…
home-period-24h = Last 24 hours
home-period-7d = Last 7 days
home-period-30d = Last 30 days
home-period-all = All time
home-sort-recent = Recent
home-sort-trending = Trending
home-sort-most-viewed = Most viewed
home-loading-streams = Loading streams…
home-no-live-streams = No live streams
home-no-more-tag-streams = No more streams with these tags
home-no-more-category-streams = No more category streams
home-loading-clips = Loading clips…
home-clips-empty-title = No clips found
home-no-results = No results
# { $query } is what the person typed into search
home-clips-no-match = No clips match your search "{ $query }".
home-end-of-clips = End of clips
home-loading-videos = Loading videos…
home-videos-empty-title = No videos found
# { $query } is what the person typed into search
home-videos-no-match = No videos match your search "{ $query }".
home-end-of-videos = End of videos
home-searching = Searching…
home-sign-in-again = Sign in again
home-not-logged-in = Not logged in
home-login-to-see-follows = Log in to see your followed streams.
home-logging-in = Logging in…
home-sign-in-with-twitch = Sign in with Twitch
home-not-connected = Not connected
home-connect-account-body = Connect your { $provider } account to see the channels you follow.
home-load-streams-failed-title = Could not load streams
home-no-provider-channels-title = No { $provider } channels yet
home-no-streams = No streams
home-provider-unreachable = { $provider } could not be reached right now.
home-connect-in-settings = Connect your { $provider } account in Settings to see the channels you follow.
home-tiktok-sign-in = Sign in to see the TikTok creators you follow.
home-follow-creators-hint = Follow { $provider } creators you find in Discover and they will show up here.
home-none-live-provider = None of the { $provider } channels you follow are live.
home-nothing-live-provider = Nothing live on { $provider } right now.
home-none-followed-live = None of your followed channels are live.
home-load-streams-failed-body = Could not load streams.
# { $query } is what the person typed into search
home-no-categories-for = No categories found for "{ $query }".
# { $query } is what the person typed into search
home-no-channels-for = No channels found for "{ $query }".
home-or-follow-discover = Or follow creators you find in Discover
home-browse-tiktok = Browse TikTok
home-browse-provider = Browse { $provider }
home-connect-to-follow = Connect { $provider } to follow channels and chat
home-login-better-experience = Log in for a better experience
home-no-more-streams = No more streams

# Root components: loading screen, offline room, platform pickers, player stats, resub banner, shared viewers, sidebar
marketplace-overlay-title = Marketplace
mention-autocomplete-header = Mention User
media-card-kind-clip = Clip
media-card-kind-vod = VOD
media-card-kind-highlight = Highlight
media-card-kind-upload = Upload
nav-flipper-back-following = Back to Following
nav-flipper-back-discover = Back to Discover
nav-flipper-back-categories = Back to Categories
nav-flipper-back-to-name = Back to { $name }
nav-flipper-back-category = Back to category
nav-flipper-back-search = Back to search
nav-flipper-keep-browsing = Keep browsing
nav-flipper-back-browse = Back to browse
nav-flipper-back-tagged = Back to tagged streams
nav-flipper-return-stream = Return to stream
# A channel that is live (a solid red dot beside the word)
offline-card-live = Live
offline-card-starting = Starting the stream
offline-card-watch-live = Watch live
# { $when } is a phrase such as "3h ago" or "last time"
offline-card-resume-category = Resume the { $category } stream from { $when }
offline-card-resume = Resume the stream from { $when }
offline-card-watch-category = Watch the { $category } stream from { $when }
offline-card-watch = Watch the stream from { $when }
offline-card-last-time = last time
# { $time } is a position in a video such as "1:02:03"
offline-card-resume-at = at { $time }
offline-card-videos-clips = Videos and clips
offline-card-videos = Videos
# { $when } is a time such as "Today at 8:00 PM"
offline-card-next-stream = Next stream <when>{ $when }</when>
offline-card-starts-here = The stream starts here when they go live.
offline-card-waiting-tip = In the chat right now, waiting with you
# { $shown } is a short count such as "1.2K"
offline-card-waiting = { $shown } waiting
offline-room-this-channel = This channel
offline-live-pill-live-now = { $name } is live now
penrose-march-loading = Loading
penrose-logo-about-tip = About StreamNook
platform-account-chip-connect = Connect { $platform }
platform-login-button-connecting = Connecting…
platform-login-button-login-with = Login with { $platform }
# { $name } is a platform, { $status } says how many followed channels are live or that it is not connected
platform-switcher-aria = Platform: { $name }, { $status }
platform-switcher-menu = Platform
platform-stack-picker-on = Platforms on: { $names }
platform-stack-picker-group = Platforms to search and suggest from
player-stats-overlay-title = Stream Stats
player-stats-overlay-close = Close stats
player-stats-overlay-behind-live = Behind live
player-stats-overlay-speed = Speed
player-stats-overlay-source-low-latency = Source low latency
player-stats-overlay-streamer-on = On (streamer)
player-stats-overlay-streamer-off = Off (streamer)
player-stats-overlay-resolution = Resolution
player-stats-overlay-dropped = Dropped
player-stats-overlay-video-bitrate = Video bitrate
player-stats-overlay-bandwidth = Bandwidth
player-stats-overlay-buffer = Buffer
player-stats-overlay-source = Source
player-stats-overlay-go-live = Go Live
player-volume-osd-muted = Muted
prediction-overlay-your-points = Your points: { $balance }
resub-notification-banner-failed = Didn't go through. Try again.
resub-notification-banner-from = from { $name }
resub-notification-banner-months =
    { $count ->
        [one] { $count } month
       *[other] { $count } months
    }
resub-notification-banner-gift-shared = Your gift sub is shared
resub-notification-banner-resub-shared = Your resub is shared
resub-notification-banner-sharing-gift = Sharing your gift sub
resub-notification-banner-sharing-resub = Sharing your resub
resub-notification-banner-next-with-streak = Next message, with the { $count }-month streak
resub-notification-banner-next-message = It sends with your next message
resub-notification-banner-cancel = Cancel share
resub-notification-banner-gift-sub = Gift sub
resub-notification-banner-resub = Resub
resub-notification-banner-include-streak = Include the { $count }-month streak
resub-notification-banner-dismiss = Dismiss resub
search-profile-modal-unfollowed = Successfully unfollowed { $name }
search-profile-modal-followed = Successfully followed { $name }
search-profile-modal-unfollow-failed = Couldn't unfollow { $name }. Try again.
search-profile-modal-follow-failed = Couldn't follow { $name }. Try again.
search-profile-modal-live = LIVE
# { $game } is the category being streamed, { $shown } the formatted viewer count
search-profile-modal-playing =
    Playing { $game } • { $count ->
        [one] { $shown } viewer
       *[other] { $shown } viewers
    }
search-profile-modal-checking = Checking...
search-profile-modal-unfollow-confirm = Unfollow?
search-profile-modal-unfollow = Unfollow
search-profile-modal-follow = Follow
search-profile-modal-open-chat = Open chat
search-profile-modal-tab-about = About
search-profile-modal-tab-clips = Clips
search-profile-modal-tab-videos = Videos
send-as-picker-sending-as = Sending as @{ $login }
send-as-picker-choose = Choose which account to send from
send-as-picker-header = Send messages as
# Short tag after the name of the main (primary) linked account
send-as-picker-main = main
settings-dialog-sections = Settings sections
shared-viewers-together = Together
shared-viewers-shared-chat = Shared chat
shared-viewers-panel-together = Streaming together
shared-viewers-panel-sharing = Sharing chat
# Label on the channel that leads a Stream Together group
shared-viewers-host = Host
shared-viewers-watching = Watching
shared-viewers-in-multinook = In MultiNook
shared-viewers-watch-member = Watch { $name }
# { $count } is the number of channels in the group; two reads "both"
shared-viewers-watch-group =
    { $count ->
        [2] Watch both in MultiNook
       *[other] Watch all { $count } in MultiNook
    }
shared-viewers-open-multinook = Open MultiNook
shared-viewers-add-group =
    { $count ->
        [2] Add both to grid
       *[other] Add all { $count } to grid
    }
shared-viewers-add-more = Add { $missing } more to grid
shared-viewers-replace-aria =
    { $count ->
        [2] Replace the MultiNook grid with both streams
       *[other] Replace the MultiNook grid with all { $count } streams
    }
shared-viewers-replace-grid = Replace grid
shared-viewers-combined =
    { $count ->
        [one] { $shown } viewer combined
       *[other] { $shown } viewers combined
    }
shared-viewers-one-chat = One chat across { $count } channels
sidebar-subscribed = Subscribed
sidebar-drops-enabled = Drops enabled
sidebar-remove-favorite = Remove from favorites
sidebar-add-favorite = Add to favorites
sidebar-drag-resize = Drag to resize sidebar
sidebar-streams = Streams
sidebar-collapse = Collapse sidebar
sidebar-expand = Expand sidebar
sidebar-hide-tip = Hide sidebar (hover edge to reopen)
sidebar-hide = Hide sidebar
sidebar-pin = Pin sidebar open
sidebar-sign-in-again = Sign in again to see followed streams
sidebar-log-in = Log in to see followed streams
sidebar-connect-platform = Connect { $platform } to see followed streams
loading-widget-loading-stream = Loading stream...
loading-widget-twitch-yours = Twitch, made yours
loading-widget-nine-cubes = Nine cubes, one impossible triangle
loading-widget-bending-penrose = Bending the Penrose into place
loading-widget-triangle-impossible = The triangle stays impossible
loading-widget-counting-cubes = Counting nine cubes, twice
loading-widget-assembling = Assembling something that should not exist
loading-widget-your-client = Your client, your rules
loading-widget-emote-providers = Every emote provider, one chat
loading-widget-emote-trio = 7TV, BTTV and FFZ, all invited
loading-widget-paints-badges = Paints on, badges up
loading-widget-one-window = Chat, drops and clips in one window
loading-widget-tuned = Tuned for the way you actually watch
loading-widget-built-by = Built by someone who watches too much Twitch
loading-widget-second-monitor = Made for the second monitor
loading-widget-streamer-live = Somewhere a streamer just hit go live
loading-widget-clip-this = Someone is about to clip this
loading-widget-raid = Raid inbound
loading-widget-chat-typing = The chat is already typing
loading-widget-first-sub = Somebody just got their first sub
loading-widget-hype-train = Hype train departing shortly
loading-widget-first-message = First message in chat, incoming
loading-widget-vod-remember = The VOD will remember this
loading-widget-clip-ship = Clip it and ship it
loading-widget-live-best = Live is the best part
loading-widget-second-screen = Chat is the second screen
loading-widget-lurkers = Lurkers, we see you
loading-widget-lurker-counts = A lurker still counts as a viewer
loading-widget-follow-new = Go follow someone new tonight
loading-widget-four-people = Somebody is streaming to four people and loving it
loading-widget-never-planned = The best moments are never planned
loading-widget-nine-hours = Nine hours in and still going
loading-widget-subathon = The subathon timer is still ticking
loading-widget-clip-ask = Someone in chat is asking for a clip
loading-widget-mods = Mods are watching, be nice
loading-widget-emote-spam = That one emote is about to get spammed
loading-widget-quiet-nights = The good clips come from the quiet nights
# In the next messages { $emote } is a 7TV emote picture followed by the joke
loading-widget-bedge = { $emote } still waiting
loading-widget-pausechamp = { $emote } any second now
loading-widget-prayge = { $emote } for good ping
loading-widget-copium = { $emote } it is almost ready
loading-widget-monkas = { $emote } the buffer is thinking
loading-widget-sadge = { $emote } the packets got lost
loading-widget-deadge = { $emote } loading took the L
loading-widget-peepoleave = { $emote } do not go, it is nearly there
loading-widget-aware = { $emote } this is taking a while
loading-widget-clueless = { $emote } ETA unknown
loading-widget-susge = { $emote } suspiciously slow
loading-widget-erm = { $emote } that is not supposed to happen
loading-widget-hmm = { $emote } interesting load times
loading-widget-thisisfine = { $emote } everything is fine
loading-widget-nooo = { $emote } not another handshake
loading-widget-catjam = { $emote } vibing until it loads
loading-widget-vibepls = { $emote } loading soundtrack playing
loading-widget-plink = { $emote } plinking through the queue
loading-widget-docspin = { $emote } spinning professionally
loading-widget-peepohappy = { $emote } almost there
loading-widget-chatting = { $emote } negotiating with the CDN
loading-widget-sniffa = { $emote } sniffing out the stream
loading-widget-kekw = { $emote } the server said no
loading-widget-pepelaugh = { $emote } you thought it was ready
loading-widget-gigachad = { $emote } loading at maximum efficiency
loading-widget-ripbozo = { $emote } rip the first attempt
loading-widget-waytoodank = { $emote } too fast to render
loading-widget-okayeg = { $emote } loading, eg
loading-widget-palette-try = Ctrl+K opens the command palette, try it
loading-widget-palette-away = Everything in this app is one Ctrl+K away
loading-widget-palette-search = Ctrl+K searches streamers, settings and actions
loading-widget-palette-thanks = Press Ctrl+K sometime, thank us later
loading-widget-palette-lost = Lost in the settings? Ctrl+K knows the way
loading-widget-dns = It is always DNS
loading-widget-router = Blaming the router
loading-widget-keyframe = Waiting for the keyframe
loading-widget-live-edge = Chasing the live edge
loading-widget-handshake = The handshake is taking its time
loading-widget-resolving-emotes = Resolving every emote you own
loading-widget-websocket = Waking the websocket
loading-widget-rate-limit = Politely rate limiting ourselves
loading-widget-manifest = Reading the manifest out loud
loading-widget-segments = Aligning the segments
loading-widget-measure-twice = Measuring twice, loading once
loading-widget-statistically = Any moment now, statistically
loading-widget-nearly-ready = Almost certainly nearly ready
loading-widget-yelling-packets = Yelling at the packets
loading-widget-off-on = Turning it off and on again
loading-widget-pixels = Pixels are on the way

# Root components: stream menus and cards, queue, title bar, toasts, update overlay
stream-context-menu-search-failed = Could not open browser for web search.
stream-context-menu-queue-removed = Removed { $name } from queue
stream-context-menu-queue-added = Added { $name } to queue
stream-context-menu-shown-unblocked = { $name } shows again and is unblocked on Twitch.
stream-context-menu-shown = { $name } shows again.
stream-context-menu-show-failed = Could not show { $name } again
stream-context-menu-hidden = { $name } is hidden.
stream-context-menu-also-block = Also block on Twitch
stream-context-menu-blocked = { $name } is blocked on Twitch.
stream-context-menu-block-failed = Could not block { $name }
stream-context-menu-hidden-channels = Hidden channels
stream-context-menu-queue-remove = Remove from queue
stream-context-menu-queue-add = Add to queue
stream-context-menu-playing-now = Currently playing
stream-hover-card-drops = DROPS
# { $shown } is the viewer count already formatted for the language; { $count } picks the plural
stream-hover-card-live-viewers =
    { $count ->
        [one] Live, { $shown } viewer
       *[other] Live, { $shown } viewers
    }
# { $names } is a list of channel names
stream-hover-card-streaming-together = Streaming together with { $names }
# { $names } is a list of channel names
stream-hover-card-sharing-chat = Sharing chat with { $names }
stream-nook-badge-tier-ethereal = Ethereal
stream-nook-badge-tier-mythic = Mythic
stream-nook-badge-tier-ascendant = Ascendant
stream-nook-badge-tier-founder = Founder
stream-nook-badge-tier-member = Member
stream-nook-badge-egg-42 = The Answer
stream-nook-badge-egg-67 = Six Seven
stream-nook-badge-egg-69 = Nice
stream-nook-badge-egg-141 = Going Dark
stream-nook-badge-egg-404 = Not Found
stream-nook-badge-egg-420 = Blaze It
stream-nook-badge-egg-1337 = Leet
stream-nook-badge-egg-9000 = Over 9000
# Abbreviation for "number" in front of a member's StreamNook number
stream-nook-badge-number-sign = Nº
# Caption above the name of the cosmetic badge a member wears
stream-nook-badge-cosmetic = Badge
stream-nook-badge-open-profile = Click to open profile
stream-queue-popover-reorder = Reorder { $name }
stream-queue-popover-live-now = Live now
stream-queue-popover-offline = Offline
stream-queue-popover-checking = Checking status...
stream-queue-popover-queued = Queued
stream-queue-popover-play-now = Play { $name } now
stream-queue-popover-move-up = Move { $name } up
stream-queue-popover-move-down = Move { $name } down
stream-queue-popover-remove = Remove { $name } from queue
stream-queue-popover-removed = Removed { $name } from queue
stream-queue-popover-cleared =
    { $count ->
        [one] Cleared { $count } stream from queue
       *[other] Cleared { $count } streams from queue
    }
stream-queue-popover-title = Stream Queue
stream-queue-popover-refresh = Refresh live status
stream-queue-popover-refresh-aria = Refresh queue live status
stream-queue-popover-close = Close Stream Queue
stream-queue-popover-empty = Your queue is empty
stream-queue-popover-empty-hint = Right-click any stream card and select Add to queue to line up what plays next.
stream-queue-popover-advance = Advance when stream ends
stream-queue-popover-switch-category = Switch on category change
stream-queue-popover-skip-offline = Skip offline streams
stream-tag-chips-show-more =
    { $count ->
        [one] Show { $count } more tag
       *[other] Show { $count } more tags
    }
streamer-about-panel-panel = Panel
streamer-about-panel-panel-image = Panel image
streamer-about-panel-empty = No about info available
streamer-about-panel-empty-hint = This streamer hasn't set up their panels yet.
streamer-about-panel-load-failed = Failed to load channel info
streamer-about-panel-load-failed-hint = The broadcaster might not exist or the channel is banned.
# { $shown } is the follower count already formatted for the language; { $count } picks the plural
streamer-about-panel-followers =
    { $count ->
        [one] { $shown } follower
       *[other] { $shown } followers
    }
streamer-about-panel-also-watch = Viewers also watch
# { $shown } is the viewer count already formatted for the language; { $count } picks the plural
streamer-about-panel-viewers =
    { $count ->
        [one] { $shown } viewer
       *[other] { $shown } viewers
    }
# { $name } is the person who made the clip
streamer-media-clipped-by = Clipped by { $name }
streamer-media-search-clips = Search clips...
streamer-media-search-videos = Search videos...
streamer-media-most-viewed = Most Viewed
streamer-media-most-reactions = Most Reactions
streamer-media-last-24-hours = Last 24 Hours
streamer-media-last-7-days = Last 7 Days
streamer-media-last-30-days = Last 30 Days
streamer-media-all-time = All Time
# Sort order of a channel's videos: newest first
streamer-media-recent = Recent
# Sort order of a channel's videos: most viewed first
streamer-media-popular = Popular
streamer-media-all-videos = All Videos
streamer-media-past-broadcasts = Past Broadcasts
streamer-media-highlights = Highlights
streamer-media-uploads = Uploads
streamer-media-load-failed-clips = Couldn't load clips
streamer-media-load-failed-videos = Couldn't load videos
streamer-media-none-clips = No clips yet
streamer-media-none-videos = No videos yet
streamer-media-none-clips-hint = This channel has no clips for the selected period.
streamer-media-none-videos-hint = This channel has no past broadcasts available.
streamer-media-no-results = No results
streamer-media-no-match-clips = No clips match "{ $query }".
streamer-media-no-match-videos = No videos match "{ $query }".
streamer-media-load-more = Load more
theme-color-picker-hue = Hue
theme-color-picker-saturation = Saturation
theme-color-picker-lightness = Lightness
theme-color-picker-opacity = Opacity: { $value }%
theme-color-picker-copy = Copy color
theme-color-picker-quick-select = Quick Select
title-bar-update-starting = Starting update…
title-bar-drops = Drops
title-bar-drops-both = Drops (Both Active)
title-bar-drops-progress = Drops progress: { $percent }%
title-bar-drops-complete = Drops complete: all rewards earned for this game
title-bar-drops-points = Drops (Channel Points Active)
title-bar-marketplace = Marketplace
title-bar-cosmetics = Global Cosmetics
title-bar-badge-alt = Badge
# { $from } and { $to } are version numbers; { $count } is how many releases the app is behind
title-bar-update-behind =
    Update v{ $from } → v{ $to } · at least { $count ->
        [one] { $count } release
       *[other] { $count } releases
    } behind
title-bar-update-tip = Update v{ $from } → v{ $to }
title-bar-updates-pill =
    { $count ->
        [one] { $count } update
       *[other] { $count } updates
    }
# Button in the title bar offering an app update
title-bar-update-pill = Update
title-bar-compact-exit = Exit Compact View
# { $preset } is the name of the selected Compact View size preset
title-bar-compact-enter = Compact View ({ $preset })
title-bar-immersive-off = Turn off immersive
title-bar-immersive = Immersive
title-bar-keep-on-top-off = Stop keeping on top
title-bar-keep-on-top = Keep on top
title-bar-fullscreen-exit = Exit full screen
# { $shortcut } is the keyboard shortcut, for example F11
title-bar-theater-exit-tip = Exit theater mode ({ $shortcut })
# { $shortcut } is the keyboard shortcut, for example F11
title-bar-theater-tip = Theater mode ({ $shortcut })
title-bar-theater-exit = Exit theater mode
title-bar-theater = Theater mode
title-bar-minimize = Minimize
title-bar-restore = Restore
title-bar-maximize = Maximize
toast-manager-switched = { $name } switched to { $game }
toast-manager-was = Was { $game }
toast-manager-now-live = { $name } is now live!
toast-manager-game = Game
toast-manager-click-to-watch = Click to watch
# Label on the button of a test notification
toast-manager-test = Test
toast-manager-open-failed = Failed to open stream. Please try again.
toast-manager-joke-01 = Gotcha! Did you really think xQc was streaming right now?
toast-manager-joke-02 = This is just a test, silly! But nice reflexes.
toast-manager-joke-03 = Almost freed the notification... but not quite!
toast-manager-joke-04 = Congratulations! You clicked on nothing!
toast-manager-joke-05 = Plot twist: There is no stream. There never was.
toast-manager-joke-06 = xQc isn't live, but your disappointment is!
toast-manager-joke-07 = Your click accuracy is immaculate. Shame it was wasted here.
toast-manager-joke-08 = *poof* The stream disappears into thin air...
toast-manager-joke-09 = What did you expect? A real stream? In THIS economy?
toast-manager-joke-10 = RIP your hopes and dreams of catching a live stream
toast-manager-joke-11 = You've been bamboozled! +100 XP in gullibility
toast-manager-joke-12 = The real stream was the friends we made along the way
toast-manager-joke-13 = Welcome to the circus! Population: you
toast-manager-joke-14 = My evil plan worked perfectly! MUAHAHAHA!
toast-manager-joke-15 = This message brought to you by: False Hope™
toast-manager-joke-16 = Error 418: I'm a teapot, not a real notification
toast-manager-joke-17 = Ta-da! Magic trick: making your excitement disappear!
toast-manager-joke-18 = Cool people don't click test notifications... just saying
toast-manager-joke-19 = This notification is as real as unicorns
toast-manager-joke-20 = Achievement Unlocked: Clicked a Fake Stream
toast-manager-joke-21 = Surprise! The surprise is there's no surprise!
toast-manager-joke-22 = The notification played you like a fiddle
toast-manager-joke-23 = Experiment complete: Human clicks shiny button
toast-manager-joke-24 = And the Oscar for Best Click goes to... YOU!
toast-manager-joke-25 = Trust issues? You should have some after this.
toast-manager-joke-26 = The stream was in your heart all along
toast-manager-joke-27 = Awkward... this is just a test...
toast-manager-joke-28 = Of course we weren't going to a real stream, silly!
toast-manager-joke-29 = Nice try, but this notification leads nowhere
toast-manager-joke-30 = You really fell for that? Classic.
toast-manager-joke-31 = Bro read TEST notification and still clicked. L.
toast-manager-joke-32 = Imagine clicking a test notification. Couldn't be me.
toast-manager-joke-33 = Your reading comprehension needs work.
toast-manager-joke-34 = Tell me you don't read without telling me you don't read.
toast-manager-joke-35 = The word TEST is right there. In the settings. Where you clicked.
toast-manager-joke-36 = Did you skip the part where it said TEST?
toast-manager-joke-37 = Smartest StreamNook user right here.
toast-manager-joke-38 = This is why we can't have nice things.
toast-manager-joke-39 = I've seen better judgment from a Magic 8-Ball.
toast-manager-joke-40 = Your clicks have negative value. Impressive.
toast-manager-joke-41 = Speedrunning embarrassment any%
toast-manager-joke-42 = You click TEST buttons at job interviews too?
toast-manager-joke-43 = Brain.exe has stopped working
toast-manager-joke-44 = Congratulations, you played yourself.
toast-manager-joke-45 = Even the notification feels second-hand embarrassment.
toast-manager-joke-46 = Peak performance. This is it. This is the top.
toast-manager-joke-47 = Did the word TEST stutter?
toast-manager-joke-48 = Reading is free, you know.
toast-manager-joke-49 = Not your proudest click, is it?
toast-manager-joke-50 = You really woke up and chose gullibility today.
twitch-overlay-open-failed = The Twitch window couldn't open ({ $error }). Try again.
twitch-overlay-sign-in-other-device = Sign in on another device
update-overlay-installed = Update Installed
update-overlay-installed-body = Restarting StreamNook to apply the changes…
update-overlay-restarting = Restarting…
update-overlay-failed = Update Failed
update-overlay-failed-body = Something went wrong while updating.
update-overlay-installing = Installing Update
update-overlay-starting = Starting update…

# Root components: command palette, drops center, notification island, device login, emote cards
continue-watching-row-title = Continue Watching
continue-watching-row-scroll-left = Scroll left
continue-watching-row-scroll-right = Scroll right
continue-watching-row-past-broadcast = Past broadcast
continue-watching-row-remove = Remove { $title } from Continue Watching
device-login-overlay-title = Log in to Twitch
device-login-overlay-hint-mobile = Open the link below and enter this code to authorize StreamNook.
device-login-overlay-hint-desktop = On your phone or any browser where you’re signed in to Twitch, go to twitch.tv/activate and enter this code.
device-login-overlay-tap-to-copy = Tap to copy
device-login-overlay-click-to-copy = Click to copy
device-login-overlay-tap-code = Tap the code to copy
device-login-overlay-click-code = Click the code to copy
device-login-overlay-open-link = Open { $link }
device-login-overlay-open-browser = Open in this computer’s browser
device-login-overlay-waiting = Waiting for you to authorize…
emote-card-copied = Copied { $name }
emote-card-copy-failed = Could not copy the name
emote-card-looking-up = Looking up who made it...
emote-card-copy-name = Copy name
emote-sets-overlay-login-failed = 7TV login failed to open
emote-sets-overlay-now-editing = Now editing { $name }
emote-sets-overlay-declined = Declined invite from { $name }
emote-sets-overlay-respond-failed = Could not respond to invite
emote-sets-overlay-title = 7TV Emotes
emote-sets-overlay-refresh = Refresh channels
emote-sets-overlay-pending = Pending invites
emote-sets-overlay-invited = invited you to edit
emote-sets-overlay-accept = Accept
emote-sets-overlay-decline = Decline
emote-sets-overlay-no-channels = You aren't a 7TV editor of any channel yet. Your own channel still appears here.
emote-sets-overlay-your-channel = Your channel
emote-sets-overlay-role-owner = owner
emote-sets-overlay-role-editor = editor
emote-sets-overlay-role-view-only = view only
emote-sets-overlay-select-channel = Select a channel.
emote-sets-overlay-connect-title = Connect your 7TV account
emote-sets-overlay-connect-desc = Sign in with 7TV to manage emotes for your channel and any channel you're an editor of.
emote-sets-overlay-waiting = Waiting for 7TV...
emote-sets-overlay-connect = Connect 7TV
drops-center-claimed = Drop claimed successfully!
drops-center-claim-failed = Failed to claim drop
drops-center-save-failed = Failed to save settings
drops-center-favorite-removed = Removed { $game } from favorites
drops-center-favorite-added = Added { $game } to favorites
drops-center-title = Drops Center
drops-center-signin-desc = Sign in with Twitch to track drops and collect rewards while you watch.
drops-center-approve-desc = Approve StreamNook on Twitch and your drops show up here.
drops-center-approve-once-desc = Twitch asks once before StreamNook can track your drops.
drops-center-waiting-twitch = Waiting for Twitch
drops-center-approve-button = Approve on Twitch
drops-center-signin-button = Sign in with Twitch
drops-center-tab-campaigns = Campaigns
drops-center-tab-inventory = Inventory
drops-center-tab-stats = Stats
# Completes "{ plugin } is off, so { this } is hidden": the name of what the plugin collects
drops-center-collect = Collect
# A label before the sort choice, as in "Sort: Newest"
drops-center-sort = Sort
drops-center-sort-games = Sort games
drops-center-sort-recommended = Recommended
drops-center-sort-newest = Newest
drops-center-sort-oldest = Oldest
drops-center-search-games = Search games
drops-center-loading = Loading drops & inventory...
drops-center-no-games-title = No Games Found
drops-center-no-drops-title = No Drops Available
drops-center-no-games-match = No games match "{ $query }"
drops-center-no-drops-desc = There are no active drop campaigns right now. Check back later!
drops-center-completed-count = Completed ({ $count })
drops-center-caught-up-title = All caught up
drops-center-caught-up-desc = You have collected every available drop.
drops-center-completed = Completed
drops-center-completed-desc = Every drop for these games is collected
drops-center-games-count =
    { $count ->
        [one] { $count } game
       *[other] { $count } games
    }
settings-opt-watch-to-earn = Watch to earn
settings-opt-all-drops = All drops
command-palette-tip-search-title = Search for a streamer or game
command-palette-tip-search-subtitle = Just start typing a name across Twitch, Kick, YouTube, and TikTok.
command-palette-tip-snippets-title = Browse the snippet library
command-palette-tip-snippets-subtitle = Star favorites, set aliases, add your own
command-palette-now-playing-header = Now Playing · { $details }
command-palette-aria = Command palette
command-palette-searching-channels = Searching channels…
# Said after a person's name in a mention row, then the channel name follows
dynamic-island-gifted-in = gifted you a sub in
# Said after a person's name in a mention row, then the channel name follows
dynamic-island-in = in
dynamic-island-message-deleted = Message deleted by a moderator
# Marks a whisper you sent yourself, before the message text
dynamic-island-you = You:
dynamic-island-preview-replied = { $name } replied to you in { $channel }
dynamic-island-preview-word = { $name } in { $channel }
dynamic-island-preview-gift = { $name } gifted you a sub in { $channel }
dynamic-island-preview-mentioned = { $name } mentioned you in { $channel }
dynamic-island-switched-to = { $streamer } switched to { $game }
dynamic-island-preview-live-game = { $streamer } is live • { $game }
dynamic-island-is-live = { $streamer } is live
dynamic-island-whisper-from = Whisper from { $name }
dynamic-island-update-available = Update available
dynamic-island-drop-claimed = Drop claimed
dynamic-island-channel-points = Channel Points
dynamic-island-membership-given = You were given a StreamNook membership
dynamic-island-update-ready = StreamNook v{ $version } is ready to download
dynamic-island-see-whats-new = See what's new
dynamic-island-was = Was { $game }
dynamic-island-whisper-toast = Whisper from { $name }: { $text }
dynamic-island-badge-earned = Badge earned
dynamic-island-drop-reward = Drop reward
dynamic-island-view = View
dynamic-island-gift-subscription = Gift subscription
dynamic-island-open-channel = Open channel
dynamic-island-perks-active = Your perks are already active.
dynamic-island-drop-claimed-game = Drop claimed: { $drop } ({ $game })
dynamic-island-drop-claimed-named = Drop claimed: { $drop }
dynamic-island-reason-watch = watching
dynamic-island-reason-watch-streak = watch streak
dynamic-island-reason-claim = bonus chest
dynamic-island-reason-automation = automation
dynamic-island-reason-raid = raid
dynamic-island-reason-prediction = prediction
dynamic-island-reason-bits = bits
dynamic-island-reason-sub = subscription
dynamic-island-reason-gift-sub = gift sub
dynamic-island-points-more-channels = { $list } +{ $count } more
dynamic-island-channels-count =
    { $count ->
        [one] { $count } channel
       *[other] { $count } channels
    }
dynamic-island-from-channels =
    { $count ->
        [one] From { $count } channel
       *[other] From { $count } channels
    }
# The unit after a channel points balance, when the channel has no name for its points
dynamic-island-points-word = points
dynamic-island-badge-new = New badge
dynamic-island-badge-now-available = Now available
dynamic-island-badge-coming-soon = Coming soon
dynamic-island-badge-ended = Ended
dynamic-island-badge-line-new = New badge available
dynamic-island-badge-line-available = Badge available now
dynamic-island-badge-line-coming-soon = Badge coming soon
dynamic-island-new-drops = New drops available
dynamic-island-new-campaigns =
    { $count ->
        [one] { $count } new campaign
       *[other] { $count } new campaigns
    }
dynamic-island-new-campaigns-toast =
    { $count ->
        [one] { $game }: { $count } new campaign available!
       *[other] { $game }: { $count } new campaigns available!
    }
dynamic-island-new-drops-for = New drops for { $game }
dynamic-island-new-campaigns-available =
    { $count ->
        [one] { $count } new campaign available
       *[other] { $count } new campaigns available
    }
dynamic-island-just-now = Just now
dynamic-island-mark-all-read = Mark all read
dynamic-island-mark-mentions-read = Mark mentions read
dynamic-island-mark-highlights-read = Mark highlights read
dynamic-island-mark-whispers-read = Mark whispers read
dynamic-island-notifications = Notifications
dynamic-island-notifications-unread = Notifications, { $count } unread
dynamic-island-refresh-streaks = Refresh watch streaks
dynamic-island-open-whispers = Open Whispers
dynamic-island-notification-settings = Notification settings
dynamic-island-mark-read = Mark read
dynamic-island-sounds-off = Notification sounds are off
dynamic-island-streaks = Streaks
dynamic-island-nothing-new = Nothing to catch up on
dynamic-island-row-switched-to = Switched to { $game }
dynamic-island-row-streaming = Streaming
dynamic-island-row-offline = Offline
dynamic-island-membership-title = StreamNook membership
dynamic-island-membership-permanent = Somebody gave you a membership. It does not expire.
dynamic-island-membership-active = Somebody gave you a membership. Your perks are active now.
dynamic-island-update-title = Update Available
dynamic-island-drop-claimed-title = Drop Claimed
dynamic-island-points-earned = Points earned
dynamic-island-mark-as-read = Mark as read
dynamic-island-unmute-chat = Unmute this chat
dynamic-island-mute-chat = Mute this chat
dynamic-island-remove-notification = Remove notification

# Settings: live alert channels, membership, moderation, notifications, platform accounts, player, plugins
live-alert-channels-modal-title = Channels to notify me about
live-alert-channels-modal-copy-from-twitch = Copy from Twitch
live-alert-channels-modal-copying = Copying your Twitch bells…
live-alert-channels-modal-copy-hint = Mutes every channel whose notification bell is off on Twitch.
live-alert-channels-modal-search = Search your channels
live-alert-channels-modal-loading = Loading your follows…
live-alert-channels-modal-load-failed = Couldn't load your follows. Close this and open it again.
live-alert-channels-modal-none = No followed channels found.
live-alert-channels-modal-no-match = No channels match that.
live-alert-channels-modal-alerts-on = Live alerts on for { $name }
live-alert-channels-modal-alerts-off = Live alerts off for { $name }
live-alert-channels-modal-turn-off = Turn off live alerts for { $name }
live-alert-channels-modal-turn-on = Turn on live alerts for { $name }
live-alert-channels-modal-truncated = Only your first 2,000 follows are listed.
membership-section-pill-active = Active
membership-section-pill-ending = Ending
membership-section-pill-past-due = Past due
membership-section-pill-canceled = Canceled
membership-section-title = StreamNook membership
membership-section-subtitle = supporter status & tenure
membership-section-member-since = Member since
membership-section-member-since-value = { $date } · { $count ->
        [one] { $shown } day
       *[other] { $shown } days
    }
membership-section-total-months = Total months
membership-section-total-with-gifts = { $total } · { $gifted } gifted still to come
membership-section-ends-on = Ends on
membership-section-renews-on = Renews on
membership-section-ended-on = Ended on
membership-section-canceled-on = Canceled on
membership-section-last-payment = Last payment
membership-section-stays-active = Your subscription stays active through { $date }. Earned badges and unlocks are yours to keep either way.
mod-slider-steps-type-hint = Type a length like 45m, 2h or 3d, then press Enter
mod-slider-steps-custom-aria = Custom timeout length
mod-slider-steps-custom-length = Custom length…
mod-slider-steps-add-aria = Add a timeout length
mod-slider-steps-remove = Remove { $length }
mod-slider-steps-ban = Ban
moderation-card-settings-kind-timeout = Timeout
moderation-card-settings-kind-ban = Ban
moderation-card-settings-kind-unban = Unban
moderation-card-settings-kind-warning = Warning
moderation-card-settings-type-hint = Type a length like 45m, 2h or 3d, up to 14 days.
moderation-card-settings-custom-length = Custom length…
moderation-card-settings-save-failed = That length could not be saved
moderation-card-settings-swipe-desc-left = Swipe left on a message; pull further for a longer timeout. Ban needs a short hold.
moderation-card-settings-swipe-desc-right = Swipe right on a message; pull further for a longer timeout. Ban needs a short hold.
moderation-card-settings-remove = Remove { $length }
moderation-card-settings-add-length = Add a length
moderation-card-settings-add-option = + Add
moderation-card-settings-lengths-desc-tap = Tap one to change it. Every quick timeout uses the same four.
moderation-card-settings-lengths-desc-pick = Pick one to change it. Every quick timeout uses the same four.
moderation-card-settings-length-n = Timeout length { $n }
moderation-card-settings-button-label = Button label
moderation-card-settings-label-example = For example, Spoilers
moderation-card-settings-what-it-does = What it does
moderation-card-settings-length = Length
moderation-card-settings-timeout-length = Timeout length
moderation-card-settings-remove-button = Remove this button
moderation-card-settings-reason-warn = Reason they see (asked each time when empty)
moderation-card-settings-reason-optional = Reason they see (optional)
moderation-card-settings-reason-example = For example, no spoilers please
moderation-card-settings-add-button = Add a button
settings-row-auto-switch-profile-when-live = Auto-switch profile when live
settings-desc-switches-to-a-chat-profile-f88f = Switches to a chat profile by itself while OBS, Streamlabs or Prism Live Studio is running, even with Streamer Mode off.
moderation-settings-reason-example-spam = Spam
moderation-settings-reason-example-hate = Hate speech
moderation-settings-reason-example-backseating = Backseating
moderation-settings-reason-example-evasion = Ban evasion
moderation-settings-connected-as = Connected as { $login }. Rooms verify mod status and open as this account. Disconnect to switch accounts or revoke access.
moderation-settings-opening-browser = Opening browser...
moderation-settings-sample-banned = Banned
moderation-settings-color-tip = { $label } color
moderation-settings-nuke-example-ban = Ban anyone whose recent 5 minutes contains "spam", keep banning matches for the next minute.
moderation-settings-nuke-example-timeout = 10 minute timeout for raid/follow4follow patterns going back 10 minutes.
moderation-settings-nuke-example-delete = Delete every matching message in the last hour.
notifications-settings-help-live = The moment it starts streaming. Clicking it opens the stream.
notifications-settings-help-favorite-live = Even a favorite you do not follow on Twitch. Clicking it opens the stream.
notifications-settings-help-favorite-category = Says what it switched from and to, at most once every few minutes per channel. Clicking it opens the stream.
notifications-settings-help-mentions = While that chat is not on screen. Clicking it opens the chat at that message.
notifications-settings-help-whispers = Each new whisper. Clicking it opens the conversation.
notifications-settings-help-drops = A notification confirms each drop StreamNook claims for you. New drops: at startup, StreamNook checks your favorite categories and tells you when they have new drops to earn.
notifications-settings-help-gift-subs = Even for a channel you were not watching at the time.
notifications-settings-help-twitch-rewards = Which badge you earned or which drop reward is waiting, by name, however it was earned.
notifications-settings-help-channel-points-windows = With the channel's face and its own name for its points. While StreamNook is in the background, points for watching do not pop up. Each channel keeps one entry in Action Center with what it gave you this session, and a newer notification for a channel replaces its older one. Rewards button adds a button that opens the channel's rewards, and Next reward adds a bar toward the cheapest reward you cannot afford yet. Both need System notifications.
notifications-settings-help-channel-points = With the channel's face and its own name for its points. While StreamNook is in the background, points for watching do not pop up.
notifications-settings-help-predictions = While StreamNook is in the background, with its choices and how long betting stays open. Clicking it opens the stream.
notifications-settings-help-updates = It opens the changelog to what is new. Turning this off leaves the update button in the title bar and Check for updates in the changelog.
notifications-settings-save-failed = Could not save that change.
notifications-settings-gift-preview-failed = Gift sub preview failed, see the log
notifications-settings-reward-preview-failed = Reward preview failed: { $error }
notifications-settings-sample-failed = Could not show the sample: { $error }
notifications-settings-edge-distance-label = Toast distance from the edge
notifications-settings-mac-denied = Notifications are turned off for StreamNook in macOS settings, so these will not reach you outside StreamNook until you allow them there.
notifications-settings-open-mac-settings = Open macOS settings
notifications-settings-choose = Choose
notifications-settings-sound-aria = Notification sound
notifications-settings-sound-volume-aria = Notification sound volume
notifications-settings-test = Test
notifications-settings-unmute = Unmute
notifications-settings-unmute-channel = Unmute { $channel }
notifications-settings-about-title = About Notifications
notifications-settings-about-body = Notifications can show in the Dynamic Island (the notification center at the top), as toast popups at any corner or edge you like, or both, and as { $system } notifications while you are elsewhere. Clicking one takes action: a live notification starts the stream, a whisper opens the conversation, and an update takes you to the Updates page.
platform-account-rows-title = Other platforms
platform-account-rows-intro = Watching on one of these uses that account for following, chatting and anything it unlocks. Your StreamNook badge and atmosphere also appear on your messages there, for anyone else watching in StreamNook.
platform-account-rows-tiktok = On TikTok, signing in also shows which creators you follow are live and plays 18+ LIVEs. Your StreamNook badge does not appear on TikTok messages.
platform-account-rows-not-connected = Not connected
platform-account-rows-channels = { $label } · { $count ->
        [one] { $count } channel
       *[other] { $count } channels
    }
platform-account-rows-cosmetics-on = cosmetics on
platform-account-rows-switch-channel-tip = Switch channel (each one has its own subscriptions)
platform-account-rows-switch-channel = Switch YouTube channel
platform-account-rows-disconnect = Disconnect { $name }
player-settings-priority-order = Priority order
player-settings-priority-order-hint = Switch to the first live channel in this list before falling back to highest viewers.
player-settings-priority-placeholder = Add Twitch username...
player-settings-priority-add-aria = Add auto-switch priority channel
player-settings-priority-move-up = Move { $name } up
player-settings-priority-move-down = Move { $name } down
player-settings-priority-remove = Remove { $name }
settings-row-advance-queue-when-stream-ends = Advance queue when stream ends
settings-desc-automatically-load-the-next-channel-95b5 = Automatically load the next channel in your Stream Queue when the current stream goes offline.
settings-row-switch-queue-if-category-changes = Switch queue if category changes
settings-desc-automatically-advance-to-the-next-a81c = Automatically advance to the next channel in your Stream Queue if the streamer switches to a different game or category.
settings-row-skip-offline-queued-streams = Skip offline queued streams
settings-desc-pass-over-offline-channels-in-fee4 = Pass over offline channels in your Stream Queue until a live stream is found, leaving offline entries in place.
player-settings-wheel-notch = Volume per wheel notch
player-settings-media-keys-pending = Not applied yet. Restarting reopens the stream you are on.
player-settings-restarting = Restarting…
player-settings-restart-now = Restart now
player-settings-quality-aria = Default stream quality
player-settings-latency-help = Auto rides { $ll }s behind on channels the low-latency engine serves, { $promotion }s on other low-latency broadcasts and { $plain }s on normal-latency ones. Set your own number to override all three; the lowest gaps need a solid connection to stay smooth.
player-settings-latency-help-mobile = Reopen the stream to apply a change. Auto rides { $ll }s behind on channels the low-latency engine serves, { $promotion }s on other low-latency broadcasts and { $plain }s on normal-latency ones. Set your own number to override all three; the lowest gaps need a solid connection to stay smooth.
player-settings-audio-boost-desc = Even out loud and quiet moments and push the stream a little louder than the source, without the harsh clipping you get from raising volume past 100%.
player-settings-show-advanced = Show advanced controls
player-settings-song-id-desc = The /song command and the player's music button listen to a few seconds of the stream and name the track.
plugins-settings-this-system = this system
plugins-settings-registered = Registered { $name } from folder (disabled until you enable it)
plugins-settings-source-added = Added source "{ $name }" (key { $key })
plugins-settings-tab-discover = Discover
plugins-settings-tab-installed = Installed
plugins-settings-tab-sources = Sources
plugins-settings-search = Search plugins
plugins-settings-none-for-os-title = Nothing built for { $os } yet
plugins-settings-none-for-os-body = Your sources loaded fine. { $count ->
        [one] The one plugin in them ships builds for other systems only. They will appear here once a { $os } build is published.
       *[other] All { $count } plugins in them ship builds for other systems only. They will appear here once a { $os } build is published.
    }
plugins-settings-empty-title = No plugins to show
plugins-settings-empty-unreachable = None of your sources could be reached. Check your connection, or add a source under Sources.
plugins-settings-empty-hint = Approved plugins from your sources appear here. Add a source under Sources to see more.
plugins-settings-no-match = No plugins match your search.
plugins-settings-by = by { $author }
plugins-settings-needs-app = Needs StreamNook { $version }
plugins-settings-update = Update
plugins-settings-get = Get
plugins-settings-installed-empty-title = Nothing installed yet.
plugins-settings-installed-empty-hint = Find plugins in Discover.
plugins-settings-open-discover = Open Discover
plugins-settings-manage-sources = Manage sources
plugins-settings-updates-available = { $count ->
        [one] { $count } plugin has an update
       *[other] { $count } plugins have updates
    }
plugins-settings-update-all = Update all
plugins-settings-dev = Dev
plugins-settings-version-by = v{ $version } by { $author }
plugins-settings-hide-details = Hide details
plugins-settings-details = Details
plugins-settings-uninstall = Uninstall
plugins-settings-updated-to = Updated to { $version }
plugins-settings-whats-new = What's new
plugins-settings-what-it-can-do = What it can do
plugins-settings-login-revoked = Twitch login · revoked
plugins-settings-login-allowed = Twitch login · allowed
plugins-settings-sign-in-again = Sign in again
plugins-settings-allow = Allow
plugins-settings-revoke = Revoke
plugins-settings-from-local = From a local folder
plugins-settings-from-source = From { $source }
plugins-settings-official = Official
plugins-settings-source-key = { $url } · key { $key }
plugins-settings-remove-source = Remove source
plugins-settings-no-sources = No sources yet. The official StreamNook index is not live in this build; a community source can be added by URL.
plugins-settings-source-url-aria = Source index URL
plugins-settings-add-source = Add source
plugins-settings-add-source-confirm = Add a community plugin source? StreamNook doesn't review or host what community sources list, so add ones you trust. The source's signing key is verified and pinned when it's added; future updates must be signed with the same key.
plugins-settings-add-community-source = Add a community source
plugins-settings-folder-aria = Plugin folder path
plugins-settings-register = Register
plugins-settings-register-folder = Register a plugin folder

# Panels: activity feed, badge strips, mentions, title bar, whispers, small shared controls
activity-feed-widget-gifted = gifted
activity-feed-widget-gifted-subs =
    { $count ->
        [one] sub
       *[other] subs
    }
activity-feed-widget-gifted-memberships =
    { $count ->
        [one] membership
       *[other] memberships
    }
activity-feed-widget-folded-subs =
    { $count ->
        [one] { $count } sub
       *[other] { $count } subs
    }
activity-feed-widget-sent = sent
activity-feed-widget-via-prime = via Prime
# Short for "months" in a subscription chip, such as "3 mo"
activity-feed-widget-months = { $count } mo
# A subscriber's gift or sub streak, shown as "5 streak"
activity-feed-widget-streak = { $count } streak
# A multi-month sub chip with no tier, such as "3× sub"
activity-feed-widget-stat-months-sub = { $months }× sub
activity-feed-widget-stat-raiders =
    { $count ->
        [one] { $count } raider
       *[other] { $count } raiders
    }
activity-feed-widget-stat-bits =
    { $count ->
        [one] { $count } bit
       *[other] { $count } bits
    }
activity-feed-widget-stat-likes =
    { $count ->
        [one] { $count } like
       *[other] { $count } likes
    }
# "new" events since the feed was folded, such as "3 new"
activity-feed-widget-new = { $count } new
activity-feed-widget-folded-aria = Activity: { $count } new. Open the feed
activity-feed-widget-empty = Subs, raids, gifts and other events from your sources will appear here.
activity-feed-widget-fold-tip = Fold to one line
activity-feed-widget-title = Activity
activity-feed-widget-this-stream = This stream
activity-feed-widget-currency-tip = Convert YouTube Super Chats to this currency
activity-feed-widget-super-chat = Super Chat
# Short for "original", shown when Super Chats are not converted
activity-feed-widget-original = Orig
activity-feed-widget-filter-tip = Choose which events show in the activity feed
activity-feed-widget-clear-confirm-tip = Click again to clear this view
activity-feed-widget-clear-tip = Clear shown activity history
activity-feed-widget-clear-confirm = Clear?
activity-feed-widget-show-in-activity = Show in activity
badge-category-card-label = Category
badge-category-card-browse = Browse this category
badge-channel-card-label = Channel
badge-channel-chip-watch = Watch { $name }
# Tooltip name of a small red dot that marks a channel as live
badge-channel-chip-live = live
badge-eligible-categories-title = Eligible categories
reward-catch-up-subs =
    { $count ->
        [one] in 1 sub
       *[other] in { $count } subs
    }
reward-catch-up-watching = of watching
reward-catch-up-passes =
    { $count ->
        [one] event pass
       *[other] event passes
    }
reward-catch-up-note-shared-badges = Subs and watch time in the same category count toward every badge there, so they are counted once. Subs at the US price of $5.99.
reward-catch-up-note-shared-emotes = Subs and watch time in the same category count toward every emote there, so they are counted once. Subs at the US price of $5.99.
reward-catch-up-note-random-badges =
    { $count ->
        [one] One badge is drawn at random, so it may take more.
       *[other] { $count } badges are drawn at random, so it may take more.
    }
reward-catch-up-note-random-emotes =
    { $count ->
        [one] One emote is drawn at random, so it may take more.
       *[other] { $count } emotes are drawn at random, so it may take more.
    }
reward-catch-up-note-unpriced-badges =
    { $count ->
        [one] One badge has no cost to add up (Bits, creator tasks).
       *[other] { $count } badges have no cost to add up (Bits, creator tasks).
    }
reward-catch-up-note-unpriced-emotes =
    { $count ->
        [one] One emote has no cost to add up (Bits, creator tasks).
       *[other] { $count } emotes have no cost to add up (Bits, creator tasks).
    }
reward-catch-up-note-estimated-badges = Some numbers come from badge descriptions rather than Twitch.
reward-catch-up-note-estimated-emotes = Some numbers come from emote descriptions rather than Twitch.
reward-catch-up-label-at-least = To catch up, at least
reward-catch-up-label = To catch up
# { $channels } is a list of channel names, such as "a, b and c"
reward-earn-only-on = Only on { $channels }
reward-earn-only-on-count =
    { $count ->
        [one] Only on 1 channel
       *[other] Only on { $count } channels
    }
# { $channels } is a list of channel names, such as "a, b and c"
reward-earn-counts-only-on = Counts only on { $channels }
reward-earn-random-tip-badges = You get one of { $count } badges, drawn at random
reward-earn-random-tip-emotes = You get one of { $count } emotes, drawn at random
# Short label for a random draw, such as "1 of 3 at random"
reward-earn-random = 1 of { $count } at random
evolution-picker-equip-failed = Twitch didn't accept that. Try again in a moment.
evolution-picker-claim-failed = Couldn't claim that on Twitch. Try again in a moment.
# The Pokémon evolution event strip above the missing badges
evolution-picker-title = Evolution
evolution-picker-hide-tip = Hide until the next Pokémon event
evolution-picker-hide-aria = Hide Evolution
evolution-picker-pick = Pick a Pokémon to evolve · one at a time
# { $status } is the strip's status text and { $when } is when the event ends, such as "in 3 days"
evolution-picker-status-ends = { $status } · ends <when>{ $when }</when>
evolution-picker-day-label = Day { $done } of { $total } done
# { $from } is the badge being evolved and { $to } is the badge it becomes
evolution-picker-evolve = Evolve { $from } into { $to }
evolution-picker-this-badge = this badge
reward-strip-title = Missing, earnable now
reward-strip-checking = Checking Twitch
# { $when } is the time until the soonest item closes, such as "in 3 days"
reward-strip-next-closes = The next one closes <when>{ $when }</when>
reward-strip-last-checked = Last checked earlier
reward-strip-failed-badges = Couldn't read your badges from Twitch. Refresh to try again.
reward-strip-failed-emotes = Couldn't read your emotes from Twitch. Refresh to try again.
reward-strip-empty-badges = You have every badge that's earnable right now.
reward-strip-empty-emotes = You have every emote that's earnable right now.
reward-strip-show-fewer = Show fewer
reward-strip-show-all = Show all { $count }
# Screen reader label of the button that opens an item's details
reward-strip-details = { $title } details
# Credit label in front of the names, such as "Requested by Anna and Ben"
release-notes-requested-by = Requested by
# Credit label in front of the names, such as "Reported by Anna and Ben"
release-notes-reported-by = Reported by
release-notes-empty = No release notes.
donate-button-fundraising-for = Fundraising for
donate-button-aria = Donate to { $name }
donate-button-label = Donate
my-clips-panel-title = Your clips
my-clips-panel-link-copied = Link copied
my-clips-panel-copy-failed = Could not copy the link
my-clips-panel-remove-failed = Could not remove the clip
my-clips-panel-count =
    { $count ->
        [one] 1 clip
       *[other] { $count } clips
    }
my-clips-panel-empty-title = No clips yet
my-clips-panel-empty-body = Clips you make show up here.
# Fallback title of a clip that has none
my-clips-panel-clip = Clip
my-clips-panel-copy-link-aria = Copy the link to { $title }
my-clips-panel-remove-tip = Remove from Your clips
my-clips-panel-remove-aria = Remove { $title } from Your clips
card-hovers-partner = Partner
# { $shown } is the follower count already shortened, such as "1.2K"
card-hovers-followers =
    { $count ->
        [one] { $shown } follower
       *[other] { $shown } followers
    }
# { $uptime } is how long the stream has been live, such as "2h 5m"
card-hovers-live-for = Live for { $uptime }
tag-page-remove-tag = Remove { $tag }
# { $name } is the sender and { $channel } the channel name; the name is shown bold
streamnook-alert-toast-headline = <name>{ $name }</name> in #{ $channel }
mention-notify-dispatch-view = View
mention-notify-dispatch-reply = { $sender } replied to you in { $channel }
mention-notify-dispatch-gift = { $sender } gifted you a sub in { $channel }
# A watched word was said in the channel
mention-notify-dispatch-word = { $sender } in { $channel }
mention-notify-dispatch-mention = { $sender } mentioned you in { $channel }
# { $name } is the StreamNook member and { $channel } the channel they wrote in
streamnook-user-alert-dispatch-headline = { $name } in #{ $channel }
streamnook-user-alert-dispatch-view = View
use-inbox-focus-missing = That mention is no longer in your inbox
# Said after the sender's name in a card, such as "Anna mentioned you"
mention-context-card-kind-mention = mentioned you
# Said after the sender's name in a card, such as "Anna replied to you"
mention-context-card-kind-reply = replied to you
# Said after the sender's name in a card, such as "Anna matched a highlight"
mention-context-card-kind-word = matched a highlight
# Said after the sender's name in a card, such as "Anna gifted you a sub"
mention-context-card-kind-gift = gifted you a sub
mention-context-card-older = Older than chat history
mention-context-card-fold = Fold to one line
mention-context-card-removed = Message deleted by a moderator
mention-pins-paused-tip = Paused. A pin's time counts while you're using StreamNook.
mention-pins-paused = Paused
# Screen reader label of a pinned mention row; { $name } is the sender
mention-pins-open-reply = { $name } replied to you. Open it
# Screen reader label of a pinned mention row; { $name } is the sender
mention-pins-open-mention = { $name } mentioned you. Open it
mention-pins-dismiss = Dismiss this pinned mention
mention-pins-count =
    { $count ->
        [one] 1 pinned mention
       *[other] { $count } pinned mentions
    }
# { $count } pinned mentions, then how many more cards are folded into the stack
mention-pins-count-more =
    { $count ->
        [one] 1 pinned mention
       *[other] { $count } pinned mentions
    } · { $more ->
        [one] 1 more card
       *[other] { $more } more cards
    }
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-mention = mentioned you in
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-reply = replied to you in
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-word = matched a highlight in
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-gift = gifted you a sub in
mentions-list-unmute = Unmute this chat
mentions-list-mute = Mute this chat
mentions-list-removed = Message deleted by a moderator
mentions-list-you-whispered = you whispered
mentions-list-whispered-you = whispered you
# Number of unread whispers in a conversation, such as "3 new"
mentions-list-new = { $count } new
mentions-list-mark-read = Mark read
mentions-list-title = Inbox
mentions-list-clear-confirm = Clear mentions and hide whispers?
mentions-list-mark-all-read = Mark all read
mentions-list-empty-title = Nothing here yet
mentions-list-empty-body = Mentions, replies and whispers show up here.
# { $shown } is a short viewer count such as "1.2K"; the number is shown stronger than the word
channel-result-row-watching = <count>{ $shown }</count> <rest>watching</rest>
channel-result-row-live = Live
channel-result-row-offline = Offline
# { $shortcut } is a key combination such as "Ctrl+Enter"
channel-result-row-add-multinook-tip = Add to MultiNook ({ $shortcut })
channel-result-row-add-multinook = Add to MultiNook
# { $platforms } is a list of platform names, such as "Twitch and Kick"
account-stack-signed-in-to = Signed in to { $platforms }
account-stack-sign-in-again = Sign in again
account-stack-accounts = Accounts
# Status of a connected account whose sign-in ran out
account-stack-expired = Expired
account-stack-reconnect = Reconnect
account-stack-your-clips = Your clips
account-stack-manage = Manage accounts
drop-preview-kind-badge = Chat badge
drop-preview-kind-emote = Emote
drop-preview-kind-item = In-game item
drop-preview-minutes-left = { $count }m left
drop-preview-to-go-minutes = { $minutes }m to go
drop-preview-to-go-hours-minutes = { $hours }h { $minutes }m to go
drop-preview-to-go-hours = { $hours }h to go
# { $channel } is the channel being watched for the drop
drops-preview-card-watching = Watching { $channel }
# Shown after the minutes watched, such as "30 / 60 min"
drops-preview-card-required-minutes = { $count } min
# Which reward in a campaign is being earned, such as "2 of 4"
drops-preview-card-tier-of = { $index } of { $total }
drops-preview-card-rewards =
    { $count ->
        [one] 1 reward
       *[other] { $count } rewards
    }
drops-preview-card-all = All drops
# { $shortcut } is a key combination such as "Ctrl+K"
title-bar-search-tip = Search ({ $shortcut })
window-actions-return-multinook = Return to MultiNook
window-actions-enter-multinook = Enter MultiNook
window-actions-open-multichat = Open MultiChat
window-actions-stream-queue = Stream Queue
window-caption-buttons-minimize = Minimize
window-caption-buttons-restore = Restore
window-caption-buttons-maximize = Maximize
# { $query } is the text typed into the tag search box
category-search-box-matching = Tags matching "{ $query }"
category-search-box-suggested = Suggested tags
# { $tag } is the text the person typed, offered as a tag to filter by; it is shown bold
category-search-box-filter-by-tag = Filter by tag <tag>"{ $tag }"</tag>
glass-select-placeholder = Select...
hype-train-chip-name = Hype train
# { $name } is the hype train's name and { $level } its level number
hype-train-chip-level = { $name } level { $level }
# { $query } is the text typed into the tag search box
stream-tag-search-box-matching = Tags matching "{ $query }"
whisper-view-delivery-sending = Sending...
whisper-view-delivery-sent = Sent
whisper-view-delivery-checking = Checking...
whisper-view-delivery-delivered = Delivered
whisper-view-delivery-not-delivered = Not delivered
# { $count } is the number of characters Twitch kept of the whisper
whisper-view-cut =
    { $count ->
        [one] Twitch cut this whisper to 1 character.
       *[other] Twitch cut this whisper to { $count } characters.
    }
whisper-view-sync-added =
    { $count ->
        [one] Added 1 new message
       *[other] Added { $count } new messages
    }
whisper-view-sync-up-to-date = Up to date
whisper-view-sync-partial = Some older messages are still on Twitch
whisper-view-sync-still-running = Still syncing...
whisper-view-sync-no-session = Sign in to Twitch to load your whispers
whisper-view-sync-wrong-session = Sign in to twitch.tv again to load your whispers
# { $reason } is the reason the refresh failed, as given by Twitch
whisper-view-sync-failed = Could not refresh: { $reason }
# { $time } is a clock time, such as "9:41 PM"
whisper-view-today = Today · { $time }
whisper-view-yesterday = Yesterday
whisper-view-live = Live
# { $shown } is the viewer count already shortened, such as "1.2K"
whisper-view-watching =
    { $count ->
        [one] { $shown } watching
       *[other] { $shown } watching
    }
whisper-view-syncing = Syncing with Twitch...
whisper-view-synced = Synced with Twitch
whisper-view-synced-just-now = Synced with Twitch just now
whisper-view-synced-minutes-ago = Synced with Twitch { $minutes } min ago
# { $reason } is why the whisper was not delivered, as given by Twitch
whisper-messages-not-delivered-reason = Not delivered. { $reason }
whisper-messages-discard = Discard
whisper-messages-deleted = Message deleted
# Marks a whisper that was edited after it was sent
whisper-messages-edited = Edited
# { $name } is the name of a 7TV emote that is not listed publicly
whisper-parts-unlisted-tip = { $name } · Unlisted 7TV emote · Click to reveal
whisper-parts-unlisted-aria = Reveal unlisted 7TV emote { $name }

# Root components: user profile card, video player, viewers, whispers, watch streaks
vod-card-marks-watched = Watched
vod-card-marks-watched-percent = Watched { $percent }%
vod-card-marks-live-now = Live now
vod-chapters-menu-title = Chapters
watch-streak-banner-failed = Didn't go through. Try again.
watch-streak-banner-shared = Your watch streak is shared
watch-streak-banner-sharing = Sharing your watch streak
watch-streak-banner-sends-next = It sends with your next message
watch-streak-banner-cancel = Cancel share
watch-streak-banner-title = Watch streak
watch-streak-banner-streams =
    { $count ->
        [one] { $count } stream
       *[other] { $count } streams
    }
watch-streak-banner-bonus = +{ $points } points for sharing
watch-streak-banner-dismiss = Dismiss watch streak
watch-streaks-panel-share-refused = Twitch did not accept that streak share right now.
watch-streaks-panel-claim-failed = Could not claim watch streak.
watch-streaks-panel-checking = Checking live followed and favorite channels...
watch-streaks-panel-empty-title = No active streaks right now
watch-streaks-panel-empty-body = Active streaks for live followed and favorite channels appear here so you can claim them in one click.
# Shown right after the streak number, so it continues "5" as "5-stream watch streak"
watch-streaks-panel-streak-suffix = -stream watch streak
watch-streaks-panel-claim-bonus = Claim +{ $points }
watch-streaks-panel-claim = Claim
watch-streaks-panel-shared = Shared
watch-streaks-panel-active = Active
viewers-panel-role-broadcaster = Broadcaster
viewers-panel-role-moderators = Moderators
viewers-panel-role-vips = VIPs
viewers-panel-role-viewers = Viewers
viewers-panel-subtitle-truncated = Showing { $shown } of { $total }. Mods see everyone.
viewers-panel-subtitle = Everyone here, by role
viewers-panel-subtitle-loading = Loading who is in chat
viewers-panel-title = In chat
viewers-panel-refresh = Refresh viewers list
viewers-panel-back = Back to chat
viewers-panel-find = Find someone
viewers-panel-find-aria = Find someone in the viewers list
viewers-panel-matches =
    { $count ->
        [one] { $shown } match
       *[other] { $shown } matches
    }
viewers-panel-loading = Loading viewers
viewers-panel-reauth-title = Sign in again to load the viewers list.
viewers-panel-reauth-body = Your Twitch sign-in is missing permission to read who is in chat.
viewers-panel-open-settings = Open Settings
viewers-panel-error = Couldn't load the viewers list.
viewers-panel-no-match = No one matches that name.
viewers-panel-empty = No one is here yet.
whispers-widget-older-failed = Could not load older messages from Twitch.
whispers-widget-refresh-failed-reason = Could not refresh: { $error }
whispers-widget-refresh-failed = Could not refresh.
whispers-widget-send-failed = Could not send this whisper.
whispers-widget-profile-title = { $name }'s Profile
whispers-widget-title = Whispers
whispers-widget-search-people = Search people
whispers-widget-search = Search whispers
whispers-widget-refresh = Refresh from Twitch
whispers-widget-new-whisper = New whisper
whispers-widget-signed-out = Sign in to Twitch to see your whispers
whispers-widget-no-match = Nobody by that name
whispers-widget-loading = Loading your whispers...
whispers-widget-empty = No conversations yet
whispers-widget-start-conversation = Start a new conversation
# Start of a conversation preview line: the last whisper was sent by you
whispers-widget-you = You:
whispers-widget-no-messages = No messages yet
whispers-widget-who = Who do you want to whisper?
whispers-widget-search-someone = Search for someone
whispers-widget-nobody-found = Nobody found by that name
whispers-widget-open-profile = Open { $name }'s profile
whispers-widget-profile = Profile
whispers-widget-older-on-twitch = Older messages are on Twitch
whispers-widget-load-older = Load older
whispers-widget-say-hi = Say hi to { $name }
whispers-widget-emotes = Emotes
whispers-widget-whisper-to = Whisper { $name }
whispers-widget-send = Send
whispers-widget-pick = Pick a conversation
video-player-song-toast = ♪ { $title } by { $artist }
video-player-song-toast-album = ♪ { $title } by { $artist } ({ $album })
video-player-song-unknown = Couldn't identify the song. Try again when the music is clearer.
video-player-quality-switched = Switched to a quality this device can play
video-player-no-rewind = { $name } has VODs turned off, so the broadcast can't be rewound
video-player-no-rewind-unnamed = This channel has VODs turned off, so the broadcast can't be rewound
video-player-resumed = Resumed from { $time }
video-player-max-streams = Maximum of { $max } streams reached
video-player-views-suffix =
    • { $count ->
        [one] { $shown } View
       *[other] { $shown } Views
    } • { $date }
video-player-back-to-chat = Back to { $name }'s chat
video-player-back-to-named = Back to { $name }
video-player-back-to-category = Back to category
video-player-open-profile = Open { $name }'s profile
video-player-browse = Browse { $name }
# Shown over the video while Twitch has muted the audio; { $time } is how long the muted stretch lasts
video-player-audio-muted = Audio muted by Twitch · { $time }
video-player-skip-muted = Skip to where the sound comes back
video-player-follow-checking = Checking follow status...
video-player-follow-processing = Processing...
video-player-unfollow-armed = Press again to unfollow { $name }
video-player-unfollow-armed-youtube = Press again to unsubscribe { $name }
video-player-unfollow = Unfollow { $name }
video-player-unfollow-youtube = Unsubscribe { $name }
video-player-follow = Follow { $name }
video-player-follow-youtube = Subscribe { $name }
video-player-gift-tip = Gift Subs to { $name }'s community
video-player-gift-tip-youtube = Gift membership to { $name }'s community
video-player-resub-tip =
    Resubscribe to { $name } ({ $months ->
        [one] { $months } month
       *[other] { $months } months
    })
video-player-resub-tip-youtube =
    Rejoin to { $name } ({ $months ->
        [one] { $months } month
       *[other] { $months } months
    })
video-player-sub-tip = Subscribe { $name }
video-player-sub-tip-youtube = Join { $name }
video-player-gift = Gift Subs
video-player-gift-youtube = Gift membership
video-player-resub = Resubscribe
video-player-resub-youtube = Rejoin
video-player-sub = Subscribe
video-player-sub-youtube = Join
video-player-sub-badge = Subscriber badge
video-player-create-clip = Create clip (Alt+X)
video-player-link-copied = Link copied!
video-player-share = Share { $name }
video-player-clips-vods = Clips & VODs
video-player-add-multinook = Add to MultiNook
video-player-reload = Reload stream & chat
video-player-close-stream = Close Stream
video-player-open-settings = Open in Settings
video-player-pip-playing = Playing in Picture-in-Picture
video-player-pip-return = Return to player
video-player-stopped-reloading = Reloading the stream.
video-player-stopped = The stream stopped and could not restart on its own.
video-player-reloading = Reloading
video-player-reload-button = Reload
video-player-reconnecting = Waiting for { $name } to reconnect
user-profile-card-role-failed = Could not update the role. Try again.
user-profile-card-nickname = Nickname
user-profile-card-nickname-edit = Edit nickname
user-profile-card-nickname-clear = Clear nickname
user-profile-card-nickname-set = Set nickname
user-profile-card-color = Color
user-profile-card-color-override = Override chat color
user-profile-card-color-reset = Reset color
user-profile-card-chat-filters = Chat Filters
user-profile-card-hide-here-tip = Only affects your own chat, only in this channel
user-profile-card-unhide-here = Unhide here
user-profile-card-hide-here = Hide in this channel
user-profile-card-hide-everywhere-tip = Only affects your own chat, in every channel
user-profile-card-unhide-everywhere = Unhide everywhere
user-profile-card-hide-everywhere = Hide everywhere
user-profile-card-hidden-note = New messages from { $name } won't appear in your chat.
user-profile-card-follow-failed = Couldn't follow { $name }. Try again.
user-profile-card-unfollow-failed = Couldn't unfollow { $name }. Try again.
user-profile-card-verified-partner = Verified Partner
user-profile-card-unfollow-armed-tip = Press again to unfollow { $name }
user-profile-card-unfollow-tip = Unfollow { $name }
user-profile-card-follow-tip = Follow { $name }
user-profile-card-unfollow-confirm = Unfollow?
user-profile-card-unfollow = Unfollow
user-profile-card-follow = Follow
user-profile-card-whisper = Whisper
# The user's own chat history in this channel
user-profile-card-messages = Messages
user-profile-card-join-chat = Join chat
user-profile-card-badges = Badges
user-profile-card-processing = Processing...
user-profile-card-working = Working...
user-profile-card-join-chat-title = Join Chat
user-profile-card-open-twitch = Open on Twitch
user-profile-card-link-copied = Link copied!
user-profile-card-show-messages = Show recent messages
user-profile-card-banned = BANNED
user-profile-card-back-to-profile = Back to profile
user-profile-card-history-loading = Chat history · loading…
user-profile-card-history = Chat history
user-profile-card-reason-no-access = Twitch only shares a viewer's past messages with moderators of this channel.
user-profile-card-reason-reconnect = Reconnect your Twitch account to load messages from Twitch history.
user-profile-card-reason-failed = Could not reach Twitch for older messages.
user-profile-card-reason-new-messages = New messages from this user will appear here.
user-profile-card-reason-none = No historical messages available for this channel.
user-profile-card-no-messages = No messages found
user-profile-card-today = Today
user-profile-card-yesterday = Yesterday
user-profile-card-joined-kick = Joined Kick
user-profile-card-following-since = Following since
user-profile-card-subscribed = Subscribed
user-profile-card-months =
    { $count ->
        [one] { $count } month
       *[other] { $count } months
    }
user-profile-card-followers = Followers
user-profile-card-status = Status
user-profile-card-banned-here = Banned in this channel
user-profile-card-subscribers = Subscribers
# Months of a Kick subscription, shown on its badge
user-profile-card-badge-months = · { $months }mo
user-profile-card-open-on = Open on { $provider }
# { $provider } is a platform name such as Twitch
user-profile-card-joined = Joined { $provider }
user-profile-card-hidden = Hidden
user-profile-card-following = Following
user-profile-card-not-following = Not following
# How many channels this person follows
user-profile-card-follows = Follows
user-profile-card-follows-channels =
    { $count ->
        [one] { $shown } channel
       *[other] { $shown } channels
    }
user-profile-card-chatters-tip = People currently in this user's own chat
user-profile-card-chatters = Chatters
user-profile-card-last-live = Last live
user-profile-card-note = Private note
user-profile-card-note-saving = Saving…
user-profile-card-note-private = Only you see this
user-profile-card-note-placeholder = Add a note about this person…
user-profile-card-moderator = Moderator
user-profile-card-since = since { $date }
user-profile-card-mod-actions = Moderator Actions
user-profile-card-yt-timeout = Timeout
user-profile-card-yt-timeout-tip = Time out (YouTube sets the length)
user-profile-card-yt-hide-tip = Hide this user from chat permanently
user-profile-card-yt-unhide = Unhide
user-profile-card-yt-unhide-tip = Let this user back into chat
user-profile-card-yt-hide-armed = Press again to hide
user-profile-card-kick-timeout-10m = Time out for 10 minutes
user-profile-card-kick-timeout-24h = Time out for 24 hours
user-profile-card-kick-ban = Ban
user-profile-card-kick-ban-tip = Ban permanently
user-profile-card-kick-unban = Unban
user-profile-card-kick-unban-tip = Remove a ban or timeout
user-profile-card-kick-ban-armed = Press again to ban
user-profile-card-blocked-owner = This is the channel's owner, so there's nothing to action here.
user-profile-card-blocked-mod = Twitch does not let one moderator action another. Only the broadcaster can.
user-profile-card-unmod = Unmod
user-profile-card-mod = Mod
user-profile-card-unmod-tip = Remove { $name } as a moderator
user-profile-card-mod-tip = Make { $name } a moderator
user-profile-card-unmod-done = Removed { $name } as moderator
user-profile-card-mod-done = { $name } is now a moderator
user-profile-card-unvip = Remove VIP
user-profile-card-vip = VIP
user-profile-card-unvip-tip = Remove VIP from { $name }
user-profile-card-vip-tip = Give { $name } VIP
user-profile-card-unvip-done = Removed VIP from { $name }
user-profile-card-vip-done = { $name } is now a VIP
user-profile-card-close = Close profile

# Chat header, filters and chat panels
chat-filter-strip-reset-profile = Reset { $name } profile
chat-filter-strip-remove-filter = Remove { $name } filter
chat-header-arrange-save-failed = Couldn't save the chat bar
chat-header-arrange-move = Move { $name }
chat-header-arrange-list-label = What the bar shows
chat-header-arrange-dialog-label = Edit the bar above chat
chat-header-arrange-title = Edit this bar
chat-header-arrange-hidden-note = The bar is hidden, so chat starts at the top.
chat-header-arrange-hint = Switch on what you want. Drag a handle to reorder.
chat-header-arrange-show-bar = Show the bar
chat-header-arrange-hide-bar = Hide the bar
chat-header-arrange-restore-note = Once this closes, bring it back in Settings > Chat > Chat Header.
chat-header-menu-more-actions = More chat actions
# Slow mode wait between messages, in seconds
chat-modes-group-length-seconds = { $count }s
chat-modes-group-any-follower = Any follower
# Followers-only mode: how long someone must have followed, in minutes
chat-modes-group-length-minutes = { $count } min
chat-modes-group-title = Chat modes
# $name is a chat mode such as Slow mode
chat-modes-group-length-label = { $name } length
chat-modes-group-shield-confirm = Turn on Shield Mode?
chat-modes-group-shield-detail = It can clear chat and tighten every mode.
chat-modes-group-shield-mode = Shield Mode
chat-overlay-stack-more =
    { $count ->
        [one] { $count } more card
       *[other] { $count } more cards
    }
chat-profile-popover-tooltip = Chat profile: { $name }
chat-profile-popover-tooltip-auto = Chat profile: { $name } (Auto)
chat-profile-popover-tooltip-default = Chat profile: Default
chat-profile-popover-title = Chat profile
chat-profile-popover-list-label = Chat profiles
chat-profile-popover-close = Close chat profiles
chat-profile-popover-follow-global = Follow global ({ $name })
chat-profile-popover-follow-global-note = Uses whichever profile you pick for every chat
chat-profile-popover-default-note = Your normal chat settings
# Tag on a profile that was picked automatically
chat-profile-popover-auto = Auto
chat-profile-popover-manage = Manage profiles...
chat-search-bar-hint-from = Messages from a user (comma for several)
chat-search-bar-hint-is = Type of message: sub, highlighted, system, first-msg, cheer-msg, redemption, reply, shared, deleted, mention
chat-search-bar-hint-badge = Sender wears a badge, e.g. badge:moderator
chat-search-bar-hint-link = Messages containing a link
chat-search-bar-hint-regex = Regular expression (quote it if it has spaces)
chat-search-bar-hint-not = Leave out the next word, e.g. !from:nightbot
chat-search-bar-hint-in = Limit to one channel, e.g. in:forsen
chat-search-bar-failed = Search failed
# Small tags on a search result that could not be jumped to
chat-search-bar-miss-filtered = filtered
chat-search-bar-miss-hidden = hidden
chat-search-bar-miss-not-in-view = not in view
chat-search-bar-scope-channel = in #{ $channel }
chat-search-bar-scope-all = in every open chat
chat-search-bar-count-capped = { $count }+ matches
chat-search-bar-count =
    { $count ->
        [one] { $count } match
       *[other] { $count } matches
    }
chat-search-bar-title = Search chat
# Next to the Enter and Esc key caps: what Enter does
chat-search-bar-jump = jump
chat-search-bar-close = Close search
chat-search-bar-placeholder = Type a word, a name, or a filter
chat-search-bar-input-label = Search chat messages
chat-search-bar-empty = Nothing in recent history matches.
chat-translate-button-translating-to = Translating to { $language }
chat-translate-button-translating = Translating to your language
chat-translate-button-title = Translate chat
chat-translate-button-getting = Getting { $name } { $percent }%
chat-translate-button-removed = { $name } isn't on this device
chat-translate-button-failed = Couldn't get { $name }
chat-translate-button-removed-note = { $name } isn't on this device.
chat-translate-button-every-chat = Translate every chat
chat-translate-button-this-chat = Translate this chat
chat-translate-button-shows-in = New messages show in { $language }
chat-translate-button-shows-in-yours = New messages show in your language
chat-translate-button-download = Download
chat-translate-button-into = Into
chat-translate-button-into-label = Translate into
chat-translate-button-change-failed = Couldn't change the language
chat-translate-button-from = From
chat-view-button-closet = Closet and badges
chat-view-button-profile = Chat profile
chat-view-button-filter = Filter
chat-view-button-filters-count = { $count } filters
chat-view-button-look = Look and filter
chat-view-button-look-detail = Look and filter: closet and badges, chat profile, filter
cheer-bar-sending =
    { $count ->
        [one] Cheering { $amount } bit...
       *[other] Cheering { $amount } bits...
    }
cheer-bar-cheering =
    { $count ->
        [one] Cheering { $amount } bit
       *[other] Cheering { $amount } bits
    }
# $amount is the number of bits still available
cheer-bar-left = { $amount } left
cheer-bar-get-bits = Get bits
cheer-bar-without-message = Cheer without the message
cheer-bar-cheer-amount = Cheer { $amount }
cheer-bar-remove = Remove the cheer
# The Closet holds saved looks: badges, paint and name color together
closet-looks-wearing-label = Wearing { $name }
closet-looks-wear-label = Wear { $name }
closet-looks-wearing = Wearing
closet-looks-delete-label = Delete { $name }
closet-looks-read-failed = Couldn't read what you're wearing. Try again.
closet-looks-saved = Saved "{ $name }" to your Closet.
closet-looks-intro = A look is your badges, paint and name color together. Save the one you have on, change things around, and switch back any time.
closet-looks-list-label = Saved looks
closet-looks-full = Your Closet is full ({ $max })
closet-looks-name-label = New look name
closet-looks-save-label = Save current look
closet-looks-save = Save this look
command-autocomplete-title = Chat Commands
# Follows the Tab key cap
command-autocomplete-to-select = to select
command-menu-rail-all = All commands
command-menu-blurb-all = Every command, with the ones that need a role in this channel dimmed.
command-menu-rail-everyone = Everyone
command-menu-blurb-everyone = Commands any viewer can use.
command-menu-rail-moderator = Moderator
command-menu-blurb-moderator = Bans, timeouts, pins and AutoMod terms.
command-menu-rail-chat-modes = Chat modes
command-menu-blurb-chat-modes = Slow, followers-only, sub-only and emote-only modes.
command-menu-rail-engagement = Engagement
command-menu-blurb-engagement = Announcements and shoutouts.
command-menu-rail-channel = Channel
command-menu-blurb-channel = Polls, predictions, title and category.
command-menu-rail-broadcaster = Broadcaster
command-menu-blurb-broadcaster = Raids, ads, markers and your team.
command-menu-rail-7tv-editor = 7TV editor
command-menu-blurb-7tv-editor = Add, remove and rename emotes in this channel's 7TV set.
command-menu-rail-custom = Your commands
command-menu-blurb-custom = Custom commands from Settings, Chat, Custom Commands.
command-menu-who-everyone = Anyone can use this
command-menu-who-mods = Moderators and the broadcaster
command-menu-who-channel = The broadcaster, editors and moderators
command-menu-who-broadcaster = Broadcaster only
command-menu-who-7tv-editor = Editors of this channel on 7TV
command-menu-who-custom = Your own command
# Small tags on a command you cannot use here
command-menu-tag-broadcaster = Broadcaster
command-menu-tag-mods = Mods
command-menu-needs-broadcaster = Needs the broadcaster in this channel
command-menu-needs-moderator = Needs moderator status in this channel
command-menu-search-placeholder = Search commands, or what you want to do
command-menu-back-to-chat = Back to the chat box
command-menu-more-room = More room
command-menu-shrink = Shrink the command menu
command-menu-expand = Expand the command menu
command-menu-empty = Nothing matches. Try a word from what you want to do, like ban, slow or reminder.
command-menu-runs-local-short = Runs in StreamNook only, nothing is sent to chat
command-menu-sent-to-twitch-short = Sent to Twitch
command-menu-put-in-chat-box = Put this in the chat box
command-menu-enter-puts = Enter or click puts /{ $name } in the box
command-menu-put-in-box = Put /{ $name } in the box
command-menu-who-label = Who can use it
command-menu-where-label = Where it runs
command-menu-runs-local-long = Inside StreamNook only. Nothing is sent to the chat server.
command-menu-sent-to-twitch-long = Sent to Twitch as a chat command.
command-menu-examples = Examples
command-menu-try-one = Try one
command-menu-insert = Insert
command-menu-pick-prompt = Pick a command on the left to read about it.
command-menu-count =
    { $count ->
        [one] { $count } command
       *[other] { $count } commands
    }
command-menu-count-match =
    { $count ->
        [one] { $count } command match
       *[other] { $count } commands match
    }
command-menu-label = Chat commands
chat-identity-popover-twitch-badge-failed = Could not switch Twitch badge: { $error }
chat-identity-popover-seventv-badge-failed = Could not switch 7TV badge: { $error }
chat-identity-popover-seventv-paint-failed = Could not switch 7TV paint: { $error }
chat-identity-popover-color-failed = Could not update chat color: { $error }
chat-identity-popover-channel-badge-failed = Could not switch channel badge
chat-identity-popover-role-badge-failed = Could not switch role badge
chat-identity-popover-closet-tooltip = Closet: change your look
chat-identity-popover-title = Closet and badges
chat-identity-popover-close = Close chat identity popover
# Follows your name: "<name>: how you look in chat"
chat-identity-popover-preview-note = : how you look in chat
chat-identity-popover-tabs-label = Change your look
chat-identity-popover-closet-tab = Closet
chat-identity-popover-closet-tab-count = Closet ({ $count })
chat-identity-popover-one-at-a-time = One at a time
chat-identity-popover-search-placeholder = Search badges and paints...
chat-identity-popover-search-label = Search badges and paints
chat-identity-popover-this-channel = This channel
chat-identity-popover-drops-sign-in = Drops sign-in needed
chat-identity-popover-using-global = Using global
chat-identity-popover-loading-channel = Loading channel badges
chat-identity-popover-channel-load-failed = Could not load #{ $channel } badges.
chat-identity-popover-channel-sign-in = Sign in to Drops to pick a badge for #{ $channel }.
chat-identity-popover-channel-role = Channel role
chat-identity-popover-role-badge-label = Role badge: { $name }
chat-identity-popover-channel-badge = Channel badge
chat-identity-popover-use-global-tooltip = Use global Twitch badge in #{ $channel }
chat-identity-popover-use-global-label = Use global badge in { $channel }
chat-identity-popover-global = Global
chat-identity-popover-badge-channel-only = { $title } · #{ $channel }
chat-identity-popover-badge-override = { $title } (only in #{ $channel })
chat-identity-popover-badge-in-channel-label = { $title } in { $channel }
chat-identity-popover-using-global-note = Using your global badge. No channel-specific badges earned in #{ $channel } yet.
chat-identity-popover-hide-overrides = Hide global overrides for #{ $channel }
chat-identity-popover-show-overrides = Badge for this channel only ({ $count })
chat-identity-popover-no-matching-channel = No matching badges for #{ $channel }.
chat-identity-popover-no-channel-badges = No channel badges earned in #{ $channel } yet.
chat-identity-popover-global-twitch-badge = Global Twitch badge
chat-identity-popover-twitch-badge = Twitch badge
chat-identity-popover-overridden = Overridden in #{ $channel }
chat-identity-popover-twitch-sign-in = Sign in to Drops to pick a Twitch badge.
chat-identity-popover-no-matching-twitch = No matching Twitch badges.
chat-identity-popover-seventv-badge = 7TV badge
chat-identity-popover-connect-seventv = Connect 7TV
chat-identity-popover-no-seventv-badge = No 7TV badge
chat-identity-popover-seventv-sub-required = { $title } (7TV sub required)
chat-identity-popover-seventv-paint = 7TV paint
chat-identity-popover-chat-color = Chat color
chat-identity-popover-custom-color = Custom { $color }
chat-identity-popover-customize-profile = Customize profile
chat-identity-popover-manage-closet = Manage Closet

# Chat panel: automations, AutoMod, badges, bits, combined chat, tools, wallet, filters, chat dock
automation-dot-on = Automations are on here
automation-dot-waiting = Automations are waiting for StreamNook
automod-queue-strip-blocked-terms = Blocked term: { $terms }
automod-queue-strip-blocked-term = Blocked term
# The category is AutoMod's own label (for example "aggression"), the level is its number
automod-queue-strip-category-level = { $category } · level { $level }
automod-queue-strip-held =
    { $count ->
        [one] message held by AutoMod
       *[other] messages held by AutoMod
    }
automod-queue-strip-allow-tip = The message is posted
automod-queue-strip-deny-tip = The message is dropped
automod-queue-strip-allow = Allow
automod-queue-strip-deny = Deny
badge-fold-more-count =
    { $count ->
        [one] { $count } more badge
       *[other] { $count } more badges
    }
badge-fold-more-badges = More badges
badge-hover-card-click-details = Click for details
bits-pane-pick-range = Choose { $min } to { $max } bits.
bits-pane-hint-min = Cheers here start at { $min } bits. Pick a cheermote to add it; you'll confirm before anything is spent.
bits-pane-hint = Pick a cheermote to add it. You'll confirm before anything is spent.
bits-pane-amount-label = Bits per cheer
# { $cheer } is the cheermote word with the amount, such as Cheer250
bits-pane-add-tip = Add { $cheer }
bits-pane-unit = bits
bits-pane-sign-in = Sign in to Twitch to see your bits
bits-pane-get-bits = Get bits
bits-pane-not-loaded = This channel's cheermotes haven't loaded yet.
bits-pane-amount = Amount
bits-pane-this-channel = This channel
bits-pane-cheermotes = Cheermotes
blend-bar-platform = Platform
blend-bar-placeholder-kick = Kick channel name or link
blend-bar-placeholder-youtube = @handle or channel link
blend-bar-placeholder-tiktok = TikTok @handle or LIVE link
blend-bar-placeholder-twitch = Twitch username or link
blend-bar-placeholder-default = Channel name or link
blend-bar-already-platform = This chat is already { $platform }. Link the streamer's channel on another platform.
blend-bar-cannot-combine = { $platform } chat can't be combined here. Try { $options }.
blend-bar-stray-link = That link doesn't name a { $platforms } channel.
blend-bar-already-combined = Already combined with this chat.
blend-bar-looking-up = Looking up { $channel } on { $platform }
blend-bar-live-title = Live: { $title }
blend-bar-live-now = Live now
blend-bar-offline = Offline
blend-bar-platform-channel = { $platform } channel
blend-bar-missing = No { $platform } channel called { $channel }.
blend-bar-channel-on = <name>{ $channel }</name> on { $platform }
blend-bar-intro = Its messages join this chat, each marked with its platform.
blend-bar-combine-chat = Combine chat
blend-bar-link = Link
blend-bar-linked = Linked
blend-bar-unlink = Unlink { $name } on { $platform }
blend-bar-suggest-live-title = Live on { $platform }: { $title }
blend-bar-suggest-live = Live on { $platform }
blend-bar-suggest-offline = On { $platform }, offline right now
blend-bar-combine-tip = Same streamer: combine their { $platform } chat with this one
blend-bar-combine = Combine
blend-bar-not-them-tip = Wrong channel. This { $platform } channel won't be suggested again.
blend-bar-not-them = Not them
blend-bar-same-streamer = Same streamer elsewhere?
blend-bar-hide-tip = Put these away. They stay behind the + in the header.
blend-bar-link-different = Link a different channel
blend-sources-chat-from-platform = Chat from { $platform }
blend-sources-combined-list = Combined chat: { $platforms }
blend-sources-take-a-look = Also streaming on { $platforms }? Take a look
blend-sources-combine = Combine chat from another platform
blend-sources-menu = Combined chat sources
blend-sources-chat-from = Chat from
blend-sources-combined = Combined
blend-sources-combined-desc = All their chats in one
blend-sources-off-in-settings = { $platform } is off in Settings
blend-sources-chat-only = { $platform } chat only
blend-sources-in-this-chat = In this chat
blend-sources-also-streaming = Also streaming on { $platforms }?
blend-sources-link-another = Link another channel
blocked-terms-sheet-block-phrase = Block a phrase
blocked-terms-sheet-placeholder = A word or phrase
blocked-terms-sheet-block = Block
blocked-terms-sheet-wildcard = Use * to catch every form of a word, like spam*.
blocked-terms-sheet-length = 2 to 500 characters.
blocked-terms-sheet-search = Search blocked terms
blocked-terms-sheet-search-count =
    { $count ->
        [one] Search { $count } term
       *[other] Search { $count } terms
    }
blocked-terms-sheet-loading = Loading blocked terms…
blocked-terms-sheet-empty = No blocked terms in this channel yet.
blocked-terms-sheet-empty-note = Messages with a blocked phrase never reach chat.
blocked-terms-sheet-no-match = Nothing matches “{ $query }”.
blocked-terms-sheet-remove-term = Remove { $term }
channel-tools-menu-mod-room-unread = { $count } unread in Mod room
channel-tools-menu-tools-collecting = Tools (collecting drops for { $game })
channel-tools-menu-tools = Tools
channel-tools-menu-with-parts = Channel tools, { $parts }
channel-tools-menu-channel-tools = Channel tools
channel-tools-menu-back = Back to tools
channel-tools-menu-blocked-terms = Blocked terms
channel-tools-menu-unban-requests = Unban requests
channel-tools-menu-open-larger = Open larger
channel-tools-menu-drops = Drops
channel-tools-menu-collect-drops = Collect drops for { $game }
channel-tools-menu-your-channel = Your channel
channel-tools-menu-channel = Channel
channel-tools-menu-chat-modes = Chat modes
channel-tools-menu-reading = Reading the room…
channel-tools-menu-modes-failed = Chat modes could not be read
channel-tools-menu-moderation = Moderation
channel-tools-menu-mod-room = Mod room
channel-tools-menu-mod-room-detail = Encrypted mod chat
channel-tools-menu-your-settings = Your settings
channel-tools-menu-mod-logs-pane = Mod logs pane
channel-tools-menu-manage-7tv = Manage 7TV emotes
channel-tools-menu-mod-log-settings = Mod log settings
channel-wallet-channel-points = Channel Points
channel-wallet-bits-unit = bits
channel-wallet-bonus = Bonus
channel-wallet-points-label = { $amount } { $name }
channel-wallet-points-name = channel points
channel-wallet-bits-label = { $amount } bits
channel-wallet-claim-bonus = Claim bonus points
channel-wallet-claim-aria = Claim channel points bonus
channel-wallet-wallet = Wallet
channel-wallet-wallet-with = Wallet: { $label }
channel-wallet-points = Points
channel-wallet-loading-bits = Loading bits
charity-stack-card-open-failed = Couldn't open Twitch's donate page. Try again.
charity-stack-card-donate-to = Donate to { $charity }
charity-stack-card-donate = Donate
charity-stack-card-fold = Fold to one line
chat-filter-popover-mods-only = Mods only
chat-filter-popover-mods = Mods
chat-filter-popover-subs-only = Subs only
chat-filter-popover-subs = Subs
chat-filter-popover-hide-bots = Hide bots
chat-filter-popover-no-bots = No bots
chat-filter-popover-hide-commands = Hide commands
chat-filter-popover-no-cmds = No cmds
chat-filter-popover-filters-count =
    { $count ->
        [one] { $count } filter
       *[other] { $count } filters
    }
chat-filter-popover-filters-active = Chat filters ({ $count } active)
chat-filter-popover-filter-chat = Filter chat
chat-filter-popover-chat-filters = Chat filters
chat-filter-popover-quick-filters = Quick filters
chat-filter-popover-close-filters = Close filters
chat-filter-popover-on-globally = On globally
chat-filter-popover-ascii-only = ASCII only
chat-filter-popover-saved-filters = Saved filters
chat-filter-popover-all-messages = All messages
chat-filter-popover-reset = Reset filters
chat-dock-mark-mentions =
    { $count ->
        [one] { $count } mention
       *[other] { $count } mentions
    }
chat-dock-mark-new = New messages
chat-dock-switcher-open-count =
    { $count ->
        [one] { $count } chat open
       *[other] { $count } chats open
    }
chat-dock-switcher-list-label =
    { $count ->
        [one] Chat list: { $name }, { $count } chat
       *[other] Chat list: { $name }, { $count } chats
    }
chat-dock-live = Live
chat-dock-row-light-on-tip = Mark new messages (on). Click for mentions only
chat-dock-row-light-off-tip = Mentions only. Click to mark new messages too
chat-dock-row-mark-mentions-only = Mark mentions only
chat-dock-row-mark-new = Mark new messages
chat-dock-row-close-tip = Close this chat
chat-dock-close-name = Close { $name }
chat-dock-panel-not-found = No channel by that name. Try a Twitch name or a channel link.
chat-dock-panel-is-watching = That is the stream you are watching.
chat-dock-open-chats = Open chats
chat-dock-panel-find-placeholder = Find or add a chat
chat-dock-panel-find-label = Find a chat, or type a channel to add
chat-dock-panel-watching = Watching
chat-dock-panel-docked = Docked
chat-dock-panel-empty = Dock a chat to keep it open beside the stream, live or offline. Type a channel above, or pick Dock chat in any chat's menu.
chat-dock-panel-following-live = Following · live
chat-dock-panel-offline = Offline
chat-dock-panel-all-channels = All channels
chat-dock-panel-searching = Searching
chat-dock-panel-dock-typed = Dock <name>{ $name }</name>
chat-dock-tab-on-platform = { $name } on { $platform }
chat-dock-tab-watching = { $name } on { $platform }, the stream you are watching
chat-dock-tabs-fold = Fold the tabs
chat-dock-tabs-show-all = Show every tab
chat-dock-tabs-add = Add a chat

# Settings: chatter highlights, channel picker, chat profiles, chat previews
built-in-highlights-settings-first-time-glint = First-time glint
channel-picker-no-channels = No channels found.
channel-picker-type-to-search = Type to search, or pick a live follow.
chat-profiles-settings-untitled = Untitled Profile
chat-profiles-settings-custom = Custom Profile
# { $name } is the name of the profile that was duplicated
chat-profiles-settings-copy-name = { $name } Copy
chat-preview-play-again = Play again
chat-preview-play-again-label = Play the preview again
chat-preview-deleted-strikethrough = crossed out and faded, with the reason in red
chat-preview-deleted-dimmed = faded, with no reason shown
chat-preview-deleted-italic = in muted italics, with a tag for what happened
chat-preview-deleted-keep = left exactly as it was sent
chat-preview-deleted-hidden = removed from chat
chat-preview-clutch = that clutch was unreal
chat-preview-free-subs = free subs at the link in my bio
chat-preview-boss = gg, that boss had no chance
chat-preview-villain = the ending is a twist, she was the villain
chat-preview-emote-boss = that boss was
chat-preview-emote-for-him = for him
chat-preview-emote-thought = i really thought we had it
chat-preview-emote-off = emotes on their own
chat-preview-emote-under = the word in small print under each emote
chat-preview-emote-after = the word right after each emote
chat-preview-emote-chips = each emote and its word in a small pill
# { $step } is the timeout length or action the slider was let go on
chat-preview-mod-slider-released = let go on { $step }; nothing is sent from the preview
chat-preview-mod-slider-drag = drag the left edge of { $name }'s message to the right
# { $action } is a short phrase such as "ban pixelfox"
chat-preview-nothing-sent = { $action }; nothing is sent from the preview
# { $label } is the button that was clicked, { $name } the chatter whose line it was
chat-preview-line-clicked = clicked { $label } on { $name }'s line
chat-preview-that-chatter = that chatter
chat-preview-line-hover = point at a line for its buttons; scroll over the timeout to change its length
chat-preview-line-always = one click on a line's button acts on that chatter; scroll over the timeout to change its length
chat-preview-hover-caption = the buttons that show in the corner of the message under your pointer
chat-preview-hover-ban = ban { $name }
chat-preview-hover-timeout = time out { $name } for { $length }
chat-preview-hover-delete = delete { $name }'s message
chat-preview-hover-pin = pin the message
chat-preview-hover-copy = copy the message
chat-preview-hover-reply = reply to { $name }
chat-preview-copy-message = Copy message
chat-preview-layout-caption = how messages sit in your chat
chat-preview-first-time = first time catching this live, hi chat
chat-preview-gift-caption = a gift sub in your chat
chat-preview-welcome = welcome to the club
chat-preview-gift-line = <from>{ $from }</from> gifted a subscription to <to>{ $to }</to>!
chat-preview-redemption-gradient = a highlighted message, in a banded wash
chat-preview-redemption-solid = a highlighted message, in one even tint
chat-preview-redemption-edge = a highlighted message, with a bar down its left side
chat-preview-redeemed = Redeemed Highlight My Message
chat-preview-gg-chat = GG chat, best stream all week
chat-preview-mention-caption = a mention, and one inside a /me message
chat-preview-high-fives = high-fives <who>{ $name }</who>
chat-preview-mark-evening = evening chat
chat-preview-mark-mention = @you did you catch that play?
chat-preview-mark-sub = subscribed for 6 months!
chat-preview-mark-drops = Drops are live, link in the panels
chat-preview-mark-clutch-though = that clutch though
chat-preview-mark-schedule = schedule is in the about tab
chat-preview-mark-raid = is raiding with 120 viewers
chat-preview-mark-hydrate = hydrate check
chat-preview-mark-first-time = first time here, hi!
chat-preview-mark-redeemed = redeemed Hydrate
chat-preview-mark-queue = back to the queue
chat-preview-mark-one-more = one more game
chat-preview-mark-locked-in = he is so locked in
chat-preview-marks-on = ticks mark what is above, while you read back
chat-preview-marks-off = no kinds are on
chat-preview-room-followers-label = Followers-only chat (10 minutes)
chat-preview-room-followers-compact = Followers-only (10m)
chat-preview-room-followers-short = Followers 10m
chat-preview-room-followers-detail = Only accounts that have followed for 10 minutes can chat.
chat-preview-room-slow-label = Slow mode (30 seconds)
chat-preview-room-slow-compact = Slow mode (30s)
chat-preview-room-slow-short = Slow 30s
chat-preview-room-slow-detail = Chatters wait 30 seconds between messages.
chat-preview-room-prompt = You can chat in 4 minutes
chat-preview-room-prompt-short = Chat in 4m
chat-preview-room-chip-caption = a followers-only room in slow mode; hover the chip for both
chat-preview-room-prompt-caption = a 10-minute followers-only room you followed 6 minutes ago
chat-preview-hello-chat = hello chat
chat-preview-badges-all-off = Every badge in this sample is turned off
# { $list } is a list of badge sources such as "Twitch, FFZ and Chatterino"
chat-preview-badges-from = Sample badges from { $list }
chat-preview-inbox-right = the inbox under a right thumb
chat-preview-inbox-left = the inbox on the left, the chat menu on the right
chat-preview-mention-you = @you that clutch was unreal
chat-preview-reply-you = right? best play of the night
chat-preview-mention-row-hold = a mention and a reply to you, tinted the whole time
chat-preview-mention-row-flash = a mention and a reply to you after the flash

# Drops and emote sets
channel-picker-modal-title = Choose a channel
channel-picker-modal-checking = Checking who's live...
channel-picker-modal-load-failed = Couldn't load channels.
channel-picker-modal-nothing-title = Nothing to earn this on right now
channel-picker-modal-nothing-acl = This reward only drops on its participating channels while they're live. None are right now, so check back later.
channel-picker-modal-nothing-open = No one is streaming { $game } right now. Check back later.
channel-picker-modal-live = LIVE
drops-inventory-tab-connect-tip = Open the account-connection page in your browser, where you're already signed in to Twitch and the game.
drops-inventory-tab-connect = Connect account
drops-inventory-tab-status-active = Active
drops-inventory-tab-status-upcoming = Upcoming
drops-inventory-tab-status-expired = Expired
drops-inventory-tab-empty-title = No Inventory Items
drops-inventory-tab-empty-body = Your drops inventory is empty. Start watching streams with drops enabled to earn rewards!
drops-inventory-tab-stat-total = Total Drops
drops-inventory-tab-stat-claimed = Claimed
drops-inventory-tab-stat-ready = Ready to Claim
drops-inventory-tab-stat-in-progress = In Progress
drops-inventory-tab-search-placeholder = Search games or campaigns
drops-inventory-tab-filter-aria = Filter drops
drops-inventory-tab-filter-all = All Drops
drops-inventory-tab-filter-expired = Expired Campaigns
drops-inventory-tab-auto-claim-tip = Claims each drop, and opens each mystery reward, as soon as it's ready. Off, finished drops wait here for you to claim.
drops-inventory-tab-auto-claim = Claim automatically
drops-inventory-tab-completed-title = Completed Drops
drops-inventory-tab-completed-count =
    { $count ->
        [one] { $count } drop you've earned across all campaigns
       *[other] { $count } drops you've earned across all campaigns
    }
drops-inventory-tab-completed-total = { $count } total
drops-inventory-tab-no-match = No items match your filters
drops-inventory-tab-campaigns =
    { $count ->
        [one] { $count } campaign
       *[other] { $count } campaigns
    }
drops-inventory-tab-drops-claimed =
    { $count ->
        [one] { $claimed }/{ $count } drop claimed
       *[other] { $claimed }/{ $count } drops claimed
    }
drops-inventory-tab-link-to-claim = { $count } link to claim
drops-inventory-tab-to-claim = { $count } to claim
drops-inventory-tab-claim-all-tip =
    { $count ->
        [one] Claim { $count } drop for { $game }
       *[other] Claim all { $count } drops for { $game }
    }
drops-inventory-tab-claiming = Claiming...
drops-inventory-tab-claim-all = Claim All
drops-inventory-tab-in-progress-count = { $count } in progress
drops-inventory-tab-ended-early = Ended early
drops-inventory-tab-campaign-progress = Campaign Progress
drops-inventory-tab-campaign-drops =
    { $count ->
        [one] { $claimed }/{ $count } drop
       *[other] { $claimed }/{ $count } drops
    }
drops-inventory-tab-ready-bang = Ready to claim!
drops-inventory-tab-requires-special = Requires gift/sub or special action
drops-inventory-tab-subscribe = Subscribe
drops-inventory-tab-event-only = Event Only
drops-inventory-tab-expired-tip = Campaign expired - claim before it's gone!
drops-stats-tab-empty-title = No Statistics Yet
drops-stats-tab-empty-body = Start collecting drops to see your statistics here.
drops-stats-tab-drops-claimed = Drops Claimed
drops-stats-tab-channel-points = Channel Points
drops-stats-tab-available-campaigns = Available Campaigns
drops-stats-tab-in-progress = In Progress
drops-stats-tab-collecting = Currently Collecting
drops-stats-tab-channel = Channel
drops-stats-tab-campaign = Campaign
drops-stats-tab-current-drop = Current Drop
drops-stats-tab-progress = Progress
drops-stats-tab-idle = Not currently earning any drops. Pick a game and watch to earn.
game-card-drop = Drop
game-card-ready = { $count } READY
game-card-done = DONE
game-card-favorite = Add to favorites
game-card-unfavorite = Remove from favorites
game-card-time-left = { $time } left
game-card-all-collected = All rewards collected
game-card-campaigns =
    { $count ->
        [one] { $count } campaign
       *[other] { $count } campaigns
    }
game-card-events =
    { $count ->
        [one] { $count } event
       *[other] { $count } events
    }
game-card-drops =
    { $count ->
        [one] { $count } drop
       *[other] { $count } drops
    }
game-card-in-progress-tip = Drops in progress
game-card-time-based-tip =
    { $count ->
        [one] { $count } time-based drop
       *[other] { $count } time-based drops
    }
game-card-paid-tip =
    { $count ->
        [one] { $count } subscription/paid drop
       *[other] { $count } subscription/paid drops
    }
game-card-collected = { $count } collected
game-detail-panel-unlock-gift = Gift a subscription in a participating channel to unlock this reward.
game-detail-panel-unlock-prime = Subscribe with Prime in a participating channel to unlock this reward.
game-detail-panel-unlock-subscribe = Subscribe to a participating channel to unlock this reward.
game-detail-panel-unlock-cheer = Cheer bits in a participating channel to unlock this reward.
game-detail-panel-unlock-follow = Follow a participating channel to unlock this reward.
game-detail-panel-unlock-other = Can't be earned by watching. This reward unlocks through a subscription, gift, or special action for its campaign.
game-detail-panel-kind-badge = Badge
game-detail-panel-kind-emote = Emote
game-detail-panel-kind-mystery = Mystery
game-detail-panel-kind-item = Item
game-detail-panel-collect = Collect
game-detail-panel-campaigns-active =
    { $count ->
        [one] { $count } campaign active
       *[other] { $count } campaigns active
    }
game-detail-panel-event-campaigns =
    { $count ->
        [one] { $count } event campaign
       *[other] { $count } event campaigns
    }
game-detail-panel-connect-tip = Open the account-connection page in your browser, where you're already signed in to Twitch and the game.
game-detail-panel-connect = Connect account
game-detail-panel-how-to-unlock = How to unlock
game-detail-panel-reward-from = { $name } · { $kind } · from { $from }
game-detail-panel-rewards = Rewards
game-detail-panel-earned = { $earned }/{ $total } earned
game-detail-panel-event-special = Event / Special
game-detail-panel-drop-in-progress = Drop in progress
game-detail-panel-currently-earning = Currently earning
game-detail-panel-drops-count =
    { $count ->
        [one] { $count } drop
       *[other] { $count } drops
    }
game-detail-panel-starting = Starting...
game-detail-panel-waiting = Waiting for progress update...
game-detail-panel-active-campaigns = Active Campaigns
game-detail-panel-remaining = { $count } remaining
game-detail-panel-completed-campaigns = Completed Campaigns
game-detail-panel-done = { $count } done
game-detail-panel-no-campaigns = No active campaigns for this game right now.
game-detail-panel-collection = Your Collection
game-detail-panel-items =
    { $count ->
        [one] { $count } item
       *[other] { $count } items
    }
game-detail-panel-ready-bang = Ready to claim!
game-detail-panel-claim = Claim
game-detail-panel-type-mixed = Mixed
game-detail-panel-type-subscribe = Subscribe
game-detail-panel-type-event-only = Event Only
game-detail-panel-type-special = Special
game-detail-panel-type-completed = Completed
game-detail-panel-watch-tip-acl = Pick a participating channel to watch
game-detail-panel-watch-tip-categories = Watch a stream in a category that counts for this drop
game-detail-panel-watch-tip-game = Watch { $game } to earn this drop
game-detail-panel-subscribe-tip-acl = See which participating channels are live, then subscribe on one
game-detail-panel-subscribe-tip-game = See who is live in { $game }, then subscribe on one
game-detail-panel-channels = Channels
game-detail-panel-earning = Earning
game-detail-panel-not-started = Not started
game-detail-panel-gives = gives { $name }
game-detail-panel-random = 1 of { $count } at random
game-detail-panel-next-reward = next: <name>{ $reward }</name> in { $minutes }m
game-detail-panel-all-reached =
    { $count ->
        [one] All { $count } reward reached
       *[other] All { $count } rewards reached
    }
game-detail-panel-status-claimed = claimed
game-detail-panel-status-earned = earned
game-detail-panel-status-ready = ready
game-detail-panel-claim-named = Claim { $name }
partial-retry-inventory-in = Twitch didn't send your drop progress. Trying again in { $seconds } s.
partial-retry-inventory-now = Twitch didn't send your drop progress. Trying again now.
partial-retry-campaigns-in = Twitch didn't send the drops list. Trying again in { $seconds } s.
partial-retry-campaigns-now = Twitch didn't send the drops list. Trying again now.
partial-notice-retry-now = Retry now
inventory-stale-pill-text = Showing your saved progress while Twitch catches up
emote-sets-session-expired = Your 7TV session expired. Reconnect your 7TV account.
emote-sets-action-failed = Action failed
emote-sets-link-copied = Emote link copied
emote-sets-open-on-seventv = Open on 7tv.app
add-emotes-drawer-sort-trending = Trending
add-emotes-drawer-sort-top = Top
add-emotes-drawer-sort-newest = Newest
add-emotes-drawer-add-failed-name = Could not add emote (name may already be in the set)
add-emotes-drawer-add-failed = Could not add emote
add-emotes-drawer-not-found = Could not find that emote
add-emotes-drawer-resolve-failed = Could not resolve emote
add-emotes-drawer-title = Add emotes
add-emotes-drawer-to-set = to { $name }
add-emotes-drawer-search-placeholder = Search 7TV emotes, or paste a 7tv.app link
add-emotes-drawer-resolve = Resolve this link / id
add-emotes-drawer-filter-animated = Animated
add-emotes-drawer-filter-zero-width = Zero-width
add-emotes-drawer-filter-exact = Exact
add-emotes-drawer-none = No emotes found.
add-emotes-drawer-added = Added
add-emotes-drawer-add-custom-name = Add with custom name
add-emotes-drawer-alias-mark = aA
add-emotes-drawer-upload = Can't find it? Upload a new emote on 7tv.app, then search for it here.
channel-workspace-tab-emotes = Emotes
channel-workspace-tab-sets = Sets
channel-workspace-tab-editors = Editors
channel-workspace-view-only = View only. You don't have permission to change this channel's emotes.
channel-workspace-no-set-short = No set
channel-workspace-active = active
channel-workspace-personal = personal
channel-workspace-add-emotes = Add emotes
channel-workspace-no-set = This channel has no emote set yet.
channel-workspace-no-set-create = This channel has no emote set yet. Create one from the Sets tab.
editors-panel-user-not-found = Couldn't find a 7TV user for "{ $name }"
editors-panel-invited = Invited { $name } as an editor
editors-panel-add-failed = Could not add editor
editors-panel-lookup-placeholder = Twitch username or id
editors-panel-invite = Invite
editors-panel-add-editor = Add editor
editors-panel-accept-note = Editors must accept the invite before they can make changes.
editors-panel-none = No editors yet.
editors-panel-state-pending = invite pending
editors-panel-state-declined = declined
editors-panel-state-editor = editor
editors-panel-perm-emotes = Emotes
editors-panel-perm-sets = Sets
editors-panel-revoke = Revoke: { $label }
editors-panel-grant = Grant: { $label }
editors-panel-confirm-remove = Confirm remove editor
editors-panel-remove = Remove editor
emote-detail-original = original: { $name }
emote-detail-by = by { $name }
emote-detail-animated = Animated
emote-detail-overlay = Overlay
emote-detail-nsfw = NSFW
emote-detail-channel-count =
    { $count ->
        [one] { $count } channel
       *[other] { $count } channels
    }
emote-detail-rename = Rename
emote-detail-unset-overlay = Unset overlay
emote-detail-make-overlay = Make overlay (zero-width)
emote-detail-remove-confirm = Remove?
emote-detail-add-to = Add to: { $name }
emote-detail-choose-set = Choose a set
emote-detail-added = Added
emote-detail-loading-channels = Loading your channels…
emote-detail-connect-to-add = Connect your 7TV account to add this emote to a channel you edit.
emote-detail-connect-and-edit = Connect your 7TV account and be an editor of a channel to add this emote from here.
emote-detail-connect-seventv = Connect 7TV
emote-detail-emote-added = Emote added
emote-detail-add-to-channel = Add to a channel you edit
emote-detail-channel = Channel
emote-detail-channel-self = { $name } (you)
emote-detail-set = Set
emote-detail-no-permission = You don't have permission to edit emotes on { $name }.
emote-grid-remove-failed = Could not remove emote
emote-grid-rename-failed = Could not rename emote
emote-grid-update-failed = Could not update emote
emote-grid-filter-placeholder = Filter emotes in this set
emote-grid-no-match = No emotes match that filter.
emote-grid-empty = This set is empty.
emote-grid-previous-page = Previous page
emote-grid-next-page = Next page
emote-grid-overlay = overlay
emote-grid-confirm-remove = Confirm remove
emote-grid-unset-overlay = Unset overlay
emote-grid-make-overlay = Make overlay (zero-width)
emote-grid-rename = Rename
sets-panel-new-set-placeholder = New set name
sets-panel-create = Create
sets-panel-new-set = New set
sets-panel-none = No emote sets on this channel yet.
sets-panel-capacity = capacity { $value }
sets-panel-active = active
sets-panel-set-active-tip = Set as active set for this channel
sets-panel-set-active = Set active
sets-panel-edit-capacity = Edit capacity
sets-panel-rename-set = Rename set
sets-panel-confirm-delete = Confirm delete set
sets-panel-delete-set = Delete set

# Chat: drops bar and drawer, emote palette window, global chat search, AutoMod held rows, image uploads, link previews, manage channel window, moderator logs, mod slider
creator-chip-twitch-profile = Twitch profile
creator-chip-site-profile = { $site } profile
# The emote's creator: "by Name"
creator-chip-by = by { $name }
# The lip's spoken line when the lead reward waits on a linked game account
drops-chat-bar-spoken-link = { $name }, link account to claim
drops-chat-bar-rewards-here = { $count } rewards to earn here
drops-chat-bar-rewards-spoken = { $count } rewards to earn on this channel
drops-chat-bar-preview-name = Rust hoodie
# Must start with the time (a number and d, h or m), then a space and the rest
drops-chat-bar-preview-status = 12m to watch
drops-chat-bar-preview-spoken = Rust hoodie, 12 minutes left
drops-chat-bar-claim = Claim
drops-chat-bar-claiming = Claiming
drops-chat-bar-ready = Ready
drops-chat-bar-link-to-claim = Link account to claim
drops-chat-bar-tuck-away = Tuck the drops bar away
# { $spoken } is the reward line, for example "Rust hoodie, 12 minutes left"
drops-chat-bar-hairline-aria = { $spoken }. Show the drops bar
drops-chat-bar-show = Show the drops bar
drops-chat-bar-tuck-until-new = Tuck away until something new
drops-chat-bar-more =
    { $count ->
        [one] { $count } more on this channel
       *[other] { $count } more on this channel
    }
drops-chat-bar-click-for-all = Click for all
drops-drawer-title = Drops on this channel
drops-drawer-left = { $count } left
# For example "1 of 3" rewards claimed
drops-drawer-progress = { $claimed } of { $total }
# { $time } is a short time such as 12m
drops-drawer-time-left = <time>{ $time }</time> left
drops-drawer-claimed = Claimed
drops-drawer-claiming = Claiming
drops-drawer-ready-to-claim = Ready to claim
drops-drawer-link-game-account = Link your game account to claim
drops-drawer-watched-waiting = Watched, waiting on Twitch
drops-drawer-minutes-watched = { $current } of { $required } min watched
emote-palette-window-title = Emotes
emote-palette-window-unpin = Unpin from top
emote-palette-window-keep-on-top = Keep on top
# Search words such as from: and in: stay in English because the search reads them
global-chat-search-modal-tip-from = Messages from a user (comma for several)
global-chat-search-modal-tip-in = Limit to one open channel, e.g. in:forsen
global-chat-search-modal-tip-is = One kind of message: sub, highlighted, reply, mention, cheer-msg
global-chat-search-modal-tip-badge = Sender wears a badge, e.g. badge:moderator
global-chat-search-modal-tip-link = Messages containing a link
global-chat-search-modal-tip-regex = Regular expression (quote spaces)
global-chat-search-modal-tip-not = Leave out the next word, e.g. !from:nightbot
global-chat-search-modal-search-failed = Search failed
global-chat-search-modal-matches-limit = { $limit }+ matches
global-chat-search-modal-matches =
    { $count ->
        [one] { $count } match
       *[other] { $count } matches
    }
global-chat-search-modal-aria = Search all open chats
global-chat-search-modal-title = Global chat search
global-chat-search-modal-no-open-chats = No open chats
global-chat-search-modal-open-chats =
    { $count ->
        [one] { $count } open chat
       *[other] { $count } open chats
    }
# Keyboard hint for the arrow keys
global-chat-search-modal-up-down = Up/Down
global-chat-search-modal-close = Close global chat search
global-chat-search-modal-placeholder = Search messages across open chats (from:, in:, is:sub, badge:, regex:)
global-chat-search-modal-input-aria = Search across all open chats
global-chat-search-modal-clear = Clear search query
global-chat-search-modal-scope = Channel scope
global-chat-search-modal-all-open = All open chats
global-chat-search-modal-none-to-search = No open chats to search right now.
global-chat-search-modal-searching = Searching...
global-chat-search-modal-no-matches = Nothing in recent history matches.
held-message-row-held = Held by AutoMod
held-message-row-allowing = Allowing…
held-message-row-allow = Allow
held-message-row-denying = Denying…
held-message-row-deny = Deny
hover-pause-chip-resume = Resume chat
image-upload-section-edit-hint-delete = Tap a picture to delete it.
image-upload-section-edit-hint-mixed = Tap a picture to delete it. Hosts marked with a bin delete the file; the others keep theirs, so their links still work.
image-upload-section-edit-hint-remove = Tap a picture to remove it from this list. The host keeps the file, so its link still works.
image-upload-section-uploading = Uploading to { $host }…
image-upload-section-uploading-generic = Uploading to the host…
image-upload-section-choose = Choose an image
image-upload-section-formats = JPG, PNG, GIF or WebP
image-upload-section-formats-limit = JPG, PNG, GIF or WebP, up to { $max } MB
image-upload-section-uploads = Uploads
image-upload-section-open-manager = Open the uploads manager
image-upload-section-show-as = Show uploads as
image-upload-section-view-pictures = Pictures
image-upload-section-view-details = Details
image-upload-section-open-folder = Open folder
image-upload-section-title = Image uploads
image-upload-section-up-to-mb = Up to { $max } MB
# { $hours } is how many hours an upload's link lasts
image-upload-section-links-last = Links last { $hours } h
image-upload-section-links-expire = Links expire
image-upload-section-kept = Kept
image-upload-section-deletable = Deletable
image-upload-section-where = Where uploads go
image-upload-section-delete-picture = Delete this picture
image-upload-section-remove-picture = Remove this picture from the list
image-upload-section-send-again-insert = Send this picture again and insert its new link
image-upload-section-insert-picture-link = Insert this picture's link
image-upload-section-uploaded = Uploaded { $when }
image-upload-section-send-it-again = Send it again for a fresh link
image-upload-section-send-again-short = Send again and insert
image-upload-section-insert-link = Insert link
image-upload-section-send-again-fresh = Send again for a fresh link
image-upload-section-delete-from = Delete from { $host }
image-upload-section-remove-tip = Remove from this list (the host keeps the file)
image-upload-section-remove-from-list = Remove from list
link-preview-card-load = Load preview · { $host }
link-preview-card-always-trust = Always trust { $host }
link-preview-card-unavailable = No preview available · { $host }
link-preview-card-youtube-video = YouTube video
# { $shown } is a short follower count such as 1.2K
link-preview-card-followers = · { $shown } followers
# { $shown } is a short view count such as 1.2K
link-preview-card-views = { $shown } views
link-preview-card-twitch-vod = Twitch VOD
link-preview-card-twitch-clip = Twitch clip
link-preview-card-online = <n>{ $count }</n> Online
link-preview-card-members = <n>{ $count }</n> Members
link-preview-card-join = Join
link-preview-card-linked-image = Linked image
manage-channel-window-blocked-terms = Blocked terms
manage-channel-window-unban-requests = Unban requests
manage-channel-window-title = Manage channel
# The page picker in the window header
manage-channel-window-page = Page
manage-channel-window-back-to-panel = Back to the panel
moderation-group-title = Moderation
moderation-group-mod-room = Mod room
moderation-group-mod-room-detail = Encrypted mod chat
moderation-group-announce = Announce
moderation-group-unban-requests = Unban requests
moderation-group-stop-nuke = Stop running nuke
moderation-group-stopped-nukes =
    { $count ->
        [one] Stopped { $count } running nuke
       *[other] Stopped { $count } running nukes
    }
moderation-group-stop-failed = Could not stop it
# { $count } is how many nukes are running
moderation-group-stop-count = Stop { $count }
moderation-group-unpin-message = Unpin message
moderation-group-unpinned = Message unpinned
moderation-group-nothing-pinned = Nothing pinned right now
moderation-group-unpin = Unpin
moderation-group-blocked-terms = Blocked terms
moderation-group-clear-everyone = Clear everyone's chat?
moderation-group-chat-cleared = Chat cleared
moderation-group-clear-failed = Could not clear chat
moderation-group-clear-chat = Clear chat
# Short for messages, after a ban or removal
mod-logs-widget-msgs =
    { $count ->
        [one] { $count } msg
       *[other] { $count } msgs
    }
mod-logs-widget-banned = Banned
mod-logs-widget-timed-out = Timed out
mod-logs-widget-removed = Removed
mod-logs-widget-message-deleted = Message deleted
mod-logs-widget-chat-cleared = Chat cleared
mod-logs-widget-unbanned = Unbanned
mod-logs-widget-timeout-lifted = Timeout lifted
mod-logs-widget-warned = Warned
mod-logs-widget-vip-granted = VIP granted
mod-logs-widget-vip-removed = VIP removed
mod-logs-widget-modded = Modded
mod-logs-widget-unmodded = Unmodded
mod-logs-widget-raid-started = Raid started
mod-logs-widget-raid-cancelled = Raid cancelled
mod-logs-widget-emote-only-on = Emote-only on
mod-logs-widget-emote-only-off = Emote-only off
mod-logs-widget-followers-only-on = Followers-only on
mod-logs-widget-followers-only-off = Followers-only off
mod-logs-widget-subs-only-on = Subs-only on
mod-logs-widget-subs-only-off = Subs-only off
mod-logs-widget-slow-mode-on = Slow mode on
mod-logs-widget-slow-mode-off = Slow mode off
mod-logs-widget-unique-chat-on = Unique-chat on
mod-logs-widget-unique-chat-off = Unique-chat off
mod-logs-widget-blocked-term-added = Blocked term added
mod-logs-widget-blocked-term-removed = Blocked term removed
mod-logs-widget-permitted-term-added = Permitted term added
mod-logs-widget-permitted-term-removed = Permitted term removed
mod-logs-widget-unban-approved = Unban approved
mod-logs-widget-unban-denied = Unban denied
# The label of a moderation action Twitch sent that has no name of its own
mod-logs-widget-action = action
mod-logs-widget-unban-aria = Unban { $name }
mod-logs-widget-lift-aria = Lift the timeout on { $name }
mod-logs-widget-this-chatter = this chatter
mod-logs-widget-unban = Unban
mod-logs-widget-lift-timeout = Lift timeout
mod-logs-widget-view-profile = View { $name }'s profile
mod-logs-widget-no-events = No events
mod-logs-widget-title = Moderator Logs
mod-logs-widget-combine = Combine into one list
mod-logs-widget-split = Split into a column per channel
# { $label } is the name of a plugin's column
mod-logs-widget-dock-hide = Hide { $label }
mod-logs-widget-dock-show = Show { $label } in this pane
mod-logs-widget-settings = Moderation settings
mod-logs-widget-clear = Clear logs (also clears saved history for these channels)
mod-logs-widget-empty = No moderation events yet
mod-slider-drag-right = Drag right to act
mod-slider-let-go-to-cancel = Let go to cancel
# Added after the step name, so it starts with a comma
mod-slider-hold-for-ban = , hold for Ban

# Chat: moderation tags, polls and predictions, stream manager, songs, translation
moderation-tag-timed-out = Timed out
moderation-tag-banned = Banned
moderation-tag-deleted = Deleted
moderation-tag-timed-out-for = Timed out for { $length }
moderation-tag-strike-timeout-for-by = [timed out for { $length } by { $name }]
moderation-tag-strike-timeout-for = [timed out for { $length }]
moderation-tag-strike-timeout-by = [timed out by { $name }]
moderation-tag-strike-timeout = [timed out]
moderation-tag-strike-ban-by = [banned by { $name }]
moderation-tag-strike-ban = [banned]
moderation-tag-strike-deleted-by = [deleted by { $name }]
moderation-tag-strike-deleted-mod = [deleted by mod]
moderation-tag-tip-by = By { $name }
moderation-tag-tip-reason = Reason: { $reason }
moderation-tag-spoken-by-reason = { $what } by { $name }. Reason: { $reason }
moderation-tag-spoken-by = { $what } by { $name }
moderation-tag-spoken-reason = { $what }. Reason: { $reason }
own-send-row-sending = Sending…
own-send-row-held = Held for moderator review
own-send-row-not-sent = Not sent: { $reason }
own-send-row-not-posted = Twitch did not post it
own-send-row-may-not-have-posted = May not have posted
own-send-row-resend = Resend
own-send-row-put-in-box = Put in box
own-send-row-restore = Restore
timeout-details-reason = Reason: <bdi>{ $reason }</bdi>
timeout-details-by = Timed out by <bdi>{ $name }</bdi>
paint-name-tip-label = 7TV paint: { $name }
pinned-bar-collapse = Collapse pinned message
pinned-bar-unpin = Unpin message
pinned-bar-pinned-by = Pinned by
manager-kit-open-larger = Open larger
manager-kit-hint-start = start
manager-kit-hint-close = close
manager-kit-starting = Starting
manager-kit-started = Started
manager-store-no-answer = Twitch did not answer.
poll-prediction-composer-problem-question = Add a question
poll-prediction-composer-problem-min-choices = { $min ->
    [one] Add at least { $min } choice
   *[other] Add at least { $min } choices
}
poll-prediction-composer-problem-min-outcomes = { $min ->
    [one] Add at least { $min } outcome
   *[other] Add at least { $min } outcomes
}
poll-prediction-composer-problem-too-long = Shorten what is over its count
poll-prediction-composer-kind-aria = Poll or prediction
poll-prediction-composer-poll = Poll
poll-prediction-composer-prediction = Prediction
poll-prediction-composer-question = Question
poll-prediction-composer-recent-tip = Reuse a recent one
poll-prediction-composer-recent = Recent
poll-prediction-composer-title-poll-hint = What should we play next?
poll-prediction-composer-title-prediction-hint = Do we win this one?
poll-prediction-composer-choices = Choices
poll-prediction-composer-outcomes = Outcomes
poll-prediction-composer-runs-for = Runs for
poll-prediction-composer-duration-aria = How long it runs
poll-prediction-composer-extra-votes = Extra votes with channel points
poll-prediction-composer-per-vote = per vote
poll-prediction-composer-preview-poll = Your question
poll-prediction-composer-preview-prediction = Your prediction
poll-prediction-composer-option = Option { $n }
poll-prediction-composer-option-of = Option { $n } of { $total }
poll-prediction-composer-remove-option = Remove option { $n }
poll-prediction-composer-start-poll = Start poll
poll-prediction-composer-start-prediction = Start prediction
poll-prediction-composer-title-poll = Start a poll
poll-prediction-composer-title-prediction = Start a prediction
reason-picker-label = { $title }: pick a reason
reason-picker-no-reason = No reason
reason-picker-write = Write a reason
song-card-open-tip = Open in Your songs
song-card-search-on = Search on
song-result-card-open-label = { $title } by { $artist }. Open in Your songs
song-result-card-open-tip = Open in Your songs
song-result-card-open-in = Open in { $name }
listening-words-lemme-hear-that = Lemme hear that
listening-words-ears-up = Ears up
listening-words-locked-in = Locked in
listening-words-vibing = Vibing
listening-words-catching-the-vibe = Catching the vibe
listening-words-ooh-whats-this = Ooh, what's this
listening-words-say-less = Say less
listening-words-tuning-in = Tuning in
listening-words-hold-up-listening = Hold up, listening
listening-words-picking-up-the-melody = Picking up the melody
listening-words-let-me-cook = Let me cook
listening-words-cooking = Cooking
listening-words-digging = Digging through the crates
listening-words-running-it-down = Running it down
listening-words-checking-receipts = Checking the receipts
listening-words-hold-that-thought = Hold that thought
listening-words-almost-got-it = Almost got it
listening-words-putting-a-name = Putting a name to it
listening-words-found-it = Found it
listening-words-got-it = Got it
listening-words-thats-the-one = That's the one
listening-words-here-it-is = Here it is
listening-words-banger-found = Banger found
listening-words-couldnt-catch-it = Couldn't catch it
listening-words-mystery = That one's a mystery
listening-words-no-clue = No clue on this one
listening-words-didnt-catch = Didn't catch that
stack-marks-hype = Hype train
stack-marks-prediction = Prediction
stack-marks-poll = Poll
stack-marks-drop = Drop
stack-marks-channel-pin = Pinned message
stack-marks-mention = Mention
stack-marks-charity = Fundraiser
stack-marks-mention-pins = Pinned mentions
stack-marks-label = { $name }: { $note }
stream-info-preview-verified = Verified
stream-info-preview-live = LIVE
stream-info-preview-offline = Offline
stream-info-preview-viewers = viewers
stream-info-preview-your-title = Your title
stream-info-preview-live-viewers = { $count ->
    [one] Live, { $shown } viewer
   *[other] Live, { $shown } viewers
}
title-emoji-picker-cat-smileys = Smileys
title-emoji-picker-cat-people = People
title-emoji-picker-cat-animals = Animals
title-emoji-picker-cat-food = Food
title-emoji-picker-cat-travel = Travel
title-emoji-picker-cat-activities = Activities
title-emoji-picker-cat-objects = Objects
title-emoji-picker-cat-symbols = Symbols
title-emoji-picker-cat-flags = Flags
title-emoji-picker-results = Results
title-emoji-picker-no-match = No emoji match that
title-emoji-picker-label = Emoji for your title
title-emoji-picker-search = Search emoji
title-emoji-picker-note = Twitch titles take emoji, not Twitch emotes.
unban-requests-page-empty = No one is asking to be unbanned right now.
unban-requests-page-reply-hint = Reply they'll see (optional)
unban-requests-page-reply-label = Reply to { $name }
unban-requests-page-approve-tip = They're unbanned
unban-requests-page-approve = Approve
unban-requests-page-deny-tip = They stay banned
unban-requests-page-deny = Deny
unban-requests-failed = That did not go through
blocked-terms-too-short = Use at least { $min } characters.
blocked-terms-too-long = Keep it to { $max } characters or fewer.
blocked-terms-failed = That did not go through
blocked-terms-not-refreshed = Blocked “{ $phrase }”. The list did not refresh; reopen it to see it.
translation-status-translated-from = Translated from { $language }
translation-status-getting = Getting { $name } { $percent }%
translation-status-translating = Translating
translation-status-already-in = Already in { $language }
translation-status-removed = You removed { $name } from this device, so this chat isn't translated.
translation-status-couldnt-get = Couldn't get { $name }
translation-status-download-again = { $why } Download it again
translation-status-get-again = Get { $name } again
chat-header-layout-platforms-name = Linked chats
chat-header-layout-platforms-about = Chats from other platforms
chat-header-layout-viewers-name = Viewers
chat-header-layout-viewers-about = How many are watching, and who
chat-header-layout-look-name = Look and filter
chat-header-layout-look-about = Your closet, chat profile and filters
chat-header-layout-profile-name = Chat profile
chat-header-layout-profile-about = Switch how chat looks in one press
chat-header-layout-closet-name = Closet
chat-header-layout-closet-about = Switch badges, paint and name color
chat-header-layout-pinned-name = Pinned message
chat-header-layout-pinned-about = Only there while a message is pinned
chat-header-layout-translate-name = Translate
chat-header-layout-translate-about = Read this chat in your language
chat-header-layout-search-name = Search
chat-header-layout-search-about = Find a message or a person
chat-header-layout-popout-name = Pop out
chat-header-layout-popout-about = Open this chat in its own window
global-search-routing-chat-hidden = Chat is hidden in the current layout
scrollbar-mark-layout-mentions = Mentions
scrollbar-mark-layout-highlights = Highlights
scrollbar-mark-layout-pinned = Pinned
scrollbar-mark-layout-announcements = Announcements
scrollbar-mark-layout-subs = Subs
scrollbar-mark-layout-redeems = Redeems
scrollbar-mark-layout-raids = Raids
scrollbar-mark-layout-first-messages = First messages
use-drop-claim-claimed = Drop claimed
use-drop-claim-failed = Could not claim that drop.
mod-line-delete-message = Delete message
mod-line-ban = Ban
mod-line-time-out = Time out { $length }
manager-kit-hint-save = save
manager-kit-hint-back = back
manager-kit-hint-pick = pick
manager-kit-hint-send = send
manager-kit-hint-new-line = new line
manager-kit-saving = Saving
manager-kit-sending = Sending
manager-kit-sent = Sent
stream-manager-panel-title-info = Stream info
stream-manager-panel-title-raid = Raid a channel
stream-manager-panel-title-ads = Ad break
stream-manager-panel-title-rewards = Rewards queue
stream-manager-panel-title-announce = Announce
stream-manager-panel-title = Title
stream-manager-panel-title-hint = What are you streaming?
stream-manager-panel-emoji = Emoji
stream-manager-panel-category = Category
stream-manager-panel-pick-category = Pick a category
stream-manager-panel-search-categories = Search categories
stream-manager-panel-recent-categories = Your recent categories
stream-manager-panel-tags = Tags
stream-manager-panel-remove-tag = Remove { $tag }
stream-manager-panel-add-tag = + Add a tag
stream-manager-panel-language = Language
stream-manager-panel-what-viewers-see = What viewers see
stream-manager-panel-in-sidebar = In the sidebar
stream-manager-panel-in-sidebar-live = In the sidebar, once you are live
stream-manager-panel-picking-up = Picking up your unsaved edit
stream-manager-panel-start-over = Start over
stream-manager-panel-save-failed = Couldn't save. { $line } Your changes are still here.
stream-manager-panel-discard = Discard
stream-manager-panel-info-unreadable = Stream info could not be read right now.
stream-manager-panel-info-retry = Open it again in a moment to try once more.
stream-manager-panel-raid-in = Raid in { $time }
stream-manager-panel-canceling = Canceling
stream-manager-panel-cancel-raid = Cancel raid
stream-manager-panel-raid-now = Raid now
stream-manager-panel-raiding = Raiding <name>{ $name }</name>
stream-manager-panel-raided = Raided { $name }
stream-manager-panel-raid-canceled = Raid canceled
stream-manager-panel-start-raid = Start raid
stream-manager-panel-raid-confirm = Raid { $name }?
stream-manager-panel-raid-note = Your viewers go with you when the countdown ends. You can cancel until then.
stream-manager-panel-search-channel = Search for a channel
stream-manager-panel-next-ad = Next ad in { $time }
stream-manager-panel-snoozing = Snoozing
stream-manager-panel-snoozed = Snoozed
stream-manager-panel-snooze-next-ad = Snooze next ad
stream-manager-panel-run-ad-break = Run ad break
stream-manager-panel-length = Length
stream-manager-panel-ad-length = Ad length
stream-manager-panel-queue-error = Could not read the queue
stream-manager-panel-queue-empty = Nothing waiting
stream-manager-panel-resume = Resume
stream-manager-panel-pause = Pause
stream-manager-panel-completing-all = Completing all
stream-manager-panel-complete-all = Complete all
stream-manager-panel-working = Working
stream-manager-panel-refunded = Refunded
stream-manager-panel-complete = Complete
stream-manager-panel-reject-tip = Refunds the points
stream-manager-panel-reject = Reject
stream-manager-panel-more-waiting = More are waiting; they show here as these clear.
stream-manager-panel-announce = Announce
stream-manager-panel-announced = Announced
stream-manager-panel-your-announcement = Your announcement
stream-manager-panel-color = Color
stream-manager-panel-in-chat = In chat
stream-manager-panel-announcement = Announcement
stream-manager-panel-prediction-locked = Prediction locked
stream-manager-panel-poll-running = Poll running
stream-manager-panel-prediction-running = Prediction running
stream-manager-panel-end = End
stream-manager-panel-lock = Lock
stream-manager-panel-outcome-won = { $outcome } won
stream-manager-panel-refund = Refund
stream-manager-panel-running-now = Running now
stream-manager-panel-open-now = Open now

# Phone: shared pieces, Rewards, You, Watch, Whispers and Settings backup
platform-menu-all = All platforms
platform-menu-platform = Platform
title-controls-cards = Cards
title-controls-list = List
title-controls-layout = Layout
empty-note-pull-to-refresh = Pull down to refresh.
keyboard-dismiss-hide = Hide keyboard
category-tag-rail-search = Search tags
category-tag-rail-tags = Tags
category-tag-sheet-title = Tags
category-tag-sheet-search = Search tags
category-tag-sheet-filter = Filter by tag <b>"{ $tag }"</b>
category-tag-sheet-type-any = Type any tag to filter by it.
channel-hold-open-chat = Open chat
channel-hold-removed = Removed { $name } from queue
channel-hold-added = Added { $name } to queue
channel-hold-remove-from-queue = Remove from queue
channel-hold-add-to-queue = Add to queue
channel-hold-playing = Currently playing
menu-icons-unfavorite = Unfavorite
media-row-live = LIVE
media-row-clip = Clip
mobile-stream-card-live = Live
mobile-stream-card-drops-enabled = Drops enabled
mobile-stream-card-hype-train = Hype train
mobile-stream-card-hype-level = { $name } level { $level }
mobile-stream-card-streak = Watch streak { $count }
mobile-stream-card-drops = DROPS
stream-card-tags-label = Tags
stream-queue-sheet-title = Stream Queue
stream-queue-sheet-button-queued = Stream Queue, { $count } queued
stream-queue-sheet-refresh = Refresh queue live status
stream-queue-sheet-empty = Your queue is empty
stream-queue-sheet-empty-hint = Press and hold any stream card and choose Add to queue to line up what plays next.
stream-queue-sheet-desktop-only = Desktop only
stream-queue-sheet-live-now = Live now
stream-queue-sheet-offline = Offline
stream-queue-sheet-checking = Checking status…
stream-queue-sheet-queued = Queued
stream-queue-sheet-play-now = Play { $name } now
stream-queue-sheet-name-desktop-only = { $name } is Desktop only
stream-queue-sheet-move-up = Move { $name } up
stream-queue-sheet-move-down = Move { $name } down
stream-queue-sheet-remove = Remove { $name } from queue
stream-queue-sheet-advance = Advance when stream ends
stream-queue-sheet-switch-category = Switch on category change
stream-queue-sheet-skip-offline = Skip offline streams
tag-screen-back = Back to Browse
tag-screen-remove = Remove { $tag }
tag-screen-loading-more = Loading more streams
watch-screen-close = Close stream
watch-screen-mute = Mute
watch-screen-unmute = Unmute
watch-screen-show-chat = Show full chat
chat-overlay-chrome-width = Chat width
chat-overlay-chrome-background = Chat background
chat-overlay-chrome-hide = Hide chat
dial-indicator-auto = Auto
dial-indicator-brightness = Brightness
dial-indicator-volume = Volume
dial-indicator-reading = { $axis } { $value }
dial-indicator-zoomed = Zoomed to fill
dial-indicator-fit = Fit to screen
mobile-channel-sheet-videos = Videos
mobile-channel-sheet-clips = Clips
mobile-channel-sheet-live-now = Live now
mobile-channel-sheet-offline = Offline
mobile-channel-sheet-show = Show
mobile-channel-sheet-kind = Kind
mobile-channel-sheet-period = Period
mobile-channel-sheet-load-failed = Could not load these
mobile-channel-sheet-sort = Sort
mobile-channel-sheet-link-copied = Link copied
mobile-channel-sheet-watch-full = Watch full broadcast from here
channel-media-kind-archive = Past broadcasts
channel-media-kind-highlight = Highlights
channel-media-kind-upload = Uploads
channel-media-sort-recent = Recent
channel-media-sort-popular = Popular
channel-media-period-24h = 24 hours
channel-media-period-7d = 7 days
channel-media-period-30d = 30 days
channel-media-period-all = All time
channel-media-empty-archive = No past broadcasts yet
channel-media-empty-highlight = No highlights yet
channel-media-empty-upload = No uploads yet
channel-media-empty-clips = No clips in this period
channel-media-recorded = Recorded { $date }
channel-media-recorded-bare = Recorded
close-video-failed = Could not open this chat in Chats.
mobile-clip-editor-made = Clip made
mobile-clip-editor-failed = Couldn't make a clip
mobile-clip-editor-create = Create clip
mobile-clip-editor-preview-failed = The preview didn't load. You can still trim by the times.
mobile-clip-editor-pause = Pause
mobile-clip-editor-play = Play the selection
mobile-clip-editor-getting-footage = Getting the footage
mobile-clip-editor-making-note = You can close this. If Twitch makes it, it shows up on your Twitch clips page.
mobile-clip-editor-add-title = Add a title to create your clip.
mobile-clip-editor-drag-handles = Drag the handles to trim
mobile-clip-editor-title = Title
mobile-clip-editor-name-placeholder = Name your clip
mobile-clip-editor-making = Making your clip
mobile-clip-editor-link-copied = Link copied
mobile-clip-editor-open-twitch = Open on Twitch
mobile-clip-editor-gave-up = Twitch hasn't finished this clip yet.
mobile-clip-editor-still-rendering = Twitch is still making your clip. It will play here when it is ready.
mobile-clip-editor-twitch-failed = Twitch couldn't make the clip. Try again.
mobile-clip-sheet-title = Clip
pinned-banner-unpin = Unpin message
split-handle-resize = Resize player and chat, tap to reset
vertical-chat-hide = Hide chat
vertical-chat-collapse = Collapse chat
vertical-view-show-chat = Show chat
vertical-view-show-chat-new =
    Show chat, { $count } new { $count ->
        [one] message
       *[other] messages
    }
vertical-view-landscape = Landscape
vertical-view-watch-landscape = Watch landscape
vertical-view-vertical = Vertical
vertical-view-watch-vertical = Watch vertical
vertical-view-ads-note = Vertical plays straight from Twitch, so ads can show.
vertical-view-ad-free-detail = Vertical view plays straight from Twitch. Ads can appear.
watch-tag-line-show-all = Show all { $count } tags
watch-tag-line-count =
    { $count ->
        [one] { $count } tag
       *[other] { $count } tags
    }
whisper-model-thread-empty = No messages yet.
whisper-model-discard = Discard
whisper-model-deleted = Message deleted
whisper-model-edited = edited
whisper-model-show-earlier = Show earlier messages
whisper-model-older-on-twitch = Load older messages from Twitch
whisper-model-loading-older = Loading older messages
whisper-model-older-failed = Older messages did not load.
whisper-model-fallback-reason = Failed to send message. Please try again.
whisper-model-someone = Someone
whisper-model-placeholder = Whisper { $name }
whisper-model-today = Today
whisper-model-yesterday = Yesterday
whisper-model-today-at = Today · { $time }
whisper-inbox-archive-failed = Could not archive that conversation.
whisper-thread-inbox = Inbox
whisper-thread-emotes = Emotes and emoji
whisper-thread-send = Send
settings-backup-today = Today
settings-backup-yesterday = Yesterday
settings-backup-size-bytes =
    { $count ->
        [one] { $count } byte
       *[other] { $count } bytes
    }
settings-backup-size-kb = { $size } KB
settings-backup-first-copy = The first copy is saved the next time a setting changes.
settings-backup-replace-with = Replace current settings with { $day }
settings-backup-restore-day = Restore { $day }
settings-backup-restoring = Restoring…
settings-backup-replace-current = Replace current
settings-backup-restore = Restore
settings-backup-saved-downloads = Saved to Downloads.
settings-backup-imported = Imported { $name }.
settings-backup-saving = Saving…
settings-backup-save-downloads = Save to Downloads
settings-backup-importing = Importing…
settings-backup-import-file = Import a file
settings-screen-unknown-section = Unknown section.
settings-section-daily-copies = Daily copies
settings-desc-streamnook-keeps-a-copy-of-2d7e = StreamNook keeps a copy of your settings each day you use it, for the last 7 days. If your settings ever fail to load, the newest copy is put back on its own.
settings-desc-restored-your-settings-now-match-95d6 = Restored. Your settings now match this day.
settings-row-export = Export
settings-desc-saves-the-file-to-downloads-cb6e = Saves the file to Downloads, or sends it straight to an app.
settings-row-import = Import
settings-desc-replaces-your-settings-with-the-9545 = Replaces your settings with the ones in the file. Your accounts stay signed in.
settings-desc-save-every-setting-to-one-05fe = Save every setting to one file (your accounts stay out of it), or bring one back on this phone or another device.
you-screen-download-failed = Could not open the download page.
you-screen-update-to = Update to { $version }
you-screen-you-are-on = You are on { $version }
you-screen-you-are-on-size = You are on { $version } · { $size } MB
you-screen-inbox = Inbox
you-screen-inbox-whispers = Mentions, replies and whispers
you-screen-inbox-replies = Mentions and replies
you-screen-inbox-unread = Unread in your inbox
you-screen-songs = Songs
you-screen-songs-detail = Every song you identified
you-screen-accounts = Accounts
you-screen-your-twitch = Your Twitch
you-screen-your-clips = Your clips
you-screen-your-clips-detail = Clips you made while watching
you-screen-how-you-watch = How you watch
you-screen-how-you-watch-detail = Your day, week and streaks
you-screen-open-on = Open the app on
rewards-screen-loading-badge = Loading badge
rewards-screen-tab-drops = Drops
rewards-screen-tab-badges = Badges
rewards-screen-connect-failed = Drops connection failed: { $reason }
rewards-screen-title = Rewards
rewards-screen-loading-badges = Loading badges…
rewards-screen-no-badges = No badges available right now.
rewards-screen-all-badges = All badges
rewards-screen-updating-badges = Updating badges
rewards-screen-loading-drops = Loading drops…
rewards-screen-unreachable = Couldn't reach Twitch · Tap to try again
rewards-screen-twitch-drops = Twitch Drops
rewards-screen-approval-note = Twitch asks once before StreamNook can track your drops.
rewards-screen-waiting = Waiting for Twitch…
rewards-screen-approve = Approve on Twitch
rewards-screen-search = Search games or campaigns
rewards-screen-in-progress = In progress
rewards-screen-available-now = Available now
rewards-screen-recently-earned = Recently earned
rewards-screen-added = Added { $date }
rewards-screen-event-duration = Event duration
rewards-screen-more-info = More info
rewards-screen-link-page-failed = Could not open the account link page.
rewards-screen-live-now = Live now
rewards-screen-watch-channel = Watch { $name }
rewards-screen-reward-more = { $name }, more about this reward
rewards-screen-earned = Earned
rewards-screen-find-stream = Find a stream

# Root components: chat rows, chat panel, clip editor and clip player
chat-message-list-label = Chat
# { $name } is a chatter's name
chat-message-view-profile = View { $name }'s profile
chat-message-click-profile = Click to view profile
chat-message-repeat-times = Sent { $count } times
# { $names } is a list of chatter names
chat-message-repeat-also = Also sent by { $names }
chat-message-repeat-also-more = Also sent by { $names } and { $count } more
chat-message-reveal-unlisted = Reveal unlisted 7TV emote { $name }
chat-message-unlisted-tip = Unlisted 7TV emote · Click to reveal
chat-message-unlisted = Unlisted
chat-message-modifier = Modifier
chat-message-zero-width = Zero-Width
chat-message-details-copy-hint = Click for details · Right-click to copy
chat-message-copy-hint = Right-click to copy
chat-message-reveal-copy-hint = Click to reveal · Right-click to copy
chat-message-bits = { $count ->
        [one] { $shown } bit
       *[other] { $shown } bits
    }
chat-message-redeemed-highlight = Redeemed Highlight My Message
chat-message-sent-gigantified = Sent a Gigantified Emote
chat-message-sent-animated = Sent an Animated Message
chat-message-sent-sub-only = Sent a Message in Sub-Only Mode
# { $title } is the name of a channel points reward
chat-message-redeemed-title = Redeemed { $title }
chat-message-redeemed-reward = Redeemed a channel points reward
# A verb in a row like "name redeemed reward-title 50"
chat-message-redeemed = redeemed
chat-message-event-raid = Raid
chat-message-event-returning = Returning chatter
chat-message-event-first = First message in chat
# Label on your own highlighted messages
chat-message-event-you = You
chat-message-event-followed = Followed
chat-message-event-announcement = Announcement
chat-message-event-restricted = Restricted user
chat-message-event-monitored = Monitored user
# { $name } is a channel in a shared chat
chat-message-from = From { $name }
chat-message-from-shared-chat = From a shared chat
chat-message-switch-failed = Failed to switch to { $name }'s stream
# The <name> tag marks where the chatter's name goes
chat-message-cheered = <name></name> cheered <bits>{ $shown } { $count ->
        [one] bit
       *[other] bits
    }</bits>
chat-message-sent-super-amount = <name></name><amt> sent a { $amount } { $kind ->
        [sticker] Super Sticker
       *[chat] Super Chat
    }</amt>
chat-message-sent-super = <name></name><amt> sent a { $kind ->
        [sticker] Super Sticker
       *[chat] Super Chat
    }</amt>
chat-message-donated = <name></name><amt> donated { $amount }</amt>
chat-message-donated-charity = <name></name><amt> donated { $amount }</amt><note> to support { $charity }</note>
chat-message-watch-streak = Watched { $shown } consecutive streams and sparked a watch streak!
chat-message-sub-subscribed = { $name } subscribed!
chat-message-sub-resub = { $name } subscribed for { $count ->
        [one] { $shown } month
       *[other] { $shown } months
    }!
# { $recipient } is the viewer who received the gift
chat-message-sub-subgift = { $name } gifted a subscription to { $recipient }!
chat-message-sub-mystery = { $name } is gifting { $count ->
        [one] { $shown } subscription
       *[other] { $shown } subscriptions
    } to the community!
chat-message-sub-anon-mystery = An anonymous user is gifting { $count ->
        [one] { $shown } subscription
       *[other] { $shown } subscriptions
    } to the community!
chat-message-sub-anon-subgift = An anonymous user gifted a subscription to { $recipient }!
# Followed by a list of the viewers who got the gifts
chat-message-gifted-of = { $shown } of { $expected } gifted to
# Followed by a list of the viewers who got the gifts
chat-message-gifted-to = Gifted to
# Tag beside your own name in a list of gift recipients
chat-message-you = You
chat-message-gifted-more = +{ $count } more
chat-message-show-less = Show less
chat-message-raiding-with = <name></name><raid> is raiding with { $shown } { $count ->
        [one] viewer
       *[other] viewers
    }!</raid>
chat-message-raiding = <name></name><raid> is raiding!</raid>
chat-widget-watching-now = Watching now
chat-widget-live-for = Live for
chat-widget-no-recent = No recent messages
chat-widget-waiting = Waiting for messages…
chat-widget-no-filter-match = No messages match active filters
# Shown after "Chat Paused": how many messages came in
chat-widget-new-count = ({ $shown } new)
chat-widget-youtube-unconfirmed = Your YouTube message may not have posted
chat-widget-restore = Restore
chat-widget-subs-only = Only subscribers can chat.
chat-widget-drops-nothing = Nothing to collect here right now
chat-widget-drops-stop-failed = Could not stop collecting drops
chat-widget-drops-start-failed = Could not start collecting drops
chat-widget-drops-collecting = Collecting drops for { $game }
chat-widget-hidden-filters-profile = Your filters and chat profile hide this message
chat-widget-hidden-profile = Your chat profile hides this message
chat-widget-hidden-filters = Your filters hide this message
chat-widget-clear-filters-profile = Clear filters and profile
chat-widget-switch-default = Switch to Default
chat-widget-clear-filters = Clear filters
chat-widget-hidden-settings = Your chat settings hide this message
chat-widget-too-old = This message is too old to still be in chat
chat-widget-left-buffer = That message left the chat buffer
chat-widget-no-channel-moderate = No channel to moderate
chat-widget-not-sent-disconnected = Not sent: chat is not connected. Try again in a moment.
chat-widget-send-failed = Failed to send message. Please try again.
# "s" is seconds
chat-widget-slow-mode-wait = Slow mode: wait { $seconds }s.
# "s" is seconds
chat-widget-slow-mode-tip = Slow mode: you can send again in { $seconds }s
chat-widget-paste-cut = Pasted text was cut to { $shown } characters.
chat-widget-no-stream = No stream selected
chat-widget-translate-chat = Translate this chat
# { $language } is the language name
chat-widget-translate-chat-target = New messages show in { $language }
chat-widget-translate-chat-yours = New messages show in your language
chat-widget-search-chat = Search chat
chat-widget-search-chat-detail = Find a message or a person here
chat-widget-edit-bar = Edit this bar
chat-widget-edit-bar-detail = Choose what shows here and in what order
chat-widget-back-to-chat = Back to chat
chat-widget-viewers = Viewers
chat-widget-viewers-list = Viewers list
chat-widget-absent-beside-stream = Shows on the chat beside the stream
chat-widget-absent-combined-off = Combined chat is off in Settings
chat-widget-absent-sign-in = Sign in to Twitch to use it
chat-widget-absent-twitch-only = Shows in Twitch chats
# { $when } is a date and time
chat-widget-last-live = Last live { $when }
chat-widget-not-streaming = Not streaming right now
chat-widget-hide-pinned = Hide pinned message
chat-widget-show-pinned = Show pinned message
chat-widget-pinned-message = Pinned message
chat-widget-show-header = Show chat header
chat-widget-just-you = Just you
# Follows a number: how many people are in a mod room
chat-widget-in-room = in the room
chat-widget-connecting = Connecting…
chat-widget-chat = Chat
chat-widget-encrypted = Encrypted
chat-widget-not-connected = Chat is not connected. Messages cannot be sent.
chat-widget-nuke-empty = Nothing in the buffer matches that yet
# { $action } is what the nuke would do, such as ban or delete
chat-widget-nuke-preview = Would { $action } <n>{ $messages }</n> { $messageCount ->
        [one] message
       *[other] messages
    } from <n>{ $users }</n> { $userCount ->
        [one] person
       *[other] people
    }
chat-widget-send-again = Send again
# { $reason } is why the message was refused
chat-widget-not-sent = Not sent: { $reason }
chat-widget-typed-emotes = Typed emotes preview
chat-widget-unlisted-emote = { $name } · Unlisted 7TV emote
chat-widget-vod-chat = VOD Chat
chat-widget-live-chat = Live Chat
chat-widget-deck-twitch = Emotes, GIFs and commands
chat-widget-deck-other = Emotes and commands
chat-widget-share-streak = Share Watch Streak
chat-widget-send-message = Send message
chat-widget-cheer = Cheer { $shown } { $count ->
        [one] bit
       *[other] bits
    }
chat-widget-send-again-in = Send again in { $count ->
        [one] { $count } second
       *[other] { $count } seconds
    }
clip-editor-preview-failed = The preview didn't load. You can still trim by the times.
clip-editor-making-note = You can close this. If Twitch makes it, it shows up on your Twitch clips page.
clip-editor-needs-title = Add a title to create your clip.
clip-editor-create = Create clip
clip-editor-failed = Couldn't make a clip
clip-editor-play-selection = Play the selection
clip-editor-pause = Pause
clip-editor-getting-footage = Getting the footage
clip-editor-preview-selection = Preview selection
clip-editor-title-placeholder = Clip title (required)
clip-editor-title-label = Clip title
clip-editor-making = Making your clip
clip-modal-no-chat = No chat for this clip.
clip-modal-no-broadcast = Its broadcast is no longer available.
clip-modal-chat-failed = Couldn't load the chat for this clip.
clip-modal-loading-chat = Loading chat…
clip-modal-link-copied = Clip link copied
clip-modal-copy-failed = Could not copy link
clip-modal-no-channel = No channel to post to
clip-modal-posted = Clip posted to chat
clip-modal-unconfirmed = Clip sent; Twitch has not confirmed it yet
clip-modal-post-failed = Could not post to chat
clip-modal-deleted = Clip deleted
clip-modal-delete-failed = Could not delete clip
clip-modal-send-to-chat = Send to chat
clip-modal-edit-on-twitch = Edit on Twitch
clip-modal-open-in-browser = Open in browser
clip-modal-confirm-delete = Confirm delete?
clip-modal-created = Clip created
clip-modal-hide-replay = Hide chat replay
clip-modal-show-replay = Show chat replay
clip-modal-close = Close clip
clip-modal-load-failed = Couldn't load this clip.
clip-modal-preparing = Preparing your clip…
