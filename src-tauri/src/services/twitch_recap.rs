//! Twitch Recap for the signed-in member: the yearly hours published so their
//! StreamNook profile can count the watching they did before they joined, the
//! Recap card on the Following view in December, and the cache the Recap
//! story reads its years and emote answers from.
//!
//! Twitch's annual recap (`Query.annualRecap`) is the only viewer-side watch
//! total Twitch exposes, one closed year at a time. This service fetches every
//! year Twitch offers for the signed-in account, keeps the answers on disk (a
//! closed year never changes), and posts them to `/api/v1/stats/recap`. The
//! server decides which years count, against the member's join date, because
//! every viewer of the profile must see the same number.
//!
//! ## Which token
//!
//! Only what the member already has; this never asks them to sign in to
//! anything. The twitch.tv web session their StreamNook sign-in created
//! (`TwitchAuthService`, the same one the Turbo and subscription checks use).
//! It is the only credential that works: Twitch's GQL refuses our own client
//! ids, and refuses the StreamNook login token under its web client id ("The
//! Authorization token is invalid"). The account is read back from that
//! session (`currentUser.id`) and the write is authenticated as that same
//! account, so a recap can never be filed under a different member.
//!
//! ## Which years
//!
//! Twitch accepts only the years it has published (`YEAR_2023` onwards), and a
//! year it has not published fails validation (`Unknown type ViewerRecap2026`).
//! The walk runs from the first year to the newest one Twitch should have by
//! the viewer's own calendar (`expected_newest`: this year from 1 December,
//! last year before that), which picks up each new recap in December with no
//! release. A year counts only when its answer names that year's type and has
//! hours (`viewer_payload`, shared with the story). The newest year often
//! validates before its data exists: a failed or empty answer for it ends the
//! walk and keeps the earlier years, and a year already kept is never dropped
//! because one probe came back empty.
//!
//! ## When
//!
//! A tick runs a while after launch, then daily, and again shortly after every
//! confirmed sign-in (`signed_in`, from `member_signin`, which fires once per
//! member per app session: at launch for a saved account and after a fresh
//! sign-in). Without that, a member who signed in after the first tick waited
//! a day, which on a phone means the next cold start, and then only if they
//! stayed past the first delay: most one-visit phone members never got their
//! Recap. The phones' first tick also comes sooner (`FIRST_DELAY`), since their
//! web session read is one cheap call, not a hidden window. A probe is due once
//! a week, and once a day in December and January while the newest year is
//! still missing (`probe_plan`), since Twitch publishes a year on one day.
//!
//! ## The cache
//!
//! `twitch_recap.json`, per Twitch user id: the years, the probe and publish
//! state, the years whose Home card the viewer closed, and Twitch's answers
//! about the Recap emote. Every write goes through `update_cache`, under one
//! lock, against the in-memory copy (filled from the file on first use), so a
//! card closed while a tick waits on the network is never lost to the tick
//! writing back what it read before, and the Home card reads memory, never the
//! file. A file that does not parse is set aside as `twitch_recap.json.bad`;
//! any other read error writes nothing, so a good file is never replaced by an
//! empty one.
//!
//! ## Cost
//!
//! One tick a day, and a tick does nothing unless a probe is due or an answer
//! is still unpublished. A probe is a handful of small GQL requests. Nothing
//! stays resident beyond the tiny cache, in memory and on disk.

use std::collections::BTreeMap;
use std::path::Path;
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;

use chrono::{Datelike, NaiveDate};
use log::{debug, warn};
use once_cell::sync::Lazy;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sn_i18n::FluentValue;
use tauri::Manager;
use tokio::sync::Notify;

use crate::models::settings::AppState;
use crate::rt::AppHandle;
use crate::services::account_store::AccountStore;
use crate::services::auth_proxy;
use crate::services::i18n::{self, t, t_args};

/// The first year Twitch publishes a recap for.
const FIRST_YEAR: i32 = 2023;

/// The years the Recap story has words for. The Home card offers only these,
/// so it never opens a year the story cannot draw; `twitch_recap_story` reads
/// the same list.
pub(crate) const STORY_YEARS: &[i32] = &[2023, 2024, 2025, 2026];

/// The years Twitch gives an emote for sharing the Recap.
pub(crate) const GRANT_YEARS: &[i32] = &[2026];

/// Delay before the first tick, clear of boot and of the version report. A
/// desktop reads the web session through a short-lived hidden window, so it
/// waits out boot; a phone reads one cookie jar, and many phone visits are
/// shorter than three minutes.
#[cfg(desktop)]
const FIRST_DELAY: Duration = Duration::from_secs(3 * 60);
#[cfg(not(desktop))]
const FIRST_DELAY: Duration = Duration::from_secs(30);

/// How often the loop wakes. Cheap: a tick with nothing to do reads memory.
const TICK: Duration = Duration::from_secs(24 * 60 * 60);

/// How soon a tick that failed (a Twitch or StreamNook request) tries again.
const RETRY: Duration = Duration::from_secs(60 * 60);

/// How long after a confirmed sign-in the tick runs, so the account registry
/// and the web session (on an iPhone, the cookies the shell pushes after its
/// sign-in sheet) have settled.
const SIGNIN_SETTLE: Duration = Duration::from_secs(20);

/// Wakes the loop after a sign-in. `notify_one` keeps a permit when the loop is
/// busy or still in its first delay, so a sign-in is never missed.
static SIGNED_IN: Lazy<Notify> = Lazy::new(Notify::new);

/// How long a probe's answers are trusted before Twitch is asked again, which
/// is how a newly published year, or a year that had no data, is picked up.
const PROBE_TTL_MS: i64 = 7 * 24 * 60 * 60 * 1000;

/// The same in December and January while the newest year is still missing:
/// Twitch publishes a year on one day, and a week's wait would hide the Home
/// card for a good part of its window.
const NEW_YEAR_TTL_MS: i64 = 24 * 60 * 60 * 1000;

/// Bound on reading the web session. On a phone it waits on the UI thread, and a
/// backgrounded webview must not park the loop forever.
const TOKEN_BUDGET: Duration = Duration::from_secs(30);

const CACHE_FILE: &str = "twitch_recap.json";

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug, Default)]
pub struct YearRecap {
    pub hours: i64,
    pub days: i64,
    /// Absent from caches written before these fields; `CACHE_SCHEMA` makes
    /// those entries fetch again.
    #[serde(default)]
    pub chats: i64,
    /// Channel points earned in the year's top channels: Recap has no yearly
    /// points total, only one per top channel.
    #[serde(default)]
    pub points: i64,
    #[serde(default)]
    pub subs_gifted: i64,
}

/// Bumped whenever `YearRecap` gains a field, so every account fetches its
/// years again and re-publishes them. Re-publishing is safe: the server stores
/// each year once and recounts, so nothing is ever counted twice. The other
/// fields of `AccountRecap` default on their own and never bump it.
const CACHE_SCHEMA: u32 = 2;

