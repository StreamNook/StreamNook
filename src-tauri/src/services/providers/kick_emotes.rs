//! 7TV emotes for Kick channels.
//!
//! 7TV supports Kick natively: `https://7tv.io/v3/users/kick/{kick_user_id}`
//! identifies the channel's active emote set (older payloads inlined the full
//! set; newer ones only carry `emote_set_id`, so the set is fetched from
//! `https://7tv.io/v3/emote-sets/{id}`), and `https://7tv.io/v3/emote-sets/global`
//! is the shared global set. We fetch both, build a per-slug `name -> emote`
//! map, and the Kick chat parser bakes matching words into emote segments —
//! parity with the Twitch 7TV path.
//!
//! (BTTV/FFZ don't support Kick, so this is 7TV-only by design.)

use super::table_repair::{self, HeldRows, Install, Retrying, Standing};
use crate::models::chat_layout::ChatMessage;
use crate::services::emote_service;
use crate::services::emote_service::{Emote, EmoteProvider, EmoteSet};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct KickEmote {
    pub id: String,
    pub url: String,
    pub zero_width: bool,
    /// The 7TV uploader, for the hover credit. Defaulted: stored maps predate it.
    #[serde(default)]
    pub owner_name: Option<String>,
    /// The emote's own name when the set shows it under an alias.
    #[serde(default)]
    pub original_name: Option<String>,
    /// The uploader's 7TV user id, for a link to their profile.
    #[serde(default)]
    pub owner_ref: Option<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub is_unlisted: bool,
}

struct ChannelEmotes {
    map: HashMap<String, KickEmote>, // emote name -> emote
    fetched_at: Instant,
    standing: Standing,
}

static STORE: OnceLock<Mutex<HashMap<String, ChannelEmotes>>> = OnceLock::new();

fn store() -> &'static Mutex<HashMap<String, ChannelEmotes>> {
    STORE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Channels whose chat is open, so a retry loop knows when to stop.
static IN_USE: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
/// One retry loop per channel while its 7TV table is partial.
static RETRYING: Retrying = Retrying::new();
/// Rows parsed before the channel's whole 7TV table landed.
static HELD: HeldRows = HeldRows::new();

fn in_use_set() -> &'static Mutex<HashSet<String>> {
    IN_USE.get_or_init(Default::default)
}

fn in_use(slug: &str) -> bool {
    in_use_set().lock().map(|s| s.contains(slug)).unwrap_or(false)
}

/// The channel's chat is opening. Only this marks a channel as open: resolving
/// one (to watch it, or to show a profile) does not.
pub fn open(slug: &str) {
    if let Ok(mut s) = in_use_set().lock() {
        s.insert(slug.to_lowercase());
    }
}

/// Whether the channel's chat is open.
pub fn is_open(slug: &str) -> bool {
    in_use(&slug.to_lowercase())
}

/// The channel's chat was left: its retries stop, its held rows go, and idle
/// rooms beyond the cap are evicted from memory.
pub fn release(slug: &str) {
    let slug = slug.to_lowercase();
    if let Ok(mut s) = in_use_set().lock() {
        s.remove(&slug);
    }
    HELD.drop_key(&slug);
    evict_idle();
}

fn evict_idle() {
    let open = in_use_set().lock().map(|s| s.clone()).unwrap_or_default();
    if let Ok(mut s) = store().lock() {
        table_repair::evict_idle(&mut s, &open, |c| c.fetched_at);
    }
    if let Ok(mut n) = native_store().lock() {
        table_repair::evict_idle(&mut n, &open, |set| set.stored_at);
    }
}

/// Keeps a published row for a re-bake when its channel's 7TV table is not
/// whole yet (still loading, partial, or only the saved copy), so the row's
/// 7TV words are patched in once the whole table lands.
pub fn hold_row(msg: &ChatMessage) {
    let slug = super::key::parse_key(&msg.channel).channel.to_lowercase();
    let whole = store()
        .lock()
        .map(|s| s.get(&slug).is_some_and(|c| c.standing == Standing::Whole))
        .unwrap_or(true);
    if !whole {
        HELD.hold(&slug, msg);
    }
}

