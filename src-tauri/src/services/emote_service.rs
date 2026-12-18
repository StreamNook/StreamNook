use anyhow::Result;
use log::{debug, error, warn};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tokio::sync::RwLock;

const CLIENT_ID: &str = env!("TWITCH_APP_CLIENT_ID");

// 7TV API circuit breaker. The 7TV API (the endpoint that lists a channel's
// emotes) has been getting overloaded; when it starts failing we stop hammering
// it. Exhausting retries on a 7TV request opens the circuit for a cooldown so
// subsequent 7TV calls fail fast (no waiting on 10s timeouts) instead of grinding
// a bulk prefetch scan to a halt; a success closes it immediately. Shared by the
// live picker and the AFK prefetch.
static SEVENTV_CIRCUIT_OPEN_UNTIL: AtomicU64 = AtomicU64::new(0); // unix secs; 0 = closed
static SEVENTV_CONSECUTIVE_FAILS: AtomicU32 = AtomicU32::new(0);
const SEVENTV_CIRCUIT_COOLDOWN_SECS: u64 = 60;
const SEVENTV_CIRCUIT_FAIL_THRESHOLD: u32 = 3;

fn unix_now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// True if the 7TV API circuit is currently open (recent repeated failures). The
/// prefetch reads this after scanning to know the emote counts are incomplete.
pub fn seventv_circuit_open() -> bool {
    unix_now_secs() < SEVENTV_CIRCUIT_OPEN_UNTIL.load(Ordering::Relaxed)
}

/// Record a successful 7TV response, clearing consecutive failure count and
/// closing any open circuit breaker immediately (SN-576).
fn record_seventv_success() {
    SEVENTV_CONSECUTIVE_FAILS.store(0, Ordering::Relaxed);
    SEVENTV_CIRCUIT_OPEN_UNTIL.store(0, Ordering::Relaxed);
}

/// Record a 7TV outage/failure across both `get_with_retry` and
/// `get_seventv_document`. Opens the global 60s circuit only after
/// `SEVENTV_CIRCUIT_FAIL_THRESHOLD` consecutive failures so a single transient
/// blip never drops 7TV emotes across every channel (SN-576).
fn record_seventv_failure() {
    let fails = SEVENTV_CONSECUTIVE_FAILS.fetch_add(1, Ordering::Relaxed) + 1;
    if fails >= SEVENTV_CIRCUIT_FAIL_THRESHOLD {
        SEVENTV_CONSECUTIVE_FAILS.store(0, Ordering::Relaxed);
        SEVENTV_CIRCUIT_OPEN_UNTIL.store(
            unix_now_secs() + SEVENTV_CIRCUIT_COOLDOWN_SECS,
            Ordering::Relaxed,
        );
    }
}

/// Budget for one channel document (a user's connection document or an emote
/// set). Sized for what those are: kathi's set is a 14 MB document 7TV takes
/// 5.6 to 8 s to produce (measured 2026-09-07). Nothing on a critical path
/// waits on this since 2026-08-29 (chat is disk-first and the refresh is
/// spawned), so it can afford Chatterino7's 20 to 25 s rather than the 4 s cap
/// that guards the small calls.
const SEVENTV_DOCUMENT_TIMEOUT: Duration = Duration::from_secs(25);

/// A channel document's body may keep arriving this long after 7TV started
/// answering; it fails only when no bytes come for [`SEVENTV_DOCUMENT_IDLE`].
const SEVENTV_DOCUMENT_CAP: Duration = Duration::from_secs(120);
const SEVENTV_DOCUMENT_IDLE: Duration = Duration::from_secs(10);

/// Read a 7TV document body as JSON, giving up only when no bytes arrive for
/// [`SEVENTV_DOCUMENT_IDLE`]. A whole-document deadline failed large sets on
/// slow phone links that were still downloading.
async fn read_seventv_json(mut resp: reqwest::Response) -> Result<serde_json::Value> {
    let mut body: Vec<u8> = Vec::new();
    loop {
        match tokio::time::timeout(SEVENTV_DOCUMENT_IDLE, resp.chunk()).await {
            Ok(Ok(Some(chunk))) => body.extend_from_slice(&chunk),
            Ok(Ok(None)) => break,
            Ok(Err(e)) => return Err(e.into()),
            Err(_) => anyhow::bail!(
                "no bytes for {}s after {} bytes",
                SEVENTV_DOCUMENT_IDLE.as_secs(),
                body.len()
            ),
        }
    }
    Ok(serde_json::from_slice(&body)?)
}

// Channel-independent 7TV data (the global set) cached process-wide, so a
// channel join or a prefetch-scan worker does not re-fetch it.
// Serve-stale-on-error: when 7TV is down an expired copy still beats an empty
// picker.
//
// Trending deliberately does NOT live here. It is a discovery list, not an
// emote layer: merged into a channel dictionary and deduped by id it replaces
// the channel's own alias with the trending row for the same emote, and makes
// chat render emotes nobody else in the room can see.
const SEVENTV_SHARED_TTL: Duration = Duration::from_secs(3600);

type SharedEmoteCache = RwLock<Option<(Instant, Vec<Emote>)>>;

static SEVENTV_GLOBALS_CACHE: OnceLock<SharedEmoteCache> = OnceLock::new();

fn seventv_globals_cache() -> &'static SharedEmoteCache {
    SEVENTV_GLOBALS_CACHE.get_or_init(|| RwLock::new(None))
}

// The BTTV and FFZ global sets, cached the same way. Fetching them once per
// channel turned a scan of a hundred follows into two hundred global requests
// inside two minutes; both APIs answer that with errors, and every channel
// scanned during the burst lost its BTTV and FFZ rows.
static BTTV_GLOBALS_CACHE: OnceLock<SharedEmoteCache> = OnceLock::new();
static FFZ_GLOBALS_CACHE: OnceLock<SharedEmoteCache> = OnceLock::new();

fn bttv_globals_cache() -> &'static SharedEmoteCache {
    BTTV_GLOBALS_CACHE.get_or_init(|| RwLock::new(None))
}

fn ffz_globals_cache() -> &'static SharedEmoteCache {
    FFZ_GLOBALS_CACHE.get_or_init(|| RwLock::new(None))
}

/// The last known 7TV global set, any age (empty if never fetched). Delta
/// application needs it to restore a global whose name a channel row stopped
/// shadowing; a stale copy is fine for that, globals change rarely.
pub(crate) async fn seventv_globals_snapshot() -> Vec<Emote> {
    shared_cache_any(seventv_globals_cache())
        .await
        .unwrap_or_default()
}

/// Fresh hit -> Some(clone). Stale/empty -> None (caller fetches, then stores).
async fn shared_cache_fresh(cache: &'static SharedEmoteCache) -> Option<Vec<Emote>> {
    let guard = cache.read().await;
    match guard.as_ref() {
        Some((at, v)) if at.elapsed() < SEVENTV_SHARED_TTL => Some(v.clone()),
        _ => None,
    }
}

/// Stale fallback for a failed fetch (any age beats nothing).
async fn shared_cache_any(cache: &'static SharedEmoteCache) -> Option<Vec<Emote>> {
    cache.read().await.as_ref().map(|(_, v)| v.clone())
}

async fn shared_cache_store(cache: &'static SharedEmoteCache, v: Vec<Emote>) {
    *cache.write().await = Some((Instant::now(), v));
}

// The two 7TV ids the EventAPI subscribes with per channel (active emote set
// id, 7TV user id), captured from the channel document the emote fetch already
// parsed. Replaces a cache of the whole document (14 MB on a large channel,
// held for 60 s) whose only reader wanted these two strings. A miss falls back
// to one small v4 GQL lookup in the EventAPI, never to the document.
const SEVENTV_IDS_TTL: Duration = Duration::from_secs(600);

#[derive(Clone, Debug, Default)]
pub(crate) struct SeventvIds {
    pub emote_set_id: Option<String>,
    /// The 7TV user id (`/user/id` in the channel document), NOT the platform
    /// id at the document root. The presence endpoint takes this one; the
    /// platform id gets a 400 (measured 2026-09-07).
    pub user_id: Option<String>,
}

type SeventvIdCache = RwLock<HashMap<String, (Instant, SeventvIds)>>;

static SEVENTV_IDS: OnceLock<SeventvIdCache> = OnceLock::new();

fn seventv_ids() -> &'static SeventvIdCache {
    SEVENTV_IDS.get_or_init(|| RwLock::new(HashMap::new()))
}

pub(crate) async fn seventv_ids_cached(channel_id: &str) -> Option<SeventvIds> {
    let map = seventv_ids().read().await;
    map.get(channel_id)
        .filter(|(at, _)| at.elapsed() < SEVENTV_IDS_TTL)
        .map(|(_, ids)| ids.clone())
}

pub(crate) async fn seventv_ids_store(channel_id: &str, ids: SeventvIds) {
    let mut map = seventv_ids().write().await;
    map.retain(|_, v| v.0.elapsed() < SEVENTV_IDS_TTL);
    map.insert(channel_id.to_string(), (Instant::now(), ids));
}

/// Fetch a 7TV personal emote set by id and return only the emotes a 7TV
/// subscriber is approved to use in any channel. The 7TV EventAPI binds a user
/// to one of these sets via an EMOTE_SET entitlement; an emote counts as
/// personal-use only when its `data.state` carries "PERSONAL" (others are still
/// pending approval), so we filter on that exactly as the official client does.
/// One direct REST read by set id, parsed once into ready-to-render emotes.
///
/// None when the read failed, so the caller does not record a set it never
/// saw; an answer with no personal-use emotes is `Some` of an empty list.
pub async fn fetch_personal_emote_set(set_id: &str) -> Option<Vec<Emote>> {
    let url = format!("https://7tv.io/v3/emote-sets/{}", set_id);
    let resp = match crate::services::http::client()
        .get(&url)
        .timeout(Duration::from_secs(8))
        .send()
        .await
    {
        Ok(r) if r.status().is_success() => r,
        _ => return None,
    };
    let json: serde_json::Value = resp.json().await.ok()?;
    // A set with no emotes yet answers with no list at all.
    let arr = json
        .get("emotes")
        .and_then(|v| v.as_array())
        .map(|a| a.as_slice())
        .unwrap_or(&[]);
    Some(parse_personal_emotes(arr))
}

/// The personal-use emotes of a 7TV emote set's `emotes` list, as ready-to-
/// render emotes. Each URL follows the files the emote's `host.files` lists.
fn parse_personal_emotes(arr: &[serde_json::Value]) -> Vec<Emote> {
    let mut out = Vec::new();
    for active in arr {
        let data = active.get("data").unwrap_or(active);

        let is_personal = data
            .get("state")
            .and_then(|v| v.as_array())
            .map(|st| st.iter().any(|s| s.as_str() == Some("PERSONAL")))
            .unwrap_or(false);
        if !is_personal {
            continue;
        }

        let id = data
            .get("id")
            .or_else(|| active.get("id"))
            .and_then(|v| v.as_str());
        let name = active.get("name").and_then(|v| v.as_str());
        if let (Some(id), Some(name)) = (id, name) {
            let active_flags = active
                .get("flags")
                .and_then(|v| v.as_i64())
                .unwrap_or(0);
            let data_flags = data
                .get("flags")
                .and_then(|v| v.as_i64())
                .unwrap_or(0);
            let width = data
                .pointer("/host/files/0/width")
                .and_then(|v| v.as_u64())
                .map(|v| v as u32);
            let height = data
                .pointer("/host/files/0/height")
                .and_then(|v| v.as_u64())
                .map(|v| v as u32);
            let owner_name = data
                .pointer("/owner/display_name")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let animated = data.get("animated").and_then(|v| v.as_bool());
            let original_name = seventv_original_name(data, name);
            let owner_ref = seventv_owner_ref(data);
            out.push(Emote {
                id: id.to_string(),
                name: name.to_string(),
                url: format!(
                    "https://cdn.7tv.app/emote/{}/{}",
                    id,
                    seventv_file_name(data)
                ),
                provider: EmoteProvider::SevenTV,
                is_zero_width: Some((active_flags & 1) == 1 || (data_flags & 256) == 256),
                local_url: None,
                emote_type: None,
                owner_id: None,
                width,
                height,
                owner_name,
                original_name,
                owner_ref,
                modifier_flags: None,
                ffz_sub_only: None,
                animated,
                is_unlisted: seventv_is_unlisted(data),
            });
        }
    }
    out
}

pub(crate) fn seventv_is_unlisted(data: &serde_json::Value) -> bool {
    data.get("listed").and_then(|v| v.as_bool()) == Some(false)
}

/// Active emote-set id from a `/v3/users/:platform/:id` payload. Reads the
/// root `emote_set_id` (the field that survives 7TV's removal of the inline
/// `emote_set` object), falling back to `/emote_set/id` for legacy payloads.
/// Shared by every consumer of that endpoint so the detection cannot drift.
pub(crate) fn seventv_active_set_id(json: &serde_json::Value) -> Option<String> {
    json.get("emote_set_id")
        .and_then(|v| v.as_str())
        .or_else(|| json.pointer("/emote_set/id").and_then(|v| v.as_str()))
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
}

/// The channel owner's 7TV user id from a `/v3/users/:platform/:id` payload.
/// The document root is the CONNECTION, whose `id` is the platform id; the 7TV
/// user id sits under `user.id`. (Measured 2026-09-07: the presence endpoint
/// answers 400 to the platform id and 200 to this one.)
pub(crate) fn seventv_user_id_from_payload(json: &serde_json::Value) -> Option<String> {
    json.pointer("/user/id")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
}

/// Compose a channel's 7TV dictionary: every row of the channel's own set, in
/// set order, then the globals whose names the channel did not take.
///
/// Keyed by NAME and nothing else. 7TV keys a set entry by (emote id, alias),
/// so one emote legitimately appears under two names in one set, and deduping
/// by id destroys the second alias. A channel row shadows a global of the same
/// name, which is what 7TV's own client renders.
///
/// A repeated NAME within the channel set also happens, from legacy rows
/// predating 7TV's uniqueness rule. A name-keyed dictionary holds one row per
/// name and the LAST row wins: it is the newer add, it matches what the delta
/// path produces when an add takes an existing name (so initial and patched
/// compositions agree), and it is how 7TV's own client builds its maps. The
/// winner keeps the first occurrence's position so picker order stays stable.
pub(crate) fn compose_seventv(channel: Vec<Emote>, globals: &[Emote]) -> Vec<Emote> {
    let mut slot: HashMap<String, usize> = HashMap::with_capacity(channel.len() + globals.len());
    let mut out: Vec<Emote> = Vec::with_capacity(channel.len() + globals.len());
    for e in channel {
        match slot.get(&e.name) {
            Some(&i) => out[i] = e,
            None => {
                slot.insert(e.name.clone(), out.len());
                out.push(e);
            }
        }
    }
    for g in globals {
        if !slot.contains_key(&g.name) {
            slot.insert(g.name.clone(), out.len());
            out.push(g.clone());
        }
    }
    out
}

/// One change to a channel's 7TV set, as the EventAPI dispatches it.
#[derive(Debug, Clone, Default)]
pub(crate) struct SeventvSetDelta {
    /// `pushed`: full rows, already parsed.
    pub added: Vec<Emote>,
    /// `pulled`: (emote id, alias) of each removed row.
    pub removed: Vec<(String, String)>,
    /// `updated`: (emote id, old alias, new row). Covers renames and flag
    /// changes; the new row carries whatever changed.
    pub updated: Vec<(String, String, Emote)>,
}

/// A removed row, by the two things that identify it in a name-keyed set.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub(crate) struct RemovedRow {
    pub id: String,
    pub name: String,
}

/// What a delta actually changed in the COMPOSED dictionary: rows to drop and
/// rows to add, including any global a removal or rename stopped shadowing.
/// Windows apply this blindly; the precedence lives here, once.
#[derive(Debug, Clone, Default, Serialize)]
pub(crate) struct SeventvComposedDelta {
    pub added: Vec<Emote>,
    pub removed: Vec<RemovedRow>,
}