#[derive(Serialize, Deserialize, Default, Clone, Debug, PartialEq)]
struct AccountRecap {
    /// Years with a recap that has hours in it. A year with no data is not
    /// kept, so the next probe asks again.
    years: BTreeMap<i32, YearRecap>,
    last_probe_ms: i64,
    /// Whether the server has the current `years`.
    published: bool,
    /// The `CACHE_SCHEMA` these years were fetched under (0 before it existed).
    #[serde(default)]
    schema: u32,
    /// Years whose Recap card on Following the viewer closed, sorted.
    #[serde(default)]
    dismissed: Vec<i32>,
    /// Years Twitch said it granted the Recap emote for, sorted.
    #[serde(default)]
    granted: Vec<i32>,
    /// Years Twitch said it has no Recap emote for this viewer
    /// (`NOT_SUPPORTED`, `RECAP_NOT_FOUND`), sorted. Final: never asked again.
    #[serde(default)]
    not_offered: Vec<i32>,
}

/// Per Twitch user id.
type RecapCache = BTreeMap<String, AccountRecap>;

/// The Recap card on the Following view. Only values that come from the cache
/// and the date, never a clock, so the same day always gives the same card and
/// a window that re-reads the snapshot on every push never sees a change.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapHomeCard {
    pub year: i32,
    pub hours_text: String,
}

/// Whether the viewer can still get Twitch's Recap emote for a year by
/// sharing. A contract type of `twitch_recap_story`, which re-exports it from
/// here (`pub use crate::services::twitch_recap::EmoteState;`) so this file
/// builds before that one exists.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum EmoteState {
    Granted,
    Available,
    None,
}

/// What a tick has to do for one account.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct ProbePlan {
    /// Ask Twitch for the years again.
    fetch: bool,
    /// Send the cached years to the server.
    publish: bool,
}

/// Start the daily loop. Call once, from setup.
pub fn start(app: AppHandle) {
    i18n::on_locale_changed(|_| crate::services::home_snapshot::note_recap());
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(FIRST_DELAY).await;
        loop {
            let wait = match tick(&app).await {
                Ok(()) => TICK,
                Err(e) => {
                    warn!("[TwitchRecap] {e}");
                    RETRY
                }
            };
            tokio::select! {
                _ = tokio::time::sleep(wait) => {}
                _ = SIGNED_IN.notified() => tokio::time::sleep(SIGNIN_SETTLE).await,
            }
        }
    });
}

/// A member's sign-in was confirmed: fetch and publish their Recap soon, not
/// on the next daily tick. Cheap when nothing is due.
pub fn signed_in() {
    SIGNED_IN.notify_one();
}

async fn tick(app: &AppHandle) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    let today = chrono::Local::now().date_naive();

    // Nothing to ask Twitch and nothing to publish for the signed-in account:
    // skip the web session read, which on a desktop opens a short-lived hidden
    // window. The registry is only the cheap gate; the account actually used is
    // the one the web session names below.
    let Some(primary) = AccountStore::primary().map(|a| a.user_id) else {
        return Ok(());
    };
    let plan = read_copy(|c| probe_plan(c.get(&primary), now, today))?;
    if !plan.fetch && !plan.publish {
        return Ok(());
    }

    // Never asks the member for anything: without a twitch.tv session the next
    // tick tries again.
    let Some(token) = web_session_token(app).await else {
        return Ok(());
    };
    let user_id = current_user_id(&token).await?;

    if read_copy(|c| probe_plan(c.get(&user_id), now, today))?.fetch {
        let fetched = walk_years(expected_newest(today), |year| {
            let body = json!({ "query": year_query(&user_id, year) });
            let token = token.as_str();
            async move {
                auth_proxy::gql_query(token, body)
                    .await
                    .map_err(|e| format!("recap {year} request failed: {e:#}"))
            }
        })
        .await?;
        // Applied to the cache as it is now, not as it was before the network
        // calls, so a card closed meanwhile stays closed.
        update_cache(|c| apply_probe(c, &user_id, fetched, now))?;
        crate::services::home_snapshot::note_recap();
    }

    let unpublished = read_copy(|c| {
        c.get(&user_id)
            .filter(|a| !a.published && !a.years.is_empty())
            .map(|a| a.years.clone())
    })?;
    if let Some(years) = unpublished {
        publish(&user_id, &years).await?;
        update_cache(|c| mark_published(c, &user_id, &years))?;
    }
    Ok(())
}

/// What reading the member's twitch.tv session gave.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum WebSession {
    Token(String),
    /// No session: the member's sign-in made none, or it ended.
    Missing,
    /// The session did not answer within the budget (a cold hidden window):
    /// not a sign-out, so a story says "try again" rather than "sign in".
    Slow,
}

/// Read the twitch.tv session the member's StreamNook sign-in created.
pub(crate) async fn read_web_session(app: &AppHandle) -> WebSession {
    let Some(auth) = app.try_state::<AppState>().map(|s| s.twitch_auth.clone()) else {
        return WebSession::Missing;
    };
    match tokio::time::timeout(TOKEN_BUDGET, auth.get_token()).await {
        Ok(Ok(t)) => WebSession::Token(t),
        Ok(Err(e)) => {
            debug!("[TwitchRecap] no web session: {e}");
            WebSession::Missing
        }
        Err(_) => {
            debug!("[TwitchRecap] web session read timed out");
            WebSession::Slow
        }
    }
}

/// The twitch.tv session's token, if it can be read in time.
pub(crate) async fn web_session_token(app: &AppHandle) -> Option<String> {
    match read_web_session(app).await {
        WebSession::Token(t) => Some(t),
        WebSession::Missing | WebSession::Slow => None,
    }
}

/// The Twitch user id the web session belongs to.
pub(crate) async fn current_user_id(token: &str) -> Result<String, String> {
    let resp = auth_proxy::gql_query(token, json!({ "query": "query { currentUser { id } }" }))
        .await
        .map_err(|e| format!("currentUser request failed: {e:#}"))?;
    resp["data"]["currentUser"]["id"]
        .as_str()
        .filter(|id| !id.is_empty())
        .map(str::to_string)
        .ok_or_else(|| format!("no currentUser in the answer: {}", resp["errors"]))
}

/// The newest year Twitch should have published by the viewer's own calendar:
/// this year from 1 December, last year before that. Local, not UTC: on the
/// evening of 31 December in the Americas it is already next year in UTC.
fn expected_newest(today_local: NaiveDate) -> i32 {
    if today_local.month() == 12 {
        today_local.year()
    } else {
        today_local.year() - 1
    }
}

/// The one rule for whether a tick asks Twitch again and whether it publishes.
/// No entry yet: ask. Otherwise ask once the answers are a week old, or a day
/// old in December and January while the newest expected year is missing, or
/// when they were fetched under an older `CACHE_SCHEMA`.
fn probe_plan(entry: Option<&AccountRecap>, now_ms: i64, today_local: NaiveDate) -> ProbePlan {
    let Some(a) = entry else {
        return ProbePlan { fetch: true, publish: false };
    };
    let waiting_for_new_year =
        matches!(today_local.month(), 12 | 1) && !a.years.contains_key(&expected_newest(today_local));
    let ttl = if waiting_for_new_year { NEW_YEAR_TTL_MS } else { PROBE_TTL_MS };
    ProbePlan {
        fetch: now_ms - a.last_probe_ms >= ttl || a.schema < CACHE_SCHEMA,
        publish: !a.published && !a.years.is_empty(),
    }
}