/// One of Kick's OWN emotes (a channel sub emote, a Global emote, or an Emoji),
/// as reported by the resolver webview. `set` is the group label Kick gives the
/// set (the channel name for sub emotes, "Global", "Emojis") and drives the
/// picker's section headers. The image is `files.kick.com/emotes/{id}/fullsize`.
///
/// Doubles as the wire type the `report_kick_chatroom` command deserializes, so
/// the JS reports `{ id, name, set }` directly.
#[derive(Clone, serde::Deserialize)]
pub struct KickNativeEmoteEntry {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub set: String,
}

// Per-slug native emotes, captured from kick.com/emotes/{slug} during resolve.
// Unlike the 7TV set above, this endpoint is Cloudflare-gated, so the resolver
// webview pushes the data in (store_native) rather than us fetching it directly.
static NATIVE: OnceLock<Mutex<HashMap<String, NativeSet>>> = OnceLock::new();

struct NativeSet {
    emotes: Vec<KickNativeEmoteEntry>,
    stored_at: Instant,
}

fn native_store() -> &'static Mutex<HashMap<String, NativeSet>> {
    NATIVE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Record a channel's native Kick emotes (reported by the resolver webview).
/// Replaces any prior set for the slug. Skips an empty report so a later failed
/// re-resolve can't wipe a good set.
pub fn store_native(slug: &str, emotes: Vec<KickNativeEmoteEntry>) {
    if emotes.is_empty() {
        return;
    }
    if let Ok(mut s) = native_store().lock() {
        s.insert(slug.to_lowercase(), NativeSet { emotes, stored_at: Instant::now() });
    }
    if !is_open(slug) {
        evict_idle();
    }
}

/// Rewrite bare Kick emote names in an outgoing message into the
/// `[emote:{id}:{name}]` token Kick's own client sends.
///
/// Kick only renders a native emote when the message carries that token; a bare
/// name arrives as plain text for every other viewer. The emote picker inserts
/// bare names (a raw token in the composer would be unreadable), so the
/// substitution happens here, on the way out.
///
/// 7TV names are deliberately left alone: they are matched by NAME on the
/// receiving side, so tokenizing them would break them.
pub fn inline_native_emotes(slug: &str, text: &str) -> String {
    let Ok(store) = native_store().lock() else {
        return text.to_string();
    };
    let Some(emotes) = store.get(&slug.to_lowercase()).map(|set| &set.emotes) else {
        return text.to_string();
    };
    if emotes.is_empty() {
        return text.to_string();
    }

    // Split on whitespace but keep it, so the message reads back exactly as typed.
    let mut out = String::with_capacity(text.len());
    for part in text.split_inclusive(char::is_whitespace) {
        let trailing_len = part.len() - part.trim_end().len();
        let (word, tail) = part.split_at(part.len() - trailing_len);
        // Never touch a word that already looks tokenized.
        if word.is_empty() || word.contains('[') || word.contains(']') {
            out.push_str(part);
            continue;
        }
        // Kick emote names are case-sensitive, so only an exact match qualifies.
        match emotes.iter().find(|e| e.name == word) {
            Some(e) => out.push_str(&format!("[emote:{}:{}]", e.id, e.name)),
            None => out.push_str(word),
        }
        out.push_str(tail);
    }
    out
}

// Re-fetch a channel's 7TV set at most this often (it changes rarely).
/// 7TV's user endpoint is SLOW for large sets — measured 57s for xqc's 2.4MB
/// (1000 emotes), and 71s for the equivalent Twitch document. The previous 6s
/// budget could only ever fetch small channels, so big ones silently fell back
/// to globals. This runs in a background task, so waiting is free.
const SEVENTV_TIMEOUT: Duration = Duration::from_secs(90);

/// A partial table is fetched again by its retry loop (`table_repair::DELAYS`),
/// not by this.
const TTL: Duration = Duration::from_secs(10 * 60);

/// Look up a single word against a channel's 7TV emotes. Cheap (one uncontended
/// lock); the Kick parser calls it per word.
pub fn lookup(slug: &str, word: &str) -> Option<KickEmote> {
    let s = store().lock().ok()?;
    s.get(&slug.to_lowercase())?.map.get(word).cloned()
}