/// Apply a set delta to a composed dictionary in place, keeping the invariant
/// that it always equals `compose_seventv(channel, globals)`. Returns the rows
/// that changed so every other copy can be patched identically.
pub(crate) fn apply_seventv_delta(
    seven_tv: &mut Vec<Emote>,
    delta: &SeventvSetDelta,
    globals: &[Emote],
) -> SeventvComposedDelta {
    let mut out = SeventvComposedDelta::default();

    // Drop every row carrying `name` (and, when given, only rows with that id,
    // so a stale removal can never take out an emote that since took the name).
    fn drop_name(
        rows: &mut Vec<Emote>,
        name: &str,
        only_id: Option<&str>,
        out: &mut SeventvComposedDelta,
    ) {
        let mut i = 0;
        while i < rows.len() {
            let hit = rows[i].name == name && only_id.is_none_or(|id| rows[i].id == id);
            if hit {
                let gone = rows.remove(i);
                out.removed.push(RemovedRow {
                    id: gone.id,
                    name: gone.name,
                });
            } else {
                i += 1;
            }
        }
    }

    // A name the channel stopped using goes back to the global that carries it.
    fn restore_global(
        rows: &mut Vec<Emote>,
        name: &str,
        globals: &[Emote],
        out: &mut SeventvComposedDelta,
    ) {
        if rows.iter().any(|r| r.name == name) {
            return;
        }
        if let Some(g) = globals.iter().find(|g| g.name == name) {
            rows.push(g.clone());
            out.added.push(g.clone());
        }
    }

    for (id, old_name, row) in &delta.updated {
        drop_name(seven_tv, old_name, Some(id), &mut out);
        drop_name(seven_tv, &row.name, None, &mut out);
        seven_tv.push(row.clone());
        out.added.push(row.clone());
        if old_name != &row.name {
            restore_global(seven_tv, old_name, globals, &mut out);
        }
    }
    for (id, name) in &delta.removed {
        drop_name(seven_tv, name, Some(id), &mut out);
        restore_global(seven_tv, name, globals, &mut out);
    }
    for row in &delta.added {
        drop_name(seven_tv, &row.name, None, &mut out);
        seven_tv.push(row.clone());
        out.added.push(row.clone());
    }
    out
}

/// How long a journaled delta is kept once no fetch that began before it is
/// still in flight.
const SEVENTV_JOURNAL_KEEP: Duration = Duration::from_secs(10 * 60);

/// The most deltas held for one channel, whatever their age.
const SEVENTV_JOURNAL_MAX: usize = 256;

/// One applied delta, with the dictionary it was composed against.
struct JournaledDelta {
    seq: u64,
    at: Instant,
    delta: Arc<SeventvSetDelta>,
    globals: Arc<[Emote]>,
}

/// A channel's recent deltas, oldest first, and the chat room they belong to.
#[derive(Default)]
struct ChannelJournal {
    room: String,
    entries: std::collections::VecDeque<JournaledDelta>,
}

/// The 7TV deltas applied lately, per channel id, so a provider answer fetched
/// before an edit can be brought up to date before it is installed. Every
/// delta takes the next sequence number; a fetch notes the number current when
/// it begins and later replays the deltas numbered from it.
#[derive(Default)]
struct DeltaJournal {
    next_seq: u64,
    next_token: u64,
    channels: HashMap<String, ChannelJournal>,
    /// (token, first sequence number not yet seen) of each fetch in flight.
    in_flight: HashMap<String, Vec<(u64, u64)>>,
}

impl DeltaJournal {
    fn push(
        &mut self,
        channel_id: &str,
        room: &str,
        delta: &SeventvSetDelta,
        globals: &[Emote],
        now: Instant,
    ) {
        let seq = self.next_seq;
        self.next_seq += 1;
        let channel = self.channels.entry(channel_id.to_string()).or_default();
        channel.room = room.to_string();
        channel.entries.push_back(JournaledDelta {
            seq,
            at: now,
            delta: Arc::new(delta.clone()),
            globals: Arc::from(globals),
        });
        self.trim(now);
    }

    fn begin(&mut self, channel_id: &str) -> (u64, u64) {
        let token = self.next_token;
        self.next_token += 1;
        let start = self.next_seq;
        self.in_flight
            .entry(channel_id.to_string())
            .or_default()
            .push((token, start));
        (token, start)
    }

    fn end(&mut self, channel_id: &str, token: u64, now: Instant) {
        if let Some(open) = self.in_flight.get_mut(channel_id) {
            open.retain(|(t, _)| *t != token);
            if open.is_empty() {
                self.in_flight.remove(channel_id);
            }
        }
        self.trim(now);
    }

    /// The deltas numbered `since` or later, in the order applied, and the
    /// number the next delta will take.
    fn since(&self, channel_id: &str, since: u64) -> (Vec<(Arc<SeventvSetDelta>, Arc<[Emote]>)>, u64) {
        let pending: Vec<(Arc<SeventvSetDelta>, Arc<[Emote]>)> = self
            .channels
            .get(channel_id)
            .map(|c| {
                c.entries
                    .iter()
                    .filter(|e| e.seq >= since)
                    .map(|e| (e.delta.clone(), e.globals.clone()))
                    .collect()
            })
            .unwrap_or_default();
        (pending, self.next_seq)
    }

    /// Drops what no fetch can need: entries older than the keep time that no
    /// in-flight fetch began before, and anything past the per-channel cap.
    fn trim(&mut self, now: Instant) {
        let in_flight = &self.in_flight;
        self.channels.retain(|id, channel| {
            let oldest_open = in_flight
                .get(id)
                .and_then(|open| open.iter().map(|(_, start)| *start).min());
            while let Some(front) = channel.entries.front() {
                let protected = oldest_open.is_some_and(|start| front.seq >= start);
                let aged = now.saturating_duration_since(front.at) >= SEVENTV_JOURNAL_KEEP;
                if (aged && !protected) || channel.entries.len() > SEVENTV_JOURNAL_MAX {
                    channel.entries.pop_front();
                } else {
                    break;
                }
            }
            !channel.entries.is_empty()
        });
    }
}

fn seventv_journal() -> &'static std::sync::Mutex<DeltaJournal> {
    static JOURNAL: OnceLock<std::sync::Mutex<DeltaJournal>> = OnceLock::new();
    JOURNAL.get_or_init(Default::default)
}

/// Records a delta just applied to the chat room `room` of channel
/// `channel_id`. Called with the room's table locked, so a fetch installing
/// its answer sees every delta that reached the table it replaces.
pub(crate) fn journal_seventv_delta(
    channel_id: &str,
    room: &str,
    delta: &SeventvSetDelta,
    globals: &[Emote],
) {
    if let Ok(mut journal) = seventv_journal().lock() {
        journal.push(channel_id, room, delta, globals, Instant::now());
    }
}

/// The chat room a channel's last journaled delta was applied to.
fn journaled_room(channel_id: &str) -> Option<String> {
    seventv_journal()
        .lock()
        .ok()?
        .channels
        .get(channel_id)
        .map(|c| c.room.clone())
}

/// A provider fetch in flight for one channel. Deltas applied from the moment
/// it begins stay journaled until it is dropped.
pub(crate) struct RefreshWindow {
    channel_id: String,
    token: u64,
    start: u64,
}

impl RefreshWindow {
    /// The sequence number from which the deltas it has not seen are numbered.
    pub(crate) fn start(&self) -> u64 {
        self.start
    }
}

impl Drop for RefreshWindow {
    fn drop(&mut self) {
        if let Ok(mut journal) = seventv_journal().lock() {
            journal.end(&self.channel_id, self.token, Instant::now());
        }
    }
}

/// Notes that a fetch for `channel_id` is beginning.
pub(crate) fn begin_refresh_window(channel_id: &str) -> RefreshWindow {
    let (token, start) = seventv_journal()
        .lock()
        .map(|mut journal| journal.begin(channel_id))
        .unwrap_or((0, 0));
    RefreshWindow {
        channel_id: channel_id.to_string(),
        token,
        start,
    }
}

/// The part of `delta` that `rows` do not already show, so replaying a delta
/// onto rows that hold it changes nothing and moves nothing.
fn unapplied_part(rows: &[Emote], delta: &SeventvSetDelta) -> SeventvSetDelta {
    let same = |a: &Emote, b: &Emote| {
        a.id == b.id
            && a.name == b.name
            && a.url == b.url
            && a.is_zero_width == b.is_zero_width
            && a.is_unlisted == b.is_unlisted
    };
    SeventvSetDelta {
        added: delta
            .added
            .iter()
            .filter(|row| !rows.iter().any(|r| same(r, *row)))
            .cloned()
            .collect(),
        removed: delta
            .removed
            .iter()
            .filter(|(id, name)| rows.iter().any(|r| &r.id == id && &r.name == name))
            .cloned()
            .collect(),
        updated: delta
            .updated
            .iter()
            .filter(|(id, old, row)| {
                let in_place = rows.iter().any(|r| same(r, row));
                let old_gone = old == &row.name || !rows.iter().any(|r| &r.id == id && &r.name == old);
                !(in_place && old_gone)
            })
            .cloned()
            .collect(),
    }
}

/// Applies to `seven_tv` every journaled delta for `channel_id` numbered
/// `since` or later that it does not already show: adds win over an absent
/// row, removes over a present one, renames apply by emote id. Returns how many
/// changed something and the number the next delta will take, which a caller
/// that replays again later passes as its new `since`.
pub(crate) fn replay_seventv_journal(
    channel_id: &str,
    since: u64,
    seven_tv: &mut Vec<Emote>,
) -> (usize, u64) {
    let Ok(journal) = seventv_journal().lock() else {
        return (0, since);
    };
    let (pending, next) = journal.since(channel_id, since);
    drop(journal);
    let mut changed = 0;
    for (delta, globals) in pending {
        let needed = unapplied_part(seven_tv, &delta);
        if needed.added.is_empty() && needed.removed.is_empty() && needed.updated.is_empty() {
            continue;
        }
        apply_seventv_delta(seven_tv, &needed, &globals);
        changed += 1;
    }
    (changed, next)
}

/// Parse 7TV "active emote" objects (name at the root, full emote under `data`)
/// into ready-to-render Emotes. Both channel-set sources carry this shape: the
/// inline `emote_set.emotes` array (pre-change user payloads) and the
/// `/v3/emote-sets/{id}` endpoint (the post-change fetch).
/// The uploader's 7TV user id (their profile is `7tv.app/users/{id}`).
pub(crate) fn seventv_owner_ref(data: &serde_json::Value) -> Option<String> {
    data.pointer("/owner/id").and_then(|v| v.as_str()).filter(|s| !s.is_empty()).map(str::to_string)
}

/// A 7TV set entry's `name` is what the channel calls the emote; `data.name`
/// is the emote's own name. Some only when the two differ (an alias).
fn seventv_original_name(data: &serde_json::Value, shown: &str) -> Option<String> {
    data.get("name")
        .and_then(|v| v.as_str())
        .filter(|own| !own.is_empty() && *own != shown)
        .map(str::to_string)
}

/// The CDN file a 7TV emote's URL points at, chosen from its `host.files`: webp
/// before avif before any other format (an animated avif costs the page about
/// 3.8 MB of decoder memory), then the tier nearest to 1x. An emote still
/// processing lists no files, which keeps the default 1x webp.
fn seventv_file_name(emote_data: &serde_json::Value) -> String {
    const DEFAULT_FILE: &str = "1x.webp";
    let Some(files) = emote_data.pointer("/host/files").and_then(|v| v.as_array()) else {
        return DEFAULT_FILE.to_string();
    };
    files
        .iter()
        .filter_map(|f| f.get("name").and_then(|n| n.as_str()))
        .filter_map(|name| {
            let (stem, ext) = name.rsplit_once('.')?;
            let tier: u32 = stem.strip_suffix('x')?.parse().ok()?;
            let ext_rank = match ext {
                "webp" => 0,
                "avif" => 1,
                _ => 2,
            };
            Some(((ext_rank, tier.abs_diff(1), tier), name))
        })
        .min_by_key(|(rank, _)| *rank)
        .map(|(_, name)| name.to_string())
        .unwrap_or_else(|| DEFAULT_FILE.to_string())
}

pub(crate) fn parse_seventv_active_emotes(items: &[serde_json::Value]) -> Vec<Emote> {
    let mut out = Vec::new();
    for active_emote in items {
        let emote_data = active_emote.get("data").unwrap_or(active_emote);
        let emote_id = emote_data
            .get("id")
            .or_else(|| active_emote.get("id"))
            .and_then(|v| v.as_str());
        let name = active_emote.get("name").and_then(|v| v.as_str());
        if let (Some(id), Some(name)) = (emote_id, name) {
            let active_flags = active_emote
                .get("flags")
                .and_then(|v| v.as_i64())
                .unwrap_or(0);
            let data_flags = emote_data
                .get("flags")
                .and_then(|v| v.as_i64())
                .unwrap_or(0);
            let width = emote_data
                .pointer("/host/files/0/width")
                .and_then(|v| v.as_u64())
                .map(|v| v as u32);
            let height = emote_data
                .pointer("/host/files/0/height")
                .and_then(|v| v.as_u64())
                .map(|v| v as u32);
            let owner_name = emote_data
                .pointer("/owner/display_name")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let animated = emote_data.get("animated").and_then(|v| v.as_bool());
            let original_name = seventv_original_name(emote_data, name);
            let owner_ref = seventv_owner_ref(emote_data);
            out.push(Emote {
                id: id.to_string(),
                name: name.to_string(),
                url: format!(
                    "https://cdn.7tv.app/emote/{}/{}",
                    id,
                    seventv_file_name(emote_data)
                ),
                provider: EmoteProvider::SevenTV,
                is_zero_width: Some((active_flags & 1) == 1 || (data_flags & 256) == 256),
                local_url: None,
                emote_type: None,
                owner_id: None,
                width,
                height,
                owner_name,
                original_name,
                owner_ref,
                modifier_flags: None,
                ffz_sub_only: None,
                animated,
                is_unlisted: seventv_is_unlisted(emote_data),
            });
        }
    }
    out
}

// Modifier-emote flag bits carried by `Emote::modifier_flags` and by
// `MessageSegment::Emote`. Bits 0..17 are FrankerFaceZ's own, in FFZ's
// authoritative declaration order. Bits 18+ are ours, for BetterTTV effects
// that have no FFZ equivalent. Codes whose effect is genuinely identical
// share a bit rather than getting a duplicate.
//
// The renderer mirrors this table in `src/utils/emoteModifiers.ts`; the two
// are hand-kept in sync, which is what the exact-value unit tests below guard.
const MOD_HIDDEN: u32 = 1; // modifier draws no art of its own
const MOD_FLIP_X: u32 = 1 << 1;
const MOD_FLIP_Y: u32 = 1 << 2;
const MOD_CURSED: u32 = 1 << 14;
const MOD_NO_SPACE: u32 = 1 << 17; // eats the space before the target
/// Marker: this modifier attaches to the emote AFTER it, not before it.
/// BetterTTV modifiers are prefixes; FrankerFaceZ modifiers are suffixes.
const MOD_PREFIX: u32 = 1 << 18;
const MOD_BTTV_WIDE: u32 = 1 << 19;
const MOD_BTTV_ROTATE_L: u32 = 1 << 20;
const MOD_BTTV_ROTATE_R: u32 = 1 << 21;
const MOD_BTTV_PARTY: u32 = 1 << 22;
const MOD_BTTV_SHAKE: u32 = 1 << 23;

/// BetterTTV emote modifiers, mirroring `EMOTE_MODIFIERS` in BetterTTV's own
/// client. Every one is hidden and attaches forward. A `modifier: true` emote
/// whose code is NOT in this table renders as an ordinary emote, which is what
/// BetterTTV does with a code missing from its map.
const BTTV_MODIFIER_FLAGS: &[(&str, u32)] = &[
    ("w!", MOD_HIDDEN | MOD_PREFIX | MOD_BTTV_WIDE),
    ("h!", MOD_HIDDEN | MOD_PREFIX | MOD_FLIP_X),
    ("v!", MOD_HIDDEN | MOD_PREFIX | MOD_FLIP_Y),
    ("l!", MOD_HIDDEN | MOD_PREFIX | MOD_BTTV_ROTATE_L),
    ("r!", MOD_HIDDEN | MOD_PREFIX | MOD_BTTV_ROTATE_R),
    ("c!", MOD_HIDDEN | MOD_PREFIX | MOD_CURSED),
    ("p!", MOD_HIDDEN | MOD_PREFIX | MOD_BTTV_PARTY),
    ("s!", MOD_HIDDEN | MOD_PREFIX | MOD_BTTV_SHAKE),
    ("z!", MOD_HIDDEN | MOD_PREFIX | MOD_NO_SPACE),
];

