//! The chat row a native renderer draws, worked out once in Rust.
//!
//! The web renderers derive a row's look on the page: the readable name colour,
//! Twitch badge art, 7TV paints and badges, `@mentions`, link labels and the
//! grouping of zero-width overlays and modifiers onto their target emote. A
//! native shell runs none of that TypeScript, so while it asks for it
//! (`set_enabled`), every row the socket delivers carries `metadata.view` with
//! those answers, and a chatter whose 7TV cosmetics arrive after their first
//! row gets a `ROW_COSMETICS` frame. Nothing here runs for the web renderers,
//! except that `stamp` balances every row's bidi controls (`bidi_text`) first.

use crate::models::chat_layout::{
    ChatMessage, MessageSegment, PaintLayerView, PaintShadow, PaintStop, PaintView, RowView, ViewBadge, ViewEmote,
    ViewSpan,
};
use crate::models::settings::Settings;
use crate::services::badge_order::{BadgeRank, PLATFORM_TIER};
use crate::services::i18n::t;
use lru::LruCache;
use serde_json::Value;
use std::collections::{HashMap, HashSet, VecDeque};
use std::num::NonZeroUsize;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};

static ENABLED: AtomicBool = AtomicBool::new(false);

/// Turns the stamp on or off. A native shell turns it on at start.
pub fn set_enabled(on: bool) {
    ENABLED.store(on, Ordering::Relaxed);
}

pub fn enabled() -> bool {
    ENABLED.load(Ordering::Relaxed)
}

/// The settings the stamp reads, copied on every settings change.
#[derive(Clone, Debug)]
struct Prefs {
    readable_colors: bool,
    dark_theme: bool,
    shorten_links: bool,
    show_badges: bool,
    show_third_party_badges: bool,
    hidden_badge_providers: Vec<String>,
    /// The viewer's own StreamNook badge on their own rows
    /// (`chat_design.show_own_streamnook_badge`).
    show_own_sn_badge: bool,
    /// Members' atmospheres and Cologne look behind their rows.
    atmospheres: bool,
    bttv_modifiers: bool,
    ffz_effects: bool,
    link_previews: bool,
    link_preview_keep_link: bool,
    link_preview_trusted: Vec<String>,
    /// The viewer's badge order as ranks (`badge_order`), read once per
    /// settings change and shared by every row stamped until the next.
    badge_rank: Arc<BadgeRank>,
}

impl Default for Prefs {
    fn default() -> Self {
        Self {
            readable_colors: true,
            dark_theme: true,
            shorten_links: true,
            show_badges: true,
            show_third_party_badges: true,
            hidden_badge_providers: Vec::new(),
            show_own_sn_badge: true,
            atmospheres: true,
            bttv_modifiers: true,
            ffz_effects: true,
            link_previews: true,
            link_preview_keep_link: false,
            link_preview_trusted: Vec::new(),
            badge_rank: Arc::new(BadgeRank::default()),
        }
    }
}

static PREFS: RwLock<Option<Prefs>> = RwLock::new(None);

fn prefs() -> Prefs {
    PREFS.read().ok().and_then(|p| p.clone()).unwrap_or_default()
}

/// The viewer's own name color and nickname for one chatter
/// (`chat_customization.user_overrides`), which only they see.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct UserOverride {
    pub nickname: Option<String>,
    pub color: Option<String>,
}

/// Overrides by key: a Twitch user id, or `<provider>:<id>` elsewhere.
static OVERRIDES: RwLock<Option<HashMap<String, UserOverride>>> = RwLock::new(None);

/// The key an override is stored under for a chatter on `provider`.
pub fn override_key(provider: &str, user_id: &str) -> String {
    if provider.is_empty() || provider == "twitch" {
        user_id.to_string()
    } else {
        format!("{provider}:{user_id}")
    }
}

fn user_overrides_from(settings: &Settings) -> Option<HashMap<String, UserOverride>> {
    let map = settings.extra.get("chat_customization")?.get("user_overrides")?.as_object()?;
    let text = |v: &Value, key: &str| {
        v.get(key).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty()).map(str::to_string)
    };
    let out: HashMap<String, UserOverride> = map
        .iter()
        .map(|(key, v)| (key.clone(), UserOverride { nickname: text(v, "nickname"), color: text(v, "color") }))
        .filter(|(_, o)| o.nickname.is_some() || o.color.is_some())
        .collect();
    (!out.is_empty()).then_some(out)
}

/// The viewer's override for a chatter, if they set one.
pub fn user_override(provider: &str, user_id: &str) -> Option<UserOverride> {
    if user_id.is_empty() {
        return None;
    }
    let guard = OVERRIDES.read().ok()?;
    guard.as_ref()?.get(&override_key(provider, user_id)).cloned()
}

/// Called with every settings change, next to the rule engine's refresh.
pub fn refresh(settings: &Settings) {
    // The viewer's badge order first: every row stamped after this ranks by it.
    let order_changed = crate::services::badge_order::set_from(settings);
    let badge_rank = crate::services::badge_order::current();
    let d = &settings.chat_design;
    let next = Prefs {
        badge_rank: badge_rank.clone(),
        readable_colors: d.name_color_adjustment != "off",
        dark_theme: true,
        shorten_links: d.shorten_links,
        show_badges: d.show_badges,
        show_third_party_badges: d.show_third_party_badges,
        hidden_badge_providers: d.hidden_badge_providers.iter().map(|p| p.to_lowercase()).collect(),
        show_own_sn_badge: d.show_own_streamnook_badge,
        atmospheres: d.show_chat_atmospheres,
        bttv_modifiers: d.bttv_emote_modifiers,
        ffz_effects: d.ffz_emote_effects,
        link_previews: d.link_previews,
        link_preview_keep_link: d.link_preview_keep_link,
        link_preview_trusted: d.link_preview_trusted_domains.clone(),
    };
    let prev = prefs();
    let own_badge_changed = prev.show_own_sn_badge != next.show_own_sn_badge
        || prev.show_third_party_badges != next.show_third_party_badges
        || prev.hidden_badge_providers.iter().any(|p| p == "streamnook")
            != next.hidden_badge_providers.iter().any(|p| p == "streamnook");
    // The ids matter only while the badge is off or its visibility just flipped; the registry's own saves keep them current.
    if !next.show_own_sn_badge || own_badge_changed {
        set_own_accounts(crate::services::account_store::AccountStore::list().into_iter().map(|a| a.user_id).collect());
    }
    if let Ok(mut guard) = PREFS.write() {
        *guard = Some(next);
    }
    let overrides = user_overrides_from(settings);
    if let Ok(mut guard) = OVERRIDES.write() {
        *guard = overrides;
    }
    if own_badge_changed {
        repaint_own_rows();
    }
    if order_changed && enabled() {
        // Rows a native shell already holds re-sort by each badge's `source`.
        // `refresh` also runs at boot and from code with no runtime entered,
        // so the post goes through Tauri's own runtime, never a bare spawn.
        let frame = badge_order_frame(&badge_rank);
        tauri::async_runtime::spawn(async move {
            crate::services::irc_service::post_frame_to_all(frame).await;
        });
    }
}

/// Every Twitch account of the viewer's (primary and linked), kept from the
/// account registry so the row stamp never reads the file.
static OWN_ACCOUNTS: RwLock<Vec<String>> = RwLock::new(Vec::new());

/// Called with the registry's ids whenever it is saved, and with each settings change.
pub fn set_own_accounts(ids: Vec<String>) {
    if let Ok(mut guard) = OWN_ACCOUNTS.write() {
        *guard = ids;
    }
}

/// Whether this Twitch user id is one of the viewer's own accounts (primary
/// or linked).
pub fn is_own_account(user_id: &str) -> bool {
    !user_id.is_empty() && OWN_ACCOUNTS.read().map(|own| own.iter().any(|id| id == user_id)).unwrap_or(false)
}

/// Whether a member's StreamNook badge stays off this screen: the member is one
/// of the viewer's own accounts and the viewer turned their own badge off
/// (`chat_design.show_own_streamnook_badge`), for clean screenshots. Only this
/// screen changes; nothing is written anywhere.
pub fn own_badge_hidden(member_id: &str) -> bool {
    own_badge_hidden_with(&prefs(), member_id)
}

fn own_badge_hidden_with(prefs: &Prefs, member_id: &str) -> bool {
    !prefs.show_own_sn_badge
        && !member_id.is_empty()
        && OWN_ACCOUNTS.read().map(|own| own.iter().any(|id| id == member_id)).unwrap_or(false)
}

/// Repaints the viewer's own rows after the switch moved, through the member
/// frame every shell already applies.
fn repaint_own_rows() {
    let own = OWN_ACCOUNTS.read().map(|o| o.clone()).unwrap_or_default();
    for id in own {
        if let Some(theme) = crate::services::member_theme::peek(&id) {
            post_member_frame(&theme);
        }
    }
}

// ---- Readable name colours ---------------------------------------------------

/// Twitch's colour for a chatter who never picked one.
pub const FALLBACK_NAME_COLOR: &str = "#9147FF";

fn parse_hex(color: &str) -> Option<[u8; 3]> {
    let hex = color.trim().strip_prefix('#')?;
    let full: String = match hex.len() {
        3 => hex.chars().flat_map(|c| [c, c]).collect(),
        6 => hex.to_string(),
        _ => return None,
    };
    let byte = |i: usize| u8::from_str_radix(&full[i..i + 2], 16).ok();
    Some([byte(0)?, byte(2)?, byte(4)?])
}

fn reads_light([r, g, b]: [u8; 3]) -> bool {
    (r as f64 * 299.0 + g as f64 * 587.0 + b as f64 * 114.0) / 1000.0 >= 128.0
}

fn rgb_to_hsl([r, g, b]: [u8; 3]) -> [f64; 3] {
    let (rn, gn, bn) = (r as f64 / 255.0, g as f64 / 255.0, b as f64 / 255.0);
    let max = rn.max(gn).max(bn);
    let min = rn.min(gn).min(bn);
    let l = (max + min) / 2.0;
    if max == min {
        return [0.0, 0.0, l];
    }
    let d = max - min;
    let s = if l > 0.5 { d / (2.0 - max - min) } else { d / (max + min) };
    let h = if max == rn {
        (gn - bn) / d + if gn < bn { 6.0 } else { 0.0 }
    } else if max == gn {
        (bn - rn) / d + 2.0
    } else {
        (rn - gn) / d + 4.0
    };
    [h / 6.0, s, l]
}

fn hue_to_rgb(p: f64, q: f64, t: f64) -> f64 {
    let mut t = t;
    if t < 0.0 {
        t += 1.0;
    }
    if t > 1.0 {
        t -= 1.0;
    }
    if t < 1.0 / 6.0 {
        return p + (q - p) * 6.0 * t;
    }
    if t < 0.5 {
        return q;
    }
    if t < 2.0 / 3.0 {
        return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
    }
    p
}

fn hsl_to_rgb([h, s, l]: [f64; 3]) -> [u8; 3] {
    // JavaScript's Math.round rounds halves up; f64::round rounds them away
    // from zero, which is the same for these non-negative values.
    let to_byte = |v: f64| (v * 255.0).round().clamp(0.0, 255.0) as u8;
    if s == 0.0 {
        let v = to_byte(l);
        return [v, v, v];
    }
    let q = if l < 0.5 { l * (1.0 + s) } else { l + s - l * s };
    let p = 2.0 * l - q;
    [to_byte(hue_to_rgb(p, q, h + 1.0 / 3.0)), to_byte(hue_to_rgb(p, q, h)), to_byte(hue_to_rgb(p, q, h - 1.0 / 3.0))]
}

/// The colour a name renders in: a hex colour on the wrong side of a YIQ
/// brightness check for the theme walks its HSL lightness toward white (dark
/// theme) or black (light theme) by a tenth of the remaining distance per
/// step, at most 20 steps, keeping hue and saturation. Anything not a hex
/// colour comes back untouched. Same walk as `src/utils/nameColor.ts`.
pub fn readable_name_color(color: &str, dark_theme: bool) -> String {
    let Some(rgb) = parse_hex(color) else { return color.to_string() };
    let mut hsl = rgb_to_hsl(rgb);
    let mut out = rgb;
    let mut steps = 0;
    while steps < 20 && reads_light(out) != dark_theme {
        let l = if dark_theme { 1.0 - 0.9 * (1.0 - hsl[2]) } else { 0.9 * hsl[2] };
        hsl = [hsl[0], hsl[1], l];
        out = hsl_to_rgb(hsl);
        steps += 1;
    }
    format!("#{:02x}{:02x}{:02x}", out[0], out[1], out[2])
}

/// A name colour after the viewer's readability pass, for surfaces outside the
/// row (the profile sheet); the row's own fallback purple when there is none.
pub fn readable_color(raw: Option<&str>) -> String {
    shown_color(raw, &prefs())
}

fn shown_color(raw: Option<&str>, prefs: &Prefs) -> String {
    let base = raw.map(str::trim).filter(|c| !c.is_empty()).unwrap_or(FALLBACK_NAME_COLOR);
    if prefs.readable_colors {
        readable_name_color(base, prefs.dark_theme)
    } else {
        base.to_string()
    }
}

// ---- Colours of chatters seen, for mentions ----------------------------------

#[cfg(mobile)]
const SEEN_CAPACITY: usize = 1500;
#[cfg(not(mobile))]
const SEEN_CAPACITY: usize = 4000;

static SEEN: Mutex<Option<LruCache<String, String>>> = Mutex::new(None);

fn note_seen(login: &str, color: &str) {
    if login.is_empty() {
        return;
    }
    if let Ok(mut guard) = SEEN.lock() {
        guard
            .get_or_insert_with(|| LruCache::new(NonZeroUsize::new(SEEN_CAPACITY).expect("non-zero")))
            .put(login.to_lowercase(), color.to_string());
    }
}

pub(crate) fn seen_color(login: &str) -> Option<String> {
    SEEN.lock().ok()?.as_mut()?.get(&login.to_lowercase()).cloned()
}

// ---- Twitch badge art --------------------------------------------------------

/// One Twitch badge's art in the three sizes Twitch serves, and its title.
/// A size an answer did not carry is empty; `best` falls back to the 2x one
/// rows are drawn from.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct BadgeArt {
    pub x1: String,
    pub x2: String,
    pub x4: String,
    pub title: String,
    pub description: String,
    pub click_url: Option<String>,
}

fn distinct_large(url: &str, candidate: &str) -> Option<String> {
    (!candidate.is_empty() && candidate != url).then(|| candidate.to_string())
}

fn distinct_description(title: &str, raw: Option<&str>) -> Option<String> {
    let trimmed = raw?.trim();
    (!trimmed.is_empty() && !trimmed.eq_ignore_ascii_case(title.trim())).then(|| trimmed.to_string())
}

fn non_empty_opt(raw: Option<&str>) -> Option<String> {
    let trimmed = raw?.trim();
    (!trimmed.is_empty()).then(|| trimmed.to_string())
}

const MAX_BADGE_ROOMS: usize = 32;

#[derive(Default)]
struct BadgeIndex {
    global: HashMap<String, BadgeArt>,
    rooms: HashMap<String, HashMap<String, BadgeArt>>,
    room_order: VecDeque<String>,
}

static TWITCH_BADGES: RwLock<Option<BadgeIndex>> = RwLock::new(None);

/// Whether a channel's own badge set (its subscriber and bits art) has been
/// noted. Until it is, its rows draw Twitch's default art for those badges.
pub(crate) fn has_room_badges(room_id: &str) -> bool {
    TWITCH_BADGES.read().ok().is_some_and(|g| g.as_ref().is_some_and(|i| i.rooms.contains_key(room_id)))
}

/// Records Twitch badge art from a Helix badge answer: the global sets when
/// `room_id` is None, else that channel's own. Items are
/// `(set_id, version_id, image_url_2x, title)`.
pub fn note_twitch_badges<'a>(room_id: Option<&str>, items: impl IntoIterator<Item = (&'a str, &'a str, &'a str, &'a str)>) {
    note_twitch_badge_art(
        room_id,
        items.into_iter().map(|(set, ver, url, title)| {
            (
                set,
                ver,
                BadgeArt { x1: String::new(), x2: url.to_string(), x4: String::new(), title: title.to_string(), ..Default::default() },
            )
        }),
    );
}

/// `note_twitch_badges` with the art in all three sizes (a Helix answer
/// carries them; a pinned mention draws the size its renderer asks for).
pub fn note_twitch_badge_art<'a>(room_id: Option<&str>, items: impl IntoIterator<Item = (&'a str, &'a str, BadgeArt)>) {
    let map: HashMap<String, BadgeArt> = items
        .into_iter()
        .filter(|(_, _, art)| !art.x2.is_empty())
        .map(|(set, ver, art)| (format!("{set}/{ver}"), art))
        .collect();
    if map.is_empty() {
        return;
    }
    if let Ok(mut guard) = TWITCH_BADGES.write() {
        let index = guard.get_or_insert_with(BadgeIndex::default);
        match room_id {
            Some(room) if !room.is_empty() => {
                let key = room.to_string();
                if !index.rooms.contains_key(&key) {
                    while index.rooms.len() >= MAX_BADGE_ROOMS {
                        if let Some(evict) = index.room_order.pop_front() {
                            index.rooms.remove(&evict);
                        } else {
                            break;
                        }
                    }
                    index.room_order.push_back(key.clone());
                }
                index.rooms.insert(key, map);
            }
            _ => index.global = map,
        }
    }
}

