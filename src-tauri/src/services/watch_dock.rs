//! The widget dock beside the picture on large windows (the open iPhone Duo, iPad).
//!
//! The viewer docks small live widgets (their drops, their points, the hype train, this stream
//! and their time here, the sound and sleep timer) in the room a large window leaves beside the
//! picture. Every shell asks Rust how to lay them out, so the phones draw one answer:
//!
//! - **Grid** (layout A, the dock under the picture): two columns, a gap of `GAP`. A small
//!   widget takes one column, a medium one a whole row, a large one a whole tall row. Each
//!   kind and size has a minimum and a natural maximum height; a row starts at the larger of
//!   its widgets' minimums and their measured heights (text is never squeezed: the roomy
//!   surfaces rule), spare height grows the rows toward their maximums, and what is left past
//!   that is the "Add a widget" row when the gallery has something to add (else a medium card
//!   with a large form takes the room to draw it, and the rest stays plain page: never a card
//!   taller than its content). A lone small widget draws medium. When rows do not fit, large widgets shrink
//!   to medium first (last first), then the rest fold, as a suffix, into one pills row.
//! - **Strip** (upright and layout D): one row the dock's height, scrolled sideways; large
//!   widgets draw as medium; cards narrower than the strip grow to fill it.
//! - **Pills** (layouts B and C, where the dock lives in the bars): the widgets in order; the
//!   shells size each pill to its words.
//!
//! A live card (a prediction or a poll) takes the grid over while it can be acted on or shows
//! its result: it gets the dock with the widgets as pills under it, or the whole dock when the
//! pills do not fit. A card waiting for its result, or one the viewer hid until its result,
//! is one pill row over the grid. It stays over chat when the dock is too short, the viewer
//! keeps live cards over chat, or the dock is a strip or in the bars. The answer names what it
//! draws (`owns`) so the top-of-chat stack and the composer leave those out in the same pass:
//! nothing is drawn twice, and nothing is lost when the dock hides. Widgets with nothing to
//! show right now (`idle`) fold out and come back when they have something, except while
//! editing or when every widget is idle. The shared cases (`tests/fixtures/watch-dock-cases.json`)
//! pin all of it for every shell.

use std::collections::{BTreeMap, HashMap};

use serde::{Deserialize, Serialize};

/// The space between two widgets, and between rows.
pub const GAP: f64 = 10.0;
/// The pills row (what folded, a waiting live card, the widgets under a takeover). Under one
/// pills row the grid draws nothing (`withheld`).
pub const PILL_ROW: f64 = 44.0;
/// A grid narrower than this draws nothing (`withheld`).
pub const GRID_MIN_WIDTH: f64 = 120.0;
/// A live card is never drawn shorter than this; under it the card stays over chat.
pub const LIVE_MIN: f64 = 200.0;
/// The shortest free row offered as "Add a widget".
pub const FREE_ROW_MIN: f64 = 96.0;
/// A strip's small widget is its height times this, held between the two bounds below.
pub const STRIP_UNIT_SHARE: f64 = 1.3;
pub const STRIP_UNIT_MIN: f64 = 150.0;
pub const STRIP_UNIT_MAX: f64 = 220.0;
/// A strip shorter than this draws nothing (`withheld`).
pub const STRIP_MIN: f64 = 60.0;

/// A widget's size on the grid.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Size {
    /// One column, one row.
    Small,
    /// Both columns, one row.
    Medium,
    /// Both columns, a tall row.
    Large,
}

impl Size {
    fn parse(s: &str) -> Option<Size> {
        match s {
            "small" => Some(Size::Small),
            "medium" => Some(Size::Medium),
            "large" => Some(Size::Large),
            _ => None,
        }
    }

    pub fn word(self) -> &'static str {
        match self {
            Size::Small => "small",
            Size::Medium => "medium",
            Size::Large => "large",
        }
    }

    fn index(self) -> usize {
        match self {
            Size::Small => 0,
            Size::Medium => 1,
            Size::Large => 2,
        }
    }
}

/// Who may see a kind: the account's role in the watched channel (`DockRequest.role`, the
/// stream manager's `Role` in snake case). A kind the role does not meet stays in the saved list
/// but is never drawn, folded or offered in the gallery.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Needs {
    Anyone,
    /// The broadcaster or one of the channel's editors.
    Editor,
    /// The broadcaster or one of the channel's moderators.
    Moderator,
}

impl Needs {
    pub fn word(self) -> &'static str {
        match self {
            Needs::Anyone => "anyone",
            Needs::Editor => "editor",
            Needs::Moderator => "moderator",
        }
    }

    /// Whether `role` meets this. A missing or unknown role reads as a viewer.
    pub fn met_by(self, role: Option<&str>) -> bool {
        let role = role.unwrap_or("viewer");
        match self {
            Needs::Anyone => true,
            Needs::Editor => matches!(role, "broadcaster" | "editor" | "moderator_editor"),
            Needs::Moderator => matches!(role, "broadcaster" | "moderator" | "moderator_editor"),
        }
    }
}

/// One kind of widget: its words for the gallery, its sizes and its heights per size.
pub struct Kind {
    pub kind: &'static str,
    pub name_key: &'static str,
    pub line_key: &'static str,
    /// Allowed sizes, smallest first.
    pub sizes: &'static [Size],
    pub default: Size,
    /// The minimum height per size (small, medium, large); 0 where the size is not allowed.
    pub min: [f64; 3],
    /// The height a row grows to before the rest becomes the "Add a widget" row.
    pub max: [f64; 3],
    /// Who sees it.
    pub needs: Needs,
    /// A card of controls (Your channel, Moderation, Commands): fixed slot heights, so it never
    /// takes a measured height, never draws its large form from spare height, never takes the
    /// leftover past its maximum, folds out of a strip shorter than its minimum, and gets its
    /// large size back once a fold frees the room (DOCK.md slice 3).
    pub working: bool,
    /// Catalog key for what the card says when it has nothing to show ("" when it never needs to).
    pub empty_key: &'static str,
    /// Legacy English empty line kept for `commands/dock_cards.rs` until it switches to `empty_text()`.
    pub empty: &'static str,
}

impl Kind {
    pub fn name_key(&self) -> &'static str {
        self.name_key
    }

    pub fn line_key(&self) -> &'static str {
        self.line_key
    }

    pub fn empty_key(&self) -> &'static str {
        self.empty_key
    }

    pub fn name_text(&self) -> String {
        crate::services::i18n::t(self.name_key())
    }

    pub fn line_text(&self) -> String {
        crate::services::i18n::t(self.line_key())
    }

    pub fn empty_text(&self) -> Option<String> {
        (!self.empty_key.is_empty()).then(|| crate::services::i18n::t(self.empty_key()))
    }
}