/// Every published year's recap with hours, from `FIRST_YEAR` to `newest`,
/// each asked through `ask`. A year Twitch has not published ends the walk.
/// The newest year is often published before its data is ready: a failed
/// answer for it ends the walk too and keeps the earlier years, unless it says
/// the session is signed out. Any other failure aborts the whole probe, so a
/// transient error never reads as "this member has no recap".
async fn walk_years<F, Fut>(newest: i32, mut ask: F) -> Result<BTreeMap<i32, YearRecap>, String>
where
    F: FnMut(i32) -> Fut,
    Fut: std::future::Future<Output = Result<Value, String>>,
{
    let mut years = BTreeMap::new();
    for year in FIRST_YEAR..=newest {
        let resp = ask(year).await?;
        match classify(&resp, year) {
            YearAnswer::Recap(r) => {
                years.insert(year, r);
            }
            YearAnswer::Empty => {}
            YearAnswer::NotPublished => break,
            YearAnswer::Failed(detail)
                if year == newest && !detail.to_ascii_lowercase().contains("unauthenticated") =>
            {
                debug!("[TwitchRecap] {year} is not ready yet: {detail}");
                break;
            }
            YearAnswer::Failed(detail) => return Err(format!("recap {year}: {detail}")),
        }
    }
    Ok(years)
}

/// Inline, because each year's viewer payload is its own union member
/// (`ViewerRecap2025`) and the year is an enum literal. `__typename` is what
/// `viewer_payload` checks the answer is that year's.
fn year_query(user_id: &str, year: i32) -> String {
    let id = serde_json::to_string(user_id).expect("a string serializes");
    format!(
        "query {{ annualRecap(channelID: {id}, options: {{year: YEAR_{year}}}) {{ error viewerRecap {{ __typename ... on ViewerRecap{year} {{ totalHoursWatched distinctDaysWatched totalChatsSent totalSubsGifted topViewedChannels {{ totalChannelPointsEarned }} }} }} }} }}"
    )
}

/// What one year's `annualRecap` answer says about the viewer, shared by the
/// tick and the Recap story so both call a year ready on the same rule.
#[derive(Debug, PartialEq)]
pub(crate) enum ViewerPayload<'a> {
    /// `viewerRecap.__typename` is `ViewerRecap<year>` and it has hours. Holds
    /// the `viewerRecap` object itself, borrowed from the answer.
    Ready(&'a Value),
    /// Twitch answered, but without that year's type or without hours: the
    /// year's data is not out yet for this viewer, or they watched nothing.
    NotReady,
    /// No `annualRecap` at all: a validation error, a signed-out session or
    /// Twitch failing.
    Failed,
}

/// Reads one year's answer. `annualRecap.error` is only logged: Twitch's
/// codes for it are not documented, and the type name plus hours decide.
pub(crate) fn viewer_payload(resp: &Value, year: i32) -> ViewerPayload<'_> {
    let recap = &resp["data"]["annualRecap"];
    if recap.is_null() {
        return ViewerPayload::Failed;
    }
    if let Some(error) = recap["error"].as_str() {
        debug!("[TwitchRecap] {year}: Twitch says {error}");
    }
    let viewer = &recap["viewerRecap"];
    let typed = viewer["__typename"].as_str() == Some(format!("ViewerRecap{year}").as_str());
    if typed && viewer["totalHoursWatched"].as_i64().unwrap_or(0) > 0 {
        ViewerPayload::Ready(viewer)
    } else {
        ViewerPayload::NotReady
    }
}

#[derive(Debug, PartialEq, Eq)]
enum YearAnswer {
    Recap(YearRecap),
    /// Twitch answered with no hours for that year: not out yet for this
    /// viewer, or no watching recorded.
    Empty,
    /// Twitch has not published this year.
    NotPublished,
    Failed(String),
}

fn classify(resp: &Value, year: i32) -> YearAnswer {
    // A validation failure carries no `data` at all. Naming the year's type or
    // enum is how an unpublished year fails; anything else is a real error.
    if resp.get("data").is_none() {
        let errors = resp["errors"].to_string();
        let unpublished = errors.contains(&format!("ViewerRecap{year}"))
            || errors.contains(&format!("YEAR_{year}"))
            || errors.contains("AnnualRecapYear");
        return if unpublished {
            YearAnswer::NotPublished
        } else {
            YearAnswer::Failed(errors)
        };
    }
    match viewer_payload(resp, year) {
        ViewerPayload::Ready(viewer) => YearAnswer::Recap(read_year(viewer)),
        ViewerPayload::NotReady => YearAnswer::Empty,
        ViewerPayload::Failed => YearAnswer::Failed(resp["errors"].to_string()),
    }
}

fn read_year(viewer: &Value) -> YearRecap {
    let int = |key: &str| viewer[key].as_i64().unwrap_or(0);
    let points = viewer["topViewedChannels"]
        .as_array()
        .map(|channels| {
            channels
                .iter()
                .map(|c| c["totalChannelPointsEarned"].as_i64().unwrap_or(0))
                .sum()
        })
        .unwrap_or(0);
    YearRecap {
        hours: int("totalHoursWatched"),
        days: int("distinctDaysWatched"),
        chats: int("totalChatsSent"),
        points,
        subs_gifted: int("totalSubsGifted"),
    }
}

/// A probe's answers, applied to the cache as it stands under the lock. A
/// fresh year replaces the cached one; a year this probe did not get hours for
/// (not ready, or past where the walk stopped) keeps what is cached. The
/// dismissals and emote answers are never touched.
fn apply_probe(cache: &mut RecapCache, user_id: &str, fetched: BTreeMap<i32, YearRecap>, now_ms: i64) {
    let entry = cache.entry(user_id.to_string()).or_default();
    let mut years = entry.years.clone();
    years.extend(fetched);
    if years != entry.years || entry.schema < CACHE_SCHEMA {
        entry.years = years;
        entry.published = false;
    }
    entry.last_probe_ms = now_ms;
    entry.schema = CACHE_SCHEMA;
}

/// The server has `years`. Only when they are still the cached ones: a probe
/// that landed meanwhile is published on the next tick.
fn mark_published(cache: &mut RecapCache, user_id: &str, years: &BTreeMap<i32, YearRecap>) {
    if let Some(entry) = cache.get_mut(user_id).filter(|a| &a.years == years) {
        entry.published = true;
    }
}

fn apply_dismissed(cache: &mut RecapCache, account_id: &str, year: i32, dismissed: bool) {
    if dismissed {
        insert_year(&mut cache.entry(account_id.to_string()).or_default().dismissed, year);
    } else if let Some(entry) = cache.get_mut(account_id) {
        entry.dismissed.retain(|y| *y != year);
    }
}

/// A grant is final and wins: a later "not offered" never takes it back.
fn apply_grant(cache: &mut RecapCache, account_id: &str, year: i32, granted: bool) {
    let entry = cache.entry(account_id.to_string()).or_default();
    if granted {
        insert_year(&mut entry.granted, year);
        entry.not_offered.retain(|y| *y != year);
    } else if !entry.granted.contains(&year) {
        insert_year(&mut entry.not_offered, year);
    }
}