/// A badge's art: the room's own FFZ moderator or VIP art when it has been
/// read (and the viewer has it on), else the channel's own set, then the
/// global one. The room art is read live rather than through the channel set
/// noted here, so a row parsed after the room's read wears it even when the
/// channel set was noted before: the history follow-up re-parses once the
/// room is read and its patch carries the art.
fn twitch_badge_art(room_id: Option<&str>, set: &str, version: &str) -> Option<(String, String)> {
    twitch_badge_sizes(room_id, set, version).map(|art| (art.x2, art.title))
}

/// `twitch_badge_art` with all three sizes: what a pinned mention's badges
/// carry. A size the source lacks is filled from the 2x art.
pub fn twitch_badge_sizes(room_id: Option<&str>, set: &str, version: &str) -> Option<BadgeArt> {
    let guard = TWITCH_BADGES.read().ok()?;
    let index = guard.as_ref()?;
    let key = format!("{set}/{version}");
    let noted = room_id
        .and_then(|room| index.rooms.get(room))
        .and_then(|m| m.get(&key))
        .or_else(|| index.global.get(&key));
    let room_art = matches!(set, "moderator" | "vip")
        .then(|| room_id.and_then(|room| crate::services::ffz_room_badges::art_for(room, set)))
        .flatten()
        .filter(|art| [&art.x2, &art.x4, &art.x1].iter().any(|u| !u.is_empty()));
    let art = match room_art {
        Some(art) => {
            let x2 = [art.x2.clone(), art.x4.clone(), art.x1.clone()].into_iter().find(|u| !u.is_empty())?;
            BadgeArt {
                x1: art.x1,
                x2,
                x4: art.x4,
                title: noted.map(|a| a.title.clone()).unwrap_or_else(|| {
                    if set == "vip" {
                        t("rs-chat-row-view-badge-vip")
                    } else {
                        t("rs-chat-row-view-badge-moderator")
                    }
                }),
                description: noted.map(|a| a.description.clone()).unwrap_or_default(),
                click_url: noted.and_then(|a| a.click_url.clone()),
            }
        }
        None => noted.cloned()?,
    };
    Some(BadgeArt {
        x1: if art.x1.is_empty() { art.x2.clone() } else { art.x1 },
        x4: if art.x4.is_empty() { art.x2.clone() } else { art.x4 },
        x2: art.x2,
        title: art.title,
        description: art.description,
        click_url: art.click_url,
    })
}

/// Whether the global badge sets were noted (Prime, Turbo, moderator and the
/// rest, which every row can wear).
pub(crate) fn has_global_badges() -> bool {
    TWITCH_BADGES.read().ok().is_some_and(|g| g.as_ref().is_some_and(|i| !i.global.is_empty()))
}

/// Twitch's gift sub art (the Sub Gifter badge, as gift notices lead with),
/// for marks like the hype train's "subs to go". None until the global badge
/// set is known.
pub fn gift_sub_art() -> Option<String> {
    twitch_badge_art(None, "sub-gifter", "1").map(|(url, _)| url)
}

/// A badge's art from one room's own set (its channel badges, or its FFZ
/// moderator and VIP art), never the global set: what a Shared Chat partner
/// row carries so every renderer draws the partner channel's badges.
pub(crate) fn room_badge_art(room_id: &str, set: &str, version: &str) -> Option<(String, String)> {
    let own = {
        let guard = TWITCH_BADGES.read().ok()?;
        guard
            .as_ref()?
            .rooms
            .get(room_id)
            .and_then(|m| m.get(&format!("{set}/{version}")))
            .map(|a| (a.x2.clone(), a.title.clone()))
    };
    let role = matches!(set, "moderator" | "vip")
        .then(|| crate::services::ffz_room_badges::art_for(room_id, set))
        .flatten()
        .and_then(|art| [art.x2, art.x4, art.x1].into_iter().find(|u| !u.is_empty()));
    match (role, own) {
        (Some(url), own) => Some((
            url,
            own.map(|(_, t)| t).unwrap_or_else(|| {
                if set == "vip" {
                    t("rs-chat-row-view-badge-vip")
                } else {
                    t("rs-chat-row-view-badge-moderator")
                }
            }),
        )),
        (None, own) => own,
    }
}

// ---- 7TV cosmetics -----------------------------------------------------------