/// Every widget kind, in the gallery's order.
pub const KINDS: [Kind; 12] = [
    Kind {
        kind: "drops",
        name_key: "rs-watch-dock-drops-name",
        line_key: "rs-watch-dock-drops-line",
        sizes: &[Size::Medium, Size::Large],
        default: Size::Medium,
        min: [0.0, 132.0, 240.0],
        max: [0.0, 200.0, 340.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    Kind {
        kind: "points",
        name_key: "rs-watch-dock-points-name",
        line_key: "rs-watch-dock-points-line",
        sizes: &[Size::Small, Size::Medium],
        default: Size::Small,
        min: [104.0, 96.0, 0.0],
        max: [150.0, 130.0, 0.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    // The app's own hype train bar, drawn as is: a full-width strip, so medium only.
    Kind {
        kind: "hype_train",
        name_key: "rs-watch-dock-hype-train-name",
        line_key: "rs-watch-dock-hype-train-line",
        sizes: &[Size::Medium],
        default: Size::Medium,
        min: [0.0, 64.0, 0.0],
        max: [0.0, 76.0, 0.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    // One card for everything about the stream: who is live and for how long, the viewers and their line, your
    // time here, who they stream with, and (large) the bio and links. Old saved `you_here`,
    // `live_pulse` and `together` widgets read as this one (`merged_kind`).
    Kind {
        kind: "streamer",
        name_key: "rs-watch-dock-streamer-name",
        line_key: "rs-watch-dock-streamer-line",
        sizes: &[Size::Medium, Size::Large],
        default: Size::Medium,
        // Medium: the face row and one facts row (links join when the row grows to its max).
        min: [0.0, 118.0, 280.0],
        max: [0.0, 172.0, 380.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    // Slice 2 (DOCK.md P1 to P25).
    Kind {
        kind: "emote_board",
        name_key: "rs-watch-dock-emote-board-name",
        line_key: "rs-watch-dock-emote-board-line",
        sizes: &[Size::Medium],
        default: Size::Medium,
        min: [0.0, 132.0, 0.0],
        max: [0.0, 170.0, 0.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    Kind {
        kind: "second_chat",
        name_key: "rs-watch-dock-second-chat-name",
        line_key: "rs-watch-dock-second-chat-line",
        sizes: &[Size::Medium, Size::Large],
        default: Size::Large,
        min: [0.0, 150.0, 240.0],
        max: [0.0, 220.0, 420.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    Kind {
        kind: "mentions",
        name_key: "rs-watch-dock-mentions-name",
        line_key: "rs-watch-dock-mentions-line",
        sizes: &[Size::Small, Size::Medium],
        default: Size::Medium,
        min: [150.0, 120.0, 0.0],
        max: [170.0, 150.0, 0.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    Kind {
        kind: "clips",
        name_key: "rs-watch-dock-clips-name",
        line_key: "rs-watch-dock-clips-line",
        sizes: &[Size::Medium, Size::Large],
        default: Size::Medium,
        // Medium holds one clip row (its 81 pt thumbnail under the label); taller is blank glass.
        min: [0.0, 132.0, 240.0],
        max: [0.0, 150.0, 340.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    // The player's controls in one card: the volume, mute and the sleep timer (small stacks
    // them, medium sets them side by side). An old saved `sleep_timer` reads as this one.
    Kind {
        kind: "sound",
        name_key: "rs-watch-dock-sound-name",
        line_key: "rs-watch-dock-sound-line",
        sizes: &[Size::Small, Size::Medium],
        default: Size::Small,
        min: [136.0, 104.0, 0.0],
        max: [160.0, 124.0, 0.0],
        needs: Needs::Anyone,
        working: false,
        empty_key: "",
        empty: "",
    },
    // Slice 3: the working cards (DOCK.md "Slice 3 design" and revisions 1 to 11). Their slots
    // have fixed heights, summed from their parts (padding 28, header 44, gaps 8).
    Kind {
        kind: "channel",
        name_key: "rs-watch-dock-channel-name",
        line_key: "rs-watch-dock-channel-line",
        sizes: &[Size::Medium, Size::Large],
        default: Size::Medium,
        // Medium: the 54 pt title row as the header, then one chip row (28 + 54 + 8 + 30 = 120).
        min: [0.0, 124.0, 270.0],
        max: [0.0, 150.0, 380.0],
        needs: Needs::Editor,
        working: true,
        empty_key: "rs-watch-dock-channel-empty",
        empty: "Nothing to manage here right now.",
    },
    Kind {
        kind: "moderation",
        name_key: "rs-watch-dock-moderation-name",
        line_key: "rs-watch-dock-moderation-line",
        sizes: &[Size::Medium, Size::Large],
        default: Size::Medium,
        // Medium: header, the mode grid (2 x 36 + 8) and the held slot (58): 28 + 44 + 8 + 80
        // + 8 + 58 = 226. Large: the grid with length menus (2 x 40 + 8), a 2-line held slot (74)
        // and the action slot (44): 28 + 44 + 8 + 88 + 8 + 74 + 8 + 44 = 302, so it fits the
        // Duo's 378 beside the 64 pt hype train.
        min: [0.0, 230.0, 304.0],
        max: [0.0, 250.0, 340.0],
        needs: Needs::Moderator,
        working: true,
        empty_key: "rs-watch-dock-moderation-empty",
        empty: "Chat's calm. Nothing held.",
    },
    Kind {
        kind: "commands",
        name_key: "rs-watch-dock-commands-name",
        line_key: "rs-watch-dock-commands-line",
        sizes: &[Size::Small, Size::Medium, Size::Large],
        default: Size::Medium,
        // Small and medium: header and two chip rows (28 + 44 + 8 + 30 + 6 + 30 = 146).
        min: [148.0, 148.0, 230.0],
        max: [176.0, 184.0, 380.0],
        needs: Needs::Anyone,
        working: true,
        empty_key: "rs-watch-dock-commands-empty",
        empty: "Pin the commands you use most.",
    },
];

/// The kind an older saved widget became when kinds were merged into one card, else itself.
pub fn merged_kind(kind: &str) -> &str {
    match kind {
        "you_here" | "live_pulse" | "together" => "streamer",
        "sleep_timer" => "sound",
        other => other,
    }
}

/// One kind as the shared registry file holds it (`tests/fixtures/watch-dock-registry.json`), so
/// the phones' copies of [`KINDS`] are checked against this one.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RegistryRow {
    pub kind: String,
    pub name: String,
    pub line: String,
    pub sizes: Vec<String>,
    pub default: String,
    pub min: [f64; 3],
    pub max: [f64; 3],
    /// What the chat side leaves out while the dock draws this kind.
    pub chat_copy: Option<String>,
    /// Who sees it: `anyone`, `editor` or `moderator`.
    pub needs: String,
    /// A card of controls (fixed slots; see `Kind::working`).
    pub working: bool,
    /// What it says with nothing to show.
    pub empty: Option<String>,
}

/// Every kind as the registry file holds it, in the gallery's order.
pub fn registry() -> Vec<RegistryRow> {
    KINDS
        .iter()
        .map(|k| RegistryRow {
            kind: k.kind.to_string(),
            name: k.name_text(),
            line: k.line_text(),
            sizes: k.sizes.iter().map(|s| s.word().to_string()).collect(),
            default: k.default.word().to_string(),
            min: k.min,
            max: k.max,
            chat_copy: chat_copy(k.kind).map(str::to_string),
            needs: k.needs.word().to_string(),
            working: k.working,
            empty: k.empty_text(),
        })
        .collect()
}

/// The dock a fresh install shows. The hype train is in it, folded away until a train runs.
pub const DEFAULT_WIDGETS: [(&str, Size); 4] = [
    ("drops", Size::Medium),
    ("points", Size::Small),
    ("hype_train", Size::Medium),
    ("streamer", Size::Medium),
];

/// The live cards that can take the dock over.
pub const LIVE_KINDS: [&str; 2] = ["prediction", "poll"];

fn kind_of(kind: &str) -> Option<&'static Kind> {
    KINDS.iter().find(|k| k.kind == kind)
}

/// What the chat side leaves out while the dock draws a kind: the drops lip, the hype strip
/// in the top-of-chat stack, the composer's inline points balance.
fn chat_copy(kind: &str) -> Option<&'static str> {
    match kind {
        "drops" => Some("drop"),
        "hype_train" => Some("hype"),
        "points" => Some("points_inline"),
        // The watch surface's mention arrival card over the message bar.
        "mentions" => Some("mention_arrival"),
        _ => None,
    }
}

/// One widget as the settings hold it (`watch_dock.widgets`). Strings, so a list written by a
/// newer version (a kind or size this one does not know) still loads; the rule skips what it
/// does not know and keeps it in the list.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct DockWidget {
    pub kind: String,
    pub size: String,
}

impl DockWidget {
    fn new(kind: &str, size: Size) -> Self {
        DockWidget { kind: kind.to_string(), size: size.word().to_string() }
    }

    /// One saved entry, read leniently: an object with a non-empty `kind`; anything else is
    /// dropped.
    pub fn from_value(v: &serde_json::Value) -> Option<DockWidget> {
        let kind = v.get("kind")?.as_str()?.trim();
        if kind.is_empty() {
            return None;
        }
        let size = v.get("size").and_then(|s| s.as_str()).unwrap_or("");
        Some(DockWidget { kind: kind.to_string(), size: size.to_string() })
    }
}

/// The dock a fresh install shows.
pub fn default_widgets() -> Vec<DockWidget> {
    DEFAULT_WIDGETS.iter().map(|(k, s)| DockWidget::new(k, *s)).collect()
}

/// A live card present.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct LiveCard {
    /// `prediction` or `poll`.
    pub kind: String,
    /// The prediction's or poll's id (what "Hide until result" is keyed by on the shell).
    pub id: String,
    /// `open` (can be acted on), `waiting` (closed, waiting for its result) or `result`.
    pub phase: String,
    /// The viewer hid it until its result.
    pub hidden: bool,
}

/// What a shell knows: the dock's size and form, the saved widgets and what is live.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct DockRequest {
    /// `watch_dock.widgets`; `None` is the fresh install's dock.
    pub widgets: Option<Vec<DockWidget>>,
    /// The dock's size, inside its padding.
    pub width: f64,
    pub height: f64,
    /// `grid` (the default), `strip` or `pills`.
    pub form: String,
    /// Kinds with nothing to show right now.
    pub idle: Vec<String>,
    /// The viewer is arranging the dock: idle widgets show, a live card waits over chat.
    pub editing: bool,
    /// The live cards present.
    pub live: Vec<LiveCard>,
    /// `watch_dock.live_cards`: `dock` (the default) or `chat`.
    pub live_cards: String,
    /// `chat_overlay_order`: `prediction-first` (the default) or `poll-first`.
    pub order: Option<String>,
    /// Each kind's measured natural height at the size it last drew; the larger of it and the
    /// kind's minimum is the row's start. A kind not named takes the minimum. Working kinds
    /// never take one (their slots have fixed heights).
    pub heights: BTreeMap<String, f64>,
    /// The account's role in the watched channel (`stream_manager_role`); absent is a viewer.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub role: Option<String>,
    /// Role-gated kinds the role allowed only after this visit's first layout: they take only
    /// room nobody uses (the free row, the end of a scrolling strip, the pills row), so no card
    /// already drawn moves; otherwise they wait for the next layout the viewer causes.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub late: Vec<String>,
}

/// A rect in the dock's own space.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq)]
pub struct DockRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

fn rect(x: f64, y: f64, width: f64, height: f64) -> DockRect {
    DockRect { x, y, width: width.max(0.0), height: height.max(0.0) }
}

/// One widget as drawn.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct DockCell {
    pub kind: String,
    /// The size it draws at (a lone small draws medium, a large one may shrink to medium, a
    /// strip draws large as medium).
    pub size: Size,
    /// Drawn at a size other than the viewer's.
    #[serde(default, skip_serializing_if = "is_false")]
    pub resized: bool,
    /// Nothing to show right now: drawn only while editing (or when every widget is idle), in
    /// its quiet form.
    #[serde(default, skip_serializing_if = "is_false")]
    pub idle: bool,
    pub rect: DockRect,
}

fn is_false(b: &bool) -> bool {
    !*b
}

/// A kind the gallery offers.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct GalleryItem {
    pub kind: String,
    pub name: String,
    pub line: String,
    pub sizes: Vec<Size>,
    pub size: Size,
}

/// The live card in the dock.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct LiveSlot {
    pub kind: String,
    pub id: String,
    /// Drawn as one pill row at `rect` (waiting for its result, or hidden until it).
    pub pill: bool,
    pub rect: DockRect,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
pub struct DockLayout {
    /// The saved list as the rule reads it (sizes made allowed, repeats dropped, unknown
    /// kinds kept): what an edit starts from.
    pub widgets: Vec<DockWidget>,
    /// The widgets drawn, in order.
    pub cells: Vec<DockCell>,
    /// Kinds that did not fit, in list order: drawn as pills in `more`.
    pub folded: Vec<String>,
    /// The pills row for what folded (the whole dock when no row fits).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub more: Option<DockRect>,
    /// The "Add a widget" row.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub free: Option<DockRect>,
    /// The live card in the dock (taken over, or its pill row).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub live: Option<LiveSlot>,
    /// Under a takeover, or in the bars: the widgets as pills, in order.
    pub pills: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pills_rect: Option<DockRect>,
    /// A live card present stays over chat (the dock did not draw it).
    #[serde(default, skip_serializing_if = "is_false")]
    pub live_in_chat: bool,
    /// Too small to draw anything: every widget folded, nothing drawn.
    #[serde(default, skip_serializing_if = "is_false")]
    pub withheld: bool,
    /// What the dock draws this pass, so the chat side leaves it out: a live card's kind,
    /// `drop` (the composer's drops lip), `hype` (the stack's hype strip), `points_inline`.
    pub owns: Vec<String>,
    /// The strip's scrolled width; the dock's width elsewhere.
    pub content_width: f64,
    /// Kinds the gallery offers (not in the dock).
    pub gallery: Vec<GalleryItem>,
}

/// The size a saved widget draws at: its own when allowed, else the nearest allowed one (the
/// larger on a tie).
fn allowed(kind: &Kind, size: &str) -> Size {
    let want = Size::parse(size).unwrap_or(kind.default);
    if kind.sizes.contains(&want) {
        return want;
    }
    *kind
        .sizes
        .iter()
        .min_by_key(|s| ((s.index() as i32 - want.index() as i32).abs(), -(s.index() as i32)))
        .unwrap_or(&kind.default)
}

/// The saved list as the rule reads it: a merged kind reads as the card it joined, known kinds
/// get an allowed size, a repeated kind keeps its first place, unknown kinds stay (a newer
/// version's widgets survive this one's edits).
pub fn normalize(widgets: Option<&[DockWidget]>) -> Vec<DockWidget> {
    let Some(list) = widgets else { return default_widgets() };
    let mut out: Vec<DockWidget> = Vec::new();
    for w in list {
        let k = merged_kind(&w.kind.trim().to_ascii_lowercase()).to_string();
        if k.is_empty() || out.iter().any(|o| o.kind == k) {
            continue;
        }
        match kind_of(&k) {
            Some(info) => out.push(DockWidget::new(info.kind, allowed(info, &w.size))),
            None => out.push(DockWidget { kind: k, size: w.size.clone() }),
        }
    }
    out
}

fn gallery(widgets: &[DockWidget], role: Option<&str>) -> Vec<GalleryItem> {
    KINDS
        .iter()
        .filter(|k| k.needs.met_by(role) && !widgets.iter().any(|w| w.kind == k.kind))
        .map(|k| GalleryItem {
            kind: k.kind.to_string(),
            name: k.name_text(),
            line: k.line_text(),
            sizes: k.sizes.to_vec(),
            size: k.default,
        })
        .collect()
}

#[derive(Clone, Copy)]
struct Item {
    kind: &'static Kind,
    /// The viewer's size.
    asked: Size,
    /// The size it draws at.
    size: Size,
    idle: bool,
}

/// The known widgets the dock shows now: the role filter comes first, so a hidden role card
/// never counts toward "every widget is idle".
fn shown(req: &DockRequest, widgets: &[DockWidget]) -> Vec<Item> {
    let all: Vec<Item> = widgets
        .iter()
        .filter_map(|w| {
            let info = kind_of(&w.kind).filter(|k| k.needs.met_by(req.role.as_deref()))?;
            let size = allowed(info, &w.size);
            Some(Item { kind: info, asked: size, size, idle: req.idle.iter().any(|i| i == info.kind) })
        })
        .collect();
    if req.editing || all.iter().all(|i| i.idle) {
        return all;
    }
    all.into_iter().filter(|i| !i.idle).collect()
}

/// The live card the dock may draw, and whether as a pill: the first card in the viewer's
/// order that is open or shows its result and is not hidden; else the first one present (a
/// waiting or hidden card), as a pill.
fn pick_live(req: &DockRequest) -> Option<(LiveCard, bool)> {
    let order: [&str; 2] = if req.order.as_deref() == Some("poll-first") { ["poll", "prediction"] } else { LIVE_KINDS };
    let present: Vec<&LiveCard> = order.iter().filter_map(|k| req.live.iter().find(|l| l.kind == *k)).collect();
    if let Some(l) = present.iter().find(|l| !l.hidden && (l.phase == "open" || l.phase == "result")) {
        return Some(((*l).clone(), false));
    }
    present.first().map(|l| ((*l).clone(), true))
}

enum Row {
    Pair(usize, usize),
    Wide(usize),
    Big(usize),
}

impl Row {
    fn members(&self) -> Vec<usize> {
        match self {
            Row::Pair(a, b) => vec![*a, *b],
            Row::Wide(a) | Row::Big(a) => vec![*a],
        }
    }
}

/// Rows in list order. A small widget pairs with the next small one, pulled up from later in the
/// list when the one after it is wider (two halves of a row beat two stretched rows); a small one
/// left alone draws medium (every kind has a two-column size).
fn rows_of(items: &mut Vec<Item>) -> Vec<Row> {
    let mut rows = Vec::new();
    let mut i = 0;
    while i < items.len() {
        match items[i].size {
            Size::Large => rows.push(Row::Big(i)),
            Size::Medium => rows.push(Row::Wide(i)),
            Size::Small => {
                if i + 1 < items.len() && items[i + 1].size != Size::Small {
                    if let Some(j) = (i + 2..items.len()).find(|&j| items[j].size == Size::Small) {
                        let pulled = items.remove(j);
                        items.insert(i + 1, pulled);
                    }
                }
                if i + 1 < items.len() && items[i + 1].size == Size::Small {
                    rows.push(Row::Pair(i, i + 1));
                    i += 1;
                } else {
                    if items[i].kind.sizes.contains(&Size::Medium) {
                        items[i].size = Size::Medium;
                    }
                    rows.push(Row::Wide(i));
                }
            }
        }
        i += 1;
    }
    rows
}

struct Packed {
    cells: Vec<DockCell>,
    folded: Vec<String>,
    more: Option<DockRect>,
    free: Option<DockRect>,
    withheld: bool,
}

/// Packs `items` into `height` from `top`.
fn pack_grid(items: &[Item], req: &DockRequest, width: f64, top: f64, height: f64, can_add: bool) -> Packed {
    if height < PILL_ROW || width < GRID_MIN_WIDTH {
        let folded = items.iter().map(|i| i.kind.kind.to_string()).collect();
        return Packed { cells: Vec::new(), folded, more: None, free: None, withheld: !items.is_empty() };
    }
    if items.is_empty() {
        let free = (height >= FREE_ROW_MIN && can_add).then(|| rect(0.0, top, width, height));
        return Packed { cells: Vec::new(), folded: Vec::new(), more: None, free, withheld: false };
    }
    let measured = |it: &Item| {
        if it.kind.working {
            return 0.0;
        }
        req.heights.get(it.kind.kind).copied().filter(|h| h.is_finite() && *h > 0.0).unwrap_or(0.0)
    };
    let min_of = |it: &Item| it.kind.min[it.size.index()].max(measured(it));
    let max_of = |it: &Item| it.kind.max[it.size.index()].max(min_of(it));
    let mut items = items.to_vec();
    // Shrink large widgets to medium, last first, until every row fits or none is large.
    let (mut rows, mut mins, mut maxs) = loop {
        let rows = rows_of(&mut items);
        let span = |r: &Row, f: &dyn Fn(&Item) -> f64| r.members().iter().map(|m| f(&items[*m])).fold(0.0, f64::max);
        let mins: Vec<f64> = rows.iter().map(|r| span(r, &min_of)).collect();
        let maxs: Vec<f64> = rows.iter().map(|r| span(r, &max_of)).collect();
        let used = mins.iter().sum::<f64>() + GAP * rows.len().saturating_sub(1) as f64;
        if used <= height {
            break (rows, mins, maxs);
        }
        match items.iter().rposition(|it| it.size == Size::Large) {
            Some(i) => items[i].size = Size::Medium,
            None => break (rows, mins, maxs),
        }
    };
    fn used_of(mins: &[f64], k: usize) -> f64 {
        mins[..k].iter().sum::<f64>() + GAP * k.saturating_sub(1) as f64
    }
    // The most rows that fit, with the pills row when some do not. A row of working cards that
    // does not fit folds on its own and the rows after it keep packing in list order: its fixed
    // height is no wall (Your channel, Moderation, Drops on the Duo drew the channel alone over
    // 175 pt of empty dock while Drops fit). Every other row that does not fit folds the tail.
    let mut skipped: Vec<String> = Vec::new();
    let keep = loop {
        let mut keep = rows.len();
        while keep > 0 {
            let pills = if keep < rows.len() || !skipped.is_empty() { GAP + PILL_ROW } else { 0.0 };
            if used_of(&mins, keep) + pills <= height {
                break;
            }
            keep -= 1;
        }
        let all_working = |r: &Row| r.members().iter().all(|m| items[*m].kind.working);
        if keep + 1 < rows.len() && all_working(&rows[keep]) {
            skipped.extend(rows[keep].members().iter().map(|m| items[*m].kind.kind.to_string()));
            rows.remove(keep);
            mins.remove(keep);
            maxs.remove(keep);
            continue;
        }
        break keep;
    };
    let folded: Vec<String> =
        skipped.into_iter().chain(rows[keep..].iter().flat_map(|r| r.members()).map(|m| items[m].kind.kind.to_string())).collect();
    if keep == 0 {
        // No row fits beside the pills: the pills row is the whole dock.
        return Packed { cells: Vec::new(), folded, more: Some(rect(0.0, top, width, height)), free: None, withheld: false };
    }
    let pills_h = if folded.is_empty() { 0.0 } else { GAP + PILL_ROW };
    // A working card shrunk to medium gets its large size back, in list order, once the fold
    // has freed the room for it (the shrink loop runs before anything folds).
    for i in 0..keep {
        if let Row::Wide(a) = rows[i] {
            let it = items[a];
            if it.kind.working && it.asked == Size::Large && it.size == Size::Medium {
                let large_min = it.kind.min[Size::Large.index()];
                if used_of(&mins, keep) - mins[i] + large_min + pills_h <= height {
                    items[a].size = Size::Large;
                    mins[i] = large_min;
                    maxs[i] = it.kind.max[Size::Large.index()].max(large_min);
                }
            }
        }
    }
    let used = |k: usize| used_of(&mins, k);
    let mut heights: Vec<f64> = mins[..keep].to_vec();
    let spare = height - used(keep) - pills_h;
    let room: Vec<f64> = (0..keep).map(|i| maxs[i] - mins[i]).collect();
    let grow_room: f64 = room.iter().sum();
    let mut free_h = 0.0;
    let mut rest = spare;
    if spare > 0.0 {
        if spare <= grow_room && grow_room > 0.0 {
            for i in 0..keep {
                heights[i] += spare * room[i] / grow_room;
            }
            rest = 0.0;
        } else {
            for i in 0..keep {
                heights[i] = maxs[i];
            }
            rest = spare - grow_room;
            if folded.is_empty() && can_add && rest >= FREE_ROW_MIN + GAP {
                free_h = rest - GAP;
                rest = 0.0;
            }
        }
    }
    if rest > 0.0 {
        // Rows stop at their maximums: a card taller than its content is blank glass (the Duo's
        // book page drew Points and This stream as tall empty cards). A medium card with a large
        // form takes the room to draw it (more to see), up to its large maximum, in list order;
        // what is left stays plain page under the last row.
        for i in 0..keep {
            let Row::Wide(a) = rows[i] else { continue };
            let kind = items[a].kind;
            if kind.working || items[a].size != Size::Medium || !kind.sizes.contains(&Size::Large) {
                continue;
            }
            let promote = (kind.max[Size::Medium.index()] + kind.min[Size::Large.index()]) / 2.0;
            if heights[i] + rest < promote {
                continue;
            }
            let add = rest.min(kind.max[Size::Large.index()] - heights[i]).max(0.0);
            heights[i] += add;
            rest -= add;
        }
    }
    // Whole points; the last row takes the rounding so the rows end where the space does.
    let target: f64 = heights.iter().sum();
    let mut whole: Vec<f64> = heights.iter().map(|h| h.floor()).collect();
    let given: f64 = whole.iter().sum();
    if let Some(last) = whole.last_mut() {
        *last += (target - given).round();
    }
    let half = ((width - GAP) / 2.0).floor();
    let lead = width - GAP - half;
    let mut cells = Vec::new();
    let mut y = top;
    for (r, h) in rows[..keep].iter().zip(&whole) {
        let cell = |idx: usize, x: f64, w: f64| DockCell {
            kind: items[idx].kind.kind.to_string(),
            size: items[idx].size,
            resized: items[idx].size != items[idx].asked,
            idle: items[idx].idle,
            rect: rect(x, y, w, *h),
        };
        match r {
            Row::Pair(a, b) => {
                cells.push(cell(*a, 0.0, lead));
                cells.push(cell(*b, lead + GAP, half));
            }
            Row::Wide(a) | Row::Big(a) => {
                let mut c = cell(*a, 0.0, width);
                // A medium row grown past halfway from its maximum to its kind's large minimum
                // draws the large form: more to see, never a tall card of blank glass.
                // A working card never: its large form is the viewer's choice alone.
                let kind = items[*a].kind;
                let promote = (kind.max[Size::Medium.index()] + kind.min[Size::Large.index()]) / 2.0;
                if !kind.working && c.size == Size::Medium && kind.sizes.contains(&Size::Large) && *h >= promote {
                    c.size = Size::Large;
                    c.resized = c.size != items[*a].asked;
                }
                cells.push(c);
            }
        }
        y += h + GAP;
    }
    let end = y - GAP;
    let free = (free_h > 0.0).then(|| rect(0.0, end + GAP, width, (top + height - end - GAP).floor()));
    let more = (!folded.is_empty()).then(|| rect(0.0, top + height - PILL_ROW, width, PILL_ROW));
    Packed { cells, folded, more, free, withheld: false }
}

fn strip_unit(height: f64) -> f64 {
    (height * STRIP_UNIT_SHARE).round().clamp(STRIP_UNIT_MIN, STRIP_UNIT_MAX)
}

fn pack_strip(items: &[Item], width: f64, height: f64) -> (Vec<DockCell>, f64) {
    let unit = strip_unit(height);
    let mut widths: Vec<f64> = items
        .iter()
        .map(|it| if it.size == Size::Small { unit } else { unit * 2.0 + GAP })
        .collect();
    let content = widths.iter().sum::<f64>() + GAP * items.len().saturating_sub(1) as f64;
    if !items.is_empty() && content < width {
        // Narrower than the strip: every card grows by its share, whole points, the last
        // taking the rounding.
        let spare = width - content;
        let total: f64 = widths.iter().sum();
        let grown: Vec<f64> = widths.iter().map(|w| (w + spare * w / total).floor()).collect();
        let given: f64 = grown.iter().sum::<f64>() + GAP * (items.len() - 1) as f64;
        widths = grown;
        if let Some(last) = widths.last_mut() {
            *last += width - given;
        }
    }
    let mut x = 0.0;
    let mut cells = Vec::new();
    for (it, w) in items.iter().zip(&widths) {
        let size = if it.size == Size::Large { Size::Medium } else { it.size };
        cells.push(DockCell {
            kind: it.kind.kind.to_string(),
            size,
            resized: size != it.asked,
            idle: it.idle,
            rect: rect(x, 0.0, *w, height),
        });
        x += w + GAP;
    }
    (cells, (x - GAP).max(0.0))
}

fn finite(v: f64) -> f64 {
    if v.is_finite() { v.max(0.0).floor() } else { 0.0 }
}

/// The layout for `req`.
pub fn layout(req: &DockRequest) -> DockLayout {
    let widgets = normalize(req.widgets.as_deref());
    let gallery = gallery(&widgets, req.role.as_deref());
    let all_items = shown(req, &widgets);
    // Late kinds wait outside the pack (never while editing: the saved order draws then).
    let is_late = |it: &Item| !req.editing && req.late.iter().any(|l| l == it.kind.kind);
    let items: Vec<Item> = all_items.iter().copied().filter(|it| !is_late(it)).collect();
    let late: Vec<Item> = all_items.iter().copied().filter(|it| is_late(it)).collect();
    let width = finite(req.width);
    let height = finite(req.height);
    let live = if req.editing || req.live_cards == "chat" { None } else { pick_live(req) };
    let any_live = !req.live.is_empty();
    let mut out = DockLayout { widgets, content_width: width, ..Default::default() };
    let kinds = |items: &[Item]| items.iter().map(|i| i.kind.kind.to_string()).collect::<Vec<_>>();
    match req.form.as_str() {
        "pills" => {
            out.pills = kinds(&all_items);
            out.live_in_chat = any_live;
        }
        "strip" => {
            out.live_in_chat = any_live;
            if height < STRIP_MIN {
                out.withheld = !all_items.is_empty();
                out.folded = kinds(&all_items);
            } else {
                // A working card taller than the strip folds into a "N more" card at its end.
                let fits = |it: &Item| {
                    let size = if it.size == Size::Large { Size::Medium } else { it.size };
                    !it.kind.working || it.kind.min[size.index()] <= height
                };
                let in_strip: Vec<Item> = items.iter().copied().filter(|it| fits(it)).collect();
                out.folded = items.iter().filter(|it| !fits(it)).map(|it| it.kind.kind.to_string()).collect();
                let unit = strip_unit(height);
                let reserve = if out.folded.is_empty() { 0.0 } else { unit + GAP };
                let (mut cells, mut end) = pack_strip(&in_strip, (width - reserve).max(0.0), height);
                // A late card joins only a strip that already scrolls, after the last card.
                if end > width - reserve {
                    for it in late.iter().filter(|it| fits(it)) {
                        let size = if it.size == Size::Large { Size::Medium } else { it.size };
                        let w = if size == Size::Small { unit } else { unit * 2.0 + GAP };
                        let x = if cells.is_empty() { 0.0 } else { end + GAP };
                        cells.push(DockCell { kind: it.kind.kind.to_string(), size, resized: size != it.asked, idle: it.idle, rect: rect(x, 0.0, w, height) });
                        end = x + w;
                    }
                }
                if !out.folded.is_empty() {
                    let x = if cells.is_empty() { 0.0 } else { end + GAP };
                    out.more = Some(rect(x, 0.0, unit, height));
                    end = x + unit;
                }
                out.cells = cells;
                out.content_width = end.max(width.min(end));
            }
        }
        _ => {
            let mut top = 0.0;
            match live {
                Some((card, false)) if height >= LIVE_MIN => {
                    let with_pills = !items.is_empty() && height >= LIVE_MIN + GAP + PILL_ROW;
                    let live_h = if with_pills { height - GAP - PILL_ROW } else { height };
                    out.owns.push(card.kind.clone());
                    out.live = Some(LiveSlot { kind: card.kind, id: card.id, pill: false, rect: rect(0.0, 0.0, width, live_h) });
                    if with_pills {
                        out.pills = kinds(&all_items);
                        out.pills_rect = Some(rect(0.0, live_h + GAP, width, PILL_ROW));
                    } else {
                        out.folded = kinds(&all_items);
                    }
                    out.live_in_chat = req.live.len() > 1;
                    out.owns.extend(out.pills.iter().filter_map(|k| chat_copy(k).map(str::to_string)));
                    out.gallery = gallery;
                    return out;
                }
                Some((card, true)) if height >= PILL_ROW * 2.0 + GAP => {
                    out.owns.push(card.kind.clone());
                    out.live = Some(LiveSlot { kind: card.kind, id: card.id, pill: true, rect: rect(0.0, 0.0, width, PILL_ROW) });
                    top = PILL_ROW + GAP;
                    out.live_in_chat = req.live.len() > 1;
                }
                _ => out.live_in_chat = any_live,
            }
            let packed = pack_grid(&items, req, width, top, height - top, !gallery.is_empty());
            out.cells = packed.cells;
            out.folded = packed.folded;
            out.more = packed.more;
            out.free = packed.free;
            out.withheld = packed.withheld;
            // Late kinds take only room nobody uses: the free row, else the pills row; else
            // they wait. The cards already drawn keep their rects.
            for it in &late {
                if out.withheld {
                    break;
                }
                let size = if it.kind.sizes.contains(&it.size) { it.size } else { it.kind.default };
                let min = it.kind.min[size.index()];
                match out.free {
                    Some(free) if free.height >= min => {
                        let h = free.height.min(it.kind.max[size.index()].max(min)).floor();
                        out.cells.push(DockCell { kind: it.kind.kind.to_string(), size, resized: size != it.asked, idle: it.idle, rect: rect(0.0, free.y, width, h) });
                        let left = free.height - h - GAP;
                        out.free = (left >= FREE_ROW_MIN).then(|| rect(0.0, free.y + h + GAP, width, left));
                    }
                    _ if out.more.is_some() => out.folded.push(it.kind.kind.to_string()),
                    _ => {}
                }
            }
            if out.withheld {
                out.live = None;
                out.owns.clear();
                out.live_in_chat = any_live;
            }
        }
    }
    let drawn = out.cells.iter().map(|c| c.kind.clone()).chain(out.folded.iter().filter(|_| out.more.is_some()).cloned()).chain(out.pills.clone());
    let copies: Vec<String> = drawn.filter_map(|k| chat_copy(&k).map(str::to_string)).collect();
    for c in copies {
        if !out.owns.contains(&c) {
            out.owns.push(c);
        }
    }
    out.gallery = gallery;
    out
}

/// One change the viewer makes to the dock (`watch_dock_edit`).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum DockEdit {
    /// Adds a kind at its default size, just before the kind `before` names (the end when
    /// absent or not in the list). A kind already docked moves there instead.
    Add { kind: String, before: Option<String> },
    Remove { kind: String },
    /// Sets a kind's size; absent, the next allowed size (wrapping to the smallest).
    Resize { kind: String, size: Option<Size> },
    /// Moves a kind to just before the kind `before` names (the end when absent or not in the
    /// list; itself changes nothing). By neighbor, never by position: the drawn list can be
    /// shorter than the saved one (a role card hidden in this channel).
    Move { kind: String, before: Option<String> },
    /// Back to the fresh install's dock.
    Reset,
}

/// Puts `item` just before the kind `before` names, else at the end.
fn insert_before(list: &mut Vec<DockWidget>, item: DockWidget, before: Option<&str>) {
    let at = before.map(merged_kind).and_then(|b| list.iter().position(|w| w.kind == b)).unwrap_or(list.len());
    list.insert(at, item);
}

/// The list after `edit`, from the saved list (`None` = the fresh install's dock). The shells
/// write the answer to `watch_dock.widgets` whole.
pub fn edit(widgets: Option<&[DockWidget]>, edit: &DockEdit) -> Vec<DockWidget> {
    let mut list = normalize(widgets);
    let find = |list: &[DockWidget], kind: &str| list.iter().position(|w| w.kind == merged_kind(kind));
    match edit {
        DockEdit::Add { kind, before } => {
            let kind = merged_kind(kind);
            let Some(info) = kind_of(kind) else { return list };
            if before.as_deref().map(merged_kind) == Some(kind) {
                return list;
            }
            let item = match find(&list, kind) {
                Some(i) => list.remove(i),
                None => DockWidget::new(info.kind, info.default),
            };
            insert_before(&mut list, item, before.as_deref());
        }
        DockEdit::Remove { kind } => list.retain(|w| w.kind != merged_kind(kind)),
        DockEdit::Resize { kind, size } => {
            if let (Some(i), Some(info)) = (find(&list, kind), kind_of(merged_kind(kind))) {
                let now = allowed(info, &list[i].size);
                let next = match size {
                    Some(s) if info.sizes.contains(s) => *s,
                    Some(_) => now,
                    None => {
                        let at = info.sizes.iter().position(|s| *s == now).unwrap_or(0);
                        info.sizes[(at + 1) % info.sizes.len()]
                    }
                };
                list[i].size = next.word().to_string();
            }
        }
        DockEdit::Move { kind, before } => {
            if before.as_deref().map(merged_kind) == Some(merged_kind(kind)) {
                return list;
            }
            if let Some(i) = find(&list, kind) {
                let item = list.remove(i);
                insert_before(&mut list, item, before.as_deref());
            }
        }
        DockEdit::Reset => list = default_widgets(),
    }
    list
}

/// The JSON door the iPhone calls synchronously (`ios_ffi::watch_dock_plan`): a request in,
/// the layout out. An unreadable request answers the layout of an empty request.
pub fn layout_json(request_json: &str) -> String {
    let req: DockRequest = serde_json::from_str(request_json).unwrap_or_default();
    serde_json::to_string(&layout(&req)).unwrap_or_else(|_| "{}".to_string())
}

/// `watch_dock` as the settings file holds it, read leniently: one wrong value never fails
/// the settings load. Kept here beside the rule that reads it; the struct lives in
/// models/settings.rs.
pub fn read_widgets(v: Option<&serde_json::Value>) -> Option<Vec<DockWidget>> {
    let list = v?.as_array()?;
    Some(list.iter().filter_map(DockWidget::from_value).collect())
}

/// A saved split share: a finite number held to 0.1..0.9; anything else is the default.
pub fn read_share(v: Option<&serde_json::Value>) -> Option<f64> {
    v?.as_f64().filter(|f| f.is_finite()).map(|f| f.clamp(0.1, 0.9))
}

/// The two-chat seam's stored share (the top room's), held to 0.25..0.75; junk reads none.
pub fn read_chats_share(v: Option<&serde_json::Value>) -> Option<f64> {
    v?.as_f64().filter(|f| f.is_finite()).map(|f| f.clamp(0.25, 0.75))
}

/// One of `allowed`, else `fallback`.
pub fn read_word(v: Option<&serde_json::Value>, allowed: &[&str], fallback: &str) -> String {
    v.and_then(|s| s.as_str()).filter(|s| allowed.contains(s)).unwrap_or(fallback).to_string()
}

/// The keys of a JSON object other than `named`.
pub fn other_keys(v: &serde_json::Value, named: &[&str]) -> HashMap<String, serde_json::Value> {
    v.as_object()
        .map(|o| o.iter().filter(|(k, _)| !named.contains(&k.as_str())).map(|(k, v)| (k.clone(), v.clone())).collect())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn w(list: &[(&str, &str)]) -> Option<Vec<DockWidget>> {
        Some(list.iter().map(|(k, s)| DockWidget { kind: k.to_string(), size: s.to_string() }).collect())
    }

    fn grid(widgets: Option<Vec<DockWidget>>, width: f64, height: f64) -> DockRequest {
        DockRequest { widgets, width, height, ..Default::default() }
    }

    fn live(kind: &str, phase: &str, hidden: bool) -> LiveCard {
        LiveCard { kind: kind.into(), id: format!("{kind}-1"), phase: phase.into(), hidden }
    }

    fn kinds(l: &DockLayout) -> Vec<&str> {
        l.cells.iter().map(|c| c.kind.as_str()).collect()
    }

    fn drawn(l: &DockLayout) -> Vec<DockRect> {
        let mut all: Vec<DockRect> = l.cells.iter().map(|c| c.rect).collect();
        all.extend(l.more);
        all.extend(l.free);
        all.extend(l.live.as_ref().map(|s| s.rect));
        all.extend(l.pills_rect);
        all
    }

    /// Everything drawn lies inside the dock and nothing overlaps (checked from the rects
    /// themselves, a route apart from the packer's own sums).
    fn inside(l: &DockLayout, width: f64, height: f64) {
        let all = drawn(l);
        for r in &all {
            assert!(r.x >= 0.0 && r.y >= 0.0 && r.x + r.width <= width + 0.01 && r.y + r.height <= height + 0.01, "{r:?} leaves {width} x {height}");
            assert_eq!((r.x.fract(), r.y.fract(), r.width.fract(), r.height.fract()), (0.0, 0.0, 0.0, 0.0), "{r:?} is not in whole points");
        }
        for (i, a) in all.iter().enumerate() {
            for b in &all[i + 1..] {
                let apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
                assert!(apart, "{a:?} overlaps {b:?}");
            }
        }
    }

    fn bottom(l: &DockLayout) -> f64 {
        drawn(l).iter().map(|r| r.y + r.height).fold(0.0, f64::max)
    }

    #[test]
    fn the_duo_dock_fills_its_height_with_the_fresh_install_widgets() {
        // The open Duo held wide, split on the fold: a 451 x 378 dock under the picture.
        let mut r = grid(None, 451.0, 378.0);
        r.idle = vec!["hype_train".into()];
        let l = layout(&r);
        assert_eq!(kinds(&l), vec!["drops", "points", "streamer"]);
        assert_eq!((l.cells[1].size, l.cells[1].rect.width), (Size::Medium, 451.0), "the lone small draws medium");
        assert!(l.folded.is_empty() && l.free.is_none());
        assert_eq!(bottom(&l), 378.0, "no empty space under the last row");
        assert_eq!(l.owns, vec!["drop", "points_inline"]);
        inside(&l, 451.0, 378.0);
    }

    #[test]
    fn a_lone_small_widget_draws_medium() {
        let l = layout(&grid(w(&[("points", "small"), ("drops", "medium")]), 451.0, 300.0));
        assert_eq!(l.cells[0].size, Size::Medium);
        assert!(l.cells[0].resized);
        assert_eq!(l.cells[0].rect.width, 451.0);
    }

    #[test]
    fn large_widgets_shrink_before_anything_folds() {
        let l = layout(&grid(w(&[("drops", "large"), ("streamer", "large"), ("points", "small")]), 451.0, 320.0));
        assert_eq!(kinds(&l), vec!["drops", "streamer"]);
        assert!(l.cells.iter().all(|c| c.size == Size::Medium && c.resized));
        assert_eq!(l.folded, vec!["points"]);
        let more = l.more.expect("the pills row");
        assert_eq!((more.y, more.height), (320.0 - PILL_ROW, PILL_ROW));
        assert_eq!(bottom(&l), 320.0);
        inside(&l, 451.0, 320.0);
    }

    #[test]
    fn rows_grow_to_their_maximum_then_offer_a_free_row() {
        let l = layout(&grid(w(&[("points", "small"), ("sound", "small")]), 451.0, 420.0));
        let free = l.free.expect("a free row");
        assert_eq!(l.cells[0].rect.height, 160.0, "the row grew to its maximum first");
        assert!(free.height >= FREE_ROW_MIN);
        assert_eq!(bottom(&l), 420.0);
        inside(&l, 451.0, 420.0);
    }

    #[test]
    fn a_medium_row_given_its_large_height_draws_large() {
        // The split dragged toward chat leaves a 279 pt dock: Drops' row takes the spare.
        let l = layout(&grid(w(&[("drops", "medium"), ("points", "small"), ("hype_train", "small"), ("streamer", "medium")]), 566.0, 279.0));
        assert_eq!(l.cells[0].kind, "drops");
        assert!(l.cells[0].rect.height >= 220.0);
        assert_eq!(l.cells[0].size, Size::Large);
        assert!(l.cells[0].resized);
        let roomy = layout(&grid(w(&[("points", "medium")]), 451.0, 300.0));
        assert_eq!(roomy.cells[0].size, Size::Medium, "a kind with no large form stays medium");
    }

    #[test]
    fn with_every_kind_docked_no_card_grows_past_its_maximum() {
        // Every kind there is, at its default size, on a dock taller than all their maxima: the
        // cards stop at their maximums and the rest stays plain page (no tall blank glass).
        let all = Some(KINDS.iter().map(|k| DockWidget::new(k.kind, k.default)).collect::<Vec<_>>());
        let req = grid(all, 451.0, 3000.0);
        let l = layout(&req);
        assert!(l.free.is_none() && l.gallery.is_empty());
        assert!(bottom(&l) < 3000.0, "the spare stays under the last row");
        inside(&l, 451.0, 3000.0);
        no_blank_glass("every kind", &req, &l);
    }

    /// No full-width card drawn taller than its drawn size's maximum (or its measured height): a
    /// card taller than its content is blank glass. A pair's shorter card takes its row's height,
    /// so only full-width cards are held to it.
    fn no_blank_glass(name: &str, req: &DockRequest, l: &DockLayout) {
        for c in &l.cells {
            if c.rect.width < l.content_width.floor() - 0.5 {
                continue;
            }
            let Some(k) = KINDS.iter().find(|k| k.kind == c.kind) else { continue };
            let measured = req.heights.get(c.kind.as_str()).copied().unwrap_or(0.0);
            let cap = k.max[c.size.index()].max(k.min[c.size.index()]).max(measured);
            assert!(c.rect.height <= cap + 1.0, "{name}: {} drawn {} tall past its maximum {cap}", c.kind, c.rect.height);
        }
    }

    #[test]
    fn measured_heights_raise_a_row_above_its_minimum() {
        let mut r = grid(w(&[("streamer", "medium")]), 451.0, 378.0);
        r.heights.insert("streamer".into(), 190.0);
        let l = layout(&r);
        assert!(l.cells[0].rect.height >= 190.0);
        let mut squeezed = grid(w(&[("drops", "medium"), ("streamer", "medium")]), 451.0, 320.0);
        squeezed.heights.insert("drops".into(), 250.0);
        let l = layout(&squeezed);
        assert_eq!(kinds(&l), vec!["drops"], "a taller measure folds the next row instead of squeezing");
        assert!(l.cells[0].rect.height >= 250.0);
    }

    #[test]
    fn an_empty_dock_is_one_add_tile() {
        let l = layout(&grid(w(&[]), 451.0, 378.0));
        assert!(l.cells.is_empty());
        assert_eq!(l.free, Some(rect(0.0, 0.0, 451.0, 378.0)));
        assert_eq!(l.gallery.len(), KINDS.iter().filter(|k| k.needs == Needs::Anyone).count(), "a viewer is offered no role card");
    }

    fn with_role(mut r: DockRequest, role: &str) -> DockRequest {
        r.role = Some(role.into());
        r
    }

    #[test]
    fn role_cards_show_only_to_the_roles_they_need() {
        let saved = w(&[("moderation", "medium"), ("channel", "medium"), ("drops", "medium")]);
        let viewer = layout(&grid(saved.clone(), 451.0, 600.0));
        assert_eq!(kinds(&viewer), vec!["drops"], "a viewer sees neither");
        assert_eq!(viewer.widgets.len(), 3, "the saved list keeps them");
        assert!(viewer.gallery.iter().all(|g| g.kind != "moderation" && g.kind != "channel"));
        assert_eq!(kinds(&layout(&with_role(grid(saved.clone(), 451.0, 600.0), "moderator"))), vec!["moderation", "drops"]);
        assert_eq!(kinds(&layout(&with_role(grid(saved.clone(), 451.0, 600.0), "editor"))), vec!["channel", "drops"]);
        assert_eq!(kinds(&layout(&with_role(grid(saved, 451.0, 600.0), "broadcaster"))), vec!["moderation", "channel", "drops"]);
        let gallery = layout(&with_role(grid(w(&[]), 451.0, 378.0), "moderator_editor")).gallery;
        assert!(gallery.iter().any(|g| g.kind == "moderation") && gallery.iter().any(|g| g.kind == "channel"));
        // A hidden role card never counts toward "every widget is idle".
        let mut idle = grid(w(&[("moderation", "medium"), ("clips", "medium")]), 451.0, 378.0);
        idle.idle = vec!["clips".into()];
        assert_eq!(kinds(&layout(&idle)), vec!["clips"], "the one shown widget, idle, still draws");
    }

    #[test]
    fn working_cards_keep_fixed_heights() {
        // No auto-promotion and no leftover share: a lone medium Moderation on a tall dock stays
        // medium at its maximum, and the rest is the free row.
        let l = layout(&with_role(grid(w(&[("moderation", "medium")]), 451.0, 600.0), "moderator"));
        assert_eq!((l.cells[0].size, l.cells[0].rect.height), (Size::Medium, 250.0));
        assert!(l.free.is_some());
        // A measured height never raises a working card.
        let mut r = with_role(grid(w(&[("moderation", "medium"), ("drops", "medium")]), 451.0, 378.0), "moderator");
        r.heights.insert("moderation".into(), 330.0);
        assert_eq!(kinds(&layout(&r)), vec!["moderation", "drops"]);
        // With only working rows and no free row, the rest stays empty under the last row.
        let mut full = with_role(grid(Some(KINDS.iter().map(|k| DockWidget::new(k.kind, k.default)).collect()), 451.0, 3000.0), "broadcaster");
        full.idle = vec![];
        let l = layout(&full);
        let m = l.cells.iter().find(|c| c.kind == "moderation").unwrap();
        assert!(m.rect.height <= 250.0, "the working row never takes the leftover");
    }

    #[test]
    fn a_working_card_gets_its_large_size_back_once_the_fold_frees_room() {
        // The Duo: Moderation large beside the hype train fits (304 + 10 + 64 = 378).
        let l = layout(&with_role(grid(w(&[("moderation", "large"), ("hype_train", "medium")]), 451.0, 378.0), "moderator"));
        assert_eq!(l.cells[0].size, Size::Large);
        assert!(l.cells[0].rect.height >= 304.0);
        // With drops too, the shrink loop makes it medium and the fold sends drops and the train to
        // pills; the room that frees gives Large back.
        let l = layout(&with_role(grid(w(&[("moderation", "large"), ("drops", "medium"), ("hype_train", "medium")]), 451.0, 378.0), "moderator"));
        assert_eq!(kinds(&l), vec!["moderation"]);
        assert_eq!(l.cells[0].size, Size::Large);
        assert!(!l.cells[0].resized);
        assert_eq!(l.folded, vec!["drops", "hype_train"]);
        assert!(l.more.is_some());
        inside(&l, 451.0, 378.0);
    }

    #[test]
    fn late_role_cards_take_only_room_nobody_uses() {
        // A free row exists: the late card draws there; the cards above keep their rects.
        let base = grid(w(&[("points", "small"), ("sound", "small"), ("moderation", "medium")]), 451.0, 700.0);
        let mut reference = with_role(base.clone(), "moderator");
        reference.widgets = w(&[("points", "small"), ("sound", "small")]);
        let refl = layout(&reference);
        let mut late = with_role(base, "moderator");
        late.late = vec!["moderation".into()];
        let l = layout(&late);
        assert_eq!(l.cells[0].rect, refl.cells[0].rect, "a card already drawn keeps its rect");
        assert_eq!(l.cells[1].rect, refl.cells[1].rect);
        let m = l.cells.iter().find(|c| c.kind == "moderation").expect("drawn in the free row");
        assert_eq!(m.rect.y, refl.free.unwrap().y);
        inside(&l, 451.0, 700.0);
        // No free row and no pills row: it waits.
        let mut waits = with_role(grid(None, 451.0, 378.0), "moderator");
        waits.widgets = w(&[("drops", "medium"), ("points", "small"), ("streamer", "medium"), ("moderation", "medium")]);
        waits.late = vec!["moderation".into()];
        let l = layout(&waits);
        assert!(!kinds(&l).contains(&"moderation") && !l.folded.contains(&"moderation".to_string()));
        // A pills row exists: it joins the pills.
        let mut pills = with_role(grid(w(&[("drops", "large"), ("streamer", "large"), ("points", "small"), ("moderation", "medium")]), 451.0, 300.0), "moderator");
        pills.late = vec!["moderation".into()];
        assert_eq!(layout(&pills).folded.last().map(String::as_str), Some("moderation"));
        // Editing draws the saved order.
        let mut editing = waits.clone();
        editing.editing = true;
        assert!(layout(&editing).cells.iter().any(|c| c.kind == "moderation") || layout(&editing).folded.contains(&"moderation".to_string()));
    }

    #[test]
    fn a_strip_folds_working_cards_taller_than_it_into_a_more_card() {
        let mut r = with_role(grid(w(&[("streamer", "medium"), ("moderation", "medium"), ("sound", "small")]), 645.0, 132.0), "moderator");
        r.form = "strip".into();
        let l = layout(&r);
        assert_eq!(kinds(&l), vec!["streamer", "sound"]);
        assert_eq!(l.folded, vec!["moderation"]);
        let more = l.more.expect("the more card");
        assert_eq!(more.width, strip_unit(132.0));
        assert_eq!(more.x + more.width, l.content_width.max(645.0).min(more.x + more.width));
        // Ordinary kinds never fold out of a strip.
        let mut plain = grid(w(&[("mentions", "small"), ("second_chat", "medium")]), 645.0, 132.0);
        plain.form = "strip".into();
        let l = layout(&plain);
        assert!(l.folded.is_empty() && l.more.is_none());
    }

    #[test]
    fn a_dock_too_short_for_any_row_is_one_pills_row_and_under_that_withheld() {
        let l = layout(&grid(None, 451.0, 100.0));
        assert!(l.cells.is_empty());
        assert_eq!(l.more, Some(rect(0.0, 0.0, 451.0, 100.0)));
        assert!(!l.withheld);
        let tiny = layout(&grid(None, 451.0, 30.0));
        assert!(tiny.withheld && tiny.cells.is_empty() && tiny.more.is_none() && tiny.owns.is_empty());
    }

    #[test]
    fn idle_widgets_fold_away_except_while_editing_or_when_all_are_idle() {
        let mut r = grid(w(&[("hype_train", "small"), ("points", "small")]), 451.0, 300.0);
        r.idle = vec!["hype_train".into()];
        assert_eq!(kinds(&layout(&r)), vec!["points"]);
        r.editing = true;
        let l = layout(&r);
        assert_eq!(kinds(&l), vec!["hype_train", "points"]);
        assert!(l.cells[0].idle && !l.cells[1].idle);
        r.editing = false;
        r.idle = vec!["hype_train".into(), "points".into()];
        assert_eq!(kinds(&layout(&r)).len(), 2, "never a blank dock when everything is idle");
    }

    #[test]
    fn an_open_prediction_takes_the_dock_over_with_the_widgets_as_pills() {
        let mut r = grid(None, 451.0, 378.0);
        r.live = vec![live("prediction", "open", false)];
        let l = layout(&r);
        let slot = l.live.clone().expect("taken over");
        assert!(!slot.pill);
        assert_eq!(slot.rect.height, 378.0 - GAP - PILL_ROW);
        assert_eq!(l.pills.len(), DEFAULT_WIDGETS.len());
        assert!(l.cells.is_empty() && !l.live_in_chat);
        assert!(l.owns.contains(&"prediction".to_string()) && l.owns.contains(&"hype".to_string()));
        inside(&l, 451.0, 378.0);
    }

    #[test]
    fn a_waiting_or_hidden_card_is_one_pill_over_the_grid_and_its_result_takes_over_again() {
        for (phase, hidden) in [("waiting", false), ("open", true), ("waiting", true)] {
            let mut r = grid(None, 451.0, 378.0);
            r.live = vec![live("poll", phase, hidden)];
            let l = layout(&r);
            let slot = l.live.clone().expect("the pill");
            assert!(slot.pill, "{phase} hidden {hidden}");
            assert_eq!(slot.rect.height, PILL_ROW);
            assert_eq!(l.cells[0].rect.y, PILL_ROW + GAP);
            assert_eq!(bottom(&l), 378.0);
            inside(&l, 451.0, 378.0);
        }
        let mut r = grid(None, 451.0, 378.0);
        r.live = vec![live("prediction", "result", false)];
        assert!(!layout(&r).live.unwrap().pill);
    }

    #[test]
    fn live_cards_stay_over_chat_when_asked_when_short_editing_or_not_on_a_grid() {
        let mut r = grid(None, 451.0, 378.0);
        r.live = vec![live("poll", "open", false)];
        r.live_cards = "chat".into();
        let l = layout(&r);
        assert!(l.live_in_chat && l.live.is_none() && !l.cells.is_empty());
        assert!(!l.owns.contains(&"poll".to_string()));
        r.live_cards = String::new();
        r.height = 150.0;
        assert!(layout(&r).live_in_chat, "no room for the card");
        r.height = 378.0;
        r.editing = true;
        assert!(layout(&r).live_in_chat, "editing holds it back");
        r.editing = false;
        for form in ["pills", "strip"] {
            r.form = form.into();
            assert!(layout(&r).live_in_chat, "{form}");
        }
    }

    #[test]
    fn the_viewers_vote_order_picks_the_card_and_the_other_stays_over_chat() {
        let mut r = grid(None, 451.0, 378.0);
        r.live = vec![live("poll", "open", false), live("prediction", "open", false)];
        let l = layout(&r);
        assert_eq!(l.live.as_ref().unwrap().kind, "prediction");
        assert!(l.live_in_chat && !l.owns.contains(&"poll".to_string()));
        r.order = Some("poll-first".into());
        assert_eq!(layout(&r).live.unwrap().kind, "poll");
        r.live[0].hidden = true;
        assert_eq!(layout(&r).live.unwrap().kind, "prediction", "a hidden card gives way to the other");
    }

    #[test]
    fn a_strip_scrolls_sideways_draws_large_as_medium_and_fills_when_narrow() {
        let mut r = grid(w(&[("drops", "large"), ("points", "small"), ("streamer", "medium"), ("sound", "small")]), 645.0, 132.0);
        r.form = "strip".into();
        let l = layout(&r);
        assert_eq!(l.cells[0].size, Size::Medium);
        assert_eq!(l.cells[0].rect.width, 172.0 * 2.0 + GAP);
        assert_eq!(l.cells[1].rect.x, 172.0 * 2.0 + GAP * 2.0);
        assert!(l.content_width > 645.0);
        let mut few = grid(w(&[("points", "small"), ("sound", "small")]), 645.0, 132.0);
        few.form = "strip".into();
        let l = layout(&few);
        assert_eq!(l.cells[1].rect.x + l.cells[1].rect.width, 645.0, "two cards fill the strip");
        assert_eq!(l.content_width, 645.0);
    }

    #[test]
    fn saved_lists_from_anywhere_read_safely() {
        let saved = w(&[("drops", "small"), ("future_kind", "huge"), ("drops", "large"), ("POINTS", "")]);
        let n = normalize(saved.as_deref());
        assert_eq!(n, vec![
            DockWidget::new("drops", Size::Medium),
            DockWidget { kind: "future_kind".into(), size: "huge".into() },
            DockWidget::new("points", Size::Small),
        ]);
        let l = layout(&grid(saved, 451.0, 378.0));
        assert_eq!(kinds(&l), vec!["drops", "points"], "an unknown kind is kept in the list, never drawn");
        for (wd, ht) in [(-5.0, f64::NAN), (f64::INFINITY, 300.0), (1e6, 1e6), (19.5, 19.5), (60.0, 400.0)] {
            let l = layout(&grid(None, wd, ht));
            inside(&l, finite(wd), finite(ht));
        }
        assert!(layout(&grid(None, 60.0, 400.0)).withheld, "too narrow for a column");
    }

    #[test]
    fn merged_kinds_read_as_the_card_they_joined() {
        // Saved before the merge: the parts become one card, at a size it allows, in the
        // first part's place.
        let saved = w(&[("you_here", "small"), ("drops", "medium"), ("streamer", "large"), ("sleep_timer", "medium"), ("together", "small")]);
        assert_eq!(normalize(saved.as_deref()), vec![
            DockWidget::new("streamer", Size::Medium),
            DockWidget::new("drops", Size::Medium),
            DockWidget::new("sound", Size::Medium),
        ]);
        let base = w(&[("drops", "medium")]);
        let added = edit(base.as_deref(), &DockEdit::Add { kind: "live_pulse".into(), before: None });
        assert_eq!(added.iter().map(|w| w.kind.as_str()).collect::<Vec<_>>(), vec!["drops", "streamer"]);
        assert!(edit(Some(&added), &DockEdit::Remove { kind: "together".into() }).iter().all(|w| w.kind != "streamer"));
        assert!(KINDS.iter().all(|k| merged_kind(k.kind) == k.kind), "a live kind is never merged away");
    }

    #[test]
    fn the_folded_count_never_rises_as_the_dock_grows() {
        let mut last = usize::MAX;
        for h in 0..1000 {
            let l = layout(&grid(None, 451.0, h as f64));
            let hidden = l.folded.len() + if l.withheld { 1 } else { 0 };
            assert!(hidden <= last || last == usize::MAX, "height {h}: {hidden} folded after {last}");
            last = hidden.min(last);
            if h as f64 >= PILL_ROW {
                inside(&l, 451.0, h as f64);
            }
        }
    }

    #[test]
    fn edits_add_remove_resize_and_move() {
        let base = w(&[("drops", "medium"), ("points", "small")]);
        let added = edit(base.as_deref(), &DockEdit::Add { kind: "sound".into(), before: Some("points".into()) });
        assert_eq!(added.iter().map(|w| w.kind.as_str()).collect::<Vec<_>>(), vec!["drops", "sound", "points"]);
        let again = edit(Some(&added), &DockEdit::Add { kind: "points".into(), before: Some("drops".into()) });
        assert_eq!(again[0].kind, "points", "adding a docked kind moves it");
        assert_eq!(again.len(), 3);
        let removed = edit(Some(&again), &DockEdit::Remove { kind: "drops".into() });
        assert!(removed.iter().all(|w| w.kind != "drops"));
        let resized = edit(base.as_deref(), &DockEdit::Resize { kind: "drops".into(), size: None });
        assert_eq!(resized[0].size, "large");
        let wrapped = edit(Some(&resized), &DockEdit::Resize { kind: "drops".into(), size: None });
        assert_eq!(wrapped[0].size, "medium");
        let refused = edit(base.as_deref(), &DockEdit::Resize { kind: "drops".into(), size: Some(Size::Small) });
        assert_eq!(refused[0].size, "medium", "a size the kind does not allow changes nothing");
        let moved = edit(base.as_deref(), &DockEdit::Move { kind: "drops".into(), before: None });
        assert_eq!(moved[1].kind, "drops", "no neighbor is the end");
        let unknown = edit(base.as_deref(), &DockEdit::Move { kind: "drops".into(), before: Some("gone".into()) });
        assert_eq!(unknown[1].kind, "drops", "a neighbor not docked is the end");
        let itself = edit(base.as_deref(), &DockEdit::Move { kind: "drops".into(), before: Some("drops".into()) });
        assert_eq!(itself, normalize(base.as_deref()), "before itself changes nothing");
        let front = edit(Some(&moved), &DockEdit::Move { kind: "drops".into(), before: Some("points".into()) });
        assert_eq!(front[0].kind, "drops", "a drop at the front names the first card");
        assert_eq!(edit(base.as_deref(), &DockEdit::Reset), default_widgets());
        assert_eq!(edit(base.as_deref(), &DockEdit::Add { kind: "nope".into(), before: None }), normalize(base.as_deref()));
        assert!(edit(Some(&[]), &DockEdit::Remove { kind: "drops".into() }).is_empty(), "an emptied dock stays empty");
    }

    #[test]
    fn every_kind_has_words_sizes_and_heights() {
        for k in &KINDS {
            assert!(!k.name_text().is_empty() && k.line_text().ends_with('.'));
            assert!(k.sizes.contains(&k.default));
            assert!(k.sizes.iter().any(|s| *s != Size::Small), "{}: a lone small needs a two-column size", k.kind);
            for s in [Size::Small, Size::Medium, Size::Large] {
                let i = s.index();
                assert_eq!(k.sizes.contains(&s), k.min[i] > 0.0, "{}: {:?}", k.kind, s);
                assert!(k.max[i] >= k.min[i]);
            }
        }
        for (k, s) in DEFAULT_WIDGETS {
            assert!(kind_of(k).is_some_and(|i| i.sizes.contains(&s)));
        }
    }

    #[test]
    fn every_kind_key_resolves_in_every_locale() {
        for &locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(locale);
            for k in &KINDS {
                assert!(tr.try_t(k.name_key()).is_some(), "{:?} missing {}", locale, k.name_key());
                assert!(tr.try_t(k.line_key()).is_some(), "{:?} missing {}", locale, k.line_key());
                if !k.empty_key().is_empty() {
                    assert!(tr.try_t(k.empty_key()).is_some(), "{:?} missing {}", locale, k.empty_key());
                }
            }
        }
    }

    #[test]
    fn lenient_reads() {
        use serde_json::json;
        assert_eq!(read_widgets(Some(&json!([{ "kind": "drops", "size": "large" }, 7, { "kind": "" }, { "size": "small" }, { "kind": "x" }]))),
            Some(vec![DockWidget { kind: "drops".into(), size: "large".into() }, DockWidget { kind: "x".into(), size: String::new() }]));
        assert_eq!(read_widgets(Some(&json!("drops"))), None);
        assert_eq!(read_widgets(None), None);
        assert_eq!(read_share(Some(&json!(0.95))), Some(0.9));
        assert_eq!(read_share(Some(&json!("half"))), None);
        assert_eq!(read_word(Some(&json!("e")), &["a", "b"], "auto"), "auto");
        assert_eq!(layout_json(r#"{"width":"wide"}"#), serde_json::to_string(&layout(&DockRequest::default())).unwrap());
    }

    fn authored() -> Vec<(&'static str, DockRequest)> {
        let with = |widgets: Option<Vec<DockWidget>>, width: f64, height: f64, f: &dyn Fn(&mut DockRequest)| {
            let mut r = grid(widgets, width, height);
            f(&mut r);
            r
        };
        vec![
            ("duo_wide_fresh_install", with(None, 451.0, 378.0, &|r| r.idle = vec!["hype_train".into()])),
            ("duo_wide_hype_train_running", with(None, 451.0, 378.0, &|_| {})),
            ("duo_camera_leading", with(None, 367.0, 412.0, &|r| r.idle = vec!["hype_train".into()])),
            ("ipad_13_columns", with(None, 816.0, 562.0, &|r| r.idle = vec!["hype_train".into()])),
            ("lone_small_draws_medium", with(w(&[("points", "small"), ("drops", "medium")]), 451.0, 300.0, &|_| {})),
            ("large_shrinks_then_folds", with(w(&[("drops", "large"), ("streamer", "large"), ("points", "small")]), 451.0, 300.0, &|_| {})),
            ("free_row_offered", with(w(&[("points", "small"), ("sound", "small")]), 451.0, 420.0, &|_| {})),
            ("all_kinds_share_the_spare", with(w(&[("drops", "medium"), ("points", "small"), ("hype_train", "small"), ("streamer", "medium"), ("sound", "medium")]), 451.0, 900.0, &|_| {})),
            ("measured_heights", with(None, 451.0, 378.0, &|r| {
                r.idle = vec!["hype_train".into()];
                r.heights = [("drops".to_string(), 150.0), ("streamer".to_string(), 118.5)].into_iter().collect();
            })),
            ("empty_dock", with(w(&[]), 451.0, 378.0, &|_| {})),
            ("too_short_for_a_row", with(None, 451.0, 100.0, &|_| {})),
            ("withheld", with(None, 451.0, 30.0, &|r| r.live = vec![live("poll", "open", false)])),
            ("editing_shows_idle", with(None, 451.0, 378.0, &|r| {
                r.idle = vec!["hype_train".into(), "drops".into()];
                r.editing = true;
            })),
            ("all_idle_still_draws", with(w(&[("hype_train", "small"), ("drops", "medium")]), 451.0, 378.0, &|r| {
                r.idle = vec!["hype_train".into(), "drops".into()];
            })),
            ("prediction_takes_over", with(None, 451.0, 378.0, &|r| r.live = vec![live("prediction", "open", false)])),
            ("takeover_without_room_for_pills", with(None, 451.0, 220.0, &|r| r.live = vec![live("poll", "open", false)])),
            ("poll_hidden_until_result", with(None, 451.0, 378.0, &|r| r.live = vec![live("poll", "open", true)])),
            ("prediction_waiting", with(None, 451.0, 378.0, &|r| r.live = vec![live("prediction", "waiting", false)])),
            ("prediction_result", with(None, 451.0, 378.0, &|r| r.live = vec![live("prediction", "result", true)])),
            ("live_cards_in_chat", with(None, 451.0, 378.0, &|r| {
                r.live = vec![live("prediction", "open", false)];
                r.live_cards = "chat".into();
            })),
            ("short_dock_keeps_the_card_in_chat", with(None, 451.0, 150.0, &|r| r.live = vec![live("poll", "open", false)])),
            ("poll_first_order", with(None, 451.0, 378.0, &|r| {
                r.live = vec![live("prediction", "open", false), live("poll", "open", false)];
                r.order = Some("poll-first".into());
            })),
            ("upright_strip", with(None, 645.0, 132.0, &|r| {
                r.form = "strip".into();
                r.idle = vec!["hype_train".into()];
            })),
            ("upright_strip_two_cards_fill", with(w(&[("points", "small"), ("sound", "small")]), 645.0, 132.0, &|r| r.form = "strip".into())),
            ("upright_strip_with_a_prediction", with(None, 645.0, 132.0, &|r| {
                r.form = "strip".into();
                r.live = vec![live("prediction", "open", false)];
            })),
            ("bars_hold_pills", with(None, 0.0, 0.0, &|r| {
                r.form = "pills".into();
                r.idle = vec!["hype_train".into()];
            })),
            ("unknown_and_repeated_kinds", with(w(&[("drops", "small"), ("future_kind", "huge"), ("drops", "large"), ("POINTS", "")]), 451.0, 378.0, &|_| {})),
            // Slice 2's kinds.
            ("slice2_kinds_on_an_ipad", with(w(&[
                ("streamer", "large"), ("emote_board", "medium"), ("mentions", "small"), ("sound", "small"), ("clips", "medium"),
            ]), 816.0, 900.0, &|_| {})),
            ("second_chat_large_on_the_duo", with(w(&[("second_chat", "large"), ("points", "small"), ("sound", "small")]), 451.0, 378.0, &|_| {})),
            ("slice2_large_forms_shrink_then_fold", with(w(&[("streamer", "large"), ("clips", "large"), ("second_chat", "large")]), 451.0, 378.0, &|_| {})),
            ("slice2_idle_until_data", with(w(&[("emote_board", "medium"), ("clips", "medium"), ("sound", "small"), ("streamer", "medium")]), 451.0, 378.0, &|r| {
                r.idle = vec!["emote_board".into(), "clips".into()];
            })),
            ("mentions_own_the_arrival_card", with(w(&[("mentions", "medium"), ("drops", "medium")]), 451.0, 378.0, &|_| {})),
            ("slice2_strip", with(w(&[("streamer", "large"), ("sound", "small"), ("second_chat", "large"), ("mentions", "small")]), 645.0, 132.0, &|r| r.form = "strip".into())),
            ("slice2_pills", with(w(&[("streamer", "medium"), ("emote_board", "medium"), ("mentions", "small"), ("clips", "medium"), ("sound", "small"), ("second_chat", "large")]), 0.0, 0.0, &|r| r.form = "pills".into())),
            // Saved before the merge into one card per subject.
            ("merged_kinds_read_as_their_card", with(w(&[("you_here", "small"), ("live_pulse", "medium"), ("together", "small"), ("sleep_timer", "small"), ("drops", "medium")]), 451.0, 378.0, &|_| {})),
            // Slice 3: the working cards (role-gated, fixed slots).
            ("slice3_viewer_sees_no_role_card", with(w(&[("moderation", "medium"), ("channel", "medium"), ("drops", "medium")]), 451.0, 378.0, &|_| {})),
            ("slice3_moderation_beside_drops", with(w(&[("moderation", "medium"), ("drops", "medium")]), 451.0, 378.0, &|r| r.role = Some("moderator".into()))),
            // Moderation does not fit after Your channel: it folds alone and Drops still draws.
            ("slice3_moderation_folds_alone_drops_draws", with(w(&[("channel", "medium"), ("moderation", "medium"), ("drops", "medium")]), 451.0, 378.0, &|r| r.role = Some("broadcaster".into()))),
            ("slice3_first_working_card_folds_alone", with(w(&[("moderation", "medium"), ("drops", "medium")]), 451.0, 200.0, &|r| r.role = Some("moderator".into()))),
            // An ordinary card that does not fit still folds everything after it.
            ("slice3_ordinary_card_folds_the_tail", with(w(&[("streamer", "large"), ("drops", "medium"), ("moderation", "medium")]), 451.0, 300.0, &|r| r.role = Some("moderator".into()))),
            ("slice3_moderation_large_beside_hype", with(w(&[("moderation", "large"), ("hype_train", "medium")]), 451.0, 378.0, &|r| r.role = Some("moderator".into()))),
            ("slice3_moderation_large_size_back", with(w(&[("moderation", "large"), ("drops", "medium"), ("hype_train", "medium")]), 451.0, 378.0, &|r| r.role = Some("moderator".into()))),
            ("slice3_fresh_dock_plus_moderation", with(w(&[("drops", "medium"), ("points", "small"), ("streamer", "medium"), ("moderation", "medium")]), 451.0, 378.0, &|r| r.role = Some("moderator".into()))),
            ("slice3_late_card_in_the_free_row", with(w(&[("points", "small"), ("sound", "small"), ("moderation", "medium")]), 451.0, 700.0, &|r| {
                r.role = Some("moderator".into());
                r.late = vec!["moderation".into()];
            })),
            ("slice3_late_card_waits", with(w(&[("drops", "medium"), ("points", "small"), ("streamer", "medium"), ("moderation", "medium")]), 451.0, 378.0, &|r| {
                r.role = Some("moderator".into());
                r.late = vec!["moderation".into()];
            })),
            ("slice3_strip_folds_working_cards", with(w(&[("streamer", "medium"), ("moderation", "medium"), ("sound", "small")]), 645.0, 132.0, &|r| {
                r.form = "strip".into();
                r.role = Some("moderator".into());
            })),
            ("slice3_commands_small_pair", with(w(&[("commands", "small"), ("points", "small")]), 451.0, 378.0, &|_| {})),
        ]
    }

    fn registry_path() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join("fixtures").join("watch-dock-registry.json")
    }

    /// The registry file the phones' copies of `KINDS` are checked against; rewritten only with
    /// `UPDATE_GOLDEN=1`.
    #[test]
    fn the_shared_registry_file_matches_the_kinds() {
        let fresh = registry();
        if std::env::var("UPDATE_GOLDEN").is_ok_and(|v| v == "1") {
            std::fs::write(registry_path(), serde_json::to_string_pretty(&fresh).unwrap() + "\n").unwrap();
        }
        let stored: Vec<RegistryRow> = serde_json::from_str(
            &std::fs::read_to_string(registry_path()).expect("run once with UPDATE_GOLDEN=1"),
        )
        .expect("registry file parses");
        assert_eq!(stored, fresh, "the kinds moved: regenerate with UPDATE_GOLDEN=1 and update the phones' copies");
    }

    #[test]
    fn slice_two_kinds_fold_while_idle_and_mentions_own_the_arrival_card() {
        let mut r = grid(w(&[("clips", "medium"), ("emote_board", "medium"), ("sound", "small")]), 451.0, 378.0);
        r.idle = vec!["clips".into(), "emote_board".into()];
        assert_eq!(kinds(&layout(&r)), vec!["sound"], "idle kinds fold out of a drawn grid");
        let l = layout(&grid(w(&[("mentions", "medium"), ("drops", "medium")]), 451.0, 378.0));
        assert!(l.owns.contains(&"mention_arrival".to_string()));
        assert!(l.owns.contains(&"drop".to_string()));
    }

    #[derive(Serialize, Deserialize)]
    struct Case {
        name: String,
        request: DockRequest,
        layout: DockLayout,
    }

    fn cases_path() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join("fixtures").join("watch-dock-cases.json")
    }

    #[test]
    fn every_authored_case_stays_inside_its_dock_without_blank_glass() {
        for (name, req) in authored() {
            let l = layout(&req);
            if req.form.is_empty() && req.height >= PILL_ROW {
                inside(&l, req.width, req.height);
                let drew = !drawn(&l).is_empty();
                assert!(drew, "{name}: a grid that fits a pills row draws something");
                no_blank_glass(name, &req, &l);
            }
        }
    }

    /// The case file every shell reads: compared here, rewritten only with
    /// `UPDATE_GOLDEN=1` (review the diff: it is the rule every shell follows).
    #[test]
    fn the_shared_case_file_matches_the_rule() {
        let fresh: Vec<Case> = authored()
            .into_iter()
            .map(|(name, request)| Case { name: name.to_string(), layout: layout(&request), request })
            .collect();
        if std::env::var("UPDATE_GOLDEN").is_ok_and(|v| v == "1") {
            let text = serde_json::to_string_pretty(&fresh).unwrap() + "\n";
            std::fs::create_dir_all(cases_path().parent().unwrap()).unwrap();
            std::fs::write(cases_path(), text).unwrap();
        }
        let stored: Vec<Case> =
            serde_json::from_str(&std::fs::read_to_string(cases_path()).expect("run once with UPDATE_GOLDEN=1")).expect("case file parses");
        assert_eq!(stored.len(), fresh.len(), "a case was added or removed: regenerate with UPDATE_GOLDEN=1 and review");
        for (s, f) in stored.iter().zip(&fresh) {
            assert_eq!(s.name, f.name);
            assert_eq!(s.request, f.request, "{}: the request changed; regenerate with UPDATE_GOLDEN=1", s.name);
            assert_eq!(s.layout, layout(&s.request), "{}: the rule moved; regenerate with UPDATE_GOLDEN=1 and review the diff", s.name);
        }
    }
}