/// Adds `year` to a sorted list once.
fn insert_year(list: &mut Vec<i32>, year: i32) {
    if let Err(at) = list.binary_search(&year) {
        list.insert(at, year);
    }
}

fn emote_for(entry: Option<&AccountRecap>, year: i32) -> EmoteState {
    if entry.is_some_and(|a| a.granted.contains(&year)) {
        EmoteState::Granted
    } else if entry.is_some_and(|a| a.not_offered.contains(&year)) || !GRANT_YEARS.contains(&year) {
        EmoteState::None
    } else {
        EmoteState::Available
    }
}

fn years_of(entry: Option<&AccountRecap>) -> Vec<i32> {
    entry
        .map(|a| a.years.iter().rev().filter(|(_, r)| r.hours > 0).map(|(y, _)| *y).collect())
        .unwrap_or_default()
}

/// Hours in words, numbers grouped like the profile tiles: "1 hour",
/// "812 hours", "12,345 hours". The Recap story words its hours with this too.
pub(crate) fn hours_words(hours: i64) -> String {
    let n = hours.max(0);
    let shown = crate::services::member_profile::tile_number(n as u64);
    t_args(
        "rs-twitch-recap-hours",
        &[
            ("count", FluentValue::from(n)),
            ("shown", FluentValue::from(shown.as_str())),
        ],
    )
}

/// "1 hour watched", "812 hours watched".
pub(crate) fn hours_watched_words(hours: i64) -> String {
    let n = hours.max(0);
    let shown = crate::services::member_profile::tile_number(n as u64);
    t_args(
        "rs-twitch-recap-hours-watched",
        &[
            ("count", FluentValue::from(n)),
            ("shown", FluentValue::from(shown.as_str())),
        ],
    )
}

/// The card for one account on `today` (local): the newest cached year with
/// hours that the story can draw, from 1 December of that year to 15 January
/// of the next, unless the viewer closed it.
fn card_for(entry: &AccountRecap, today: NaiveDate) -> Option<RecapHomeCard> {
    let (&year, recap) = entry
        .years
        .iter()
        .rev()
        .find(|(y, r)| STORY_YEARS.contains(*y) && r.hours > 0)?;
    if !in_season(year, today) || entry.dismissed.contains(&year) {
        return None;
    }
    Some(RecapHomeCard {
        year,
        hours_text: hours_watched_words(recap.hours),
    })
}

/// A year's Recap season on `today` (local): 1 December of the year to 15
/// January of the next, when Twitch's new Recap is news.
fn in_season(year: i32, today: NaiveDate) -> bool {
    match (NaiveDate::from_ymd_opt(year, 12, 1), NaiveDate::from_ymd_opt(year + 1, 1, 15)) {
        (Some(opens), Some(closes)) => today >= opens && today <= closes,
        _ => false,
    }
}

/// One year on the Recap shelf (your own profile on desktop, the phone's You
/// tab): a year the story can open, any day of the year.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapShelfYear {
    pub year: i32,
    pub hours_text: String,
    /// The newest year, in its season: the profile and the You tab lead with
    /// it. A closed Home card does not change this.
    pub fresh: bool,
}

/// Every year of `entry` the story can draw, newest first, on `today`. The
/// shelf ignores a closed Home card: it is where a viewer looks back.
fn shelf_of(entry: Option<&AccountRecap>, today: NaiveDate) -> Vec<RecapShelfYear> {
    entry
        .map(|a| {
            a.years
                .iter()
                .rev()
                .filter(|(y, r)| STORY_YEARS.contains(*y) && r.hours > 0)
                .enumerate()
                .map(|(i, (y, r))| RecapShelfYear {
                    year: *y,
                    hours_text: hours_watched_words(r.hours),
                    fresh: i == 0 && in_season(*y, today),
                })
                .collect()
        })
        .unwrap_or_default()
}

/// The Recap shelf for `account_id` today. Empty when the cache cannot be read.
pub(crate) fn shelf(account_id: &str) -> Vec<RecapShelfYear> {
    let today = chrono::Local::now().date_naive();
    read_copy(|c| shelf_of(c.get(account_id), today)).unwrap_or_else(|e| {
        debug!("[TwitchRecap] {e}");
        Vec::new()
    })
}

/// The years with hours for `account_id`, newest first. Empty when the cache
/// cannot be read.
pub(crate) fn cached_years(account_id: &str) -> Vec<i32> {
    read_copy(|c| years_of(c.get(account_id))).unwrap_or_else(|e| {
        debug!("[TwitchRecap] {e}");
        Vec::new()
    })
}

/// Each cached year with hours for `account_id` and its hours, oldest first,
/// for the Recap story's years card. Empty when the cache cannot be read.
pub(crate) fn cached_year_hours(account_id: &str) -> Vec<(i32, i64)> {
    read_copy(|c| {
        c.get(account_id)
            .map(|a| {
                a.years
                    .iter()
                    .filter(|(_, r)| r.hours > 0)
                    .map(|(y, r)| (*y, r.hours))
                    .collect()
            })
            .unwrap_or_default()
    })
    .unwrap_or_else(|e| {
        debug!("[TwitchRecap] {e}");
        Vec::new()
    })
}

/// The Recap emote line for `account_id` and `year`: `Granted` once Twitch
/// granted it, `None` when Twitch said there is none or the year has no emote
/// (`GRANT_YEARS`), else `Available`.
pub(crate) fn emote_state(account_id: &str, year: i32) -> EmoteState {
    read_copy(|c| emote_for(c.get(account_id), year)).unwrap_or_else(|e| {
        debug!("[TwitchRecap] {e}");
        emote_for(None, year)
    })
}

/// Keeps Twitch's final answer about the Recap emote: `granted` true when it
/// said `isGranted`, false for `NOT_SUPPORTED` / `RECAP_NOT_FOUND`.
pub(crate) fn record_grant(account_id: &str, year: i32, granted: bool) {
    if let Err(e) = update_cache(|c| apply_grant(c, account_id, year, granted)) {
        warn!("[TwitchRecap] could not save the Recap emote answer: {e}");
    }
    crate::services::home_snapshot::note_recap();
}

/// The Recap card on the Following view for `account` (the main account's
/// Twitch id) on `today_local`. `Err` only when the cache could not be read,
/// so the caller keeps the card it has instead of hiding it.
pub(crate) fn home_card(account: Option<&str>, today_local: NaiveDate) -> Result<Option<RecapHomeCard>, ()> {
    let Some(account) = account else {
        return Ok(None);
    };
    read_copy(|c| c.get(account).and_then(|a| card_for(a, today_local)))
        .map_err(|e| debug!("[TwitchRecap] no Home card read: {e}"))
}

/// Closes (`true`) or reopens (`false`) the Recap card for `year`, saved at
/// once. The error is a sentence for the pressed button.
pub(crate) fn set_dismissed(account_id: &str, year: i32, dismissed: bool) -> Result<(), String> {
    let saved = update_cache(|c| apply_dismissed(c, account_id, year, dismissed));
    crate::services::home_snapshot::note_recap();
    saved.map_err(|e| {
        warn!("[TwitchRecap] could not save the Recap card choice: {e}");
        t("rs-twitch-recap-save-failed")
    })
}