/// BetterTTV overlay ("zero-width") emotes. The API reports `modifier: false`
/// for all of them, so there is nothing to detect: BetterTTV's client hardcodes
/// these same ids in CSS and we mirror the list. Six are seasonal and drop out
/// of the global set outside winter, so the list stays complete year-round.
const BTTV_OVERLAY_EMOTE_IDS: &[&str] = &[
    "5e76d338d6581c3724c0f0b2", // cvHazmat
    "5e76d399d6581c3724c0f0b8", // cvMask
    "5849c9a4f52be01a7ee5f79d", // IceCold
    "567b5b520e984428652809b6", // SoSnowy
    "58487cc6f52be01a7ee5f205", // SantaHat
    "5849c9c8f52be01a7ee5f79e", // TopHat
    "567b5c080e984428652809ba", // CandyCane
    "567b5dc00e984428652809bd", // ReinDeer
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Emote {
    pub id: String,
    pub name: String,
    pub url: String,
    pub provider: EmoteProvider,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_zero_width: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub local_url: Option<String>,
    /// Type of emote: "globals", "subscriptions", "bitstier", "follower", "channelpoints", etc.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub emote_type: Option<String>,
    /// Owner/broadcaster ID for subscription emotes
    #[serde(skip_serializing_if = "Option::is_none")]
    pub owner_id: Option<String>,
    /// Owner/author display name for emote attribution
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub owner_name: Option<String>,
    /// The emote's own name when the set shows it under an alias (7TV lets a
    /// channel rename an emote in its set), so a hover can credit the original.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original_name: Option<String>,
    /// The creator's id on the emote's own provider, for a link to their page:
    /// 7TV user id, BetterTTV user id, FFZ user name. (`owner_id` stays the
    /// owner's Twitch id where one is known.)
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub owner_ref: Option<String>,
    /// Emote width in pixels (for aspect ratio sorting - wide emotes > 32)
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    /// Emote height in pixels at the same scale as `width`, where the provider
    /// says, so a renderer knows the shape before the image loads.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    /// Modifier bitmask (see the MOD_* constants above). Some(_) marks the
    /// emote as a modifier: it attaches to the preceding emote by default, or
    /// to the following one when MOD_PREFIX is set (BetterTTV's `w!` and
    /// friends). Some(0) is a legacy FFZ overlay modifier with no effect bits.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub modifier_flags: Option<u32>,
    /// FFZ effect emote that only FFZ subscribers may compose with (set not in
    /// the API's default_sets). Rendering is never gated on this.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ffz_sub_only: Option<bool>,
    /// Whether the image animates, where the provider says so (7TV, BTTV, FFZ,
    /// Twitch). The emote menu draws animated emotes as their first frame
    /// while it scrolls, so a fling never decodes hundreds of animations;
    /// None means unknown and is treated as "may animate".
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub animated: Option<bool>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub is_unlisted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
#[allow(clippy::upper_case_acronyms)] // BTTV and FFZ are established acronyms (BetterTTV, FrankerFaceZ)
pub enum EmoteProvider {
    Twitch,
    BTTV,
    #[serde(rename = "7tv")]
    SevenTV,
    FFZ,
    // Kick's own native emotes (channel sub set + Global + Emojis), served from
    // files.kick.com. Only ever populated for Kick channels.
    Kick,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmoteSet {
    pub twitch: Vec<Emote>,
    pub bttv: Vec<Emote>,
    #[serde(rename = "7tv")]
    pub seven_tv: Vec<Emote>,
    pub ffz: Vec<Emote>,
    // Kick native emotes (empty for Twitch channels). Defaulted so older cached
    // payloads / the Twitch path deserialize without it.
    #[serde(default)]
    pub kick: Vec<Emote>,
    /// Whether the 7TV rows are this channel's real dictionary (the channel
    /// document answered, or the channel is simply not on 7TV). False means
    /// they are a fallback (globals only, or a disk copy) because the fetch
    /// failed, so a picker should keep retrying. Stored files are only ever
    /// written from authoritative fetches, hence the default.
    #[serde(default = "default_true")]
    pub seven_tv_ok: bool,
}

fn default_true() -> bool {
    true
}

impl EmoteSet {
    pub fn new() -> Self {
        Self {
            twitch: Vec::new(),
            bttv: Vec::new(),
            seven_tv: Vec::new(),
            ffz: Vec::new(),
            kick: Vec::new(),
            seven_tv_ok: true,
        }
    }

    pub fn total_count(&self) -> usize {
        self.twitch.len() + self.bttv.len() + self.seven_tv.len() + self.ffz.len() + self.kick.len()
    }
}

/// Outcome of fetching one 7TV document. See `get_seventv_document`.
enum DocFetch {
    Ok(reqwest::Response),
    /// A definitive "does not exist" (404): the channel is not on 7TV, or the
    /// set was deleted. Globals-only is the correct answer.
    NotFound,
    /// Timeout, connect failure, 5xx, any other 4xx, or an open circuit. The
    /// result must not be treated as this channel's set.
    Failed,
}

/// What a 7TV answer that is not a success means.
#[derive(Debug, PartialEq)]
pub(crate) enum SeventvAnswer {
    /// 404: the thing does not exist.
    NotFound,
    /// Any other 4xx (a 400, 403 or 429 says nothing about the channel).
    Failed,
    /// 5xx: 7TV itself is down.
    Outage,
}

/// Only a 404 says a channel or set does not exist. Reading every other 4xx
/// that way overwrote a good saved set with globals only.
pub(crate) fn classify_seventv_status(s: reqwest::StatusCode) -> SeventvAnswer {
    if s.is_server_error() {
        SeventvAnswer::Outage
    } else if s == reqwest::StatusCode::NOT_FOUND {
        SeventvAnswer::NotFound
    } else {
        SeventvAnswer::Failed
    }
}

#[derive(Debug, Clone)]
struct CachedEmoteSet {
    set: EmoteSet,
    timestamp: SystemTime,
    /// Whether the 7TV CHANNEL-specific fetch definitively succeeded for this
    /// set. Carried through the cache so a cache hit reports the same authority
    /// as the original fetch (a globals-only set from a failed channel fetch must
    /// not later look authoritative just because it was cached).
    seven_tv_ok: bool,
}

/// How a fetch of the signed-in user's emote list ended.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum HelixOutcome {
    /// Every page answered 200.
    Answered,
    /// Twitch refused the token (none, or a 401 or 403).
    Refused,
    /// A network failure, a 5xx, a 429, or a page that did not answer.
    Failed,
}

/// Caches a fetched set after putting its Twitch smilies in the signed-in
/// account's own style, on the set itself, so the set handed back to the caller
/// and the cached one are the same. Called inside the cache's write lock, so a
/// fetch that began before a switch cannot cache the old faces.
fn put_dressed(
    cache: &mut lru::LruCache<String, CachedEmoteSet>,
    key: String,
    set: &mut EmoteSet,
    timestamp: SystemTime,
    seven_tv_ok: bool,
) {
    crate::services::twitch_smilies::wear_own(&mut set.twitch);
    cache.put(
        key,
        CachedEmoteSet {
            set: set.clone(),
            timestamp,
            seven_tv_ok,
        },
    );
}

/// The user id remembered for exactly this token.
fn cached_id_for(cache: &Option<(String, String)>, token: &str) -> Option<String> {
    cache
        .as_ref()
        .filter(|(cached, _)| cached == token)
        .map(|(_, id)| id.clone())
}

/// How a refused request ends a fetch of the signed-in user's emote list.
fn helix_failure_outcome(status: u16) -> HelixOutcome {
    if matches!(status, 401 | 403) {
        HelixOutcome::Refused
    } else {
        HelixOutcome::Failed
    }
}

// Clone is cheap (two Arcs, a pooled client handle, a Duration) and lets
// callers snapshot the service out of a lock before a network fetch instead of
// holding the lock across the await.
#[derive(Clone)]
pub struct EmoteService {
    // Memory cache: channel_id -> EmoteSet. LRU-bounded: entries were only
    // ever removed by a 7TV invalidation or an explicit clear, so a session
    // hopping channels retained every visited set (~0.5-1MB each) for process
    // life. 32 channels comfortably covers MultiNook + hopping.
    cache: Arc<RwLock<lru::LruCache<String, CachedEmoteSet>>>,
    // HTTP client with connection pooling
    client: reqwest::Client,
    // Cache duration (5 minutes like the TS version)
    cache_duration: Duration,
    // Cached authorized user ID to prevent rate-limiting on /validate, with the
    // token it was read for: another account's token never borrows it.
    cached_user_id: Arc<RwLock<Option<(String, String)>>>,
}

/// The `broadcaster_id` to send to Twitch's user-emotes endpoint, if any.
///
/// Helix rejects a non-numeric id outright, so anything else is dropped rather
/// than sent and logged as an error.
fn twitch_broadcaster_id<'a>(is_twitch: bool, channel_id: Option<&'a str>) -> Option<&'a str> {
    let id = channel_id?;
    if !is_twitch || id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    Some(id)
}

/// Puts `held` rows back for each provider whose fetch failed, so a failed
/// fetch never replaces a channel's rows with nothing. A provider with no held
/// rows keeps whatever the failed fetch produced.
///
/// Returns whether every failed BTTV/FFZ fetch was covered by held rows. Only
/// an uncovered one is worth a fast retry: a covered set is the channel's last
/// good answer, and retrying it every few seconds through a provider outage
/// would re-pull the whole set, 7TV document included, on every picker open.
fn keep_held_rows(set: &mut EmoteSet, held: EmoteSet, bttv_ok: bool, ffz_ok: bool, twitch_ok: bool) -> bool {
    let mut covered = true;
    if !bttv_ok {
        if held.bttv.is_empty() {
            covered = false;
        } else {
            set.bttv = held.bttv;
        }
    }
    if !ffz_ok {
        if held.ffz.is_empty() {
            covered = false;
        } else {
            set.ffz = held.ffz;
        }
    }
    if !twitch_ok && !held.twitch.is_empty() {
        set.twitch = held.twitch;
    }
    covered
}

/// Whether the last provider fetch for each channel id came back whole: the
/// 7TV channel set answered and every failed BTTV/FFZ fetch was covered by
/// rows held before. Only a whole answer may be saved as the channel's
/// dictionary or end a background retry.
fn fetch_whole_map() -> &'static std::sync::Mutex<HashMap<String, bool>> {
    static MAP: OnceLock<std::sync::Mutex<HashMap<String, bool>>> = OnceLock::new();
    MAP.get_or_init(Default::default)
}

fn note_fetch_whole(channel_id: &str, whole: bool) {
    if let Ok(mut map) = fetch_whole_map().lock() {
        // One bool per channel ever fetched; bounded like the set cache.
        if map.len() > 4096 {
            map.clear();
        }
        map.insert(channel_id.to_string(), whole);
    }
}

/// See [`fetch_whole_map`]. A channel never fetched counts as whole, so a
/// caller that read a cached set keeps today's behavior.
pub(crate) fn fetch_was_whole(channel_id: &str) -> bool {
    fetch_whole_map()
        .lock()
        .ok()
        .and_then(|m| m.get(channel_id).copied())
        .unwrap_or(true)
}

impl EmoteService {
    /// Number of channel emote sets resident in the LRU (try-read; `None`
    /// while a refresh holds the lock). Diagnostics for the resource line.
    pub fn cache_len(&self) -> Option<usize> {
        self.cache.try_read().ok().map(|c| c.len())
    }


    pub fn new() -> Self {
        Self {
            cache: Arc::new(RwLock::new(lru::LruCache::new(
                std::num::NonZeroUsize::new(32).expect("nonzero"),
            ))),
            client: reqwest::Client::builder()
                .timeout(Duration::from_secs(10))
                .gzip(true)
                .build()
                .unwrap_or_default(),
            cache_duration: Duration::from_secs(5 * 60), // 5 minutes
            cached_user_id: Arc::new(RwLock::new(None)),
        }
    }

    /// Fetch all emotes for a channel (or global) with concurrent requests.
    /// Thin wrapper over [`fetch_channel_emotes_checked`] for callers that don't
    /// need to know whether the 7TV channel set specifically came back.
    pub async fn fetch_channel_emotes(
        &self,
        channel_name: Option<String>,
        channel_id: Option<String>,
        access_token: Option<String>,
        provider: Option<String>,
    ) -> Result<EmoteSet> {
        Ok(self
            .fetch_channel_emotes_checked(channel_name, channel_id, access_token, provider)
            .await?
            .0)
    }

    /// Like [`fetch_channel_emotes`] but also reports whether the 7TV
    /// channel-specific fetch definitively succeeded. The chat layer uses this to
    /// decide whether a result is authoritative: `false` means 7TV's channel
    /// endpoint failed (timeout / tripped circuit breaker), so the 7TV array is
    /// globals-only and must NOT overwrite a healthy stored set. `true` includes
    /// the legitimate "channel isn't on 7TV" case (a clean 404), where a
    /// globals-only result is the correct answer for that channel.
    pub async fn fetch_channel_emotes_checked(
        &self,
        channel_name: Option<String>,
        channel_id: Option<String>,
        access_token: Option<String>,
        // Which platform `channel_id` belongs to. None means Twitch, so every
        // existing caller is unchanged.
        provider: Option<String>,
    ) -> Result<(EmoteSet, bool)> {
        let cache_key = channel_id.clone().unwrap_or_else(|| "global".to_string());

        // Check memory cache first
        {
            let cache = self.cache.read().await;
            if let Some(cached) = cache.peek(&cache_key) {
                if let Ok(elapsed) = cached.timestamp.elapsed() {
                    if elapsed < self.cache_duration {
                        debug!("[EmoteService] Memory cache hit for {}", cache_key);
                        return Ok((cached.set.clone(), cached.seven_tv_ok));
                    }
                }
            }
        }

        // Deltas applied from here on are journaled until this fetch ends, and
        // replayed onto its answer before that is cached, so an edit made while
        // the providers were answering is never lost to an older answer.
        let refresh_window = begin_refresh_window(&cache_key);

        let is_twitch = provider.as_deref().unwrap_or("twitch") == "twitch";
        debug!(
            "[EmoteService] Fetching emotes concurrently for channel: {:?}, ID: {:?}, provider: {:?}",
            channel_name, channel_id, provider
        );

        // Fetch all emote providers concurrently using tokio::join!
        // Include Twitch user emotes if we have an access token
        let (bttv_result, seven_tv_result, ffz_result, twitch_result) = tokio::join!(
            self.fetch_bttv_emotes(channel_name.clone(), channel_id.clone()),
            self.fetch_7tv_emotes(channel_name.clone(), channel_id.clone()),
            self.fetch_ffz_emotes(
                channel_name.clone(),
                twitch_broadcaster_id(is_twitch, channel_id.as_deref()).map(str::to_string),
            ),
            // Twitch's `chat/emotes/user` takes a NUMERIC Twitch broadcaster_id, so a
            // YouTube UC id makes it 400 ("value must be numeric"). The id only means
            // anything for follower emotes on a Twitch channel, so it is omitted
            // elsewhere: the call still returns the user's own global and subscription
            // emotes, which is the correct result.
            //
            // Check the VALUE, not just the `provider` flag. `provider` is optional and
            // defaults to Twitch, so a caller that forgets it while holding a non-Twitch
            // id would silently reintroduce the 400. A shape the id can never
            // legally have is not worth sending under any provider.
            self.fetch_user_twitch_emotes(
                access_token.as_deref(),
                twitch_broadcaster_id(is_twitch, channel_id.as_deref()),
            )
        );

        // Collect results (log errors but continue with available emotes)
        let (bttv_emotes, bttv_ok) = match bttv_result {
            Ok(result) => result,
            Err(e) => {
                error!("[EmoteService] BTTV fetch error: {}", e);
                (Vec::new(), false)
            }
        };

        let (seven_tv_emotes, seven_tv_ok) = match seven_tv_result {
            Ok((emotes, channel_ok)) => (emotes, channel_ok),
            Err(e) => {
                error!("[EmoteService] 7TV fetch error: {}", e);
                (Vec::new(), false)
            }
        };

        let (ffz_emotes, ffz_ok) = match ffz_result {
            Ok(result) => result,
            Err(e) => {
                error!("[EmoteService] FFZ fetch error: {}", e);
                (Vec::new(), false)
            }
        };

        let has_twitch_error = twitch_result.is_err();
        let twitch_emotes = match twitch_result {
            Ok(emotes) => emotes,
            Err(e) => {
                error!("[EmoteService] Twitch user emotes fetch error: {}", e);
                // Fallback to hardcoded global emotes
                Self::get_global_twitch_emotes()
            }
        };

        // Build emote set
        let mut emote_set = EmoteSet {
            twitch: twitch_emotes,
            bttv: bttv_emotes,
            seven_tv: seven_tv_emotes,
            ffz: ffz_emotes,
            kick: Vec::new(),
            seven_tv_ok,
        };

        debug!(
            "[EmoteService] Fetched emotes: Twitch={}, BTTV={}, 7TV={}, FFZ={}",
            emote_set.twitch.len(),
            emote_set.bttv.len(),
            emote_set.seven_tv.len(),
            emote_set.ffz.len()
        );

        // Never hand back a worse 7TV set than the one already held. A
        // deficient result (timed-out channel document, tripped circuit) used to
        // replace whatever was cached, and the picker read it within
        // milliseconds of the EventAPI emit: kathi's 6,000 emotes became the
        // 287-row globals block (2026-09-07). The chat path already kept its
        // disk-seeded set in this case; the cache the picker reads now gets the
        // same rule. The returned bool still says the FETCH was not
        // authoritative, so the chat path installs and saves nothing.
        if !seven_tv_ok {
            let good = {
                let cache = self.cache.read().await;
                cache
                    .peek(&cache_key)
                    .filter(|c| c.seven_tv_ok)
                    .map(|c| c.set.clone())
            };
            if let Some(good) = good {
                debug!(
                    "[EmoteService] 7TV channel fetch deficient for {}; keeping the cached authoritative set ({} 7TV)",
                    cache_key,
                    good.seven_tv.len()
                );
                return Ok((good, false));
            }
            // Nothing good in memory: the disk dictionary (written only from
            // authoritative fetches) is the next best thing, for the picker
            // exactly as for chat. Its 7TV rows ride with THIS fetch's other
            // providers, marked not authoritative so the picker keeps retrying
            // until 7TV answers.
            if let Some(disk) = channel_id
                .as_deref()
                .and_then(crate::services::emote_set_cache::load)
            {
                if !disk.seven_tv.is_empty() {
                    debug!(
                        "[EmoteService] 7TV channel fetch deficient for {}; serving the disk dictionary ({} 7TV)",
                        cache_key,
                        disk.seven_tv.len()
                    );
                    emote_set.seven_tv = disk.seven_tv;
                }
            }
        }

        // The same rule for the other providers: a failed fetch never stands in
        // for the channel's rows. A rate-limited BTTV, FFZ or Twitch answer used
        // to come back empty (Twitch: the hardcoded fallback list), and both
        // writers stored it, wiping those rows from the channel's dictionary
        // until a later clean fetch. Each failed provider keeps what was held
        // before, from memory, else from the disk dictionary.
        let mut held_covers_failures = bttv_ok && ffz_ok;
        if !bttv_ok || !ffz_ok || has_twitch_error {
            let held = {
                let cache = self.cache.read().await;
                cache.peek(&cache_key).map(|c| c.set.clone())
            }
            .or_else(|| {
                channel_id
                    .as_deref()
                    .and_then(crate::services::emote_set_cache::load)
            });
            if let Some(held) = held {
                held_covers_failures =
                    keep_held_rows(&mut emote_set, held, bttv_ok, ffz_ok, !has_twitch_error);
                debug!(
                    "[EmoteService] {}: kept held rows for failed providers (BTTV ok {}, FFZ ok {}, Twitch ok {})",
                    cache_key, bttv_ok, ffz_ok, !has_twitch_error
                );
            }
        }

        // Update memory cache
        {
            let mut cache = self.cache.write().await;
            replay_seventv_journal(&cache_key, refresh_window.start(), &mut emote_set.seven_tv);
            // Back-date the timestamp so a DEGRADED fetch expires fast (~10s)
            // instead of being pinned for the full 5 min. Degraded means: Twitch
            // failing, OR 7TV returning nothing, OR the 7TV CHANNEL fetch failing
            // (seven_tv_ok == false) so the set is globals-only. That last case is
            // the key one: a globals-only set is not empty (44 globals), so without
            // this it would look healthy and pin for 5 min, serving a channel its
            // own emotes as plain text until the TTL expired. A short TTL lets it
            // re-fetch and self-heal once 7TV recovers, on both the chat and picker
            // paths. A channel genuinely not on 7TV has seven_tv_ok == true (clean
            // 404), so it is correctly NOT treated as degraded.
            // A failed BTTV or FFZ fetch is degraded only when nothing held
            // covered it; a covered one is the last good answer and keeps the
            // normal TTL (see `keep_held_rows`).
            let degraded = has_twitch_error
                || emote_set.seven_tv.is_empty()
                || !seven_tv_ok
                || !held_covers_failures;
            note_fetch_whole(&cache_key, seven_tv_ok && held_covers_failures);
            let timestamp = if degraded {
                SystemTime::now()
                    .checked_sub(Duration::from_secs(290))
                    .unwrap_or(SystemTime::now())
            } else {
                SystemTime::now()
            };

            put_dressed(&mut cache, cache_key, &mut emote_set, timestamp, seven_tv_ok);
        }

        Ok((emote_set, seven_tv_ok))
    }

