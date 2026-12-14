//! What sits at the top of a chat column, and how much of it may open.
//!
//! A poll, a prediction and the watched stream's drop progress can all want the top of chat at
//! once. Opened together on a short column (a foldable's side-docked chat, a phone in portrait)
//! they left no room to read or type, and a drop card painted over the poll's fold control. So
//! every shell asks Rust for one layout: which cards show in what order, the one card that may
//! be open (the rest are one-line strips), and the most height the whole stack may take. The
//! shells only draw it, scrolling an open card's body inside that height.

//!
//! The eight cards (SN-284): `hype`, the votes (`prediction`, `poll`), `drop`, the channel's
//! pinned message (`channel_pin`), the mention context card (`mention_context`), the channel's
//! charity fundraiser (`charity`) and the pinned mentions (`mention_pins`). The stack floats
//! over the chat on every surface and never takes
//! more than `MAX_SHARE` of it. Budget, in order: the pinned mentions' floor (the newest row
//! and a count) is reserved first and never folded; the other cards are strips, and the ones
//! that do not fit fold, lowest rank (last) first, into one "N more cards" strip; the open card
//! takes what it needs next; the pinned mentions take the rest, up to their natural height, and
//! scroll inside. On a column too short for the floor and a "N more cards" strip, the floor is
//! one line with the count inline and "N more cards" merges into that count line. Which card
//! is open never depends on heights, so a measured height can never change the choice and
//! loop. The shared cases (`tests/fixtures/chat-top-stack-cases.json`) pin all of it for every
//! shell.
//!
//! The fundraiser steps aside. While a hype train, a vote, a drop or the mention context card is
//! up it has no slot at all, so the layout is exactly the one without it and it can never cost
//! another card its place or its automatic open. Beside only the channel pin and the pinned
//! mentions it never counts toward "N more cards" and never folds into it: it takes its strip
//! after the open card and before the pins grow past their floor, and with no room it is folded
//! silently (Donate stays in the player overlay, About and the phones' chat menu). It never opens
//! by itself; opened by the viewer it is an ordinary open card.
//!
//! The desktop asks for one row instead of a pile of strips (`row`): one card leads in its own
//! look and the others are small icons at the end of it (`Form::Side`), so three cards take the
//! height of one. The lead is the card that can be acted on soonest (`lead_rank`): a running hype
//! train, a vote, the mention just opened, the drop, the channel's pin, and last a prediction only
//! waiting for its result. It opens in place; any other card opens under it, so a tap moves
//! neither the lead nor the icons. Nothing ever folds into "N more cards" there.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

/// The share of the chat column's height the stack may take, open card included.
pub const MAX_SHARE: f64 = 0.4;
/// Below this chat height (points on the iPhone, CSS pixels elsewhere) nothing opens by itself:
/// every card starts as a strip and the viewer opens the one they want.
pub const COMPACT_BELOW: f64 = 460.0;
/// The stack is never capped below this, so two strips always fit.
pub const MIN_HEIGHT: f64 = 76.0;

/// Every card, in the order the stack draws them top to bottom.
pub const CARD_ORDER: [&str; 8] = ["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "charity", "mention_pins"];

/// While any of these is in the stack the fundraiser (`charity`) has no slot: the layout is the
/// one without it.
pub const STEP_OUT_FOR: [&str; 5] = ["hype", "prediction", "poll", "drop", "mention_context"];

/// A card's measured heights per form. Shells keep the last measured height of each form and
/// send it; a missing or zero field takes the default for the card's kind.
#[derive(Deserialize, Serialize, Clone, Copy, Debug, Default, PartialEq)]
#[serde(default)]
pub struct CardHeights {
    /// The one-line strip. For `mention_pins`: the floor (newest row plus the count).
    pub strip: f64,
    /// The open body at its natural height. For `mention_pins`: every row, natural.
    pub open: f64,
    /// `mention_pins` only: the one-line form with the count inline.
    pub line: f64,
}

/// The height a strip, an open body and the count line take when a shell has not measured.
fn default_heights(kind: &str) -> CardHeights {
    match kind {
        "mention_pins" => CardHeights { strip: 64.0, open: 200.0, line: 28.0 },
        "poll" => CardHeights { strip: 36.0, open: 150.0, line: 0.0 },
        "prediction" => CardHeights { strip: 36.0, open: 170.0, line: 0.0 },
        "drop" => CardHeights { strip: 36.0, open: 120.0, line: 0.0 },
        "channel_pin" => CardHeights { strip: 36.0, open: 90.0, line: 0.0 },
        "mention_context" => CardHeights { strip: 36.0, open: 80.0, line: 0.0 },
        "charity" => CardHeights { strip: 36.0, open: 112.0, line: 0.0 },
        // The hype train has one form.
        _ => CardHeights { strip: 36.0, open: 36.0, line: 0.0 },
    }
}

/// The "N more cards" strip's height.
const MORE_HEIGHT: f64 = 28.0;

/// What a shell knows: the cards it has, and what the viewer did to them.
#[derive(Deserialize, Serialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct StackRequest {
    /// The cards present: any of `hype`, `prediction`, `poll`, `drop`, `channel_pin`,
    /// `mention_context`, `charity`, `mention_pins`.
    pub cards: Vec<String>,
    /// `chat_overlay_order`: `prediction-first` (the default) or `poll-first`.
    pub order: Option<String>,
    /// `chat_design.polls_start_collapsed`.
    pub polls_start_collapsed: bool,
    /// `chat_design.predictions_start_collapsed`.
    pub predictions_start_collapsed: bool,
    /// The prediction is closed to bets and waiting for its result (`locked` or
    /// `resolving`). Nothing in it can be acted on, so it never opens by itself.
    pub prediction_waiting: bool,
    /// The card the viewer last opened, which stays the open one while it is there. The
    /// per-room open/folded store feeds this for every card kind, the channel pin's
    /// (`ChatRooms.pinsOpen`) included.
    pub opened: Option<String>,
    /// Cards the viewer folded, which never open by themselves again.
    pub folded: Vec<String>,
    /// The chat column's height.
    pub chat_height: f64,
    /// The most the whole stack may take, sent only by the iPhone app on large windows (the
    /// open iPhone Duo, iPad) so the composer's two rows stay visible while typing. The cap is
    /// `min(share cap, floor(room))`; under the smallest form nothing draws (`withheld`).
    /// `None` (every other shell) leaves the rule as it was.
    pub room: Option<f64>,
    /// The space the shell draws between two stack items. Each drawn item after the first
    /// costs this much in every fit, so the drawn stack with its gaps stays inside the cap.
    /// 0 (every other shell) changes nothing.
    pub gap: f64,
    /// The channel's pinned message is open (`ChatRooms.pinsOpen`, every writer): the open
    /// card when the viewer opened nothing else.
    pub channel_pin_opened: bool,
    /// Each card's last measured heights, per form. A kind not named takes the default.
    pub heights: BTreeMap<String, CardHeights>,
    /// The lower third: strips only, nothing opens, the pins show as their floor.
    pub strips_only: bool,
    /// One row: a lead card with the others as icons beside it, instead of a strip each. Sent by
    /// the desktop; left out of the JSON when off, so the shared cases stay as they were.
    #[serde(skip_serializing_if = "is_false")]
    pub row: bool,
    /// The chat this surface shows, so the answer names its room key and no shell builds one.
    pub provider: Option<String>,
    pub channel: Option<String>,
}

/// How one card is drawn.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Form {
    /// One line.
    Strip,
    /// Open, with its body (scrolling inside when it overflows).
    Open,
    /// Folded into the "N more cards" strip (or the pins' count line): drawn nowhere.
    Folded,
    /// The pinned mentions: the newest row and the count.
    Floor,
    /// The pinned mentions: every row up to the natural height, scrolling inside, newest in view.
    Full,
    /// The pinned mentions on a column too short for the floor: one line, count inline.
    CountLine,
    /// An icon at the end of the lead card (`StackRequest::row`): it takes no height of its own.
    Side,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct StackSlot {
    pub kind: String,
    /// The card the stack chose to be open. Heights never change it, even when the card has
    /// no room and is folded.
    pub open: bool,
    pub form: Form,
    /// The height this card takes, whole pixels; 0 when folded.
    pub height: f64,
    /// `CountLine` only: how many cards folded into it.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub more_cards: usize,
}

fn is_zero(n: &usize) -> bool {
    *n == 0
}

fn is_false(b: &bool) -> bool {
    !*b
}