/// Run `f` over a channel's 7TV emotes (name -> emote) without copying them.
/// `None` until the channel's set has been fetched.
pub fn with_seventv<R>(slug: &str, f: impl FnOnce(&HashMap<String, KickEmote>) -> R) -> Option<R> {
    let s = store().lock().ok()?;
    s.get(&slug.to_lowercase()).map(|c| f(&c.map))
}

/// Run `f` over a channel's own Kick emotes without copying them. `None` until
/// the resolver has reported them.
pub fn with_native<R>(slug: &str, f: impl FnOnce(&[KickNativeEmoteEntry]) -> R) -> Option<R> {
    let s = native_store().lock().ok()?;
    s.get(&slug.to_lowercase()).map(|set| f(&set.emotes))
}

/// The channel's emotes (Kick native sets + 7TV) as an `EmoteSet` for the
/// frontend emote picker — parity with Twitch's `fetch_channel_emotes`. Waits for
/// the channel resolve to populate its caches (see `wait_for_resolve`), then fills
/// the 7TV slot (channel set + globals) and the Kick slot (native sets).
pub async fn channel_emote_set(slug: &str) -> EmoteSet {
    // A picker/add emote fetch can fire right after a Kick channel is added,
    // racing ahead of the multi-second, Cloudflare-clearing resolve that populates
    // the meta + native-emote caches. Without this wait the fetch reads empty
    // caches and the frontend caches an EMPTY set for good (the "second Kick
    // channel shows 0 emotes" bug). channel_meta appears the moment the resolver
    // reports back, and the native emotes are stored just before it, so waiting on
    // meta guarantees both are ready.
    let meta = wait_for_resolve(slug).await;
    if let Some(uid) = meta.as_ref().and_then(|m| m.user_id) {
        refresh(slug, uid).await;
    }
    let display = meta.and_then(|m| m.username);

    let mut set = EmoteSet::new();
    if let Ok(s) = store().lock() {
        if let Some(c) = s.get(&slug.to_lowercase()) {
            set.seven_tv = c
                .map
                .iter()
                .map(|(name, e)| Emote {
                    id: e.id.clone(),
                    name: name.clone(),
                    url: e.url.clone(),
                    provider: EmoteProvider::SevenTV,
                    is_zero_width: Some(e.zero_width),
                    local_url: None,
                    emote_type: None,
                    owner_id: None,
                    owner_name: e.owner_name.clone(),
                    original_name: e.original_name.clone(),
                    owner_ref: e.owner_ref.clone(),
                    modifier_flags: None,
                    ffz_sub_only: None,
                    animated: None,
                    width: None,
                    height: None,
                    is_unlisted: e.is_unlisted,
                })
                .collect();
        }
    }
    // Kick's own native emotes (channel sub set + Global + Emojis). The set label
    // rides along in `emote_type` so the picker groups them under section headers.
    if let Ok(s) = native_store().lock() {
        if let Some(list) = s.get(&slug.to_lowercase()) {
            set.kick = list
                .emotes
                .iter()
                .map(|e| Emote {
                    id: e.id.clone(),
                    name: e.name.clone(),
                    url: format!("https://files.kick.com/emotes/{}/fullsize", e.id),
                    provider: EmoteProvider::Kick,
                    is_zero_width: Some(false),
                    local_url: None,
                    emote_type: Some(kick_set_label(&e.set, slug, display.as_deref())),
                    owner_id: None,
                    owner_name: None,
                    original_name: None,
                    owner_ref: None,
                    modifier_flags: None,
                    ffz_sub_only: None,
                    animated: None,
                    width: None,
                    height: None,
                    is_unlisted: false,
                })
                .collect();
        }
    }
    set
}