    /// A channel's emote set for a pinned mention from a chat this app never
    /// joined: the memory cache is only peeked (no recency moves, nothing is
    /// written), a miss reads the providers and the answer is handed back and
    /// stored nowhere, not here, not in the 7TV journal, not on disk. A
    /// provider that fails keeps the saved dictionary's rows, so a slow
    /// provider costs a pin its late emotes, never its words. None when the
    /// channel has no id.
    pub async fn fetch_channel_emotes_uncached(
        &self,
        channel_name: Option<String>,
        channel_id: Option<String>,
    ) -> Option<EmoteSet> {
        let id = channel_id.clone().filter(|id| !id.is_empty())?;
        {
            let cache = self.cache.read().await;
            if let Some(held) = cache.peek(&id).filter(|c| c.seven_tv_ok) {
                return Some(held.set.clone());
            }
        }
        let disk = crate::services::emote_set_cache::load(&id);
        let (bttv_result, seven_tv_result, ffz_result) = tokio::join!(
            self.fetch_bttv_emotes(channel_name.clone(), channel_id.clone()),
            self.fetch_7tv_emotes(channel_name.clone(), channel_id.clone()),
            self.fetch_ffz_emotes(channel_name.clone(), twitch_broadcaster_id(true, Some(&id)).map(str::to_string)),
        );
        let (bttv, bttv_ok) = bttv_result.unwrap_or((Vec::new(), false));
        let (seven_tv, seven_tv_ok) = seven_tv_result.unwrap_or((Vec::new(), false));
        let (ffz, ffz_ok) = ffz_result.unwrap_or((Vec::new(), false));
        let mut set = EmoteSet { twitch: Vec::new(), bttv, seven_tv, ffz, kick: Vec::new(), seven_tv_ok };
        if let Some(disk) = disk {
            if !seven_tv_ok && !disk.seven_tv.is_empty() {
                set.seven_tv = disk.seven_tv.clone();
            }
            keep_held_rows(&mut set, disk, bttv_ok, ffz_ok, true);
        }
        Some(set)
    }

    /// Drop a channel's cached emote set so the next fetch re-pulls fresh from
    /// the providers. Used when the 7TV EventAPI reports an emote set change, so
    /// a freshly opened window (which reads through this cache) does not serve a
    /// stale set until the 5 minute TTL expires.
    pub async fn invalidate_channel(&self, channel_id: &str) {
        self.cache.write().await.pop(channel_id);
    }

    /// Patch the cached set for `channel_id` with a live 7TV delta, so a window
    /// fetching after an EventAPI change gets the changed set without anyone
    /// re-downloading the channel document. A channel with no cached set gets
    /// one made from the chat table this process holds for it, which the same
    /// delta has just patched, so a cached answer is never older than the last
    /// delta; with neither the next fetch is fresh anyway. Only a patched
    /// entry reports what changed.
    pub async fn apply_seventv_delta_cached(
        &self,
        channel_id: &str,
        delta: &SeventvSetDelta,
        globals: &[Emote],
    ) -> Option<SeventvComposedDelta> {
        {
            let mut cache = self.cache.write().await;
            if let Some(entry) = cache.get_mut(channel_id) {
                return Some(apply_seventv_delta(&mut entry.set.seven_tv, delta, globals));
            }
        }
        // The chat table is read with no cache lock held, so the two locks are
        // never held together.
        let room = journaled_room(channel_id)?;
        let held = crate::services::irc_service::held_channel_emotes(&room).await?;
        let mut cache = self.cache.write().await;
        if cache.peek(channel_id).is_none() {
            let mut held = held;
            put_dressed(
                &mut cache,
                channel_id.to_string(),
                &mut held,
                SystemTime::now(),
                fetch_was_whole(channel_id),
            );
        }
        None
    }

    /// Fetch one 7TV channel document (a user's connection document or an emote
    /// set) under [`SEVENTV_DOCUMENT_TIMEOUT`], keeping the two failure shapes
    /// apart: "this does not exist" is an answer, "the fetch failed" is not.
    ///
    /// A slow body is NOT a 7TV outage, so a timeout here never opens the
    /// circuit; only a connect failure or a 5xx does. This is also why it does
    /// not share [`get_with_retry`]: that path's 4 s single attempt exists to
    /// keep the small calls (globals, personal sets) from ever stalling a join,
    /// and it failed a 14 MB document by construction.
    async fn get_seventv_document(&self, url: &str) -> DocFetch {
        if seventv_circuit_open() {
            return DocFetch::Failed;
        }
        // The budget covers 7TV starting to answer. The body is read with
        // `read_seventv_json`, which only gives up when bytes stop arriving,
        // under the outer cap: a large set over a slow phone link is slow, not
        // failed.
        let send = self.client.get(url).timeout(SEVENTV_DOCUMENT_CAP).send();
        let sent = match tokio::time::timeout(SEVENTV_DOCUMENT_TIMEOUT, send).await {
            Ok(sent) => sent,
            Err(_) => {
                warn!("[EmoteService] 7TV document {} did not start answering in {}s", url, SEVENTV_DOCUMENT_TIMEOUT.as_secs());
                return DocFetch::Failed;
            }
        };
        match sent {
            Ok(resp) if resp.status().is_success() => {
                record_seventv_success();
                DocFetch::Ok(resp)
            }
            Ok(resp) => match classify_seventv_status(resp.status()) {
                SeventvAnswer::Outage => {
                    record_seventv_failure();
                    DocFetch::Failed
                }
                SeventvAnswer::Failed => {
                    warn!("[EmoteService] 7TV document {} answered {}", url, resp.status());
                    DocFetch::Failed
                }
                SeventvAnswer::NotFound => DocFetch::NotFound,
            },
            Err(e) => {
                if e.is_connect() {
                    record_seventv_failure();
                }
                warn!("[EmoteService] 7TV document fetch failed ({}): {}", url, e);
                DocFetch::Failed
            }
        }
    }

    /// Get emote by name from cached emote set
    pub async fn get_emote_by_name(
        &self,
        channel_id: Option<String>,
        emote_name: &str,
    ) -> Option<Emote> {
        let cache_key = channel_id.unwrap_or_else(|| "global".to_string());

        let cache = self.cache.read().await;
        if let Some(cached) = cache.peek(&cache_key) {
            // Search in priority order: 7TV > FFZ > BTTV > Twitch
            for emote in &cached.set.seven_tv {
                if emote.name == emote_name {
                    return Some(emote.clone());
                }
            }
            for emote in &cached.set.ffz {
                if emote.name == emote_name {
                    return Some(emote.clone());
                }
            }
            for emote in &cached.set.bttv {
                if emote.name == emote_name {
                    return Some(emote.clone());
                }
            }
            for emote in &cached.set.twitch {
                if emote.name == emote_name {
                    return Some(emote.clone());
                }
            }
        }

        None
    }

    /// Run `f` over a cached channel set without cloning it, at any age.
    pub async fn with_cached_set<R>(
        &self,
        channel_id: &str,
        f: impl FnOnce(&EmoteSet) -> R,
    ) -> Option<R> {
        let cache = self.cache.read().await;
        cache.peek(channel_id).map(|c| f(&c.set))
    }

    /// Puts the Twitch smilies of every cached set (the whisper set `global`
    /// too) in the signed-in account's own style and adds the Legendary Emotes
    /// it pulled this run.
    pub async fn normalize_cached_smilies(&self) {
        let mut cache = self.cache.write().await;
        let swap = crate::services::twitch_smilies::own_swap();
        let legendary = crate::services::legendary_chests::owned_rows();
        if swap.is_none() && legendary.is_empty() {
            return;
        }
        for (_, entry) in cache.iter_mut() {
            if let Some(swap) = &swap {
                crate::services::twitch_smilies::apply_swap(&mut entry.set.twitch, swap);
            }
            crate::services::twitch_smilies::wear_legendary(&mut entry.set.twitch, &legendary);
        }
    }

    /// Clear the memory cache
    pub async fn clear_cache(&self) {
        let mut cache = self.cache.write().await;
        cache.clear();
        debug!("[EmoteService] Memory cache cleared");
    }

    /// GET with retry + a 7TV circuit breaker. Retries transient failures
    /// (network errors, 5xx, 429) with exponential backoff. A non-retryable 4xx
    /// (e.g. 404 = channel not on 7TV) returns None immediately WITHOUT opening
    /// the circuit. For 7TV URLs: if the circuit is open it fails fast; exhausting
    /// retries opens it; a success closes it.
    async fn get_with_retry(&self, url: &str, attempts: u32) -> Option<reqwest::Response> {
        let is_seventv = url.contains("7tv.");
        if is_seventv && seventv_circuit_open() {
            return None;
        }
        // 7TV can have brief latency spikes or transient 429/5xx blips; give
        // small 7TV calls up to 2 attempts with an 8s timeout and require 3
        // consecutive failures before tripping the global 60s circuit breaker
        // so one slow answer does not drop 7TV emotes across every channel (SN-576).
        let attempts = if is_seventv { attempts.clamp(1, 2) } else { attempts.max(1) };
        let mut backoff_ms = 300u64;
        for attempt in 0..attempts {
            let mut req = self.client.get(url);
            if is_seventv {
                req = req.timeout(Duration::from_secs(8));
            }
            match req.send().await {
                Ok(resp) if resp.status().is_success() => {
                    if is_seventv {
                        record_seventv_success();
                    }
                    return Some(resp);
                }
                Ok(resp) => {
                    let s = resp.status();
                    // 4xx other than 429 are final and not a provider outage.
                    if !(s.is_server_error() || s == reqwest::StatusCode::TOO_MANY_REQUESTS) {
                        return None;
                    }
                }
                Err(_) => {} // network / timeout — retry
            }
            if attempt + 1 < attempts {
                tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
                backoff_ms = (backoff_ms * 2).min(2000);
            }
        }
        if is_seventv {
            record_seventv_failure();
        }
        None
    }

    /// Cheap liveness probe for the 7TV API. Used by the prefetch before scanning
    /// so it can warn that the count is incomplete when 7TV is down, instead of
    /// reporting a confident total that silently omits most 7TV emotes. Going
    /// through get_with_retry means a failure also trips the circuit breaker, so
    /// the scan that follows fails fast on 7TV rather than grinding.
    pub async fn seventv_api_healthy(&self) -> bool {
        self.get_with_retry("https://7tv.io/v3/emote-sets/global", 2)
            .await
            .is_some()
    }

    /// Fetch user-specific Twitch emotes using the Helix API
    /// Returns all emotes the user has access to: globals, subscriptions, drops, bits, etc.
    async fn fetch_user_twitch_emotes(
        &self,
        access_token: Option<&str>,
        broadcaster_id: Option<&str>,
    ) -> Result<Vec<Emote>> {
        self.fetch_user_twitch_emotes_typed(access_token, broadcaster_id).await.1
    }

    /// `fetch_user_twitch_emotes`, also saying how the fetch ended, for the loop
    /// that waits for a new account's list (`twitch_smiley_style`).
    pub(crate) async fn fetch_user_twitch_emotes_typed(
        &self,
        access_token: Option<&str>,
        broadcaster_id: Option<&str>,
    ) -> (HelixOutcome, Result<Vec<Emote>>) {
        let mut outcome = HelixOutcome::Failed;
        let result = self
            .fetch_user_twitch_emotes_inner(access_token, broadcaster_id, &mut outcome)
            .await;
        (outcome, result)
    }