async fn publish(user_id: &str, years: &BTreeMap<i32, YearRecap>) -> Result<(), String> {
    let rows: Vec<Value> = years
        .iter()
        .map(|(year, r)| {
            json!({
                "year": year,
                "hours": r.hours,
                "days": r.days,
                "chats": r.chats,
                "points": r.points,
                "subs_gifted": r.subs_gifted,
            })
        })
        .collect();
    let body = json!({ "years": rows });
    let resp = crate::commands::streamnook_api::post_json("/api/v1/stats/recap", &body, Some(user_id)).await?;
    if resp.ok {
        debug!("[TwitchRecap] published {} year(s)", rows.len());
        Ok(())
    } else {
        Err(format!(
            "publish answered HTTP {} {}",
            resp.status,
            resp.body.chars().take(200).collect::<String>()
        ))
    }
}

fn cache_path() -> Option<std::path::PathBuf> {
    crate::services::twitch_service::get_app_data_dir()
        .ok()
        .map(|dir| dir.join(CACHE_FILE))
}

/// The parsed cache, held for the life of the process. Filled from the file on
/// first use; replaced only inside `update`, while its lock is held, and only
/// after the new cache reached the disk, so memory and file always agree.
struct CacheCell(Mutex<Option<RecapCache>>);

static CACHE: CacheCell = CacheCell::new();

impl CacheCell {
    const fn new() -> Self {
        Self(Mutex::new(None))
    }

    /// A panic inside a closure never leaves a half-changed cache (closures
    /// change a copy), so a poisoned lock is safe to take back.
    fn lock(&self) -> MutexGuard<'_, Option<RecapCache>> {
        self.0.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn read<R>(&self, path: Option<&Path>, f: impl FnOnce(&RecapCache) -> R) -> Result<R, String> {
        let mut slot = self.lock();
        Ok(f(filled(&mut slot, path)?))
    }

    /// Runs `f` on a copy and, when it changed something, writes the copy to
    /// disk and only then keeps it. Never awaits: the lock is a plain mutex.
    fn update<R>(&self, path: Option<&Path>, f: impl FnOnce(&mut RecapCache) -> R) -> Result<R, String> {
        let mut slot = self.lock();
        let current = filled(&mut slot, path)?;
        let mut next = current.clone();
        let out = f(&mut next);
        if next != *current {
            let path = path.ok_or("no app data folder to keep the Recap cache in")?;
            let bytes = serde_json::to_vec(&next).map_err(|e| e.to_string())?;
            crate::services::token_vault::write_file_atomic(path, &bytes).map_err(|e| format!("{e:#}"))?;
            *slot = Some(next);
        }
        Ok(out)
    }
}

/// The copy, read from `path` the first time. A read that fails leaves the
/// slot empty, so the next call tries the file again.
fn filled<'a>(slot: &'a mut Option<RecapCache>, path: Option<&Path>) -> Result<&'a mut RecapCache, String> {
    if slot.is_none() {
        *slot = Some(match path {
            Some(path) => load_json(path)?,
            None => RecapCache::new(),
        });
    }
    Ok(slot.get_or_insert_with(RecapCache::new))
}

/// Reads the in-memory copy (filling it on first use).
fn read_copy<R>(f: impl FnOnce(&RecapCache) -> R) -> Result<R, String> {
    CACHE.read(cache_path().as_deref(), f)
}

/// The one way the cache is written: `f` changes a copy under the lock, the
/// copy is written (temp file per write, then renamed), then kept. Never call
/// `home_snapshot::note_recap` from inside `f`; call it after this returns.
fn update_cache<R>(f: impl FnOnce(&mut RecapCache) -> R) -> Result<R, String> {
    CACHE.update(cache_path().as_deref(), f)
}

/// Reads a JSON cache file: a missing file is an empty value; a file that does
/// not parse is set aside beside it as `<name>.bad` (replacing an older one)
/// and reads as empty, so one bad write cannot block every later one; any
/// other read error is an error, so the caller writes nothing over a file it
/// could not read. `twitch_recap_story` reads its own file the same way.
pub(crate) fn load_json<T: DeserializeOwned + Default>(path: &Path) -> Result<T, String> {
    decode(path, std::fs::read(path))
}