/// A 7TV paint definition (the GraphQL shape the resolver keeps) reduced to
/// one fill: the first gradient or image layer, else the first solid colour.
pub fn paint_view(def: &Value) -> Option<PaintView> {
    let id = def.get("id").and_then(Value::as_str)?.to_string();
    let layers = def.pointer("/data/layers").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut view: Option<PaintView> = None;
    let mut solid: Option<String> = None;
    for layer in &layers {
        let ty = match layer.get("ty") {
            Some(ty) => ty,
            None => continue,
        };
        match ty.get("__typename").and_then(Value::as_str).unwrap_or_default() {
            "PaintLayerTypeLinearGradient" | "PaintLayerTypeRadialGradient" if view.is_none() => {
                let radial = ty.get("__typename").and_then(Value::as_str) == Some("PaintLayerTypeRadialGradient");
                let stops: Vec<PaintStop> = ty
                    .get("stops")
                    .and_then(Value::as_array)
                    .map(|stops| {
                        stops
                            .iter()
                            .filter_map(|s| {
                                Some(PaintStop { at: s.get("at")?.as_f64()? as f32, color: color_hex(s.get("color")?)? })
                            })
                            .collect()
                    })
                    .unwrap_or_default();
                if stops.is_empty() {
                    continue;
                }
                view = Some(PaintView {
                    id: id.clone(),
                    kind: if radial { "radial" } else { "linear" }.to_string(),
                    angle: ty.get("angle").and_then(Value::as_f64).unwrap_or(0.0) as f32,
                    repeating: ty.get("repeating").and_then(Value::as_bool).unwrap_or(false),
                    stops,
                    ..Default::default()
                });
            }
            "PaintLayerTypeImage" if view.is_none() => {
                let images = ty.get("images").and_then(Value::as_array).cloned().unwrap_or_default();
                let animated = images.iter().any(|i| i.get("frameCount").and_then(Value::as_u64).unwrap_or(1) > 1);
                let pick = images.iter().find(|i| {
                    i.get("scale").and_then(Value::as_u64) == Some(1)
                        && (!animated || i.get("frameCount").and_then(Value::as_u64).unwrap_or(1) > 1)
                });
                if let Some(url) = pick.and_then(|i| i.get("url")).and_then(Value::as_str) {
                    view = Some(PaintView {
                        id: id.clone(),
                        kind: "image".to_string(),
                        image_url: Some(url.to_string()),
                        ..Default::default()
                    });
                }
            }
            "PaintLayerTypeSingleColor" if solid.is_none() => {
                solid = ty.get("color").and_then(color_hex);
            }
            _ => {}
        }
    }
    let mut view = view.or_else(|| {
        solid.map(|c| PaintView { id: id.clone(), kind: "solid".to_string(), stops: vec![PaintStop { at: 0.0, color: c }], ..Default::default() })
    })?;
    let (all, base_color, opacity) = paint_layers(&layers);
    view.name = def.get("name").and_then(Value::as_str).unwrap_or_default().to_string();
    view.layers = all;
    view.base_color = base_color;
    view.opacity = opacity;
    view.shadows = def
        .pointer("/data/shadows")
        .and_then(Value::as_array)
        .map(|shadows| {
            shadows
                .iter()
                .filter_map(|s| {
                    Some(PaintShadow {
                        x: s.get("offsetX")?.as_f64()? as f32,
                        y: s.get("offsetY")?.as_f64()? as f32,
                        blur: s.get("blur")?.as_f64()? as f32,
                        color: color_hex(s.get("color")?)?,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Some(view)
}

/// Every gradient and image layer of a paint in CSS stacking order (top first),
/// its first single colour, and the lowest layer opacity under 1, the way the
/// page's `computePaintStyle` builds its background.
fn paint_layers(layers: &[Value]) -> (Vec<PaintLayerView>, Option<String>, f32) {
    let mut out = Vec::new();
    let mut base = None;
    let mut opacity: f32 = 1.0;
    for layer in layers {
        let Some(ty) = layer.get("ty") else { continue };
        let layer_opacity = layer.get("opacity").and_then(Value::as_f64).unwrap_or(1.0) as f32;
        let stops = || -> Vec<PaintStop> {
            ty.get("stops")
                .and_then(Value::as_array)
                .map(|stops| {
                    stops
                        .iter()
                        .filter_map(|s| Some(PaintStop { at: s.get("at")?.as_f64()? as f32, color: color_hex(s.get("color")?)? }))
                        .collect()
                })
                .unwrap_or_default()
        };
        let next = match ty.get("__typename").and_then(Value::as_str).unwrap_or_default() {
            "PaintLayerTypeLinearGradient" => Some(PaintLayerView {
                kind: "linear".into(),
                angle: ty.get("angle").and_then(Value::as_f64).unwrap_or(0.0) as f32,
                repeating: ty.get("repeating").and_then(Value::as_bool).unwrap_or(false),
                stops: stops(),
                ..Default::default()
            })
            .filter(|l| !l.stops.is_empty()),
            "PaintLayerTypeRadialGradient" => Some(PaintLayerView {
                kind: "radial".into(),
                repeating: ty.get("repeating").and_then(Value::as_bool).unwrap_or(false),
                circle: ty.get("shape").and_then(Value::as_str) == Some("CIRCLE"),
                stops: stops(),
                ..Default::default()
            })
            .filter(|l| !l.stops.is_empty()),
            "PaintLayerTypeImage" => {
                let images = ty.get("images").and_then(Value::as_array).cloned().unwrap_or_default();
                let animated = images.iter().any(|i| i.get("frameCount").and_then(Value::as_u64).unwrap_or(1) > 1);
                images
                    .iter()
                    .find(|i| {
                        i.get("scale").and_then(Value::as_u64) == Some(1)
                            && (!animated || i.get("frameCount").and_then(Value::as_u64).unwrap_or(1) > 1)
                    })
                    .and_then(|i| i.get("url"))
                    .and_then(Value::as_str)
                    .map(|url| PaintLayerView { kind: "image".into(), image_url: Some(url.to_string()), ..Default::default() })
            }
            "PaintLayerTypeSingleColor" => {
                if base.is_none() {
                    base = ty.get("color").and_then(color_hex);
                }
                if layer_opacity < 1.0 {
                    opacity = opacity.min(layer_opacity);
                }
                continue;
            }
            _ => None,
        };
        if let Some(next) = next {
            if layer_opacity < 1.0 {
                opacity = opacity.min(layer_opacity);
            }
            out.push(next);
        }
    }
    (out, base, opacity)
}

/// A 7TV colour object as `#rrggbbaa`: from its channels when present, else
/// its `hex`.
fn color_hex(color: &Value) -> Option<String> {
    let channel = |k: &str| color.get(k).and_then(Value::as_f64);
    if let (Some(r), Some(g), Some(b)) = (channel("r"), channel("g"), channel("b")) {
        let a = channel("a").unwrap_or(255.0);
        let a = if a <= 1.0 && a.fract() != 0.0 { a * 255.0 } else { a };
        return Some(format!("#{:02x}{:02x}{:02x}{:02x}", r as u8, g as u8, b as u8, a.round().clamp(0.0, 255.0) as u8));
    }
    let hex = color.get("hex").and_then(Value::as_str)?;
    Some(hex.to_lowercase())
}

/// The 7TV badge a chatter wears, as art: its 2x image, else 7TV's CDN path.
pub(crate) fn seventv_badge(def: &Value) -> Option<ViewBadge> {
    let id = def.get("id").and_then(Value::as_str)?;
    let images = def.get("images").and_then(Value::as_array).cloned().unwrap_or_default();
    let url = images
        .iter()
        .filter(|i| i.get("scale").and_then(Value::as_u64) == Some(2))
        .min_by_key(|i| {
            let mime = i.get("mime").and_then(Value::as_str).unwrap_or_default();
            if mime.contains("webp") { 0 } else if mime.contains("png") { 1 } else { 2 }
        })
        .and_then(|i| i.get("url"))
        .and_then(Value::as_str)
        .map(String::from)
        .unwrap_or_else(|| format!("https://cdn.7tv.app/badge/{id}/2x.webp"));
    let large = images
        .iter()
        .filter_map(|i| {
            let img_url = i.get("url").and_then(Value::as_str).filter(|u| !u.is_empty())?;
            let scale = i.get("scale").and_then(Value::as_u64).unwrap_or(1);
            let mime = i.get("mime").and_then(Value::as_str).unwrap_or_default();
            let mime_rank: u8 = if mime.contains("webp") {
                0
            } else if mime.contains("avif") {
                1
            } else if mime.contains("png") {
                2
            } else {
                3
            };
            Some(((scale.abs_diff(4), img_url.contains("_static") as u8, mime_rank), img_url))
        })
        .min_by_key(|(key, _)| *key)
        .map(|(_, img_url)| img_url.to_string())
        .or_else(|| (!id.is_empty()).then(|| format!("https://cdn.7tv.app/badge/{id}/4x.webp")))
        .unwrap_or_default();
    let large_url = distinct_large(&url, &large);
    let title = def
        .get("description")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .or_else(|| def.get("name").and_then(Value::as_str))
        .unwrap_or_default()
        .to_string();
    Some(ViewBadge {
        url,
        title,
        provider: "7tv".to_string(),
        source: "7tv".to_string(),
        id: non_empty_opt(Some(id)),
        large_url,
        description: None,
        click_url: None,
        ..Default::default()
    })
}

/// What a chatter wears, as the view draws it.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct WornView {
    pub paint: Option<PaintView>,
    pub badge: Option<ViewBadge>,
}

pub fn worn_view(paints: &[Value], badges: &[Value]) -> WornView {
    let pick = |list: &[Value]| {
        list.iter()
            .find(|v| v.get("selected").and_then(Value::as_bool).unwrap_or(false))
            .or_else(|| list.first())
            .cloned()
    };
    WornView {
        paint: pick(paints).as_ref().and_then(paint_view),
        badge: pick(badges).as_ref().and_then(seventv_badge),
    }
}

/// `worn_view` of a chatter's shared definitions, each worked out only once
/// however many rows and chatters wear it.
pub fn worn_definitions_view(worn: &crate::services::seventv_cosmetics_resolver::WornCosmetics) -> WornView {
    WornView {
        paint: worn.paints.first().and_then(|def| def.paint_view()),
        badge: worn.badges.first().and_then(|def| def.badge_view()),
    }
}

/// Chatters whose cosmetics lookup is in flight, so one busy chatter starts one.
static PENDING: Mutex<Option<HashSet<String>>> = Mutex::new(None);

fn begin_lookup(id: &str) -> bool {
    PENDING
        .lock()
        .map(|mut g| g.get_or_insert_with(HashSet::new).insert(id.to_string()))
        .unwrap_or(false)
}

fn end_lookup(id: &str) {
    if let Ok(mut g) = PENDING.lock() {
        if let Some(set) = g.as_mut() {
            set.remove(id);
        }
    }
}

/// The cosmetics already known for a row's author, or None while unknown (a
/// lookup is then started and its answer posted as `ROW_COSMETICS`).
fn known_cosmetics(msg: &ChatMessage) -> Option<WornView> {
    let id = crate::services::seventv_cosmetics_resolver::cosmetics_id(&msg.provider, &msg.user_id)?;
    if let Some(user) = crate::services::seventv_cosmetics_resolver::peek_worn(&id) {
        return Some(worn_definitions_view(&user));
    }
    if tokio::runtime::Handle::try_current().is_ok() && begin_lookup(&id) {
        let channel = msg.channel.trim_start_matches('#').to_lowercase();
        let user_id = msg.user_id.clone();
        let provider = msg.provider.clone();
        tokio::spawn(async move {
            let lookup = crate::services::seventv_cosmetics_resolver::resolve_worn(id.clone()).await;
            end_lookup(&id);
            let worn = worn_definitions_view(&lookup.data);
            if worn == WornView::default() {
                return;
            }
            let frame = cosmetics_frame(&channel, &provider, &user_id, &worn);
            crate::services::irc_service::post_channel_frame(&channel, frame).await;
        });
    }
    None
}

/// A chatter's 7TV paint or badge changed live (the EventAPI said so): look
/// them up again and repaint their rows in every room. The web renderers
/// re-resolve on their own (`7tv://cosmetic-update`); this is the same for
/// the native shell, which draws rows from these frames.
pub async fn repaint_changed_author(twitch_id: &str) {
    if !enabled() {
        return;
    }
    let Some(id) = crate::services::seventv_cosmetics_resolver::cosmetics_id("twitch", twitch_id) else {
        return;
    };
    crate::services::seventv_cosmetics_resolver::invalidate(&id);
    let lookup = crate::services::seventv_cosmetics_resolver::resolve_worn(id).await;
    if lookup.hard_fail {
        return; // 7TV did not answer; what is drawn stays until it does
    }
    let worn = worn_definitions_view(&lookup.data);
    // No room named: every open room repaints the author (a removed paint
    // included, which is why an empty answer is sent too).
    let frame = cosmetics_frame("", "twitch", twitch_id, &worn);
    crate::services::irc_service::post_frame_to_all(frame).await;
}

/// The frame that paints rows already on screen once a chatter's cosmetics
/// arrive.
pub fn cosmetics_frame(channel: &str, provider: &str, user_id: &str, worn: &WornView) -> String {
    let prefs = prefs();
    let mut badge = worn
        .badge
        .clone()
        .filter(|_| prefs.show_third_party_badges && !prefs.hidden_badge_providers.iter().any(|p| p == "7tv"));
    if let Some(badge) = badge.as_mut() {
        stamp_rank(badge, &prefs.badge_rank);
    }
    serde_json::json!({
        "type": "ROW_COSMETICS",
        "channel": channel,
        "provider": provider,
        "user_id": user_id,
        "paint": worn.paint,
        "badge": badge,
    })
    .to_string()
}

// ---- Pinned messages ---------------------------------------------------------

/// The Twitch sets a compact byline may show, best first: broadcaster, staff,
/// moderator, VIP (the role half of `twitch_badge_rank`).
fn role_rank(set: &str) -> Option<u8> {
    let rank = crate::models::chat_layout::twitch_badge_rank(set);
    (rank <= 3).then_some(rank)
}

/// Stamps `sender_view` on each pin from Twitch's pinned-chat read, the way a
/// row's author is drawn: the readable name colour, the sender's badges as a
/// row of theirs wears them (Twitch's for this channel, then their worn 7TV
/// badge, their chat clients' badges and their StreamNook badge, in the one
/// surface order), the one role badge a collapsed banner shows, and their 7TV
/// paint and badge when already known.
pub fn stamp_pins(pins: &mut [Value], channel_id: &str) {
    stamp_pins_with(&prefs(), pins, channel_id);
}

/// `stamp_pins` with the preferences given (tests pass their own order).
fn stamp_pins_with(prefs: &Prefs, pins: &mut [Value], channel_id: &str) {
    for pin in pins.iter_mut() {
        let color = pin.get("sender_color").and_then(Value::as_str);
        let name_color = shown_color(color, prefs);
        let sets: Vec<(String, String)> = pin
            .get("sender_badges")
            .and_then(Value::as_array)
            .map(|list| {
                list.iter()
                    .filter_map(|b| {
                        let set = b.get("set_id").and_then(Value::as_str)?;
                        let version = b.get("version").and_then(Value::as_str).unwrap_or("1");
                        Some((set.to_string(), version.to_string()))
                    })
                    .collect()
            })
            .unwrap_or_default();
        let mut badges = Vec::new();
        let mut role: Option<(u8, ViewBadge)> = None;
        if prefs.show_badges {
            for (set, version) in &sets {
                let Some(art) = twitch_badge_sizes(Some(channel_id), set, version) else { continue };
                let large_url = distinct_large(&art.x2, &art.x4);
                let description = distinct_description(&art.title, Some(&art.description));
                let click_url = non_empty_opt(art.click_url.as_deref());
                let badge = ViewBadge {
                    url: art.x2,
                    title: art.title,
                    provider: "twitch".to_string(),
                    role: role_rank(set).is_some(),
                    source: PLATFORM_TIER.to_string(),
                    rank: 0,
                    id: Some(format!("{set}/{version}")),
                    large_url,
                    description,
                    click_url,
                };
                if let Some(rank) = role_rank(set) {
                    if role.as_ref().is_none_or(|(best, _)| rank < *best) {
                        role = Some((rank, badge.clone()));
                    }
                }
                badges.push(badge);
            }
        }
        let sender_id = pin.get("sender_id").and_then(Value::as_str).unwrap_or_default().to_string();
        let worn = crate::services::seventv_cosmetics_resolver::cosmetics_id("twitch", &sender_id)
            .and_then(|id| crate::services::seventv_cosmetics_resolver::peek_worn(&id))
            .map(|user| worn_definitions_view(&user));
        let shown = |provider: &str| {
            prefs.show_third_party_badges && !prefs.hidden_badge_providers.iter().any(|p| p == provider)
        };
        if shown("7tv") {
            if let Some(badge) = worn.as_ref().and_then(|w| w.badge.clone()) {
                badges.push(badge);
            }
        }
        badges.extend(third_party_badges(&sender_id, prefs));
        if shown("streamnook") && !sender_id.is_empty() && crate::services::cosmetics_registry::is_member(&sender_id) {
            if let Some(badge) = member_badge(&sender_id) {
                badges.push(badge);
            }
        }
        rank_badges(&mut badges, &prefs.badge_rank);
        let paint = worn.and_then(|w| w.paint);
        if let Some(obj) = pin.as_object_mut() {
            obj.insert(
                "sender_view".to_string(),
                serde_json::json!({
                    "name_color": name_color,
                    "badges": badges,
                    "role_badge": role.map(|(_, b)| b),
                    "paint": paint,
                }),
            );
        }
    }
}

/// A whisper sender as the pinned-sender look draws them (the iPhone's
/// `PinnedSender`): the readable name color, Twitch's display badges as the
/// whisper thread lists them (resolved art, no channel), then their worn 7TV
/// badge, their chat clients' badges and their StreamNook badge in the one
/// surface order, the one role badge, and their 7TV paint. Reads only what is
/// already known; `warm_whisper_sender` starts the lookup.
pub fn whisper_sender_view(
    user_id: &str,
    color: Option<&str>,
    twitch: &[crate::services::whisper_store::TwitchBadge],
) -> Value {
    whisper_sender_view_with(&prefs(), user_id, color, twitch)
}

/// `whisper_sender_view` with the preferences given (tests pass their own order).
fn whisper_sender_view_with(
    prefs: &Prefs,
    user_id: &str,
    color: Option<&str>,
    twitch: &[crate::services::whisper_store::TwitchBadge],
) -> Value {
    let name_color = shown_color(color, prefs);
    let mut badges = Vec::new();
    let mut role: Option<(u8, ViewBadge)> = None;
    if prefs.show_badges {
        for b in twitch {
            if b.image_url.is_empty() {
                continue;
            }
            let rank = role_rank(&b.set_id);
            let badge = ViewBadge {
                url: b.image_url.clone(),
                title: b.title.clone(),
                provider: "twitch".to_string(),
                role: rank.is_some(),
                source: PLATFORM_TIER.to_string(),
                rank: 0,
                id: non_empty_opt(Some(&b.set_id)),
                large_url: None,
                description: None,
                click_url: None,
            };
            if let Some(rank) = rank {
                if role.as_ref().is_none_or(|(best, _)| rank < *best) {
                    role = Some((rank, badge.clone()));
                }
            }
            badges.push(badge);
        }
    }
    let worn = crate::services::seventv_cosmetics_resolver::cosmetics_id("twitch", user_id)
        .and_then(|id| crate::services::seventv_cosmetics_resolver::peek_worn(&id))
        .map(|user| worn_definitions_view(&user));
    let shown = |provider: &str| {
        prefs.show_third_party_badges && !prefs.hidden_badge_providers.iter().any(|p| p == provider)
    };
    if shown("7tv") {
        if let Some(badge) = worn.as_ref().and_then(|w| w.badge.clone()) {
            badges.push(badge);
        }
    }
    badges.extend(third_party_badges(user_id, prefs));
    if shown("streamnook") && !user_id.is_empty() && crate::services::cosmetics_registry::is_member(user_id) {
        if let Some(badge) = member_badge(user_id) {
            badges.push(badge);
        }
    }
    rank_badges(&mut badges, &prefs.badge_rank);
    serde_json::json!({
        "name_color": name_color,
        "badges": badges,
        "role_badge": role.map(|(_, b)| b),
        "paint": worn.and_then(|w| w.paint),
    })
}

/// An open whisper conversation's sender: look their 7TV cosmetics up once
/// (one lookup in flight per sender), so the next read of the conversation or
/// the inbox draws their paint and badge.
pub fn warm_whisper_sender(user_id: &str) {
    let Some(id) = crate::services::seventv_cosmetics_resolver::cosmetics_id("twitch", user_id) else {
        return;
    };
    if crate::services::seventv_cosmetics_resolver::peek_worn(&id).is_some() {
        return;
    }
    if tokio::runtime::Handle::try_current().is_ok() && begin_lookup(&id) {
        tokio::spawn(async move {
            let _ = crate::services::seventv_cosmetics_resolver::resolve_worn(id.clone()).await;
            end_lookup(&id);
        });
    }
}

// ---- The body ----------------------------------------------------------------

const MOD_HIDDEN: u32 = 1;
const MOD_PREFIX: u32 = 1 << 18;

/// A link's label: no scheme or `www.`, the host always whole, a long path cut
/// with an ellipsis past 40 characters. Same as `prettyUrlLabel` on the page.
pub fn link_label(raw: &str) -> String {
    const MAX: usize = 40;
    let with_scheme = if raw.starts_with("http") { raw.to_string() } else { format!("https://{raw}") };
    let Ok(url) = url::Url::parse(&with_scheme) else {
        return if raw.chars().count() > MAX { format!("{}…", raw.chars().take(MAX - 1).collect::<String>()) } else { raw.to_string() };
    };
    let host = url.host_str().unwrap_or_default();
    let host = host.strip_prefix("www.").unwrap_or(host).to_string();
    let path = if url.path() == "/" { "" } else { url.path() };
    let rest = format!(
        "{path}{}{}",
        url.query().map(|q| format!("?{q}")).unwrap_or_default(),
        url.fragment().map(|f| format!("#{f}")).unwrap_or_default()
    );
    let full = format!("{host}{rest}");
    if !rest.is_empty() && full.chars().count() > MAX {
        let room = MAX.saturating_sub(host.chars().count() + 1);
        return format!("{host}{}…", rest.chars().take(room).collect::<String>());
    }
    let trimmed = full.strip_suffix('/').unwrap_or(&full).to_string();
    if trimmed.is_empty() { host } else { trimmed }
}

#[derive(Clone, Debug)]
struct EmoteItem {
    view: ViewEmote,
    zero_width: bool,
    flags: Option<u32>,
}

#[derive(Clone, Debug)]
enum Item {
    Text(String),
    Mention { text: String, login: String },
    Link { label: String, url: String },
    Emoji { text: String, url: String },
    Emote(EmoteItem),
    Cheer { text: String, bits: u32, color: String, url: String },
    Gif { text: String, url: String },
}

impl Item {
    fn is_spacer(&self) -> bool {
        matches!(self, Item::Text(t) if t.trim().is_empty())
    }
    fn is_single_space(&self) -> bool {
        matches!(self, Item::Text(t) if t == " ")
    }
    fn is_prefix_mod(&self) -> bool {
        matches!(self, Item::Emote(e) if e.flags.unwrap_or(0) & MOD_PREFIX != 0)
    }
    fn is_target(&self) -> bool {
        match self {
            Item::Emote(e) => e.flags.is_none() && !e.zero_width,
            Item::Emoji { .. } => true,
            _ => false,
        }
    }
    fn is_emote_or_emoji(&self) -> bool {
        matches!(self, Item::Emote(_) | Item::Emoji { .. })
    }
}

/// One drawn unit: a single item, or a target with what attaches to it.
enum Unit {
    One(Item),
    Group(Vec<Item>),
}

/// Groups overlays and modifiers onto their target, as the page does:
/// zero-width emotes and FFZ modifiers attach backward across any run of
/// spaces; BetterTTV prefix modifiers attach forward across exactly one space.
fn group(items: Vec<Item>, prefs: &Prefs) -> Vec<Unit> {
    let mut grouped: Vec<Unit> = Vec::new();
    let mut pending: Vec<Item> = Vec::new();
    fn flush(grouped: &mut Vec<Unit>, pending: &mut Vec<Item>) {
        for p in pending.drain(..) {
            grouped.push(Unit::One(p));
        }
    }
    for item in items {
        if item.is_prefix_mod() {
            if !prefs.bttv_modifiers {
                flush(&mut grouped, &mut pending);
                grouped.push(Unit::One(item));
            } else {
                pending.push(item);
            }
            continue;
        }
        if let Some(last) = pending.last() {
            if item.is_single_space() && !last.is_spacer() {
                pending.push(item);
                continue;
            }
            if item.is_target() && last.is_single_space() {
                let mods: Vec<Item> = pending.drain(..).filter(Item::is_prefix_mod).collect();
                let mut members = vec![item];
                members.extend(mods);
                grouped.push(Unit::Group(members));
                continue;
            }
            flush(&mut grouped, &mut pending);
        }
        let zero_width = matches!(&item, Item::Emote(e) if e.zero_width);
        if !zero_width {
            grouped.push(Unit::One(item));
            continue;
        }
        let n = grouped.len();
        match grouped.last_mut() {
            None => grouped.push(Unit::Group(vec![item])),
            Some(Unit::Group(members)) => members.push(item),
            Some(Unit::One(last)) if last.is_spacer() => {
                if n > 1 {
                    match &mut grouped[n - 2] {
                        Unit::Group(members) => {
                            members.push(item);
                            grouped.pop();
                        }
                        Unit::One(before) if before.is_emote_or_emoji() => {
                            let base = before.clone();
                            grouped[n - 2] = Unit::Group(vec![base, item]);
                            grouped.pop();
                        }
                        _ => grouped.push(Unit::Group(vec![item])),
                    }
                } else {
                    grouped.push(Unit::Group(vec![item]));
                }
            }
            Some(Unit::One(last)) if last.is_emote_or_emoji() => {
                let base = last.clone();
                grouped[n - 1] = Unit::Group(vec![base, item]);
            }
            Some(Unit::One(_)) => grouped.push(Unit::Group(vec![item])),
        }
    }
    flush(&mut grouped, &mut pending);
    grouped
}

fn push_text(out: &mut Vec<ViewSpan>, text: &str) {
    if text.is_empty() {
        return;
    }
    if let Some(ViewSpan::Text { text: prev }) = out.last_mut() {
        prev.push_str(text);
        return;
    }
    out.push(ViewSpan::Text { text: text.to_string() });
}

fn single(item: Item, out: &mut Vec<ViewSpan>) {
    match item {
        Item::Text(t) => push_text(out, &t),
        Item::Mention { text, login } => {
            let color = seen_color(&login);
            out.push(ViewSpan::Mention { text, login: login.to_lowercase(), color });
        }
        Item::Link { label, url } => out.push(ViewSpan::Link { label, url }),
        Item::Emoji { text, url } => out.push(ViewSpan::Emoji { text, url }),
        Item::Emote(e) => out.push(ViewSpan::Emote {
            emote: e.view,
            overlays: Vec::new(),
            effects: 0,
            modifier_codes: Vec::new(),
        }),
        Item::Cheer { text, bits, color, url } => out.push(ViewSpan::Cheer { text, bits, color, url }),
        Item::Gif { text, url } => out.push(ViewSpan::Gif { text, url }),
    }
}

fn emit(units: Vec<Unit>, prefs: &Prefs) -> Vec<ViewSpan> {
    let mut out = Vec::new();
    for unit in units {
        match unit {
            Unit::One(item) => single(item, &mut out),
            Unit::Group(members) => {
                let mut members = members.into_iter();
                let Some(base) = members.next() else { continue };
                let contributes = |flags: u32| flags & MOD_PREFIX != 0 || prefs.ffz_effects;
                let mut effects = 0u32;
                let mut overlays = Vec::new();
                let mut modifier_codes = Vec::new();
                for member in members {
                    let Item::Emote(e) = member else { continue };
                    let flags = e.flags.unwrap_or(0);
                    let lends = e.flags.is_some() && contributes(flags);
                    if lends {
                        effects |= flags;
                    }
                    let mut view = e.view;
                    view.hidden = lends && flags & MOD_HIDDEN != 0;
                    if view.hidden {
                        modifier_codes.push(view.code);
                    } else {
                        overlays.push(view);
                    }
                }
                effects &= !(MOD_HIDDEN | MOD_PREFIX);
                match base {
                    Item::Emote(e) => out.push(ViewSpan::Emote {
                        emote: e.view,
                        overlays,
                        effects,
                        modifier_codes,
                    }),
                    Item::Emoji { text, url } => {
                        // An emoji base draws as an emote cell so overlays can stack on it.
                        out.push(ViewSpan::Emote {
                            emote: ViewEmote { code: text, url, width: Some(20), height: Some(20), ..Default::default() },
                            overlays,
                            effects,
                            modifier_codes,
                        })
                    }
                    other => {
                        single(other, &mut out);
                        for o in overlays {
                            out.push(ViewSpan::Emote {
                                emote: o,
                                overlays: Vec::new(),
                                effects: 0,
                                modifier_codes: Vec::new(),
                            });
                        }
                    }
                }
            }
        }
    }
    out
}

/// Which emote service an image comes from, by its URL and id: the rule `emoteRef` in
/// `src/utils/emoteClick.ts` uses, tested on the same cases (`src/utils/emoteRefCases.json`).
/// BetterTTV ids are 24 hex like 7TV's legacy ones, so the other CDNs are ruled out first.
pub(crate) fn emote_source(url: &str, id: Option<&str>) -> Option<&'static str> {
    if let Some(id) = id.filter(|i| !i.is_empty()) {
        let seventv = url.contains("7tv")
            || ((id.len() == 24 || id.len() == 26)
                && !url.contains("jtvnw.net")
                && !url.contains("frankerfacez")
                && !url.contains("betterttv"));
        if seventv {
            return Some("7tv");
        }
    }
    if url.contains("jtvnw.net") {
        Some("twitch")
    } else if url.contains("betterttv") {
        Some("bttv")
    } else if url.contains("frankerfacez") {
        Some("ffz")
    } else if url.contains("files.kick.com") {
        Some("kick")
    } else {
        None
    }
}

/// The id and the `emote_credit` service a native shell's emote tap asks about, both or neither:
/// only an emote the core can credit, with an id of its service's shape.
fn emote_credit_ref(url: &str, id: Option<&str>) -> (Option<String>, Option<String>) {
    let Some(id) = id.filter(|i| !i.is_empty()) else {
        return (None, None);
    };
    match emote_source(url, Some(id)).and_then(crate::services::emote_credit::CreditProvider::parse) {
        Some(p) if p.valid_id(id) => (Some(id.to_string()), Some(p.wire().to_string())),
        _ => (None, None),
    }
}

/// The grouped body of a row from its segments. `channel` names the room
/// whose emote table gives third-party emote sizes.
pub fn spans(segments: &[MessageSegment], channel: &str, shorten_links: bool) -> Vec<ViewSpan> {
    let prefs = prefs();
    spans_with(segments, channel, Prefs { shorten_links, ..prefs })
}

fn spans_with(segments: &[MessageSegment], channel: &str, prefs: Prefs) -> Vec<ViewSpan> {
    let mut items = Vec::with_capacity(segments.len());
    for seg in segments {
        match seg {
            MessageSegment::Text { content } => {
                if content.trim().is_empty() {
                    items.push(Item::Text(content.clone()));
                } else {
                    for piece in crate::services::text_spans::split_text(content) {
                        items.push(match piece {
                            crate::services::text_spans::Piece::Text(t) => Item::Text(t),
                            crate::services::text_spans::Piece::Mention { text, login } => Item::Mention { text, login },
                        });
                    }
                }
            }
            MessageSegment::Mention { content, login } => {
                items.push(Item::Mention { text: content.clone(), login: login.clone() })
            }
            MessageSegment::Emote { content, emote_id, emote_url, is_zero_width, modifier_flags, is_personal, is_unlisted, .. } => {
                let (width, height) = crate::services::irc_service::emote_size_hint(channel, content, emote_url)
                    .map_or((None, None), |(w, h)| (Some(w), Some(h)));
                let (id, credit) = emote_credit_ref(emote_url, emote_id.as_deref());
                items.push(Item::Emote(EmoteItem {
                    view: ViewEmote {
                        code: content.clone(),
                        url: emote_url.clone(),
                        width,
                        height,
                        personal: is_personal.unwrap_or(false),
                        hidden: false,
                        unlisted: *is_unlisted,
                        id,
                        credit,
                    },
                    zero_width: is_zero_width.unwrap_or(false),
                    flags: *modifier_flags,
                }));
            }
            MessageSegment::Emoji { content, emoji_url } => items.push(Item::Emoji { text: content.clone(), url: emoji_url.clone() }),
            MessageSegment::Link { content, url, .. } => items.push(Item::Link {
                label: if prefs.shorten_links { link_label(content) } else { content.clone() },
                url: url.clone(),
            }),
            MessageSegment::Cheermote { content, bits, color, cheermote_url, .. } => items.push(Item::Cheer {
                text: content.clone(),
                bits: *bits,
                color: color.clone(),
                url: cheermote_url.clone(),
            }),
            MessageSegment::Gif { content, gif_url, .. } => items.push(Item::Gif { text: content.clone(), url: gif_url.clone() }),
        }
    }
    emit(group(items, &prefs), &prefs)
}

// ---- The stamp ---------------------------------------------------------------

/// Kick's own art for its role badges (moderator, VIP, OG and the rest), which
/// Kick draws inline on its site and never serves as images. Rasterized from
/// the same SVGs the webview shells bundle (`src/assets/kick-badges`), as PNG
/// data URIs a native shell decodes without a fetch. A channel's custom
/// subscriber art rides the row's own image URL and wins over these.
pub(crate) fn kick_badge_art(name: &str) -> Option<String> {
    use base64::Engine;
    static ART: std::sync::OnceLock<std::collections::HashMap<&'static str, String>> = std::sync::OnceLock::new();
    let art = ART.get_or_init(|| {
        let png: [(&str, &[u8]); 7] = [
            ("moderator", include_bytes!("../../assets/kick-badges/moderator.png")),
            ("vip", include_bytes!("../../assets/kick-badges/vip.png")),
            ("og", include_bytes!("../../assets/kick-badges/og.png")),
            ("founder", include_bytes!("../../assets/kick-badges/founder.png")),
            ("verified", include_bytes!("../../assets/kick-badges/verified.png")),
            ("sub_gifter", include_bytes!("../../assets/kick-badges/sub_gifter.png")),
            ("subscriber", include_bytes!("../../assets/kick-badges/subscriber.png")),
        ];
        png.into_iter()
            .map(|(name, bytes)| {
                (name, format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
            })
            .collect()
    });
    art.get(name).cloned()
}

/// YouTube's own art for its role badges, which its chat API sends as an icon
/// type with no image. The moderator shield and the verified check are the
/// glyphs and colors the stream overlay draws (`OverlayChat.tsx`
/// `YT_ROLE_BADGES`), rasterized to PNG for the native shells. The owner has no
/// badge on YouTube (the name sits in a gold pill instead, `owner_name`), and a
/// member's badge carries its own tier art in the row.
pub(crate) fn youtube_badge_art(name: &str) -> Option<String> {
    use base64::Engine;
    static ART: std::sync::OnceLock<std::collections::HashMap<&'static str, String>> = std::sync::OnceLock::new();
    let art = ART.get_or_init(|| {
        let png: [(&str, &[u8]); 2] = [
            ("moderator", include_bytes!("../../assets/youtube-badges/moderator.png")),
            ("verified", include_bytes!("../../assets/youtube-badges/verified.png")),
        ];
        png.into_iter()
            .map(|(name, bytes)| {
                (name, format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
            })
            .collect()
    });
    art.get(name).cloned()
}

/// A Kick role badge's name in words, when the row carries no title.
fn kick_badge_title(name: &str) -> String {
    match name {
        "vip" => t("rs-chat-row-view-badge-vip"),
        "og" => t("rs-chat-row-view-badge-og"),
        "sub_gifter" => t("rs-chat-row-view-badge-sub-gifter"),
        "moderator" => t("rs-chat-row-view-badge-moderator"),
        other => {
            let mut chars = other.chars();
            chars.next().map(|c| c.to_uppercase().chain(chars).collect()).unwrap_or_default()
        }
    }
}

fn badges(msg: &ChatMessage, prefs: &Prefs, worn: Option<&WornView>) -> Vec<ViewBadge> {
    let mut out = Vec::new();
    let twitch = msg.provider.is_empty() || msg.provider == "twitch";
    let room = msg
        .metadata
        .source_room_id
        .as_deref()
        .or_else(|| msg.tags.get("source-room-id").map(String::as_str))
        .or_else(|| msg.tags.get("room-id").map(String::as_str));
    for badge in &msg.badges {
        let carried = badge.image_url_2x.as_ref().or(badge.image_url_4x.as_ref()).or(badge.image_url_1x.as_ref());
        if let Some(url) = carried.filter(|u| !u.is_empty()) {
            let provider = if twitch { "twitch".to_string() } else { msg.provider.clone() };
            let badge_id = if badge.version.is_empty() { badge.name.clone() } else { format!("{}/{}", badge.name, badge.version) };
            let fallback_art = twitch.then(|| twitch_badge_sizes(room, &badge.name, &badge.version)).flatten();
            let title = badge
                .title
                .clone()
                .filter(|t| !t.is_empty())
                .or_else(|| fallback_art.as_ref().map(|a| a.title.clone()))
                .unwrap_or_default();
            let id = non_empty_opt(Some(&badge_id));
            let large_url = badge
                .image_url_4x
                .as_deref()
                .and_then(|u| distinct_large(url, u))
                .or_else(|| fallback_art.as_ref().and_then(|a| distinct_large(url, &a.x4)));
            let description = distinct_description(&title, badge.description.as_deref())
                .or_else(|| fallback_art.as_ref().and_then(|a| distinct_description(&title, Some(&a.description))));
            let click_url = fallback_art.as_ref().and_then(|a| non_empty_opt(a.click_url.as_deref()));
            out.push(ViewBadge {
                url: url.clone(),
                title,
                role: crate::services::badge_fold::fold_kind(&provider, &badge.name)
                    == crate::services::badge_fold::FoldKind::Role,
                provider,
                source: PLATFORM_TIER.to_string(),
                rank: 0,
                id,
                large_url,
                description,
                click_url,
            });
        } else if twitch {
            if let Some(art) = twitch_badge_sizes(room, &badge.name, &badge.version) {
                let large_url = distinct_large(&art.x2, &art.x4);
                let description = distinct_description(&art.title, Some(&art.description));
                let click_url = non_empty_opt(art.click_url.as_deref());
                out.push(ViewBadge {
                    url: art.x2,
                    title: art.title,
                    role: crate::services::badge_fold::fold_kind("twitch", &badge.name)
                        == crate::services::badge_fold::FoldKind::Role,
                    provider: "twitch".to_string(),
                    source: PLATFORM_TIER.to_string(),
                    rank: 0,
                    id: Some(format!("{}/{}", badge.name, badge.version)),
                    large_url,
                    description,
                    click_url,
                });
            }
        } else if msg.provider == "kick" {
            if let Some(url) = kick_badge_art(&badge.name) {
                let title = badge.title.clone().unwrap_or_else(|| kick_badge_title(&badge.name));
                let description = distinct_description(&title, badge.description.as_deref());
                out.push(ViewBadge {
                    url,
                    title,
                    role: crate::services::badge_fold::fold_kind("kick", &badge.name)
                        == crate::services::badge_fold::FoldKind::Role,
                    provider: "kick".to_string(),
                    source: PLATFORM_TIER.to_string(),
                    rank: 0,
                    id: non_empty_opt(Some(&badge.name)),
                    large_url: None,
                    description,
                    click_url: None,
                });
            }
        } else if msg.provider == "youtube" {
            if let Some(url) = youtube_badge_art(&badge.name) {
                let title = badge.title.clone().unwrap_or_else(|| kick_badge_title(&badge.name));
                let description = distinct_description(&title, badge.description.as_deref());
                out.push(ViewBadge {
                    url,
                    title,
                    role: crate::services::badge_fold::fold_kind("youtube", &badge.name)
                        == crate::services::badge_fold::FoldKind::Role,
                    provider: "youtube".to_string(),
                    source: PLATFORM_TIER.to_string(),
                    rank: 0,
                    id: non_empty_opt(Some(&badge.name)),
                    large_url: None,
                    description,
                    click_url: None,
                });
            }
        }
    }
    let seventv_shown = prefs.show_third_party_badges && !prefs.hidden_badge_providers.iter().any(|p| p == "7tv");
    if seventv_shown {
        if let Some(badge) = worn.and_then(|w| w.badge.clone()) {
            out.push(badge);
        }
    }
    // Third-party badges (FFZ, BTTV, Chatterino, Homies and the rest) after 7TV,
    // in the providers' one shared order, as the desktop row draws them.
    if twitch {
        out.extend(third_party_badges(&msg.user_id, prefs));
    }
    // A StreamNook member's own badge (the order below places it). On Kick
    // or YouTube the member is the one who claimed that account, never whoever
    // holds the same number on Twitch.
    if prefs.show_third_party_badges && !prefs.hidden_badge_providers.iter().any(|p| p == "streamnook") {
        if let Some(badge) =
            member_of(msg).filter(|member| !own_badge_hidden_with(prefs, member)).and_then(|member| member_badge(&member))
        {
            out.push(badge);
        }
    }
    // The viewer's badge order decides, so this row and the You card never disagree.
    rank_badges(&mut out, &prefs.badge_rank);
    out
}

/// The StreamNook member who wrote a row: the Twitch author when they are a
/// member, or the member who claimed the Kick or YouTube account, once the
/// alias cache knows it (a lookup starts otherwise, and its answer repaints the
/// chatter's rows as `ROW_MEMBER` keyed `provider:id`).
fn member_of(msg: &ChatMessage) -> Option<String> {
    use crate::services::cosmetics_registry;
    if msg.user_id.is_empty() {
        return None;
    }
    let twitch = msg.provider.is_empty() || msg.provider == "twitch";
    if twitch {
        return cosmetics_registry::is_member(&msg.user_id).then(|| msg.user_id.clone());
    }
    let key = alias_key(&msg.provider, &msg.user_id)?;
    match crate::services::member_alias::peek(&key) {
        Some(found) => found,
        None => {
            queue_alias(key);
            None
        }
    }
}

/// The alias key a Kick or YouTube chatter is resolved by (`kick:<id>`).
fn alias_key(provider: &str, user_id: &str) -> Option<String> {
    matches!(provider, "kick" | "youtube").then(|| format!("{provider}:{user_id}"))
}

static ALIAS_QUEUE: Mutex<Option<HashSet<String>>> = Mutex::new(None);

/// Batches the chatters seen in the last moment into one alias request, then
/// repaints those that turned out to be members.
fn queue_alias(key: String) {
    if tokio::runtime::Handle::try_current().is_err() {
        return;
    }
    let first = {
        let Ok(mut queue) = ALIAS_QUEUE.lock() else { return };
        let set = queue.get_or_insert_with(HashSet::new);
        let first = set.is_empty();
        set.insert(key);
        first
    };
    if !first {
        return;
    }
    tokio::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(750)).await;
        let keys: Vec<String> = ALIAS_QUEUE
            .lock()
            .ok()
            .and_then(|mut q| q.take())
            .map(|set| set.into_iter().collect())
            .unwrap_or_default();
        if keys.is_empty() {
            return;
        }
        let outcome = crate::services::member_alias::resolve(keys).await;
        for (key, member) in outcome.resolved {
            let theme = crate::services::member_theme::resolve(&member)
                .await
                .unwrap_or_else(|| crate::services::member_theme::resolve_theme(&member, None, false, false));
            let frame = alias_frame(&key, &member, &theme);
            crate::services::providers::publish_frame(frame).await;
        }
    });
}

/// `ROW_MEMBER` for one Kick or YouTube chatter, keyed by their alias key, so
/// only that platform's rows of that account repaint.
fn alias_frame(key: &str, member: &str, theme: &crate::services::member_theme::MemberTheme) -> String {
    let prefs = prefs();
    let mut badge = member_badge(member).filter(|_| {
        prefs.show_third_party_badges
            && !prefs.hidden_badge_providers.iter().any(|p| p == "streamnook")
            && !own_badge_hidden_with(&prefs, member)
    });
    if let Some(badge) = badge.as_mut() {
        stamp_rank(badge, &prefs.badge_rank);
    }
    serde_json::json!({
        "type": "ROW_MEMBER",
        "user_id": key,
        "atmosphere": theme.chat_atmosphere().filter(|_| prefs.atmospheres),
        "cologne": theme.chat_cologne().filter(|_| prefs.atmospheres),
        "badge": badge,
    })
    .to_string()
}

/// Ranks each badge by the viewer's order (`badge_order`) and sorts the row by
/// it, stably, so one tier's badges keep their own order (Twitch's inside the
/// platform block). Rows, pins and whispers all go through this, so they never
/// disagree; the ranks also ride the view for a shell that inserts a late badge.
fn rank_badges(badges: &mut [ViewBadge], rank: &BadgeRank) {
    for badge in badges.iter_mut() {
        badge.rank = rank.rank(&badge.source);
    }
    badges.sort_by_key(|b| b.rank);
}

/// A lone badge a frame carries (`ROW_COSMETICS`, `ROW_MEMBER`), ranked by the
/// viewer's order so a shell puts it in its place.
fn stamp_rank(badge: &mut ViewBadge, rank: &BadgeRank) {
    badge.rank = rank.rank(&badge.source);
}

/// `ROW_BADGE_ORDER` (see `RowView::badges`): posted to every room when the
/// viewer's badge order changes, so a native shell re-sorts the rows it holds.
pub fn badge_order_frame(rank: &BadgeRank) -> String {
    rank.frame()
}

/// Whether a third-party badge `(provider, id)` is permitted by a member's
/// curated PC/Supabase `IdentityLoadout` (SN-905). Uncustomized loadouts allow
/// all badges; customized loadouts allow only keys matching `"provider:id"`.
fn badge_allowed_by_loadout(
    provider: &str,
    badge_id: &str,
    loadout: &crate::commands::identity::IdentityLoadout,
) -> bool {
    if !loadout.customized {
        return true;
    }
    let want = format!("{provider}:{badge_id}");
    loadout.badges.iter().any(|k| k.eq_ignore_ascii_case(&want))
}

/// The chat clients' badges a Twitch user wears (FFZ, BTTV, Chatterino and the
/// rest), as row art, minus the services the viewer turned off and filtered by
/// a StreamNook member's curated PC loadout when set (SN-905). Each is keyed
/// by its tier (`badge_order::tier_id`), so a Homies custom badge shows, hides
/// and sorts apart from the Homies role badges, as on desktop.
fn third_party_badges(twitch_id: &str, prefs: &Prefs) -> Vec<ViewBadge> {
    if !prefs.show_third_party_badges || twitch_id.is_empty() {
        return Vec::new();
    }
    let loadout = if crate::services::cosmetics_registry::is_member(twitch_id) {
        match crate::commands::identity::peek_loadout_fresh(twitch_id) {
            Some((cached, true)) => Some(cached),
            Some((cached, false)) => {
                crate::commands::identity::warm_loadout_for_chat(twitch_id);
                Some(cached)
            }
            None => {
                // Withhold uncurated third-party badges on cold cache while a live
                // runtime fetch is in flight so hidden PC badges never flash; once
                // resolved, `flush_loadout_rows` patches their rows via `HISTORY_SEGMENTS` (SN-905).
                if crate::commands::identity::warm_loadout_for_chat(twitch_id) {
                    return Vec::new();
                }
                None
            }
        }
    } else {
        None
    };
    third_party_badges_with_loadout(twitch_id, prefs, loadout.as_ref())
}

fn third_party_badges_with_loadout(
    twitch_id: &str,
    prefs: &Prefs,
    loadout: Option<&crate::commands::identity::IdentityLoadout>,
) -> Vec<ViewBadge> {
    let mut out = Vec::new();
    for badge in crate::commands::badge_service::third_party_worn_now(twitch_id) {
        let provider = badge.provider.as_key();
        let info = badge.badge_info;
        if let Some(l) = loadout {
            if !badge_allowed_by_loadout(provider, &info.id, l) {
                continue;
            }
        }
        let tier = crate::services::badge_order::tier_id(provider, &info.set_id);
        if prefs.hidden_badge_providers.iter().any(|p| *p == tier) {
            continue;
        }
        let url = [&info.image_2x, &info.image_4x, &info.image_1x]
            .into_iter()
            .find(|u| !u.is_empty())
            .cloned();
        if let Some(url) = url {
            let id = non_empty_opt(Some(&info.id));
            let large_url = distinct_large(&url, &info.image_4x);
            let description = distinct_description(&info.title, Some(&info.description));
            let click_url = non_empty_opt(info.click_url.as_deref());
            out.push(ViewBadge {
                url,
                title: info.title,
                provider: provider.to_string(),
                source: tier,
                id,
                large_url,
                description,
                click_url,
                ..Default::default()
            });
        }
    }
    out
}

/// Bounded queue of cold-cache StreamNook member rows stamped while their PC
/// identity loadout fetch was in flight (SN-905). Once the loadout resolves,
/// `flush_loadout_rows` re-stamps them and patches via `HISTORY_SEGMENTS`.
const MAX_PENDING_LOADOUT_ROWS: usize = 64;
static PENDING_LOADOUT_ROWS: Mutex<VecDeque<(String, String, ChatMessage)>> = Mutex::new(VecDeque::new());

fn record_pending_loadout_row(channel: &str, msg: &ChatMessage) {
    if !enabled() || msg.id.is_empty() || msg.user_id.is_empty() {
        return;
    }
    let twitch = msg.provider.is_empty() || msg.provider == "twitch";
    if !twitch
        || !crate::services::cosmetics_registry::is_member(&msg.user_id)
        || crate::commands::identity::peek_loadout_fresh(&msg.user_id).is_some()
        || tokio::runtime::Handle::try_current().is_err()
    {
        return;
    }
    if let Ok(mut pending) = PENDING_LOADOUT_ROWS.lock() {
        if pending.len() >= MAX_PENDING_LOADOUT_ROWS {
            pending.pop_front();
        }
        pending.push_back((msg.user_id.clone(), channel.to_string(), msg.clone()));
    }
}

/// Re-stamps cold-cache rows for `member_id` now that their PC identity loadout
/// is cached, and patches them on every open room using the existing
/// `HISTORY_SEGMENTS` wire frame (matching `late_third_party::flush`) (SN-905).
pub async fn flush_loadout_rows(member_id: &str) {
    if !enabled() || member_id.is_empty() {
        return;
    }
    let matched: Vec<(String, ChatMessage)> = match PENDING_LOADOUT_ROWS.lock() {
        Ok(mut pending) => {
            let mut kept = VecDeque::with_capacity(pending.len());
            let mut out = Vec::new();
            while let Some((uid, channel, msg)) = pending.pop_front() {
                if uid == member_id {
                    out.push((channel, msg));
                } else {
                    kept.push_back((uid, channel, msg));
                }
            }
            *pending = kept;
            out
        }
        Err(_) => return,
    };
    if matched.is_empty() {
        return;
    }
    let mut by_channel: HashMap<String, Vec<Value>> = HashMap::new();
    for (channel, mut msg) in matched {
        stamp_view(&mut msg);
        let mut row = serde_json::json!({
            "id": msg.id,
            "segments": msg.segments,
            "parent_segments": msg.metadata.reply_info.as_ref().and_then(|r| r.parent_segments.as_ref()),
        });
        if let Some(view) = &msg.metadata.view {
            row["view"] = serde_json::json!(view);
        }
        by_channel.entry(channel).or_default().push(row);
    }
    for (channel, rows) in by_channel {
        let frame = serde_json::json!({
            "type": "HISTORY_SEGMENTS",
            "channel": channel,
            "rows": rows,
        });
        crate::services::irc_service::post_channel_frame(&channel, frame.to_string()).await;
    }
}

/// A member's StreamNook badge as row art, at the chat-size cut.
fn member_badge(member_id: &str) -> Option<ViewBadge> {
    let badge = crate::services::cosmetics_registry::member_badge(member_id, true)?;
    let large_url = badge.image_url.strip_suffix("@chat").map(String::from);
    Some(ViewBadge {
        url: badge.image_url,
        title: badge.label,
        provider: "streamnook".to_string(),
        source: "streamnook".to_string(),
        id: badge.slug,
        large_url,
        description: None,
        click_url: None,
        ..Default::default()
    })
}

/// The theme a Twitch row's author wears, when known; for a member whose theme
/// is not known yet a read starts, and its answer is posted as `ROW_MEMBER`.
fn known_member_theme(msg: &ChatMessage) -> Option<crate::services::member_theme::MemberTheme> {
    use crate::services::{cosmetics_registry, member_theme};
    let twitch = msg.provider.is_empty() || msg.provider == "twitch";
    if twitch && (msg.user_id.is_empty() || !cosmetics_registry::is_member(&msg.user_id)) {
        return None;
    }
    let member_id = if twitch { msg.user_id.clone() } else { member_of(msg)? };
    if let Some(theme) = member_theme::peek(&member_id) {
        return Some(theme);
    }
    if tokio::runtime::Handle::try_current().is_ok() {
        let member = member_id;
        tokio::spawn(async move {
            // The answer reaches rows through the theme's own change frame.
            let _ = member_theme::resolve(&member).await;
        });
    }
    None
}

/// The frame that repaints every row of one member, in every room, after their
/// theme or badge changed. Only native shells read it.
pub fn member_frame(theme: &crate::services::member_theme::MemberTheme) -> String {
    let prefs = prefs();
    let mut badge = member_badge(&theme.member_id).filter(|_| {
        prefs.show_third_party_badges
            && !prefs.hidden_badge_providers.iter().any(|p| p == "streamnook")
            && !own_badge_hidden_with(&prefs, &theme.member_id)
    });
    if let Some(badge) = badge.as_mut() {
        stamp_rank(badge, &prefs.badge_rank);
    }
    serde_json::json!({
        "type": "ROW_MEMBER",
        "user_id": theme.member_id,
        "atmosphere": theme.chat_atmosphere().filter(|_| prefs.atmospheres),
        "cologne": theme.chat_cologne().filter(|_| prefs.atmospheres),
        "badge": badge,
    })
    .to_string()
}

/// Posts `member_frame` to every room while a native shell draws rows.
pub fn post_member_frame(theme: &crate::services::member_theme::MemberTheme) {
    if !enabled() || tokio::runtime::Handle::try_current().is_err() {
        return;
    }
    let frame = member_frame(theme);
    tokio::spawn(async move {
        crate::services::irc_service::post_frame_to_all(frame).await;
    });
}

/// Balances the row's bidi controls (`bidi_text`) for every renderer, then
/// stamps `metadata.view` on it while a native shell asked for it.
pub fn stamp(msg: &mut ChatMessage) {
    // Every renderer, web ones included: a bidi control a chatter leaves open
    // ends inside the name or text it was typed in.
    crate::services::bidi_text::balance_row(msg);
    if enabled() {
        stamp_view(msg);
    }
}

/// Stamps `metadata.view` whatever the switch says.
pub fn stamp_view(msg: &mut ChatMessage) {
    stamp_view_with(msg, StampOverride::default());
}

/// What one caller changes in the preferences a stamp reads (a pinned
/// mention draws no link previews).
#[derive(Clone, Copy, Debug, Default)]
pub struct StampOverride {
    pub link_previews: Option<bool>,
    /// Whether the stamp teaches the seen-colors memory the chatter's name color
    /// (None = yes, as every live row does). A pinned row is rebuilt every 2 s from
    /// a snapshot and must teach nothing: a stale snapshot color would overwrite a
    /// fresher one the live chat noted.
    pub record_seen: Option<bool>,
}

/// `stamp` with `ov` applied to the preferences.
pub fn stamp_with(msg: &mut ChatMessage, ov: StampOverride) {
    crate::services::bidi_text::balance_row(msg);
    if enabled() {
        stamp_view_with(msg, ov);
    }
}

/// `stamp_view` with `ov` applied to the preferences.
pub fn stamp_view_with(msg: &mut ChatMessage, ov: StampOverride) {
    let mut prefs = prefs();
    if let Some(on) = ov.link_previews {
        prefs.link_previews = on;
    }
    let own = user_override(&msg.provider, &msg.user_id).unwrap_or_default();
    let name_color = shown_color(own.color.as_deref().or(msg.color.as_deref()), &prefs);
    if ov.record_seen.unwrap_or(true) {
        note_seen(&msg.username, &name_color);
    }
    let channel = msg.channel.trim_start_matches('#').to_lowercase();
    let worn = known_cosmetics(msg);
    let body = spans_with(&msg.segments, &channel, prefs.clone());
    let parent_spans = msg
        .metadata
        .reply_info
        .as_ref()
        .and_then(|r| r.parent_segments.as_ref())
        .map(|segs| spans_with(segs, &channel, prefs.clone()));
    let theme = known_member_theme(msg).filter(|_| prefs.atmospheres);
    let source = if msg.metadata.is_from_shared_chat {
        crate::services::shared_chat_source::cached(msg.metadata.source_room_id.as_deref().unwrap_or_default(), prefs.dark_theme)
    } else {
        None
    };
    let previews = if prefs.link_previews {
        crate::services::link_preview_cache::row_previews(&body, &prefs.link_preview_trusted, prefs.link_preview_keep_link)
    } else {
        Vec::new()
    };
    record_pending_loadout_row(&channel, msg);
    msg.metadata.view = Some(RowView {
        name_color,
        badges: badges(msg, &prefs, worn.as_ref()),
        paint: worn.and_then(|w| w.paint),
        spans: body,
        parent_spans,
        atmosphere: theme.as_ref().and_then(|t| t.chat_atmosphere().map(String::from)),
        cologne: theme.as_ref().and_then(|t| t.chat_cologne()),
        source,
        nickname: own.nickname,
        previews,
        event_art: event_art(msg),
        event: event_key(msg),
    });
}

/// What a Twitch subscription or gift notice leads with, as the desktop card
/// draws it: Twitch's gift art (the Sub Gifter badge), except for a Prime sub,
/// which leads with Twitch's Prime crown the shell draws itself.
fn event_art(msg: &ChatMessage) -> Option<String> {
    leads_with_gift_art(msg).then(gift_sub_art).flatten()
}

/// A Twitch subscription or gift notice that is not a Prime sub.
fn leads_with_gift_art(msg: &ChatMessage) -> bool {
    let twitch = msg.provider.is_empty() || msg.provider == "twitch";
    let msg_type = msg.metadata.msg_type.as_deref().or_else(|| msg.tags.get("msg-id").map(String::as_str));
    let sub_or_gift = msg_type.and_then(event_category).is_some_and(|kind| matches!(kind, "subscription" | "gift"));
    twitch && sub_or_gift && msg.tags.get("msg-param-sub-plan").map_or(true, |plan| plan != "Prime")
}

/// Every notice kind that is a chat event, by its msg-id / msg_type, with its
/// category. The one list: `src/utils/chatEvents.ts` `CATEGORY_OF` is a copy
/// the web renderers read only for rows the rule engine never evaluated (a
/// notice the core could not parse, the stream overlay in the web builder),
/// pinned to this one by `the_web_category_table_matches`.
pub(crate) const EVENT_CATEGORIES: &[(&str, &str)] = &[
    ("sub", "subscription"),
    ("resub", "subscription"),
    ("primepaidupgrade", "subscription"),
    ("giftpaidupgrade", "subscription"),
    ("anongiftpaidupgrade", "subscription"),
    ("standardpayforward", "subscription"),
    ("communitypayforward", "subscription"),
    ("membership", "subscription"),
    ("sharedchatnotice", "subscription"),
    ("subgift", "gift"),
    ("submysterygift", "gift"),
    ("anonsubgift", "gift"),
    ("anonsubmysterygift", "gift"),
    ("membergift", "gift"),
    ("giftedsub", "gift"),
    ("tiktok_gift", "gift"),
    ("kick_gift", "gift"),
    ("kick_gifted", "gift"),
    ("raid", "raid"),
    ("unraid", "raid"),
    ("announcement", "announcement"),
    ("ritual", "announcement"),
    ("viewermilestone", "milestone"),
    ("watchstreak", "milestone"),
    ("bitsbadgetier", "milestone"),
    ("charitydonation", "cheer"),
    ("cheer", "cheer"),
    ("bits", "cheer"),
    ("superchat", "cheer"),
    ("superticker", "cheer"),
    ("supersticker", "cheer"),
    ("tiktok_follow", "follow"),
    ("tiktok_share", "follow"),
    ("follow", "follow"),
    ("kick_follow", "follow"),
    ("emotelevelingchestshare", "legendary"),
];

/// A notice's chat event category by its msg-id / msg_type.
fn event_category(msg_type: &str) -> Option<&'static str> {
    EVENT_CATEGORIES.iter().find(|(id, _)| *id == msg_type).map(|(_, category)| *category)
}

/// Notice kinds the chat buffer keeps past their natural scroll-off for a
/// while, besides system notices and redemptions (`retained`). A list of its
/// own, not "every event": follows and cheers would crowd out the subs and
/// raids the rescue exists for. `src/stores/chatBufferTrim.ts` `EVENT_MSG_IDS`
/// is the copy for rows the rule engine never evaluated, pinned by
/// `the_web_retention_list_matches`.
pub(crate) const RETAINED_MSG_IDS: &[&str] = &[
    "sub",
    "resub",
    "subgift",
    "submysterygift",
    "anonsubgift",
    "anonsubmysterygift",
    "raid",
    "unraid",
    "viewermilestone",
    "announcement",
    "bitsbadgetier",
    "charitydonation",
    "highlighted-message",
    "gigantified-emote-message",
    "animated-message",
    "skip-subs-mode-message",
    "emotelevelingchestshare",
];

/// Whether the chat buffer keeps this row past its natural scroll-off for a
/// while: a system notice, a channel points redemption, or a notice kind in
/// `RETAINED_MSG_IDS`. The rule `isEventRow` in `src/stores/chatBufferTrim.ts`
/// applies to rows the engine never evaluated; an empty value counts as none,
/// as it does there.
pub fn retained(msg: &ChatMessage) -> bool {
    let tag = |key: &str| msg.tags.get(key).is_some_and(|v| !v.is_empty());
    let msg_type = msg
        .metadata
        .msg_type
        .as_deref()
        .filter(|t| !t.is_empty())
        .or_else(|| msg.tags.get("msg-id").map(String::as_str));
    msg.metadata.system_message.as_deref().is_some_and(|s| !s.is_empty())
        || tag("system-msg")
        || tag("custom-reward-id")
        || msg_type.is_some_and(|t| RETAINED_MSG_IDS.contains(&t))
}

/// Stamps the row's event key and buffer retention for every renderer. The
/// rule engine calls it with its verdict (`ChatRules::apply`, which also sets
/// `rules_evaluated`), so a shell reads the answer and keeps no list of its own.
pub fn stamp_kind(msg: &mut ChatMessage) {
    msg.metadata.event_key = event_key(msg);
    msg.metadata.retain = retained(msg);
}

/// `provider:category` for an event row, or None for an ordinary message. A
/// Twitch cheer is an ordinary message carrying bits, so it counts as one.
pub fn event_key(msg: &ChatMessage) -> Option<String> {
    let provider = if msg.provider.is_empty() { "twitch" } else { msg.provider.as_str() };
    let msg_type = msg.metadata.msg_type.as_deref().or_else(|| msg.tags.get("msg-id").map(String::as_str));
    let mut category = msg_type.and_then(event_category);
    if category.is_none() && provider == "twitch" {
        // A channel points redemption row names its reward in `sn-reward-title`
        // (the overlay counts it the same way); a reward redeemed with text is
        // that viewer's own message, not an event.
        if msg.tags.get("sn-reward-title").is_some_and(|t| !t.is_empty()) {
            category = Some("redemption");
        }
        let bits = msg
            .metadata
            .bits_amount
            .unwrap_or_else(|| msg.tags.get("bits").and_then(|b| b.parse().ok()).unwrap_or(0));
        if category.is_none() && bits > 0 {
            category = Some("cheer");
        }
    }
    category.map(|c| format!("{provider}:{c}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn notice(provider: &str, msg_type: Option<&str>, tags: &[(&str, &str)], bits: Option<u32>) -> ChatMessage {
        let mut msg: ChatMessage = serde_json::from_value(serde_json::json!({
            "id": "1", "user_id": "7", "username": "a", "display_name": "A", "color": null, "badges": [],
            "timestamp": "", "content": "", "provider": provider, "tags": {}
        }))
        .unwrap();
        msg.metadata.msg_type = msg_type.map(String::from);
        msg.metadata.bits_amount = bits;
        msg.tags = tags.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect();
        msg
    }

    #[test]
    fn subs_and_gifts_lead_with_twitchs_gift_art_except_prime() {
        assert!(leads_with_gift_art(&notice("twitch", Some("resub"), &[("msg-param-sub-plan", "1000")], None)));
        assert!(leads_with_gift_art(&notice("twitch", None, &[("msg-id", "submysterygift")], None)));
        assert!(leads_with_gift_art(&notice("", Some("subgift"), &[("msg-param-sub-plan", "3000")], None)));
        // A Prime sub leads with the Prime crown the shell draws.
        assert!(!leads_with_gift_art(&notice("twitch", Some("sub"), &[("msg-param-sub-plan", "Prime")], None)));
        // Other events, other platforms and ordinary messages lead with something else.
        assert!(!leads_with_gift_art(&notice("twitch", Some("raid"), &[], None)));
        assert!(!leads_with_gift_art(&notice("kick", Some("kick_gift"), &[], None)));
        assert!(!leads_with_gift_art(&notice("twitch", None, &[], None)));
    }

    #[test]
    fn event_keys_match_the_settings_page() {
        assert_eq!(event_key(&notice("twitch", Some("resub"), &[], None)).as_deref(), Some("twitch:subscription"));
        assert_eq!(event_key(&notice("twitch", None, &[("msg-id", "submysterygift")], None)).as_deref(), Some("twitch:gift"));
        assert_eq!(event_key(&notice("twitch", None, &[], Some(100))).as_deref(), Some("twitch:cheer"));
        assert_eq!(event_key(&notice("twitch", None, &[("bits", "5")], None)).as_deref(), Some("twitch:cheer"));
        assert_eq!(event_key(&notice("twitch", Some("viewermilestone"), &[], None)).as_deref(), Some("twitch:milestone"));
        assert_eq!(event_key(&notice("kick", Some("kick_follow"), &[], None)).as_deref(), Some("kick:follow"));
        assert_eq!(event_key(&notice("kick", Some("raid"), &[], None)).as_deref(), Some("kick:raid"));
        assert_eq!(event_key(&notice("", Some("raid"), &[], None)).as_deref(), Some("twitch:raid"));
        // Ordinary messages are not events; a Kick message with bits is not a cheer.
        assert_eq!(event_key(&notice("twitch", None, &[], None)), None);
        assert_eq!(event_key(&notice("kick", None, &[], Some(5))), None);
        assert_eq!(event_key(&notice("twitch", Some("highlighted-message"), &[], None)), None);
        // A channel points redemption row is one; a reward redeemed with text is not.
        let redeemed = notice("twitch", None, &[("custom-reward-id", "r1"), ("sn-reward-title", "Hydrate")], None);
        assert_eq!(event_key(&redeemed).as_deref(), Some("twitch:redemption"));
        assert_eq!(event_key(&notice("twitch", None, &[("custom-reward-id", "r1")], None)), None);
        assert_eq!(event_key(&notice("kick", None, &[("sn-reward-title", "Hydrate")], None)), None);
        let chest = notice("twitch", Some("emotelevelingchestshare"), &[], None);
        assert_eq!(event_key(&chest).as_deref(), Some("twitch:legendary"));
        assert!(retained(&chest));
    }

    #[test]
    fn the_stamped_view_carries_the_event_key() {
        let mut msg = notice("twitch", Some("sub"), &[], None);
        stamp_view(&mut msg);
        let view = msg.metadata.view.as_ref().unwrap();
        assert_eq!(view.event.as_deref(), Some("twitch:subscription"));
        assert_eq!(serde_json::to_value(view).unwrap()["event"], "twitch:subscription");

        let mut plain = notice("twitch", None, &[], None);
        stamp_view(&mut plain);
        assert!(serde_json::to_value(plain.metadata.view.as_ref().unwrap()).unwrap().get("event").is_none());
    }

    #[test]
    fn user_overrides_read_from_settings() {
        let mut settings = Settings::default();
        settings.extra.insert(
            "chat_customization".into(),
            serde_json::json!({ "user_overrides": {
                "7": { "user_id": "7", "nickname": " Cake ", "color": "#ff0000" },
                "kick:9": { "user_id": "kick:9", "color": "#00ff00" },
                "8": { "user_id": "8", "nickname": "" }
            } }),
        );
        let map = user_overrides_from(&settings).unwrap();
        assert_eq!(map.len(), 2, "an entry with nothing set is skipped");
        assert_eq!(map["7"], UserOverride { nickname: Some("Cake".into()), color: Some("#ff0000".into()) });
        assert_eq!(override_key("kick", "9"), "kick:9");
        assert_eq!(override_key("twitch", "7"), "7");
        assert!(user_overrides_from(&Settings::default()).is_none());
    }

    fn text(s: &str) -> MessageSegment {
        MessageSegment::Text { content: s.to_string() }
    }

    fn emote(code: &str, zero_width: bool, flags: Option<u32>) -> MessageSegment {
        MessageSegment::Emote {
            content: code.to_string(),
            emote_id: Some(code.to_string()),
            emote_url: format!("https://cdn.7tv.app/emote/{code}/1x.webp"),
            is_zero_width: Some(zero_width),
            modifier_flags: flags,
            is_personal: None,
            local_path: None,
            is_unlisted: false,
        }
    }

    fn kinds(spans: &[ViewSpan]) -> Vec<String> {
        spans
            .iter()
            .map(|s| match s {
                ViewSpan::Text { text } => format!("t:{text}"),
                ViewSpan::Mention { login, .. } => format!("m:{login}"),
                ViewSpan::Link { label, .. } => format!("l:{label}"),
                ViewSpan::Emoji { text, .. } => format!("j:{text}"),
                ViewSpan::Emote { emote, overlays, effects, .. } => format!(
                    "e:{}{}{}",
                    emote.code,
                    overlays.iter().map(|o| format!("+{}", o.code)).collect::<String>(),
                    if *effects != 0 { format!("#{effects}") } else { String::new() }
                ),
                ViewSpan::Cheer { text, .. } => format!("c:{text}"),
                ViewSpan::Gif { text, .. } => format!("g:{text}"),
            })
            .collect()
    }

    #[derive(serde::Deserialize)]
    struct EmoteRefCase {
        url: String,
        id: Option<String>,
        source: Option<String>,
        credit: Option<String>,
    }

    #[test]
    fn emote_sources_follow_the_shared_cases() {
        let cases: Vec<EmoteRefCase> = serde_json::from_str(include_str!("../../../src/utils/emoteRefCases.json")).unwrap();
        assert!(cases.len() >= 10);
        for c in cases {
            assert_eq!(emote_source(&c.url, c.id.as_deref()), c.source.as_deref(), "{} {:?}", c.url, c.id);
            let (id, credit) = emote_credit_ref(&c.url, c.id.as_deref());
            assert_eq!(credit, c.credit, "{} {:?}", c.url, c.id);
            assert_eq!(id.is_some(), c.credit.is_some(), "id and credit come together");
        }
    }

    #[test]
    fn a_creditable_view_emote_carries_its_id_and_service() {
        let mut seventv = emote("PogU", false, None);
        if let MessageSegment::Emote { emote_id, emote_url, .. } = &mut seventv {
            *emote_id = Some("01G3WEGZN0000ET2J0MQP5YJ0G".into());
            *emote_url = "https://cdn.7tv.app/emote/01G3WEGZN0000ET2J0MQP5YJ0G/1x.webp".into();
        }
        let mut kick = emote("kickEmote", false, None);
        if let MessageSegment::Emote { emote_id, emote_url, .. } = &mut kick {
            *emote_id = Some("37226".into());
            *emote_url = "https://files.kick.com/emotes/37226/fullsize".into();
        }
        // The helper's own id ("Kappa") is not 7TV's shape: no tap.
        let bad = emote("Kappa", false, None);
        let v = serde_json::to_value(spans_with(&[seventv, text(" "), kick, text(" "), bad], "x", Prefs::default())).unwrap();
        assert_eq!(v[0]["credit"], "7tv");
        assert_eq!(v[0]["id"], "01G3WEGZN0000ET2J0MQP5YJ0G");
        let rest: Vec<&serde_json::Value> = v.as_array().unwrap().iter().filter(|s| s["type"] == "emote").skip(1).collect();
        assert_eq!(rest.len(), 2);
        for s in rest {
            assert!(s.get("id").is_none() && s.get("credit").is_none(), "{s}");
        }
    }

    #[test]
    fn alias_keys_name_the_platform_and_never_twitch() {
        assert_eq!(alias_key("kick", "676").as_deref(), Some("kick:676"));
        assert_eq!(alias_key("youtube", "UCx").as_deref(), Some("youtube:UCx"));
        assert_eq!(alias_key("twitch", "676"), None);
        assert_eq!(alias_key("tiktok", "1"), None);
    }

    #[test]
    fn a_kick_alias_frame_is_keyed_by_the_kick_account() {
        let theme = crate::services::member_theme::resolve_theme("42", None, false, false);
        let frame: serde_json::Value = serde_json::from_str(&alias_frame("kick:676", "42", &theme)).unwrap();
        assert_eq!(frame["type"], "ROW_MEMBER");
        assert_eq!(frame["user_id"], "kick:676", "never the bare number a Twitch account could hold");
    }

    #[test]
    fn kick_role_badges_carry_their_own_png_art() {
        for name in ["moderator", "vip", "og", "founder", "verified", "sub_gifter", "subscriber"] {
            let url = kick_badge_art(name).unwrap_or_else(|| panic!("{name} has art"));
            assert!(url.starts_with("data:image/png;base64,iVBOR"), "{name} is a PNG, which iOS decodes");
        }
        assert!(kick_badge_art("broadcaster").is_none(), "no art beats wrong art");
        assert_eq!(kick_badge_title("sub_gifter"), "Sub Gifter");
        assert_eq!(kick_badge_title("moderator"), "Moderator");
    }

    #[test]
    fn a_role_badge_in_a_row_is_marked_a_role() {
        let mut msg = notice("twitch", None, &[], None);
        let carried = |name: &str, version: &str, url: &str| crate::models::chat_layout::Badge {
            name: name.to_string(),
            version: version.to_string(),
            image_url_1x: None,
            image_url_2x: Some(url.to_string()),
            image_url_4x: None,
            title: None,
            description: None,
        };
        msg.badges = vec![carried("subscriber", "12", "https://c/sub12/2"), carried("moderator", "1", "https://g/mod/2")];
        let out = badges(&msg, &Prefs::default(), None);
        let sub = out.iter().find(|b| b.url == "https://c/sub12/2").expect("the subscriber badge");
        let moderator = out.iter().find(|b| b.url == "https://g/mod/2").expect("the moderator badge");
        assert!(!sub.role);
        assert!(moderator.role);
    }

    #[test]
    fn readable_colors_match_the_page_walk() {
        // Navy on a dark theme walks toward white; values from nameColor.test.ts.
        assert_eq!(readable_name_color("#000080", true), readable_name_color("#000080", true));
        let navy = readable_name_color("#000080", true);
        assert!(reads_light(parse_hex(&navy).unwrap()));
        // Already readable stays put.
        assert_eq!(readable_name_color("#ff7f50", true), "#ff7f50");
        // Not a hex colour: untouched.
        assert_eq!(readable_name_color("var(--x)", true), "var(--x)");
        assert_eq!(readable_name_color("#fff", false), readable_name_color("#ffffff", false));
    }

    #[test]
    fn mentions_split_out_of_text_with_their_boundaries() {
        let spans = spans_with(&[text("hi @Nook_Fan, and a@b c @toolongnameeeeeeeeeeeeeeeeeeee")], "x", Prefs::default());
        assert_eq!(kinds(&spans), vec!["t:hi ", "m:nook_fan", "t:, and a", "m:b", "t: c @toolongnameeeeeeeeeeeeeeeeeeee"]);
    }

    #[test]
    fn zero_width_stacks_over_the_emote_before_it_across_spaces() {
        let segs = [emote("Base", false, None), text("   "), emote("RainTime", true, None), text(" "), text("hi")];
        let spans = spans_with(&segs, "x", Prefs::default());
        assert_eq!(kinds(&spans), vec!["e:Base+RainTime", "t: hi"]);
    }

    #[test]
    fn a_leading_zero_width_emote_stands_alone() {
        let spans = spans_with(&[emote("RainTime", true, None), text(" yo")], "x", Prefs::default());
        assert_eq!(kinds(&spans), vec!["e:RainTime", "t: yo"]);
    }

    #[test]
    fn prefix_modifiers_attach_forward_across_one_space_only() {
        let wide = MOD_PREFIX | (1 << 19) | MOD_HIDDEN;
        let one = spans_with(&[emote("w!", false, Some(wide)), text(" "), emote("Kappa", false, None)], "x", Prefs::default());
        assert_eq!(kinds(&one), vec![format!("e:Kappa#{}", 1 << 19)]);
        let two = spans_with(&[emote("w!", false, Some(wide)), text("  "), emote("Kappa", false, None)], "x", Prefs::default());
        assert_eq!(kinds(&two), vec!["e:w!", "t:  ", "e:Kappa"]);
        let off = Prefs { bttv_modifiers: false, ..Prefs::default() };
        let plain = spans_with(&[emote("w!", false, Some(wide)), text(" "), emote("Kappa", false, None)], "x", off);
        assert_eq!(kinds(&plain), vec!["e:w!", "t: ", "e:Kappa"]);
    }

    #[test]
    fn ffz_modifiers_lend_effects_only_while_effects_are_on() {
        let flip = (1 << 1) | MOD_HIDDEN;
        let on = spans_with(&[emote("Kappa", false, None), text(" "), emote("ffzX", true, Some(flip))], "x", Prefs::default());
        assert_eq!(kinds(&on), vec!["e:Kappa#2"]);
        let off = Prefs { ffz_effects: false, ..Prefs::default() };
        let drawn = spans_with(&[emote("Kappa", false, None), text(" "), emote("ffzX", true, Some(flip))], "x", off);
        assert_eq!(kinds(&drawn), vec!["e:Kappa+ffzX"]);
    }

    #[test]
    fn own_streamnook_badge_hides_only_for_your_accounts_while_off() {
        set_own_accounts(vec!["own-badge-test-1".into(), "own-badge-test-2".into()]);
        let off = Prefs { show_own_sn_badge: false, ..Prefs::default() };
        assert!(own_badge_hidden_with(&off, "own-badge-test-1"));
        assert!(own_badge_hidden_with(&off, "own-badge-test-2"), "a linked account counts as yours");
        assert!(!own_badge_hidden_with(&off, "someone-else"), "other members keep their badge");
        assert!(!own_badge_hidden_with(&off, ""));
        assert!(!own_badge_hidden_with(&Prefs::default(), "own-badge-test-1"), "on by default");
    }

    #[test]
    fn link_labels_keep_the_host_and_cut_long_paths() {
        assert_eq!(link_label("https://www.example.com/"), "example.com");
        assert_eq!(link_label("example.com/a"), "example.com/a");
        let long = link_label("https://twitch.tv/videos/123456789012345678901234567890123456789");
        assert!(long.starts_with("twitch.tv/videos/"));
        assert!(long.ends_with('…'));
        assert_eq!(long.chars().count(), 40);
    }

    #[test]
    fn a_linear_paint_reduces_to_its_stops_and_shadows() {
        let def = serde_json::json!({
            "id": "p1",
            "data": {
                "layers": [{ "id": "l", "opacity": 1, "ty": {
                    "__typename": "PaintLayerTypeLinearGradient", "angle": 90, "repeating": false,
                    "stops": [
                        { "at": 0, "color": { "hex": "#FF0000FF", "r": 255, "g": 0, "b": 0, "a": 255 } },
                        { "at": 1, "color": { "hex": "#0000FFFF", "r": 0, "g": 0, "b": 255, "a": 255 } }
                    ]
                } }],
                "shadows": [{ "offsetX": 0, "offsetY": 1, "blur": 2, "color": { "r": 0, "g": 0, "b": 0, "a": 128 } }]
            }
        });
        let view = paint_view(&def).unwrap();
        assert_eq!(view.kind, "linear");
        assert_eq!(view.angle, 90.0);
        assert_eq!(view.stops.len(), 2);
        assert_eq!(view.stops[0].color, "#ff0000ff");
        assert_eq!(view.shadows[0].color, "#00000080");
    }

    #[test]
    fn twitch_badges_resolve_channel_first_then_global() {
        note_twitch_badges(None, [("moderator", "1", "https://g/mod/2", "Moderator")]);
        note_twitch_badges(Some("42"), [("subscriber", "12", "https://c/sub12/2", "1-Year Subscriber")]);
        assert_eq!(twitch_badge_art(Some("42"), "subscriber", "12").unwrap().0, "https://c/sub12/2");
        assert_eq!(twitch_badge_art(Some("42"), "moderator", "1").unwrap().0, "https://g/mod/2");
        assert!(twitch_badge_art(Some("7"), "subscriber", "12").is_none());
    }

    #[test]
    fn a_room_counts_as_dressed_only_once_its_own_set_is_noted() {
        // History reads a room's set itself while this is false: its rows would
        // otherwise wear Twitch's default subscriber art.
        assert!(!has_room_badges("5150"));
        note_twitch_badges(Some("5150"), [("subscriber", "0", "https://c/sub0/2", "Subscriber")]);
        assert!(has_room_badges("5150"));
        assert_eq!(twitch_badge_art(Some("5150"), "subscriber", "0").unwrap().0, "https://c/sub0/2");
    }

    /// The badge index keeps 1x, 2x and 4x (a pin carries all three); a set noted with
    /// only its 2x art fills the other sizes from it.
    #[test]
    fn the_badge_index_keeps_three_sizes() {
        let sized = BadgeArt {
            x1: "https://s/1".into(),
            x2: "https://s/2".into(),
            x4: "https://s/4".into(),
            title: "Sized".into(),
            ..Default::default()
        };
        note_twitch_badge_art(Some("31337"), [("subscriber", "9", sized.clone())]);
        assert_eq!(twitch_badge_sizes(Some("31337"), "subscriber", "9"), Some(sized));
        assert_eq!(twitch_badge_art(Some("31337"), "subscriber", "9"), Some(("https://s/2".into(), "Sized".into())), "rows still draw the 2x art");
        note_twitch_badges(Some("31338"), [("subscriber", "9", "https://only/2", "Only 2x")]);
        let filled = twitch_badge_sizes(Some("31338"), "subscriber", "9").unwrap();
        assert_eq!((filled.x1.as_str(), filled.x2.as_str(), filled.x4.as_str()), ("https://only/2", "https://only/2", "https://only/2"));
        assert!(twitch_badge_sizes(Some("31338"), "no-such-set", "1").is_none());
    }

    /// A pinned mention draws no link previews: its stamp reads the same
    /// preferences with that one switched off.
    #[test]
    fn a_stamp_override_turns_link_previews_off_for_one_row() {
        let msg = || -> ChatMessage {
            serde_json::from_value(serde_json::json!({
                "id": "ov-1", "user_id": "5", "username": "u", "display_name": "U", "color": "#123456", "badges": [], "timestamp": "",
                "content": "see https://example.com/x", "provider": "twitch", "channel": "#ov", "tags": {},
                "segments": [{ "type": "link", "content": "https://example.com/x", "url": "https://example.com/x" }], "metadata": {}
            }))
            .unwrap()
        };
        let mut plain = msg();
        stamp_view(&mut plain);
        let mut off = msg();
        stamp_view_with(&mut off, StampOverride { link_previews: Some(false), ..Default::default() });
        let (a, b) = (plain.metadata.view.unwrap(), off.metadata.view.unwrap());
        assert!(b.previews.is_empty(), "no previews for a pin");
        assert_eq!(a.spans, b.spans, "everything else is the stamp's own");
        assert_eq!(a.name_color, b.name_color);
    }

    /// A pinned row is rebuilt from a snapshot every 2 s and teaches the seen-colors memory
    /// nothing (an old snapshot color must not overwrite a fresher one the live chat noted).
    #[test]
    fn a_pinned_stamp_teaches_the_seen_colors_nothing() {
        let msg = |login: &str, color: &str| -> ChatMessage {
            serde_json::from_value(serde_json::json!({
                "id": "seen-1", "user_id": "5", "username": login, "display_name": login, "color": color, "badges": [], "timestamp": "",
                "content": "hi", "provider": "twitch", "channel": "#seen", "tags": {}, "segments": [], "metadata": {}
            }))
            .unwrap()
        };
        let mut pin = msg("pinseenlogin", "#123456");
        stamp_view_with(&mut pin, StampOverride { record_seen: Some(false), ..Default::default() });
        assert_eq!(seen_color("pinseenlogin"), None, "a pin teaches nothing");
        let mut live = msg("pinseenlogin", "#123456");
        stamp_view(&mut live);
        assert!(seen_color("pinseenlogin").is_some(), "a live row still does");
    }

    #[test]
    fn a_read_ffz_room_dresses_its_moderators_without_a_new_channel_set() {
        use crate::services::ffz_room_badges::{seed, RoleArt, RoomRoleArt};
        note_twitch_badges(None, [("moderator", "1", "https://g/mod/2", "Moderator")]);
        // Before the room is read, its moderators wear Twitch's art.
        assert_eq!(twitch_badge_art(Some("9090"), "moderator", "1").unwrap().0, "https://g/mod/2");
        let art = RoleArt { x1: "data:m1".into(), x2: "data:m2".into(), x4: "data:m4".into() };
        seed("9090", RoomRoleArt { moderator: Some(art), vip: None });
        // Once it is read, the next parse wears the room's art; no channel set was noted again.
        assert_eq!(twitch_badge_art(Some("9090"), "moderator", "1"), Some(("data:m2".into(), "Moderator".into())));
        assert_eq!(twitch_badge_art(Some("9090"), "vip", "1"), None);
        assert_eq!(twitch_badge_art(Some("42"), "moderator", "1").unwrap().0, "https://g/mod/2");
    }

    #[test]
    fn a_pin_carries_its_badge_art_and_one_role_badge() {
        // The same art as the test above: the index is shared by every test.
        note_twitch_badges(None, [("moderator", "1", "https://g/mod/2", "Moderator")]);
        note_twitch_badges(Some("42"), [("subscriber", "12", "https://c/sub12/2", "1-Year Subscriber")]);
        let mut pins = vec![serde_json::json!({
            "sender_id": "",
            "sender_color": "#000080",
            "sender_badges": [
                { "set_id": "moderator", "version": "1" },
                { "set_id": "subscriber", "version": "12" },
                { "set_id": "unknown", "version": "1" },
            ],
        })];
        stamp_pins(&mut pins, "42");
        let view = &pins[0]["sender_view"];
        let urls: Vec<&str> = view["badges"].as_array().unwrap().iter().map(|b| b["url"].as_str().unwrap()).collect();
        assert_eq!(urls, ["https://g/mod/2", "https://c/sub12/2"]);
        assert_eq!(view["role_badge"]["url"], "https://g/mod/2");
        let moderator = view["badges"].as_array().unwrap().iter().find(|b| b["url"] == "https://g/mod/2").unwrap();
        assert_eq!(moderator["role"], true);
        assert_ne!(view["name_color"], "#000080", "navy is lifted to read on a dark theme");
    }

    #[test]
    fn a_members_pin_wears_their_chat_client_and_streamnook_badges_after_twitchs() {
        use crate::services::cosmetics_registry::{set_for_test, TEST_LOCK};
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        note_twitch_badges(None, [("moderator", "1", "https://g/mod/2", "Moderator")]);
        set_for_test(&[("90210", 7)], vec![], &[], &[], vec![]);
        let ffz: crate::services::badge_service::UserBadge = serde_json::from_value(serde_json::json!({
            "badge_info": { "id": "ffz-3", "set_id": "ffz", "version": "1", "title": "FFZ Supporter", "description": "",
                            "image_1x": "https://ffz/1", "image_2x": "https://ffz/2", "image_4x": "https://ffz/4",
                            "click_action": null, "click_url": null },
            "provider": "ffz",
        }))
        .unwrap();
        crate::commands::badge_service::set_worn_for_test("90210", vec![ffz]);
        let mut pins = vec![serde_json::json!({
            "sender_id": "90210",
            "sender_badges": [{ "set_id": "moderator", "version": "1" }],
        })];
        stamp_pins(&mut pins, "42");
        set_for_test(&[], vec![], &[], &[], vec![]);
        crate::commands::badge_service::clear_worn_for_test();
        let badges = pins[0]["sender_view"]["badges"].as_array().unwrap().clone();
        let providers: Vec<&str> = badges.iter().map(|b| b["provider"].as_str().unwrap()).collect();
        assert_eq!(providers, ["twitch", "ffz", "streamnook"]);
        assert_eq!(badges[1]["url"], "https://ffz/2");
        assert_eq!(pins[0]["sender_view"]["role_badge"]["url"], "https://g/mod/2");
    }

    #[test]
    fn a_whisper_sender_wears_twitchs_display_badges_and_one_role_badge() {
        let badge = |set: &str, url: &str| crate::services::whisper_store::TwitchBadge {
            set_id: set.into(),
            version: "1".into(),
            title: set.into(),
            image_url: url.into(),
        };
        let view = whisper_sender_view(
            "",
            Some("#000080"),
            &[badge("moderator", "https://w/mod"), badge("subscriber", "https://w/sub"), badge("noart", "")],
        );
        let urls: Vec<&str> = view["badges"].as_array().unwrap().iter().map(|b| b["url"].as_str().unwrap()).collect();
        assert_eq!(urls, ["https://w/mod", "https://w/sub"], "a badge with no art is left out");
        assert_eq!(view["role_badge"]["url"], "https://w/mod");
        assert_ne!(view["name_color"], "#000080", "navy is lifted to read on a dark theme");
        assert!(view["paint"].is_null(), "no paint is known for an empty id");
    }

    // ---- The viewer's badge order (SN-296) ----

    const DEFAULT_ORDER: [&str; 17] = [
        "platform", "7tv", "ffz", "bttv", "chatterino", "homies-custom", "homies", "moltorino", "limerino", "jilchat", "bchat",
        "chatsen", "chatty", "dankchat", "badgehq", "chatlee", "streamnook",
    ];
    const SEVEN_FIRST: [&str; 17] = [
        "7tv", "platform", "ffz", "bttv", "chatterino", "homies-custom", "homies", "moltorino", "limerino", "jilchat", "bchat",
        "chatsen", "chatty", "dankchat", "badgehq", "chatlee", "streamnook",
    ];
    const SN_FIRST: [&str; 17] = [
        "streamnook", "platform", "7tv", "ffz", "bttv", "chatterino", "homies-custom", "homies", "moltorino", "limerino",
        "jilchat", "bchat", "chatsen", "chatty", "dankchat", "badgehq", "chatlee",
    ];
    const HOMIES_FIRST: [&str; 17] = [
        "platform", "7tv", "ffz", "bttv", "chatterino", "homies", "homies-custom", "moltorino", "limerino", "jilchat", "bchat",
        "chatsen", "chatty", "dankchat", "badgehq", "chatlee", "streamnook",
    ];

    /// The ranks of a full order (every tier once), checked to resolve to itself.
    fn order(ids: &[&str]) -> Arc<BadgeRank> {
        let stored: Vec<String> = ids.iter().map(|s| s.to_string()).collect();
        let rank = BadgeRank::from_stored(&stored);
        assert_eq!(rank.order(), stored.as_slice(), "the test names a full order");
        Arc::new(rank)
    }

    fn worn_badge(
        provider: crate::services::badge_service::BadgeProvider,
        id: &str,
        set_id: &str,
    ) -> crate::services::badge_service::UserBadge {
        crate::services::badge_service::UserBadge {
            badge_info: crate::services::badge_service::BadgeInfo {
                id: id.into(),
                set_id: set_id.into(),
                version: "1".into(),
                title: id.into(),
                description: String::new(),
                image_1x: format!("https://x/{id}/1"),
                image_2x: format!("https://x/{id}/2"),
                image_4x: format!("https://x/{id}/4"),
                click_action: None,
                click_url: None,
            },
            provider,
        }
    }

    fn carried_badge(name: &str, url: &str) -> crate::models::chat_layout::Badge {
        crate::models::chat_layout::Badge {
            name: name.to_string(),
            version: "1".to_string(),
            image_url_1x: None,
            image_url_2x: Some(url.to_string()),
            image_url_4x: None,
            title: None,
            description: None,
        }
    }

    #[test]
    fn badges_follow_the_viewer_order() {
        use crate::services::badge_service::BadgeProvider;
        use crate::services::cosmetics_registry::{set_for_test, TEST_LOCK};
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        set_for_test(&[("90211", 11)], vec![], &[], &[], vec![]);
        crate::commands::badge_service::set_worn_for_test("90211", vec![worn_badge(BadgeProvider::FFZ, "ffz-1", "ffz")]);
        let mut msg = notice("twitch", None, &[], None);
        msg.user_id = "90211".into();
        msg.badges = vec![carried_badge("subscriber", "https://c/sub/2")];
        let worn = WornView { paint: None, badge: seventv_badge(&serde_json::json!({ "id": "b7" })) };
        let providers = |rank: Arc<BadgeRank>| -> Vec<String> {
            let prefs = Prefs { badge_rank: rank, ..Prefs::default() };
            badges(&msg, &prefs, Some(&worn)).into_iter().map(|b| b.provider).collect()
        };
        let default_row = providers(order(&DEFAULT_ORDER));
        let seven_first = providers(order(&SEVEN_FIRST));
        let sn_first = providers(order(&SN_FIRST));
        set_for_test(&[], vec![], &[], &[], vec![]);
        crate::commands::badge_service::clear_worn_for_test();
        assert_eq!(default_row, ["twitch", "7tv", "ffz", "streamnook"], "the default draws as before");
        assert_eq!(seven_first, ["7tv", "twitch", "ffz", "streamnook"]);
        assert_eq!(sn_first, ["streamnook", "twitch", "7tv", "ffz"]);
    }

    #[test]
    fn pins_and_whispers_follow_the_viewer_order() {
        use crate::services::badge_service::BadgeProvider;
        use crate::services::cosmetics_registry::{set_for_test, TEST_LOCK};
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        note_twitch_badges(None, [("moderator", "1", "https://g/mod/2", "Moderator")]);
        set_for_test(&[("90212", 12)], vec![], &[], &[], vec![]);
        crate::commands::badge_service::set_worn_for_test("90212", vec![worn_badge(BadgeProvider::FFZ, "ffz-1", "ffz")]);
        let pin_providers = |rank: Arc<BadgeRank>| -> Vec<String> {
            let prefs = Prefs { badge_rank: rank, ..Prefs::default() };
            let mut pins = vec![serde_json::json!({
                "sender_id": "90212",
                "sender_badges": [{ "set_id": "moderator", "version": "1" }],
            })];
            stamp_pins_with(&prefs, &mut pins, "42");
            pins[0]["sender_view"]["badges"].as_array().unwrap().iter().map(|b| b["provider"].as_str().unwrap().to_string()).collect()
        };
        let whisper_providers = |rank: Arc<BadgeRank>| -> Vec<String> {
            let prefs = Prefs { badge_rank: rank, ..Prefs::default() };
            let moderator = crate::services::whisper_store::TwitchBadge {
                set_id: "moderator".into(),
                version: "1".into(),
                title: "Moderator".into(),
                image_url: "https://w/mod".into(),
            };
            let view = whisper_sender_view_with(&prefs, "90212", None, &[moderator]);
            view["badges"].as_array().unwrap().iter().map(|b| b["provider"].as_str().unwrap().to_string()).collect()
        };
        let pins_default = pin_providers(order(&DEFAULT_ORDER));
        let pins_sn_first = pin_providers(order(&SN_FIRST));
        let whispers_default = whisper_providers(order(&DEFAULT_ORDER));
        let whispers_sn_first = whisper_providers(order(&SN_FIRST));
        set_for_test(&[], vec![], &[], &[], vec![]);
        crate::commands::badge_service::clear_worn_for_test();
        assert_eq!(pins_default, ["twitch", "ffz", "streamnook"]);
        assert_eq!(pins_sn_first, ["streamnook", "twitch", "ffz"]);
        assert_eq!(whispers_default, ["twitch", "ffz", "streamnook"]);
        assert_eq!(whispers_sn_first, ["streamnook", "twitch", "ffz"]);
    }

    #[test]
    fn homies_custom_is_its_own_tier() {
        use crate::services::badge_service::BadgeProvider;
        use crate::services::cosmetics_registry::TEST_LOCK;
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        // The index's shape (badge_service HOMIES_CUSTOM_FIXTURE): the custom badge's
        // set is `homies-custom`, the role list's is `homies`. Handed in role first,
        // so the default order's sort shows.
        crate::commands::badge_service::set_worn_for_test(
            "90213",
            vec![
                worn_badge(BadgeProvider::Homies, "homies-role", "homies"),
                worn_badge(BadgeProvider::Homies, "homies-custom", "homies-custom"),
            ],
        );
        let mut msg = notice("twitch", None, &[], None);
        msg.user_id = "90213".into();
        let row = |prefs: Prefs| -> Vec<(String, String)> {
            badges(&msg, &prefs, None).into_iter().map(|b| (b.source, b.title)).collect()
        };
        let default_row = row(Prefs::default());
        let homies_hidden = row(Prefs { hidden_badge_providers: vec!["homies".into()], ..Prefs::default() });
        let custom_hidden = row(Prefs { hidden_badge_providers: vec!["homies-custom".into()], ..Prefs::default() });
        let apart = row(Prefs { badge_rank: order(&HOMIES_FIRST), ..Prefs::default() });
        crate::commands::badge_service::clear_worn_for_test();
        let pair = |s: &str, t: &str| (s.to_string(), t.to_string());
        assert_eq!(
            default_row,
            vec![pair("homies-custom", "homies-custom"), pair("homies", "homies-role")],
            "the default draws the custom badge first"
        );
        assert_eq!(homies_hidden, vec![pair("homies-custom", "homies-custom")], "hiding Homies keeps the custom badge");
        assert_eq!(custom_hidden, vec![pair("homies", "homies-role")], "hiding Homies custom keeps the role badge");
        assert_eq!(apart, vec![pair("homies", "homies-role"), pair("homies-custom", "homies-custom")]);
    }

    #[test]
    fn view_badges_carry_source_and_rank() {
        use crate::services::cosmetics_registry::{set_for_test, TEST_LOCK};
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut msg = notice("kick", None, &[], None);
        msg.badges = vec![carried_badge("moderator", "https://k/mod/2")];
        let worn = WornView { paint: None, badge: seventv_badge(&serde_json::json!({ "id": "b7" })) };
        let out = badges(&msg, &Prefs::default(), Some(&worn));
        let tagged: Vec<(&str, &str, u8)> = out.iter().map(|b| (b.provider.as_str(), b.source.as_str(), b.rank)).collect();
        assert_eq!(tagged, [("kick", "platform", 0u8), ("7tv", "7tv", 2u8)]);
        let first = serde_json::to_value(&out[0]).unwrap();
        assert_eq!((first["source"].as_str(), first["rank"].as_u64()), (Some("platform"), Some(0)));
        // A lone badge in a frame carries its place too, so a shell inserts it by rank.
        let frame: serde_json::Value = serde_json::from_str(&cosmetics_frame("c", "twitch", "1", &worn)).unwrap();
        assert_eq!((frame["badge"]["source"].as_str(), frame["badge"]["rank"].as_u64()), (Some("7tv"), Some(2)));
        set_for_test(&[("90214", 14)], vec![], &[], &[], vec![]);
        let theme = crate::services::member_theme::resolve_theme("90214", None, false, false);
        let member: serde_json::Value = serde_json::from_str(&member_frame(&theme)).unwrap();
        let alias: serde_json::Value = serde_json::from_str(&alias_frame("kick:676", "90214", &theme)).unwrap();
        set_for_test(&[], vec![], &[], &[], vec![]);
        assert_eq!((member["badge"]["source"].as_str(), member["badge"]["rank"].as_u64()), (Some("streamnook"), Some(32)));
        assert_eq!((alias["badge"]["source"].as_str(), alias["badge"]["rank"].as_u64()), (Some("streamnook"), Some(32)));
        assert_eq!(badge_order_frame(&BadgeRank::default()), BadgeRank::default().frame());
    }

    #[test]
    fn the_order_frame_posts_through_the_tauri_runtime() {
        let src = include_str!("chat_row_view.rs").replace("\r\n", "\n");
        let start = src.find("pub fn refresh(").expect("refresh");
        let end = start + src[start..].find("\n}\n").expect("the end of refresh");
        let body = &src[start..end];
        assert!(body.contains("crate::services::badge_order::set_from(settings)"), "refresh reads the order first");
        assert!(body.contains("tauri::async_runtime::spawn"), "refresh also runs at boot, with no runtime entered");
        assert!(!body.contains("tokio::spawn("), "a bare tokio spawn panics outside a runtime");
    }

    #[test]
    fn retention_matches_the_buffer_rule() {
        assert!(retained(&notice("twitch", Some("resub"), &[], None)));
        assert!(retained(&notice("twitch", None, &[("msg-id", "raid")], None)));
        assert!(retained(&notice("twitch", Some(""), &[("msg-id", "raid")], None)), "an empty msg_type falls back to msg-id");
        assert!(retained(&notice("twitch", None, &[("custom-reward-id", "r1")], None)));
        assert!(retained(&notice("twitch", None, &[("system-msg", "x")], None)));
        assert!(retained(&notice("twitch", Some("highlighted-message"), &[], None)));
        let mut system = notice("twitch", None, &[], None);
        system.metadata.system_message = Some("x resubscribed".into());
        assert!(retained(&system));
        // Events the rescue leaves alone, and plain chat.
        assert!(!retained(&notice("kick", Some("kick_follow"), &[], None)));
        assert!(!retained(&notice("twitch", None, &[], Some(100))));
        assert!(!retained(&notice("twitch", None, &[("custom-reward-id", "")], None)));
        assert!(!retained(&notice("twitch", None, &[], None)));
    }

    #[test]
    fn the_rule_engine_stamps_the_kind() {
        let rules = crate::services::chat_rules::ChatRules::snapshot();
        let mut raid = notice("twitch", Some("raid"), &[], None);
        let _ = crate::services::chat_rules::ChatRules::evaluate_unrecorded(&mut raid, &rules);
        assert!(raid.metadata.rules_evaluated);
        assert_eq!(raid.metadata.event_key.as_deref(), Some("twitch:raid"));
        assert!(raid.metadata.retain);
        let json = serde_json::to_value(&raid).unwrap();
        assert_eq!(json["metadata"]["event_key"], "twitch:raid");
        assert_eq!(json["metadata"]["retain"], true);

        let mut plain = notice("twitch", None, &[], None);
        let _ = crate::services::chat_rules::ChatRules::evaluate_unrecorded(&mut plain, &rules);
        let json = serde_json::to_value(&plain).unwrap();
        assert!(json["metadata"].get("event_key").is_none());
        assert!(json["metadata"].get("retain").is_none());
    }

    /// The text between `start` and the next `end` in a source file.
    fn ts_block<'a>(src: &'a str, start: &str, end: &str) -> &'a str {
        let from = src.find(start).unwrap_or_else(|| panic!("marker not found: {start}")) + start.len();
        let len = src[from..].find(end).unwrap_or_else(|| panic!("end not found after: {start}"));
        &src[from..from + len]
    }

    #[test]
    fn the_web_category_table_matches() {
        let src = include_str!("../../../src/utils/chatEvents.ts");
        let block = ts_block(src, "const CATEGORY_OF: Record<string, EventCategory> = {", "};");
        let mut web: Vec<(String, String)> = block
            .split(',')
            .filter_map(|pair| {
                let (id, category) = pair.split_once(':')?;
                Some((id.trim().to_string(), category.trim().trim_matches('\'').to_string()))
            })
            .collect();
        let mut core: Vec<(String, String)> =
            EVENT_CATEGORIES.iter().map(|(id, c)| (id.to_string(), c.to_string())).collect();
        web.sort();
        core.sort();
        assert_eq!(web, core, "src/utils/chatEvents.ts CATEGORY_OF must list exactly EVENT_CATEGORIES");
    }

    #[test]
    fn the_web_retention_list_matches() {
        let src = include_str!("../../../src/stores/chatBufferTrim.ts");
        let block = ts_block(src, "const EVENT_MSG_IDS = new Set([", "]);");
        let mut web: Vec<String> = block
            .split(',')
            .map(|id| id.trim().trim_matches('\'').to_string())
            .filter(|id| !id.is_empty())
            .collect();
        let mut core: Vec<String> = RETAINED_MSG_IDS.iter().map(|id| id.to_string()).collect();
        web.sort();
        core.sort();
        assert_eq!(web, core, "src/stores/chatBufferTrim.ts EVENT_MSG_IDS must list exactly RETAINED_MSG_IDS");
    }

    #[test]
    fn the_overlay_category_table_matches() {
        let src = include_str!("../../../src/components/overlay/OverlayChat.tsx");
        let block = ts_block(src, "const CATEGORY_OF: Record<string, EventCategory> = {", "};");
        let mut web: Vec<(String, String)> = block
            .split(',')
            .filter_map(|pair| {
                let (id, category) = pair.split_once(':')?;
                Some((id.trim().to_string(), category.trim().trim_matches('\'').to_string()))
            })
            .collect();
        let mut core: Vec<(String, String)> =
            EVENT_CATEGORIES.iter().map(|(id, c)| (id.to_string(), c.to_string())).collect();
        web.sort();
        core.sort();
        assert_eq!(web, core, "OverlayChat.tsx CATEGORY_OF must list exactly EVENT_CATEGORIES");
    }

    #[test]
    fn twitch_badge_metadata_populates_distinct_fields_and_omits_duplicates() {
        note_twitch_badge_art(
            Some("77101"),
            [
                (
                    "subscriber",
                    "12",
                    BadgeArt {
                        x1: "https://t/sub/1".into(),
                        x2: "https://t/sub/2".into(),
                        x4: "https://t/sub/4".into(),
                        title: "1-Year Subscriber".into(),
                        description: "Subscribed for 12 months".into(),
                        click_url: Some("https://twitch.tv/subs/example".into()),
                    },
                ),
                (
                    "vip",
                    "1",
                    BadgeArt {
                        x1: "https://t/vip/2".into(),
                        x2: "https://t/vip/2".into(),
                        x4: "https://t/vip/2".into(),
                        title: "VIP".into(),
                        description: "  vip  ".into(),
                        click_url: Some("   ".into()),
                    },
                ),
            ],
        );
        let mut msg: ChatMessage = serde_json::from_value(serde_json::json!({
            "id": "bm-1",
            "user_id": "77102",
            "username": "u",
            "display_name": "U",
            "color": "#123456",
            "badges": [
                { "name": "subscriber", "version": "12" },
                { "name": "vip", "version": "1" }
            ],
            "timestamp": "",
            "content": "hi",
            "provider": "twitch",
            "channel": "#bm",
            "tags": { "room-id": "77101" },
            "segments": [],
            "metadata": {}
        }))
        .unwrap();
        stamp_view(&mut msg);
        let view = msg.metadata.view.unwrap();
        let sub = view.badges.iter().find(|b| b.id.as_deref() == Some("subscriber/12")).unwrap();
        assert_eq!(sub.large_url.as_deref(), Some("https://t/sub/4"));
        assert_eq!(sub.description.as_deref(), Some("Subscribed for 12 months"));
        assert_eq!(sub.click_url.as_deref(), Some("https://twitch.tv/subs/example"));

        let vip = view.badges.iter().find(|b| b.id.as_deref() == Some("vip/1")).unwrap();
        assert_eq!(vip.large_url, None);
        assert_eq!(vip.description, None);
        assert_eq!(vip.click_url, None);
        let vip_json = serde_json::to_value(vip).unwrap();
        assert!(vip_json.get("large_url").is_none());
        assert!(vip_json.get("description").is_none());
        assert!(vip_json.get("click_url").is_none());
    }

    #[test]
    fn ffz_room_override_preserves_noted_description_and_click_url() {
        use crate::services::ffz_room_badges::{seed, RoleArt, RoomRoleArt};
        note_twitch_badge_art(
            Some("77103"),
            [(
                "moderator",
                "1",
                BadgeArt {
                    x1: "https://t/mod/1".into(),
                    x2: "https://t/mod/2".into(),
                    x4: "https://t/mod/4".into(),
                    title: "Moderator".into(),
                    description: "Channel moderator".into(),
                    click_url: Some("https://help.twitch.tv/mod".into()),
                },
            )],
        );
        seed(
            "77103",
            RoomRoleArt {
                moderator: Some(RoleArt { x1: "data:ffz1".into(), x2: "data:ffz2".into(), x4: "data:ffz4".into() }),
                vip: None,
            },
        );
        let resolved = twitch_badge_sizes(Some("77103"), "moderator", "1").unwrap();
        assert_eq!(resolved.x2, "data:ffz2");
        assert_eq!(resolved.x4, "data:ffz4");
        assert_eq!(resolved.title, "Moderator");
        assert_eq!(resolved.description, "Channel moderator");
        assert_eq!(resolved.click_url.as_deref(), Some("https://help.twitch.tv/mod"));
    }

    #[test]
    fn seventv_badge_picks_animated_large_url_and_v4_scale_and_fallback() {
        let animated = seventv_badge(&serde_json::json!({
            "id": "b-anim",
            "name": "Animated",
            "images": [
                { "url": "https://cdn.7tv.app/badge/b-anim/2x.webp", "mime": "image/webp", "scale": 2 },
                { "url": "https://cdn.7tv.app/badge/b-anim/4x_static.webp", "mime": "image/webp", "scale": 4 },
                { "url": "https://cdn.7tv.app/badge/b-anim/4x.webp", "mime": "image/webp", "scale": 4 }
            ]
        }))
        .unwrap();
        assert_eq!(animated.id.as_deref(), Some("b-anim"));
        assert_eq!(animated.url, "https://cdn.7tv.app/badge/b-anim/2x.webp");
        assert_eq!(animated.large_url.as_deref(), Some("https://cdn.7tv.app/badge/b-anim/4x.webp"));

        let v4_max3 = seventv_badge(&serde_json::json!({
            "id": "b-v4",
            "name": "V4Max3",
            "images": [
                { "url": "https://cdn.7tv.app/badge/b-v4/2x.webp", "mime": "image/webp", "scale": 2 },
                { "url": "https://cdn.7tv.app/badge/b-v4/3x.webp", "mime": "image/webp", "scale": 3 }
            ]
        }))
        .unwrap();
        assert_eq!(v4_max3.large_url.as_deref(), Some("https://cdn.7tv.app/badge/b-v4/3x.webp"));

        let empty_images = seventv_badge(&serde_json::json!({
            "id": "b-empty",
            "name": "Fallback",
            "images": []
        }))
        .unwrap();
        assert_eq!(empty_images.url, "https://cdn.7tv.app/badge/b-empty/2x.webp");
        assert_eq!(empty_images.large_url.as_deref(), Some("https://cdn.7tv.app/badge/b-empty/4x.webp"));
    }

    #[test]
    fn third_party_and_member_badges_populate_card_metadata() {
        use crate::services::cosmetics_registry::{entry_for_test, set_for_test, SUBSCRIBER_SLUG, TEST_LOCK};
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let ffz: crate::services::badge_service::UserBadge = serde_json::from_value(serde_json::json!({
            "badge_info": {
                "id": "ffz-supporter",
                "set_id": "ffz",
                "version": "1",
                "title": "FFZ Supporter",
                "description": "Supports FrankerFaceZ",
                "image_1x": "https://ffz/1",
                "image_2x": "https://ffz/2",
                "image_4x": "https://ffz/4",
                "click_action": "visit_url",
                "click_url": "https://www.frankerfacez.com/donate"
            },
            "provider": "ffz"
        }))
        .unwrap();
        crate::commands::badge_service::set_worn_for_test("77109", vec![ffz]);
        let tp = third_party_badges("77109", &Prefs::default());
        crate::commands::badge_service::clear_worn_for_test();
        assert_eq!(tp.len(), 1);
        assert_eq!(tp[0].id.as_deref(), Some("ffz-supporter"));
        assert_eq!(tp[0].large_url.as_deref(), Some("https://ffz/4"));
        assert_eq!(tp[0].description.as_deref(), Some("Supports FrankerFaceZ"));
        assert_eq!(tp[0].click_url.as_deref(), Some("https://www.frankerfacez.com/donate"));

        set_for_test(
            &[("77109", 1)],
            vec![entry_for_test(SUBSCRIBER_SLUG, "badge", "streamnook-badge-gold-animated.webp", false)],
            &[("77109", SUBSCRIBER_SLUG)],
            &[("77109", SUBSCRIBER_SLUG)],
            vec![],
        );
        let member = member_badge("77109").unwrap();
        set_for_test(&[], vec![], &[], &[], vec![]);
        assert_eq!(member.id.as_deref(), Some(SUBSCRIBER_SLUG));
        assert!(member.url.ends_with("@chat"));
        assert_eq!(member.large_url.as_deref(), Some(member.url.trim_end_matches("@chat")));
    }

    #[test]
    fn view_emote_carries_unlisted_flag_from_segment() {
        let mut seg = emote("Secret7tv", false, None);
        if let MessageSegment::Emote { is_unlisted, .. } = &mut seg {
            *is_unlisted = true;
        }
        let spans = spans_with(&[seg, emote("Normal7tv", false, None)], "chan", Prefs::default());
        assert!(matches!(&spans[0], ViewSpan::Emote { emote, .. } if emote.unlisted));
        assert!(matches!(&spans[1], ViewSpan::Emote { emote, .. } if !emote.unlisted));
    }

    #[test]
    fn hidden_modifiers_populate_modifier_codes_for_emote_and_emoji() {
        let bttv_wide = emote("w!", false, Some(MOD_PREFIX | MOD_HIDDEN | (1 << 19)));
        let ffz_flip = emote("ffzX", true, Some(MOD_HIDDEN | (1 << 1)));
        let visible_overlay = emote("cvHazmat", true, None);
        let spans = spans_with(
            &[
                bttv_wide,
                text(" "),
                emote("KEKW", false, None),
                text(" "),
                ffz_flip,
                text(" "),
                visible_overlay,
            ],
            "chan",
            Prefs::default(),
        );
        assert_eq!(spans.len(), 1);
        match &spans[0] {
            ViewSpan::Emote { emote, overlays, modifier_codes, .. } => {
                assert_eq!(emote.code, "KEKW");
                assert_eq!(overlays.len(), 1);
                assert_eq!(overlays[0].code, "cvHazmat");
                assert_eq!(modifier_codes, &vec!["w!".to_string(), "ffzX".to_string()]);
            }
            other => panic!("expected Emote span, got {other:?}"),
        }

        let emoji_seg = MessageSegment::Emoji {
            content: "🔥".to_string(),
            emoji_url: "https://emoji/fire.png".to_string(),
        };
        let bttv_prefix = emote("c!", false, Some(MOD_PREFIX | MOD_HIDDEN | (1 << 10)));
        let emoji_spans = spans_with(&[bttv_prefix, text(" "), emoji_seg], "chan", Prefs::default());
        assert_eq!(emoji_spans.len(), 1);
        match &emoji_spans[0] {
            ViewSpan::Emote { emote, overlays, modifier_codes, .. } => {
                assert_eq!(emote.code, "🔥");
                assert!(overlays.is_empty());
                assert_eq!(modifier_codes, &vec!["c!".to_string()]);
            }
            other => panic!("expected Emote span for modified emoji, got {other:?}"),
        }

        let ffz_only = spans_with(
            &[emote("KEKW", false, None), text(" "), emote("ffzX", true, Some(MOD_HIDDEN | (1 << 1)))],
            "chan",
            Prefs { ffz_effects: false, ..Prefs::default() },
        );
        match &ffz_only[0] {
            ViewSpan::Emote { overlays, modifier_codes, .. } => {
                assert_eq!(overlays.len(), 1);
                assert_eq!(overlays[0].code, "ffzX");
                assert!(modifier_codes.is_empty());
            }
            other => panic!("expected Emote span, got {other:?}"),
        }
    }

    #[test]
    fn badge_allowed_by_loadout_respects_customized_pc_choices() {
        let make = |customized: bool, badges: Vec<&str>| crate::commands::identity::IdentityLoadout {
            twitch_user_id: "123".to_string(),
            customized,
            badges: badges.into_iter().map(str::to_string).collect(),
            paint: None,
            updated_at: None,
        };
        let uncustomized = make(false, vec![]);
        assert!(badge_allowed_by_loadout("ffz", "bot", &uncustomized));
        assert!(badge_allowed_by_loadout("chatterino", "supporter", &uncustomized));

        let customized = make(true, vec!["chatterino:Supporter"]);
        assert!(badge_allowed_by_loadout("chatterino", "supporter", &customized));
        assert!(!badge_allowed_by_loadout("ffz", "bot", &customized));

        let customized_empty = make(true, vec![]);
        assert!(!badge_allowed_by_loadout("chatterino", "supporter", &customized_empty));
    }
}