    async fn fetch_user_twitch_emotes_inner(
        &self,
        access_token: Option<&str>,
        broadcaster_id: Option<&str>,
        outcome: &mut HelixOutcome,
    ) -> Result<Vec<Emote>> {
        let token = match access_token {
            Some(t) if !t.is_empty() => t,
            _ => {
                debug!("[EmoteService] No access token provided, using global emotes fallback");
                *outcome = HelixOutcome::Refused;
                return Ok(Self::get_global_twitch_emotes());
            }
        };

        let started_at = chrono::Utc::now().timestamp_millis();

        // Get user ID from cache (only for this very token), or fetch it via /validate
        let user_id = {
            let mut cache_write = self.cached_user_id.write().await;
            if let Some(id) = cached_id_for(&cache_write, token) {
                id
            } else {
                // Fetch the user ID from the token validation endpoint
                let validate_response = self
                    .client
                    .get("https://id.twitch.tv/oauth2/validate")
                    .header("Authorization", format!("OAuth {}", token))
                    .send()
                    .await?;

                if !validate_response.status().is_success() {
                    *outcome = helix_failure_outcome(validate_response.status().as_u16());
                    return Err(anyhow::anyhow!("Token validation failed"));
                }

                let validate_data: serde_json::Value = validate_response.json().await?;
                let fetched_id = validate_data["user_id"]
                    .as_str()
                    .ok_or_else(|| anyhow::anyhow!("No user_id in token validation response"))?
                    .to_string();

                *cache_write = Some((token.to_string(), fetched_id.clone()));
                fetched_id
            }
        };

        debug!(
            "[EmoteService] Fetching Twitch emotes for user_id: {}",
            user_id
        );

        // Build the API URL with pagination support
        let mut all_emotes: Vec<Emote> = Vec::new();
        let mut cursor: Option<String> = None;
        // Every page answered 200.
        let mut complete = true;

        loop {
            let mut url = format!(
                "https://api.twitch.tv/helix/chat/emotes/user?user_id={}",
                user_id
            );

            // Include broadcaster_id for follower emotes if provided
            if let Some(bid) = broadcaster_id {
                url.push_str(&format!("&broadcaster_id={}", bid));
            }

            // Add pagination cursor if we have one
            if let Some(ref c) = cursor {
                url.push_str(&format!("&after={}", c));
            }

            let response = self
                .client
                .get(&url)
                .header("Authorization", format!("Bearer {}", token))
                .header("Client-Id", CLIENT_ID)
                .send()
                .await?;

            if !response.status().is_success() {
                let status = response.status();
                let error_text = response.text().await.unwrap_or_default();
                error!(
                    "[EmoteService] Twitch emotes API error {}: {}",
                    status, error_text
                );

                *outcome = helix_failure_outcome(status.as_u16());
                complete = false;
                // Return fallback on error
                if all_emotes.is_empty() {
                    return Ok(Self::get_global_twitch_emotes());
                } else {
                    break;
                }
            }

            let data: serde_json::Value = response.json().await?;

            // Parse emotes from response
            if let Some(emotes_array) = data["data"].as_array() {
                for emote_data in emotes_array {
                    if let (Some(id), Some(name)) =
                        (emote_data["id"].as_str(), emote_data["name"].as_str())
                    {
                        // Capture emote type and owner for categorization
                        let emote_type = emote_data["emote_type"].as_str().map(|s| s.to_string());
                        let owner_id = emote_data["owner_id"].as_str().map(|s| s.to_string());
                        let animated = emote_data["format"]
                            .as_array()
                            .map(|f| f.iter().any(|v| v.as_str() == Some("animated")));

                        all_emotes.push(Emote {
                            id: id.to_string(),
                            name: name.to_string(),
                            // 2.0 (56 px) covers a 28 px chat row up to 2x DPR. 3.0 (112 px)
                            // decoded 16x the pixels a 1x row needs, and the renderer keeps
                            // every distinct emote it has shown in its image cache, which
                            // was the largest part of the 2 MB/min drift measured on
                            // 2026-09-06. Hover previews build their own 4.0 URL.
                            url: format!(
                                "https://static-cdn.jtvnw.net/emoticons/v2/{}/default/dark/2.0",
                                id
                            ),
                            provider: EmoteProvider::Twitch,
                            is_zero_width: None,
                            local_url: None,
                            emote_type,
                            owner_id,
                            width: None,
                            height: None,
                            owner_name: None,
                            original_name: None,
                            owner_ref: None,
                            modifier_flags: None,
                            ffz_sub_only: None,
                            animated,
                            is_unlisted: false,
                        });
                    }
                }
            }

            // Check for pagination cursor
            cursor = data["pagination"]["cursor"].as_str().map(|s| s.to_string());

            if cursor.is_none() {
                break;
            }
        }

        debug!(
            "[EmoteService] Fetched {} Twitch user emotes",
            all_emotes.len()
        );

        // Helix names the smilies (`:)`, `;)`, `<3`) by their old match
        // pattern; every reader wants the face.
        crate::services::twitch_smilies::tidy_names(&mut all_emotes);

        // A complete answer, even one with no emotes at all, says which smilies
        // this account has; a partial one says nothing.
        if complete {
            *outcome = HelixOutcome::Answered;
            let smilies: Vec<Emote> = all_emotes
                .iter()
                .filter(|e| e.emote_type.as_deref() == Some("smilies"))
                .cloned()
                .collect();
            crate::services::twitch_smiley_style::note_helix(&user_id, started_at, smilies);
        }

        // If we got no emotes (e.g., new account), return hardcoded globals
        if all_emotes.is_empty() {
            return Ok(Self::get_global_twitch_emotes());
        }

        // The account's own smiley style, read now: a switch since this fetch
        // began is not undone by its older answer.
        crate::services::twitch_smilies::wear_own(&mut all_emotes);
        crate::services::legendary_emotes::confirm_after_fetch(&all_emotes);
        crate::services::legendary_season::note_twitch_list(&user_id, &all_emotes, complete);
        crate::services::emote_owned::note_twitch_list(&user_id, broadcaster_id, &all_emotes, complete);
        Ok(all_emotes)
    }

    // Private helper methods for fetching from each provider

    /// Parse one BetterTTV emote. A `modifier: true` emote whose code is in
    /// BTTV_MODIFIER_FLAGS rides the zero-width grouping machinery (the same
    /// mapping FFZ modifiers use) and carries its flag bitmask, including
    /// MOD_PREFIX so the renderer attaches it to the FOLLOWING emote. Overlay
    /// emotes are matched by id because BetterTTV's API does not flag them.
    fn parse_bttv_emote(item: &serde_json::Value) -> Option<Emote> {
        let id = item.get("id").and_then(|v| v.as_str())?;
        let code = item.get("code").and_then(|v| v.as_str())?;

        let modifier_flags = if item
            .get("modifier")
            .and_then(|v| v.as_bool())
            .unwrap_or(false)
        {
            BTTV_MODIFIER_FLAGS
                .iter()
                .find(|(c, _)| *c == code)
                .map(|(_, flags)| *flags)
        } else {
            None
        };
        let is_overlay = BTTV_OVERLAY_EMOTE_IDS.contains(&id);
        let animated = item.get("animated").and_then(|v| v.as_bool());
        // Shared emotes name their uploader; channel emotes carry only the
        // channel's own BTTV id (the caller credits the channel instead).
        let owner_name = item
            .pointer("/user/displayName")
            .or_else(|| item.pointer("/user/name"))
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        // Their BetterTTV id (for `betterttv.com/users/{id}`) and Twitch id.
        let owner_ref = item.pointer("/user/id").and_then(|v| v.as_str()).map(str::to_string);
        let owner_id = item.pointer("/user/providerId").and_then(|v| v.as_str()).map(str::to_string);
        // BetterTTV names the 1x size only when it is not the square 28, so a
        // wide emote can take its room before the image loads.
        let width = item.get("width").and_then(|v| v.as_u64()).map(|v| v as u32);
        let height = item.get("height").and_then(|v| v.as_u64()).map(|v| v as u32);

        Some(Emote {
            id: id.to_string(),
            name: code.to_string(),
            url: format!("https://cdn.betterttv.net/emote/{}/2x", id),
            provider: EmoteProvider::BTTV,
            is_zero_width: if modifier_flags.is_some() || is_overlay {
                Some(true)
            } else {
                None
            },
            local_url: None,
            emote_type: None,
            owner_id,
            width,
            height,
            owner_name,
            original_name: None,
            owner_ref,
            modifier_flags,
            ffz_sub_only: None,
            animated,
            is_unlisted: false,
        })
    }

    async fn fetch_bttv_emotes(
        &self,
        channel_name: Option<String>,
        channel_id: Option<String>,
    ) -> Result<(Vec<Emote>, bool)> {
        // True when every part of the result is a real answer: globals came
        // back (fresh or cached), and the channel set came back or BTTV said
        // the channel has none (404). False means rows are missing because a
        // request failed, so the caller must not store this as the channel's
        // BTTV set.
        let mut complete = true;

        let mut emotes = if let Some(cached) = shared_cache_fresh(bttv_globals_cache()).await {
            cached
        } else {
            let mut globals = Vec::new();
            match self
                .client
                .get("https://api.betterttv.net/3/cached/emotes/global")
                .send()
                .await
            {
                Ok(response) if response.status().is_success() => {
                    if let Ok(json) = response.json::<serde_json::Value>().await {
                        if let Some(array) = json.as_array() {
                            // Marked global so a completion can say where it came from.
                            globals.extend(array.iter().filter_map(Self::parse_bttv_emote).map(|mut e| {
                                e.emote_type = Some(crate::services::emote_match::GLOBAL_EMOTE_TYPE.to_string());
                                e
                            }));
                        }
                    }
                }
                Ok(response) => error!("[EmoteService] BTTV global: status {}", response.status()),
                Err(e) => error!("[EmoteService] BTTV global request failed: {}", e),
            }
            if globals.is_empty() {
                match shared_cache_any(bttv_globals_cache()).await {
                    Some(stale) => stale,
                    None => {
                        complete = false;
                        Vec::new()
                    }
                }
            } else {
                shared_cache_store(bttv_globals_cache(), globals.clone()).await;
                globals
            }
        };

        // Fetch channel-specific BTTV emotes
        if let Some(channel_id) = channel_id {
            match self
                .client
                .get(format!(
                    "https://api.betterttv.net/3/cached/users/twitch/{}",
                    channel_id
                ))
                .send()
                .await
            {
                Ok(response) if response.status().is_success() => {
                    match response.json::<serde_json::Value>().await {
                        Ok(json) => {
                            // Channel emotes, then shared emotes. Neither can be a
                            // modifier (BetterTTV only sets `modifier` on globals),
                            // but both can be overlay emotes, so both go through
                            // the same parser.
                            for key in ["channelEmotes", "sharedEmotes"] {
                                if let Some(list) = json.get(key).and_then(|v| v.as_array()) {
                                    let channel_owned = key == "channelEmotes";
                                    // The channel's own BetterTTV id.
                                    let channel_ref = json.get("id").and_then(|v| v.as_str()).map(str::to_string);
                                    emotes.extend(list.iter().filter_map(Self::parse_bttv_emote).map(|mut e| {
                                        // A channel emote was uploaded by the channel.
                                        if channel_owned && e.owner_name.is_none() {
                                            e.owner_name = channel_name.clone();
                                            e.owner_ref = channel_ref.clone();
                                            e.owner_id = Some(channel_id.clone());
                                        }
                                        e
                                    }));
                                }
                            }
                        }
                        Err(e) => {
                            warn!("[EmoteService] BTTV channel payload for {} did not parse: {}", channel_id, e);
                            complete = false;
                        }
                    }
                }
                // The channel has no BTTV account: a definitive empty answer.
                Ok(response) if response.status() == reqwest::StatusCode::NOT_FOUND => {}
                Ok(response) => {
                    warn!("[EmoteService] BTTV channel {}: status {}", channel_id, response.status());
                    complete = false;
                }
                Err(e) => {
                    error!("[EmoteService] BTTV channel request failed: {}", e);
                    complete = false;
                }
            }
        }

        Ok((emotes, complete))
    }

    async fn fetch_7tv_emotes(
        &self,
        _channel_name: Option<String>,
        channel_id: Option<String>,
    ) -> Result<(Vec<Emote>, bool)> {
        // True once we have a definitive answer for the channel's 7TV set: a 200
        // that parsed, a clean 404 (channel simply isn't on 7TV), or no channel
        // requested at all. Stays false only when the channel fetch failed
        // (timeout / 5xx / tripped circuit), meaning the result is globals-only
        // and the caller must not treat it as this channel's real set.
        let mut channel_ok = channel_id.is_none();

        // Global 7TV emotes (v3). Channel-independent, cached process-wide.
        let globals: Vec<Emote> =
            if let Some(cached) = shared_cache_fresh(seventv_globals_cache()).await {
                cached
            } else {
                let mut globals: Vec<Emote> = Vec::new();
                match self
                    .get_with_retry("https://7tv.io/v3/emote-sets/global", 3)
                    .await
                {
                    Some(response) => {
                        if let Ok(json) = response.json::<serde_json::Value>().await {
                            if let Some(items) = json.get("emotes").and_then(|v| v.as_array()) {
                                // Marked global like BetterTTV's and FFZ's, so a
                                // channel's own emote of the same name wins in chat.
                                globals = parse_seventv_active_emotes(items)
                                    .into_iter()
                                    .map(|mut e| {
                                        e.emote_type = Some(crate::services::emote_match::GLOBAL_EMOTE_TYPE.to_string());
                                        e
                                    })
                                    .collect();
                            }
                        }
                    }
                    None => error!("[EmoteService] 7TV global unavailable (after retries)"),
                }
                // One rule for every failure shape: fall back to any stale copy.
                if globals.is_empty() {
                    shared_cache_any(seventv_globals_cache())
                        .await
                        .unwrap_or_default()
                } else {
                    shared_cache_store(seventv_globals_cache(), globals.clone()).await;
                    globals
                }
            };

        // The channel's own active set, under the channel-document budget.
        let mut channel: Vec<Emote> = Vec::new();
        if let Some(channel_id) = channel_id {
            match self
                .get_seventv_document(&format!("https://7tv.io/v3/users/twitch/{}", channel_id))
                .await
            {
                DocFetch::Ok(response) => {
                    // A 200 is a definitive answer for this channel only once its
                    // body has parsed. A body that did not arrive or did not parse
                    // is a failed fetch, not "no channel emotes": marking it ok
                    // before parsing wrote a globals-only set to disk as the
                    // authoritative dictionary (2026-09-05, ohnepixel: 295 cached
                    // of 950 live, every channel emote rendered as text).
                    let parsed = read_seventv_json(response).await;
                    if let Err(e) = &parsed {
                        warn!(
                            "[EmoteService] 7TV user payload for {} did not parse: {}",
                            channel_id, e
                        );
                    }
                    channel_ok = parsed.is_ok();
                    if let Ok(json) = parsed {
                        // Hand the EventAPI the two ids it subscribes with, so it
                        // never re-downloads this document to find them.
                        seventv_ids_store(
                            &channel_id,
                            SeventvIds {
                                emote_set_id: seventv_active_set_id(&json),
                                user_id: seventv_user_id_from_payload(&json),
                            },
                        )
                        .await;
                        if let Some(items) =
                            json.pointer("/emote_set/emotes").and_then(|v| v.as_array())
                        {
                            // Inline set: authoritative, even if empty.
                            channel = parse_seventv_active_emotes(items);
                        } else if let Some(set_id) = seventv_active_set_id(&json) {
                            // `emote_set` omitted: fetch the set by id.
                            match self
                                .get_seventv_document(&format!(
                                    "https://7tv.io/v3/emote-sets/{}",
                                    set_id
                                ))
                                .await
                            {
                                DocFetch::Ok(set_resp) => {
                                    match read_seventv_json(set_resp).await {
                                        Ok(set_json) => {
                                            if let Some(items) =
                                                set_json.get("emotes").and_then(|v| v.as_array())
                                            {
                                                channel = parse_seventv_active_emotes(items);
                                            }
                                        }
                                        Err(e) => {
                                            warn!(
                                                "[EmoteService] 7TV emote set {} did not parse: {}",
                                                set_id, e
                                            );
                                            channel_ok = false;
                                        }
                                    }
                                }
                                // The set was deleted: on 7TV, no active set.
                                // The user document already parsed, so this
                                // stays a definitive answer.
                                DocFetch::NotFound => channel_ok = true,
                                DocFetch::Failed => channel_ok = false,
                            }
                        }
                        // else: on 7TV but no active set, globals-only is the
                        // real answer.
                    }
                }
                // Not on 7TV: globals-only is correct, and definitive. This
                // MUST be marked authoritative: channel_ok starts false for a
                // requested channel, and leaving it there would make every
                // channel that simply is not on 7TV look like a failed fetch
                // (chat keeps a stale seed, the picker retries forever). The
                // live dictionary test caught exactly that on 2026-09-07.
                DocFetch::NotFound => channel_ok = true,
                DocFetch::Failed => channel_ok = false,
            }
        }

        Ok((compose_seventv(channel, &globals), channel_ok))
    }