fn decode<T: DeserializeOwned + Default>(path: &Path, read: std::io::Result<Vec<u8>>) -> Result<T, String> {
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let raw = match read {
        Ok(raw) => raw,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(T::default()),
        Err(e) => return Err(format!("could not read {name}: {e}")),
    };
    match serde_json::from_slice(&raw) {
        Ok(value) => Ok(value),
        Err(e) => {
            let mut bad = path.as_os_str().to_os_string();
            bad.push(".bad");
            match std::fs::rename(path, std::path::PathBuf::from(bad)) {
                Ok(()) => warn!("[TwitchRecap] {name} did not parse ({e}); kept it as {name}.bad and started over"),
                Err(moved) => warn!("[TwitchRecap] {name} did not parse ({e}) and could not be set aside ({moved}); started over"),
            }
            Ok(T::default())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: i64 = 24 * 60 * 60 * 1000;

    fn date(y: i32, m: u32, d: u32) -> NaiveDate {
        NaiveDate::from_ymd_opt(y, m, d).expect("a real date")
    }

    fn years(list: &[(i32, i64)]) -> BTreeMap<i32, YearRecap> {
        list.iter().map(|&(y, hours)| (y, YearRecap { hours, ..Default::default() })).collect()
    }

    /// A published, current-schema entry with these (year, hours).
    fn entry(list: &[(i32, i64)], last_probe_ms: i64) -> AccountRecap {
        AccountRecap {
            years: years(list),
            last_probe_ms,
            published: true,
            schema: CACHE_SCHEMA,
            ..Default::default()
        }
    }

    /// An answer Twitch gives once a year is out for the viewer.
    fn ready(year: i32, hours: i64) -> Value {
        json!({ "data": { "annualRecap": { "error": null, "viewerRecap": {
            "__typename": format!("ViewerRecap{year}"),
            "totalHoursWatched": hours,
            "distinctDaysWatched": 10
        } } } })
    }

    /// A scratch folder of this test's own and the cache path inside it.
    fn scratch(name: &str) -> (std::path::PathBuf, std::path::PathBuf) {
        let dir = std::env::temp_dir().join(format!("sn-recap-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("scratch folder");
        let path = dir.join(CACHE_FILE);
        (dir, path)
    }

    fn on_disk(path: &Path) -> RecapCache {
        serde_json::from_slice(&std::fs::read(path).expect("the cache was written")).expect("the cache parses")
    }

    /// Runs the walk against canned answers, recording the years asked.
    async fn walk(newest: i32, answers: &[(i32, Value)]) -> (Result<BTreeMap<i32, YearRecap>, String>, Vec<i32>) {
        let asked = std::cell::RefCell::new(Vec::new());
        let result = walk_years(newest, |year| {
            asked.borrow_mut().push(year);
            let answer = answers.iter().find(|(y, _)| *y == year).map(|(_, v)| v.clone());
            async move { answer.ok_or_else(|| format!("no canned answer for {year}")) }
        })
        .await;
        (result, asked.into_inner())
    }

    /// The text of the top-level `fn` whose signature starts with `sig`.
    fn body(sig: &str) -> String {
        let src = include_str!("twitch_recap.rs").replace("\r\n", "\n");
        let start = src.find(sig).unwrap_or_else(|| panic!("{sig}"));
        let end = src[start..].find("\n}\n").expect("function end");
        src[start..start + end].to_string()
    }

    /// A sign-in that lands while the loop is mid-tick or still in its first
    /// delay (nobody waiting yet) must still wake the next wait.
    #[tokio::test]
    async fn a_sign_in_before_the_loop_waits_is_kept() {
        signed_in();
        let woke = tokio::time::timeout(Duration::from_secs(1), SIGNED_IN.notified()).await;
        assert!(woke.is_ok(), "the sign-in permit was lost");
    }

    #[test]
    fn an_unpublished_year_stops_the_walk() {
        let resp = json!({ "errors": [{ "message": "Unknown type \"ViewerRecap2026\"." }] });
        assert_eq!(classify(&resp, 2026), YearAnswer::NotPublished);
    }

    #[test]
    fn a_signed_out_answer_is_a_failure_not_an_empty_year() {
        let resp = json!({
            "errors": [{ "message": "unauthenticated" }],
            "data": { "annualRecap": null }
        });
        assert!(matches!(classify(&resp, 2025), YearAnswer::Failed(_)));
    }

    #[test]
    fn other_validation_errors_are_failures() {
        let resp = json!({ "errors": [{ "message": "Cannot query field \"x\"" }] });
        assert!(matches!(classify(&resp, 2025), YearAnswer::Failed(_)));
    }

    #[test]
    fn a_year_with_hours_is_kept() {
        let resp = json!({ "data": { "annualRecap": {
            "error": null,
            "viewerRecap": { "__typename": "ViewerRecap2024", "totalHoursWatched": 812, "distinctDaysWatched": 240 }
        } } });
        assert_eq!(
            classify(&resp, 2024),
            YearAnswer::Recap(YearRecap { hours: 812, days: 240, ..Default::default() })
        );
    }

    #[test]
    fn a_year_without_watching_is_empty() {
        let resp = json!({ "data": { "annualRecap": { "error": "NO_DATA", "viewerRecap": null } } });
        assert_eq!(classify(&resp, 2023), YearAnswer::Empty);
    }

    #[test]
    fn chats_gifts_and_top_channel_points_are_read() {
        let resp = json!({ "data": { "annualRecap": {
            "error": null,
            "viewerRecap": {
                "__typename": "ViewerRecap2025",
                "totalHoursWatched": 900,
                "distinctDaysWatched": 300,
                "totalChatsSent": 4521,
                "totalSubsGifted": 12,
                "topViewedChannels": [
                    { "totalChannelPointsEarned": 150000 },
                    { "totalChannelPointsEarned": 42000 },
                    { "totalChannelPointsEarned": null }
                ]
            }
        } } });
        assert_eq!(
            classify(&resp, 2025),
            YearAnswer::Recap(YearRecap { hours: 900, days: 300, chats: 4521, points: 192000, subs_gifted: 12 })
        );
    }

    #[test]
    fn a_cache_written_before_the_new_fields_still_loads() {
        let old = r#"{"123":{"years":{"2024":{"hours":10,"days":5}},"last_probe_ms":1,"published":true}}"#;
        let cache: RecapCache = serde_json::from_str(old).expect("old cache parses");
        let entry = &cache["123"];
        assert_eq!(entry.schema, 0, "an old cache is due for a fresh fetch");
        assert!(entry.schema < CACHE_SCHEMA);
        assert_eq!(entry.years[&2024], YearRecap { hours: 10, days: 5, ..Default::default() });
        assert!(entry.dismissed.is_empty() && entry.granted.is_empty() && entry.not_offered.is_empty());
    }

    #[test]
    fn the_query_names_the_year_type_and_quotes_the_id() {
        let q = year_query("12345", 2025);
        assert!(q.contains("channelID: \"12345\""));
        assert!(q.contains("year: YEAR_2025"));
        assert!(q.contains("... on ViewerRecap2025"));
        assert!(q.contains("totalChatsSent") && q.contains("totalChannelPointsEarned"));
    }

    /// Catches: today's query never asks `__typename`, so `viewer_payload`
    /// would call every year not ready [R2-M2].
    #[test]
    fn the_query_asks_the_type_name() {
        assert!(year_query("1", 2026).contains("viewerRecap { __typename ... on ViewerRecap2026 {"));
    }

    /// Catches: today `classify` keeps any answer with hours, even one without
    /// that year's type [R-M5].
    #[test]
    fn a_year_counts_only_with_its_own_type_name() {
        let untyped = json!({ "data": { "annualRecap": { "error": null, "viewerRecap": { "totalHoursWatched": 812 } } } });
        assert_eq!(classify(&untyped, 2026), YearAnswer::Empty);
        let other_year = json!({ "data": { "annualRecap": { "error": null, "viewerRecap": {
            "__typename": "ViewerRecap2025", "totalHoursWatched": 812
        } } } });
        assert_eq!(classify(&other_year, 2026), YearAnswer::Empty);
        assert_eq!(
            classify(&ready(2026, 812), 2026),
            YearAnswer::Recap(YearRecap { hours: 812, days: 10, ..Default::default() })
        );
    }

    /// New shared rule [R-M5]: ready only with the year's type and hours.
    #[test]
    fn viewer_payload_is_ready_only_with_the_type_and_hours() {
        let resp = ready(2026, 5);
        assert_eq!(viewer_payload(&resp, 2026), ViewerPayload::Ready(&resp["data"]["annualRecap"]["viewerRecap"]));
        assert_eq!(viewer_payload(&ready(2026, 0), 2026), ViewerPayload::NotReady);
        assert_eq!(viewer_payload(&ready(2025, 5), 2026), ViewerPayload::NotReady);
        let no_data = json!({ "data": { "annualRecap": { "error": "NO_DATA", "viewerRecap": null } } });
        assert_eq!(viewer_payload(&no_data, 2026), ViewerPayload::NotReady);
        let failed = json!({ "errors": [{ "message": "service error" }], "data": { "annualRecap": null } });
        assert_eq!(viewer_payload(&failed, 2026), ViewerPayload::Failed);
        let invalid = json!({ "errors": [{ "message": "Unknown type \"ViewerRecap2027\"." }] });
        assert_eq!(viewer_payload(&invalid, 2027), ViewerPayload::Failed);
    }

    /// Catches: today the walk runs to the UTC year, so on 1 January UTC
    /// (31 December in the Americas) it asks a year that cannot exist [R2-m2].
    #[tokio::test]
    async fn the_walk_never_asks_past_the_expected_year() {
        let answers: Vec<(i32, Value)> = (2023..=2027).map(|y| (y, ready(y, 10))).collect();
        let (result, asked) = walk(expected_newest(date(2026, 12, 31)), &answers).await;
        assert_eq!(asked, vec![2023, 2024, 2025, 2026]);
        let kept: Vec<i32> = result.expect("the walk succeeds").keys().copied().collect();
        assert_eq!(kept, vec![2023, 2024, 2025, 2026]);
    }

    /// Catches: today a null `annualRecap` for the newest year fails the whole
    /// probe (nothing kept, hourly retries) [R-M4].
    #[tokio::test]
    async fn a_failing_newest_year_stops_the_walk_and_keeps_the_earlier_years() {
        let pre_launch = json!({ "errors": [{ "message": "service error" }], "data": { "annualRecap": null } });
        let answers = vec![(2023, ready(2023, 1)), (2024, ready(2024, 2)), (2025, ready(2025, 3)), (2026, pre_launch)];
        let (result, _) = walk(2026, &answers).await;
        let kept: Vec<i32> = result.expect("not ready yet is not a failure").keys().copied().collect();
        assert_eq!(kept, vec![2023, 2024, 2025]);
    }

    /// Keeps today's rule where it still applies: a signed-out session, or an
    /// earlier year failing, aborts the probe.
    #[tokio::test]
    async fn a_signed_out_newest_year_or_an_earlier_failure_still_fails_the_probe() {
        let signed_out = json!({ "errors": [{ "message": "unauthenticated" }], "data": { "annualRecap": null } });
        let answers = vec![(2023, ready(2023, 1)), (2024, ready(2024, 2)), (2025, ready(2025, 3)), (2026, signed_out.clone())];
        assert!(walk(2026, &answers).await.0.is_err(), "a signed-out session is retried in an hour");
        let answers = vec![(2023, ready(2023, 1)), (2024, signed_out), (2025, ready(2025, 3))];
        let (result, asked) = walk(2025, &answers).await;
        assert!(result.is_err());
        assert_eq!(asked, vec![2023, 2024], "an earlier failure aborts at once");
    }

    /// Catches: today the TTL is a flat 7 days, so 10 January with last year
    /// missing waits a week [R2-m2].
    #[test]
    fn the_expected_year_follows_the_local_calendar() {
        assert_eq!(expected_newest(date(2026, 11, 30)), 2025);
        assert_eq!(expected_newest(date(2026, 12, 1)), 2026);
        assert_eq!(expected_newest(date(2026, 12, 31)), 2026);
        assert_eq!(expected_newest(date(2027, 1, 10)), 2026);
        let jan = entry(&[(2023, 1), (2024, 1), (2025, 1)], 0);
        assert!(probe_plan(Some(&jan), DAY + DAY / 2, date(2027, 1, 10)).fetch);
    }

    /// Catches: today a probe 25 hours old on 2 December is not due [R-M3].
    #[test]
    fn december_probes_daily_while_the_new_year_is_missing() {
        let now = 100 * DAY;
        let dec = date(2026, 12, 2);
        let missing = entry(&[(2025, 900)], now - DAY - 1);
        assert_eq!(probe_plan(Some(&missing), now, dec), ProbePlan { fetch: true, publish: false });
        assert!(!probe_plan(Some(&missing), now - 2, dec).fetch, "less than a day since the last probe");
        let present = entry(&[(2025, 900), (2026, 50)], now - 2 * DAY);
        assert!(!probe_plan(Some(&present), now, dec).fetch, "the year is in: weekly again");
    }

    #[test]
    fn the_rest_of_the_year_probes_weekly() {
        let now = 100 * DAY;
        let july = date(2026, 7, 15);
        assert!(!probe_plan(Some(&entry(&[(2025, 900)], now - 6 * DAY)), now, july).fetch);
        assert!(probe_plan(Some(&entry(&[(2025, 900)], now - 7 * DAY)), now, july).fetch);
        assert_eq!(probe_plan(None, now, july), ProbePlan { fetch: true, publish: false });
        let mut unpublished = entry(&[(2025, 900)], now);
        unpublished.published = false;
        assert_eq!(probe_plan(Some(&unpublished), now, july), ProbePlan { fetch: false, publish: true });
        let mut old = entry(&[(2025, 900)], now);
        old.schema = 1;
        assert!(probe_plan(Some(&old), now, july).fetch, "an older schema fetches again");
    }

    /// Catches: today the tick replaces the years with one probe's answers, so
    /// a year that came back without its type that day is dropped [R2-M2].
    #[test]
    fn a_cached_year_survives_a_not_ready_answer() {
        let mut cache = RecapCache::new();
        cache.insert("1".into(), entry(&[(2025, 900)], 0));
        apply_probe(&mut cache, "1", years(&[(2023, 10)]), 5);
        let a = &cache["1"];
        assert_eq!(a.years.keys().copied().collect::<Vec<_>>(), vec![2023, 2025]);
        assert!(!a.published, "a new year is published again");
        assert_eq!((a.last_probe_ms, a.schema), (5, CACHE_SCHEMA));
        let mut again = cache.clone();
        again.get_mut("1").unwrap().published = true;
        apply_probe(&mut again, "1", years(&[(2023, 10), (2025, 900)]), 6);
        assert!(again["1"].published, "the same years again publish nothing");
    }

    /// Catches: today the tick writes back the whole cache it read before its
    /// network calls, so a card closed meanwhile comes back [R-M2].
    #[test]
    fn a_dismissal_written_between_the_tick_s_read_and_its_apply_survives() {
        let (dir, path) = scratch("race");
        let p = Some(path.as_path());
        let cell = CacheCell::new();
        cell.update(p, |c| apply_probe(c, "1", years(&[(2025, 900)]), 0)).unwrap();
        let now = 30 * DAY;
        assert!(cell.read(p, |c| probe_plan(c.get("1"), now, date(2026, 12, 2))).unwrap().fetch);
        // While the tick waits on Twitch, the viewer closes the card.
        cell.update(p, |c| apply_dismissed(c, "1", 2025, true)).unwrap();
        cell.update(p, |c| apply_probe(c, "1", years(&[(2025, 900), (2026, 40)]), now)).unwrap();
        let saved = on_disk(&path);
        assert_eq!(saved["1"].dismissed, vec![2025]);
        assert!(saved["1"].years.contains_key(&2026));
        assert_eq!(cell.read(p, |c| c.clone()).unwrap(), saved, "memory and file agree");
        let _ = std::fs::remove_dir_all(dir);
    }

    /// Catches: today a cache that does not parse is overwritten with no copy
    /// kept [R3-m4].
    #[test]
    fn a_corrupt_cache_is_set_aside_and_the_next_write_lands() {
        let (dir, path) = scratch("corrupt");
        std::fs::write(&path, b"{not json").unwrap();
        let cell = CacheCell::new();
        cell.update(Some(path.as_path()), |c| apply_dismissed(c, "1", 2026, true)).expect("a corrupt file never blocks a write");
        assert_eq!(std::fs::read(dir.join("twitch_recap.json.bad")).unwrap(), b"{not json");
        assert_eq!(on_disk(&path)["1"].dismissed, vec![2026]);
        let _ = std::fs::remove_dir_all(dir);
    }

    /// Catches: today every read error reads as an empty cache, which the next
    /// write saves over the good file [T2-m2].
    #[test]
    fn a_read_error_other_than_a_missing_file_writes_nothing() {
        let file = Path::new("twitch_recap.json");
        let denied = decode::<RecapCache>(file, Err(std::io::Error::from(std::io::ErrorKind::PermissionDenied)));
        assert!(denied.is_err());
        let missing = decode::<RecapCache>(file, Err(std::io::Error::from(std::io::ErrorKind::NotFound)));
        assert_eq!(missing, Ok(RecapCache::new()));
        // A folder where the file should be cannot be read as one.
        let (dir, path) = scratch("unreadable");
        std::fs::create_dir_all(&path).unwrap();
        let cell = CacheCell::new();
        assert!(cell.update(Some(path.as_path()), |c| apply_dismissed(c, "1", 2026, true)).is_err());
        assert!(cell.lock().is_none(), "nothing was taken as the cache");
        assert!(path.is_dir(), "nothing was written in its place");
        let _ = std::fs::remove_dir_all(dir);
    }

    /// New behavior [R-M6]: the card's dates, its closing, and the story gate.
    #[test]
    fn the_card_shows_from_1_december_to_15_january() {
        let a = entry(&[(2025, 900), (2026, 812)], 0);
        let card = RecapHomeCard { year: 2026, hours_text: "812 hours watched".into() };
        assert_eq!(card_for(&a, date(2026, 11, 30)), None);
        assert_eq!(card_for(&a, date(2026, 12, 1)), Some(card.clone()));
        assert_eq!(card_for(&a, date(2027, 1, 15)), Some(card));
        assert_eq!(card_for(&a, date(2027, 1, 16)), None);
        let mut closed = a.clone();
        closed.dismissed = vec![2026];
        assert_eq!(card_for(&closed, date(2026, 12, 10)), None, "a closed card stays closed for its year");
        assert_eq!(card_for(&entry(&[(2025, 900)], 0), date(2026, 12, 3)), None, "last year's Recap is not this December's card");
        let ahead = entry(&[(2026, 812), (2027, 5)], 0);
        assert_eq!(card_for(&ahead, date(2027, 12, 5)), None, "a year the story has no words for gets no card");
    }

    /// New behavior: the shelf lists every year the story can open, newest
    /// first, on any day, including one whose Home card was closed.
    #[test]
    fn the_shelf_holds_every_story_year_all_year() {
        let mut a = entry(&[(2022, 50), (2023, 1551), (2024, 0), (2025, 862), (2027, 5)], 0);
        a.dismissed = vec![2025];
        let shelf = shelf_of(Some(&a), date(2026, 6, 1));
        assert_eq!(
            shelf,
            vec![
                RecapShelfYear { year: 2025, hours_text: "862 hours watched".into(), fresh: false },
                RecapShelfYear { year: 2023, hours_text: "1,551 hours watched".into(), fresh: false },
            ],
            "newest first; no year without hours or that the story cannot draw; a closed card stays on the shelf"
        );
        assert!(shelf_of(None, date(2026, 6, 1)).is_empty(), "an account with no Recap has an empty shelf");
    }

    /// New behavior: only the newest year is fresh, and only in its season
    /// (1 December to 15 January), closed Home card or not.
    #[test]
    fn the_newest_year_is_fresh_only_in_its_season() {
        let mut a = entry(&[(2025, 900), (2026, 812)], 0);
        a.dismissed = vec![2026];
        let fresh = |today| shelf_of(Some(&a), today).iter().map(|y| (y.year, y.fresh)).collect::<Vec<_>>();
        assert_eq!(fresh(date(2026, 11, 30)), vec![(2026, false), (2025, false)]);
        assert_eq!(fresh(date(2026, 12, 1)), vec![(2026, true), (2025, false)], "a closed Home card leaves the profile's lead");
        assert_eq!(fresh(date(2027, 1, 15)), vec![(2026, true), (2025, false)]);
        assert_eq!(fresh(date(2027, 1, 16)), vec![(2026, false), (2025, false)]);
        let last_year = entry(&[(2025, 900)], 0);
        assert!(
            !shelf_of(Some(&last_year), date(2026, 12, 3))[0].fresh,
            "before Twitch has this December's year, last year's is not news"
        );
    }

    #[test]
    fn hours_read_like_the_profile_tiles() {
        assert_eq!(hours_words(1), "1 hour");
        assert_eq!(hours_words(812), "812 hours");
        assert_eq!(hours_words(12_345), "12,345 hours");
    }

    /// New behavior [V5-M2]: close and Undo are two writes of one list.
    #[test]
    fn closing_and_undoing_the_card_are_two_writes() {
        let mut cache = RecapCache::new();
        apply_dismissed(&mut cache, "1", 2026, true);
        apply_dismissed(&mut cache, "1", 2026, true);
        apply_dismissed(&mut cache, "1", 2025, true);
        assert_eq!(cache["1"].dismissed, vec![2025, 2026]);
        apply_dismissed(&mut cache, "1", 2026, false);
        assert_eq!(cache["1"].dismissed, vec![2025]);
        apply_dismissed(&mut cache, "2", 2026, false);
        assert!(!cache.contains_key("2"), "an Undo for an unknown account writes nothing");
    }

    /// New behavior [R-M1, R3-m3]: the emote line comes from the saved answers.
    #[test]
    fn the_emote_line_follows_twitch_s_final_answers() {
        let mut cache = RecapCache::new();
        assert_eq!(emote_for(cache.get("1"), 2026), EmoteState::Available);
        assert_eq!(emote_for(cache.get("1"), 2025), EmoteState::None, "no emote for that year");
        apply_grant(&mut cache, "1", 2026, false);
        assert_eq!(emote_for(cache.get("1"), 2026), EmoteState::None);
        apply_grant(&mut cache, "1", 2026, true);
        assert_eq!(emote_for(cache.get("1"), 2026), EmoteState::Granted);
        apply_grant(&mut cache, "1", 2026, false);
        assert_eq!(emote_for(cache.get("1"), 2026), EmoteState::Granted, "a grant is never taken back");
    }

    #[test]
    fn cached_years_are_newest_first() {
        assert_eq!(years_of(Some(&entry(&[(2023, 1), (2025, 3), (2024, 2)], 0))), vec![2025, 2024, 2023]);
        assert!(years_of(None).is_empty());
    }

    /// Source pins [R2-m1, T3-2]: the Home card is told after each write
    /// returned (outside the cache lock), and reads memory only.
    #[test]
    fn every_recap_cache_write_tells_the_home_card_after_its_lock() {
        for (sig, write) in [
            ("async fn tick(", "update_cache(|c| apply_probe("),
            ("pub(crate) fn set_dismissed(", "update_cache(|c| apply_dismissed("),
            ("pub(crate) fn record_grant(", "update_cache(|c| apply_grant("),
        ] {
            let b = body(sig);
            let at = b.find(write).unwrap_or_else(|| panic!("{sig} writes through update_cache"));
            let line_end = at + b[at..].find('\n').expect("the write's line ends");
            let note = b
                .find("crate::services::home_snapshot::note_recap();")
                .unwrap_or_else(|| panic!("{sig} tells the Home card"));
            assert!(note > line_end, "{sig}: told after the write returned, never inside it");
        }
        for f in ["fn apply_probe(", "fn apply_dismissed(", "fn apply_grant(", "fn mark_published(", "fn update_cache<"] {
            assert!(!body(f).contains("note_recap"), "{f} runs under the cache lock");
        }
        let card = body("pub(crate) fn home_card(");
        assert!(card.contains("read_copy(") && !card.contains("std::fs"), "the Home card reads memory");
    }
}