/// The "N more cards" strip: the cards folded into it, lowest rank last.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct MoreCards {
    pub count: usize,
    pub kinds: Vec<String>,
    pub height: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct StackLayout {
    /// Top to bottom, every card present (folded ones included, marked by their form).
    pub slots: Vec<StackSlot>,
    /// The most height the whole stack may take; an open card's body scrolls inside it.
    /// 0 = no cap known yet.
    pub max_height: f64,
    /// The "N more cards" strip, drawn after the last slot, when cards folded and the pins
    /// have room to say so apart.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub more: Option<MoreCards>,
    /// What the whole stack takes, `more` included.
    pub height: f64,
    /// The key of the chat this surface shows (the pins' open/folded store is keyed by it);
    /// empty when the request named no chat.
    pub room_key: String,
    /// The request's `room` left less than the smallest form (the pins' count line, or the
    /// "N more cards" strip): every card is folded, nothing draws, `height` is 0. The cards
    /// come back when the room does. Only ever set when the request sent a `room`.
    #[serde(default, skip_serializing_if = "is_false")]
    pub withheld: bool,
}

fn height_of(req: &StackRequest, kind: &str) -> CardHeights {
    let d = default_heights(kind);
    let m = req.heights.get(kind).copied().unwrap_or_default();
    let pick = |measured: f64, default: f64| if measured > 0.0 { measured } else { default };
    CardHeights { strip: pick(m.strip, d.strip), open: pick(m.open, d.open).max(pick(m.strip, d.strip)), line: pick(m.line, d.line) }
}

/// Which card is open. Pure over the request without its heights: a measured height can
/// never change it. The viewer's last open card stays; else, on a column tall enough, the first
/// vote they have not folded (a poll only when polls do not start collapsed; a prediction only
/// when predictions do not, and never one waiting for its result), else the drop when it is
/// alone. The hype train, the pinned mentions and (unless opened) the channel pin, the
/// mention context and the fundraiser never open by themselves; the lower third opens nothing.
pub fn open_card(req: &StackRequest) -> Option<String> {
    if req.strips_only {
        return None;
    }
    let has = |kind: &str| req.cards.iter().any(|c| c == kind);
    const OPENABLE: [&str; 6] = ["prediction", "poll", "drop", "channel_pin", "mention_context", "charity"];
    let by_viewer = req.opened.as_deref().filter(|k| has(k) && OPENABLE.contains(k));
    if let Some(k) = by_viewer {
        return Some(k.to_string());
    }
    if req.channel_pin_opened && has("channel_pin") {
        return Some("channel_pin".to_string());
    }
    let votes: [&str; 2] = if req.order.as_deref() == Some("poll-first") { ["poll", "prediction"] } else { ["prediction", "poll"] };
    let order: Vec<&str> = votes.into_iter().chain(["drop"]).filter(|k| has(k)).collect();
    let folded = |kind: &str| req.folded.iter().any(|f| f == kind);
    let compact = req.chat_height > 0.0 && req.chat_height < COMPACT_BELOW;
    if compact {
        return None;
    }
    order
        .iter()
        .copied()
        .find(|k| match *k {
            "poll" => !req.polls_start_collapsed && !folded(k),
            "prediction" => !req.predictions_start_collapsed && !req.prediction_waiting && !folded(k),
            // The drop opens only with no vote card beside it.
            _ => !folded(k) && order.iter().all(|o| *o == "drop"),
        })
        .map(str::to_string)
}

