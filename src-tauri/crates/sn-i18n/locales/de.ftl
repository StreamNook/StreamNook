# StreamNook German (de) localization catalog

# Language picker
lang-picker-aria = Sprache ändern
lang-picker-tooltip = App-Sprache
lang-follow-device = Systemsprache ({ $language })
lang-follow-device-short = Systemsprache

# Desktop system tray and background mode
tray-show = StreamNook anzeigen
tray-open-multichat = MultiChat öffnen
tray-overlay-clickable = Chat-Overlays klickbar machen
tray-automations-resume = Automationen fortsetzen
tray-automations-pause = Automationen pausieren
tray-automations-back = Ich bin zurück
tray-automations-away = Als abwesend markieren
tray-quit = StreamNook beenden
tray-bg-waiting = Warte auf fehlende Abzeichen
tray-bg-collecting = Sammle { $name }, { $cur } von { $req } Min.
tray-bg-paused = Abzeichen-Sammlung pausiert
tray-bg-autopilot-paused = Autopilot pausiert
tray-bg-autopilot-waiting = Warte auf einen Drop
tray-bg-signed-out = Bei Drops anmelden, um Abzeichen zu sammeln
tray-bg-consent = { $provider } braucht deine Zustimmung für Twitch
tray-bg-update-ready = Update bereit
tray-bg-open = StreamNook öffnen
tray-tooltip-status = StreamNook: { $status }
tray-told-notice = StreamNook sammelt fehlende Abzeichen weiter im Infobereich. Zum Beenden über das Tray-Symbol schließen.
tray-closing-notice = Das Sammeln fehlender Abzeichen wurde gestoppt, StreamNook wird geschlossen.
tray-action-open = Öffnen

# Setup Wizard (Onboarding)
setup-swipe-hint = Wische seitlich, um die Seite zu wechseln
setup-welcome-title-top = Willkommen bei
setup-welcome-title-brand = StreamNook
setup-welcome-subtitle = Ja, schon wieder ein Einrichtungsassistent. Ein paar Klicks und du hast deine Ruhe, versprochen.
setup-cta-get-started = Los geht's
setup-components-ready-title = Komponenten bereit
setup-components-ready-subtitle = Der Werbeblocker ist eingerichtet. Weiter geht's.
setup-components-working-title = Einrichtung läuft
setup-components-working-subtitle = Werbeblocker wird installiert. Das dauert nur einen Moment.
setup-components-adblocker = TTV LOL Werbeblocker
setup-accounts-signed-in-title = Du bist angemeldet
setup-accounts-connect-title = Konten verbinden
setup-accounts-signed-in-subtitle = Deine gefolgten Kanäle, der Chat und Kanalaktionen sind verbunden.
setup-accounts-connect-subtitle = Verbinde deine Streaming-Plattformen für gefolgte Kanäle, Chat und Kanalfunktionen.
setup-login-failed = Anmeldung fehlgeschlagen: { $error }
setup-login-start-failed = Anmeldung konnte nicht gestartet werden: { $error }
setup-waiting-sign-in = Warte auf Anmeldung
setup-sign-in-twitch = Mit Twitch anmelden
setup-cta-continue = Weiter
setup-cta-skip = Überspringen
setup-cta-start-watching = Jetzt schauen
setup-cta-back = Zurück
setup-step-aria = Schritt { $step }
setup-theme-title = Wähle deinen Look
setup-theme-subtitle = Wähle ein Theme zum Start. Tippe eines zum Testen an. Weitere Optionen, Schriften und ein Theme-Editor warten in den Einstellungen.
setup-sidebar-title = Seitenleiste einrichten
setup-sidebar-subtitle = Hier findest du deine gefolgten Kanäle. Wähle, wie viel Platz sie einnehmen soll.
setup-sidebar-expanded = Erweitert
setup-sidebar-expanded-desc = Vollständige Kanalliste mit Namen und Vorschau
setup-sidebar-compact = Kompakt
setup-sidebar-compact-desc = Nur Avatare, klappt beim Überfahren aus
setup-sidebar-hidden = Ausgeblendet
setup-sidebar-hidden-desc = Gleitet am linken Rand beim Überfahren heraus
setup-sidebar-off = Aus
setup-sidebar-off-desc = Keine Seitenleiste
setup-notifications-title = Benachrichtigungen
setup-notifications-subtitle = Wähle, worüber StreamNook dich informiert. Du kannst das jederzeit in den Einstellungen ändern.
setup-notif-show-in = Anzeigen in
setup-notif-mode-island = Dynamic Island
setup-notif-mode-island-desc = Oben im Fenster
setup-notif-mode-toast = Popups
setup-notif-mode-toast-desc = In einer gewählten Ecke
setup-notif-mode-both = Beides
setup-notif-mode-both-desc = Island und Popup
setup-notif-macos-refused = Benachrichtigungen sind für StreamNook in den macOS-Einstellungen deaktiviert und erscheinen erst außerhalb der App, wenn du sie dort erlaubst.
setup-notif-open-macos = macOS-Einstellungen öffnen
setup-notif-android-refused = Benachrichtigungen sind für StreamNook in den Android-Einstellungen deaktiviert und treffen erst ein, wenn du sie dort erlaubst.
setup-notif-open-android = Android-Einstellungen öffnen
setup-notif-away-title = Erwähnungen bei Abwesenheit
setup-notif-away-detail = Der StreamNook-Server überwacht den Chat deiner gefolgten Kanäle auf deinen Namen und Antworten und synchronisiert Erwähnungen auf allen Geräten. 7 Tage gespeichert.
setup-done-title = Alles bereit
setup-done-subtitle = StreamNook ist startklar. Such dir einen Stream aus und leg los.
setup-done-skipped = übersprungen
setup-done-shortcut-prefix = Mit
setup-done-shortcut-suffix = durchsuchst du jederzeit alles
setup-toast-complete = Einrichtung abgeschlossen!
setup-toast-save-failed = Einstellungen konnten nicht gespeichert werden

# Alert types (keys match alert_types.json IDs)
alert-type-live-title = Live-Kanäle
alert-type-live-detail = Wenn ein gefolgter Kanal live geht
alert-type-favorite_live-title = Favoriten live
alert-type-favorite_live-detail = Wenn ein favorisierter Kanal live geht
alert-type-favorite_category-title = Kategoriewechsel bei Favoriten
alert-type-favorite_category-detail = Wenn ein Live-Favorit die Kategorie wechselt
alert-type-mentions-title = Erwähnungen und Antworten
alert-type-mentions-detail = Wenn dich jemand erwähnt oder dir antwortet
alert-type-whispers-title = Flüsternachrichten
alert-type-whispers-detail = Wenn dir jemand flüstert
alert-type-drops-title = Drops
alert-type-drops-detail = Kampagnenfortschritt und abholbare Belohnungen
alert-type-badges-title = Neue Abzeichen
alert-type-badges-detail = Wenn ein neues globales Abzeichen verfügbar ist
alert-type-gift_subs-title = Geschenkte Abos
alert-type-gift_subs-detail = Wenn dir jemand ein Abo schenkt
alert-type-twitch_rewards-title = Verdiente Belohnungen
alert-type-twitch_rewards-detail = Wenn Twitch ein verdientes Abzeichen oder einen Drop meldet
alert-type-channel_points-title = Kanalpunkte
alert-type-channel_points-detail = Bonustruhen, Raids, Watch-Serien und Vorhersage-Ergebnisse
alert-type-predictions-title = Vorhersagen
alert-type-predictions-detail = Wenn im geschauten Kanal eine Vorhersage startet
alert-type-updates-title = App-Updates
alert-type-updates-detail = Wenn eine neue StreamNook-Version verfügbar ist

# Navigation and Titlebar
nav-tab-following = Gefolgt
nav-tab-browse = Stöbern
nav-tab-chats = Chats
nav-tab-rewards = Belohnungen
nav-tab-you = Profil
nav-sidebar-favorites = Favoriten
nav-sidebar-followed = Gefolgt
nav-sidebar-recommended = Empfohlen
nav-sidebar-offline = Offline
nav-sidebar-show-more = Mehr anzeigen
nav-sidebar-show-less = Weniger anzeigen
nav-sidebar-empty = Keine Live-Kanäle
nav-search-placeholder = Kanäle, Kategorien suchen...
nav-settings = Einstellungen
nav-multichat = MultiChat
nav-multinook = MultiNook

# Home and Browse
home-tab-following = Gefolgt
home-tab-discover = Entdecken
home-tab-categories = Kategorien
home-tab-results = Ergebnisse
home-tab-channels = Kanäle
home-tab-tags = Tags
home-search-placeholder = Streams, Kanäle, Kategorien suchen...
home-search-tags = Tags suchen
home-following-empty = Derzeit ist kein gefolgter Kanal live.
home-discover-empty = Keine Live-Streams gefunden.
home-offline-channels = Offline-Kanäle
home-live-now = Jetzt live
home-tags-on-streams = Tags in diesen Streams
home-streams-tagged = Streams mit Tag

# Core Chat chrome
chat-status-disconnected = Getrennt
chat-status-reconnecting = Wird neu verbunden
chat-status-connecting = Verbindung wird hergestellt
chat-status-stream = Stream-Chat
chat-status-offline = Offline-Chat
chat-status-combined = Kombinierter Chat
chat-status-shared = Geteilter Stream-Chat
chat-glance-offline = Offline
multinook-tuck-label = Mehr Platz für den Chat
multinook-tuck-detail = Blendet die Steuerleiste aus und verkleinert die Kopfzeile jedes Chats auf eine Zeile. Fahre mit der Maus knapp über die Streams, um die Steuerung einzublenden.
multinook-tuck-show-controls = MultiNook-Steuerung anzeigen
multinook-tuck-docked-one = 1 angedockter Stream. Fahre mit der Maus hierher, um ihn zu sehen.
multinook-tuck-docked-many = { $count } angedockte Streams. Fahre mit der Maus hierher, um sie zu sehen.
chat-paused = Chat pausiert
chat-resume = Fortsetzen
chat-send-placeholder = Nachricht senden
chat-send-narrow = Nachricht
chat-connect-kick = Kick-Konto zum Senden verbinden
chat-connect-youtube = YouTube-Konto zum Senden verbinden
chat-connect-tiktok = TikTok-Konto zum Senden verbinden
chat-connect-narrow = Anmelden
chat-signin-again = Zum Chatten erneut anmelden
chat-watch-streak = Nachricht zu deiner Watch-Serie hinzufügen
chat-resub = Nachricht zu deinem Resub hinzufügen
chat-sub-only = Nur-Abonnenten-Modus
chat-sub-only-narrow = Nur Abos
chat-reconnect = Neu verbinden
chat-signin-banner = Zum Chatten anmelden

# Settings shell, Interface, Mobile Settings, and Command Palette
settings-search-placeholder = Einstellungen durchsuchen
settings-search-empty = Keine Einstellung passt zu „{ $query }“.
settings-reset-default = Zurücksetzen
settings-more-info = Mehr über diese Einstellung
settings-changelog = Änderungen
settings-sign-out = Abmelden
settings-back = Zurück
settings-loading = Wird geladen...
settings-group-watching = Wiedergabe
settings-group-chat = Chat
settings-group-creator = Creator & Erweitert
settings-group-app = App & Daten
settings-page-player = Player
settings-page-ad-free = Werbefrei
settings-page-interface = Oberfläche
settings-page-theme = Design
settings-page-chat = Chat
settings-page-chat-layout = Aussehen & Layout
settings-page-chat-events = Ereignisse & Karten
settings-page-chat-highlights = Hervorhebungen & Filter
settings-page-chat-input = Eingabefeld & Tools
settings-page-moderation = Moderation
settings-page-notifications = Benachrichtigungen
settings-page-automations = Automationen
settings-page-shortcuts = Tastenkürzel
settings-page-overlay = Stream-Overlay
settings-page-integrations = Integrationen
settings-page-plugins = Plugins
settings-page-storage = Speicher & Sicherung
settings-page-cache = Cache
settings-page-backup = Sicherung
settings-page-support = Hilfe
settings-page-changed = Geänderte Einstellungen
settings-page-whats-new = Neuigkeiten
settings-page-profile = Profil
settings-mobile-desc-player = Videoqualität, Latenz und Verhalten
settings-mobile-desc-ad-free = Wie Streams geladen werden und welche Relays aktiv sind
settings-mobile-desc-chat = Chat-Design und Verhalten
settings-mobile-desc-moderation = Wischen zum Moderieren und Profil-Buttons
settings-mobile-desc-theme = Farbschema, Sprache, Transparenz und Schriften
settings-mobile-desc-notifications = Systemmeldungen für Live-Kanäle und Drops
settings-mobile-desc-automations = Regeln zum Antworten, Melden und Moderieren
settings-mobile-desc-cache = Caches für Emotes, Abzeichen und Metadaten
settings-mobile-desc-support = Protokolle, Diagnose und Feedback
settings-mobile-desc-changed = Alles, was vom Standard abweicht
settings-mobile-desc-backup = Tägliche Kopien, Wiederherstellung und Export
settings-mobile-desc-whats-new = Aktuelle Versionen
settings-section-language = Sprache
settings-section-language-desc = Wähle die Sprache für die Oberfläche und Menüs von StreamNook.
settings-app-language-title = App-Sprache
settings-app-language-desc = Folgt deiner Systemsprache, bis du eine wählst.
settings-section-hidden-channels = Ausgeblendete Kanäle
settings-section-sidebar = Seitenleiste
settings-section-discover = Entdecken
settings-section-performance-mode = Leistungsmodus
settings-section-motion = Animationen
settings-section-window = Fenster
settings-section-compact-view = Kompaktansicht
settings-discover-languages-title = Sprachen
settings-discover-languages-desc = Streams in Entdecken und bei Kick. Standardmäßig deine Systemsprache, bis du eine Auswahl triffst.
settings-palette-change-language = Sprache ändern: { $language }
settings-palette-app-language = App-Sprache

# Phase 2: Complete Settings, Overlays, Context Menus, and Command Palette

common-cancel = Abbrechen
common-close = Schließen
common-save = Speichern
settings-not-signed-in = Nicht angemeldet
settings-search-hint = sucht von überall
settings-search-title = Suche
settings-search-results-for = Ergebnisse für „{ $query }“
settings-search-empty-hint = Probier ein kürzeres Wort oder einen anderen Begriff für das, was du suchst.
settings-page-profile-desc = Konto, Identität und 7TV-Kosmetik
settings-page-player-desc = Streamlink, Videoplayer und Auto-Wechsel
settings-page-interface-desc = Seitenleiste, Animationen, Fenster und Leistung
settings-page-theme-desc = Farbschema, Glaseffekt und Schriften
settings-page-chat-layout-desc = Nachrichten-Layout, Namen, Abzeichen, Emotes und Position
settings-page-chat-events-desc = Abos, Watch-Serien, Raids, Umfragen, Hype Trains und Drops
settings-page-chat-highlights-desc = Erwähnungen, Chatter-Hervorhebungen, Sounds, Bots und Spam
settings-page-chat-input-desc = Eingabefeld, Autovervollständigung, Verhalten, Befehle und Logs
settings-page-moderation-desc = Mod-Aktionen, Streamer-Modus, Logs und Massenaktionen
settings-page-overlay-desc = Chat-Overlay für OBS und StreamElements gestalten
settings-page-automations-desc = Regeln, die für dich antworten, melden und moderieren
settings-page-notifications-desc = Popups, Dynamic Island, Sounds und Hinweise
settings-page-shortcuts-desc = Tastenkürzel, Strg+K-Palette und Snippets
settings-page-integrations-desc = Discord Rich Presence und Werbeblocker
settings-page-storage-desc = Festplatten-Cache, Emote-Vorladen, Sicherungen und Konfigurationsdatei
settings-page-support-desc = Discord-Community, Diagnose und Kontodaten
settings-hidden-realm-chat = Chatnachrichten
settings-hidden-realm-search = Suchergebnisse
settings-hidden-realm-follows = Gefolgt, Favoriten und Live-Meldungen
settings-opt-chat = Chat
settings-opt-search = Suche
settings-opt-follows = Gefolgt
settings-hidden-channels-list-desc = Tippe auf einen Chip, um zu ändern, wo ein Kanal ausgeblendet ist, oder auf Anzeigen, um ihn zurückzuholen.
settings-hidden-channels-empty = Keine ausgeblendeten Kanäle.
settings-hidden-blocked-twitch = Auf Twitch blockiert
settings-hidden-block = Auf Twitch blockieren
settings-hidden-unblock = Blockierung aufheben
settings-hidden-show = Anzeigen
settings-sidebar-expanded = Erweitert
settings-sidebar-expanded-hint = Seitenleiste immer vollständig anzeigen
settings-sidebar-compact = Kompakt
settings-sidebar-compact-hint = Nur Avatare anzeigen
settings-sidebar-hidden = Ausgeblendet
settings-sidebar-hidden-hint = Nur beim Überfahren zeigen
settings-sidebar-disabled = Deaktiviert
settings-sidebar-disabled-hint = Vollständig ausgeblendet
settings-sidebar-expanded-desc = Die Seitenleiste bleibt mit Kanalnamen und Details geöffnet.
settings-sidebar-compact-hover-desc = Es werden nur Profilbilder angezeigt; beim Überfahren klappen alle Details aus.
settings-sidebar-compact-arrow-desc = Es werden nur Profilbilder angezeigt. Mit dem Pfeil-Button lässt sie sich ausklappen.
settings-sidebar-hidden-desc = Fahre mit der Maus an den linken Rand, um die Seitenleiste einzublenden.
settings-sidebar-disabled-desc = Die Seitenleiste ist aus. Durchsuche Streams über die Startseite.
settings-discover-device-language = Systemsprache
settings-discover-any-language = Alle Sprachen
settings-discover-other-language = Andere
settings-perf-off-desc = Volle visuelle Effekte zu jeder Zeit.
settings-perf-background-desc = Schaltet auf die sparsame Darstellung um, sobald eine andere App im Vordergrund ist, damit Spiele die volle GPU bekommen.
settings-perf-always-desc = Behält die sparsame Darstellung auch bei, während StreamNook im Vordergrund ist.
settings-motion-full = Voll
settings-motion-full-hint = Alle Übergänge
settings-motion-reduced = Reduziert
settings-motion-reduced-hint = Nur Einblenden
settings-motion-off = Aus
settings-motion-off-hint = Sofort und direkt
settings-motion-full-desc = Sanfte Federungen, Gleiteffekte und Hover-Animationen in der gesamten App.
settings-motion-reduced-desc = Sanftes Ein- und Ausblenden ohne Gleiten oder Federn.
settings-motion-off-desc = Sofortige Reaktionen ohne Übergänge. Am direktesten und mit geringster CPU-Last.
settings-close-tray-always-desc = Beim Schließen des Fensters läuft StreamNook im Infobereich weiter.
settings-close-tray-never-desc = Beim Schließen des Fensters wird StreamNook beendet.
settings-close-tray-popouts-desc = Minimiert beim Schließen nur dann in den Tray, wenn ein Chat-Popout offen ist; sonst wird die App beendet.
settings-close-tray-badges-note = Solange das automatische Sammeln fehlender Abzeichen aktiv ist, bleibt StreamNook in jedem Fall im Tray.
settings-interface-theater-mode-desc = Drücke beim Schauen { $key }, um Titelleiste und Seitenleiste auszublenden, sodass nur Stream und Chat im Bild bleiben.
settings-compact-preset-sizes = Voreingestellte Größen
settings-compact-custom-presets = Eigene Vorlagen
settings-compact-name-optional = Name (optional)
settings-compact-name-placeholder = z. B. Zweitmonitor
settings-compact-width = Breite (px)
settings-compact-height = Höhe (px)
settings-compact-edit-preset = Vorlage bearbeiten
settings-compact-delete-preset = Vorlage löschen
settings-compact-add-preset = Eigene Vorlage hinzufügen
settings-compact-add-custom = Eigene Größe hinzufügen
settings-compact-info-1 = Die Kompaktansicht verkleinert StreamNook auf ein fokussiertes Player-Fenster in der obigen Größe.
settings-compact-info-2 = Jederzeit über die Titelleiste oder mit Strg+Umschalt+C umschalten.
settings-opt-top-left = Oben links
settings-opt-top-center = Oben Mitte
settings-opt-top-right = Oben rechts
settings-opt-bottom-left = Unten links
settings-opt-bottom-center = Unten Mitte
settings-opt-bottom-right = Unten rechts
settings-notif-toast-picker-hint = Klicke auf eine Stelle, um Popups dorthin zu verschieben
settings-notif-send = Senden
settings-notif-enabled-desc = StreamNook kann dich über die folgenden Kategorien informieren.
settings-notif-disabled-desc = Alle StreamNook-Benachrichtigungen sind deaktiviert.
settings-notif-display-desc = Wo Benachrichtigungen erscheinen: in der Dynamic Island oben im Fenster, als Popups und als { $system }-Benachrichtigungen, wenn du gerade woanders bist.
settings-notif-system-desc = Wenn du in einer anderen App bist oder StreamNook minimiert bzw. im Tray ist, erscheinen Meldungen zusätzlich als { $system }-Benachrichtigungen.
drops-overlay-title = Drops & Kanalpunkte
chat-card-poll = Umfrage
chat-card-prediction = Vorhersage
chat-card-predict = Tippen
chat-card-amount = Einsatz
ctx-cut = Ausschneiden
ctx-copy = Kopieren
ctx-search-web-for = Bei Google nach „{$query}“ suchen
ctx-paste = Einfügen
ctx-select-all = Alles auswählen
ctx-checking-spelling = Rechtschreibung wird geprüft...
ctx-add-dictionary = Zum Wörterbuch hinzufügen
ctx-popout-chat = Chat auskoppeln
ctx-view-profile = Profil anzeigen
ctx-share = Teilen
ctx-link-copied = Link kopiert!
ctx-add-multinook = Zu MultiNook hinzufügen
ctx-grid-full = Raster voll (4/4)
ctx-checking = Wird geprüft...
ctx-unfollow = Entfolgen
ctx-follow = Folgen
ctx-unfavorite = Aus Favoriten entfernen
ctx-favorite = Zu Favoriten hinzufügen
ctx-show-channel = Kanal anzeigen
ctx-hide-channel = Kanal ausblenden
palette-placeholder = Zu Stream, Chatter, Einstellung oder Aktion springen...
palette-hint-navigate = navigieren
palette-hint-open = öffnen
palette-result-count = { $count } Ergebnisse
palette-empty-hint = Probier einen Kanalnamen, eine Einstellung wie „Schrift“ oder einen Befehl wie „Stumm“.
palette-section-recent = Zuletzt
palette-section-now-playing = Läuft gerade
palette-section-jump-to = Springen zu
palette-section-tips = Tipps
palette-section-quick-actions = Schnellaktionen
palette-section-current-stream = Aktueller Stream
palette-section-share = Teilen
palette-section-snippets = Snippets
palette-section-categories = Kategorien
palette-section-tags = Tags
palette-section-settings = Einstellungen
palette-section-followed-channels = Gefolgte Kanäle
palette-section-recent-chatters = Letzte Chatter
palette-section-streamers = Streamer
changelog-signoff-prompt = Haben wir etwas übersehen oder eine Funktion kaputtgemacht, die du liebst?
changelog-signoff-wish = Sag es uns auf Discord
chat-menu-dock = Chat andocken
chat-menu-undock = Chat abdocken
chat-menu-dock-desc = Diesen Chat offen lassen, egal welchen Stream du als Nächstes schaust
chat-menu-undock-desc = Diesen Chat nicht mehr neben anderen Streams offen lassen
chat-menu-dock-list = Angedockte Chats
chat-menu-dock-list-desc = Wähle, welche weiteren Chats neben diesem stehen
chat-menu-dock-another = Weiteren Chat andocken
chat-menu-dock-another-desc = Den Chat eines zweiten Kanals direkt daneben verfolgen
chat-menu-popout-all = Alle Chats auskoppeln
chat-menu-popout-desc = Chat in einem eigenen, verschiebbaren Fenster öffnen
chat-menu-float = Chat über Desktop schweben lassen
chat-menu-float-desc = Transparentes Chat-Overlay, immer im Vordergrund
chat-connecting = Verbinde mit Chat...
chat-drop-upload = Zum Hochladen ablegen
settings-opt-a-channel-goes-live-or-offline = Ein Kanal geht live oder offline
settings-opt-a-cheer = Ein Cheer
settings-opt-a-gift-bomb = Eine Gift-Bomb
settings-opt-a-gifted-sub = Ein geschenktes Abo
settings-opt-a-new-sub = Ein neues Abo
settings-opt-a-new-twitch-badge-drops = Ein neues Twitch-Abzeichen erscheint
settings-opt-a-raid = Ein Raid
settings-opt-a-random-line = Zufällige Zeile
settings-opt-a-resub = Ein Resub
settings-opt-accent-bar = Akzentbalken
settings-opt-acted = Ausgeführt
settings-opt-activity = Aktivität
settings-opt-add-to-multinook = Zu MultiNook hinzufügen
settings-opt-after = Danach
settings-opt-all = Alle
settings-opt-all-of-these-words = Alle diese Wörter
settings-opt-alpha = Alpha
settings-opt-always = Immer
settings-opt-always-minimize = Immer minimieren
settings-opt-always-quit = Immer beenden
settings-opt-an-announcement = Eine Ankündigung
settings-opt-animated = Animiert
settings-opt-announced = Angekündigt
settings-opt-any-chat-you-have-open = Jeder offene Chat
settings-opt-any-of-these-words = Eines dieser Wörter
settings-opt-arrow-name = Pfeil Name ›
settings-opt-as-sent = Wie gesendet
settings-opt-audio-only = Nur Audio
settings-opt-auto = Auto
settings-opt-bar = Balken
settings-opt-beside = Daneben
settings-opt-beside-the-video = Neben dem Video
settings-opt-beta = Beta
settings-opt-bold = Fett
settings-opt-bonus-chest-only = Nur Bonustruhe
settings-opt-both = Beides
settings-opt-bottom = Unten
settings-opt-bottom-line = Untere Zeile
settings-opt-brackets-name = Klammern [Name]
settings-opt-browsing = Stöbert
settings-opt-capsule = Kapsel
settings-opt-card = Karte
settings-opt-card-link = Karte + Link
settings-opt-cards = Karten
settings-opt-carousel = Karussell
settings-opt-category = Kategorie
settings-opt-center = Mitte
settings-opt-chase = Umlauf
settings-opt-chip-tag = Chip / Tag
settings-opt-chips = Chips
settings-opt-clean = Schlicht
settings-opt-clips-vods = Clips & VODs
settings-opt-close-stream = Stream schließen
settings-opt-colon-name = Doppelpunkt Name:
settings-opt-color-dot = Farbpunkt
settings-opt-contains = Enthält
settings-opt-contains-this = Enthält dies
settings-opt-context-line = Kontextzeile
settings-opt-create-clip = Clip erstellen
settings-opt-current-channel = Aktueller Kanal
settings-opt-custom = Eigene
settings-opt-dark = Dunkel
settings-opt-dash-name = Strich Name –
settings-opt-delay = Verzögerung
settings-opt-delete = Löschen
settings-opt-dimmed = Abgedunkelt
settings-opt-dot = Punkt
settings-opt-dot-name = Punkt Name ·
settings-opt-duplicate = Duplizieren
settings-opt-each-line-once-then-again = Jede Zeile einmal, dann wiederholen
settings-opt-earnable = Verdienbar
settings-opt-edge = Rand
settings-opt-edit-in-reminders = In Erinnerungen bearbeiten
settings-opt-every-gain = Jeder Gewinn
settings-opt-everyone = Alle
settings-opt-exact = Exakt
settings-opt-exact-command = Exakter Befehl
settings-opt-exactly-the-same = Exakt identisch
settings-opt-fade = Einblenden
settings-opt-fold-into-one = Zusammenfassen
settings-opt-follow-unfollow = Folgen / Entfolgen
settings-opt-followed-streams = Gefolgte Streams
settings-opt-friday = Freitag
settings-opt-fun-phrases = Lustige Sprüche
settings-opt-gamma = Gamma
settings-opt-gradient = Verlauf
settings-opt-hidden = Ausgeblendet
settings-opt-huge = Riesig
settings-opt-icon = Symbol
settings-opt-in-order = Der Reihe nach
settings-opt-in-the-background = Im Hintergrund
settings-opt-in-the-text = Im Text
settings-opt-instant = Sofort
settings-opt-interval = Intervall
settings-opt-italic = Kursiv
settings-opt-jump-to-live = Direkt zu Live
settings-opt-just-count-them = Nur zählen
settings-opt-keep = Behalten
settings-opt-keyword = Stichwort
settings-opt-label = Label
settings-opt-large = Groß
settings-opt-left = Links
settings-opt-light = Hell
settings-opt-like-the-message = Wie Nachricht
settings-opt-line-buttons = Zeilen-Buttons
settings-opt-list = Liste
settings-opt-listening = Hört
settings-opt-live = Live
settings-opt-live-chat = Live-Chat
settings-opt-long = Lang
settings-opt-make-it-a-rule = Als Regel erstellen
settings-opt-medium = Mittel
settings-opt-message = Nachricht
settings-opt-minimal = Minimal
settings-opt-monday = Montag
settings-opt-move-down = Nach unten
settings-opt-move-up = Nach oben
settings-opt-my-own-link = Eigener Link
settings-opt-name = @Name
settings-opt-nearly-the-same = Fast identisch
settings-opt-never = Nie
settings-opt-no-link = Kein Link
settings-opt-no-sound = Kein Ton
settings-opt-none = Keine
settings-opt-nothing = Nichts
settings-opt-off = Aus
settings-opt-offline-chat = Offline-Chat
settings-opt-on = An
settings-opt-on-hover = Beim Überfahren
settings-opt-one = Einmal
settings-opt-one-color = Einfarbig
settings-opt-only-with-popouts = Nur bei Popouts
settings-opt-outline = Kontur
settings-opt-over-the-video = Über dem Video
settings-opt-own-line = Eigene Zeile
settings-opt-pill = Pille
settings-opt-pipe-name = Trennstrich Name |
settings-opt-plain = Schlicht
settings-opt-platform = Plattform
settings-opt-playing = Spielt
settings-opt-poll = Umfrage
settings-opt-prediction = Vorhersage
settings-opt-prefix = Präfix
settings-opt-preview = Vorschau
settings-opt-pulse = Puls
settings-opt-rail = Leiste
settings-opt-refresh = Aktualisieren
settings-opt-regular = Normal
settings-opt-regular-expression = Regulärer Ausdruck
settings-opt-remove-this-step = Schritt entfernen
settings-opt-right = Rechts
settings-opt-ring = Ring
settings-opt-rise = Aufsteigen
settings-opt-same-as-mentions = Wie Erwähnungen
settings-opt-same-category = Gleiche Kategorie
settings-opt-sample = Beispiel
settings-opt-saturday = Samstag
settings-opt-scene = Szene
settings-opt-share = Teilen
settings-opt-sheen = Glanz
settings-opt-short = Kurz
settings-opt-show-all = Alle anzeigen
settings-opt-skipped = Übersprungen
settings-opt-slide = Gleiten
settings-opt-slider = Regler
settings-opt-small = Klein
settings-opt-solid = Deckend
settings-opt-someone-chats-for-the-first-time = Jemand schreibt zum ersten Mal
settings-opt-someone-follows-you = Jemand folgt dir
settings-opt-someone-mentions-you = Jemand erwähnt dich
settings-opt-someone-redeems-a-reward = Jemand löst eine Belohnung ein
settings-opt-someone-says-certain-words = Jemand schreibt bestimmte Wörter
settings-opt-someone-subs-gifts-raids-or-cheers = Jemand abonniert, schenkt, raidet oder cheert
settings-opt-songs = Songs
settings-opt-source = Quelle
settings-opt-specific-channel = Bestimmter Kanal
settings-opt-standard = Standard
settings-opt-starts-with = Beginnt mit
settings-opt-starts-with-this = Beginnt damit
settings-opt-still = Statisch
settings-opt-stream-database = Stream Database
settings-opt-streamer = Streamer
settings-opt-streamnook-badge-page = StreamNook-Abzeichenseite
settings-opt-strikethrough = Durchgestrichen
settings-opt-subscribe-gift = Abonnieren / Schenken
settings-opt-sunday = Sonntag
settings-opt-system = System
settings-opt-tabs = Tabs
settings-opt-test = Test
settings-opt-the-platform = Die Plattform
settings-opt-the-stream-youre-watching = Aktueller Stream
settings-opt-the-whole-message = Ganze Nachricht
settings-opt-their-color = Nutzerfarbe
settings-opt-theme-accent = Theme-Akzent
settings-opt-these-channels = Diese Kanäle
settings-opt-this-phrase = Dieser Begriff
settings-opt-thursday = Donnerstag
settings-opt-time = Uhrzeit
settings-opt-time-watching = Watchtime
settings-opt-top = Oben
settings-opt-top-chat = Top-Chat
settings-opt-top-line = Obere Zeile
settings-opt-transparent = Transparent
settings-opt-trusted-chatters = Vertraute Chatter
settings-opt-try-a-message = Nachricht testen
settings-opt-tuesday = Dienstag
settings-opt-turn-back-on = Wieder aktivieren
settings-opt-under = Darunter
settings-opt-uptime = Uptime
settings-opt-user-color = Nutzerfarbe
settings-opt-vod-clips = VOD & Clips
settings-opt-wash = Tönung
settings-opt-watching = Schaut
settings-opt-wednesday = Mittwoch
settings-opt-when-it-limits-you = Bei Limitierung
settings-opt-where-you-paused = Wo pausiert
settings-opt-you-start-a-poll = Du startest eine Umfrage
settings-opt-you-start-a-prediction = Du startest eine Vorhersage
settings-opt-your-channel = Dein Kanal
settings-row-16-9-window = 16:9-Fenster
settings-row-16-9-window-desc = Hält das Fenster im 16:9-Format: Beim Ändern der Größe rastet es am Bildverhältnis ein, sodass keine schwarzen Balken entstehen.
settings-row-action-notices = Aktionshinweise
settings-row-action-notices-desc = Zeigt Mod-Aktionen direkt im Chat an: eine eigene Zeile, wenn ein Mod jemanden in den Timeout schickt, bannt oder eine Nachricht löscht. Zusätzlich zum Durchstreichen.
settings-row-activation = Aktivierung
settings-row-activation-desc = Streamer-Modus aus, immer an oder automatisch aktiv, solange eine Streaming-Software läuft.
settings-row-activation-help = Die sparsame Darstellung schaltet Glaseffekt und Umgebungsleuchten ab, hält Endlos-Effekte an und blendet Menüs sowie neue Chatzeilen direkt ohne Animation ein. Ladekreise laufen weiter und der Stream bleibt unberührt.
settings-row-activity = Aktivität
settings-row-activity-counts = Aktivitätszähler
settings-row-activity-counts-desc = Zählt deine gesendeten Nachrichten, geschauten Streams und gesammelten Kanalpunkte für deine Profilstatistiken.
settings-row-activity-counts-help = Nur die reinen Zahlen. Deine Profilstatistiken sind öffentlich, ähnlich wie ein Twitch-Profil.
settings-row-activity-desc = Das Wort, das Discord vor StreamNook anzeigt.
settings-row-add-on-badges = Add-on-Abzeichen
settings-row-add-on-badges-desc = Drittanbieter-Abzeichen von 7TV, FFZ, Chatterino und mehr.
settings-row-add-on-badges-help = Plattform-eigene Abzeichen richten sich nach dem Schalter „Abzeichen“ oben.
settings-row-alignment = Ausrichtung
settings-row-alignment-desc = Links, mittig oder rechts; Ereigniskarten richten sich genauso aus.
settings-row-also-hide-from = Auch ausblenden in
settings-row-also-hide-from-desc = Wo ein neu ausgeblendeter Kanal ebenfalls verschwindet. Jeder Kanal unten lässt sich einzeln anpassen.
settings-row-also-on-your-other-devices = Auch auf anderen Geräten
settings-row-ambient-glow = Umgebungsleuchten
settings-row-ambient-glow-desc = Der Player leuchtet passend zum Stream in den Farben des Bildes, sodass ein Neon-Spiel anders wirkt als eine Talkshow.
settings-row-animation = Animation
settings-row-animation-help = Glanz zieht einen Lichtreflex darüber. Puls lässt es sanft aufleuchten. Umlauf schickt einen Funken um den Rand.
settings-row-animation-level = Animationsstufe
settings-row-animation-level-help = „Aus“ ist am besten für schwächere PCs, da der animierte Glaseffekt viel Leistung braucht.
settings-row-app-language = App-Sprache
settings-row-arrival-effect = Eingangseffekt
settings-row-arrival-effect-desc = Ein kurzes Aufleuchten, wenn eine Ereigniszeile erscheint: ein Glanz, ein Puls oder ein Funke entlang des Rands.
settings-row-arrival-effect-help = Endlosschleife wiederholt den Effekt; deaktiviert spielt er nur einmal beim Eintreffen ab.
settings-row-auto-clear = Automatisch ausblenden
settings-row-auto-clear-desc = Entfernt Nachrichten nach dieser Zeit aus dem Overlay, damit in ruhigen Streams kein alter Chat stehen bleibt.
settings-row-autoplay = Autoplay
settings-row-autoplay-desc = Ein Stream startet sofort beim Öffnen, ohne dass du auf Play drücken musst.
settings-row-background = Hintergrund
settings-row-background-play = Hintergrundwiedergabe
settings-row-backup = Sicherung
settings-row-backup-desc = Speichert eine Kopie deiner Einstellungsdatei an einem Ort deiner Wahl, z. B. auf einem USB-Stick oder in einem Cloud-Ordner.
settings-row-badge-size = Abzeichengröße
settings-row-badges = Abzeichen
settings-row-badges-help = Kommen direkt mit jeder Nachricht von Twitch, Kick, YouTube und TikTok. Chat-Client-Abzeichen und das StreamNook-Mitgliedsabzeichen laufen separat über „Add-on-Abzeichen“ unten und bleiben auch sichtbar, wenn dies aus ist.
settings-row-ban-confirmation = Bann-Bestätigung
settings-row-big-picture = Großes Bild
settings-row-big-picture-desc = Das große Bild in deinem Status.
settings-row-bonus-chests = Bonustruhen
settings-row-bonus-chests-desc = Sammelt die Bonustruhe im gerade geschauten Stream ein, sobald sie erscheint.
settings-row-bonus-chests-help = Wenn ausgeschaltet, erscheint ein Abholen-Button am Punkte-Symbol, damit du selbst klicken kannst. Es wird nur im aktuell geschauten Kanal gesammelt.
settings-row-bot-commands = Bot-Befehle
settings-row-bot-commands-desc = Blendet Bot-Befehle aus, damit ein Chat voller !drops und !uptime lesbar bleibt.
settings-row-bot-commands-help = Muster: Ein Präfix blendet alle Befehle aus, die damit beginnen; ein exaktes Muster nur genau dieses Wort am Zeilenanfang. Ohne Muster wird alles ausgeblendet, was mit ! beginnt. Deine eigenen Nachrichten bleiben immer sichtbar.
settings-row-bottom-line = Untere Zeile
settings-row-brightness-and-volume-swipes = Wischen für Helligkeit & Lautstärke
settings-row-brightness-and-volume-swipes-desc = Im Querformat links am Video hoch- oder runterwischen für Helligkeit, rechts für Lautstärke. Ausgeschaltet ändert ein Wischen nichts davon.
settings-row-bubbles = Sprechblasen
settings-row-bubbles-desc = Jede Nachricht in einer eigenen Blase. Besser lesbar über unruhigem Gameplay.
settings-row-bubbles-help = Die Atmosphäre eines Mitglieds ersetzt die Blase in dessen Zeilen.
settings-row-card-buttons = Karten-Buttons
settings-row-card-buttons-desc = Eigene Buttons unter den Timeout-Zeiten: Timeout, Bann, Entbannen oder Verwarnung, direkt mit Begründung.
settings-row-centered-settings = Zentrierte Einstellungen
settings-row-centered-settings-desc = Öffnet Einstellungen in einem zentrierten Fenster; schalte dies aus, um sie als Vollbild-Seite in der App anzuzeigen.
settings-row-centered-settings-help = Die volle Seite gibt langen Tabs mehr Platz, sodass du mehr Optionen gleichzeitig siehst und weniger scrollst.
settings-row-channels = Kanäle
settings-row-channels-and-emotes = Kanäle und Emotes
settings-row-channels-and-emotes-desc = Zählt, wie lange du jeden Kanal schaust und welche Emotes du nutzt. Das füllt deine Profilstatistiken und schaltet Auszeichnungen frei.
settings-row-channels-and-emotes-help = Wird als Gesamtsumme pro Kanal und Emote gespeichert. Jede geschaute Minute wird zudem einen Tag lang (bei Events länger) mit dem Kanal protokolliert, damit Event-Belohnungen keine Minute doppelt zählen. Abgemeldet wird nichts gezählt.
settings-row-chat-events-cheers-desc = Bits-Cheers als eigene Karte mit Cheer-Juwel oder als normale Nachricht mit Cheermotes im Text.
settings-row-chat-events-event-style-desc = Abos, Geschenke, Bits und Meilensteine als getönte Karten, als schlichte Zeile mit Ring oder ganz schlicht.
settings-row-chat-events-event-style-help = Bei „Kontur“ bestimmt die Konturfarbe den Ring. Auf Standard folgt sie dem Theme-Akzent.
settings-row-chat-events-event-text-desc = Dein eigener Satz für jede Ereignisart. Platzhalter in geschweiften Klammern werden aus dem Ereignis gefüllt; fehlt einer, wird der Text der Plattform genutzt.
settings-row-chat-events-event-text-help = Platzhalter: {"{"}username{"}"} {"{"}tier{"}"} {"{"}months{"}"} {"{"}years{"}"} {"{"}streak{"}"} {"{"}recipient{"}"} {"{"}count{"}"} {"{"}bits{"}"} {"{"}viewers{"}"} {"{"}channel{"}"} {"{"}platform{"}"} {"{"}time{"}"} {"{"}default{"}"}. Lass ein Feld leer, um den Standardtext der Plattform zu behalten.
settings-row-chat-events-shown-events-desc = Wähle pro Plattform, welche Ereignisse im Chat erscheinen: Abos, Resubs, Geschenke, Bits, Cheers, Raids und Watch-Serien.
settings-row-chat-notes = Chat-Hinweise
settings-row-chat-notes-desc = Eine Zeile, die nur du im Chat siehst, wenn eine Regel greift oder im Testmodus greifen würde.
settings-row-chatter-names = Chatter-Namen
settings-row-chatters-animation-desc = Spielt am Rahmen ab, wenn die Nachricht eintrifft.
settings-row-chatters-fill-desc = Eine dezente Tönung innerhalb der Kontur.
settings-row-chatters-loop-desc = Animation weiterlaufen lassen, solange die Nachricht sichtbar ist.
settings-row-cheers = Cheers
settings-row-cinema-mode = Kino-Balken
settings-row-cinema-mode-desc = Tiefschwarze Letterbox-Balken nutzen. Wenn deaktiviert, passen sich die Balken deinem Theme an, sodass das Video zu schweben scheint.
settings-row-click-to-pause = Klicken zum Pausieren
settings-row-click-to-pause-desc = Klicke aufs Video, um zu pausieren oder fortzusetzen. Ausgeschaltet verlässt ein Klick nur das Chat-Eingabefeld, damit Leertaste, M und andere Player-Tasten funktionieren.
settings-row-click-to-pause-help = Doppelklick wechselt weiterhin in den Vollbildmodus. Ein pausierter Stream lädt keine Daten mehr nach, egal wie du ihn pausierst.
settings-row-clickable-text = Klickbarer Text
settings-row-clickable-text-desc = Die obere Zeile und das Streamer-Bild öffnen den Kanal.
settings-row-clip-chat-replay = Clip-Chat-Wiedergabe
settings-row-clip-chat-replay-desc = Zeigt neben einem Clip den Chat, der während der Aufnahme live lief.
settings-row-clip-chat-replay-help = Setzt voraus, dass die Originalübertragung noch verfügbar ist; ältere Clips haben daher teils kein Chat-Replay.
settings-row-close-button = Schließen-Button
settings-row-collapse-badges = Abzeichen bündeln
settings-row-collapse-badges-desc = Fasst zusätzliche Add-on-Abzeichen ab dieser Anzahl im Overlay zu einer +N-Pille zusammen. Twitch-eigene Abzeichen bleiben immer sichtbar.
settings-row-collapse-repeats = Wiederholungen bündeln
settings-row-collapse-repeats-help = Abgleich: „Fast identisch“ ignoriert Groß-/Kleinschreibung, doppelte Leerzeichen und Satzzeichen am Ende, sodass „LULW!!“ zu „lulw“ zählt. Minimum legt fest, ab wie vielen Nachrichten der Zähler erscheint. Zeitfenster bestimmt, wie lange eine Serie offen bleibt; danach startet ein neuer Zähler. Zählerfarbe färbt das kleine x12. Mod- & VIP-Ausnahme belässt Mods, VIPs und den Streamer auf eigenen Zeilen. Moderierte Kanäle schaltet das Bündeln dort ab, wo du Mod bist, damit keine zu moderierende Nachricht untergeht.
settings-row-colon-emotes = Doppelpunkt-Emotes
settings-row-colon-emotes-desc = Tippe : und einen Buchstaben, um das Emote-Menü zu öffnen und zu sehen, woher jedes Emote stammt.
settings-row-color = Farbe
settings-row-color-desc = Standard passt zum Stil: Twitch-Pink oder StreamNook-Lila.
settings-row-color-help = Eine Farbe steuert Kontur, Füllung, Balken und Label gemeinsam.
settings-row-commands = Befehle
settings-row-connection = Verbindung
settings-row-corner-radius = Eckenradius
settings-row-counts-as-a-mention = Zählt als Erwähnung
settings-row-counts-as-a-mention-desc = Dein @Name zählt immer. Diese Begriffe zählen ebenfalls für Benachrichtigungen und den Verlauf.
settings-row-custom-font = Eigene Schriftart
settings-row-custom-font-desc = Lädt automatisch, sowohl hier als auch in deinem Overlay.
settings-row-custom-host = Eigener Host
settings-row-custom-host-desc = Was die meisten selbst gehosteten Uploader erwarten. Liefert der Host den Link als Klartext zurück, lass das letzte Feld leer.
settings-row-custom-mod-vip-badges = Eigene Mod- & VIP-Abzeichen
settings-row-custom-mod-vip-badges-desc = Zeigt die eigenen FrankerFaceZ-Mod- und VIP-Abzeichen des Kanals.
settings-row-custom-mod-vip-badges-help = Ausgeschaltet siehst du die normalen Twitch-Mod- und VIP-Abzeichen. Eigene Kanal-Grafiken können beliebig aussehen und bleiben deshalb aus, bis du sie aktivierst.
settings-row-dark = Dunkel
settings-row-dark-desc = Eine kräftigere, dunklere Kontur.
settings-row-deleted-messages = Gelöschte Nachrichten
settings-row-deleted-messages-desc = Wie eine Nachricht aussieht, nachdem ein Mod sie löscht oder den Absender in den Timeout schickt bzw. bannt.
settings-row-detailed-log = Ausführliches Protokoll
settings-row-detailed-log-desc = Schreibt Verbindungs-, Wiedergabe- und Chat-Aktivität in streamnook.log auf diesem Gerät, damit sich Fehler nachträglich nachvollziehen lassen.
settings-row-detailed-log-help = Lass dies an, falls du Fehler melden möchtest; ausgeschaltet enthält das Protokoll kaum verwertbare Infos. Die Datei bleibt auf deinem Gerät, bis du sie teilst.
settings-row-direction = Richtung
settings-row-direction-desc = Wo neue Nachrichten erscheinen.
settings-row-disk-cache = Festplatten-Cache
settings-row-drops-progress = Drops-Fortschritt
settings-row-drops-progress-help = Erscheint nur, solange der aktuell geschaute Kanal einen Drop freischaltet. Das Abzeichen in der Titelleiste und die Drops-Seite funktionieren auch ohne diese Anzeige.
settings-row-dynamic-island = Dynamic Island
settings-row-dynamic-island-desc = Benachrichtigungen erscheinen in der Mitteilungszentrale oben im Fenster.
settings-row-emoji-style = Emoji-Stil
settings-row-emoji-style-desc = Ein einheitliches Emoji-Set auf allen Plattformen.
settings-row-emoji-style-help = „System“ verwendet stattdessen die Emoji-Schriftart deines Geräts.
settings-row-emote-size = Emote-Größe
settings-row-emotes-badges-badges-desc = Abzeichen direkt von der Plattform: Abonnent, Moderator, VIP und weitere.
settings-row-emotes-badges-size-desc = Wie groß hochgeladene Bilder in deinem Overlay dargestellt werden.
settings-row-entrance = Einblendung
settings-row-entrance-desc = Wie jede neue Nachricht hereinkommt.
settings-row-entrance-help = Gleiten kommt von links rein. Driften schwebt diagonal ein. Aufsteigen federt hoch. Pop vergrößert sich. Stempel setzt von oben auf.
settings-row-event-style = Ereignis-Stil
settings-row-event-text = Ereignistext
settings-row-events-animation-desc = Spielt auf dem Ring ab, wenn das Ereignis eintrifft.
settings-row-events-cheers-desc = Zeigt Bits-Cheers im Text wie normale Nachrichten oder als Ereigniskarte wie Abos und Raids.
settings-row-events-event-style-desc = Eine dezente Tönung, ein dünner Ring in Plattformfarbe oder der StreamNook-Farbverlauf.
settings-row-events-event-style-help = Jeder Stil zeigt die Abzeichen und den 7TV-Paint-Namen des Absenders.
settings-row-events-event-text-desc = Eigener Ereignistext: deine Formulierung für jedes Ereignis mit Platzhaltern für die Details.
settings-row-events-event-text-help = Lass ein Feld leer, um den Text der Plattform zu behalten. Klicke auf einen Platzhalter, um ihn am Cursor einzufügen, oder öffne die ganze Liste für alle Möglichkeiten.
settings-row-events-fill-desc = Eine fast transparente Tönung im Ring, abgestimmt auf die Konturfarbe.
settings-row-events-loop-desc = Animation weiterlaufen lassen, solange das Ereignis sichtbar ist.
settings-row-events-shown-events-desc = Welche Ereignisse erscheinen, pro Plattform getrennt einstellbar.
settings-row-fill = Füllung
settings-row-fill-help = Farblich an die Kontur angepasst, sodass die Nachricht hervorgehoben statt nur umrandet wirkt. Der StreamNook-Stil hat eine eigene Tönung.
settings-row-filters = Filter
settings-row-filters-desc = Nur Mods, nur Abonnenten, Erwähnungen, Links oder alles, was du beschreiben kannst. Starte mit einer Vorlage und wähle den Filter über das Trichter-Symbol im Chat-Kopf. Beim Wechseln gehen keine Nachrichten verloren.
settings-row-filters-help = Filter sind kurze Ausdrücke wie message.content contains 'giveaway' or author.subbed, verknüpft mit and, or und Klammern. Jede Nachricht wird beim Eintreffen einmal im Backend geprüft, sodass Filter pro Fenster keine Leistung kosten.
settings-row-first-time-chatters = Erstmalige Chatter
settings-row-first-time-chatters-desc = Hebt die allererste Nachricht einer Person im Kanal hervor.
settings-row-first-time-chatters-help = Twitch nutzt die bekannte Kontur und Beschriftung aus dem Twitch-Chat. StreamNook nutzt die lila Hervorhebung der App. Nur Twitch sendet dieses Signal, auf anderen Plattformen greift es nicht.
settings-row-follow-raids = Raids folgen
settings-row-follow-raids-desc = Wenn der Streamer einen anderen Kanal raidet, wechselt StreamNook automatisch mit (Anmeldung erforderlich).
settings-row-followed-channels = Gefolgte Kanäle
settings-row-followed-channels-desc = Prüft deine gefolgten Kanäle auf fehlende Emotes und deren Speicherbedarf und lädt sie im Hintergrund herunter, während du etwas anderes machst.
settings-row-followed-channels-help = 1. Gefolgte scannen. 2. Anzahl und Größe prüfen. 3. Herunterladen. Gemeinsame Emotes werden nur einmal gespeichert und bereits zwischengespeicherte übersprungen, sodass ein neuer Durchlauf nur Neues lädt. Am besten starten, wenn du kurz weg vom PC bist.
settings-row-font = Schriftart
settings-row-from = Von
settings-row-from-desc = Wessen Bilder in deinem Overlay angezeigt werden.
settings-row-full-screen-chat-background-desc = Wie deckend der Hintergrund der Chat-Spalte ist. Niedrigere Werte lassen mehr vom Video durchscheinen; der Text bleibt scharf.
settings-row-full-screen-chat-width-desc = Wie breit die Chat-Spalte über dem Video ist.
settings-row-giant-emotes = Riesen-Emotes
settings-row-giant-emotes-desc = Das Gigantify-Power-up („Emote vergrößern“), in 4-facher Größe wie auf Twitch.
settings-row-giant-emotes-help = Das letzte Emote einer vergrößerten Nachricht erscheint in 4-facher Größe darunter.
settings-row-gifs = GIFs
settings-row-gifs-desc = GIFs von Tier-2- und Tier-3-Abonnenten im Chat, groß dargestellt wie ein vergrößertes Emote.
settings-row-gifs-help = Jedes GIF erscheint direkt nach dem Namen an der getippten Stelle, genau wie Wörter. Ausgeschaltet wird stattdessen die Kurzbeschreibung von Twitch angezeigt.
settings-row-gift-sub-batches = Geschenkte Abo-Pakete
settings-row-gift-sub-batches-desc = Eine einzelne „verschenkt N Abos“-Zeile samt Empfängern bei Abo-Paketen statt einer Zeile pro Abo.
settings-row-gift-sub-batches-help = Schalte dies aus, um jedes geschenkte Abo als eigene Zeile zu sehen.
settings-row-glassiness = Glaseffekt
settings-row-glassiness-desc = Wie durchscheinend und mattiert alle Oberflächen sind, über alle Themes hinweg.
settings-row-glassiness-help = 100 % ist der typische Glas-Look; 0 % entfernt Transparenz und Weichzeichner für ein komplett flaches, deckendes Design.
settings-row-height = Höhe
settings-row-height-desc = Größere Höhe zeigt mehr Chat gleichzeitig.
settings-row-hidden-everywhere = Überall ausgeblendet
settings-row-hidden-everywhere-desc = Nachrichten dieser Nutzer erscheinen auf keiner Plattform mehr. Füge jemanden hier oder über seine Profilkarte im Chat hinzu.
settings-row-hidden-per-channel = Pro Kanal ausgeblendet
settings-row-hidden-per-channel-desc = Beim Schauen über Profilkarten hinzugefügt. Entfernst du einen Namen, erscheinen seine Nachrichten in dem Kanal wieder.
settings-row-hide-bots = Bots ausblenden
settings-row-hide-bots-desc = Nightbot, StreamElements, andere bekannte Bots sowie alle mit Bot-Abzeichen.
settings-row-hide-bots-help = Kanal-Bots unterscheiden sich und manche rutschen durch. Blende übersehene Bots nach Namen unter „Ausgeblendete Konten“ aus.
settings-row-hide-commands = Befehle ausblenden
settings-row-hide-commands-desc = Hält Chat-Befehle wie !title vom Overlay fern; wähle unten, welche betroffen sind.
settings-row-hide-link-only-messages = Reine Link-Nachrichten ausblenden
settings-row-hide-link-only-messages-desc = Blendet Nachrichten aus, die nur aus einem Link bestehen. Ein Link mit weiterem Text bleibt sichtbar.
settings-row-hide-link-only-messages-help = Ein Bild, das das Overlay über „Hochgeladene Bilder“ anzeigt, gilt nicht als reiner Link und bleibt sichtbar. Ereignisse sind nicht betroffen.
settings-row-hide-shared-chat = Geteilten Chat ausblenden
settings-row-hide-shared-chat-desc = Blendet Nachrichten aus dem anderen Kanal in einem geteilten Twitch-Chat aus, sodass du nur die Chatter dieses Kanals siehst.
settings-row-hide-strikethrough = Durchstreichen ausblenden
settings-row-hide-strikethrough-desc = Nachrichten nach Bann, Timeout oder Löschung bleiben unverändert stehen, ohne durchgestrichen zu werden.
settings-row-highlight-appearance-style-help = Deckkraft regelt, wie deutlich die Zeilentönung erscheint (nur im Standard-Stil). 20 % entspricht dem ursprünglichen Look.
settings-row-hold-menu-buttons = Buttons im Halte-Menü
settings-row-hold-menu-buttons-desc = Löschen, Timeout und Bannen im Gedrückthalten-Menü.
settings-row-hover-buttons = Hover-Buttons
settings-row-hover-buttons-desc = Bannen, Löschen und 10-Minuten-Timeout in der Ecke der Nachricht unter dem Mauszeiger; weitere Zeiten sind einen Klick entfernt. Kopieren und Anpinnen sind immer da.
settings-row-hover-pause = Pause beim Überfahren
settings-desc-chat-also-pauses-while-your-b127 = Der Chat pausiert auch, solange deine Maus darüber liegt, und läuft von selbst weiter, sobald du wegfährst oder stillhältst. Hochscrollen pausiert den Chat immer.
settings-desc-chat-also-pauses-while-your-2af8 = Der Chat pausiert auch, solange deine Maus darüber liegt, und läuft weiter, sobald du wegfährst. Hochscrollen pausiert den Chat immer.
settings-row-ignored-phrases = Ignorierte Begriffe
settings-row-ignored-phrases-desc = Nachrichten mit diesen Wörtern erscheinen in keinem Chat. Der Absender erfährt nichts davon. Einfache Wörter genügen; für genaue Treffer lassen sich Regex oder Ganzes Wort pro Begriff aktivieren.
settings-row-images-tab = Bilder-Tab
settings-row-images-tab-desc = Der Bilder-Tab im Emote-Menü zum Auswählen und Senden von Bildern.
settings-row-images-tab-help = Beim ersten Senden eines Bilds an einen Host fragt StreamNook einmal nach. Links aller hier gelisteten Hosts erscheinen im StreamNook-Chat direkt als Bild.
settings-row-italic = Kursiv
settings-row-italic-desc = Stellt Nachrichtentext kursiv dar. Aktionen (/me) sind immer kursiv.
settings-row-keep-chat = Chat behalten
settings-row-keep-chat-desc = Die Kompaktansicht behält den Chat dort, wo er angedockt ist, statt ihn auszublenden. Das Fenster behält deine gewählte Größe und das Video macht Platz für den Chat.
settings-row-keep-chat-help = Chat neben dem Bild behält die Fensterbreite und verringert die Höhe; Chat darunter behält die Höhe und wird schmaler, sodass nie schwarze Balken entstehen. Ein Hover-Chat braucht keinen Platz. Ausgeschaltet zeigt die Kompaktansicht nur das Bild.
settings-row-keep-on-top = Immer im Vordergrund
settings-row-keep-on-top-desc = Solange die Kompaktansicht aktiv ist, schwebt der kleine Player über anderen Apps, sodass dein Browser ihn beim Klicken nicht verdeckt.
settings-row-keep-on-top-help = Sobald du die Kompaktansicht verlässt, verhält sich das Fenster wieder normal.
settings-row-known-bots = Bekannte Bots
settings-row-known-bots-desc = Blendet StreamElements, Nightbot, Moobot und weitere bekannte Chat-Bots in jedem Kanal aus.
settings-row-languages = Sprachen
settings-row-languages-desc = Streams in Entdecken und bei Kick. Standardmäßig deine Systemsprache, bis du eine Auswahl triffst.
settings-row-layout-background-desc = Transparent lässt deine Szene durchscheinen. Deckend legt eine Fläche hinter den Chat.
settings-row-layout-width-desc = Wie breit das Overlay ist; lange Nachrichten brechen bei schmalerer Breite früher um.
settings-row-left-handed-swipes = Wischen für Linkshänder
settings-row-left-handed-swipes-desc = Auf einer Nachricht nach links wischen zum Moderieren und nach rechts zum Antworten, also genau umgekehrt zum Standard.
settings-row-length = Länge
settings-row-line-height = Zeilenhöhe
settings-row-line-height-desc = Zeilenabstand innerhalb einer umgebrochenen Nachricht.
settings-row-linked-accounts = Verknüpfte Konten
settings-row-linked-accounts-desc = Speichert, welche weiteren Plattformen du verbunden hast, damit sie eine Neuinstallation überstehen.
settings-row-links = Links
settings-row-links-desc = „Akzent“ gibt Links eine eigene Farbe. „Fließtext“ belässt sie wie den restlichen Text.
settings-row-location = Speicherort
settings-row-location-help = Design, Chat-Layout, Tastenkürzel, Hervorhebungen, eigene Befehle, Player- und Benachrichtigungsoptionen sowie deine eigenen Themes liegen alle in dieser einen Datei.
settings-row-log-export = Protokolle exportieren
settings-row-log-export-desc = Speichert deine Protokolle als eine ZIP-Datei in Downloads oder teilt sie direkt mit einer App, damit du sie an eine Fehlermeldung anhängen kannst.
settings-row-log-folder = Protokollordner
settings-row-log-folder-desc = Öffnet den Ordner mit streamnook.log, damit du die Datei an eine Fehlermeldung anhängen kannst.
settings-row-log-panel = Protokoll-Leiste
settings-row-log-panel-desc = Zeigt das Mod-Protokoll neben dem Chat: eine Leiste mit aktuellen Timeouts, Banns und gelöschten Nachrichten in Echtzeit.
settings-row-loop = Endlosschleife
settings-row-loop-help = Glanz und Puls wiederholen sich alle 5 Sekunden. Umlauf dreht sich durchgängig.
settings-row-low-latency = Geringe Latenz
settings-row-low-latency-desc = Läuft auf unterstützten Kanälen so nah an live wie die Twitch-Website. Standardmäßig aktiv.
settings-row-low-latency-help = Ausgeschaltet wird der breitere Standard-Puffer genutzt. Wenn ein Stream ruckelt oder nicht startet, schalte dies zuerst aus.
settings-row-max-lines = Max. Zeilen
settings-row-max-lines-desc = Zeilen pro Nachricht; zu lange Nachrichten werden abgeschnitten, damit keine Textwand die ganze Fläche füllt.
settings-row-media-keys = Medientasten
settings-row-media-keys-desc = Die Play/Pause-Taste deiner Tastatur pausiert und startet den Stream. Schalte dies aus, damit Medientasten deinem Musikplayer gehören. Gilt nach einem Neustart von StreamNook.
settings-row-media-keys-help = Ausgeschaltet verschwindet StreamNook auch aus dem Windows-Medienfeld. Windows liest das beim Start von StreamNook ein, daher reicht Minimieren in den Tray nicht: starte hier neu oder beende über den Tray und öffne die App erneut.
settings-row-member-list = Mitgliederliste
settings-row-member-list-desc = Die Zeile unter deinem Namen in der Mitgliederliste eines Servers.
settings-row-mentions-while-youre-away = Erwähnungen bei Abwesenheit
settings-row-mentions-while-youre-away-desc = Der StreamNook-Server überwacht den Chat deiner gefolgten Kanäle auf deinen Namen und Antworten und hält Erwähnungen sowie Hervorhebungen auf allen Geräten synchron. 7 Tage gespeichert.
settings-row-menu-style = Menüstil
settings-row-menu-style-desc = Eine Liste, die sich über den Chat-Namen öffnet, oder eine Tab-Leiste unter dem Chat-Kopf für direkten Wechsel mit einem Klick.
settings-row-messages-a-minute = Nachrichten pro Minute
settings-row-messages-a-minute-desc = Maximale Anzahl an Nachrichten, die deine Regeln pro Minute über alle Geräte senden dürfen.
settings-row-messages-first = Nachrichten zuerst
settings-row-messages-first-desc = Öffnet direkt den letzten Chatverlauf der Person. Ausgeschaltet öffnet sich zuerst das Profil mit Abzeichen und Statistiken. In beiden Fällen kannst du in der Karte umschalten.
settings-row-middle-click-mute = Mittelklick stummschalten
settings-row-middle-click-mute-desc = Klicke mit dem Mausrad auf den Player, um stumm- oder laut zu schalten.
settings-row-middle-click-opens-multinook = Mittelklick öffnet MultiNook
settings-row-middle-click-opens-multinook-desc = Klicke mit dem Mausrad auf einen Stream auf der Startseite oder in der Seitenleiste, um ihn in MultiNook zu öffnen.
settings-row-middle-click-opens-multinook-help = Ein Stream, den du bereits schaust, rutscht im Raster direkt daneben.
settings-row-missed-mentions = Verpasste Erwähnungen
settings-row-missed-mentions-desc = Bei aktiven „Erwähnungen bei Abwesenheit“ überwacht der StreamNook-Server den Chat deiner gefolgten Kanäle auf Erwähnungen und Antworten und hebt sie auf, bis deine App sie abholt. Deine Apps melden zudem erkannte Treffer und was du gelesen oder geleert hast, damit alle Geräte denselben Posteingang zeigen. Deine Hervorhebungsbegriffe verlassen das Gerät nie.
settings-row-missed-mentions-help = Jede Erwähnung wird 7 Tage gespeichert. Schaltest du es aus, werden die auf dem Server gespeicherten Einträge sofort gelöscht.
settings-row-mod-commands = Mod-Befehle
settings-row-mod-commands-desc = Mods können das Overlay direkt über den Chat neu laden oder leeren.
settings-row-mod-commands-help = Streamer und Moderatoren tippen !refreshoverlay zum Neuladen oder !clearoverlay zum Leeren. Der Befehl selbst erscheint nie im Overlay.
settings-row-moderating-messages-ban-confirmation-desc = Bannen in einer Profilkarte erfordert ein zweites Tippen, damit ein Ausrutscher niemanden bannt. Beim Wischen musst du ohnehin gedrückt halten.
settings-row-moderation-actions-ban-confirmation-desc = Bannen erfordert ein zweites Bestätigen, damit ein Ausrutscher niemanden bannt. Gilt für Profilkarte, Hover-Buttons, Zeilen-Buttons und die Taste B; das Ziehen des Reglers auf Bannen ist ohnehin bewusst.
settings-row-muted-chats = Stumme Chats
settings-row-names = Namen
settings-row-names-desc = Hinter Benutzernamen, inklusive 7TV-Paints.
settings-row-new-people-to-whisper-a-day = Neue Empfänger pro Tag
settings-row-new-people-to-whisper-a-day-desc = Maximale Anzahl neuer Personen, die deine Regeln pro Tag über alle Geräte anflüstern dürfen.
settings-row-notifications = Benachrichtigungen
settings-row-nuke = /nuke
settings-row-nuke-desc = Bannt, gibt Timeouts oder löscht alle aktuellen Nachrichten, die zu einem Wort oder /regex/flags passen: /nuke <Muster> <Aktion> <Vergangenheit[:Zukunft]>.
settings-row-nuke-help = Muster ist der gesuchte Text. Aktion ist delete, ban oder eine Dauer wie 10m. Vergangenheit legt fest, wie weit zurückgesucht wird; ergänze :Zukunft, um auch danach noch neue Treffer abzufangen.
settings-row-nuke-reason = /nuke-Begründung
settings-row-nuke-reason-desc = Wird bei jedem Bann und Timeout eines /nuke hinterlegt. Leer lassen, um einfach „/nuke“ einzutragen.
settings-row-oled-accent = OLED-Akzent
settings-row-oled-accent-desc = Die Leuchtfarbe auf tiefem Schwarz
settings-row-opacity = Deckkraft
settings-row-outline-color = Konturfarbe
settings-row-outline-color-desc = Eine feste Ringfarbe für alle Ereignisse. „Standard“ gibt jedem Ereignis die Farbe seiner Plattform.
settings-row-paste-upload = Per Einfügen hochladen
settings-row-paste-upload-desc = Füge einen Screenshot ins Eingabefeld ein, um ihn hochzuladen. Standardmäßig aus, da man leicht versehentlich einfügt.
settings-row-paste-upload-help = Nur Bilder, die ins Chat-Feld eingefügt werden, werden hochgeladen, und nur wenn dies aktiv ist. Eingefügter Text bleibt unberührt.
settings-row-personal-emotes = Persönliche Emotes
settings-row-personal-emotes-desc = Emotes, die ein 7TV-Abonnent aus seinem persönlichen Set in jeden Kanal mitbringt.
settings-row-personal-emotes-help = Das persönliche 7TV-Set eines Abonnenten funktioniert in jedem Kanal, sodass Chatter Emotes zeigen können, die dein Kanal nie hinzugefügt hat. Ausgeschaltet erscheinen sie als normaler Text. Die eigenen 7TV-Emotes deines Kanals bleiben unberührt.
settings-row-personalized = Personalisiert
settings-row-personalized-desc = Nutzt dein Twitch-Konto, um Entdecken auf deinen Geschmack abzustimmen. Ausgeschaltet sind Empfehlungen anonym und richten sich nur nach deiner Region.
settings-row-phrases = Begriffe
settings-row-phrases-desc = Blendet Nachrichten aus, die diese Wörter oder Ausdrücke enthalten.
settings-row-phrases-help = Greift überall in der Nachricht, unabhängig von Groß-/Kleinschreibung und Kanalmoderation. Ereignisse sind nicht betroffen.
settings-row-picture-in-picture = Bild-in-Bild
settings-row-picture-in-picture-desc = Verlässt du die App während eines Streams, schwebt das Video in einem kleinen Fenster weiter.
settings-row-picture-in-picture-help = Ausgeschaltet wechselt der Stream direkt zur Hintergrundwiedergabe oder pausiert, falls auch diese aus ist.
settings-row-placement = Position
settings-row-placement-desc = Wo das große Emote erscheint.
settings-row-placement-help = Links, Mitte und Rechts geben ihm eine eigene Zeile unter der Nachricht. „Im Text“ lässt es an der getippten Stelle, sodass eine reine Emote-Nachricht direkt nach dem Namen steht.
settings-row-platforms = Plattformen
settings-row-platforms-desc = Blendet Nachrichten einer Plattform aus, ohne die Quelle zu entfernen.
settings-row-position = Position
settings-row-position-desc = Dockt den Chat links, rechts oder unter dem Player an oder blendet ihn aus, damit das Video das ganze Fenster füllt. Gilt im Fenster und im Kinomodus.
settings-row-position-help = „Bei Hover einblenden“ (nur links oder rechts) hält den Chat am Rand versteckt und fährt ihn aus, wenn du mit der Maus dorthin fährst. Der Player verkleinert sich entsprechend, genau wie beim Aufziehen. Der Vollbildmodus des Players hat eigene Einstellungen unter „Vollbild-Chat“ unten.
settings-row-post-in-other-channels = In anderen Kanälen posten
settings-row-post-in-other-channels-desc = Regeln dürfen auch in fremden Chats posten, höchstens einmal pro Chat je Intervall.
settings-row-prefix = @-Präfix
settings-row-prefix-desc = Behält das @ vor YouTube-Benutzernamen bei.
settings-row-prefix-help = YouTube-Namen kommen als @Handles an. Ausgeschaltet wird das führende @ bei jedem Namen entfernt.
settings-row-presets = Vorlagen
settings-row-presets-desc = Gängige Größen als Startpunkt, danach unten feinjustieren.
settings-row-privacy-policy = Datenschutz
settings-row-privacy-policy-desc = Alles, was StreamNook speichert, wer es sehen kann und wie du es löschen lässt.
settings-row-profile-pictures = Profilbilder
settings-row-profile-pictures-desc = Avatare neben den Namen.
settings-row-profile-pictures-help = YouTube und TikTok senden Avatare. Twitch und Kick bieten keine, dort ändert sich nichts.
settings-row-quick-mod = Schnellmoderation
settings-row-quick-mod-help = Regler und Zeilen-Buttons erscheinen bei Nachrichten anderer Chatter. Bei deinen eigenen Nachrichten, denen des Kanalinhabers und anderer Moderatoren (außer im eigenen Kanal) gibt es nichts zu bannen oder zu timeouten, daher bleiben sie ausgeblendet. Jeder Reglerschritt hat bei jeder Chat-Breite denselben Abstand (über „Länge“); ein schmaler Chat staucht sie passend zusammen. Jeder Timeout und Bann bietet „Rückgängig“ im Hinweis. Der Chat hält an, solange dein Zeiger auf einer moderierbaren Nachricht liegt, damit nichts wegscrollt, und holt beim Wegfahren wieder auf. Timeouts richten sich nach der Plattform: Kick rundet auf ganze Minuten auf und begrenzt auf eine Woche, YouTube kennt nur einen 5-Minuten-Timeout.
settings-row-readable-colors = Lesbare Farben
settings-row-readable-colors-desc = Hellt zu dunkle Namensfarben für bessere Lesbarkeit auf.
settings-row-readable-colors-help = Hellt die eigene Farbe eines Chatters so weit auf, bis sie sich gut von Blasen, Hintergrund oder Stream abhebt. Der Farbton bleibt gleich, und 7TV-Paints bleiben unverändert.
settings-row-recent-chat = Letzter Chat
settings-row-recent-chat-desc = Startet das Overlay direkt mit den letzten Nachrichten des Kanals.
settings-row-recent-chat-help = Beim Start füllt sich das Overlay mit bis zu 40 aktuellen Twitch-Nachrichten statt auf neue zu warten. Gelöschte Nachrichten bleiben weg.
settings-row-recommended = Empfohlen
settings-row-recommended-desc = Zeigt den Bereich „Empfohlen“ in der Seitenleiste. Schalte dies aus, um nur gefolgte Kanäle und Favoriten zu sehen.
settings-row-redemption-color = Einlösungsfarbe
settings-row-redemption-color-desc = Die Tönung hinter Kanalpunkte-Nachrichten wie „Meine Nachricht hervorheben“.
settings-row-redemption-color-help = Solange du keine wählst, nutzen sie Cyan und Blau deines Themes.
settings-row-redemption-style = Einlösungsstil
settings-row-redemption-style-desc = Wie Kanalpunkte-Nachrichten wie „Meine Nachricht hervorheben“ auffallen: gestreifte Tönung, gleichmäßige Fläche oder ein Balken am linken Rand.
settings-row-redemption-style-help = „Einlösungsfarbe“ legt den Farbton für alle drei Varianten fest.
settings-row-redemptions = Einlösungen
settings-row-redemptions-desc = Eine Chatzeile, wenn jemand eine Kanalpunkte-Belohnung ohne eigene Chatnachricht einlöst.
settings-row-redemptions-help = Belohnungen, die ohnehin im Chat erscheinen, bleiben unverändert.
settings-row-replies = Antworten
settings-row-replies-desc = Wie eine Antwort die ursprüngliche Nachricht anzeigt.
settings-row-replies-help = „Kontextzeile“ zeigt in einer feinen Linie über der Antwort, wem geantwortet wird und was gesagt wurde. „@Name“ zeigt nur diesen Namen, als kleines Etikett hinter dem Namen der schreibenden Person. „Aus“ zeigt die Nachricht ohne Bezug.
settings-row-restore = Wiederherstellen
settings-row-restore-desc = Wähle eine Sicherungsdatei, dann übernimmt StreamNook diese Einstellungen und lädt sich neu.
settings-row-restore-help = Deine aktuellen Einstellungen werden ersetzt; exportiere vorher, wenn du zurückmöchtest. Deine Twitch-Anmeldung bleibt unberührt.
settings-row-restore-on-reload = Beim Neuladen wiederherstellen
settings-row-restore-on-reload-desc = Stellt die letzten Chatnachrichten wieder her, wenn die OBS-Quelle neu lädt.
settings-row-restore-on-reload-help = Ausgeschaltet wird das Overlay beim Öffnen von OBS oder beim Streamstart geleert. Ein Neuladen mitten im Stream (Aktualisierung oder Szenenwechsel innerhalb von 2 Minuten) behält die letzten Nachrichten trotzdem.
settings-row-resume-vods = VODs fortsetzen
settings-row-save-logs = Chat-Logs speichern
settings-row-save-logs-desc = Schreibt den Chat beim Schauen in einfache Textdateien: ein Ordner pro Kanal, eine Datei pro Tag.
settings-row-save-logs-help = Die Dateien wachsen mit dem Chat, sodass bei aktiven Kanälen über Wochen einiges zusammenkommt; alte Tage kannst du jederzeit im Ordner löschen. „Ordner“ legt das Ziel fest (über Durchsuchen wählbar; der Pfeil daneben setzt den Standard zurück). „Kanäle“ begrenzt das Protokoll auf genannte Kanäle; leer protokolliert jeden geöffneten Kanal. „Zeitstempel“ setzt vor jede Zeile die Uhrzeit. „Ereignisse“ protokolliert zusätzlich Abos, Raids, Ankündigungen, Timeouts und gelöschte Nachrichten.
settings-row-saved-reasons = Gespeicherte Gründe
settings-row-saved-reasons-desc = Werden beim Bannen oder Timeout über Profilkarte oder Nachricht vorgeschlagen. Einer pro Zeile; der erste wird vorausgefüllt.
settings-row-scroll-for-about = Scrollen für Kanalinfo
settings-row-scroll-volume = Lautstärke per Mausrad
settings-row-scroll-volume-desc = Scrolle mit dem Mausrad über dem Player, um den Stream lauter oder leiser zu stellen.
settings-row-scroll-volume-help = „Schrittweite“ bestimmt, um wie viel eine Rasterung des Mausrads die Lautstärke ändert.
settings-row-scrollbar-marks = Scrollleisten-Markierungen
settings-row-scrollbar-marks-desc = Kleine Striche auf der Chat-Scrollleiste zeigen, wo Erwähnungen, Abos, Ankündigungen und angepinnte Nachrichten liegen, damit du beim Zurücklesen nichts verpasst.
settings-row-scrollbar-marks-help = Ein Strich übernimmt die Hervorhebungsfarbe seiner Nachricht. Mehrere Ereignisse derselben Art, wie eine Gift-Bomb, verschmelzen zu einem Balken, und Erwähnungen liegen immer ganz oben.
settings-row-search-depth = Suchtiefe
settings-row-search-depth-desc = Wie weit die Strg+F-Suche zurückreicht: gespeicherte Nachrichten pro Chat. Höhere Werte finden ältere Nachrichten; 1000 entsprechen etwa einem Megabyte pro offenem Chat.
settings-row-search-depth-help = Wird im Backend statt in der Chat-Ansicht gehalten, damit das Scrollen bei jedem Wert flüssig bleibt. Bereich: 200 bis 5000.
settings-row-services = Dienste
settings-row-services-desc = Schalte Abzeichen-Dienste einzeln ein oder aus.
settings-row-services-help = StreamNook ist das Mitgliedsabzeichen, die übrigen stammen von Drittanbietern. Neu hinzugekommene Dienste sind zunächst aus.
settings-row-shadow = Schatten
settings-row-shadow-desc = Ein Schatten, damit Text, Namen und Abzeichen über jeder Szene lesbar bleiben.
settings-row-shape = Form
settings-row-shape-desc = Abgerundet, Pille oder Sprechblase.
settings-row-shape-help = „Abgerundet“ nutzt den Eckenradius unten. „Pille“ rundet die Enden vollständig ab. „Sprechblase“ zieht die Ecke unten links wie im Messenger ein.
settings-row-show = Anzeigen
settings-row-show-desc = Dein Status, während du nach einem Stream suchst.
settings-row-show-in-the-tray = Im Tray anzeigen
settings-row-show-in-the-tray-desc = Hält deinen Status aktiv, auch wenn alle StreamNook-Fenster geschlossen sind und die App im Tray weiterläuft.
settings-row-shown-as = Anzeigen als
settings-row-shown-events = Angezeigte Ereignisse
settings-row-sidebar-style-help = „Bei Hover ausklappen“ (nur bei Kompakt) öffnet die Seitenleiste vollständig beim Überfahren mit der Maus und klappt sie danach wieder ein.
settings-row-size = Größe
settings-row-size-help = 1,00x ist die gewohnte GIF-Größe. Sie wirkt zusätzlich zur Emote-Größe; größere Emotes machen also auch GIFs größer.
settings-row-small-badge = Kleines Symbol
settings-row-small-badge-desc = Der kleine Kreis in der Ecke des großen Bildes.
settings-row-smooth-resume = Sanft fortsetzen
settings-row-sound = Ton
settings-row-sound-desc = Spielt bei jeder Benachrichtigung einen leisen Ton ab.
settings-row-sound-help = Alle Töne sind sanft und kurz, damit dich keiner erschreckt. Lautstärke: Lass den Regler los, um ihn probezuhören.
settings-row-source-tag = Quellen-Kennzeichnung
settings-row-source-tag-desc = Zeigt pro Nachricht an, von welcher Plattform sie stammt: als Punkt, Symbol oder Plattformname.
settings-row-spacing = Abstand
settings-row-spacing-desc = Abstand zwischen Nachrichten.
settings-row-speed = Geschwindigkeit
settings-row-speed-help = 1 Sekunde ist das Tempo, das Twitch normalen Zuschauern in einem Kanal erlaubt. Moderatoren, VIPs und der Streamer dürfen schneller sein. Wer schneller sendet als seine Rolle erlaubt, verliert Zeilen, kann für eine Stunde stummgeschaltet werden oder riskiert einen Timeout wegen Spam. Ein Durchlauf stoppt automatisch, wenn Twitch drei Zeilen in Folge verwirft oder einen Timeout meldet.
settings-row-start-muted = Stumm starten
settings-row-start-muted-desc = Jeder Stream startet stummgeschaltet, bis du den Ton aktivierst.
settings-row-start-quality = Startqualität
settings-row-start-quality-desc = Jeder Stream öffnet in dieser Qualität; im Player kannst du sie jederzeit wechseln. „Auto“ regelt bei schwacher Verbindung herunter, damit der Stream weiterläuft, und danach wieder hoch.
settings-row-stay-in-chat = Im Chat bleiben
settings-row-stay-in-chat-desc = Wenn der geschaute Stream endet, bleibst du im Chat des Kanals, statt wegzuschalten.
settings-row-steps = Schritte
settings-row-steps-desc = Welche Aktionen beim Wischen erscheinen, mildeste zuerst. Tippe auf eine Dauer, um sie zu entfernen.
settings-row-storage = Speicher
settings-row-storage-help = Das Leeren ist sicher und lässt Einstellungen sowie Anmeldung unberührt. Beim ersten Besuch eines Kanals fühlt sich der Chat kurz langsamer an, bis sich der Cache wieder füllt.
settings-row-stream-switching = Stream-Wechsel
settings-row-stream-switching-desc = Geht der geschaute Kanal offline, sucht StreamNook einen neuen Live-Stream aus und startet ihn für dich.
settings-row-stream-switching-help = Ziel: „Gleiche Kategorie“ wählt den meistgeschauten Live-Stream im selben Spiel bzw. derselben Kategorie; „Gefolgte Streams“ wählt einen deiner gefolgten Live-Kanäle. „Hinweis“ zeigt bei jedem Wechsel ein Popup mit dem neuen Kanal.
settings-row-streamnook-button = StreamNook-Button
settings-row-strength = Stärke
settings-row-strength-desc = Wie kräftig der Schatten ist.
settings-row-strikethrough = Durchstreichen
settings-row-strikethrough-desc = Streicht den Nachrichtentext durch.
settings-row-style = Stil
settings-row-style-desc = Wie Einträge nach Schweregrad hervorgehoben werden. Die Vorschau nutzt ein Beispielereignis.
settings-row-suggest-while-typing = Beim Tippen vorschlagen
settings-row-suggest-while-typing-desc = Schlägt passende Emotes schon ab 3 getippten Buchstaben vor (Anfang oder Mitte des Namens), ganz ohne vorangestellten Doppelpunkt. Mit Tab vervollständigen.
settings-row-super-chat-currency = Super-Chat-Währung
settings-row-super-chat-currency-desc = Rechnet jeden YouTube Super Chat in eine Währung um oder zeigt den ursprünglichen Betrag an.
settings-row-swipe-to-moderate = Wischen zum Moderieren
settings-row-system-notifications = Systembenachrichtigungen
settings-row-test-notification = Testbenachrichtigung
settings-row-test-notification-desc = Sendet eine Beispielmeldung, damit du Position, Ton und Stil direkt prüfen kannst.
settings-row-test-upload = Upload testen
settings-row-test-upload-desc = Sendet ein 1-Pixel-Testbild an den gewählten Host und zeigt den zurückgegebenen Link an.
settings-row-text = Text
settings-row-text-badges-desc = Hinter Abzeichen, genau in deren eigener Form.
settings-row-text-desc = Hinter Nachrichten- und Ereignistext.
settings-row-text-size-desc = Wie weit sich der Schatten ausbreitet. 0 schaltet ihn aus.
settings-row-theater-mode = Kinomodus
settings-row-theater-mode-help = Ausgeschaltet behält der Kinomodus Titelleiste und Seitenleiste sichtbar. Die Startseite behält ihre Titelleiste immer, da dort Tabs und Suche sitzen. Dies ist nicht der Vollbildmodus des Players (Button, Taste F oder Doppelklick aufs Video), der nur das Video zeigt; dort holst du den Chat mit dem Chat-Button oder C dazu.
settings-row-theme = Design
settings-row-this-device = Dieses Gerät
settings-row-this-devices-name = Name dieses Geräts
settings-row-this-devices-name-desc = Wird auf deinen anderen Geräten angezeigt, wenn dieses zuerst antwortet.
settings-row-timeout-lengths = Timeout-Zeiten
settings-row-timer = Zeitmesser
settings-row-timer-desc = „Uptime“ zählt ab dem Zeitpunkt, zu dem der Stream live ging.
settings-row-timestamps = Zeitstempel
settings-row-title-bar-auto-hide = Titelleiste ausblenden
settings-row-title-bar-auto-hide-desc = Gleitet während der Wiedergabe weg, sodass das Bild das Fenster füllt; fahre mit der Maus an den oberen Rand, um sie zurückzuholen.
settings-row-title-flash = Fenstertitel blinken
settings-row-title-flash-desc = Lässt den Fenstertitel blinken, wenn eine Hervorhebung eintrifft, während StreamNook im Hintergrund ist, bis du wieder wechselst.
settings-row-title-flash-help = Der beim Betreten eines Kanals geladene Chatverlauf löst kein Blinken aus.
settings-row-toasts = Popups
settings-row-toasts-desc = Jede Benachrichtigung erscheint zusätzlich als kleine Karte am Fensterrand.
settings-row-toasts-help = Position: Klicke auf eine Stelle auf dem Mini-Bildschirm, um Popups in diese Ecke oder an diesen Rand zu setzen. „Randabstand“ bestimmt den Abstand zur oberen oder unteren Fensterkante; höhere Werte rücken sie weiter hinein.
settings-row-top-line = Obere Zeile
settings-row-twitch-badges = Twitch-Abzeichen
settings-row-twitch-badges-desc = Bestimmte Arten von Twitch-Abzeichen ausblenden.
settings-row-twitch-badges-help = Vorhersage umfasst alle blauen, rosa und grauen Tipps. Geschenkte Abos betrifft Top-Schenker- und Geschenk-Abzeichen. Bits betrifft Bits-Ranglisten und Cheer-Abzeichen. Mod- & VIP-Rollen umfasst Lead-Mod, Mod und VIP. Sonstige umfasst Prime, Turbo sowie Event- und Spiel-Abzeichen. Dein eigenes Broadcaster-Abzeichen erscheint immer.
settings-row-underline = Unterstreichen
settings-row-undo = /undo
settings-row-undo-desc = Macht den letzten /nuke in diesem Kanal rückgängig. Banns und Timeouts werden aufgehoben; gelöschte Nachrichten bleiben weg, da Twitch sie nicht wiederherstellen kann.
settings-row-uploaded-images = Hochgeladene Bilder
settings-row-uploaded-images-desc = Bilder, die Chatter mit StreamNook senden, erscheinen direkt in der Nachricht statt als Link.
settings-row-uploaded-images-help = Nur Links von StreamNooks Bild-Hosts werden als Bild gerendert. „Vertraute Chatter“ meint Streamer, Mods, VIPs und Abonnenten. Gelöschte Nachrichten verschwinden weiterhin aus dem Overlay.
settings-row-vary-repeats = Wiederholungen variieren
settings-row-vary-repeats-desc = Fügt unsichtbare Zeichen ein, wenn eine Zeile die vorherige wiederholt, damit Twitch sie nicht als Duplikat blockiert.
settings-row-vary-repeats-help = Twitch verwirft Nachrichten, die innerhalb von 30 Sekunden mit deiner vorherigen identisch sind. Ausgeschaltet sendet /spam deinen Text genau wie getippt und Wiederholungen können verworfen werden.
settings-row-version-and-platform = Version und Plattform
settings-row-version-and-platform-desc = Speichert deine Build-Version, dein Betriebssystem, wann die App zuletzt offen war und ob Update-Prüfungen ankommen.
settings-row-version-and-platform-help = So fällt ein defekter Update-Pfad auf. Ohne diese Info sieht eine App, die still nicht mehr aktualisiert, genauso aus wie eine aktuelle.
settings-row-vertical-screens = Hochkant-Monitore
settings-row-vertical-screens-desc = Ist das Fenster höher als breit, bleiben nur Video und Chat im Bild: Das Video nutzt die volle Breite und der Chat füllt den Platz darunter, unabhängig von „Position“.
settings-row-vertical-screens-help = Gemacht für gedrehte Monitore: Maximiere StreamNook dort, dann sitzt der Stream oben und der Chat darunter, während Titelleiste und Seitenleiste eingeklappt bleiben und ausfahren, wenn du an den oberen oder linken Rand fährst. Die Ansicht folgt der Fensterform, greift also auch bei einem schmalen hohen Fenster auf einem breiten Monitor, und stellt bei breitem Fenster alles zurück. Ausgeblendeter Chat bleibt verborgen, und die Kompaktansicht behält ihr eigenes Layout. Im Hochformat pausiert die Seitenverhältnis-Sperre, da der Chat den restlichen Platz füllt.
settings-row-video-codecs = Video-Codecs
settings-row-vod-positions = VOD-Positionen
settings-row-vod-positions-help = Nur vergangene Übertragungen, die du selbst öffnest, niemals Live-Streams. 90 Tage gespeichert. Schalte unter Player > VODs fortsetzen die Gerätesynchronisierung aus, dann wird nichts weiter gesendet.
settings-row-volume-leveling = Lautstärke-Ausgleich
settings-row-volume-leveling-desc = Gleicht Lautstärkeschwankungen im Stream aus und hebt den Pegel zusätzlich zum normalen Regler an.
settings-row-volume-leveling-help = Der Ton durchläuft zuerst einen Kompressor und dann eine Boost-Stufe. „Boost“ regelt die zusätzliche Verstärkung nach der Kompression; 100 % bedeutet keinen Extra-Boost. „Kompressor“ steuert das genaue Regelverhalten; fahre über ein Label, um seine Funktion zu sehen. Die Standardwerte sorgen für eine saubere, ausgewogene Anhebung.
settings-row-watch-button = Anschauen-Button
settings-row-watch-button-desc = Öffnet Kanal, VOD oder Clip direkt für Freunde, die darauf klicken.
settings-row-weight = Schriftstärke
settings-row-weight-desc = Wie kräftig der Text wirkt. Benutzernamen bleiben immer fett.
settings-row-when-you-unpause = Beim Fortsetzen
settings-row-when-you-unpause-desc = Wo ein pausierter Live-Stream wieder einsetzt. „Wo pausiert“ macht genau dort weiter; „Direkt zu Live“ springt ans aktuelle Live-Ende.
settings-row-when-you-unpause-help = „Wo pausiert“: Nach etwa 30 Sekunden Pause ist der Stream weitergezogen und springt dennoch zu live. „Direkt zu Live“: Selbst eine kurze Pause kehrt live zurück, knapp hinter dem Moment des Pausierens. VODs setzen immer genau dort fort, wo du pausiert hast.
settings-row-where-images-go = Ziel-Host für Bilder
settings-row-where-images-go-desc = Der Host, auf den deine Bilder hochgeladen werden. Jeder mit dem Link kann das Bild sehen.
settings-row-width = Breite
settings-row-your-songs = Deine Songs
settings-row-your-songs-desc = Jeder erkannte Song, neuester zuerst, mit Links und dem Kanal, in dem du ihn gehört hast.
settings-row-zoom-to-fill = Zoom zum Ausfüllen
settings-row-zoom-to-fill-desc = Im Querformat füllt der Stream lange Displays aus, indem oben und unten leicht beschnitten wird. Auch per Pinch-Geste am Video umschaltbar.
settings-section-about = Über StreamNook
settings-section-account-data = Kontodaten
settings-section-account-data-desc = Wenn du angemeldet bist, speichert StreamNook ein paar Angaben zu deinem Konto. Deine Chatnachrichten und alles, was du tippst, gehören nicht dazu; der Chat läuft direkt zwischen dir und der Plattform.
settings-section-activity = Aktivität
settings-section-animations = Animationen
settings-section-animations-desc = Wie stark sich die Oberfläche bewegt, von vollen Animationen bis sofort.
settings-section-audio-boost = Audio-Boost
settings-section-auto-switch = Auto-Wechsel
settings-section-auto-switch-desc = Was passiert, wenn der geschaute Stream endet, und wohin StreamNook dich als Nächstes bringt.
settings-section-autocomplete = Autovervollständigung
settings-section-backup-restore = Sicherung & Wiederherstellung
settings-section-backup-restore-desc = Behalte eine Kopie deiner Konfiguration, um sie nach einem Reset, einer Neuinstallation oder auf einem neuen PC wiederherzustellen.
settings-section-badge-highlights = Abzeichen-Hervorhebungen
settings-section-badge-highlights-desc = Hebt jede Nachricht von Nutzern mit einem bestimmten Twitch-Abzeichen hervor. Nutze name/version (z. B. moderator/1) oder name/* für beliebige Versionen.
settings-section-behavior = Verhalten
settings-section-behavior-desc = Wie der Chat fließt: wo neue Nachrichten landen, wie lange sie bleiben und was beim Neuladen passiert.
settings-section-buttons = Buttons
settings-section-cache = Cache
settings-section-cache-desc = Speichert Emotes, Abzeichen und Kanalinfos lokal, damit der Chat sofort ohne erneutes Laden startet. Hier siehst du den Speicherverbrauch oder startest frisch.
settings-section-channel-points = Kanalpunkte
settings-section-channel-points-desc = Einsammeln von Bonustruhen im aktuell geschauten Kanal.
settings-section-chat-behavior = Chat-Verhalten
settings-section-chat-events = Chat-Ereignisse
settings-section-chat-events-desc = Welche Live-Aktivitäten des Kanals beim Schauen erscheinen. Schalte einzelne Punkte aus, um den Chat ruhig zu halten.
settings-section-chat-input = Chat-Eingabe
settings-section-chat-input-desc = Praktische Helfer im Eingabefeld und welche Buttons daneben liegen.
settings-section-chat-logging = Chat-Protokollierung
settings-section-chat-logging-desc = Speichert eine Textkopie des Chats auf deiner Festplatte, zum späteren Durchsuchen oder für andere Tools.
settings-section-chat-placement = Chat-Position
settings-section-chat-placement-desc = Wo der Chat neben dem Player sitzt.
settings-section-chatter-highlights = Chatter-Hervorhebungen
settings-section-chatter-highlights-desc = Hebt Nachrichten bestimmter Chatter-Gruppen hervor. Funktioniert neben deinen Begriffs-Hervorhebungen und ändert das Blinken bei Erwähnungen oder Antworten nicht.
settings-section-chatters = Chatter
settings-section-chatters-desc = Bild, Name und Extras der Person hinter jeder Nachricht.
settings-section-combined-chat = Kombinierter Chat
settings-section-combined-chat-desc = Zeigt die Chats eines Streamers von seinen anderen Plattformen neben dem geschauten Stream an.
settings-section-compact-view-desc = Der kleine Player für den Zweitmonitor: ob er im Vordergrund bleibt und welche Fenstergröße er nutzt.
settings-section-connection-codecs = Verbindung & Codecs
settings-section-connection-codecs-desc = Wie StreamNook den Stream von Twitch abruft und wie geduldig es bei langsam startenden Kanälen bleibt.
settings-section-custom-commands = Eigene Befehle
settings-section-custom-sounds = Eigene Sounds
settings-section-custom-sounds-desc = Deine eigenen Audiodateien bis je 2 MB. Einmal hinzugefügt, erscheinen sie in jeder Ton-Auswahl neben den integrierten Tönen: für Hervorhebungen, Erwähnungen und Benachrichtigungen. StreamNook speichert eine eigene Kopie, sodass Verschieben der Originaldatei nichts kaputtmacht.
settings-section-develop = Entwickeln
settings-section-develop-desc = Lädt ein Plugin, an dem du arbeitest, direkt aus seinem Ordner (mit plugin.toml). Es wird als Dev angezeigt, überspringt Signaturprüfungen und fragt dennoch nach denselben Berechtigungen wie ein Store-Plugin.
settings-section-devices = Geräte
settings-section-diagnostics = Diagnose
settings-section-diagnostics-desc = Wie viel StreamNook ins Protokoll schreibt und wo du die Datei findest, wenn jemand danach fragt.
settings-section-discover-desc = Was der Entdecken-Tab und der Bereich „Empfohlen“ in der Seitenleiste anzeigen.
settings-section-display = Darstellung
settings-section-docked-chats = Angedockte Chats
settings-section-docked-chats-desc = Chats, die du neben dem Stream offen hältst, und wie du zwischen ihnen wechselst.
settings-section-drops = Drops
settings-section-drops-desc = Dein Fortschritt bei Drops im aktuell geschauten Kanal.
settings-section-emotes-badges = Emotes & Abzeichen
settings-section-emotes-badges-desc = Emote-Größe und alle Arten von Abzeichen.
settings-section-events = Ereignisse
settings-section-events-desc = Abos, Geschenke, Raids und mehr. Wie sie aussehen und welche Ereignisse jede Quelle anzeigt.
settings-section-filters = Filter
settings-section-filters-desc = Hält Bots, Befehle und reine Links vom Overlay fern.
settings-section-filters-search = Filter & Suche
settings-section-filters-search-desc = Filtert einen vollen Chat auf das Wesentliche und findet frühere Nachrichten. Filter legst du hier an und wählst sie über das Trichter-Symbol im Chat-Kopf. Strg+F öffnet die Suche in jedem Chat.
settings-section-full-screen-chat = Vollbild-Chat
settings-section-hidden-accounts = Ausgeblendete Konten
settings-section-hidden-accounts-desc = Blende bestimmte Personen pro Quelle anhand ihres Benutzer- oder Anzeigenamens aus.
settings-section-hidden-channels-desc = Ein ausgeblendeter Kanal erscheint nie in Entdecken, Kategorien oder Empfohlen. Rechtsklicke auf einen Stream und wähle „Kanal ausblenden“.
settings-section-hidden-messages = Ausgeblendete Nachrichten
settings-section-hidden-messages-desc = Hält bestimmte Nutzer, Bots, Befehle und Begriffe aus deinem Chat fern. Betrifft nur deine Ansicht; es wird nichts an die Plattform gesendet und deine eigenen Nachrichten bleiben immer sichtbar.
settings-section-highlight-appearance = Aussehen der Hervorhebungen
settings-section-highlight-appearance-desc = Gilt für alle Hervorhebungsarten unten: Begriffe, Benutzernamen, Abzeichen und Chatter-Gruppen.
settings-section-highlight-phrases = Begriffs-Hervorhebungen
settings-section-highlight-phrases-desc = Hebt Nachrichten hervor, die bestimmte Wörter, Namen oder Muster enthalten, mit kurzem Aufleuchten oder mit „Getönt lassen“ dauerhaft farbig. Erwähnungen deines Namens und Antworten auf dich werden immer hervorgehoben; diese hier kommen dazu.
settings-section-image-uploads = Bild-Uploads
settings-section-image-uploads-desc = Sende ein Bild über den Bilder-Tab im Emote-Menü in den Chat. Es wird zum gewählten Host hochgeladen und der Link landet in deiner Nachricht.
settings-section-installed = Installiert
settings-section-installed-desc = Plugins erweitern StreamNook um Funktionen. Jedes darf nur das tun, was auf seiner Karte steht.
settings-section-keyboard-shortcuts = Tastenkürzel
settings-section-landscape-chat = Chat im Querformat
settings-section-landscape-chat-desc = Wie sich Video und Chat im Querformat den Bildschirm teilen.
settings-section-latency-buffering = Latenz & Puffer
settings-section-latency-buffering-desc = Wie nah der Player am Live-Signal bleibt und wie viel er vorab lädt.
settings-section-layout = Layout
settings-section-layout-desc = Größe und Hintergrund des Overlays; stelle deine OBS-Browserquelle auf dieselbe Breite und Höhe ein.
settings-section-limits = Limits
settings-section-links = Links
settings-section-log-highlights = Protokoll-Hervorhebungen
settings-section-log-highlights-desc = Färbt Einträge im Mod-Protokoll nach Schweregrad. Wähle die Darstellungsart und passe die Farbe jeder Kategorie an.
settings-section-mass-actions = Massenaktionen
settings-section-mass-actions-desc = Befehle im Chat-Eingabefeld, um viele Nachrichten gleichzeitig zu moderieren. Funktionieren nur in Kanälen, in denen du Mod bist; sonst bewirken sie nichts.
settings-section-mentions = Erwähnungen
settings-section-mentions-desc = Alles, was dich erwähnt oder dir antwortet, bleibt im Benachrichtigungsverlauf der Dynamic Island erhalten.
settings-section-messages = Nachrichten
settings-section-messages-desc = Wie jede Nachricht aussieht.
settings-section-mod-logs = Mod-Protokolle
settings-section-mod-logs-desc = Eine laufende Liste von Timeouts, Banns und Löschungen im geschauten Kanal, damit du siehst, was das Mod-Team tut.
settings-section-mod-reasons = Mod-Begründungen
settings-section-mod-reasons-desc = Was zu einem Bann oder Timeout hinterlegt wird. Twitch zeigt diese Gründe in der Mod-Ansicht des Kanals an.
settings-section-mod-rooms = Mod-Räume
settings-section-mod-rooms-desc = Private, verschlüsselte Chaträume für die Mod-Teams der Kanäle, die du moderierst. Freigeschaltet durch eine einmalige Twitch-Zustimmung, die nur deine Mod-Kanäle bestätigt und keine Aktionen auf deinem Konto ausführen kann.
settings-section-moderating-messages = Nachrichten moderieren
settings-section-moderating-messages-desc = Zwei Wege, Nachrichten in moderierten Kanälen zu löschen, zu timeouten oder zu bannen. Sind beide aus, bietet die Zeile „Moderieren“ auf der Profilkarte weiterhin alle Aktionen.
settings-section-moderation-actions = Moderationsaktionen
settings-section-moderation-actions-desc = Direkt auf einer Nachricht bannen, timeouten oder löschen. Nur in Kanälen, in denen du Mod oder Streamer bist, und niemals gegen dich selbst, den Kanalinhaber oder andere Mods (außer in deinem eigenen Kanal).
settings-section-mouse-controls = Maussteuerung
settings-section-mouse-controls-desc = Steuere den Player einhändig mit der Maus. Die Steuerung gilt für den Hauptplayer und jede MultiNook-Kachel.
settings-section-nicknames = Spitznamen
settings-section-nicknames-desc = Spitznamen, die du einzelnen Chattern gegeben hast. Nur für dich sichtbar. Über die Profilkarte im Chat setzen oder entfernen.
settings-section-notifications = Benachrichtigungen
settings-section-notify-me-about = Benachrichtigen bei
settings-section-notify-me-about-desc = Wähle, welche Ereignisse eine Benachrichtigung wert sind.
settings-section-offline-chat = Offline-Chat
settings-section-offline-chat-desc = Der Chat eines Kanals, während er nicht live ist: sein Offline-Bildschirm, die letzte Übertragung und der Stream, sobald er startet.
settings-section-palette-sections = Paletten-Bereiche
settings-section-performance-mode-desc = Eine leichtere Darstellung, die CPU und Grafikkarte schont, während StreamNook neben einem Spiel läuft. Der Stream selbst bleibt unverändert.
settings-section-picture = Bild
settings-section-picture-desc = Die Fensterform und was das Video umgibt.
settings-section-pictures = Bilder
settings-section-playback = Wiedergabe
settings-section-playback-desc = Wie jeder Stream startet; das meiste kannst du weiterhin direkt im Player umstellen.
settings-section-player-buttons = Player-Buttons
settings-section-player-buttons-desc = Wähle, welche Aktions-Buttons oben rechts im Videoplayer erscheinen. Jeder erscheint nur, wenn er sinnvoll ist (Clip bei clipbaren Streams, MultiNook und Aktualisieren bei Live-Streams usw.).
settings-section-preload-emotes = Emotes vorladen
settings-section-preload-emotes-desc = Lädt alle Emotes deiner gefolgten Kanäle vorab herunter, damit sich das Emote-Menü in jedem ihrer Chats sofort öffnet.
settings-section-presets = Vorlagen
settings-section-reminders = Erinnerungen
settings-section-reminders-desc = Zeilen, die nach einem Timer oder bei bestimmten Wörtern gepostet werden. Sie folgen ihren eigenen Schaltern, nicht dem Status oben.
settings-section-removed-messages = Entfernte Nachrichten
settings-section-removed-messages-desc = Wie Timeouts, Banns und Löschungen direkt im Chat erscheinen. Standardmäßig bleiben entfernte Nachrichten durchgestrichen stehen.
settings-section-repeated-messages = Wiederholte Nachrichten
settings-section-repeated-messages-desc = Wenn mehrere Leute gleichzeitig dasselbe schreiben, wird die Serie in einer Zeile mit Zähler gebündelt statt den Chat zu fluten.
settings-section-rules = Regeln
settings-section-rules-desc = Jede Regel wartet auf ein Ereignis, prüft ihre Bedingungen und handelt dann. Neue Regeln starten im Testmodus.
settings-section-settings-file = Einstellungsdatei
settings-section-settings-file-desc = Alle deine StreamNook-Anpassungen liegen in einer Datei auf diesem Gerät; deine Twitch-Anmeldung wird getrennt gespeichert, damit sie nie in einer Sicherung landet.
settings-section-sidebar-desc = Wie viel von der Kanalliste beim Schauen im Bild bleibt.
settings-section-small-notices = Kleine Hinweise
settings-section-small-notices-desc = Kurze Bestätigungen, auf die du verzichten kannst. Fehler erscheinen immer.
settings-section-song-identification = Song-Erkennung
settings-section-sound = Ton
settings-section-sound-desc = Ein dezenter Ton bei jeder Benachrichtigung, wenn du möchtest.
settings-section-sources = Quellen
settings-section-sources-desc = Die Kanäle, deren Chat dieses Overlay einliest, beliebig über Plattformen gemischt.
settings-section-spam-pyramid = Spam & Pyramide
settings-section-spam-pyramid-desc = Wie /spam und /pyramid ihre Zeilen senden.
settings-section-status = Status
settings-section-streamer-mode = Streamer-Modus
settings-section-streamer-mode-desc = Blendet im Livestream aus, was nicht ins Bild gehört: Zuschauerzahlen im Chat-Kopf werden versteckt, Link-Vorschauen stummgeschaltet, Zeilen eingeschränkter (Low-Trust) Nutzer ausgeblendet und Hervorhebungs-Sounds stummgestellt. „Auto“ erkennt OBS, Streamlabs, XSplit, Twitch Studio und vMix.
settings-section-text = Text
settings-section-text-desc = Schriftart, Größe und Lesbarkeit des Nachrichtentexts.
settings-section-theme = Design
settings-section-user-cards = Profilkarten
settings-section-user-cards-desc = Die Karte, die sich öffnet, wenn du jemanden im Chat anklickst.
settings-section-username-highlights = Nutzer-Hervorhebungen
settings-section-username-highlights-desc = Hebt Nachrichten bestimmter Nutzer per Login-Namen immer hervor. Groß-/Kleinschreibung wird ignoriert.
settings-section-window-desc = Was der Schließen-Button tut, wie sich Einstellungen öffnen und was der Kinomodus ausblendet.
settings-section-your-themes = Deine Themes
settings-section-your-themes-desc = Deine eigenen Kreationen
settings-section-youtube-chat = YouTube-Chat
settings-section-youtube-chat-desc = Einstellungen speziell für YouTube-Chat: welchen der beiden Feeds du liest und wie Super-Chat-Beträge angezeigt werden.
settings-sub-animation = Animation
settings-sub-arrival-effect = Eingangseffekt
settings-sub-background = Hintergrund
settings-sub-boost = Boost
settings-sub-buttons = Buttons
settings-sub-channels = Kanäle
settings-sub-clock = Uhrzeit
settings-sub-collapsed = Eingeklappt
settings-sub-color = Farbe
settings-sub-compact = Kompakt
settings-sub-compressor = Kompressor
settings-sub-counter-color = Zählerfarbe
settings-sub-custom-mod-vip-badges = Eigene Mod- & VIP-Abzeichen
settings-sub-delay = Verzögerung
settings-sub-destination = Ziel
settings-sub-device-sync = Gerätesync
settings-sub-dictionary = Wörterbuch
settings-sub-display-name = Anzeigename
settings-sub-edge-distance = Randabstand
settings-sub-events = Ereignisse
settings-sub-flash = Aufleuchten
settings-sub-folder = Ordner
settings-sub-for = Für
settings-sub-freeze-emotes = Emotes einfrieren
settings-sub-gap = Abstand
settings-sub-hide-sidebar = Seitenleiste ausblenden
settings-sub-hide-sidebar-desc = Gleitet rein, wenn du an den linken Rand fährst.
settings-sub-hide-title-bar = Titelleiste ausblenden
settings-sub-hide-title-bar-desc = Gleitet herunter, wenn du an den oberen Rand fährst.
settings-sub-highlight-words = Wörter hervorheben
settings-sub-hover-expand = Bei Hover ausklappen
settings-sub-hover-reveal = Bei Hover einblenden
settings-sub-italic = Kursiv
settings-sub-keep-tinted = Getönt lassen
settings-sub-kinds = Arten
settings-sub-label = Label
settings-sub-length = Länge
settings-sub-live-streams = Live-Streams
settings-sub-loop = Endlosschleife
settings-sub-match = Abgleich
settings-sub-matching = Übereinstimmung
settings-sub-minimum = Minimum
settings-sub-mod-vip-exemption = Mod- & VIP-Ausnahme
settings-sub-moderated-channels = Moderierte Kanäle
settings-sub-most-at-once = Max. gleichzeitig
settings-sub-my-badge = Mein Abzeichen
settings-sub-name-without = Name ohne @
settings-sub-new-drops = Neue Drops
settings-sub-next-reward = Nächste Belohnung
settings-sub-notice = Hinweis
settings-sub-only-after-a-colon = Nur nach Doppelpunkt
settings-sub-opacity = Deckkraft
settings-sub-outline-color = Konturfarbe
settings-sub-patterns = Muster
settings-sub-platform-marks = Plattform-Marken
settings-sub-platforms = Plattformen
settings-sub-position = Position
settings-sub-prefix-color = Präfix-Farbe
settings-sub-resume-after = Fortsetzen nach
settings-desc-how-long-chat-waits-after-c887 = Wie lange der Chat wartet, nachdem deine Maus stehen bleibt oder ihn verlässt, bevor er weiterläuft.
settings-desc-how-long-chat-waits-after-09d3 = Wie lange der Chat wartet, nachdem deine Maus ihn verlässt, bevor er weiterläuft.
settings-sub-rewards-button = Belohnungs-Button
settings-sub-ring-fill = Ringfüllung
settings-sub-seconds = Sekunden
settings-sub-sentences-only = Nur Sätze
settings-sub-separator = Trennzeichen
settings-sub-shape = Form
settings-sub-show = Anzeigen
settings-sub-show-all-recipients = Alle Empfänger zeigen
settings-sub-show-all-recipients-desc = Listet standardmäßig alle beschenkten Zuschauer auf. Ausgeschaltet wird ab 8 mit einem „+N weitere“-Button gekürzt. Dein eigener Name ist immer hervorgehoben.
settings-sub-show-gains = Gewinne zeigen
settings-sub-side = Seite
settings-sub-size = Größe
settings-sub-stay-paused-while-hovered = Beim Überfahren pausiert lassen
settings-sub-stay-paused-while-hovered-desc = Hält den Chat pausiert, solange deine Maus darüber bleibt, und startet den Countdown zum Fortsetzen erst, wenn der Zeiger ihn verlässt.
settings-sub-step = Schrittweite
settings-sub-steps = Schritte
settings-sub-streamers-message = Streamer-Nachricht
settings-sub-style = Stil
settings-sub-suggestions = Vorschläge
settings-sub-text = Text
settings-sub-timeout-lengths = Timeout-Zeiten
settings-sub-timestamps = Zeitstempel
settings-sub-tone = Ton
settings-sub-top-card = Obere Karte
settings-sub-trusted-sites = Vertraute Seiten
settings-sub-try-one = Testen
settings-sub-volume = Lautstärke
settings-sub-weight = Stärke
settings-sub-which-channels = Welche Kanäle
settings-sub-width = Breite
settings-sub-window = Zeitfenster
settings-sub-word-size = Wortlänge

# Phase 2b: Dynamic, conditional, slider, and data-driven Settings copy

settings-desc-a-7tv-chip-next-to-ebfe = Ein 7TV-Chip neben dem Namen, der das 7TV-Profil im Browser öffnet.
settings-desc-a-card-at-the-top-3d34 = Eine Karte oben im Chat zeigt den nächsten Drop, den du auf diesem Kanal verdienst, samt Fortschritt.
settings-desc-a-copy-is-stored-after-1b55 = Nach dem ersten Download wird eine Kopie gespeichert; ausgeschaltet werden sie bei jedem Start neu geladen. Belegt nur etwas Speicherplatz im App-Datenordner und sonst nichts. Beim Ausschalten bleibt bereits Gespeichertes erhalten; nutze dafür unten „Cache leeren“.
settings-desc-a-link-to-streamnook-app-2322 = Ein Link zu streamnook.app mit wechselndem Text.
settings-desc-a-link-to-streamnook-app-6167 = Ein Link zu streamnook.app. Abonnenten können ihn ausschalten.
settings-desc-a-note-only-you-can-689f = Eine Notiz, die nur du siehst und die auch nach Namensänderungen beim Nutzer bleibt. Praktisch für Moderatoren.
settings-desc-a-notification-confirms-each-drop-620a = Eine Benachrichtigung bestätigt jeden Drop, den StreamNook für dich abholt. Neue Drops: Beim Start prüft StreamNook deine Lieblingskategorien und sagt dir Bescheid, wenn dort neue Drops verfügbar sind.
settings-desc-a-slim-bar-above-the-e63f = Eine schmale Leiste über dem Eingabefeld zeigt den nächsten Drop, den du auf diesem Kanal verdienst. Klicke darauf, um alle hier verfügbaren Belohnungen zu sehen und fertige direkt abzuholen.
settings-desc-act-on-chat-in-channels-aa9f = Moderiere den Chat in deinen moderierten Kanälen: Bewege den Fokus mit J und K und drücke eine Aktionstaste für die markierte Nachricht.
settings-desc-adds-a-plain-english-age-a6d1 = Ergänzt neben Datumsangaben das Alter in Klartext, sodass neben „3. März 2019“ auch „(vor 6 J.)“ steht.
settings-desc-also-cycles-through-the-names-7f90 = Schaltet auch durch die Namen der Leute, die gerade im Chat sind.
settings-desc-also-suggest-display-names-of-a234 = Schlägt auch Anzeigenamen von Nutzern vor, die gerade im Chat sind.
settings-desc-animates-the-scroll-back-to-1387 = Scrollt animiert wieder nach unten, wenn du auf „Fortsetzen“ klickst oder die Pause beim Überfahren endet; das automatische Scrollen neuer Nachrichten bleibt direkt.
settings-desc-asks-twitch-for-av1-and-3dbf = Fragt bei Twitch neben h264 auch AV1- und h265-Versionen (HEVC) eines Streams an.
settings-desc-asks-twitch-for-av1-and-7291 = Fragt bei Twitch neben h264 auch AV1- und h265-Versionen (HEVC) des Streams an, die manche Kanäle bei gleicher Bandbreite in besserer Qualität bieten.
settings-desc-bring-chat-up-without-leaving-bcb0 = Blende den Chat ein, ohne den Vollbildmodus des Players zu verlassen: Drücke den Chat-Button in der Player-Steuerung oder C.
settings-desc-chat-placement-is-hidden-so-03c3 = „Chat-Position“ steht auf „Ausgeblendet“, daher gibt es im Vollbild keinen Chat zum Einblenden.
settings-desc-clicking-one-or-its-button-fd09 = Ein Klick darauf oder auf den Button öffnet StreamNook direkt an der passenden Stelle. Sie bleiben stumm, da StreamNook bereits deinen Ton abspielt. Solange dies aktiv ist, ersetzen sie die Karten in MultiChat.
settings-desc-colored-left-border-only-no-ad40 = Nur ein farbiger linker Rand, ohne Zeilentönung.
settings-desc-control-playback-while-a-stream-f419 = Steuere die Wiedergabe, während ein Stream oder VOD läuft.
settings-desc-delete-a-timeout-and-ban-f478 = Löschen, Timeout und Bannen als kleine Buttons am Anfang jeder Nachricht, jeweils mit einem Klick. Scrolle über dem Timeout, um die Dauer länger oder kürzer zu stellen.
settings-desc-deleted-messages-shared-chat-hover-73d3 = Gelöschte Nachrichten, geteilter Chat, Pause beim Überfahren, Scrollen und wie viel Chatverlauf behalten wird.
settings-desc-deleted-messages-shared-chat-scrolling-cd86 = Gelöschte Nachrichten, geteilter Chat, Scrollen und wie viel Chatverlauf behalten wird.
settings-desc-each-new-whisper-clicking-it-d256 = Jede neue Flüsternachricht. Ein Klick öffnet die Unterhaltung.
settings-desc-even-a-favorite-you-do-e5d7 = Auch bei einem Favoriten, dem du auf Twitch nicht folgst. Ein Klick öffnet den Stream.
settings-desc-even-for-a-channel-you-906f = Auch für einen Kanal, den du zu dem Zeitpunkt nicht geschaut hast.
settings-desc-highlight-a-users-first-ever-207e = Hebt die allererste Nachricht einer Person in diesem Kanal hervor.
settings-desc-highlight-a-users-first-ever-e03c = Hebt die allererste Nachricht einer Person in diesem Kanal hervor (Twitch-Tag first-msg). Standardmäßig bereits mit lila Farbverlauf aktiv; hier ausschalten oder umfärben.
settings-desc-highlight-someones-first-message-ever-13e7 = Hebt die allererste Nachricht einer Person in diesem Kanal lila hervor. Hier ausschalten oder umfärben.
settings-desc-highlight-messages-from-streamers-and-3f40 = Hebt Nachrichten von Streamern und Kanälen hervor, denen du folgst, wenn sie im Chat schreiben.
settings-desc-highlight-the-x-is-raiding-a57f = Hebt die Hinweiszeile „X raidet mit Y Zuschauern“ hervor, wenn ein Raid eintrifft.
settings-desc-highlight-users-coming-back-after-0efb = Hebt Nutzer hervor, die nach längerer Abwesenheit zurückkehren (Twitch-Tag returning-chatter).
settings-desc-highlight-users-coming-back-after-a1d9 = Hebt Nutzer hervor, die nach längerer Abwesenheit zurückkehren.
settings-desc-hold-shift-and-scroll-down-23cd = Halte Umschalt gedrückt und scrolle über dem Player nach unten, um die Kanalinfo über den Stream hochzuschieben.
settings-desc-how-close-to-live-the-64c7 = Wie nah der Player am Live-Geschehen bleibt: wie weit hinter dem Live-Punkt er läuft; niedriger ist näher an live. „Auto“ wählt einen passenden Abstand pro Kanal (Stream neu öffnen zum Anwenden).
settings-desc-how-far-behind-the-live-1820 = Wie weit hinter dem Live-Punkt der Player läuft; niedriger ist näher an live. „Auto“ wählt einen Abstand pro Kanal.
settings-desc-how-many-channels-this-person-8ab3 = Wie vielen Kanälen diese Person folgt.
settings-desc-how-many-messages-each-chat-53c0 = Wie viele Nachrichten jeder Chat zum Zurückscrollen im Bild behält; mehr Verlauf braucht mehr Arbeitsspeicher.
settings-desc-how-many-messages-each-chat-ce9f = Wie viele Nachrichten jeder Chat zum Zurückscrollen behält. Auf Smartphones ist bei 300 Schluss: mehr kostet nur Speicher und Flüssigkeit ohne echten Mehrwert.
settings-desc-how-many-people-are-in-aa8d = Wie viele Leute gerade im eigenen Chat dieser Person sind.
settings-desc-it-opens-the-changelog-to-1356 = Öffnet das Changelog direkt bei den Neuerungen. Ausgeschaltet bleiben der Update-Button in der Titelleiste und „Nach Updates suchen“ in den Änderungen weiterhin da.
settings-desc-jump-between-the-main-screens-8a4c = Wechsle zwischen den Hauptansichten von StreamNook, ohne zur Maus zu greifen.
settings-desc-keeps-emotes-and-badges-on-9f16 = Speichert Emotes und Abzeichen auf diesem Smartphone, damit Kanäle fast sofort laden.
settings-desc-keeps-the-first-one-and-af0f = Behält die erste Nachricht und zählt die weiteren direkt darauf.
settings-desc-leave-the-app-or-lock-779d = Verlässt du die App oder sperrst das Smartphone, läuft der Ton über eine Medienbenachrichtigung weiter.
settings-desc-leaves-every-message-in-chat-4c3c = Lässt jede Nachricht im Chat stehen und zählt sie nur mit, sodass nichts ausgeblendet wird.
settings-desc-leaving-the-app-floats-the-88a4 = Beim Verlassen der App schwebt das Video als Bild-in-Bild weiter. Schließen des Fensters beendet den Stream; Sperren des Smartphones pausiert ihn.
settings-desc-leaving-the-app-floats-the-9986 = Beim Verlassen der App schwebt das Video als Bild-in-Bild weiter. Schließt du das Fenster oder sperrst das Smartphone, läuft der Ton über eine Medienbenachrichtigung weiter.
settings-desc-leaving-the-app-or-locking-7a3c = Beim Verlassen der App oder Sperren des Smartphones wird der Stream pausiert.
settings-desc-loads-emotes-and-badges-from-1ffc = Lädt Emotes und Abzeichen von der Festplatte: Nach dem ersten Download wird eine Kopie auf diesem Gerät gespeichert, damit Kanäle künftig fast sofort laden. Ausgeschaltet werden sie bei jedem Start neu abgerufen.
settings-desc-none-nothing-said-in-a-1e4a = Keine. Was in einem stummgeschalteten Chat geschrieben wird, löst keine Benachrichtigung aus und landet nicht im Verlauf.
settings-desc-not-connected-grant-the-one-375b = Nicht verbunden. Erteile die einmalige Zustimmung, um Räume für die Kanäle freizuschalten, die du moderierst.
settings-desc-nothing-drawn-on-the-row-7bc2 = Keine Hervorhebung auf der Zeile.
settings-desc-nothing-drawn-the-sound-and-3b77 = Keine Hervorhebung. Ton und Blinken im Fenstertitel bleiben aktiv.
settings-desc-nothing-on-the-left-edge-489d = Nichts am linken Rand. Nutze die Hover-Buttons unten oder die Tastatur.
settings-desc-nothing-said-in-these-chats-e155 = Was in diesen Chats geschrieben wird, löst keine Benachrichtigung aus und landet nicht im Verlauf.
settings-desc-off-starts-every-vod-from-d5fb = „Aus“ startet jedes VOD von vorn und blendet die Reihe „Weiterschauen“ aus; Positionen bleiben auf den Videokarten dennoch gemerkt. „Live-Streams“ fügt Streams hinzu, die du mittendrin verlassen hast, und öffnet deren Aufzeichnung genau dort; bis zum Ende geschaute oder nur kurz angezappte Streams erscheinen dort nicht. „Gerätesync“ hält deine Reihe „Weiterschauen“ und deine Position in jedem VOD auf jedem angemeldeten StreamNook synchron und speichert sie für Twitchs eigene Apps in deinem Twitch-Konto.
settings-desc-off-starts-every-vod-from-df3f = „Aus“ startet jedes VOD von vorn. Gemerkt werden nur vergangene Übertragungen, die du selbst öffnest, niemals laufende Live-Streams. „Gerätesync“ hält deine Position in jedem VOD auf jedem angemeldeten StreamNook synchron und speichert sie für Twitchs eigene Apps in deinem Twitch-Konto.
settings-desc-only-after-a-colon-a-f83b = Nur nach Doppelpunkt: Ein normales Wort erhält keine Vorschläge. Beginne es mit einem Doppelpunkt wie :lul für passende Emotes oder mit @ für Chatter.
settings-desc-press-tab-to-complete-the-557e = Drücke Tab, um das getippte Emote zu vervollständigen, oder tippe : und einen Buchstaben, um alle nutzbaren Emotes zu sehen.
settings-desc-press-the-dotted-handle-on-c2ca = Ziehe den gepunkteten Griff am linken Rand einer Nachricht nach rechts: Löschen, dann längere Timeouts, dann Bannen nach einer kurzen Pause. Loslassen führt aus. Zurückziehen, von der Nachricht wegfahren oder Esc drücken bricht ab.
settings-desc-reopen-the-stream-to-apply-ecbf = Öffne den Stream neu, um Änderungen anzuwenden.
settings-desc-reopening-a-past-broadcast-picks-b3b2 = Beim erneuten Öffnen einer vergangenen Übertragung geht es an der letzten Stelle weiter, und die Startseite zeigt eine „Weiterschauen“-Reihe.
settings-desc-reopening-a-past-broadcast-picks-fd7f = Beim erneuten Öffnen einer vergangenen Übertragung geht es genau dort weiter, wo du aufgehört hast.
settings-desc-repeats-are-left-completely-alone-fc41 = Wiederholungen bleiben völlig unverändert.
settings-desc-resolving-location-5497 = Speicherort wird ermittelt...
settings-desc-says-what-it-switched-from-ad23 = Zeigt die alte und neue Kategorie an, höchstens alle paar Minuten pro Kanal. Ein Klick öffnet den Stream.
settings-desc-scroll-down-over-the-player-abb7 = Scrolle über dem Player nach unten, um die Kanalinfo über den Stream hochzuschieben.
settings-desc-shift-is-needed-because-the-0a29 = Umschalt ist nötig, weil das normale Mausrad die Lautstärke steuert. Schaltest du „Lautstärke per Mausrad“ aus, reicht einfaches Herunterscrollen.
settings-desc-shortcuts-inside-multichat-windows-these-02d4 = Tastenkürzel in MultiChat-Fenstern. Diese sind vorerst fest und lassen sich nicht neu belegen.
settings-desc-shortcuts-inside-the-chat-box-da10 = Tastenkürzel im Chat-Eingabefeld. Diese sind vorerst fest und lassen sich nicht neu belegen.
settings-desc-shortcuts-that-work-anywhere-in-d3ff = Tastenkürzel, die überall in StreamNook funktionieren.
settings-desc-some-channels-offer-them-at-a47d = Manche Kanäle bieten sie bei gleicher Bandbreite in besserer Qualität an. Schalte dies aus, falls auf älterer Hardware Dekodierfehler oder ein schwarzes Bild auftreten. Gilt beim nächsten Laden eines Streams ohne Neustart.
settings-desc-style-carousel-puts-the-best-c4e4 = Stil: „Karussell“ setzt den besten Treffer direkt in deine Nachricht ein, und jedes weitere Tab tauscht ihn gegen den nächsten (Umschalt+Tab geht zurück; an einer leeren Stelle beginnt es mit deinen Favoriten und den Kanal-Emotes). „Liste“ zeigt alle nutzbaren Emotes samt Herkunft; Pfeiltasten wählen, Tab oder Enter fügt ein, Esc schließt. Übereinstimmung: „Beginnt mit“ verlangt den Anfang des Namens, „Enthält“ findet überall im Namen. Die :-Liste und „Beim Tippen vorschlagen“ suchen immer überall im Namen, sodass peepo auch widepeepoHappy findet.
settings-desc-style-is-a-tinted-wash-0e9f = „Stil“ wählt zwischen einer getönten Fläche mit Balken links oder einem Ring um die Nachricht; „Ringfüllung“ ergänzt eine dezente, farblich passende Füllung im Ring. Das Aufleuchten hebt die Zeile beim Eintreffen kurz hervor (Glanz, Puls oder ein Funke am Rand), und „Endlosschleife“ lässt es weiterlaufen.
settings-desc-subscribers-can-show-the-platform-63f0 = Abonnenten können stattdessen die Plattform anzeigen, z. B. „Schaut Twitch“.
settings-desc-the-about-pill-that-appears-49ff = Die Kanalinfo-Pille, die beim Überfahren des Players erscheint, öffnet sie ebenfalls immer.
settings-desc-the-bell-beside-it-turns-9eb3 = Die Glocke daneben schaltet Live-Meldungen für diesen Kanal ein oder aus.
settings-desc-the-greeting-when-streamnook-opens-b6c8 = Die Begrüßung, wenn StreamNook angemeldet startet
settings-desc-the-moment-it-starts-streaming-77b9 = Sobald der Kanal live geht. Ein Klick öffnet den Stream.
settings-desc-the-music-note-identifies-the-328d = Die Musiknote erkennt den laufenden Song, und der Pfeil daneben öffnet deine Songs.
settings-desc-the-name-after-the-activity-7554 = Der Name nach dem Aktivitätswort. Twitch und YouTube erhalten in Discord zudem ihr eigenes Symbol.
settings-desc-their-pronouns-from-pronouns-alejo-8c58 = Die Pronomen über pronouns.alejo.io, wo Chatter sie einmal für alle Chat-Clients festlegen. Eine kleine Anfrage pro Person, sechs Stunden zwischengespeichert. Standardmäßig aus, da es sich um eine Drittanbieter-Abfrage handelt.
settings-desc-they-stay-silent-since-streamnook-17dd = Sie bleiben stumm, da StreamNook bereits deinen Ton abspielt. Solange dies aktiv ist, ersetzen sie die Karten in MultiChat.
settings-desc-tint-your-own-outgoing-messages-8512 = Tönt deine eigenen gesendeten Nachrichten ein, damit du sie in schnellen Chats sofort wiederfindest.
settings-desc-tinted-row-background-plus-colored-5a7c = Getönter Zeilenhintergrund plus farbiger linker Rand.
settings-desc-total-months-subscribed-for-people-0bd3 = Gesamte Abo-Monate für Personen, die aktuell kein Abo haben.
settings-desc-turn-this-off-if-you-53c6 = Schalte dies aus, falls auf älterer Hardware Dekodierfehler oder ein schwarzes Bild auftreten. Gilt beim nächsten Laden eines Streams ohne Neustart.
settings-desc-type-part-of-an-emote-0132 = Tippe einen Teil eines Emote-Namens im Chat, um passende Emotes über dem Eingabefeld zu sehen. Wische durch die Leiste für weitere und tippe eines zum Einfügen an. Ist „Nur nach Doppelpunkt“ aktiv, beginne das Wort mit einem Doppelpunkt.
settings-desc-uses-a-little-disk-space-84ae = Belegt nur etwas Speicherplatz im App-Datenordner und sonst nichts. Beim Ausschalten bleibt bereits Gespeichertes erhalten; nutze dafür unten „Cache leeren“.
settings-desc-view-cache-info-shows-a-5ad1 = „Cache-Infos anzeigen“ zeigt an, wie viel auf der Festplatte liegt, „Ordner öffnen“ zeigt die Dateien und „Cache leeren“ löscht alle gespeicherten Emotes und Abzeichen, damit sie neu geladen werden.
settings-desc-view-cache-info-shows-a-891d = „Cache-Infos anzeigen“ zeigt an, wie viel auf der Festplatte liegt, und „Cache leeren“ löscht alle gespeicherten Emotes und Abzeichen, damit sie neu geladen werden.
settings-desc-when-a-drop-reward-is-8906 = Wenn eine Drop-Belohnung abgeholt wird, von dir oder automatisch
settings-desc-when-a-link-emote-or-ffee = Wenn ein Link, ein Emote oder ein Name kopiert wird
settings-desc-when-a-player-setting-restarts-b1de = Wenn eine Player-Einstellung den Stream neu startet
settings-desc-when-a-video-picks-up-c7f8 = Wenn ein Video an der letzten Stelle weiterläuft
settings-desc-when-the-streams-quality-switches-595f = Wenn sich die Stream-Qualität ändert
settings-desc-when-their-twitch-account-was-75b8 = Wann das Twitch-Konto erstellt wurde.
settings-desc-when-they-followed-this-channel-dcab = Seit wann die Person diesem Kanal folgt. Twitch teilt dies mit Kanal-Moderatoren sowie für dein eigenes Konto.
settings-desc-when-they-last-streamed-if-069d = Wann die Person zuletzt gestreamt hat, falls sie schon einmal live war.
settings-desc-which-badge-you-earned-or-ecb7 = Welches Abzeichen du verdient hast oder welche Drop-Belohnung wartet, jeweils mit Namen, egal wie sie verdient wurde.
settings-desc-while-streamnook-is-in-the-75b4 = Während StreamNook im Hintergrund ist, samt Auswahlmöglichkeiten und verbleibender Zeit zum Tippen. Ein Klick öffnet den Stream.
settings-desc-while-that-chat-is-not-527b = Solange dieser Chat nicht im Bild ist. Ein Klick öffnet den Chat direkt an dieser Nachricht.
settings-desc-with-device-sync-on-keeps-a93f = Mit aktivem „Gerätesync“ wird deine Position in jedem geöffneten VOD gespeichert, sodass „Weiterschauen“ auf deine anderen Geräte mitkommt.
settings-desc-with-device-sync-on-keeps-ccd7 = Mit aktivem „Gerätesync“ wird deine Position in jedem geöffneten VOD gespeichert, sodass dein Fortschritt auf deine anderen Geräte mitkommt.
settings-desc-with-only-after-a-colon-e8e7 = Ist „Nur nach Doppelpunkt“ aktiv, erscheinen Namen nur bei Wörtern, die mit @ beginnen. Übereinstimmung: „Beginnt mit“ verlangt den Namensanfang; „Enthält“ findet die Eingabe überall im Namen.
settings-row-7tv-profile-link = 7TV-Profillink
settings-row-buffer = Puffer
settings-row-buffer-desc = Wie viel Video der Player im Voraus lädt; mehr läuft bei wackeliger Verbindung stabiler, erhöht aber die Verzögerung.
settings-row-copied = Kopiert
settings-row-drop-claimed = Drop abgeholt
settings-row-follow-count = Follow-Anzahl
settings-row-follow-unfollow = Folgen / Entfolgen
settings-row-followed-users = Gefolgte Nutzer
settings-row-following-since = Folgt seit
settings-row-join-date = Beitrittsdatum
settings-row-last-live = Zuletzt live
settings-row-listen-time = Hördauer
settings-row-listen-time-desc = Wie viele Sekunden Audio analysiert werden; länger erkennt Songs bei Sprache oder Nebengeräuschen zuverlässiger, dauert aber etwas länger bis zum Ergebnis.
settings-row-message-history = Nachrichtenverlauf
settings-row-past-subscriber = Früherer Abonnent
settings-row-private-notes = Private Notizen
settings-row-pronouns = Pronomen
settings-row-quality-changes = Qualitätswechsel
settings-row-raid-announcements = Raid-Ankündigungen
settings-row-refresh-after = Aktualisieren nach
settings-row-refresh-after-desc = Alles, was älter ist, wird beim nächsten Bedarf neu geladen, sodass neue Emotes und Abzeichen-Grafiken von selbst erscheinen.
settings-row-refresh-after-help = 1 bis 30 Tage, standardmäßig 7. Ein kürzeres Intervall hält alles aktueller, lädt aber häufiger neu; ein längeres spart Bandbreite.
settings-row-relative-dates = Relative Datumsangaben
settings-row-resumed-video = Fortgesetztes Video
settings-row-retries = Wiederholungen
settings-row-retries-desc = Wenn der erste Versuch nichts erkennt, hört StreamNook so oft erneut hinein.
settings-row-retries-help = Jeder neue Versuch nutzt einen frischen Abschnitt, sodass eine Werbepause oder ein ruhiger Moment noch eine Chance bekommt.
settings-row-retry-delay = Wartezeit zwischen Versuchen
settings-row-retry-delay-desc = Wie lange zwischen den Versuchen gewartet wird, solange ein Stream noch nicht läuft (0 bedeutet nur ein Versuch).
settings-row-returning-chatters = Wiederkehrende Chatter
settings-row-songs = Songs
settings-row-start-timeout = Start-Zeitlimit
settings-row-start-timeout-desc = Wie lange StreamNook versucht, einen Stream zu öffnen, bevor es aufgibt; hilfreich, wenn ein Kanal gerade erst live gegangen ist.
settings-row-start-volume = Startlautstärke
settings-row-start-volume-desc = Die Lautstärke, mit der jeder Stream startet, bevor du sie änderst.
settings-row-stream-restarted = Stream neu gestartet
settings-row-viewer-count = Zuschauerzahl
settings-row-welcome-back = Willkommen zurück
settings-row-your-own-messages = Deine eigenen Nachrichten

# Complete settings, theme, home, platform switcher, and automations coverage (SN-816 / SN-818)
settings-desc-style-is-a-fading-wash-f9f0 = „Stil“ wählt zwischen einer weich auslaufenden Tönung mit Balken links, einer komplett abgedunkelten Füllung über die ganze Zeile oder einem Ring um die Nachricht; „Ringfüllung“ ergänzt eine dezente, farblich passende Füllung im Ring. Das Aufleuchten hebt die Zeile beim Eintreffen kurz hervor (Glanz, Puls oder ein Funke am Rand), und „Endlosschleife“ lässt es weiterlaufen.
settings-desc-choose-which-events-show-in-8eaa = Wähle pro Plattform, welche Ereignisse im Chat erscheinen: Abos, Resubs, Geschenke, Bits, Cheers, Raids und Watch-Serien.
settings-desc-subs-gifts-bits-and-milestones-f136 = Abos, Geschenke, Bits und Meilensteine als getönte Karten, als schlichte Zeile mit Ring oder ganz schlicht.
settings-desc-with-outline-outline-color-sets-643d = Bei „Kontur“ bestimmt die Konturfarbe den Ring. Auf Standard folgt sie dem Theme-Akzent.
settings-desc-bits-cheers-as-their-own-726c = Bits-Cheers als eigene Karte mit Cheer-Juwel oder als normale Nachricht mit Cheermotes im Text.
settings-desc-your-own-sentence-for-each-5cd3 = Dein eigener Satz für jede Ereignisart. Platzhalter in geschweiften Klammern werden aus dem Ereignis gefüllt; fehlt einer, wird der Text der Plattform genutzt.
settings-desc-tokens-username-tier-months-years-b2af = Platzhalter: {"{"}username{"}"} {"{"}tier{"}"} {"{"}months{"}"} {"{"}years{"}"} {"{"}streak{"}"} {"{"}recipient{"}"} {"{"}count{"}"} {"{"}bits{"}"} {"{"}viewers{"}"} {"{"}channel{"}"} {"{"}platform{"}"} {"{"}time{"}"} {"{"}default{"}"}. Lass ein Feld leer, um den Standardtext der Plattform zu behalten.
settings-desc-how-solid-the-column-is-c01e = Wie deckend der Hintergrund der Chat-Spalte ist. Niedrigere Werte lassen mehr vom Video durchscheinen; der Text bleibt scharf.
settings-desc-how-wide-the-chat-column-0059 = Wie breit die Chat-Spalte über dem Video ist.
settings-row-side = Seite
settings-desc-which-edge-of-the-screen-f8f6 = An welchem Bildschirmrand der Chat erscheint. „Auto“ folgt der Chat-Position; ein unten angedockter Chat öffnet sich rechts.
settings-row-keep-beside-video = Neben dem Video halten
settings-desc-shifts-the-video-aside-so-247c = Schiebt das Video zur Seite, sodass der Vollbild-Chat neben dem Stream sitzt, statt ihn zu verdecken. Du kannst die Innenkante des Vollbild-Chats auch ziehen, um ihn in der Breite anzupassen.
settings-row-auto-hide = Automatisch ausblenden
settings-desc-chat-fades-out-with-the-afbf = Der Chat blendet sich zusammen mit der Player-Steuerung aus und erscheint wieder, sobald du die Maus bewegst. Ausgeschaltet bleibt er sichtbar, bis du ihn selbst schließt.
settings-desc-pointing-at-chat-or-typing-c012 = Zeigst du mit der Maus auf den Chat oder tippst darin, bleibt er in jedem Fall sichtbar.
settings-row-layout = Layout
settings-desc-turn-the-phone-sideways-and-d386 = Drehe das Smartphone quer und tippe im Player auf den Chat-Button. Der Chat schwebt über dem Video oder nimmt eine eigene Spalte daneben ein.
settings-desc-drag-the-columns-edge-to-e46c = Ziehe die Kante der Spalte, um die Breite in beiden Modi anzupassen. Der schwebende Chat ist schreibgeschützt; tippe auf seine Kante für den Hintergrund-Regler. Ein schwächerer Hintergrund lässt mehr vom Video durchscheinen.
settings-row-merged-feed = Zusammengeführter Feed
settings-desc-when-a-streamer-you-are-f61c = Wenn ein geschauter Streamer auch anderswo live ist, fließen seine anderen Chats in einen gemeinsamen Feed ein, wobei jede Nachricht ihre Herkunft trägt.
settings-desc-off-by-default-and-inactive-2d39 = Standardmäßig aus und dann völlig inaktiv: keine zusätzlichen Verbindungen, nichts wird nachgeladen. Vorschläge suchen beim Öffnen eines Streams nach einem gleichnamigen Kick- oder YouTube-Kanal und warten hinter dem + im Chat-Kopf; YouTube wird nur gefunden, solange der Kanal live ist, und nichts wird ohne dich verknüpft. Plattform-Marken setzen ein kleines Logo vor Nachrichten anderer Plattformen. „Plattformen“ bestimmt, welche überhaupt beitreten dürfen; die Symbole im Chat-Kopf entfernen eine Plattform nur für diesen Kanal. Du schreibst auf der geschauten Plattform, aber Antworten an Nutzer anderswo gehen dorthin zurück. Gespeicherte Filter zu Abo-Dauer oder Bits greifen nur bei Twitch-Nachrichten.
settings-row-feed = Feed
settings-desc-live-chat-shows-everything-while-1cd7 = „Live-Chat“ zeigt alle Nachrichten, während „Top-Chat“ YouTubes gefilterte Ansicht ist, die sehr schnelle Chats lesbar hält.
settings-desc-top-chat-drops-messages-youtube-f2a8 = „Top-Chat“ filtert Nachrichten heraus, die YouTube als minderwertig einstuft, sowie die meisten Wiederholungen derselben Person. Du siehst weniger, kannst aber manches verpassen.
settings-row-currency = Währung
settings-desc-show-super-chat-amounts-converted-4cdf = Zeigt Super-Chat-Beträge umgerechnet in eine Währung an. Kurse werden täglich aktualisiert; bis zum Laden erscheint der Betrag wie gesendet.
settings-section-polls-predictions = Umfragen & Vorhersagen
settings-desc-the-live-cards-at-the-bcb1 = Die Live-Karten oben im Chat, während der Streamer eine Umfrage oder Vorhersage startet.
settings-row-polls = Umfragen
settings-desc-a-live-poll-card-with-66e1 = Eine Live-Umfragekarte mit dem laufenden Abstimmungsergebnis.
settings-desc-collapsed-opens-a-poll-as-e898 = „Eingeklappt“ öffnet eine Umfrage als schmale Kopfleiste, damit sie nicht den oberen Chat einnimmt; tippe darauf zum Ausklappen. Eingeklappte Umfragen bleiben zu und öffnen sich nicht bei jeder neuen Stimme wieder.
settings-row-predictions = Vorhersagen
settings-desc-a-live-prediction-card-with-6eee = Eine Live-Vorhersagekarte mit den Ausgängen und den gesetzten Punkten.
settings-desc-collapsed-opens-a-prediction-as-66f9 = „Eingeklappt“ öffnet eine Vorhersage als schmale Kopfleiste; tippe darauf zum Ausklappen. Eine bereits geschlossene Vorhersage, die auf das Ergebnis wartet, öffnet sich immer eingeklappt. „Obere Karte“ legt fest, welche oben sitzt, wenn Umfrage und Vorhersage gleichzeitig laufen. Beide Karten werden gestapelt angezeigt.
settings-section-chats-tab = Chats-Tab
settings-desc-reading-your-chats-with-no-3c66 = Deine Chats lesen, ohne dass ein Stream läuft.
settings-row-keep-screen-on = Bildschirm aktiv halten
settings-desc-the-screen-stays-on-while-cffa = Der Bildschirm bleibt an, solange der Chats-Tab geöffnet ist, bis 30 Minuten lang keine Berührung erfolgt.
settings-section-hype-train = Hype Train
settings-desc-the-bar-at-the-top-1da3 = Die Leiste oben im Chat während eines Hype Trains und das Konfetti bei jedem Level-up.
settings-row-level-up-confetti = Level-up-Konfetti
settings-desc-throws-confetti-down-chat-whenever-92e1 = Lässt bei jedem Level-up eines Hype Trains Konfetti durch den Chat regnen. Ausschalten deaktiviert Konfetti vollständig.
settings-row-confetti-cleanup = Konfetti aufräumen
settings-desc-confetti-that-lands-on-the-72fe = Konfetti, das auf dem Eingabefeld landet, verblasst nach einigen Sekunden. Ausgeschaltet bleibt es liegen, bis du es wegwischst.
settings-desc-each-piece-starts-its-own-25c2 = Jedes Schnipsel zählt ab dem Landen für sich, sodass ein neues Level-up älteres Konfetti nicht länger liegen lässt. Stelle „Verzögerung“ auf 0 s, damit überhaupt kein Konfetti auf dem Eingabefeld liegen bleibt.
settings-section-fundraisers = Spendenaktionen
settings-desc-the-card-at-the-top-d007 = Die Karte oben im Chat, während ein Kanal auf Twitch Spenden für einen guten Zweck sammelt.
settings-row-fundraiser-card = Spendenaktions-Karte
settings-desc-shows-the-charity-how-much-0f7c = Zeigt die Organisation, den gesammelten Betrag und einen Spenden-Button in einer aufklappbaren Zeile.
settings-desc-donate-opens-twitchs-own-donate-c552 = „Spenden“ öffnet Twitchs eigene Spendenseite, auf der du den Betrag wählst. Die Karte macht Platz, solange ein Hype Train, eine Umfrage, eine Vorhersage, ein Drop oder eine Erwähnung oben steht, und kehrt danach zurück.
settings-section-pinned-messages = Angepinnte Nachrichten
settings-desc-how-a-pinned-message-shows-0b1b = Wie eine angepinnte Nachricht oben im Chat erscheint.
settings-row-collapsed = Eingeklappt
settings-desc-shows-the-pinned-message-as-3c4c = Zeigt die angepinnte Nachricht beim Betreten eines Kanals als kompakte einzeilige Leiste.
settings-section-message-layout = Nachrichten-Layout
settings-desc-spacing-text-size-animation-and-5174 = Abstand, Textgröße, Animation und Zeitstempel.
settings-row-dividers = Trennlinien
settings-desc-a-thin-line-between-messages-0a65 = Eine feine Linie zwischen den Nachrichten, damit schnelle Chats leichter zu erfassen sind.
settings-row-striped-rows = Gestreifte Zeilen
settings-desc-gives-every-other-message-a-d47e = Gibt jeder zweiten Nachricht einen leicht abgesetzten Hintergrund in den Farben deines Themes, damit sich Zeilen leichter verfolgen lassen.
settings-desc-blank-space-between-messages-more-d112 = Leerraum zwischen Nachrichten; mehr Platz bedeutet weniger Nachrichten gleichzeitig im Bild.
settings-row-text-size = Textgröße
settings-desc-size-of-message-text-194d = Größe des Nachrichtentexts.
settings-desc-size-of-message-text-with-8d45 = Größe des Nachrichtentexts, mit Spielraum nach oben, wenn MultiChat einen ganzen Monitor füllt.
settings-row-activity-feed-size = Größe des Aktivitäts-Feeds
settings-desc-text-size-for-the-multichat-fb1d = Textgröße im MultiChat-Aktivitäts-Feed, in dem Abos, Raids und Geschenke landen.
settings-row-text-weight = Schriftstärke
settings-desc-how-heavy-the-message-text-4a1b = Wie kräftig der Nachrichtentext dargestellt wird, von dünn bis fett.
settings-row-italic-me-messages = Kursive /me-Nachrichten
settings-desc-a-me-message-is-written-29bb = Eine /me-Nachricht erscheint wie auf Twitch in der Namensfarbe des Chatters und kursiv. Ausgeschaltet bleibt sie gerade.
settings-row-paint-me-messages = 7TV-Paint für /me-Nachrichten
settings-desc-a-me-messages-text-wears-91b1 = Auch der Text einer /me-Nachricht trägt das 7TV-Paint des Chatters. Ausgeschaltet erscheint der Text in der normalen Twitch-Namensfarbe und nur der Name behält sein Paint.
settings-row-message-animation = Nachrichten-Animation
settings-desc-how-a-new-message-arrives-7c81 = Wie neue Nachrichten erscheinen: kurzes Einblenden oder Gleiten beim Eintreffen. Beim Betreten geladener Verlauf wird nie animiert, und bei reduzierten Animationen entfällt der Effekt.
settings-row-older-messages = Ältere Nachrichten
settings-desc-dim-the-older-messages-that-5f5d = Dunkelt ältere Nachrichten ab, die beim Betreten eines Chats geladen werden, damit Live-Nachrichten hervorstechen.
settings-desc-shows-the-time-each-message-db7a = Zeigt die Uhrzeit jeder Nachricht neben dem Namen.
settings-desc-position-puts-the-time-beside-73e3 = „Position“ setzt die Uhrzeit neben den Namen oder in eine eigene Zeile über der Nachricht. „Uhrzeit“ wählt 12-Stunden- (7:42 PM) oder 24-Stunden-Format (19:42). „Sekunden“ macht aus 19:42 dann 19:42:30.
settings-section-names-badges = Namen & Abzeichen
settings-desc-how-chatter-names-badges-7tv-914f = Wie Chatter-Namen, Abzeichen, 7TV-Paints und Atmosphären aussehen.
settings-row-name-style = Namensstil
settings-desc-how-names-stand-out-from-23fd = Wie sich Namen von der Nachricht abheben: schlicht oder mit Balken, Chip, Klammern oder Punkt.
settings-desc-separator-is-the-mark-between-9a36 = „Trennzeichen“ ist das Zeichen zwischen Name und Nachricht, etwa Doppelpunkt oder Pfeil; /me-Nachrichten erhalten keins. „Präfix-Farbe“ färbt Trennzeichen, Balken, Punkt, Klammern oder Chip in der Farbe des Chatters oder im Theme-Akzent.
settings-desc-nudges-a-chatters-color-lighter-88e9 = Hellt die Farbe eines Chatters auf oder dunkelt sie ab, bis sie sich gut von deinem Theme abhebt.
settings-desc-nudges-a-chatters-color-lighter-79d4 = Hellt die Farbe eines Chatters auf dunklen Themes auf oder dunkelt sie auf hellen ab, bis sie sich vom Hintergrund abhebt. Der Farbton bleibt erhalten. Ausgeschaltet erscheinen Farben unverändert.
settings-desc-lighter-on-a-dark-theme-30cd = Heller auf dunklen Themes, dunkler auf hellen. Der Farbton bleibt erhalten. Ausgeschaltet erscheinen Farben unverändert.
settings-desc-the-platforms-own-badges-next-a09d = Die eigenen Abzeichen der Plattform neben den Namen: Moderator, Abonnent, VIP und weitere.
settings-desc-the-platforms-own-badges-next-e3d8 = Die eigenen Abzeichen der Plattform neben den Namen: Moderator, Abonnent, VIP und weitere. Eigene Mod- & VIP-Abzeichen sind kanalindividuelle Grafiken von FrankerFaceZ.
settings-desc-a-channel-that-uploads-its-70f0 = Lädt ein Kanal eigene Moderator- und VIP-Abzeichen bei FrankerFaceZ hoch, erscheinen diese im Chat statt der Standardsymbole. Wer Moderator oder VIP ist, kommt weiterhin von Twitch. Ausschalten zeigt überall die Standardabzeichen.
settings-desc-how-big-badges-draw-relative-d892 = Wie groß Abzeichen im Verhältnis zum Text dargestellt werden.
settings-desc-collapse-add-on-badges-past-fa2d = Fasst Add-on-Abzeichen ab dieser Anzahl zu einer +N-Pille zusammen, die du beim Überfahren (auf dem Smartphone per Tippen) ansiehst. Twitch-eigene Abzeichen bleiben immer sichtbar.
settings-desc-the-n-wears-a-foil-cdf2 = Die +N-Pille erhält eine Folie je nach Gesamtzahl der Add-on-Abzeichen einer Person, unabhängig von diesem Limit: Silber ab 2, Gold ab 3, Kosmos ab 5 und Regenbogen ab 8.
settings-desc-badges-from-7tv-ffz-chatterino-093a = Abzeichen von 7TV, FFZ, Chatterino, Homies, Limerino, JilChat und weiteren Diensten sowie StreamNook-Mitgliedsabzeichen.
settings-desc-badge-order-below-turns-single-1f34 = Über „Abzeichen-Reihenfolge“ unten lassen sich einzelne Dienste ein- oder ausschalten. „Mein Abzeichen“ blendet dein eigenes StreamNook-Abzeichen auf deinem Bildschirm aus, für saubere Screenshots.
settings-row-badge-order = Abzeichen-Reihenfolge
settings-desc-the-order-badges-sit-in-61e1 = Die Reihenfolge der Abzeichen neben Namen von links nach rechts. Ziehe einen Griff zum Verschieben oder tippe zwei Griffe an, um sie zu tauschen.
settings-desc-the-order-badges-sit-in-84c4 = Die Reihenfolge der Abzeichen neben Namen von links nach rechts. Ziehe einen Griff zum Verschieben oder klicke zwei Griffe an, um sie zu tauschen.
settings-desc-twitchs-own-badges-kicks-and-77ee = Twitch-eigene Abzeichen (bzw. die von Kick und YouTube in ihren Zeilen) bewegen sich als ein Block. Ein ausgeschalteter Dienst behält seinen Platz, bis du ihn wieder aktivierst. Profilkarten und Profile nutzen dieselbe Reihenfolge. Bei aktivem „Abzeichen vor +N“ bleiben dein StreamNook-Abzeichen und danach die am weitesten links stehenden Add-on-Abzeichen außerhalb von +N.
settings-desc-7tv-shows-the-picture-someone-ca3d = 7TV zeigt das dort gewählte Profilbild, sofern vorhanden; Twitch zeigt app-weit immer das plattformeigene Bild.
settings-desc-twitch-shows-the-picture-each-19f8 = Twitch nutzt immer das Bild der jeweiligen Plattform und fragt nie bei 7TV an; Paints und Abzeichen bleiben. Animation hat unten eine eigene Auswahl und folgt nicht deiner Animations-Einstellung.
settings-row-pictures-in-chat = Profilbilder im Chat
settings-desc-on-platforms-that-send-one-12db = Auf Plattformen, die eines mitsenden (YouTube, TikTok), steht das Profilbild des Chatters vor der Nachricht.
settings-desc-writes-every-name-as-name-924a = Schreibt jeden Namen als @Name.
settings-row-paint-shadows = Paint-Schatten
settings-desc-some-paints-stack-several-drop-d517 = Manche Paints stapeln mehrere Schlagschatten für bessere Lesbarkeit; behalte alle, nur einen oder gar keinen, falls Namen zu unruhig wirken.
settings-row-atmospheres = Atmosphären
settings-desc-a-streamnook-members-atmosphere-behind-7ab7 = Die Atmosphäre eines StreamNook-Mitglieds hinter dessen Nachrichten. Ausgeschaltet bleibt jede Nachricht schlicht; im Profil erscheint sie weiterhin.
settings-section-mentions-replies = Erwähnungen & Antworten
settings-desc-how-a-message-that-mentions-fd2f = Wie Nachrichten, die dich erwähnen oder dir antworten, hervorgehoben werden und wie ein @Name im Chat dargestellt wird.
settings-row-mention-sound = Erwähnungston
settings-desc-plays-when-someone-s-you-8dac = Wird abgespielt, wenn dich jemand in einem geöffneten Chat mit @ erwähnt.
settings-desc-at-most-once-every-few-572c = Höchstens einmal alle paar Sekunden pro Chat und niemals im Streamer-Modus. Eigene Töne fügst du unter „Eigene Sounds“ hinzu.
settings-row-reply-sound = Antwortton
settings-desc-plays-when-someone-replies-to-80bf = Wird abgespielt, wenn jemand auf eine deiner Nachrichten antwortet.
settings-desc-same-as-mentions-plays-your-0d79 = „Wie Erwähnungen“ nutzt deinen Erwähnungston mit derselben Lautstärke. Wähle einen anderen Ton für Antworten.
settings-desc-how-an-mention-reads-in-056a = Wie eine @Erwähnung im Chat dargestellt wird.
settings-desc-how-an-mention-reads-in-6a2d = Wie eine @Erwähnung im Chat dargestellt wird. Fahre über eine Option, um sie in der Vorschau zu sehen.
settings-desc-a-me-message-is-italic-7b76 = Eine /me-Nachricht ist insgesamt kursiv: „Wie Nachricht“ lässt auch Erwähnungen darin kursiv, „Nie“ hält sie gerade.
settings-row-highlight = Hervorhebung
settings-desc-the-color-that-marks-a-e603 = Die Farbe, mit der Erwähnungen und Antworten an dich markiert werden.
settings-desc-flash-briefly-lights-the-message-3f8f = „Aufleuchten“ hebt die Nachricht beim Eintreffen kurz hervor, damit du sie in schnellen Chats sofort siehst. „Getönt lassen“ hält die Farbe hinter der gesamten Nachricht, solange sie sichtbar ist. Der farbige Rand bleibt in beiden Fällen.
settings-row-pin-mentions = Erwähnungen anpinnen
settings-desc-a-mention-a-reply-to-3c78 = Eine Erwähnung, eine Antwort an dich, ein Hervorhebungswort oder ein geschenktes Abo bleibt oben im gerade gelesenen Chat angepinnt, falls du kurz weg warst.
settings-desc-tap-a-pin-to-jump-1c84 = Tippe auf eine angepinnte Meldung, um dorthin zu springen. Das X blendet sie aus, „Alle leeren“ entfernt alle. Die Anzeigedauer läuft nur, während du StreamNook nutzt.
settings-desc-click-a-pin-to-jump-edc7 = Klicke auf eine angepinnte Meldung, um dorthin zu springen. Das X blendet sie in allen Fenstern aus, „Alle leeren“ entfernt alle. Die Anzeigedauer läuft nur, während du StreamNook nutzt.
settings-row-vibration = Vibration
settings-desc-a-short-buzz-when-a-6d0f = Eine kurze Vibration zusätzlich zur Hervorhebung, wenn eine Nachricht deinen Namen enthält.
settings-row-paint = Paint
settings-row-7tv-paint = 7TV-Paint
settings-desc-draws-a-mentioned-name-in-84ad = Stellt einen erwähnten Namen im 7TV-Paint dieser Person statt in einer einfachen Farbe dar.
settings-desc-off-shows-mentions-in-the-0bc4 = Ausgeschaltet erscheinen Erwähnungen in der normalen Namensfarbe des Chatters.
settings-row-thread-color = Thread-Farbe
settings-desc-the-color-that-marks-replies-2f0c = Die Farbe, mit der Antworten in einem Thread markiert werden.
settings-row-reply-preview = Antwort-Vorschau
settings-desc-how-a-reply-shows-the-b010 = Wie eine Antwort die ursprüngliche Nachricht zeigt: als Kontextzeile darüber, als @Name am Anfang oder gar nicht.
settings-desc-how-links-in-chat-look-42e2 = Wie Links im Chat aussehen und welche Seiten automatisch eine Vorschaukarte ausklappen.
settings-row-link-previews = Link-Vorschauen
settings-desc-off-keeps-links-as-plain-0594 = „Aus“ belässt Links als normalen Text, „Karte + Link“ setzt eine Vorschaukarte unter den Link, und „Schlicht“ zeigt nur die Karte.
settings-desc-in-clean-tap-the-card-d8e8 = Bei „Schlicht“ öffnet ein Tippen auf die Karte das Ziel. StreamNook lädt die Seite von deinem Smartphone, um die Karte zu erstellen, sodass die Website einen Besuch von dir sieht. Vertraute Seiten klappen automatisch auf; alle anderen Links zeigen einen Button „Vorschau laden“, und das Schild daneben stuft die Seite direkt im Chat als vertrauenswürdig ein. Bekannte Seiten sind standardmäßig vertrauenswürdig.
settings-desc-in-clean-hover-the-card-a4e8 = Bei „Schlicht“ zeigt ein Überfahren der Karte das Ziel. StreamNook lädt die Seite von deinem PC, um die Karte zu erstellen, sodass die Website einen Besuch von dir sieht. Vertraute Seiten klappen automatisch auf; alle anderen Links zeigen einen Button „Vorschau laden“, und das Schild darauf stuft die Seite direkt im Chat als vertrauenswürdig ein. Bekannte Seiten sind standardmäßig vertrauenswürdig.
settings-row-short-links = Kurze Links
settings-desc-shows-each-link-as-a-37f4 = Zeigt jeden Link als kompaktes Label aus Domain und kurzem Pfad statt der vollständigen URL.
settings-desc-the-full-link-still-opens-a491 = Beim Tippen öffnet sich weiterhin der vollständige Link, und beim Gedrückthalten wird er angezeigt.
settings-desc-the-full-link-still-opens-66f9 = Beim Klicken öffnet sich weiterhin der vollständige Link, und beim Überfahren wird er angezeigt.
settings-desc-the-color-of-links-in-a153 = Die Farbe von Links im Chat. Auf Standard folgt sie dem Theme.
settings-desc-off-leaves-links-colored-but-cee1 = Ausgeschaltet bleiben Links farbig, aber ohne Unterstreichung.
settings-section-emotes = Emotes
settings-desc-how-big-emotes-are-how-4214 = Wie groß Emotes sind, wie sie animiert werden und wie stark sie sich beim Gedrückthalten vergrößern.
settings-desc-how-big-emotes-are-how-5851 = Wie groß Emotes sind, wie sie animiert werden und wie stark sie sich beim Überfahren vergrößern.
settings-desc-which-set-draws-the-emoji-024b = Welches Emoji-Set in Nachrichten verwendet wird. „System“ nutzt das deines Geräts.
settings-row-smiley-style = Smiley-Stil
settings-desc-how-3-look-when-you-08b2 = Wie :) ;) <3 aussehen, wenn du sie tippst. Dies ändert die Einstellung in deinem Twitch-Konto, sodass alle deine Wahl sehen.
settings-desc-twitch-keeps-this-on-your-6200 = Twitch speichert dies direkt in deinem Konto (dieselbe Auswahl wie in den Prime- und Turbo-Einstellungen), sodass twitch.tv und andere Apps es ebenfalls zeigen.
settings-desc-emotes-from-a-chatters-own-4886 = Emotes aus dem persönlichen 7TV-Set eines Chatters. Ausgeschaltet erscheint stattdessen der getippte Text.
settings-row-emote-words = Emote-Wörter
settings-desc-shows-the-word-that-was-aa27 = Zeigt das getippte Wort zu jedem Emote an, damit auch Nachrichten voller Emotes wie ein Satz lesbar bleiben.
settings-desc-under-puts-the-word-in-643a = „Darunter“ setzt das Wort klein unter das Emote, „Danach“ direkt dahinter, und „Chips“ kombiniert ein kleines Emote mit dem Wort in einer Pille. „Wortgröße“ macht das Wort kleiner oder größer als die Standardgröße des Stils; die Vorschau zeigt es beim Ziehen. „Nur Sätze“ belässt reine Emote-Nachrichten unverändert.
settings-desc-play-animated-emotes-or-show-9503 = Spielt animierte Emotes ab oder zeigt nur das erste Bild. „Nie“ schont in schnellen Chats die GPU am meisten.
settings-desc-play-animated-emotes-always-only-1e68 = Spielt animierte Emotes immer ab, nur beim Überfahren einer Nachricht oder nie (erstes Bild). „Nie“ schont in schnellen Chats die GPU am meisten.
settings-desc-gifs-also-follow-animation-never-046b = GIFs folgen ebenfalls „Animation“: Bei „Nie“ erscheint stattdessen der Chip.
settings-desc-gifs-also-follow-animation-never-d4e5 = GIFs folgen ebenfalls „Animation“: Bei „Nie“ erscheint der Chip, „Beim Überfahren“ spielt sie ab, sobald du über die Nachricht fährst.
settings-desc-scales-emotes-in-chat-relative-b5cc = Skaliert Emotes im Chat im Verhältnis zum Text, wobei 1,00x der Standardgröße entspricht.
settings-row-hover-size = Hover-Größe
settings-desc-off-while-compact-is-on-025c = Deaktiviert, solange „Kompakt“ aktiv ist, da dann statt der Hover-Karte nur der Emote-Name erscheint.
settings-desc-how-large-an-emote-grows-b032 = Wie stark sich ein Emote beim Überfahren im Chat und im Emote-Menü vergrößert.
settings-desc-hover-the-sample-below-to-e9a5 = Fahre über das Beispiel unten, um die gewählte Größe zu testen. Die Emote-Größe in Nachrichten richtet sich weiter nach „Größe“ oben. „Kompakt“ zeigt beim Überfahren nur den Emote-Namen statt der Karte mit dem Hinweis „Rechtsklick zum Kopieren“.
settings-desc-space-on-each-side-of-2780 = Abstand links und rechts von jedem Emote; negative Werte lassen benachbarte Emotes leicht überlappen.
settings-row-notices = Hinweise
settings-row-7tv-notices = 7TV-Hinweise
settings-desc-shows-a-chat-notice-when-388b = Zeigt einen Hinweis im Chat, wenn ein Mod ein 7TV-Emote im Kanal hinzufügt, entfernt oder umbenennt.
settings-desc-the-new-emote-is-usable-f352 = Das neue Emote ist in jedem Fall sofort nutzbar.
settings-section-emote-effects = Emote-Effekte
settings-desc-emotes-that-change-the-emote-6b61 = Emotes, die das benachbarte Emote verändern, sowie Twitchs riesige Power-up-Emotes.
settings-row-effects = Effekte
settings-row-ffz-effects = FFZ-Effekte
settings-desc-applies-frankerfacez-modifiers-wide-flips-f76f = Wendet FrankerFaceZ-Effekte (breit, spiegeln, Regenbogen, wackeln) wie in FFZ auf das vorherige Emote an.
settings-desc-off-shows-modifier-emotes-as-573b = Ausgeschaltet erscheinen Effekt-Emotes als normale Overlay-Emotes.
settings-row-modifiers = Modifikatoren
settings-row-betterttv-modifiers = BetterTTV-Modifikatoren
settings-desc-applies-betterttv-modifiers-w-wide-0230 = Wendet BetterTTV-Modifikatoren (w! breit, h! und v! spiegeln, c! cursed, p! party, s! wackeln) wie in BetterTTV auf das nachfolgende Emote an.
settings-desc-off-shows-the-modifiers-as-ca1e = Ausgeschaltet erscheinen die Modifikatoren als normale Emotes.
settings-desc-draws-the-last-emote-of-459d = Zeigt das letzte Emote einer „Emote vergrößern“-Power-up-Nachricht wie auf Twitch in 4-facher Größe unter der Nachricht.
settings-desc-off-shows-the-emote-inline-ed61 = Ausgeschaltet erscheint das Emote normal im Text. „Position“ setzt es links, mittig oder rechts unter die Nachricht oder belässt es in normaler Größe im Text.
settings-row-duplicate-sends = Doppeltes Senden
settings-desc-lets-you-send-the-same-be30 = Erlaubt es, dieselbe Nachricht zweimal hintereinander zu senden, indem ein unsichtbares Zeichen ergänzt wird, sodass Twitch sie nicht ablehnt.
settings-desc-twitch-normally-blocks-identical-messages-e7d3 = Twitch blockiert normalerweise direkt aufeinanderfolgende identische Nachrichten. Praktisch, um ein Emote zu wiederholen.
settings-row-ctrl-enter = Strg+Enter
settings-desc-sends-the-message-and-keeps-2afa = Sendet die Nachricht und behält den Text im Eingabefeld, damit du ihn direkt erneut abschicken kannst.
settings-desc-plain-enter-still-sends-and-d1b6 = Einfaches Enter sendet weiterhin und leert das Feld wie gewohnt.
settings-row-spellcheck = Rechtschreibprüfung
settings-desc-underlines-misspelled-words-as-you-1143 = Unterstreicht falsch geschriebene Wörter beim Tippen und schlägt beim Antippen Korrekturen vor.
settings-desc-underlines-misspelled-words-as-you-d930 = Unterstreicht falsch geschriebene Wörter beim Tippen und bietet per Rechtsklick Korrekturen an. Emotes, Chatter, Befehle und Links bleiben unberührt.
settings-desc-dictionary-holds-the-words-you-2518 = „Wörterbuch“ enthält die Wörter, die du per „Zum Wörterbuch hinzufügen“ im Chat ergänzt hast. Hier kannst du versehentlich hinzugefügte Wörter wieder entfernen.
settings-row-chat-modes = Chat-Modi
settings-desc-shows-when-a-channel-limits-59c0 = Zeigt an, wenn ein Kanal einschränkt, wer schreiben darf, etwa Nur-Emotes oder langsamer Modus.
settings-desc-tells-you-when-a-channels-be70 = Informiert dich, wenn Chat-Beschränkungen dich am Schreiben hindern, etwa Nur-Follower-, Nur-Abonnenten- oder langsamer Modus.
settings-desc-while-a-mode-stops-you-07cb = Solange dich ein Modus am Schreiben hindert, nennt das Eingabefeld ihn statt „Nachricht senden“ und erklärt, was nötig ist, etwa „Zum Chatten folgen“ oder „Du kannst in 4 Minuten schreiben“. Ein Modus, der dich nicht betrifft (etwa als Mod oder langjähriger Follower), zeigt nichts an. Das Chat-Menü listet alle aktiven Modi auf. Im langsamen Modus zählt der Senden-Button herunter, bis du wieder schreiben kannst. Gilt für Twitch und Kick.
settings-desc-when-it-limits-you-names-360c = „Bei Limitierung“ nennt den Modus statt „Nachricht senden“ nur, solange er dich am Schreiben hindert, und sagt dir, was nötig ist, etwa „Zum Chatten folgen“ oder „Du kannst in 4 Minuten schreiben“. Modi, die dich nicht betreffen (etwa als Mod oder langjähriger Follower), bleiben verborgen. „Immer“ zeigt am Ende des Eingabefelds einen kleinen Chip, sobald ein Modus aktiv ist; überfahre oder tippe ihn für alle Modi. Im langsamen Modus zählt der Senden-Button herunter. Gilt für Twitch und Kick.
settings-row-hide-placeholder = Platzhalter ausblenden
settings-desc-leaves-the-message-box-empty-28f7 = Lässt das Eingabefeld leer statt dich zum Schreiben aufzufordern. Wichtige Hinweise wie Nur-Lesen- oder Nur-Abonnenten-Modus erscheinen weiterhin.
settings-row-match-chat-font-size = Chat-Schriftgröße übernehmen
settings-desc-scales-the-message-box-text-68f7 = Passt die Schriftgröße im Eingabefeld an deine Chat-Schriftgröße an statt bei 14 px zu bleiben.
settings-row-emote-preview-in-message-box = Emote-Vorschau im Eingabefeld
settings-desc-shows-recognized-emotes-in-a-d878 = Zeigt erkannte Emotes beim Tippen in einer kompakten Leiste über dem Eingabefeld, damit du vor dem Senden siehst, ob sie erkannt wurden.
settings-row-hide-emote-button = Emote-Button ausblenden
settings-desc-removes-the-emote-button-from-310e = Entfernt den Emote-Button aus dem Eingabefeld samt Emote-Auswahl. Emote-Vorschläge erscheinen weiterhin über dem Feld.
settings-desc-removes-the-emote-button-from-cf89 = Entfernt den Emote-Button aus dem Eingabefeld samt Menü für Emotes, GIFs und Befehle. Tab-Vervollständigung, :-Suche und / funktionieren weiterhin.
settings-desc-the-emote-button-opens-one-e932 = Der Emote-Button öffnet ein Menü für alles, was in eine Nachricht gehört: Emotes, GIFs (wo der Kanal sie erlaubt) und Befehle als durchsuchbare Liste mit anklickbaren Beispielen. Er zeigt das aktuell meistgenutzte Chat-Emote, und beim Überfahren erscheinen die GIF- und Befehls-Karten dahinter.
settings-row-inbox-button = Posteingang-Button
settings-desc-which-end-of-the-message-682d = Auf welcher Seite der Eingabeleiste der Posteingang liegt. „Rechts“ tauscht ihn mit dem Chat-Menü für den rechten Daumen.
settings-row-wallet-balance = Wallet-Guthaben
settings-desc-always-shows-your-balance-beside-f9a5 = Zeigt dein Guthaben immer neben dem Wallet-Button im Eingabefeld. „Ausgeblendet“ lässt nur das Symbol stehen; dein Guthaben siehst du beim Öffnen des Wallets.
settings-desc-always-shows-your-channel-points-d7ec = Zeigt deine Kanalpunkte und Bits immer neben dem Wallet-Button am Eingabefeld. „Ausgeblendet“ entfernt den Button, bringt ihn aber zurück, sobald eine Bonustruhe bereitsteht.
settings-desc-the-wallet-holds-what-you-e353 = Das Wallet enthält alles, was du in einem Kanal ausgeben kannst: seine Kanalpunkte-Belohnungen sowie Bits, sofern der Kanal Cheers annimmt.
settings-desc-the-wallet-holds-what-you-cf92 = Das Wallet enthält alles, was du in einem Kanal ausgeben kannst: seine Kanalpunkte-Belohnungen sowie Bits, sofern der Kanal Cheers annimmt. Fahre über den Button für deine genauen Guthaben.
settings-row-emotes = Emotes
settings-desc-suggest-matching-emotes-as-you-1a0e = Schlägt beim Tippen passende Emotes vor.
settings-desc-press-tab-to-complete-the-79ca = Drücke Tab, um das getippte Emote als Karussell oder Liste zu vervollständigen.
settings-desc-opacity-is-how-bright-the-75be = „Deckkraft“ regelt, wie deutlich die Zeilentönung in den Stilen „Standard“ und „Volle Füllung“ erscheint. 20 % entspricht dem ursprünglichen Look.
settings-desc-hover-expand-compact-only-opens-546f = „Bei Hover ausklappen“ (nur bei Kompakt) öffnet die Seitenleiste vollständig beim Überfahren mit der Maus und klappt sie danach wieder ein.
settings-desc-ban-on-a-user-card-585a = Bannen in einer Profilkarte erfordert ein zweites Tippen, damit ein Ausrutscher niemanden bannt. Beim Wischen musst du ohnehin gedrückt halten.
settings-desc-the-buttons-on-a-user-03e2 = Die Buttons auf einer Profilkarte in Kanälen, die du moderierst. „Bannen“ (und „Verwarnen“, sofern deine Anmeldung es erlaubt) steht immer nach den Timeout-Zeiten.
settings-desc-ban-waits-for-a-second-79ca = Bannen erfordert ein zweites Bestätigen, damit ein Ausrutscher niemanden bannt. Gilt für Profilkarte, Hover-Buttons, Zeilen-Buttons und die Taste B; das Ziehen des Reglers auf Bannen ist ohnehin bewusst.
settings-row-gift-sub-preview = Vorschau für geschenkte Abos
settings-desc-development-builds-only-shows-the-4c73 = Nur in Entwicklungs-Builds. Zeigt die Zeile für geschenkte Abos mit einem echten Eintrag aus deinem Twitch-Feed, falls vorhanden.
settings-row-reward-preview = Belohnungsvorschau
settings-desc-development-builds-only-shows-the-f11c = Nur in Entwicklungs-Builds. Zeigt das neueste echte Abzeichen oder die neueste Drop-Belohnung aus deinem Twitch-Feed.
settings-row-target-latency = Ziellatenz
settings-desc-what-discover-and-kick-browse-350f = Was Entdecken und Kick-Stöbern dir anzeigen.
settings-desc-where-streamnook-looks-for-plugins-a4c1 = Wo StreamNook nach installierbaren Plugins sucht. Füge nur Community-Quellen hinzu, denen du vertraust, da StreamNook deren Angebote weder prüft noch hostet.
settings-desc-how-wide-the-overlay-is-0df7 = Wie breit das Overlay ist; lange Nachrichten brechen bei schmalerer Breite früher um.
settings-desc-transparent-lets-your-scene-show-2a16 = Transparent lässt deine Szene durchscheinen. Deckend legt eine Fläche hinter den Chat.
settings-desc-behind-badges-in-each-badges-b8c1 = Hinter Abzeichen, genau in deren eigener Form.
settings-desc-how-far-the-shadow-spreads-e213 = Wie weit sich der Schatten ausbreitet. 0 schaltet ihn aus.
settings-desc-how-big-gifs-draw-on-9256 = Wie groß GIFs in deinem Overlay dargestellt werden.
settings-desc-how-tall-uploaded-pictures-draw-f733 = Wie hoch hochgeladene Bilder in deinem Overlay dargestellt werden.
settings-desc-badges-the-platform-sends-subscriber-8ffe = Abzeichen direkt von der Plattform: Abonnent, Moderator, VIP und weitere.
settings-desc-colored-and-animated-username-gradients-52f4 = Farbige und animierte Farbverläufe für Benutzernamen.
settings-desc-a-members-animated-wash-behind-47b2 = Die animierte Tönung eines Mitglieds hinter seinen eigenen Nachrichten.
settings-desc-separate-from-event-styles-and-20b6 = Unabhängig von Ereignis-Stilen und dem Overlay-Hintergrund.
settings-desc-a-faint-tint-inside-the-65ae = Eine dezente Tönung innerhalb der Kontur.
settings-desc-plays-on-the-border-when-56f4 = Spielt am Rahmen ab, wenn die Nachricht eintrifft.
settings-desc-keep-the-animation-going-while-61fd = Animation weiterlaufen lassen, solange die Nachricht sichtbar ist.
settings-desc-show-a-bits-cheer-inline-e185 = Zeigt Bits-Cheers im Text wie normale Nachrichten oder als Ereigniskarte wie Abos und Raids.
settings-desc-show-when-an-emote-is-36e8 = Zeigt an, wenn ein Emote zu deinem 7TV-Set hinzugefügt, daraus entfernt oder umbenannt wird.
settings-desc-each-change-shows-who-made-e8f4 = Jede Änderung zeigt den Urheber und das Emote im Stil deiner übrigen Ereignisse.
settings-desc-a-subtle-tint-a-thin-5828 = Eine dezente Tönung, ein dünner Ring in Plattformfarbe oder der StreamNook-Farbverlauf.
settings-desc-every-style-shows-the-senders-844f = Jeder Stil zeigt die Abzeichen und den 7TV-Paint-Namen des Absenders.
settings-desc-a-nearly-transparent-tint-inside-a614 = Eine fast transparente Tönung im Ring, abgestimmt auf die Konturfarbe.
settings-desc-plays-on-the-ring-when-dd8d = Spielt auf dem Ring ab, wenn das Ereignis eintrifft.
settings-desc-keep-the-animation-going-while-b606 = Animation weiterlaufen lassen, solange das Ereignis sichtbar ist.
settings-desc-custom-event-text-your-own-e60a = Eigener Ereignistext: deine Formulierung für jedes Ereignis mit Platzhaltern für die Details.
settings-desc-leave-one-blank-to-keep-9c99 = Lass ein Feld leer, um den Text der Plattform zu behalten. Klicke auf einen Platzhalter, um ihn am Cursor einzufügen, oder öffne die ganze Liste für alle Möglichkeiten.
settings-desc-which-events-show-set-per-b928 = Welche Ereignisse erscheinen, pro Plattform getrennt einstellbar.
settings-desc-turn-a-type-off-and-5359 = Schaltest du eine Art aus, erreicht die Version dieser Plattform das Overlay nicht mehr. Andere Plattformen bleiben unberührt.
settings-desc-add-sources-and-this-narrows-2a3d = Fügst du Quellen hinzu, beschränkt sich dies auf genau diese Plattformen. Das Ausschalten einer Art blendet nur die Version dieser Plattform aus.
settings-desc-full-dimmed-row-background-plus-1dd7 = Vollflächig abgedunkelter Zeilenhintergrund plus farbiger linker Rand.
settings-desc-even-out-loud-and-quiet-2f4f = Gleicht laute und leise Momente aus und macht den Stream etwas lauter als die Quelle, ganz ohne das harte Übersteuern, das über 100 % Lautstärke entsteht.
settings-desc-the-song-command-and-the-6cdb = Der Befehl /song und der Musik-Button im Player hören ein paar Sekunden in den Stream hinein und nennen den Titel.
settings-desc-away-reply-974b = Abwesenheitsantwort
settings-desc-answers-people-who-mention-you-e72d = Antwortet Leuten, die dich erwähnen, während du an diesem Gerät abwesend bist
settings-desc-when-someone-mentions-you-or-31f4 = Wenn dich jemand in einem geöffneten Chat erwähnt oder dir antwortet, während du abwesend bist: antworten
settings-desc-welcome-first-timers-9e36 = Erstmalige Chatter begrüßen
settings-desc-says-hello-to-someones-first-f397 = Begrüßt die allererste Nachricht einer Person in deinem Chat, solange du live bist
settings-desc-when-someone-chats-for-the-f9aa = Wenn jemand zum ersten Mal in deinem Kanal schreibt, während du live bist: antworten
settings-desc-raid-thanks-969a = Raid-Dank
settings-desc-thanks-a-raider-and-welcomes-0de3 = Bedankt sich bei einem Raider und begrüßt dessen Zuschauer
settings-desc-on-a-raid-in-your-f97c = Bei einem Raid in deinem Kanal: Nachricht senden
settings-desc-sub-and-gift-thanks-4c97 = Abo- & Geschenk-Dank
settings-desc-thanks-new-subs-resubs-and-98a0 = Bedankt sich für neue Abos, Resubs und geschenkte Abos
settings-desc-on-a-new-sub-a-0103 = Bei einem neuen Abo, einem Resub, einem geschenkten Abo oder einem Abo-Paket in deinem Kanal: Nachricht senden
settings-desc-badge-news-174f = Abzeichen-News
settings-desc-posts-each-new-twitch-badge-700f = Postet jedes neue Twitch-Abzeichen in deinem Chat, solange du live bist
settings-desc-when-a-new-twitch-badge-6bad = Wenn ein neues Twitch-Abzeichen angekündigt wird oder verdient werden kann, während du live bist: Nachricht senden
settings-desc-friend-goes-live-77a1 = Freund geht live
settings-desc-shows-you-a-card-when-676e = Zeigt dir eine Karte, wenn ein gewählter Kanal live geht. Deine normalen Live-Meldungen bleiben unverändert
settings-desc-when-a-channel-you-pick-ea07 = Wenn ein gewählter Kanal live geht: benachrichtigen
settings-row-subscribe-gift = Abonnieren / Schenken
settings-row-create-clip = Clip erstellen
settings-row-share = Teilen
settings-row-clips-vods = Clips & VODs
settings-row-add-to-multinook = Zu MultiNook hinzufügen
settings-row-refresh = Aktualisieren
settings-row-close-stream = Stream schließen
theme-cat-signature = Signature
theme-cat-signature-desc = Die StreamNook-Originale
theme-cat-universal = Universal
theme-cat-universal-desc = Die großen Drei - überall am beliebtesten
theme-cat-modern = Modern & Sanft
theme-cat-modern-desc = Atmosphärisch und stimmungsvoll
theme-cat-classic = Klassiker
theme-cat-classic-desc = Klar und funktional
theme-cat-cozy = Gemütlich & Pastell
theme-cat-cozy-desc = Weiche, ästhetische Töne
theme-desc-winters-glass = Kühles, mattiertes Glas mit eisblauen Akzenten. Der ursprüngliche StreamNook-Look, geprägt von Winters.
theme-desc-antidepressants-tactical = Militärische Ästhetik mit Olivgrün, Sand und warmen Brauntönen. Markant und geerdet. Eine Hommage an Antidepressant.
theme-desc-prince0fdubai-oled = Reines Schwarz für OLED-Bildschirme mit frei wählbarer Akzentfarbe. Eine Hommage an prince0fdubai.
theme-desc-prism = Elfenbein auf Tiefschwarz, bewusst farblos gehalten. Gebrochenes Licht schimmert punktuell durch das Glas: ein weicher Schleier in Dialogecken, ein eisiger Fokus-Rand, ein Cyan-zu-Bernstein-Schimmer unter dem Mauszeiger.
theme-desc-nookmas = Eine Monospace-Heiligabendnacht mit fallendem Schnee, immergrünen Tannen, beleuchteter Hütte, Geschenken sowie Stechpalmenrot- und Schneeweiß-Akzenten samt Dezember-Cursorn.
theme-desc-dracula = Kontrastreiches, vampirisches Theme mit Akzenten in Neonpink, Grün und Lila.
theme-desc-nord = Arktisch, kühl und professionell mit eisblauen und frostigen Akzenten.
theme-desc-gruvbox = Retro, erdig und warm mit Braun-, Grün- und Senfgelbtönen.
theme-desc-material-theme = Googles Material Design mit lebhaften Akzenten in Petrol, Lila und Bernstein.
theme-desc-ayu-dark = Schlichtes, minimalistisches Theme mit perfektem Kontrast und warmen Orange-Akzenten.
theme-desc-night-owl = Fein abgestimmt für lange Nächte vor dem Bildschirm mit blauen Akzenten.
theme-desc-synthwave84 = Neongetränkte Cyberpunk-Stimmung mit grellem Pink, elektrischem Blau und Neongrün.
theme-desc-rose-pine = Stilvoll, organisch und weich mit Tannen-, Schaum-, Gold- und Rosétönen.
theme-desc-tokyo-night = Cyberpunk-Großstadtflair mit tiefem Blau und leuchtenden Neonakzenten.
theme-desc-kanagawa = Ästhetik des feudalen Japans, inspiriert vom Gemälde „Die große Welle“.
theme-desc-github-dark = Aufgeräumtes, professionelles dunkles Theme, inspiriert von der GitHub-Oberfläche.
theme-desc-solarized-dark = Mathematische Präzision mit charakteristischem Petrol-Hintergrund und sanftem Kontrast.
theme-desc-monokai = Die ikonische Code-Ästhetik mit kräftigem Gelb, Pink und Grün.
theme-desc-one-dark = Das ausgewogene, alltagstaugliche Theme aus Atom, das überall funktioniert.
theme-desc-solarized-sand = Warme Wüstenästhetik, inspiriert von Solarized, mit Beige- und Sandtönen.
theme-desc-catppuccin-mocha = Weich, warm und verspielt mit Pastellakzenten wie Flamingo und Lavendel.
theme-desc-catppuccin-latte = Weiches, cremiges helles Theme mit abgestuften Flächen und sanftem, blendfreiem Kontrast.
theme-desc-everforest = Von der Natur inspiriert mit Moosgrün, Salbei und beruhigenden Erdtönen.
settings-compact-preset-1080x608 = 1080p-Zweitmonitor
settings-compact-preset-1920x1080 = 4K-Monitor Kompakt
settings-compact-preset-1280x720 = 1440p-Monitor Kompakt
settings-compact-preset-1366x768 = Laptop HD
settings-compact-preset-960x540 = Klein Kompakt
settings-compact-preset-854x480 = Mini
settings-player-controls-hint = Alle Player-Steuerelemente sitzen direkt im Player. Hier findest du die Einstellungen im Hintergrund.
settings-theme-create = Theme erstellen
settings-section-glassiness = Glaseffekt
settings-theme-solid = Deckend
settings-theme-frosted-glass = Milchglas
settings-theme-glassiness-desc = Wie durchscheinend und mattiert alle Oberflächen sind, über alle Themes hinweg. 100 % ist der typische Glas-Look; 0 % entfernt Transparenz und Weichzeichner für ein komplett flaches, deckendes Design.
settings-row-blur-behind-glass = Weichzeichner hinter Glas
settings-row-blur-behind-glass-desc = Mattiert alles, was durch dein Glas scheint. Schalte dies aus, falls sich die App träge anfühlt.
settings-section-font = Schriftart
settings-theme-your-themes = Deine Themes
settings-theme-your-creations = Deine eigenen Kreationen
settings-theme-oled-glow-desc = Die Leuchtfarbe auf tiefem Schwarz
settings-theme-custom-tip = Erstelle ein eigenes Theme, das genau zu deinem Setup passt.
home-last-live = Zuletzt live { $ago }
home-offline = Offline
time-just-now = gerade eben
time-minutes-ago = vor { $count } Min.
time-hours-ago = vor { $count } Std.
time-yesterday = gestern
time-days-ago = vor { $count } T.
time-months-ago = vor { $count } Mon.
time-years-ago = vor { $count } J.
platform-all = Alle Plattformen
platform-live-count = { $count } live
platform-followed-live = { $count } Gefolgte live
platform-sign-in-again = erneut anmelden
platform-not-connected = nicht verbunden
platform-connect = Verbinden
platform-watching-on = Schaut auf { $provider }
settings-opt-light-300 = Dünn (300)
settings-opt-normal-400 = Normal (400)
settings-opt-medium-500 = Mittel (500)
settings-opt-semi-bold-600 = Halbfett (600)
settings-opt-bold-700 = Fett (700)
automations-tag-live = Live
automations-tag-test = Test
automations-where-mobile = Regeln laufen, solange StreamNook auf diesem Smartphone offen ist.
automations-where-mac-menu-bar = Regeln laufen über die Menüleiste weiter.
automations-where-tray = Regeln laufen im Infobereich weiter.
automations-where-open = Regeln laufen, solange StreamNook geöffnet ist.
automations-multi-device-note = Auf mehreren Geräten antwortet das Gerät, das etwas zuerst sieht.
automations-limits-title = Limits und dieses Gerät
automations-limits-spm = { $count } Nachrichten pro Minute
automations-limits-whispers = { $count } Flüsternachrichten pro Tag
automations-limits-other-channels = auch andere Kanäle
automations-limits-own-channels = nur deine Kanäle
automations-limits-notes-on = Chat-Hinweise an
automations-limits-notes-off = Chat-Hinweise aus
automations-outage = StreamNook ist gerade nicht erreichbar; Regeln pausieren.
automations-busy = StreamNook ist ausgelastet; Regeln warten kurz.
automations-run-opt-off = Aus
automations-run-opt-test = Test
automations-run-opt-on = An
automations-run-off-title = Automationen sind aus
automations-run-test-title = Automationen sind im Testmodus
automations-run-on-title = Automationen sind an
automations-run-off-desc = Nichts wird ausgeführt. Deine Regeln behalten ihre Schalter für den Moment, in dem du wieder einschaltest.
automations-run-test-desc = Regeln protokollieren unter „Aktivität“, was sie tun würden, senden aber nichts.
automations-run-on-desc = Regeln auf „Live“ handeln für dich. Regeln auf „Test“ schreiben nur in die Aktivität.
automations-kept-chats-one = Regeln halten 1 Chat zum Mithören offen.
automations-kept-chats-many = Regeln halten { $count } Chats zum Mithören offen.
automations-away = Abwesend
automations-away-for = Abwesend seit { $span }
automations-away-desc = Regeln mit „Nur wenn du abwesend bist“ antworten für dich. /afk und /back funktionieren ebenfalls.
automations-im-back = Ich bin zurück
automations-away-message = Abwesenheitsnachricht
automations-away-default = Bin gleich zurück
automations-set-away = Als abwesend markieren
automations-new-reminder = Neue Erinnerung
automations-what-your-rules-did = Was deine Regeln getan haben
automations-reminder-edit = In Erinnerungen bearbeiten
automations-reminder-turn-back-on = Wieder aktivieren
automations-reminder-turn-back-on-help = Postet wieder als Erinnerung
automations-reminder-make-rule = Als Regel erstellen
automations-reminder-make-rule-help = Neue Regel im Testmodus; diese Erinnerung wird ausgeschaltet
automations-reminder-now-a-rule = Jetzt eine Regel
automations-reminder-not-posted = Noch nicht gepostet
automations-reminder-last-posted = Zuletzt gepostet { $ago }
automations-reminder-open-rule = Regel öffnen
automations-reminders-empty = Noch keine Erinnerungen. Füge eine über „Neue Erinnerung“ hinzu oder tippe /remind im Chat.
automations-rule-move-up = Nach oben
automations-rule-move-down = Nach unten
automations-rule-duplicate = Duplizieren
automations-rule-delete = Löschen
automations-rule-keep = Behalten
automations-rule-untitled = Unbenannte Regel
automations-rule-newer-version = Mit einer neueren StreamNook-Version erstellt. Zum Bearbeiten aktualisieren.
automations-rules-loading = Regeln werden geladen
automations-rules-empty = Noch keine Regeln. Starte mit einer Vorlage oder erstelle deine eigene über „Neue Regel“.
automations-rules-signin = Melde dich mit Twitch an, um Regeln zu erstellen.
automations-templates = Vorlagen
automations-new-rule = Neue Regel
automations-templates-loading = Vorlagen werden geladen
automations-adding = Wird hinzugefügt
automations-add = Hinzufügen
automations-templates-note = Vorlagen starten im Testmodus, damit du zuerst siehst, was sie tun würden.
automations-activity-reminder-tag = Erinnerung
automations-activity-empty-all = Noch nichts passiert. Sobald eine Regel handelt oder im Testmodus handeln würde, erscheint es hier.
automations-activity-empty-acted = Noch keine Regel wurde ausgeführt.
automations-activity-empty-test = Noch keine Testergebnisse.
automations-activity-empty-skipped = Nichts wurde übersprungen.
automations-activity-today = Heute
automations-activity-earlier = Früher
automations-activity-show-all = Alle Aktivitäten anzeigen
automations-activity-show-older = Ältere anzeigen
automations-activity-clear-all = Alle Aktivitäten leeren
automations-activity-keep-it = Behalten
automations-activity-clear = Leeren
automations-activity-filter-all = Alle
automations-activity-filter-acted = Ausgeführt
automations-activity-filter-test = Test
automations-activity-filter-skipped = Übersprungen
automations-tab-activity = Aktivität
automations-tab-try = Nachricht testen
automations-activity-show = Anzeigen
automations-time-just-now = gerade eben
automations-time-min-ago = vor { $count } Min.
automations-time-h-ago = vor { $count } Std.
automations-time-yesterday = gestern
automations-time-days-ago = vor { $count } Tagen
automations-span-under-min = weniger als 1 Minute
automations-span-one-min = 1 Minute
automations-span-mins = { $count } Minuten
automations-span-one-hour = 1 Stunde
automations-span-hours = { $count } Stunden
automations-not-acted-yet = Noch nicht ausgeführt
automations-acted-once = Einmal ausgeführt, zuletzt { $ago }
automations-acted-many = { $count }-mal ausgeführt, zuletzt { $ago }
settings-desc-removes-ads-before-the-video-b51e = Entfernt Werbung, bevor das Video läuft, daher sind Streams ein paar Sekunden hinter live.
home-offline-chat = Chat
home-offline-vod = VOD
home-offline-vod-tip = Letzte Übertragung ansehen
home-offline-profile = Profil
home-offline-chat-aria = Chat von { $user } öffnen
home-offline-chat-streak-aria = Chat von { $user } öffnen, Watch-Serie über { $count } Streams
home-offline-vod-aria = Letzte Übertragung von { $user } ansehen
home-offline-profile-aria = Profil von { $user } ansehen
viewers-count = { $count } Zuschauer
viewers-live-aria = Live, { $count } Zuschauer
viewers-watching-now = Schaut gerade zu
viewers-together = { $total } schauen zusammen
viewers-together-here = { $total } schauen zusammen ({ $here } hier)
chat-viewers-back = Zurück zum Chat
chat-viewers-see-who = Sehen, wer zuschaut
chat-viewers-see-who-detail = { $detail } · Sehen, wer zuschaut
chat-viewers-list = Zuschauerliste
chat-viewers-list-detail = Zuschauerliste ({ $detail })
chat-toast-signin-send = Melde dich bei Twitch an, um Nachrichten im Chat zu senden.
chat-toast-profile-loading = Nicht gesendet: Dein Twitch-Profil wird noch geladen.
chat-signin-twitch-to-chat = Zum Chatten bei Twitch anmelden
chat-reply-placeholder = Auf @{ $user } in #{ $channel } antworten...
chat-reply-to = { $name } antworten
chat-reply-replying-to = Antwort an
chat-reply-on = auf
chat-reply-cancel = Antwort abbrechen
chat-reply-you = Du
chat-reply-removed = Nachricht entfernt
chat-reply-open = Nachricht von { $name } zeigen
chat-reply-view-conversation = Unterhaltung ansehen
chat-thread-heading = Unterhaltung
chat-thread-count = { $count ->
        [one] { $count } Nachricht
       *[other] { $count } Nachrichten
    }
chat-thread-title = Unterhaltung · { $count ->
        [one] { $count } Nachricht
       *[other] { $count } Nachrichten
    }
chat-thread-reply = Antworten
chat-thread-close = Unterhaltung schließen
chat-thread-jump = { $name }: { $text }. Zeigt diese Nachricht im Chat
chat-thread-left-chat-tag = nicht mehr im Chat
chat-thread-left-chat = Diese Nachricht ist nicht mehr im Chat
chat-thread-earlier-message = Frühere Nachricht
chat-hint-message-short = Nachricht
chat-hint-slash = / für Befehle eingeben
chat-hint-slash-short = / eingeben
chat-hint-gif = GIF suchen
chat-hint-gif-short = GIF finden
chat-dock-pin = Nachricht anheften
chat-dock-unpin = Nachricht lösen
chat-dock-pinned = Nachricht angeheftet
chat-dock-unpinned = Nachricht gelöst
chat-dock-pin-failed = Die Nachricht ließ sich nicht anheften
chat-dock-unpin-failed = Die Nachricht ließ sich nicht lösen
chat-dock-translate = Nachricht übersetzen
chat-dock-show-original = Original zeigen
chat-dock-show-translation = Übersetzung zeigen
chat-dock-copy-to-box = In das Nachrichtenfeld kopieren
chat-dock-copy-to-box-tip = In das Nachrichtenfeld kopieren (Zwischenablage bleibt)
chat-dock-copy = In die Zwischenablage kopieren
chat-dock-copied = Nachricht in die Zwischenablage kopiert
chat-dock-copy-failed = Kein Zugriff auf die Zwischenablage
chat-dock-reply = Antworten
chat-dock-reply-hint = oder Rechtsklick auf die Nachricht
chat-mod-ban = { $name } bannen
chat-mod-ban-tip = { $name } bannen. Umschalt-Klick, um einen Grund anzugeben.
chat-mod-ban-confirm = Nochmal drücken, um { $name } zu bannen
chat-mod-alt-reason = Alt-Klick, um einen Grund zu wählen.
chat-mod-delete = Diese Nachricht löschen
chat-mod-timeout-for = Timeout für { $length }
chat-mod-timeout-user = { $name } für { $length } in den Timeout schicken
chat-mod-timeout-tip = { $name } für { $length } in den Timeout schicken. Umschalt-Klick, um einen Grund anzugeben.
chat-mod-close-lengths = Dauern schließen
chat-mod-other-lengths = Andere Timeout-Dauern
mod-step-delete = Löschen
mod-step-ban = Bannen
mod-length-invalid = Gib eine Dauer wie 45m, 2h oder 3d ein, höchstens 14 Tage.
mod-confirm-ban = Innerhalb von { $seconds } Sekunden nochmal drücken, um { $name } zu bannen
mod-confirm-hide = Innerhalb von { $seconds } Sekunden nochmal drücken, um { $name } im Chat auszublenden
mod-someone = diese Person
mod-done-timeout = { $name } für { $length } in den Timeout geschickt
mod-done-ban = { $name } gebannt
mod-done-hide = { $name } im Chat ausgeblendet
mod-done-untimeout = Timeout von { $name } aufgehoben
mod-done-unhide = { $name } kann wieder chatten
mod-done-unban = Bann von { $name } aufgehoben
mod-done-delete = Nachricht gelöscht
mod-done-delete-from = Nachricht von { $name } gelöscht
mod-done-warn = { $name } verwarnt
mod-warn-needs-reason = Eine Verwarnung braucht einen Grund, den die Person sieht
mod-warn-twitch-only = Verwarnungen gibt es nur auf Twitch
mod-undo = Rückgängig
settings-preview-replay = Nochmal abspielen
settings-preview-replay-label = Vorschau nochmal abspielen
chat-not-sent = Nicht gesendet: { $why }
chat-why-profile-loading = dein Twitch-Profil wird noch geladen
chat-why-signin-send = melde dich bei Twitch an, um Nachrichten zu senden
chat-why-not-connected = der Chat ist nicht verbunden
chat-why-refused = der Chatraum hat sie abgelehnt
chat-retry = Erneut versuchen
chat-discard = Verwerfen
palette-chatter-seen = @{ $user } · im aktuellen Chat gesehen
browse-categories-retry = Weitere Kategorien konnten nicht geladen werden · Zum Wiederholen tippen
browse-categories-capped = Die Top { $count } Kategorien werden angezeigt · Nutze die Suche, um mehr zu finden
ad-free-note-turbo = Mit einem Turbo-Abo oder einem Abo beim Kanal ist ein Stream über Twitch selbst schon werbefrei, und du bekommst die höchsten Qualitätsstufen. Diese Streams überspringen das Relay.
ad-free-note-latency = Rechne damit, ein paar Sekunden hinter live zu sein, solange das aktiv ist. Die Werbung wird über ein öffentliches Relay entfernt, bevor das Video bei dir ankommt, deshalb bleibt „Geringe Latenz“ aus.
settings-section-good-to-know = Gut zu wissen
settings-row-stream-bar-latency-pill = Latenz-Anzeige in der Stream-Leiste
settings-row-stream-bar-latency-pill-desc = Zeigt die Live-Latenz neben der LIVE-Schaltfläche in der Player-Leiste mit Zustand und Klick zum Springen zu live. Live-Verzögerung, Latenzanzeige, Statistiken der Stream-Leiste.
settings-desc-shows-live-latency-right-next-384d = Zeigt die Live-Latenz direkt neben der LIVE-Schaltfläche in der Player-Leiste. Klicken springt zu live, Umschalt+Klick oder Rechtsklick schaltet die Statistiken ein oder aus.
emote-prefetch-scan = Gefolgte scannen
emote-prefetch-scanning = Deine Gefolgten werden gescannt…
emote-prefetch-channels-progress = { $done } / { $total } Kanäle
emote-prefetch-emotes-found =
    { $count ->
        [one] { $count } Emote gefunden
       *[other] { $count } Emotes gefunden
    }
emote-prefetch-all-cached = Alle { $emotes } Emotes aus { $channels } Kanälen sind bereits im Cache.
emote-prefetch-plan =
    { $count ->
        [one] { $count } Emote zum Herunterladen (~{ $size }) aus { $channels } Kanälen. { $cached } bereits im Cache.
       *[other] { $count } Emotes zum Herunterladen (~{ $size }) aus { $channels } Kanälen. { $cached } bereits im Cache.
    }
emote-prefetch-download =
    { $count ->
        [one] { $count } Emote herunterladen
       *[other] { $count } Emotes herunterladen
    }
emote-prefetch-rescan = Erneut scannen
emote-prefetch-downloading = Emotes werden heruntergeladen…
emote-prefetch-stop = Stopp
emote-prefetch-failed = { $count } fehlgeschlagen
emote-prefetch-finished-errors = Mit Fehlern beendet.
emote-prefetch-complete = Vorladen abgeschlossen.
emote-prefetch-stopped = Gestoppt.
emote-prefetch-result-downloaded =
    { $count ->
        [one] { $count } Emote heruntergeladen
       *[other] { $count } Emotes heruntergeladen
    }
emote-prefetch-result-cached = { $count } bereits im Cache
emote-prefetch-scan-again = Erneut scannen

legendary-tier-uncommon = Ungewöhnlich
legendary-tier-rare = Selten
legendary-tier-epic = Episch
legendary-tier-divine = Göttlich
chat-legendary-share = { $name } hat eine Emote-Truhe geöffnet
emote-picker-section-legendary = Legendäre Emotes
emote-picker-section-global = Globale Emotes
emote-picker-section-bits = Bits-Emotes
emote-picker-section-follower = Follower-Emotes
emote-picker-section-channel-points = Kanalpunkte-Emotes
emote-picker-section-channel = Kanal { $id }
emote-picker-section-personal = Persönlich
emote-picker-section-standard = Standard
emote-picker-section-wide = Breit
emote-picker-section-ultra-wide = Ultrabreit
emote-picker-section-most-used = Am häufigsten verwendet
emote-picker-section-recent = Zuletzt verwendet
emote-search-placeholder = Emotes suchen…
emote-search-placeholder-gifs = GIFs suchen…
emote-list-hint-move = wechseln
emote-list-hint-insert = einfügen
emote-list-hint-close = schließen
emote-menu-emotes = Emotes
emote-menu-images = Bilder
emote-menu-commands = Befehle
emote-menu-switch-label = Einfügen
emote-menu-gifs-tier-hint = GIFs (Abonnenten der Stufe 2 oder 3)
emote-menu-unlisted = Nicht gelistet
emote-menu-zero-width = Nullbreite
emote-menu-modifier-next = Modifikator: wirkt auf das nächste Emote
emote-menu-modifier-previous = Modifikator: wirkt auf das vorherige Emote
emote-menu-ffz-effect = FFZ-Abo-Effekt
emote-menu-ffz-effect-locked = FFZ-Abo-Effekt: gesperrt
emote-menu-replaced-by = Stattdessen wird dein persönliches { $name } angezeigt
emote-menu-favorite-add = Zu Favoriten hinzufügen
emote-menu-favorite-remove = Aus Favoriten entfernen
emote-menu-toast-favorite-added = { $name } zu Favoriten hinzugefügt
emote-menu-toast-favorite-removed = { $name } aus Favoriten entfernt
emote-menu-toast-favorite-failed = Favoriten konnten nicht aktualisiert werden
emote-menu-group-channel-emoji = Kanal-Emojis
emote-menu-group-youtube-emoji = YouTube-Emojis
emote-menu-searching = Suche läuft…
emote-menu-no-emoji-for = Keine Emojis für „{ $query }“ gefunden
emote-menu-no-emotes-for = Keine Emotes für „{ $query }“ gefunden
emote-menu-show-from-every-tab = { $count } aus allen Tabs anzeigen
emote-menu-showing-best = Die besten { $shown } von { $total } werden angezeigt. Tippe weiter, um die Auswahl einzugrenzen.
emote-menu-emoji = Emojis
emote-menu-show-all-emoji = Alle { $count } Emojis anzeigen
emote-menu-stop-filtering = Filtern aus dem Chat beenden
emote-menu-pop-out = Auskoppeln
emote-menu-pop-out-label = Emote-Menü auskoppeln
emote-menu-manage-7tv = 7TV-Emotes verwalten
emote-menu-tab-all = Alle
emote-menu-tab-all-tip = Alles ({ $count })
emote-menu-tab-recent = Zuletzt
emote-menu-tab-recent-tip = Zuletzt ({ $count })
emote-menu-tab-favorites-tip = Favoriten ({ $count })
emote-menu-tab-youtube-signin = YouTube (melde dich an, um die Emojis dieses Kanals zu laden)
emote-menu-gifs-locked = Abonnenten der Stufe 2 und 3 können in diesem Kanal GIFs posten.
emote-menu-gifs-others-show = GIFs, die andere posten, siehst du trotzdem in deinem Chat.
emote-menu-gifs-failed = GIFs konnten nicht geladen werden.
emote-menu-gifs-retry = Erneut versuchen
emote-menu-gifs-loading = GIFs werden geladen…
emote-menu-gifs-empty = Keine GIFs gefunden
emote-menu-gifs-sending = Wird gesendet…
emote-menu-gifs-send-failed = Dieses GIF konnte nicht gesendet werden.
emote-menu-gifs-powered-by = Powered by GIPHY. Ein GIF auszuwählen postet es direkt im Chat.
emote-menu-emoji-loading = Emojis werden geladen…
emote-menu-emoji-empty = Keine Emojis gefunden
emote-menu-emotes-loading = Emotes werden geladen…
emote-menu-emotes-empty = Keine Emotes gefunden
emote-menu-recent-empty-title = Noch keine zuletzt verwendeten Emotes
emote-menu-recent-empty-body = Emotes, die du im Chat sendest, erscheinen hier.
emote-menu-favorites-empty-title = Noch keine Favoriten
emote-menu-favorites-empty-body-phone = Deine Lieblings-Emotes erscheinen hier.
emote-menu-favorites-empty-body-desktop = Fahre über ein Emote und klicke auf den Stern, um es hier zu speichern.
emote-menu-youtube-connect = Verbinde dein YouTube-Konto, um die Emojis dieses Kanals zu sehen. Bis dahin erscheinen hier nur Emojis, die im Chat gepostet wurden.
emote-menu-list-carousel = Karussell
emote-menu-list-carousel-tip = Tab stattdessen das Karussell öffnen lassen
emote-menu-list-loading = Emotes werden noch geladen
emote-menu-list-no-match = Keine Emotes passen zu „{ $query }“
emote-menu-list-none-yet = Noch keine Emotes hier
emote-menu-list-count = { $shown } von { $total }
emote-menu-list-narrow = Tippe weiter, um die Liste einzugrenzen
emote-menu-ac-user = Nutzer
emote-menu-ac-cycle = wechseln
emote-menu-ac-list = Liste
emote-menu-ac-list-tip = Tab stattdessen die Emote-Liste öffnen lassen
emote-menu-gifs-send-unavailable = Die GIFs sind nicht angekommen. Versuch es gleich noch einmal.
emote-menu-gifs-send-integrity = Die Sicherheitsprüfung von Twitch ist fehlgeschlagen, deshalb wurde das GIF nicht gesendet. Versuch es gleich noch einmal.
emote-menu-gifs-send-cooldown = Kurz langsamer, in { $seconds } s kannst du das nächste GIF senden.
emote-menu-emoji-smileys = Smileys
emote-menu-emoji-people = Personen
emote-menu-emoji-animals = Tiere
emote-menu-emoji-food = Essen
emote-menu-emoji-travel = Reisen
emote-menu-emoji-activities = Aktivitäten
emote-menu-emoji-objects = Objekte
emote-menu-emoji-symbols = Symbole
emote-menu-emoji-flags = Flaggen
emote-menu-strip-hint = Wischen, zum Einfügen tippen
emote-menu-strip-chatter = Chatter
emote-kind-sub = Sub-Emote
emote-kind-follower = Follower-Emote
emote-kind-bits = Bits-Emote
emote-kind-channel-points = Kanalpunkte-Emote
emote-kind-hype-train = Hype-Train-Emote
emote-kind-prime = Prime-Emote
emote-kind-turbo = Turbo-Emote
emote-kind-global = Globales Emote
emote-kind-reward = Belohnungs-Emote
emote-kind-legendary = Legendäres Emote
emote-kind-legendary-tier = Legendäres Emote · { $tier }
emote-kind-personal = Persönliches Emote
emote-kind-channel = Kanal-Emote
emote-card-kind-sub = { $provider }-Sub-Emote
emote-card-kind-follower = { $provider }-Follower-Emote
emote-card-kind-bits = { $provider }-Bits-Emote
emote-card-kind-channel-points = { $provider }-Kanalpunkte-Emote
emote-card-kind-hype-train = { $provider }-Hype-Train-Emote
emote-card-kind-prime = { $provider }-Prime-Emote
emote-card-kind-turbo = { $provider }-Turbo-Emote
emote-card-kind-global = Globales { $provider }-Emote
emote-card-kind-reward = { $provider }-Belohnungs-Emote
emote-card-kind-legendary = Legendäres { $provider }-Emote
emote-card-kind-legendary-tier = Legendäres { $provider }-Emote · { $tier }
emote-card-kind-personal = Persönliches { $provider }-Emote
emote-card-kind-channel = { $provider }-Kanal-Emote
emote-card-alias-of = Alias von { $name } · { $kind }
emote-card-open-on = Auf { $site } öffnen
emote-card-profile = { $site }-Profil
emote-card-nobody-listed = { $site } gibt nicht an, wer dieses Emote erstellt hat.
emote-card-role-artist = Gezeichnet von
emote-card-role-uploader = Hochgeladen von
emote-card-role-channel = Vom Kanal
emote-hover-art-by = Gezeichnet von { $name }
emote-hover-from = Von { $name }
emote-hover-added-by = Hinzugefügt von { $name }
emote-hover-by = von { $name }
emote-hover-alias = Alias von { $name }
chat-event-category-subscription = Abos
chat-event-category-gift = Geschenke
chat-event-category-raid = Raids
chat-event-category-cheer = Bits & Super Chats
chat-event-category-milestone = Meilensteine
chat-event-category-redemption = Kanalpunkte
chat-event-category-follow = Follows
chat-event-category-announcement = Ankündigungen
chat-event-category-legendary = Emote-Truhen
chat-event-category-twitch-cheer = Bits
chat-event-category-youtube-cheer = Super Chats
chat-event-category-tiktok-cheer = Münzen

# Common words shared by every screen (buttons and short labels)
common-remove = Entfernen
common-try-again = Erneut versuchen
common-retry = Wiederholen
common-add = Hinzufügen
common-dismiss = Ausblenden
common-back = Zurück
common-delete = Löschen
common-copy = Kopieren
common-copied = Kopiert
common-copy-link = Link kopieren
common-share = Teilen
common-connect = Verbinden
common-disconnect = Trennen
common-clear = Leeren
common-clear-all = Alle löschen
common-clear-search = Suche löschen
common-none = Keine
common-show = Anzeigen
common-hide = Ausblenden
common-preview = Vorschau
common-undo = Rückgängig
common-move-up = Nach oben
common-move-down = Nach unten
common-custom = Eigene
common-default = Standard
common-loading = Wird geladen…
common-edit = Bearbeiten
common-search = Suche
common-stop = Stoppen
common-reset = Zurücksetzen
common-open = Öffnen
common-change = Ändern
common-done = Fertig
common-apply = Anwenden
common-confirm = Bestätigen
common-turn-on = Einschalten
common-turn-off = Ausschalten
common-on = An
common-off = Aus
common-next = Weiter
common-skip = Überspringen
common-more = Mehr
common-learn-more = Mehr erfahren
common-settings = Einstellungen
common-sign-in = Anmelden
common-sign-out = Abmelden
common-all = Alle
common-favorite = Favorit
common-unknown-error = Etwas ist schiefgelaufen
common-saved = Gespeichert
common-archive = Archivieren
common-refresh = Aktualisieren
common-watch = Ansehen
common-more-options = Weitere Optionen

# Root components: About, badges, changelog, channel points, chat clients
about-widget-title = Über { $name }
about-widget-tagline = Ein moderner Streaming-Begleiter für Twitch, Kick und YouTube.
about-widget-made-by = Entwickelt von <author>Winters</author> mit <heart>♥</heart>
about-widget-thanks = Besonderer Dank und Liebe an
about-widget-streamdatabase-tip = StreamDatabase: Abzeichen, Emotes und mehr für Zuschauer
about-widget-built-with = Gebaut mit
about-widget-other-devices = Auch auf deinen anderen Geräten
about-widget-version = { $platform } · Version { $version }
about-widget-github-tip = Auf GitHub ansehen
audio-boost-faders-title = Audio-Boost
audio-boost-faders-reset = Auf Standard zurücksetzen
badge-detail-overlay-loading = Abzeichen wird geladen
badge-detail-overlay-badge-link = Abzeichen-Link
badge-detail-overlay-kind = Twitch-Chat-Abzeichen
badge-detail-overlay-back = Zurück zu den Abzeichen
badge-detail-overlay-available-now = Jetzt verfügbar
badge-detail-overlay-coming-soon = Bald verfügbar
badge-detail-overlay-view-image = Bild mit { $size } px ansehen
badge-detail-overlay-how-to-earn = So erhältst du es
badge-detail-overlay-participating = Teilnehmende Kanäle
badge-detail-overlay-channel-count =
    { $count ->
        [one] { $count } Kanal
       *[other] { $count } Kanäle
    }
badge-detail-overlay-see-live-subscribe = Sieh nach, wer live ist, und abonniere einen Kanal
badge-detail-overlay-see-live-watch = Sieh nach, wer live ist, und schau zu
badge-detail-overlay-drops-event = Drops-Event
badge-detail-overlay-view-campaign = Drops-Kampagne ansehen
badge-detail-overlay-finding-category = Kategorie wird gesucht…
badge-detail-overlay-all-tiers = Alle Stufen
# { $when } is a date or a short time ago, for example "Oct 5, 2025"
badge-detail-overlay-added = Hinzugefügt { $when }
badge-detail-overlay-twitch-drops = Twitch Drops
badge-detail-overlay-technical = Technische Details
badge-detail-overlay-id = ID
badge-detail-overlay-version = Version
badge-detail-overlay-title = Titel
badge-detail-overlay-click-action = Klickaktion
badge-detail-overlay-click-url = Klick-URL
badge-detail-overlay-loading-more = Weitere Abzeichen-Infos werden geladen ...
badge-spotlight-owned = Gehört dir
badge-spotlight-holders =
    { $count ->
        [one] { $count } Inhaber
       *[other] { $count } Inhaber
    }
badge-spotlight-open-badges = In Abzeichen öffnen
badge-spotlight-open-website = Website öffnen
badges-overlay-sort-newest = Neueste
badges-overlay-sort-oldest = Älteste
badges-overlay-sort-most-used = Am häufigsten genutzt
badges-overlay-sort-least-used = Am seltensten genutzt
badges-overlay-sort-available = Jetzt verfügbar
badges-overlay-sort-coming-soon = Bald verfügbar
badges-overlay-7tv-badges-failed = 7TV-Abzeichen konnten nicht geladen werden
badges-overlay-7tv-paints-failed = 7TV-Paints konnten nicht geladen werden
badges-overlay-chat-clients-failed = Abzeichen der Chat-Clients konnten nicht geladen werden
badges-overlay-load-failed = Abzeichen konnten nicht geladen werden. Bitte versuche es erneut.
badges-overlay-refresh-failed = Abzeichen konnten nicht aktualisiert werden. Bitte versuche es erneut.
badges-overlay-none-available = Im Moment gibt es keine Abzeichen zum Sammeln.
badges-overlay-none-upcoming = Es wurden noch keine kommenden Abzeichen angekündigt.
badges-overlay-none-found = Keine Abzeichen gefunden
badges-overlay-tab-badges = Abzeichen
badges-overlay-tab-paints = Paints
badges-overlay-tab-chat-clients = Chat-Clients
badges-overlay-sort = Sortieren
badges-overlay-sort-badges = Abzeichen sortieren
badges-overlay-checking = Twitch wird nach neuen Abzeichen durchsucht
badges-overlay-checked-ago =
    { $count ->
        [one] Vor { $count } Tag geprüft. Twitch erneut prüfen
       *[other] Vor { $count } Tagen geprüft. Twitch erneut prüfen
    }
badges-overlay-check = Twitch nach neuen Abzeichen durchsuchen
badges-overlay-search-paints = Paints durchsuchen
badges-overlay-search-badges = Abzeichen durchsuchen
badges-overlay-loading = Abzeichen werden geladen ...
badges-overlay-loading-data = Abzeichen-Daten werden geladen
badges-overlay-getting-new =
    { $count ->
        [one] { $count } neues Abzeichen wird geholt
       *[other] { $count } neue Abzeichen werden geholt
    }
badges-overlay-collected-tip = { $title } (Gesammelt!)
badges-overlay-loading-7tv-badges = 7TV-Abzeichen werden geladen ...
badges-overlay-no-7tv-badges = Keine 7TV-Abzeichen gefunden
badges-overlay-sort-label = Sortieren:
badges-overlay-newest-first = Neueste zuerst
badges-overlay-oldest-first = Älteste zuerst
badges-overlay-a-z = A-Z
badges-overlay-badge-count =
    { $count ->
        [one] { $count } Abzeichen
       *[other] { $count } Abzeichen
    }
badges-overlay-loading-7tv-paints = 7TV-Paints werden geladen ...
badges-overlay-no-7tv-paints = Keine 7TV-Paints gefunden
badges-overlay-most-used = Am häufigsten genutzt
badges-overlay-least-used = Am seltensten genutzt
badges-overlay-filter-label = Filter:
badges-overlay-animated = Animiert
badges-overlay-static = Statisch
badges-overlay-paint-count =
    { $count ->
        [one] { $count } Paint
       *[other] { $count } Paints
    }
badges-overlay-community-identity = Community-Identitätsabzeichen
badges-overlay-community-identity-desc = Ein dauerhafter Rang nach Beitrittsreihenfolge mit passender Stufenbezeichnung. Fahre im Chat über ein beliebiges Abzeichen, um den Rang zu sehen. Nur für andere Mitglieder sichtbar.
badges-overlay-atmospheres = Atmosphären
badges-overlay-collected = Gesammelt
badges-overlay-loading-atmospheres = Atmosphären werden geladen ...
badges-overlay-secret-tip = Ein Geheimnis. Nutze StreamNook weiter, um herauszufinden, wie du es freischaltest.
badges-overlay-hidden-challenge = Verstecktes Ziel
badges-overlay-included-tip = Im StreamNook-Abo enthalten.
badges-overlay-subscriber = Abonnent
# { $name } is the accolade's name, for example "Founder"
badges-overlay-accolade = Auszeichnung „{ $name }“
badges-overlay-subscribe = Abonnieren
badges-overlay-loading-bttv = BetterTTV-Abzeichen werden geladen ...
badges-overlay-no-bttv = Keine BetterTTV-Abzeichen gefunden
badges-overlay-title-users =
    { $count ->
        [one] { $title } · { $count } Nutzer
       *[other] { $title } · { $count } Nutzer
    }
badges-overlay-description = Beschreibung
badges-overlay-added = Hinzugefügt
badges-overlay-animated-badge = Animiertes Abzeichen
badges-overlay-your-name = DeinName
badges-overlay-usage = Nutzung
badges-overlay-worn-by =
    { $count ->
        [one] Wird von { $count } Nutzer getragen
       *[other] Wird von { $count } Nutzern getragen
    }
badges-overlay-tags = Tags
badges-overlay-acquire-free = Kostenlos für alle StreamNook-Mitglieder
badges-overlay-acquire-contribution =
    { $count ->
        [one] Mit { $count } Punkt für umgesetzte Fehlermeldungen und Funktionswünsche im StreamNook-Discord verdient
       *[other] Mit { $count } Punkten für umgesetzte Fehlermeldungen und Funktionswünsche im StreamNook-Discord verdient
    }
badges-overlay-acquire-subscription = Für ein aktives Monatsabo vergeben
badges-overlay-acquire-donation = Für eine einmalige Spende vergeben
badges-overlay-how-to-acquire = So bekommst du es
badges-overlay-your-progress = Dein Fortschritt
badges-overlay-unequip = Ablegen
badges-overlay-equip = Anlegen
badges-overlay-support = StreamNook unterstützen
badges-overlay-have-of-collected = <num>{ $have }</num> von { $total } gesammelt
badges-overlay-have-of-owned = <num>{ $have }</num> von { $total } im Besitz
broadcast-timeline-label = Übertragungs-Zeitleiste
broadcast-timeline-live = LIVE
broadcast-timeline-left-here = Hier hast du aufgehört · { $time }
changelog-overlay-load-failed = Versionshinweise konnten nicht geladen werden
changelog-overlay-stat-new = <num>{ $count }</num> neu
changelog-overlay-stat-fixed =
    { $count ->
        [one] <num>{ $count }</num> Fehlerbehebung
       *[other] <num>{ $count }</num> Fehlerbehebungen
    }
changelog-overlay-stat-people = mitgestaltet von <num>{ $count }</num> von euch
changelog-overlay-update-ready = StreamNook { $version } ist bereit
changelog-overlay-current-version = Du nutzt { $version }
changelog-overlay-behind =
    { $count ->
        [one] mindestens { $count } Version zurück
       *[other] mindestens { $count } Versionen zurück
    }
changelog-overlay-see-whats-in-it = Neuerungen ansehen
changelog-overlay-starting = Wird gestartet …
changelog-overlay-install = Installieren
changelog-overlay-checking = Wird geprüft …
changelog-overlay-no-notes = Keine Versionshinweise verfügbar
changelog-overlay-full = Alle Änderungen
changelog-overlay-up-to-date = Auf dem neuesten Stand
changelog-overlay-check = Nach Updates suchen
channel-about-reveal-back = Zurück zum Stream
channel-about-reveal-clips-vods = Clips & VODs
channel-about-reveal-about = Info
channel-points-leaderboard-empty = Noch keine Kanalpunkte-Daten
channel-points-leaderboard-empty-hint = Schau Streams, um Punkte zu sammeln
channel-points-leaderboard-title = Kanalpunkte-Rangliste
channel-points-leaderboard-refresh-all = Alle gefolgten Kanäle aktualisieren
channel-points-leaderboard-watch = { $name } ansehen
# Short for "points" under a balance number
channel-points-leaderboard-pts = Pkt.
channel-points-leaderboard-total-streamers = Streamer gesamt
channel-points-leaderboard-total-points = Punkte gesamt
channel-points-menu-mod-bw = Schwarzweiß
channel-points-menu-mod-bw-desc = Graustufen-Version
channel-points-menu-mod-hf = Gespiegelt
channel-points-menu-mod-hf-desc = Horizontal gespiegelt
channel-points-menu-mod-sg = Sonnenbrille
channel-points-menu-mod-sg-desc = Mit cooler Sonnenbrille
channel-points-menu-mod-sq = Gequetscht
channel-points-menu-mod-sq-desc = Vertikal gestaucht
channel-points-menu-mod-tk = Nachdenklich
channel-points-menu-mod-tk-desc = Mit Denkerhand
channel-points-menu-mod-cv = Verflucht
channel-points-menu-mod-cv-desc = Gruselige Verzerrung
channel-points-menu-load-failed = Belohnungen konnten nicht geladen werden
# Label on a reward that disappeared from the channel's list
channel-points-menu-gone = Entfernt
channel-points-menu-gone-detail = Diese Belohnung wird nicht mehr angeboten
channel-points-menu-emotes-failed = Emotes konnten nicht geladen werden
channel-points-menu-redeem-failed = Einlösen fehlgeschlagen
channel-points-menu-pick-emote-modifier = Bitte wähle ein Emote und einen Modifikator
channel-points-menu-modify-failed = Emote konnte nicht geändert werden
channel-points-menu-pick-emote = Bitte wähle ein Emote aus
channel-points-menu-unlock-failed = Emote konnte nicht freigeschaltet werden
channel-points-menu-default-name = Kanalpunkte
channel-points-menu-empty = Keine Belohnungen verfügbar
channel-points-menu-empty-hint = Dieser Kanal hat noch keine Belohnungen eingerichtet
# { $name } is the channel's points name, for example "Channel Points"
channel-points-menu-refresh-balance = Guthaben aktualisieren: { $name }
channel-points-menu-click-refresh = Zum Aktualisieren klicken
# Screen reader label: the points name, the balance, then the refresh action
channel-points-menu-balance-refresh = { $name }: { $balance }. Aktualisieren
channel-points-menu-balance-unknown = unbekannt
channel-points-menu-find = Belohnung suchen
channel-points-menu-loading = Belohnungen werden geladen
channel-points-menu-no-match = Keine Belohnungen passen zu „{ $query }“
channel-points-menu-asks-message = Fragt nach einer Nachricht
channel-points-menu-back = Zurück zu den Belohnungen
channel-points-menu-rewards = Belohnungen
channel-points-menu-answer-placeholder = Gib deine Antwort ein ...
channel-points-menu-message-placeholder = Gib deine Nachricht ein ...
channel-points-menu-irreversible = Kann nicht rückgängig gemacht werden
channel-points-menu-unlocked = 🎉 Du hast ein Emote freigeschaltet! 🎉
channel-points-menu-tap-dismiss = Zum Schließen tippen
channel-points-menu-select-emote = Emote auswählen
channel-points-menu-choose-modification = Änderung wählen
channel-points-menu-loading-emotes = Emotes werden geladen ...
channel-points-menu-no-emotes-modify = Keine Emotes zum Ändern verfügbar
channel-points-menu-mod-default-desc = Geändertes Emote
channel-points-menu-selected = Ausgewählt: { $name }
channel-points-menu-unknown = Unbekannt
channel-points-menu-click-emote = Klicke auf ein Emote, um es auszuwählen
channel-points-menu-effect = Effekt: { $name }
channel-points-menu-choose-effect = Wähle einen Änderungseffekt
channel-points-menu-unlocking = Wird freigeschaltet ...
channel-points-menu-choose-emote = Emote wählen
channel-points-menu-no-emotes-unlock = Keine Emotes zum Freischalten verfügbar
channel-points-menu-unlock = Freischalten
chat-clients-gallery-blurb-chatterino = Entwickler, Mitwirkende und Unterstützer des Chatterino-Desktop-Clients.
chat-clients-gallery-blurb-homies = Der Chatterino-Homies-Fork: seine Entwickler, Gründer und Unterstützer.
chat-clients-gallery-blurb-moltorino = Unterstützer-Stufen aus dem Moltorino-Fork von Chatterino.
chat-clients-gallery-blurb-limerino = Eine native Twitch-Chat-App für das iPhone.
chat-clients-gallery-blurb-jilchat = Eine Twitch-Chat-App für das iPhone und ein Chatterino-Fork.
chat-clients-gallery-blurb-bchat = Admins und Unterstützer des bChat-Stream-Chat-Overlays.
chat-clients-gallery-blurb-ffz = Entwickler-, Unterstützer- und Bot-Abzeichen von FrankerFaceZ.
chat-clients-gallery-blurb-dankchat = Abzeichen aus dem DankChat-Android-Client.
chat-clients-gallery-blurb-chatsen = Patreon-Stufen aus dem mobilen Chatsen-Client.
chat-clients-gallery-blurb-chatty = Unterstützer-Farben von Chatty sowie die FrankerFaceZ-Abzeichen, die es mitliefert.
chat-clients-gallery-blurb-badgehq = Unterstützer-, Saison- und Community-Abzeichen von BadgeHQ. Der öffentliche Feed listet die Abzeichen auf, die du gerade ausgerüstet hast.
chat-clients-gallery-blurb-chatlee = Unterstützer- und Event-Abzeichen aus dem Chatlee-Client. Der öffentliche Feed listet das Abzeichen auf, das du gerade ausgerüstet hast.
chat-clients-gallery-yours = Deins
chat-clients-gallery-badge-count =
    { $count ->
        [one] { $count } Abzeichen
       *[other] { $count } Abzeichen
    }
# How many of this client's badges the signed-in person owns
chat-clients-gallery-owned-count = { $count } in deinem Besitz
chat-clients-gallery-open = { $name } öffnen
chat-clients-gallery-loading = Abzeichen der Chat-Clients werden geladen ...
chat-clients-gallery-no-match = Keine Chat-Client-Abzeichen passen zu „{ $query }“
chat-clients-gallery-none = Keine Chat-Client-Abzeichen gefunden
chat-clients-gallery-intro = Abzeichen, die andere Chat-Clients an ihre Entwickler und Unterstützer vergeben. Wenn ein Inhaber chattet, erscheint das Abzeichen in StreamNook neben seinem Namen.

# Settings: account identity, backup, cache, highlights, chat profiles
account-identity-editor-connected = 7TV für dieses Konto verbunden
account-identity-editor-login-failed = 7TV-Anmeldung konnte nicht geöffnet werden
account-identity-editor-disconnected = 7TV getrennt
account-identity-editor-disconnect-failed = 7TV konnte nicht getrennt werden
account-identity-editor-paint-failed = Paint konnte nicht geändert werden
account-identity-editor-badge-failed = Abzeichen konnte nicht geändert werden
account-identity-editor-badges-save-failed = Abzeichen konnten nicht gespeichert werden
account-identity-editor-editing = Identität bearbeiten · @{ $login }
account-identity-editor-connect-intro = Verbinde das 7TV dieses Kontos, um sein Paint und sein Abzeichen zu verwalten. Es öffnet sich ein separates Anmeldefenster. Melde dich dort bei Twitch als <name>@{ $login }</name> an; dein Hauptkonto bleibt unberührt.
account-identity-editor-waiting = Warte auf Anmeldung…
account-identity-editor-connect = 7TV verbinden
# A 7TV name paint (the colored or animated fill on a username)
account-identity-editor-paint = Paint
account-identity-editor-no-paints = Dieses Konto besitzt keine Paints.
account-identity-editor-badge = Abzeichen
account-identity-editor-no-badges = Dieses Konto besitzt keine Abzeichen.
account-identity-editor-other-badges = Weitere Abzeichen
account-identity-editor-other-badges-hint = Wähle aus, welche neben dem Namen dieses Kontos im Chat für andere StreamNook-Nutzer erscheinen.
automations-settings-people-a-day = Personen pro Tag
backup-settings-open-failed = Der Einstellungsordner konnte nicht geöffnet werden.
backup-settings-export-title = StreamNook-Einstellungen exportieren
backup-settings-file-filter = StreamNook-Einstellungen
backup-settings-exported = Einstellungen exportiert.
backup-settings-export-failed = Export fehlgeschlagen: { $error }
backup-settings-import-title = StreamNook-Einstellungen importieren
backup-settings-imported = Einstellungen importiert. Wird neu geladen …
backup-settings-import-failed = Import fehlgeschlagen: { $error }
backup-settings-open-folder = Ordner öffnen
backup-settings-export = Exportieren
backup-settings-import = Importieren
backup-settings-resolving = Speicherort wird ermittelt …
badge-highlights-settings-broadcaster = Broadcaster
badge-highlights-settings-moderator = Moderator
badge-highlights-settings-any-subscriber = Beliebiger Abonnent
badge-highlights-settings-twitch-staff = Twitch-Mitarbeiter
badge-highlights-settings-twitch-admin = Twitch-Admin
badge-highlights-settings-partner = Partner
badge-highlights-settings-empty = Noch keine Abzeichen-Hervorhebungen.
badge-highlights-settings-add-custom-first = Eigenes Abzeichen hinzufügen
badge-highlights-settings-disable = Abzeichen-Hervorhebung deaktivieren
badge-highlights-settings-enable = Abzeichen-Hervorhebung aktivieren
badge-highlights-settings-key-placeholder = moderator/1 oder subscriber/*
badge-highlights-settings-color = Hervorhebungsfarbe
badge-highlights-settings-delete = Abzeichen-Hervorhebung löschen
badge-highlights-settings-keep-tinted = Dauerhaft getönt
badge-highlights-settings-add-custom = Eigenes Abzeichen hinzufügen
built-in-highlights-settings-color = Hervorhebungsfarbe
settings-opt-full-fill = Volle Füllung
cache-settings-refresh-after =
    Aktualisieren nach: { $count ->
        [one] { $count } Tag
       *[other] { $count } Tagen
    }
cache-settings-empty = leer
cache-settings-stats-failed = Cache-Statistiken konnten nicht abgerufen werden: { $error }
cache-settings-view-info = Cache-Infos anzeigen
cache-settings-open-failed = Cache-Ordner konnte nicht geöffnet werden: { $error }
cache-settings-open-folder = Ordner öffnen
cache-settings-cleared = Cache erfolgreich geleert!
cache-settings-clear-failed = Cache konnte nicht geleert werden: { $error }
cache-settings-clear = Cache leeren
cache-settings-currently-cached = Aktuell im Cache: <info>{ $info }</info>
channel-picker-choose = Kanal auswählen
channel-picker-search = Kanäle suchen
chat-burst-settings-speed-desc = Eine Zeile alle { $delay }. Füge einem Befehl --delay <ms> hinzu, um den Wert für einen Durchlauf zu ändern.
chat-burst-settings-ms-between = Millisekunden zwischen den Zeilen
settings-section-chat-profiles = Chat-Profile
settings-section-chat-profiles-desc = Gespeicherte Chat-Darstellungen und -Filter, zwischen denen du wechseln kannst. Deine normalen Chat-Einstellungen bleiben unverändert.
settings-row-chat-profiles = Chat-Profile
settings-row-chat-profiles-desc = Wähle eins zum Verwenden oder bearbeite eins. Alles, was du offen lässt, folgt deinen normalen Chat-Einstellungen.
settings-row-auto-switch-when-broadcasting = Beim Streamen automatisch wechseln
settings-row-auto-switch-when-broadcasting-desc = Wechselt von selbst zu einem Chat-Profil, solange OBS, Streamlabs oder Prism Live Studio läuft, auch bei ausgeschaltetem Streamer-Modus.
chat-profiles-settings-same-as-normal = Wie normal
chat-profiles-settings-mods-only = Nur Mods
chat-profiles-settings-subs-only = Nur Subs
chat-profiles-settings-ascii-only = Nur ASCII
chat-profiles-settings-saved-filter = Gespeichert: { $name }
chat-profiles-settings-default-hint = Deine normalen Chat-Einstellungen, unverändert
chat-profiles-settings-new = Neues Profil
chat-profiles-settings-builtin = Integriert
chat-profiles-settings-active-auto = Aktiv (Auto)
chat-profiles-settings-active = Aktiv
chat-profiles-settings-done-editing = Bearbeiten beenden
chat-profiles-settings-edit-profile = Profil bearbeiten
chat-profiles-settings-edit-named = { $name } bearbeiten
chat-profiles-settings-duplicate-profile = Profil duplizieren
chat-profiles-settings-duplicate-named = { $name } duplizieren
chat-profiles-settings-reset-to-defaults = Auf Standard zurücksetzen
chat-profiles-settings-reset-named = { $name } auf Standard zurücksetzen
chat-profiles-settings-delete-profile = Profil löschen
chat-profiles-settings-delete-named = { $name } löschen
chat-profiles-settings-name = Name
chat-profiles-settings-icon-accent = Symbol & Akzent
chat-profiles-settings-icon-named = Symbol { $icon }
chat-profiles-settings-default-accent = Standard-Akzentfarbe
chat-profiles-settings-accent-named = Akzent { $color }
chat-profiles-settings-text-size-aria = Textgröße des Profils
chat-profiles-settings-spacing-aria = Nachrichtenabstand des Profils
# Follow the normal chat setting instead of this profile's own value
chat-profiles-settings-inherit = Übernehmen
chat-profiles-settings-inherit-px = Übernehmen ({ $px } px)
chat-profiles-settings-field-hype-train-bar = Hype-Train-Leiste
chat-profiles-settings-field-mod-notices = Mod-Aktionshinweise
chat-profiles-settings-field-mod-line-buttons = Mod-Zeilenbuttons
chat-profiles-settings-field-mute-highlight-sounds = Hervorhebungstöne stummschalten
chat-profiles-settings-conflict-both = „Bots ausblenden“ und „Befehle ausblenden“ sind für jeden Chat unter „Ausgeblendete Nachrichten“ aktiviert, daher bleiben diese Nachrichten auch hier ausgeblendet.
chat-profiles-settings-conflict-bots = „Bots ausblenden“ ist für jeden Chat unter „Ausgeblendete Nachrichten“ aktiviert, daher bleiben diese Nachrichten auch hier ausgeblendet.
chat-profiles-settings-conflict-commands = „Befehle ausblenden“ ist für jeden Chat unter „Ausgeblendete Nachrichten“ aktiviert, daher bleiben diese Nachrichten auch hier ausgeblendet.
chat-profiles-settings-repeated-messages = Wiederholte Nachrichten
chat-profiles-settings-repeated-messages-aria = Wiederholte Nachrichten des Profils
# Group repeated messages into one line
chat-profiles-settings-collapse = Zusammenfassen
chat-profiles-settings-deleted-messages-aria = Gelöschte Nachrichten des Profils
chat-profiles-settings-animated-emotes = Animierte Emotes
chat-profiles-settings-animated-emotes-aria = Animierte Emotes des Profils
chat-profiles-settings-highlight-display = Hervorhebungsanzeige
chat-profiles-settings-highlight-display-aria = Hervorhebungsanzeige des Profils
chat-profiles-settings-emote-words-aria = Emote-Wörter des Profils
chat-profiles-settings-filter-preset = Filtervorlage
chat-profiles-settings-filter-preset-aria = Filtervorlage des Profils

# Core services: badge standing words, evolution, image uploads, membership, profile visibility, 7TV, updates
atmospheres-unlock-accolade = Freigeschaltet mit der Auszeichnung „{ $name }“
atmospheres-unlock-hidden = Verborgene Herausforderung
atmospheres-unlock-subscriber = Abonnenten-Belohnung
channel-lookup-failed = Der { $platform }-Kanal konnte nicht gefunden werden. Bitte versuche es erneut.
emote-credit-fallback-provider = Emote
emote-service-members-only = Nur für Mitglieder
evolution-auto-swap-label = Automatischer Wechsel
evolution-auto-swap-detail = Sobald die Minuten von heute erreicht sind, ist das nächste Pokémon dran. Das Pokémon, das du auswählst, startet jeden Tag.
evolution-save-failed = Das konnte nicht gespeichert werden. Versuche es gleich noch einmal.
evolution-closed-toast = Entwicklung bis zum nächsten Pokémon-Event ausgeblendet
evolution-all-evolved = Alles entwickelt
evolution-needs = Benötigt { $name }
evolution-done-today = Für heute erledigt
evolution-evolving = Entwickelt sich
evolution-from = Von { $name }
evolution-days-to-evolve =
    { $count ->
        [one] { $count } Tag bis zur Entwicklung
       *[other] { $count } Tage bis zur Entwicklung
    }
image-upload-service-filter-name = Bilder
image-upload-service-file-unreadable = Diese Datei konnte nicht geöffnet werden.
image-upload-service-consent-body = Bilder, die du hochlädst, gehen an { $host }, und jeder mit dem Link kann sie sehen.
image-upload-service-consent-title = Bilder an diesen Host senden?
image-upload-service-consent-ok = Hochladen
image-upload-service-failed = Der Bild-Upload ist fehlgeschlagen.
image-upload-service-resend-failed = Das erneute Senden ist fehlgeschlagen.
image-upload-service-delete-failed = Das Löschen ist fehlgeschlagen.
image-upload-service-uploading = Bild wird zu { $host } hochgeladen…
membership-status-label-gifted = Geschenkt
membership-status-label-past-due = Überfällig
membership-status-label-ending = Endet
membership-status-label-paid = Bezahlt
membership-status-label-boost = Boost
membership-status-gifted-ends = Geschenkte Mitgliedschaft · endet am { $date }
membership-status-boost-runs-until = Dein Gratismonat fürs Boosten läuft bis { $date }, danach beginnen deine geschenkten Monate.
membership-status-boost-runs-first = Dein Gratismonat fürs Boosten läuft zuerst, danach beginnen deine geschenkten Monate.
membership-status-gifted-permanent = Geschenkte Mitgliedschaft · unbefristet
membership-status-gifted-starts-ends = Geschenkte Mitgliedschaft · beginnt am { $start }, endet am { $end }
membership-status-billing-paused-resumes = Deine Abrechnung ist pausiert und setzt am { $date } von selbst wieder ein.
membership-status-billing-paused = Deine Abrechnung ist für die Dauer des Geschenks pausiert.
membership-status-billing-paypal = Deine PayPal-Abrechnung läuft wie gewohnt weiter.
membership-status-billing-card = Deine Kartenabrechnung läuft wie gewohnt weiter.
membership-status-billing-cancel = Deine bezahlte Mitgliedschaft ist zur Kündigung vorgemerkt, es wird also nichts mehr abgebucht.
membership-status-billing-none-permanent = Keine Abrechnung eingerichtet, es wird nie etwas abgebucht.
membership-status-billing-none-ends = Keine Abrechnung eingerichtet, die Mitgliedschaft läuft dann einfach aus.
membership-status-paid-past-due = Bezahlte Mitgliedschaft · letzte Zahlung nicht durchgegangen
membership-status-paid-past-due-detail = Aktualisiere deine Zahlungsmethode, um sie zu behalten.
membership-status-paid-ends = Bezahlte Mitgliedschaft · endet am { $date }
membership-status-paid-ending = Bezahlte Mitgliedschaft · läuft aus
membership-status-paid-ending-detail = Es wird nichts mehr abgebucht.
membership-status-paid-renews = Bezahlte Mitgliedschaft · verlängert sich am { $date }
membership-status-paid = Bezahlte Mitgliedschaft
membership-status-boost-ends = Gratismonat fürs Boosten · endet am { $date }
membership-status-boost = Gratismonat fürs Boosten
membership-status-boost-detail = Danke fürs Boosten des StreamNook-Discords. Es wird nichts berechnet, und das Uplift-Abzeichen gehört dir für immer.
profile-visibility-hours-watched = Geschaute Stunden
profile-visibility-roast-line = Der Spruch zu deinen Stunden
profile-visibility-twitch = Twitch
profile-visibility-twitch-age = Alter des Twitch-Kontos
profile-visibility-followers = Follower
profile-visibility-account-type = Kontotyp
profile-visibility-lifetime = Gesamt
profile-visibility-messages-sent = Gesendete Nachrichten
profile-visibility-streams-watched = Geschaute Streams
profile-visibility-top-channels = Top-Kanäle
profile-visibility-subs-gifted = Verschenkte Abos
profile-visibility-cosmetics-count = Anzahl Kosmetik
profile-visibility-member-rank = Mitgliedsrang
profile-visibility-top-emotes = Top-Emotes
profile-visibility-accolades = Auszeichnungen
profile-visibility-profile-views = Profilaufrufe
profile-visibility-collection = Sammlung
profile-visibility-joined = Seit wann du bei StreamNook bist
profile-visibility-relics = Relikte
profile-visibility-badge-collection = Abzeichen-Sammlung
profile-visibility-paints = 7TV-Paints
profile-visibility-how-you-watch = So schaust du
profile-visibility-watch-platforms = Stunden pro Plattform
profile-visibility-watch-rhythm = Dein Tag und Rhythmus
profile-visibility-watch-week = Deine Woche
profile-visibility-watch-streak = Längste Serie
seventv-editor-session-expired = Deine 7TV-Sitzung ist abgelaufen. Verbinde dein 7TV-Konto erneut.
seventv-editor-request-failed = Eine 7TV-Anfrage ist fehlgeschlagen.
seventv-editor-personal-emotes = Persönliche Emotes
seventv-event-switched-set-to = { $actor } hat das 7TV-Emote-Set auf { $set } gewechselt
seventv-event-switched-set = { $actor } hat das 7TV-Emote-Set gewechselt
seventv-event-renamed-emote = { $actor } hat das Emote { $old } in { $name } umbenannt
seventv-event-added-emote = { $actor } hat das Emote { $name } hinzugefügt
seventv-event-removed-emote = { $actor } hat das Emote { $name } entfernt
seventv-wear-later = { $name } braucht ein 7TV-Abo zum Tragen
seventv-wear-later-unnamed = Das braucht ein 7TV-Abo zum Tragen
stream-manager-read-failed = Der Kanal konnte nicht gelesen werden
supabase-service-equip-failed = Dieses Abzeichen konnte nicht angelegt werden.
update-status-timeout = Der Update-Server hat nicht rechtzeitig geantwortet. Prüfe deine Verbindung und versuche es erneut.
update-status-dns = streamnook.app konnte nicht aufgelöst werden. Meist liegt das an einem DNS- oder VPN-Filter in diesem Netzwerk.
update-status-unreachable = Der Update-Server war nicht erreichbar. Prüfe deine Verbindung, dein VPN oder deine Firewall.
update-status-server-error = Der Update-Server hat mit einem Fehler geantwortet. Das liegt an uns, versuche es gleich noch einmal.
update-status-unreadable = Die Update-Informationen konnten nicht gelesen werden. Das liegt an uns, versuche es gleich noch einmal.
update-status-unknown = Die Update-Prüfung ist aus unbekanntem Grund fehlgeschlagen.
reward-earn-watch = Schauen
reward-earn-watch-days = { $base } × { $days } T
reward-earn-subs =
    { $count ->
        [one] { $count } Abo
       *[other] { $count } Abos
    }
reward-earn-sub = Abo
reward-earn-ticket = Ticket
reward-earn-paid = Bezahlt
reward-earn-creator = Creator
reward-earn-in-person = Vor Ort
reward-earn-special = Spezial
reward-earn-minutes = { $count } Min.
reward-earn-hours = { $count } Std.
reward-earn-hint-watch-campaign = Während der Kampagne schauen
reward-earn-hint-watch = { $time } schauen
reward-earn-hint-watch-days = { $time } an { $days } verschiedenen Tagen schauen
reward-earn-hint-subscribe =
    { $count ->
        [one] { $count } Abo abschließen oder verschenken
       *[other] { $count } Abos abschließen oder verschenken
    }
reward-earn-hint-subscribe-one = Ein Abo abschließen oder verschenken
reward-earn-hint-ticket = Wird beim Ticketkauf vergeben
reward-earn-hint-purchase = Wird beim Kauf vergeben
reward-earn-hint-cheer = Mit Bits cheeren
reward-earn-hint-create = Etwas, das du als Creator machst
reward-earn-hint-attend = Vor Ort dabei sein
reward-earn-hint-other = Details ansehen
reward-strip-ending = endet
reward-strip-days-left = noch { $count } T
reward-strip-hours-left = noch { $count } Std.
reward-strip-ends-soon = endet bald
reward-strip-closes-in-days = in { $count } T
reward-strip-closes-in-hours = in { $count } Std.
reward-strip-closes-soon = bald
reward-strip-watch-minutes = { $minutes } Min.
reward-strip-watch-hours-minutes = { $hours } Std. { $minutes } Min.
reward-strip-watch-hours = { $hours } Std.
reward-strip-watch-days-hours = { $days } T { $hours } Std.
reward-strip-watch-days = { $days } T

# Root components: Home, Hype Train bar, live alerts, error panel, unlock note
emote-spotlight-login-failed = Die 7TV-Anmeldung konnte nicht geöffnet werden
entitlement-unlock-note-title = { $name } freigeschaltet
entitlement-unlock-note-body = Dein Abzeichen und deine Vorteile sind jetzt aktiv. Danke für deine Unterstützung von StreamNook.
# { $name } is the name of the panel that stopped, such as Home or Chat
error-boundary-title = { $name } reagiert nicht mehr
error-boundary-body = Meist hilft es, dieses Fenster neu zu laden. Der Rest der App läuft weiter.
# { $name } is the name of the panel to reload
error-boundary-reload = { $name } neu laden
live-alert-bell-on = Live-Benachrichtigungen für { $name } an
live-alert-bell-off = Live-Benachrichtigungen für { $name } aus
live-alert-bell-turn-off = Live-Benachrichtigungen für { $name } ausschalten
live-alert-bell-turn-on = Live-Benachrichtigungen für { $name } einschalten
live-alert-island-action-label = Live-Benachrichtigungen für { $name }
live-alert-island-action-turn-off = Benachrichtigungen für { $name } ausschalten
live-alert-island-action-turn-on = Benachrichtigungen für { $name } einschalten
live-alert-menu-row-title = Live-Benachrichtigungen
live-alert-menu-row-loading = Wird geladen
hype-train-banner-all-time-high = Allzeithoch
# The level number is drawn in place of the n tag
hype-train-banner-level = Stufe <n></n>
hype-train-banner-level-label = Stufe { $level }
# { $name } is the kind of train, such as Golden Kappa Train
hype-train-banner-named-level-label = { $name }, Stufe { $level }
# { $bits } is an already shortened count such as 1.2K; the sub count picks the plural
hype-train-banner-to-go-label =
    { $subs ->
        [one] Noch { $bits } Bits oder { $subs } Abo
       *[other] Noch { $bits } Bits oder { $subs } Abos
    }
hype-train-banner-to-go = noch offen
hype-train-banner-level-up-incoming = Level-up in Sicht
# { $time } is the time left, such as 2:35
hype-train-banner-time-left = Noch { $time }
hype-train-banner-level-up-lead = Stufe { $level }!
hype-train-banner-message-1 = HYYYYPE-TRAIN! 🚂
hype-train-banner-message-2 = TSCHUFF TSCHUFF! ALLES EINSTEIGEN! 🚂💨
hype-train-banner-message-3 = ALLE AN BORD DES HYPE TRAINS, LOS GEHT'S 🎉
hype-train-banner-message-4 = HEUTE ABEND GIBT'S GUTES ESSEN 🍽️🔥
hype-train-banner-message-5 = POGGERS IM CHAT 🐸
hype-train-banner-message-6 = DER ZUG HAT DEN BAHNHOF VERLASSEN UND STEHT IN FLAMMEN 🚂🔥
hype-train-banner-message-7 = LOS GEHT'S!!!!!!!!!!! 🔥
hype-train-banner-message-8 = DER CHAT GEHT GERADE AB 📈
hype-train-banner-message-9 = DAFÜR SIND WIR HIER 🙌
hype-train-banner-message-10 = DREH AUF BIS ANSCHLAG 🔊✨
hype-train-banner-message-11 = DER CHAT STRAHLT GERADE 🌟
hype-train-banner-message-12 = DIE VIBES SIND MAKELLOS 🤩✨
hype-train-banner-message-13 = DAS GRÖSSTE W DES ABENDS 🏆
hype-train-banner-message-14 = ALLE SIND WIEDER DA 🙌🔥
hype-train-banner-message-15 = DAS IST BESTLEISTUNG 📈💯
hype-train-banner-message-16 = CHAT, IHR SEID UNGLAUBLICH 💖
hype-train-banner-message-17 = MAXIMALE HYPE ERREICHT 🚀
hype-train-banner-message-18 = WIR SIND VOLL IM FLOW 🔒🔥
hype-train-banner-message-19 = BESTE ZEITLINIE BESTÄTIGT ✨
hype-train-banner-message-20 = DER CHAT IST HEUTE UNAUFHALTSAM 💪
hype-train-banner-message-21 = SO SEHEN TRÄUME AUS 🌈
hype-train-banner-message-22 = VOLLE KRAFT VORAUS! 🚂💨
hype-train-banner-message-23 = NÄCHSTER HALT: STRATOSPHÄRE 🚂🌌
hype-train-banner-message-24 = DIESER ZUG HAT KEINE BREMSEN 🚂⚡
hype-train-banner-message-25 = DER MOTOR LÄUFT IM ROTEN BEREICH UND WIR LIEBEN ES 🚂🔥
hype-train-banner-message-26 = ANSCHNALLEN, ES GEHT HOCH HINAUS 🚂📈
hype-train-banner-message-27 = DER ZUGFÜHRER SAGT: NOCH EIN LEVEL 🚂🎩
hype-train-banner-message-28 = MIT DIESEM ZUG BIS ZUM MOND 🚂🌙
hype-train-banner-message-29 = ALLE AN BORD DES STREAMNOOK HYPE TRAINS! 🎉
hype-train-banner-message-30 = STREAMNOOK-FAM, LOS GEHT'S 🔥
hype-train-banner-message-31 = POGGERS IM NOOK 🐸🏠
hype-train-banner-message-32 = DER ZUG HAT DEN BAHNHOF VERLASSEN UND STREAMNOOK FÄHRT 🚂🌪️
hype-train-banner-message-33 = DER CHAT GEHT IN STREAMNOOK GERADE AB 📈
hype-train-banner-message-34 = DIE STREAMNOOK-ENERGIE IST UNERREICHT 🙌
hype-train-banner-message-35 = DER GEMÜTLICHSTE HYPE IM NOOK HEUTE ABEND 🛋️🚂
hype-train-banner-message-36 = DER NOOK STRAHLT ✨🏠
hype-train-banner-message-37 = NIEMAND MACHT ES WIE DER NOOK 💯
hype-train-banner-message-38 = STREAMNOOK-FAM WIE IMMER GANZ OBEN 🏆
hype-train-banner-message-39 = DIESER NOOK-MOMENT IST LEGENDÄR 🌟🚂
hype-train-banner-message-40 = WILLKOMMEN AUF DEM BESTEN PLATZ IM NOOK 🛋️🔥
home-add-to-multinook = Zu MultiNook hinzufügen
# { $query } is what the person typed into search
home-tags-matching = Tags passend zu „{ $query }“
# { $scope } is the tab the search was started from: Following, Categories or Discover
home-recent-searches = Zuletzt · { $scope }
# Label on a recent search: what kind of thing it was
home-search-kind-category = Kategorie
home-search-kind-tag = Tag
home-search-kind-channel = Kanal
home-remove-recent = { $query } entfernen
home-automation-stop-failed = Die automatischen Drops konnten nicht gestoppt werden
# { $game } is the game the drops belong to
home-automation-started = Automatische Drops für { $game } gestartet
home-automation-start-failed = Die automatischen Drops konnten nicht gestartet werden
home-queued-in-multinook = In MultiNook eingereiht
home-recall-from-multinook = Aus MultiNook zurückholen
# Small uppercase chip on a card
home-drops-chip = DROPS
# Small uppercase chip on the category page
home-drops-enabled = DROPS AKTIV
# { $provider } is a platform name such as Kick or YouTube
home-unfollow-press-again = Noch einmal drücken, um { $provider } zu entfolgen
home-unfollow-on = Auf { $provider } entfolgen
home-follow-on = Auf { $provider } folgen
home-favorite-remove = Aus Favoriten entfernen
home-favorite-add = Zu Favoriten hinzufügen
home-favorite-remove-named = { $name } aus Favoriten entfernen
home-favorite-add-named = { $name } zu Favoriten hinzufügen
# { $name } is the game the drops belong to
home-automation-stop-tip = Klicken, um die Automatisierung für { $name } zu stoppen
home-automation-start-tip = Automatisierung für { $name } starten
home-automation = Automatisierung
home-collect-drops = Drops sammeln
# { $name } is the person who made the clip
home-clipped-by = Clip von { $name }
home-search-channels = Kanäle suchen
home-nook-return-to-streams = Zurück zu den Streams
home-nook-enjoy-the-scene = Die Szene genießen
home-close-search = Suche schließen
home-category-missing = Es gibt keine Twitch-Kategorie mit dieser ID.
home-category-load-failed = Diese Kategorie konnte nicht geladen werden
home-category-loading = Kategorie wird geladen
# { $name } is the category name
home-favorite-category-aria = { $name } zu Favoriten
home-link-copied = Link kopiert!
home-copy-category-link = Link zu dieser Kategorie kopieren
home-share-category = Kategorie teilen
# { $shown } is a shortened count such as 1.2K; { $count } picks the plural
home-followers =
    { $count ->
        [one] { $shown } Follower
       *[other] { $shown } Follower
    }
home-read-more = Mehr lesen
home-show-less = Weniger anzeigen
home-no-description = Keine Beschreibung verfügbar
# { $shown } is a shortened count such as 1.2K; { $count } picks the plural
home-viewers-shown =
    { $count ->
        [one] { $shown } Zuschauer
       *[other] { $shown } Zuschauer
    }
home-all-categories = ← Alle Kategorien
home-favorites = Favoriten
home-loading-categories = Kategorien werden geladen…
home-categories-empty-title = Keine Kategorien gefunden
home-categories-empty-body = Kategorien konnten nicht geladen werden.
home-other-platforms = Auf anderen Plattformen
home-no-more-categories = Keine weiteren Kategorien
home-category-tab-live = Live
home-category-tab-clips = Clips
home-category-tab-videos = Videos
home-search-clips-placeholder = Clips suchen…
home-search-videos-placeholder = Videos suchen…
home-period-24h = Letzte 24 Stunden
home-period-7d = Letzte 7 Tage
home-period-30d = Letzte 30 Tage
home-period-all = Gesamte Zeit
home-sort-recent = Neueste
home-sort-trending = Im Trend
home-sort-most-viewed = Meistgesehen
home-loading-streams = Streams werden geladen…
home-no-live-streams = Keine Live-Streams
home-no-more-tag-streams = Keine weiteren Streams mit diesen Tags
home-no-more-category-streams = Keine weiteren Streams in dieser Kategorie
home-loading-clips = Clips werden geladen…
home-clips-empty-title = Keine Clips gefunden
home-no-results = Keine Ergebnisse
# { $query } is what the person typed into search
home-clips-no-match = Keine Clips passen zu deiner Suche „{ $query }“.
home-end-of-clips = Ende der Clips
home-loading-videos = Videos werden geladen…
home-videos-empty-title = Keine Videos gefunden
# { $query } is what the person typed into search
home-videos-no-match = Keine Videos passen zu deiner Suche „{ $query }“.
home-end-of-videos = Ende der Videos
home-searching = Suche läuft…
home-sign-in-again = Erneut anmelden
home-not-logged-in = Nicht angemeldet
home-login-to-see-follows = Melde dich an, um deine gefolgten Streams zu sehen.
home-logging-in = Anmeldung läuft…
home-sign-in-with-twitch = Mit Twitch anmelden
home-not-connected = Nicht verbunden
home-connect-account-body = Verbinde dein { $provider }-Konto, um die Kanäle zu sehen, denen du folgst.
home-load-streams-failed-title = Streams konnten nicht geladen werden
home-no-provider-channels-title = Noch keine { $provider }-Kanäle
home-no-streams = Keine Streams
home-provider-unreachable = { $provider } ist gerade nicht erreichbar.
home-connect-in-settings = Verbinde dein { $provider }-Konto in den Einstellungen, um die Kanäle zu sehen, denen du folgst.
home-tiktok-sign-in = Melde dich an, um die TikTok-Creator zu sehen, denen du folgst.
home-follow-creators-hint = Folge { $provider }-Creatorn, die du unter Entdecken findest, und sie erscheinen hier.
home-none-live-provider = Keiner der { $provider }-Kanäle, denen du folgst, ist live.
home-nothing-live-provider = Gerade nichts live auf { $provider }.
home-none-followed-live = Keiner deiner gefolgten Kanäle ist live.
home-load-streams-failed-body = Streams konnten nicht geladen werden.
# { $query } is what the person typed into search
home-no-categories-for = Keine Kategorien für „{ $query }“ gefunden.
# { $query } is what the person typed into search
home-no-channels-for = Keine Kanäle für „{ $query }“ gefunden.
home-or-follow-discover = Oder folge Creatorn, die du unter Entdecken findest
home-browse-tiktok = TikTok durchstöbern
home-browse-provider = { $provider } durchstöbern
home-connect-to-follow = Verbinde { $provider }, um Kanälen zu folgen und zu chatten
home-login-better-experience = Melde dich an für ein besseres Erlebnis
home-no-more-streams = Keine weiteren Streams

# Root components: loading screen, offline room, platform pickers, player stats, resub banner, shared viewers, sidebar
marketplace-overlay-title = Marktplatz
mention-autocomplete-header = Nutzer erwähnen
media-card-kind-clip = Clip
media-card-kind-vod = VOD
media-card-kind-highlight = Highlight
media-card-kind-upload = Upload
nav-flipper-back-following = Zurück zu Gefolgt
nav-flipper-back-discover = Zurück zu Entdecken
nav-flipper-back-categories = Zurück zu Kategorien
nav-flipper-back-to-name = Zurück zu { $name }
nav-flipper-back-category = Zurück zur Kategorie
nav-flipper-back-search = Zurück zur Suche
nav-flipper-keep-browsing = Weiter stöbern
nav-flipper-back-browse = Zurück zum Stöbern
nav-flipper-back-tagged = Zurück zu Streams mit Tag
nav-flipper-return-stream = Zurück zum Stream
# A channel that is live (a solid red dot beside the word)
offline-card-live = Live
offline-card-starting = Stream wird gestartet
offline-card-watch-live = Live ansehen
# { $when } is a phrase such as "3h ago" or "last time"
offline-card-resume-category = Den { $category }-Stream fortsetzen ({ $when })
offline-card-resume = Den Stream fortsetzen ({ $when })
offline-card-watch-category = Den { $category }-Stream ansehen ({ $when })
offline-card-watch = Den Stream ansehen ({ $when })
offline-card-last-time = letztes Mal
# { $time } is a position in a video such as "1:02:03"
offline-card-resume-at = bei { $time }
offline-card-videos-clips = Videos und Clips
offline-card-videos = Videos
# { $when } is a time such as "Today at 8:00 PM"
offline-card-next-stream = Nächster Stream <when>{ $when }</when>
offline-card-starts-here = Der Stream startet hier, sobald der Kanal live geht.
offline-card-waiting-tip = Gerade im Chat und wartet mit dir
# { $shown } is a short count such as "1.2K"
offline-card-waiting = { $shown } warten
offline-room-this-channel = Dieser Kanal
offline-live-pill-live-now = { $name } ist jetzt live
penrose-march-loading = Wird geladen
penrose-logo-about-tip = Über StreamNook
platform-account-chip-connect = { $platform } verbinden
platform-login-button-connecting = Verbindung wird hergestellt…
platform-login-button-login-with = Mit { $platform } anmelden
# { $name } is a platform, { $status } says how many followed channels are live or that it is not connected
platform-switcher-aria = Plattform: { $name }, { $status }
platform-switcher-menu = Plattform
platform-stack-picker-on = Aktive Plattformen: { $names }
platform-stack-picker-group = Plattformen für Suche und Vorschläge
player-stats-overlay-title = Stream-Statistik
player-stats-overlay-close = Statistik schließen
player-stats-overlay-behind-live = Hinter Live
player-stats-overlay-speed = Tempo
player-stats-overlay-source-low-latency = Geringe Latenz der Quelle
player-stats-overlay-streamer-on = An (Streamer)
player-stats-overlay-streamer-off = Aus (Streamer)
player-stats-overlay-resolution = Auflösung
player-stats-overlay-dropped = Verworfen
player-stats-overlay-video-bitrate = Video-Bitrate
player-stats-overlay-bandwidth = Bandbreite
player-stats-overlay-buffer = Puffer
player-stats-overlay-source = Quelle
player-stats-overlay-go-live = Zu Live springen
player-volume-osd-muted = Stumm
prediction-overlay-your-points = Deine Punkte: { $balance }
resub-notification-banner-failed = Hat nicht geklappt. Versuch es erneut.
resub-notification-banner-from = von { $name }
resub-notification-banner-months =
    { $count ->
        [one] { $count } Monat
       *[other] { $count } Monate
    }
resub-notification-banner-gift-shared = Dein Geschenk-Abo wurde geteilt
resub-notification-banner-resub-shared = Dein Resub wurde geteilt
resub-notification-banner-sharing-gift = Dein Geschenk-Abo wird geteilt
resub-notification-banner-sharing-resub = Dein Resub wird geteilt
resub-notification-banner-next-with-streak = Nächste Nachricht, mit der { $count }-Monats-Serie
resub-notification-banner-next-message = Wird mit deiner nächsten Nachricht gesendet
resub-notification-banner-cancel = Teilen abbrechen
resub-notification-banner-gift-sub = Geschenk-Abo
resub-notification-banner-resub = Resub
resub-notification-banner-include-streak = Die { $count }-Monats-Serie einbeziehen
resub-notification-banner-dismiss = Resub ausblenden
search-profile-modal-unfollowed = Du folgst { $name } nicht mehr
search-profile-modal-followed = Du folgst jetzt { $name }
search-profile-modal-unfollow-failed = { $name } konnte nicht entfolgt werden. Versuch es erneut.
search-profile-modal-follow-failed = { $name } konnte nicht gefolgt werden. Versuch es erneut.
search-profile-modal-live = LIVE
# { $game } is the category being streamed, { $shown } the formatted viewer count
search-profile-modal-playing =
    Spielt { $game } • { $count ->
        [one] { $shown } Zuschauer
       *[other] { $shown } Zuschauer
    }
search-profile-modal-checking = Wird geprüft...
search-profile-modal-unfollow-confirm = Entfolgen?
search-profile-modal-unfollow = Entfolgen
search-profile-modal-follow = Folgen
search-profile-modal-open-chat = Chat öffnen
search-profile-modal-tab-about = Info
search-profile-modal-tab-clips = Clips
search-profile-modal-tab-videos = Videos
send-as-picker-sending-as = Senden als @{ $login }
send-as-picker-choose = Konto zum Senden auswählen
send-as-picker-header = Nachrichten senden als
# Short tag after the name of the main (primary) linked account
send-as-picker-main = Haupt
settings-dialog-sections = Einstellungsbereiche
shared-viewers-together = Zusammen
shared-viewers-shared-chat = Geteilter Chat
shared-viewers-panel-together = Streamen zusammen
shared-viewers-panel-sharing = Teilen den Chat
# Label on the channel that leads a Stream Together group
shared-viewers-host = Host
shared-viewers-watching = Du schaust zu
shared-viewers-in-multinook = In MultiNook
shared-viewers-watch-member = { $name } ansehen
# { $count } is the number of channels in the group; two reads "both"
shared-viewers-watch-group =
    { $count ->
        [2] Beide in MultiNook ansehen
       *[other] Alle { $count } in MultiNook ansehen
    }
shared-viewers-open-multinook = MultiNook öffnen
shared-viewers-add-group =
    { $count ->
        [2] Beide zum Raster hinzufügen
       *[other] Alle { $count } zum Raster hinzufügen
    }
shared-viewers-add-more = { $missing } weitere zum Raster hinzufügen
shared-viewers-replace-aria =
    { $count ->
        [2] MultiNook-Raster durch beide Streams ersetzen
       *[other] MultiNook-Raster durch alle { $count } Streams ersetzen
    }
shared-viewers-replace-grid = Raster ersetzen
shared-viewers-combined =
    { $count ->
        [one] { $shown } Zuschauer insgesamt
       *[other] { $shown } Zuschauer insgesamt
    }
shared-viewers-one-chat = Ein Chat für { $count } Kanäle
sidebar-subscribed = Abonniert
sidebar-drops-enabled = Drops aktiv
sidebar-remove-favorite = Aus Favoriten entfernen
sidebar-add-favorite = Zu Favoriten hinzufügen
sidebar-drag-resize = Ziehen, um die Seitenleiste anzupassen
sidebar-streams = Streams
sidebar-collapse = Seitenleiste einklappen
sidebar-expand = Seitenleiste ausklappen
sidebar-hide-tip = Seitenleiste ausblenden (Rand berühren zum Öffnen)
sidebar-hide = Seitenleiste ausblenden
sidebar-pin = Seitenleiste angeheftet lassen
sidebar-sign-in-again = Melde dich erneut an, um gefolgte Streams zu sehen
sidebar-log-in = Melde dich an, um gefolgte Streams zu sehen
sidebar-connect-platform = Verbinde { $platform }, um gefolgte Streams zu sehen
loading-widget-loading-stream = Stream wird geladen...
loading-widget-twitch-yours = Twitch, ganz nach deinem Geschmack
loading-widget-nine-cubes = Neun Würfel, ein unmögliches Dreieck
loading-widget-bending-penrose = Das Penrose-Dreieck wird zurechtgebogen
loading-widget-triangle-impossible = Das Dreieck bleibt unmöglich
loading-widget-counting-cubes = Neun Würfel werden gezählt, zweimal
loading-widget-assembling = Etwas zusammengebaut, das es nicht geben dürfte
loading-widget-your-client = Dein Client, deine Regeln
loading-widget-emote-providers = Alle Emote-Anbieter, ein Chat
loading-widget-emote-trio = 7TV, BTTV und FFZ, alle eingeladen
loading-widget-paints-badges = Paints an, Abzeichen hoch
loading-widget-one-window = Chat, Drops und Clips in einem Fenster
loading-widget-tuned = Abgestimmt darauf, wie du wirklich schaust
loading-widget-built-by = Gebaut von jemandem, der zu viel Twitch schaut
loading-widget-second-monitor = Gemacht für den zweiten Monitor
loading-widget-streamer-live = Irgendwo ist gerade ein Streamer live gegangen
loading-widget-clip-this = Jemand will das gleich clippen
loading-widget-raid = Raid im Anmarsch
loading-widget-chat-typing = Der Chat tippt schon
loading-widget-first-sub = Jemand hat gerade sein erstes Abo bekommen
loading-widget-hype-train = Der Hype Train fährt gleich ab
loading-widget-first-message = Erste Nachricht im Chat, im Anflug
loading-widget-vod-remember = Das VOD wird sich daran erinnern
loading-widget-clip-ship = Clippen und raus damit
loading-widget-live-best = Live ist der beste Teil
loading-widget-second-screen = Der Chat ist der zweite Bildschirm
loading-widget-lurkers = Lurker, wir sehen euch
loading-widget-lurker-counts = Ein Lurker zählt trotzdem als Zuschauer
loading-widget-follow-new = Folg heute Abend mal jemand Neuem
loading-widget-four-people = Da streamt jemand für vier Leute und liebt es
loading-widget-never-planned = Die besten Momente sind nie geplant
loading-widget-nine-hours = Neun Stunden drin und es läuft weiter
loading-widget-subathon = Der Subathon-Timer tickt noch
loading-widget-clip-ask = Jemand im Chat fragt nach einem Clip
loading-widget-mods = Die Mods schauen zu, sei nett
loading-widget-emote-spam = Genau dieses Emote wird gleich gespammt
loading-widget-quiet-nights = Die guten Clips kommen aus den ruhigen Nächten
# In the next messages { $emote } is a 7TV emote picture followed by the joke
loading-widget-bedge = { $emote } wartet noch
loading-widget-pausechamp = { $emote } jeden Moment jetzt
loading-widget-prayge = { $emote } für guten Ping
loading-widget-copium = { $emote } gleich ist es fertig
loading-widget-monkas = { $emote } der Puffer denkt nach
loading-widget-sadge = { $emote } die Pakete haben sich verlaufen
loading-widget-deadge = { $emote } das Laden hat verloren
loading-widget-peepoleave = { $emote } geh nicht, es ist fast so weit
loading-widget-aware = { $emote } das dauert gerade etwas
loading-widget-clueless = { $emote } Dauer unbekannt
loading-widget-susge = { $emote } verdächtig langsam
loading-widget-erm = { $emote } das sollte so nicht passieren
loading-widget-hmm = { $emote } interessante Ladezeiten
loading-widget-thisisfine = { $emote } alles in Ordnung
loading-widget-nooo = { $emote } nicht noch ein Handshake
loading-widget-catjam = { $emote } wir grooven, bis es lädt
loading-widget-vibepls = { $emote } Lade-Soundtrack läuft
loading-widget-plink = { $emote } plinkt sich durch die Warteschlange
loading-widget-docspin = { $emote } dreht sich professionell
loading-widget-peepohappy = { $emote } gleich geschafft
loading-widget-chatting = { $emote } verhandelt mit dem CDN
loading-widget-sniffa = { $emote } schnüffelt den Stream auf
loading-widget-kekw = { $emote } der Server hat Nein gesagt
loading-widget-pepelaugh = { $emote } du dachtest, es wäre fertig
loading-widget-gigachad = { $emote } lädt mit maximaler Effizienz
loading-widget-ripbozo = { $emote } der erste Versuch ruht in Frieden
loading-widget-waytoodank = { $emote } zu schnell zum Rendern
loading-widget-okayeg = { $emote } lädt, ey
loading-widget-palette-try = Strg+K öffnet die Befehlspalette, probier es aus
loading-widget-palette-away = Alles in dieser App ist nur ein Strg+K entfernt
loading-widget-palette-search = Strg+K durchsucht Streamer, Einstellungen und Aktionen
loading-widget-palette-thanks = Drück irgendwann Strg+K, du wirst uns danken
loading-widget-palette-lost = In den Einstellungen verloren? Strg+K kennt den Weg
loading-widget-dns = Es ist immer DNS
loading-widget-router = Dem Router die Schuld geben
loading-widget-keyframe = Warten auf den Keyframe
loading-widget-live-edge = Dem Live-Rand hinterherjagen
loading-widget-handshake = Der Handshake lässt sich Zeit
loading-widget-resolving-emotes = Alle deine Emotes werden aufgelöst
loading-widget-websocket = Der WebSocket wird geweckt
loading-widget-rate-limit = Wir bremsen uns höflich selbst aus
loading-widget-manifest = Das Manifest wird laut vorgelesen
loading-widget-segments = Die Segmente werden ausgerichtet
loading-widget-measure-twice = Zweimal messen, einmal laden
loading-widget-statistically = Statistisch gesehen jeden Moment
loading-widget-nearly-ready = Mit ziemlicher Sicherheit gleich fertig
loading-widget-yelling-packets = Die Pakete werden angebrüllt
loading-widget-off-on = Aus- und wieder einschalten
loading-widget-pixels = Die Pixel sind unterwegs

# Root components: stream menus and cards, queue, title bar, toasts, update overlay
stream-context-menu-search-failed = Der Browser für die Websuche konnte nicht geöffnet werden.
stream-context-menu-queue-removed = { $name } aus der Warteschlange entfernt
stream-context-menu-queue-added = { $name } zur Warteschlange hinzugefügt
stream-context-menu-shown-unblocked = { $name } wird wieder angezeigt und ist auf Twitch nicht mehr blockiert.
stream-context-menu-shown = { $name } wird wieder angezeigt.
stream-context-menu-show-failed = { $name } konnte nicht wieder eingeblendet werden
stream-context-menu-hidden = { $name } ist ausgeblendet.
stream-context-menu-also-block = Auch auf Twitch blockieren
stream-context-menu-blocked = { $name } ist auf Twitch blockiert.
stream-context-menu-block-failed = { $name } konnte nicht blockiert werden
stream-context-menu-hidden-channels = Ausgeblendete Kanäle
stream-context-menu-queue-remove = Aus der Warteschlange entfernen
stream-context-menu-queue-add = Zur Warteschlange hinzufügen
stream-context-menu-playing-now = Läuft gerade
stream-hover-card-drops = DROPS
# { $shown } is the viewer count already formatted for the language; { $count } picks the plural
stream-hover-card-live-viewers =
    { $count ->
        [one] Live, { $shown } Zuschauer
       *[other] Live, { $shown } Zuschauer
    }
# { $names } is a list of channel names
stream-hover-card-streaming-together = Streamt gemeinsam mit { $names }
# { $names } is a list of channel names
stream-hover-card-sharing-chat = Teilt den Chat mit { $names }
stream-nook-badge-tier-ethereal = Ätherisch
stream-nook-badge-tier-mythic = Mythisch
stream-nook-badge-tier-ascendant = Aufsteigend
stream-nook-badge-tier-founder = Gründer
stream-nook-badge-tier-member = Mitglied
stream-nook-badge-egg-42 = Die Antwort
stream-nook-badge-egg-67 = Six Seven
stream-nook-badge-egg-69 = Nice
stream-nook-badge-egg-141 = Funkstille
stream-nook-badge-egg-404 = Nicht gefunden
stream-nook-badge-egg-420 = Blaze It
stream-nook-badge-egg-1337 = Leet
stream-nook-badge-egg-9000 = Über 9000
# Abbreviation for "number" in front of a member's StreamNook number
stream-nook-badge-number-sign = Nr.
# Caption above the name of the cosmetic badge a member wears
stream-nook-badge-cosmetic = Abzeichen
stream-nook-badge-open-profile = Klicken, um das Profil zu öffnen
stream-queue-popover-reorder = { $name } verschieben
stream-queue-popover-live-now = Jetzt live
stream-queue-popover-offline = Offline
stream-queue-popover-checking = Status wird geprüft...
stream-queue-popover-queued = In der Warteschlange
stream-queue-popover-play-now = { $name } jetzt abspielen
stream-queue-popover-move-up = { $name } nach oben
stream-queue-popover-move-down = { $name } nach unten
stream-queue-popover-remove = { $name } aus der Warteschlange entfernen
stream-queue-popover-removed = { $name } aus der Warteschlange entfernt
stream-queue-popover-cleared =
    { $count ->
        [one] { $count } Stream aus der Warteschlange entfernt
       *[other] { $count } Streams aus der Warteschlange entfernt
    }
stream-queue-popover-title = Stream-Warteschlange
stream-queue-popover-refresh = Live-Status aktualisieren
stream-queue-popover-refresh-aria = Live-Status der Warteschlange aktualisieren
stream-queue-popover-close = Stream-Warteschlange schließen
stream-queue-popover-empty = Deine Warteschlange ist leer
stream-queue-popover-empty-hint = Klicke mit der rechten Maustaste auf eine Stream-Karte und wähle „Zur Warteschlange hinzufügen“, um festzulegen, was als Nächstes läuft.
stream-queue-popover-advance = Weiter, wenn der Stream endet
stream-queue-popover-switch-category = Bei Kategoriewechsel weiterschalten
stream-queue-popover-skip-offline = Offline-Streams überspringen
stream-tag-chips-show-more =
    { $count ->
        [one] { $count } weiteren Tag anzeigen
       *[other] { $count } weitere Tags anzeigen
    }
streamer-about-panel-panel = Panel
streamer-about-panel-panel-image = Panel-Bild
streamer-about-panel-empty = Keine Infos verfügbar
streamer-about-panel-empty-hint = Dieser Streamer hat seine Panels noch nicht eingerichtet.
streamer-about-panel-load-failed = Kanalinfos konnten nicht geladen werden
streamer-about-panel-load-failed-hint = Der Streamer existiert womöglich nicht oder der Kanal ist gesperrt.
# { $shown } is the follower count already formatted for the language; { $count } picks the plural
streamer-about-panel-followers =
    { $count ->
        [one] { $shown } Follower
       *[other] { $shown } Follower
    }
streamer-about-panel-also-watch = Zuschauer sehen auch
# { $shown } is the viewer count already formatted for the language; { $count } picks the plural
streamer-about-panel-viewers =
    { $count ->
        [one] { $shown } Zuschauer
       *[other] { $shown } Zuschauer
    }
# { $name } is the person who made the clip
streamer-media-clipped-by = Geclippt von { $name }
streamer-media-search-clips = Clips suchen...
streamer-media-search-videos = Videos suchen...
streamer-media-most-viewed = Meistgesehen
streamer-media-most-reactions = Meiste Reaktionen
streamer-media-last-24-hours = Letzte 24 Stunden
streamer-media-last-7-days = Letzte 7 Tage
streamer-media-last-30-days = Letzte 30 Tage
streamer-media-all-time = Gesamte Zeit
# Sort order of a channel's videos: newest first
streamer-media-recent = Neueste
# Sort order of a channel's videos: most viewed first
streamer-media-popular = Beliebt
streamer-media-all-videos = Alle Videos
streamer-media-past-broadcasts = Vergangene Übertragungen
streamer-media-highlights = Highlights
streamer-media-uploads = Uploads
streamer-media-load-failed-clips = Clips konnten nicht geladen werden
streamer-media-load-failed-videos = Videos konnten nicht geladen werden
streamer-media-none-clips = Noch keine Clips
streamer-media-none-videos = Noch keine Videos
streamer-media-none-clips-hint = Dieser Kanal hat für den gewählten Zeitraum keine Clips.
streamer-media-none-videos-hint = Dieser Kanal hat keine vergangenen Übertragungen.
streamer-media-no-results = Keine Ergebnisse
streamer-media-no-match-clips = Keine Clips passen zu „{ $query }“.
streamer-media-no-match-videos = Keine Videos passen zu „{ $query }“.
streamer-media-load-more = Mehr laden
theme-color-picker-hue = Farbton
theme-color-picker-saturation = Sättigung
theme-color-picker-lightness = Helligkeit
theme-color-picker-opacity = Deckkraft: { $value }%
theme-color-picker-copy = Farbe kopieren
theme-color-picker-quick-select = Schnellauswahl
title-bar-update-starting = Update wird gestartet…
title-bar-drops = Drops
title-bar-drops-both = Drops (beides aktiv)
title-bar-drops-progress = Drops-Fortschritt: { $percent }%
title-bar-drops-complete = Drops abgeschlossen: alle Belohnungen für dieses Spiel erhalten
title-bar-drops-points = Drops (Kanalpunkte aktiv)
title-bar-marketplace = Marktplatz
title-bar-cosmetics = Globale Kosmetik
title-bar-badge-alt = Abzeichen
# { $from } and { $to } are version numbers; { $count } is how many releases the app is behind
title-bar-update-behind =
    Update v{ $from } → v{ $to } · mindestens { $count ->
        [one] { $count } Version
       *[other] { $count } Versionen
    } im Rückstand
title-bar-update-tip = Update v{ $from } → v{ $to }
title-bar-updates-pill =
    { $count ->
        [one] { $count } Update
       *[other] { $count } Updates
    }
# Button in the title bar offering an app update
title-bar-update-pill = Update
title-bar-compact-exit = Kompaktansicht beenden
# { $preset } is the name of the selected Compact View size preset
title-bar-compact-enter = Kompaktansicht ({ $preset })
title-bar-immersive-off = Immersiv ausschalten
title-bar-immersive = Immersiv
title-bar-keep-on-top-off = Nicht mehr im Vordergrund halten
title-bar-keep-on-top = Im Vordergrund halten
title-bar-fullscreen-exit = Vollbild beenden
# { $shortcut } is the keyboard shortcut, for example F11
title-bar-theater-exit-tip = Kinomodus beenden ({ $shortcut })
# { $shortcut } is the keyboard shortcut, for example F11
title-bar-theater-tip = Kinomodus ({ $shortcut })
title-bar-theater-exit = Kinomodus beenden
title-bar-theater = Kinomodus
title-bar-minimize = Minimieren
title-bar-restore = Wiederherstellen
title-bar-maximize = Maximieren
toast-manager-switched = { $name } hat zu { $game } gewechselt
toast-manager-was = Vorher: { $game }
toast-manager-now-live = { $name } ist jetzt live!
toast-manager-game = Spiel
toast-manager-click-to-watch = Zum Ansehen klicken
# Label on the button of a test notification
toast-manager-test = Test
toast-manager-open-failed = Der Stream konnte nicht geöffnet werden. Bitte versuche es erneut.
toast-manager-joke-01 = Erwischt! Hast du wirklich geglaubt, xQc streamt gerade?
toast-manager-joke-02 = Das ist nur ein Test, du Schlingel! Aber gute Reflexe.
toast-manager-joke-03 = Fast hättest du die Benachrichtigung befreit... aber eben nur fast!
toast-manager-joke-04 = Glückwunsch! Du hast auf nichts geklickt!
toast-manager-joke-05 = Plot Twist: Es gibt keinen Stream. Es gab nie einen.
toast-manager-joke-06 = xQc ist nicht live, aber deine Enttäuschung ist es!
toast-manager-joke-07 = Deine Klickgenauigkeit ist makellos. Schade, dass sie hier verschwendet wurde.
toast-manager-joke-08 = *puff* Der Stream löst sich in Luft auf...
toast-manager-joke-09 = Was hast du erwartet? Einen echten Stream? In DIESER Wirtschaft?
toast-manager-joke-10 = R.I.P. deine Hoffnungen und Träume, einen Live-Stream zu erwischen
toast-manager-joke-11 = Reingelegt! +100 EP in Leichtgläubigkeit
toast-manager-joke-12 = Der echte Stream waren die Freunde, die wir unterwegs gefunden haben
toast-manager-joke-13 = Willkommen im Zirkus! Einwohner: du
toast-manager-joke-14 = Mein böser Plan ist perfekt aufgegangen! MUAHAHAHA!
toast-manager-joke-15 = Diese Nachricht wurde dir präsentiert von: Falsche Hoffnung™
toast-manager-joke-16 = Fehler 418: Ich bin eine Teekanne, keine echte Benachrichtigung
toast-manager-joke-17 = Tada! Zaubertrick: Deine Vorfreude verschwindet!
toast-manager-joke-18 = Coole Leute klicken nicht auf Test-Benachrichtigungen... nur so am Rande
toast-manager-joke-19 = Diese Benachrichtigung ist so echt wie Einhörner
toast-manager-joke-20 = Erfolg freigeschaltet: Auf einen Fake-Stream geklickt
toast-manager-joke-21 = Überraschung! Die Überraschung ist, dass es keine Überraschung gibt!
toast-manager-joke-22 = Die Benachrichtigung hat dich wie eine Geige gespielt
toast-manager-joke-23 = Experiment abgeschlossen: Mensch klickt auf glänzenden Button
toast-manager-joke-24 = Und der Oscar für den besten Klick geht an... DICH!
toast-manager-joke-25 = Vertrauensprobleme? Die solltest du nach diesem Klick haben.
toast-manager-joke-26 = Der Stream war die ganze Zeit in deinem Herzen
toast-manager-joke-27 = Peinlich... das ist nur ein Test...
toast-manager-joke-28 = Natürlich ging es nie zu einem echten Stream, du Schlingel!
toast-manager-joke-29 = Netter Versuch, aber diese Benachrichtigung führt ins Nichts
toast-manager-joke-30 = Darauf bist du wirklich reingefallen? Klassiker.
toast-manager-joke-31 = Digga liest TEST-Benachrichtigung und klickt trotzdem. L.
toast-manager-joke-32 = Stell dir vor, du klickst auf eine Test-Benachrichtigung. Könnte ich nie sein.
toast-manager-joke-33 = An deinem Leseverständnis müssen wir arbeiten.
toast-manager-joke-34 = Sag mir, dass du nicht liest, ohne mir zu sagen, dass du nicht liest.
toast-manager-joke-35 = Das Wort TEST steht genau da. In den Einstellungen. Wo du geklickt hast.
toast-manager-joke-36 = Hast du den Teil mit TEST überlesen?
toast-manager-joke-37 = Der klügste StreamNook-Nutzer sitzt genau hier.
toast-manager-joke-38 = Deshalb können wir nichts Schönes haben.
toast-manager-joke-39 = Ich habe schon bessere Urteile von einem Magic 8-Ball gesehen.
toast-manager-joke-40 = Deine Klicks haben negativen Wert. Beeindruckend.
toast-manager-joke-41 = Speedrun Peinlichkeit Any%
toast-manager-joke-42 = Klickst du bei Vorstellungsgesprächen auch auf TEST-Buttons?
toast-manager-joke-43 = Brain.exe funktioniert nicht mehr
toast-manager-joke-44 = Glückwunsch, du hast dich selbst ausgespielt.
toast-manager-joke-45 = Sogar die Benachrichtigung schämt sich fremd.
toast-manager-joke-46 = Höchstleistung. Das war's. Das ist der Gipfel.
toast-manager-joke-47 = Hat das Wort TEST etwa gestottert?
toast-manager-joke-48 = Lesen ist kostenlos, weißt du.
toast-manager-joke-49 = Nicht dein stolzester Klick, oder?
toast-manager-joke-50 = Du bist heute wirklich aufgewacht und hast dich für Leichtgläubigkeit entschieden.
twitch-overlay-open-failed = Das Twitch-Fenster konnte nicht geöffnet werden ({ $error }). Versuche es erneut.
twitch-overlay-sign-in-other-device = Auf einem anderen Gerät anmelden
update-overlay-installed = Update installiert
update-overlay-installed-body = StreamNook wird neu gestartet, um die Änderungen zu übernehmen…
update-overlay-restarting = Neustart…
update-overlay-failed = Update fehlgeschlagen
update-overlay-failed-body = Beim Aktualisieren ist etwas schiefgegangen.
update-overlay-installing = Update wird installiert
update-overlay-starting = Update wird gestartet…

# Root components: command palette, drops center, notification island, device login, emote cards
continue-watching-row-title = Weiterschauen
continue-watching-row-scroll-left = Nach links scrollen
continue-watching-row-scroll-right = Nach rechts scrollen
continue-watching-row-past-broadcast = Vergangene Übertragung
continue-watching-row-remove = { $title } aus „Weiterschauen“ entfernen
device-login-overlay-title = Bei Twitch anmelden
device-login-overlay-hint-mobile = Öffne den Link unten und gib diesen Code ein, um StreamNook zu autorisieren.
device-login-overlay-hint-desktop = Gehe auf deinem Handy oder in einem Browser, in dem du bei Twitch angemeldet bist, zu twitch.tv/activate und gib diesen Code ein.
device-login-overlay-tap-to-copy = Zum Kopieren tippen
device-login-overlay-click-to-copy = Zum Kopieren klicken
device-login-overlay-tap-code = Tippe auf den Code, um ihn zu kopieren
device-login-overlay-click-code = Klicke auf den Code, um ihn zu kopieren
device-login-overlay-open-link = { $link } öffnen
device-login-overlay-open-browser = Im Browser dieses Computers öffnen
device-login-overlay-waiting = Warte auf deine Autorisierung…
emote-card-copied = { $name } kopiert
emote-card-copy-failed = Name konnte nicht kopiert werden
emote-card-looking-up = Suche nach dem Urheber…
emote-card-copy-name = Namen kopieren
emote-sets-overlay-login-failed = 7TV-Anmeldung konnte nicht geöffnet werden
emote-sets-overlay-now-editing = Du bearbeitest jetzt { $name }
emote-sets-overlay-declined = Einladung von { $name } abgelehnt
emote-sets-overlay-respond-failed = Auf die Einladung konnte nicht geantwortet werden
emote-sets-overlay-title = 7TV-Emotes
emote-sets-overlay-refresh = Kanäle aktualisieren
emote-sets-overlay-pending = Offene Einladungen
emote-sets-overlay-invited = hat dich zum Bearbeiten eingeladen
emote-sets-overlay-accept = Annehmen
emote-sets-overlay-decline = Ablehnen
emote-sets-overlay-no-channels = Du bist noch bei keinem Kanal 7TV-Editor. Dein eigener Kanal erscheint trotzdem hier.
emote-sets-overlay-your-channel = Dein Kanal
emote-sets-overlay-role-owner = Besitzer
emote-sets-overlay-role-editor = Editor
emote-sets-overlay-role-view-only = nur ansehen
emote-sets-overlay-select-channel = Wähle einen Kanal aus.
emote-sets-overlay-connect-title = 7TV-Konto verbinden
emote-sets-overlay-connect-desc = Melde dich bei 7TV an, um Emotes für deinen Kanal und alle Kanäle zu verwalten, in denen du Editor bist.
emote-sets-overlay-waiting = Warte auf 7TV…
emote-sets-overlay-connect = 7TV verbinden
drops-center-claimed = Drop erfolgreich eingelöst!
drops-center-claim-failed = Drop konnte nicht eingelöst werden
drops-center-save-failed = Einstellungen konnten nicht gespeichert werden
drops-center-favorite-removed = { $game } aus den Favoriten entfernt
drops-center-favorite-added = { $game } zu den Favoriten hinzugefügt
drops-center-title = Drops-Zentrale
drops-center-signin-desc = Melde dich bei Twitch an, um Drops zu verfolgen und beim Zuschauen Belohnungen zu sammeln.
drops-center-approve-desc = Bestätige StreamNook auf Twitch, dann erscheinen deine Drops hier.
drops-center-approve-once-desc = Twitch fragt einmal nach, bevor StreamNook deine Drops verfolgen kann.
drops-center-waiting-twitch = Warte auf Twitch
drops-center-approve-button = Auf Twitch bestätigen
drops-center-signin-button = Mit Twitch anmelden
drops-center-tab-campaigns = Kampagnen
drops-center-tab-inventory = Inventar
drops-center-tab-stats = Statistik
# Completes "{ plugin } is off, so { this } is hidden": the name of what the plugin collects
drops-center-collect = Sammeln
# A label before the sort choice, as in "Sort: Newest"
drops-center-sort = Sortieren
drops-center-sort-games = Spiele sortieren
drops-center-sort-recommended = Empfohlen
drops-center-sort-newest = Neueste
drops-center-sort-oldest = Älteste
drops-center-search-games = Spiele suchen
drops-center-loading = Drops und Inventar werden geladen…
drops-center-no-games-title = Keine Spiele gefunden
drops-center-no-drops-title = Keine Drops verfügbar
drops-center-no-games-match = Kein Spiel passt zu „{ $query }“
drops-center-no-drops-desc = Gerade gibt es keine aktiven Drop-Kampagnen. Schau später noch einmal vorbei!
drops-center-completed-count = Abgeschlossen ({ $count })
drops-center-caught-up-title = Alles erledigt
drops-center-caught-up-desc = Du hast alle verfügbaren Drops eingesammelt.
drops-center-completed = Abgeschlossen
drops-center-completed-desc = Alle Drops dieser Spiele sind eingesammelt
drops-center-games-count =
    { $count ->
        [one] { $count } Spiel
       *[other] { $count } Spiele
    }
settings-opt-watch-to-earn = Zuschauen und verdienen
settings-opt-all-drops = Alle Drops
command-palette-tip-search-title = Nach einem Streamer oder Spiel suchen
command-palette-tip-search-subtitle = Tippe einfach einen Namen ein, gesucht wird auf Twitch, Kick, YouTube und TikTok.
command-palette-tip-snippets-title = Snippet-Bibliothek durchstöbern
command-palette-tip-snippets-subtitle = Favoriten markieren, Kürzel festlegen, eigene hinzufügen
command-palette-now-playing-header = Läuft gerade · { $details }
command-palette-aria = Befehlspalette
command-palette-searching-channels = Kanäle werden gesucht…
# Said after a person's name in a mention row, then the channel name follows
dynamic-island-gifted-in = hat dir einen Sub geschenkt in
# Said after a person's name in a mention row, then the channel name follows
dynamic-island-in = in
dynamic-island-message-deleted = Nachricht von einem Moderator gelöscht
# Marks a whisper you sent yourself, before the message text
dynamic-island-you = Du:
dynamic-island-preview-replied = { $name } hat dir in { $channel } geantwortet
dynamic-island-preview-word = { $name } in { $channel }
dynamic-island-preview-gift = { $name } hat dir in { $channel } einen Sub geschenkt
dynamic-island-preview-mentioned = { $name } hat dich in { $channel } erwähnt
dynamic-island-switched-to = { $streamer } ist zu { $game } gewechselt
dynamic-island-preview-live-game = { $streamer } ist live • { $game }
dynamic-island-is-live = { $streamer } ist live
dynamic-island-whisper-from = Flüsternachricht von { $name }
dynamic-island-update-available = Update verfügbar
dynamic-island-drop-claimed = Drop eingelöst
dynamic-island-channel-points = Kanalpunkte
dynamic-island-membership-given = Dir wurde eine StreamNook-Mitgliedschaft geschenkt
dynamic-island-update-ready = StreamNook v{ $version } steht zum Download bereit
dynamic-island-see-whats-new = Neuigkeiten ansehen
dynamic-island-was = Vorher: { $game }
dynamic-island-whisper-toast = Flüsternachricht von { $name }: { $text }
dynamic-island-badge-earned = Abzeichen erhalten
dynamic-island-drop-reward = Drop-Belohnung
dynamic-island-view = Ansehen
dynamic-island-gift-subscription = Geschenk-Abo
dynamic-island-open-channel = Kanal öffnen
dynamic-island-perks-active = Deine Vorteile sind bereits aktiv.
dynamic-island-drop-claimed-game = Drop eingelöst: { $drop } ({ $game })
dynamic-island-drop-claimed-named = Drop eingelöst: { $drop }
dynamic-island-reason-watch = Zuschauen
dynamic-island-reason-watch-streak = Watch-Serie
dynamic-island-reason-claim = Bonustruhe
dynamic-island-reason-automation = Automation
dynamic-island-reason-raid = Raid
dynamic-island-reason-prediction = Vorhersage
dynamic-island-reason-bits = Bits
dynamic-island-reason-sub = Abo
dynamic-island-reason-gift-sub = Geschenk-Abo
dynamic-island-points-more-channels = { $list } +{ $count } weitere
dynamic-island-channels-count =
    { $count ->
        [one] { $count } Kanal
       *[other] { $count } Kanäle
    }
dynamic-island-from-channels =
    { $count ->
        [one] Von { $count } Kanal
       *[other] Von { $count } Kanälen
    }
# The unit after a channel points balance, when the channel has no name for its points
dynamic-island-points-word = Punkte
dynamic-island-badge-new = Neues Abzeichen
dynamic-island-badge-now-available = Jetzt verfügbar
dynamic-island-badge-coming-soon = Demnächst
dynamic-island-badge-ended = Beendet
dynamic-island-badge-line-new = Neues Abzeichen verfügbar
dynamic-island-badge-line-available = Abzeichen jetzt verfügbar
dynamic-island-badge-line-coming-soon = Abzeichen erscheint demnächst
dynamic-island-new-drops = Neue Drops verfügbar
dynamic-island-new-campaigns =
    { $count ->
        [one] { $count } neue Kampagne
       *[other] { $count } neue Kampagnen
    }
dynamic-island-new-campaigns-toast =
    { $count ->
        [one] { $game }: { $count } neue Kampagne verfügbar!
       *[other] { $game }: { $count } neue Kampagnen verfügbar!
    }
dynamic-island-new-drops-for = Neue Drops für { $game }
dynamic-island-new-campaigns-available =
    { $count ->
        [one] { $count } neue Kampagne verfügbar
       *[other] { $count } neue Kampagnen verfügbar
    }
dynamic-island-just-now = Gerade eben
dynamic-island-mark-all-read = Alle als gelesen markieren
dynamic-island-mark-mentions-read = Erwähnungen als gelesen markieren
dynamic-island-mark-highlights-read = Hervorhebungen als gelesen markieren
dynamic-island-mark-whispers-read = Flüsternachrichten als gelesen markieren
dynamic-island-notifications = Benachrichtigungen
dynamic-island-notifications-unread = Benachrichtigungen, { $count } ungelesen
dynamic-island-refresh-streaks = Watch-Serien aktualisieren
dynamic-island-open-whispers = Flüsternachrichten öffnen
dynamic-island-notification-settings = Benachrichtigungseinstellungen
dynamic-island-mark-read = Gelesen
dynamic-island-sounds-off = Benachrichtigungstöne sind aus
dynamic-island-streaks = Serien
dynamic-island-nothing-new = Nichts nachzuholen
dynamic-island-row-switched-to = Gewechselt zu { $game }
dynamic-island-row-streaming = Streamt
dynamic-island-row-offline = Offline
dynamic-island-membership-title = StreamNook-Mitgliedschaft
dynamic-island-membership-permanent = Jemand hat dir eine Mitgliedschaft geschenkt. Sie läuft nicht ab.
dynamic-island-membership-active = Jemand hat dir eine Mitgliedschaft geschenkt. Deine Vorteile sind jetzt aktiv.
dynamic-island-update-title = Update verfügbar
dynamic-island-drop-claimed-title = Drop eingelöst
dynamic-island-points-earned = Punkte verdient
dynamic-island-mark-as-read = Als gelesen markieren
dynamic-island-unmute-chat = Stummschaltung dieses Chats aufheben
dynamic-island-mute-chat = Diesen Chat stummschalten
dynamic-island-remove-notification = Benachrichtigung entfernen

# Settings: live alert channels, membership, moderation, notifications, platform accounts, player, plugins
live-alert-channels-modal-title = Kanäle, über die ich benachrichtigt werden möchte
live-alert-channels-modal-copy-from-twitch = Von Twitch übernehmen
live-alert-channels-modal-copying = Deine Twitch-Glocken werden übernommen…
live-alert-channels-modal-copy-hint = Stummschalten aller Kanäle, deren Benachrichtigungsglocke auf Twitch aus ist.
live-alert-channels-modal-search = Deine Kanäle durchsuchen
live-alert-channels-modal-loading = Deine Follows werden geladen…
live-alert-channels-modal-load-failed = Deine Follows konnten nicht geladen werden. Schließe das Fenster und öffne es erneut.
live-alert-channels-modal-none = Keine gefolgten Kanäle gefunden.
live-alert-channels-modal-no-match = Kein Kanal passt dazu.
live-alert-channels-modal-alerts-on = Live-Benachrichtigungen für { $name } an
live-alert-channels-modal-alerts-off = Live-Benachrichtigungen für { $name } aus
live-alert-channels-modal-turn-off = Live-Benachrichtigungen für { $name } ausschalten
live-alert-channels-modal-turn-on = Live-Benachrichtigungen für { $name } einschalten
live-alert-channels-modal-truncated = Nur deine ersten 2.000 Follows werden angezeigt.
membership-section-pill-active = Aktiv
membership-section-pill-ending = Endet
membership-section-pill-past-due = Überfällig
membership-section-pill-canceled = Gekündigt
membership-section-title = StreamNook-Mitgliedschaft
membership-section-subtitle = Unterstützerstatus & Dauer
membership-section-member-since = Mitglied seit
membership-section-member-since-value = { $date } · { $count ->
        [one] { $shown } Tag
       *[other] { $shown } Tage
    }
membership-section-total-months = Monate insgesamt
membership-section-total-with-gifts = { $total } · { $gifted } verschenkte stehen noch aus
membership-section-ends-on = Endet am
membership-section-renews-on = Verlängert sich am
membership-section-ended-on = Beendet am
membership-section-canceled-on = Gekündigt am
membership-section-last-payment = Letzte Zahlung
membership-section-stays-active = Dein Abo bleibt bis { $date } aktiv. Verdiente Abzeichen und Freischaltungen behältst du in jedem Fall.
mod-slider-steps-type-hint = Gib eine Dauer wie 45m, 2h oder 3d ein und drücke Enter
mod-slider-steps-custom-aria = Eigene Timeout-Dauer
mod-slider-steps-custom-length = Eigene Dauer…
mod-slider-steps-add-aria = Timeout-Dauer hinzufügen
mod-slider-steps-remove = { $length } entfernen
mod-slider-steps-ban = Bannen
moderation-card-settings-kind-timeout = Timeout
moderation-card-settings-kind-ban = Bannen
moderation-card-settings-kind-unban = Entbannen
moderation-card-settings-kind-warning = Verwarnung
moderation-card-settings-type-hint = Gib eine Dauer wie 45m, 2h oder 3d ein, bis zu 14 Tage.
moderation-card-settings-custom-length = Eigene Dauer…
moderation-card-settings-save-failed = Diese Dauer konnte nicht gespeichert werden
moderation-card-settings-swipe-desc-left = Wische bei einer Nachricht nach links; zieh weiter für einen längeren Timeout. Bannen erfordert kurzes Halten.
moderation-card-settings-swipe-desc-right = Wische bei einer Nachricht nach rechts; zieh weiter für einen längeren Timeout. Bannen erfordert kurzes Halten.
moderation-card-settings-remove = { $length } entfernen
moderation-card-settings-add-length = Dauer hinzufügen
moderation-card-settings-add-option = + Hinzufügen
moderation-card-settings-lengths-desc-tap = Tippe auf eine, um sie zu ändern. Jeder Schnell-Timeout nutzt dieselben vier.
moderation-card-settings-lengths-desc-pick = Wähle eine aus, um sie zu ändern. Jeder Schnell-Timeout nutzt dieselben vier.
moderation-card-settings-length-n = Timeout-Dauer { $n }
moderation-card-settings-button-label = Button-Name
moderation-card-settings-label-example = Zum Beispiel Spoiler
moderation-card-settings-what-it-does = Aktion
moderation-card-settings-length = Dauer
moderation-card-settings-timeout-length = Timeout-Dauer
moderation-card-settings-remove-button = Diesen Button entfernen
moderation-card-settings-reason-warn = Begründung, die sie sehen (wird jedes Mal gefragt, wenn leer)
moderation-card-settings-reason-optional = Begründung, die sie sehen (optional)
moderation-card-settings-reason-example = Zum Beispiel: bitte keine Spoiler
moderation-card-settings-add-button = Button hinzufügen
settings-row-auto-switch-profile-when-live = Profil automatisch wechseln, wenn live
settings-desc-switches-to-a-chat-profile-f88f = Wechselt von selbst zu einem Chatprofil, solange OBS, Streamlabs oder Prism Live Studio läuft, auch bei ausgeschaltetem Streamer-Modus.
moderation-settings-reason-example-spam = Spam
moderation-settings-reason-example-hate = Hassrede
moderation-settings-reason-example-backseating = Backseating
moderation-settings-reason-example-evasion = Bann-Umgehung
moderation-settings-connected-as = Verbunden als { $login }. Räume prüfen den Mod-Status und öffnen sich mit diesem Konto. Trenne die Verbindung, um das Konto zu wechseln oder den Zugriff zu widerrufen.
moderation-settings-opening-browser = Browser wird geöffnet...
moderation-settings-sample-banned = Gebannt
moderation-settings-color-tip = Farbe für { $label }
moderation-settings-nuke-example-ban = Bannt alle, deren letzte 5 Minuten „spam“ enthalten, und bannt weitere Treffer für die nächste Minute.
moderation-settings-nuke-example-timeout = 10 Minuten Timeout für Raid-/Follow4Follow-Muster der letzten 10 Minuten.
moderation-settings-nuke-example-delete = Löscht jede passende Nachricht der letzten Stunde.
notifications-settings-help-live = Sobald der Stream startet. Ein Klick darauf öffnet den Stream.
notifications-settings-help-favorite-live = Auch ein Favorit, dem du auf Twitch nicht folgst. Ein Klick darauf öffnet den Stream.
notifications-settings-help-favorite-category = Nennt, von welcher Kategorie zu welcher gewechselt wurde, höchstens alle paar Minuten pro Kanal. Ein Klick darauf öffnet den Stream.
notifications-settings-help-mentions = Solange der Chat nicht auf dem Bildschirm ist. Ein Klick darauf öffnet den Chat bei dieser Nachricht.
notifications-settings-help-whispers = Bei jeder neuen Flüsternachricht. Ein Klick darauf öffnet die Unterhaltung.
notifications-settings-help-drops = Eine Benachrichtigung bestätigt jeden Drop, den StreamNook für dich einlöst. Neue Drops: Beim Start prüft StreamNook deine Lieblingskategorien und sagt dir Bescheid, wenn es neue Drops zu verdienen gibt.
notifications-settings-help-gift-subs = Auch für einen Kanal, den du gerade nicht angesehen hast.
notifications-settings-help-twitch-rewards = Welches Abzeichen du bekommen hast oder welche Drop-Belohnung bereitliegt, mit Namen, egal wie du sie verdient hast.
notifications-settings-help-channel-points-windows = Mit dem Gesicht des Kanals und seinem eigenen Namen für die Punkte. Solange StreamNook im Hintergrund läuft, erscheinen Punkte fürs Zuschauen nicht. Jeder Kanal behält einen Eintrag im Info-Center mit dem, was er dir in dieser Sitzung gegeben hat, und eine neuere Benachrichtigung eines Kanals ersetzt die ältere. Der Button „Belohnungen“ fügt einen Button hinzu, der die Belohnungen des Kanals öffnet, und „Nächste Belohnung“ fügt einen Balken zur günstigsten Belohnung hinzu, die du dir noch nicht leisten kannst. Beides braucht Systembenachrichtigungen.
notifications-settings-help-channel-points = Mit dem Gesicht des Kanals und seinem eigenen Namen für die Punkte. Solange StreamNook im Hintergrund läuft, erscheinen Punkte fürs Zuschauen nicht.
notifications-settings-help-predictions = Solange StreamNook im Hintergrund läuft, mit den Optionen und der Zeit, die das Wetten noch offen ist. Ein Klick darauf öffnet den Stream.
notifications-settings-help-legendary-chests = Wenige Minuten nachdem du eine bekommst, auf jedem Gerät. Ein Klick darauf öffnet deine Emote-Sammlung.
notifications-settings-help-updates = Öffnet das Änderungsprotokoll bei den Neuerungen. Wenn du das ausschaltest, bleiben der Update-Button in der Titelleiste und „Nach Updates suchen“ im Änderungsprotokoll erhalten.
notifications-settings-save-failed = Diese Änderung konnte nicht gespeichert werden.
notifications-settings-gift-preview-failed = Vorschau für Geschenk-Abo fehlgeschlagen, siehe Protokoll
notifications-settings-reward-preview-failed = Vorschau der Belohnung fehlgeschlagen: { $error }
notifications-settings-sample-failed = Beispiel konnte nicht angezeigt werden: { $error }
notifications-settings-edge-distance-label = Abstand der Popups vom Rand
notifications-settings-mac-denied = Benachrichtigungen für StreamNook sind in den macOS-Einstellungen ausgeschaltet, deshalb erreichen sie dich außerhalb von StreamNook erst, wenn du sie dort erlaubst.
notifications-settings-open-mac-settings = macOS-Einstellungen öffnen
notifications-settings-choose = Auswählen
notifications-settings-sound-aria = Benachrichtigungston
notifications-settings-sound-volume-aria = Lautstärke des Benachrichtigungstons
notifications-settings-test = Testen
notifications-settings-unmute = Stummschaltung aufheben
notifications-settings-unmute-channel = Stummschaltung für { $channel } aufheben
notifications-settings-about-title = Über Benachrichtigungen
notifications-settings-about-body = Benachrichtigungen können in der Dynamic Island (dem Benachrichtigungscenter oben), als Popups an jeder Ecke oder Kante deiner Wahl oder beides erscheinen, und als { $system }-Benachrichtigungen, wenn du woanders bist. Ein Klick darauf führt eine Aktion aus: Eine Live-Benachrichtigung startet den Stream, ein Flüstern öffnet die Unterhaltung und ein Update bringt dich zur Update-Seite.
platform-account-rows-title = Weitere Plattformen
platform-account-rows-intro = Wenn du auf einer davon zuschaust, wird dieses Konto fürs Folgen, Chatten und alles Freigeschaltete verwendet. Dein StreamNook-Abzeichen und deine Atmosphäre erscheinen dort auch bei deinen Nachrichten, für alle anderen, die in StreamNook zuschauen.
platform-account-rows-tiktok = Auf TikTok zeigt die Anmeldung auch, welche Creator, denen du folgst, live sind, und spielt LIVEs ab 18 ab. Dein StreamNook-Abzeichen erscheint nicht bei TikTok-Nachrichten.
platform-account-rows-not-connected = Nicht verbunden
platform-account-rows-channels = { $label } · { $count ->
        [one] { $count } Kanal
       *[other] { $count } Kanäle
    }
platform-account-rows-cosmetics-on = Kosmetik an
platform-account-rows-switch-channel-tip = Kanal wechseln (jeder hat seine eigenen Abos)
platform-account-rows-switch-channel = YouTube-Kanal wechseln
platform-account-rows-disconnect = { $name } trennen
player-settings-priority-order = Reihenfolge
player-settings-priority-order-hint = Wechselt zum ersten Live-Kanal in dieser Liste, bevor es auf die meisten Zuschauer zurückfällt.
player-settings-priority-placeholder = Twitch-Namen hinzufügen...
player-settings-priority-add-aria = Vorrangkanal für automatischen Wechsel hinzufügen
player-settings-priority-move-up = { $name } nach oben
player-settings-priority-move-down = { $name } nach unten
player-settings-priority-remove = { $name } entfernen
settings-row-advance-queue-when-stream-ends = Warteschlange weiter, wenn der Stream endet
settings-desc-automatically-load-the-next-channel-95b5 = Lädt automatisch den nächsten Kanal in deiner Stream-Warteschlange, wenn der aktuelle Stream offline geht.
settings-row-switch-queue-if-category-changes = Warteschlange weiter bei Kategoriewechsel
settings-desc-automatically-advance-to-the-next-a81c = Springt automatisch zum nächsten Kanal in deiner Stream-Warteschlange, wenn der Streamer zu einem anderen Spiel oder einer anderen Kategorie wechselt.
settings-row-skip-offline-queued-streams = Offline-Streams in der Warteschlange überspringen
settings-desc-pass-over-offline-channels-in-fee4 = Überspringt Offline-Kanäle in deiner Stream-Warteschlange, bis ein Live-Stream gefunden wird, und lässt die Offline-Einträge stehen.
player-settings-wheel-notch = Lautstärke pro Rasterschritt des Mausrads
player-settings-media-keys-pending = Noch nicht angewendet. Ein Neustart öffnet den Stream, den du gerade siehst, erneut.
player-settings-restarting = Neustart…
player-settings-restart-now = Jetzt neu starten
player-settings-quality-aria = Standard-Streamqualität
player-settings-latency-help = Auto hält { $ll } s Abstand bei Kanälen, die die Low-Latency-Engine bedient, { $promotion } s bei anderen Low-Latency-Übertragungen und { $plain } s bei normalen. Gib eine eigene Zahl ein, um alle drei zu überschreiben; die kleinsten Abstände brauchen eine stabile Verbindung, damit alles flüssig bleibt.
player-settings-latency-help-mobile = Öffne den Stream erneut, damit eine Änderung greift. Auto hält { $ll } s Abstand bei Kanälen, die die Low-Latency-Engine bedient, { $promotion } s bei anderen Low-Latency-Übertragungen und { $plain } s bei normalen. Gib eine eigene Zahl ein, um alle drei zu überschreiben; die kleinsten Abstände brauchen eine stabile Verbindung, damit alles flüssig bleibt.
player-settings-audio-boost-desc = Gleicht laute und leise Momente aus und macht den Stream etwas lauter als die Quelle, ohne das harte Übersteuern, das beim Erhöhen der Lautstärke über 100 % entsteht.
player-settings-show-advanced = Erweiterte Einstellungen anzeigen
player-settings-song-id-desc = Der Befehl /song und die Musik-Taste im Player hören ein paar Sekunden des Streams ab und nennen den Titel.
plugins-settings-this-system = dieses System
plugins-settings-registered = { $name } aus Ordner registriert (deaktiviert, bis du es aktivierst)
plugins-settings-source-added = Quelle „{ $name }“ hinzugefügt (Schlüssel { $key })
plugins-settings-tab-discover = Entdecken
plugins-settings-tab-installed = Installiert
plugins-settings-tab-sources = Quellen
plugins-settings-search = Plugins suchen
plugins-settings-none-for-os-title = Noch nichts für { $os } verfügbar
plugins-settings-none-for-os-body = Deine Quellen wurden problemlos geladen. { $count ->
        [one] Das eine Plugin darin enthält nur Builds für andere Systeme. Es erscheint hier, sobald ein Build für { $os } veröffentlicht wird.
       *[other] Alle { $count } Plugins darin enthalten nur Builds für andere Systeme. Sie erscheinen hier, sobald ein Build für { $os } veröffentlicht wird.
    }
plugins-settings-empty-title = Keine Plugins vorhanden
plugins-settings-empty-unreachable = Keine deiner Quellen war erreichbar. Prüfe deine Verbindung oder füge unter „Quellen“ eine Quelle hinzu.
plugins-settings-empty-hint = Freigegebene Plugins aus deinen Quellen erscheinen hier. Füge unter „Quellen“ eine Quelle hinzu, um mehr zu sehen.
plugins-settings-no-match = Kein Plugin passt zu deiner Suche.
plugins-settings-by = von { $author }
plugins-settings-needs-app = Braucht StreamNook { $version }
plugins-settings-update = Aktualisieren
plugins-settings-get = Holen
plugins-settings-installed-empty-title = Noch nichts installiert.
plugins-settings-installed-empty-hint = Finde Plugins unter „Entdecken“.
plugins-settings-open-discover = „Entdecken“ öffnen
plugins-settings-manage-sources = Quellen verwalten
plugins-settings-updates-available = { $count ->
        [one] { $count } Plugin hat ein Update
       *[other] { $count } Plugins haben Updates
    }
plugins-settings-update-all = Alle aktualisieren
plugins-settings-dev = Dev
plugins-settings-version-by = v{ $version } von { $author }
plugins-settings-hide-details = Details ausblenden
plugins-settings-details = Details
plugins-settings-uninstall = Deinstallieren
plugins-settings-updated-to = Aktualisiert auf { $version }
plugins-settings-whats-new = Neuerungen
plugins-settings-what-it-can-do = Was es kann
plugins-settings-login-revoked = Twitch-Login · widerrufen
plugins-settings-login-allowed = Twitch-Login · erlaubt
plugins-settings-sign-in-again = Erneut anmelden
plugins-settings-allow = Erlauben
plugins-settings-revoke = Widerrufen
plugins-settings-from-local = Aus einem lokalen Ordner
plugins-settings-from-source = Aus { $source }
plugins-settings-official = Offiziell
plugins-settings-source-key = { $url } · Schlüssel { $key }
plugins-settings-remove-source = Quelle entfernen
plugins-settings-no-sources = Noch keine Quellen. Der offizielle StreamNook-Index ist in diesem Build nicht aktiv; eine Community-Quelle kann per URL hinzugefügt werden.
plugins-settings-source-url-aria = URL des Quellindex
plugins-settings-add-source = Quelle hinzufügen
plugins-settings-add-source-confirm = Eine Community-Plugin-Quelle hinzufügen? StreamNook prüft oder hostet nicht, was Community-Quellen anbieten, also füge nur Quellen hinzu, denen du vertraust. Der Signaturschlüssel der Quelle wird beim Hinzufügen geprüft und fest hinterlegt; spätere Updates müssen mit demselben Schlüssel signiert sein.
plugins-settings-add-community-source = Community-Quelle hinzufügen
plugins-settings-folder-aria = Pfad des Plugin-Ordners
plugins-settings-register = Registrieren
plugins-settings-register-folder = Plugin-Ordner registrieren

# Panels: activity feed, badge strips, mentions, title bar, whispers, small shared controls
activity-feed-widget-gifted = hat verschenkt
activity-feed-widget-gifted-subs =
    { $count ->
        [one] Sub
       *[other] Subs
    }
activity-feed-widget-gifted-memberships =
    { $count ->
        [one] Mitgliedschaft
       *[other] Mitgliedschaften
    }
activity-feed-widget-folded-subs =
    { $count ->
        [one] { $count } Sub
       *[other] { $count } Subs
    }
activity-feed-widget-sent = hat gesendet
activity-feed-widget-via-prime = über Prime
# Short for "months" in a subscription chip, such as "3 mo"
activity-feed-widget-months = { $count } Mon.
# A subscriber's gift or sub streak, shown as "5 streak"
activity-feed-widget-streak = { $count } Serie
# A multi-month sub chip with no tier, such as "3× sub"
activity-feed-widget-stat-months-sub = { $months }× Sub
activity-feed-widget-stat-raiders =
    { $count ->
        [one] { $count } Raider
       *[other] { $count } Raider
    }
activity-feed-widget-stat-bits =
    { $count ->
        [one] { $count } Bit
       *[other] { $count } Bits
    }
activity-feed-widget-stat-likes =
    { $count ->
        [one] { $count } Like
       *[other] { $count } Likes
    }
# "new" events since the feed was folded, such as "3 new"
activity-feed-widget-new = { $count } neu
activity-feed-widget-folded-aria = Aktivität: { $count } neu. Feed öffnen
activity-feed-widget-empty = Subs, Raids, Geschenke und andere Ereignisse deiner Quellen erscheinen hier.
activity-feed-widget-fold-tip = Auf eine Zeile einklappen
activity-feed-widget-title = Aktivität
activity-feed-widget-this-stream = Dieser Stream
activity-feed-widget-currency-tip = YouTube-Super-Chats in diese Währung umrechnen
activity-feed-widget-super-chat = Super Chat
# Short for "original", shown when Super Chats are not converted
activity-feed-widget-original = Orig.
activity-feed-widget-filter-tip = Wähle, welche Ereignisse im Aktivitäts-Feed erscheinen
activity-feed-widget-clear-confirm-tip = Noch einmal klicken, um diese Ansicht zu leeren
activity-feed-widget-clear-tip = Angezeigten Aktivitätsverlauf löschen
activity-feed-widget-clear-confirm = Löschen?
activity-feed-widget-show-in-activity = In Aktivität anzeigen
badge-category-card-label = Kategorie
badge-category-card-browse = Diese Kategorie durchstöbern
badge-channel-card-label = Kanal
badge-channel-chip-watch = { $name } ansehen
# Tooltip name of a small red dot that marks a channel as live
badge-channel-chip-live = live
badge-eligible-categories-title = Teilnahmeberechtigte Kategorien
reward-catch-up-subs =
    { $count ->
        [one] in 1 Sub
       *[other] in { $count } Subs
    }
reward-catch-up-watching = Zuschauzeit
reward-catch-up-passes =
    { $count ->
        [one] Event-Pass
       *[other] Event-Pässe
    }
reward-catch-up-note-shared-badges = Subs und Zuschauzeit in derselben Kategorie zählen für jedes Abzeichen dort, deshalb werden sie nur einmal gerechnet. Subs zum US-Preis von 5,99 $.
reward-catch-up-note-shared-emotes = Subs und Zuschauzeit in derselben Kategorie zählen für jedes Emote dort, deshalb werden sie nur einmal gerechnet. Subs zum US-Preis von 5,99 $.
reward-catch-up-note-random-badges =
    { $count ->
        [one] Ein Abzeichen wird zufällig vergeben, es kann also länger dauern.
       *[other] { $count } Abzeichen werden zufällig vergeben, es kann also länger dauern.
    }
reward-catch-up-note-random-emotes =
    { $count ->
        [one] Ein Emote wird zufällig vergeben, es kann also länger dauern.
       *[other] { $count } Emotes werden zufällig vergeben, es kann also länger dauern.
    }
reward-catch-up-note-unpriced-badges =
    { $count ->
        [one] Ein Abzeichen hat keine Kosten, die sich zusammenrechnen lassen (Bits, Creator-Aufgaben).
       *[other] { $count } Abzeichen haben keine Kosten, die sich zusammenrechnen lassen (Bits, Creator-Aufgaben).
    }
reward-catch-up-note-unpriced-emotes =
    { $count ->
        [one] Ein Emote hat keine Kosten, die sich zusammenrechnen lassen (Bits, Creator-Aufgaben).
       *[other] { $count } Emotes haben keine Kosten, die sich zusammenrechnen lassen (Bits, Creator-Aufgaben).
    }
reward-catch-up-note-estimated-badges = Einige Zahlen stammen aus den Abzeichen-Beschreibungen statt von Twitch.
reward-catch-up-note-estimated-emotes = Einige Zahlen stammen aus den Emote-Beschreibungen statt von Twitch.
reward-catch-up-label-at-least = Zum Aufholen mindestens
reward-catch-up-label = Zum Aufholen
# { $channels } is a list of channel names, such as "a, b and c"
reward-earn-only-on = Nur bei { $channels }
reward-earn-only-on-count =
    { $count ->
        [one] Nur bei 1 Kanal
       *[other] Nur bei { $count } Kanälen
    }
# { $channels } is a list of channel names, such as "a, b and c"
reward-earn-counts-only-on = Zählt nur bei { $channels }
reward-earn-random-tip-badges = Du bekommst eines von { $count } Abzeichen, zufällig gezogen
reward-earn-random-tip-emotes = Du bekommst eines von { $count } Emotes, zufällig gezogen
# Short label for a random draw, such as "1 of 3 at random"
reward-earn-random = 1 von { $count } zufällig
evolution-picker-equip-failed = Twitch hat das nicht akzeptiert. Versuch es gleich noch einmal.
evolution-picker-claim-failed = Das konnte bei Twitch nicht abgeholt werden. Versuch es gleich noch einmal.
# The Pokémon evolution event strip above the missing badges
evolution-picker-title = Entwicklung
evolution-picker-hide-tip = Bis zum nächsten Pokémon-Event ausblenden
evolution-picker-hide-aria = Entwicklung ausblenden
evolution-picker-pick = Wähle ein Pokémon zum Entwickeln · eines nach dem anderen
# { $status } is the strip's status text and { $when } is when the event ends, such as "in 3 days"
evolution-picker-status-ends = { $status } · endet <when>{ $when }</when>
evolution-picker-day-label = Tag { $done } von { $total } geschafft
# { $from } is the badge being evolved and { $to } is the badge it becomes
evolution-picker-evolve = { $from } zu { $to } entwickeln
evolution-picker-this-badge = dieses Abzeichen
reward-strip-title = Fehlt, jetzt erhältlich
reward-strip-checking = Twitch wird abgefragt
# { $when } is the time until the soonest item closes, such as "in 3 days"
reward-strip-next-closes = Das nächste endet <when>{ $when }</when>
reward-strip-last-checked = Zuletzt vorhin geprüft
reward-strip-failed-badges = Deine Abzeichen konnten nicht von Twitch gelesen werden. Aktualisiere, um es erneut zu versuchen.
reward-strip-failed-emotes = Deine Emotes konnten nicht von Twitch gelesen werden. Aktualisiere, um es erneut zu versuchen.
reward-strip-empty-badges = Du hast jedes Abzeichen, das du gerade bekommen kannst.
reward-strip-empty-emotes = Du hast jedes Emote, das du gerade bekommen kannst.
reward-strip-show-fewer = Weniger anzeigen
reward-strip-show-all = Alle { $count } anzeigen
# Screen reader label of the button that opens an item's details
reward-strip-details = Details zu { $title }
# Credit label in front of the names, such as "Requested by Anna and Ben"
release-notes-requested-by = Gewünscht von
# Credit label in front of the names, such as "Reported by Anna and Ben"
release-notes-reported-by = Gemeldet von
release-notes-empty = Keine Versionshinweise.
donate-button-fundraising-for = Spendenaktion für
donate-button-aria = An { $name } spenden
donate-button-label = Spenden
my-clips-panel-title = Deine Clips
my-clips-panel-link-copied = Link kopiert
my-clips-panel-copy-failed = Der Link konnte nicht kopiert werden
my-clips-panel-remove-failed = Der Clip konnte nicht entfernt werden
my-clips-panel-count =
    { $count ->
        [one] 1 Clip
       *[other] { $count } Clips
    }
my-clips-panel-empty-title = Noch keine Clips
my-clips-panel-empty-body = Clips, die du erstellst, erscheinen hier.
# Fallback title of a clip that has none
my-clips-panel-clip = Clip
my-clips-panel-copy-link-aria = Link zu { $title } kopieren
my-clips-panel-remove-tip = Aus deinen Clips entfernen
my-clips-panel-remove-aria = { $title } aus deinen Clips entfernen
card-hovers-partner = Partner
# { $shown } is the follower count already shortened, such as "1.2K"
card-hovers-followers =
    { $count ->
        [one] { $shown } Follower
       *[other] { $shown } Follower
    }
# { $uptime } is how long the stream has been live, such as "2h 5m"
card-hovers-live-for = Seit { $uptime } live
tag-page-remove-tag = { $tag } entfernen
# { $name } is the sender and { $channel } the channel name; the name is shown bold
streamnook-alert-toast-headline = <name>{ $name }</name> in #{ $channel }
mention-notify-dispatch-view = Ansehen
mention-notify-dispatch-reply = { $sender } hat dir in { $channel } geantwortet
mention-notify-dispatch-gift = { $sender } hat dir in { $channel } ein Sub geschenkt
# A watched word was said in the channel
mention-notify-dispatch-word = { $sender } in { $channel }
mention-notify-dispatch-mention = { $sender } hat dich in { $channel } erwähnt
# { $name } is the StreamNook member and { $channel } the channel they wrote in
streamnook-user-alert-dispatch-headline = { $name } in #{ $channel }
streamnook-user-alert-dispatch-view = Ansehen
use-inbox-focus-missing = Diese Erwähnung ist nicht mehr in deinem Posteingang
# Said after the sender's name in a card, such as "Anna mentioned you"
mention-context-card-kind-mention = hat dich erwähnt
# Said after the sender's name in a card, such as "Anna replied to you"
mention-context-card-kind-reply = hat dir geantwortet
# Said after the sender's name in a card, such as "Anna matched a highlight"
mention-context-card-kind-word = hat eine Hervorhebung ausgelöst
# Said after the sender's name in a card, such as "Anna gifted you a sub"
mention-context-card-kind-gift = hat dir ein Sub geschenkt
mention-context-card-older = Älter als der Chatverlauf
mention-context-card-fold = Auf eine Zeile einklappen
mention-context-card-removed = Nachricht von einem Moderator gelöscht
mention-pins-paused-tip = Pausiert. Die Zeit einer Anheftung läuft, solange du StreamNook benutzt.
mention-pins-paused = Pausiert
# Screen reader label of a pinned mention row; { $name } is the sender
mention-pins-open-reply = { $name } hat dir geantwortet. Öffnen
# Screen reader label of a pinned mention row; { $name } is the sender
mention-pins-open-mention = { $name } hat dich erwähnt. Öffnen
mention-pins-dismiss = Diese angeheftete Erwähnung schließen
mention-pins-count =
    { $count ->
        [one] 1 angeheftete Erwähnung
       *[other] { $count } angeheftete Erwähnungen
    }
# { $count } pinned mentions, then how many more cards are folded into the stack
mention-pins-count-more =
    { $count ->
        [one] 1 angeheftete Erwähnung
       *[other] { $count } angeheftete Erwähnungen
    } · { $more ->
        [one] 1 weitere Karte
       *[other] { $more } weitere Karten
    }
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-mention = hat dich erwähnt in
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-reply = hat dir geantwortet in
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-word = hat eine Hervorhebung ausgelöst in
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-gift = hat dir ein Sub geschenkt in
mentions-list-unmute = Stummschaltung dieses Chats aufheben
mentions-list-mute = Diesen Chat stummschalten
mentions-list-removed = Nachricht von einem Moderator gelöscht
mentions-list-you-whispered = du hast geflüstert
mentions-list-whispered-you = hat dir zugeflüstert
# Number of unread whispers in a conversation, such as "3 new"
mentions-list-new = { $count } neu
mentions-list-mark-read = Als gelesen markieren
mentions-list-title = Posteingang
mentions-list-clear-confirm = Erwähnungen löschen und Flüsternachrichten ausblenden?
mentions-list-mark-all-read = Alle als gelesen markieren
mentions-list-empty-title = Hier ist noch nichts
mentions-list-empty-body = Erwähnungen, Antworten und Flüsternachrichten erscheinen hier.
# { $shown } is a short viewer count such as "1.2K"; the number is shown stronger than the word
channel-result-row-watching = <count>{ $shown }</count> <rest>Zuschauer</rest>
channel-result-row-live = Live
channel-result-row-offline = Offline
# { $shortcut } is a key combination such as "Ctrl+Enter"
channel-result-row-add-multinook-tip = Zu MultiNook hinzufügen ({ $shortcut })
channel-result-row-add-multinook = Zu MultiNook hinzufügen
# { $platforms } is a list of platform names, such as "Twitch and Kick"
account-stack-signed-in-to = Angemeldet bei { $platforms }
account-stack-sign-in-again = Erneut anmelden
account-stack-accounts = Konten
# Status of a connected account whose sign-in ran out
account-stack-expired = Abgelaufen
account-stack-reconnect = Neu verbinden
account-stack-your-clips = Deine Clips
account-stack-manage = Konten verwalten
drop-preview-kind-badge = Chat-Abzeichen
drop-preview-kind-emote = Emote
drop-preview-kind-item = Spielobjekt
drop-preview-minutes-left = noch { $count } Min.
drop-preview-to-go-minutes = noch { $minutes } Min.
drop-preview-to-go-hours-minutes = noch { $hours } Std. { $minutes } Min.
drop-preview-to-go-hours = noch { $hours } Std.
# { $channel } is the channel being watched for the drop
drops-preview-card-watching = Schaut { $channel }
# Shown after the minutes watched, such as "30 / 60 min"
drops-preview-card-required-minutes = { $count } Min.
# Which reward in a campaign is being earned, such as "2 of 4"
drops-preview-card-tier-of = { $index } von { $total }
drops-preview-card-rewards =
    { $count ->
        [one] 1 Belohnung
       *[other] { $count } Belohnungen
    }
drops-preview-card-all = Alle Drops
# { $shortcut } is a key combination such as "Ctrl+K"
title-bar-search-tip = Suchen ({ $shortcut })
window-actions-return-multinook = Zurück zu MultiNook
window-actions-enter-multinook = MultiNook öffnen
window-actions-open-multichat = MultiChat öffnen
window-actions-stream-queue = Stream-Warteschlange
window-caption-buttons-minimize = Minimieren
window-caption-buttons-restore = Wiederherstellen
window-caption-buttons-maximize = Maximieren
# { $query } is the text typed into the tag search box
category-search-box-matching = Tags passend zu „{ $query }“
category-search-box-suggested = Vorgeschlagene Tags
# { $tag } is the text the person typed, offered as a tag to filter by; it is shown bold
category-search-box-filter-by-tag = Nach Tag filtern <tag>„{ $tag }“</tag>
glass-select-placeholder = Auswählen …
hype-train-chip-name = Hype Train
# { $name } is the hype train's name and { $level } its level number
hype-train-chip-level = { $name } Level { $level }
# { $query } is the text typed into the tag search box
stream-tag-search-box-matching = Tags passend zu „{ $query }“
whisper-view-delivery-sending = Wird gesendet …
whisper-view-delivery-sent = Gesendet
whisper-view-delivery-checking = Wird geprüft …
whisper-view-delivery-delivered = Zugestellt
whisper-view-delivery-not-delivered = Nicht zugestellt
# { $count } is the number of characters Twitch kept of the whisper
whisper-view-cut =
    { $count ->
        [one] Twitch hat diese Flüsternachricht auf 1 Zeichen gekürzt.
       *[other] Twitch hat diese Flüsternachricht auf { $count } Zeichen gekürzt.
    }
whisper-view-sync-added =
    { $count ->
        [one] 1 neue Nachricht hinzugefügt
       *[other] { $count } neue Nachrichten hinzugefügt
    }
whisper-view-sync-up-to-date = Auf dem neuesten Stand
whisper-view-sync-partial = Einige ältere Nachrichten liegen noch bei Twitch
whisper-view-sync-still-running = Synchronisierung läuft noch …
whisper-view-sync-no-session = Melde dich bei Twitch an, um deine Flüsternachrichten zu laden
whisper-view-sync-wrong-session = Melde dich erneut bei twitch.tv an, um deine Flüsternachrichten zu laden
# { $reason } is the reason the refresh failed, as given by Twitch
whisper-view-sync-failed = Aktualisieren fehlgeschlagen: { $reason }
# { $time } is a clock time, such as "9:41 PM"
whisper-view-today = Heute · { $time }
whisper-view-yesterday = Gestern
whisper-view-live = Live
# { $shown } is the viewer count already shortened, such as "1.2K"
whisper-view-watching =
    { $count ->
        [one] { $shown } Zuschauer
       *[other] { $shown } Zuschauer
    }
whisper-view-syncing = Synchronisierung mit Twitch …
whisper-view-synced = Mit Twitch synchronisiert
whisper-view-synced-just-now = Gerade eben mit Twitch synchronisiert
whisper-view-synced-minutes-ago = Vor { $minutes } Min. mit Twitch synchronisiert
# { $reason } is why the whisper was not delivered, as given by Twitch
whisper-messages-not-delivered-reason = Nicht zugestellt. { $reason }
whisper-messages-discard = Verwerfen
whisper-messages-deleted = Nachricht gelöscht
# Marks a whisper that was edited after it was sent
whisper-messages-edited = Bearbeitet
# { $name } is the name of a 7TV emote that is not listed publicly
whisper-parts-unlisted-tip = { $name } · Nicht gelistetes 7TV-Emote · Zum Anzeigen klicken
whisper-parts-unlisted-aria = Nicht gelistetes 7TV-Emote { $name } anzeigen

# Root components: user profile card, video player, viewers, whispers, watch streaks
vod-card-marks-watched = Angesehen
vod-card-marks-watched-percent = { $percent } % angesehen
vod-card-marks-live-now = Jetzt live
vod-chapters-menu-title = Kapitel
watch-streak-banner-failed = Das hat nicht geklappt. Versuch es noch einmal.
watch-streak-banner-shared = Deine Watch-Streak wurde geteilt
watch-streak-banner-sharing = Deine Watch-Streak wird geteilt
watch-streak-banner-sends-next = Sie wird mit deiner nächsten Nachricht gesendet
watch-streak-banner-cancel = Teilen abbrechen
watch-streak-banner-title = Watch-Streak
watch-streak-banner-streams =
    { $count ->
        [one] { $count } Stream
       *[other] { $count } Streams
    }
watch-streak-banner-bonus = +{ $points } Punkte fürs Teilen
watch-streak-banner-dismiss = Watch-Streak ausblenden
watch-streaks-panel-share-refused = Twitch hat das Teilen der Streak gerade nicht akzeptiert.
watch-streaks-panel-claim-failed = Die Watch-Streak konnte nicht eingelöst werden.
watch-streaks-panel-checking = Live-Kanäle, denen du folgst, und Favoriten werden geprüft ...
watch-streaks-panel-empty-title = Gerade keine aktiven Streaks
watch-streaks-panel-empty-body = Aktive Streaks deiner Live-Kanäle, denen du folgst, und deiner Favoriten erscheinen hier, damit du sie mit einem Klick einlösen kannst.
# Shown right after the streak number, so it continues "5" as "5-stream watch streak"
watch-streaks-panel-streak-suffix = -Stream-Streak
watch-streaks-panel-claim-bonus = +{ $points } einlösen
watch-streaks-panel-claim = Einlösen
watch-streaks-panel-shared = Geteilt
watch-streaks-panel-active = Aktiv
viewers-panel-role-broadcaster = Broadcaster
viewers-panel-role-moderators = Moderatoren
viewers-panel-role-vips = VIPs
viewers-panel-role-viewers = Zuschauer
viewers-panel-subtitle-truncated = { $shown } von { $total } angezeigt. Mods sehen alle.
viewers-panel-subtitle = Alle hier, nach Rolle
viewers-panel-subtitle-loading = Lade, wer im Chat ist
viewers-panel-title = Im Chat
viewers-panel-refresh = Zuschauerliste aktualisieren
viewers-panel-back = Zurück zum Chat
viewers-panel-find = Jemanden suchen
viewers-panel-find-aria = Jemanden in der Zuschauerliste suchen
viewers-panel-matches =
    { $count ->
        [one] { $shown } Treffer
       *[other] { $shown } Treffer
    }
viewers-panel-loading = Zuschauer werden geladen
viewers-panel-reauth-title = Melde dich erneut an, um die Zuschauerliste zu laden.
viewers-panel-reauth-body = Deiner Twitch-Anmeldung fehlt die Berechtigung, zu sehen, wer im Chat ist.
viewers-panel-open-settings = Einstellungen öffnen
viewers-panel-error = Die Zuschauerliste konnte nicht geladen werden.
viewers-panel-no-match = Niemand passt zu diesem Namen.
viewers-panel-empty = Noch niemand da.
whispers-widget-older-failed = Ältere Nachrichten konnten nicht von Twitch geladen werden.
whispers-widget-refresh-failed-reason = Aktualisierung fehlgeschlagen: { $error }
whispers-widget-refresh-failed = Aktualisierung fehlgeschlagen.
whispers-widget-send-failed = Diese Flüsternachricht konnte nicht gesendet werden.
whispers-widget-profile-title = Profil von { $name }
whispers-widget-title = Flüsternachrichten
whispers-widget-search-people = Personen suchen
whispers-widget-search = Flüsternachrichten durchsuchen
whispers-widget-refresh = Von Twitch aktualisieren
whispers-widget-new-whisper = Neue Flüsternachricht
whispers-widget-signed-out = Melde dich bei Twitch an, um deine Flüsternachrichten zu sehen
whispers-widget-no-match = Niemand mit diesem Namen
whispers-widget-loading = Deine Flüsternachrichten werden geladen ...
whispers-widget-empty = Noch keine Unterhaltungen
whispers-widget-start-conversation = Neue Unterhaltung starten
# Start of a conversation preview line: the last whisper was sent by you
whispers-widget-you = Du:
whispers-widget-no-messages = Noch keine Nachrichten
whispers-widget-who = Wem möchtest du flüstern?
whispers-widget-search-someone = Nach jemandem suchen
whispers-widget-nobody-found = Niemand mit diesem Namen gefunden
whispers-widget-open-profile = Profil von { $name } öffnen
whispers-widget-profile = Profil
whispers-widget-older-on-twitch = Ältere Nachrichten sind bei Twitch
whispers-widget-load-older = Ältere laden
whispers-widget-say-hi = Sag Hallo zu { $name }
whispers-widget-emotes = Emotes
whispers-widget-whisper-to = { $name } anflüstern
whispers-widget-send = Senden
whispers-widget-pick = Wähle eine Unterhaltung
video-player-song-toast = ♪ { $title } von { $artist }
video-player-song-toast-album = ♪ { $title } von { $artist } ({ $album })
video-player-song-unknown = Der Song konnte nicht erkannt werden. Versuch es noch einmal, wenn die Musik deutlicher zu hören ist.
video-player-quality-switched = Auf eine Qualität gewechselt, die dieses Gerät abspielen kann
video-player-no-rewind = { $name } hat VODs deaktiviert, daher kann die Übertragung nicht zurückgespult werden
video-player-no-rewind-unnamed = Dieser Kanal hat VODs deaktiviert, daher kann die Übertragung nicht zurückgespult werden
video-player-resumed = Fortgesetzt bei { $time }
video-player-max-streams = Maximal { $max } Streams erreicht
video-player-views-suffix =
    • { $count ->
        [one] { $shown } Aufruf
       *[other] { $shown } Aufrufe
    } • { $date }
video-player-back-to-chat = Zurück zum Chat von { $name }
video-player-back-to-named = Zurück zu { $name }
video-player-back-to-category = Zurück zur Kategorie
video-player-open-profile = Profil von { $name } öffnen
video-player-browse = { $name } durchstöbern
# Shown over the video while Twitch has muted the audio; { $time } is how long the muted stretch lasts
video-player-audio-muted = Ton von Twitch stummgeschaltet · { $time }
video-player-skip-muted = Zu der Stelle springen, an der der Ton zurückkommt
video-player-follow-checking = Folge-Status wird geprüft ...
video-player-follow-processing = Wird verarbeitet ...
video-player-unfollow-armed = Noch einmal drücken, um { $name } zu entfolgen
video-player-unfollow-armed-youtube = Noch einmal drücken, um { $name } nicht mehr zu abonnieren
video-player-unfollow = { $name } entfolgen
video-player-unfollow-youtube = { $name } nicht mehr abonnieren
video-player-follow = { $name } folgen
video-player-follow-youtube = { $name } abonnieren
video-player-gift-tip = Subs an die Community von { $name } verschenken
video-player-gift-tip-youtube = Mitgliedschaft an die Community von { $name } verschenken
video-player-resub-tip =
    { $name } erneut abonnieren ({ $months ->
        [one] { $months } Monat
       *[other] { $months } Monate
    })
video-player-resub-tip-youtube =
    { $name } erneut beitreten ({ $months ->
        [one] { $months } Monat
       *[other] { $months } Monate
    })
video-player-sub-tip = { $name } abonnieren
video-player-sub-tip-youtube = { $name } beitreten
video-player-gift = Subs verschenken
video-player-gift-youtube = Mitgliedschaft verschenken
video-player-resub = Erneut abonnieren
video-player-resub-youtube = Erneut beitreten
video-player-sub = Abonnieren
video-player-sub-youtube = Beitreten
video-player-sub-badge = Abonnenten-Abzeichen
video-player-create-clip = Clip erstellen (Alt+X)
video-player-link-copied = Link kopiert!
video-player-share = { $name } teilen
video-player-clips-vods = Clips & VODs
video-player-add-multinook = Zu MultiNook hinzufügen
video-player-reload = Stream und Chat neu laden
video-player-close-stream = Stream schließen
video-player-open-settings = In den Einstellungen öffnen
video-player-pip-playing = Wiedergabe im Bild-in-Bild
video-player-pip-return = Zurück zum Player
video-player-stopped-reloading = Der Stream wird neu geladen.
video-player-stopped = Der Stream wurde gestoppt und konnte nicht von selbst neu starten.
video-player-reloading = Wird neu geladen
video-player-reload-button = Neu laden
video-player-reconnecting = Warte darauf, dass sich { $name } wieder verbindet
user-profile-card-role-failed = Die Rolle konnte nicht geändert werden. Versuch es noch einmal.
user-profile-card-nickname = Spitzname
user-profile-card-nickname-edit = Spitzname bearbeiten
user-profile-card-nickname-clear = Spitzname entfernen
user-profile-card-nickname-set = Spitzname festlegen
user-profile-card-color = Farbe
user-profile-card-color-override = Chatfarbe überschreiben
user-profile-card-color-reset = Farbe zurücksetzen
user-profile-card-chat-filters = Chatfilter
user-profile-card-hide-here-tip = Betrifft nur deinen eigenen Chat, nur in diesem Kanal
user-profile-card-unhide-here = Hier einblenden
user-profile-card-hide-here = In diesem Kanal ausblenden
user-profile-card-hide-everywhere-tip = Betrifft nur deinen eigenen Chat, in allen Kanälen
user-profile-card-unhide-everywhere = Überall einblenden
user-profile-card-hide-everywhere = Überall ausblenden
user-profile-card-hidden-note = Neue Nachrichten von { $name } erscheinen nicht in deinem Chat.
user-profile-card-follow-failed = { $name } konnte nicht gefolgt werden. Versuch es noch einmal.
user-profile-card-unfollow-failed = { $name } konnte nicht entfolgt werden. Versuch es noch einmal.
user-profile-card-verified-partner = Verifizierter Partner
user-profile-card-unfollow-armed-tip = Noch einmal drücken, um { $name } zu entfolgen
user-profile-card-unfollow-tip = { $name } entfolgen
user-profile-card-follow-tip = { $name } folgen
user-profile-card-unfollow-confirm = Entfolgen?
user-profile-card-unfollow = Entfolgen
user-profile-card-follow = Folgen
user-profile-card-whisper = Flüstern
# The user's own chat history in this channel
user-profile-card-messages = Nachrichten
user-profile-card-join-chat = Chat beitreten
user-profile-card-badges = Abzeichen
user-profile-card-processing = Wird verarbeitet ...
user-profile-card-working = Einen Moment ...
user-profile-card-join-chat-title = Chat beitreten
user-profile-card-open-twitch = Auf Twitch öffnen
user-profile-card-link-copied = Link kopiert!
user-profile-card-show-messages = Letzte Nachrichten anzeigen
user-profile-card-banned = GEBANNT
user-profile-card-back-to-profile = Zurück zum Profil
user-profile-card-history-loading = Chatverlauf · lädt …
user-profile-card-history = Chatverlauf
user-profile-card-reason-no-access = Twitch gibt frühere Nachrichten eines Zuschauers nur an Moderatoren dieses Kanals weiter.
user-profile-card-reason-reconnect = Verbinde dein Twitch-Konto erneut, um Nachrichten aus dem Twitch-Verlauf zu laden.
user-profile-card-reason-failed = Twitch konnte für ältere Nachrichten nicht erreicht werden.
user-profile-card-reason-new-messages = Neue Nachrichten dieses Nutzers erscheinen hier.
user-profile-card-reason-none = Für diesen Kanal sind keine früheren Nachrichten verfügbar.
user-profile-card-no-messages = Keine Nachrichten gefunden
user-profile-card-today = Heute
user-profile-card-yesterday = Gestern
user-profile-card-joined-kick = Bei Kick seit
user-profile-card-following-since = Folgt seit
user-profile-card-subscribed = Abonniert
user-profile-card-months =
    { $count ->
        [one] { $count } Monat
       *[other] { $count } Monate
    }
user-profile-card-followers = Follower
user-profile-card-status = Status
user-profile-card-banned-here = In diesem Kanal gebannt
user-profile-card-subscribers = Abonnenten
# Months of a Kick subscription, shown on its badge
user-profile-card-badge-months = · { $months } Mon.
user-profile-card-open-on = Auf { $provider } öffnen
# { $provider } is a platform name such as Twitch
user-profile-card-joined = Bei { $provider } seit
user-profile-card-hidden = Versteckt
user-profile-card-following = Folgt
user-profile-card-not-following = Folgt nicht
# How many channels this person follows
user-profile-card-follows = Folgt
user-profile-card-follows-channels =
    { $count ->
        [one] { $shown } Kanal
       *[other] { $shown } Kanäle
    }
user-profile-card-chatters-tip = Personen, die gerade im eigenen Chat dieses Nutzers sind
user-profile-card-chatters = Chatter
user-profile-card-last-live = Zuletzt live
user-profile-card-note = Private Notiz
user-profile-card-note-saving = Wird gespeichert …
user-profile-card-note-private = Nur du siehst das
user-profile-card-note-placeholder = Notiz zu dieser Person hinzufügen …
user-profile-card-moderator = Moderator
user-profile-card-since = seit { $date }
user-profile-card-mod-actions = Moderationsaktionen
user-profile-card-yt-timeout = Timeout
user-profile-card-yt-timeout-tip = Timeout (YouTube legt die Dauer fest)
user-profile-card-yt-hide-tip = Diesen Nutzer dauerhaft aus dem Chat ausblenden
user-profile-card-yt-unhide = Einblenden
user-profile-card-yt-unhide-tip = Diesen Nutzer wieder in den Chat lassen
user-profile-card-yt-hide-armed = Noch einmal drücken zum Ausblenden
user-profile-card-kick-timeout-10m = 10 Minuten Timeout
user-profile-card-kick-timeout-24h = 24 Stunden Timeout
user-profile-card-kick-ban = Bannen
user-profile-card-kick-ban-tip = Dauerhaft bannen
user-profile-card-kick-unban = Entbannen
user-profile-card-kick-unban-tip = Bann oder Timeout aufheben
user-profile-card-kick-ban-armed = Noch einmal drücken zum Bannen
user-profile-card-blocked-owner = Das ist der Kanalinhaber, hier gibt es nichts zu moderieren.
user-profile-card-blocked-mod = Twitch erlaubt es nicht, dass ein Moderator gegen einen anderen vorgeht. Das kann nur der Broadcaster.
user-profile-card-unmod = Mod entfernen
user-profile-card-mod = Mod
user-profile-card-unmod-tip = { $name } als Moderator entfernen
user-profile-card-mod-tip = { $name } zum Moderator machen
user-profile-card-unmod-done = { $name } als Moderator entfernt
user-profile-card-mod-done = { $name } ist jetzt Moderator
user-profile-card-unvip = VIP entfernen
user-profile-card-vip = VIP
user-profile-card-unvip-tip = VIP von { $name } entfernen
user-profile-card-vip-tip = { $name } VIP geben
user-profile-card-unvip-done = VIP von { $name } entfernt
user-profile-card-vip-done = { $name } ist jetzt VIP
user-profile-card-close = Profil schließen

# Chat header, filters and chat panels
chat-filter-strip-reset-profile = Profil { $name } zurücksetzen
chat-filter-strip-remove-filter = Filter { $name } entfernen
chat-header-arrange-save-failed = Chat-Leiste konnte nicht gespeichert werden
chat-header-arrange-move = { $name } verschieben
chat-header-arrange-list-label = Was die Leiste zeigt
chat-header-arrange-dialog-label = Leiste über dem Chat bearbeiten
chat-header-arrange-title = Diese Leiste bearbeiten
chat-header-arrange-hidden-note = Die Leiste ist ausgeblendet, der Chat beginnt also ganz oben.
chat-header-arrange-hint = Schalte ein, was du willst. Zieh am Griff, um die Reihenfolge zu ändern.
chat-header-arrange-show-bar = Leiste anzeigen
chat-header-arrange-hide-bar = Leiste ausblenden
chat-header-arrange-restore-note = Nach dem Schließen holst du sie unter Einstellungen > Chat > Chat-Kopf zurück.
chat-header-menu-more-actions = Weitere Chat-Aktionen
# Slow mode wait between messages, in seconds
chat-modes-group-length-seconds = { $count } s
chat-modes-group-any-follower = Alle Follower
# Followers-only mode: how long someone must have followed, in minutes
chat-modes-group-length-minutes = { $count } Min.
chat-modes-group-title = Chat-Modi
# $name is a chat mode such as Slow mode
chat-modes-group-length-label = Dauer: { $name }
chat-modes-group-shield-confirm = Schutzmodus einschalten?
chat-modes-group-shield-detail = Er kann den Chat leeren und jeden Modus verschärfen.
chat-modes-group-shield-mode = Schutzmodus
chat-overlay-stack-more =
    { $count ->
        [one] { $count } weitere Karte
       *[other] { $count } weitere Karten
    }
chat-profile-popover-tooltip = Chat-Profil: { $name }
chat-profile-popover-tooltip-auto = Chat-Profil: { $name } (Auto)
chat-profile-popover-tooltip-default = Chat-Profil: Standard
chat-profile-popover-title = Chat-Profil
chat-profile-popover-list-label = Chat-Profile
chat-profile-popover-close = Chat-Profile schließen
chat-profile-popover-follow-global = Globalem folgen ({ $name })
chat-profile-popover-follow-global-note = Nutzt in jedem Chat das Profil, das du global wählst
chat-profile-popover-default-note = Deine normalen Chat-Einstellungen
# Tag on a profile that was picked automatically
chat-profile-popover-auto = Auto
chat-profile-popover-manage = Profile verwalten...
chat-search-bar-hint-from = Nachrichten eines Nutzers (mehrere mit Komma)
chat-search-bar-hint-is = Nachrichtenart: sub, highlighted, system, first-msg, cheer-msg, redemption, reply, shared, deleted, mention
chat-search-bar-hint-badge = Absender trägt ein Abzeichen, z. B. badge:moderator
chat-search-bar-hint-link = Nachrichten mit einem Link
chat-search-bar-hint-regex = Regulärer Ausdruck (bei Leerzeichen in Anführungszeichen)
chat-search-bar-hint-not = Nächstes Wort ausschließen, z. B. !from:nightbot
chat-search-bar-hint-in = Auf einen Kanal beschränken, z. B. in:forsen
chat-search-bar-failed = Suche fehlgeschlagen
# Small tags on a search result that could not be jumped to
chat-search-bar-miss-filtered = gefiltert
chat-search-bar-miss-hidden = ausgeblendet
chat-search-bar-miss-not-in-view = nicht sichtbar
chat-search-bar-scope-channel = in #{ $channel }
chat-search-bar-scope-all = in jedem offenen Chat
chat-search-bar-count-capped = { $count }+ Treffer
chat-search-bar-count =
    { $count ->
        [one] { $count } Treffer
       *[other] { $count } Treffer
    }
chat-search-bar-title = Chat durchsuchen
# Next to the Enter and Esc key caps: what Enter does
chat-search-bar-jump = springen
chat-search-bar-close = Suche schließen
chat-search-bar-placeholder = Wort, Name oder Filter eingeben
chat-search-bar-input-label = Chat-Nachrichten durchsuchen
chat-search-bar-empty = Im letzten Verlauf passt nichts.
chat-translate-button-translating-to = Übersetze nach { $language }
chat-translate-button-translating = Übersetze in deine Sprache
chat-translate-button-title = Chat übersetzen
chat-translate-button-getting = { $name } wird geladen, { $percent }%
chat-translate-button-removed = { $name } ist nicht auf diesem Gerät
chat-translate-button-failed = { $name } konnte nicht geladen werden
chat-translate-button-removed-note = { $name } ist nicht auf diesem Gerät.
chat-translate-button-every-chat = Jeden Chat übersetzen
chat-translate-button-this-chat = Diesen Chat übersetzen
chat-translate-button-shows-in = Neue Nachrichten erscheinen auf { $language }
chat-translate-button-shows-in-yours = Neue Nachrichten erscheinen in deiner Sprache
chat-translate-button-download = Herunterladen
chat-translate-button-into = Nach
chat-translate-button-into-label = Übersetzen nach
chat-translate-button-change-failed = Sprache konnte nicht geändert werden
chat-translate-button-from = Von
chat-view-button-closet = Garderobe und Abzeichen
chat-view-button-profile = Chat-Profil
chat-view-button-filter = Filter
chat-view-button-filters-count = { $count } Filter
chat-view-button-look = Look und Filter
chat-view-button-look-detail = Look und Filter: Garderobe und Abzeichen, Chat-Profil, Filter
cheer-bar-sending =
    { $count ->
        [one] Cheere { $amount } Bit ...
       *[other] Cheere { $amount } Bits ...
    }
cheer-bar-cheering =
    { $count ->
        [one] Cheere { $amount } Bit
       *[other] Cheere { $amount } Bits
    }
# $amount is the number of bits still available
cheer-bar-left = { $amount } übrig
cheer-bar-get-bits = Bits holen
cheer-bar-without-message = Cheer ohne Nachricht senden
cheer-bar-cheer-amount = { $amount } cheeren
cheer-bar-remove = Cheer entfernen
# The Closet holds saved looks: badges, paint and name color together
closet-looks-wearing-label = Aktiv: { $name }
closet-looks-wear-label = { $name } anlegen
closet-looks-wearing = Aktiv
closet-looks-delete-label = { $name } löschen
closet-looks-read-failed = Dein aktueller Look konnte nicht gelesen werden. Versuche es erneut.
closet-looks-saved = „{ $name }“ in deiner Garderobe gespeichert.
closet-looks-intro = Ein Look vereint deine Abzeichen, deinen Paint und deine Namensfarbe. Speichere den, den du gerade trägst, probiere Neues aus und wechsle jederzeit zurück.
closet-looks-list-label = Gespeicherte Looks
closet-looks-full = Deine Garderobe ist voll ({ $max })
closet-looks-name-label = Name des neuen Looks
closet-looks-save-label = Aktuellen Look speichern
closet-looks-save = Diesen Look speichern
command-autocomplete-title = Chat-Befehle
# Follows the Tab key cap
command-autocomplete-to-select = zum Auswählen
command-menu-rail-all = Alle Befehle
command-menu-blurb-all = Jeder Befehl, wobei die abgeblendet sind, für die du in diesem Kanal eine Rolle brauchst.
command-menu-rail-everyone = Alle
command-menu-blurb-everyone = Befehle, die jeder Zuschauer nutzen kann.
command-menu-rail-moderator = Moderator
command-menu-blurb-moderator = Banns, Timeouts, Anheftungen und AutoMod-Begriffe.
command-menu-rail-chat-modes = Chat-Modi
command-menu-blurb-chat-modes = Langsam-, Nur-Follower-, Nur-Abo- und Nur-Emote-Modus.
command-menu-rail-engagement = Interaktion
command-menu-blurb-engagement = Ankündigungen und Shoutouts.
command-menu-rail-channel = Kanal
command-menu-blurb-channel = Umfragen, Vorhersagen, Titel und Kategorie.
command-menu-rail-broadcaster = Streamer
command-menu-blurb-broadcaster = Raids, Werbung, Marker und dein Team.
command-menu-rail-7tv-editor = 7TV-Editor
command-menu-blurb-7tv-editor = Emotes im 7TV-Set dieses Kanals hinzufügen, entfernen und umbenennen.
command-menu-rail-custom = Deine Befehle
command-menu-blurb-custom = Eigene Befehle aus Einstellungen, Chat, Eigene Befehle.
command-menu-who-everyone = Jeder kann das nutzen
command-menu-who-mods = Moderatoren und der Streamer
command-menu-who-channel = Der Streamer, Editoren und Moderatoren
command-menu-who-broadcaster = Nur der Streamer
command-menu-who-7tv-editor = Editoren dieses Kanals auf 7TV
command-menu-who-custom = Dein eigener Befehl
# Small tags on a command you cannot use here
command-menu-tag-broadcaster = Streamer
command-menu-tag-mods = Mods
command-menu-needs-broadcaster = Erfordert den Streamer in diesem Kanal
command-menu-needs-moderator = Erfordert Moderatorstatus in diesem Kanal
command-menu-search-placeholder = Befehle suchen oder beschreiben, was du tun willst
command-menu-back-to-chat = Zurück zum Chat-Feld
command-menu-more-room = Mehr Platz
command-menu-shrink = Befehlsmenü verkleinern
command-menu-expand = Befehlsmenü vergrößern
command-menu-empty = Nichts passt. Probiere ein Wort für das, was du tun willst, etwa ban, slow oder reminder.
command-menu-runs-local-short = Läuft nur in StreamNook, nichts geht an den Chat
command-menu-sent-to-twitch-short = An Twitch gesendet
command-menu-put-in-chat-box = In das Chat-Feld einfügen
command-menu-enter-puts = Enter oder Klick fügt /{ $name } ins Feld ein
command-menu-put-in-box = /{ $name } ins Feld einfügen
command-menu-who-label = Wer es nutzen kann
command-menu-where-label = Wo es läuft
command-menu-runs-local-long = Nur innerhalb von StreamNook. Nichts wird an den Chat-Server gesendet.
command-menu-sent-to-twitch-long = Wird als Chat-Befehl an Twitch gesendet.
command-menu-examples = Beispiele
command-menu-try-one = Probier eins aus
command-menu-insert = Einfügen
command-menu-pick-prompt = Wähle links einen Befehl, um mehr darüber zu lesen.
command-menu-count =
    { $count ->
        [one] { $count } Befehl
       *[other] { $count } Befehle
    }
command-menu-count-match =
    { $count ->
        [one] { $count } Befehl passt
       *[other] { $count } Befehle passen
    }
command-menu-label = Chat-Befehle
chat-identity-popover-twitch-badge-failed = Twitch-Abzeichen konnte nicht gewechselt werden: { $error }
chat-identity-popover-seventv-badge-failed = 7TV-Abzeichen konnte nicht gewechselt werden: { $error }
chat-identity-popover-seventv-paint-failed = 7TV-Paint konnte nicht gewechselt werden: { $error }
chat-identity-popover-color-failed = Chat-Farbe konnte nicht geändert werden: { $error }
chat-identity-popover-channel-badge-failed = Kanal-Abzeichen konnte nicht gewechselt werden
chat-identity-popover-role-badge-failed = Rollen-Abzeichen konnte nicht gewechselt werden
chat-identity-popover-closet-tooltip = Garderobe: Look ändern
chat-identity-popover-title = Garderobe und Abzeichen
chat-identity-popover-close = Chat-Identität schließen
# Follows your name: "<name>: how you look in chat"
chat-identity-popover-preview-note = : so siehst du im Chat aus
chat-identity-popover-tabs-label = Look ändern
chat-identity-popover-closet-tab = Garderobe
chat-identity-popover-closet-tab-count = Garderobe ({ $count })
chat-identity-popover-one-at-a-time = Einzeln
chat-identity-popover-search-placeholder = Abzeichen und Paints suchen ...
chat-identity-popover-search-label = Abzeichen und Paints suchen
chat-identity-popover-this-channel = Dieser Kanal
chat-identity-popover-drops-sign-in = Drops-Anmeldung nötig
chat-identity-popover-using-global = Global aktiv
chat-identity-popover-loading-channel = Kanal-Abzeichen werden geladen
chat-identity-popover-channel-load-failed = Abzeichen von #{ $channel } konnten nicht geladen werden.
chat-identity-popover-channel-sign-in = Melde dich bei Drops an, um ein Abzeichen für #{ $channel } zu wählen.
chat-identity-popover-channel-role = Kanalrolle
chat-identity-popover-role-badge-label = Rollen-Abzeichen: { $name }
chat-identity-popover-channel-badge = Kanal-Abzeichen
chat-identity-popover-use-global-tooltip = Globales Twitch-Abzeichen in #{ $channel } nutzen
chat-identity-popover-use-global-label = Globales Abzeichen in { $channel } nutzen
chat-identity-popover-global = Global
chat-identity-popover-badge-channel-only = { $title } · #{ $channel }
chat-identity-popover-badge-override = { $title } (nur in #{ $channel })
chat-identity-popover-badge-in-channel-label = { $title } in { $channel }
chat-identity-popover-using-global-note = Dein globales Abzeichen ist aktiv. In #{ $channel } hast du noch keine kanalspezifischen Abzeichen erhalten.
chat-identity-popover-hide-overrides = Globale Überschreibungen für #{ $channel } ausblenden
chat-identity-popover-show-overrides = Abzeichen nur für diesen Kanal ({ $count })
chat-identity-popover-no-matching-channel = Keine passenden Abzeichen für #{ $channel }.
chat-identity-popover-no-channel-badges = In #{ $channel } hast du noch keine Kanal-Abzeichen erhalten.
chat-identity-popover-global-twitch-badge = Globales Twitch-Abzeichen
chat-identity-popover-twitch-badge = Twitch-Abzeichen
chat-identity-popover-overridden = Überschrieben in #{ $channel }
chat-identity-popover-twitch-sign-in = Melde dich bei Drops an, um ein Twitch-Abzeichen zu wählen.
chat-identity-popover-no-matching-twitch = Keine passenden Twitch-Abzeichen.
chat-identity-popover-seventv-badge = 7TV-Abzeichen
chat-identity-popover-connect-seventv = 7TV verbinden
chat-identity-popover-no-seventv-badge = Kein 7TV-Abzeichen
chat-identity-popover-seventv-sub-required = { $title } (7TV-Abo nötig)
chat-identity-popover-seventv-paint = 7TV-Paint
chat-identity-popover-chat-color = Chat-Farbe
chat-identity-popover-custom-color = Eigene Farbe { $color }
chat-identity-popover-customize-profile = Profil anpassen
chat-identity-popover-manage-closet = Garderobe verwalten

# Chat panel: automations, AutoMod, badges, bits, combined chat, tools, wallet, filters, chat dock
automation-dot-on = Automationen sind hier aktiv
automation-dot-waiting = Automationen warten auf StreamNook
automod-queue-strip-blocked-terms = Gesperrter Begriff: { $terms }
automod-queue-strip-blocked-term = Gesperrter Begriff
automod-queue-strip-category-level = { $category } · Stufe { $level }
automod-queue-strip-held =
    { $count ->
        [one] Nachricht von AutoMod zurückgehalten
       *[other] Nachrichten von AutoMod zurückgehalten
    }
automod-queue-strip-allow-tip = Die Nachricht wird gepostet
automod-queue-strip-deny-tip = Die Nachricht wird verworfen
automod-queue-strip-allow = Zulassen
automod-queue-strip-deny = Ablehnen
badge-fold-more-count =
    { $count ->
        [one] { $count } weiteres Abzeichen
       *[other] { $count } weitere Abzeichen
    }
badge-fold-more-badges = Weitere Abzeichen
badge-hover-card-click-details = Für Details klicken
bits-pane-pick-range = Wähle { $min } bis { $max } Bits.
bits-pane-hint-min = Cheers beginnen hier bei { $min } Bits. Wähle ein Cheermote zum Hinzufügen; vor dem Ausgeben wirst du gefragt.
bits-pane-hint = Wähle ein Cheermote zum Hinzufügen. Vor dem Ausgeben wirst du gefragt.
bits-pane-amount-label = Bits pro Cheer
bits-pane-add-tip = { $cheer } hinzufügen
bits-pane-unit = Bits
bits-pane-sign-in = Melde dich bei Twitch an, um deine Bits zu sehen
bits-pane-get-bits = Bits holen
bits-pane-not-loaded = Die Cheermotes dieses Kanals sind noch nicht geladen.
bits-pane-amount = Menge
bits-pane-this-channel = Dieser Kanal
bits-pane-cheermotes = Cheermotes
blend-bar-platform = Plattform
blend-bar-placeholder-kick = Kick-Kanalname oder Link
blend-bar-placeholder-youtube = @Handle oder Kanal-Link
blend-bar-placeholder-tiktok = TikTok-@Handle oder LIVE-Link
blend-bar-placeholder-twitch = Twitch-Benutzername oder Link
blend-bar-placeholder-default = Kanalname oder Link
blend-bar-already-platform = Dieser Chat gehört schon zu { $platform }. Verknüpfe den Kanal des Streamers auf einer anderen Plattform.
blend-bar-cannot-combine = Der Chat von { $platform } lässt sich hier nicht kombinieren. Versuche { $options }.
blend-bar-stray-link = Dieser Link nennt keinen Kanal auf { $platforms }.
blend-bar-already-combined = Bereits mit diesem Chat kombiniert.
blend-bar-looking-up = Suche { $channel } auf { $platform }
blend-bar-live-title = Live: { $title }
blend-bar-live-now = Jetzt live
blend-bar-offline = Offline
blend-bar-platform-channel = { $platform }-Kanal
blend-bar-missing = Kein { $platform }-Kanal namens { $channel }.
blend-bar-channel-on = <name>{ $channel }</name> auf { $platform }
blend-bar-intro = Seine Nachrichten erscheinen in diesem Chat, jeweils mit seiner Plattform markiert.
blend-bar-combine-chat = Chat kombinieren
blend-bar-link = Verknüpfen
blend-bar-linked = Verknüpft
blend-bar-unlink = { $name } auf { $platform } trennen
blend-bar-suggest-live-title = Live auf { $platform }: { $title }
blend-bar-suggest-live = Live auf { $platform }
blend-bar-suggest-offline = Auf { $platform }, gerade offline
blend-bar-combine-tip = Derselbe Streamer: den { $platform }-Chat mit diesem kombinieren
blend-bar-combine = Kombinieren
blend-bar-not-them-tip = Falscher Kanal. Dieser { $platform }-Kanal wird nicht noch einmal vorgeschlagen.
blend-bar-not-them = Nicht er
blend-bar-same-streamer = Derselbe Streamer woanders?
blend-bar-hide-tip = Ausblenden. Sie bleiben hinter dem + in der Kopfzeile.
blend-bar-link-different = Anderen Kanal verknüpfen
blend-sources-chat-from-platform = Chat von { $platform }
blend-sources-combined-list = Kombinierter Chat: { $platforms }
blend-sources-take-a-look = Streamt auch auf { $platforms }? Schau mal rein
blend-sources-combine = Chat einer anderen Plattform kombinieren
blend-sources-menu = Quellen des kombinierten Chats
blend-sources-chat-from = Chat von
blend-sources-combined = Kombiniert
blend-sources-combined-desc = Alle Chats in einem
blend-sources-off-in-settings = { $platform } ist in den Einstellungen aus
blend-sources-chat-only = Nur { $platform }-Chat
blend-sources-in-this-chat = In diesem Chat
blend-sources-also-streaming = Streamt auch auf { $platforms }?
blend-sources-link-another = Weiteren Kanal verknüpfen
blocked-terms-sheet-block-phrase = Ausdruck sperren
blocked-terms-sheet-placeholder = Ein Wort oder Ausdruck
blocked-terms-sheet-block = Sperren
blocked-terms-sheet-wildcard = Mit * fängst du jede Form eines Wortes ab, zum Beispiel spam*.
blocked-terms-sheet-length = 2 bis 500 Zeichen.
blocked-terms-sheet-search = Gesperrte Begriffe durchsuchen
blocked-terms-sheet-search-count =
    { $count ->
        [one] { $count } Begriff durchsuchen
       *[other] { $count } Begriffe durchsuchen
    }
blocked-terms-sheet-loading = Gesperrte Begriffe werden geladen…
blocked-terms-sheet-empty = In diesem Kanal gibt es noch keine gesperrten Begriffe.
blocked-terms-sheet-empty-note = Nachrichten mit einem gesperrten Ausdruck erreichen den Chat nie.
blocked-terms-sheet-no-match = Nichts passt zu „{ $query }“.
blocked-terms-sheet-remove-term = { $term } entfernen
channel-tools-menu-mod-room-unread = { $count } ungelesen im Mod-Raum
channel-tools-menu-tools-collecting = Werkzeuge (sammelt Drops für { $game })
channel-tools-menu-tools = Werkzeuge
channel-tools-menu-with-parts = Kanalwerkzeuge, { $parts }
channel-tools-menu-channel-tools = Kanalwerkzeuge
channel-tools-menu-back = Zurück zu den Werkzeugen
channel-tools-menu-blocked-terms = Gesperrte Begriffe
channel-tools-menu-unban-requests = Entbannungsanfragen
channel-tools-menu-open-larger = Größer öffnen
channel-tools-menu-drops = Drops
channel-tools-menu-collect-drops = Drops für { $game } sammeln
channel-tools-menu-your-channel = Dein Kanal
channel-tools-menu-channel = Kanal
channel-tools-menu-chat-modes = Chat-Modi
channel-tools-menu-reading = Lese den Chat-Status…
channel-tools-menu-modes-failed = Chat-Modi konnten nicht gelesen werden
channel-tools-menu-moderation = Moderation
channel-tools-menu-mod-room = Mod-Raum
channel-tools-menu-mod-room-detail = Verschlüsselter Mod-Chat
channel-tools-menu-your-settings = Deine Einstellungen
channel-tools-menu-mod-logs-pane = Mod-Protokoll-Fenster
channel-tools-menu-manage-7tv = 7TV-Emotes verwalten
channel-tools-menu-mod-log-settings = Mod-Protokoll-Einstellungen
channel-wallet-channel-points = Kanalpunkte
channel-wallet-bits-unit = Bits
channel-wallet-bonus = Bonus
channel-wallet-points-label = { $amount } { $name }
channel-wallet-points-name = Kanalpunkte
channel-wallet-bits-label = { $amount } Bits
channel-wallet-claim-bonus = Bonuspunkte abholen
channel-wallet-claim-aria = Kanalpunkte-Bonus abholen
channel-wallet-wallet = Wallet
channel-wallet-wallet-with = Wallet: { $label }
channel-wallet-points = Punkte
channel-wallet-loading-bits = Bits werden geladen
charity-stack-card-open-failed = Die Spendenseite von Twitch ließ sich nicht öffnen. Versuche es erneut.
charity-stack-card-donate-to = An { $charity } spenden
charity-stack-card-donate = Spenden
charity-stack-card-fold = Auf eine Zeile einklappen
chat-filter-popover-mods-only = Nur Mods
chat-filter-popover-mods = Mods
chat-filter-popover-subs-only = Nur Subs
chat-filter-popover-subs = Subs
chat-filter-popover-hide-bots = Bots ausblenden
chat-filter-popover-no-bots = Ohne Bots
chat-filter-popover-hide-commands = Befehle ausblenden
chat-filter-popover-no-cmds = Ohne Befehle
chat-filter-popover-filters-count =
    { $count ->
        [one] { $count } Filter
       *[other] { $count } Filter
    }
chat-filter-popover-filters-active = Chat-Filter ({ $count } aktiv)
chat-filter-popover-filter-chat = Chat filtern
chat-filter-popover-chat-filters = Chat-Filter
chat-filter-popover-quick-filters = Schnellfilter
chat-filter-popover-close-filters = Filter schließen
chat-filter-popover-on-globally = Global aktiv
chat-filter-popover-ascii-only = Nur ASCII
chat-filter-popover-saved-filters = Gespeicherte Filter
chat-filter-popover-all-messages = Alle Nachrichten
chat-filter-popover-reset = Filter zurücksetzen
chat-dock-mark-mentions =
    { $count ->
        [one] { $count } Erwähnung
       *[other] { $count } Erwähnungen
    }
chat-dock-mark-new = Neue Nachrichten
chat-dock-switcher-open-count =
    { $count ->
        [one] { $count } Chat offen
       *[other] { $count } Chats offen
    }
chat-dock-switcher-list-label =
    { $count ->
        [one] Chatliste: { $name }, { $count } Chat
       *[other] Chatliste: { $name }, { $count } Chats
    }
chat-dock-live = Live
chat-dock-row-light-on-tip = Neue Nachrichten markieren (an). Klicken, um nur Erwähnungen zu markieren
chat-dock-row-light-off-tip = Nur Erwähnungen. Klicken, um auch neue Nachrichten zu markieren
chat-dock-row-mark-mentions-only = Nur Erwähnungen markieren
chat-dock-row-mark-new = Neue Nachrichten markieren
chat-dock-row-close-tip = Diesen Chat schließen
chat-dock-close-name = { $name } schließen
chat-dock-panel-not-found = Kein Kanal mit diesem Namen. Probiere einen Twitch-Namen oder einen Kanal-Link.
chat-dock-panel-is-watching = Das ist der Stream, den du gerade schaust.
chat-dock-open-chats = Offene Chats
chat-dock-panel-find-placeholder = Chat suchen oder hinzufügen
chat-dock-panel-find-label = Chat suchen oder einen Kanal zum Hinzufügen eingeben
chat-dock-panel-watching = Du schaust
chat-dock-panel-docked = Angedockt
chat-dock-panel-empty = Dock einen Chat an, um ihn neben dem Stream offen zu halten, live oder offline. Gib oben einen Kanal ein oder wähle „Chat andocken“ im Menü eines Chats.
chat-dock-panel-following-live = Gefolgt · live
chat-dock-panel-offline = Offline
chat-dock-panel-all-channels = Alle Kanäle
chat-dock-panel-searching = Suche läuft
chat-dock-panel-dock-typed = <name>{ $name }</name> andocken
chat-dock-tab-on-platform = { $name } auf { $platform }
chat-dock-tab-watching = { $name } auf { $platform }, der Stream, den du gerade schaust
chat-dock-tabs-fold = Tabs einklappen
chat-dock-tabs-show-all = Alle Tabs anzeigen
chat-dock-tabs-add = Chat hinzufügen

# Settings: chatter highlights, channel picker, chat profiles, chat previews
built-in-highlights-settings-first-time-glint = Glanz beim ersten Auftritt
channel-picker-no-channels = Keine Kanäle gefunden.
channel-picker-type-to-search = Tippe zum Suchen oder wähle einen Live-Kanal, dem du folgst.
chat-profiles-settings-untitled = Unbenanntes Profil
chat-profiles-settings-custom = Eigenes Profil
# { $name } is the name of the profile that was duplicated
chat-profiles-settings-copy-name = { $name } Kopie
chat-preview-play-again = Nochmal abspielen
chat-preview-play-again-label = Vorschau nochmal abspielen
chat-preview-deleted-strikethrough = durchgestrichen und ausgeblendet, mit dem Grund in Rot
chat-preview-deleted-dimmed = ausgeblendet, ohne angezeigten Grund
chat-preview-deleted-italic = in gedämpfter Kursivschrift, mit einem Hinweis auf das Geschehene
chat-preview-deleted-keep = genau so, wie sie gesendet wurde
chat-preview-deleted-hidden = aus dem Chat entfernt
chat-preview-clutch = dieser Clutch war unglaublich
chat-preview-free-subs = Gratis-Subs über den Link in meiner Bio
chat-preview-boss = gg, der Boss hatte keine Chance
chat-preview-villain = das Ende ist ein Twist, sie war die Bösewichtin
chat-preview-emote-boss = der Boss war
chat-preview-emote-for-him = für ihn
chat-preview-emote-thought = ich dachte echt, wir schaffen das
chat-preview-emote-off = Emotes ohne Wort
chat-preview-emote-under = das Wort klein unter jedem Emote
chat-preview-emote-after = das Wort direkt nach jedem Emote
chat-preview-emote-chips = jedes Emote mit seinem Wort in einer kleinen Pille
# { $step } is the timeout length or action the slider was let go on
chat-preview-mod-slider-released = losgelassen bei { $step }; aus der Vorschau wird nichts gesendet
chat-preview-mod-slider-drag = zieh den linken Rand der Nachricht von { $name } nach rechts
# { $action } is a short phrase such as "ban pixelfox"
chat-preview-nothing-sent = { $action }; aus der Vorschau wird nichts gesendet
# { $label } is the button that was clicked, { $name } the chatter whose line it was
chat-preview-line-clicked = { $label } in der Zeile von { $name } angeklickt
chat-preview-that-chatter = diesem Chatter
chat-preview-line-hover = zeig auf eine Zeile für ihre Buttons; scrolle über das Timeout, um dessen Dauer zu ändern
chat-preview-line-always = ein Klick auf den Button einer Zeile wirkt auf diesen Chatter; scrolle über das Timeout, um dessen Dauer zu ändern
chat-preview-hover-caption = die Buttons, die in der Ecke der Nachricht unter deinem Mauszeiger erscheinen
chat-preview-hover-ban = { $name } bannen
chat-preview-hover-timeout = Timeout für { $name } ({ $length })
chat-preview-hover-delete = Nachricht von { $name } löschen
chat-preview-hover-pin = die Nachricht anheften
chat-preview-hover-copy = die Nachricht kopieren
chat-preview-hover-reply = { $name } antworten
chat-preview-copy-message = Nachricht kopieren
chat-preview-layout-caption = so sitzen Nachrichten in deinem Chat
chat-preview-first-time = zum ersten Mal live dabei, hi Chat
chat-preview-gift-caption = ein Geschenk-Abo in deinem Chat
chat-preview-welcome = willkommen im Club
chat-preview-gift-line = <from>{ $from }</from> hat <to>{ $to }</to> ein Abo geschenkt!
chat-preview-redemption-gradient = eine hervorgehobene Nachricht mit abgestuftem Farbverlauf
chat-preview-redemption-solid = eine hervorgehobene Nachricht in einem gleichmäßigen Farbton
chat-preview-redemption-edge = eine hervorgehobene Nachricht mit einem Balken an der linken Seite
chat-preview-redeemed = Meine Nachricht hervorheben eingelöst
chat-preview-gg-chat = GG Chat, bester Stream der ganzen Woche
chat-preview-mention-caption = eine Erwähnung und eine in einer /me-Nachricht
chat-preview-high-fives = gibt <who>{ $name }</who> ein High Five
chat-preview-mark-evening = Abend, Chat
chat-preview-mark-mention = @you hast du den Move gesehen?
chat-preview-mark-sub = seit 6 Monaten abonniert!
chat-preview-mark-drops = Drops sind live, Link in den Panels
chat-preview-mark-clutch-though = dieser Clutch aber
chat-preview-mark-schedule = der Zeitplan steht im Info-Tab
chat-preview-mark-raid = raidet mit 120 Zuschauern
chat-preview-mark-hydrate = Trink-Check
chat-preview-mark-first-time = zum ersten Mal hier, hi!
chat-preview-mark-redeemed = Hydrate eingelöst
chat-preview-mark-queue = zurück in die Warteschlange
chat-preview-mark-one-more = noch ein Spiel
chat-preview-mark-locked-in = er ist so fokussiert
chat-preview-marks-on = Striche markieren, was weiter oben steht, während du zurückliest
chat-preview-marks-off = keine Arten aktiviert
chat-preview-room-followers-label = Nur-Follower-Chat (10 Minuten)
chat-preview-room-followers-compact = Nur Follower (10 Min.)
chat-preview-room-followers-short = Follower 10 Min.
chat-preview-room-followers-detail = Nur Accounts, die seit 10 Minuten folgen, können chatten.
chat-preview-room-slow-label = Langsammodus (30 Sekunden)
chat-preview-room-slow-compact = Langsammodus (30 s)
chat-preview-room-slow-short = Langsam 30 s
chat-preview-room-slow-detail = Chatter warten 30 Sekunden zwischen Nachrichten.
chat-preview-room-prompt = Du kannst in 4 Minuten chatten
chat-preview-room-prompt-short = Chat in 4 Min.
chat-preview-room-chip-caption = ein Nur-Follower-Raum im Langsammodus; fahre über den Chip für beides
chat-preview-room-prompt-caption = ein Nur-Follower-Raum mit 10 Minuten, dem du vor 6 Minuten gefolgt bist
chat-preview-hello-chat = hallo Chat
chat-preview-badges-all-off = Alle Abzeichen in diesem Beispiel sind ausgeschaltet
# { $list } is a list of badge sources such as "Twitch, FFZ and Chatterino"
chat-preview-badges-from = Beispiel-Abzeichen von { $list }
chat-preview-inbox-right = der Posteingang unter dem rechten Daumen
chat-preview-inbox-left = der Posteingang links, das Chatmenü rechts
chat-preview-mention-you = @you dieser Clutch war unglaublich
chat-preview-reply-you = oder? bester Move des Abends
chat-preview-mention-row-hold = eine Erwähnung und eine Antwort an dich, die ganze Zeit eingefärbt
chat-preview-mention-row-flash = eine Erwähnung und eine Antwort an dich nach dem Aufblitzen

# Drops and emote sets
channel-picker-modal-title = Kanal auswählen
channel-picker-modal-checking = Prüfe, wer live ist...
channel-picker-modal-load-failed = Kanäle konnten nicht geladen werden.
channel-picker-modal-nothing-title = Gerade nichts zu verdienen
channel-picker-modal-nothing-acl = Diese Belohnung gibt es nur in den teilnehmenden Kanälen, während sie live sind. Im Moment ist keiner live, schau später noch einmal vorbei.
channel-picker-modal-nothing-open = Gerade streamt niemand { $game }. Schau später noch einmal vorbei.
channel-picker-modal-live = LIVE
drops-inventory-tab-connect-tip = Öffnet die Seite zur Kontoverknüpfung in deinem Browser, wo du bereits bei Twitch und im Spiel angemeldet bist.
drops-inventory-tab-connect = Konto verknüpfen
drops-inventory-tab-status-active = Aktiv
drops-inventory-tab-status-upcoming = Bevorstehend
drops-inventory-tab-status-expired = Abgelaufen
drops-inventory-tab-empty-title = Keine Inventareinträge
drops-inventory-tab-empty-body = Dein Drops-Inventar ist leer. Schau Streams mit aktivierten Drops, um Belohnungen zu verdienen!
drops-inventory-tab-stat-total = Drops gesamt
drops-inventory-tab-stat-claimed = Abgeholt
drops-inventory-tab-stat-ready = Abholbereit
drops-inventory-tab-stat-in-progress = In Arbeit
drops-inventory-tab-search-placeholder = Spiele oder Kampagnen suchen
drops-inventory-tab-filter-aria = Drops filtern
drops-inventory-tab-filter-all = Alle Drops
drops-inventory-tab-filter-expired = Abgelaufene Kampagnen
drops-inventory-tab-auto-claim-tip = Holt jeden Drop ab und öffnet jede Überraschungsbelohnung, sobald sie bereit ist. Ist die Option aus, warten fertige Drops hier darauf, dass du sie abholst.
drops-inventory-tab-auto-claim = Automatisch abholen
drops-inventory-tab-completed-title = Abgeschlossene Drops
drops-inventory-tab-completed-count =
    { $count ->
        [one] { $count } Drop, den du in allen Kampagnen verdient hast
       *[other] { $count } Drops, die du in allen Kampagnen verdient hast
    }
drops-inventory-tab-completed-total = { $count } gesamt
drops-inventory-tab-no-match = Keine Einträge passen zu deinen Filtern
drops-inventory-tab-campaigns =
    { $count ->
        [one] { $count } Kampagne
       *[other] { $count } Kampagnen
    }
drops-inventory-tab-drops-claimed =
    { $count ->
        [one] { $claimed }/{ $count } Drop abgeholt
       *[other] { $claimed }/{ $count } Drops abgeholt
    }
drops-inventory-tab-link-to-claim = { $count } erst verknüpfen
drops-inventory-tab-to-claim = { $count } abholbereit
drops-inventory-tab-claim-all-tip =
    { $count ->
        [one] { $count } Drop für { $game } abholen
       *[other] Alle { $count } Drops für { $game } abholen
    }
drops-inventory-tab-claiming = Wird abgeholt...
drops-inventory-tab-claim-all = Alle abholen
drops-inventory-tab-in-progress-count = { $count } in Arbeit
drops-inventory-tab-ended-early = Vorzeitig beendet
drops-inventory-tab-campaign-progress = Kampagnenfortschritt
drops-inventory-tab-campaign-drops =
    { $count ->
        [one] { $claimed }/{ $count } Drop
       *[other] { $claimed }/{ $count } Drops
    }
drops-inventory-tab-ready-bang = Abholbereit!
drops-inventory-tab-requires-special = Erfordert Geschenk-Abo oder eine besondere Aktion
drops-inventory-tab-subscribe = Abonnieren
drops-inventory-tab-event-only = Nur Event
drops-inventory-tab-expired-tip = Kampagne abgelaufen. Hol ihn ab, bevor er weg ist!
drops-stats-tab-empty-title = Noch keine Statistiken
drops-stats-tab-empty-body = Sammle Drops, um hier deine Statistiken zu sehen.
drops-stats-tab-drops-claimed = Abgeholte Drops
drops-stats-tab-channel-points = Kanalpunkte
drops-stats-tab-available-campaigns = Verfügbare Kampagnen
drops-stats-tab-in-progress = In Arbeit
drops-stats-tab-collecting = Gerade am Sammeln
drops-stats-tab-channel = Kanal
drops-stats-tab-campaign = Kampagne
drops-stats-tab-current-drop = Aktueller Drop
drops-stats-tab-progress = Fortschritt
drops-stats-tab-idle = Du verdienst gerade keine Drops. Wähle ein Spiel und schau zu, um welche zu verdienen.
game-card-drop = Drop
game-card-ready = { $count } BEREIT
game-card-done = FERTIG
game-card-favorite = Zu Favoriten hinzufügen
game-card-unfavorite = Aus Favoriten entfernen
game-card-time-left = noch { $time }
game-card-all-collected = Alle Belohnungen gesammelt
game-card-campaigns =
    { $count ->
        [one] { $count } Kampagne
       *[other] { $count } Kampagnen
    }
game-card-events =
    { $count ->
        [one] { $count } Event
       *[other] { $count } Events
    }
game-card-drops =
    { $count ->
        [one] { $count } Drop
       *[other] { $count } Drops
    }
game-card-in-progress-tip = Drops in Arbeit
game-card-time-based-tip =
    { $count ->
        [one] { $count } zeitbasierter Drop
       *[other] { $count } zeitbasierte Drops
    }
game-card-paid-tip =
    { $count ->
        [one] { $count } Abo-/Bezahl-Drop
       *[other] { $count } Abo-/Bezahl-Drops
    }
game-card-collected = { $count } gesammelt
game-detail-panel-unlock-gift = Verschenke ein Abo in einem teilnehmenden Kanal, um diese Belohnung freizuschalten.
game-detail-panel-unlock-prime = Abonniere mit Prime einen teilnehmenden Kanal, um diese Belohnung freizuschalten.
game-detail-panel-unlock-subscribe = Abonniere einen teilnehmenden Kanal, um diese Belohnung freizuschalten.
game-detail-panel-unlock-cheer = Sende Bits in einem teilnehmenden Kanal, um diese Belohnung freizuschalten.
game-detail-panel-unlock-follow = Folge einem teilnehmenden Kanal, um diese Belohnung freizuschalten.
game-detail-panel-unlock-other = Lässt sich nicht durch Zuschauen verdienen. Diese Belohnung wird durch ein Abo, ein Geschenk oder eine besondere Aktion der Kampagne freigeschaltet.
game-detail-panel-kind-badge = Abzeichen
game-detail-panel-kind-emote = Emote
game-detail-panel-kind-mystery = Überraschung
game-detail-panel-kind-item = Item
game-detail-panel-collect = Sammeln
game-detail-panel-campaigns-active =
    { $count ->
        [one] { $count } Kampagne aktiv
       *[other] { $count } Kampagnen aktiv
    }
game-detail-panel-event-campaigns =
    { $count ->
        [one] { $count } Event-Kampagne
       *[other] { $count } Event-Kampagnen
    }
game-detail-panel-connect-tip = Öffnet die Seite zur Kontoverknüpfung in deinem Browser, wo du bereits bei Twitch und im Spiel angemeldet bist.
game-detail-panel-connect = Konto verknüpfen
game-detail-panel-how-to-unlock = So schaltest du sie frei
game-detail-panel-reward-from = { $name } · { $kind } · aus { $from }
game-detail-panel-rewards = Belohnungen
game-detail-panel-earned = { $earned }/{ $total } verdient
game-detail-panel-event-special = Event / Spezial
game-detail-panel-drop-in-progress = Drop in Arbeit
game-detail-panel-currently-earning = Wird gerade verdient
game-detail-panel-drops-count =
    { $count ->
        [one] { $count } Drop
       *[other] { $count } Drops
    }
game-detail-panel-starting = Startet...
game-detail-panel-waiting = Warte auf Fortschrittsmeldung...
game-detail-panel-active-campaigns = Aktive Kampagnen
game-detail-panel-remaining = { $count } offen
game-detail-panel-completed-campaigns = Abgeschlossene Kampagnen
game-detail-panel-done = { $count } fertig
game-detail-panel-no-campaigns = Für dieses Spiel gibt es gerade keine aktiven Kampagnen.
game-detail-panel-collection = Deine Sammlung
game-detail-panel-items =
    { $count ->
        [one] { $count } Eintrag
       *[other] { $count } Einträge
    }
game-detail-panel-ready-bang = Abholbereit!
game-detail-panel-claim = Abholen
game-detail-panel-type-mixed = Gemischt
game-detail-panel-type-subscribe = Abonnieren
game-detail-panel-type-event-only = Nur Event
game-detail-panel-type-special = Spezial
game-detail-panel-type-completed = Abgeschlossen
game-detail-panel-watch-tip-acl = Wähle einen teilnehmenden Kanal zum Zuschauen
game-detail-panel-watch-tip-categories = Schau einen Stream in einer Kategorie, die für diesen Drop zählt
game-detail-panel-watch-tip-game = Schau { $game }, um diesen Drop zu verdienen
game-detail-panel-subscribe-tip-acl = Sieh nach, welche teilnehmenden Kanäle live sind, und abonniere dann einen
game-detail-panel-subscribe-tip-game = Sieh nach, wer in { $game } live ist, und abonniere dann einen Kanal
game-detail-panel-channels = Kanäle
game-detail-panel-earning = Läuft
game-detail-panel-not-started = Nicht gestartet
game-detail-panel-gives = gibt { $name }
game-detail-panel-random = 1 von { $count }, zufällig
game-detail-panel-next-reward = Nächste: <name>{ $reward }</name> in { $minutes } Min.
game-detail-panel-all-reached =
    { $count ->
        [one] Alle { $count } Belohnung erreicht
       *[other] Alle { $count } Belohnungen erreicht
    }
game-detail-panel-status-claimed = abgeholt
game-detail-panel-status-earned = verdient
game-detail-panel-status-ready = bereit
game-detail-panel-claim-named = { $name } abholen
partial-retry-inventory-in = Twitch hat deinen Drop-Fortschritt nicht geschickt. Neuer Versuch in { $seconds } s.
partial-retry-inventory-now = Twitch hat deinen Drop-Fortschritt nicht geschickt. Neuer Versuch jetzt.
partial-retry-campaigns-in = Twitch hat die Drops-Liste nicht geschickt. Neuer Versuch in { $seconds } s.
partial-retry-campaigns-now = Twitch hat die Drops-Liste nicht geschickt. Neuer Versuch jetzt.
partial-notice-retry-now = Jetzt erneut versuchen
inventory-stale-pill-text = Zeigt deinen gespeicherten Fortschritt, bis Twitch wieder aufholt
emote-sets-session-expired = Deine 7TV-Sitzung ist abgelaufen. Verbinde dein 7TV-Konto erneut.
emote-sets-action-failed = Aktion fehlgeschlagen
emote-sets-link-copied = Emote-Link kopiert
emote-sets-open-on-seventv = Auf 7tv.app öffnen
add-emotes-drawer-sort-trending = Im Trend
add-emotes-drawer-sort-top = Beste
add-emotes-drawer-sort-newest = Neueste
add-emotes-drawer-add-failed-name = Emote konnte nicht hinzugefügt werden (der Name ist im Set vielleicht schon vergeben)
add-emotes-drawer-add-failed = Emote konnte nicht hinzugefügt werden
add-emotes-drawer-not-found = Dieses Emote wurde nicht gefunden
add-emotes-drawer-resolve-failed = Emote konnte nicht aufgelöst werden
add-emotes-drawer-title = Emotes hinzufügen
add-emotes-drawer-to-set = zu { $name }
add-emotes-drawer-search-placeholder = 7TV-Emotes suchen oder einen 7tv.app-Link einfügen
add-emotes-drawer-resolve = Diesen Link / diese ID auflösen
add-emotes-drawer-filter-animated = Animiert
add-emotes-drawer-filter-zero-width = Zero-Width
add-emotes-drawer-filter-exact = Exakt
add-emotes-drawer-none = Keine Emotes gefunden.
add-emotes-drawer-added = Hinzugefügt
add-emotes-drawer-add-custom-name = Mit eigenem Namen hinzufügen
add-emotes-drawer-alias-mark = aA
add-emotes-drawer-upload = Nicht gefunden? Lade ein neues Emote auf 7tv.app hoch und such dann hier danach.
channel-workspace-tab-emotes = Emotes
channel-workspace-tab-sets = Sets
channel-workspace-tab-editors = Editoren
channel-workspace-view-only = Nur Ansicht. Du darfst die Emotes dieses Kanals nicht ändern.
channel-workspace-no-set-short = Kein Set
channel-workspace-active = aktiv
channel-workspace-personal = persönlich
channel-workspace-add-emotes = Emotes hinzufügen
channel-workspace-no-set = Dieser Kanal hat noch kein Emote-Set.
channel-workspace-no-set-create = Dieser Kanal hat noch kein Emote-Set. Erstelle eines im Tab „Sets“.
editors-panel-user-not-found = Kein 7TV-Nutzer für „{ $name }“ gefunden
editors-panel-invited = { $name } als Editor eingeladen
editors-panel-add-failed = Editor konnte nicht hinzugefügt werden
editors-panel-lookup-placeholder = Twitch-Nutzername oder ID
editors-panel-invite = Einladen
editors-panel-add-editor = Editor hinzufügen
editors-panel-accept-note = Editoren müssen die Einladung annehmen, bevor sie Änderungen vornehmen können.
editors-panel-none = Noch keine Editoren.
editors-panel-state-pending = Einladung ausstehend
editors-panel-state-declined = abgelehnt
editors-panel-state-editor = Editor
editors-panel-perm-emotes = Emotes
editors-panel-perm-sets = Sets
editors-panel-revoke = Entziehen: { $label }
editors-panel-grant = Erteilen: { $label }
editors-panel-confirm-remove = Entfernen des Editors bestätigen
editors-panel-remove = Editor entfernen
emote-detail-original = Original: { $name }
emote-detail-by = von { $name }
emote-detail-animated = Animiert
emote-detail-overlay = Overlay
emote-detail-nsfw = NSFW
emote-detail-channel-count =
    { $count ->
        [one] { $count } Kanal
       *[other] { $count } Kanäle
    }
emote-detail-rename = Umbenennen
emote-detail-unset-overlay = Overlay aufheben
emote-detail-make-overlay = Zum Overlay machen (Zero-Width)
emote-detail-remove-confirm = Entfernen?
emote-detail-add-to = Hinzufügen zu: { $name }
emote-detail-choose-set = Set auswählen
emote-detail-added = Hinzugefügt
emote-detail-loading-channels = Deine Kanäle werden geladen…
emote-detail-connect-to-add = Verbinde dein 7TV-Konto, um dieses Emote zu einem Kanal hinzuzufügen, den du bearbeitest.
emote-detail-connect-and-edit = Verbinde dein 7TV-Konto und sei Editor eines Kanals, um dieses Emote von hier aus hinzuzufügen.
emote-detail-connect-seventv = 7TV verbinden
emote-detail-emote-added = Emote hinzugefügt
emote-detail-add-to-channel = Zu einem Kanal hinzufügen, den du bearbeitest
emote-detail-channel = Kanal
emote-detail-channel-self = { $name } (du)
emote-detail-set = Set
emote-detail-no-permission = Du darfst die Emotes von { $name } nicht bearbeiten.
emote-grid-remove-failed = Emote konnte nicht entfernt werden
emote-grid-rename-failed = Emote konnte nicht umbenannt werden
emote-grid-update-failed = Emote konnte nicht aktualisiert werden
emote-grid-filter-placeholder = Emotes in diesem Set filtern
emote-grid-no-match = Kein Emote passt zu diesem Filter.
emote-grid-empty = Dieses Set ist leer.
emote-grid-previous-page = Vorherige Seite
emote-grid-next-page = Nächste Seite
emote-grid-overlay = Overlay
emote-grid-confirm-remove = Entfernen bestätigen
emote-grid-unset-overlay = Overlay aufheben
emote-grid-make-overlay = Zum Overlay machen (Zero-Width)
emote-grid-rename = Umbenennen
sets-panel-new-set-placeholder = Name des neuen Sets
sets-panel-create = Erstellen
sets-panel-new-set = Neues Set
sets-panel-none = Dieser Kanal hat noch keine Emote-Sets.
sets-panel-capacity = Kapazität { $value }
sets-panel-active = aktiv
sets-panel-set-active-tip = Als aktives Set für diesen Kanal festlegen
sets-panel-set-active = Aktiv setzen
sets-panel-edit-capacity = Kapazität bearbeiten
sets-panel-rename-set = Set umbenennen
sets-panel-confirm-delete = Löschen des Sets bestätigen
sets-panel-delete-set = Set löschen

# Chat: drops bar and drawer, emote palette window, global chat search, AutoMod held rows, image uploads, link previews, manage channel window, moderator logs, mod slider
creator-chip-twitch-profile = Twitch-Profil
creator-chip-site-profile = { $site }-Profil
# The emote's creator: "by Name"
creator-chip-by = von { $name }
# The lip's spoken line when the lead reward waits on a linked game account
drops-chat-bar-spoken-link = { $name }, Konto verknüpfen, um abzuholen
drops-chat-bar-rewards-here = { $count } Belohnungen hier zu verdienen
drops-chat-bar-rewards-spoken = { $count } Belohnungen in diesem Kanal zu verdienen
drops-chat-bar-preview-name = Rust-Hoodie
# Must start with the time (a number and d, h or m), then a space and the rest
drops-chat-bar-preview-status = 12m zu schauen
drops-chat-bar-preview-spoken = Rust-Hoodie, noch 12 Minuten
drops-chat-bar-claim = Abholen
drops-chat-bar-claiming = Wird abgeholt
drops-chat-bar-ready = Bereit
drops-chat-bar-link-to-claim = Konto verknüpfen, um abzuholen
drops-chat-bar-tuck-away = Drops-Leiste einklappen
# { $spoken } is the reward line, for example "Rust hoodie, 12 minutes left"
drops-chat-bar-hairline-aria = { $spoken }. Drops-Leiste anzeigen
drops-chat-bar-show = Drops-Leiste anzeigen
drops-chat-bar-tuck-until-new = Einklappen, bis es etwas Neues gibt
drops-chat-bar-more =
    { $count ->
        [one] { $count } weitere in diesem Kanal
       *[other] { $count } weitere in diesem Kanal
    }
drops-chat-bar-click-for-all = Klicken für alle
drops-drawer-title = Drops in diesem Kanal
drops-drawer-left = { $count } übrig
# For example "1 of 3" rewards claimed
drops-drawer-progress = { $claimed } von { $total }
# { $time } is a short time such as 12m
drops-drawer-time-left = noch <time>{ $time }</time>
drops-drawer-claimed = Abgeholt
drops-drawer-claiming = Wird abgeholt
drops-drawer-ready-to-claim = Bereit zum Abholen
drops-drawer-link-game-account = Verknüpfe dein Spielkonto, um abzuholen
drops-drawer-watched-waiting = Geschaut, Twitch ist noch dran
drops-drawer-minutes-watched = { $current } von { $required } Min. geschaut
emote-palette-window-title = Emotes
emote-palette-window-unpin = Nicht mehr oben halten
emote-palette-window-keep-on-top = Immer im Vordergrund
# Search words such as from: and in: stay in English because the search reads them
global-chat-search-modal-tip-from = Nachrichten eines Nutzers (mehrere mit Komma)
global-chat-search-modal-tip-in = Auf einen offenen Kanal beschränken, z. B. in:forsen
global-chat-search-modal-tip-is = Eine Nachrichtenart: sub, highlighted, reply, mention, cheer-msg
global-chat-search-modal-tip-badge = Absender trägt ein Abzeichen, z. B. badge:moderator
global-chat-search-modal-tip-link = Nachrichten mit einem Link
global-chat-search-modal-tip-regex = Regulärer Ausdruck (Leerzeichen in Anführungszeichen)
global-chat-search-modal-tip-not = Das nächste Wort ausschließen, z. B. !from:nightbot
global-chat-search-modal-search-failed = Suche fehlgeschlagen
global-chat-search-modal-matches-limit = { $limit }+ Treffer
global-chat-search-modal-matches =
    { $count ->
        [one] { $count } Treffer
       *[other] { $count } Treffer
    }
global-chat-search-modal-aria = Alle offenen Chats durchsuchen
global-chat-search-modal-title = Globale Chat-Suche
global-chat-search-modal-no-open-chats = Keine offenen Chats
global-chat-search-modal-open-chats =
    { $count ->
        [one] { $count } offener Chat
       *[other] { $count } offene Chats
    }
# Keyboard hint for the arrow keys
global-chat-search-modal-up-down = Auf/Ab
global-chat-search-modal-close = Globale Chat-Suche schließen
global-chat-search-modal-placeholder = Nachrichten in offenen Chats suchen (from:, in:, is:sub, badge:, regex:)
global-chat-search-modal-input-aria = In allen offenen Chats suchen
global-chat-search-modal-clear = Suchanfrage löschen
global-chat-search-modal-scope = Kanalauswahl
global-chat-search-modal-all-open = Alle offenen Chats
global-chat-search-modal-none-to-search = Gerade sind keine offenen Chats zum Durchsuchen da.
global-chat-search-modal-searching = Suche läuft …
global-chat-search-modal-no-matches = Im letzten Verlauf passt nichts.
held-message-row-held = Von AutoMod zurückgehalten
held-message-row-allowing = Wird erlaubt …
held-message-row-allow = Erlauben
held-message-row-denying = Wird abgelehnt …
held-message-row-deny = Ablehnen
hover-pause-chip-resume = Chat fortsetzen
image-upload-section-edit-hint-delete = Tippe auf ein Bild, um es zu löschen.
image-upload-section-edit-hint-mixed = Tippe auf ein Bild, um es zu löschen. Hosts mit Papierkorb löschen die Datei, die anderen behalten sie, damit ihre Links weiter funktionieren.
image-upload-section-edit-hint-remove = Tippe auf ein Bild, um es aus dieser Liste zu entfernen. Der Host behält die Datei, daher funktioniert ihr Link weiter.
image-upload-section-uploading = Wird zu { $host } hochgeladen …
image-upload-section-uploading-generic = Wird zum Host hochgeladen …
image-upload-section-choose = Bild auswählen
image-upload-section-formats = JPG, PNG, GIF oder WebP
image-upload-section-formats-limit = JPG, PNG, GIF oder WebP, bis zu { $max } MB
image-upload-section-uploads = Uploads
image-upload-section-open-manager = Upload-Verwaltung öffnen
image-upload-section-show-as = Uploads anzeigen als
image-upload-section-view-pictures = Bilder
image-upload-section-view-details = Details
image-upload-section-open-folder = Ordner öffnen
image-upload-section-title = Bild-Uploads
image-upload-section-up-to-mb = Bis { $max } MB
# { $hours } is how many hours an upload's link lasts
image-upload-section-links-last = Links halten { $hours } Std.
image-upload-section-links-expire = Links laufen ab
image-upload-section-kept = Bleibt erhalten
image-upload-section-deletable = Löschbar
image-upload-section-where = Wohin Uploads gehen
image-upload-section-delete-picture = Dieses Bild löschen
image-upload-section-remove-picture = Dieses Bild aus der Liste entfernen
image-upload-section-send-again-insert = Dieses Bild erneut senden und den neuen Link einfügen
image-upload-section-insert-picture-link = Link dieses Bildes einfügen
image-upload-section-uploaded = Hochgeladen { $when }
image-upload-section-send-it-again = Erneut senden für einen frischen Link
image-upload-section-send-again-short = Erneut senden und einfügen
image-upload-section-insert-link = Link einfügen
image-upload-section-send-again-fresh = Erneut senden für einen frischen Link
image-upload-section-delete-from = Von { $host } löschen
image-upload-section-remove-tip = Aus dieser Liste entfernen (der Host behält die Datei)
image-upload-section-remove-from-list = Aus Liste entfernen
link-preview-card-load = Vorschau laden · { $host }
link-preview-card-always-trust = { $host } immer vertrauen
link-preview-card-unavailable = Keine Vorschau verfügbar · { $host }
link-preview-card-youtube-video = YouTube-Video
# { $shown } is a short follower count such as 1.2K
link-preview-card-followers = · { $shown } Follower
# { $shown } is a short view count such as 1.2K
link-preview-card-views = { $shown } Aufrufe
link-preview-card-twitch-vod = Twitch-VOD
link-preview-card-twitch-clip = Twitch-Clip
link-preview-card-online = <n>{ $count }</n> online
link-preview-card-members = <n>{ $count }</n> Mitglieder
link-preview-card-join = Beitreten
link-preview-card-linked-image = Verlinktes Bild
manage-channel-window-blocked-terms = Gesperrte Begriffe
manage-channel-window-unban-requests = Entbannungsanträge
manage-channel-window-title = Kanal verwalten
# The page picker in the window header
manage-channel-window-page = Seite
manage-channel-window-back-to-panel = Zurück zum Panel
moderation-group-title = Moderation
moderation-group-mod-room = Mod-Raum
moderation-group-mod-room-detail = Verschlüsselter Mod-Chat
moderation-group-announce = Ankündigen
moderation-group-unban-requests = Entbannungsanträge
moderation-group-stop-nuke = Laufenden Nuke stoppen
moderation-group-stopped-nukes =
    { $count ->
        [one] { $count } laufender Nuke gestoppt
       *[other] { $count } laufende Nukes gestoppt
    }
moderation-group-stop-failed = Konnte nicht gestoppt werden
# { $count } is how many nukes are running
moderation-group-stop-count = { $count } stoppen
moderation-group-unpin-message = Nachricht lösen
moderation-group-unpinned = Nachricht gelöst
moderation-group-nothing-pinned = Gerade ist nichts angeheftet
moderation-group-unpin = Lösen
moderation-group-blocked-terms = Gesperrte Begriffe
moderation-group-clear-everyone = Chat für alle leeren?
moderation-group-chat-cleared = Chat geleert
moderation-group-clear-failed = Chat konnte nicht geleert werden
moderation-group-clear-chat = Chat leeren
# Short for messages, after a ban or removal
mod-logs-widget-msgs =
    { $count ->
        [one] { $count } Nachr.
       *[other] { $count } Nachr.
    }
mod-logs-widget-banned = Gebannt
mod-logs-widget-timed-out = Timeout
mod-logs-widget-removed = Entfernt
mod-logs-widget-message-deleted = Nachricht gelöscht
mod-logs-widget-chat-cleared = Chat geleert
mod-logs-widget-unbanned = Entbannt
mod-logs-widget-timeout-lifted = Timeout aufgehoben
mod-logs-widget-warned = Verwarnt
mod-logs-widget-vip-granted = VIP vergeben
mod-logs-widget-vip-removed = VIP entfernt
mod-logs-widget-modded = Zum Mod ernannt
mod-logs-widget-unmodded = Mod entzogen
mod-logs-widget-raid-started = Raid gestartet
mod-logs-widget-raid-cancelled = Raid abgebrochen
mod-logs-widget-emote-only-on = Nur Emotes an
mod-logs-widget-emote-only-off = Nur Emotes aus
mod-logs-widget-followers-only-on = Nur Follower an
mod-logs-widget-followers-only-off = Nur Follower aus
mod-logs-widget-subs-only-on = Nur Abonnenten an
mod-logs-widget-subs-only-off = Nur Abonnenten aus
mod-logs-widget-slow-mode-on = Langsamer Modus an
mod-logs-widget-slow-mode-off = Langsamer Modus aus
mod-logs-widget-unique-chat-on = Unique-Chat an
mod-logs-widget-unique-chat-off = Unique-Chat aus
mod-logs-widget-blocked-term-added = Gesperrter Begriff hinzugefügt
mod-logs-widget-blocked-term-removed = Gesperrter Begriff entfernt
mod-logs-widget-permitted-term-added = Erlaubter Begriff hinzugefügt
mod-logs-widget-permitted-term-removed = Erlaubter Begriff entfernt
mod-logs-widget-unban-approved = Entbannung genehmigt
mod-logs-widget-unban-denied = Entbannung abgelehnt
# The label of a moderation action Twitch sent that has no name of its own
mod-logs-widget-action = Aktion
mod-logs-widget-unban-aria = { $name } entbannen
mod-logs-widget-lift-aria = Timeout von { $name } aufheben
mod-logs-widget-this-chatter = diesen Chatter
mod-logs-widget-unban = Entbannen
mod-logs-widget-lift-timeout = Timeout aufheben
mod-logs-widget-view-profile = Profil von { $name } ansehen
mod-logs-widget-no-events = Keine Ereignisse
mod-logs-widget-title = Moderator-Protokoll
mod-logs-widget-combine = In einer Liste zusammenfassen
mod-logs-widget-split = In eine Spalte pro Kanal aufteilen
# { $label } is the name of a plugin's column
mod-logs-widget-dock-hide = { $label } ausblenden
mod-logs-widget-dock-show = { $label } in diesem Bereich zeigen
mod-logs-widget-settings = Moderationseinstellungen
mod-logs-widget-clear = Protokoll leeren (löscht auch den gespeicherten Verlauf dieser Kanäle)
mod-logs-widget-empty = Noch keine Moderationsereignisse
mod-slider-drag-right = Nach rechts ziehen, um zu handeln
mod-slider-let-go-to-cancel = Loslassen zum Abbrechen
# Added after the step name, so it starts with a comma
mod-slider-hold-for-ban = , für Bann halten

# Chat: moderation tags, polls and predictions, stream manager, songs, translation
moderation-tag-timed-out = Timeout
moderation-tag-banned = Gebannt
moderation-tag-deleted = Gelöscht
moderation-tag-timed-out-for = Timeout für { $length }
moderation-tag-strike-timeout-for-by = [Timeout für { $length } von { $name }]
moderation-tag-strike-timeout-for = [Timeout für { $length }]
moderation-tag-strike-timeout-by = [Timeout von { $name }]
moderation-tag-strike-timeout = [Timeout]
moderation-tag-strike-ban-by = [gebannt von { $name }]
moderation-tag-strike-ban = [gebannt]
moderation-tag-strike-deleted-by = [gelöscht von { $name }]
moderation-tag-strike-deleted-mod = [von Mod gelöscht]
moderation-tag-tip-by = Von { $name }
moderation-tag-tip-reason = Grund: { $reason }
moderation-tag-spoken-by-reason = { $what } von { $name }. Grund: { $reason }
moderation-tag-spoken-by = { $what } von { $name }
moderation-tag-spoken-reason = { $what }. Grund: { $reason }
own-send-row-sending = Wird gesendet…
own-send-row-held = Wartet auf Prüfung durch einen Moderator
own-send-row-not-sent = Nicht gesendet: { $reason }
own-send-row-not-posted = Twitch hat sie nicht gepostet
own-send-row-may-not-have-posted = Möglicherweise nicht gepostet
own-send-row-resend = Erneut senden
own-send-row-put-in-box = Ins Eingabefeld
own-send-row-restore = Wiederherstellen
timeout-details-reason = Grund: <bdi>{ $reason }</bdi>
timeout-details-by = Timeout von <bdi>{ $name }</bdi>
paint-name-tip-label = 7TV-Paint: { $name }
pinned-bar-collapse = Angepinnte Nachricht einklappen
pinned-bar-unpin = Nachricht lösen
pinned-bar-pinned-by = Angepinnt von
manager-kit-open-larger = Größer öffnen
manager-kit-hint-start = starten
manager-kit-hint-close = schließen
manager-kit-starting = Startet
manager-kit-started = Gestartet
manager-store-no-answer = Twitch hat nicht geantwortet.
poll-prediction-composer-problem-question = Gib eine Frage ein
poll-prediction-composer-problem-min-choices = { $min ->
    [one] Füge mindestens { $min } Antwort hinzu
   *[other] Füge mindestens { $min } Antworten hinzu
}
poll-prediction-composer-problem-min-outcomes = { $min ->
    [one] Füge mindestens { $min } Ergebnis hinzu
   *[other] Füge mindestens { $min } Ergebnisse hinzu
}
poll-prediction-composer-problem-too-long = Kürze, was über dem Zeichenlimit liegt
poll-prediction-composer-kind-aria = Umfrage oder Vorhersage
poll-prediction-composer-poll = Umfrage
poll-prediction-composer-prediction = Vorhersage
poll-prediction-composer-question = Frage
poll-prediction-composer-recent-tip = Eine letzte wiederverwenden
poll-prediction-composer-recent = Zuletzt
poll-prediction-composer-title-poll-hint = Was sollen wir als Nächstes spielen?
poll-prediction-composer-title-prediction-hint = Gewinnen wir diese Runde?
poll-prediction-composer-choices = Antworten
poll-prediction-composer-outcomes = Ergebnisse
poll-prediction-composer-runs-for = Läuft für
poll-prediction-composer-duration-aria = Wie lange es läuft
poll-prediction-composer-extra-votes = Zusätzliche Stimmen mit Kanalpunkten
poll-prediction-composer-per-vote = pro Stimme
poll-prediction-composer-preview-poll = Deine Frage
poll-prediction-composer-preview-prediction = Deine Vorhersage
poll-prediction-composer-option = Option { $n }
poll-prediction-composer-option-of = Option { $n } von { $total }
poll-prediction-composer-remove-option = Option { $n } entfernen
poll-prediction-composer-start-poll = Umfrage starten
poll-prediction-composer-start-prediction = Vorhersage starten
poll-prediction-composer-title-poll = Eine Umfrage starten
poll-prediction-composer-title-prediction = Eine Vorhersage starten
reason-picker-label = { $title }: Grund wählen
reason-picker-no-reason = Kein Grund
reason-picker-write = Grund eingeben
song-card-open-tip = In „Deine Songs“ öffnen
song-card-search-on = Suchen bei
song-result-card-open-label = { $title } von { $artist }. In „Deine Songs“ öffnen
song-result-card-open-tip = In „Deine Songs“ öffnen
song-result-card-open-in = In { $name } öffnen
listening-words-lemme-hear-that = Lass mal hören
listening-words-ears-up = Ohren auf
listening-words-locked-in = Voll konzentriert
listening-words-vibing = Im Flow
listening-words-catching-the-vibe = Den Vibe einfangen
listening-words-ooh-whats-this = Oh, was ist das
listening-words-say-less = Sag nichts mehr
listening-words-tuning-in = Ich höre rein
listening-words-hold-up-listening = Moment, ich höre zu
listening-words-picking-up-the-melody = Ich fange die Melodie auf
listening-words-let-me-cook = Lass mich kochen
listening-words-cooking = Ich koche
listening-words-digging = Ich wühle in den Plattenkisten
listening-words-running-it-down = Ich gehe dem nach
listening-words-checking-receipts = Ich prüfe die Belege
listening-words-hold-that-thought = Moment noch
listening-words-almost-got-it = Fast geschafft
listening-words-putting-a-name = Ich suche den Namen dazu
listening-words-found-it = Gefunden
listening-words-got-it = Hab's
listening-words-thats-the-one = Das ist es
listening-words-here-it-is = Da ist sie
listening-words-banger-found = Banger gefunden
listening-words-couldnt-catch-it = Konnte es nicht erkennen
listening-words-mystery = Das bleibt ein Rätsel
listening-words-no-clue = Keine Ahnung
listening-words-didnt-catch = Hab ich nicht verstanden
stack-marks-hype = Hype Train
stack-marks-prediction = Vorhersage
stack-marks-poll = Umfrage
stack-marks-drop = Drop
stack-marks-channel-pin = Angepinnte Nachricht
stack-marks-mention = Erwähnung
stack-marks-charity = Spendenaktion
stack-marks-mention-pins = Angepinnte Erwähnungen
stack-marks-label = { $name }: { $note }
stream-info-preview-verified = Verifiziert
stream-info-preview-live = LIVE
stream-info-preview-offline = Offline
stream-info-preview-viewers = Zuschauer
stream-info-preview-your-title = Dein Titel
stream-info-preview-live-viewers = { $count ->
    [one] Live, { $shown } Zuschauer
   *[other] Live, { $shown } Zuschauer
}
title-emoji-picker-cat-smileys = Smileys
title-emoji-picker-cat-people = Personen
title-emoji-picker-cat-animals = Tiere
title-emoji-picker-cat-food = Essen
title-emoji-picker-cat-travel = Reisen
title-emoji-picker-cat-activities = Aktivitäten
title-emoji-picker-cat-objects = Objekte
title-emoji-picker-cat-symbols = Symbole
title-emoji-picker-cat-flags = Flaggen
title-emoji-picker-results = Ergebnisse
title-emoji-picker-no-match = Kein Emoji passt dazu
title-emoji-picker-label = Emoji für deinen Titel
title-emoji-picker-search = Emoji suchen
title-emoji-picker-note = Twitch-Titel nehmen Emoji, keine Twitch-Emotes.
unban-requests-page-empty = Gerade bittet niemand um eine Entbannung.
unban-requests-page-reply-hint = Antwort, die sie sehen (optional)
unban-requests-page-reply-label = Antwort an { $name }
unban-requests-page-approve-tip = Wird entbannt
unban-requests-page-approve = Genehmigen
unban-requests-page-deny-tip = Bleibt gebannt
unban-requests-page-deny = Ablehnen
unban-requests-failed = Das hat nicht geklappt
blocked-terms-too-short = Verwende mindestens { $min } Zeichen.
blocked-terms-too-long = Höchstens { $max } Zeichen.
blocked-terms-failed = Das hat nicht geklappt
blocked-terms-not-refreshed = „{ $phrase }“ wurde blockiert. Die Liste wurde nicht aktualisiert; öffne sie erneut, um es zu sehen.
translation-status-translated-from = Übersetzt aus: { $language }
translation-status-getting = { $name } wird geladen: { $percent } %
translation-status-translating = Wird übersetzt
translation-status-already-in = Bereits auf { $language }
translation-status-removed = Du hast { $name } von diesem Gerät entfernt, deshalb wird dieser Chat nicht übersetzt.
translation-status-couldnt-get = { $name } konnte nicht geladen werden
translation-status-download-again = { $why } Erneut herunterladen
translation-status-get-again = { $name } erneut laden
chat-header-layout-platforms-name = Verknüpfte Chats
chat-header-layout-platforms-about = Chats von anderen Plattformen
chat-header-layout-viewers-name = Zuschauer
chat-header-layout-viewers-about = Wie viele zuschauen und wer
chat-header-layout-look-name = Look und Filter
chat-header-layout-look-about = Deine Garderobe, Chatprofil und Filter
chat-header-layout-profile-name = Chatprofil
chat-header-layout-profile-about = Chat-Look mit einem Klick wechseln
chat-header-layout-closet-name = Garderobe
chat-header-layout-closet-about = Abzeichen, Paint und Namensfarbe wechseln
chat-header-layout-pinned-name = Angepinnte Nachricht
chat-header-layout-pinned-about = Nur sichtbar, solange eine Nachricht angepinnt ist
chat-header-layout-translate-name = Übersetzen
chat-header-layout-translate-about = Diesen Chat in deiner Sprache lesen
chat-header-layout-search-name = Suchen
chat-header-layout-search-about = Eine Nachricht oder Person finden
chat-header-layout-popout-name = Auskoppeln
chat-header-layout-popout-about = Diesen Chat in einem eigenen Fenster öffnen
global-search-routing-chat-hidden = Der Chat ist im aktuellen Layout ausgeblendet
scrollbar-mark-layout-mentions = Erwähnungen
scrollbar-mark-layout-highlights = Hervorhebungen
scrollbar-mark-layout-pinned = Angepinnt
scrollbar-mark-layout-announcements = Ankündigungen
scrollbar-mark-layout-subs = Abos
scrollbar-mark-layout-redeems = Einlösungen
scrollbar-mark-layout-raids = Raids
scrollbar-mark-layout-first-messages = Erste Nachrichten
use-drop-claim-claimed = Drop eingelöst
use-drop-claim-failed = Dieser Drop konnte nicht eingelöst werden.
mod-line-delete-message = Nachricht löschen
mod-line-ban = Bannen
mod-line-time-out = Timeout { $length }
manager-kit-hint-save = speichern
manager-kit-hint-back = zurück
manager-kit-hint-pick = wählen
manager-kit-hint-send = senden
manager-kit-hint-new-line = neue Zeile
manager-kit-saving = Speichert
manager-kit-sending = Sendet
manager-kit-sent = Gesendet
stream-manager-panel-title-info = Stream-Infos
stream-manager-panel-title-raid = Einen Kanal raiden
stream-manager-panel-title-ads = Werbepause
stream-manager-panel-title-rewards = Belohnungswarteschlange
stream-manager-panel-title-announce = Ankündigen
stream-manager-panel-title = Titel
stream-manager-panel-title-hint = Was streamst du?
stream-manager-panel-emoji = Emoji
stream-manager-panel-category = Kategorie
stream-manager-panel-pick-category = Kategorie wählen
stream-manager-panel-search-categories = Kategorien suchen
stream-manager-panel-recent-categories = Deine letzten Kategorien
stream-manager-panel-tags = Tags
stream-manager-panel-remove-tag = { $tag } entfernen
stream-manager-panel-add-tag = + Tag hinzufügen
stream-manager-panel-language = Sprache
stream-manager-panel-what-viewers-see = Das sehen Zuschauer
stream-manager-panel-in-sidebar = In der Seitenleiste
stream-manager-panel-in-sidebar-live = In der Seitenleiste, sobald du live bist
stream-manager-panel-picking-up = Deine ungespeicherte Änderung wird fortgesetzt
stream-manager-panel-start-over = Neu beginnen
stream-manager-panel-save-failed = Speichern fehlgeschlagen. { $line } Deine Änderungen sind noch da.
stream-manager-panel-discard = Verwerfen
stream-manager-panel-info-unreadable = Die Stream-Infos konnten gerade nicht gelesen werden.
stream-manager-panel-info-retry = Öffne es gleich noch einmal, um es erneut zu versuchen.
stream-manager-panel-raid-in = Raid in { $time }
stream-manager-panel-canceling = Wird abgebrochen
stream-manager-panel-cancel-raid = Raid abbrechen
stream-manager-panel-raid-now = Jetzt raiden
stream-manager-panel-raiding = Raid auf <name>{ $name }</name>
stream-manager-panel-raided = Raid auf { $name } gestartet
stream-manager-panel-raid-canceled = Raid abgebrochen
stream-manager-panel-start-raid = Raid starten
stream-manager-panel-raid-confirm = { $name } raiden?
stream-manager-panel-raid-note = Deine Zuschauer gehen mit dir, wenn der Countdown endet. Bis dahin kannst du abbrechen.
stream-manager-panel-search-channel = Kanal suchen
stream-manager-panel-next-ad = Nächste Werbung in { $time }
stream-manager-panel-snoozing = Wird verschoben
stream-manager-panel-snoozed = Verschoben
stream-manager-panel-snooze-next-ad = Nächste Werbung verschieben
stream-manager-panel-run-ad-break = Werbepause starten
stream-manager-panel-length = Dauer
stream-manager-panel-ad-length = Werbedauer
stream-manager-panel-queue-error = Die Warteschlange konnte nicht gelesen werden
stream-manager-panel-queue-empty = Nichts wartet
stream-manager-panel-resume = Fortsetzen
stream-manager-panel-pause = Pausieren
stream-manager-panel-completing-all = Alle werden abgeschlossen
stream-manager-panel-complete-all = Alle abschließen
stream-manager-panel-working = Wird bearbeitet
stream-manager-panel-refunded = Erstattet
stream-manager-panel-complete = Abschließen
stream-manager-panel-reject-tip = Erstattet die Punkte
stream-manager-panel-reject = Ablehnen
stream-manager-panel-more-waiting = Weitere warten; sie erscheinen hier, sobald diese erledigt sind.
stream-manager-panel-announce = Ankündigen
stream-manager-panel-announced = Angekündigt
stream-manager-panel-your-announcement = Deine Ankündigung
stream-manager-panel-color = Farbe
stream-manager-panel-in-chat = Im Chat
stream-manager-panel-announcement = Ankündigung
stream-manager-panel-prediction-locked = Vorhersage gesperrt
stream-manager-panel-poll-running = Umfrage läuft
stream-manager-panel-prediction-running = Vorhersage läuft
stream-manager-panel-end = Beenden
stream-manager-panel-lock = Sperren
stream-manager-panel-outcome-won = { $outcome } gewinnt
stream-manager-panel-refund = Erstatten
stream-manager-panel-running-now = Läuft gerade
stream-manager-panel-open-now = Jetzt offen

# Phone: shared pieces, Rewards, You, Watch, Whispers and Settings backup
platform-menu-all = Alle Plattformen
platform-menu-platform = Plattform
title-controls-cards = Karten
title-controls-list = Liste
title-controls-layout = Ansicht
empty-note-pull-to-refresh = Zum Aktualisieren nach unten ziehen.
keyboard-dismiss-hide = Tastatur ausblenden
category-tag-rail-search = Tags suchen
category-tag-rail-tags = Tags
category-tag-sheet-title = Tags
category-tag-sheet-search = Tags suchen
category-tag-sheet-filter = Nach Tag <b>„{ $tag }“</b> filtern
category-tag-sheet-type-any = Gib ein beliebiges Tag ein, um danach zu filtern.
channel-hold-open-chat = Chat öffnen
channel-hold-removed = { $name } aus der Warteschlange entfernt
channel-hold-added = { $name } zur Warteschlange hinzugefügt
channel-hold-remove-from-queue = Aus Warteschlange entfernen
channel-hold-add-to-queue = Zur Warteschlange hinzufügen
channel-hold-playing = Läuft gerade
menu-icons-unfavorite = Aus Favoriten entfernen
media-row-live = LIVE
media-row-clip = Clip
mobile-stream-card-live = Live
mobile-stream-card-drops-enabled = Drops aktiviert
mobile-stream-card-hype-train = Hype Train
mobile-stream-card-hype-level = { $name }, Level { $level }
mobile-stream-card-streak = Watch-Serie { $count }
mobile-stream-card-drops = DROPS
stream-card-tags-label = Tags
stream-queue-sheet-title = Stream-Warteschlange
stream-queue-sheet-button-queued = Stream-Warteschlange, { $count } eingereiht
stream-queue-sheet-refresh = Live-Status der Warteschlange aktualisieren
stream-queue-sheet-empty = Deine Warteschlange ist leer
stream-queue-sheet-empty-hint = Halte eine Stream-Karte gedrückt und wähle „Zur Warteschlange hinzufügen“, um festzulegen, was als Nächstes läuft.
stream-queue-sheet-desktop-only = Nur am Desktop
stream-queue-sheet-live-now = Jetzt live
stream-queue-sheet-offline = Offline
stream-queue-sheet-checking = Status wird geprüft…
stream-queue-sheet-queued = In der Warteschlange
stream-queue-sheet-play-now = { $name } jetzt abspielen
stream-queue-sheet-name-desktop-only = { $name } gibt es nur am Desktop
stream-queue-sheet-move-up = { $name } nach oben
stream-queue-sheet-move-down = { $name } nach unten
stream-queue-sheet-remove = { $name } aus der Warteschlange entfernen
stream-queue-sheet-advance = Weiter, wenn der Stream endet
stream-queue-sheet-switch-category = Bei Kategoriewechsel wechseln
stream-queue-sheet-skip-offline = Offline-Streams überspringen
tag-screen-back = Zurück zu „Stöbern“
tag-screen-remove = { $tag } entfernen
tag-screen-loading-more = Weitere Streams werden geladen
watch-screen-close = Stream schließen
watch-screen-mute = Stummschalten
watch-screen-unmute = Ton einschalten
watch-screen-show-chat = Vollständigen Chat anzeigen
chat-overlay-chrome-width = Chat-Breite
chat-overlay-chrome-background = Chat-Hintergrund
chat-overlay-chrome-hide = Chat ausblenden
dial-indicator-auto = Auto
dial-indicator-brightness = Helligkeit
dial-indicator-volume = Lautstärke
dial-indicator-reading = { $axis } { $value }
dial-indicator-zoomed = Bildfüllend gezoomt
dial-indicator-fit = An Bildschirm angepasst
mobile-channel-sheet-videos = Videos
mobile-channel-sheet-clips = Clips
mobile-channel-sheet-live-now = Jetzt live
mobile-channel-sheet-offline = Offline
mobile-channel-sheet-show = Anzeigen
mobile-channel-sheet-kind = Art
mobile-channel-sheet-period = Zeitraum
mobile-channel-sheet-load-failed = Konnten nicht geladen werden
mobile-channel-sheet-sort = Sortieren
mobile-channel-sheet-link-copied = Link kopiert
mobile-channel-sheet-watch-full = Gesamte Übertragung ab hier ansehen
channel-media-kind-archive = Vergangene Übertragungen
channel-media-kind-highlight = Highlights
channel-media-kind-upload = Uploads
channel-media-sort-recent = Neueste
channel-media-sort-popular = Beliebt
channel-media-period-24h = 24 Stunden
channel-media-period-7d = 7 Tage
channel-media-period-30d = 30 Tage
channel-media-period-all = Gesamte Zeit
channel-media-empty-archive = Noch keine vergangenen Übertragungen
channel-media-empty-highlight = Noch keine Highlights
channel-media-empty-upload = Noch keine Uploads
channel-media-empty-clips = Keine Clips in diesem Zeitraum
channel-media-recorded = Aufgezeichnet am { $date }
channel-media-recorded-bare = Aufgezeichnet
close-video-failed = Dieser Chat konnte nicht in „Chats“ geöffnet werden.
mobile-clip-editor-made = Clip erstellt
mobile-clip-editor-failed = Clip konnte nicht erstellt werden
mobile-clip-editor-create = Clip erstellen
mobile-clip-editor-preview-failed = Die Vorschau wurde nicht geladen. Du kannst trotzdem über die Zeiten kürzen.
mobile-clip-editor-pause = Pause
mobile-clip-editor-play = Auswahl abspielen
mobile-clip-editor-getting-footage = Material wird geladen
mobile-clip-editor-making-note = Du kannst das schließen. Wenn Twitch den Clip erstellt, erscheint er auf deiner Twitch-Clips-Seite.
mobile-clip-editor-add-title = Gib einen Titel ein, um den Clip zu erstellen.
mobile-clip-editor-drag-handles = Zum Kürzen die Griffe ziehen
mobile-clip-editor-title = Titel
mobile-clip-editor-name-placeholder = Gib deinem Clip einen Namen
mobile-clip-editor-making = Clip wird erstellt
mobile-clip-editor-link-copied = Link kopiert
mobile-clip-editor-open-twitch = Auf Twitch öffnen
mobile-clip-editor-gave-up = Twitch hat diesen Clip noch nicht fertiggestellt.
mobile-clip-editor-still-rendering = Twitch erstellt deinen Clip noch. Er wird hier abgespielt, sobald er fertig ist.
mobile-clip-editor-twitch-failed = Twitch konnte den Clip nicht erstellen. Versuche es erneut.
mobile-clip-sheet-title = Clip
pinned-banner-unpin = Nachricht lösen
split-handle-resize = Player und Chat anpassen, zum Zurücksetzen tippen
vertical-chat-hide = Chat ausblenden
vertical-chat-collapse = Chat einklappen
vertical-view-show-chat = Chat anzeigen
vertical-view-show-chat-new =
    Chat anzeigen, { $count } neue { $count ->
        [one] Nachricht
       *[other] Nachrichten
    }
vertical-view-landscape = Querformat
vertical-view-watch-landscape = Im Querformat ansehen
vertical-view-vertical = Hochformat
vertical-view-watch-vertical = Im Hochformat ansehen
vertical-view-ads-note = Hochformat wird direkt von Twitch abgespielt, daher kann Werbung erscheinen.
vertical-view-ad-free-detail = Die Hochformat-Ansicht wird direkt von Twitch abgespielt. Werbung kann erscheinen.
watch-tag-line-show-all = Alle { $count } Tags anzeigen
watch-tag-line-count =
    { $count ->
        [one] { $count } Tag
       *[other] { $count } Tags
    }
whisper-model-thread-empty = Noch keine Nachrichten.
whisper-model-discard = Verwerfen
whisper-model-deleted = Nachricht gelöscht
whisper-model-edited = bearbeitet
whisper-model-show-earlier = Frühere Nachrichten anzeigen
whisper-model-older-on-twitch = Ältere Nachrichten von Twitch laden
whisper-model-loading-older = Ältere Nachrichten werden geladen
whisper-model-older-failed = Ältere Nachrichten konnten nicht geladen werden.
whisper-model-fallback-reason = Nachricht konnte nicht gesendet werden. Bitte versuche es erneut.
whisper-model-someone = Jemand
whisper-model-placeholder = Nachricht an { $name }
whisper-model-today = Heute
whisper-model-yesterday = Gestern
whisper-model-today-at = Heute · { $time }
whisper-inbox-archive-failed = Die Unterhaltung konnte nicht archiviert werden.
whisper-thread-inbox = Posteingang
whisper-thread-emotes = Emotes und Emojis
whisper-thread-send = Senden
settings-backup-today = Heute
settings-backup-yesterday = Gestern
settings-backup-size-bytes =
    { $count ->
        [one] { $count } Byte
       *[other] { $count } Bytes
    }
settings-backup-size-kb = { $size } KB
settings-backup-first-copy = Die erste Kopie wird gespeichert, sobald sich das nächste Mal eine Einstellung ändert.
settings-backup-replace-with = Aktuelle Einstellungen durch { $day } ersetzen
settings-backup-restore-day = { $day } wiederherstellen
settings-backup-restoring = Wird wiederhergestellt…
settings-backup-replace-current = Aktuelle ersetzen
settings-backup-restore = Wiederherstellen
settings-backup-saved-downloads = In „Downloads“ gespeichert.
settings-backup-imported = { $name } importiert.
settings-backup-saving = Wird gespeichert…
settings-backup-save-downloads = In Downloads speichern
settings-backup-importing = Wird importiert…
settings-backup-import-file = Datei importieren
settings-screen-unknown-section = Unbekannter Bereich.
settings-section-daily-copies = Tägliche Kopien
settings-desc-streamnook-keeps-a-copy-of-2d7e = StreamNook speichert an jedem Tag, an dem du es nutzt, eine Kopie deiner Einstellungen, für die letzten 7 Tage. Falls deine Einstellungen jemals nicht geladen werden können, wird die neueste Kopie automatisch wiederhergestellt.
settings-desc-restored-your-settings-now-match-95d6 = Wiederhergestellt. Deine Einstellungen entsprechen jetzt diesem Tag.
settings-row-export = Exportieren
settings-desc-saves-the-file-to-downloads-cb6e = Speichert die Datei in „Downloads“ oder sendet sie direkt an eine App.
settings-row-import = Importieren
settings-desc-replaces-your-settings-with-the-9545 = Ersetzt deine Einstellungen durch die in der Datei. Deine Konten bleiben angemeldet.
settings-desc-save-every-setting-to-one-05fe = Speichere alle Einstellungen in einer Datei (deine Konten bleiben außen vor) oder spiele eine Datei auf diesem Handy oder einem anderen Gerät wieder ein.
you-screen-download-failed = Die Download-Seite konnte nicht geöffnet werden.
you-screen-update-to = Auf { $version } aktualisieren
you-screen-you-are-on = Du hast { $version }
you-screen-you-are-on-size = Du hast { $version } · { $size } MB
you-screen-inbox = Posteingang
you-screen-inbox-whispers = Erwähnungen, Antworten und Flüsternachrichten
you-screen-inbox-replies = Erwähnungen und Antworten
you-screen-inbox-unread = Ungelesen im Posteingang
you-screen-songs = Songs
you-screen-songs-detail = Jeder Song, den du erkannt hast
you-screen-accounts = Konten
you-screen-your-twitch = Dein Twitch
you-screen-your-clips = Deine Clips
you-screen-your-clips-detail = Clips, die du beim Zuschauen erstellt hast
you-screen-how-you-watch = So schaust du
you-screen-how-you-watch-detail = Dein Tag, deine Woche und Serien
you-screen-open-on = App öffnen mit
rewards-screen-loading-badge = Abzeichen wird geladen
rewards-screen-tab-drops = Drops
rewards-screen-tab-badges = Abzeichen
rewards-screen-connect-failed = Drops-Verbindung fehlgeschlagen: { $reason }
rewards-screen-title = Belohnungen
rewards-screen-loading-badges = Abzeichen werden geladen…
rewards-screen-no-badges = Derzeit sind keine Abzeichen verfügbar.
rewards-screen-all-badges = Alle Abzeichen
rewards-screen-updating-badges = Abzeichen werden aktualisiert
rewards-screen-loading-drops = Drops werden geladen…
rewards-screen-unreachable = Twitch nicht erreichbar · Zum Wiederholen tippen
rewards-screen-twitch-drops = Twitch Drops
rewards-screen-approval-note = Twitch fragt einmal nach, bevor StreamNook deine Drops verfolgen kann.
rewards-screen-waiting = Warten auf Twitch…
rewards-screen-approve = Auf Twitch bestätigen
rewards-screen-search = Spiele oder Kampagnen suchen
rewards-screen-in-progress = Läuft gerade
rewards-screen-available-now = Jetzt verfügbar
rewards-screen-recently-earned = Kürzlich erhalten
rewards-screen-added = Hinzugefügt: { $date }
rewards-screen-event-duration = Dauer des Events
rewards-screen-more-info = Mehr Infos
rewards-screen-link-page-failed = Die Seite zum Verknüpfen des Kontos konnte nicht geöffnet werden.
rewards-screen-live-now = Jetzt live
rewards-screen-watch-channel = { $name } ansehen
rewards-screen-reward-more = { $name }, mehr zu dieser Belohnung
rewards-screen-earned = Erhalten
rewards-screen-find-stream = Stream finden

# Root components: chat rows, chat panel, clip editor and clip player
chat-message-list-label = Chat
# { $name } is a chatter's name
chat-message-view-profile = Profil von { $name } ansehen
chat-message-click-profile = Klicken, um das Profil anzusehen
chat-message-repeat-times = { $count }-mal gesendet
# { $names } is a list of chatter names
chat-message-repeat-also = Auch gesendet von { $names }
chat-message-repeat-also-more = Auch gesendet von { $names } und { $count } weiteren
chat-message-reveal-unlisted = Nicht gelistetes 7TV-Emote { $name } anzeigen
chat-message-unlisted-tip = Nicht gelistetes 7TV-Emote · Zum Anzeigen klicken
chat-message-unlisted = Nicht gelistet
chat-message-modifier = Modifikator
chat-message-zero-width = Nullbreite
chat-message-details-copy-hint = Klicken für Details · Rechtsklick zum Kopieren
chat-message-copy-hint = Rechtsklick zum Kopieren
chat-message-reveal-copy-hint = Klicken zum Anzeigen · Rechtsklick zum Kopieren
chat-message-bits = { $count ->
        [one] { $shown } Bit
       *[other] { $shown } Bits
    }
chat-message-redeemed-highlight = „Meine Nachricht hervorheben“ eingelöst
chat-message-sent-gigantified = Hat ein vergrößertes Emote gesendet
chat-message-sent-animated = Hat eine animierte Nachricht gesendet
chat-message-sent-sub-only = Hat eine Nachricht im Nur-Abo-Modus gesendet
# { $title } is the name of a channel points reward
chat-message-redeemed-title = { $title } eingelöst
chat-message-redeemed-reward = Kanalpunkte-Belohnung eingelöst
# A verb in a row like "name redeemed reward-title 50"
chat-message-redeemed = löste ein
chat-message-event-raid = Raid
chat-message-event-returning = Wiederkehrender Chatter
chat-message-event-first = Erste Nachricht im Chat
# Label on your own highlighted messages
chat-message-event-you = Du
chat-message-event-followed = Gefolgt
chat-message-event-announcement = Ankündigung
chat-message-event-restricted = Eingeschränkter Nutzer
chat-message-event-monitored = Überwachter Nutzer
# { $name } is a channel in a shared chat
chat-message-from = Von { $name }
chat-message-from-shared-chat = Aus einem geteilten Chat
chat-message-switch-failed = Wechsel zum Stream von { $name } fehlgeschlagen
# The <name> tag marks where the chatter's name goes
chat-message-cheered = <name></name> hat <bits>{ $shown } { $count ->
        [one] Bit
       *[other] Bits
    }</bits> gecheert
chat-message-sent-super-amount = <name></name><amt> hat { $kind ->
        [sticker] einen Super Sticker
       *[chat] einen Super Chat
    } über { $amount } gesendet</amt>
chat-message-sent-super = <name></name><amt> hat { $kind ->
        [sticker] einen Super Sticker
       *[chat] einen Super Chat
    } gesendet</amt>
chat-message-donated = <name></name><amt> hat { $amount } gespendet</amt>
chat-message-donated-charity = <name></name><amt> hat { $amount } gespendet</amt><note> zugunsten von { $charity }</note>
chat-message-watch-streak = { $shown } Streams in Folge angesehen und eine Watch-Serie gestartet!
chat-message-sub-subscribed = { $name } hat abonniert!
chat-message-sub-resub = { $name } hat seit { $count ->
        [one] { $shown } Monat
       *[other] { $shown } Monaten
    } abonniert!
# { $recipient } is the viewer who received the gift
chat-message-sub-subgift = { $name } hat { $recipient } ein Abo geschenkt!
chat-message-sub-mystery = { $name } verschenkt { $count ->
        [one] { $shown } Abo
       *[other] { $shown } Abos
    } an die Community!
chat-message-sub-anon-mystery = Ein anonymer Nutzer verschenkt { $count ->
        [one] { $shown } Abo
       *[other] { $shown } Abos
    } an die Community!
chat-message-sub-anon-subgift = Ein anonymer Nutzer hat { $recipient } ein Abo geschenkt!
# Followed by a list of the viewers who got the gifts
chat-message-gifted-of = { $shown } von { $expected } verschenkt an
# Followed by a list of the viewers who got the gifts
chat-message-gifted-to = Verschenkt an
# Tag beside your own name in a list of gift recipients
chat-message-you = Du
chat-message-gifted-more = +{ $count } weitere
chat-message-show-less = Weniger anzeigen
chat-message-raiding-with = <name></name><raid> raidet mit { $shown } { $count ->
        [one] Zuschauer
       *[other] Zuschauern
    }!</raid>
chat-message-raiding = <name></name><raid> raidet!</raid>
chat-widget-watching-now = Schauen gerade zu
chat-widget-live-for = Live seit
chat-widget-no-recent = Keine neuen Nachrichten
chat-widget-waiting = Warte auf Nachrichten …
chat-widget-no-filter-match = Keine Nachrichten passen zu den aktiven Filtern
# Shown after "Chat Paused": how many messages came in
chat-widget-new-count = ({ $shown } neu)
chat-widget-youtube-unconfirmed = Deine YouTube-Nachricht wurde möglicherweise nicht gesendet
chat-widget-restore = Wiederherstellen
chat-widget-subs-only = Nur Abonnenten können schreiben.
chat-widget-drops-nothing = Hier gibt es gerade nichts zu sammeln
chat-widget-drops-stop-failed = Das Sammeln von Drops konnte nicht gestoppt werden
chat-widget-drops-start-failed = Das Sammeln von Drops konnte nicht gestartet werden
chat-widget-drops-collecting = Drops für { $game } werden gesammelt
chat-widget-hidden-filters-profile = Deine Filter und dein Chat-Profil blenden diese Nachricht aus
chat-widget-hidden-profile = Dein Chat-Profil blendet diese Nachricht aus
chat-widget-hidden-filters = Deine Filter blenden diese Nachricht aus
chat-widget-clear-filters-profile = Filter und Profil zurücksetzen
chat-widget-switch-default = Zu Standard wechseln
chat-widget-clear-filters = Filter zurücksetzen
chat-widget-hidden-settings = Deine Chat-Einstellungen blenden diese Nachricht aus
chat-widget-too-old = Diese Nachricht ist zu alt und nicht mehr im Chat
chat-widget-left-buffer = Diese Nachricht ist nicht mehr im Chatverlauf
chat-widget-no-channel-moderate = Kein Kanal zum Moderieren
chat-widget-not-sent-disconnected = Nicht gesendet: Der Chat ist nicht verbunden. Versuche es gleich noch einmal.
chat-widget-send-failed = Nachricht konnte nicht gesendet werden. Bitte versuche es erneut.
# "s" is seconds
chat-widget-slow-mode-wait = Langsamer Modus: Warte { $seconds } s.
# "s" is seconds
chat-widget-slow-mode-tip = Langsamer Modus: Du kannst in { $seconds } s wieder senden
chat-widget-paste-cut = Der eingefügte Text wurde auf { $shown } Zeichen gekürzt.
chat-widget-no-stream = Kein Stream ausgewählt
chat-widget-translate-chat = Diesen Chat übersetzen
# { $language } is the language name
chat-widget-translate-chat-target = Neue Nachrichten erscheinen auf { $language }
chat-widget-translate-chat-yours = Neue Nachrichten erscheinen in deiner Sprache
chat-widget-search-chat = Im Chat suchen
chat-widget-search-chat-detail = Hier eine Nachricht oder Person finden
chat-widget-edit-bar = Diese Leiste bearbeiten
chat-widget-edit-bar-detail = Wähle, was hier in welcher Reihenfolge erscheint
chat-widget-back-to-chat = Zurück zum Chat
chat-widget-viewers = Zuschauer
chat-widget-viewers-list = Zuschauerliste
chat-widget-absent-beside-stream = Erscheint im Chat neben dem Stream
chat-widget-absent-combined-off = Kombinierter Chat ist in den Einstellungen aus
chat-widget-absent-sign-in = Melde dich bei Twitch an, um es zu nutzen
chat-widget-absent-twitch-only = Erscheint in Twitch-Chats
# { $when } is a date and time
chat-widget-last-live = Zuletzt live: { $when }
chat-widget-not-streaming = Streamt gerade nicht
chat-widget-hide-pinned = Angepinnte Nachricht ausblenden
chat-widget-show-pinned = Angepinnte Nachricht anzeigen
chat-widget-pinned-message = Angepinnte Nachricht
chat-widget-show-header = Chat-Kopfzeile anzeigen
chat-widget-just-you = Nur du
# Follows a number: how many people are in a mod room
chat-widget-in-room = im Raum
chat-widget-connecting = Verbindung wird hergestellt …
chat-widget-chat = Chat
chat-widget-encrypted = Verschlüsselt
chat-widget-not-connected = Der Chat ist nicht verbunden. Nachrichten können nicht gesendet werden.
chat-widget-nuke-empty = Noch nichts im Chatverlauf passt dazu
# { $action } is what the nuke would do, such as ban or delete
chat-widget-nuke-preview = Vorschau ({ $action }): <n>{ $messages }</n> { $messageCount ->
        [one] Nachricht
       *[other] Nachrichten
    } von <n>{ $users }</n> { $userCount ->
        [one] Person
       *[other] Personen
    }
chat-widget-send-again = Erneut senden
# { $reason } is why the message was refused
chat-widget-not-sent = Nicht gesendet: { $reason }
chat-widget-typed-emotes = Vorschau der eingegebenen Emotes
chat-widget-unlisted-emote = { $name } · Nicht gelistetes 7TV-Emote
chat-widget-vod-chat = VOD-Chat
chat-widget-live-chat = Live-Chat
chat-widget-deck-twitch = Emotes, GIFs und Befehle
chat-widget-deck-other = Emotes und Befehle
chat-widget-share-streak = Watch-Serie teilen
chat-widget-send-message = Nachricht senden
chat-widget-cheer = Cheer mit { $shown } { $count ->
        [one] Bit
       *[other] Bits
    }
chat-widget-send-again-in = Erneut senden in { $count ->
        [one] { $count } Sekunde
       *[other] { $count } Sekunden
    }
clip-editor-preview-failed = Die Vorschau wurde nicht geladen. Du kannst trotzdem über die Zeiten kürzen.
clip-editor-making-note = Du kannst das schließen. Wenn Twitch den Clip erstellt, erscheint er auf deiner Twitch-Clips-Seite.
clip-editor-needs-title = Gib einen Titel ein, um den Clip zu erstellen.
clip-editor-create = Clip erstellen
clip-editor-failed = Clip konnte nicht erstellt werden
clip-editor-play-selection = Auswahl abspielen
clip-editor-pause = Pause
clip-editor-getting-footage = Material wird geladen
clip-editor-preview-selection = Auswahl ansehen
clip-editor-title-placeholder = Clip-Titel (erforderlich)
clip-editor-title-label = Clip-Titel
clip-editor-making = Clip wird erstellt
clip-modal-no-chat = Kein Chat für diesen Clip.
clip-modal-no-broadcast = Die Übertragung ist nicht mehr verfügbar.
clip-modal-chat-failed = Der Chat für diesen Clip konnte nicht geladen werden.
clip-modal-loading-chat = Chat wird geladen …
clip-modal-link-copied = Clip-Link kopiert
clip-modal-copy-failed = Link konnte nicht kopiert werden
clip-modal-no-channel = Kein Kanal zum Posten
clip-modal-posted = Clip im Chat gepostet
clip-modal-unconfirmed = Clip gesendet; Twitch hat es noch nicht bestätigt
clip-modal-post-failed = Konnte nicht im Chat gepostet werden
clip-modal-deleted = Clip gelöscht
clip-modal-delete-failed = Clip konnte nicht gelöscht werden
clip-modal-send-to-chat = In den Chat senden
clip-modal-edit-on-twitch = Auf Twitch bearbeiten
clip-modal-open-in-browser = Im Browser öffnen
clip-modal-confirm-delete = Löschen bestätigen?
clip-modal-created = Clip erstellt
clip-modal-hide-replay = Chat-Wiedergabe ausblenden
clip-modal-show-replay = Chat-Wiedergabe anzeigen
clip-modal-close = Clip schließen
clip-modal-load-failed = Dieser Clip konnte nicht geladen werden.
clip-modal-preparing = Dein Clip wird vorbereitet …

# Mod rooms, member profile, Twitch card moderation, watch stats
mod-room-pane-today = Heute
mod-room-pane-yesterday = Gestern
mod-room-pane-decrypt-failed = Entschlüsselung fehlgeschlagen
mod-room-pane-decrypting = wird entschlüsselt...
mod-room-pane-edited = (bearbeitet)
mod-room-pane-failed = Fehlgeschlagen
mod-room-pane-discard = Verwerfen
mod-room-pane-reply = Antworten
mod-room-pane-connect-title = Mod-Räume verbinden
mod-room-pane-connect-body = Erteile einmalig Zugriff auf die Kanäle, die du moderierst, um ihrem privaten Mod-Raum beizutreten.
mod-room-pane-opening-browser = Browser wird geöffnet...
mod-room-pane-supporter-title = Supporter-Funktion
mod-room-pane-supporter-body = Mod-Räume gibt es für StreamNook-Supporter und -Abonnenten.
mod-room-pane-become-supporter = Supporter werden
mod-room-pane-none-title = Hier gibt es keinen Mod-Raum
mod-room-pane-none-body = Du moderierst diesen Kanal nicht, deshalb gibt es keinen Raum zum Beitreten.
mod-room-pane-error-title = Mod-Raum nicht erreichbar
mod-room-pane-error-body = Beim Verbinden ist etwas schiefgelaufen. Versuche es gleich noch einmal.
mod-room-pane-empty = Noch keine Nachrichten. Sag deinem Mod-Team Hallo.
mod-room-pane-new = Neu
mod-room-pane-jump-to-latest = Zu den neuesten springen
# { $name } is a chat member typing in the mod room
mod-room-pane-typing-one = { $name } tippt...
mod-room-pane-typing-two = { $first } und { $second } tippen...
mod-room-pane-typing-several = Mehrere Personen tippen...
mod-room-pane-editing = Nachricht wird bearbeitet
mod-room-pane-attach-image = Bild anhängen
mod-room-pane-emotes = Emotes
mod-room-pane-placeholder-connecting = Verbinde...
mod-room-pane-placeholder-encrypted = Verschlüsselte Nachricht
mod-room-pane-placeholder-securing = Raum wird abgesichert...
mod-room-pane-send = Senden
mod-room-pane-attachment-unavailable = Anhang nicht verfügbar
mod-room-pane-attachment-alt = Anhang
identity-chips-paint = 7TV-Paint: { $name }
identity-chips-atmosphere = Atmosphäre: { $name }
identity-chips-open-7tv = 7TV-Profil öffnen
member-profile-hero-fallback-name = StreamNook-Mitglied
member-profile-hero-views = Profilaufrufe
# Short for "number", shown before a member's StreamNook number
member-profile-hero-number-sign = Nr.
profile-nameplate-open-page = StreamNook-Seite von { $name } öffnen
profile-nameplate-link-copied = Link kopiert
relic-strip-title = Relikte
relic-strip-view-all = Alle ansehen ({ $count })
reliquary-title = Reliquiar
twitch-card-moderate-press-again = Zum Bannen erneut drücken
twitch-card-moderate-change-refused = Twitch hat die Änderung nicht übernommen
# { $action } is a moderation action such as "10 minutes" or "Ban"
twitch-card-moderate-shift-click = { $action }. Mit Umschalt-Klick erst im Chat bearbeiten
twitch-card-moderate-title = Moderator-Aktionen
# { $action } is the button label (such as Warn); { $name } is the person who will see the reason
twitch-card-moderate-reason-label = { $action }: der Grund, den { $name } sieht
twitch-card-moderate-reason-placeholder = Grund eingeben oder unten einen wählen
# Twitch's Low Trust treatment for a suspicious chatter
twitch-card-moderate-low-trust = Geringes Vertrauen
twitch-card-moderate-not-flagged = Twitch hat diese Person nicht markiert, solange du hier warst.
twitch-card-moderate-history = Verlauf
twitch-card-moderate-asking = Frage Twitch...
twitch-card-moderate-no-answer = Twitch hat nicht geantwortet. Versuche es gleich noch einmal.
twitch-card-moderate-empty = Hier ist nichts verzeichnet.
# { $name } is the moderator who took the action
twitch-card-moderate-by = von { $name }
twitch-card-moderate-show-fewer = Weniger anzeigen
twitch-card-moderate-show-all = Alle { $count } anzeigen
watch-section-persona-early-bird = Frühaufsteher
watch-section-persona-early-bird-owner = Du bist vor dem Rest des Chats wach.
watch-section-persona-early-bird-pub = Vor dem Rest des Chats wach.
watch-section-persona-afternoon = Nachmittags-Stammgast
watch-section-persona-afternoon-owner = Deine Streams halten mit dem Nachmittag Schritt.
watch-section-persona-afternoon-pub = Streams halten mit dem Nachmittag Schritt.
watch-section-persona-prime-time = Primetime-Gucker
watch-section-persona-prime-time-owner = Du tauchst genau dann auf, wenn der Chat aufwacht.
watch-section-persona-prime-time-pub = Taucht genau dann auf, wenn der Chat aufwacht.
watch-section-persona-night-owl = Nachteule
watch-section-persona-night-owl-owner = Deine Schlafenszeit ist eher eine Empfehlung.
watch-section-persona-night-owl-pub = Die Schlafenszeit ist hier eher eine Empfehlung.
watch-section-part-morning = Morgen
watch-section-part-afternoon = Nachmittag
watch-section-part-evening = Abend
watch-section-part-late-night = Spätnacht
watch-section-this-month = Dieser Monat
watch-section-last-month = Letzter Monat
watch-section-only-you = Nur du siehst das
watch-section-peak-badge = SPITZE
watch-section-percent-of-peak = { $pct }% der Spitze
watch-section-quiet = ruhig
watch-section-aria-by-hour = Sehzeit nach Tageszeit
watch-section-aria-by-day = Sehzeit nach Wochentag
watch-section-aria-streak-grid = Tage mit Stream, letzte sechzehn Wochen
watch-section-your-day = Dein Tag, 06:00 bis 06:00
# { $name } is the member whose profile this is
watch-section-their-day-named = Tag von { $name }, 06:00 bis 06:00
watch-section-their-day = Tagesverlauf, 06:00 bis 06:00
watch-section-eq-days = Tage am Stück
watch-section-eq-movies = Filme
watch-section-eq-work-weeks = Arbeitswochen
watch-section-eq-flights = Flüge nach Tokio
# { $time } is an hour such as 21:00
watch-section-peak-hour = Spitze { $time }
watch-section-hours-watched = Geschaute Stunden
watch-section-tracked-hours = Erfasste Stunden
# Short for hours, shown after a large number
watch-section-hours-unit = Std.
watch-section-tracked-since-recap = { $hours } erfasst seit { $date } · { $recap } aus dem Twitch Recap
watch-section-tracked-since = { $hours } erfasst seit { $date }
watch-section-tap-for-another = tippen für einen neuen
watch-section-tracked-since-h = { $hours } Std. erfasst seit { $date }
watch-section-your-rhythm = Dein Rhythmus
watch-section-rhythm = Rhythmus
watch-section-every-hour-since = jede Stunde seit { $date }
watch-section-parts-of-day = Tageszeiten
# { $part } is 0 morning, 1 afternoon, 2 evening, 3 late night
watch-section-part-share =
    { $pct }% { $part ->
        [0] morgens
        [1] nachmittags
        [2] abends
       *[3] spätnachts
    }
watch-section-busiest-hour = aktivste Stunde { $time }
# { $dow } is the weekday: 0 Monday to 6 Sunday
watch-section-most-day-owner =
    Am meisten schaust du { $dow ->
        [0] montags
        [1] dienstags
        [2] mittwochs
        [3] donnerstags
        [4] freitags
        [5] samstags
       *[6] sonntags
    }
watch-section-most-day-public = { $day } ist Stream-Tag
watch-section-your-week = Deine Woche
watch-section-week = Woche
watch-section-share-by-day = Anteil der Sehzeit pro Tag
watch-section-week-hover-top = { $day } · { $pct }% · Top-Tag
watch-section-week-hover = { $day } · { $pct }% der Sehzeit
watch-section-longest-streak = Längste Serie
watch-section-days =
    { $count ->
        [one] { $count } Tag
       *[other] { $count } Tage
    }
watch-section-date-range = { $from } bis { $to }
watch-section-days-in-a-row = Tage in Folge mit Stream
watch-section-day-unit =
    { $count ->
        [one] Tag
       *[other] Tage
    }
# { $count } is the number of channels; { $shown } is the same number formatted
watch-section-channels-on-twitch =
    { $count ->
        [one] { $shown } Kanal auf Twitch
       *[other] { $shown } Kanäle auf Twitch
    }
watch-section-top-of-on-twitch = Top { $shown } von { $total } auf Twitch
watch-section-top-on-twitch = Top { $shown } auf Twitch
watch-section-your-channels = Deine Kanäle
watch-section-channels = Kanäle
watch-section-top-by-hours = Platz 1 nach Stunden
watch-section-top-share-owner = { $hours } Std. · { $share }% deiner Stunden
watch-section-top-share-public = { $hours } Std. · { $share }% der Stunden
watch-section-level-quiet = ruhiger Tag
watch-section-level-light = kurze Session
watch-section-level-solid = solide Session
watch-section-level-heavy = lange Session
watch-section-longest-sub = längste · { $from } bis { $to }
watch-section-no-streak = noch keine Serie
watch-section-today = heute
watch-section-hover-day-streak = { $day } · { $level } · in der Serie
watch-section-hover-day = { $day } · { $level }
watch-section-streaks = Serien
watch-section-streak-counting =
    <b>{ $count ->
        [one] { $count } Tag
       *[other] { $count } Tage
    }</b> und es geht weiter.
watch-section-start-streak = Starte heute eine Serie.
# { $month } is a month name
watch-section-month-so-far = { $month } bisher
watch-section-on-pace = im Plan
watch-section-new-this-month = Neu in diesem Monat
watch-section-day-alone = Allein { $date }: { $time }.
watch-section-next-up = Als Nächstes
watch-section-hours-accolades = Stunden-Auszeichnungen
watch-section-all-accolades = Alle Stunden-Auszeichnungen gehören dir
# { $count } is the hours needed; { $hours } is the same number formatted
watch-section-accolade-hours =
    { $count ->
        [one] Auszeichnung · { $hours } Stunde
       *[other] Auszeichnung · { $hours } Stunden
    }
watch-section-of-hours = { $have } von { $target } Std.
watch-section-to-go-pace = noch { $hours } Std. · { $month } in deinem Tempo
watch-section-to-go-no-pace = noch { $hours } Std. · Noch kein Tempo
watch-section-platforms =
    { $count ->
        [one] { $count } Plattform
       *[other] { $count } Plattformen
    }
# { $count } is the number of channels; { $shown } is the same number formatted
watch-section-channel-count =
    { $count ->
        [one] { $shown } Kanal
       *[other] { $shown } Kanäle
    }
watch-section-since = seit { $date }
watch-section-lock-public = nur du siehst diese · der Rest erscheint in deinem Profil
watch-section-lock-private = nur du siehst diese
watch-section-how-you-watch = Wie du schaust
watch-section-how-name-watches = Wie { $name } schaut
watch-section-how-they-watch = Wie diese Person schaut

# Mobile shell, chat sheets, casting and the message bar
mobile-nav-following = Gefolgt
mobile-nav-browse = Stöbern
mobile-nav-drops = Drops
m-mobile-app-loading = StreamNook wird geladen
m-mobile-onboarding-tagline = Schau Twitch überall mit deinen Emotes, Abzeichen und Kosmetika.
m-mobile-onboarding-waiting = Warte auf Anmeldung
m-mobile-onboarding-sign-in-again = Erneut anmelden
m-mobile-onboarding-sign-in = Mit Twitch anmelden
m-use-mobile-boot-new-badge = Neues Abzeichen: { $name }
m-use-mobile-boot-drop-ready = Drop bereit zum Einlösen
m-use-mobile-boot-drop-claimed = Drop eingelöst
m-cast-card-pick = Wähle einen Stream, um ihn auf dem Fernseher abzuspielen.
m-cast-card-starting = Stream wird gestartet…
m-cast-card-buffering = Puffern…
m-cast-card-paused = Pausiert
m-cast-card-waiting = Warte auf den Fernseher…
m-cast-card-casting-to = Übertragung auf { $device }
m-cast-card-casting-to-speaker = Übertragung auf den Lautsprecher
m-cast-card-casting-to-tv = Übertragung auf den Fernseher
m-cast-card-play-tv = Auf dem Fernseher abspielen
m-cast-card-pause-tv = Auf dem Fernseher pausieren
m-cast-card-stop = Übertragung beenden
m-cast-card-ended = Übertragung beendet
m-cast-card-watch-here = Auf diesem Handy ansehen
m-cast-card-playing-on = Wiedergabe auf { $name }
m-cast-card-playing-on-tv = Wiedergabe auf dem Fernseher
m-cast-card-filling = Füllt den Fernseher, während du spiegelst
m-cast-card-show-phone = Mein Handy anzeigen
m-cast-sheet-title = Auf dem Fernseher ansehen
m-cast-sheet-cast = Cast
m-cast-sheet-cast-detail = Spielt auf einem Fernseher oder Lautsprecher mit Google Cast. Dein Handy ist die Fernbedienung.
m-cast-sheet-fill = { $name } ausfüllen
m-cast-sheet-fill-detail = Spielt den Stream im Vollbild auf dem Fernseher ab, auf den du spiegelst. Der Chat bleibt auf deinem Handy.
m-cast-sheet-mirror = Bildschirm spiegeln
m-cast-sheet-mirror-detail = Zeigt deinen Handybildschirm auf jedem Fernseher mit Bildschirmspiegelung.
m-cast-sheet-mirror-hint = Dieses Handy hat keine Verknüpfung zur Bildschirmspiegelung. Wische vom oberen Bildschirmrand nach unten und suche in den Schnelleinstellungen nach Bildschirm übertragen, Smart View oder Bildschirmspiegelung.
m-cast-sheet-no-play-services = Cast benötigt die Google Play-Dienste, die dieses Handy nicht hat. Die Bildschirmspiegelung funktioniert trotzdem.
m-cast-sheet-not-castable = Cast funktioniert mit Twitch- und Kick-Streams. Spiegle deinen Bildschirm, um diesen auf einem Fernseher anzusehen.
m-add-chat-sheet-title = Chat hinzufügen
m-badge-sheet-owned = Du hast dieses
m-badge-sheet-holders = { $count ->
        [one] { $shown } Inhaber
       *[other] { $shown } Inhaber
    }
m-badge-sheet-open-website = Website öffnen
m-blocked-terms-page-block-phrase = Wort oder Ausdruck sperren
m-blocked-terms-page-placeholder = Ein Wort oder Ausdruck
m-blocked-terms-page-block = Sperren
m-blocked-terms-page-wildcard-hint = Mit * fängst du jede Form eines Wortes ab, zum Beispiel spam*.
m-blocked-terms-page-length-hint = 2 bis 500 Zeichen.
m-blocked-terms-page-blocked-count = Gesperrt · { $count }
m-blocked-terms-page-blocked = Gesperrt
m-blocked-terms-page-search-label = Gesperrte Begriffe durchsuchen
m-blocked-terms-page-empty = In diesem Kanal gibt es noch keine gesperrten Begriffe.
m-blocked-terms-page-empty-hint = Nachrichten mit einem gesperrten Ausdruck erreichen den Chat nie.
m-blocked-terms-page-no-match = Nichts passt zu „{ $query }“.
m-blocked-terms-page-remove-label = { $term } entfernen
m-chat-fan-out-reply = Antworten
m-chat-fan-out-profile = Profil
m-chat-fan-out-copy = Kopieren
m-chat-fan-out-thread = Verlauf
m-chat-fan-out-translate = Übersetzen
m-chat-fan-out-delete = Löschen
m-chat-fan-out-timeout = Timeout
m-chat-fan-out-ban = Bannen
m-chat-fan-out-pin = Anheften
m-chat-fan-out-original = Original
m-chat-from-sheet-title = Chat von
m-chat-from-sheet-off = { $provider } ist in den Einstellungen deaktiviert
m-chat-from-sheet-chat = { $provider }-Chat
m-chat-from-sheet-footer = Du liest diesen Chat und schreibst dort mit deinem Konto. Die Wahl gilt für diesen Streamer auf allen seinen Plattformen.
m-chat-from-sheet-live-title = Live auf { $provider }: { $title }
m-chat-from-sheet-live = Live auf { $provider }
m-chat-from-sheet-offline = Auf { $provider }, gerade offline
m-chat-from-sheet-same = Derselbe Streamer
m-chat-from-sheet-not-them = Nicht derselbe
m-chat-from-sheet-link-offer = Streamt hier auch? Verknüpfe es, um aus diesem Chat zu lesen und zu schreiben.
m-chat-from-sheet-looking = Suche diesen Streamer auf Kick und YouTube.
m-chat-from-sheet-none = Keine andere Plattform für diesen Streamer gefunden. Ein auf einer seiner Plattformen verknüpfter Kanal erscheint hier.
m-chat-picker-open-kick = Diesen Kick-Chat öffnen
m-chat-picker-following = gefolgt
m-chat-picker-live = Live
m-chat-picker-offline = Offline
m-chat-picker-together = Zusammen
m-chat-picker-shared-chat = Gemeinsamer Chat
m-chat-picker-search = Beliebigen Kanal suchen
m-chat-picker-searching = Suche läuft…
m-chat-picker-none-found = Keine Kanäle gefunden.
m-chat-picker-results = Ergebnisse
m-chat-picker-nobody-live = Niemand, dem du folgst, ist live.
m-chat-tab-strip-live = Live
m-chat-tab-strip-close = Chat von { $name } schließen
m-chat-settings-sheet-title = Chat-Einstellungen
m-emote-sheet-copied = { $name } kopiert
m-emote-sheet-copy-failed = Der Name konnte nicht kopiert werden
m-emote-sheet-stacked = Hier gestapelte Emotes
m-emote-sheet-looking = Suche nach dem Urheber...
m-emote-sheet-copy-name = Namen kopieren
m-composer-menu-sheet-unfollow-again-named = Nochmal tippen, um { $name } zu entfolgen
m-composer-menu-sheet-unfollow-named = { $name } entfolgen
m-composer-menu-sheet-follow-named = { $name } folgen
m-composer-menu-sheet-unfollow-again = Nochmal tippen zum Entfolgen
m-composer-menu-sheet-unfollow = Entfolgen
m-composer-menu-sheet-follow = Folgen
m-composer-menu-sheet-chat = Chat
m-composer-menu-sheet-modes = Dieser Chat ist im
m-composer-menu-sheet-subscribed = Abonniert
m-composer-menu-sheet-paid-to = { $action }: { $name }
m-composer-menu-sheet-donate = An { $name } spenden
m-composer-menu-sheet-live-alerts = Live-Benachrichtigungen
m-composer-menu-sheet-add-chat = Chat hinzufügen
m-composer-menu-sheet-chat-from = Chat von
m-composer-menu-sheet-inbox = Posteingang
m-composer-menu-sheet-pinned = Angeheftete Nachricht
m-composer-menu-sheet-reload = Diesen Chat neu laden
m-composer-menu-sheet-keep = Diesen Chat behalten
m-composer-menu-sheet-commands = Chat-Befehle
m-composer-menu-sheet-closet = Garderobe und Abzeichen
m-composer-menu-sheet-profile = Chat-Profil
m-composer-menu-sheet-translate-all = Für alle Chats an
m-composer-menu-sheet-translate = Diesen Chat übersetzen
m-composer-menu-sheet-filters = Chat-Filter
m-composer-menu-sheet-search = Chat durchsuchen
m-composer-menu-sheet-moderation = Moderation
m-composer-menu-sheet-manage = Kanal verwalten
m-composer-menu-sheet-mod-tools = Moderator-Tools
m-composer-menu-sheet-close = Diesen Chat schließen
m-composer-menu-sheet-mod-hint = Halte eine Nachricht gedrückt für Löschen, Timeout und Bann.
m-manage-channel-sheet-title = Kanal verwalten
m-manage-channel-sheet-poll = Umfrage starten
m-manage-channel-sheet-prediction = Vorhersage starten
m-manage-channel-sheet-blocked = Gesperrte Begriffe
m-manage-channel-sheet-stream = Stream
m-manage-channel-sheet-moderation = Moderation
m-manage-channel-sheet-announce = Ankündigen
m-mobile-chat-filter-mods = Nur Mods
m-mobile-chat-filter-mods-detail = Streamer und Moderatoren
m-mobile-chat-filter-subs = Nur Abonnenten
m-mobile-chat-filter-subs-detail = Abonnenten, Gründer und Mitarbeiter
m-mobile-chat-filter-bots = Bots ausblenden
m-mobile-chat-filter-bots-detail = Bekannte Chat-Bots und Konten mit Bot-Abzeichen
m-mobile-chat-filter-commands = Befehle ausblenden
m-mobile-chat-filter-commands-detail = Nachrichten, die mit ! oder / beginnen
m-mobile-chat-filter-title-channel = Filter · { $channel }
m-mobile-chat-filter-title = Chat-Filter
m-mobile-chat-filter-quick = Schnellfilter
m-mobile-chat-filter-global = Global an
m-mobile-chat-filter-ascii-detail = Eingeschaltet über /localascii
m-mobile-chat-filter-ascii = Nur ASCII
m-mobile-chat-filter-saved = Gespeicherte Filter
m-mobile-chat-filter-all = Alle Nachrichten
m-mobile-chat-filter-reset = Filter zurücksetzen
m-mobile-chat-filter-footer = Filter gelten nur für deine Ansicht in diesem Raum und nur für diese Sitzung. Es werden keine Nachrichten gelöscht.
m-chat-identity-sheet-equip-failed = Das Abzeichen konnte nicht angelegt werden.
m-chat-identity-sheet-badge-failed = 7TV-Abzeichen konnte nicht gewechselt werden.
m-chat-identity-sheet-paint-failed = 7TV-Paint konnte nicht gewechselt werden.
m-chat-identity-sheet-color-failed = Deine Namensfarbe konnte nicht geändert werden.
m-chat-identity-sheet-title = Garderobe und Abzeichen
m-chat-identity-sheet-look = Dein Aussehen ändern
m-chat-identity-sheet-closet-count = Garderobe ({ $count })
m-chat-identity-sheet-closet = Garderobe
m-chat-identity-sheet-one-at-a-time = Einzeln
m-chat-identity-sheet-manage = In „Profil bearbeiten“ verwalten
m-chat-identity-sheet-search = Abzeichen und Paints durchsuchen...
m-chat-identity-sheet-search-label = Abzeichen und Paints durchsuchen
m-chat-identity-sheet-twitch-badge = Twitch-Abzeichen
m-chat-identity-sheet-drops-sign-in = Drops-Anmeldung erforderlich
m-chat-identity-sheet-no-badges = Keine passenden Twitch-Abzeichen.
m-chat-identity-sheet-7tv-badge = 7TV-Abzeichen
m-chat-identity-sheet-connect-7tv = 7TV verbinden
m-chat-identity-sheet-no-7tv-badge = Kein 7TV-Abzeichen
m-chat-identity-sheet-7tv-paint = 7TV-Paint
m-chat-identity-sheet-color = Chat-Farbe
m-chat-identity-sheet-custom-color = Eigene Farbe { $color }
m-mobile-chat-input-failure = etwas ist schiefgelaufen
m-mobile-chat-input-reason = Grund: { $reason }
m-mobile-chat-input-timed-out-by = Timeout von { $name }
m-mobile-chat-input-commands-twitch-only = Befehle funktionieren nur in Twitch-Chats
m-mobile-chat-input-commands-open-stream = Öffne den Stream dieses Kanals, um hier Befehle auszuführen
m-mobile-chat-input-restricted = Chat eingeschränkt
m-mobile-chat-input-slow-long = Langsamer Modus: Du kannst in { $seconds } s wieder senden
m-mobile-chat-input-slow-short = Wieder senden in { $seconds } s
m-mobile-chat-input-finish = Nachricht fertig schreiben
m-mobile-chat-input-write = Nachricht schreiben
m-mobile-chat-input-options = Chat-Optionen
m-mobile-chat-input-emotes-gifs = Emotes, Emoji und GIFs
m-mobile-chat-input-emotes = Emotes und Emoji
m-mobile-chat-input-kick-waiting = Warte auf deine Anmeldung
m-mobile-chat-input-kick-sign-in = Bei Kick anmelden, um zu chatten
m-mobile-chat-input-unavailable = Chat nicht verfügbar
m-mobile-chat-input-char-count = { $count } von { $limit } Zeichen
m-mobile-chat-input-commands = Chat-Befehle
m-mobile-chat-input-wallet-close = Wallet schließen
m-mobile-chat-input-wallet = Wallet
m-mobile-chat-input-send-wait = { $count ->
        [one] Wieder senden in { $count } Sekunde
       *[other] Wieder senden in { $count } Sekunden
    }
m-mobile-chat-input-cheer = { $count ->
        [one] { $count } Bit cheeren
       *[other] { $count } Bits cheeren
    }
m-mobile-chat-input-send = Senden
m-mobile-chat-input-keyboard-show = Tastatur anzeigen
m-mobile-chat-input-keyboard-hide = Tastatur ausblenden
m-mobile-chat-input-inbox-close = Posteingang schließen
m-mobile-chat-input-inbox-new = { $count ->
        [one] Posteingang, { $count } neu
       *[other] Posteingang, { $count } neu
    }
m-mobile-chat-input-inbox = Posteingang
m-mobile-chat-input-options-new = { $count ->
        [one] Chat-Optionen, { $count } neu im Posteingang
       *[other] Chat-Optionen, { $count } neu im Posteingang
    }

# Automations on iPhone: models, tones, store and Settings panel
ios-automation-models-run-on-desc = Regeln auf „Live“ handeln für dich. Regeln auf „Test“ schreiben weiterhin nur in die Aktivität.
ios-automation-models-reward-untitled = Unbenannte Belohnung
ios-automation-models-reward-label = { $name } ({ $price } Punkte)
ios-automation-models-reward-label-off = { $name } ({ $price } Punkte, aus)
ios-automation-models-event-new-subs = Neue Abos
ios-automation-models-event-resubs = Resubs
ios-automation-models-event-gifted-subs = Geschenkte Abos
ios-automation-models-event-gift-bombs = Gift-Bombs
ios-automation-models-event-super-stickers = Super Stickers
ios-automation-models-event-new-members = Neue Mitglieder
ios-automation-models-event-gifted-memberships = Geschenkte Mitgliedschaften
ios-automation-models-event-tiktok-gifts = Geschenke
ios-automation-models-event-tiktok-shares = Weitergaben
ios-automation-models-try-super-chat = Ein Super Chat
ios-automation-models-try-super-sticker = Ein Super Sticker
ios-automation-models-try-new-member = Ein neues Mitglied
ios-automation-models-try-tiktok-gift = Ein Geschenk
ios-automation-models-try-tiktok-follow = Ein Follow
ios-automation-models-try-tiktok-share = Eine Weitergabe
ios-automation-models-amount-months = Monate
ios-automation-models-amount-gifts = Geschenke
ios-automation-models-amount-viewers = Zuschauer
ios-automation-models-badge-leg-announced-words = Postet, sobald Twitch ein neues Abzeichen erstmals zeigt.
ios-automation-models-badge-leg-earnable-words = Postet, sobald ein Abzeichen verdient werden kann.
ios-automation-models-badge-leg-both-words = Postet bei der Ankündigung und noch einmal, sobald es verdient werden kann.
ios-automation-models-link-post-streamnook = Den StreamNook-Link posten
ios-automation-models-link-post-without = Ohne Link posten
ios-automation-models-trigger-whisper = Eine Flüsternachricht
ios-automation-models-trigger-timer = Ab und zu
ios-automation-models-trigger-clock = Zu einer Uhrzeit
ios-automation-models-trigger-uptime = Wenn der Stream diese Laufzeit erreicht
ios-automation-models-trigger-delay = Nachdem der Chat geöffnet wurde
ios-automation-models-live-change-online = Geht live
ios-automation-models-live-change-offline = Geht offline
ios-automation-models-roles-broadcaster = Der Streamer
ios-automation-models-roles-moderators = Moderatoren
ios-automation-models-roles-vips = VIPs
ios-automation-models-roles-subscribers = Abonnenten
ios-automation-models-roles-everyone-else = Alle anderen
ios-automation-models-action-name-reply = Antworten
ios-automation-models-action-name-send = Nachricht posten
ios-automation-models-action-name-notify = Mich benachrichtigen
ios-automation-models-action-name-speak = Laut vorlesen
ios-automation-models-action-name-highlight = Nachricht hervorheben
ios-automation-models-action-name-command = Befehl ausführen
ios-automation-models-action-name-whisper = Flüstern
ios-automation-models-action-name-timeout = Timeout verhängen
ios-automation-models-action-name-delete = Nachricht löschen
ios-automation-models-action-name-pin = Nachricht anheften
ios-automation-models-action-name-announce = Ankündigen
ios-automation-models-action-name-shoutout = Shoutout geben
ios-automation-models-action-name-join-chat = Chat verbunden halten
ios-automation-models-action-name-leave-chat = Chat nicht mehr verbunden halten
ios-automation-models-action-name-wait = Warten
ios-automation-models-action-name-log = Protokollieren
ios-automation-models-action-word-send = Posten
ios-automation-models-action-word-speak = Sagen
ios-automation-models-action-word-highlight = Hervorheben
ios-automation-models-action-word-command = Ausführen
ios-automation-models-action-word-timeout = Timeout verhängen
ios-automation-models-action-word-pin = Anheften
ios-automation-models-action-word-shoutout = Shoutout geben
ios-automation-models-action-word-join = Beitreten
ios-automation-models-action-word-leave = Verlassen
ios-automation-models-action-word-log = Protokollieren
ios-automation-models-action-word-notify = Benachrichtigen
ios-automation-models-command-slow-on = Langsamer Modus an
ios-automation-models-command-slow-off = Langsamer Modus aus
ios-automation-models-command-followers-on = Nur Follower an
ios-automation-models-command-followers-off = Nur Follower aus
ios-automation-models-command-subscribers-on = Nur Abonnenten an
ios-automation-models-command-subscribers-off = Nur Abonnenten aus
ios-automation-models-command-unique-chat-on = Einzigartiger Chat an
ios-automation-models-command-unique-chat-off = Einzigartiger Chat aus
ios-automation-models-command-emote-only-on = Nur Emotes an
ios-automation-models-command-emote-only-off = Nur Emotes aus
ios-automation-models-command-marker = Stream-Marker setzen
ios-automation-models-command-set-title = Stream-Titel festlegen
ios-automation-models-command-set-category = Kategorie festlegen
ios-automation-models-badge-phase-earnable = kann verdient werden
ios-automation-models-badge-phase-announced = angekündigt
ios-automation-models-gap-seconds = { $count } Sek.
ios-automation-models-gap-minutes = { $count } Min.
ios-automation-models-timeout-days =
    { $count ->
        [one] { $count } Tag
       *[other] { $count } Tage
    }
ios-automation-models-timeout-hours =
    { $count ->
        [one] { $count } Stunde
       *[other] { $count } Stunden
    }
ios-automation-models-dot-on = Automationen sind hier aktiv
ios-automation-models-dot-waiting = Automationen warten auf StreamNook
ios-automation-models-sample-hello-there = Hallo!
ios-automation-models-sample-mention = @{ $name }, bist du da?
ios-automation-models-sample-first-message = Hallo zusammen!
ios-automation-models-sample-whisper = Hallo
ios-automation-tone-subtle-boop = Dezentes Bip
ios-automation-tone-cozy-knock = Gemütliches Klopfen
ios-automation-tone-fireplace-crackle = Kaminknistern
ios-automation-tone-raindrop = Regentropfen
ios-automation-tone-wind-chime = Windspiel
ios-automation-tone-morse-sms = Morse-SMS
ios-automation-tone-pager = Pager
ios-automation-tone-flip-phone = Klapphandy
ios-automation-tone-arcade = Spielhalle
ios-automation-tone-spy-gadget = Spionage-Gadget
ios-automation-tone-old-ringtone = Alter Klingelton
ios-automation-tone-gran-vals = Gran Vals
ios-automation-tone-custom-sound = Eigener Sound
ios-automations-store-generic-error = Das hat nicht geklappt. Versuche es noch einmal.
ios-automations-store-no-category = Keine Kategorie mit dem Namen { $name }
ios-automations-store-lookup-failed = Kategorien konnten nicht abgerufen werden: { $error }
ios-automations-panel-hide-templates = Vorlagen ausblenden
ios-automations-panel-sends-as = Sendet als { $name }
ios-automations-panel-runs-elsewhere = Läuft auf deinen anderen Geräten
ios-automations-panel-rule = Regel
ios-automations-panel-rule-options = Optionen für { $name }
ios-automations-panel-turn-off = { $name } ausschalten
ios-automations-panel-turn-on = { $name } einschalten
ios-automations-panel-this-rule = diese Regel
ios-automations-panel-delete-title = { $name } löschen?
ios-automations-panel-delete-rule = Regel löschen
ios-automations-panel-delete-note = Die zugehörige Aktivität bleibt erhalten.
ios-automations-panel-away-for-message = Abwesend seit { $span }: { $message }
settings-desc-rules-run-while-streamnook-is-573f = Regeln laufen, solange StreamNook auf diesem Smartphone offen ist. Auf mehreren Geräten antwortet das Gerät, das etwas zuerst sieht.

# Phone chat, moderation, streak banners and inbox
m-held-rows-decided = Zurückgehaltene Nachricht entschieden
m-inbox-arrival-now = jetzt
# Spoken label of a new inbox card: { $name } sent it, { $lead } is a short link word such as "in", { $place } is the channel, { $text } is the message
m-inbox-arrival-open = { $name } { $lead } { $place }: { $text }. Öffnen
m-inbox-arrival-whispered = flüsterte
m-inbox-model-someone = Jemand
# { $text } is the last whisper you sent
m-inbox-model-you-said = Du: { $text }
m-inbox-panel-failed = Der Posteingang konnte nicht geladen werden.
m-inbox-panel-failed-hint = Versuch es gleich noch einmal.
m-inbox-panel-loading-more = Lädt
m-inbox-panel-mark-all-read = Alle als gelesen markieren
m-inbox-panel-mark-read = Als gelesen markieren
m-inbox-panel-mute-chat = Chat stummschalten
m-inbox-panel-new-count = { $count } neu
m-inbox-panel-notification-settings = Benachrichtigungseinstellungen
m-inbox-panel-same-message = Dieselbe Nachricht
m-inbox-panel-show-older = Ältere anzeigen
m-inbox-panel-title = Posteingang
m-inbox-panel-unmute-chat = Stummschaltung des Chats aufheben
m-inbox-panel-unread = Ungelesen
# Spoken label of a whisper row: { $name } is the other person, { $preview } the newest message
m-inbox-panel-whisper-read = { $name }: { $preview }
m-inbox-panel-whisper-unread = Ungelesen. { $name }: { $preview }
# Marks the newest whisper as one you sent
m-inbox-panel-you = Du:
# { $name } is the emote's name
m-inbox-parts-reveal-unlisted = Nicht gelistetes 7TV-Emote { $name } anzeigen
m-inbox-parts-deleted = Nachricht von einem Moderator gelöscht
# { $count } is how many unread items there are
m-inbox-sheet-mark-all-read = Alle als gelesen markieren, { $count } neu
m-inbox-sheet-notification-settings = Benachrichtigungseinstellungen
m-inbox-sheet-title = Posteingang
m-inbox-text-chip-highlights = Hervorhebungen
m-inbox-text-chip-mentions = Erwähnungen
m-inbox-text-chip-whispers = Flüsternachrichten
# Short time ago in the inbox: 2 days
m-inbox-text-days = { $count } T
m-inbox-text-empty-all = Noch nichts hier.
m-inbox-text-empty-all-hint = Erwähnungen, Antworten, Hervorhebungen und Flüsternachrichten erscheinen hier.
m-inbox-text-empty-highlights = Noch keine Hervorhebungen.
m-inbox-text-empty-highlights-hint = Nachrichten mit einer deiner Hervorhebungsphrasen erscheinen hier.
m-inbox-text-empty-mentions = Noch keine Erwähnungen.
m-inbox-text-empty-mentions-hint = Wenn dich jemand in einem Chat erwähnt oder dir antwortet, erscheint es hier.
m-inbox-text-empty-whispers = Noch keine Flüsternachrichten.
m-inbox-text-empty-whispers-hint = Deine Twitch-Flüsterunterhaltungen erscheinen hier.
m-inbox-text-empty-whispers-syncing = Deine Flüsternachrichten werden von Twitch geladen.
m-inbox-text-empty-whispers-syncing-hint = Deine Unterhaltungen erscheinen hier, sobald sie eintreffen.
# The line under an inbox row that folds identical items
m-inbox-text-folded-gifts =
    { $count ->
        [one] { $count } identisches Geschenk
       *[other] { $count } identische Geschenke
    }
m-inbox-text-folded-mentions =
    { $count ->
        [one] { $count } identische Erwähnung
       *[other] { $count } identische Erwähnungen
    }
m-inbox-text-folded-messages =
    { $count ->
        [one] { $count } identische Nachricht
       *[other] { $count } identische Nachrichten
    }
m-inbox-text-folded-replies =
    { $count ->
        [one] { $count } identische Antwort
       *[other] { $count } identische Antworten
    }
# Sits right before the channel name on an inbox row
m-inbox-text-gifted-you-in = hat dir ein Abo geschenkt in
# Short time ago in the inbox: 3 hours
m-inbox-text-hours = { $count } Std.
# Sits right before the channel name on an inbox row
m-inbox-text-in = in
# Short time ago in the inbox: 5 minutes
m-inbox-text-minutes = { $count } Min.
m-inbox-text-now = jetzt
m-inbox-text-whispered = flüsterte
m-inbox-title-button-label = Posteingang
# { $count } is the number of unread items; the button opens the inbox
m-inbox-title-button-unread = Posteingang, { $count } neu
m-inbox-tray-close = Posteingang schließen
m-inbox-tray-label = Posteingang
m-inbox-tray-unread = Posteingang, { $count } neu
m-live-alerts-text-channels-muted =
    { $count ->
        [one] { $count } Kanal stummgeschaltet
       *[other] { $count } Kanäle stummgeschaltet
    }
m-live-alerts-text-copy-muted =
    { $count ->
        [one] { $count } Kanal stummgeschaltet, dessen Twitch-Glocke aus ist.
       *[other] { $count } Kanäle stummgeschaltet, deren Twitch-Glocke aus ist.
    }
m-live-alerts-text-copy-muted-truncated =
    { $count ->
        [one] { $count } Kanal stummgeschaltet, dessen Twitch-Glocke aus ist. Nur deine ersten 2.000 Follows wurden geprüft.
       *[other] { $count } Kanäle stummgeschaltet, deren Twitch-Glocke aus ist. Nur deine ersten 2.000 Follows wurden geprüft.
    }
m-live-alerts-text-copy-nothing = Nichts Neues zu übernehmen. Jeder Kanal, dessen Twitch-Glocke aus ist, ist schon stummgeschaltet.
m-live-alerts-text-copy-nothing-truncated = Nichts Neues zu übernehmen. Jeder Kanal, dessen Twitch-Glocke aus ist, ist schon stummgeschaltet. Nur deine ersten 2.000 Follows wurden geprüft.
m-live-alerts-text-error-busy = Deine Glocken werden bereits übernommen.
m-live-alerts-text-error-save-failed = Das ließ sich nicht speichern. Versuch es noch einmal.
m-live-alerts-text-error-signed-out = Melde dich bei Twitch an, um deine Glocken zu übernehmen.
m-live-alerts-text-error-stale = Diese Übernahme lässt sich nicht mehr rückgängig machen.
m-live-alerts-text-error-twitch = Twitch hat nicht geantwortet. Versuch es gleich noch einmal.
m-live-alerts-text-error-wrong-account = Hier ist Twitch mit einem anderen Konto angemeldet. Wechsle zurück, um deine Glocken zu übernehmen.
m-live-alerts-text-everything = Alles, dem du folgst
m-live-alerts-text-everything-except = Alles, dem du folgst, außer { $count }
m-live-alerts-text-intro-all = Du wirst über jeden Kanal benachrichtigt, dem du folgst. Schalte aus, was du nicht hören möchtest.
m-live-alerts-text-intro-except = Du wirst über jeden Kanal benachrichtigt, dem du folgst, außer { $count }.
m-live-alerts-text-intro-muted =
    { $count ->
        [one] { $count } Kanal ist stummgeschaltet.
       *[other] { $count } Kanäle sind stummgeschaltet.
    }
m-live-alerts-text-undo-back-on =
    { $count ->
        [one] Die Meldungen sind für { $count } Kanal wieder an.
       *[other] Die Meldungen sind für { $count } Kanäle wieder an.
    }
m-live-alerts-text-undo-nothing = Nichts mehr rückgängig zu machen.
m-mention-context-card-deleted = Nachricht von einem Moderator gelöscht
m-mention-context-card-older = Älter als der Chatverlauf
m-mobile-chat-pane-clear-both = Filter und Profil zurücksetzen
m-mobile-chat-pane-clear-filters = Filter zurücksetzen
m-mobile-chat-pane-dismiss-swipe-hint = Wisch-Hinweis ausblenden
m-mobile-chat-pane-hidden-by-both = Deine Filter und dein Chat-Profil blenden diese Nachricht aus
m-mobile-chat-pane-hidden-by-filters = Deine Filter blenden diese Nachricht aus
m-mobile-chat-pane-hidden-by-profile = Dein Chat-Profil blendet diese Nachricht aus
m-mobile-chat-pane-hidden-by-settings = Deine Chat-Einstellungen blenden diese Nachricht aus
m-mobile-chat-pane-live-chat = Live-Chat
m-mobile-chat-pane-moved-paused = Der Chat hat sich beim Drücken bewegt und ist pausiert. Tippe noch einmal, um auszuwählen.
m-mobile-chat-pane-no-match = Keine Nachrichten passen zu den aktiven Filtern
m-mobile-chat-pane-no-recent = Keine aktuellen Nachrichten
m-mobile-chat-pane-pin-failed = Die Nachricht konnte nicht angepinnt werden.
# { $name } is the name of the active chat profile
m-mobile-chat-pane-profile-label = Chat-Profil: { $name }
# { $name } is the name of the active chat profile
m-mobile-chat-pane-profile-reset = Profil „{ $name }“ zurücksetzen
m-mobile-chat-pane-reload = Neu laden
# { $name } is the name of a chat filter
m-mobile-chat-pane-remove-filter = Filter „{ $name }“ entfernen
m-mobile-chat-pane-sign-in-again = Erneut anmelden
m-mobile-chat-pane-stop-translating-all = Übersetzung aller Chats beenden
m-mobile-chat-pane-stop-translating-this = Übersetzung dieses Chats beenden
m-mobile-chat-pane-swipe-mod-left = Wische eine Nachricht nach links, um sie zu moderieren
m-mobile-chat-pane-swipe-mod-right = Wische eine Nachricht nach rechts, um sie zu moderieren
m-mobile-chat-pane-switch-default = Zu Standard wechseln
m-mobile-chat-pane-too-old = Diese Nachricht ist zu alt, um noch im Chat zu sein
m-mobile-chat-pane-translating = Übersetzung
# { $language } is the language chat is translated into
m-mobile-chat-pane-translating-to = Übersetzung: { $language }
m-mobile-chat-pane-video-chat = Chat zu diesem Video
m-mobile-chat-pane-vod-chat = VOD-Chat
m-mobile-chat-profile-sheet-active-preset = Aktive Voreinstellung
m-mobile-chat-profile-sheet-default-detail = Deine normalen Chat-Einstellungen
m-mobile-chat-profile-sheet-footer = Ein Profil ändert, wie der Chat aussieht, solange es aktiv ist. Deine normalen Chat-Einstellungen bleiben unverändert.
m-mobile-chat-profile-sheet-manage = Profile verwalten
m-mobile-chat-profile-sheet-title = Chat-Profil
m-mobile-chat-search-sheet-clear = Suchanfrage löschen
m-mobile-chat-search-sheet-failed = Suche fehlgeschlagen
m-mobile-chat-search-sheet-hint = Gib ein Wort oder einen Namen ein oder grenze mit from:user oder is:sub ein.
m-mobile-chat-search-sheet-input = Chat-Nachrichten durchsuchen
m-mobile-chat-search-sheet-no-chats = Keine offenen Chats zum Durchsuchen.
m-mobile-chat-search-sheet-no-match = Im letzten Verlauf passt nichts.
m-mobile-chat-search-sheet-placeholder-all = Alle offenen Chats durchsuchen (in:, from:, is:sub)
m-mobile-chat-search-sheet-placeholder-this = Nachrichten durchsuchen (from:, is:sub, badge:, !)
m-mobile-chat-search-sheet-scope = Suchbereich
m-mobile-chat-search-sheet-scope-all = Alle offenen Chats
m-mobile-chat-search-sheet-scope-this = Dieser Chat
m-mobile-chat-search-sheet-title = Chat durchsuchen
# { $channel } is the channel being searched
m-mobile-chat-search-sheet-title-channel = Suche · { $channel }
m-mobile-command-sheet-empty = Nichts passt. Probiere ein Wort aus dem, was du tun möchtest, etwa ban, slow oder reminder.
m-mobile-command-sheet-search = Befehle durchsuchen
m-mobile-command-sheet-title = Chat-Befehle
# Label of the small person mark on an emote suggestion that comes from a chatter
m-mobile-emote-carousel-chatter = Chatter
m-mobile-emote-carousel-hint = Wischen, zum Verwenden tippen
m-moderation-list-allowed = Erlaubt
m-moderation-list-allowed-by = Erlaubt von { $name }
m-moderation-list-answered = Beantwortet
m-moderation-list-approved = Genehmigt
m-moderation-list-approved-by = Genehmigt von { $name }
# { $name } is the moderator, { $target } the person who asked to be unbanned
m-moderation-list-approved-unban-request = { $name } hat die Entbannungsanfrage von { $target } genehmigt
m-moderation-list-denied = Abgelehnt
m-moderation-list-denied-by = Abgelehnt von { $name }
m-moderation-list-expired = Abgelaufen
m-moderation-list-now-banned-by = Jetzt gebannt von { $name }
m-moderation-list-now-timed-out-by = Jetzt mit Timeout belegt von { $name }
m-moderation-list-request-denied = Abgelehnt
m-moderation-list-request-denied-by = Abgelehnt von { $name }
# Stands in for a chatter's name when it is unknown
m-moderation-list-them = die Person
m-moderation-list-timeout-ended = Timeout beendet
m-moderation-list-timeout-lifted-by = Timeout aufgehoben von { $name }
m-moderation-list-unbanned = Entbannt
m-moderation-list-unbanned-by = Entbannt von { $name }
m-moderation-sheet-allow = Erlauben
m-moderation-sheet-approve = Genehmigen
m-moderation-sheet-approved = Genehmigt
m-moderation-sheet-block = Sperren
m-moderation-sheet-block-placeholder = Phrase sperren
# { $text } is the phrase just blocked
m-moderation-sheet-blocked = „{ $text }“ gesperrt
m-moderation-sheet-chat-modes = Chat-Modi und Schutzmodus
m-moderation-sheet-denied = Abgelehnt
m-moderation-sheet-deny = Ablehnen
m-moderation-sheet-failed = Das hat nicht geklappt
m-moderation-sheet-held = Von AutoMod zurückgehalten
# { $count } is how many messages wait for a decision
m-moderation-sheet-held-count = Von AutoMod zurückgehalten · { $count }
m-moderation-sheet-lift-timeout = Timeout aufheben
# The pill on a section that shows how many new rows arrived
m-moderation-sheet-new = { $count } neu
m-moderation-sheet-no-actions = Keine Moderatoraktionen, seit du diesen Chat geöffnet hast.
m-moderation-sheet-no-nuke = Kein /nuke aktiv
m-moderation-sheet-no-requests = Gerade bittet niemand um eine Entbannung.
m-moderation-sheet-nothing-held = Gerade wird nichts zurückgehalten.
m-moderation-sheet-recent-actions = Letzte Aktionen
m-moderation-sheet-reply-placeholder = Antwort, die die Person sieht (optional)
# { $name } is the person who asked to be unbanned
m-moderation-sheet-reply-to = Antwort an { $name }
m-moderation-sheet-requests = Entbannungsanfragen
# { $count } is how many requests wait for an answer
m-moderation-sheet-requests-count = Entbannungsanfragen · { $count }
# Heading of the section with room-wide actions
m-moderation-sheet-room = Raum
m-moderation-sheet-stop-nuke = Laufendes /nuke stoppen
m-moderation-sheet-timeout-lifted = Timeout aufgehoben
m-moderation-sheet-title = Moderation
m-moderation-sheet-unban = Entbannen
m-moderation-sheet-unbanned = Entbannt
# { $text } is the phrase just unblocked
m-moderation-sheet-unblocked = „{ $text }“ entsperrt
m-reply-swipe-hint = Wische eine Nachricht nach links, um zu antworten
m-reply-swipe-hint-flipped = Wische eine Nachricht nach rechts, um zu antworten
m-reply-swipe-hint-short = Nach links wischen zum Antworten
m-reply-swipe-hint-short-flipped = Nach rechts wischen zum Antworten
# { $count } is how many messages arrived while chat was paused
m-resume-label-new-messages =
    { $count ->
        [one] { $count } neue Nachricht, springt zu den neuesten Nachrichten
       *[other] { $count } neue Nachrichten, springt zu den neuesten Nachrichten
    }
m-resume-label-scroll-latest = Zu den neuesten Nachrichten scrollen
m-seven-tv-connect-title = Bei 7TV anmelden
m-streak-banners-cancel-share = Teilen abbrechen
m-streak-banners-dismiss-resub = Resub ausblenden
m-streak-banners-dismiss-watch = Watch-Serie ausblenden
m-streak-banners-failed = Das hat nicht geklappt. Versuch es noch einmal.
# { $name } is the person who gifted you the sub
m-streak-banners-from-gifter = von { $name }
m-streak-banners-gift-shared = Dein geschenktes Abo ist geteilt
m-streak-banners-gift-sub = Geschenktes Abo
# { $months } is the length of your sub streak in months
m-streak-banners-include-streak = Die { $months }-Monats-Serie einbeziehen
m-streak-banners-months =
    { $count ->
        [one] { $count } Monat
       *[other] { $count } Monate
    }
m-streak-banners-resub = Resub
m-streak-banners-resub-shared = Dein Resub ist geteilt
m-streak-banners-sending = Wird gesendet…
m-streak-banners-sends-next = Wird mit deiner nächsten Nachricht gesendet
m-streak-banners-sharing-gift = Dein geschenktes Abo wird geteilt
m-streak-banners-sharing-resub = Dein Resub wird geteilt
m-streak-banners-sharing-watch = Deine Watch-Serie wird geteilt
m-streak-banners-streams =
    { $count ->
        [one] { $count } Stream
       *[other] { $count } Streams
    }
m-streak-banners-watch-shared = Deine Watch-Serie ist geteilt
m-streak-banners-watch-streak = Watch-Serie
m-warning-box-acknowledge-failed = Die Warnung konnte nicht bestätigt werden
m-warning-box-acknowledging = Wird bestätigt…

# Phone: player, profile sheet, accounts, notification channels
m-accolade-wall-unlocked = { $earned } / { $total } freigeschaltet
m-accolade-wall-locked-label = { $name }, noch nicht freigeschaltet
m-accolade-wall-show-fewer = Weniger anzeigen
m-accolade-wall-show-all = Alle { $total } anzeigen ({ $locked } gesperrt)
m-mobile-player-failure-network = Der Stream lädt nicht mehr. Prüfe deine Verbindung.
m-mobile-player-failure-stall = Der Stream sendet kein Video mehr.
m-mobile-player-failure-timeout = Der Stream hat zu lange zum Starten gebraucht.
m-mobile-player-failure-media = Dieses Handy konnte das Video nicht abspielen.
m-mobile-player-failure-unsupported = Dieses Handy kann hier kein Live-Video abspielen.
m-mobile-player-failure-default = Wiedergabe fehlgeschlagen. Versuch es gleich noch einmal.
m-mobile-player-close-video = Video schließen
m-mobile-player-live-alerts-on = Live-Meldungen für { $name } einschalten
m-mobile-player-live-alerts-off = Live-Meldungen für { $name } ausschalten
m-mobile-player-together = Gemeinsam
m-mobile-player-shared-chat = Geteilter Chat
m-mobile-player-viewers = Zuschauer
m-mobile-player-sleep-timer-on = Einschlaftimer an
m-mobile-player-minimize = Minimieren
m-mobile-player-videos-and-clips = Videos und Clips von { $name }
m-mobile-player-play = Abspielen
m-mobile-player-pause = Pause
m-mobile-player-back-to-room = Zurück zum Raum
m-mobile-player-room = Raum
m-mobile-player-live = Live
m-mobile-player-live-badge = LIVE
m-mobile-player-create-clip = Clip erstellen
m-mobile-player-watch-on-tv = Auf dem Fernseher ansehen
m-mobile-player-share-stream = Stream teilen
m-mobile-player-unmute = Stummschaltung aufheben
m-mobile-player-mute = Stummschalten
m-mobile-player-restart-stream = Stream neu starten
m-mobile-player-quality = Qualität
m-mobile-player-stack-above-chat = Player über dem Chat anordnen
m-mobile-player-chat-beside = Chat neben den Player setzen
m-mobile-player-hide-chat = Chat ausblenden
m-mobile-player-show-chat = Chat einblenden
m-mobile-player-rotate-portrait = In Hochformat drehen
m-mobile-player-rotate-landscape = In Querformat drehen
m-mobile-player-minimize-player = Player minimieren
m-profile-edit-section-uploading = Wird hochgeladen
m-profile-edit-section-image-unreadable = Das Bild konnte nicht gelesen werden.
m-profile-edit-section-twitch-image-refused = Twitch hat das Bild nicht angenommen. Versuch es gleich noch einmal.
m-profile-edit-section-seventv-no-account = 7TV hat dein Konto nicht erkannt.
m-profile-edit-section-seventv-expired = Deine 7TV-Anmeldung ist abgelaufen. Verbinde dich erneut und wähle das Bild noch einmal aus.
m-profile-edit-section-seventv-picture-refused = 7TV hat das Bild nicht angenommen.
m-profile-edit-section-name-failed = Dein Name konnte nicht geändert werden.
m-profile-edit-section-twitch-picture = Twitch-Profilbild
m-profile-edit-section-twitch-picture-detail = Auf Twitch sichtbar
m-profile-edit-section-change-twitch-picture = Dein Twitch-Profilbild ändern
m-profile-edit-section-seventv-picture = 7TV-Profilbild
m-profile-edit-section-seventv-processing = Wird bei 7TV verarbeitet
m-profile-edit-section-seventv-picture-detail = Im Chat sichtbar
m-profile-edit-section-change-seventv-picture = Dein 7TV-Profilbild ändern
m-profile-edit-section-connecting = Wird verbunden
m-profile-edit-section-connect-seventv = Verbinde 7TV, um dein 7TV-Profilbild zu ändern
m-profile-edit-section-banner = Banner
m-profile-edit-section-banner-detail = Über deine ganze Kanalseite
m-profile-edit-section-change-banner = Dein Banner ändern
m-profile-edit-section-name-capitalization = Nur die Groß- und Kleinschreibung deines Namens kann geändert werden
m-profile-edit-section-display-name = Anzeigename
m-profile-edit-section-saving = Wird gespeichert
m-profile-edit-section-bio = Bio
m-profile-edit-section-bio-empty = Schreib ein paar Worte über dich
m-profile-edit-section-bio-failed = Deine Bio konnte nicht gespeichert werden.
m-profile-edit-section-bio-placeholder = Ein paar Worte über dich
m-profile-sheet-parts-badge = Abzeichen
m-profile-sheet-parts-paint = 7TV-Paint
m-profile-sheet-parts-atmosphere = Atmosphäre
m-profile-sheet-parts-relics = Relikte
m-profile-sheet-parts-top-emotes = Top-Emotes
m-profile-sheet-parts-accolades = Auszeichnungen
m-own-identity-header-paint-name = { $name }-Paint
m-own-identity-header-edit-profile = Profil bearbeiten
m-own-identity-header-edit-profile-hint = Bilder, Bio, Atmosphäre, Paint, Farbe
m-own-identity-header-signed-in = Angemeldet
m-own-identity-header-not-signed-in = Nicht angemeldet
m-own-identity-header-waiting = Dein Profil erscheint, sobald Twitch antwortet.
m-own-identity-header-sign-in-why = Melde dich an, um deine Abzeichen, deine Atmosphäre und dein 7TV-Paint zu zeigen, Kanälen zu folgen und zu chatten.
m-own-identity-header-signing-in = Anmeldung läuft
m-own-identity-header-sign-in-twitch = Mit Twitch anmelden
m-zoom-to-fill-save-failed = Die Änderung konnte nicht gespeichert werden.
m-mobile-offline-room-this-channel = Dieser Kanal
m-mobile-offline-room-is-offline = { $name } ist offline
m-mobile-offline-room-offline = Offline
m-identity-parts-which-picture = Welches Bild wo erscheint
m-identity-parts-member-number = StreamNook-Mitglied Nummer { $number }, { $label }
m-identity-parts-number-sign = Nr.
m-identity-parts-note-seventv-set = Dein 7TV-Profilbild. StreamNook- und 7TV-Zuschauer sehen es im Chat neben deinem Namen.
m-identity-parts-note-seventv-unset = Lege ein 7TV-Profilbild fest, dann sehen StreamNook- und 7TV-Zuschauer im Chat stattdessen dieses.
m-identity-parts-note-twitch = Dein Twitch-Profilbild erscheint auf Twitch selbst und überall dort für alle, wo du kein 7TV-Profilbild hast.
m-identity-parts-note-change = Beides änderst du unter „Profil bearbeiten“.
m-identity-parts-paint-label = 7TV-Paint: { $name }
m-identity-parts-atmosphere-label = Atmosphäre: { $name }
m-identity-parts-open-seventv = 7TV-Profil öffnen
m-identity-parts-preview-label = Vorschau: { $name }: { $message }
m-identity-parts-sample-message = die Aktion war sauber
m-watch-sheet-empty = Schau etwas, und dein Tag erscheint hier
m-watch-sheet-error = Deine Watch-Statistiken konnten nicht geladen werden
m-watch-sheet-title = So schaust du
m-picks-store-seventv-unfinished = 7TV hat die Anmeldung nicht abgeschlossen. Versuch es noch einmal.
m-picks-store-seventv-no-account = 7TV hat dein Konto nicht erkannt.
m-picks-store-seventv-sign-in-failed = Anmeldung bei 7TV fehlgeschlagen.
m-picks-store-seventv-sign-out-failed = Abmeldung von 7TV fehlgeschlagen.
m-chatter-tools-not-through = Das hat nicht geklappt
m-chatter-tools-change-refused = Twitch hat die Änderung nicht übernommen
m-chatter-tools-tap-again-ban-name = Nochmal tippen, um { $name } zu bannen
m-chatter-tools-tap-again-ban = Nochmal tippen zum Bannen
m-chatter-tools-moderate = Moderieren
m-chatter-tools-reason-placeholder = Begründung, die die Person sieht
m-chatter-tools-warn = Verwarnen
m-chatter-tools-low-trust = Geringes Vertrauen
m-chatter-tools-not-flagged = Twitch hat die Person nicht markiert, solange du hier warst.
m-chatter-tools-history = Verlauf
m-chatter-tools-history-unanswered = Twitch hat nicht geantwortet. Versuch es gleich noch einmal.
m-chatter-tools-history-empty = Hier ist nichts verzeichnet.
m-chatter-tools-by = von { $name }
m-chatter-tools-show-fewer = Weniger anzeigen
m-chatter-tools-show-all = Alle { $count } anzeigen
m-chatter-tools-only-you = Nur du siehst das
m-chatter-tools-note-placeholder = Notiz hinzufügen
m-chatter-tools-name-color = Namensfarbe
m-chatter-tools-color-label = Farbe { $hex }
m-use-mobile-hls-engine-quality-switched = Auf eine Qualität gewechselt, die dieses Handy abspielen kann
m-turn-picture-turn = Bild drehen
m-turn-picture-other-way = In die andere Richtung drehen
m-turn-picture-back = Zurückdrehen
m-mention-inbox-update-failed = Dein Postfach konnte nicht aktualisiert werden.
m-mention-inbox-save-failed = Die Änderung konnte nicht gespeichert werden.
m-user-profile-sheet-tab-profile = Profil
m-user-profile-sheet-tab-messages = Nachrichten
m-user-profile-sheet-badges = Abzeichen
m-user-profile-sheet-badge = Abzeichen
m-user-profile-sheet-show-fewer = Weniger anzeigen
m-user-profile-sheet-show-all = Alle { $count } anzeigen
m-user-profile-sheet-no-badges = Für diese Person gibt es keine Abzeichen.
m-user-profile-sheet-sections = Profilbereiche
m-user-profile-sheet-recent-messages = Letzte Nachrichten
m-user-profile-sheet-no-messages = In diesem Chat gibt es noch nichts von der Person.
m-vod-controls-position = Position
m-vod-controls-position-of = { $shown } von { $total }
m-vod-controls-skip-muted = Den stummen Teil überspringen
m-vod-controls-muted = Stumm
m-vod-controls-back-10 = 10 Sekunden zurück
m-vod-controls-forward-10 = 10 Sekunden vor
m-vod-controls-speed-at = Geschwindigkeit { $rate }
m-vod-controls-speed = Geschwindigkeit
m-accounts-card-kick-found =
    { $count ->
        [one] { $count } Kick-Kanal gefunden, dem du folgst
       *[other] { $count } Kick-Kanäle gefunden, denen du folgst
    }
m-accounts-card-kick-failed = Deine Kick-Follows konnten nicht geladen werden. Versuch es gleich noch einmal.
m-accounts-card-follow-count =
    { $count ->
        [one] { $count } gefolgter Kanal
       *[other] { $count } gefolgte Kanäle
    }
m-accounts-card-signed-in = Angemeldet
m-accounts-card-not-signed-in = Nicht angemeldet
m-accounts-card-signs-you-out = Meldet dich von StreamNook ab
m-accounts-card-your-account = Dein StreamNook-Konto
m-accounts-card-seventv-stays = Dein Paint und dein Abzeichen bleiben bei 7TV
m-accounts-card-connected = Verbunden
m-accounts-card-seventv-paints = Paints und Abzeichen
m-accounts-card-connecting = Wird verbunden
m-accounts-card-update-kick-follows = Deine Kick-Follows aktualisieren
m-accounts-card-signing-in = Anmeldung läuft
m-relic-showcase-relic = Relikt
m-relic-showcase-view-all = Alle anzeigen ({ $count })
m-relic-showcase-more =
    { $count ->
        [one] { $count } weiteres Relikt
       *[other] { $count } weitere Relikte
    }
m-relic-showcase-reliquary = Reliquiar
m-profile-hero-rows-badge = Abzeichen
m-profile-hero-rows-profile-views = { $views } Profilaufrufe
m-notifications-live-name = Kanäle gehen live
m-notifications-live-description = Ein Kanal, dem du folgst, hat einen Stream gestartet
m-notifications-drops-name = Drops
m-notifications-drops-description = Belohnungen zum Abholen und Belohnungen, die für dich abgeholt wurden
m-notifications-badges-name = Neue Abzeichen
m-notifications-badges-description = Ein neues globales Abzeichen ist verfügbar
m-notifications-points-name = Kanalpunkte
m-notifications-points-description = Bonuskisten, die im Hintergrund eingesammelt wurden
m-notifications-mentions-name = Erwähnungen und Antworten
m-notifications-mentions-description = Jemand hat dich in einem Chat erwähnt oder dir geantwortet
m-notifications-whispers-name = Flüsternachrichten
m-notifications-whispers-description = Jemand hat dir auf Twitch geflüstert
m-quality-sheet-audio-only = Nur Audio
m-quality-sheet-lowest = Niedrigste
m-quality-sheet-title = Qualität
m-quality-sheet-empty = Die Qualitätsoptionen erscheinen, sobald der Stream geladen ist.
m-quality-sheet-auto-note = Passt zu deinem Bildschirm und deiner Verbindung
m-quality-sheet-stream-queue = Stream-Warteschlange
m-quality-sheet-queued = { $count } in der Warteschlange
m-quality-sheet-queue-empty = Leer
m-sleep-timer-section-hours = { $count } Std.
m-sleep-timer-section-minutes = { $count } Min.
m-sleep-timer-section-title = Einschlaftimer
m-sleep-timer-section-hours-label = Stunden
m-sleep-timer-section-minutes-label = Minuten
m-sleep-timer-section-start = Starten

# Phone: Recap, rewards, Browse, cosmetics, notification settings and other phone screens
m-recap-following-card-hidden = Recap ausgeblendet.
# $year is the calendar year of the Recap, such as 2025
m-recap-following-card-title = Dein Recap { $year }
m-recap-following-card-hide = Dein Recap { $year } ausblenden
m-recap-phone-story-intro-hint = Tippen oder wischen für die nächste Karte
m-recap-phone-story-loading = Dein Jahr wird zusammengestellt…
m-recap-phone-story-label = Twitch Recap { $year }
m-recap-phone-story-title = Dein Recap { $year }
m-recap-phone-story-close = Recap schließen
m-recap-you-section-row = Twitch Recap
m-badge-sort-menu-newest = Neueste
m-badge-sort-menu-available = Verfügbar
m-badge-sort-menu-soon = Bald verfügbar
m-badge-sort-menu-usage = Am häufigsten genutzt
m-badge-sort-menu-oldest = Älteste
# $sort is the sort that is chosen now, such as Newest
m-badge-sort-menu-aria = Abzeichen sortieren, { $sort }
m-badge-sort-menu-label = Abzeichen sortieren
m-campaign-link-marks-link-to-claim = Verknüpfen zum Einlösen
m-mobile-evolution-equip-failed = Twitch hat das nicht angenommen. Versuch es gleich noch einmal.
m-mobile-evolution-claim-failed = Das konnte auf Twitch nicht eingelöst werden. Versuch es gleich noch einmal.
# The Pokémon Evolution lines shown above the badge wall
m-mobile-evolution-title = Entwicklung
m-mobile-evolution-hide = Entwicklung bis zum nächsten Pokémon-Event ausblenden
# $status is a progress line or a short hint; $when is a date such as Dec 20
m-mobile-evolution-status = { $status } · endet <b>{ $when }</b>
m-mobile-evolution-evolving = Entwickelt sich
m-mobile-evolution-pick = Wähle ein Pokémon zum Entwickeln · immer nur eins
# $steps is a list of earning steps
m-mobile-missing-now-earn-aria = So erhältst du es: { $steps }
# $title is the badge name
m-mobile-missing-now-earn-label = So erhältst du { $title }
m-mobile-missing-now-counted = So wird gezählt
m-mobile-missing-now-title = Fehlt, jetzt erhältlich
m-mobile-missing-now-checking = Twitch wird geprüft
# $when is how soon, such as in 2 days
m-mobile-missing-now-closes = Das nächste endet <b>{ $when }</b>
m-mobile-missing-now-failed = Deine Abzeichen konnten nicht von Twitch gelesen werden. Zieh nach unten, um es erneut zu versuchen.
m-mobile-missing-now-none = Du hast jedes Abzeichen, das gerade erhältlich ist.
m-mobile-missing-now-show-fewer = Weniger anzeigen
m-mobile-missing-now-show-all = Alle { $count } anzeigen
m-reward-detail-body-earned = Erhalten
m-reward-detail-body-how-to-earn = So erhältst du es
m-reward-detail-body-where-to-watch = Wo du zuschauen kannst
# A Twitch category (game) a reward can be earned in
m-watch-place-cards-category = Kategorie
# Opens the category in Browse
m-watch-place-cards-browse = Stöbern
# $name is a streamer
m-watch-place-cards-watch-aria = { $name } ansehen
# How the stream is served: no relay in between
m-ad-free-settings-direct = Direkt
m-ad-free-settings-turbo-detail = Dein Turbo-Abo liefert diesen Stream bereits ohne Werbung, daher wird kein Relay genutzt.
m-ad-free-settings-subscribed = Abonniert
m-ad-free-settings-subscribed-detail = Dein Abo bei diesem Kanal liefert den Stream bereits ohne Werbung, daher wird kein Relay genutzt.
# $region is a region code of the relay, such as EU
m-ad-free-settings-relay-region = Relay ({ $region })
m-ad-free-settings-relay = Relay
m-ad-free-settings-relay-detail = Die Playlist kommt über ein öffentliches Relay, in dem die Werbesegmente entfernt werden.
m-ad-free-settings-direct-detail = Kein Relay hat geantwortet, daher kommt der Stream direkt von Twitch. Es kann Werbung erscheinen.
m-ad-free-settings-ad-free = Werbefrei
m-ad-free-settings-ad-free-detail = Dieser Stream wird ohne Werbung geliefert.
# Shown when no stream is playing
m-ad-free-settings-idle = Nichts läuft
m-ad-free-settings-idle-detail = Starte einen Stream, um zu sehen, wie er geliefert wird.
m-ad-free-settings-save-failed = Die Änderung konnte nicht gespeichert werden.
m-ad-free-settings-relays-hide = Relay-Liste ausblenden
m-ad-free-settings-relays-show = Relay-Liste anzeigen
m-ad-free-settings-relays-bundled-note = Lass das Feld leer, um die mitgelieferte Liste zu nutzen. Sie wird bei jedem Stream parallel abgefragt, und das schnellste Relay gewinnt. Trag eigene Adressen, eine pro Zeile, nur ein, wenn du ein bestimmtes Relay selbst betreibst oder ihm vertraust.
m-ad-free-settings-relays-own-note = Deine eigene Liste wird allein verwendet. Antwortet keines der Relays, läuft der Stream direkt von Twitch mit Werbung, statt auf die mitgelieferten Relays zurückzufallen.
m-browse-screen-search-kick = Kick-Kanäle suchen
m-browse-screen-no-channels = Keine Kanäle gefunden.
m-browse-screen-nothing-to-recommend = Noch nichts zu empfehlen.
m-browse-screen-no-categories = Keine Kategorien gefunden.
m-browse-screen-no-categories-yet = Noch keine Kategorien, zieh zum Aktualisieren nach unten.
m-browse-screen-loading-more = Weitere Kategorien werden geladen
m-browse-tags-body-none-yet = Diese Streams haben noch keine Tags.
m-browse-tags-body-none-yet-hint = Gib einen Tag ein, um danach zu suchen.
m-browse-tags-body-no-match = Kein Tag passt dazu.
m-category-streams-screen-no-match-tag = Keine Live-Streams mit diesem Tag.
m-category-streams-screen-no-match-tags = Keine Live-Streams mit diesen Tags.
m-category-streams-screen-load-failed = Streams konnten nicht geladen werden
m-category-streams-screen-empty = Keine Live-Streams in dieser Kategorie.
m-category-streams-screen-back = Zurück zu Stöbern
m-category-streams-screen-missing = Es gibt keine Twitch-Kategorie mit dieser ID.
m-category-streams-screen-category-failed = Diese Kategorie konnte nicht geladen werden
m-category-streams-screen-loading = Kategorie wird geladen
m-category-streams-screen-share = Kategorie teilen
m-category-streams-screen-loading-more = Weitere Streams werden geladen
# $title is the name of a setting
m-changed-settings-reset-aria = { $title } auf Standard zurücksetzen
# $title is the name of a setting; $error is the reason
m-changed-settings-reset-failed = { $title } konnte nicht zurückgesetzt werden: { $error }
m-changed-settings-intro = Alles, was du anders als bei einer frischen Installation eingestellt hast. Mit dem Pfeil setzt du eine Einstellung zurück; tippe auf eine Zeile, um ihre Seite zu öffnen.
m-changed-settings-all-default = Alle Einstellungen stehen auf Standard.
m-chats-screen-close = Chats schließen
# Label for chats shared between streamers who stream together
m-chats-screen-together = Zusammen
m-chats-screen-shared-chat = Geteilter Chat
# $name is a streamer
m-chats-screen-watch-aria = { $name } ansehen
# $name is a streamer
m-chats-screen-open-channel-aria = Kanal von { $name } öffnen
m-chats-screen-search = Im Chat suchen
m-chats-screen-add = Chat hinzufügen
m-cosmetics-screen-watch-to-earn = Zuschauen und erhalten
m-cosmetics-screen-show-fewer = Weniger anzeigen
m-cosmetics-screen-show-all = Alle { $count } anzeigen
m-cosmetics-screen-badge-failed = Das Abzeichen konnte nicht angelegt werden.
m-cosmetics-screen-atmosphere-failed = Diese Atmosphäre konnte nicht angewendet werden.
m-cosmetics-screen-save-failed = Das konnte nicht gespeichert werden. Versuch es gleich noch einmal.
m-cosmetics-screen-seventv-unknown = 7TV hat dein Konto nicht erkannt.
m-cosmetics-screen-seventv-expired = Deine 7TV-Anmeldung ist abgelaufen. Tippe erneut, um dich zu verbinden.
m-cosmetics-screen-paint-failed = Der Paint konnte nicht angelegt werden.
m-cosmetics-screen-color-failed = Deine Namensfarbe konnte nicht geändert werden.
# $name is the name of the saved look
m-cosmetics-screen-closet-saved = „{ $name }“ in deiner Garderobe gespeichert.
m-cosmetics-screen-edit-profile = Profil bearbeiten
m-cosmetics-screen-save-look = Look speichern
m-cosmetics-screen-look-name-placeholder = Name des Looks...
m-cosmetics-screen-look-name-label = Name des Garderoben-Looks
m-cosmetics-screen-section-profile = Profil
m-cosmetics-screen-section-atmosphere = Atmosphäre
m-cosmetics-screen-section-badge = Abzeichen
m-cosmetics-screen-section-badges = Abzeichen
m-cosmetics-screen-section-paint = Paint
m-cosmetics-screen-section-name-color = Namensfarbe
m-cosmetics-screen-show-in-chat = In meinen Chatnachrichten zeigen
m-cosmetics-screen-show-in-chat-aria = Deine Atmosphäre in deinen Chatnachrichten zeigen
m-cosmetics-screen-no-badges = Noch keine Abzeichen. Verdiente und Event-Abzeichen erscheinen hier.
# $count is how many 7TV paints the person owns
m-cosmetics-screen-connect-paints = Verbinde 7TV, um Paints zu wechseln. Du besitzt { $count }.
m-cosmetics-screen-connect-all = Verbinde 7TV, um deine Paints und Abzeichen zu tragen.
m-cosmetics-screen-connecting = Verbindet
m-cosmetics-screen-waiting-twitch = Warte auf Twitch…
m-cosmetics-screen-choose-badge = Wähle, welches Abzeichen du trägst
# $platform is Twitch, Kick or YouTube
m-following-screen-none-live-platform = Keiner der { $platform }-Kanäle, denen du folgst, ist gerade live.
# $name is a Kick category
m-kick-browse-body-show-all-aria = Alles von Kick zeigen, nicht nur { $name }
m-kick-browse-body-no-channels = Keine Kick-Kanäle gefunden.
m-kick-browse-body-nothing-live = Gerade ist auf Kick nichts live.
m-kick-browse-body-no-categories = Keine Kategorien gefunden.
m-kick-browse-body-no-categories-yet = Noch keine Kategorien, zieh zum Aktualisieren nach unten.
m-mobile-notifications-settings-save-failed = Die Änderung konnte nicht gespeichert werden.
# $name is a chat room name
m-mobile-notifications-settings-unmute-aria = Stummschaltung von { $name } aufheben
m-mobile-notifications-settings-unmute = Stummschaltung aufheben
m-mobile-notifications-settings-app-off-title = In den Android-Einstellungen ausgeschaltet
m-mobile-notifications-settings-not-allowed-title = Benachrichtigungen sind noch nicht erlaubt
m-mobile-notifications-settings-app-off-text = StreamNook hat die Berechtigung, aber Benachrichtigungen sind für die App in den Android-Einstellungen ausgeschaltet. Es kommt nichts an, bis du sie wieder einschaltest.
m-mobile-notifications-settings-blocked-text = Android fragt nicht noch einmal, deshalb musst du das in den Systemeinstellungen einschalten.
m-mobile-notifications-settings-not-allowed-text = Erlaube Benachrichtigungen, damit dich Meldungen auch erreichen, wenn StreamNook geschlossen ist.
m-mobile-notifications-settings-allow = Benachrichtigungen erlauben
m-mobile-notifications-settings-open-system = Systemeinstellungen öffnen
m-mobile-notifications-settings-system-title = Systembenachrichtigungen
m-mobile-notifications-settings-system-text = StreamNook kann in deinem Benachrichtigungsfeld etwas anzeigen.
m-mobile-notifications-settings-sounds = Töne und Kategorien in Android
m-mobile-notifications-settings-silenced = In den Android-Einstellungen stummgeschaltet
m-mobile-notifications-settings-which-channels = Welche Kanäle
m-mobile-notifications-settings-unreliable-title = Meldungen sind unzuverlässig
m-mobile-notifications-settings-unreliable-text = Android schränkt StreamNook im Hintergrund ein. Solange das so ist, können Meldungen um Stunden verspätet kommen oder ganz ausbleiben, während die App geschlossen ist.
m-mobile-notifications-settings-run-background = StreamNook im Hintergrund laufen lassen
# $count is a number of minutes between background checks
m-mobile-notifications-settings-minutes = { $count } Min.
m-mobile-notifications-settings-test-body = Benachrichtigungen funktionieren.
m-mobile-notifications-settings-test = Testbenachrichtigung senden
m-mobile-whats-new-loading = Release Notes werden geladen
m-mobile-whats-new-none = Gerade keine Release Notes
m-mobile-whats-new-none-hint = Sie werden vom Update-Dienst geladen, meistens heißt das also nur, dass keine Verbindung besteht.
# $version is the app version running now
m-mobile-whats-new-running = Du nutzt <b>{ $version }</b>
m-mobile-whats-new-on-this = Du nutzt diese Version
m-mobile-whats-new-update-available = Update verfügbar
# $version is the app version running now
m-mobile-whats-new-you-are-on = · du nutzt { $version }
m-mobile-whats-new-no-notes = Keine Hinweise zu diesem Release.
m-my-clips-screen-title = Deine Clips
m-my-clips-screen-link-copied = Link kopiert
m-my-clips-screen-remove-failed = Der Clip konnte nicht entfernt werden.
m-my-clips-screen-empty = Noch keine Clips
m-my-clips-screen-empty-hint = Clips, die du beim Zuschauen erstellst, erscheinen hier.
m-my-clips-screen-remove = Aus „Deine Clips“ entfernen
m-notified-channels-sheet-title = Kanäle, über die ich benachrichtigt werden möchte
m-notified-channels-sheet-copying = Deine Twitch-Glocken werden übernommen…
m-notified-channels-sheet-copy = Von Twitch übernehmen
m-notified-channels-sheet-copy-hint = Stummschalten aller Kanäle, deren Benachrichtigungsglocke auf Twitch aus ist.
m-notified-channels-sheet-search = Kanäle suchen
m-notified-channels-sheet-loading = Deine Follows werden geladen…
m-notified-channels-sheet-none = Keine gefolgten Kanäle gefunden.
m-notified-channels-sheet-no-match = Kein Kanal passt dazu.
# $name is a channel
m-notified-channels-sheet-turn-on-aria = Meldungen für { $name } einschalten
m-notified-channels-sheet-turn-off-aria = Meldungen für { $name } ausschalten
m-notified-channels-sheet-truncated =
    { $count ->
        [one] Angezeigt wird der erste Kanal, dem du folgst. Die Suche umfasst nur diesen.
       *[other] Angezeigt werden die ersten { $count } Kanäle, denen du folgst. Die Suche umfasst nur diese.
    }
settings-section-ad-free = Werbefrei
settings-row-ad-free-playback = Werbefreie Wiedergabe
settings-desc-streams-play-exactly-as-twitch-f015 = Streams laufen genau so, wie Twitch sie liefert.
settings-section-this-stream = Dieser Stream
settings-section-relays = Relays
settings-row-relays = Relays
settings-desc-your-own-list-7cfe = Deine eigene Liste
settings-desc-the-bundled-list-1cc8 = Die mitgelieferte Liste
settings-row-name-without = Name ohne @
settings-row-display-name = Anzeigename
settings-row-highlight-words = Wörter hervorheben
settings-desc-mentions-here-never-notify-you-808a = Erwähnungen hier benachrichtigen dich nie und landen nicht in der Erwähnungsliste.
settings-desc-none-mute-a-chat-from-51dd = Keine. Schalte einen Chat in seiner Zeile unter Erwähnungen stumm.
settings-desc-streamnook-can-alert-you-about-7930 = StreamNook kann dich über die folgenden Kategorien benachrichtigen.
settings-desc-all-streamnook-notifications-are-off-6368 = Alle StreamNook-Benachrichtigungen sind aus.
settings-section-background-checking = Prüfung im Hintergrund
settings-row-instant-alerts = Sofortmeldungen
settings-desc-pushed-the-moment-a-channel-51aa = Wird gesendet, sobald ein Kanal live geht. Wenn aus, kommen Meldungen bei der geplanten Prüfung unten an.
settings-row-how-often-to-check = Wie oft prüfen
settings-desc-checking-less-often-uses-less-53df = Seltener prüfen spart Akku. Android kann trotzdem länger warten.

# Twitch Recap story, Following card, Profile shelf and share card; Your songs panel, flyout, song links and QR dialog
recap-story-logic-saved = In Downloads gespeichert
recap-story-logic-shared = Geteilt
recap-story-logic-link-copied = Link kopiert
recap-story-logic-failed = Das hat nicht geklappt. Versuche es noch einmal.
recap-state-not-ready-title = Dein Recap { $year } ist noch im Ofen
recap-state-not-ready-body = Twitch stellt es noch zusammen. Schau in einer Weile noch einmal vorbei.
recap-state-signed-out-title = Melde dich erneut bei Twitch an
recap-state-signed-out-body = Deine Twitch-Sitzung ist abgelaufen, daher konnte dein Recap nicht geladen werden.
recap-state-mismatch-title = Diese Twitch-Sitzung gehört zu einem anderen Konto
recap-state-mismatch-body = Melde dich erneut mit dem Konto an, mit dem du schaust, um dein Recap zu sehen.
recap-state-failed-title = Dein Recap wurde nicht geladen
recap-state-failed-body = Twitch hat dieses Mal nicht geantwortet.
recap-state-sign-in-again = Erneut anmelden
recap-story-aria = Twitch Recap { $year }
recap-story-title = Recap
recap-story-close = Recap schließen
recap-story-loading = Dein Jahr wird zusammengestellt …
recap-story-intro-hint = Klicke oder drücke →, um zur nächsten Karte zu kommen
recap-following-card-hidden = Recap ausgeblendet.
recap-following-card-aria = Dein Twitch Recap { $year }
recap-following-card-ready = Dein Recap { $year } ist da
recap-following-card-open = Recap öffnen
recap-following-card-hide = Recap ausblenden
recap-shelf-open-aria = Dein Twitch Recap { $year } öffnen, { $hours }
recap-shelf-just-out = Twitch Recap · ganz neu
recap-shelf-open-your = Dein Recap öffnen
recap-shelf-label = Recap
recap-share-card-copy-image = Bild kopieren
recap-share-card-save-image = Bild speichern
recap-share-card-heading = Teile dein Recap { $year }
recap-share-card-picture-aria = Bild zum Teilen
recap-share-card-emote-unlocked = Recap-Emote freigeschaltet
recap-share-card-pick-both = Beide
recap-share-card-scope-all-time = Gesamt
recap-share-card-scope-side-by-side = Nebeneinander
recap-share-card-open-failed = Twitch konnte nicht geöffnet werden.
recap-share-card-open-on-twitch = Dein Recap auf Twitch öffnen
recap-share-card-alt-twitch = Twitch Recap { $year } von { $name }
recap-share-card-alt-streamnook = StreamNook Recap { $year } von { $name }
recap-share-card-alt-both = Twitch- und StreamNook-Recap { $year } von { $name }
recap-cards-year-aria = Recap-Jahr
recap-cards-thank-you-from = Ein Dankeschön von { $name }
recap-cards-in-other-words = Anders gesagt
recap-cards-all-time = Gesamt
recap-cards-your-streamnook = Dein StreamNook
recap-cards-what-counted = Was StreamNook gezählt hat
recap-cards-most-watched = Am meisten gesehen auf StreamNook
recap-cards-your-emotes = Deine Emotes
recap-cards-haul = Deine Ausbeute { $year }
recap-cards-rarest-pull = Seltenster Fang
recap-cards-new-paints = Neue Paints
recap-cards-meme-fluency = Meme-Kompetenz
recap-cards-chat-top-emotes = Top-Emotes im Chat auf 7TV
recap-cards-chat-top-emotes-aria = Top-Emotes im Chat, die du schon gesendet hast, zuerst
recap-cards-go-to = Dein Favorit:
recap-cards-trending = Diese Woche im Trend
recap-cards-number-one = Platz eins
# Under the year's message count: "14,208" then this line
recap-cards-chat-sent = { $year } im Chat gesendet
recap-cards-top-emotes = Meistgenutzte Emotes
recap-cards-top-clip-aria = Deinen Top-Clip abspielen: { $title }
recap-cards-top-clip = Dein Top-Clip
songs-group-today = Heute
songs-group-yesterday = Gestern
songs-group-week = Diese Woche
songs-group-month = Früher in diesem Monat
songs-group-older = Älter
songs-link-open-in = In { $name } öffnen
songs-link-open-in-browser = Im Browser öffnen
songs-link-choose-app = App auswählen
songs-link-choose-app-for = App für { $name } auswählen
songs-link-open-on-phone = Auf dem Handy öffnen
songs-link-qr-for = QR-Code für { $name } anzeigen
# The label in front of a row of search-page logos
songs-link-search-label = Suchen auf
songs-link-search-on = Auf { $name } suchen
songs-link-search-on-phone = Diese Suche auf dem Handy öffnen
songs-link-search-qr-for = QR-Code für die Suche auf { $name } anzeigen
songs-qr-code-aria = QR-Code
songs-qr-copy-failed = Der Link konnte nicht kopiert werden
songs-qr-heading-search = { $service } auf dem Handy durchsuchen
songs-qr-heading-open = In { $service } auf dem Handy öffnen
songs-qr-point-camera = Richte die Handykamera auf den Code
songs-qr-too-long = Dieser Link ist zu lang für einen QR-Code
songs-qr-on-this-computer = Auf diesem Computer
songs-flyout-all = Alle deine Songs
songs-flyout-identify = Diesen Song erkennen
songs-flyout-identify-song = Song erkennen
songs-flyout-listening-in = Hört zu
songs-flyout-listens-hint = Hört ein paar Sekunden in den Stream hinein
songs-flyout-looking-up = Wird gesucht
songs-flyout-recent = Zuletzt
songs-flyout-stop-listening = Nicht mehr zuhören
songs-panel-all-services = Alle Dienste
songs-panel-back-aria = Zurück zu Songs
songs-panel-clear-count =
    { $count ->
        [one] { $count } Song löschen
       *[other] { $count } Songs löschen
    }
songs-panel-clear-failed = Deine Songs konnten nicht gelöscht werden
songs-panel-copy-failed = Der Songname konnte nicht kopiert werden
songs-panel-copy-name = Namen kopieren
songs-panel-count =
    { $count ->
        [one] { $count } Song
       *[other] { $count } Songs
    }
songs-panel-empty-title = Erkannte Songs landen hier
songs-panel-empty-hint-desktop = Drücke im Player auf die Musiknote oder tippe <kbd>/song</kbd> in den Chat.
songs-panel-empty-hint-phone = Tippe <kbd>/song</kbd> in einen Chat, während ein Stream läuft.
# Shown under the song's facts: when it was first heard
songs-panel-first-heard = Zuerst gehört
songs-panel-last-heard = Zuletzt gehört
songs-panel-times-heard = Mal gehört
# { $ago } is how long ago, for example "3d ago"
songs-panel-latest = Neueste · { $ago }
songs-panel-list-failed = Deine Songs konnten nicht geöffnet werden.
songs-panel-song-failed = Dieser Song konnte nicht geöffnet werden.
songs-panel-listen-on = Anhören auf
songs-panel-new-songs =
    { $count ->
        [one] Neuer Song
       *[other] { $count } neue Songs
    }
songs-panel-no-match = Keine Songs passen zu „{ $query }“
songs-panel-none-yet = Noch keine Songs
songs-panel-remove = Aus deinen Songs entfernen
songs-panel-remove-failed = Der Song konnte nicht entfernt werden
songs-panel-removed = „{ $title }“ entfernt
songs-panel-restore-failed = Der Song konnte nicht wiederhergestellt werden
songs-panel-search-aria = Deine Songs durchsuchen
songs-panel-search-hint = Suche nach Song, Künstler, Kanal oder Kategorie.
songs-panel-search-placeholder = Songs, Künstler, Kanäle oder Kategorien suchen
songs-panel-summary =
    { $songs ->
        [one] { $songs } Song
       *[other] { $songs } Songs
    } · { $channels ->
        [one] { $channels } Kanal
       *[other] { $channels } Kanäle
    }
songs-panel-title = Deine Songs
# The phone screen's shorter title
songs-panel-title-short = Songs
# Read by a screen reader after the number of times a song was heard
songs-panel-times-sr = { $count } Mal
songs-panel-where-heard = Wo du ihn gehört hast

# MultiNook and MultiChat windows: tabs, popout, blended chat, view menu, connections, settings
nook-chat-tabs-unpin-hint = Chat lösen: dem fokussierten Stream folgen
nook-chat-tabs-pin-hint = Chat anheften: bleibt hier, wenn der Fokus wechselt
nook-chat-tabs-group = MultiNook-Chats
# { $name } is a channel name, with its live state after it when known
nook-chat-tabs-switch-to = Chat wechseln zu { $name }
nook-chat-tabs-unpin = Chat lösen
nook-chat-tabs-pin = Chat anheften
nook-chat-tabs-live = Live
nook-chat-tabs-offline = Offline
nook-stream-tabs-live = Live
nook-stream-tabs-offline = Offline
nook-stream-tabs-put-back = Zurück ins Raster legen
nook-stream-tabs-pop-back = Zurück ins Raster holen
nook-stream-tabs-dock = Als Tab andocken
nook-stream-tabs-close = Stream schließen
nook-stream-tabs-hint-front = { $name } ist auf dem Bildschirm
nook-stream-tabs-hint-screen = { $name } fokussieren
# { $name } is the docked stream, { $other } the stream on the grid it would replace
nook-stream-tabs-hint-docked-swap = { $name } anstelle von { $other } zeigen oder aufs Raster ziehen, um es hinzuzufügen
nook-stream-tabs-hint-docked = { $name } zeigen
nook-stream-tabs-hint-window = Fenster von { $name } fokussieren
nook-stream-tabs-group = MultiNook-Streams
nook-stream-tabs-release-to-dock = Loslassen zum Andocken
multi-nook-view-removed = { $name } aus MultiNook entfernt
# { $docked } streams are docked as tabs, { $popped } are open in their own windows
multi-nook-view-tuck-mixed = { $docked } angedockt, { $popped } ausgekoppelt
multi-nook-view-tuck-popped =
    { $count ->
        [one] 1 Stream ausgekoppelt
       *[other] { $count } Streams ausgekoppelt
    }
multi-nook-view-all-docked-title = Alle Streams sind angedockt
multi-nook-view-mixed-title = Streams sind ausgekoppelt oder angedockt
multi-nook-view-all-popped-title = Alle Streams sind ausgekoppelt
multi-nook-view-all-docked-body = Sie laufen weiter. Klicke oben auf einen Tab, um einen davon zu holen.
multi-nook-view-popped-body =
    { $count ->
        [one] 1 Stream ist in einem eigenen Fenster geöffnet.
       *[other] { $count } Streams sind in eigenen Fenstern geöffnet.
    }
multi-nook-view-put-all-back = Alle zurücklegen
multi-nook-view-pop-all-in = Alle zurückholen
multi-nook-view-release-to-add = Loslassen, um es zum Raster hinzuzufügen
multi-nook-view-drop-to-add = Hier ablegen, um es zum Raster hinzuzufügen
use-multi-nook-player-load-failed = Dieser Stream ließ sich nicht laden
use-multi-nook-player-hiccup = Videoaussetzer, wird behoben
use-multi-nook-player-reconnecting = Verbindung wird neu aufgebaut …
use-multi-nook-player-stopped = Dieser Stream wird nicht mehr abgespielt
nook-popout-window-inactive = Dieser Stream ist nicht mehr aktiv
nook-popout-window-close-window = Fenster schließen
nook-popout-window-cant-play-quality = Diese Qualität lässt sich hier nicht abspielen
nook-popout-window-pick-another = Wähle über das Zahnrad eine andere
# { $name } is the channel that raided
nook-popout-window-raided = { $name } hat geraidet
nook-popout-window-add-to-nook = Zu MultiNook hinzufügen
nook-popout-window-show-again = Diesen Stream wieder zeigen
nook-popout-window-unpin-top = Nicht mehr im Vordergrund halten
nook-popout-window-always-top = Immer im Vordergrund
nook-popout-window-pop-out-chat = Chat auskoppeln
nook-popout-window-return-to-player = Zurück zum Player
nook-popout-window-pop-back-nook = Zurück in MultiNook holen
nook-popout-window-remove-stream = Stream entfernen
nook-popout-window-minimize = Minimieren
nook-popout-window-restore = Wiederherstellen
nook-popout-window-maximize = Maximieren
nook-popout-window-pop-back-in = Zurückholen
blended-chat-pane-hidden-filters-profile = Deine Filter und dein Chatprofil blenden diese Nachricht aus
blended-chat-pane-hidden-profile = Dein Chatprofil blendet diese Nachricht aus
blended-chat-pane-hidden-filters = Deine Filter blenden diese Nachricht aus
blended-chat-pane-clear-filters-profile = Filter und Profil zurücksetzen
blended-chat-pane-switch-default = Zu Standard wechseln
blended-chat-pane-clear-filters = Filter zurücksetzen
blended-chat-pane-hidden-settings = Deine Chat-Einstellungen blenden diese Nachricht aus
blended-chat-pane-too-old = Diese Nachricht ist zu alt und nicht mehr im Chat
blended-chat-pane-no-chats-selected = Keine Chats ausgewählt
blended-chat-pane-all-chats =
    { $count ->
        [one] Alle { $count } Chat
       *[other] Alle { $count } Chats
    }
# { $selected } of the { $total } chats are ticked as send targets
blended-chat-pane-some-chats = { $selected } von { $total } Chats
blended-chat-pane-title =
    { $count ->
        [one] Gemischter Chat · { $count } Raum
       *[other] Gemischter Chat · { $count } Räume
    }
blended-chat-pane-search-tooltip = Gemischten Chat durchsuchen (Strg+F)
blended-chat-pane-search = Gemischten Chat durchsuchen
blended-chat-pane-no-match = Keine Nachrichten passen zu den aktiven Filtern
blended-chat-pane-paused = Chat pausiert
# { $count } is how many messages arrived while chat was paused
blended-chat-pane-paused-new = Chat pausiert ({ $count } neu)
# { $reason } is why the message was refused
blended-chat-pane-not-sent = Nicht gesendet: { $reason }
blended-chat-pane-send-again = Erneut senden
# { $rooms } is a list of channel names
blended-chat-pane-retry-in = Erneut versuchen in { $rooms }
blended-chat-pane-retry-select = Wähle einen verbleibenden Chat, um diese Nachricht erneut zu senden.
# { $seconds } is how long until the next message can be sent
blended-chat-pane-slow-mode = Langsamer Modus · Erneut senden in { $seconds } s
blended-chat-pane-choose-targets = Wähle, an welche Chats gesendet wird
blended-chat-pane-sign-in-tooltip = Über „Konto-Verbindungen“ anmelden
blended-chat-pane-log-in = Anmelden
blended-chat-pane-read-only = Nur lesen
blended-chat-pane-reply-to = Antwort an { $name } …
# { $provider } is a platform name such as Kick or YouTube
blended-chat-pane-log-in-to-reply = Melde dich an, um auf { $provider } zu antworten …
blended-chat-pane-log-in-to-send = Melde dich an, um in diesen Chats zu schreiben …
blended-chat-pane-send-connected =
    { $count ->
        [one] An { $count } verbundenen Chat senden …
       *[other] An { $count } verbundene Chats senden …
    }
blended-chat-pane-send-selected = An ausgewählte Chats senden …
blended-chat-pane-send-message = Nachricht senden …
blended-chat-pane-send = Senden
chat-only-settings-modal-tab-chat = Chat
chat-only-settings-modal-tab-chat-desc = Hervorhebungen, Befehle, Spitznamen und Nachrichtendesign
chat-only-settings-modal-tab-theme = Design
chat-only-settings-modal-tab-theme-desc = Farben für die ganze App
chat-only-settings-modal-tab-connections = Verbindungen
chat-only-settings-modal-tab-connections-desc = Deine Plattformkonten
# "Panels" are the mod log and activity feed panes, as the View menu names them
chat-only-settings-modal-tab-panels = Panels
chat-only-settings-modal-tab-panels-desc = Mod-Protokolle und der Aktivitätsfeed
chat-only-settings-modal-title = MultiChat-Einstellungen
chat-only-settings-modal-search-placeholder = Einstellungen durchsuchen
chat-only-settings-modal-results-for = Ergebnisse für „{ $query }“
settings-row-account-connections = Konto-Verbindungen
settings-row-collect-while-hidden = Auch im Hintergrund sammeln
settings-section-mod-logs-and-activity = Mod-Protokolle und Aktivität
settings-section-appearance = Darstellung
settings-section-accounts = Konten
settings-page-connections = Verbindungen
settings-page-panels = Panels
settings-desc-color-theme-palette-dark-light-69b6 = farbe design palette dunkel hell darstellung aussehen für deine chat-fenster
settings-desc-connect-link-sign-in-log-e784 = verbinden verknüpfen anmelden einloggen twitch kick youtube konto plattform
settings-desc-keep-collecting-while-closed-panes-a49b = weitersammeln geschlossen panes panels aktivitätsfeed moderator mod-protokoll ereignisse speicher
settings-desc-both-panels-keep-recording-while-d6f8 = Beide Panels zeichnen auch auf, solange sie geschlossen sind. Wenn du eines öffnest, siehst du, was du verpasst hast.
settings-desc-off-frees-the-memory-a-2900 = Aus gibt den Speicher frei, den ein geschlossenes Panel belegt. Es ist beim nächsten Öffnen leer, und was in der Zwischenzeit passiert ist, wird nicht angezeigt.
chat-overlay-window-no-channel = Kein Kanal angegeben.
# { $percent } is the window's background opacity from 0 to 100
chat-overlay-window-glass = Glas { $percent } %
chat-overlay-window-opacity = Deckkraft des Overlays
chat-overlay-window-click-through-on = Klicks gehen an die App dahinter durch. Klicke, um das zu beenden
chat-overlay-window-click-through-off = Klicks an die App dahinter durchlassen
chat-overlay-window-toggle-click-through = Durchklicken umschalten
chat-overlay-window-close = Overlay schließen
connections-settings-status-native = Verbunden · wird in der Haupt-App verwaltet
connections-settings-status-connected = Verbunden
connections-settings-status-disconnected = Nicht verbunden
connections-settings-status-anonymous = Anonym lesen · keine Anmeldung nötig
connections-settings-status-soon = Demnächst verfügbar
# { $name } is the connected account's name
connections-settings-connected-as = Verbunden als { $name }
# { $count } is how many of the account's channels came across
connections-settings-connected-channels =
    { $count ->
        [one] Verbunden · { $count } Kanal
       *[other] Verbunden · { $count } Kanäle
    }
connections-settings-connected-as-channels =
    { $count ->
        [one] Verbunden als { $name } · { $count } Kanal
       *[other] Verbunden als { $name } · { $count } Kanäle
    }
connections-settings-intro = Verbinde deine Plattformkonten, um in StreamNook zu stöbern, zu schauen und zu chatten. Weitere Plattformen folgen, sobald ihre Anbindungen fertig sind.
connections-settings-connecting = Verbinde …
# Button that reads the account's channels again
connections-settings-sync = Abgleichen
# Small badge on a platform that is not available yet
connections-settings-soon = Bald
multi-chat-tab-hover-card-live = Live
multi-chat-tab-hover-card-offline = Offline
multi-chat-tab-hover-card-latest-vod = Letztes VOD
multi-chat-tab-hover-card-check-failed = Live-Status konnte nicht geprüft werden
multi-chat-tab-hover-card-checking = Stream-Status wird geprüft …
multi-chat-tab-hover-card-unread =
    { $count ->
        [one] { $count } ungelesene Erwähnung
       *[other] { $count } ungelesene Erwähnungen
    }
multi-chat-theme-picker-intro = Wähle ein Design. Es gilt überall; die vollständigen Design-Einstellungen (Akzent, Glas, Schrift) findest du in den Einstellungen der Haupt-App.
multi-chat-view-picker-tabs = Tabs
multi-chat-view-picker-columns = Spalten
multi-chat-view-picker-splits = Eigene Teilung
multi-chat-view-picker-blend = Gemischt
multi-chat-view-picker-inbox = Posteingang
multi-chat-view-picker-mod-room = Mod-Raum
# { $unread } is how many unread messages the mod room has
multi-chat-view-picker-unread = { $unread } ungelesen im Mod-Raum
multi-chat-view-picker-unread-mentions =
    { $mentions ->
        [one] { $unread } ungelesen im Mod-Raum ({ $mentions } Erwähnung)
       *[other] { $unread } ungelesen im Mod-Raum ({ $mentions } Erwähnungen)
    }
# { $name } is the current view such as Tabs
multi-chat-view-picker-trigger = Ansicht: { $name }
# { $summary } is the unread note for the mod room
multi-chat-view-picker-trigger-unread = Ansicht: { $name } ({ $summary })
multi-chat-view-picker-view = Ansicht
multi-chat-view-picker-chat-count =
    { $count ->
        [one] { $count } Chat
       *[other] { $count } Chats
    }
# { $shown } is the total live viewer count, already formatted
multi-chat-view-picker-watching = { $shown } schauen zu
multi-chat-view-picker-layout = Layout
multi-chat-view-picker-tabs-detail = Immer ein Chat
multi-chat-view-picker-columns-detail = Chats nebeneinander
multi-chat-view-picker-column-count = Anzahl der Spalten
multi-chat-view-picker-n-columns =
    { $count ->
        [one] { $count } Spalte
       *[other] { $count } Spalten
    }
multi-chat-view-picker-splits-detail = Jeden Bereich teilen, Trennlinien ziehen
multi-chat-view-picker-one-feed = Ein Feed
multi-chat-view-picker-blend-detail = Alle Chats in einem
multi-chat-view-picker-inbox-detail = Erwähnungen, Antworten und Flüsternachrichten
multi-chat-view-picker-mod-room-detail-many =
    { $count ->
        [one] Verschlüsselter Chat über { $count } Raum
       *[other] Verschlüsselter Chat über { $count } Räume
    }
multi-chat-view-picker-mod-room-detail = Verschlüsselter Mod-Chat
multi-chat-view-picker-split-tools = Teilungswerkzeuge
multi-chat-view-picker-shared-composer = Gemeinsames Eingabefeld
multi-chat-view-picker-shared-composer-detail = Ein Eingabefeld für alle geteilten Bereiche
multi-chat-view-picker-sync-scroll = Gemeinsam scrollen
multi-chat-view-picker-sync-scroll-detail = Scrollt ein Chat, scrollen die anderen zum selben Zeitpunkt mit
multi-chat-view-picker-panels = Panels
multi-chat-view-picker-mod-logs = Mod-Protokolle
multi-chat-view-picker-mod-logs-detail = Banns, Timeouts und Löschungen
multi-chat-view-picker-activity = Aktivität
multi-chat-view-picker-activity-detail = Abos, Geschenke und Raids
multi-chat-view-picker-window = Fenster

# MultiChat window, split composer, split layout, viewer counter and VOD player
multi-chat-window-channel-required = Kanalname erforderlich
# { $name } is a channel name or handle
multi-chat-window-already-open = { $name } ist bereits geöffnet
multi-chat-window-youtube-required = Gib einen YouTube-Kanal (@Handle) oder eine Live-URL ein
multi-chat-window-tiktok-required = Gib einen TikTok-@Handle oder einen LIVE-Link ein
# { $name } is a Twitch channel login
multi-chat-window-no-twitch-channel = Es gibt keinen Twitch-Kanal namens „{ $name }“. Prüfe die Schreibweise.
# { $reason } is the error text from the service
multi-chat-window-add-failed-reason = „{ $name }“ konnte gerade nicht hinzugefügt werden. { $reason }
multi-chat-window-add-failed = „{ $name }“ konnte gerade nicht hinzugefügt werden. Bitte versuche es erneut.
# Window title when several chats are open
multi-chat-window-heading-split =
    MultiChat · { $count ->
        [one] { $count } Kanal
       *[other] { $count } Kanäle
    }
# Button on a toast: opens the chat the alert is about
multi-chat-window-view = Ansehen
multi-chat-window-open-main = Haupt-App öffnen
multi-chat-window-open-main-detail = Holt das StreamNook-Fenster nach vorn
multi-chat-window-watch-in-main = In der Haupt-App ansehen
multi-chat-window-watch-in-main-detail = Verschiebt diesen Chat dorthin und schließt dieses Fenster
multi-chat-window-new-window = Neues Fenster
multi-chat-window-new-window-detail = Ein weiteres MultiChat-Fenster. Das Teilen dieses Fensters braucht weniger Speicher
# The streamer's own setup that loads their chats and closes the main app
multi-chat-window-go-live = Live gehen
multi-chat-window-go-live-detail-load = Meine Quellen laden und die Haupt-App schließen
multi-chat-window-go-live-detail-setup = Die Chats einrichten, mit denen du streamst
multi-chat-window-back-to-chat = Zurück zum Chat
multi-chat-window-chat = Chat
# { $channel } is the channel the mod room belongs to
multi-chat-window-switch-mod-room = Mod-Raum-Kanal wechseln ({ $channel })
multi-chat-window-select-channel = Kanal auswählen
multi-chat-window-moderated-channels = Moderierte Kanäle
multi-chat-window-just-you = Nur du
# { $count } is how many mods are in the mod room
multi-chat-window-in-room = <b>{ $count }</b> im Raum
multi-chat-window-encrypted = Verschlüsselt
# The split pane that follows whichever tab is selected
multi-chat-window-active-tab = Aktiver Tab
multi-chat-window-resize-mod-logs = Ziehen, um die Mod-Logs anzupassen
multi-chat-window-resize-activity = Ziehen, um die Aktivität anzupassen
multi-chat-window-live-tip = Du bist live (Haupt-App geschlossen). Klicken, um sie zurückzuholen
multi-chat-window-go-live-tip = Live gehen: meine Quellen laden + die Haupt-App schließen
multi-chat-window-go-live-setup-tip = Deine Live-Kanäle einrichten
# Shown on the red button while the streamer's setup is loaded
multi-chat-window-live-chat = Live-Chat
multi-chat-window-go-live-options = Optionen fürs Live-Gehen
multi-chat-window-edit-sources = Quellen bearbeiten
multi-chat-window-no-sources = Noch keine Quellen gespeichert.
multi-chat-window-add-from-open = Aus offenen Chats hinzufügen
multi-chat-window-open-channel-hint = Öffne mit dem +-Button einen Kanal, um ihn deinem Setup hinzuzufügen.
multi-chat-window-go-live-setup = Live-Setup
multi-chat-window-load-sources = Meine Quellen laden
multi-chat-window-update-setup = Mit aktuellem Setup aktualisieren
multi-chat-window-save-setup = Aktuelles als mein Setup speichern
multi-chat-window-restore-to-main = In die Haupt-App zurückholen
multi-chat-window-shared-composer-off = Gemeinsames Eingabefeld ausschalten
multi-chat-window-shared-composer-on = Gemeinsames Eingabefeld einschalten
multi-chat-window-shared-composer = Gemeinsames Eingabefeld
multi-chat-window-sync-scroll-off = Diese Chats nicht mehr gemeinsam scrollen
multi-chat-window-sync-scroll-on = Diese Chats gemeinsam scrollen
multi-chat-window-sync-scroll = Synchron scrollen
multi-chat-window-hide-mod-logs = Mod-Logs ausblenden
multi-chat-window-show-mod-logs = Mod-Logs einblenden
multi-chat-window-hide-activity = Aktivität ausblenden
multi-chat-window-show-activity = Aktivität einblenden
multi-chat-window-chat-settings = Chat-Einstellungen
multi-chat-window-minimize = Minimieren
multi-chat-window-restore = Wiederherstellen
multi-chat-window-maximize = Maximieren
multi-chat-window-new-window-tip = Neues MultiChat-Fenster. Jedes Fenster nutzt eigenen Speicher; das Teilen dieses Fensters kostet nichts extra.
multi-chat-window-new-window-label = Neues MultiChat-Fenster
multi-chat-window-add-channel = Kanal hinzufügen
multi-chat-window-live = Live
multi-chat-window-offline = Offline
# { $shown } is the unread mention count on a tab, like 3 or 9+
multi-chat-window-tab-unread = { $shown } ungelesen
multi-chat-window-unread-mentions =
    { $count ->
        [one] { $count } ungelesene Erwähnung
       *[other] { $count } ungelesene Erwähnungen
    }
# { $channel } is the channel name on the tab
multi-chat-window-remove-channel = { $channel } entfernen
multi-chat-window-move-to-new-window = In neues Fenster verschieben
multi-chat-window-close-tab = Tab schließen
multi-chat-window-source-platform = Quellplattform
multi-chat-window-search-placeholder = Durchsuche deine Gefolgten oder gib einen beliebigen Kanalnamen ein
# { $platform } is Kick, YouTube or TikTok
multi-chat-window-type-placeholder = { $platform }-Kanalnamen eingeben
multi-chat-window-no-live-follows = Gerade ist keiner deiner gefolgten Kanäle live. Gib einen Kanalnamen ein und drücke Enter.
# { $query } is what the person typed
multi-chat-window-no-follow-match = Keiner deiner Follows passt zu „{ $query }“. Drücke Enter, um es trotzdem hinzuzufügen.
multi-chat-window-type-hint = Gib einen { $platform }-Kanalnamen ein und drücke Enter.
# Tag on a channel that is already open
multi-chat-window-added = Hinzugefügt
# Shown when a stream has no category
multi-chat-window-just-chatting = Just Chatting
multi-chat-window-viewers =
    { $count ->
        [one] { $count } Zuschauer
       *[other] { $count } Zuschauer
    }
# { $name } is a channel name
multi-chat-window-add-name = { $name } hinzufügen
# Follows the channel name on the add button, like: Add name on Kick
multi-chat-window-on-platform = auf { $platform }
multi-chat-window-add-anyway-hint = Chat dieses Kanals öffnen, auch wenn du ihm nicht folgst oder er nicht live ist.
multi-chat-window-empty-title = Alle deine Chats an einem Ort
multi-chat-window-empty-body = Lies Twitch-, Kick-, YouTube- und TikTok-Chats nebeneinander oder vereine sie in einem einzigen Live-Feed.
multi-chat-window-add-stream = + Stream hinzufügen
multi-chat-window-about-to-stream = Gleich auf Sendung?
multi-chat-window-go-live-hint-saved = Lädt deine gespeicherten Kanäle + Filter, zusammengeführt.
multi-chat-window-go-live-hint-new = Wir beginnen mit deinem Twitch. Füge deine anderen Plattformen hinzu und speichere dann das Setup.
split-input-router-sign-in-twitch = Melde dich bei Twitch an, um Nachrichten zu senden.
# { $channel } is a channel name
split-input-router-not-connected = { $channel } · Chat ist nicht verbunden.
# { $platform } is Kick, YouTube or TikTok
split-input-router-log-in-to-send = Melde dich zum Senden unter Kontoverbindungen bei { $platform } an.
split-input-router-read-only = Der { $platform }-Chat ist schreibgeschützt.
split-input-router-none-can-send = Aktuell kann keiner dieser Chats senden.
split-input-router-slash-one-chat = Slash-Befehle funktionieren nur in jeweils einem Chat.
# { $rooms } is a list of the first three channels, { $count } how many more
split-input-router-rooms-more = { $rooms } und { $count } weitere
# { $rooms } is a list of channels
split-input-router-retry-pill = Erneut: { $rooms }
split-input-router-all-channels =
    { $count ->
        [one] Alle { $count } Kanal
       *[other] Alle { $count } Kanäle
    }
split-input-router-retry-placeholder = Erneut senden an { $rooms }...
split-input-router-none-can-send-placeholder = Aktuell kann keiner dieser Chats senden
split-input-router-send-all-placeholder =
    { $count ->
        [one] An alle { $count } Kanal senden...
       *[other] An alle { $count } Kanäle senden...
    }
split-input-router-message-placeholder = Nachricht an #{ $channel }...
# { $rooms } is a list of channels
split-input-router-confirm-send = An { $rooms } senden?
split-input-router-send-to-all = An alle senden
# { $reason } says why the message did not go out
split-input-router-not-sent = Nicht gesendet: { $reason }
split-input-router-send-again = Erneut senden
split-input-router-retry-in = Erneut senden an { $rooms }
split-input-router-pick-remaining = Wähle einen verbleibenden Chat, um diese Nachricht erneut zu senden.
split-input-router-slow-mode = Langsamer Modus · Erneut senden in { $seconds } s
split-input-router-target-tip = Zielbereich wählen (Tab bei leerem Feld, Strg+Tab jederzeit)
# { $label } is the current target, like #channel or All 3 channels
split-input-router-target-pane = Zielbereich: { $label }
split-input-router-targets-label = Ziele der geteilten Bereiche
# Shown beside a pane that cannot send
split-input-router-locked = Gesperrt
split-input-router-all-tip-reply = Antworten gehen immer nur an den Kanal, auf den du antwortest
split-input-router-all-tip-share = Ein geteilter Beitrag geht immer nur an seinen eigenen Kanal
split-input-router-all-tip = An jeden offenen Kanal senden (Strg+Umschalt+Enter)
# The watch streak share chip
split-input-router-share-streak = Watch-Serie
# The resub share chip
split-input-router-share-resub = Resub
split-input-router-cancel-share = Teilen abbrechen
split-input-router-input-label = Gemeinsames Eingabefeld der geteilten Chats
split-input-router-send-all-tip = An alle geteilten Bereiche senden
split-input-router-send = Senden
split-layout-resize-tip = Ziehen zum Anpassen, Doppelklick zum Angleichen
split-layout-pane-channel = Kanal für diesen Bereich
split-layout-split-right = Nach rechts teilen
split-layout-split-down = Nach unten teilen
split-layout-close-pane = Bereich schließen
# { $total } is the total viewer count
viewer-counter-heading-watching = Zuschauer · { $total } schauen zu
viewer-counter-heading = Zuschauer
viewer-counter-offline = offline
vod-modal-load-failed = Dieses Video konnte nicht geladen werden.
vod-modal-close = Video schließen
vod-modal-open-in-browser = Im Browser öffnen

# iPhone Automations: rule editor, activity, try it
ios-automation-activity-another-device = Anderes Gerät
ios-automation-channel-sheet-searching = Suche läuft
ios-automation-channel-sheet-none = Keine Kanäle gefunden.
ios-automation-channel-sheet-hint = Tippe zum Suchen oder wähle einen Kanal, dem du folgst und der live ist.
ios-automation-reward-picker-loading = Deine Belohnungen werden geladen
ios-automation-reward-picker-any = Beliebige Belohnung
ios-automation-reward-picker-chosen = Deine gewählte Belohnung
ios-automation-reward-picker-missing = Eine Belohnung, die nicht in deiner Liste ist
ios-automation-reward-picker-label = Belohnung
ios-automation-reward-picker-hint-empty = Du hast noch keine Belohnungen. Eine beliebige Belohnung funktioniert trotzdem.
ios-automation-reward-picker-hint = Eine Belohnung oder eine beliebige.
ios-automation-try-it-intro = Sieh, welche Regeln auf eine Nachricht oder ein Ereignis reagieren würden und was sie posten würden. Es wird nichts gesendet, gezählt oder eingelöst.
ios-automation-try-it-sample-text = Hallo zusammen
ios-automation-try-it-sample-mention = @{ $name }, bist du da?
ios-automation-try-it-channel-placeholder = Kanal
ios-automation-try-it-sender-placeholder = Zuschauer
ios-automation-try-it-sent-by = Gesendet von
ios-automation-try-it-roles = Rollen der Person
ios-automation-try-it-roles-hint = Alle aus lassen für einen normalen Zuschauer.
ios-automation-try-it-first-message = Erste Nachricht hier
ios-automation-try-it-first-message-detail = Als hätte die Person hier noch nie geschrieben.
ios-automation-try-it-trying = Wird getestet
ios-automation-try-it-try = Ausprobieren
ios-automation-try-it-event = Ereignis
ios-automation-try-it-try-with = Testen mit
ios-automation-try-it-try-with-hint = Ein aktueller Abzeichen-Drop, für Abzeichen-Regeln.
ios-automation-try-it-no-badge = Kein Abzeichen
ios-automation-try-it-no-rules = Du hast noch keine Regeln zum Ausprobieren.
ios-automation-try-it-would-act = Würde reagieren
ios-automation-try-it-wont-act = Würde nicht reagieren
ios-automation-rule-editor-gone = Diese Regel gibt es nicht mehr.
ios-automation-rule-editor-title = Regel
ios-automation-rule-editor-saving = Wird gespeichert
ios-automation-rule-editor-fix-fields = Korrigiere die markierten Felder zum Speichern.
ios-automation-rule-editor-add-channel = Kanal hinzufügen
ios-automation-rule-editor-choose-chat = Chat auswählen
ios-automation-rule-editor-use-saved = Gespeicherte Version verwenden
ios-automation-rule-editor-other-devices = Läuft auf deinen anderen Geräten
ios-automation-rule-editor-from-reminder = Diese Regel wurde aus einer Erinnerung erstellt und startet im Testmodus. Diese Punkte funktionieren jetzt anders.
ios-automation-rule-editor-got-it = Verstanden
ios-automation-rule-editor-what-changes = Was sich ändert
ios-automation-rule-editor-name-placeholder = Regel benennen
ios-automation-rule-editor-name = Name
ios-automation-rule-editor-new-rules-test = Neue Regeln starten im Testmodus, damit du zuerst siehst, was sie tun würden.
ios-automation-rule-editor-when = Wenn
ios-automation-rule-editor-when-it = Wenn der Kanal
ios-automation-rule-editor-words = Wörter
ios-automation-rule-editor-match-case = Groß-/Kleinschreibung beachten
ios-automation-rule-editor-match-case-detail = Auch die Großschreibung muss übereinstimmen.
ios-automation-rule-editor-replies-count = Antworten zählen
ios-automation-rule-editor-replies-count-detail = Eine Antwort auf deine Nachricht zählt als Erwähnung.
ios-automation-rule-editor-first-message-note = Reagiert auf die erste Nachricht jeder Person in einem Chat.
ios-automation-rule-editor-follow-note = Reagiert auf jeden neuen Follower deines Kanals.
ios-automation-rule-editor-poll-note = Reagiert, wenn du in deinem Kanal eine Umfrage startest.
ios-automation-rule-editor-prediction-note = Reagiert, wenn du in deinem Kanal eine Vorhersage startest.
ios-automation-rule-editor-min-resub-months = Resub-Monate
ios-automation-rule-editor-min-months-suffix = Monate oder mehr
ios-automation-rule-editor-min-gift-bomb = Größe der Gift-Bomb
ios-automation-rule-editor-min-gifts-suffix = Geschenke oder mehr
ios-automation-rule-editor-min-raid = Raid-Größe
ios-automation-rule-editor-min-viewers-suffix = Zuschauer oder mehr
ios-automation-rule-editor-min-cheer = Cheer-Größe
ios-automation-rule-editor-min-bits-suffix = Bits oder mehr
ios-automation-rule-editor-badge-note = In deinem Kanal, nur solange du live bist. Abzeichen-Regeln funktionieren immer so.
ios-automation-rule-editor-where = Wo
ios-automation-rule-editor-remove-chat = { $name } entfernen
ios-automation-rule-editor-from-hint = Alle aus lassen, um jedem zu antworten.
ios-automation-rule-editor-only-live = Nur wenn live
ios-automation-rule-editor-only-live-detail = Nur, solange der Stream in diesem Chat live ist.
ios-automation-rule-editor-only-away = Nur wenn du abwesend bist
ios-automation-rule-editor-only-away-detail = Lege „abwesend“ auf dieser Seite oder mit /afk fest.
ios-automation-rule-editor-only-open = Nur in Chats, die du geöffnet hast
ios-automation-rule-editor-only-open-detail = Überspringt Chats, die nur StreamNook für Regeln offen hält. Erinnerungen funktionieren genauso.
ios-automation-rule-editor-more-conditions = Weitere Bedingungen
ios-automation-rule-editor-skip-people = Diese Personen überspringen
ios-automation-rule-editor-names-hint = Namen durch Kommas getrennt.
ios-automation-rule-editor-only-people = Nur diese Personen
ios-automation-rule-editor-only-people-hint = Leer lassen, um jedem zu antworten.
ios-automation-rule-editor-shared-chat = Geteilter Chat
ios-automation-rule-editor-shared-chat-detail = Antwortet auch auf Nachrichten aus den anderen Kanälen eines geteilten Chats.
ios-automation-rule-editor-hours = Nur zu bestimmten Zeiten
ios-automation-rule-editor-hours-detail = In deiner Ortszeit.
ios-automation-rule-editor-hours-from = Von
ios-automation-rule-editor-to = Bis
ios-automation-rule-editor-days = Tage
ios-automation-rule-editor-days-hint = Alle aus lassen für jeden Tag. Liegt „Bis“ vor „Von“, läuft es über Mitternacht hinaus.
ios-automation-rule-editor-pace = Tempo und Wartezeiten
ios-automation-rule-editor-chat-cooldown = Chat-Wartezeit
ios-automation-rule-editor-chat-cooldown-hint = Zeit zwischen zwei Antworten in einem Chat.
ios-automation-rule-editor-person-cooldown = Wartezeit pro Person
ios-automation-rule-editor-person-cooldown-hint = Zeit, bis sie derselben Person wieder antwortet.
ios-automation-rule-editor-most-hour = Höchstens pro Stunde
ios-automation-rule-editor-longest-wait = Längste Wartezeit
ios-automation-rule-editor-longest-wait-hint = Wie lange sie auf einen freien Moment zum Senden warten darf, bevor sie überspringt.
ios-automation-rule-editor-unit-seconds = Sekunden
ios-automation-rule-editor-unit-times = Mal
ios-automation-rule-editor-vary-detail = Fügt ein unsichtbares Zeichen hinzu, damit Twitch dieselbe Zeile zweimal hintereinander akzeptiert.
ios-automation-rule-editor-filter-expression = Filterausdruck
ios-automation-rule-editor-expression = Ausdruck
ios-automation-rule-editor-expression-hint = Dieselbe Sprache wie bei deinen gespeicherten Chat-Filtern, zum Beispiel author.subbed && message.length > 20.
ios-automation-rule-editor-only-if = Nur wenn
ios-automation-rule-editor-platforms-hint-one = Eine Regel, die postet, läuft auf einer Plattform.
ios-automation-rule-editor-platforms-hint-many = Wähle alle Plattformen, die sie beobachten soll.
ios-automation-rule-editor-scope-hint-others = Regeln posten in fremden Chats nur, solange „In anderen Kanälen posten“ unter „Limits“ aktiviert ist.
ios-automation-rule-editor-scope-hint-any-open = Antwortet weiter in Chats, die du geöffnet hattest, wenn ein Fenster in den Infobereich geschlossen wird.
ios-automation-rule-editor-custom-sound = Eigener Ton
ios-automation-rule-editor-do = Dann
ios-automation-rule-editor-steps-count = { $count } von 5
ios-automation-rule-editor-add-step = Schritt hinzufügen
ios-automation-rule-editor-own-event-note = In deinem Kanal, sobald es passiert.
ios-automation-rule-editor-only-live-own-detail = Nur, solange dein Stream live ist.
ios-automation-rule-editor-channels-hint = Sie reagiert einmal pro Übertragung jedes hinzugefügten Kanals.
ios-automation-rule-editor-kick-connect = Verbinde dein Kick-Konto in den Einstellungen, um diese Regel auszuführen.
ios-automation-rule-editor-kick-connected = Dein verbundenes Kick-Konto. Tempo und Wartezeiten gelten für dieses Konto.
ios-automation-rule-editor-send-as = Senden als
ios-automation-rule-editor-main-account-name = { $name } (Hauptkonto)
ios-automation-rule-editor-signed-out-name = { $name } (abgemeldet)
ios-automation-rule-editor-send-as-note = Tempo und Wartezeiten gelten für das Konto, das spricht.
ios-automation-rule-editor-delete-rule = Regel löschen
ios-automation-rule-editor-discard = Änderungen verwerfen
ios-automation-rule-editor-group-in-chat = Im Chat
ios-automation-rule-editor-group-moderate = Moderieren
ios-automation-rule-editor-group-just-you = Nur für dich
ios-automation-rule-editor-step-post = Nachricht posten
ios-automation-rule-editor-step-notify = Mich benachrichtigen
ios-automation-rule-editor-step-speak = Laut vorlesen
ios-automation-rule-editor-step-help-reply = Auf die Nachricht antworten, die es ausgelöst hat
ios-automation-rule-editor-step-help-send = Eine Zeile in diesem oder einem anderen Chat
ios-automation-rule-editor-step-help-whisper = Eine private Nachricht
ios-automation-rule-editor-step-help-announce = Eine farbige Ankündigung
ios-automation-rule-editor-step-help-command = Titel, Kategorie, Marker und mehr
ios-automation-rule-editor-step-help-shoutout = Den Auslöser mit einem Shoutout würdigen
ios-automation-rule-editor-step-help-pin = Nachricht anheften
ios-automation-rule-editor-step-help-timeout = Absender mit Timeout belegen
ios-automation-rule-editor-step-help-delete = Nachricht löschen
ios-automation-rule-editor-step-help-notify = Eine Karte hier oder eine Systembenachrichtigung
ios-automation-rule-editor-step-help-speak = Auf diesem Gerät laut vorlesen
ios-automation-rule-editor-step-help-highlight = Die Nachricht in deinem Chat einfärben
ios-automation-rule-editor-step-help-log = In Aktivität oder in eine Datei schreiben
ios-automation-rule-editor-step-help-wait = Vor dem nächsten Schritt pausieren
ios-automation-rule-editor-step-help-join = Einen Chat für Regeln beigetreten lassen
ios-automation-rule-editor-step-help-leave = Einen Chat nicht mehr beigetreten halten
ios-automation-rule-editor-step-label = Schritt { $number }, { $name }
ios-automation-rule-editor-step-options = Optionen für Schritt { $number }
ios-automation-rule-editor-keep-it = Behalten
ios-automation-try-it-message = Nachricht
ios-automation-try-it-chat = Chat

# Settings: Chat panel and previews
settings-desc-collapsed-opens-a-prediction-as-69dd = „Eingeklappt“ öffnet eine Vorhersage als Kopfleiste; tippe auf die Leiste, um sie auszuklappen. Eine Vorhersage, die schon geschlossen ist und auf das Ergebnis wartet, öffnet sich in jedem Fall eingeklappt. „Obere Karte“ bestimmt, welche geöffnet ist, wenn gleichzeitig eine Umfrage und eine Vorhersage laufen. Die andere klappt zu einem Streifen darunter zusammen; tippe auf den Streifen, um sie zu öffnen.
settings-row-top-card = Obere Karte
settings-row-hype-train-bar = Hype-Train-Leiste
settings-desc-show-the-hype-train-progress-4c6f = Zeigt den Fortschrittsbalken des Hype Trains oben im Chat, solange ein Hype Train läuft.
settings-desc-throws-a-burst-of-confetti-e2f8 = Lässt Konfetti über den Chat regnen, sobald ein Hype Train ein neues Level erreicht.
settings-desc-turn-this-off-to-keep-0819 = Schalte das aus, um die Hype-Train-Leiste ohne Konfetti zu behalten.
settings-desc-each-piece-starts-its-own-c08a = Jedes Stück startet seine eigene Uhr, sobald es landet, sodass ein neues Level-up älteres Konfetti nie länger liegen lässt. Du kannst es vorher trotzdem wegwischen oder antippen. Stelle die Verzögerung auf 0 s, damit Konfetti gar nicht erst auf dem Nachrichtenfeld landet.
settings-desc-donate-opens-twitchs-own-donate-89dd = „Spenden“ öffnet Twitchs eigene Spendenseite, auf der du den Betrag wählst. Die Karte weicht, solange eine Karte für Hype Train, Umfrage, Vorhersage oder Erwähnung offen ist, und kommt danach wieder.
settings-desc-one-gifting-n-subs-row-b938 = Eine einzelne „verschenkt N Abos“-Zeile samt Empfängern bei Abo-Paketen statt einer Zeile pro Abo.
settings-desc-turn-this-off-to-see-5386 = Schalte dies aus, um jedes geschenkte Abo als eigene Zeile zu sehen.
settings-row-show-all-recipients = Alle Empfänger zeigen
settings-desc-list-every-gifted-viewer-by-ebe0 = Listet standardmäßig alle beschenkten Zuschauer auf. Ausgeschaltet wird ab 8 mit einem „+N weitere“-Button gekürzt. Dein eigener Name ist immer hervorgehoben.
settings-desc-a-chat-row-when-someone-e0a7 = Eine Chatzeile, wenn jemand eine Kanalpunkte-Belohnung ohne eigene Chatnachricht einlöst.
settings-desc-rewards-that-already-post-to-c40a = Belohnungen, die ohnehin im Chat erscheinen, bleiben unverändert.
settings-desc-how-channel-points-messages-like-a03a = Wie Kanalpunkte-Nachrichten wie „Meine Nachricht hervorheben“ auffallen: gestreifte Tönung, gleichmäßige Fläche oder ein Balken am linken Rand.
settings-desc-redemption-color-sets-the-tint-661e = „Einlösungsfarbe“ legt den Farbton für alle drei Varianten fest.
settings-desc-tap-the-bar-to-expand-5a91 = Tippe auf die Leiste, um sie auszuklappen. Schalte das aus, um angepinnte Nachrichten immer vollständig geöffnet zu zeigen. „Stil“ verkleinert jede eingeklappte angepinnte Nachricht zu einer schmalen Leiste mit Absender und Nachrichtenanfang oder blendet sie ganz aus: „Ausgeblendet“ hält sie aus dem Chat, bis du sie über das Chat-Menü öffnest.
settings-row-chat-background = Chat-Hintergrund
settings-opt-default = Standard
settings-opt-soft-glow = Sanftes Leuchten
settings-opt-dot-grid = Punktraster
settings-opt-fine-grid = Feines Raster
settings-opt-aurora-mesh = Aurora-Verlauf
settings-opt-vignette = Vignettierung
settings-desc-adds-a-subtle-theme-matched-875b = Fügt hinter den Chatnachrichten ein dezentes, zum Design passendes Muster oder Leuchten hinzu.
settings-row-padding-style = Abstandsstil
# A row spacing choice, between the default look and Compact.
settings-opt-cozy = Gemütlich
settings-opt-compact = Kompakt
settings-desc-density-preset-for-chat-rows-172e = Dichte-Voreinstellung für Chatzeilen: „Gemütlich“ behält den Standardrhythmus, „Kompakt“ bringt mehr Zeilen auf den Bildschirm, und „Twitch“ nutzt breitere seitliche Abstände.
settings-desc-dim-the-scrollback-that-loads-182e = Dimmt den Verlauf, der beim Betreten eines Chats geladen wird, damit Live-Nachrichten hervorstechen.
settings-row-clock = Uhrzeit
settings-row-seconds = Sekunden
settings-desc-how-chatter-names-badges-and-c7ec = Wie Chatter-Namen, Abzeichen und 7TV-Paints aussehen.
settings-row-separator = Trennzeichen
settings-row-prefix-color = Präfix-Farbe
settings-desc-twitch-shows-each-platforms-own-1c37 = Twitch zeigt das Bild der jeweiligen Plattform (Kick eingeschlossen) und fragt nie bei 7TV nach einem; Paints und Abzeichen bleiben. Die Animation hat ihre eigene Auswahl und folgt nicht „Bewegung reduzieren“.
settings-desc-opens-on-the-persons-recent-3a3f = Öffnet sofort den letzten Chatverlauf der Person. Ausgeschaltet öffnet zuerst das Profil mit Abzeichen und Statistiken. In beiden Fällen kannst du auf der Karte zum anderen scrollen.
settings-row-badges-before-n = Abzeichen vor +N
settings-desc-add-on-badges-past-this-5b63 = Add-on-Abzeichen über dieser Anzahl werden zu einem +N zusammengefasst, auf das du tippen kannst. Twitchs eigene Abzeichen werden immer angezeigt.
settings-row-keep-tinted = Getönt lassen
settings-desc-a-mention-reply-highlight-word-8631 = Eine Erwähnung, Antwort, ein Hervorhebungswort oder Geschenk an dich bleibt oben im gerade gelesenen Chat angepinnt, falls du weg warst, als es eintraf. Tippe auf einen Pin, um ihn zu sehen; das X räumt ihn weg und „Alle löschen“ räumt alle weg.
settings-desc-a-pins-time-counts-while-5945 = Die Zeit eines Pins läuft nur, während du StreamNook benutzt.
settings-row-for = Für
settings-opt-1-minute = 1 Minute
settings-opt-2-minutes = 2 Minuten
settings-opt-5-minutes = 5 Minuten
settings-opt-10-minutes = 10 Minuten
settings-opt-15-minutes = 15 Minuten
settings-opt-30-minutes = 30 Minuten
settings-opt-60-minutes = 60 Minuten
settings-opt-until-i-close-them = Bis ich sie schließe
settings-row-most-at-once = Max. gleichzeitig
# How a reply shows the message it answers (a row title).
settings-row-context = Kontext
settings-row-blur-unlisted-7tv-emotes = Nicht gelistete 7TV-Emotes verwischen
settings-desc-blur-7tv-emotes-not-approved-9cd9 = Verwischt 7TV-Emotes, die auf 7tv.app nicht zur Listung freigegeben sind. Tippe auf ein verwischtes Emote, um es aufzudecken.
settings-row-word-size = Wortlänge
settings-row-sentences-only = Nur Sätze
settings-desc-twitch-lets-tier-2-and-1d8f = Twitch erlaubt Abonnenten von Stufe 2 und Stufe 3, GIFs zu posten. Ausgeschaltet wird jedes GIF durch einen kleinen Chip ersetzt, auf den du zum Aufdecken tippen kannst.
settings-row-show-emote-modifier-text = Emote-Modifikator-Text zeigen
settings-desc-shows-hidden-emote-modifier-codes-4c28 = Zeigt sonst versteckte Emote-Modifikator-Codes wie w! oder c! neben veränderten Emotes an, die visuellen Effekte bleiben erhalten.
settings-desc-underlines-misspelled-words-as-you-9676 = Unterstreicht falsch geschriebene Wörter beim Tippen und bietet Korrekturen an, wenn du darauf tippst. Emotes, Chatter, Befehle und Links bleiben unberührt.
settings-desc-removes-the-smiley-from-inside-9b0f = Entfernt das Smiley aus dem Nachrichtenfeld und damit auch die Emote-Auswahl. Emote-Vorschläge erscheinen weiterhin über dem Feld.
settings-row-default-emote-tab = Standard-Emote-Tab
# Let the platform choose which emote tab opens.
settings-opt-platform-default = Plattform-Standard
settings-opt-recent = Zuletzt
settings-opt-favorites = Favoriten
settings-desc-which-tab-the-emote-picker-5db7 = Auf welchem Tab sich die Emote-Auswahl zuerst öffnet. Ist der Tab nicht verfügbar, gilt der Standard des Kanals.
settings-section-tab-completion = Tab-Vervollständigung
settings-desc-only-after-a-colon-a-1e6f = Nur nach Doppelpunkt: Ein normales Wort bekommt keine Vorschläge. Beginne es mit einem Doppelpunkt, etwa :lul, um passende Emotes zu sehen, oder mit @, um Chatter zu sehen. Emote-Abgleich: „Beginnt mit“ verlangt, dass der Emote-Name mit deiner Eingabe beginnt; „Enthält“ findet sie überall im Namen.
settings-row-only-after-a-colon = Nur nach Doppelpunkt
settings-row-emote-matching = Emote-Abgleich
settings-desc-with-only-after-a-colon-e3c7 = Ist „Nur nach Doppelpunkt“ aktiv, erscheinen Namen nur bei Wörtern, die mit @ beginnen. Übereinstimmung: „Beginnt mit“ verlangt den Namensanfang; „Enthält“ findet die Eingabe überall im Namen.
settings-row-matching = Übereinstimmung
settings-desc-collects-the-bonus-chest-on-3159 = Sammelt die Bonustruhe im gerade geschauten Stream ein, sobald sie erscheint.
settings-desc-when-this-is-off-a-28b5 = Wenn ausgeschaltet, erscheint ein Abholen-Button am Punkte-Symbol, damit du selbst klicken kannst. Es wird nur im aktuell geschauten Kanal gesammelt.
settings-desc-a-strip-on-the-message-d1e8 = Ein Streifen am Nachrichtenfeld zeigt den nächsten Drop, den du in diesem Kanal verdienst, und wie weit du bist.
settings-desc-tap-the-strip-to-see-8b1a = Tippe auf den Streifen, um alle Belohnungen zu sehen, die du hier verdienen kannst, und die bereiten abzuholen. Das Glas wird grün, wenn eine Belohnung bereit ist.
settings-desc-how-a-message-looks-once-c9f4 = Wie eine Nachricht aussieht, nachdem ein Mod sie löscht oder den Absender in den Timeout schickt bzw. bannt.
settings-desc-hides-messages-that-came-from-ae56 = Blendet Nachrichten aus dem anderen Kanal in einem geteilten Twitch-Chat aus, sodass du nur die Chatter dieses Kanals siehst.
settings-desc-animates-the-scroll-back-to-ebca = Animiert das Zurückscrollen nach unten, wenn du auf „Fortsetzen“ tippst; das automatische Scrollen bei neuen Nachrichten bleibt sofort.
settings-desc-groups-incoming-messages-over-a-2111 = Fasst eingehende Nachrichten in einem kurzen Zeitfenster zusammen, damit sehr schnelle Chats besser lesbar bleiben. Deine eigenen Nachrichten und Moderations-Löschungen erscheinen weiterhin sofort.
settings-desc-match-nearly-the-same-ignores-55b9 = Abgleich: „Fast identisch“ ignoriert Groß-/Kleinschreibung, doppelte Leerzeichen und Satzzeichen am Ende, sodass „LULW!!“ zu „lulw“ zählt. Minimum legt fest, ab wie vielen Nachrichten der Zähler erscheint. Zeitfenster bestimmt, wie lange eine Serie offen bleibt; danach startet ein neuer Zähler. Zählerfarbe färbt das kleine x12. Mod- & VIP-Ausnahme belässt Mods, VIPs und den Streamer auf eigenen Zeilen. Moderierte Kanäle schaltet das Bündeln dort ab, wo du Mod bist, damit keine zu moderierende Nachricht untergeht.
settings-row-match = Abgleich
settings-row-minimum = Minimum
settings-row-counter-color = Zählerfarbe
settings-row-mod-vip-exemption = Mod- & VIP-Ausnahme
settings-row-moderated-channels = Moderierte Kanäle
settings-desc-optional-streamnook-native-chat-highlights-3d71 = Optionale StreamNook-eigene Chat-Hervorhebungen und Hintergrund-Benachrichtigungen über Mitglieder.
# Tier means a StreamNook badge rank (Ethereal, Mythic), not a subscription tier.
settings-row-tier-highlights = Rang-Hervorhebungen
settings-desc-adds-a-subtle-colored-edge-9b11 = Fügt Inhabern der StreamNook-Abzeichen Ätherisch (#1) und Mythisch (#2–#10) im Chat einen dezenten farbigen Rand und Farbhauch hinzu, ohne Blitz oder Ton.
settings-row-streamnook-user-alerts = StreamNook-Nutzerbenachrichtigungen
# The notification style: a banner at the top of the screen.
settings-opt-banner = Banner
settings-opt-banner-sound = Banner + Ton
settings-desc-alerts-you-when-another-streamnook-6cf2 = Benachrichtigt dich, wenn ein anderes StreamNook-Mitglied in einem im Hintergrund geöffneten Kanal schreibt, damit du direkt zu diesem Chat springen kannst.
settings-desc-adds-invisible-characters-to-a-56fd = Fügt unsichtbare Zeichen ein, wenn eine Zeile die vorherige wiederholt, damit Twitch sie nicht als Duplikat blockiert.
settings-desc-twitch-drops-a-message-identical-57c3 = Twitch verwirft Nachrichten, die innerhalb von 30 Sekunden mit deiner vorherigen identisch sind. Ausgeschaltet sendet /spam deinen Text genau wie getippt und Wiederholungen können verworfen werden.
settings-desc-the-images-tab-in-the-7a7d = Der Bilder-Tab im Emote-Menü zum Auswählen und Senden von Bildern.
settings-row-show-gains = Gewinne zeigen
settings-row-hide-bits-balance = Bits-Guthaben ausblenden
settings-row-history-opacity = Verlaufs-Deckkraft
settings-row-message-batching = Nachrichten-Bündelung
settings-row-message-batching-instant-every-frame = Nachrichten-Bündelung: Sofort (jeder Frame)
ios-chat-settings-panel-confetti-no-landing = 0 s (landet nicht)
ios-chat-settings-panel-name-separator = Namenstrenner
ios-chat-settings-panel-mention-pin-length = Wie lange eine Erwähnung angepinnt bleibt
ios-chat-settings-panel-emote-spacing = Emote-Abstand
ios-chat-settings-panel-scrollback-label = Chat-Verlauf
ios-chat-settings-panel-highlight-style = Hervorhebungsstil
ios-chat-settings-panel-mention-color = Erwähnungsfarbe
ios-chat-settings-panel-send-test-image = Testbild senden
ios-chat-settings-panel-test-worked = Hat geklappt. Der Host hat geantwortet:
# The largest file an image host accepts, in megabytes.
ios-chat-settings-panel-upload-limit = bis zu { $mb } MB
ios-chat-settings-panel-upload-failed = Upload fehlgeschlagen
ios-chat-settings-sheet-title = Chat-Einstellungen
ios-chat-background-strength-faint = Blass in diesem Design
ios-smiley-style-other-smileys = Weitere Smileys
ios-smiley-style-opens-prime = { $name }, öffnet Twitch Prime
ios-smiley-style-row-cannot-open = Dein Browser konnte nicht geöffnet werden.
ios-smiley-style-row-change-failed = Twitch hat deinen Smiley-Stil nicht geändert. Versuche es gleich noch einmal.
ios-smiley-style-row-faces = Gesichter: { $faces }
ios-chat-previews-best-play = ja, beste Aktion des Abends
ios-chat-previews-did-anyone = hat das noch jemand mitbekommen?
ios-chat-previews-clutch-is-at = der Clutch ist bei
ios-chat-previews-picture-twitch = Twitch-Bild
ios-chat-previews-picture-seventv = 7TV-Bild
ios-chat-previews-followers-only-chat = Nur-Follower-Chat
ios-chat-previews-gift-line = { $gifter } hat { $recipient } ein Abo geschenkt!
ios-chat-settings-panel-scrollback =
    { $count ->
        [one] Chat-Verlauf: { $count } Nachricht
       *[other] Chat-Verlauf: { $count } Nachrichten
    }
ios-chat-settings-panel-font-weight = Schriftstärke

# iPhone settings: chat lists (links, hidden messages, highlights, commands, nicknames) and chat profiles
settings-row-trusted-sites = Vertrauenswürdige Seiten
settings-row-patterns = Muster
settings-row-ring-fill = Ringfüllung
settings-row-glint = Glanzeffekt
settings-section-event-highlights = Ereignis-Hervorhebungen
settings-desc-streamnook-fetches-the-page-from-6969 = StreamNook lädt die Seite von deinem Handy, um die Karte zu erstellen, daher sieht die Seite einen Besuch von dir. Nur vertrauenswürdige Seiten bekommen eine Karte. Beliebte Seiten sind von Haus aus vertrauenswürdig; weitere fügst du unter „Vertrauenswürdige Seiten“ hinzu.
settings-desc-highlight-messages-from-certain-kinds-3cdc = Hebt Nachrichten bestimmter Chatter-Gruppen hervor. Funktioniert neben deinen Begriffs-Hervorhebungen und ändert das Blinken bei Erwähnungen oder Antworten nicht.
settings-desc-style-is-a-tinted-wash-8125 = „Stil“ ist eine Tönung mit Balken links, eine volle abgedunkelte Füllung über die ganze Zeile oder ein Ring um die Nachricht; „Ringfüllung“ legt eine schwache, farblich passende Füllung in den Ring. „Glanzeffekt“ ist ein kurzes Aufleuchten, wenn die Zeile erscheint (Glanz, Puls oder ein Funke am Rand), und „Endlosschleife“ wiederholt es.
ios-chat-list-settings-add-word = Wort hinzufügen
ios-chat-list-settings-link-style = Linkstil
ios-chat-list-settings-stop-trusting = { $host } nicht mehr vertrauen
ios-chat-list-settings-username-to-hide = Auszublendender Benutzername
ios-chat-list-settings-type-username = Benutzernamen eingeben
ios-chat-list-settings-unhide = { $name } wieder anzeigen
ios-chat-list-settings-unhide-in = { $name } in { $channel } wieder anzeigen
ios-chat-list-settings-default-patterns = Standard aktiv: alles, was mit ! beginnt
ios-chat-list-settings-filter-exact = exakt
ios-chat-list-settings-filter-prefix = Präfix
ios-chat-list-settings-add-phrase = Begriff hinzufügen
ios-chat-list-settings-disable-phrase = Begriff deaktivieren
ios-chat-list-settings-enable-phrase = Begriff aktivieren
ios-chat-list-settings-phrase-to-hide = Auszublendendes Wort oder Begriff
ios-chat-list-settings-phrase = Wort oder Begriff
ios-chat-list-settings-case-sensitive = Groß-/Kleinschreibung beachten
ios-chat-list-settings-whole-words = Nur ganze Wörter
ios-chat-list-settings-treat-regex = Als regulären Ausdruck behandeln
ios-chat-list-settings-remove-phrase = Begriff entfernen
ios-chat-list-settings-delete-phrase = Begriff löschen
ios-chat-list-settings-chip-word = Wort
ios-chat-list-settings-no-phrases = Noch keine Hervorhebungsbegriffe.
ios-chat-list-settings-add-first-phrase = Ersten Begriff hinzufügen
ios-chat-list-settings-add-another-phrase = Weiteren Begriff hinzufügen
ios-chat-list-settings-first-time-glint = Glanzeffekt bei Erstnachricht
ios-chat-list-settings-no-users = Noch keine Nutzer-Hervorhebungen.
ios-chat-list-settings-add-first-user = Ersten Nutzer hinzufügen
ios-chat-list-settings-disable-user = Nutzer-Hervorhebung deaktivieren
ios-chat-list-settings-enable-user = Nutzer-Hervorhebung aktivieren
ios-chat-list-settings-delete-user = Nutzer-Hervorhebung löschen
ios-chat-list-settings-add-another-user = Weiteren Nutzer hinzufügen
ios-chat-list-settings-hide-reference = Übersicht ausblenden
ios-chat-list-settings-show-reference = Übersicht anzeigen
ios-chat-list-settings-commands-intro = Lege eigene Befehle fest. Ein Auslöser „lurk“ mit dem Text „Ich lurke, bin gleich zurück“ bedeutet: Wer /lurk tippt, sendet stattdessen diesen Text.
ios-chat-list-settings-no-commands = Noch keine eigenen Befehle.
ios-chat-list-settings-add-first-command = Ersten Befehl hinzufügen
ios-chat-list-settings-add-another-command = Weiteren Befehl hinzufügen
ios-chat-list-settings-disable-command = Befehl deaktivieren
ios-chat-list-settings-enable-command = Befehl aktivieren
ios-chat-list-settings-delete-command = Befehl löschen
ios-chat-list-settings-trigger = Auslöser
ios-chat-list-settings-message-it-sends = Gesendete Nachricht
ios-chat-list-settings-expansion-placeholder = Was dieser Befehl in den Chat sendet. Unterstützt { $one }, { $two }, { $all }, { $user }, { $channel }.
ios-chat-list-settings-description-optional = Beschreibung (optional)
ios-chat-list-settings-description-placeholder = Wird in der Auswahl neben dem Befehl angezeigt
ios-chat-list-settings-require-slash = Führenden / verlangen
ios-chat-list-settings-match-suffix = Auch am Nachrichtenende erkennen
ios-chat-list-settings-duplicate-command = Ein anderer Befehl verwendet bereits „/{ $trigger }“. Nur der erste wird ausgelöst.
ios-chat-list-settings-ref-words-title = Wörter aus der Eingabe
ios-chat-list-settings-ref-words-numbered = Alles, was nach deinem Befehl getippt wird, wird nummeriert. Wenn du einen Befehl „so“ anlegst und jemand /so jane ist toll tippt, dann ist { $one } jane, { $two } ist und { $three } toll.
ios-chat-list-settings-ref-words-onward = Für alles ab einem bestimmten Wort nimmst du { $twoPlus } (ergibt ist toll) oder { $all } (ergibt jane ist toll, wie { $onePlus }).
ios-chat-list-settings-ref-auto-title = Automatisch eingefügte Infos
ios-chat-list-settings-ref-auto-intro = Diese werden automatisch ersetzt. Du musst nichts tippen.
ios-chat-list-settings-ref-user = { $token }  dein Anzeigename
ios-chat-list-settings-ref-user-id = { $token }  deine numerische Twitch-ID
ios-chat-list-settings-ref-channel = { $token }  der Kanal, den du gerade schaust
ios-chat-list-settings-ref-channel-id = { $token }  die numerische Twitch-ID dieses Kanals
ios-chat-list-settings-ref-stream-title = { $token }  der Titel des Streamers
ios-chat-list-settings-ref-stream-game = { $token }  die Kategorie des Streamers
ios-chat-list-settings-ref-stream-uptime = { $token }  wie lange er schon live ist, z. B. 2h 14m
ios-chat-list-settings-ref-stream-offline = Die Stream-Werte bleiben leer, wenn der Kanal offline ist.
ios-chat-list-settings-ref-literal-title = Ein echtes { $open } oder { $close } senden
ios-chat-list-settings-ref-literal-body = Verdopple sie. { $openTwice } sendet ein einzelnes { $open }, und { $closeTwice } sendet ein einzelnes { $close }.
ios-chat-list-settings-ref-examples-title = Beispiele
ios-chat-list-settings-ref-example-so = Auslöser so mit dem Text Shoutout an @{ $one }, schaut vorbei auf twitch.tv/{ $one }. Wer /so jane tippt, sendet Shoutout an @jane, schaut vorbei auf twitch.tv/jane.
ios-chat-list-settings-ref-example-title = Auslöser title mit dem Text { $title } (spielt { $game }, seit { $uptime } live). Wer /title tippt, sendet den aktuellen Titel, das Spiel und die Laufzeit. Nach dem Auslöser sind keine Wörter nötig.
ios-chat-list-settings-ref-example-day = Auslöser day mit dem Text Habt einen { $onePlus } Tag!. Wer /day richtig tollen tippt, sendet Habt einen richtig tollen Tag!
ios-chat-list-settings-ref-checkboxes-title = Die zwei Kontrollkästchen bei jedem Befehl
ios-chat-list-settings-ref-checkbox-slash = „Führenden / verlangen“ ist standardmäßig an. Schalte es aus, damit der Auslöser auch in normalen Nachrichten ohne Schrägstrich funktioniert. Mit Auslöser lurk und ausgeschaltet sendet schon das bloße Tippen von lurk deine Nachricht.
ios-chat-list-settings-ref-checkbox-suffix = „Auch am Nachrichtenende erkennen“ löst den Befehl zusätzlich aus, wenn der Auslöser das letzte Wort einer Nachricht ist. Praktisch für Catchphrase-Kürzel am Ende dessen, was du schreibst.
ios-chat-list-settings-no-overrides = Noch keine Anpassungen. Tippe im Chat auf einen Nutzernamen, um die Profilkarte zu öffnen, und lege dort einen Spitznamen fest.
ios-chat-list-settings-no-nickname = (kein Spitzname)
ios-chat-list-settings-clear-override = Anpassung für { $name } entfernen
ios-chat-profiles-settings-base-settings = Basis-Chateinstellungen
ios-chat-profiles-settings-edit-overrides = Abweichungen bearbeiten
ios-chat-profiles-settings-options-for = Optionen für { $name }
ios-chat-profiles-settings-custom-profile = Eigenes Profil
ios-chat-profiles-settings-copy-name = { $name } Kopie
ios-chat-profiles-settings-profile-name = Profilname
ios-chat-profiles-settings-accent = Akzent
ios-chat-profiles-settings-color-named = Farbe { $color }
ios-chat-profiles-settings-platform-badges = Plattform-Abzeichen
ios-chat-profiles-settings-animate-emotes = Emotes animieren
ios-chat-profiles-settings-hover = Beim Darüberfahren
ios-chat-profiles-settings-highlight-style = Hervorhebungsstil
ios-chat-profiles-settings-appearance-overrides = Abweichungen beim Aussehen
ios-chat-profiles-settings-behavior-overrides = Abweichungen beim Verhalten
ios-chat-profiles-settings-mod-notices = Mod-Hinweise
ios-chat-profiles-settings-override-hidden-events = Ausgeblendete Ereignisse überschreiben
ios-chat-profiles-settings-chat-events = Chat-Ereignisse
ios-chat-profiles-settings-events-hide-hint = Schalte Ereignistypen aus, um sie bei aktivem Profil auszublenden.
ios-chat-profiles-settings-events-inherit-hint = Übernimmt deine ausgeblendeten Chat-Ereignisse aus den Basiseinstellungen.
ios-chat-profiles-settings-global-bots = „Bots ausblenden“ ist unter „Ausgeblendete Nachrichten“ gerade für alle Chats aktiv, daher werden Bots schon vor den Chat-Profilen herausgefiltert.
ios-chat-profiles-settings-global-commands = „Befehle ausblenden“ ist unter „Ausgeblendete Nachrichten“ gerade für alle Chats aktiv, daher werden Befehle schon vor den Chat-Profilen herausgefiltert.
ios-chat-profiles-settings-inherit-none = Übernehmen (keine)
ios-chat-profiles-settings-view-filters = Ansichtsfilter
ios-chat-profiles-settings-filters-footer = Profilfilter blenden Nachrichten nur in deiner Ansicht aus. Beim Zurückwechseln zu „Standard“ erscheinen sie wieder.
ios-chat-profiles-settings-reset-builtin = Integrierte Standards zurücksetzen
ios-chat-profiles-summary-text-px = { $px }px Text
ios-chat-profiles-summary-spacing-px = { $px }px Abstand
ios-chat-profiles-summary-no-timestamps = Keine Zeitstempel
ios-chat-profiles-summary-hide-badges = Abzeichen ausblenden
ios-chat-profiles-summary-show-badges = Abzeichen anzeigen
ios-chat-profiles-summary-label-repeats = Wiederholungen kennzeichnen
ios-chat-profiles-summary-no-repeat-collapse = Keine Wiederholungsbündelung
ios-chat-profiles-summary-hide-deleted = Gelöschte ausblenden
ios-chat-profiles-summary-strikethrough-deleted = Gelöschte durchstreichen
ios-chat-profiles-summary-deleted-style = Gelöscht: { $style }
ios-chat-profiles-summary-still-emotes = Statische Emotes
ios-chat-profiles-summary-hover-emotes = Emotes bei Hover
ios-chat-profiles-summary-no-hype-train = Kein Hype Train
ios-chat-profiles-summary-mod-notices = Mod-Hinweise
ios-chat-profiles-summary-hide-mod-notices = Mod-Hinweise ausblenden
ios-chat-profiles-summary-mod-buttons = Mod-Schaltflächen
ios-chat-profiles-summary-mute-pings = Töne stummschalten
ios-chat-profiles-summary-highlights-style = Hervorhebungen: { $style }
ios-chat-profiles-summary-filter = Filter: { $preset }
ios-chat-profiles-summary-matches-base = Entspricht den Basiseinstellungen
ios-chat-profiles-builtin-watching = Zuschauen
ios-chat-profiles-builtin-streaming = Streamen
ios-chat-profiles-builtin-modding = Moderieren
ios-chat-profiles-builtin-fast = Schneller Chat

# iPhone Settings: Ad-free, Notifications, Cache, Support, Moderation, Changed and Backup
settings-desc-routes-the-playlist-through-a-1c74 = Leitet die Playlist über ein öffentliches Relay und entfernt Werbesegmente, bevor der Player sie sieht.
settings-row-streamers-message = Streamer-Nachricht
settings-row-which-channels = Welche Kanäle
settings-desc-streamnooks-server-watches-chat-in-7e16 = Der StreamNook-Server beobachtet den Chat in Kanälen, denen du folgst, nach deinem Namen und Antworten und behält Treffer 7 Tage lang.
settings-desc-keeps-emotes-and-badges-on-ac69 = Behält Emotes und Abzeichen auf diesem iPhone, damit Kanäle fast sofort laden.
settings-section-emote-prefetch = Emotes vorladen
ios-settings-kit-shown = Eingeblendet
ios-lock-screen-check-lock-screen-title = Alerts überspringen den Sperrbildschirm
ios-lock-screen-check-lock-screen-body = Der Sperrbildschirm ist für StreamNook ausgeschaltet, deshalb erscheinen Live-Alerts nie, solange dein iPhone gesperrt ist. Aktiviere den Sperrbildschirm unter Mitteilungen.
ios-lock-screen-check-summary-on-title = StreamNook ist in deiner geplanten Zusammenfassung
ios-lock-screen-check-summary-on-body = Live-Alerts kommen weiterhin sofort an. Andere Alerts können bis zur nächsten Zusammenfassung warten.
ios-lock-screen-check-summary-held-title = Alerts warten auf deine Zusammenfassung
ios-lock-screen-check-summary-held-body = StreamNook ist in der geplanten Zusammenfassung, deshalb kann ein Live-Alert erst lange nach dem Streamstart ankommen. Wähle „Sofortige Zustellung“, um sie in Echtzeit zu bekommen.
ios-lock-screen-check-time-sensitive-title = Fokus hält Live-Alerts zurück
ios-lock-screen-check-time-sensitive-body = „Zeitkritische Mitteilungen“ ist für StreamNook ausgeschaltet, deshalb halten Schlafen, Nicht stören und andere Fokus-Modi Live-Alerts zurück. Schalte es ein, damit sie durchkommen.
ios-lock-screen-check-previews-unlock-title = Alerts verbergen, wer live ist, bis du entsperrst
ios-lock-screen-check-previews-unlock-body = „Vorschauen zeigen“ steht auf „Wenn entsperrt“, deshalb zeigt ein gesperrtes iPhone einen Live-Alert als „{ $preview }“. Alerts kommen trotzdem an. Stelle „Vorschauen zeigen“ auf „Immer“, um sie auf dem Sperrbildschirm zu lesen.
ios-lock-screen-check-previews-never-title = Alerts zeigen nie, wer live ist
ios-lock-screen-check-previews-never-body = „Vorschauen zeigen“ steht auf „Nie“, deshalb lautet ein Live-Alert immer „{ $preview }“. Alerts kommen trotzdem an. Stelle „Vorschauen zeigen“ auf „Immer“, um sie auf dem Sperrbildschirm zu lesen.
ios-lock-screen-check-banners-title = Keine Banner, solange du dein iPhone benutzt
ios-lock-screen-check-banners-body = Banner sind für StreamNook ausgeschaltet, deshalb landen Alerts direkt in der Mitteilungszentrale, solange dein iPhone entsperrt ist.
ios-lock-screen-check-hidden-live = Ein Kanal, dem du folgst, ist live
ios-lock-screen-check-hidden-mentions = Jemand hat dich erwähnt oder dir geantwortet
ios-lock-screen-check-hidden-whispers = Jemand hat dir geflüstert
ios-live-alert-text-intro-all = Alerts für jeden Kanal, dem du folgst. Schalte alle aus, von denen du nichts hören möchtest.
ios-live-alert-text-everything = Alles, dem du folgst
ios-live-alert-text-everything-except = Alles, dem du folgst, außer { $count }
ios-live-alert-text-muted-count =
    { $count ->
        [one] { $count } Kanal stummgeschaltet
       *[other] { $count } Kanäle stummgeschaltet
    }
ios-live-alert-text-intro-except = Alerts für jeden Kanal, dem du folgst, außer { $count }.
ios-live-alert-text-intro-muted =
    { $count ->
        [one] { $count } Kanal ist stummgeschaltet.
       *[other] { $count } Kanäle sind stummgeschaltet.
    }
ios-live-alert-text-copy-muted =
    { $count ->
        [one] { $count } Kanal stummgeschaltet, dessen Twitch-Glocke aus ist.
       *[other] { $count } Kanäle stummgeschaltet, deren Twitch-Glocke aus ist.
    }
ios-live-alert-text-copy-muted-truncated =
    { $count ->
        [one] { $count } Kanal stummgeschaltet, dessen Twitch-Glocke aus ist. Nur deine ersten 2.000 Follows wurden geprüft.
       *[other] { $count } Kanäle stummgeschaltet, deren Twitch-Glocke aus ist. Nur deine ersten 2.000 Follows wurden geprüft.
    }
ios-live-alert-text-copy-nothing = Nichts Neues zu übernehmen. Jeder Kanal, dessen Twitch-Glocke aus ist, ist schon stummgeschaltet.
ios-live-alert-text-copy-nothing-truncated = Nichts Neues zu übernehmen. Jeder Kanal, dessen Twitch-Glocke aus ist, ist schon stummgeschaltet. Nur deine ersten 2.000 Follows wurden geprüft.
ios-live-alert-text-error-signed-out = Melde dich bei Twitch an, um deine Glocken zu übernehmen.
ios-live-alert-text-error-wrong-account = Twitch ist hier mit einem anderen Konto angemeldet. Wechsle zurück, um deine Glocken zu übernehmen.
ios-live-alert-text-error-busy = Deine Glocken werden bereits übernommen.
ios-live-alert-text-error-stale = Diese Übernahme lässt sich nicht mehr rückgängig machen.
ios-live-alert-text-error-save-failed = Das konnte nicht gespeichert werden. Versuche es erneut.
ios-live-alert-text-error-twitch = Twitch hat nicht geantwortet. Versuche es gleich noch einmal.
ios-live-alert-text-undo-done =
    { $count ->
        [one] Alerts sind für { $count } Kanal wieder an.
       *[other] Alerts sind für { $count } Kanäle wieder an.
    }
ios-live-alert-text-undo-nothing = Nichts mehr rückgängig zu machen.
ios-service-panels-ad-free-note-latency = Geringe Latenz bleibt aus, solange das aktiv ist. Beide wollen die Playlist bauen, die der Player liest, und nur eines von beiden kann das.
ios-service-panels-relays-hide = Relay-Liste ausblenden
ios-service-panels-relays-show = Relay-Liste einblenden
ios-service-panels-relays-empty-note = Lass das Feld leer, um die mitgelieferte Liste zu nutzen. Sie wird bei jedem Stream im Wettlauf getestet, und das schnellste Relay gewinnt. Gib nur dann eigene Adressen ein, eine pro Zeile, wenn du ein bestimmtes Relay betreibst oder ihm vertraust.
ios-service-panels-relays-own-note = Deine eigene Liste wird allein verwendet. Antwortet keines der Relays, läuft der Stream direkt von Twitch mit Werbung, statt auf die mitgelieferten Relays zurückzufallen.
ios-service-panels-ad-free-direct = Direkt
ios-service-panels-ad-free-direct-detail = Kein Relay hat geantwortet, daher ist das der Stream, den Twitch dir direkt liefert. Werbung kann erscheinen.
ios-service-panels-ad-free-turbo = Turbo
ios-service-panels-ad-free-turbo-detail = Dein Turbo-Abo liefert diesen Stream bereits ohne Werbung, daher wird kein Relay genutzt.
ios-service-panels-ad-free-subscribed = Abonniert
ios-service-panels-ad-free-subscribed-detail = Dein Abo bei diesem Kanal liefert ihn bereits ohne Werbung, daher wird kein Relay genutzt.
ios-service-panels-ad-free-relay = Relay
ios-service-panels-ad-free-relay-region = Relay ({ $region })
ios-service-panels-ad-free-relay-detail = Die Playlist kommt über ein öffentliches Relay, Werbesegmente werden entfernt.
ios-service-panels-ad-free-served = Dieser Stream wird ohne Werbung ausgeliefert.
ios-service-panels-ad-free-not-playing = Keine Wiedergabe
ios-service-panels-ad-free-start-stream = Starte einen Stream, um zu sehen, wie er ausgeliefert wird.
ios-service-panels-notifications-off = Push- und Alert-Benachrichtigungen sind aus.
ios-service-panels-test-notification = Testbenachrichtigung senden
ios-service-panels-system-notifications-body = StreamNook kann Benachrichtigungen an dieses iPhone senden.
ios-service-panels-sounds-banners = Töne und Banner in den iPhone-Einstellungen
ios-service-panels-open-iphone-settings = iPhone-Einstellungen öffnen
ios-service-panels-not-allowed-title = Benachrichtigungen sind noch nicht erlaubt
ios-service-panels-not-allowed-ask = Erlaube Benachrichtigungen, damit dich die Alerts unten erreichen.
ios-service-panels-not-allowed-denied = Dein iPhone fragt nicht noch einmal, also schalte die Mitteilungen für StreamNook in den Einstellungen ein.
ios-service-panels-allow-notifications = Benachrichtigungen erlauben
ios-service-panels-notifications-working = Benachrichtigungen funktionieren.
ios-service-panels-alerts-turn-off = Alerts für { $name } ausschalten
ios-service-panels-alerts-turn-on = Alerts für { $name } einschalten
ios-service-panels-channels-truncated = Es werden die ersten 2000 Kanäle angezeigt, denen du folgst. Die Suche umfasst nur diese.
ios-service-panels-currently-cached = Aktuell im Cache: { $info }
ios-service-panels-cache-count-emotes =
    { $count ->
        [one] { $count } Emote
       *[other] { $count } Emotes
    }
ios-service-panels-cache-count-badges =
    { $count ->
        [one] { $count } Abzeichen
       *[other] { $count } Abzeichen
    }
ios-service-panels-cache-count-third-party-badges =
    { $count ->
        [one] { $count } Drittanbieter-Abzeichen
       *[other] { $count } Drittanbieter-Abzeichen
    }
ios-service-panels-cache-count-cosmetics =
    { $count ->
        [one] { $count } Kosmetikelement
       *[other] { $count } Kosmetikelemente
    }
ios-service-panels-community = Community
ios-service-panels-read-it = Lesen
ios-service-panels-join-community = Tritt der Community bei
ios-service-panels-join-community-detail = Hol dir Hilfe, wünsche dir Funktionen, erfahre von Updates und tausche dich mit anderen StreamNook-Nutzern aus.
ios-service-panels-online = { $count } online
ios-service-panels-members = { $count } Mitglieder
ios-service-panels-join-discord = Dem Discord beitreten
ios-service-panels-nothing-logged = Es wurde noch nichts protokolliert.
ios-service-panels-logs-failed = Die Logs konnten nicht abgerufen werden. Versuche es erneut.
ios-service-panels-streamnook-for = StreamNook für { $platform }
ios-service-panels-opens-downloads = Öffnet streamnook.app/downloads
ios-moderation-settings-custom-length-title = Eigene Dauer
ios-moderation-settings-step-on = { $title }, an
ios-moderation-settings-step-off = { $title }, aus
ios-moderation-settings-timeout-length-value = Timeout-Dauer { $n }: { $length }
ios-moderation-settings-label-placeholder = Beschriftung, z. B. Spoiler
ios-moderation-settings-reason-warn = Grund (wird jedes Mal gefragt, wenn leer)
ios-moderation-settings-reason-optional = Grund (optional)
ios-settings-directory-changed-intro = Alles, was du anders eingestellt hast als bei einer frischen Installation. Der Pfeil setzt eine Einstellung zurück; tippe auf eine Zeile, um ihre Seite zu öffnen.
ios-settings-directory-changed-failed = Deine geänderten Einstellungen konnten nicht geladen werden.
ios-settings-directory-all-default = Alle Einstellungen stehen auf Standard.
ios-settings-directory-reset-row = { $title } auf Standard zurücksetzen
ios-settings-directory-first-copy = Die erste Kopie wird gespeichert, sobald sich das nächste Mal eine Einstellung ändert.
ios-settings-directory-restored = Wiederhergestellt. Deine Einstellungen entsprechen jetzt diesem Tag.
ios-settings-directory-replace-current = Aktuelle ersetzen
ios-settings-directory-export-settings = Einstellungen exportieren
ios-settings-directory-import-file = Datei importieren
ios-settings-directory-yesterday = Gestern
ios-settings-directory-export-failed = Deine Einstellungen konnten nicht exportiert werden: { $error }
ios-settings-directory-imported = { $name } importiert.

# iPhone Settings: player, theme, chat translation
settings-desc-when-the-channel-you-are-da3d = Geht der geschaute Kanal offline, sucht StreamNook einen neuen Live-Stream aus und startet ihn für dich.
settings-desc-destination-same-category-picks-the-6653 = Ziel: „Gleiche Kategorie“ wählt den meistgeschauten Live-Stream im selben Spiel bzw. derselben Kategorie; „Gefolgte Streams“ wählt einen deiner gefolgten Live-Kanäle. „Hinweis“ zeigt bei jedem Wechsel ein Popup mit dem neuen Kanal.
settings-desc-when-the-streamer-raids-another-90f7 = Wenn der Streamer einen anderen Kanal raidet, wechselt StreamNook automatisch mit (Anmeldung erforderlich).
settings-desc-when-the-stream-you-are-5cee = Wenn der geschaute Stream endet, bleibst du im Chat des Kanals, statt wegzuschalten.
settings-desc-how-streamnook-fetches-the-stream-f453 = Wie StreamNook den Stream von Twitch abruft und wie geduldig es bei langsam startenden Kanälen bleibt.
settings-desc-how-long-streamnook-keeps-trying-35ef = Wie lange StreamNook versucht, einen Stream zu öffnen, bevor es aufgibt; hilfreich, wenn ein Kanal gerade erst live gegangen ist.
settings-desc-how-long-to-wait-between-a7d4 = Wie lange zwischen den Versuchen gewartet wird, solange ein Stream noch nicht läuft (0 bedeutet nur ein Versuch).
settings-desc-a-stream-starts-playing-as-dbe9 = Ein Stream startet sofort beim Öffnen, ohne dass du auf Play drücken musst.
settings-desc-where-a-paused-live-stream-e6d0 = Wo ein pausierter Live-Stream wieder einsetzt. „Wo pausiert“ macht genau dort weiter; „Direkt zu Live“ springt ans aktuelle Live-Ende.
settings-desc-where-you-paused-a-stream-66e5 = „Wo pausiert“: Nach etwa 30 Sekunden Pause ist der Stream weitergezogen und springt dennoch zu live. „Direkt zu Live“: Selbst eine kurze Pause kehrt live zurück, knapp hinter dem Moment des Pausierens. VODs setzen immer genau dort fort, wo du pausiert hast.
settings-desc-leaving-the-app-while-a-0920 = Verlässt du die App während eines Streams, schwebt das Video in einem kleinen Fenster weiter.
settings-desc-off-the-stream-goes-straight-2f22 = Ausgeschaltet wechselt der Stream direkt zur Hintergrundwiedergabe oder pausiert, falls auch diese aus ist.
settings-desc-on-its-side-the-stream-efd6 = Im Querformat füllt der Stream lange Displays aus, indem oben und unten leicht beschnitten wird. Auch per Pinch-Geste am Video umschaltbar.
settings-desc-on-its-side-swipe-up-731e = Im Querformat links am Video hoch- oder runterwischen für Helligkeit, rechts für Lautstärke. Ausgeschaltet ändert ein Wischen nichts davon.
settings-desc-every-stream-opens-silent-until-5f24 = Jeder Stream startet stummgeschaltet, bis du den Ton aktivierst.
settings-desc-the-volume-every-stream-opens-b555 = Die Lautstärke, mit der jeder Stream startet, bevor du sie änderst.
settings-desc-rides-as-close-to-live-96ab = Läuft auf unterstützten Kanälen so nah an live wie die Twitch-Website. Standardmäßig aktiv.
settings-desc-off-falls-back-to-the-e9cf = Ausgeschaltet wird der breitere Standard-Puffer genutzt. Wenn ein Stream ruckelt oder nicht startet, schalte dies zuerst aus.
settings-desc-follows-your-device-language-until-b996 = Folgt deiner Systemsprache, bis du eine wählst.
settings-desc-leave-the-app-or-lock-3d96 = Verlässt du die App oder sperrst das Smartphone, läuft der Ton weiter, mit Steuerung auf dem Sperrbildschirm.
settings-desc-leaving-the-app-floats-the-655f = Beim Verlassen der App schwebt das Video als Bild-in-Bild weiter. Schließt du das Fenster oder sperrst das Smartphone, läuft der Ton weiter, mit Steuerung auf dem Sperrbildschirm.
settings-desc-leaving-the-app-floats-the-f592 = Beim Verlassen der App schwebt das Video als Bild-in-Bild weiter. Schließt du das Fenster, endet der Stream; sperrst du das Smartphone, wird er pausiert.
settings-desc-every-stream-opens-at-this-ae2b = Jeder Stream startet in dieser Qualität, und du kannst sie jederzeit in den Player-Steuerungen ändern.
settings-desc-how-close-to-live-the-80b7 = Wie nah am Live-Geschehen der Player läuft.
settings-desc-reopen-the-stream-to-apply-71c7 = Öffne den Stream erneut, um eine Änderung zu übernehmen. „Auto“ läuft bei Kanälen, die die Low-Latency-Engine bedient, 1,5 s hinter Live, bei anderen Low-Latency-Übertragungen 3,0 s und bei normaler Latenz 5,0 s. Mit einem eigenen Wert überschreibst du alle drei; die kleinsten Abstände brauchen eine stabile Verbindung, damit alles flüssig bleibt.
settings-row-destination = Ziel
settings-row-notice = Hinweis
settings-row-device-sync = Gerätesync
settings-section-streaming = Streaming
settings-opt-auto-source = Auto (Quelle)
ios-player-panel-intro = Die meisten Player-Steuerungen (Lautstärke, Qualität, Wiedergabegeschwindigkeit) findest du direkt im Videoplayer. Diese Einstellungen steuern das erweiterte Streaming-Verhalten.
ios-player-panel-quality-label = Standard-Streamqualität
ios-player-panel-latency = Latenz
ios-player-panel-languages-device-note = Es wird deine Systemsprache angezeigt. Wähle Sprachen, um eigene festzulegen.
ios-player-panel-languages-none-note = Wähle keine aus, um zur Systemsprache zurückzukehren.
settings-section-chat-translation = Chat-Übersetzung
settings-desc-read-chat-in-your-language-053e = Lies den Chat in deiner Sprache. Emotes, Erwähnungen und Links bleiben unverändert.
settings-row-translate-into = Übersetzen in
settings-row-translate-every-chat = Jeden Chat übersetzen
settings-desc-off-until-you-want-it-f8c1 = Aus, bis du es brauchst. Um nur einen Chat zu übersetzen, nutze „Diesen Chat übersetzen“ im Menü dieses Chats.
settings-row-translate-from = Übersetzen aus
settings-opt-every-language = Alle Sprachen
settings-opt-only-some = Nur einige
settings-opt-all-except = Alle außer
settings-row-show-translate-on-messages = „Übersetzen“ an Nachrichten anzeigen
settings-desc-adds-translate-to-each-message-5b65 = Fügt jeder Nachricht „Übersetzen“ hinzu, für Momente, in denen du nur eine brauchst.
settings-row-languages-on-this-device = Sprachen auf diesem Gerät
settings-desc-everything-is-translated-on-this-2a5f = Alles wird auf diesem Gerät übersetzt und nirgendwohin gesendet. Eine Sprache wird beim ersten Bedarf heruntergeladen, oder du fügst sie hier vorab hinzu.
ios-chat-translation-settings-target-detail = Die Sprache, in der du den Chat liest.
ios-chat-translation-settings-target-detail-device = Die Sprache, in der du den Chat liest. Auf diesem Gerät ist das { $language }.
ios-chat-translation-settings-from-every = Chats, die du übersetzt, ändern jede Nachricht, die nicht in deiner Sprache ist.
ios-chat-translation-settings-from-only = Chats, die du übersetzt, ändern nur Nachrichten in den Sprachen, die du hier hinzufügst.
ios-chat-translation-settings-from-except = Für Sprachen, die du bereits liest. Chats, die du übersetzt, lassen sie unverändert.
ios-chat-translation-settings-chats-turned-on = Chats, die du eingeschaltet hast
ios-chat-translation-settings-stop-translating = Übersetzung von { $name } beenden
ios-chat-translation-settings-take-out = { $name } entfernen
ios-chat-translation-settings-add-language = Sprache hinzufügen
ios-chat-translation-settings-couldnt-get = { $name } konnte nicht geladen werden.
ios-chat-translation-settings-couldnt-stop-chat = Die Übersetzung dieses Chats konnte nicht beendet werden.
ios-chat-translation-settings-downloading = Wird heruntergeladen: { $percent }%
ios-chat-translation-settings-download-again = { $name } erneut herunterladen
ios-chat-translation-settings-stop-downloading = Download von { $name } stoppen
ios-chat-translation-settings-remove = { $name } entfernen
ios-chat-translation-settings-couldnt-stop = { $name } konnte nicht gestoppt werden.
ios-chat-translation-settings-couldnt-remove = { $name } konnte nicht entfernt werden.
ios-chat-translation-settings-search-languages = Sprachen suchen
ios-chat-translation-settings-loading-languages = Sprachen werden geladen
ios-chat-translation-settings-no-match = Keine Sprache passt dazu.
ios-chat-translation-translating = Wird übersetzt
ios-chat-translation-already-in = Bereits in { $language }
ios-chat-translation-showing-original = Original wird angezeigt
ios-chat-translation-translated-from = Übersetzt aus { $language }
ios-chat-translation-blended-chat = Gemischter Chat
ios-chat-translation-your-language = deiner Sprache
ios-chat-translation-language-auto = Wie dieses Gerät
ios-chat-translation-language-en = Englisch
ios-chat-translation-language-es = Spanisch
ios-chat-translation-language-fr = Französisch
ios-chat-translation-language-de = Deutsch
ios-chat-translation-language-pt = Portugiesisch
ios-chat-translation-language-it = Italienisch
ios-chat-translation-language-ja = Japanisch
ios-chat-translation-language-ko = Koreanisch
ios-chat-translation-language-zh-cn = Chinesisch (vereinfacht)
ios-chat-translation-language-zh-tw = Chinesisch (traditionell)
ios-chat-translation-language-ru = Russisch
ios-chat-translation-language-ar = Arabisch
ios-chat-translation-language-hi = Hindi
ios-chat-translation-language-tr = Türkisch
ios-chat-translation-language-pl = Polnisch
ios-chat-translation-language-nl = Niederländisch
ios-chat-translation-language-sv = Schwedisch
ios-chat-translation-language-th = Thailändisch
ios-chat-translation-language-vi = Vietnamesisch
ios-chat-translation-language-id = Indonesisch
ios-chat-translation-language-uk = Ukrainisch
ios-translation-languages-getting = { $name } wird geladen: { $percent }%
ios-translation-languages-size = { $megabytes } MB
ios-translation-languages-this-language = diese Sprache
ios-translation-languages-unknown-short = Sprache nicht erkennbar
ios-translation-languages-unknown-full = Diese Nachricht ist zu kurz, um die Sprache zu erkennen.
ios-translation-languages-unsupported-short = Noch kein { $language }
ios-translation-languages-unsupported-full = StreamNook kann { $language } noch nicht übersetzen.
ios-translation-languages-couldnt-get = { $language } konnte nicht geladen werden
ios-translation-languages-offline-full = { $language } konnte nicht heruntergeladen werden. Prüfe deine Verbindung und versuche es erneut.
ios-translation-languages-disk-full-short = Kein Speicherplatz mehr
ios-translation-languages-disk-full-full = Auf diesem Gerät ist nicht genug Platz für { $language }. Gib Speicherplatz frei und versuche es erneut.
ios-translation-languages-disk-refused-short = { $language } konnte nicht gespeichert werden
ios-translation-languages-disk-refused-full = { $language } konnte nicht auf diesem Gerät gespeichert werden. Versuche es erneut.
ios-translation-languages-bad-file-full = { $language } wurde nicht korrekt heruntergeladen. Versuche es erneut.
ios-translation-languages-engine-short = Übersetzung fehlgeschlagen
ios-translation-languages-engine-full = Diese Nachricht konnte nicht übersetzt werden. Versuche es erneut.
ios-theme-panel-custom-created = Eigenes Theme erstellt am { $date }
ios-theme-panel-font-serif = Serif
ios-theme-panel-font-placeholder = z. B. Poppins
ios-theme-panel-font-name-label = Name der eigenen Schrift
ios-theme-panel-font-help = Jede kostenlose Schrift von fonts.google.com funktioniert, gib einfach ihren genauen Namen ein. Nach dem ersten Mal bleibt sie auf diesem Smartphone gespeichert.
ios-theme-panel-font-loading = { $family } wird geladen …
ios-theme-panel-font-not-found = Keine Google-Schrift namens { $family }
ios-theme-panel-font-unreachable = Google Fonts ist nicht erreichbar. Versuche es erneut, wenn du online bist.
ios-theme-panel-custom-color = Eigene Farbe

# iPhone chat sheets: manage channel, chat menu, moderation, closet and badges
ios-manage-channel-read-failed = Der Kanal konnte nicht gelesen werden. Zum Erneuern nach unten ziehen.
ios-manage-channel-action-failed = Das hat nicht geklappt
ios-manage-channel-shield-turn-on = Schutzmodus einschalten
ios-manage-channel-shield-message = Der Schutzmodus von Twitch kann den Chat leeren und die Chat-Modi verschärfen.
ios-manage-channel-stream = Stream
ios-manage-channel-poll-end = Beenden
ios-manage-channel-prediction-locked = Vorhersage gesperrt
ios-manage-channel-prediction-lock = Sperren
ios-manage-channel-outcome-won = { $title } gewinnt
ios-manage-channel-prediction-refund = Erstatten
ios-manage-channel-title-placeholder = Was streamst du?
ios-manage-channel-title = Titel
ios-manage-channel-pick-category = Kategorie wählen
ios-manage-channel-remove-tag = { $tag } entfernen
ios-manage-channel-add-tag = Tag hinzufügen
ios-manage-channel-your-title = Dein Titel
ios-manage-channel-what-viewers-see = Das sehen Zuschauer
ios-manage-channel-stream-info = Stream-Infos
ios-manage-channel-search-categories = Kategorien suchen
ios-manage-channel-prediction-placeholder = Gewinnen wir diese Runde?
ios-manage-channel-poll-placeholder = Was spielen wir als Nächstes?
ios-manage-channel-question = Frage
ios-manage-channel-option = Option { $number }
ios-manage-channel-add-outcome = Ergebnis hinzufügen
ios-manage-channel-add-choice = Auswahl hinzufügen
ios-manage-channel-outcomes = Ergebnisse
ios-manage-channel-choices = Auswahlmöglichkeiten
ios-manage-channel-open-for = Offen für
ios-manage-channel-runs-for = Läuft für
ios-manage-channel-extra-votes = Zusätzliche Stimmen mit Kanalpunkten
ios-manage-channel-use-recent = Eine frühere nehmen
ios-manage-channel-start-prediction = Vorhersage starten
ios-manage-channel-start-poll = Umfrage starten
ios-manage-channel-start = Starten
ios-manage-channel-raiding = Raid auf { $name }
ios-manage-channel-cancel-raid = Raid abbrechen
ios-manage-channel-raid-now = Jetzt raiden
ios-manage-channel-search-channel = Kanal suchen
ios-manage-channel-raid-channel = Kanal raiden
ios-manage-channel-snooze-ad = Nächste Werbung verschieben
ios-manage-channel-ad-break = Werbepause
ios-manage-channel-run = Starten
ios-manage-channel-complete = Erledigt
ios-manage-channel-reject = Ablehnen
ios-manage-channel-reward-resume = Fortsetzen
ios-manage-channel-reward-pause = Pausieren
ios-manage-channel-swipe-hint = Nach links wischen zum Erledigen. Nach rechts wischen zum Ablehnen und Erstatten der Punkte.
ios-manage-channel-rewards-queue = Belohnungswarteschlange
ios-manage-channel-your-announcement = Deine Ankündigung
ios-chat-sheets-translate-global = In jedem Chat an
ios-chat-sheets-translate-global-hint = In den Einstellungen unter Chat-Übersetzung ausschalten
ios-chat-sheets-translate-stop-hint = Beendet das Übersetzen von { $name }
ios-chat-sheets-translate-start-hint = Übersetzt neue Nachrichten in { $name } nach { $language }
ios-chat-sheets-modes-header = Dieser Chat ist
ios-chat-sheets-unfollow-armed = Zum Entfolgen von { $name } erneut tippen
ios-chat-sheets-unfollow-hint = { $name } entfolgen
ios-chat-sheets-unfollow-armed-hint = Verlangt einen zweiten Druck zum Entfolgen von { $name }
ios-chat-sheets-follow-hint = { $name } folgen
ios-chat-sheets-live-alerts-off-hint = Schaltet Live-Benachrichtigungen für { $name } aus
ios-chat-sheets-live-alerts-on-hint = Schaltet Live-Benachrichtigungen für { $name } ein
ios-chat-sheets-unfavorite = Favorit entfernen
ios-chat-sheets-unfavorite-hint = Entfernt { $name } aus deinen Favoriten
ios-chat-sheets-favorite-hint = Fügt { $name } zu deinen Favoriten hinzu
ios-chat-sheets-chat-from-title = { $name } auf { $platform }
ios-chat-sheets-same-streamer = Derselbe Streamer? { $title }
ios-chat-sheets-second-chat = Zweiten Chat zeigen
ios-chat-sheets-filters-on = { $count } an
ios-chat-sheets-reload = Diesen Chat neu laden
ios-chat-sheets-chat-settings = Chat-Einstellungen
ios-chat-sheets-moderator-tools = Moderator-Werkzeuge
ios-chat-sheets-keep-chat = Diesen Chat behalten
ios-chat-sheets-swipe-hint-left = Wische bei einer Nachricht nach links, um sie zu löschen, einen Timeout zu geben oder zu bannen; lange drücken für mehr.
ios-chat-sheets-swipe-hint-right = Wische bei einer Nachricht nach rechts, um sie zu löschen, einen Timeout zu geben oder zu bannen; lange drücken für mehr.
ios-chat-sheets-subscribe-to = { $name } abonnieren
ios-chat-sheets-resubscribe-to = { $name } erneut abonnieren
ios-chat-sheets-unfollow-failed = Entfolgen hat nicht geklappt. Versuch es noch einmal.
ios-chat-sheets-follow-failed = Folgen hat nicht geklappt. Versuch es noch einmal.
ios-chat-sheets-search-commands = Befehle suchen
ios-chat-identity-no-looks = Noch keine gespeicherten Looks
ios-chat-identity-wear-look = Diesen Look tragen
ios-chat-identity-delete-look = Look löschen
ios-chat-identity-wearing-warning = Trägt { $name }, Warnung: { $warnings }
ios-chat-identity-wear-warning = { $name } tragen, Warnung: { $warnings }
ios-chat-identity-filter-placeholder = Abzeichen & Farbverläufe filtern
ios-chat-identity-filter-label = Abzeichen und Farbverläufe filtern
ios-chat-identity-clear-filter = Filter löschen
ios-chat-identity-drops-sign-in = Melde dich in den Einstellungen bei Drops an, um dein globales Twitch-Abzeichen zu wechseln.
ios-chat-identity-connect-seventv = Verbinde 7TV, um dein 7TV-Abzeichen und deinen Farbverlauf zu wechseln.
ios-chat-identity-subscription-required = Abo erforderlich
ios-chat-identity-name-color = Namensfarbe
ios-chat-identity-loading = Kosmetik wird geladen...
ios-moderation-sheet-allowed = Erlaubt
ios-moderation-sheet-denied = Abgelehnt
ios-moderation-sheet-approved = Genehmigt
ios-moderation-sheet-nothing-held = Im Moment wird nichts zurückgehalten.
ios-moderation-sheet-held-count = Von AutoMod zurückgehalten · { $count }
ios-moderation-sheet-no-requests = Im Moment bittet niemand um eine Entbannung.
ios-moderation-sheet-reply-placeholder = Antwort, die die Person sieht (optional)
ios-moderation-sheet-approve = Genehmigen
ios-moderation-sheet-requests-count = Entbannungsanfragen · { $count }
ios-moderation-sheet-no-actions = Seit du diesen Chat geöffnet hast, gab es keine Moderationsaktionen.
ios-moderation-sheet-recent-actions = Letzte Aktionen
ios-moderation-sheet-stop-nuke = Laufenden /nuke stoppen
ios-moderation-sheet-no-nuke = Kein /nuke aktiv
ios-moderation-sheet-chat-modes-shield = Chat-Modi und Schutzmodus
ios-moderation-sheet-room = Raum
ios-moderation-sheet-blocked = „{ $text }“ gesperrt
ios-moderation-sheet-unblocked = „{ $text }“ entsperrt
ios-mod-sheet-list-allowed-by = Erlaubt von { $name }
ios-mod-sheet-list-denied-by = Abgelehnt von { $name }
ios-mod-sheet-list-approved-by = Genehmigt von { $name }
ios-mod-sheet-list-unbanned-by = Entbannt von { $name }
ios-mod-sheet-list-answered = Beantwortet
ios-mod-sheet-list-now-banned-by = Jetzt von { $name } gebannt
ios-mod-sheet-list-now-timed-out-by = Jetzt von { $name } mit Timeout belegt
ios-mod-sheet-list-approved-unban-request = { $moderator } hat die Entbannungsanfrage von { $target } genehmigt
ios-mod-sheet-list-approved-unban-request-anon = { $moderator } hat die Entbannungsanfrage genehmigt
ios-mod-sheet-list-timeout-lifted-by = Timeout von { $name } aufgehoben
ios-mod-sheet-list-timeout-ended = Timeout beendet
ios-chat-mod-actions-message-copied = Nachricht kopiert
ios-chat-mod-actions-pin-failed = Die Nachricht konnte nicht angeheftet werden.

# iPhone Automations: action and P2 editors, reminders
ios-automation-action-editor-pick = Auswahl
ios-automation-action-editor-reply-in-thread = Im Thread antworten
ios-automation-action-editor-reply-in-thread-detail = Erscheint als Antwort auf ihre Nachricht.
ios-automation-action-editor-lines-hint = Bei jeder Ausführung wird eine ausgewählt.
ios-automation-action-editor-line-sample-reply = @{ $user } danke fürs Vorbeischauen!
ios-automation-action-editor-line-sample-send = Willkommen, ihr alle!
ios-automation-action-editor-line-n = Nachricht { $number }
ios-automation-action-editor-remove-line = Diese Zeile entfernen
ios-automation-action-editor-add-line = Weitere Zeile hinzufügen
ios-automation-action-editor-where = Wohin
ios-automation-action-editor-choose-chat = Chat auswählen
ios-automation-action-editor-target-here = Der Chat, in dem es passiert ist
ios-automation-action-editor-target-other = Ein anderer Chat
ios-automation-action-editor-title-sample = { $user } hat dich erwähnt
ios-automation-action-editor-in-the-app = In der App
ios-automation-action-editor-in-the-app-detail = Eine Karte in StreamNook, mit Ton.
ios-automation-action-editor-play = Abspielen
ios-automation-action-editor-say = Sagen
ios-automation-action-editor-say-hint = Wird auf diesem Gerät vorgelesen. Es wird nie im Chat gepostet.
ios-automation-action-editor-say-sample = { $user } folgt jetzt
ios-automation-action-editor-also-streamer-mode = Auch bei aktivem Streamer-Modus
ios-automation-action-editor-also-streamer-mode-detail = Der Streamer-Modus hält es stumm, außer du aktivierst das hier.
ios-automation-action-editor-color-hint = Färbt die Nachrichten, auf die diese Regel zutrifft.
ios-automation-action-editor-color-swatch = Farbe { $hex }
ios-automation-action-editor-insert-variable = Variable einfügen
ios-automation-action-editor-variables-help = Halte eine Variable gedrückt, um zu sehen, was sie einsetzt und wo sie stehen darf.
ios-automation-action-editor-posts-when = Postet, wenn
ios-automation-action-editor-link = Link
ios-automation-action-editor-link-custom-help = Trage das Abzeichen mit { $id } und { $version } ein.
ios-automation-action-editor-newest-badge = Für das neueste Abzeichen
ios-automation-action-editor-checking = Wird geprüft
ios-automation-action-editor-check-it = Prüfen
ios-automation-action-editor-link-ready = Der Link ist bereit.
ios-automation-action-editor-link-not-ready = Der Link ist noch nicht bereit.
ios-automation-action-editor-if-not-ready = Wenn der Link nach 10 Minuten nicht bereit ist
ios-automation-action-editor-several-drop = Wenn mehrere gleichzeitig erscheinen
ios-automation-action-editor-several-drop-hint = Eine Nachricht für das ganze Paket. Wenn nur eines erscheint, werden deine Zeilen aus „Nachricht posten“ verwendet.
ios-automation-action-editor-several-drop-sample = { $count } neue Twitch-Abzeichen sind gerade erschienen: { $badges }!
ios-automation-p2-editors-sender = Der Absender
ios-automation-p2-editors-color-blue = Blau
ios-automation-p2-editors-color-green = Grün
ios-automation-p2-editors-color-orange = Orange
ios-automation-p2-editors-color-purple = Lila
ios-automation-p2-editors-words = Wörter
ios-automation-p2-editors-words-hint = Leer lassen, um jede Flüsternachricht von Personen zu beantworten, mit denen du schon geflüstert hast.
ios-automation-p2-editors-any-whisper = Jede Flüsternachricht
ios-automation-p2-editors-whispers-note = Nur Flüsternachrichten von Personen, mit denen du schon geflüstert hast. Läuft, solange dein Hauptkonto hier angemeldet ist.
ios-automation-p2-editors-every = Alle
ios-automation-p2-editors-minutes = Minuten
ios-automation-p2-editors-unit-minutes = Minuten
ios-automation-p2-editors-only-after = Erst nach
ios-automation-p2-editors-only-after-hint = Wird übersprungen, bis so viele Nachrichten anderer seit dem letzten Mal eingegangen sind.
ios-automation-p2-editors-unit-messages = Nachrichten
ios-automation-p2-editors-at = Um
ios-automation-p2-editors-days = Tage
ios-automation-p2-editors-days-hint = Lass alle aus, damit es jeden Tag läuft.
ios-automation-p2-editors-stream-reaches = Stream erreicht
ios-automation-p2-editors-uptime-note = Läuft einmal pro Übertragung, innerhalb von 2 Minuten nach diesem Zeitpunkt.
ios-automation-p2-editors-after-chat-opens = Nachdem der Chat geöffnet wurde
ios-automation-p2-editors-unit-seconds = Sekunden
ios-automation-p2-editors-to = An
ios-automation-p2-editors-to-hint = Personen, mit denen du schon geflüstert hast. Lass es auf dem Absender, um auf eine Flüsternachricht zu antworten.
ios-automation-p2-editors-no-people = Noch niemand. Flüstere selbst einmal jemandem zu, dann erscheint die Person hier.
ios-automation-p2-editors-for = Dauer
ios-automation-p2-editors-timeout-hint = 1 Sekunde bis 14 Tage. Nie ein dauerhafter Bann.
ios-automation-p2-editors-reason = Grund
ios-automation-p2-editors-delete-note = Löscht die Nachricht, die diese Regel ausgelöst hat.
ios-automation-p2-editors-shoutout-note = Gibt der Person, die diese Regel ausgelöst hat, einen Shoutout (bei einem Raid: dem Raider).
ios-automation-p2-editors-unpin-later = Nach einer Weile lösen
ios-automation-p2-editors-unpin-later-detail = Aus lassen, damit sie bis zum Ende des Streams angeheftet bleibt.
ios-automation-p2-editors-announcement = Ankündigung
ios-automation-p2-editors-wait = Warten
ios-automation-p2-editors-log-to-file = Zusätzlich in eine Datei schreiben
ios-automation-p2-editors-log-to-file-detail = Eine Datei pro Tag, bis zu 5 MB, 14 Tage lang aufbewahrt. Sie ist nie Teil des Support-ZIPs.
ios-automation-p2-editors-share-log = Protokoll teilen
ios-automation-p2-editors-command = Befehl
ios-automation-p2-editors-duration = Dauer
ios-automation-p2-editors-duration-hint = Zum Beispiel 10m, 2h oder 1d. Leer lässt jeden sprechen, der folgt.
ios-automation-p2-editors-seconds-hint = 3 bis 120. Leer ist 30.
ios-automation-p2-editors-argument = Argument
ios-automation-p2-editors-own-timed-note = Funktioniert bei einem Timer oder einer Uhrzeit in deinem eigenen Kanal, als Kanalbesitzer.
ios-reminder-editor-name-placeholder = Name der Erinnerung (optional)
ios-reminder-editor-message-to-post = Zu postende Nachricht
ios-reminder-editor-message-placeholder = Was im Chat gepostet wird. Unterstützt { $channel }, { $uptime }, { $title }.
ios-reminder-editor-trigger = Auslöser
ios-reminder-editor-when = Wann
ios-reminder-editor-repeat =
    { $count ->
        [one] { $count } Mal wiederholen
       *[other] { $count } Mal wiederholen
    }
ios-reminder-editor-delete-reminder = Erinnerung löschen
ios-reminder-editor-discard = Änderungen verwerfen
ios-reminder-editor-post-every = Posten im Abstand von
ios-reminder-editor-post-once = Einmal posten,
ios-reminder-editor-after-join = nachdem ich beigetreten bin
ios-reminder-editor-post-at = Posten um
ios-reminder-editor-post-at-hint = Jeden Tag (24-Stunden-Format, Ortszeit).
ios-reminder-editor-post-when-live = Posten, wenn live seit
ios-reminder-editor-keyword-placeholder = Wort oder Wendung, auf die geachtet wird
ios-reminder-editor-match-contains = enthält es
ios-reminder-editor-match-word = als ganzes Wort
ios-reminder-editor-match-exact = die genaue Nachricht
ios-reminder-editor-from-anyone = jeder
ios-reminder-editor-from-streamer = der Streamer
ios-reminder-editor-from-mods = Mods oder Streamer
ios-reminder-editor-at-most-once = Höchstens einmal pro
ios-reminder-editor-unit = Einheit
ios-reminder-editor-unit-hours = Stunden
ios-reminders-section-empty = Noch keine Erinnerungen.
ios-reminders-section-count-set = { $count } eingerichtet
ios-reminders-section-add = Erinnerung hinzufügen
ios-reminders-section-add-another = Weitere Erinnerung hinzufügen
ios-reminders-section-footer = Erinnerungen haben ihre eigenen Schalter.
ios-reminders-section-open-in-automations = In Automationen öffnen
ios-reminders-section-open-in-automations-detail = Regeln, Aktivität und Nachricht testen
ios-reminders-section-untitled = Unbenannte Erinnerung
ios-reminders-section-options = Optionen für { $name }
ios-reminders-section-turn-off = Erinnerung ausschalten
ios-reminders-section-turn-on = Erinnerung einschalten
ios-reminders-section-schedule-in-channel = { $schedule } in { $channel }
ios-reminders-section-schedule-in-current = { $schedule } im aktuellen Kanal

# Settings: Command Palette, Compact View, credential storage notice, custom sounds, highlights and ignored phrases, image uploads, Integrations, Interface, Shortcuts, language picker, linked accounts
command-palette-settings-title = Befehlspalette
command-palette-settings-subtitle = Das Schnellsuche-Fenster mit Strg+K, seine Bereiche und deine Snippet-Sammlung.
command-palette-settings-intro = Drücke <kbd>Ctrl</kbd> + <kbd>K</kbd> an beliebiger Stelle in StreamNook (Hauptfenster oder jedes MultiChat-Popout), um ein Schnellsuche-Fenster zu öffnen. Spring zu Einstellungen, finde Streamer, kopiere eine Copypasta und nutze 30+ weitere Aktionen mit einem Tastendruck.
command-palette-settings-try-it-now = Jetzt ausprobieren
command-palette-settings-palette-shortcuts = Paletten-Tastenkürzel
command-palette-settings-shortcut-toggle = Befehlspalette öffnen oder schließen (auf macOS auch Cmd+K)
command-palette-settings-shortcut-up = Auswahl nach oben
command-palette-settings-shortcut-down = Auswahl nach unten
command-palette-settings-shortcut-run = Ausgewählte Zeile ausführen
command-palette-settings-shortcut-close = Palette schließen
command-palette-settings-shortcut-first = Zum ersten Ergebnis springen
command-palette-settings-shortcut-last = Zum letzten Ergebnis springen
command-palette-settings-section-quick-actions-desc = Aktionen, die immer passen: Drops, Abzeichen und Flüsternachrichten öffnen, Überrasch-mich, Follows aktualisieren, Schlaf-Timer, Feedback-Links.
command-palette-settings-section-current-stream-desc = Nur beim Schauen eines Streams nützlich: Chat auslagern, Kinomodus, Neustart/Stopp, Folgen/Entfolgen, Drops für dieses Spiel ansehen, andere Streams dieses Spiels durchstöbern.
command-palette-settings-section-share-desc = Stream-URL, Markdown-Link, Teilen-Text und Einbettungs-iframe kopieren; VODs, Clips, Zeitplan und Info auf twitch.tv öffnen.
command-palette-settings-section-settings-desc = Jeder Einstellungs-Tab und jeder Bereich ist durchsuchbar. Tippe „Werbeblocker“, um direkt zum Werbeblocker-Bereich unter Integrationen zu kommen.
command-palette-settings-section-categories-desc = Tippe einen Spielnamen. Jeder Treffer bietet Stöbern und Drops ansehen für dieses Spiel an.
command-palette-settings-section-followed-desc = Live-Übersicht deiner Gefolgt-Liste. Auswählen startet den Stream.
command-palette-settings-section-chatters-desc = Leute, die im aktuellen Chat geschrieben haben. Auswählen öffnet eine Flüsterunterhaltung mit ihnen.
command-palette-settings-section-streamers-desc = Live und offline Twitch-Kanäle passend zu deiner Eingabe. Ergebnisse erscheinen ab 2 getippten Zeichen.
command-palette-settings-section-snippets-desc = Copypastas + Twitch-Slash-Befehle als Snippets. Auswählen kopiert den Text in die Zwischenablage. Mit dem Stern als Favorit markieren; mit einem Alias findest du es sofort.
command-palette-settings-section-recent-desc = Deine letzten 6 Auswahlen, sichtbar bei leerer Palette.
command-palette-settings-snippet-manager = Snippet-Verwaltung
command-palette-settings-snippet-manager-desc = Markiere die Snippets, die du am meisten nutzt, vergib Aliase zum schnellen Finden und füge eigene hinzu.
command-palette-settings-hide-form = Formular ausblenden
command-palette-settings-add-custom = Eigenes hinzufügen
command-palette-settings-search-snippets-placeholder = Snippets durchsuchen…
command-palette-settings-search-snippets = Snippets durchsuchen
command-palette-settings-filter-favorites = ★ Favoriten
command-palette-settings-counts = { $shown } von { $total } · { $favorites } favorisiert · { $aliased } mit Alias · { $custom } eigene
command-palette-settings-no-match = Keine Snippets passen zu deinen Filtern.
command-palette-settings-unfavorite = Favorit entfernen
command-palette-settings-field-title = Titel
command-palette-settings-field-content = Inhalt
command-palette-settings-alias = Alias:
command-palette-settings-alias-none = (keiner)
command-palette-settings-alias-boost = Wenn du „{ $alias }“ in der Palette tippst, steht dieses Snippet ganz oben.
command-palette-settings-alias-bind = Lege ein Tipp-Kürzel fest.
command-palette-settings-copied = „{ $title }“ kopiert
command-palette-settings-delete-confirm = „{ $title }“ löschen?
command-palette-settings-required = Titel und Inhalt sind erforderlich
command-palette-settings-added = „{ $title }“ hinzugefügt
command-palette-settings-new-snippet = Neues eigenes Snippet
command-palette-settings-title-placeholder = In der Palette angezeigt
command-palette-settings-field-category = Kategorie
command-palette-settings-category-aria = Snippet-Kategorie
command-palette-settings-content-placeholder = Das wird in die Zwischenablage kopiert, wenn du dieses Snippet wählst
command-palette-settings-alias-optional = Alias (optional):
command-palette-settings-alias-example = z. B. hallo
command-palette-settings-alias-hint = Tippe das in der Palette, um dieses Snippet sofort zu finden.
command-palette-settings-add-snippet = Snippet hinzufügen
command-palette-settings-category-classic = Klassiker
command-palette-settings-category-hype = Hype
command-palette-settings-category-reaction = Reaktion
command-palette-settings-category-f-rip = F / RIP
command-palette-settings-category-forsen-lore = Forsen-Lore
command-palette-settings-category-long-classic = Lange Klassiker
command-palette-settings-category-meme = Meme
command-palette-settings-category-chat-commands = Chat-Befehle
# { $width } and { $height } are pixels, for example "Custom 1280x720"
compact-view-settings-custom-name = Eigene { $width }x{ $height }
credential-storage-notice-unprotected = Deine Anmeldungen auf diesem Gerät sind nicht durch einen Schlüsselbund geschützt.
# { $store } is the name of this computer's keyring, for example "Secret Service"
credential-storage-notice-explain = StreamNook konnte { $store } nicht erreichen. Deshalb liegt der Schlüssel, der deine Anmeldungen verschlüsselt, direkt neben ihnen, wo ihn alles nutzen kann, was deine Dateien lesen darf. Sobald { $store } läuft und entsperrt ist, starte StreamNook neu, dann ziehen deine Anmeldungen von selbst dorthin um.
credential-storage-notice-why = Warum Anmeldungen nicht geschützt sind
# The file type shown in the "add a sound" file dialog
custom-sounds-settings-audio-files = Audio
custom-sounds-settings-add-failed = Dieser Ton konnte nicht hinzugefügt werden.
custom-sounds-settings-sound-name = Name des Tons
custom-sounds-settings-play = Abspielen
custom-sounds-settings-play-sound = Ton abspielen
custom-sounds-settings-remove-sound = Ton entfernen
custom-sounds-settings-add-file = Audiodatei hinzufügen
highlight-appearance-settings-hint-standard = Getönter Zeilenhintergrund plus farbiger linker Rand.
highlight-appearance-settings-hint-solid = Kompletter, abgedunkelter Zeilenhintergrund plus farbiger linker Rand.
highlight-appearance-settings-hint-minimal = Nur farbiger linker Rand, keine Zeilentönung.
highlight-appearance-settings-hint-none = Nichts wird gezeichnet. Ton und Titelblinken laufen weiter.
highlight-appearance-settings-hint-none-phone = In der Zeile wird nichts gezeichnet.
highlight-appearance-settings-tint-opacity = Deckkraft der Hervorhebungstönung
highlight-phrases-settings-empty = Noch keine Hervorhebungs-Phrasen.
highlight-phrases-settings-add-first = Erste Phrase hinzufügen
highlight-phrases-settings-disable = Phrase deaktivieren
highlight-phrases-settings-enable = Phrase aktivieren
highlight-phrases-settings-regex = Regulärer Ausdruck
highlight-phrases-settings-word-or-phrase = Wort oder Phrase
highlight-phrases-settings-color = Hervorhebungsfarbe
highlight-phrases-settings-delete = Phrase löschen
highlight-phrases-settings-case-sensitive = Groß-/Kleinschreibung beachten
highlight-phrases-settings-whole-word = Ganzes Wort
highlight-phrases-settings-keep-tinted = Getönt lassen
# Names the row for screen readers, for example "Phrase highlight sound"
highlight-phrases-settings-label-prefix = Phrasen-Hervorhebung
highlight-phrases-settings-add-another = Weitere Phrase hinzufügen
highlight-sound-row-sound = Ton
# { $prefix } names the row, for example "Phrase highlight"
highlight-sound-row-sound-aria = Ton: { $prefix }
highlight-sound-row-muted = Bei 0 % stumm
highlight-sound-row-preview-sound = Ton anhören
highlight-sound-row-cooldown = Abklingzeit
# Short unit after the cooldown number: seconds
highlight-sound-row-seconds-unit = s
# { $prefix } names the row, for example "Phrase highlight"
highlight-sound-row-volume-aria = Lautstärke: { $prefix }
ignored-phrases-settings-disable = Phrase deaktivieren
ignored-phrases-settings-enable = Phrase aktivieren
ignored-phrases-settings-regex = Regulärer Ausdruck
ignored-phrases-settings-word-to-hide = Wort oder Phrase zum Ausblenden
# Short chip: treat the phrase as a regular expression
ignored-phrases-settings-chip-regex = Regex
ignored-phrases-settings-chip-regex-title = Als regulären Ausdruck behandeln
# Short chip: match whole words only
ignored-phrases-settings-chip-word = Wort
ignored-phrases-settings-chip-word-title = Nur ganze Wörter treffen
ignored-phrases-settings-chip-case-title = Groß-/Kleinschreibung beachten
ignored-phrases-settings-remove = Phrase entfernen
ignored-phrases-settings-add = Phrase hinzufügen
image-upload-settings-upload-failed = Upload fehlgeschlagen
image-upload-settings-own-host = Eigener Host
image-upload-settings-own-host-note = Jeder Host, der einen Multipart-Upload annimmt und mit dem Link antwortet.
# { $mb } is the largest file size in megabytes
image-upload-settings-max-size = bis zu { $mb } MB
image-upload-settings-address = Upload-Adresse (https)
image-upload-settings-field-name = Name des Dateifelds
image-upload-settings-extra-fields = Weitere Formularfelder (optional)
image-upload-settings-extra-fields-example = zum Beispiel reqtype=fileupload&time=72h
image-upload-settings-link-path-tip = Füge den Bild-Link aus der Uploader-Einrichtung des Hosts unverändert ein. Leer bedeutet, dass die Antwort selbst der Link ist.
image-upload-settings-link-path = Wo der Link in der Antwort steht (optional)
# The curly-brace words are literal placeholders the upload host understands, so they stay as they are
image-upload-settings-link-path-example = zum Beispiel { "{url}" }, { "{link}" }{ "{ext}" } oder data.link
image-upload-settings-send-test = Testbild senden
image-upload-settings-worked = Hat geklappt. Der Host antwortete:
integrations-settings-title = Integrationen
integrations-settings-subtitle = Verbinde StreamNook mit den Apps, die du schon nutzt.
integrations-settings-discord-title = Discord Rich Presence
integrations-settings-discord-desc = Zeige in deinem Discord-Profil, was du gerade schaust.
integrations-settings-customize = Anpassen
interface-settings-block-failed = Twitch hat diese Änderung nicht übernommen
interface-settings-show-failed = Dieser Kanal konnte nicht wieder angezeigt werden
keybindings-settings-category-application = Anwendung
keybindings-settings-category-navigation = Navigation
keybindings-settings-category-player = Player
keybindings-settings-category-moderation = Moderation
keybindings-settings-category-chat = Chat
keybindings-settings-category-multi-view = Mehrfachansicht
keybindings-settings-search-placeholder = Tastenkürzel nach Name, Aktion, Kategorie oder Taste suchen…
keybindings-settings-search = Tastenkürzel suchen
# { $query } is what the person typed in the search box
keybindings-settings-no-match = Keine Tastenkürzel passen zu „{ $query }“.
keybindings-settings-intro = Jede Aktion unten lässt sich per Tastenkürzel auslösen, über die <kbd>Ctrl</kbd> + <kbd>K</kbd>-Befehlspalette oder beides. Klicke in einer Zeile auf <b>Hinzufügen</b>, um eine neue Tastenkombination aufzunehmen, entferne einen Chip, um eine zu löschen, oder setze eine Zeile auf ihren Standard zurück. Player-Kürzel funktionieren, solange ein Stream läuft; Einzeltasten-Kürzel lösen nie aus, während du im Chat tippst.
keybindings-settings-reset-confirm = Alle Tastenkürzel auf ihre Standardwerte zurücksetzen?
keybindings-settings-reset-all = Alle auf Standard zurücksetzen
keybindings-settings-customized =
    { $count ->
        [one] { $count } Tastenkürzel angepasst
       *[other] { $count } Tastenkürzel angepasst
    }
keybindings-settings-reserved = Reserviert
keybindings-settings-not-bound = Nicht belegt
# { $key } is the key combination, for example "Ctrl+Shift+P"
keybindings-settings-remove-aria = { $key } entfernen
keybindings-settings-reset-to-default = Auf Standard zurücksetzen
keybindings-settings-press-keys = Tasten drücken…
# { $names } is a list of other shortcut names, for example "Mute and Pause"
keybindings-settings-conflict = Wird auch von { $names } verwendet. Beide lösen aus.
keybindings-settings-discouraged = Diese Taste kann vom App-Fenster abgefangen werden und löst eventuell nicht zuverlässig aus.
language-picker-add = Sprache hinzufügen
language-picker-search = Sprachen suchen
language-picker-loading = Sprachen werden geladen
language-picker-none-called = Keine Sprache namens „{ $name }“
language-picker-all-added = Du hast schon alle
# { $login } is the account's username
linked-accounts-section-linked = @{ $login } verknüpft
linked-accounts-section-link-failed = Konto konnte nicht verknüpft werden
linked-accounts-section-unlinked = @{ $login } getrennt
linked-accounts-section-unlink-failed = Konto konnte nicht getrennt werden
linked-accounts-section-title = Konten
linked-accounts-section-subtitle = Schauen, Chat & verknüpfte Plattformen
linked-accounts-section-waiting = Warte auf Anmeldung…
linked-accounts-section-add-account = Konto hinzufügen
linked-accounts-section-browser-opened = Ein Browserfenster wurde geöffnet. Melde dich mit dem Konto an, das du hinzufügen möchtest, und komm dann hierher zurück.
linked-accounts-section-watching-as = Schauen & streamen als
linked-accounts-section-main-note = Das Konto, mit dem StreamNook angemeldet ist. Alles, was du schaust und streamst, läuft darüber.
# "Make main" must match the button label linked-accounts-section-make-main
linked-accounts-section-main-note-switch = Das Konto, mit dem StreamNook angemeldet ist. Alles, was du schaust und streamst, läuft darüber. Zum Wechseln nutze unten „Hauptkonto machen“.
linked-accounts-section-send-as = Chat senden als
# Badge on the account you watch and stream as
linked-accounts-section-main = Hauptkonto
linked-accounts-section-set-default = Als Standard festlegen
linked-accounts-section-make-main-tip = Dieses Konto zum Konto machen, mit dem du schaust & streamst
# { $login } is the account's username
linked-accounts-section-make-main-aria = @{ $login } zu deinem Hauptkonto machen
linked-accounts-section-make-main = Hauptkonto machen
linked-accounts-section-edit-identity-tip = Identität bearbeiten (7TV-Kosmetik + Abzeichen)
linked-accounts-section-edit-identity-aria = Identität von @{ $login } bearbeiten
linked-accounts-section-unlink-aria = @{ $login } trennen
linked-accounts-section-send-as-note = Wähle, als welches Konto deine Chat-Nachrichten rausgehen, oder wechsle pro Nachricht im Chatfeld. Das ändert nicht, als wer du schaust.
linked-accounts-section-add-another = Füge ein weiteres Konto hinzu, um damit im Chat zu schreiben oder zu wechseln, als wer du schaust.

# Settings > Chat, Chat Translation and Badge order
badge-order-settings-aria = Reihenfolge der Abzeichen
chat-settings-pin-until-closed = Bis ich sie schließe
chat-settings-pin-minutes =
    { $count ->
        [one] { $count } Minute
       *[other] { $count } Minuten
    }
chat-settings-pins-fewer = Weniger Pins gleichzeitig
chat-settings-pins-more = Mehr Pins gleichzeitig
# A sample chat line shown next to the sample name
chat-settings-name-preview-sample = gg, das war sauber
chat-settings-hover-the-emote = Fahr über das Emote
chat-settings-save-failed = Die Änderung konnte nicht gespeichert werden.
chat-settings-trust-site-label = Vertrauenswürdige Website
chat-settings-trust-site-placeholder = example.com
chat-settings-trust-site-remove = { $host } nicht mehr vertrauen
chat-settings-trust-site-empty = Noch keine eigenen Websites als vertrauenswürdig festgelegt. Beliebte Seiten (YouTube, Twitch, Discord, Steam, Spotify, imgur, Tenor und mehr) werden schon standardmäßig aufgeklappt.
chat-settings-hide-name-label = Auszublendender Benutzername
chat-settings-hide-name-placeholder = Benutzernamen eingeben
chat-settings-hide-name-remove = { $name } wieder einblenden
# { $channel } is the channel the name is hidden in
chat-settings-hide-name-remove-in = { $name } in { $channel } wieder einblenden
chat-settings-no-sound = Kein Ton
chat-settings-outline-color = Umrissfarbe
chat-settings-event-glint = Ereignis-Glanz
chat-settings-glint-sheen = Glanz
chat-settings-glint-pulse = Puls
chat-settings-glint-chase = Lauflicht
chat-settings-redemption-color = Farbe für Einlösungen
chat-settings-fullscreen-background = Hintergrund des Vollbild-Chats
chat-settings-fullscreen-width = Breite des Vollbild-Chats
chat-settings-landscape-background = Hintergrund des Querformat-Chats
chat-settings-landscape-width = Breite des Querformat-Chats
# { $name } is a platform such as YouTube
chat-settings-include-in-combined = { $name } in den kombinierten Chat aufnehmen
chat-settings-superchat-currency = Super-Chat-Währung
# Super Chat amounts left in the currency they were paid in
chat-settings-currency-as-sent = Wie gesendet
chat-settings-pinned-collapsed-help = Klicke auf die Leiste, um sie aufzuklappen. Schalte das aus, damit Pins immer vollständig aufgeklappt öffnen. Der Stil verkleinert jeden eingeklappten Pin zu einer schmalen Leiste mit Absender und Nachrichtenanfang oder blendet ihn ganz aus: Ausgeblendet hält ihn aus dem Chat heraus, bis du ihn über den Pin im Chat-Kopf öffnest.
chat-settings-pinned-collapsed-help-mobile = Tippe auf die Leiste, um sie aufzuklappen. Schalte das aus, damit Pins immer vollständig aufgeklappt öffnen. Der Stil verkleinert jeden eingeklappten Pin zu einer schmalen Leiste mit Absender und Nachrichtenanfang oder blendet ihn ganz aus: Ausgeblendet hält ihn aus dem Chat heraus, bis du ihn über das Chat-Menü öffnest.
chat-settings-confetti-rest = Sekunden, die Konfetti liegen bleibt, bevor es verblasst
chat-settings-confetti-no-landing = 0 s (kein Landen)
chat-settings-font-weight = Schriftstärke
chat-settings-name-preview-caption = so sieht dein Name im Chat aus
chat-settings-name-style-plain = Schlicht
chat-settings-name-style-bar = Akzentbalken
chat-settings-name-style-chip = Chip / Tag
chat-settings-name-style-brackets = Klammern   [name]
chat-settings-name-style-dot = Farbpunkt
chat-settings-name-separator = Namenstrenner
chat-settings-separator-colon = Doppelpunkt   name:
chat-settings-separator-dot = Punkt   name ·
chat-settings-separator-arrow = Pfeil   name ›
chat-settings-separator-pipe = Senkrechter Strich   name |
chat-settings-separator-dash = Gedankenstrich   name –
chat-settings-badge-size = Größe der Abzeichen
chat-settings-mention-sound = Erwähnungston
chat-settings-mention-sound-volume = Lautstärke des Erwähnungstons
chat-settings-reply-sound = Antwortton
chat-settings-reply-sound-same = Wie bei Erwähnungen
chat-settings-reply-sound-volume = Lautstärke des Antworttons
chat-settings-at-mention-color = Farbe von @Erwähnungen
chat-settings-mention-color = Farbe für Erwähnungen
chat-settings-pin-duration = Wie lange eine Erwähnung angepinnt bleibt
chat-settings-pins-caption = angepinnte Erwähnungen oben im Chat
chat-settings-reply-thread-color = Farbe des Antwort-Threads
chat-settings-link-color = Linkfarbe
chat-settings-emoji-style = Emoji-Stil
# The emoji drawn by the device itself
chat-settings-emoji-system = System
chat-settings-emote-word-size = Größe des Emote-Worts
chat-settings-gif-size = GIF-Größe
chat-settings-hover-size-title = Hover-Größe: { $size }
chat-settings-default-emote-tab = Standard-Emote-Tab
chat-settings-emote-tab-auto = Plattform-Standard
chat-settings-emote-tab-recent = Zuletzt verwendet
chat-settings-emote-tab-favorites = Favoriten
chat-settings-emote-tab-emoji = Emoji
chat-settings-suggestions = Vorschläge
chat-settings-drops-caption = über dem Nachrichtenfeld
# Sample text in a mock message box
chat-settings-send-message-sample = Nachricht senden
chat-settings-deleted-messages = Gelöschte Nachrichten
chat-settings-message-history-title =
    { $count ->
        [one] Nachrichtenverlauf: { $count } Nachricht
       *[other] Nachrichtenverlauf: { $count } Nachrichten
    }
chat-settings-message-batching-title = Nachrichten-Bündelung: { $label }
chat-settings-batch-instant = Sofort (jedes Bild)
chat-settings-show-header-bar = Leiste über dem Chat anzeigen
chat-settings-repeat-copies-label = Kopien, bevor der Zähler erscheint
chat-settings-repeat-copies =
    { $count ->
        [one] { $count } Kopie
       *[other] { $count } Kopien
    }
chat-settings-repeat-window-label = Sekunden, die eine Serie offen bleibt
chat-settings-repeat-color-tooltip = Zählerfarbe wählen
chat-settings-command-default = Es gilt die Standardeinstellung: alles, was mit ! beginnt
chat-settings-pattern-exact = exakt
chat-settings-pattern-prefix = Präfix
chat-settings-log-browse = Durchsuchen
chat-translation-settings-blended-chat = Gemischter Chat
chat-translation-settings-get-failed = { $name } konnte nicht geladen werden
chat-translation-settings-stop-failed = { $name } konnte nicht gestoppt werden
chat-translation-settings-remove-failed = { $name } konnte nicht entfernt werden
chat-translation-settings-downloading = Wird geladen: { $percent } %
chat-translation-settings-download-again = { $name } erneut herunterladen
chat-translation-settings-remove-from-device = Von diesem Gerät entfernen
chat-translation-settings-stop-downloading = Download von { $name } stoppen
chat-translation-settings-remove-language = { $name } entfernen
chat-translation-settings-take-out = { $name } herausnehmen
chat-translation-settings-stop-translating = { $name } nicht mehr übersetzen
chat-translation-settings-chats-on = Chats, die du eingeschaltet hast:
chat-translation-settings-target-device = Die Sprache, in der du den Chat liest. Auf diesem Gerät ist das { $name }.
chat-translation-settings-save-failed = Die Übersetzungseinstellung konnte nicht gespeichert werden
chat-translation-settings-channels-failed = Die Kanäle für die automatische Übersetzung konnten nicht aktualisiert werden
settings-row-colon-suggestion-matching = Abgleich bei Doppelpunkt und Vorschlägen
settings-row-live-picker-search = Live-Suche in der Auswahl
settings-row-show-the-bar = Leiste anzeigen
settings-section-chat-header = Chat-Kopf
settings-sub-emote-matching = Emote-Abgleich
settings-sub-hide-bits-balance = Bits-Guthaben ausblenden
settings-desc-animates-the-scroll-back-to-848b = Animiert das Zurückscrollen nach unten, wenn du auf Fortsetzen klickst oder eine Hover-Pause endet. Das automatische Scrollen für neue Nachrichten bleibt sofort.
settings-desc-blur-7tv-emotes-not-approved-ff44 = Macht 7TV-Emotes unscharf, die nicht für die Auflistung auf 7tv.app freigegeben sind. Wähle ein unscharfes Emote aus, um es aufzudecken.
settings-desc-chats-you-translate-change-every-d0b3 = In Chats, die du übersetzt, wird jede Nachricht übersetzt, die nicht in deiner Sprache ist.
settings-desc-chats-you-translate-only-change-2f7c = In Chats, die du übersetzt, werden nur Nachrichten in den Sprachen übersetzt, die du hier hinzufügst.
settings-desc-filters-the-open-emote-picker-cd23 = Filtert die geöffnete Emote-Auswahl, während du im Nachrichtenfeld tippst. Ein ausgewähltes Emote ersetzt das Wort, das du gerade getippt hast.
settings-desc-for-languages-you-already-read-2a07 = Für Sprachen, die du schon lesen kannst. In Chats, die du übersetzt, bleiben sie unverändert.
settings-desc-hidden-so-chat-starts-at-a9a5 = Ausgeblendet, damit der Chat ganz oben beginnt.
settings-desc-how-much-room-each-message-36d4 = Wie viel Platz jede Nachricht bekommt. Gemütlich ist der Standard, Kompakt zeigt mehr Zeilen auf dem Bildschirm, und Twitch hat breitere Ränder.
settings-desc-only-after-a-colon-a-103a = Nur nach einem Doppelpunkt: Ein normales Wort liefert keine Vorschläge. Beginne mit einem Doppelpunkt, etwa :lul, um passende Emotes zu sehen, oder mit @, um Chatter zu sehen. Emote-Abgleich: „Beginnt mit" verlangt, dass das Emote mit deiner Eingabe anfängt; „Enthält" findet sie überall im Namen.
settings-desc-starts-with-needs-the-emote-3601 = „Beginnt mit" verlangt, dass das Emote mit deiner Eingabe anfängt; „Enthält" findet sie überall im Namen.
settings-desc-style-carousel-puts-the-best-3e38 = Stil: Das Karussell setzt den besten Treffer direkt in deine Nachricht, und jeder weitere Tab wechselt zum nächsten (Umschalt+Tab geht zurück; an einer leeren Stelle beginnt es mit deinen Favoriten und den Emotes dieses Kanals). Die Liste öffnet alle nutzbaren Emotes samt Herkunft; Pfeiltasten bewegen, Tab oder Enter fügt ein, Esc schließt. Abgleich: „Beginnt mit" verlangt, dass das Emote mit deiner Eingabe anfängt, „Enthält" findet sie überall im Namen.
settings-desc-switch-on-what-you-want-abac = Schalte ein, was darauf zu sehen sein soll. Ziehe an einem Griff, um die Reihenfolge zu ändern.
settings-desc-the-bar-above-chat-and-c563 = Die Leiste über dem Chat und was darauf zu sehen ist.
settings-desc-the-language-you-read-chat-a1e0 = Die Sprache, in der du den Chat liest.
settings-desc-in-a-busy-chat-lines-706c = In einem vollen Chat können Zeilen bis zu dieser Zeit später erscheinen, damit sie in leichter lesbaren Gruppen ankommen. Ein ruhiger Chat zeigt jede Zeile sofort, und deine eigenen Nachrichten und Moderations-Löschungen erscheinen immer gleich.

# Plugins: game picker, consent, detail, off notices, updates, settings kit; Discord status editor; Closet; profile chat preview
drop-progress-controller-offline-paused = { $name } ist offline gegangen, deshalb ist das Drops-Sammeln pausiert. Wähle einen anderen Stream, um weiter zu sammeln.
game-picker-not-on-twitch = Nicht auf Twitch
game-picker-drops-now =
    { $count ->
        [one] { $count } Drop aktuell
       *[other] { $count } Drops aktuell
    }
game-picker-no-drops-now = Aktuell keine Drops
game-picker-reorder = { $name } neu anordnen
game-picker-remove = { $name } entfernen
game-picker-move-earlier = { $name } nach vorne verschieben
game-picker-move-later = { $name } nach hinten verschieben
game-picker-search-placeholder = Spiel suchen
game-picker-add-label = Spiel hinzufügen
game-picker-heading-searching = Suche läuft
game-picker-heading-matches = Treffer
game-picker-heading-running = Aktuell laufende Drops
game-picker-searching = Suche läuft ...
game-picker-type-a-name = Spielnamen eingeben
game-picker-no-match = Kein Spiel mit diesem Namen auf Twitch
game-picker-removed = <name>{ $name }</name> entfernt
plugin-installed = Installiert
official-badge-tooltip = Offizielles Plugin, entwickelt von StreamNook
panel-channel-list-search-placeholder = Kanal suchen ...
panel-channel-list-searching = Suche läuft ...
panel-channel-list-no-channels = Keine Kanäle gefunden.
plugin-changes-loading = Änderungen werden geladen ...
plugin-changes-load-failed = Die Änderungen konnten nicht geladen werden.
plugin-changes-unlisted = Keine deiner Quellen führt dieses Plugin noch auf, daher gibt es keine Hinweise zum Anzeigen.
plugin-changes-no-notes = Für dieses Plugin wurden noch keine Hinweise veröffentlicht.
plugin-changes-notes-pending = Die Hinweise zu { $version } sind noch nicht veröffentlicht.
plugin-changes-latest = Du hast die neueste Version.
plugin-changes-no-releases = Noch keine Versionen aufgeführt.
plugin-changes-new-since = Neu seit deiner Version
plugin-changes-earlier = Früher
plugin-consent-title-install = { $name } installieren?
plugin-consent-title-enable = { $name } aktivieren?
plugin-consent-title-update = { $name } aktualisieren?
plugin-consent-confirm-install = Installieren und einschalten
plugin-consent-confirm-enable = Aktivieren
plugin-consent-confirm-update = Aktualisieren
# The plugin's author: "by Name"
plugin-by-author = von { $author }
plugin-consent-can-do = Es kann Folgendes tun:
# A small tag on a permission the update newly asks for
plugin-consent-new = Neu
plugin-consent-requests-nothing = Dieses Plugin verlangt nichts von StreamNook.
plugin-consent-source-changed = Dieses Update kommt von { $source }, nicht von der Quelle, über die es installiert wurde.
plugin-consent-community-warning = Community-Quellen werden von StreamNook nicht geprüft. Installiere Plugins nur aus Quellen, denen du vertraust.
# { $version } is a StreamNook version number
plugin-needs-app = Benötigt StreamNook { $version }
plugin-detail-update = Aktualisieren
plugin-detail-install = Installieren
plugin-detail-identity-verified = Identität bestätigt von { $source }
plugin-detail-open-homepage = Startseite öffnen
plugin-detail-tab-about = Info
plugin-detail-tab-changes = Änderungen
plugin-detail-loading-description = Beschreibung wird geladen ...
plugin-detail-stat-downloads = Downloads
plugin-detail-stat-created = Erstellt
plugin-detail-stat-updated = Aktualisiert
plugin-detail-stat-version = Version
plugin-off-title = { $name } ist aus
plugin-off-title-unnamed = Es ist aus
plugin-off-body-you = Du hast es ausgeschaltet.
# { $when } is a time phrase such as "at 11:42" or "yesterday at 11:42"
plugin-off-body-crashed-again = Es wurde { $when } nach einem erneuten Absturz gestoppt.
plugin-off-body-crashed =
    Es wurde { $when } nach { $count ->
        [one] einem Absturz
       *[other] { $count } Abstürzen
    } gestoppt. StreamNook versucht es beim Start noch einmal.
plugin-off-body-needs-app = Es benötigt StreamNook { $version } oder neuer.
# { $what } is the thing the plugin asks to use, such as "Twitch login"
plugin-off-body-permission = Es braucht deine Erlaubnis, um dein { $what } zu verwenden.
plugin-off-body-couldnt-start = Es konnte nicht starten.
plugin-turn-on-failed = { $name } konnte nicht eingeschaltet werden.
plugin-turning-on = Wird eingeschaltet ...
# { $extra } is the name of a feature, such as "Collect"
plugin-off-strip = { $name } ist aus, daher ist { $extra } ausgeblendet.
plugin-turn-off = { $name } ausschalten
plugin-panel-couldnt-start = Das Panel konnte nicht gestartet werden
plugin-starting = Wird gestartet
plugin-panel-not-registered = Dieses Plugin hat sein Einstellungspanel noch nicht registriert. Panels erscheinen, sobald das Plugin gestartet ist.
plugin-login-prompt-deny = Ablehnen
plugin-login-prompt-allow-once = Einmal erlauben
plugin-login-prompt-always-allow = Immer erlauben
plugin-stopped-after-crashing = { $name } wurde nach einem Absturz gestoppt
plugin-login-prompt-title = { $name } möchte dein Twitch-Login verwenden.
plugin-login-prompt-body = Wenn du das erlaubst, erhält das Plugin ein Token, mit dem es als dein Twitch-Konto handeln kann: zuschauen, einlösen und alles andere, was dieses Login kann. StreamNook protokolliert jedes Mal, wenn ein Zugangsdatum an ein Plugin übergeben wird. Du kannst das unter Marktplatz > Installiert widerrufen.
plugin-update-ready = Version { $version } ist bereit
plugin-update-whats-new = Neuigkeiten
plugin-updating = Wird aktualisiert ...
plugin-updates-whats-new-in = Neuigkeiten in { $name }
tier-badge-label-a = Standard
tier-badge-label-b = Erweitert
tier-badge-label-c = Fortgeschritten
tier-badge-hint-a = Offizielle APIs und lokale Funktionen
tier-badge-hint-b = Nutzt zusätzliche Twitch- und Drittanbieter-Schnittstellen
tier-badge-hint-c = Eine Erweiterung für Power-User, die in einem eigenen Prozess läuft und dein Login verwenden kann
# Fits after a status such as "Stopped after crashing 2 times": "at 11:42"
plugin-when-today = um { $time }
plugin-when-yesterday = gestern um { $time }
# { $date } is a short date such as "Dec 3"
plugin-when-date = am { $date } um { $time }
# What a plugin asks to use; fits into "...use your { $what }"
plugin-what-twitch-login = Twitch-Login
plugin-detail-you-turned-off = Du hast es ausgeschaltet
plugin-detail-crashed =
    Nach { $count ->
        [one] einem Absturz
       *[other] { $count } Abstürzen
    } { $when } gestoppt
plugin-detail-needs-ok = Braucht deine Erlaubnis für dein { $what }
plugin-couldnt-start = Konnte nicht starten
# { $detail } is the reason, such as "You turned it off"
plugin-status-off-detail = Aus · { $detail }
plugin-status-restarting = Neustart in { $seconds } s
# { $summary } is a short status text the plugin reports
plugin-status-on-summary = An · { $summary }
plugin-uninstall-keeps-settings = { $name } deinstallieren? Deine Einstellungen bleiben erhalten, falls du es erneut installierst.
plugin-uninstall-removes-data-keeps-drops = { $name } deinstallieren? Seine eigenen gespeicherten Daten werden entfernt. Deine Drops-Einstellungen bleiben bestehen.
plugin-uninstall-removes-data = { $name } deinstallieren? Seine eigenen gespeicherten Daten werden entfernt.
plugin-allow-login-turn-on = Twitch-Login erlauben und einschalten
# { $place } is where the plugin lives, such as "Drops"
plugin-open-in = In { $place } öffnen
plugin-remove-item = { $name } entfernen
plugin-kit-start = Starten
plugin-kit-update-autopilot = Aktualisiere Autopilot im Marktplatz, um seine Einstellungen hier zu sehen.
ui-kit-none-added = Noch nichts hinzugefügt.
ui-kit-add-placeholder = Hinzufügen ...
# A button that opens a folder chooser
ui-kit-browse = Durchsuchen
discord-status-tab-replay = VODs & Clips
discord-status-tab-grid = MultiNook
# The preview tab for what Discord shows while you browse
discord-status-tab-browsing = Stöbern
# A tier name: the paid StreamNook level
discord-status-subscriber = Subscriber
discord-status-subscribe-tooltip = Abonniere auf streamnook.app, um es freizuschalten
discord-status-subscribe = Abonnieren
discord-status-token-now = Aktuell: { $value }
discord-status-save-retrying = Speichern fehlgeschlagen, neuer Versuch
discord-status-connection-off = Discord Rich Presence ist aus
discord-status-connection-waiting = Öffne Discord, dann erscheint das in deinem Profil
discord-status-connection-connecting = Dein Discord-Status wird aktualisiert
discord-status-showing-as = Auf Discord angezeigt als { $name }
discord-status-showing = Auf Discord angezeigt
discord-status-title = Discord-Status
discord-status-show-on-discord = Auf Discord anzeigen
# { $tab } is the name of the preview tab being edited, such as "Live"
discord-status-text-description = Für { $tab }, den Tab in der Vorschau.
discord-status-bottom-line-placeholder = Leer lassen für eine Zeile
discord-status-browsing-text = Text beim Stöbern
discord-status-watch-button-label = Beschriftung des Anschauen-Buttons
discord-status-showing-now = Wird gerade auf Discord angezeigt
discord-status-sample-note = Ein Beispiel: Discord zeigt diesen Tab, wenn er zu dem passt, was du schaust.
discord-status-buttons-note = Freunde sehen die Buttons; auf deinem eigenen Profil blendet Discord sie aus.
# The name shown on the sample Discord card when your account name is unknown
discord-status-preview-you = Du
discord-status-preview-no-status-browsing = Kein Status beim Stöbern
closet-section-limit =
    Du kannst bis zu { $count ->
        [one] { $count } Look
       *[other] { $count } Looks
    } speichern.
closet-section-updated = Look aktualisiert.
closet-section-title = Garderobe
closet-section-intro = Speichere deine Abzeichen, deinen Paint und deine Namensfarbe als Look und wechsle dann mit einem Klick zwischen Looks.
closet-section-name-aria = Name für den zu speichernden Look
closet-section-empty = Noch keine gespeicherten Looks. Wähle unten deine liebsten Abzeichen, Paints und Farben aus und speichere sie hier.
closet-section-slot-twitch = Twitch: { $value }
closet-section-slot-paint = 7TV-Paint: { $value }
closet-section-slot-badge = 7TV-Abzeichen: { $value }
closet-section-slot-color = Farbe: { $value }
# The button that puts a saved look on (verb)
closet-section-wear = Anlegen
closet-section-edit-look = Look bearbeiten
closet-section-edit-aria = { $name } bearbeiten
closet-section-duplicate-look = Look duplizieren
closet-section-duplicate-aria = { $name } duplizieren
closet-section-move-up-aria = { $name } nach oben verschieben
closet-section-move-down-aria = { $name } nach unten verschieben
closet-section-delete-look = Look löschen
closet-section-look-name = Name des Looks
closet-section-field-twitch-badge = Twitch-Abzeichen
closet-section-keep-current = Aktuelles beibehalten
closet-section-unavailable = { $name } (nicht verfügbar)
closet-section-field-paint = 7TV-Paint
closet-section-clear-none = Entfernen (Keine)
closet-section-field-badge = 7TV-Abzeichen
closet-section-field-chat-color = Twitch-Chatfarbe
closet-section-custom-color = Eigene ({ $color })
closet-section-field-streamnook-badge = StreamNook-Abzeichen
closet-section-save-changes = Änderungen speichern
# Shown for a part of a look that is left as it is
closet-section-slot-keep = Beibehalten
customize-parts-search-placeholder = Abzeichen und Paints suchen
customize-parts-search-aria = Deine Abzeichen und Paints durchsuchen
customize-parts-clear-search = Suche leeren
customize-parts-wearing = · Aktiv: <name>{ $name }</name>
profile-chat-preview-title = Chat-Vorschau
profile-chat-preview-get-supporter = Supporter werden
profile-chat-preview-get-subscriber = Subscriber werden
profile-chat-preview-reset-tooltip = Auf zufällige Beispielnachrichten zurücksetzen
profile-chat-preview-reset-aria = Chat-Vorschautext zurücksetzen
profile-chat-preview-hide-custom = Eigene Texteingabe ausblenden
profile-chat-preview-customize = Vorschaunachricht anpassen
profile-chat-preview-input-placeholder = Eigene Vorschaunachricht eingeben (globale 7TV-Emotes funktionieren auch) ...
profile-chat-preview-input-aria = Eigene Chat-Vorschaunachricht

# Automations: step editor, badge drops, own events, whisper and timed fields, reminders
action-editor-pick-random = Eine zufällige Zeile
action-editor-pick-shuffle = Jede Zeile einmal, dann von vorn
action-editor-pick-in-order = Der Reihe nach
action-editor-messages = Nachrichten
action-editor-message = Nachricht
action-editor-messages-hint = Bei jeder Aktion wird eine ausgewählt.
action-editor-message-n = Nachricht { $number }
action-editor-line-placeholder-reply = @{ $user } danke fürs Vorbeischauen!
action-editor-line-placeholder-send = Willkommen, ihr alle!
action-editor-remove-line = Diese Zeile entfernen
action-editor-add-line = Noch eine Zeile zur Auswahl
action-editor-where = Wo
action-editor-where-here = Der Chat, in dem es passiert ist
action-editor-where-other = Ein anderer Chat
action-editor-choose-chat = Chat auswählen
action-editor-title = Titel
action-editor-title-placeholder = { $user } hat dich erwähnt
action-editor-text = Text
action-editor-in-app = In der App
action-editor-in-app-desc = Eine Karte in StreamNook, mit Ton.
action-editor-system-notification = Systembenachrichtigung
action-editor-system-notification-desc = Erscheint außerhalb von StreamNook, wenn die App nicht im Vordergrund ist.
action-editor-mac-notifications-off = Benachrichtigungen für StreamNook sind in den macOS-Einstellungen ausgeschaltet. Sie erreichen dich daher außerhalb von StreamNook erst, wenn du sie dort erlaubst.
action-editor-open-mac-settings = macOS-Einstellungen öffnen
action-editor-sound = Ton
action-editor-custom-sound = Eigener Ton
action-editor-play = Abspielen
action-editor-volume = Lautstärke
action-editor-say = Sagen
action-editor-say-hint = Wird auf diesem Gerät laut vorgelesen. Es wird nie im Chat gepostet.
action-editor-say-placeholder = { $user } folgt jetzt
action-editor-speak-in-streamer-mode = Auch bei aktivem Streamer-Modus
action-editor-speak-in-streamer-mode-desc = Der Streamer-Modus hält es stumm, außer du schaltest dies ein.
action-editor-color = Farbe
action-editor-color-hint = Färbt die Nachrichten ein, auf die diese Regel zutrifft.
action-editor-color-swatch = Farbe { $color }
action-editor-custom-color = Eigene Farbe
action-editor-remove-step = Diesen Schritt entfernen
action-editor-step-options = Optionen für Schritt { $number }
action-editor-pick = Auswahl
action-editor-reply-in-thread = Im Thread antworten
action-editor-reply-in-thread-desc = Erscheint als Antwort auf die Nachricht der Person.
action-editor-insert-variable = Variable einfügen
action-editor-variable-hint = Fahre über eine Variable, um zu sehen, was sie einsetzt und wohin sie passt.
badge-drop-fields-leg-announced = Postet, sobald Twitch ein neues Abzeichen zum ersten Mal zeigt.
badge-drop-fields-leg-earnable = Postet, sobald ein Abzeichen verdient werden kann.
badge-drop-fields-leg-both = Postet bei der Ankündigung und noch einmal, sobald es verdient werden kann.
badge-drop-fields-preset-streamnook = StreamNook-Abzeichenseite
badge-drop-fields-preset-streamdatabase = Stream Database
badge-drop-fields-preset-custom = Mein eigener Link
badge-drop-fields-preset-none = Kein Link
badge-drop-fields-posts-when = Postet, wenn
badge-drop-fields-link = Link
badge-drop-fields-your-link = Dein Link
badge-drop-fields-custom-hint = Mit { $id } und { $version } trägst du das Abzeichen ein.
badge-drop-fields-newest-badge = Für das neueste Abzeichen
badge-drop-fields-checking = Wird geprüft
badge-drop-fields-check-it = Prüfen
badge-drop-fields-not-ready = Wenn der Link nach 10 Minuten nicht bereit ist
badge-drop-fields-not-ready-streamnook = Den StreamNook-Link posten
badge-drop-fields-not-ready-no-link = Ohne Link posten
badge-drop-fields-batch = Wenn mehrere zusammen erscheinen
badge-drop-fields-batch-hint = Eine Nachricht für die ganze Gruppe. Wenn nur eines erscheint, werden deine Zeilen aus „Nachricht posten“ verwendet.
badge-drop-fields-batch-placeholder = { $count } neue Twitch-Abzeichen sind gerade erschienen: { $badges }!
drops-automation-link-title = Drops und Punkte: { $name }
own-event-fields-hint-follow = Wird bei jedem neuen Follower deines Kanals aktiv.
own-event-fields-hint-poll-started = Wird aktiv, wenn du in deinem Kanal eine Umfrage startest.
own-event-fields-hint-prediction-started = Wird aktiv, wenn du in deinem Kanal eine Vorhersage startest.
own-event-fields-reward = Belohnung
own-event-fields-reward-hint-none = Du hast noch keine Belohnungen. Jede Belohnung funktioniert trotzdem.
own-event-fields-reward-hint = Eine bestimmte Belohnung oder irgendeine.
own-event-fields-reward-loading = Deine Belohnungen werden geladen
own-event-fields-reward-any = Beliebige Belohnung
own-event-fields-reward-missing = Eine Belohnung, die nicht in deiner Liste ist
own-event-fields-reward-chosen = Deine gewählte Belohnung
own-event-fields-when-it = Wenn er
own-event-fields-goes-live = Geht live
own-event-fields-goes-offline = Geht offline
own-event-fields-own-channel = In deinem Kanal, sobald es passiert.
own-event-fields-only-live = Nur wenn live
own-event-fields-only-live-desc = Nur, solange dein Stream live ist.
own-event-fields-more-conditions = Weitere Bedingungen
own-event-fields-skip-people = Diese Personen überspringen
own-event-fields-names-hint = Namen, durch Kommas getrennt.
own-event-fields-only-people = Nur diese Personen
own-event-fields-only-people-hint = Leer lassen, um jedem zu antworten.
own-event-fields-channels = Kanäle
own-event-fields-channels-hint = Wird einmal pro Übertragung jedes hinzugefügten Kanals aktiv.
own-event-fields-remove-channel = { $name } entfernen
own-event-fields-add-channel = Kanal hinzufügen
p2-fields-words = Wörter
p2-fields-words-hint = Leer lassen, um auf jede Flüsternachricht von Personen zu antworten, mit denen du geflüstert hast.
p2-fields-whisper-note = Nur Flüsternachrichten von Personen, mit denen du schon geflüstert hast. Läuft, solange dein Hauptkonto hier angemeldet ist.
p2-fields-every = Alle
p2-fields-minutes = Minuten
p2-fields-minutes-unit = Minuten
p2-fields-only-after = Erst nach
p2-fields-only-after-hint = Wird übersprungen, bis seit dem letzten Lauf so viele Nachrichten anderer eingegangen sind.
p2-fields-messages = Nachrichten
p2-fields-messages-unit = Nachrichten
p2-fields-at = Um
p2-fields-days = Tage
p2-fields-days-hint = Alle ausgeschaltet lassen, damit es täglich läuft.
p2-fields-stream-reaches = Stream erreicht
p2-fields-uptime-note = Läuft einmal pro Übertragung, innerhalb von 2 Minuten nach diesem Zeitpunkt.
p2-fields-after-chat-opens = Nach dem Öffnen des Chats
p2-fields-seconds = Sekunden
p2-fields-seconds-unit = Sekunden
p2-fields-expression = Ausdruck
p2-fields-expression-hint = Dieselbe Sprache wie bei deinen gespeicherten Chat-Filtern, zum Beispiel { $example }.
p2-fields-command = Befehl
p2-fields-duration = Dauer
p2-fields-category = Kategorie
p2-fields-title = Titel
p2-fields-description = Beschreibung
p2-fields-duration-hint = Zum Beispiel 10m, 2h oder 1d. Leer lässt alle schreiben, die folgen.
p2-fields-seconds-hint = 3 bis 120. Leer bedeutet 30.
p2-fields-argument = Argument
p2-fields-own-timed-note = Funktioniert bei einem Timer oder einer Uhrzeit in deinem eigenen Kanal und handelt als Kanalinhaber.
p2-fields-to = An
p2-fields-to-hint = Personen, mit denen du geflüstert hast. Auf „Der Absender“ lassen, um auf eine Flüsternachricht zu antworten.
p2-fields-to-hint-empty = Personen, mit denen du geflüstert hast. Auf „Der Absender“ lassen, um auf eine Flüsternachricht zu antworten. Noch niemand. Flüstere selbst einmal jemandem zu, dann erscheint die Person hier.
p2-fields-sender = Der Absender
p2-fields-message = Nachricht
p2-fields-for = Für
p2-fields-timeout-hint = 1 Sekunde bis 14 Tage. Nie ein dauerhafter Bann.
p2-fields-shorter = Kürzer
p2-fields-longer = Länger
p2-fields-reason = Grund
p2-fields-delete-note = Löscht die Nachricht, die diese Regel ausgelöst hat.
p2-fields-shoutout-note = Gibt der Person, die diese Regel ausgelöst hat, einen Shoutout (bei einem Raid: dem Raider).
p2-fields-pin-hint = Ausgeschaltet lassen, damit sie bis zum Ende des Streams angeheftet bleibt.
p2-fields-unpin-after = Nach einer Weile lösen
p2-fields-announcement = Ankündigung
p2-fields-color = Farbe
p2-fields-chat = Chat
p2-fields-choose-chat = Chat auswählen
p2-fields-wait = Warten
p2-fields-log-to-file = Auch in eine Datei schreiben
p2-fields-log-to-file-desc = Eine Datei pro Tag, bis zu 5 MB, 14 Tage lang aufbewahrt. Sie ist nie Teil der Support-ZIP-Datei.
p2-fields-share-log = Protokoll teilen
p2-fields-open-folder = Ordner öffnen
reminder-rule-actions-make-rule-tip = Erstellt aus dieser Erinnerung eine Regel im Testmodus. Die Erinnerung wird ausgeschaltet, du kannst sie wieder einschalten.
reminders-group-in-channel = in { $channel }
reminders-group-in-current-channel = im aktuellen Kanal
reminders-group-options = Optionen für { $name }
reminders-group-turn-off = { $name } ausschalten
reminders-group-turn-on = { $name } einschalten

# Settings: profile, reminders, chat preview composer
preview-composer-emote-deck-label = Emotes, GIFs und Befehle
profile-picture-preview-caption-always = Alle Bilder bewegen sich, auch in Listen
profile-picture-preview-caption-hover = Karten bewegen sich; ein Listenbild bewegt sich, solange du auf die Zeile zeigst
profile-picture-preview-caption-never = Alle Bilder bleiben stehen
profile-picture-preview-caption-platform = Alle zeigen ihr eigenes Plattformbild
profile-picture-preview-in-a-list = In einer Liste
profile-picture-preview-on-a-card = Auf einer Profilkarte
profile-overview-age-years = { $years ->
        [one] { $years } Jahr
       *[other] { $years } Jahre
    }
profile-overview-age-months = { $months ->
        [one] { $months } Monat
       *[other] { $months } Monate
    }
profile-overview-cake-today = Heute ist Kuchentag. Wünsch dir was.
profile-overview-cake-tomorrow = Kuchentag morgen
profile-overview-cake-in-days = Kuchentag in { $days } Tagen
profile-overview-your-twitch = Dein Twitch
profile-overview-their-twitch = Twitch von { $name }
profile-overview-hours-watched = Geschaute Stunden
# Short unit after the number of hours watched
profile-overview-hours-unit = Std.
profile-overview-tap-for-another = tippen für einen neuen
profile-overview-account-recap = Konto & Rückblick
profile-overview-twitch-account = Twitch-Konto
profile-overview-twitch-age = Twitch-Alter
profile-overview-joined = Beigetreten am { $date }
profile-overview-unknown = Unbekannt
profile-overview-followers = Follower
profile-overview-account-type = Kontotyp
profile-overview-account-staff = Twitch-Mitarbeiter
profile-overview-account-partner = Partner
profile-overview-account-affiliate = Affiliate
profile-overview-account-viewer = Zuschauer
profile-overview-lifetime = Insgesamt in StreamNook
profile-overview-all-time-activity = Aktivität insgesamt
profile-overview-channel-points = Kanalpunkte
profile-overview-across-channels = in { $count ->
        [one] { $count } Kanal
       *[other] { $count } Kanälen
    }
profile-overview-start-tracking = Schau einen Stream, um das Zählen zu starten
profile-overview-messages-sent = Gesendete Nachrichten
profile-overview-into-the-void = ins Nichts
profile-overview-streams-watched = Geschaute Streams
profile-overview-subs-gifted = Verschenkte Abos
profile-overview-drops-claimed = Eingelöste Drops
profile-overview-cosmetics = Kosmetik
profile-overview-cosmetics-caption = { $paints ->
        [one] { $paints } Paint
       *[other] { $paints } Paints
    }, { $badges ->
        [one] { $badges } Abzeichen
       *[other] { $badges } Abzeichen
    }, { $owned } StreamNook
profile-overview-favorite-channel = Lieblingskanal
profile-overview-favorite-hours = { $hours } Std. geschaut
profile-overview-most-points = Meiste Punkte
profile-overview-points-banked = Kanalpunkte gespart
profile-overview-member-rank = Mitgliedsrang
profile-overview-member = StreamNook-Mitglied
profile-overview-accolades = Auszeichnungen
profile-overview-accolades-unlocked = { $earned } / { $total } freigeschaltet
profile-overview-show-fewer = Weniger anzeigen
profile-overview-show-all = Alle { $total } anzeigen ({ $locked } gesperrt)
profile-settings-chat-color-failed = Chatfarbe konnte nicht geändert werden: { $error }
profile-settings-capture-stats = ({ $frames ->
        [one] { $frames } Bild
       *[other] { $frames } Bilder
    }, { $fps } fps)
# { $stats } is a short note such as "(120 frames, 30 fps)", or empty
profile-settings-copied-gif = Profil-GIF in die Zwischenablage kopiert{ $stats }
profile-settings-copied-image = Profilbild in die Zwischenablage kopiert{ $stats }
profile-settings-saved-gif = Profil-GIF in Downloads gespeichert{ $stats }
profile-settings-saved-image = Profilbild in Downloads gespeichert{ $stats }
profile-settings-capture-failed = Profil konnte nicht aufgenommen werden
profile-settings-tier-aura = Rang-Aura
profile-settings-7tv-paint = 7TV-Paint
profile-settings-unlocked-by-named = Freigeschaltet mit der Auszeichnung „{ $name }“
profile-settings-unlocked-by-accolade = Freigeschaltet mit einer Auszeichnung
profile-settings-subscriber-atmosphere = Abonnenten-Atmosphäre
profile-settings-waiting = Dein Profil erscheint, sobald Twitch antwortet.
profile-settings-sign-in-prompt = Melde dich an, um deine Twitch-Abzeichen, 7TV-Kosmetik und deine StreamNook-Identität zu verwalten.
profile-settings-sign-in-twitch = Mit Twitch anmelden
profile-settings-copy-still = Als Standbild kopieren
profile-settings-copy-animated = Als animiertes WebP kopieren
profile-settings-nothing-animated = Auf dieser Karte bewegt sich nichts
profile-settings-tab-overview = Übersicht
profile-settings-tab-customize = Anpassen
profile-settings-go-to-channel = Zu deinem Kanal
profile-settings-your-chat = Dein Chat
profile-settings-avatar-alt = Profilbild
profile-settings-paint-tooltip = Paint: { $name }
# Abbreviation for "number" printed before the member number on the profile card
profile-settings-number-sign = Nr.
profile-settings-customize-intro = Gestalte deine Identität. Wähle, was im Chat neben deinem Namen erscheint.
profile-settings-show-live-preview = Live-Vorschau zeigen
profile-settings-recording = Dein Profil wird aufgenommen…
profile-settings-finalizing = Wird abgeschlossen…
profile-settings-keep-visible = Lass dieses Fenster sichtbar: Wenn du die App wechselst oder die Karte verdeckst, erscheint das in der Aufnahme.
profile-settings-private-view = Das ist deine private Ansicht. Deine ausgeblendeten Bereiche werden hier trotzdem angezeigt. Öffne die Live-Vorschau, um genau zu sehen, was andere Mitglieder sehen.
profile-settings-badges-and-paints = Abzeichen und Paints
profile-settings-badges-and-paints-note = Wähle, was im Chat neben deinem Namen erscheint.
profile-settings-no-matches = Nichts passt zu „{ $query }“.
profile-settings-open-sn-badges = StreamNook-Abzeichen öffnen
profile-settings-badges = Abzeichen
profile-settings-wear-no-sn-badge = Kein StreamNook-Abzeichen tragen
profile-settings-how-subscription = Gehört zu einem StreamNook-Abo.
profile-settings-how-donation = Gehört zu einer Spende an StreamNook.
profile-settings-how-not-earned = Noch nicht erhalten.
profile-settings-fund-prompt = Sammelst du gern Abzeichen oder zeigst deinen Status?
profile-settings-fund-button = Chaos unterstützen
profile-settings-chat-clients = Chat-Clients
profile-settings-open-twitch-profile = Dein Twitch-Profil öffnen
profile-settings-refresh-twitch-badges = Deine Twitch-Abzeichen aktualisieren
profile-settings-global-badges = Globale Abzeichen
profile-settings-loading-badges = Abzeichen werden geladen…
profile-settings-no-badges = Keine Abzeichen verfügbar
profile-settings-chat-color = Chatfarbe
# { $color } is a hex color code such as #FF4500
profile-settings-custom-color = Eigene { $color }
profile-settings-edit-7tv = Deine 7TV-Kosmetik bearbeiten
profile-settings-connected = Verbunden
profile-settings-connecting = Verbindung wird hergestellt…
profile-settings-connect-to-edit = Zum Bearbeiten verbinden
profile-settings-paints = Paints
profile-settings-paint-connect = { $name }: zum Bearbeiten verbinden
profile-settings-your-look = Dein Look
profile-settings-your-look-note = Der Hintergrund deines Profils und eine Atmosphäre, die Profil und Chat gestaltet.
profile-settings-background = Profilhintergrund
profile-settings-background-desc = Nur dein Profilhintergrund. Die Rang-Aura ist kostenlos; dein ausgerüsteter 7TV-Paint ist ein Supporter-Vorteil. Ein Paint ändert nur den Hintergrund, nicht deinen Chat.
profile-settings-get-subscriber = Abonnent werden
profile-settings-get-supporter = Supporter werden
profile-settings-atmospheres = Atmosphären
profile-settings-atmospheres-desc = Ein Abonnenten-Vorteil und das Gesamtpaket: Eine Atmosphäre gestaltet dein Profil UND schmückt deine Chatnachrichten mit demselben animierten Look. Tippe auf die aktive, um sie zu entfernen.
profile-settings-hidden-challenge = Verborgene Herausforderung
profile-settings-accolade = Auszeichnung
profile-settings-active = Aktiv
profile-settings-major-medallion = Major-Medaillon
profile-settings-gilded-plaque = Vergoldete Plakette
profile-settings-enable-option = { $name } einschalten
profile-settings-disable-option = { $name } ausschalten
profile-settings-tier-subscriber = Abonnent
profile-settings-tier-supporter = Supporter
profile-settings-show-in-chat = In meinen Chatnachrichten zeigen
profile-settings-show-in-chat-desc = Schalte das aus, damit deine Atmosphäre nur auf deinem Profil und der Hover-Karte erscheint.
profile-settings-hide-atmosphere = Deine Atmosphäre im Chat ausblenden
profile-settings-show-atmosphere = Deine Atmosphäre im Chat zeigen
profile-settings-privacy = Datenschutz
profile-settings-visibility = Profilsichtbarkeit
profile-settings-visibility-desc = Wähle, was in deinem öffentlichen Profil erscheint, hier und auf streamnook.app. Deine Kanalpunkte, Drops, Abos und Ausgaben bleiben immer privat.
profile-settings-hide-stat = { $name } ausblenden
profile-settings-show-stat = { $name } anzeigen
reminders-settings-unit-seconds = Sekunden
reminders-settings-unit-minutes = Minuten
reminders-settings-unit-hours = Stunden
reminders-settings-fewer-times = Seltener
reminders-settings-more-times = Öfter
reminders-settings-hide-reference = Hilfe ausblenden
reminders-settings-show-reference = Hilfe anzeigen
reminders-settings-intro = Schreibe in deinem Namen eine Nachricht in den Chat eines Streamers, um ihn an etwas zu erinnern: per wiederholtem Timer, nach einer Verzögerung, zu einer festen Uhrzeit, sobald der Stream eine bestimmte Laufzeit erreicht, oder wenn ein Stichwort im Chat auftaucht. Mit <tag>/remind now <Nachricht></tag> löst du eine Erinnerung auch sofort aus.
reminders-settings-open-automations = In Automationen öffnen
reminders-settings-triggers-heading = Die fünf Auslöser
reminders-settings-trigger-interval-desc = schreibt per wiederholtem Timer (beliebig, bis hinunter zu Sekunden), solange du in diesem Chat bist.
reminders-settings-trigger-delay-desc = schreibt einmal, eine festgelegte Zeit (Sekunden, Minuten oder Stunden) nachdem du dem Chat beigetreten bist.
reminders-settings-trigger-time-desc = schreibt einmal am Tag zu einer festen Uhrzeit (24 Stunden, deine Ortszeit).
reminders-settings-trigger-uptime-desc = schreibt einmal, wenn der Stream, den du schaust, eine bestimmte Zeit live ist.
reminders-settings-trigger-keyword-desc = schreibt, wenn eine Chatnachricht zu einem Wort oder einer Wendung passt, die du festlegst.
reminders-settings-repeat-heading = Mehrfach schreiben
# The bold word is the name of the Repeat control below, so it must match reminders-settings-repeat
reminders-settings-repeat-body = Erhöhe <b>Wiederholen</b>, um dieselbe Zeile mehrmals hintereinander zu schreiben, damit der Streamer sie wirklich bemerkt. Die Kopien enthalten ein unsichtbares Zeichen, damit Twitch sie nicht als Duplikate ablehnt, und sehen im Chat identisch aus.
reminders-settings-placeholders-heading = Automatisch eingesetzte Teile in der Nachricht
reminders-settings-placeholders-intro = Dieselben Platzhalter wie bei eigenen Befehlen. Praktisch, um den Streamer mit @ zu erwähnen:
reminders-settings-placeholder-channel = der Name des Streamers
reminders-settings-placeholder-uptime = wie lange er schon live ist, zum Beispiel <b>2h 14m</b>
reminders-settings-placeholder-title = der aktuelle Titel
reminders-settings-placeholders-note = Stream-Platzhalter bleiben leer, wenn ein angehefteter Kanal gerade nicht von dir geschaut wird.
reminders-settings-chat-heading = Eine direkt im Chat erstellen
# The words inside the tags are command syntax typed into chat and stay as they are; only the sample message and the <word> stand-in are translated
reminders-settings-chat-body = Tippe <tag>/remind every 20m Discord bewerben</tag>, um eine zu erstellen, ohne die Einstellungen zu öffnen. Es funktioniert auch mit <tag>in 30m</tag>, <tag>at 21:00</tag>, <tag>uptime 2h</tag>, <tag>on <Wort></tag> und <tag>now</tag>. Mit <tag>x3</tag> an beliebiger Stelle schreibst du sie dreimal.
reminders-settings-empty = Noch keine Erinnerungen.
reminders-settings-add-first = Erste Erinnerung hinzufügen
reminders-settings-add-another = Weitere Erinnerung hinzufügen
reminders-settings-disable = Erinnerung ausschalten
reminders-settings-enable = Erinnerung einschalten
reminders-settings-name-placeholder = Name der Erinnerung (optional)
reminders-settings-name-label = Name der Erinnerung
reminders-settings-delete = Erinnerung löschen
reminders-settings-message-label = Nachricht
# The three values are placeholders written in curly braces that the app fills in when it posts; they stay as given
reminders-settings-message-placeholder = Was im Chat geschrieben wird. Unterstützt { $channel }, { $uptime }, { $title }.
reminders-settings-post-every = Schreiben alle
reminders-settings-post-once = Einmal schreiben,
# Follows a number and a unit (seconds, minutes or hours): "Post once, 30 minutes after I join"
reminders-settings-after-join = nach meinem Beitritt
reminders-settings-post-at = Schreiben um
reminders-settings-each-day = jeden Tag (24 Stunden, Ortszeit)
reminders-settings-post-when-live = Schreiben, wenn live seit
reminders-settings-keyword-placeholder = Wort oder Wendung, auf die geachtet wird
reminders-settings-match = Passt, wenn die Nachricht
reminders-settings-match-contains = das Stichwort enthält
reminders-settings-match-word = das Stichwort als ganzes Wort enthält
reminders-settings-match-exact = genau dem Stichwort entspricht
reminders-settings-from = Absender:
reminders-settings-from-anyone = jeder
reminders-settings-from-streamer = der Streamer
reminders-settings-from-mods = Mods oder Streamer
reminders-settings-at-most-once = Höchstens einmal alle
reminders-settings-repeat = Wiederholen
# Follows the repeat count: "Repeat 3 times"
reminders-settings-repeat-times = { $count ->
        [one] Mal
       *[other] Mal
    }

# Settings: reorder lists, saved filters, themes, user lists, support, subscriptions and small pickers
reorder-list-how-to-click = Mit der Leertaste aufnehmen, mit den Pfeiltasten verschieben, mit der Leertaste ablegen, mit Escape abbrechen. Klicke zwei Griffe an, um sie zu tauschen.
reorder-list-how-to-tap = Mit der Leertaste aufnehmen, mit den Pfeiltasten verschieben, mit der Leertaste ablegen, mit Escape abbrechen. Tippe zwei Griffe an, um sie zu tauschen.
reorder-list-grip-tooltip = Ziehen oder zum Tauschen klicken
reorder-list-grip-swap-with = Mit { $name } tauschen
reorder-list-grip-move = { $name } verschieben, Position { $position } von { $total }
reorder-state-picked = { $name } aufgenommen, Position { $position } von { $total }.
reorder-state-moved = { $name } auf Position { $position } von { $total } verschoben.
reorder-state-dropped = { $name } auf Position { $position } von { $total } abgelegt.
reorder-state-restored = Verschieben abgebrochen. { $name } steht wieder auf Position { $position } von { $total }.
reorder-state-selected = { $name } ausgewählt. Wähle eine andere Zeile zum Tauschen.
reorder-state-swapped = { $name } und { $other } getauscht. { $name } steht auf Position { $position } von { $total }.
reorder-state-swap-canceled = Tausch abgebrochen.
saved-filters-preset-mods-only = Nur Mods
saved-filters-preset-subs-only = Nur Abonnenten
saved-filters-preset-vips-and-mods = VIPs und Mods
saved-filters-preset-mentions-and-highlights = Erwähnungen und Hervorhebungen
saved-filters-preset-redemptions = Einlösungen
saved-filters-preset-links = Links
saved-filters-preset-events-only = Nur Ereignisse
saved-filters-preset-no-commands = Keine Befehle
saved-filters-empty = Noch keine Filter. Starte mit einer Vorlage oder schreibe einen eigenen Ausdruck, zum Beispiel <code>{ $example1 }</code>, <code>{ $example2 }</code>, <code>{ $example3 }</code>.
saved-filters-disable = Filter deaktivieren
saved-filters-enable = Filter aktivieren
saved-filters-name-placeholder = Filtername
saved-filters-remove = Filter entfernen
saved-filters-unsupported = StreamNook hat noch keine Daten für { $fields }; diese gelten als leer.
saved-filters-new = Neuer Filter
saved-filters-presets = Vorlagen:
section-nav-settings-sections = Einstellungsbereiche
section-nav-page-sections = Bereiche auf dieser Seite
smiley-style-picker-label = Smiley-Stil
smiley-style-faces-of = Gesichter: { $name }
smiley-style-faces = Gesichter
smiley-style-set-fallback = Smiley-Set
smiley-style-tile-prime = { $name }, öffnet Twitch Prime
smiley-style-open-failed = Dein Browser konnte nicht geöffnet werden.
smiley-style-switch-failed = Twitch hat deinen Smiley-Stil nicht geändert. Versuche es gleich noch einmal.
spellcheck-dictionary-update-failed = Das Wörterbuch konnte nicht aktualisiert werden.
spellcheck-dictionary-intro = Wörter, die du der Rechtschreibprüfung beigebracht hast. Sie werden automatisch ergänzt, wenn du im Chat bei einem Wort „Zum Wörterbuch hinzufügen“ wählst.
spellcheck-dictionary-add-placeholder = Wort hinzufügen
spellcheck-dictionary-add-word = Wort hinzufügen
spellcheck-dictionary-remove-word = { $word } entfernen
badge-order-sync-stale = Die Abzeichen-Reihenfolge wurde in einem anderen Fenster geändert.
badge-order-sync-order-error = Die Abzeichen-Reihenfolge konnte nicht gespeichert werden.
badge-order-sync-hidden-error = Die Abzeichen-Dienste konnten nicht gespeichert werden.
badge-order-editor-platform-badges = Plattform-Abzeichen
badge-order-editor-reset = Abzeichen-Reihenfolge zurückgesetzt.
settings-opt-dynamic-island = Dynamic Island
settings-opt-toast = Popup
settings-opt-toast-sound = Popup + Ton
settings-desc-highlights-for-streamnook-members-in-3982 = Hervorhebungen für StreamNook-Mitglieder im Chat und Benachrichtigungen, wenn sie in deinen anderen geöffneten Kanälen schreiben.
settings-desc-tells-you-when-another-streamnook-b052 = Sagt dir Bescheid, wenn ein anderes StreamNook-Mitglied in einem Kanal schreibt, den du geöffnet hast, aber gerade nicht ansiehst, damit du direkt dorthin springen kannst.
settings-row-chat-translation = Chat-Übersetzung
settings-desc-chat-is-translated-on-this-e541 = Der Chat wird auf diesem Gerät übersetzt, daher wird keine Chatzeile irgendwohin gesendet. Heruntergeladen werden nur die Sprachdateien, vom StreamNook-Server.
settings-desc-a-language-downloads-the-first-3da5 = Eine Sprache wird beim ersten Bedarf heruntergeladen, und nichts von dem, was du liest, wird mit der Anfrage gesendet. Die vorhandenen Sprachen siehst und entfernst du unter Chat > Chat-Übersetzung.
subscriptions-section-gift = Geschenkt
subscriptions-section-tier = Stufe { $tier }
subscriptions-section-title = Abonnements
subscriptions-section-channel-count = { $count ->
    [one] { $count } Kanal
   *[other] { $count } Kanäle
}
subscriptions-section-twitch-subscriptions = Twitch-Abonnements
subscriptions-section-loading = Deine Abonnements werden geladen…
subscriptions-section-none = Keine Abonnements gefunden.
subscriptions-section-poured = In Twitch geflossen
subscriptions-section-estimated = geschätzt über { $count ->
    [one] { $shown } Monat
   *[other] { $shown } Monate
}
subscriptions-section-estimate-note = Stufenpreis mal deine Gesamtmonate als Abonnent in jedem Kanal. Aktives Prime und Geschenke sind ausgenommen; frühere Abos werden zum Stufenpreis gezählt (ihr Prime- und Geschenkstatus ist nicht abrufbar). Es wird von US-Preisen ausgegangen, sieh die Zahl also als Richtwert.
subscriptions-section-paid = { $count } bezahlt
subscriptions-section-gifted = { $count } geschenkt
subscriptions-section-past = { $count } beendet
subscriptions-section-hide = Kanäle ausblenden
subscriptions-section-show-all = { $count ->
    [one] Kanal anzeigen
   *[other] Alle { $count } Kanäle anzeigen
}
subscriptions-section-ended = { $label } (beendet)
# Short for months, after a number
subscriptions-section-months-short = { $count } Mon.
support-settings-community = Community
support-settings-join-title = Tritt der Community bei
support-settings-join-copy = Hol dir Hilfe, wünsch dir Funktionen, erfahre von Neuigkeiten und tausch dich mit anderen StreamNook-Nutzern aus.
support-settings-online = <n>{ $count }</n> online
support-settings-members = <n>{ $count }</n> Mitglieder
support-settings-join-discord = Dem Discord beitreten
support-settings-device-version = { $name } · Version { $version }
support-settings-logs-saved = In deinem Downloads-Ordner gespeichert.
support-settings-logs-empty = Bisher wurde nichts protokolliert.
support-settings-logs-failed = Die Protokolle konnten nicht abgerufen werden. Versuche es erneut.
support-settings-save-to-downloads = In Downloads speichern
support-settings-open-logs-folder = Protokollordner öffnen
support-settings-read-it = Lesen
theme-creator-edit-title = Design bearbeiten
theme-creator-create-title = Eigenes Design erstellen
theme-creator-subtitle = Passe jede Farbe an und gestalte dein perfektes Aussehen
theme-creator-name = Designname
theme-creator-name-placeholder = Mein eigenes Design
theme-creator-base = Mit Basisdesign beginnen
theme-creator-base-label = Basisdesign
theme-creator-reset-tooltip = Auf Basisdesign zurücksetzen
theme-creator-glass-effect = Glaseffekt
# { $value } is a percentage
theme-creator-glass-opacity = Glasdeckkraft: { $value }
theme-creator-glass-hover-opacity = Glasdeckkraft bei Hover: { $value }
theme-creator-glass-active-opacity = Glasdeckkraft bei Auswahl: { $value }
theme-creator-delete = Design löschen
theme-creator-update = Design aktualisieren
theme-creator-save = Design speichern
theme-creator-preview-note = ✨ Änderungen werden live angezeigt. Speichere, um dein Design zu behalten.
theme-creator-section-core = Grundfarben
theme-creator-section-surface = Flächenfarben
theme-creator-section-text = Textfarben
theme-creator-section-accent = Akzentfarben
theme-creator-section-border = Rahmenfarben
theme-creator-section-semantic = Statusfarben
theme-creator-section-scrollbar = Scrollleiste
theme-creator-section-highlight = Hervorhebungsfarben
theme-creator-color-background = Hintergrund
theme-creator-color-background-secondary = Hintergrund (sekundär)
theme-creator-color-background-tertiary = Hintergrund (tertiär)
theme-creator-color-surface = Fläche
theme-creator-color-surface-hover = Fläche (Hover)
theme-creator-color-surface-active = Fläche (aktiv)
theme-creator-color-text-primary = Text (primär)
theme-creator-color-text-secondary = Text (sekundär)
theme-creator-color-text-muted = Text (gedämpft)
theme-creator-color-accent = Akzent
theme-creator-color-accent-hover = Akzent (Hover)
theme-creator-color-accent-muted = Akzent (gedämpft)
theme-creator-color-border = Rahmen
theme-creator-color-border-light = Rahmen (hell)
theme-creator-color-border-subtle = Rahmen (dezent)
theme-creator-color-success = Erfolg
theme-creator-color-warning = Warnung
theme-creator-color-error = Fehler
theme-creator-color-info = Info
theme-creator-color-scrollbar-thumb = Scrollleiste (Griff)
theme-creator-color-scrollbar-track = Scrollleiste (Bahn)
theme-creator-color-pink = Rosa
theme-creator-color-purple = Lila
theme-creator-color-blue = Blau
theme-creator-color-cyan = Cyan
theme-creator-color-green = Grün
theme-creator-color-yellow = Gelb
theme-creator-color-orange = Orange
theme-creator-color-red = Rot
theme-settings-font-loading = { $family } wird geladen…
theme-settings-font-not-found = Keine Google-Schrift mit dem Namen { $family }
theme-settings-font-unreachable = Google Fonts ist nicht erreichbar. Versuche es erneut, wenn du online bist.
theme-settings-edit-named = { $name } bearbeiten
theme-settings-edit-theme = Design bearbeiten
theme-settings-custom-font-tip-phone = Gib eine beliebige kostenlose Schrift von Google Fonts ein.
theme-settings-custom-font-tip-desktop = Gib einen beliebigen Schriftnamen ein. Kostenlose Schriften werden automatisch geladen, und auf diesem PC installierte Schriften funktionieren auch.
theme-settings-font-name = Schriftname
theme-settings-font-placeholder = z. B. Poppins
theme-settings-font-aria = Name der eigenen Schrift
theme-settings-font-help-phone = Jede kostenlose Schrift von fonts.google.com funktioniert, gib einfach den genauen Namen ein. Nach dem ersten Mal bleibt sie auf diesem Handy gespeichert.
theme-settings-font-help-desktop = Jede kostenlose Schrift von fonts.google.com funktioniert, gib einfach den genauen Namen ein. Auch auf diesem PC installierte Schriften funktionieren, ganz ohne Download.
theme-settings-custom-color = Eigene Farbe
title-bar-tuck-preview-caption = die Leiste kommt zurück, sobald der Zeiger den oberen Rand erreicht
top-emotes-section-title = Top-Emotes
top-emotes-section-summary = { $unique ->
    [one] { $uniqueShown } Emote
   *[other] { $uniqueShown } Emotes
} · { $totalShown }-mal verwendet
top-emotes-section-most-used = im Chat am häufigsten verwendet
top-emotes-section-empty = Schreib im Chat, damit deine meistgenutzten Emotes erfasst werden.
user-commands-settings-hide-reference = Referenz ausblenden
user-commands-settings-show-reference = Referenz anzeigen
user-commands-settings-intro-phone = Lege eigene Befehle fest. Ein Auslöser „lurk“ mit dem Text „Ich lurke, bin gleich zurück“ bedeutet: Wenn du /lurk eingibst, wird stattdessen dieser Text gesendet.
user-commands-settings-intro = Lege eigene Befehle fest. Ein Auslöser <code>lurk</code> mit der Erweiterung <code>Ich lurke, bin gleich zurück</code> bedeutet: Wenn du <code>/lurk</code> eingibst, wird stattdessen diese Nachricht gesendet.
user-commands-settings-words-title = Wörter aus der Eingabe
user-commands-settings-words-numbered = Alles, was nach deinem Befehl getippt wird, wird nummeriert. Wenn du einen Befehl <tag>so</tag> anlegst und jemand <tag>/so jane ist toll</tag> eingibt, dann ist <tag>{ $one }</tag> gleich <b>jane</b>, <tag>{ $two }</tag> gleich <b>ist</b> und <tag>{ $three }</tag> gleich <b>toll</b>.
user-commands-settings-words-onward = Für alles ab einem bestimmten Wort nutze <tag>{ $twoPlus }</tag> (ergibt <b>ist toll</b>) oder <tag>{ $star }</tag> (ergibt <b>jane ist toll</b>, wie <tag>{ $onePlus }</tag>).
user-commands-settings-auto-title = Automatisch eingesetzte Infos
user-commands-settings-auto-note = Diese werden automatisch ersetzt. Du musst nichts tippen.
user-commands-settings-token-user = dein Anzeigename
user-commands-settings-token-user-id = deine numerische Twitch-ID
user-commands-settings-token-channel = der Kanal, den du gerade ansiehst
user-commands-settings-token-channel-id = die numerische Twitch-ID dieses Kanals
user-commands-settings-token-stream-title = der Titel des Streamers
user-commands-settings-token-stream-game = die Kategorie des Streamers
user-commands-settings-token-stream-uptime = wie lange der Stream schon läuft, zum Beispiel <b>2 Std. 14 Min.</b>
user-commands-settings-auto-offline = Die Stream-Werte bleiben leer, wenn der Kanal offline ist.
user-commands-settings-literal-title = Ein wörtliches { $open } oder { $close } senden
user-commands-settings-literal-body = Verdopple sie. <tag>{ $openTwice }</tag> sendet ein einzelnes <tag>{ $open }</tag>, und <tag>{ $closeTwice }</tag> sendet ein einzelnes <tag>{ $close }</tag>.
user-commands-settings-examples-title = Beispiele
user-commands-settings-example-shoutout = Auslöser <tag>so</tag> mit der Erweiterung <tag>Shoutout an @{ $one }, folge dem Kanal auf twitch.tv/{ $one }</tag>.
user-commands-settings-example-shoutout-result = Wenn du <tag>/so jane</tag> eingibst, wird <b>Shoutout an @jane, folge dem Kanal auf twitch.tv/jane</b> gesendet.
user-commands-settings-example-title = Auslöser <tag>title</tag> mit der Erweiterung <tag>{ $title } (spielt { $game }, live seit { $uptime })</tag>.
user-commands-settings-example-title-result = Wenn du <tag>/title</tag> eingibst, werden der aktuelle Titel, das Spiel und die Laufzeit gesendet. Nach dem Auslöser sind keine Wörter nötig.
user-commands-settings-example-day = Auslöser <tag>day</tag> mit der Erweiterung <tag>Hab einen { $onePlus } Tag!</tag>.
user-commands-settings-example-day-result = Wenn du <tag>/day richtig richtig schönen</tag> eingibst, wird <b>Hab einen richtig richtig schönen Tag!</b> gesendet.
user-commands-settings-checkboxes-title = Die zwei Kontrollkästchen bei jedem Befehl
user-commands-settings-checkbox-slash = <b>Führenden / verlangen</b> ist standardmäßig an. Schalte es aus, damit der Auslöser auch in normalen Nachrichten ohne Schrägstrich funktioniert. Bei einem Auslöser <tag>lurk</tag> und ausgeschalteter Option genügt es, <b>lurk</b> zu tippen, und deine Nachricht wird gesendet.
user-commands-settings-checkbox-suffix = <b>Auch am Nachrichtenende erkennen</b> löst zusätzlich aus, wenn der Auslöser das letzte Wort einer Nachricht ist. Praktisch für Kürzel am Ende deiner Sätze.
user-commands-settings-empty = Noch keine eigenen Befehle.
user-commands-settings-add-first = Ersten Befehl hinzufügen
user-commands-settings-warn-overrides = „/{ $trigger }“ ist auch ein eingebauter Befehl. Deiner wird stattdessen ausgeführt.
user-commands-settings-warn-built-in = Der Auslöser „/{ $trigger }“ ist ein eingebauter Befehl und wird nicht ausgelöst.
user-commands-settings-warn-duplicate = Ein anderer Befehl verwendet bereits „/{ $trigger }“. Nur der erste wird ausgelöst.
user-commands-settings-disable = Befehl deaktivieren
user-commands-settings-enable = Befehl aktivieren
user-commands-settings-trigger = Auslöser
user-commands-settings-delete = Befehl löschen
user-commands-settings-message-label = Gesendete Nachricht
user-commands-settings-message-placeholder = Was dieser Befehl in den Chat sendet. Unterstützt { $tokens }.
user-commands-settings-description-label = Beschreibung (optional)
user-commands-settings-description-placeholder = Wird in der Auswahl neben dem Befehl angezeigt
user-commands-settings-require-slash = Führenden <code>/</code> verlangen
user-commands-settings-also-match-end = Auch am Nachrichtenende erkennen
user-commands-settings-add-another = Weiteren Befehl hinzufügen
user-highlights-settings-empty = Noch keine Nutzer-Hervorhebungen.
user-highlights-settings-add-first = Ersten Nutzer hinzufügen
user-highlights-settings-disable = Nutzer-Hervorhebung deaktivieren
user-highlights-settings-enable = Nutzer-Hervorhebung aktivieren
user-highlights-settings-color = Hervorhebungsfarbe
user-highlights-settings-delete = Nutzer-Hervorhebung löschen
user-highlights-settings-keep-tinted = Eingefärbt lassen
user-highlights-settings-label-prefix = Nutzer-Hervorhebung
user-highlights-settings-add-another = Weiteren Nutzer hinzufügen
user-overrides-settings-empty-click = Noch keine Überschreibungen. Klicke im Chat auf den Namen eines Nutzers, um seine Profilkarte zu öffnen, und lege dort einen Spitznamen fest.
user-overrides-settings-empty-tap = Noch keine Überschreibungen. Tippe im Chat auf den Namen eines Nutzers, um seine Profilkarte zu öffnen, und lege dort einen Spitznamen fest.
user-overrides-settings-no-nickname = (kein Spitzname)
user-overrides-settings-clear = Überschreibung für { $name } entfernen

# Settings > Automations: rule editor, rules list, Try a message
labels-section-in-chat = Im Chat
labels-section-moderate = Moderieren
labels-section-just-for-you = Nur für dich
labels-help-reply = Auf die auslösende Nachricht antworten
labels-help-send = Eine Zeile in diesem oder einem anderen Chat
labels-help-whisper = Eine private Nachricht
labels-help-announce = Eine farbige Ankündigung
labels-help-command = Titel, Kategorie, Marker und mehr
labels-help-shoutout = Shoutout für die auslösende Person
labels-help-pin = Die Nachricht anheften
labels-help-timeout = Den Absender mit einem Timeout belegen
labels-help-delete = Die Nachricht löschen
labels-help-notify = Eine Karte hier oder eine Systembenachrichtigung
labels-help-speak = Auf diesem Gerät laut vorlesen
labels-help-highlight = Die Nachricht in deinem Chat einfärben
labels-help-log = In die Aktivität oder in eine Datei schreiben
labels-help-wait = Vor dem nächsten Schritt pausieren
labels-help-join-chat = Einen Chat für Regeln verbunden halten
labels-help-leave-chat = Einen Chat nicht mehr verbunden halten
labels-role-broadcaster = Der Streamer
labels-role-moderator = Moderatoren
labels-role-vip = VIPs
labels-role-subscriber = Abonnenten
labels-role-viewer = Alle anderen
labels-event-sub = Neue Abos
labels-event-resub = Resubs
labels-event-gift = Geschenkte Abos
labels-event-gift-bomb = Gift-Bombs
labels-event-raid = Raids
labels-event-cheer = Cheers
labels-event-announcement = Ankündigungen
labels-event-super-chat = Super Chats
labels-event-super-sticker = Super Stickers
labels-event-membership = Neue Mitglieder
labels-event-member-gift = Geschenkte Mitgliedschaften
labels-event-tiktok-gift = Geschenke
labels-event-tiktok-follow = Follows
labels-event-tiktok-share = Weitergaben
labels-action-name-reply = Antworten
labels-action-name-send = Nachricht posten
labels-action-name-notify = Mich benachrichtigen
labels-action-name-speak = Laut vorlesen
labels-action-name-highlight = Nachricht hervorheben
labels-action-name-command = Befehl ausführen
labels-action-name-whisper = Flüstern
labels-action-name-timeout = Timeout verhängen
labels-action-name-delete = Nachricht löschen
labels-action-name-pin = Nachricht anheften
labels-action-name-announce = Ankündigen
labels-action-name-shoutout = Shoutout geben
labels-action-name-join-chat = Chat verbunden halten
labels-action-name-leave-chat = Chat nicht mehr verbunden halten
labels-action-name-wait = Warten
labels-action-name-log = Protokollieren
labels-action-word-reply = Antworten
labels-action-word-send = Posten
labels-action-word-notify = Benachrichtigen
labels-action-word-speak = Sagen
labels-action-word-highlight = Hervorheben
labels-action-word-command = Ausführen
labels-action-word-whisper = Flüstern
labels-action-word-timeout = Timeout verhängen
labels-action-word-delete = Löschen
labels-action-word-pin = Anheften
labels-action-word-announce = Ankündigen
labels-action-word-shoutout = Shoutout geben
labels-action-word-join = Beitreten
labels-action-word-leave = Verlassen
labels-action-word-wait = Warten
labels-action-word-log = Protokollieren
labels-trigger-whisper = Eine Flüsternachricht
labels-trigger-timer = Ab und zu
labels-trigger-clock = Zu einer Uhrzeit
labels-trigger-uptime = Wenn der Stream diese Laufzeit erreicht
labels-trigger-delay = Nachdem der Chat geöffnet wurde
labels-color-blue = Blau
labels-color-green = Grün
labels-color-orange = Orange
labels-color-purple = Lila
rule-editor-trigger-mention = Jemand erwähnt dich
rule-editor-trigger-message = Jemand schreibt bestimmte Wörter
rule-editor-trigger-first-message = Jemand schreibt zum ersten Mal
rule-editor-trigger-channel-event = Jemand abonniert, verschenkt, raidet oder cheert
rule-editor-trigger-badge-drop = Ein neues Twitch-Abzeichen erscheint
rule-editor-trigger-follow = Jemand folgt dir
rule-editor-trigger-reward = Jemand löst eine Belohnung ein
rule-editor-trigger-poll = Du startest eine Umfrage
rule-editor-trigger-prediction = Du startest eine Vorhersage
rule-editor-trigger-live-change = Ein Kanal geht live oder offline
rule-editor-mode-contains = Enthält dies
rule-editor-mode-any-word = Eines dieser Wörter
rule-editor-mode-all-words = Alle diese Wörter
rule-editor-mode-phrase = Diese Wortgruppe
rule-editor-mode-starts-with = Beginnt mit
rule-editor-mode-exact = Die ganze Nachricht
rule-editor-mode-regex = Regulärer Ausdruck
rule-editor-scope-own = Dein Kanal
rule-editor-scope-these = Diese Kanäle
rule-editor-scope-any-open = Jeder geöffnete Chat
rule-editor-scope-watching = Der Stream, den du gerade schaust
rule-editor-min-resub-label = Resub-Monate
rule-editor-min-resub-suffix = Monate oder mehr
rule-editor-min-gift-bomb-label = Größe des Gift-Bombs
rule-editor-min-gift-bomb-suffix = Geschenke oder mehr
rule-editor-min-raid-label = Raid-Größe
rule-editor-min-raid-suffix = Zuschauer oder mehr
rule-editor-min-cheer-label = Cheer-Größe
rule-editor-min-cheer-suffix = Bits oder mehr
rule-editor-platforms-hint-social = Regeln für YouTube und TikTok können dich benachrichtigen, protokollieren oder vorlesen.
rule-editor-platforms-hint-posts = Eine Regel, die postet, läuft auf einer Plattform.
rule-editor-platforms-hint-many = Wähle alle Plattformen, die sie beobachten soll.
rule-editor-fix-fields = Korrigiere die markierten Felder, um zu speichern.
rule-editor-scope-hint-other = Regeln posten in fremden Chats nur, solange „In anderen Kanälen posten“ eingeschaltet ist.
rule-editor-scope-hint-tray = Antwortet weiter in Chats, die du geöffnet hattest, wenn ein Fenster in den Infobereich geschlossen wird.
rule-editor-summary-skips = Überspringt { $count }
rule-editor-summary-only =
    { $count ->
        [one] Nur { $count } Person
       *[other] Nur { $count } Personen
    }
rule-editor-summary-hours = { $from } bis { $to }
rule-editor-summary-people-hours-chat = Personen zum Überspringen oder Beantworten, Geteilter Chat, Uhrzeiten
rule-editor-summary-people-hours = Personen zum Überspringen oder Beantworten, Uhrzeiten
rule-editor-shared-chat = Geteilter Chat
rule-editor-shared-chat-desc = Antwortet auch auf Nachrichten aus den anderen Kanälen eines geteilten Chats.
rule-editor-pace-per-chat = { $time } pro Chat
rule-editor-pace-per-person = { $time } pro Person
rule-editor-pace-per-hour = höchstens { $count } pro Stunde
rule-editor-back = Automationen
rule-editor-name = Name
rule-editor-name-placeholder = Gib der Regel einen Namen
rule-editor-new-rule-note = Neue Regeln starten im Test, damit du zuerst siehst, was sie tun würden.
rule-editor-use-saved = Gespeicherte Version verwenden
rule-editor-block-when = Wenn
rule-editor-trigger = Auslöser
rule-editor-match = Abgleich
rule-editor-words = Wörter
rule-editor-match-case = Groß-/Kleinschreibung beachten
rule-editor-match-case-desc = Auch Großbuchstaben müssen übereinstimmen.
rule-editor-replies-count = Antworten zählen
rule-editor-replies-count-desc = Eine Antwort auf deine Nachricht zählt als Erwähnung.
rule-editor-first-message-note = Greift bei der ersten Nachricht jeder Person in einem Chat.
rule-editor-events = Ereignisse
rule-editor-block-only-if = Nur wenn
rule-editor-badge-note = In deinem Kanal, nur solange du live bist. Abzeichen-Regeln funktionieren immer so.
rule-editor-platforms = Plattformen
rule-editor-where = Wo
rule-editor-remove-chat = { $name } entfernen
rule-editor-add-channel = Kanal hinzufügen
# Who sent the message: the roles the rule answers to
rule-editor-from-roles = Von
rule-editor-from-roles-hint = Schalte alle aus, um jedem zu antworten.
rule-editor-only-live = Nur wenn live
rule-editor-only-live-desc = Nur solange der Stream in diesem Chat live ist.
rule-editor-only-away = Nur wenn du abwesend bist
rule-editor-only-away-desc-mobile = Abwesenheit stellst du auf der Seite „Automationen“ oder mit /afk ein.
rule-editor-only-away-desc = Abwesenheit stellst du auf der Seite „Automationen“, mit /afk oder über den Infobereich ein.
rule-editor-only-open = Nur in Chats, die du geöffnet hast
rule-editor-only-open-desc = Überspringt Chats, die nur StreamNook für Regeln offen hält. Erinnerungen funktionieren genauso.
rule-editor-more-conditions = Weitere Bedingungen
rule-editor-skip-people = Diese Personen überspringen
rule-editor-skip-people-hint = Namen durch Kommas getrennt.
rule-editor-only-people = Nur diese Personen
rule-editor-only-people-hint = Leer lassen, um jedem zu antworten.
rule-editor-hours-toggle = Nur zu bestimmten Uhrzeiten
rule-editor-hours-toggle-desc = In deiner Ortszeit.
# The time the hours window starts
rule-editor-hours-from = Von
# The time the hours window ends
rule-editor-hours-to = Bis
rule-editor-days = Tage
rule-editor-days-hint = Schalte alle aus für jeden Tag. Ein „Bis“ vor dem „Von“ läuft über Mitternacht hinaus.
rule-editor-pace = Tempo und Abklingzeiten
rule-editor-chat-cooldown = Abklingzeit pro Chat
rule-editor-chat-cooldown-hint = Zeit zwischen zwei Antworten der Regel in einem Chat.
rule-editor-person-cooldown = Abklingzeit pro Person
rule-editor-person-cooldown-hint = Zeit, bis sie derselben Person wieder antwortet.
rule-editor-most-an-hour = Höchstens pro Stunde
rule-editor-longest-wait = Längste Wartezeit
rule-editor-longest-wait-hint = Wie lange sie auf einen freien Moment zum Senden wartet, bevor sie überspringt.
rule-editor-unit-seconds = Sekunden
rule-editor-unit-times = Mal
rule-editor-vary = Wiederholungen variieren
rule-editor-vary-desc = Fügt ein unsichtbares Zeichen hinzu, damit Twitch dieselbe Zeile zweimal hintereinander annimmt.
rule-editor-filter-expression = Filterausdruck
rule-editor-filter-expression-summary = Die Sprache deiner gespeicherten Chat-Filter
rule-editor-block-do = Dann
rule-editor-actions-count = { $count } von { $max }
rule-editor-add-step = Schritt hinzufügen
rule-editor-block-send-as = Senden als
rule-editor-kick-connected = Dein verbundenes Kick-Konto. Tempo und Abklingzeiten zählen darauf.
rule-editor-kick-connect = Verbinde dein Kick-Konto in den Einstellungen, um diese Regel auszuführen.
rule-editor-send-as-note = Tempo und Abklingzeiten zählen auf dem Konto, das spricht.
rule-editor-account-main = { $login } (Hauptkonto)
rule-editor-account-signed-out = { $name } (abgemeldet)
rule-editor-delete-rule = Regel löschen
rule-editor-keep-it = Behalten
rule-editor-saving = Speichert
rule-list-edit = { $name } bearbeiten
rule-list-edit-unnamed = Diese Regel bearbeiten
rule-list-options = Optionen für { $name }
rule-list-options-unnamed = Regeloptionen
rule-list-turn-off = { $name } ausschalten
rule-list-turn-on = { $name } einschalten
try-it-event-sub = Ein neues Abo
try-it-event-resub = Ein Resub
try-it-event-gift = Ein geschenktes Abo
try-it-event-gift-bomb = Ein Gift-Bomb
try-it-event-raid = Ein Raid
try-it-event-cheer = Ein Cheer
try-it-event-announcement = Eine Ankündigung
try-it-amount-months = Monate
try-it-amount-gifts = Geschenke
try-it-amount-viewers = Zuschauer
try-it-amount-bits = Bits
try-it-message = Nachricht
try-it-message-placeholder-mention = @{ $name }, bist du da?
try-it-message-placeholder = Hallo!
try-it-chat = Chat
try-it-chat-placeholder = Kanal
try-it-sent-by = Gesendet von
try-it-sender-placeholder = Zuschauer
try-it-roles = Rollen der Person
try-it-roles-hint = Schalte alle aus für einen normalen Zuschauer.
try-it-first-message = Erste Nachricht hier
try-it-first-message-desc = Als hätten sie hier noch nie geschrieben.
try-it-event = Ereignis
try-it-try-with = Testen mit
try-it-try-with-hint = Ein aktueller Abzeichen-Drop für Abzeichen-Regeln.
try-it-no-badge = Kein Abzeichen
try-it-badge-earnable = { $name } (kann verdient werden)
try-it-badge-announced = { $name } (angekündigt)
try-it-run = Testen
try-it-running = Wird getestet
try-it-nothing-sent = Es wird nichts gesendet, gezählt oder eingelöst.
try-it-no-rules = Du hast noch keine Regeln zum Testen.
try-it-would-act = Würde handeln
try-it-wouldnt-act = Würde nicht handeln
what-changes-title = Was sich ändert
what-changes-intro = Diese Regel wurde aus einer Erinnerung erstellt und startet im Test. Diese Dinge funktionieren jetzt anders.
what-changes-got-it = Verstanden

# iPhone Chat: composer, emote picker, image upload, replies
ios-chat-composer-write-message = Nachricht schreiben
ios-chat-composer-finish-message = Nachricht fertig schreiben
# $name is the person being replied to, with an @ in front
ios-chat-composer-replying-to = Antwort an { $name }
# $text is the text kept aside while a command chip fills the message box
ios-chat-composer-kept = Gemerkt: { $text }
ios-chat-composer-kept-hint = Legt den Text zurück ins Eingabefeld
ios-chat-composer-kept-discard = Gemerkten Text verwerfen
ios-chat-composer-may-not-have-posted = Möglicherweise nicht gesendet
ios-chat-composer-checking-posted = Prüfe, ob sie gesendet wurde…
ios-chat-composer-restore = Wiederherstellen
ios-chat-composer-put-in-box = Ins Feld legen
# $seconds is how long slow mode still holds the next message back
ios-chat-composer-slow-mode-wait = Langsamer Modus: Du kannst in { $seconds } s wieder senden
ios-chat-composer-chat-options = Chat-Optionen
ios-chat-composer-send-again-in =
    { $seconds ->
        [one] In { $seconds } Sekunde erneut senden
       *[other] In { $seconds } Sekunden erneut senden
    }
# $count is the number of bits, $amount the same number written for the reader
ios-chat-composer-cheer-bits =
    { $count ->
        [one] Cheere { $amount } Bit
       *[other] Cheere { $amount } Bits
    }
ios-chat-composer-send = Senden
ios-chat-composer-show-keyboard = Tastatur einblenden
ios-chat-composer-hide-keyboard = Tastatur ausblenden
ios-chat-composer-inbox-close = Posteingang schließen
ios-chat-composer-inbox-new = Posteingang, { $count } neu
ios-chat-composer-inbox = Posteingang
ios-chat-composer-options-new = Chat-Optionen, { $count } neu im Posteingang
ios-chat-composer-kick-waiting = Warte auf deine Anmeldung
ios-chat-composer-kick-sign-in = Bei Kick anmelden, um zu chatten
# $count is how many characters are typed, $limit the most one message can hold
ios-chat-composer-characters = { $count } von { $limit } Zeichen
ios-chat-composer-emote-button-gifs = Emotes, Emoji und GIFs
ios-chat-composer-emote-button = Emotes und Emoji
ios-chat-composer-emote-button-gif-link = Emotes und GIFs, GIF-Link in der Nachricht
# $name is an emote that is trending in this chat
ios-chat-composer-emote-button-gifs-trending = Emotes, Emoji und GIFs, im Trend: { $name }
ios-chat-composer-emote-button-trending = Emotes und Emoji, im Trend: { $name }
# Names a suggestion that is a person in the chat, not an emote
ios-chat-composer-chatter = Chatter
ios-chat-composer-swipe-more = Wischen für mehr, tippen zum Verwenden
ios-chat-composer-tap-to-use = Tippen zum Verwenden
ios-chat-composer-model-restricted = Chat eingeschränkt
# $name is the room the message box writes to
ios-chat-composer-model-message-target = Nachricht an { $name }
ios-chat-composer-model-sent-pinned = Gesendet und angeheftet
# $command is a slash command such as /ban, $why says what went wrong
ios-chat-composer-model-command-failed = { $command } wurde nicht ausgeführt: { $why }
ios-chat-composer-model-not-a-command = { $command } ist hier kein Befehl
ios-chat-composer-model-twitch-only = Befehle funktionieren nur in Twitch-Chats
# Said when a command got no answer at all, after "That command didn't run:"
ios-chat-composer-model-no-answer = keine Antwort
ios-chat-composer-model-command-no-run = Der Befehl wurde nicht ausgeführt: { $why }
ios-chat-composer-model-not-on-iphone = { $command } gibt es auf dem iPhone noch nicht
ios-chat-composer-model-reload-no-stream = /reload: kein aktiver Livestream
ios-chat-composer-model-reloading = Stream und Chat werden neu geladen...
ios-chat-composer-model-send-or-clear = Sende oder lösche zuerst { $command }
ios-chat-emote-picker-favorite-removed = { $name } aus den Favoriten entfernt
ios-chat-emote-picker-favorite-added = { $name } zu den Favoriten hinzugefügt
ios-chat-emote-picker-favorite-failed = Favoriten konnten nicht aktualisiert werden
ios-chat-emote-picker-section-emotes = Emotes
ios-chat-emote-picker-section-images = Bilder
ios-chat-emote-picker-gifs-still-show = GIFs, die andere posten, siehst du weiterhin in deinem Chat.
ios-chat-emote-picker-gifs-load-failed = GIFs konnten nicht geladen werden.
ios-chat-emote-picker-no-gifs = Keine GIFs gefunden
ios-chat-emote-picker-giphy-credit = Bereitgestellt von GIPHY. Ein GIF auszuwählen sendet es direkt in den Chat.
ios-chat-emote-picker-loading-gifs = GIFs werden geladen...
ios-chat-emote-picker-sending = Wird gesendet...
ios-chat-emote-picker-loading-emotes = Emotes werden geladen...
ios-chat-emote-picker-no-emotes = Keine Emotes gefunden
ios-chat-emote-picker-no-emojis = Keine Emojis gefunden
ios-chat-emote-picker-searching = Suche läuft...
ios-chat-emote-picker-no-emoji = Kein Emoji gefunden
# $query is what the person typed in the search box
ios-chat-emote-picker-no-match = Keine Emotes für „{ $query }“ gefunden
# $shown is how many results are drawn, $total how many matched
ios-chat-emote-picker-best-of = Die besten { $shown } von { $total }. Tippe weiter, um die Auswahl einzugrenzen.
ios-chat-emote-picker-show-all-emoji = Alle { $count } Emojis anzeigen
ios-chat-emote-picker-empty-recent = Noch keine zuletzt verwendeten Emotes. Emotes, die du im Chat sendest, erscheinen hier.
ios-chat-emote-picker-empty-favorites = Noch keine Favoriten. Halte ein Emote gedrückt, um es hinzuzufügen.
ios-chat-emote-picker-unfavorite = Aus Favoriten entfernen
ios-chat-emote-picker-favorite = Zu Favoriten hinzufügen
ios-chat-emote-picker-insert = Einfügen
ios-chat-image-upload-change-host = Ändern, wohin Uploads gehen
ios-chat-image-upload-unreadable = Das Bild konnte nicht geöffnet werden.
ios-chat-restriction-timed-out = Du hast in diesem Chat einen Timeout
ios-chat-restriction-banned = Du bist in diesem Chat gebannt
# $time is a countdown such as 4:32
ios-chat-restriction-countdown = Timeout · Du kannst in { $time } wieder chatten
# $reason is the moderator's reason, written by them
ios-chat-restriction-reason = Grund: { $reason }
# $name is the moderator who issued the timeout
ios-chat-restriction-by = Timeout von { $name }
# $count is the number of bits, $amount the same number written for the reader
ios-cheer-bar-cheer-bits =
    { $count ->
        [one] Cheere { $amount } Bit
       *[other] Cheere { $amount } Bits
    }
ios-cheer-not-sent = Dein Cheer mit { $amount } Bits wurde nicht gesendet.
# $why is the reason the room gave
ios-composer-not-sent-line = Deine Nachricht wurde nicht gesendet: { $why }
ios-composer-no-room-toast = Öffne den Stream dieses Kanals, um hier Befehle auszuführen
ios-composer-emote-modifier-next = Modifikator: wirkt auf das nächste Emote
ios-composer-emote-modifier-previous = Modifikator: wirkt auf das vorherige Emote
ios-composer-emote-zero-width = Zero-Width
ios-composer-emote-locked = FFZ-Abo-Effekt: gesperrt
ios-composer-emote-unlisted = Nicht gelistetes 7TV-Emote
# $name is the emote the viewer's own personal emote stands in for
ios-composer-emote-replaced = Stattdessen wird dein persönliches { $name } angezeigt
ios-composer-tab-all = Alle
ios-composer-tab-recent = Zuletzt
ios-composer-tab-favorites = Favoriten
ios-gif-picker-tier-line = Tier-2- und Tier-3-Abonnenten können in diesem Kanal GIFs posten.
ios-gif-picker-unavailable = Die GIFs sind nicht durchgegangen. Versuche es gleich noch einmal.
# $seconds is how long until the next GIF can be sent
ios-gif-picker-slow-down = Nicht so schnell: In { $seconds } s kannst du das nächste GIF senden.
ios-gif-picker-not-sent = Das GIF konnte nicht gesendet werden.
ios-own-line-held = Zur Prüfung durch Moderatoren zurückgehalten
ios-own-line-unconfirmed = Twitch hat nicht geantwortet, die Nachricht wurde vielleicht trotzdem gesendet
# Said after "Not sent:" when slow mode is why the message did not go
ios-own-line-slow-mode-on = der langsame Modus ist an
ios-own-line-messages-held = { $count } Nachrichten zurückgehalten
ios-reply-swipe-hint = Wische bei einer Nachricht nach links, um zu antworten
ios-reply-swipe-hint-short = Zum Antworten nach links wischen
ios-reply-swipe-hint-flipped = Wische bei einer Nachricht nach rechts, um zu antworten
ios-reply-swipe-hint-short-flipped = Zum Antworten nach rechts wischen
ios-reply-thread-original-message = Ursprüngliche Nachricht
ios-reply-thread-scrolled-out-body = (Nachricht ist aus dem Chatverlauf gescrollt)
ios-reply-thread-sheet-title = Antwortverlauf
ios-reply-thread-sheet-no-replies = Noch keine Antworten im Chatverlauf
ios-reply-thread-sheet-jump-hint = Springt im Chat zu dieser Nachricht
ios-reply-thread-sheet-scrolled-out = Weggescrollt
# $name wrote the message and $text is what it says
ios-reply-thread-sheet-label-scrolled-out = { $name }: { $text }, weggescrollt

# iPhone Chat: room, rows, banners, tabs, filters
ios-chat-filters-no-commands-detail = Nachrichten, die mit einem Befehlspräfix beginnen
ios-chat-room-buffer-a-user = ein Nutzer
ios-chat-room-buffer-a-user-capital = Ein Nutzer
ios-chat-room-buffer-message-deleted-reason = Die Nachricht von { $name } wurde gelöscht ({ $reason }).
ios-chat-room-buffer-message-deleted = Die Nachricht von { $name } wurde von einem Moderator gelöscht.
ios-chat-room-buffer-timed-out-for = { $name } hat einen Timeout für { $length } erhalten.
ios-chat-room-buffer-banned = { $name } wurde gebannt.
ios-chat-room-buffer-chat-cleared = Der Chat wurde von einem Moderator geleert.
ios-chat-rooms-models-streak-label =
    { $count ->
        [one] Watch-Serie über { $count } Stream
       *[other] Watch-Serie über { $count } Streams
    }
ios-chat-rooms-models-streak-milestone = Watch-Serie erreicht
ios-chat-rooms-models-gift-sub-from = Geschenk-Abo von { $name }
ios-chat-rooms-models-months-subscribed =
    { $count ->
        [one] { $count } Monat abonniert
       *[other] { $count } Monate abonniert
    }
ios-offline-room-last-live = Zuletzt live { $when }
ios-offline-room-ago-years =
    { $count ->
        [one] vor { $count } Jahr
       *[other] vor { $count } Jahren
    }
ios-offline-room-ago-weeks =
    { $count ->
        [one] vor { $count } Woche
       *[other] vor { $count } Wochen
    }
ios-offline-room-ago-days =
    { $count ->
        [one] vor { $count } Tag
       *[other] vor { $count } Tagen
    }
ios-offline-room-ago-hours =
    { $count ->
        [one] vor { $count } Stunde
       *[other] vor { $count } Stunden
    }
ios-offline-room-ago-minutes =
    { $count ->
        [one] vor { $count } Minute
       *[other] vor { $count } Minuten
    }
ios-offline-room-today = heute
ios-offline-room-next-stream = Nächster Stream { $day } { $time }
ios-offline-room-waiting = { $shown } warten im Chat
ios-streamnook-highlights-toast = { $name } (StreamNook) in #{ $channel }
ios-add-chat-sheet-shows-chat = Zeigt diesen Chat
ios-add-chat-sheet-opens-chat = Öffnet diesen Chat
ios-chat-banners-pinned-label = Angepinnt: { $name }: { $text }
ios-chat-banners-pinned-collapse = Klappt die angepinnten Nachrichten ein
ios-chat-banners-pinned-show = Zeigt die angepinnten Nachrichten
# { $what } is a count of folded badges, such as "3 more badges"
ios-chat-list-view-show-badges = { $what } zeigen
ios-chat-panel-replay = Wiederholung
# { $time } is the point in the video the replayed chat is at
ios-chat-panel-chat-at = Chat bei { $time }
ios-chat-panel-held-moving = Der Chat hat sich beim Tippen bewegt und wurde pausiert. Tippe noch einmal, um zu wählen.
ios-chat-panel-allow-failed = Die Nachricht ließ sich nicht zulassen: { $error }
ios-chat-panel-deny-failed = Die Nachricht ließ sich nicht ablehnen: { $error }
ios-chat-panel-badge-action = Abzeichen: { $name }
ios-chat-panel-fewer-recipients = Weniger Empfänger zeigen
ios-chat-panel-translate-again = Übersetzung erneut versuchen
ios-chat-panel-dismiss-translation = Übersetzungshinweis ausblenden
ios-chat-profile-sheet-inactive = Inaktiv
ios-chat-profile-sheet-footer = Profile passen Darstellung und Ansichtsfilter an, ohne deine Grundeinstellungen zu ändern.
ios-chat-rooms-older-than-buffer = Die Nachricht ist älter als der Chat-Puffer
ios-chat-rooms-collapsed-or-hidden = Die Nachricht ist eingeklappt oder durch die Anzeigeeinstellungen ausgeblendet
ios-chat-rooms-hidden-by-both = Die Nachricht ist durch Filter und das aktive Profil ausgeblendet
ios-chat-rooms-clear-and-default = Leeren & Standard
ios-chat-rooms-hidden-by-filters = Die Nachricht ist durch aktive Filter ausgeblendet
ios-chat-rooms-active-profile = aktives Profil
# { $name } is the name of a chat profile
ios-chat-rooms-hidden-by-profile = Die Nachricht ist durch { $name } ausgeblendet
ios-chat-row-layout-not-sent = Nicht gesendet
# Follows the chatter's name in a row, so it starts with a verb
ios-chat-row-layout-cheered =
    hat { $shown } { $count ->
        [one] Bit
       *[other] Bits
    } gecheert
# Follows the raider's name in a row
ios-chat-row-layout-raiding-with =
    raidet mit { $shown } { $count ->
        [one] Zuschauer
       *[other] Zuschauern
    }!
# Follows the raider's name in a row
ios-chat-row-layout-raiding = raidet!
# Spoken after a list of gift recipients
ios-chat-row-layout-and-more = und { $count } weitere
# Spoken after a chat message that was sent several times in a row
ios-chat-row-layout-repeated = { $count }-mal wiederholt
ios-chat-row-layout-image = Bild
# Label under a Discord server's invite card, next to the number of people online
ios-chat-row-layout-online = Online
# Label under a Discord server's invite card, next to the number of members
ios-chat-row-layout-members = Mitglieder
ios-chat-row-layout-tally-online = { $shown } online
ios-chat-row-layout-tally-members =
    { $count ->
        [one] { $shown } Mitglied
       *[other] { $shown } Mitglieder
    }
ios-chat-row-layout-discord-server = Discord-Server { $name }
ios-chat-row-text-timed-out-for = Timeout · { $length }
ios-chat-session-auto-translate-failed = Die Einstellung für automatische Übersetzung ließ sich nicht aktualisieren
ios-chats-screen-sign-in = Melde dich bei Twitch an, um im Chat zu lesen und zu schreiben.
ios-chats-screen-close = Chats schließen
ios-chats-screen-open-channel = Kanal von { $name } öffnen
ios-mention-jump-gone = Diese Erwähnung ist nicht mehr in den Erwähnungen.
ios-two-chats-switch-chat = Chat wechseln
ios-two-chats-watch-stream = Diesen Stream ansehen
ios-two-chats-second-options = Optionen für den zweiten Chat
ios-two-chats-split = Chat-Aufteilung
ios-two-chats-split-value = { $percent } Prozent oberer Chat
ios-two-chats-typing-in-named = { $name }, hier wird getippt
ios-two-chats-type-in = In { $name } schreiben
ios-two-chats-typing-here = Hier wird getippt
ios-two-chats-live-watching = Live · { $shown } Zuschauer

# Legendary Emotes: the Emote Collection, Emote Chests and their notices.
legendary-collection-title = Emote-Sammlung
legendary-earlier-title = Aus früheren Sammlungen
legendary-how-to-earn-title = So bekommst du Emote-Truhen
legendary-open = Öffnen
legendary-done = Fertig
legendary-back = Zurück
legendary-new = Neu
legendary-duplicate = Duplikat
legendary-not-collected = Noch nicht gesammelt
legendary-share = Teilen
legendary-strip-dismiss = Schließen
legendary-intro-chest = Einstiegs-Emote-Truhe
legendary-entry-owned = Emote-Sammlung, { $owned } von { $total }
legendary-entry-chests =
    { $count ->
        [one] { $count } Emote-Truhe
       *[other] { $count } Emote-Truhen
    }
legendary-entry-results = Deine geöffneten Emote-Truhen warten
legendary-chests-line =
    { $count ->
        [one] { $count } Emote-Truhe bereit
       *[other] { $count } Emote-Truhen bereit
    }
legendary-bonus-line = { $count } von { $goal } Duplikaten für eine Bonus-Emote-Truhe
legendary-ends-days =
    { $count ->
        [one] Endet in { $count } Tag
       *[other] Endet in { $count } Tagen
    }
legendary-ends-hours =
    { $count ->
        [one] Endet in { $count } Stunde
       *[other] Endet in { $count } Stunden
    }
legendary-earn-subs = Abonniere einen Kanal: 1 Emote-Truhe für Stufe 1 oder Prime, 2 für Stufe 2, 5 für Stufe 3.
legendary-earn-gifts = Verschenkte Abos: 1 Emote-Truhe für jedes Abo, das du verschenkst.
legendary-earn-streak = Halte eine Zuschauer-Serie von 5 Tagen für eine kostenlose Emote-Truhe, einmal alle 30 Tage.
legendary-earn-open = Öffne deine Emote-Truhen in einem Kanal mit Legendären Emotes.
legendary-empty-signed-out = Melde dich bei Twitch an, um deine Emote-Sammlung zu sehen.
legendary-empty-loading = Deine Emote-Sammlung wird zusammengesucht
legendary-empty-none = Du hast noch keine Legendären Emotes.
legendary-wrong-account = Deine Twitch-Webanmeldung gehört zu einem anderen Konto. Melde dich erneut an, um Emote-Truhen zu öffnen.
legendary-notice-title = Emote-Truhen
legendary-notice-chests =
    { $count ->
        [one] Du hast eine Emote-Truhe bekommen
       *[other] Du hast { $count } Emote-Truhen bekommen
    }
legendary-notice-premium =
    { $count ->
        [one] Du hast eine Premium-Emote-Truhe bekommen
       *[other] Du hast { $count } Premium-Emote-Truhen bekommen
    }
alert-type-legendary_chests-title = Emote-Truhen
alert-type-legendary_chests-detail = Wenn du eine Emote-Truhe zum Öffnen bekommst
settings-row-emote-chests = Emote-Truhen
settings-desc-the-strip-above-the-chat-7350 = Der Streifen über dem Chatfeld, wenn eine Emote-Truhe wartet
settings-desc-within-a-few-minutes-of-0949 = Wenige Minuten, nachdem du eine bekommst, auf jedem Gerät. Ein Klick öffnet deine Emote-Sammlung.
legendary-open-error-signed-out = Melde dich erneut bei Twitch an, um Emote-Truhen zu öffnen.
legendary-open-error-no-channel = Öffne einen Twitch-Chat, um deine Emote-Truhen zu öffnen.
legendary-open-error-already-opening = Deine Emote-Truhen werden bereits geöffnet.
legendary-open-error-results-waiting = Sieh dir zuerst die Emote-Truhen an, die du gerade geöffnet hast.
legendary-open-error-none = Keine Emote-Truhen zum Öffnen
legendary-open-error-unavailable = Emote-Truhen sind hier nicht verfügbar.
legendary-open-error-other = Deine Emote-Truhen konnten nicht geöffnet werden. Versuch es noch einmal.
legendary-open-error-offline = Du bist offline. Es wurde nichts geöffnet.
legendary-open-error-integrity = Die Sicherheitsprüfung von Twitch hat es gestoppt. Versuch es gleich noch einmal.
legendary-open-error-busy = Twitch ist gerade ausgelastet. Versuch es gleich noch einmal.
legendary-open-error-cannot-open-now = Diese Emote-Truhen können gerade nicht geöffnet werden.
legendary-open-error-nothing-opened = Es wurde nichts geöffnet. Versuch es noch einmal.
legendary-result-summary =
    { $count ->
        [one] Du hast { $count } Emote-Truhe geöffnet
       *[other] Du hast { $count } Emote-Truhen geöffnet
    }
legendary-result-summary-with-duplicates =
    { $count ->
        [one] { $summary }, mindestens { $count } Duplikat
       *[other] { $summary }, mindestens { $count } Duplikate
    }
legendary-result-bonus-opened =
    { $count ->
        [one] { $count } Bonus-Emote-Truhe geöffnet
       *[other] { $count } Bonus-Emote-Truhen geöffnet
    }
legendary-result-bonus-progress =
    { $goal ->
        [one] { $count } von { $goal } Duplikat für eine Bonus-Emote-Truhe
       *[other] { $count } von { $goal } Duplikaten für eine Bonus-Emote-Truhe
    }
legendary-result-late = Deine Emotes sind unterwegs. Sie erscheinen gleich in deiner Sammlung.
legendary-share-in-channel = Im Chat von { $channel } teilen
legendary-share-in-chat = Im Chat teilen
legendary-share-error-gone = Diese Emotes können nicht mehr geteilt werden.
legendary-share-error-retry = Teilen im Chat fehlgeschlagen. Versuch es noch einmal.
legendary-share-error-signed-out = Melde dich erneut bei Twitch an, um im Chat zu teilen.
legendary-reel-stage-label = Emote-Truhe öffnen
legendary-reel-opening = Emote-Truhe wird geöffnet…
legendary-reel-chest-of = Truhe { $index } von { $total }
legendary-reel-waiting = Warte auf Twitch…
legendary-reel-skip = Überspringen
legendary-reel-skip-more = Überspringen (noch { $count })
legendary-reel-mute = Öffnungston stummschalten
legendary-reel-unmute = Öffnungston einschalten
legendary-reel-use-in-chat = Im Chat nutzen

## Emote catalog (Rust services/emote_standing.rs, services/emote_alerts.rs)

emote-catalog-strip-title = Jetzt verdienen
emote-catalog-earned-title = Kürzlich verdient
emote-catalog-progress = { $done } von { $total } Min. geschaut
emote-catalog-legendary-progress = { $owned } von { $total } gesammelt
emote-catalog-open-campaign = Kampagne öffnen
emote-catalog-open-legendary = Emote-Sammlung öffnen
emote-catalog-group-drops = Drops
emote-catalog-group-legendary = Legendäre Emotes
emote-catalog-group-hype-train = Hype Train
emote-catalog-group-events = Twitch-Events
emote-catalog-group-two-factor = Zwei-Faktor
emote-catalog-group-prime = Prime Gaming
emote-catalog-group-turbo = Turbo
emote-catalog-group-channel = Kanal-Emotes
emote-catalog-how-drops = Schau die Kanäle einer Kampagne, bevor sie endet, um ihre Emotes zu verdienen.
emote-catalog-how-legendary = Öffne Emote-Truhen, um sie zu sammeln.
emote-catalog-how-hype-train = Mach bei einem Hype Train mit; jeder kann ein neues Emote freischalten.
emote-catalog-how-events = Gibt es bei Twitch-Events und Feiern, solange sie laufen.
emote-catalog-how-two-factor = Aktiviere die Zwei-Faktor-Authentifizierung für dein Twitch-Konto.
emote-catalog-how-prime = Verknüpfe Prime mit deinem Twitch-Konto.
emote-catalog-how-turbo = In Twitch Turbo enthalten.
emote-catalog-how-channel = Abonniere einen Kanal, um seine Emotes in jedem Chat zu nutzen. Follower-Emotes gehen im Chat dieses Kanals.
emote-catalog-owned-count =
    { $count ->
        [one] { $count } gehört dir
       *[other] { $count } gehören dir
    }
emote-catalog-owned-total =
    { $count ->
        [one] { $count } Emote gehört dir
       *[other] { $count } Emotes gehören dir
    }
emote-catalog-channel-unknown = Ein Kanal
emote-catalog-catch-up = Verbleibende Schauzeit
emote-catalog-catch-up-watching = zu schauen
emote-catalog-catch-up-note = Zählt nur Drops, die du angefangen hast. Schauzeit zählt, solange ein Kanal live ist.
emote-catalog-stale-note = Deine Emotes ließen sich nicht aktualisieren, hier steht der letzte Stand.
emote-catalog-signed-out = Melde dich bei Twitch an, um die Emotes zu sehen, die du verdienen kannst.
emote-catalog-connect-drops = Melde dich bei Drops an, um Emote-Drops und deinen Fortschritt zu sehen.
emote-catalog-none = Gerade gibt es nichts zu verdienen. Neue Emotes erscheinen hier, sobald eine Kampagne startet.
emote-catalog-alert-ends-today = endet um { $time }
emote-catalog-alert-ends-days =
    { $days ->
        [one] endet in { $days } Tag
       *[other] endet in { $days } Tagen
    }
emote-catalog-alert-new-title = Neues Emote zu verdienen
emote-catalog-alert-new-body = { $emote } aus { $game }, { $ends }.
emote-catalog-alert-closing-title = Emote-Drop endet bald
emote-catalog-alert-closing-body = { $emote } aus { $game }: { $done } von { $total } Min., { $ends }.
emote-catalog-alert-open = Emotes öffnen
emote-catalog-search = Emotes durchsuchen
emote-catalog-show-prefix = Anzeigen
emote-catalog-show-aria = Emotes filtern
emote-catalog-show-all = Alle globalen
emote-catalog-show-yours = Deine
emote-catalog-show-not-yours = Noch nicht deine
emote-catalog-show-channel = Kanal-Emotes
emote-catalog-refresh = Emotes aktualisieren
emote-catalog-refreshing = Prüfe Twitch…
emote-catalog-sign-in-cta = Bei Twitch anmelden
emote-catalog-connect-drops-cta = Drops verbinden
emote-catalog-empty-title = Derzeit keine Emote-Drops oder Events
emote-catalog-empty-will-tell = Wir benachrichtigen dich, sobald eine neue Emote-Kampagne startet.
emote-catalog-empty-while-open = Wir benachrichtigen dich, solange StreamNook geöffnet ist, sobald eine neue Emote-Kampagne startet.
emote-catalog-empty-turn-on = Emote-Drop-Benachrichtigungen aktivieren
emote-catalog-empty-turn-on-system = Systembenachrichtigungen für Hinweise im Hintergrund aktivieren
emote-catalog-no-match = Keine passenden Emotes
emote-catalog-open-collection = Sammlung öffnen
emote-catalog-open-chests = Truhen öffnen
emote-catalog-channel-fold-hint = Immer verfügbar, daher ganz unten
emote-catalog-picker-more = Mehr Twitch-Emotes entdecken
emote-catalog-picker-search-more = „{ $query }“ in Twitch-Emotes suchen
emote-catalog-tile-yours = { $name } (Deins)
emote-catalog-tile-earnable = { $name } (Jetzt freischaltbar)
emote-catalog-tile-locked = { $name } (Noch nicht deins)
emote-catalog-island-pill = Emote-Drop
notifications-settings-help-emote-drops = Erfordert eine Drops-Anmeldung. Im Tray benötigen Hinweise aktivierte Systembenachrichtigungen; sonst warten sie, bis du das Fenster öffnest.
alert-type-emote_drops-title = Emote-Drops
alert-type-emote_drops-detail = Wenn ein neues Emote zu verdienen ist und bevor ein angefangenes endet
settings-row-emote-drops = Emote-Drops
settings-desc-when-a-new-emote-you-b8fe = Wenn ein neues Emote zu verdienen ist und bevor ein angefangenes endet
chat-mod-notice-unnamed-user = Ein Nutzer
chat-mod-notice-timed-out = { $user } erhielt einen Timeout für { $duration }.
chat-mod-notice-banned = { $user } wurde gebannt.
chat-mod-notice-removed = Die Nachrichten von { $user } wurden entfernt.
chat-mod-notice-cleared = Der Chat wurde von einem Moderator geleert.
chat-mod-notice-deleted = Die Nachricht von { $user } wurde von einem Moderator gelöscht.
chat-mod-notice-deleted-reason = Die Nachricht von { $user } wurde gelöscht ({ $reason }).
settings-aliases-action-notices = ban, gebannt, timeout, hinweis, mod-hinweise, gelöscht
settings-aliases-hide-strikethrough = durchgestrichen, gelöscht, geleert, entfernt
settings-row-flip-video-horizontally = Video horizontal spiegeln
settings-row-flip-video-horizontally-desc = Spiegelt das Videobild von links nach rechts, ohne Steuerung oder Overlays umzudrehen.
settings-aliases-flip-video-horizontally = spiegeln, horizontal, umkehren, flip, mirror
player-menu-flip-horizontal = Horizontal spiegeln
settings-desc-mirrors-the-stream-picture-left-cbf3 = Spiegelt das Videobild von links nach rechts, ohne Steuerung oder Overlays umzudrehen.
settings-row-always-show-stream-info = Stream-Infos immer anzeigen
settings-row-always-show-stream-info-desc = Hält Streamtitel, Tags, Aktionsschaltflächen und die untere Player-Leiste dauerhaft sichtbar, auch ohne über das Video zu fahren.
settings-desc-keeps-the-stream-title-tags-b6a4 = Hält Streamtitel, Tags, Aktionsschaltflächen und die untere Player-Leiste dauerhaft sichtbar, auch ohne über das Video zu fahren.
settings-row-leaderboard-shimmer = Bestenlisten-Schimmer
settings-row-leaderboard-shimmer-desc = Animiert den Gold-, Silber- und Bronze-Schimmer der ersten drei Kanäle in der Punkte-Bestenliste unter Statistiken.
settings-desc-animates-the-gold-silver-and-8877 = Animiert den Gold-, Silber- und Bronze-Schimmer der ersten drei Kanäle in der Punkte-Bestenliste unter Statistiken.
channel-points-leaderboard-shimmer-off = Bestenlisten-Schimmer ausschalten
channel-points-leaderboard-shimmer-on = Bestenlisten-Schimmer einschalten
