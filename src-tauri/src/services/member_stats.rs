//! The member's lifetime counters on their StreamNook profile: messages sent,
//! channel points collected and streams watched, and the emotes their own
//! messages used.
//!
//! Each is counted where its event happens in Rust (a chat send Twitch or a
//! provider accepted, a bonus chest collected, a stream started), so every
//! client counts the same things once. They used to be counted by the desktop
//! page, which left a member who only used the iPhone at zero.
//!
//! Counts are summed in memory per member and stat, and sent every five minutes
//! and when the app exits (`flush_on_exit`), so a busy chat is a handful of
//! requests rather than one per message.
//!
//! Two paths, chosen per member before a count is first sent by the server
//! switch `client_config.member_counts_via_api`. Off (the default), the counts
//! go as they always did: one `increment_user_stat` or `increment_emote_usage`
//! call each, under the public key. On, they are sealed into one batch with an
//! id that never changes and posted with the member's own sign-in
//! (`member_batches`). A count today's path put back for a retry stays on
//! today's path. Watch time is not here: the watch-minute reporter
//! (`watch_minutes`) sends that through the API.

use std::collections::BTreeSet;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;

use async_trait::async_trait;
use futures::StreamExt;
use log::{debug, warn};
use serde_json::{json, Value};
use tokio::sync::Notify;

use crate::commands::streamnook_api::{post_json_stored, post_json_with_bearer};
use crate::services::account_store::AccountStore;
use crate::services::member_batches::{legacy_work, merge_emotes, take_legacy, Pending, Rig, SendResult, Sender, TimerStep};
pub use crate::services::member_batches::Stat;
use crate::services::own_accolades::{poke, Poke};
use crate::services::recent_emotes::EmoteUse;
use crate::services::streamnook_backend as backend;
use crate::services::twitch_service::TwitchService;
use crate::services::{boot_clock, client_config};

/// How long counts are held before they are sent.
const FLUSH: Duration = Duration::from_secs(300);

/// Held for the whole of a today's-path send, so the timer and the exit flush
/// never send the same counts twice.
static SENDING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

static RIG: LazyLock<Arc<Rig>> = LazyLock::new(|| Arc::new(real_rig()));

fn rig() -> &'static Arc<Rig> {
    &RIG
}

fn real_rig() -> Rig {
    Rig {
        book: Mutex::new(Pending::default()),
        bell: Notify::new(),
        sender: Box::new(RealSender),
        clock: Box::new(boot_clock::seconds),
        new_id: Box::new(|| uuid::Uuid::new_v4().to_string()),
        switch: Box::new(client_config::member_counts_now),
        listed: Box::new(client_config::member_counts_listed),
        settled: Box::new(|| poke(Poke::Stats)),
        spawn: Box::new(|task| {
            tauri::async_runtime::spawn(task);
        }),
        kick: Box::new(|| {
            tauri::async_runtime::spawn(run());
        }),
    }
}

fn pending<R>(f: impl FnOnce(&mut Pending) -> R) -> R {
    let mut guard = rig().lock();
    f(&mut guard)
}

/// The real sender: the stored sign-in with no refresh when `refresh` is false
/// (a door, the exit and the phones' background flush never start or wait on a
/// refresh), otherwise the account's usable token, refreshed when it must be.
struct RealSender;

#[async_trait]
impl Sender for RealSender {
    async fn send(&self, path: &str, account: &str, body: &Value, refresh: bool) -> SendResult {
        if !refresh {
            return SendResult { outcome: post_json_stored(path, body, account).await, bearer: None };
        }
        let token = match AccountStore::get_token_for(account).await {
            Ok(token) => token,
            Err(e) => return SendResult { outcome: Err(format!("no_token_for_account:{account}: {e}")), bearer: None },
        };
        let outcome = post_json_with_bearer(path, body, &token, Some(account)).await;
        SendResult { outcome, bearer: Some(token) }
    }