/// Wait for a Kick channel to finish resolving before building its emote set, so a
/// picker/add fetch issued right after the channel is added doesn't read empty
/// caches and cache an empty set. Async-sleeps, never blocks a thread.
///
/// Two phases: first wait for the channel chrome (`channel_meta`, ~10s cap) — that
/// is the moment the resolve landed — then, since native emotes are reported on a
/// separate, slightly later round-trip, give them a brief window (~4s) to arrive.
/// Real channels always carry the Global + Emoji sets, so phase 2 normally returns
/// the instant they land.
async fn wait_for_resolve(slug: &str) -> Option<super::kick::KickChannelMeta> {
    let mut meta = None;
    for _ in 0..50 {
        if let Some(m) = super::kick::channel_meta(slug) {
            meta = Some(m);
            break;
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
    if meta.is_some() {
        for _ in 0..20 {
            if native_present(slug) {
                break;
            }
            tokio::time::sleep(Duration::from_millis(200)).await;
        }
    }
    meta
}

/// Whether the channel's native emotes have been stored (the separate, post-chrome
/// resolver report has landed).
fn native_present(slug: &str) -> bool {
    native_store()
        .lock()
        .map(|s| s.contains_key(&slug.to_lowercase()))
        .unwrap_or(false)
}

/// The picker section header for a Kick emote set. Kick names the Global/Emoji
/// sets ("Global"/"Emojis") but gives the channel set only its numeric channel id,
/// so swap a numeric (or empty) label for the channel's display name.
fn kick_set_label(raw: &str, slug: &str, display: Option<&str>) -> String {
    if raw.is_empty() || raw.chars().all(|c| c.is_ascii_digit()) {
        return display
            .map(String::from)
            .unwrap_or_else(|| if raw.is_empty() { slug.to_string() } else { raw.to_string() });
    }
    raw.to_string()
}

//// Fetch + cache a Kick channel's 7TV emotes (channel set over globals). Safe to
/// call repeatedly — it self-throttles to the TTL. Spawned during channel resolve
/// once the numeric Kick `user_id` is known.
pub async fn refresh(slug: &str, user_id: u64) {
    refresh_inner(slug, user_id, Mode::Normal).await;
}

/// Refetch right away after a live 7TV edit, skipping the TTL. The cached set
/// keeps serving while the fetch runs (dropping it first left every 7TV word
/// in this chat as text for as long as the fetch took, up to 90 s), and it is
/// replaced, smaller or not, only by a whole answer: a removal must land,
/// a failed fetch must not wipe the set.
pub async fn refresh_after_edit(slug: &str, user_id: u64) {
    refresh_inner(slug, user_id, Mode::LiveEdit).await;
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Mode {
    /// Channel resolve or the picker: throttled to the TTL.
    Normal,
    /// A live 7TV edit: right away.
    LiveEdit,
    /// The background retry of a partial table: right away, and it starts no
    /// other loop.
    Retry,
}

/// One fetch of the channel's table and what it did with it. True when the
/// answer was whole.
async fn refresh_inner(slug: &str, user_id: u64, mode: Mode) -> bool {
    let slug = slug.to_lowercase();
    // No set in memory yet (first use this run): seed the saved one so this
    // chat parses 7TV words from its first message, marked stale so the fetch
    // below still runs. Only whole answers are ever saved.
    if let Ok(mut s) = store().lock() {
        if !s.contains_key(&slug) {
            if let Some(map) = crate::services::emote_set_cache::load_provider::<HashMap<String, KickEmote>>("kick7tv", &slug) {
                log::debug!("[Kick] seeded {} 7TV emote(s) for {} from disk", map.len(), slug);
                let stale = Instant::now().checked_sub(TTL).unwrap_or_else(Instant::now);
                s.insert(slug.clone(), ChannelEmotes { map, fetched_at: stale, standing: Standing::Saved });
            }
        }
    }
    if mode == Mode::Normal {
        if let Ok(s) = store().lock() {
            if let Some(c) = s.get(&slug) {
                if c.fetched_at.elapsed() < TTL {
                    return c.standing == Standing::Whole;
                }
            }
        }
    }

    let client = crate::services::http::client_unbounded();
    let (map, whole) = fetch_table(&client, user_id).await;
    let count = map.len();

    let install = install_table(&slug, map, whole);
    if install == (Install::Replace { save: true }) {
        if let Ok(s) = store().lock() {
            if let Some(c) = s.get(&slug) {
                crate::services::emote_set_cache::save_provider("kick7tv", &slug, &c.map);
            }
        }
    }

    if install != Install::Keep {
        log::info!("[Kick] 7TV emotes for {slug} (user {user_id}): {count} loaded{}", if whole { "" } else { " (partial)" });
        repair_rows(&slug, whole).await;
    }
    if !in_use(&slug) {
        evict_idle();
    }
    if !whole {
        log::warn!("[Kick] 7TV channel set for {} did not fully resolve; retrying in the background", slug);
        if mode != Mode::Retry {
            spawn_retries(slug, user_id);
        }
    }
    whole
}

/// Puts a fetched table in place, or keeps the held one (`table_repair::decide`).
/// A partial table is used only while nothing better is held; whatever is
/// kept stops counting toward the TTL, since its retry loop fetches it again.
fn install_table(slug: &str, map: HashMap<String, KickEmote>, whole: bool) -> Install {
    let Ok(mut s) = store().lock() else { return Install::Keep };
    let count = map.len();
    let held = s.get(slug).map(|c| (c.standing, c.map.len()));
    let install = table_repair::decide(held, whole, count);
    match install {
        Install::Replace { .. } => {
            let standing = if whole { Standing::Whole } else { Standing::Partial };
            s.insert(slug.to_string(), ChannelEmotes { map, fetched_at: Instant::now(), standing });
        }
        Install::Keep => {
            if let Some(c) = s.get_mut(slug) {
                c.fetched_at = Instant::now();
            }
            log::debug!(
                "[Kick] 7TV refresh for {} was partial ({} emotes); keeping the held set ({})",
                slug,
                count,
                held.map(|(_, len)| len).unwrap_or(0)
            );
        }
    }
    install
}

/// Fetches the channel's 7TV table: the globals with the channel's set over
/// them. Whole only when every part answered; a 404 for the channel means it
/// is not on 7TV, which is a whole answer (the globals alone).
async fn fetch_table(client: &reqwest::Client, user_id: u64) -> (HashMap<String, KickEmote>, bool) {
    let mut map: HashMap<String, KickEmote> = HashMap::new();
    // Globals first so the channel set overrides on name collisions.
    let globals_ok = match table_repair::get_json(client, "https://7tv.io/v3/emote-sets/global", SEVENTV_TIMEOUT).await {
        Ok(Some(v)) => {
            collect_emotes(&v, "/emotes", &mut map);
            true
        }
        _ => false,
    };
    let chan_url = format!("https://7tv.io/v3/users/kick/{user_id}");
    let channel_ok = match table_repair::get_json(client, &chan_url, SEVENTV_TIMEOUT).await {
        Err(()) => false,
        // Not on 7TV: final.
        Ok(None) => true,
        Ok(Some(user)) => {
            if user.pointer("/emote_set/emotes").and_then(|e| e.as_array()).is_some() {
                // Inline set (pre-change payload).
                collect_emotes(&user, "/emote_set/emotes", &mut map);
                true
            } else if let Some(set_id) = emote_service::seventv_active_set_id(&user) {
                // Post-change payload: fetch the active set by id.
                let set_url = format!("https://7tv.io/v3/emote-sets/{set_id}");
                match table_repair::get_json(client, &set_url, SEVENTV_TIMEOUT).await {
                    Ok(Some(v)) => {
                        collect_emotes(&v, "/emotes", &mut map);
                        true
                    }
                    _ => false,
                }
            } else {
                // On 7TV with no active set.
                true
            }
        }
    };
    (map, globals_ok && channel_ok)
}

/// Fetches a partial table again in the background while the chat is open.
fn spawn_retries(slug: String, user_id: u64) {
    let open = slug.clone();
    let key = slug.clone();
    table_repair::spawn(&RETRYING, key, move || in_use(&open), move || {
        let slug = slug.clone();
        async move { refresh_inner(&slug, user_id, Mode::Retry).await }
    });
}

/// Bakes the held rows again with the channel's current table and patches the
/// ones that changed.
async fn repair_rows(slug: &str, whole: bool) {
    if HELD.len(slug) == 0 {
        return;
    }
    let table = store().lock().ok().and_then(|s| s.get(slug).map(|c| c.map.clone()));
    let Some(table) = table else { return };
    let patches = HELD.repair(slug, whole, |segments| table_repair::bake(segments, |word| baked(&table, word)));
    table_repair::send_patches(patches).await;
}

fn baked(table: &HashMap<String, KickEmote>, word: &str) -> Option<table_repair::Baked> {
    table.get(word).map(|e| table_repair::Baked {
        id: e.id.clone(),
        url: e.url.clone(),
        zero_width: e.zero_width,
        is_unlisted: e.is_unlisted,
    })
}

fn collect_emotes(v: &Value, pointer: &str, map: &mut HashMap<String, KickEmote>) {
    let Some(emotes) = v.pointer(pointer).and_then(|e| e.as_array()) else {
        return;
    };
    for e in emotes {
        let (Some(name), Some(id)) = (
            e.get("name").and_then(|x| x.as_str()),
            e.get("id").and_then(|x| x.as_str()),
        ) else {
            continue;
        };
        // Zero-width flag (bit 256) lives on the emote data; fall back to the
        // active-emote flags.
        let flags = e
            .pointer("/data/flags")
            .and_then(|x| x.as_i64())
            .or_else(|| e.get("flags").and_then(|x| x.as_i64()))
            .unwrap_or(0);
        map.insert(
            name.to_string(),
            KickEmote {
                id: id.to_string(),
                url: format!("https://cdn.7tv.app/emote/{id}/2x.webp"),
                zero_width: (flags & 256) == 256,
                owner_name: e
                    .pointer("/data/owner/display_name")
                    .and_then(|x| x.as_str())
                    .filter(|s| !s.is_empty())
                    .map(str::to_string),
                original_name: e
                    .pointer("/data/name")
                    .and_then(|x| x.as_str())
                    .filter(|own| !own.is_empty() && *own != name)
                    .map(str::to_string),
                owner_ref: e.pointer("/data/owner/id").and_then(|x| x.as_str()).map(str::to_string),
                is_unlisted: emote_service::seventv_is_unlisted(e.get("data").unwrap_or(e)),
            },
        );
    }
}

/// Fetch a channel's native Kick emotes over plain HTTP.
///
/// `kick.com/emotes/{slug}` was long treated as reachable only from a browser
/// page context, but the edge is keying on Chrome's client hints rather than on
/// being a real browser — send those and it answers normally. Returns None on
/// any failure so the caller can fall back to the webview resolver.
pub async fn fetch_native_via_http(slug: &str) -> Option<Vec<KickNativeEmoteEntry>> {
    let url = format!("https://kick.com/emotes/{}", slug);
    let resp = crate::services::providers::kick::browser_get(&url, slug).await?;
    let sets: Value = resp.json().await.ok()?;
    let arr = sets.as_array()?.clone();

    let mut out = Vec::new();
    for set in arr {
        let label = set
            .get("name")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| "Emotes".to_string());
        if let Some(emotes) = set.get("emotes").and_then(|v| v.as_array()) {
            for e in emotes {
                let (Some(id), Some(name)) = (e.get("id"), e.get("name").and_then(|v| v.as_str()))
                else {
                    continue;
                };
                let id = id
                    .as_str()
                    .map(|s| s.to_string())
                    .or_else(|| id.as_u64().map(|n| n.to_string()));
                if let Some(id) = id {
                    out.push(KickNativeEmoteEntry {
                        id,
                        name: name.to_string(),
                        set: label.clone(),
                    });
                }
            }
        }
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seed(slug: &str) {
        store_native(
            slug,
            vec![
                KickNativeEmoteEntry {
                    id: "37225".into(),
                    name: "KEKW".into(),
                    set: "Global".into(),
                },
                KickNativeEmoteEntry {
                    id: "42".into(),
                    name: "kekw".into(),
                    set: "Global".into(),
                },
            ],
        );
    }

    fn table(names: &[(&str, &str)]) -> HashMap<String, KickEmote> {
        names
            .iter()
            .map(|(name, id)| {
                (
                    name.to_string(),
                    KickEmote {
                        id: id.to_string(),
                        url: format!("https://cdn.7tv.app/emote/{id}/2x.webp"),
                        zero_width: false,
                        owner_name: None,
                        original_name: None,
                        owner_ref: None,
                        is_unlisted: false,
                    },
                )
            })
            .collect()
    }

    fn standing(slug: &str) -> Option<(Standing, usize)> {
        store().lock().unwrap().get(slug).map(|c| (c.standing, c.map.len()))
    }

    /// A row as the Kick parser leaves it: 7TV words the table knew are emotes,
    /// the rest text, and a `[emote:id:name]` token a Kick emote.
    fn row(id: &str, slug: &str, body: &str) -> ChatMessage {
        use crate::models::chat_layout::MessageSegment;
        let mut segments = Vec::new();
        for (i, word) in body.split(' ').enumerate() {
            let sep = if i == 0 { "" } else { " " };
            if let Some(inner) = word.strip_prefix("[emote:").and_then(|w| w.strip_suffix(']')) {
                let (eid, name) = inner.split_once(':').unwrap();
                if !sep.is_empty() {
                    segments.push(MessageSegment::Text { content: sep.to_string() });
                }
                segments.push(MessageSegment::Emote {
                    content: name.to_string(),
                    emote_id: Some(eid.to_string()),
                    emote_url: format!("https://files.kick.com/emotes/{eid}/fullsize"),
                    is_zero_width: None,
                    modifier_flags: None,
                    is_personal: None,
                    local_path: None,
                    is_unlisted: false,
                });
            } else if let Some(e) = lookup(slug, word) {
                if !sep.is_empty() {
                    segments.push(MessageSegment::Text { content: sep.to_string() });
                }
                segments.push(MessageSegment::Emote {
                    content: word.to_string(),
                    emote_id: Some(e.id),
                    emote_url: e.url,
                    is_zero_width: Some(false),
                    modifier_flags: None,
                    is_personal: None,
                    local_path: None,
                    is_unlisted: e.is_unlisted,
                });
            } else {
                segments.push(MessageSegment::Text { content: format!("{sep}{word}") });
            }
        }
        let mut msg: ChatMessage = serde_json::from_value(serde_json::json!({
            "id": id,
            "user_id": "1",
            "username": "a",
            "display_name": "A",
            "color": null,
            "badges": [],
            "timestamp": "",
            "content": body,
            "tags": {},
            "provider": "kick",
            "channel": format!("kick:{slug}"),
        }))
        .expect("a row");
        msg.segments = segments;
        msg
    }

    #[test]
    fn a_partial_table_never_replaces_the_saved_copy() {
        let slug = "kick_rule1_saved";
        store().lock().unwrap().insert(
            slug.to_string(),
            ChannelEmotes {
                map: table(&[("OMEGALUL", "chan1"), ("EZ", "glob1")]),
                fetched_at: Instant::now(),
                standing: Standing::Saved,
            },
        );
        // The channel lookup failed: globals only. Kept out; the saved copy stays.
        assert_eq!(install_table(slug, table(&[("EZ", "glob1")]), false), Install::Keep);
        assert_eq!(standing(slug), Some((Standing::Saved, 2)));
        // A whole answer replaces it, smaller or not, and is the one saved.
        assert_eq!(install_table(slug, table(&[("EZ", "glob1")]), true), Install::Replace { save: true });
        assert_eq!(standing(slug), Some((Standing::Whole, 1)));
    }

    #[test]
    fn a_partial_table_serves_only_when_nothing_is_held_and_is_never_saved() {
        let slug = "kick_rule1_empty";
        assert_eq!(install_table(slug, table(&[("EZ", "glob1")]), false), Install::Replace { save: false });
        assert_eq!(standing(slug), Some((Standing::Partial, 1)));
        // A later partial answer that is no fuller changes nothing.
        assert_eq!(install_table(slug, table(&[("EZ", "glob1")]), false), Install::Keep);
        // A whole answer lands over the partial one.
        assert_eq!(
            install_table(slug, table(&[("EZ", "glob1"), ("OMEGALUL", "chan1")]), true),
            Install::Replace { save: true }
        );
        assert_eq!(standing(slug), Some((Standing::Whole, 2)));
    }

    #[test]
    fn rows_parsed_before_the_whole_table_are_held_and_repaired_once_it_lands() {
        let slug = "kick_rule4";
        install_table(slug, table(&[("EZ", "glob1")]), false);
        let early = row("m1", slug, "EZ OMEGALUL [emote:37225:KEKW]");
        hold_row(&early);
        assert_eq!(HELD.len(slug), 1, "held while the table is partial");

        install_table(slug, table(&[("EZ", "glob1"), ("OMEGALUL", "chan1")]), true);
        let whole = store().lock().unwrap().get(slug).map(|c| c.map.clone()).unwrap();
        let patches = HELD.repair(slug, true, |s| table_repair::bake(s, |w| baked(&whole, w)));
        let rows = patches.get(&format!("kick:{slug}")).expect("patched in its own chat");
        assert_eq!(rows.len(), 1);
        let segments = rows[0]["segments"].as_array().unwrap();
        let emotes: Vec<&str> = segments
            .iter()
            .filter(|s| s["type"] == "emote")
            .map(|s| s["emote_id"].as_str().unwrap())
            .collect();
        assert_eq!(emotes, vec!["glob1", "chan1", "37225"], "the 7TV word baked, the Kick emote kept");
        assert_eq!(HELD.len(slug), 0);

        // Once whole, new rows parse right and are not held.
        hold_row(&row("m2", slug, "OMEGALUL"));
        assert_eq!(HELD.len(slug), 0);
    }

    #[test]
    fn leaving_the_chat_stops_its_retries_and_drops_its_held_rows() {
        let slug = "kick_rule3_release";
        in_use_set().lock().unwrap().insert(slug.to_string());
        hold_row(&row("m1", slug, "OMEGALUL"));
        assert!(in_use(slug));
        assert_eq!(HELD.len(slug), 1, "no table yet: held");
        release("KICK_RULE3_RELEASE");
        assert!(!in_use(slug), "the retry loop sees the chat is gone");
        assert_eq!(HELD.len(slug), 0);
    }

    #[tokio::test]
    async fn fetching_a_channels_emotes_does_not_mark_its_chat_open() {
        let slug = "kick_resolve_only";
        install_table(slug, table(&[("EZ", "glob1")]), true);
        refresh(slug, 1).await;
        assert!(!is_open(slug), "a resolve or the picker is not an open chat");
        open("KICK_RESOLVE_ONLY");
        refresh(slug, 1).await;
        assert!(is_open(slug));
        release(slug);
        refresh(slug, 1).await;
        assert!(!is_open(slug), "a resolve finishing after the chat was left does not bring it back");
    }

    #[test]
    fn tokenizes_exact_native_names_only() {
        seed("chan_exact");
        // Exact match is tokenized; the differently-cased entry keeps its own id,
        // proving the lookup is case-sensitive rather than first-wins.
        assert_eq!(
            inline_native_emotes("chan_exact", "KEKW"),
            "[emote:37225:KEKW]"
        );
        assert_eq!(inline_native_emotes("chan_exact", "kekw"), "[emote:42:kekw]");
        // A name that only differs by case from both entries is left alone.
        assert_eq!(inline_native_emotes("chan_exact", "KeKw"), "KeKw");
        // Substrings inside a larger word must not be rewritten.
        assert_eq!(inline_native_emotes("chan_exact", "KEKWow"), "KEKWow");
    }

    #[test]
    fn preserves_surrounding_text_and_whitespace() {
        seed("chan_ws");
        assert_eq!(
            inline_native_emotes("chan_ws", "hello  KEKW\tworld\n"),
            "hello  [emote:37225:KEKW]\tworld\n"
        );
    }

    #[test]
    fn leaves_already_tokenized_and_unknown_channels_untouched() {
        seed("chan_tok");
        // An existing token must not be re-wrapped.
        assert_eq!(
            inline_native_emotes("chan_tok", "[emote:37225:KEKW]"),
            "[emote:37225:KEKW]"
        );
        // No stored set for the slug: pass the text through verbatim.
        assert_eq!(inline_native_emotes("never_resolved", "KEKW"), "KEKW");
    }

    #[test]
    fn collect_emotes_extracts_unlisted_and_deserializes_legacy_seeds() {
        let doc = serde_json::json!({
            "emotes": [
                { "id": "u1", "name": "UnlistedKick", "data": { "listed": false, "flags": 0 } },
                { "id": "l1", "name": "ListedKick", "data": { "listed": true, "flags": 0 } }
            ]
        });
        let mut map = HashMap::new();
        collect_emotes(&doc, "/emotes", &mut map);
        assert!(map.get("UnlistedKick").unwrap().is_unlisted);
        assert!(!map.get("ListedKick").unwrap().is_unlisted);

        let legacy: KickEmote = serde_json::from_value(serde_json::json!({
            "id": "old1",
            "url": "https://cdn.7tv.app/emote/old1/2x.webp",
            "zero_width": false
        }))
        .unwrap();
        assert!(!legacy.is_unlisted);
    }
}