    /// Pick the best CDN URL for an FFZ emoticon.
    ///
    /// Animated FFZ emotes expose a separate `animated` object (WebP) alongside
    /// the static `urls` (PNG). Prefer the animated 1x variant when present so
    /// animated emotes actually move, falling back to the static 1x URL, then a
    /// constructed default.
    fn ffz_emote_url(item: &serde_json::Value, id: i64) -> String {
        item.pointer("/animated/1")
            .and_then(|v| v.as_str())
            .or_else(|| item.pointer("/urls/1").and_then(|v| v.as_str()))
            .map(|s| s.to_string())
            .unwrap_or_else(|| format!("https://cdn.frankerfacez.com/emote/{}/1", id))
    }

    /// Parse one FFZ emoticon into an Emote. A `modifier: true` emoticon is an
    /// FFZ modifier (attaches to the preceding emote): it rides the zero-width
    /// grouping machinery (the same mapping BTTV's modifier bool uses) and
    /// carries its `modifier_flags` bitmask for the renderer. `sub_only` marks
    /// emotes from non-default global sets (FFZ subscriber effect perks).
    fn parse_ffz_emoticon(item: &serde_json::Value, sub_only: bool) -> Option<Emote> {
        let id = item.get("id").and_then(|v| v.as_i64())?;
        let name = item.get("name").and_then(|v| v.as_str())?;
        let is_modifier = item
            .get("modifier")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let modifier_flags = if is_modifier {
            // Some(0) is a legacy overlay modifier with no effect bits.
            Some(
                item.get("modifier_flags")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32,
            )
        } else {
            None
        };
        Some(Emote {
            id: id.to_string(),
            name: name.to_string(),
            url: Self::ffz_emote_url(item, id),
            provider: EmoteProvider::FFZ,
            is_zero_width: if is_modifier { Some(true) } else { None },
            local_url: None,
            emote_type: None,
            owner_id: None,
            // FFZ always names the 1x size.
            width: item.get("width").and_then(|v| v.as_u64()).map(|v| v as u32),
            height: item.get("height").and_then(|v| v.as_u64()).map(|v| v as u32),
            owner_name: item
                .pointer("/owner/display_name")
                .or_else(|| item.pointer("/owner/name"))
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .map(str::to_string),
            original_name: None,
            // Their FFZ page is `frankerfacez.com/{name}/submissions`.
            owner_ref: item
                .pointer("/owner/name")
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .map(str::to_string),
            modifier_flags,
            ffz_sub_only: if sub_only { Some(true) } else { None },
            animated: Some(item.get("animated").is_some_and(|v| !v.is_null())),
            is_unlisted: false,
        })
    }