    async fn send_with(&self, path: &str, account: &str, body: &Value, bearer: &str) -> SendResult {
        SendResult { outcome: post_json_with_bearer(path, body, bearer, Some(account)).await, bearer: Some(bearer.to_string()) }
    }

    async fn token_after_reject(&self, account: &str, rejected: &str) -> Option<String> {
        if !AccountStore::primary().is_some_and(|primary| primary.user_id == account) {
            return None;
        }
        TwitchService::get_token_after_reject(rejected).await.ok().filter(|fresh| fresh != rejected)
    }
}

static REAL_SENDER: RealSender = RealSender;

/// The sender the profile views use.
pub(crate) fn real_sender() -> &'static dyn Sender {
    &REAL_SENDER
}

/// Whether an RPC error says the function is not deployed (PostgREST's
/// PGRST202, Postgres' 42883, or a 404 on the route).
fn rpc_missing(error: &str) -> bool {
    error.contains("PGRST202") || error.contains("42883") || error.contains(" 404 ")
}

/// The counter after adding `amount` to the stored row, if one was read.
fn added(row: Option<&Value>, stat: Stat, amount: i64) -> i64 {
    row.and_then(|r| r.get(stat.column())).and_then(Value::as_i64).unwrap_or(0) + amount
}

/// Whether a failed send is worth keeping for the next one: the request never
/// left (`connect:`), or the server answered 429, 500 or 503. A request that
/// may have landed (`landed:`), a 502, a 504, and any other refusal are not (a
/// retry could double-count or would be refused again).
fn worth_retrying(error: &str) -> bool {
    let rest = error.split_once(": ").map_or(error, |(_, rest)| rest);
    if rest.starts_with("connect:") {
        return true;
    }
    rest.split_whitespace()
        .next()
        .and_then(|word| word.parse::<u16>().ok())
        .is_some_and(|code| matches!(code, 429 | 500 | 503))
}

/// Sends one summed count; the error says whether it should be kept.
async fn send_one(member: &str, stat: Stat, amount: i64) -> Result<(), String> {
    let args = json!({ "p_user_id": member, "p_stat": stat.column(), "p_amount": amount });
    match backend::rpc("increment_user_stat", args).await {
        Ok(_) => {
            debug!("[Stats] {} +{amount}", stat.column());
            Ok(())
        }
        Err(e) if rpc_missing(&e) => add_by_hand(member, stat, amount).await,
        Err(e) => Err(e),
    }
}

/// Sends one summed emote count; the error says whether it should be kept.
async fn send_emote(member: &str, u: &EmoteUse) -> Result<(), String> {
    let args = json!({
        "p_user_id": member,
        "p_emote_id": u.id,
        "p_emote_name": u.name,
        "p_provider": u.provider,
        "p_image_url": u.url,
        "p_amount": u.count,
    });
    backend::rpc("increment_emote_usage", args).await.map(|_| ())
}

/// How many sends run at once.
const PARALLEL: usize = 8;

/// Today's path, once: the stat counts first, then the emote counts, each a
/// few at a time. It takes every put-back retry and the pending counts of
/// members whose switch is off, and nothing of a member whose switch is on.
/// Entries that failed in a way worth retrying go back as retries, which only
/// this path ever sends.
async fn send_pending(on: &(dyn Fn(&str) -> bool + Send + Sync)) {
    let _sending = SENDING.lock().await;
    let (taken, taken_emotes) = pending(|p| take_legacy(p, on));
    let sent_something = !taken.is_empty() || !taken_emotes.is_empty();
    let stat_results: Vec<_> = futures::stream::iter(taken)
        .map(|((member, stat), amount)| async move {
            let result = send_one(&member, stat, amount).await;
            (member, stat, amount, result)
        })
        .buffer_unordered(PARALLEL)
        .collect()
        .await;
    for (member, stat, amount, result) in stat_results {
        if let Err(e) = result {
            warn!("[Stats] {} +{amount} failed: {e}", stat.column());
            if worth_retrying(&e) {
                pending(|p| *p.retry_amounts.entry((member, stat)).or_insert(0) += amount);
            }
        }
    }
    let emote_results: Vec<_> = futures::stream::iter(taken_emotes)
        .map(|((member, _), u)| async move {
            let result = send_emote(&member, &u).await;
            (member, u, result)
        })
        .buffer_unordered(PARALLEL)
        .collect()
        .await;
    for (member, u, result) in emote_results {
        if let Err(e) = result {
            warn!("[Stats] emote {} +{} failed: {e}", u.id, u.count);
            if worth_retrying(&e) {
                pending(|p| merge_emotes(&mut p.retry_emotes, &member, vec![u]));
            }
        }
    }
    if sent_something {
        poke(Poke::Stats);
    }
}