/// The layout for `req`: the cards in order (hype, the votes in the viewer's order, the drop,
/// the channel pin, the mention context, the fundraiser, the pinned mentions), at most one open,
/// every card given a form and a height inside the cap.
pub fn layout(req: &StackRequest) -> StackLayout {
    // A transient card is up: the fundraiser steps out and the answer is the one without it
    // (an `opened` naming it then fails `open_card`'s presence check in both, so the open card
    // is the same too).
    if req.cards.iter().any(|c| c == "charity") && req.cards.iter().any(|c| STEP_OUT_FOR.contains(&c.as_str())) {
        let mut without = req.clone();
        without.cards.retain(|c| c != "charity");
        return layout(&without);
    }
    if req.row {
        return row_layout(req);
    }
    let has = |kind: &str| req.cards.iter().any(|c| c == kind);
    let votes: [&str; 2] = if req.order.as_deref() == Some("poll-first") { ["poll", "prediction"] } else { ["prediction", "poll"] };
    let order: Vec<&str> = std::iter::once(CARD_ORDER[0])
        .chain(votes)
        .chain(CARD_ORDER[3..].iter().copied())
        .filter(|k| has(k))
        .collect();
    let open = open_card(req);
    let share = (req.chat_height > 0.0).then(|| (req.chat_height * MAX_SHARE).max(MIN_HEIGHT));
    // `room` (the iPhone app on large windows) bounds the share; the 76 floor never overrides it,
    // and an unknown chat height leaves `room` alone as the cap.
    let cap = match req.room {
        Some(r) => Some(share.unwrap_or(f64::INFINITY).min(r.max(0.0).floor())),
        None => share,
    };
    // Each drawn item after the first costs `gap`: every form counts `gap` taller and the cap
    // gets one `gap` back, so `sum(heights) + gap * (items - 1) <= cap` for what the shell draws.
    // With a `room`, measured heights are whole points before the fit, so rounding the answer
    // can never pass the room.
    let g = req.gap.max(0.0);
    let hs = |k: &str| {
        let h = height_of(req, k);
        let whole = |v: f64| if req.room.is_some() { v.round() } else { v };
        CardHeights { strip: whole(h.strip) + g, open: whole(h.open) + g, line: whole(h.line) + g }
    };
    let more_unit = MORE_HEIGHT + g;
    let pins = order.contains(&"mention_pins");
    let open_kind = open.as_deref();
    // The fundraiser beside only the pin and the pins, when it is not the open card, stays out of
    // the strips, the fold and every "N more cards" count; it is fitted on its own below.
    let charity_apart = order.contains(&"charity") && open_kind != Some("charity");
    let others: Vec<&str> =
        order.iter().copied().filter(|k| *k != "mention_pins" && !(charity_apart && *k == "charity")).collect();
    let strip = |k: &str| hs(k).strip;
    let room_key = match req.channel.as_deref().filter(|c| !c.trim().is_empty()) {
        Some(channel) => crate::services::mention_inbox::room_key(req.provider.as_deref().unwrap_or(""), channel),
        None => String::new(),
    };

    // Pass A: the floor, a separate "N more cards" strip. Pass B (too short for both): the
    // floor is one line with the count inline and the fold merges into it.
    let floor = hs("mention_pins");
    let cap_v = cap.map(|c| c + g).unwrap_or(f64::INFINITY);

    // Withheld: the room left less than the smallest form that must draw (the pins' count line,
    // else the "N more cards" strip), so nothing draws until the room comes back.
    let smallest = if pins { floor.line - g } else { MORE_HEIGHT };
    if req.room.is_some() && !order.is_empty() && cap.is_some_and(|c| c < smallest) {
        let slots = order
            .iter()
            .map(|k| StackSlot { kind: (*k).to_string(), open: Some(*k) == open_kind, form: Form::Folded, height: 0.0, more_cards: 0 })
            .collect();
        return StackLayout { slots, max_height: cap.map(f64::round).unwrap_or(0.0), more: None, height: 0.0, room_key, withheld: true };
    }

    // A running hype train is reserved like the pins floor: it never folds into "N more cards"
    // (SN-284 polish), unless it could not fit even beside what must stay next to it.
    // Beside the smallest form of the pins (their count line, which also takes the "N more cards"
    // fold) or, with no pins, beside the "N more cards" strip when another card may fold.
    let beside = if pins { floor.line } else if others.len() > 1 { more_unit } else { 0.0 };
    let hype_reserved = others.contains(&"hype") && strip("hype") + beside <= cap_v;
    let reserved_h = if hype_reserved { strip("hype") } else { 0.0 };
    let strips: Vec<&str> = others.iter().copied().filter(|k| Some(*k) != open_kind && !(hype_reserved && *k == "hype")).collect();
    let open_min = open_kind.filter(|k| others.contains(k)).map(strip).unwrap_or(0.0);
    let all_strips: f64 = strips.iter().map(|k| strip(k)).sum();
    let floor_h = if pins { floor.strip } else { 0.0 };
    // One row: the floor is the newest row plus the count line.
    let row_h = (floor.strip - floor.line).max(1.0);
    let unlimited = cap.is_none();

    let fits_all = floor_h + reserved_h + all_strips + open_min <= cap_v;
    let pass_a = fits_all || floor_h + reserved_h + more_unit + open_min <= cap_v;
    let merged = pins && !pass_a;
    let (pins_base, reserve_more) = if merged { (floor.line, false) } else { (floor_h, true) };

    // The strips that stay: a prefix (lowest rank folds first) that leaves room for the
    // open card's strip and, when something folds, the "N more cards" strip.
    let mut kept: Vec<&str> = Vec::new();
    let mut used = pins_base + reserved_h + open_min;
    for (i, k) in strips.iter().enumerate() {
        let remaining_after: usize = strips.len() - i - 1;
        let more_needed = if reserve_more && remaining_after > 0 { more_unit } else { 0.0 };
        if used + strip(k) + more_needed <= cap_v {
            used += strip(k);
            kept.push(k);
        } else {
            break;
        }
    }
    let mut folded_kinds: Vec<String> = strips.iter().filter(|k| !kept.contains(k)).map(|k| (*k).to_string()).collect();
    // The "N more cards" strip is part of what the open card has to fit beside (decided
    // after it, so a column with no pins cannot end up over its share).
    let mut more_h = if !merged && !folded_kinds.is_empty() { more_unit } else { 0.0 };
    // The open card folds too when it has no room at all.
    let open_folded = open_kind.is_some_and(|k| others.contains(&k)) && used + more_h > cap_v;
    let mut all_folded = folded_kinds.clone();
    if open_folded {
        all_folded.extend(open_kind.map(str::to_string));
        if !merged {
            // Its room is given back and the "N more cards" strip counts it.
            used -= open_min;
            folded_kinds = all_folded.clone();
            more_h = more_unit;
        }
    }
    used += more_h;

    // The open card takes what it needs next, the pins the rest up to their natural height.
    let mut open_h = 0.0;
    let mut open_is_strip = false;
    if let Some(k) = open_kind.filter(|k| others.contains(k)).filter(|_| !open_folded) {
        let natural = hs(k).open;
        let spare = if unlimited { f64::INFINITY } else { (cap_v - used).max(0.0) };
        open_h = (strip(k) + spare).min(natural).max(strip(k));
        used += open_h - strip(k);
        // A body that cannot show above the strip's own height stays a strip.
        open_is_strip = open_h <= strip(k);
    }
    // The fundraiser (not the open card) takes its strip next, before the pins grow past their
    // floor. With no room it is folded, with no "N more cards" strip for it.
    let charity_fits = charity_apart && (unlimited || used + strip("charity") <= cap_v);
    if charity_fits {
        used += strip("charity");
    }
    let pins_h = if !pins {
        0.0
    } else if merged {
        floor.line
    } else {
        let natural = if req.strips_only { floor_h } else { floor.open.max(floor_h) };
        let spare = if unlimited { f64::INFINITY } else { (cap_v - used).max(0.0) };
        // The rows grow past the floor only when at least one more whole row fits.
        if spare >= row_h {
            (floor_h + spare).min(natural).max(floor_h)
        } else {
            floor_h
        }
    };

    let mut slots: Vec<StackSlot> = Vec::new();
    for k in &order {
        let is_open = Some(*k) == open_kind;
        let slot = if *k == "mention_pins" {
            let form = if merged {
                Form::CountLine
            } else if pins_h > floor_h {
                Form::Full
            } else {
                Form::Floor
            };
            StackSlot {
                kind: (*k).to_string(),
                open: false,
                form,
                height: (pins_h - g).round(),
                more_cards: if merged { all_folded.len() } else { 0 },
            }
        } else if charity_apart && *k == "charity" {
            let (form, height) = if charity_fits { (Form::Strip, (strip(k) - g).round()) } else { (Form::Folded, 0.0) };
            StackSlot { kind: (*k).to_string(), open: false, form, height, more_cards: 0 }
        } else if all_folded.iter().any(|f| f == k) {
            StackSlot { kind: (*k).to_string(), open: is_open, form: Form::Folded, height: 0.0, more_cards: 0 }
        } else if is_open && open_is_strip {
            StackSlot { kind: (*k).to_string(), open: true, form: Form::Strip, height: (strip(k) - g).round(), more_cards: 0 }
        } else if is_open {
            StackSlot { kind: (*k).to_string(), open: true, form: Form::Open, height: (open_h - g).round(), more_cards: 0 }
        } else {
            StackSlot { kind: (*k).to_string(), open: false, form: Form::Strip, height: (strip(k) - g).round(), more_cards: 0 }
        };
        slots.push(slot);
    }
    let more = (!merged && !folded_kinds.is_empty())
        .then(|| MoreCards { count: folded_kinds.len(), kinds: folded_kinds.clone(), height: MORE_HEIGHT });
    let height = slots.iter().map(|s| s.height).sum::<f64>() + more.as_ref().map(|m| m.height).unwrap_or(0.0);
    StackLayout {
        slots,
        max_height: cap.map(f64::round).unwrap_or(0.0),
        more,
        height,
        room_key,
        withheld: false,
    }
}

/// The least of an opened card's body worth showing under the lead. With less room than this the
/// opened card takes the lead and the other is an icon until it folds.
const ROW_MIN_BODY: f64 = 40.0;

/// How soon a card wants the viewer, lowest first: the order the lead is picked in and the icons
/// are drawn in.
fn lead_rank(req: &StackRequest, kind: &str) -> u8 {
    match kind {
        "hype" => 0,
        "prediction" if req.prediction_waiting => 5,
        "prediction" | "poll" => 1,
        "mention_context" => 2,
        "drop" => 3,
        "channel_pin" => 4,
        _ => 6,
    }
}