    async fn fetch_ffz_emotes(
        &self,
        channel_name: Option<String>,
        twitch_id: Option<String>,
    ) -> Result<(Vec<Emote>, bool)> {
        // Same meaning as in `fetch_bttv_emotes`: false when rows are missing
        // because a request failed rather than because FFZ has none.
        let mut complete = true;

        let mut emotes = if let Some(cached) = shared_cache_fresh(ffz_globals_cache()).await {
            cached
        } else {
            let mut globals = Vec::new();
            match self
                .client
                .get("https://api.frankerfacez.com/v1/set/global")
                .send()
                .await
            {
                Ok(response) if response.status().is_success() => {
                    if let Ok(json) = response.json::<serde_json::Value>().await {
                        // Sets outside `default_sets` (e.g. the Subwoofer Emote
                        // Effects set) are FFZ-subscriber perks: rendered for
                        // everyone, offered in the picker only to subscribers.
                        let default_sets: Vec<i64> = json
                            .get("default_sets")
                            .and_then(|v| v.as_array())
                            .map(|a| a.iter().filter_map(|v| v.as_i64()).collect())
                            .unwrap_or_default();
                        if let Some(sets) = json.get("sets").and_then(|v| v.as_object()) {
                            for (set_id, set_data) in sets {
                                let sub_only = set_id
                                    .parse::<i64>()
                                    .map(|id| !default_sets.contains(&id))
                                    .unwrap_or(false);
                                if let Some(emoticons) =
                                    set_data.get("emoticons").and_then(|v| v.as_array())
                                {
                                    for item in emoticons {
                                        if let Some(mut emote) = Self::parse_ffz_emoticon(item, sub_only) {
                                            // Marked global so a completion can say where it came from.
                                            emote.emote_type =
                                                Some(crate::services::emote_match::GLOBAL_EMOTE_TYPE.to_string());
                                            globals.push(emote);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                Ok(response) => error!("[EmoteService] FFZ global: status {}", response.status()),
                Err(e) => error!("[EmoteService] FFZ global request failed: {}", e),
            }
            if globals.is_empty() {
                match shared_cache_any(ffz_globals_cache()).await {
                    Some(stale) => stale,
                    None => {
                        complete = false;
                        Vec::new()
                    }
                }
            } else {
                shared_cache_store(ffz_globals_cache(), globals.clone()).await;
                globals
            }
        };

        // Fetch channel-specific FFZ emotes. FFZ keeps a room under the login it
        // was created with, so a renamed Twitch channel 404s by login; the
        // Twitch id is stable, and the login is only the fallback when no
        // Twitch id is known.
        let room_url = match (&twitch_id, &channel_name) {
            (Some(id), _) => Some(format!("https://api.frankerfacez.com/v1/room/id/{}", id)),
            (None, Some(name)) => Some(format!("https://api.frankerfacez.com/v1/room/{}", name)),
            (None, None) => None,
        };
        if let Some(room_url) = room_url {
            match self
                .client
                .get(room_url)
                .send()
                .await
            {
                Ok(response) if response.status().is_success() => {
                    match response.json::<serde_json::Value>().await {
                        Ok(json) => {
                            // The same payload carries the channel's own
                            // moderator / VIP badge art.
                            crate::services::ffz_room_badges::note_room_payload(&json);
                            let mut embedded_set_ids: std::collections::HashSet<String> =
                                std::collections::HashSet::new();
                            let mut seen_emote_ids: std::collections::HashSet<String> =
                                emotes.iter().map(|e| e.id.clone()).collect();
                            if let Some(sets) = json.get("sets").and_then(|v| v.as_object()) {
                                for (set_id, set_data) in sets {
                                    embedded_set_ids.insert(set_id.clone());
                                    if let Some(emoticons) =
                                        set_data.get("emoticons").and_then(|v| v.as_array())
                                    {
                                        for item in emoticons {
                                            if let Some(emote) = Self::parse_ffz_emoticon(item, false)
                                            {
                                                if seen_emote_ids.insert(emote.id.clone()) {
                                                    emotes.push(emote);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            // Fetch any additional FFZ set ids referenced on the room
                            // (`extra_sets` or `sets`) that were not embedded in `json["sets"]`.
                            const MAX_FFZ_EXTRA_SETS: usize = 16;
                            let mut extra_ids: Vec<String> = Vec::new();
                            if let Some(room) = json.get("room") {
                                for field in ["extra_sets", "sets"] {
                                    if let Some(arr) = room.get(field).and_then(|v| v.as_array()) {
                                        for entry in arr {
                                            let id_str = entry
                                                .as_i64()
                                                .filter(|n| *n > 0)
                                                .map(|n| n.to_string())
                                                .or_else(|| entry.as_u64().filter(|n| *n > 0).map(|n| n.to_string()))
                                                .or_else(|| {
                                                    entry
                                                        .as_str()
                                                        .filter(|s| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()))
                                                        .map(|s| s.to_string())
                                                });
                                            if let Some(sid) = id_str {
                                                if !embedded_set_ids.contains(&sid)
                                                    && !extra_ids.contains(&sid)
                                                    && extra_ids.len() < MAX_FFZ_EXTRA_SETS
                                                {
                                                    extra_ids.push(sid);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            if !extra_ids.is_empty() {
                                let fetches = extra_ids.into_iter().map(|sid| {
                                    let client = self.client.clone();
                                    async move {
                                        let set_url = format!("https://api.frankerfacez.com/v1/set/{}", sid);
                                        (sid, client.get(&set_url).send().await)
                                    }
                                });
                                let results = futures::future::join_all(fetches).await;
                                for (sid, res) in results {
                                    match res {
                                        Ok(set_resp) if set_resp.status().is_success() => {
                                            match set_resp.json::<serde_json::Value>().await {
                                                Ok(set_json) => {
                                                    if let Some(emoticons) = set_json
                                                        .pointer("/set/emoticons")
                                                        .and_then(|v| v.as_array())
                                                    {
                                                        for item in emoticons {
                                                            if let Some(emote) =
                                                                Self::parse_ffz_emoticon(item, false)
                                                            {
                                                                if seen_emote_ids.insert(emote.id.clone()) {
                                                                    emotes.push(emote);
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                                Err(e) => {
                                                    warn!("[EmoteService] FFZ extra set {} payload did not parse: {}", sid, e);
                                                    complete = false;
                                                }
                                            }
                                        }
                                        Ok(set_resp) if set_resp.status() == reqwest::StatusCode::NOT_FOUND => {
                                            // Deleted or retired add-on set: definitive empty answer.
                                        }
                                        Ok(set_resp) => {
                                            warn!("[EmoteService] FFZ extra set {}: status {}", sid, set_resp.status());
                                            complete = false;
                                        }
                                        Err(e) => {
                                            warn!("[EmoteService] FFZ extra set {} request failed: {}", sid, e);
                                            complete = false;
                                        }
                                    }
                                }
                            }
                        }
                        Err(e) => {
                            warn!("[EmoteService] FFZ room payload did not parse: {}", e);
                            complete = false;
                        }
                    }
                }
                // The channel has no FFZ room: a definitive empty answer when queried by
                // stable Twitch id. A login-only fallback 404s on renamed channels, so
                // leave `complete = false` to retry once `twitch_id` is known.
                Ok(response) if response.status() == reqwest::StatusCode::NOT_FOUND => {
                    if let Some(id) = twitch_id.as_deref() {
                        crate::services::ffz_room_badges::note_no_room(id);
                    } else {
                        complete = false;
                    }
                }
                Ok(response) => {
                    warn!("[EmoteService] FFZ room: status {}", response.status());
                    complete = false;
                }
                Err(e) => {
                    error!("[EmoteService] FFZ channel request failed: {}", e);
                    complete = false;
                }
            }
        }

        Ok((emotes, complete))
    }

    fn get_global_twitch_emotes() -> Vec<Emote> {
        vec![
            Emote {
                id: "25".to_string(),
                name: "Kappa".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "354".to_string(),
                name: "4Head".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/354/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "425618".to_string(),
                name: "LUL".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/425618/default/dark/3.0"
                    .to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "305954156".to_string(),
                name: "Pog".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/305954156/default/dark/3.0"
                    .to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "88".to_string(),
                name: "PogChamp".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/88/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "81273".to_string(),
                name: "BibleThump".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/81273/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "81248".to_string(),
                name: "Kreygasm".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/81248/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "81249".to_string(),
                name: "ResidentSleeper".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/81249/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "81274".to_string(),
                name: "FailFish".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/81274/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "81997".to_string(),
                name: "NotLikeThis".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/81997/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "166266".to_string(),
                name: "CoolCat".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/166266/default/dark/3.0"
                    .to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "191762".to_string(),
                name: "CoolStoryBob".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/191762/default/dark/3.0"
                    .to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "196892".to_string(),
                name: "SeemsGood".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/196892/default/dark/3.0"
                    .to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "245".to_string(),
                name: "KappaHD".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/245/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
            Emote {
                id: "1902".to_string(),
                name: "Keepo".to_string(),
                url: "https://static-cdn.jtvnw.net/emoticons/v2/1902/default/dark/3.0".to_string(),
                provider: EmoteProvider::Twitch,
                is_zero_width: None,
                local_url: None,
                emote_type: None,
                owner_id: None,
                width: None,
                height: None,
                owner_name: None,
                original_name: None,
                owner_ref: None,
                modifier_flags: None,
                ffz_sub_only: None,
                animated: None,
                is_unlisted: false,
            },
        ]
    }
}

impl Default for EmoteService {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A pinned mention from a chat this app never joined reads its emotes
    /// without touching the LRU: a hit is only peeked (recency stays), and
    /// nothing in the method writes a cache, journals a delta or starts a refresh.
    #[test]
    fn the_uncached_fetch_peeks_the_lru_and_never_writes_it() {
        let svc = EmoteService::new();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let set = |name: &str| EmoteSet {
                twitch: Vec::new(),
                bttv: Vec::new(),
                seven_tv: vec![Emote {
                    id: name.into(),
                    name: name.into(),
                    url: format!("https://cdn/{name}"),
                    provider: EmoteProvider::SevenTV,
                    is_zero_width: None,
                    local_url: None,
                    emote_type: None,
                    owner_id: None,
                    owner_name: None,
                    original_name: None,
                    owner_ref: None,
                    width: None,
                    height: None,
                    modifier_flags: None,
                    ffz_sub_only: None,
                    animated: None,
                    is_unlisted: false,
                }],
                ffz: Vec::new(),
                kick: Vec::new(),
                seven_tv_ok: true,
            };
            {
                let mut cache = svc.cache.write().await;
                for key in ["1", "2"] {
                    cache.put(
                        key.to_string(),
                        CachedEmoteSet { set: set(key), timestamp: SystemTime::now(), seven_tv_ok: true },
                    );
                }
            }
            let order = |cache: &lru::LruCache<String, CachedEmoteSet>| cache.iter().map(|(k, _)| k.clone()).collect::<Vec<_>>();
            let before = order(&*svc.cache.read().await);
            // The least recently used set is read: a `get` would have moved it to the front.
            let got = svc.fetch_channel_emotes_uncached(Some("room".into()), Some("1".into())).await.expect("a held set");
            assert_eq!(got.seven_tv[0].name, "1");
            assert_eq!(order(&*svc.cache.read().await), before, "recency did not move");
            assert_eq!(svc.cache.read().await.len(), 2, "nothing was written");
            // No channel id, nothing to read.
            assert!(svc.fetch_channel_emotes_uncached(Some("room".into()), None).await.is_none());
        });
        let src = include_str!("emote_service.rs");
        let body = &src[src.find("pub async fn fetch_channel_emotes_uncached").unwrap()..];
        let body = &body[..body.find("/// Drop a channel's cached emote set").unwrap()];
        for forbidden in [".put(", "put_dressed", "begin_refresh_window", "cache.write()", "replay_seventv_journal", "note_fetch_whole"] {
            assert!(!body.contains(forbidden), "the uncached fetch must not call {forbidden}");
        }
    }

    /// Only a 404 says a channel is not on 7TV; a refused or rate-limited
    /// request must never overwrite a good saved set with globals only.
    #[test]
    fn seventv_status_classes() {
        use reqwest::StatusCode;
        assert_eq!(classify_seventv_status(StatusCode::NOT_FOUND), SeventvAnswer::NotFound);
        for s in [StatusCode::BAD_REQUEST, StatusCode::FORBIDDEN, StatusCode::TOO_MANY_REQUESTS, StatusCode::GONE] {
            assert_eq!(classify_seventv_status(s), SeventvAnswer::Failed, "{s}");
        }
        for s in [StatusCode::INTERNAL_SERVER_ERROR, StatusCode::SERVICE_UNAVAILABLE] {
            assert_eq!(classify_seventv_status(s), SeventvAnswer::Outage, "{s}");
        }
    }

    /// Wide BetterTTV and FFZ emotes carry their 1x size, so they take their
    /// room before the image loads.
    #[test]
    fn bttv_and_ffz_carry_their_size() {
        let wide = EmoteService::parse_bttv_emote(&serde_json::json!({ "id": "w", "code": "eShrug", "width": 77, "height": 28 })).unwrap();
        assert_eq!((wide.width, wide.height), (Some(77), Some(28)));
        let square = EmoteService::parse_bttv_emote(&serde_json::json!({ "id": "s", "code": "LUL" })).unwrap();
        assert_eq!((square.width, square.height), (None, None));
        let ffz = EmoteService::parse_ffz_emoticon(&serde_json::json!({ "id": 3, "name": "WideHard", "width": 50, "height": 20, "urls": { "1": "a" } }), false).unwrap();
        assert_eq!((ffz.width, ffz.height), (Some(50), Some(20)));
    }

    /// A fetch never made counts as whole, so callers that read a cached set
    /// keep saving it; one recorded partial does not.
    #[test]
    fn fetch_was_whole_defaults_true() {
        assert!(fetch_was_whole("never-fetched-channel"));
        note_fetch_whole("partial-channel", false);
        assert!(!fetch_was_whole("partial-channel"));
        note_fetch_whole("partial-channel", true);
        assert!(fetch_was_whole("partial-channel"));
    }

    /// The emote menu draws animated emotes as their first frame while it
    /// scrolls, and lets known-still ones keep their disk copy. Each provider
    /// says which is which in its own way.
    #[test]
    fn every_provider_reports_whether_an_emote_animates() {
        let stv = parse_seventv_active_emotes(&[
            serde_json::json!({ "id": "a", "name": "catJAM", "data": { "id": "a", "animated": true } }),
            serde_json::json!({ "id": "b", "name": "Still", "data": { "id": "b", "animated": false } }),
            serde_json::json!({ "id": "c", "name": "Unknown", "data": { "id": "c" } }),
        ]);
        let flags: Vec<_> = stv.iter().map(|e| e.animated).collect();
        assert_eq!(flags, vec![Some(true), Some(false), None]);

        let bttv = EmoteService::parse_bttv_emote(&serde_json::json!({ "id": "x", "code": "catJAM", "animated": true })).unwrap();
        assert_eq!(bttv.animated, Some(true));
        let bttv = EmoteService::parse_bttv_emote(&serde_json::json!({ "id": "y", "code": "LUL", "animated": false })).unwrap();
        assert_eq!(bttv.animated, Some(false));

        let ffz_moving = serde_json::json!({ "id": 1, "name": "Dance", "urls": { "1": "a" }, "animated": { "1": "b" } });
        let ffz_still = serde_json::json!({ "id": 2, "name": "Still", "urls": { "1": "a" }, "animated": null });
        assert_eq!(EmoteService::parse_ffz_emoticon(&ffz_moving, false).unwrap().animated, Some(true));
        assert_eq!(EmoteService::parse_ffz_emoticon(&ffz_still, false).unwrap().animated, Some(false));

        // Unknown stays out of the payload, so older pages and stored sets agree.
        let json = serde_json::to_value(&stv[2]).unwrap();
        assert!(json.get("animated").is_none());
    }

    #[test]
    fn parses_active_emotes_with_nested_data() {
        let items = vec![serde_json::json!({
            "id": "active-id",
            "name": "PogChamp",
            "data": {
                "id": "data-id",
                "flags": 256,
                "host": { "files": [{ "width": 32 }] },
                "owner": { "display_name": "someone" }
            }
        })];
        let out = parse_seventv_active_emotes(&items);
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].id, "data-id");
        assert_eq!(out[0].name, "PogChamp");
        assert_eq!(out[0].is_zero_width, Some(true));
        assert_eq!(out[0].width, Some(32));
        assert_eq!(out[0].owner_name.as_deref(), Some("someone"));
    }

    #[test]
    fn parses_active_emotes_flat_fallback() {
        let items = vec![serde_json::json!({
            "id": "flat-id",
            "name": "Kappa",
            "flags": 0
        })];
        let out = parse_seventv_active_emotes(&items);
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].id, "flat-id");
        assert_eq!(out[0].is_zero_width, Some(false));
        assert_eq!(out[0].width, None);
        assert_eq!(out[0].owner_name, None);
    }

    #[test]
    fn active_emote_url_follows_the_files_the_cdn_lists() {
        let parse = |files: serde_json::Value| {
            let items = vec![serde_json::json!({
                "id": "e1",
                "name": "Fresh",
                "data": { "id": "e1", "host": { "files": files } }
            })];
            parse_seventv_active_emotes(&items).remove(0).url
        };
        // Only webp listed: the URL is the webp, not an avif that does not exist.
        assert_eq!(
            parse(serde_json::json!([{ "name": "1x.webp" }, { "name": "2x.webp" }])),
            "https://cdn.7tv.app/emote/e1/1x.webp"
        );
        assert_eq!(
            parse(serde_json::json!([{ "name": "1x.avif" }, { "name": "1x.webp" }])),
            "https://cdn.7tv.app/emote/e1/1x.webp"
        );
        assert_eq!(
            parse(serde_json::json!([{ "name": "1x.avif" }, { "name": "2x.webp" }])),
            "https://cdn.7tv.app/emote/e1/2x.webp"
        );
        assert_eq!(
            parse(serde_json::json!([{ "name": "3x.avif" }, { "name": "2x.avif" }])),
            "https://cdn.7tv.app/emote/e1/2x.avif"
        );
        assert_eq!(
            parse(serde_json::json!([])),
            "https://cdn.7tv.app/emote/e1/1x.webp"
        );
    }

    #[test]
    fn personal_emote_url_follows_the_files_the_cdn_lists() {
        let parse = |files: serde_json::Value| {
            let items = vec![serde_json::json!({
                "id": "p1",
                "name": "Mine",
                "data": { "id": "p1", "state": ["PERSONAL"], "host": { "files": files } }
            })];
            parse_personal_emotes(&items).remove(0).url
        };
        // Only webp listed: the URL is the webp, not an avif that does not exist.
        assert_eq!(
            parse(serde_json::json!([{ "name": "1x.webp" }, { "name": "2x.webp" }])),
            "https://cdn.7tv.app/emote/p1/1x.webp"
        );
        // Still processing: no files listed keeps the default.
        assert_eq!(
            parse(serde_json::json!([])),
            "https://cdn.7tv.app/emote/p1/1x.webp"
        );
    }

    #[test]
    fn personal_emotes_skip_those_not_yet_approved() {
        let items = vec![serde_json::json!({
            "id": "p2",
            "name": "Pending",
            "data": { "id": "p2", "state": [], "host": { "files": [] } }
        })];
        assert!(parse_personal_emotes(&items).is_empty());
    }

    #[test]
    fn set_id_from_post_change_payload() {
        let json = serde_json::json!({ "emote_set": null, "emote_set_id": "01ABC" });
        assert_eq!(seventv_active_set_id(&json).as_deref(), Some("01ABC"));
    }

    #[test]
    fn set_id_legacy_fallback() {
        let json = serde_json::json!({ "emote_set": { "id": "01DEF", "emotes": [] } });
        assert_eq!(seventv_active_set_id(&json).as_deref(), Some("01DEF"));
    }

    #[test]
    fn set_id_absent_or_empty() {
        assert_eq!(seventv_active_set_id(&serde_json::json!({})), None);
        assert_eq!(
            seventv_active_set_id(&serde_json::json!({ "emote_set_id": "" })),
            None
        );
    }

    #[test]
    fn user_id_comes_from_the_nested_user_not_the_connection_root() {
        // The root `id` is the PLATFORM id; the presence endpoint 400s on it.
        let json = serde_json::json!({
            "id": "71092938",
            "emote_set_id": "01FE9DRF000009TR6M9N941CYW",
            "user": { "id": "01FE9DRF000009TR6M9N941CYW" }
        });
        assert_eq!(
            seventv_user_id_from_payload(&json).as_deref(),
            Some("01FE9DRF000009TR6M9N941CYW")
        );
        assert_eq!(seventv_user_id_from_payload(&serde_json::json!({ "id": "1" })), None);
    }

    fn stv(id: &str, name: &str) -> Emote {
        Emote {
            id: id.to_string(),
            name: name.to_string(),
            url: format!("https://cdn.7tv.app/emote/{}/1x.avif", id),
            provider: EmoteProvider::SevenTV,
            is_zero_width: Some(false),
            local_url: None,
            emote_type: None,
            owner_id: None,
            width: None,
            height: None,
            owner_name: None,
            original_name: None,
            owner_ref: None,
            modifier_flags: None,
            ffz_sub_only: None,
            animated: None,
            is_unlisted: false,
        }
    }

    fn names(rows: &[Emote]) -> Vec<(&str, &str)> {
        rows.iter().map(|e| (e.id.as_str(), e.name.as_str())).collect()
    }

    // The seam the 2026-09-07 report sat on: a channel alias for an emote that
    // is also a global must survive, under the channel's name. Positive control:
    // revert compose_seventv to a dedupe-by-id and this fails.
    #[test]
    fn compose_channel_alias_beats_global_by_name_and_keeps_the_global_id() {
        let channel = vec![stv("X", "Cinema")];
        let globals = vec![stv("X", "7Cinema")];
        let out = compose_seventv(channel, &globals);
        // Same emote id twice is fine: two names, two words in chat.
        assert_eq!(names(&out), vec![("X", "Cinema"), ("X", "7Cinema")]);
    }

    #[test]
    fn compose_keeps_two_aliases_of_one_emote() {
        // kathi carried 44 of these pairs; dedupe-by-id kept only the first.
        let channel = vec![stv("X", "shutup"), stv("X", "shadup")];
        let out = compose_seventv(channel, &[]);
        assert_eq!(names(&out), vec![("X", "shutup"), ("X", "shadup")]);
    }

    #[test]
    fn compose_channel_shadows_global_with_the_same_name() {
        let channel = vec![stv("X", "Pog")];
        let globals = vec![stv("G", "Pog"), stv("G2", "Kappa")];
        let out = compose_seventv(channel, &globals);
        assert_eq!(names(&out), vec![("X", "Pog"), ("G2", "Kappa")]);
    }

    #[test]
    fn compose_repeated_name_within_the_channel_resolves_to_the_last_row() {
        // Legacy sets repeat names (kathi: MEGALUL from 2021-03 and again from
        // 2021-05). The newer add wins, in the first row's position, and the
        // result matches what a delta add of the same name would produce.
        let channel = vec![stv("A", "dup"), stv("C", "other"), stv("B", "dup")];
        let out = compose_seventv(channel, &[]);
        assert_eq!(names(&out), vec![("B", "dup"), ("C", "other")]);

        let mut patched = compose_seventv(vec![stv("A", "dup"), stv("C", "other")], &[]);
        let add = SeventvSetDelta {
            added: vec![stv("B", "dup")],
            ..Default::default()
        };
        apply_seventv_delta(&mut patched, &add, &[]);
        let mut a: Vec<(&str, &str)> = names(&out);
        let mut b: Vec<(&str, &str)> = names(&patched);
        a.sort();
        b.sort();
        assert_eq!(a, b);
    }

    #[test]
    fn delta_add_shadows_global_and_remove_restores_it() {
        let globals = vec![stv("G", "Pog")];
        let mut set = compose_seventv(vec![], &globals);
        assert_eq!(names(&set), vec![("G", "Pog")]);

        let add = SeventvSetDelta {
            added: vec![stv("X", "Pog")],
            ..Default::default()
        };
        let out = apply_seventv_delta(&mut set, &add, &globals);
        assert_eq!(names(&set), vec![("X", "Pog")]);
        assert_eq!(out.removed, vec![RemovedRow { id: "G".into(), name: "Pog".into() }]);
        assert_eq!(names(&out.added), vec![("X", "Pog")]);

        let remove = SeventvSetDelta {
            removed: vec![("X".into(), "Pog".into())],
            ..Default::default()
        };
        let out = apply_seventv_delta(&mut set, &remove, &globals);
        assert_eq!(names(&set), vec![("G", "Pog")]);
        assert_eq!(out.removed, vec![RemovedRow { id: "X".into(), name: "Pog".into() }]);
        assert_eq!(names(&out.added), vec![("G", "Pog")]);
        // The invariant: the patched set equals a fresh composition.
        assert_eq!(names(&set), names(&compose_seventv(vec![], &globals)));
    }

    #[test]
    fn delta_rename_frees_the_old_name_and_restores_its_global() {
        let globals = vec![stv("G", "Pog")];
        let mut set = compose_seventv(vec![stv("X", "Pog")], &globals);
        let rename = SeventvSetDelta {
            updated: vec![("X".into(), "Pog".into(), stv("X", "Pog2"))],
            ..Default::default()
        };
        apply_seventv_delta(&mut set, &rename, &globals);
        assert_eq!(names(&set), vec![("X", "Pog2"), ("G", "Pog")]);
        assert_eq!(
            names(&set),
            names(&compose_seventv(vec![stv("X", "Pog2")], &globals))
        );
    }

    #[test]
    fn delta_second_alias_add_keeps_the_first_alias() {
        let mut set = compose_seventv(vec![stv("X", "shutup")], &[]);
        let add = SeventvSetDelta {
            added: vec![stv("X", "shadup")],
            ..Default::default()
        };
        let out = apply_seventv_delta(&mut set, &add, &[]);
        assert_eq!(names(&set), vec![("X", "shutup"), ("X", "shadup")]);
        assert!(out.removed.is_empty());
    }

    #[test]
    fn delta_stale_removal_never_takes_a_row_that_since_took_the_name() {
        // Channel removed X/"Pog" long ago and later added Y/"Pog"; a late
        // replay of the first removal must not delete Y.
        let mut set = compose_seventv(vec![stv("Y", "Pog")], &[]);
        let remove = SeventvSetDelta {
            removed: vec![("X".into(), "Pog".into())],
            ..Default::default()
        };
        let out = apply_seventv_delta(&mut set, &remove, &[]);
        assert_eq!(names(&set), vec![("Y", "Pog")]);
        assert!(out.removed.is_empty() && out.added.is_empty());
    }

    fn add_delta(id: &str, name: &str) -> SeventvSetDelta {
        SeventvSetDelta {
            added: vec![stv(id, name)],
            ..Default::default()
        }
    }

    fn remove_delta(id: &str, name: &str) -> SeventvSetDelta {
        SeventvSetDelta {
            removed: vec![(id.into(), name.into())],
            ..Default::default()
        }
    }

    #[test]
    fn replay_adds_a_row_the_older_answer_lacks() {
        let channel = "journal-add";
        let window = begin_refresh_window(channel);
        journal_seventv_delta(channel, "room", &add_delta("X", "newOne"), &[]);
        let mut fetched = vec![stv("A", "old")];

        let (changed, _) = replay_seventv_journal(channel, window.start(), &mut fetched);

        assert_eq!(changed, 1);
        assert_eq!(names(&fetched), vec![("A", "old"), ("X", "newOne")]);
    }

    #[test]
    fn replay_removal_wins_over_a_fetched_row() {
        let channel = "journal-remove";
        let window = begin_refresh_window(channel);
        journal_seventv_delta(channel, "room", &remove_delta("B", "gone"), &[]);
        let mut fetched = vec![stv("A", "old"), stv("B", "gone")];

        replay_seventv_journal(channel, window.start(), &mut fetched);

        assert_eq!(names(&fetched), vec![("A", "old")]);
    }

    #[test]
    fn replay_renames_by_emote_id() {
        let channel = "journal-rename";
        let window = begin_refresh_window(channel);
        let rename = SeventvSetDelta {
            updated: vec![("B".into(), "before".into(), stv("B", "after"))],
            ..Default::default()
        };
        journal_seventv_delta(channel, "room", &rename, &[]);
        let mut fetched = vec![stv("A", "old"), stv("B", "before")];

        replay_seventv_journal(channel, window.start(), &mut fetched);

        assert_eq!(names(&fetched), vec![("A", "old"), ("B", "after")]);
    }

    #[test]
    fn replay_skips_a_delta_applied_before_the_fetch_began() {
        let channel = "journal-before";
        journal_seventv_delta(channel, "room", &add_delta("X", "early"), &[]);
        let window = begin_refresh_window(channel);
        let mut fetched = vec![stv("A", "old")];

        let (changed, _) = replay_seventv_journal(channel, window.start(), &mut fetched);

        assert_eq!(changed, 0);
        assert_eq!(names(&fetched), vec![("A", "old")]);
    }

    #[test]
    fn replaying_twice_changes_nothing_the_second_time() {
        let channel = "journal-twice";
        let window = begin_refresh_window(channel);
        journal_seventv_delta(channel, "room", &add_delta("X", "newOne"), &[]);
        journal_seventv_delta(channel, "room", &remove_delta("B", "gone"), &[]);
        let mut fetched = vec![stv("A", "old"), stv("B", "gone")];

        let (first, next) = replay_seventv_journal(channel, window.start(), &mut fetched);
        let rows = |set: &[Emote]| -> Vec<String> {
            set.iter().map(|e| format!("{}:{}", e.id, e.name)).collect()
        };
        let once = rows(&fetched);
        let (second, _) = replay_seventv_journal(channel, window.start(), &mut fetched);

        assert_eq!(first, 2);
        assert_eq!(second, 0);
        assert_eq!(rows(&fetched), once);
        // A later replay from where the first stopped has nothing new.
        assert_eq!(replay_seventv_journal(channel, next, &mut fetched).0, 0);
    }

    #[test]
    fn replay_keeps_the_order_deltas_were_applied() {
        let channel = "journal-order";
        let window = begin_refresh_window(channel);
        journal_seventv_delta(channel, "room", &add_delta("X", "flip"), &[]);
        journal_seventv_delta(channel, "room", &remove_delta("X", "flip"), &[]);
        let mut fetched = vec![stv("A", "old")];

        replay_seventv_journal(channel, window.start(), &mut fetched);

        assert_eq!(names(&fetched), vec![("A", "old")]);
    }

    #[test]
    fn the_journal_keeps_what_an_open_fetch_needs_and_drops_the_rest() {
        let t0 = Instant::now();
        let later = t0 + SEVENTV_JOURNAL_KEEP + Duration::from_secs(1);

        let mut idle = DeltaJournal::default();
        idle.push("c", "room", &add_delta("X", "one"), &[], t0);
        idle.trim(later);
        assert!(idle.channels.is_empty());

        let mut open = DeltaJournal::default();
        let (token, start) = open.begin("c");
        open.push("c", "room", &add_delta("X", "one"), &[], t0);
        open.trim(later);
        assert_eq!(open.since("c", start).0.len(), 1);
        open.end("c", token, later);
        assert!(open.channels.is_empty());
        assert!(open.in_flight.is_empty());
    }

    #[test]
    fn the_journal_holds_a_bounded_number_of_deltas_per_channel() {
        let t0 = Instant::now();
        let mut journal = DeltaJournal::default();
        let (_token, start) = journal.begin("c");
        for i in 0..(SEVENTV_JOURNAL_MAX + 40) {
            journal.push("c", "room", &add_delta(&format!("E{i}"), &format!("n{i}")), &[], t0);
        }
        assert_eq!(journal.since("c", start).0.len(), SEVENTV_JOURNAL_MAX);
    }

    #[tokio::test]
    async fn a_cached_set_carries_a_delta_applied_after_it_was_stored() {
        let svc = EmoteService::new();
        let channel = "cache-patched";
        let mut set = EmoteSet::new();
        set.seven_tv = vec![stv("A", "old")];
        svc.cache.write().await.put(
            channel.to_string(),
            CachedEmoteSet {
                set,
                timestamp: SystemTime::now(),
                seven_tv_ok: true,
            },
        );

        svc.apply_seventv_delta_cached(channel, &add_delta("X", "newOne"), &[]).await;

        let (cached, _) = svc
            .fetch_channel_emotes_checked(None, Some(channel.to_string()), None, None)
            .await
            .expect("served from the cache");
        assert_eq!(names(&cached.seven_tv), vec![("A", "old"), ("X", "newOne")]);
    }

    /// Live proof that the composed dictionary is complete for a real channel:
    /// every (id, alias) row 7TV serves is present, and every extra row is a
    /// global. Network-bound and slow (a 14 MB document, twice), so ignored by
    /// default; run it as the acceptance check for the dictionary:
    ///
    ///   cargo test --no-default-features live_channel_dictionary -- --ignored --nocapture
    ///
    /// SEVENTV_LIVE_CHANNEL_ID overrides the channel. The default is kathi:
    /// about 6,200 rows with 44 duplicate-alias pairs, the case that broke.
    #[test]
    #[ignore = "network: fetches a real channel from 7TV"]
    fn live_channel_dictionary_is_complete() {
        let channel_id = std::env::var("SEVENTV_LIVE_CHANNEL_ID")
            .unwrap_or_else(|_| "418422047".to_string());
        tauri::async_runtime::block_on(async {
            let svc = EmoteService::new();
            let started = Instant::now();
            let (rows, ok) = svc
                .fetch_7tv_emotes(None, Some(channel_id.clone()))
                .await
                .expect("fetch_7tv_emotes");
            let fetch_ms = started.elapsed().as_millis();
            assert!(ok, "channel document fetch was not authoritative");

            // Independent truth: the raw document, read with a plain client.
            let http = crate::services::http::client_unbounded();
            let truth: serde_json::Value = http
                .get(format!("https://7tv.io/v3/users/twitch/{channel_id}"))
                .timeout(Duration::from_secs(60))
                .send()
                .await
                .expect("truth fetch")
                .json()
                .await
                .expect("truth json");
            let live: Vec<(String, String)> = truth
                .pointer("/emote_set/emotes")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|e| {
                            let id = e.pointer("/data/id").or_else(|| e.get("id"))?.as_str()?;
                            let name = e.get("name")?.as_str()?;
                            Some((id.to_string(), name.to_string()))
                        })
                        .collect()
                })
                .unwrap_or_default();
            let globals: serde_json::Value = http
                .get("https://7tv.io/v3/emote-sets/global")
                .timeout(Duration::from_secs(60))
                .send()
                .await
                .expect("globals fetch")
                .json()
                .await
                .expect("globals json");
            let global_names: std::collections::HashSet<String> = globals
                .get("emotes")
                .and_then(|v| v.as_array())
                .map(|a| {
                    a.iter()
                        .filter_map(|e| e.get("name")?.as_str().map(String::from))
                        .collect()
                })
                .unwrap_or_default();

            // Coverage is by NAME: a name-keyed dictionary holds one row per
            // name, so a set that repeats a name (legacy rows) is complete when
            // every distinct name is present and each repeated name resolves to
            // its LAST row, as the delta path and 7TV's own client do.
            let ours_by_name: HashMap<&str, &Emote> =
                rows.iter().map(|e| (e.name.as_str(), e)).collect();
            let mut last_by_name: HashMap<&str, &str> = HashMap::new();
            let mut name_counts: HashMap<&str, usize> = HashMap::new();
            let mut id_counts: HashMap<&str, usize> = HashMap::new();
            for (id, name) in &live {
                last_by_name.insert(name.as_str(), id.as_str());
                *name_counts.entry(name.as_str()).or_insert(0) += 1;
                *id_counts.entry(id.as_str()).or_insert(0) += 1;
            }
            let repeated_names = name_counts.values().filter(|n| **n > 1).count();
            let dup_alias_ids = id_counts.values().filter(|n| **n > 1).count();
            let missing: Vec<&str> = last_by_name
                .keys()
                .copied()
                .filter(|n| !ours_by_name.contains_key(n))
                .collect();
            let wrong_winner: Vec<(&str, &str, &str)> = last_by_name
                .iter()
                .filter_map(|(n, want)| {
                    let got = ours_by_name.get(n)?;
                    (got.id != *want).then_some((*n, *want, got.id.as_str()))
                })
                .collect();
            let extra: Vec<&Emote> = rows
                .iter()
                .filter(|e| {
                    !last_by_name.contains_key(e.name.as_str()) && !global_names.contains(&e.name)
                })
                .collect();
            eprintln!(
                "channel {channel_id}: fetched in {fetch_ms} ms; live rows {}, distinct names {}, composed rows {}, duplicate-alias ids {}, repeated names {}, missing names {}, wrong winners {}, extra {}",
                live.len(),
                last_by_name.len(),
                rows.len(),
                dup_alias_ids,
                repeated_names,
                missing.len(),
                wrong_winner.len(),
                extra.len()
            );
            assert!(
                missing.is_empty(),
                "live names missing from the dictionary: {:?}",
                missing.iter().take(10).collect::<Vec<_>>()
            );
            assert!(
                wrong_winner.is_empty(),
                "repeated names not resolved to their last row (name, want, got): {:?}",
                wrong_winner.iter().take(10).collect::<Vec<_>>()
            );
            assert!(
                extra.is_empty(),
                "rows that are neither channel nor global: {:?}",
                extra.iter().map(|e| &e.name).take(10).collect::<Vec<_>>()
            );
        });
    }

    #[test]
    fn ffz_modifier_emoticon_parses_flags_and_rides_zero_width() {
        let item = serde_json::json!({
            "id": 720508,
            "name": "ffzX",
            "modifier": true,
            "modifier_flags": 3,
            "urls": { "1": "https://cdn.frankerfacez.com/emote/720508/1" }
        });
        let e = EmoteService::parse_ffz_emoticon(&item, false).unwrap();
        assert_eq!(e.is_zero_width, Some(true));
        assert_eq!(e.modifier_flags, Some(3));
        assert_eq!(e.ffz_sub_only, None);
    }

    #[test]
    fn ffz_sub_only_set_marks_emote() {
        let item = serde_json::json!({
            "id": 720510,
            "name": "ffzRainbow",
            "modifier": true,
            "modifier_flags": 2049
        });
        let e = EmoteService::parse_ffz_emoticon(&item, true).unwrap();
        assert_eq!(e.ffz_sub_only, Some(true));
        assert_eq!(e.modifier_flags, Some(2049));
    }

    #[test]
    fn ffz_plain_emoticon_has_no_modifier_fields() {
        let item = serde_json::json!({
            "id": 1,
            "name": "PlainEmote",
            "modifier": false,
            "modifier_flags": 0
        });
        let e = EmoteService::parse_ffz_emoticon(&item, false).unwrap();
        assert_eq!(e.is_zero_width, None);
        assert_eq!(e.modifier_flags, None);
        assert_eq!(e.ffz_sub_only, None);
    }

    // The renderer hand-mirrors this bit table in TypeScript, so these assert
    // literal integers rather than the constants: a bit reassigned on one side
    // and not the other has to fail here, not in a live chat.
    #[test]
    fn bttv_prefix_modifier_parses_flags_and_rides_zero_width() {
        let item = serde_json::json!({
            "id": "64e3b31920cb0d25d950a9f9",
            "code": "w!",
            "imageType": "png",
            "animated": false,
            "modifier": true
        });
        let e = EmoteService::parse_bttv_emote(&item).unwrap();
        assert_eq!(e.is_zero_width, Some(true));
        // Hidden | Prefix | BttvWide
        assert_eq!(e.modifier_flags, Some(786433));
    }

    #[test]
    fn bttv_modifiers_reusing_ffz_bits_match_them_exactly() {
        for (code, expected) in [
            ("h!", 1 | (1 << 18) | (1 << 1)),  // Hidden | Prefix | FlipX
            ("c!", 1 | (1 << 18) | (1 << 14)), // Hidden | Prefix | Cursed
            ("z!", 1 | (1 << 18) | (1 << 17)), // Hidden | Prefix | NoSpace
        ] {
            let item = serde_json::json!({ "id": "x", "code": code, "modifier": true });
            let e = EmoteService::parse_bttv_emote(&item).unwrap();
            assert_eq!(e.modifier_flags, Some(expected), "code {}", code);
        }
    }

    #[test]
    fn bttv_overlay_emote_is_zero_width_without_flags() {
        let item = serde_json::json!({
            "id": "5e76d399d6581c3724c0f0b8",
            "code": "cvMask",
            "modifier": false
        });
        let e = EmoteService::parse_bttv_emote(&item).unwrap();
        assert_eq!(e.is_zero_width, Some(true));
        assert_eq!(e.modifier_flags, None);
    }

    #[test]
    fn bttv_unknown_modifier_code_renders_as_a_plain_emote() {
        // BetterTTV renders a modifier missing from its own map as ordinary
        // art rather than guessing an effect, and so do we.
        let item = serde_json::json!({ "id": "abc", "code": "q!", "modifier": true });
        let e = EmoteService::parse_bttv_emote(&item).unwrap();
        assert_eq!(e.is_zero_width, None);
        assert_eq!(e.modifier_flags, None);
    }

    #[test]
    fn bttv_plain_emote_has_no_modifier_fields() {
        let item = serde_json::json!({ "id": "def", "code": "Kappa", "modifier": false });
        let e = EmoteService::parse_bttv_emote(&item).unwrap();
        assert_eq!(e.url, "https://cdn.betterttv.net/emote/def/2x");
        assert_eq!(e.is_zero_width, None);
        assert_eq!(e.modifier_flags, None);
        assert_eq!(e.ffz_sub_only, None);
    }

    #[test]
    fn seventv_active_flag_bit_1_marks_zero_width() {
        let items = vec![serde_json::json!({
            "id": "e1",
            "name": "ChannelZW",
            "flags": 1,
            "data": { "id": "e1", "flags": 0 }
        })];
        let parsed = parse_seventv_active_emotes(&items);
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].is_zero_width, Some(true));
    }
}

#[cfg(test)]
mod broadcaster_id_tests {
    use super::twitch_broadcaster_id;

    #[test]
    fn keeps_a_numeric_twitch_id() {
        assert_eq!(twitch_broadcaster_id(true, Some("71092938")), Some("71092938"));
    }

    #[test]
    fn drops_ids_helix_would_reject() {
        // A YouTube channel id under a caller that forgot to pass `provider`:
        // the flag says Twitch, the value says otherwise, and the value wins.
        assert_eq!(twitch_broadcaster_id(true, Some("UChNWxrTlmh4IRSevon1X93g")), None);
        assert_eq!(twitch_broadcaster_id(true, Some("")), None);
        assert_eq!(twitch_broadcaster_id(true, None), None);
        // Correctly-flagged non-Twitch stays dropped even when it looks numeric.
        assert_eq!(twitch_broadcaster_id(false, Some("12345")), None);
    }
}

#[cfg(test)]
mod keep_held_rows_tests {
    use super::{keep_held_rows, Emote, EmoteProvider, EmoteSet};

    fn emote(name: &str, provider: EmoteProvider) -> Emote {
        Emote {
            id: name.to_string(),
            name: name.to_string(),
            url: String::new(),
            provider,
            is_zero_width: None,
            local_url: None,
            emote_type: None,
            owner_id: None,
            width: None,
            height: None,
            owner_name: None,
            original_name: None,
            owner_ref: None,
            modifier_flags: None,
            ffz_sub_only: None,
            animated: None,
            is_unlisted: false,
        }
    }

    fn set(twitch: &[&str], bttv: &[&str], ffz: &[&str]) -> EmoteSet {
        EmoteSet {
            twitch: twitch.iter().map(|n| emote(n, EmoteProvider::Twitch)).collect(),
            bttv: bttv.iter().map(|n| emote(n, EmoteProvider::BTTV)).collect(),
            seven_tv: Vec::new(),
            ffz: ffz.iter().map(|n| emote(n, EmoteProvider::FFZ)).collect(),
            kick: Vec::new(),
            seven_tv_ok: true,
        }
    }

    fn names(v: &[Emote]) -> Vec<&str> {
        v.iter().map(|e| e.name.as_str()).collect()
    }

    #[test]
    fn failed_providers_keep_held_rows() {
        let mut fresh = set(&["Kappa"], &[], &[]);
        let covered = keep_held_rows(&mut fresh, set(&["Kappa", "SubEmote"], &["catJAM"], &["Pepega"]), false, false, false);
        assert!(covered);
        assert_eq!(names(&fresh.bttv), ["catJAM"]);
        assert_eq!(names(&fresh.ffz), ["Pepega"]);
        assert_eq!(names(&fresh.twitch), ["Kappa", "SubEmote"]);
    }

    #[test]
    fn successful_providers_take_the_fresh_answer() {
        // An authoritative empty answer (the channel removed every FFZ emote)
        // must replace the held rows, or removals would never land.
        let mut fresh = set(&["Kappa"], &["newBTTV"], &[]);
        assert!(keep_held_rows(&mut fresh, set(&["Old"], &["oldBTTV"], &["oldFFZ"]), true, true, true));
        assert_eq!(names(&fresh.bttv), ["newBTTV"]);
        assert!(fresh.ffz.is_empty());
        assert_eq!(names(&fresh.twitch), ["Kappa"]);
    }

    #[test]
    fn nothing_held_keeps_the_partial_result() {
        let mut fresh = set(&[], &["globalOnly"], &[]);
        // Nothing covered the failures, so the set must retry soon.
        assert!(!keep_held_rows(&mut fresh, set(&[], &[], &[]), false, false, true));
        assert_eq!(names(&fresh.bttv), ["globalOnly"]);
    }

    #[test]
    fn seventv_parsers_extract_unlisted_flag() {
        let items = vec![
            serde_json::json!({
                "id": "e1",
                "name": "HiddenOne",
                "data": { "id": "e1", "listed": false, "state": ["PERSONAL"] }
            }),
            serde_json::json!({
                "id": "e2",
                "name": "PublicOne",
                "data": { "id": "e2", "listed": true, "state": ["PERSONAL"] }
            }),
            serde_json::json!({
                "id": "e3",
                "name": "DefaultOne",
                "data": { "id": "e3", "state": ["PERSONAL"] }
            }),
        ];
        let active = super::parse_seventv_active_emotes(&items);
        assert!(active.iter().find(|e| e.name == "HiddenOne").unwrap().is_unlisted);
        assert!(!active.iter().find(|e| e.name == "PublicOne").unwrap().is_unlisted);
        assert!(!active.iter().find(|e| e.name == "DefaultOne").unwrap().is_unlisted);

        let personal = super::parse_personal_emotes(&items);
        assert!(personal.iter().find(|e| e.name == "HiddenOne").unwrap().is_unlisted);
        assert!(!personal.iter().find(|e| e.name == "PublicOne").unwrap().is_unlisted);
        assert!(!personal.iter().find(|e| e.name == "DefaultOne").unwrap().is_unlisted);
    }
}

#[cfg(test)]
#[path = "emote_service_smiley_tests.rs"]
mod smiley_tests;