fn account_ids() -> BTreeSet<String> {
    AccountStore::list().into_iter().map(|a| a.user_id).collect()
}

async fn run() {
    let rig = Arc::clone(rig());
    loop {
        tokio::time::sleep(FLUSH).await;
        loop {
            let epoch = rig.lock().epoch;
            let _ = client_config::get().await;
            let accounts = account_ids();
            tokio::join!(send_pending(&*rig.switch), rig.tick(&accounts));
            match rig.settle_timer(&accounts, epoch) {
                TimerStep::Stopped => return,
                TimerStep::Redo => continue,
                TimerStep::Wait => break,
            }
        }
    }
}

/// Sends what is pending now, for the app quitting and for a phone going to the
/// background. The receiver fires when every send finished (a today's-path send
/// and every account's batch, none of them refreshing a sign-in), and a send
/// already in flight is waited for with the counts that follow it; None when
/// nothing is pending and nothing is being sent, which costs no request.
pub fn flush_on_exit() -> Option<std::sync::mpsc::Receiver<()>> {
    let rig = Arc::clone(rig());
    let accounts = account_ids();
    let legacy_in_flight = SENDING.try_lock().is_err();
    let legacy_busy = legacy_in_flight || pending(|p| legacy_work(p, &*rig.switch));
    if !legacy_busy && !rig.exit_work(&accounts) {
        return None;
    }
    let (done_tx, done_rx) = std::sync::mpsc::channel::<()>();
    tauri::async_runtime::spawn(async move {
        tokio::join!(send_pending(&*rig.switch), rig.run_exit(&accounts));
        let _ = done_tx.send(());
    });
    Some(done_rx)
}

/// The leaving accounts' new-path counts, sent with their stored sign-ins before
/// the door removes anything, for at most two seconds. Returns at once when
/// there is nothing to send, and never cancels a send it stopped waiting for.
pub async fn flush_members(ids: &[String]) {
    rig().flush_members_at_door(ids).await;
}

/// The account registry was saved (a sign-in, a re-link, a removal): a stopped
/// timer starts again when an account now has counts to send.
pub fn accounts_saved() {
    let accounts = account_ids();
    if rig().accounts_saved(&accounts) {
        tauri::async_runtime::spawn(run());
    }
}

fn primary_id() -> Option<String> {
    AccountStore::primary().map(|a| a.user_id).filter(|id| !id.is_empty())
}

fn start_timer(p: &mut Pending) -> bool {
    let start = !p.running;
    p.running = true;
    start
}

/// Adds `amount` to the signed-in member's `stat`, to be sent with the next
/// batch. Nothing happens without a signed-in Twitch account or a configured
/// backend.
pub fn count(stat: Stat, amount: i64) {
    if amount <= 0 || !backend::configured() {
        return;
    }
    let Some(member) = primary_id() else {
        return;
    };
    let spawn = pending(|p| {
        *p.amounts.entry((member, stat)).or_insert(0) += amount;
        start_timer(p)
    });
    if spawn {
        tauri::async_runtime::spawn(run());
    }
}

/// Adds the emotes a message the signed-in member sent used, to be sent with
/// the next batch. Nothing happens without a signed-in Twitch account or a
/// configured backend.
pub fn count_emotes(uses: Vec<EmoteUse>) {
    if uses.is_empty() || !backend::configured() {
        return;
    }
    let Some(member) = primary_id() else {
        return;
    };
    let spawn = pending(|p| {
        merge_emotes(&mut p.emotes, &member, uses);
        start_timer(p)
    });
    if spawn {
        tauri::async_runtime::spawn(run());
    }
}