/// The one-row layout (`StackRequest::row`): the lead card, the opened card under it when that is
/// another one, the rest as icons, then the pinned mentions.
fn row_layout(req: &StackRequest) -> StackLayout {
    let votes: [&str; 2] = if req.order.as_deref() == Some("poll-first") { ["poll", "prediction"] } else { ["prediction", "poll"] };
    let mut ranked: Vec<&str> = std::iter::once(CARD_ORDER[0])
        .chain(votes)
        .chain(CARD_ORDER[3..].iter().copied())
        .filter(|k| *k != "mention_pins" && req.cards.iter().any(|c| c == k))
        .collect();
    ranked.sort_by_key(|k| lead_rank(req, k));
    let pins = req.cards.iter().any(|c| c == "mention_pins");
    let cap = (req.chat_height > 0.0).then(|| (req.chat_height * MAX_SHARE).max(MIN_HEIGHT));
    let cap_v = cap.unwrap_or(f64::INFINITY);
    let strip = |k: &str| height_of(req, k).strip;
    let floor = height_of(req, "mention_pins");
    let pins_least = if pins { floor.line } else { 0.0 };

    let open_kind = open_card(req);
    let open = open_kind.as_deref();
    let fits_under = |above: &str, k: &str| strip(above) + pins_least + strip(k) + ROW_MIN_BODY <= cap_v;
    let lead = match (ranked.first().copied(), open) {
        (Some(first), Some(k)) if first != k && fits_under(first, k) => Some(first),
        (_, Some(k)) => Some(k),
        (first, None) => first,
    };
    let below = open.filter(|k| Some(*k) != lead);
    let base = lead.map(strip).unwrap_or(0.0) + below.map(strip).unwrap_or(0.0);

    let (mut pins_form, mut pins_h) = match pins {
        false => (Form::Folded, 0.0),
        true if base + floor.strip <= cap_v => (Form::Floor, floor.strip),
        true if base + floor.line <= cap_v => (Form::CountLine, floor.line),
        true => (Form::Folded, 0.0),
    };
    let open_h = open.map(|k| {
        let spare = (cap_v - base - pins_h).max(0.0);
        (strip(k) + spare).min(height_of(req, k).open).max(strip(k))
    });
    let used = base + open.map(|k| open_h.unwrap_or(0.0) - strip(k)).unwrap_or(0.0);
    let row_h = (floor.strip - floor.line).max(1.0);
    if pins_form == Form::Floor && !req.strips_only && cap_v - used - floor.strip >= row_h {
        let grown = (cap_v - used).min(floor.open.max(floor.strip));
        if grown > floor.strip {
            (pins_form, pins_h) = (Form::Full, grown);
        }
    }

    let drawn = |k: &str| {
        let is_open = Some(k) == open;
        let h = if is_open { open_h.unwrap_or_else(|| strip(k)) } else { strip(k) };
        let form = if is_open && h > strip(k) { Form::Open } else { Form::Strip };
        StackSlot { kind: k.to_string(), open: is_open, form, height: h.round(), more_cards: 0 }
    };
    let mut slots: Vec<StackSlot> = lead.into_iter().chain(below).map(drawn).collect();
    slots.extend(ranked.iter().filter(|k| Some(**k) != lead && Some(**k) != below).map(|k| StackSlot {
        kind: (*k).to_string(),
        open: false,
        form: Form::Side,
        height: 0.0,
        more_cards: 0,
    }));
    if pins {
        slots.push(StackSlot { kind: "mention_pins".to_string(), open: false, form: pins_form, height: pins_h.round(), more_cards: 0 });
    }
    let room_key = match req.channel.as_deref().filter(|c| !c.trim().is_empty()) {
        Some(channel) => crate::services::mention_inbox::room_key(req.provider.as_deref().unwrap_or(""), channel),
        None => String::new(),
    };
    let height = slots.iter().map(|s| s.height).sum();
    StackLayout { slots, max_height: cap.map(f64::round).unwrap_or(0.0), more: None, height, room_key, withheld: false }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn req(cards: &[&str], height: f64) -> StackRequest {
        StackRequest { cards: cards.iter().map(|c| c.to_string()).collect(), chat_height: height, ..Default::default() }
    }

    fn open_of(l: &StackLayout) -> Vec<&str> {
        l.slots.iter().filter(|s| s.open).map(|s| s.kind.as_str()).collect()
    }

    fn kinds(l: &StackLayout) -> Vec<&str> {
        l.slots.iter().map(|s| s.kind.as_str()).collect()
    }

    #[test]
    fn a_poll_beside_a_drop_opens_and_the_drop_is_a_strip() {
        let l = layout(&req(&["drop", "poll"], 700.0));
        assert_eq!(kinds(&l), vec!["poll", "drop"]);
        assert_eq!(open_of(&l), vec!["poll"]);
        assert_eq!(l.max_height, 280.0);
    }

    #[test]
    fn only_one_card_is_ever_open() {
        let l = layout(&req(&["drop", "poll", "prediction"], 900.0));
        assert_eq!(kinds(&l), vec!["prediction", "poll", "drop"]);
        assert_eq!(open_of(&l), vec!["prediction"]);
        let mut r = req(&["drop", "poll", "prediction"], 900.0);
        r.order = Some("poll-first".into());
        assert_eq!(open_of(&layout(&r)), vec!["poll"]);
    }

    #[test]
    fn a_short_side_docked_column_opens_nothing_by_itself() {
        let l = layout(&req(&["drop", "poll"], 380.0));
        assert!(open_of(&l).is_empty(), "two strips only");
        assert_eq!(l.max_height, 152.0);
        let tiny = layout(&req(&["drop", "poll"], 120.0));
        assert_eq!(tiny.max_height, MIN_HEIGHT, "two strips always fit");
    }

    #[test]
    fn the_viewer_can_always_fold_and_open() {
        let mut r = req(&["drop", "poll"], 700.0);
        r.folded = vec!["poll".into()];
        assert!(open_of(&layout(&r)).is_empty(), "a folded poll stays folded, and the drop stays a strip beside it");
        r.opened = Some("drop".into());
        assert_eq!(open_of(&layout(&r)), vec!["drop"]);
        let mut short = req(&["drop", "poll"], 380.0);
        short.opened = Some("poll".into());
        assert_eq!(open_of(&layout(&short)), vec!["poll"], "a tap opens it even on a short column");
    }

    #[test]
    fn polls_can_start_collapsed() {
        let mut r = req(&["poll"], 700.0);
        r.polls_start_collapsed = true;
        assert!(open_of(&layout(&r)).is_empty());
        let mut both = req(&["poll", "prediction"], 700.0);
        both.order = Some("poll-first".into());
        both.polls_start_collapsed = true;
        assert_eq!(open_of(&layout(&both)), vec!["prediction"]);
    }

    /// SN-264: a prediction already closed and waiting for its result starts as a strip, and
    /// predictions can start collapsed like polls. A tap still opens either.
    #[test]
    fn predictions_can_start_collapsed_and_a_waiting_one_never_opens_itself() {
        let mut waiting = req(&["prediction", "poll"], 700.0);
        waiting.prediction_waiting = true;
        assert_eq!(open_of(&layout(&waiting)), vec!["poll"], "the poll beside it opens instead");
        waiting.opened = Some("prediction".into());
        assert_eq!(open_of(&layout(&waiting)), vec!["prediction"], "a tap opens it");

        let mut collapsed = req(&["prediction"], 700.0);
        collapsed.predictions_start_collapsed = true;
        assert!(open_of(&layout(&collapsed)).is_empty());
        assert_eq!(open_of(&layout(&req(&["prediction"], 700.0))), vec!["prediction"], "the default is unchanged");
    }

    #[test]
    fn a_drop_alone_shows_open() {
        assert_eq!(open_of(&layout(&req(&["drop"], 700.0))), vec!["drop"]);
    }

    #[test]
    fn an_opened_card_that_left_frees_the_slot() {
        let mut r = req(&["drop"], 700.0);
        r.opened = Some("poll".into());
        assert_eq!(open_of(&layout(&r)), vec!["drop"]);
    }

    #[test]
    fn unknown_cards_and_an_unknown_height_are_safe() {
        let l = layout(&req(&["banner", "poll"], 0.0));
        assert_eq!(kinds(&l), vec!["poll"]);
        assert_eq!(open_of(&l), vec!["poll"]);
        assert_eq!(l.max_height, 0.0, "0 = no cap known yet");
    }

    // ---- One row (the desktop) --------------------------------------------

    fn row(cards: &[&str], height: f64) -> StackRequest {
        StackRequest { row: true, ..req(cards, height) }
    }

    fn forms(l: &StackLayout) -> Vec<(&str, Form)> {
        l.slots.iter().map(|s| (s.kind.as_str(), s.form)).collect()
    }

    #[test]
    fn a_row_shows_one_card_and_the_rest_are_icons() {
        let mut r = row(&["hype", "prediction", "channel_pin"], 800.0);
        r.prediction_waiting = true;
        let l = layout(&r);
        assert_eq!(forms(&l), vec![("hype", Form::Strip), ("channel_pin", Form::Side), ("prediction", Form::Side)]);
        assert_eq!(l.height, 36.0, "three cards take the height of one");
        assert!(l.more.is_none());
    }

    #[test]
    fn a_waiting_prediction_gives_the_lead_to_the_pin_and_takes_it_back_with_its_result() {
        let mut r = row(&["prediction", "channel_pin"], 800.0);
        r.prediction_waiting = true;
        assert_eq!(kinds(&layout(&r)), vec!["channel_pin", "prediction"]);
        r.prediction_waiting = false;
        assert_eq!(kinds(&layout(&r)), vec!["prediction", "channel_pin"]);
        assert_eq!(open_of(&layout(&r)), vec!["prediction"]);
    }

    #[test]
    fn an_opened_card_sits_under_the_lead_and_a_tap_moves_neither_the_lead_nor_the_icons() {
        let mut r = row(&["hype", "poll", "channel_pin"], 900.0);
        r.polls_start_collapsed = true;
        r.opened = Some("channel_pin".into());
        let l = layout(&r);
        assert_eq!(forms(&l), vec![("hype", Form::Strip), ("channel_pin", Form::Open), ("poll", Form::Side)]);
        r.cards.retain(|c| c != "hype");
        assert_eq!(forms(&layout(&r)), vec![("poll", Form::Strip), ("channel_pin", Form::Open)]);
        r.opened = None;
        assert_eq!(forms(&layout(&r)), vec![("poll", Form::Strip), ("channel_pin", Form::Side)]);
        r.opened = Some("poll".into());
        assert_eq!(forms(&layout(&r)), vec![("poll", Form::Open), ("channel_pin", Form::Side)], "the lead opens in place");
    }

    #[test]
    fn a_tap_always_opens_even_where_a_train_leaves_no_room() {
        let mut r = row(&["hype", "poll"], 200.0);
        r.opened = Some("poll".into());
        assert_eq!(forms(&layout(&r)), vec![("poll", Form::Open), ("hype", Form::Side)]);
    }

    #[test]
    fn a_row_stays_inside_its_share_for_every_set_of_cards_and_every_open_card() {
        let others: Vec<&str> = CARD_ORDER.iter().copied().filter(|k| *k != "mention_pins").collect();
        for mask in 0..(1u32 << CARD_ORDER.len()) {
            let cards: Vec<&str> = CARD_ORDER.iter().enumerate().filter(|(i, _)| mask & (1 << i) != 0).map(|(_, k)| *k).collect();
            for height in [0.0, 180.0, 230.0, 320.0, 459.0, 700.0, 1100.0] {
                for opened in std::iter::once(None).chain(others.iter().copied().map(Some)) {
                    for waiting in [false, true] {
                        let mut r = row(&cards, height);
                        r.opened = opened.map(str::to_string);
                        r.prediction_waiting = waiting;
                        let l = layout(&r);
                        let drawn = l.slots.iter().filter(|s| s.height > 0.0 && s.kind != "mention_pins").count();
                        assert!(drawn <= 2, "{cards:?}: a lead and at most the opened card");
                        assert!(height == 0.0 || l.height <= l.max_height + 1.0, "{cards:?} at {height}, {opened:?}: {l:?}");
                        assert!(l.more.is_none());
                        assert!(l.slots.iter().all(|s| s.kind == "mention_pins" || s.form != Form::Folded), "{cards:?}: no card is lost");
                        assert_eq!(l.slots.iter().filter(|s| s.kind != "mention_pins").count(), cards.iter().filter(|c| **c != "mention_pins" && (**c != "charity" || !cards.iter().any(|o| STEP_OUT_FOR.contains(o)))).count());
                    }
                }
            }
        }
    }

    // ---- The seven cards (SN-284) -----------------------------------------

    fn form_of<'a>(l: &'a StackLayout, kind: &str) -> &'a StackSlot {
        l.slots.iter().find(|s| s.kind == kind).unwrap_or_else(|| panic!("no {kind} slot"))
    }

    #[test]
    fn the_seven_cards_stack_in_one_order() {
        let l = layout(&req(&["mention_pins", "mention_context", "channel_pin", "drop", "poll", "prediction", "hype"], 1000.0));
        assert_eq!(kinds(&l), vec!["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "mention_pins"]);
        let mut r = req(&["mention_pins", "drop", "poll", "prediction", "hype"], 1000.0);
        r.order = Some("poll-first".into());
        assert_eq!(kinds(&layout(&r)), vec!["hype", "poll", "prediction", "drop", "mention_pins"]);
    }

    #[test]
    fn the_stack_never_passes_its_share_and_the_pins_floor_is_never_folded() {
        for height in [200.0, 380.0, 460.0, 700.0, 1000.0] {
            for opened in [None, Some("poll"), Some("channel_pin")] {
                let mut r = req(&["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "mention_pins"], height);
                r.opened = opened.map(str::to_string);
                let l = layout(&r);
                let cap = (height * MAX_SHARE).max(MIN_HEIGHT);
                assert!(l.height <= cap, "{height}: {} over the {cap} share", l.height);
                let pins = form_of(&l, "mention_pins");
                assert!(matches!(pins.form, Form::Floor | Form::Full | Form::CountLine), "{height}: pins are never folded");
                assert!(pins.height >= 28.0);
            }
        }
    }

    /// Whatever cards are present, whichever is open, whatever the shell measured, the stack
    /// never passes its share (pins or not) and the pins are never folded.
    #[test]
    fn the_stack_stays_inside_its_share_for_every_set_of_cards_every_open_card_and_every_measure() {
        let all = ["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "charity", "mention_pins"];
        for mask in 1u32..(1 << all.len()) {
            let cards: Vec<&str> = all.iter().enumerate().filter(|(i, _)| mask & (1 << i) != 0).map(|(_, k)| *k).collect();
            for height in [60.0, 120.0, 200.0, 250.0, 330.0, 380.0, 460.0, 700.0] {
                for strip in [0.0, 36.0, 60.0, 90.0] {
                    for opened in std::iter::once(None).chain(cards.iter().map(|k| Some(*k))) {
                        let mut r = req(&cards, height);
                        r.opened = opened.map(str::to_string);
                        if strip > 0.0 {
                            for k in &cards {
                                if *k != "mention_pins" {
                                    r.heights.insert((*k).to_string(), CardHeights { strip, open: strip + 80.0, line: 0.0 });
                                }
                            }
                        }
                        let l = layout(&r);
                        let cap = (height * MAX_SHARE).max(MIN_HEIGHT);
                        assert!(l.height <= cap, "{cards:?} open {opened:?} strip {strip} at {height}: {} over the {cap} share", l.height);
                        if cards.contains(&"mention_pins") {
                            let pins = form_of(&l, "mention_pins");
                            assert!(matches!(pins.form, Form::Floor | Form::Full | Form::CountLine));
                        }
                    }
                }
            }
        }
    }

    /// The iPhone's `room` on large windows: for every set of cards, open card, measure, gap and
    /// room, the stack is withheld exactly when the cap is under the smallest form (all folded,
    /// nothing drawn); otherwise what the shell draws, gaps included, stays inside `floor(room)`
    /// and the share, and the pins are never folded. No `room` is never withheld, and a room at or
    /// above the share changes nothing.
    #[test]
    fn a_room_bounds_the_drawn_stack_with_its_gaps_or_withholds_it() {
        let all = ["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "charity", "mention_pins"];
        let rooms = [None, Some(0.0), Some(19.5), Some(27.9), Some(28.0), Some(35.5), Some(63.7), Some(150.2), Some(1e6)];
        for mask in 1u32..(1 << all.len()) {
            let cards: Vec<&str> = all.iter().enumerate().filter(|(i, _)| mask & (1 << i) != 0).map(|(_, k)| *k).collect();
            let pins = cards.contains(&"mention_pins");
            for height in [0.0, 120.0, 330.0, 460.0, 700.0] {
                for strip in [0.0, 36.5, 52.0] {
                    for gap in [0.0, 4.0] {
                        for room in rooms {
                            for opened in std::iter::once(None).chain(cards.iter().map(|k| Some(*k))) {
                                let mut r = req(&cards, height);
                                r.opened = opened.map(str::to_string);
                                r.gap = gap;
                                r.room = room;
                                if strip > 0.0 {
                                    for k in &cards {
                                        if *k != "mention_pins" {
                                            r.heights.insert((*k).to_string(), CardHeights { strip, open: strip + 80.0, line: 0.0 });
                                        }
                                    }
                                }
                                let l = layout(&r);
                                let at = format!("{cards:?} open {opened:?} strip {strip} gap {gap} room {room:?} at {height}");
                                let Some(room) = room else {
                                    assert!(!l.withheld, "{at}: no room is never withheld");
                                    continue;
                                };
                                let share = (height > 0.0).then(|| (height * MAX_SHARE).max(MIN_HEIGHT));
                                let cap = share.unwrap_or(f64::INFINITY).min(room.floor());
                                let smallest = if pins { 28.0 } else { MORE_HEIGHT };
                                if cap < smallest {
                                    assert!(l.withheld, "{at}: under the smallest form is withheld");
                                    assert_eq!(l.height, 0.0, "{at}");
                                    assert!(l.more.is_none(), "{at}");
                                    assert!(l.slots.iter().all(|s| s.form == Form::Folded && s.height == 0.0), "{at}");
                                    continue;
                                }
                                assert!(!l.withheld, "{at}: room for the smallest form is drawn");
                                let drawn = l.slots.iter().filter(|s| s.form != Form::Folded).count() + usize::from(l.more.is_some());
                                let with_gaps = l.height + gap * drawn.saturating_sub(1) as f64;
                                assert!(with_gaps <= cap, "{at}: {with_gaps} drawn over the {cap} cap");
                                if pins {
                                    assert!(matches!(form_of(&l, "mention_pins").form, Form::Floor | Form::Full | Form::CountLine), "{at}");
                                }
                                if let Some(share) = share.filter(|s| room.floor() >= *s && gap == 0.0 && strip.fract() == 0.0) {
                                    let mut none = r.clone();
                                    none.room = None;
                                    assert_eq!(l, layout(&none), "{at}: a room at or above the {share} share changes nothing");
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn strips_past_the_cap_fold_lowest_rank_first_into_one_more_strip() {
        // 380 px: cap 152. The floor (64) leaves 88: a "N more" strip (28) and one strip (36).
        let l = layout(&req(&["hype", "poll", "drop", "channel_pin", "mention_context", "mention_pins"], 380.0));
        assert_eq!(form_of(&l, "hype").form, Form::Strip);
        for k in ["poll", "drop", "channel_pin", "mention_context"] {
            assert_eq!(form_of(&l, k).form, Form::Folded, "{k}");
        }
        let more = l.more.as_ref().expect("a more strip");
        assert_eq!(
            (more.count, more.kinds.clone()),
            (4, vec!["poll".to_string(), "drop".into(), "channel_pin".into(), "mention_context".into()])
        );
        // The pins keep their floor: 24 px more is not a whole row (36 px), so they do not grow.
        let pins = form_of(&l, "mention_pins");
        assert_eq!((pins.form, pins.height), (Form::Floor, 64.0));
        assert!(l.height <= l.max_height);
    }

    #[test]
    fn a_running_hype_train_is_reserved_like_the_pins_floor_and_never_folds() {
        // 380 px: cap 152. The hype strip (36) and the floor (64) are both kept; the poll
        // takes what is left or folds into "N more cards", never the hype train.
        let l = layout(&req(&["hype", "poll", "mention_pins"], 380.0));
        assert_eq!(form_of(&l, "hype").form, Form::Strip);
        assert_eq!(form_of(&l, "mention_pins").form, Form::Floor);
        assert!(l.height <= l.max_height);
        // Measured as the shells draw it (52) beside a taller floor (90): still kept, the rest fold.
        let mut r = req(&["hype", "poll", "channel_pin", "mention_pins"], 380.0);
        r.heights.insert("hype".into(), CardHeights { strip: 52.0, open: 52.0, line: 0.0 });
        r.heights.insert("mention_pins".into(), CardHeights { strip: 90.0, open: 240.0, line: 28.0 });
        let l = layout(&r);
        assert_eq!(form_of(&l, "hype").form, Form::Strip);
        assert!(l.height <= l.max_height);
        // Only a column that cannot hold it beside the smallest form of the pins folds it.
        let mut tiny = req(&["hype", "mention_pins"], 100.0);
        tiny.heights.insert("hype".into(), CardHeights { strip: 60.0, open: 60.0, line: 0.0 });
        assert!(layout(&tiny).height <= MIN_HEIGHT);
    }

    #[test]
    fn a_column_too_short_for_the_floor_and_the_more_strip_merges_them_into_the_count_line() {
        let l = layout(&req(&["hype", "poll", "drop", "mention_pins"], 150.0));
        assert_eq!(l.max_height, MIN_HEIGHT);
        let pins = form_of(&l, "mention_pins");
        assert_eq!(pins.form, Form::CountLine);
        assert_eq!(pins.height, 28.0);
        assert!(l.more.is_none(), "merged into the count line");
        assert_eq!(pins.more_cards, 3 - form_cards(&l, Form::Strip));
        assert!(l.height <= MIN_HEIGHT);
    }

    fn form_cards(l: &StackLayout, form: Form) -> usize {
        l.slots.iter().filter(|s| s.kind != "mention_pins" && s.form == form).count()
    }

    #[test]
    fn the_open_card_takes_what_it_needs_then_the_pins_take_the_rest() {
        // 1000 px: cap 400. Poll open (150) beside a drop strip (36); the pins fill what is left.
        let l = layout(&req(&["poll", "drop", "mention_pins"], 1000.0));
        assert_eq!(open_of(&l), vec!["poll"]);
        assert_eq!(form_of(&l, "poll").height, 150.0);
        assert_eq!(form_of(&l, "drop").height, 36.0);
        let pins = form_of(&l, "mention_pins");
        assert_eq!((pins.form, pins.height), (Form::Full, 200.0), "up to their natural height");
        // A shorter cap squeezes the pins first, never the open card below its strip.
        let l = layout(&req(&["poll", "drop", "mention_pins"], 500.0));
        assert_eq!(l.max_height, 200.0);
        assert_eq!(form_of(&l, "mention_pins").form, Form::Floor);
        assert!(form_of(&l, "poll").height >= 36.0);
        assert!(l.height <= 200.0);
    }

    /// Coordinator decision 2: an open card whose body cannot show above its strip height inside
    /// the cap stays a strip (still the chosen card), never open at its strip height.
    #[test]
    fn an_open_card_with_no_room_for_its_body_is_a_strip() {
        // Cap 100 (a 250 px column): the floor (64) and the poll's strip (36) take all of it.
        let mut r = req(&["poll", "mention_pins"], 250.0);
        r.opened = Some("poll".into());
        let l = layout(&r);
        let poll = form_of(&l, "poll");
        assert!(poll.open, "the choice does not move");
        assert_eq!(poll.form, Form::Strip);
        assert_eq!(poll.height, 36.0);
        assert_eq!(form_of(&l, "mention_pins").form, Form::Floor);
        assert!(l.height <= l.max_height);
        // With room above the strip it opens, as before.
        let roomy = layout(&{
            let mut r = req(&["poll", "mention_pins"], 400.0);
            r.opened = Some("poll".into());
            r
        });
        assert_eq!(form_of(&roomy, "poll").form, Form::Open);
    }

    /// Coordinator decision 3: the pins stay at their floor unless the spare height fits one
    /// more whole row (a row is the floor minus its count line).
    #[test]
    fn the_pins_grow_past_the_floor_only_for_a_whole_row() {
        // Cap 120 (300 px column): floor 64, a 36 px row needs 100.
        let l = layout(&req(&["mention_pins"], 300.0));
        assert_eq!(form_of(&l, "mention_pins").form, Form::Full);
        // Cap 99 (247.5 px): 35 px spare is not a whole row.
        let l = layout(&req(&["mention_pins"], 247.5));
        let pins = form_of(&l, "mention_pins");
        assert_eq!((pins.form, pins.height), (Form::Floor, 64.0));
    }

    #[test]
    fn which_card_is_open_never_depends_on_heights() {
        let mut r = req(&["poll", "drop", "channel_pin", "mention_pins"], 700.0);
        let base = open_card(&r);
        for strip in [0.0, 10.0, 500.0] {
            for open in [0.0, 30.0, 900.0] {
                r.heights.insert("poll".into(), CardHeights { strip, open, line: 0.0 });
                r.heights.insert("mention_pins".into(), CardHeights { strip: open, open: strip, line: 12.0 });
                assert_eq!(open_card(&r), base, "{strip}/{open}");
                assert_eq!(layout(&r).slots.iter().filter(|s| s.open).count(), 1);
            }
        }
    }

    #[test]
    fn the_channel_pin_opens_from_its_store_and_the_lower_third_opens_nothing() {
        let mut r = req(&["channel_pin", "mention_pins"], 700.0);
        assert!(open_of(&layout(&r)).is_empty(), "closed unless the viewer opened it");
        r.channel_pin_opened = true;
        assert_eq!(open_of(&layout(&r)), vec!["channel_pin"]);
        r.opened = Some("mention_context".into());
        r.cards.push("mention_context".into());
        assert_eq!(open_of(&layout(&r)), vec!["mention_context"], "one open card, the viewer's last");
        r.strips_only = true;
        let l = layout(&r);
        assert!(open_of(&l).is_empty());
        assert_eq!(form_of(&l, "mention_pins").form, Form::Floor, "no scrolling in the lower third");
    }

    #[test]
    fn the_answer_names_the_chats_room_key() {
        let mut r = req(&["poll"], 700.0);
        assert_eq!(layout(&r).room_key, "");
        r.provider = Some("kick".into());
        r.channel = Some("SomeSlug".into());
        assert_eq!(layout(&r).room_key, "kick:someslug");
        r.provider = Some("twitch".into());
        r.channel = Some("XQC".into());
        assert_eq!(layout(&r).room_key, "xqc");
    }

    #[test]
    fn measured_heights_replace_the_defaults() {
        let mut r = req(&["drop", "mention_pins"], 1000.0);
        r.heights.insert("drop".into(), CardHeights { strip: 50.0, open: 0.0, line: 0.0 });
        r.heights.insert("mention_pins".into(), CardHeights { strip: 80.0, open: 120.0, line: 0.0 });
        let l = layout(&r);
        assert_eq!(form_of(&l, "mention_pins").height, 120.0);
        assert_eq!(open_of(&l), vec!["drop"], "a drop alone shows open, at its natural height");
        assert_eq!(form_of(&l, "drop").height, 120.0);
    }

    // ---- The fundraiser ---------------------------------------------------

    /// The pin's measured strip on the phones, used by the no-pins cases.
    fn measured_pin(r: &mut StackRequest) {
        r.heights.insert("channel_pin".into(), CardHeights { strip: 52.0, open: 90.0, line: 0.0 });
    }

    /// With a hype train, a vote, a drop or the mention context up, the fundraiser has no slot
    /// and the answer is exactly the one without it: every set of cards, open card, measure,
    /// gap and room.
    #[test]
    fn the_fundraiser_steps_out_while_a_transient_card_is_up() {
        // Alone it has a slot of its own.
        assert_eq!(kinds(&layout(&req(&["charity"], 700.0))), vec!["charity"]);
        let rest = ["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "mention_pins"];
        for mask in 1u32..(1 << rest.len()) {
            let base: Vec<&str> = rest.iter().enumerate().filter(|(i, _)| mask & (1 << i) != 0).map(|(_, k)| *k).collect();
            if !base.iter().any(|k| STEP_OUT_FOR.contains(k)) {
                continue;
            }
            let mut cards = base.clone();
            cards.push("charity");
            for height in [0.0, 120.0, 330.0, 460.0, 700.0] {
                for strip in [0.0, 52.0] {
                    for gap in [0.0, 4.0] {
                        for room in [None, Some(63.7), Some(150.2)] {
                            for opened in std::iter::once(None).chain(cards.iter().map(|k| Some(*k))) {
                                let mut r = req(&cards, height);
                                r.opened = opened.map(str::to_string);
                                r.gap = gap;
                                r.room = room;
                                if strip > 0.0 {
                                    for k in &cards {
                                        if *k != "mention_pins" {
                                            r.heights.insert((*k).to_string(), CardHeights { strip, open: strip + 80.0, line: 0.0 });
                                        }
                                    }
                                }
                                let mut without = r.clone();
                                without.cards.retain(|c| c != "charity");
                                let l = layout(&r);
                                let at = format!("{cards:?} open {opened:?} strip {strip} gap {gap} room {room:?} at {height}");
                                assert_eq!(l, layout(&without), "{at}: the layout without the fundraiser");
                                assert!(l.slots.iter().all(|s| s.kind != "charity"), "{at}: no slot");
                            }
                        }
                    }
                }
            }
        }
    }

    /// Beside only the channel pin and the pinned mentions, with the fundraiser not the open
    /// card: every other card keeps its form and height, except that the pins grow less (Full
    /// may shrink or become Floor). The fundraiser never counts toward or joins "N more cards".
    #[test]
    fn the_fundraiser_beside_the_pin_and_the_pins_changes_no_other_card() {
        let bases: [&[&str]; 3] = [&["channel_pin"], &["mention_pins"], &["channel_pin", "mention_pins"]];
        for base in bases {
            let mut cards = base.to_vec();
            cards.push("charity");
            for height in [0.0, 60.0, 120.0, 150.0, 200.0, 250.0, 300.0, 380.0, 460.0, 500.0, 700.0, 1000.0] {
                for strip in [0.0, 36.5, 52.0] {
                    for tall_pins in [false, true] {
                        for gap in [0.0, 4.0] {
                            for room in [None, Some(0.0), Some(27.9), Some(63.7), Some(150.2)] {
                                for opened in [None, Some("channel_pin"), Some("mention_pins")] {
                                    for pin_open in [false, true] {
                                        let mut r = req(&cards, height);
                                        r.opened = opened.map(str::to_string);
                                        r.channel_pin_opened = pin_open;
                                        r.gap = gap;
                                        r.room = room;
                                        if strip > 0.0 {
                                            for k in ["channel_pin", "charity"] {
                                                r.heights.insert(k.to_string(), CardHeights { strip, open: strip + 80.0, line: 0.0 });
                                            }
                                        }
                                        if tall_pins {
                                            r.heights.insert("mention_pins".into(), CardHeights { strip: 96.0, open: 260.0, line: 30.0 });
                                        }
                                        let mut without = r.clone();
                                        without.cards.retain(|c| c != "charity");
                                        let (l, w) = (layout(&r), layout(&without));
                                        let at = format!(
                                            "{cards:?} open {opened:?} pin_open {pin_open} strip {strip} tall {tall_pins} gap {gap} room {room:?} at {height}"
                                        );
                                        assert_eq!(l.more, w.more, "{at}: the same \"N more cards\"");
                                        assert_eq!((l.max_height, l.withheld, &l.room_key), (w.max_height, w.withheld, &w.room_key), "{at}");
                                        let charity = form_of(&l, "charity");
                                        assert!(!charity.open && matches!(charity.form, Form::Strip | Form::Folded), "{at}: never open by itself");
                                        assert_eq!(charity.height == 0.0, charity.form == Form::Folded, "{at}");
                                        assert!(!l.more.as_ref().is_some_and(|m| m.kinds.iter().any(|k| k == "charity")), "{at}: never in the fold");
                                        let others: Vec<&StackSlot> = l.slots.iter().filter(|s| s.kind != "charity").collect();
                                        assert_eq!(others.len(), w.slots.len(), "{at}");
                                        for (s, ws) in others.iter().zip(&w.slots) {
                                            assert_eq!((s.kind.as_str(), s.open, s.more_cards), (ws.kind.as_str(), ws.open, ws.more_cards), "{at}");
                                            if s.kind == "mention_pins" && ws.form == Form::Full {
                                                assert!(matches!(s.form, Form::Full | Form::Floor) && s.height <= ws.height, "{at}: the pins only grow less");
                                            } else {
                                                assert_eq!((s.form, s.height), (ws.form, ws.height), "{at}: {} unchanged", s.kind);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    /// The fundraiser never opens by itself, at any height and beside anything that leaves it a
    /// slot; alone it is always a strip. A tap opens it.
    #[test]
    fn the_fundraiser_never_opens_by_itself() {
        let sets: [&[&str]; 3] = [&["charity", "channel_pin"], &["charity", "mention_pins"], &["charity", "channel_pin", "mention_pins"]];
        for height in [0.0, 60.0, 120.0, 300.0, 459.0, 460.0, 700.0, 1000.0, 2000.0] {
            let alone = layout(&req(&["charity"], height));
            let slot = form_of(&alone, "charity");
            assert_eq!((slot.open, slot.form, slot.height), (false, Form::Strip, 36.0), "alone at {height}");
            for cards in sets {
                for pin_open in [false, true] {
                    let mut r = req(cards, height);
                    r.channel_pin_opened = pin_open;
                    assert_ne!(open_card(&r).as_deref(), Some("charity"), "{cards:?} at {height}");
                    assert!(!form_of(&layout(&r), "charity").open, "{cards:?} at {height}");
                }
            }
            let mut tapped = req(&["charity"], height);
            tapped.opened = Some("charity".into());
            assert_eq!(open_of(&layout(&tapped)), vec!["charity"], "a tap opens it at {height}");
        }
    }

    /// The fit's fixed cases, worked by hand (they are also in the shared case file).
    #[test]
    fn the_fundraiser_fits_before_the_pins_grow_and_folds_silently() {
        // 500 px, cap 200: the floor (64), the fundraiser's strip (36), then the pins grow into
        // the 100 left, short of their natural 208.
        let mut r = req(&["charity", "mention_pins"], 500.0);
        r.heights.insert("mention_pins".into(), CardHeights { strip: 64.0, open: 208.0, line: 28.0 });
        let l = layout(&r);
        assert_eq!((form_of(&l, "charity").form, form_of(&l, "charity").height), (Form::Strip, 36.0));
        assert_eq!((form_of(&l, "mention_pins").form, form_of(&l, "mention_pins").height), (Form::Full, 164.0));

        // 300 px, cap 120: the floor and the pin's strip leave 20, so the fundraiser folds with no
        // "N more cards". As an ordinary card, pin and fundraiser would both be "2 more cards".
        let l = layout(&req(&["channel_pin", "charity", "mention_pins"], 300.0));
        assert_eq!(kinds(&l), vec!["channel_pin", "charity", "mention_pins"]);
        assert_eq!((form_of(&l, "channel_pin").form, form_of(&l, "channel_pin").height), (Form::Strip, 36.0));
        assert_eq!((form_of(&l, "charity").form, form_of(&l, "charity").height), (Form::Folded, 0.0));
        assert_eq!((form_of(&l, "mention_pins").form, form_of(&l, "mention_pins").height), (Form::Floor, 64.0));
        assert!(l.more.is_none());

        // No pins, the pin measured at 52 on a 150 px column (cap 76): the pin stays, the
        // fundraiser folds silently.
        let mut r = req(&["channel_pin", "charity"], 150.0);
        measured_pin(&mut r);
        let l = layout(&r);
        assert_eq!((form_of(&l, "channel_pin").form, form_of(&l, "channel_pin").height), (Form::Strip, 52.0));
        assert_eq!(form_of(&l, "charity").form, Form::Folded);
        assert!(l.more.is_none());

        // Opened by the viewer it is an ordinary open card: beside the pin and the pins at 700 px...
        let mut r = req(&["channel_pin", "charity", "mention_pins"], 700.0);
        r.opened = Some("charity".into());
        let l = layout(&r);
        assert_eq!(open_of(&l), vec!["charity"]);
        assert_eq!((form_of(&l, "charity").form, form_of(&l, "charity").height), (Form::Open, 112.0));
        assert_eq!(form_of(&l, "channel_pin").form, Form::Strip);
        assert_eq!((form_of(&l, "mention_pins").form, form_of(&l, "mention_pins").height), (Form::Full, 132.0));
        // ...and on a short column it may fold the pin into "N more cards", like any viewer open.
        let mut r = req(&["channel_pin", "charity"], 150.0);
        measured_pin(&mut r);
        r.opened = Some("charity".into());
        let l = layout(&r);
        assert_eq!((form_of(&l, "charity").form, form_of(&l, "charity").height), (Form::Open, 48.0));
        assert_eq!(form_of(&l, "channel_pin").form, Form::Folded);
        assert_eq!(l.more.as_ref().map(|m| m.kinds.clone()), Some(vec!["channel_pin".to_string()]));

        // A poll up: the fundraiser the viewer opened steps out and the poll opens as it would
        // without it; once the poll leaves, the fundraiser is the open card again.
        let mut r = req(&["poll", "charity"], 700.0);
        r.opened = Some("charity".into());
        let l = layout(&r);
        assert_eq!(kinds(&l), vec!["poll"]);
        assert_eq!(l, layout(&req(&["poll"], 700.0)));
        r.cards.retain(|c| c != "poll");
        assert_eq!(open_of(&layout(&r)), vec!["charity"]);
    }

    // ---- The shared case file ---------------------------------------------

    fn authored() -> Vec<(&'static str, StackRequest)> {
        let all = ["hype", "prediction", "poll", "drop", "channel_pin", "mention_context", "mention_pins"];
        let with = |cards: &[&str], height: f64, f: &dyn Fn(&mut StackRequest)| {
            let mut r = req(cards, height);
            f(&mut r);
            r
        };
        vec![
            ("seven_cards_on_a_tall_column", with(&all, 1000.0, &|_| {})),
            ("seven_cards_on_a_380_px_column", with(&all, 380.0, &|_| {})),
            ("seven_cards_on_a_320_px_column", with(&all, 320.0, &|_| {})),
            ("seven_cards_with_the_poll_opened_on_a_700_px_column", with(&all, 700.0, &|r| r.opened = Some("poll".into()))),
            ("votes_poll_first_and_a_drop", with(&["drop", "poll", "prediction"], 700.0, &|r| r.order = Some("poll-first".into()))),
            ("the_pins_alone_on_a_tall_column", with(&["mention_pins"], 900.0, &|_| {})),
            ("the_pins_alone_on_a_short_column", with(&["mention_pins"], 140.0, &|_| {})),
            ("the_pins_floor_with_a_hype_strip_at_380", with(&["hype", "mention_pins"], 380.0, &|_| {})),
            ("the_lower_third_is_strips_only", with(&["hype", "drop", "mention_pins"], 600.0, &|r| r.strips_only = true)),
            ("the_channel_pin_open_from_its_store", with(&["channel_pin", "mention_pins"], 800.0, &|r| r.channel_pin_opened = true)),
            ("n_more_cards_folds_the_lowest_ranks", with(&["hype", "poll", "drop", "channel_pin", "mention_context", "mention_pins"], 380.0, &|_| {})),
            ("merged_count_line_on_a_very_short_column", with(&["hype", "poll", "drop", "mention_pins"], 150.0, &|_| {})),
            ("measured_heights_with_two_row_pins", with(&["poll", "mention_pins"], 800.0, &|r| {
                r.heights.insert("mention_pins".into(), CardHeights { strip: 96.0, open: 260.0, line: 30.0 });
            })),
            ("a_kick_chat_names_its_room_key", with(&["poll"], 700.0, &|r| {
                r.provider = Some("kick".into());
                r.channel = Some("SomeSlug".into());
            })),
            ("no_pins_keeps_the_old_stack", with(&["drop", "poll"], 700.0, &|_| {})),
            ("an_unknown_height", with(&["poll", "mention_pins"], 0.0, &|_| {})),
            ("a_running_hype_train_and_the_pins_floor_are_both_kept_at_380", with(&["hype", "poll", "mention_pins"], 380.0, &|_| {})),
            ("a_measured_hype_strip_is_kept_beside_a_taller_pins_floor_at_380", with(&["hype", "poll", "channel_pin", "mention_pins"], 380.0, &|r| {
                r.heights.insert("hype".into(), CardHeights { strip: 52.0, open: 52.0, line: 0.0 });
                r.heights.insert("mention_pins".into(), CardHeights { strip: 90.0, open: 240.0, line: 28.0 });
            })),
            // The iPhone app's `room` on large windows (the open iPhone Duo, iPad). No other shell sends it.
            ("room_under_more_withholds", with(&all, 700.0, &|r| r.room = Some(20.0))),
            ("room_never_raises_cap", with(&all, 700.0, &|r| r.room = Some(400.0))),
            ("room_with_zero_chat_height_withholds", with(&["poll", "mention_pins"], 0.0, &|r| r.room = Some(20.0))),
            ("room_counts_the_drawn_gaps", with(&["hype", "poll", "drop", "channel_pin", "mention_pins"], 700.0, &|r| {
                r.room = Some(150.0);
                r.gap = 4.0;
            })),
            // The fundraiser: it steps out while a transient card is up, fits before the pins grow,
            // folds silently with no room, and opens only when the viewer opens it.
            ("a_fundraiser_alone_is_a_strip", with(&["charity"], 700.0, &|_| {})),
            ("a_fundraiser_fits_before_the_pins_grow_at_500", with(&["charity", "mention_pins"], 500.0, &|r| {
                r.heights.insert("mention_pins".into(), CardHeights { strip: 64.0, open: 208.0, line: 28.0 });
            })),
            ("a_fundraiser_folds_silently_beside_the_pin_and_pins_at_300", with(&["channel_pin", "charity", "mention_pins"], 300.0, &|_| {})),
            ("a_fundraiser_folds_silently_beside_a_measured_pin_at_150", with(&["channel_pin", "charity"], 150.0, &|r| measured_pin(r))),
            ("a_fundraiser_the_viewer_opened_beside_the_pin_and_pins_at_700", with(&["channel_pin", "charity", "mention_pins"], 700.0, &|r| {
                r.opened = Some("charity".into());
            })),
            ("a_fundraiser_the_viewer_opened_folds_a_measured_pin_at_150", with(&["channel_pin", "charity"], 150.0, &|r| {
                measured_pin(r);
                r.opened = Some("charity".into());
            })),
            ("a_poll_up_steps_the_opened_fundraiser_out", with(&["poll", "charity"], 700.0, &|r| r.opened = Some("charity".into()))),
            ("the_opened_fundraiser_opens_once_the_poll_leaves", with(&["charity"], 700.0, &|r| r.opened = Some("charity".into()))),
        ]
    }

    #[derive(Serialize, Deserialize)]
    struct Case {
        name: String,
        request: StackRequest,
        layout: StackLayout,
    }

    fn cases_path() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join("fixtures").join("chat-top-stack-cases.json")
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
        assert!(!stored.is_empty(), "the case file holds cases");
        assert_eq!(stored.len(), fresh.len(), "a case was added or removed: regenerate with UPDATE_GOLDEN=1 and review");
        for (s, f) in stored.iter().zip(&fresh) {
            assert_eq!(s.name, f.name);
            assert_eq!(s.request, f.request, "{}: the request changed; regenerate with UPDATE_GOLDEN=1", s.name);
            assert_eq!(s.layout, layout(&s.request), "{}: the rule moved; regenerate with UPDATE_GOLDEN=1 and review the diff", s.name);
        }
    }
}