/// The stream last counted, so a reconnect or a return to the same channel is
/// not a second stream.
static LAST_STREAM: Mutex<Option<String>> = Mutex::new(None);

/// A stream began on screen (`key` names it: provider and channel). Counts one
/// stream watched, unless it is the stream counted last.
pub fn stream_started(key: &str) {
    {
        let mut last = LAST_STREAM.lock().unwrap_or_else(|e| e.into_inner());
        if last.as_deref() == Some(key) {
            return;
        }
        *last = Some(key.to_string());
    }
    count(Stat::StreamsWatched, 1);
}

async fn add_by_hand(member: &str, stat: Stat, amount: i64) -> Result<(), String> {
    let rows = backend::select("user_stats", &format!("select=*&user_id=eq.{}", urlencoding::encode(member))).await?;
    let mut row = serde_json::Map::new();
    row.insert("user_id".into(), Value::from(member));
    row.insert(stat.column().into(), Value::from(added(rows.first(), stat, amount)));
    row.insert("updated_at".into(), Value::from(chrono::Utc::now().to_rfc3339()));
    backend::upsert("user_stats", "user_id", Value::Object(row)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_function_is_told_apart_from_a_refusal() {
        assert!(rpc_missing("increment_user_stat: 404 Not Found {\"code\":\"PGRST202\"}"));
        assert!(rpc_missing("increment_user_stat: 400 Bad Request {\"code\":\"42883\"}"));
        assert!(!rpc_missing("increment_user_stat: 401 Unauthorized {\"code\":\"42501\"}"));
    }

    #[test]
    fn only_a_send_that_may_not_have_landed_cleanly_is_kept() {
        assert!(worth_retrying("increment_user_stat: connect: error sending request for url (x)"));
        assert!(worth_retrying("increment_user_stat: 503 Service Unavailable"));
        assert!(!worth_retrying("increment_user_stat: 502 Bad Gateway"));
        assert!(worth_retrying("increment_user_stat: 500 Internal Server Error"));
        assert!(worth_retrying("increment_user_stat: 429 Too Many Requests"));
        assert!(!worth_retrying("increment_user_stat: 504 Gateway Timeout"));
        assert!(!worth_retrying("increment_user_stat: landed: operation timed out"));
        assert!(!worth_retrying("increment_user_stat: landed: error decoding response body"));
        assert!(!worth_retrying("increment_user_stat: 401 Unauthorized {}"));
        assert!(!worth_retrying("increment_user_stat: 400 Bad Request {}"));
    }

    #[test]
    fn counts_for_one_member_and_stat_are_summed() {
        let mut p = Pending::default();
        for amount in [1, 1, 3] {
            *p.amounts.entry(("1".to_string(), Stat::MessagesSent)).or_insert(0) += amount;
        }
        *p.amounts.entry(("2".to_string(), Stat::MessagesSent)).or_insert(0) += 1;
        assert_eq!(p.amounts.len(), 2);
        assert_eq!(p.amounts[&("1".to_string(), Stat::MessagesSent)], 5);
    }

    fn kekw(count: i64) -> EmoteUse {
        EmoteUse { id: "1".into(), name: "KEKW".into(), provider: "7tv".into(), url: "u".into(), count }
    }

    #[test]
    fn two_messages_with_the_same_emote_make_one_entry_with_the_sum() {
        let mut p = Pending::default();
        merge_emotes(&mut p.emotes, "1", vec![kekw(2)]);
        merge_emotes(&mut p.emotes, "1", vec![kekw(3)]);
        merge_emotes(&mut p.emotes, "2", vec![kekw(1)]);
        assert_eq!(p.emotes.len(), 2);
        assert_eq!(p.emotes[&("1".to_string(), "1".to_string())].count, 5);
        assert_eq!(p.emotes[&("1".to_string(), "1".to_string())].name, "KEKW");
    }

    #[test]
    fn adds_to_the_stored_row_or_starts_from_zero() {
        let row = json!({ "user_id": "1", "messages_sent": 41 });
        assert_eq!(added(Some(&row), Stat::MessagesSent, 1), 42);
        assert_eq!(added(Some(&row), Stat::StreamsWatched, 1), 1);
        assert_eq!(added(None, Stat::ChannelPointsCollected, 50), 50);
    }

    fn live_source() -> String {
        let src = include_str!("member_stats.rs").replace("\r\n", "\n");
        src[..src.find("#[cfg(test)]\nmod tests {").expect("the test module")].to_string()
    }

    fn body(src: &str, sig: &str, end: &str) -> String {
        let start = src.find(sig).unwrap_or_else(|| panic!("{sig}"));
        src[start..start + src[start..].find(end).expect("end")].to_string()
    }

    #[test]
    fn the_production_rig_uses_the_real_sender_the_boot_clock_and_the_switch_read_from_memory() {
        let src = live_source();
        let rig = body(&src, "fn real_rig() -> Rig {", "\n}\n");
        for part in [
            "sender: Box::new(RealSender)",
            "clock: Box::new(boot_clock::seconds)",
            "switch: Box::new(client_config::member_counts_now)",
            "listed: Box::new(client_config::member_counts_listed)",
            "tauri::async_runtime::spawn(task)",
        ] {
            assert!(rig.contains(part), "{part}");
        }
        assert!(!src.contains("client_config::get().await.member_counts"), "no hot path awaits the manifest");
        assert_eq!(src.matches("client_config::get()").count(), 1, "only the timer awaits the manifest");
        assert!(body(&src, "async fn run() {", "\n}\n").contains("client_config::get().await"));
    }

    #[test]
    fn a_door_exit_or_background_send_reads_the_stored_sign_in_and_only_the_timer_may_refresh() {
        let src = live_source();
        let sender = body(&src, "impl Sender for RealSender {", "\n}\n");
        let send = body(&sender, "async fn send(", "\n    }");
        assert!(send.find("if !refresh").unwrap() < send.find("get_token_for").unwrap());
        assert!(send.contains("post_json_stored(path, body, account)"));
        assert!(send.contains("post_json_with_bearer(path, body, &token, Some(account))"));
        let reject = body(&sender, "async fn token_after_reject(", "\n    }");
        assert!(reject.find("AccountStore::primary()").unwrap() < reject.find("get_token_after_reject").unwrap());
        assert!(!src.contains("post_json(") && !src.contains("get_token()"), "no send path refreshes behind the flag");
    }

    #[test]
    fn counting_and_the_account_hook_start_the_timer_and_today_s_failures_go_to_the_retry_maps() {
        let src = live_source();
        assert!(body(&src, "pub fn count(", "\n}\n").contains("start_timer(p)"));
        assert!(body(&src, "pub fn count_emotes(", "\n}\n").contains("start_timer(p)"));
        assert!(body(&src, "pub fn accounts_saved()", "\n}\n").contains("rig().accounts_saved(&accounts)"));
        let send = body(&src, "async fn send_pending(", "\n}\n");
        assert!(send.contains("take_legacy(p, on)"));
        assert!(send.contains("p.retry_amounts.entry") && send.contains("&mut p.retry_emotes"));
        assert!(!send.contains("p.amounts.entry") && !send.contains("&mut p.emotes"));
    }

    #[test]
    fn exit_runs_today_s_send_under_its_lock_and_the_new_path_beside_it() {
        let src = live_source();
        let exit = body(&src, "pub fn flush_on_exit()", "\n}\n");
        assert!(exit.contains("SENDING.try_lock().is_err()"));
        assert!(exit.contains("tokio::join!(send_pending(&*rig.switch), rig.run_exit(&accounts))"));
        assert!(exit.find("exit_work(&accounts)").unwrap() < exit.find("spawn(").unwrap());
    }
}
