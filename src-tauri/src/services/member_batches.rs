//! A member's counts sent as batches whose id never changes. Counts wait in the
//! book; a member's pending counts are sealed into one batch, the batch is
//! posted to `/api/v1/stats/counts`, and it leaves the app only on the server's
//! answer, the server proving it never counted it, a refusal for its values, or
//! two weeks without any answer. The per-stat path stays in `member_stats` and
//! never sees a batch.

use std::collections::{BTreeMap, BTreeSet};
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use async_trait::async_trait;
use log::{debug, info, warn};
use serde_json::{json, Value};
use tokio::sync::Notify;

use crate::commands::streamnook_api::ApiResponse;
use crate::services::recent_emotes::{EmoteUse, ALL_PROVIDERS};

pub(crate) const PATH: &str = "/api/v1/stats/counts";
const DOOR_WAIT: Duration = Duration::from_secs(2);
const EMOTE_COUNT_CAP: i64 = 100_000;
const MAX_ENTRIES: usize = 500;
const MAX_BODY_BYTES: usize = 200_000;
const TEXT_MAX_SCALARS: usize = 200;
const URL_MAX_SCALARS: usize = 2_048;
const DAY_S: u64 = 86_400;
const DROP_AFTER_S: u64 = 14 * DAY_S;
const RESEAL_MAX_AGE_S: u64 = 13 * DAY_S;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Stat {
    MessagesSent,
    ChannelPointsCollected,
    StreamsWatched,
}

impl Stat {
    pub(crate) fn column(self) -> &'static str {
        match self {
            Stat::MessagesSent => "messages_sent",
            Stat::ChannelPointsCollected => "channel_points_collected",
            Stat::StreamsWatched => "streams_watched",
        }
    }

    pub(crate) fn batch_cap(self) -> i64 {
        match self {
            Stat::MessagesSent => 100_000,
            Stat::ChannelPointsCollected => 100_000_000,
            Stat::StreamsWatched => 10_000,
        }
    }
}

const ALL_STATS: [Stat; 3] = [
    Stat::MessagesSent,
    Stat::ChannelPointsCollected,
    Stat::StreamsWatched,
];

/// Adds `uses` to the summed emote counts of `member`.
pub(crate) fn merge_emotes(
    map: &mut BTreeMap<(String, String), EmoteUse>,
    member: &str,
    uses: Vec<EmoteUse>,
) {
    for u in uses {
        match map.get_mut(&(member.to_string(), u.id.clone())) {
            Some(held) => held.count += u.count,
            None => {
                map.insert((member.to_string(), u.id.clone()), u);
            }
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Batch {
    pub(crate) id: String,
    pub(crate) left_at: Option<u64>,
    pub(crate) stats: BTreeMap<Stat, i64>,
    pub(crate) emotes: Vec<EmoteUse>,
}

#[derive(Default)]
pub(crate) struct Slot {
    pub(crate) batch: Option<Batch>,
    pub(crate) send_no: u64,
    pub(crate) stuck: u32,
    pub(crate) keep_call: u64,
}

#[derive(Default)]
pub(crate) struct Pending {
    pub(crate) amounts: BTreeMap<(String, Stat), i64>,
    pub(crate) emotes: BTreeMap<(String, String), EmoteUse>,
    pub(crate) retry_amounts: BTreeMap<(String, Stat), i64>,
    pub(crate) retry_emotes: BTreeMap<(String, String), EmoteUse>,
    pub(crate) slots: BTreeMap<String, Slot>,
    pub(crate) running: bool,
    pub(crate) epoch: u64,
    pub(crate) sends: u64,
    pub(crate) calls: u64,
}

fn has_control(text: &str) -> bool {
    text.chars().any(char::is_control)
}

fn clean_text(text: &str) -> bool {
    !text.is_empty() && text.chars().count() <= TEXT_MAX_SCALARS && !has_control(text)
}

fn clean_url(url: &str) -> String {
    if url.starts_with("https://") && url.chars().count() <= URL_MAX_SCALARS && !has_control(url) {
        url.to_string()
    } else {
        String::new()
    }
}

/// The emote as the contract allows it to be sent, or None when its row is refused.
pub(crate) fn clean_emote(u: &EmoteUse) -> Option<EmoteUse> {
    let valid = clean_text(&u.id)
        && clean_text(&u.name)
        && ALL_PROVIDERS.contains(&u.provider.as_str())
        && u.count >= 1;
    valid.then(|| EmoteUse {
        url: clean_url(&u.url),
        ..u.clone()
    })
}

fn emote_json(u: &EmoteUse) -> Value {
    let url = if u.url.is_empty() {
        Value::Null
    } else {
        Value::from(u.url.as_str())
    };
    json!({ "id": u.id, "name": u.name, "provider": u.provider, "url": url, "count": u.count })
}

fn members_in(held: &Pending) -> BTreeSet<String> {
    held.amounts
        .keys()
        .map(|(m, _)| m.clone())
        .chain(held.emotes.keys().map(|(m, _)| m.clone()))
        .chain(held.slots.keys().cloned())
        .collect()
}

/// Moves up to one batch of `member`'s pending counts into a new batch.
pub(crate) fn seal_member(held: &mut Pending, member: &str, id: String) -> Option<Batch> {
    let mut stats = BTreeMap::new();
    for stat in ALL_STATS {
        let key = (member.to_string(), stat);
        if let Some(amount) = held.amounts.get_mut(&key) {
            let take = (*amount).min(stat.batch_cap());
            if take > 0 {
                stats.insert(stat, take);
                *amount -= take;
            }
            if *amount <= 0 {
                held.amounts.remove(&key);
            }
        }
    }
    let keys: Vec<(String, String)> = held
        .emotes
        .range((member.to_string(), String::new())..)
        .take_while(|((m, _), _)| m == member)
        .map(|(k, _)| k.clone())
        .collect();
    let mut emotes = Vec::new();
    let mut bytes = 512usize;
    for key in keys {
        if emotes.len() >= MAX_ENTRIES {
            break;
        }
        let Some(entry) = held.emotes.get(&key).cloned() else {
            continue;
        };
        let Some(mut clean) = clean_emote(&entry) else {
            debug!(
                "[Stats] emote {} left out: the server would refuse its row",
                entry.id
            );
            held.emotes.remove(&key);
            continue;
        };
        let take = clean.count.min(EMOTE_COUNT_CAP);
        clean.count = take;
        let size = emote_json(&clean).to_string().len() + 1;
        if bytes + size > MAX_BODY_BYTES {
            break;
        }
        bytes += size;
        if entry.count > take {
            if let Some(held_entry) = held.emotes.get_mut(&key) {
                held_entry.count -= take;
            }
        } else {
            held.emotes.remove(&key);
        }
        emotes.push(clean);
    }
    if stats.is_empty() && emotes.is_empty() {
        return None;
    }
    Some(Batch {
        id,
        left_at: None,
        stats,
        emotes,
    })
}

pub(crate) fn body_of(member: &str, batch: &Batch, age_s: u64) -> Value {
    let amount = |stat: Stat| batch.stats.get(&stat).copied().unwrap_or(0);
    json!({
        "member": member,
        "batch": batch.id,
        "age_s": age_s,
        "stats": {
            "messages_sent": amount(Stat::MessagesSent),
            "channel_points_collected": amount(Stat::ChannelPointsCollected),
            "streams_watched": amount(Stat::StreamsWatched),
        },
        "emotes": batch.emotes.iter().map(emote_json).collect::<Vec<_>>(),
    })
}

#[derive(Debug, PartialEq)]
pub(crate) enum Outcome {
    Settle,
    Reseal,
    Drop(String),
    Keep(String),
}

pub(crate) fn classify(result: &Result<ApiResponse, String>, age_s: u64) -> Outcome {
    let resp = match result {
        Ok(resp) => resp,
        Err(e) => return Outcome::Keep(e.clone()),
    };
    let body: Value = serde_json::from_str(&resp.body).unwrap_or(Value::Null);
    let error = body.get("error").and_then(Value::as_str).unwrap_or("");
    match resp.status {
        200 if body.get("ok") == Some(&Value::Bool(true)) => Outcome::Settle,
        422 if error == "expired" && age_s <= RESEAL_MAX_AGE_S => Outcome::Reseal,
        400 if error == "invalid" => Outcome::Drop(
            body.get("code")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string(),
        ),
        status => Outcome::Keep(format!("HTTP {status} {error}")),
    }
}

/// Whether the attempt never left the process, so the batch must not start aging.
pub(crate) fn never_left(result: &Result<ApiResponse, String>) -> bool {
    matches!(result, Err(e) if e.starts_with("no_token") || e.starts_with("path_not_allowed"))
}

type LegacyAmounts = BTreeMap<(String, Stat), i64>;
type LegacyEmotes = BTreeMap<(String, String), EmoteUse>;

/// What today's path sends: every put-back retry, and the pending counts of
/// members whose switch is off. The pending counts of members whose switch is
/// on stay for their next batch.
pub(crate) fn take_legacy(
    held: &mut Pending,
    on: &dyn Fn(&str) -> bool,
) -> (LegacyAmounts, LegacyEmotes) {
    let mut amounts = std::mem::take(&mut held.retry_amounts);
    let mut emotes = std::mem::take(&mut held.retry_emotes);
    let off: Vec<(String, Stat)> = held
        .amounts
        .keys()
        .filter(|(m, _)| !on(m))
        .cloned()
        .collect();
    for key in off {
        if let Some(amount) = held.amounts.remove(&key) {
            *amounts.entry(key).or_insert(0) += amount;
        }
    }
    let off: Vec<(String, String)> = held
        .emotes
        .keys()
        .filter(|(m, _)| !on(m))
        .cloned()
        .collect();
    for key in off {
        if let Some(entry) = held.emotes.remove(&key) {
            merge_emotes(&mut emotes, &key.0, vec![entry]);
        }
    }
    (amounts, emotes)
}

/// Whether today's path has anything to send.
pub(crate) fn legacy_work(held: &Pending, on: &dyn Fn(&str) -> bool) -> bool {
    !held.retry_amounts.is_empty()
        || !held.retry_emotes.is_empty()
        || held.amounts.keys().any(|(m, _)| !on(m))
        || held.emotes.keys().any(|(m, _)| !on(m))
}

pub(crate) struct SendResult {
    pub(crate) outcome: Result<ApiResponse, String>,
    pub(crate) bearer: Option<String>,
}

#[async_trait]
pub(crate) trait Sender: Send + Sync {
    async fn send(&self, path: &str, account: &str, body: &Value, refresh: bool) -> SendResult;
    async fn send_with(&self, path: &str, account: &str, body: &Value, bearer: &str) -> SendResult;
    async fn token_after_reject(&self, account: &str, rejected: &str) -> Option<String>;
}

pub(crate) type Task = Pin<Box<dyn Future<Output = ()> + Send>>;

pub(crate) struct Rig {
    pub(crate) book: Mutex<Pending>,
    pub(crate) bell: Notify,
    pub(crate) sender: Box<dyn Sender>,
    pub(crate) clock: Box<dyn Fn() -> u64 + Send + Sync>,
    pub(crate) new_id: Box<dyn Fn() -> String + Send + Sync>,
    pub(crate) switch: Box<dyn Fn(&str) -> bool + Send + Sync>,
    pub(crate) listed: Box<dyn Fn(&str) -> bool + Send + Sync>,
    pub(crate) settled: Box<dyn Fn() + Send + Sync>,
    pub(crate) spawn: Box<dyn Fn(Task) + Send + Sync>,
    pub(crate) kick: Box<dyn Fn() + Send + Sync>,
}

pub(crate) struct Job {
    number: u64,
    id: String,
    age_s: u64,
    started_at: u64,
    refresh: bool,
    body: Value,
}

#[derive(Default)]
pub(crate) struct Finished {
    pub(crate) go_on: bool,
    pub(crate) settled: bool,
    pub(crate) kick: bool,
    pub(crate) note: Option<String>,
    pub(crate) warning: Option<String>,
}

/// Applies an answer to the slot that sent it, only if the slot still holds the sent batch.
pub(crate) fn apply_finish(
    held: &mut Pending,
    member: &str,
    job: &Job,
    result: &Result<ApiResponse, String>,
    call: u64,
) -> Finished {
    let mut fin = Finished::default();
    let Some(slot) = held.slots.get_mut(member) else {
        return fin;
    };
    if slot.send_no == job.number {
        slot.send_no = 0;
    }
    if !slot.batch.as_ref().is_some_and(|b| b.id == job.id) {
        return fin;
    }
    if let Some(batch) = slot.batch.as_mut() {
        if batch.left_at.is_none() && !never_left(result) {
            batch.left_at = Some(job.started_at);
        }
    }
    let was_stuck = slot.stuck;
    match classify(result, job.age_s) {
        Outcome::Settle => {
            slot.stuck = 0;
            slot.batch = None;
            fin.go_on = true;
            fin.settled = true;
            fin.note = Some(format!(
                "batch {} settled{}",
                job.id,
                if was_stuck > 0 {
                    format!(" after {was_stuck} kept attempt(s)")
                } else {
                    String::new()
                }
            ));
        }
        Outcome::Reseal => {
            slot.stuck = 0;
            let batch = slot.batch.take();
            if let Some(batch) = batch {
                for (stat, amount) in batch.stats {
                    *held.amounts.entry((member.to_string(), stat)).or_insert(0) += amount;
                }
                merge_emotes(&mut held.emotes, member, batch.emotes);
            }
            fin.go_on = true;
            fin.note = Some(format!(
                "batch {} never counted (server says expired); its counts wait for a new batch",
                job.id
            ));
        }
        Outcome::Drop(code) => {
            slot.stuck = 0;
            slot.batch = None;
            fin.go_on = true;
            fin.warning = Some(format!(
                "batch {} refused for its values ({code}); dropped",
                job.id
            ));
        }
        Outcome::Keep(why) => {
            slot.stuck += 1;
            slot.keep_call = call;
            fin.note = Some(format!("batch {} kept ({why})", job.id));
            if slot.stuck == 1 || slot.stuck % 12 == 0 {
                fin.warning = Some(format!(
                    "batch {} not settled yet ({why}); kept for the next try",
                    job.id
                ));
            }
            fin.kick = !held.running;
            held.running = true;
        }
    }
    if held
        .slots
        .get(member)
        .is_some_and(|s| s.batch.is_none() && s.send_no == 0)
    {
        held.slots.remove(member);
    }
    fin
}

struct Claim {
    rig: Arc<Rig>,
    member: String,
    number: u64,
    armed: bool,
}

impl Drop for Claim {
    fn drop(&mut self) {
        if !self.armed {
            return;
        }
        {
            let mut held = self.rig.lock();
            if let Some(slot) = held.slots.get_mut(&self.member) {
                if slot.send_no == self.number {
                    slot.send_no = 0;
                }
            }
        }
        self.rig.bell.notify_waiters();
    }
}

#[derive(Debug, PartialEq)]
pub(crate) enum TimerStep {
    Stopped,
    Redo,
    Wait,
}

impl Rig {
    pub(crate) fn lock(&self) -> MutexGuard<'_, Pending> {
        self.book.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn note(&self, member: &str, text: String) {
        if !(self.listed)(member) {
            return;
        }
        info!("[Stats] {text}");
    }

    pub(crate) fn new_work(&self, held: &Pending, member: &str) -> bool {
        held.slots.get(member).is_some_and(|s| s.batch.is_some())
            || ((held.amounts.keys().any(|(m, _)| m == member)
                || held.emotes.keys().any(|(m, _)| m == member))
                && (self.switch)(member))
    }

    pub(crate) fn candidates(&self, accounts: &BTreeSet<String>) -> Vec<String> {
        let held = self.lock();
        members_in(&held)
            .into_iter()
            .filter(|m| accounts.contains(m) && self.new_work(&held, m))
            .collect()
    }

    pub(crate) fn has_work(&self, held: &Pending, accounts: &BTreeSet<String>) -> bool {
        if !held.retry_amounts.is_empty() || !held.retry_emotes.is_empty() {
            return true;
        }
        let pending = held
            .amounts
            .keys()
            .map(|(m, _)| m)
            .chain(held.emotes.keys().map(|(m, _)| m));
        for member in pending {
            if !(self.switch)(member) || accounts.contains(member) {
                return true;
            }
        }
        held.slots
            .iter()
            .any(|(m, s)| s.batch.is_some() && accounts.contains(m))
    }

    pub(crate) fn settle_timer(&self, accounts: &BTreeSet<String>, epoch_seen: u64) -> TimerStep {
        let mut held = self.lock();
        if held.epoch != epoch_seen {
            return TimerStep::Redo;
        }
        if self.has_work(&held, accounts) {
            return TimerStep::Wait;
        }
        held.running = false;
        TimerStep::Stopped
    }

    pub(crate) fn accounts_saved(&self, accounts: &BTreeSet<String>) -> bool {
        let mut held = self.lock();
        held.epoch += 1;
        let start = !held.running && self.has_work(&held, accounts);
        if start {
            held.running = true;
        }
        start
    }

    pub(crate) fn next_call(&self) -> u64 {
        let mut held = self.lock();
        held.calls += 1;
        held.calls
    }

    fn begin(&self, member: &str, call: u64, refresh: bool, calls_at_start: u64) -> Option<Job> {
        let now = (self.clock)();
        let mut guard = self.lock();
        let held = &mut *guard;
        if held
            .slots
            .get(member)
            .is_some_and(|s| s.send_no != 0 || (call != 0 && s.keep_call == call))
        {
            return None;
        }
        let aged_out = held
            .slots
            .get(member)
            .and_then(|s| s.batch.as_ref())
            .and_then(|b| b.left_at)
            .is_some_and(|t| now.saturating_sub(t) > DROP_AFTER_S);
        if aged_out {
            held.slots.remove(member);
            warn!("[Stats] a batch for {member} had no answer for 14 days; dropped");
        }
        if !held.slots.get(member).is_some_and(|s| s.batch.is_some()) {
            if !(self.switch)(member) {
                return None;
            }
            let batch = seal_member(held, member, (self.new_id)())?;
            held.slots.entry(member.to_string()).or_default().batch = Some(batch);
        }
        held.sends += 1;
        let number = held.sends;
        let refresh = refresh && held.calls == calls_at_start;
        let slot = held.slots.get_mut(member)?;
        slot.send_no = number;
        let batch = slot.batch.as_ref()?;
        let age_s = batch.left_at.map_or(0, |t| now.saturating_sub(t));
        Some(Job {
            number,
            id: batch.id.clone(),
            age_s,
            started_at: now,
            refresh,
            body: body_of(member, batch, age_s),
        })
    }

    async fn attempt(&self, member: &str, job: &Job) -> Result<ApiResponse, String> {
        let refresh = job.refresh;
        let first = self.sender.send(PATH, member, &job.body, refresh).await;
        let rejected = matches!(&first.outcome, Ok(resp) if resp.status == 401);
        if refresh && rejected {
            if let Some(used) = first.bearer.as_deref() {
                if let Some(fresh) = self.sender.token_after_reject(member, used).await {
                    return self
                        .sender
                        .send_with(PATH, member, &job.body, &fresh)
                        .await
                        .outcome;
                }
            }
        }
        first.outcome
    }

    fn finish(
        &self,
        member: &str,
        job: &Job,
        result: &Result<ApiResponse, String>,
        call: u64,
    ) -> bool {
        let fin = {
            let mut held = self.lock();
            apply_finish(&mut held, member, job, result, call)
        };
        self.bell.notify_waiters();
        if fin.settled {
            (self.settled)();
        }
        if fin.kick {
            (self.kick)();
        }
        if let Some(text) = fin.note {
            self.note(member, text);
        }
        if let Some(text) = fin.warning {
            warn!("[Stats] {text}");
        }
        fin.go_on
    }

    /// Sends `member`'s batch, then seals and sends again at once after a
    /// settle, a re-seal or a drop; stops after a keep or when nothing is left.
    /// Only sends begun before any door or exit call may refresh a sign-in.
    pub(crate) async fn drive(self: &Arc<Self>, member: &str, refresh: bool, call: u64) {
        let calls_at_start = self.lock().calls;
        loop {
            let Some(job) = self.begin(member, call, refresh, calls_at_start) else {
                self.bell.notify_waiters();
                return;
            };
            let mut claim = Claim {
                rig: Arc::clone(self),
                member: member.to_string(),
                number: job.number,
                armed: true,
            };
            let result = self.attempt(member, &job).await;
            claim.armed = false;
            if !self.finish(member, &job, &result, call) {
                return;
            }
        }
    }

    pub(crate) fn start(self: &Arc<Self>, member: &str, refresh: bool, call: u64) {
        let rig = Arc::clone(self);
        let member = member.to_string();
        (self.spawn)(Box::pin(
            async move { rig.drive(&member, refresh, call).await },
        ));
    }

    pub(crate) async fn tick(self: &Arc<Self>, accounts: &BTreeSet<String>) {
        let members = self.candidates(accounts);
        futures::future::join_all(members.iter().map(|m| self.drive(m, true, 0))).await;
    }

    fn unfinished(&self, held: &Pending, members: &[String], call: u64) -> Option<Vec<String>> {
        let mut idle = Vec::new();
        let mut open = false;
        for member in members {
            let slot = held.slots.get(member);
            if slot.is_some_and(|s| s.send_no != 0) {
                open = true;
            } else if self.new_work(held, member) && slot.map_or(0, |s| s.keep_call) != call {
                open = true;
                idle.push(member.clone());
            }
        }
        open.then_some(idle)
    }

    async fn wait_done(self: &Arc<Self>, members: &[String], call: u64) {
        loop {
            let notified = self.bell.notified();
            let restart = {
                let held = self.lock();
                match self.unfinished(&held, members, call) {
                    None => return,
                    Some(idle) => idle,
                }
            };
            for member in &restart {
                self.start(member, false, call);
            }
            notified.await;
        }
    }

    /// Sends the leaving members' new-path counts with the stored token and
    /// waits for them; at once when there is nothing to send.
    pub(crate) async fn flush_members(self: &Arc<Self>, ids: &[String], wait: Duration) {
        let members: Vec<String> = {
            let held = self.lock();
            ids.iter()
                .filter(|m| self.new_work(&held, m))
                .cloned()
                .collect::<BTreeSet<_>>()
                .into_iter()
                .collect()
        };
        if members.is_empty() {
            return;
        }
        let call = self.next_call();
        for member in &members {
            self.start(member, false, call);
        }
        let _ = tokio::time::timeout(wait, self.wait_done(&members, call)).await;
    }

    pub(crate) async fn flush_members_at_door(self: &Arc<Self>, ids: &[String]) {
        self.flush_members(ids, DOOR_WAIT).await;
    }

    fn exit_members(&self, accounts: &BTreeSet<String>) -> Vec<String> {
        let held = self.lock();
        members_in(&held)
            .into_iter()
            .filter(|m| {
                held.slots.get(m).is_some_and(|s| s.send_no != 0)
                    || (accounts.contains(m) && self.new_work(&held, m))
            })
            .collect()
    }

    pub(crate) fn exit_work(&self, accounts: &BTreeSet<String>) -> bool {
        !self.exit_members(accounts).is_empty()
    }

    /// Starts a no-refresh send for every account with work and waits until
    /// each has settled or been kept under this call; a send already in flight
    /// is waited for with its follow-ons.
    pub(crate) async fn run_exit(self: &Arc<Self>, accounts: &BTreeSet<String>) {
        let members = self.exit_members(accounts);
        if members.is_empty() {
            return;
        }
        let call = self.next_call();
        for member in &members {
            self.start(member, false, call);
        }
        self.wait_done(&members, call).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::VecDeque;
    use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};

    fn ok(status: u16, body: &str) -> Result<ApiResponse, String> {
        Ok(ApiResponse {
            status,
            ok: (200..300).contains(&status),
            body: body.to_string(),
        })
    }

    fn settled_answer() -> Result<ApiResponse, String> {
        ok(200, r#"{"ok":true,"skipped":0}"#)
    }

    fn kekw(id: &str, count: i64) -> EmoteUse {
        EmoteUse {
            id: id.into(),
            name: format!("E{id}"),
            provider: "7tv".into(),
            url: "https://cdn/x.webp".into(),
            count,
        }
    }

    #[derive(Clone, Debug, PartialEq)]
    struct Call {
        account: String,
        body: Value,
        refresh: bool,
        bearer: Option<String>,
    }

    struct Fake {
        script: Mutex<VecDeque<Result<ApiResponse, String>>>,
        calls: Mutex<Vec<Call>>,
        primary: Mutex<BTreeSet<String>>,
        fresh_token: Mutex<Option<String>>,
        hold: Mutex<Option<Arc<Notify>>>,
    }

    impl Fake {
        fn new() -> Arc<Fake> {
            Arc::new(Fake {
                script: Mutex::new(VecDeque::new()),
                calls: Mutex::new(Vec::new()),
                primary: Mutex::new(BTreeSet::new()),
                fresh_token: Mutex::new(None),
                hold: Mutex::new(None),
            })
        }
        fn push(&self, r: Result<ApiResponse, String>) {
            self.script.lock().unwrap().push_back(r);
        }
        fn calls(&self) -> Vec<Call> {
            self.calls.lock().unwrap().clone()
        }
        async fn answer(
            &self,
            account: &str,
            body: &Value,
            refresh: bool,
            bearer: Option<String>,
        ) -> SendResult {
            self.calls.lock().unwrap().push(Call {
                account: account.to_string(),
                body: body.clone(),
                refresh,
                bearer: bearer.clone(),
            });
            let gate = self.hold.lock().unwrap().clone();
            if let Some(gate) = gate {
                gate.notified().await;
            }
            let outcome = self
                .script
                .lock()
                .unwrap()
                .pop_front()
                .unwrap_or_else(settled_answer);
            SendResult { outcome, bearer }
        }
    }

    struct Handle(Arc<Fake>);

    #[async_trait]
    impl Sender for Handle {
        async fn send(
            &self,
            _path: &str,
            account: &str,
            body: &Value,
            refresh: bool,
        ) -> SendResult {
            self.0
                .answer(account, body, refresh, refresh.then(|| "tok-1".to_string()))
                .await
        }
        async fn send_with(
            &self,
            _path: &str,
            account: &str,
            body: &Value,
            bearer: &str,
        ) -> SendResult {
            self.0
                .answer(account, body, true, Some(bearer.to_string()))
                .await
        }
        async fn token_after_reject(&self, account: &str, _rejected: &str) -> Option<String> {
            if self.0.primary.lock().unwrap().contains(account) {
                self.0.fresh_token.lock().unwrap().clone()
            } else {
                None
            }
        }
    }

    struct Bench {
        rig: Arc<Rig>,
        fake: Arc<Fake>,
        now: Arc<AtomicU64>,
        on: Arc<Mutex<BTreeSet<String>>>,
        pokes: Arc<AtomicUsize>,
        kicks: Arc<AtomicUsize>,
    }

    fn bench() -> Bench {
        let fake = Fake::new();
        let now = Arc::new(AtomicU64::new(1_000));
        let on: Arc<Mutex<BTreeSet<String>>> = Arc::new(Mutex::new(
            ["1".to_string(), "2".to_string()].into_iter().collect(),
        ));
        let pokes = Arc::new(AtomicUsize::new(0));
        let kicks = Arc::new(AtomicUsize::new(0));
        let ids = Arc::new(AtomicU64::new(0));
        let rig = Arc::new(Rig {
            book: Mutex::new(Pending::default()),
            bell: Notify::new(),
            sender: Box::new(Handle(Arc::clone(&fake))),
            clock: {
                let now = Arc::clone(&now);
                Box::new(move || now.load(Ordering::SeqCst))
            },
            new_id: {
                let ids = Arc::clone(&ids);
                Box::new(move || format!("batch-{}", ids.fetch_add(1, Ordering::SeqCst) + 1))
            },
            switch: {
                let on = Arc::clone(&on);
                Box::new(move |m| on.lock().unwrap().contains(m))
            },
            listed: Box::new(|m| m == "1"),
            settled: {
                let pokes = Arc::clone(&pokes);
                Box::new(move || {
                    pokes.fetch_add(1, Ordering::SeqCst);
                })
            },
            spawn: Box::new(|task| {
                tokio::spawn(task);
            }),
            kick: {
                let kicks = Arc::clone(&kicks);
                Box::new(move || {
                    kicks.fetch_add(1, Ordering::SeqCst);
                })
            },
        });
        Bench {
            rig,
            fake,
            now,
            on,
            pokes,
            kicks,
        }
    }

    fn accounts(ids: &[&str]) -> BTreeSet<String> {
        ids.iter().map(|s| s.to_string()).collect()
    }

    fn add(b: &Bench, member: &str, stat: Stat, amount: i64) {
        *b.rig
            .lock()
            .amounts
            .entry((member.to_string(), stat))
            .or_insert(0) += amount;
    }

    fn add_emote(b: &Bench, member: &str, u: EmoteUse) {
        merge_emotes(&mut b.rig.lock().emotes, member, vec![u]);
    }

    #[test]
    fn sealing_applies_the_contract_and_the_caps_and_leaves_the_rest() {
        let mut held = Pending::default();
        held.amounts
            .insert(("1".into(), Stat::MessagesSent), 100_005);
        held.amounts.insert(("1".into(), Stat::StreamsWatched), 2);
        held.amounts.insert(("2".into(), Stat::MessagesSent), 9);
        held.emotes
            .insert(("1".into(), "a".into()), kekw("a", 100_003));
        held.emotes.insert(
            ("1".into(), "bad".into()),
            EmoteUse {
                provider: "youtube".into(),
                ..kekw("bad", 1)
            },
        );
        held.emotes.insert(
            ("1".into(), "noname".into()),
            EmoteUse {
                name: String::new(),
                ..kekw("noname", 1)
            },
        );
        held.emotes.insert(
            ("1".into(), "http".into()),
            EmoteUse {
                url: "http://x".into(),
                ..kekw("http", 2)
            },
        );
        held.emotes.insert(("2".into(), "z".into()), kekw("z", 1));
        let batch = seal_member(&mut held, "1", "id-1".into()).expect("a batch");
        assert_eq!(batch.stats[&Stat::MessagesSent], 100_000);
        assert_eq!(batch.stats[&Stat::StreamsWatched], 2);
        assert!(!batch.stats.contains_key(&Stat::ChannelPointsCollected));
        assert_eq!(held.amounts[&("1".to_string(), Stat::MessagesSent)], 5);
        assert!(!held
            .amounts
            .contains_key(&("1".to_string(), Stat::StreamsWatched)));
        assert_eq!(held.amounts[&("2".to_string(), Stat::MessagesSent)], 9);
        let ids: Vec<&str> = batch.emotes.iter().map(|u| u.id.as_str()).collect();
        assert_eq!(ids, vec!["a", "http"]);
        assert_eq!(batch.emotes[0].count, 100_000);
        assert_eq!(batch.emotes[1].url, "");
        assert_eq!(held.emotes[&("1".to_string(), "a".to_string())].count, 3);
        assert!(!held
            .emotes
            .contains_key(&("1".to_string(), "bad".to_string())));
        assert!(!held
            .emotes
            .contains_key(&("1".to_string(), "noname".to_string())));
        assert!(held
            .emotes
            .contains_key(&("2".to_string(), "z".to_string())));
    }

    #[test]
    fn a_batch_holds_at_most_500_emotes_and_200_kb() {
        let mut held = Pending::default();
        for i in 0..600 {
            held.emotes.insert(
                ("1".into(), format!("e{i:04}")),
                kekw(&format!("e{i:04}"), 1),
            );
        }
        let batch = seal_member(&mut held, "1", "x".into()).unwrap();
        assert_eq!(batch.emotes.len(), 500);
        assert_eq!(held.emotes.len(), 100);
        let mut big = Pending::default();
        for i in 0..400 {
            let name = "n".repeat(200);
            big.emotes.insert(
                ("1".into(), format!("e{i:04}")),
                EmoteUse {
                    name,
                    url: format!("https://x/{}", "u".repeat(1_900)),
                    ..kekw(&format!("e{i:04}"), 1)
                },
            );
        }
        let batch = seal_member(&mut big, "1", "x".into()).unwrap();
        assert!(batch.emotes.len() < 400 && !big.emotes.is_empty());
        assert!(body_of("1", &batch, 0).to_string().len() <= MAX_BODY_BYTES);
    }

    #[test]
    fn nothing_to_seal_is_none_and_a_row_the_server_would_refuse_is_dropped() {
        let mut held = Pending::default();
        assert!(seal_member(&mut held, "1", "x".into()).is_none());
        held.emotes.insert(
            ("1".into(), "c".into()),
            EmoteUse {
                id: "c\u{7}".into(),
                ..kekw("c", 1)
            },
        );
        assert!(seal_member(&mut held, "1", "x".into()).is_none());
        assert!(held.emotes.is_empty());
    }

    #[test]
    fn every_answer_row_has_its_outcome() {
        let day = DAY_S;
        assert_eq!(
            classify(&ok(200, r#"{"ok":true,"skipped":1}"#), 0),
            Outcome::Settle
        );
        assert_eq!(
            classify(&ok(200, r#"{"ok":true,"duplicate":true,"skipped":0}"#), 0),
            Outcome::Settle
        );
        assert_eq!(
            classify(&ok(200, r#"{"ok":false}"#), 0),
            Outcome::Keep("HTTP 200 ".into())
        );
        assert_eq!(
            classify(&ok(200, "not json"), 0),
            Outcome::Keep("HTTP 200 ".into())
        );
        assert_eq!(
            classify(&ok(422, r#"{"error":"expired"}"#), 13 * day),
            Outcome::Reseal
        );
        assert_eq!(
            classify(&ok(422, r#"{"error":"expired"}"#), 13 * day + 1),
            Outcome::Keep("HTTP 422 expired".into())
        );
        assert_eq!(
            classify(&ok(422, r#"{"error":"unknown_user"}"#), 0),
            Outcome::Keep("HTTP 422 unknown_user".into())
        );
        assert_eq!(
            classify(&ok(400, r#"{"error":"invalid","code":"22P02"}"#), 0),
            Outcome::Drop("22P02".into())
        );
        for (status, body) in [
            (400, r#"{"error":"invalid_body"}"#),
            (409, r#"{"error":"member_mismatch"}"#),
            (401, "{}"),
            (429, "{}"),
            (500, "{}"),
            (501, r#"{"error":"rpc_missing"}"#),
            (503, ""),
        ] {
            assert!(
                matches!(classify(&ok(status, body), 0), Outcome::Keep(_)),
                "{status}"
            );
        }
        assert_eq!(
            classify(&Err("network: connect: refused".into()), 0),
            Outcome::Keep("network: connect: refused".into())
        );
    }

    #[test]
    fn what_never_left_the_process_does_not_age_a_batch() {
        assert!(never_left(&Err("no_token: expiring".into())));
        assert!(never_left(&Err("no_token_for_account:5: gone".into())));
        assert!(never_left(&Err("path_not_allowed: /x".into())));
        assert!(!never_left(&Err("network: landed: timed out".into())));
        assert!(!never_left(&ok(503, "")));
    }

    #[tokio::test]
    async fn a_settle_sends_once_and_pokes_the_accolades() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        add_emote(&b, "1", kekw("a", 2));
        b.rig.drive("1", true, 0).await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 1);
        assert_eq!(calls[0].body["member"], "1");
        assert_eq!(calls[0].body["batch"], "batch-1");
        assert_eq!(calls[0].body["age_s"], 0);
        assert_eq!(calls[0].body["stats"]["messages_sent"], 3);
        assert_eq!(calls[0].body["stats"]["streams_watched"], 0);
        assert_eq!(calls[0].body["emotes"][0]["count"], 2);
        assert!(b.rig.lock().slots.is_empty());
        assert_eq!(b.pokes.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn a_kept_batch_is_resent_under_its_own_id_and_new_counts_wait_behind_it() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        b.fake.push(ok(503, ""));
        b.rig.drive("1", true, 0).await;
        add(&b, "1", Stat::MessagesSent, 4);
        b.now.fetch_add(60, Ordering::SeqCst);
        b.fake.push(settled_answer());
        b.fake.push(settled_answer());
        b.rig.drive("1", true, 0).await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 3);
        assert_eq!(calls[0].body["batch"], "batch-1");
        assert_eq!(calls[1].body["batch"], "batch-1");
        assert_eq!(calls[1].body["stats"]["messages_sent"], 3);
        assert_eq!(calls[1].body["age_s"], 60);
        assert_eq!(calls[2].body["batch"], "batch-2");
        assert_eq!(calls[2].body["stats"]["messages_sent"], 4);
        assert_eq!(b.kicks.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn left_at_is_set_by_an_attempt_that_left_and_not_by_a_missing_token() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 1);
        b.fake
            .push(Err("no_token_for_account:1: No stored token".into()));
        b.rig.drive("1", true, 0).await;
        assert_eq!(
            b.rig.lock().slots["1"].batch.as_ref().unwrap().left_at,
            None
        );
        b.now.fetch_add(500, Ordering::SeqCst);
        b.fake.push(Err("network: connect: refused".into()));
        b.rig.drive("1", true, 0).await;
        assert_eq!(
            b.rig.lock().slots["1"].batch.as_ref().unwrap().left_at,
            Some(1_500)
        );
        b.now.fetch_add(100, Ordering::SeqCst);
        b.fake.push(settled_answer());
        b.rig.drive("1", true, 0).await;
        assert_eq!(b.fake.calls().last().unwrap().body["age_s"], 100);
    }

    #[tokio::test]
    async fn fourteen_days_without_an_answer_drops_the_batch_and_the_next_counts_start_clean() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 1);
        b.fake.push(ok(503, ""));
        b.rig.drive("1", true, 0).await;
        b.now.fetch_add(DROP_AFTER_S + 1, Ordering::SeqCst);
        add(&b, "1", Stat::MessagesSent, 7);
        b.rig.drive("1", true, 0).await;
        let last = b.fake.calls().last().cloned().unwrap();
        assert_eq!(last.body["batch"], "batch-2");
        assert_eq!(last.body["stats"]["messages_sent"], 7);
    }

    #[tokio::test]
    async fn an_expired_answer_under_13_days_puts_the_counts_back_for_a_new_id() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        add_emote(&b, "1", kekw("a", 2));
        b.fake.push(ok(503, ""));
        b.rig.drive("1", true, 0).await;
        b.now.fetch_add(11 * DAY_S, Ordering::SeqCst);
        b.fake.push(ok(422, r#"{"error":"expired"}"#));
        b.rig.drive("1", true, 0).await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 3);
        assert_eq!(calls[2].body["batch"], "batch-2");
        assert_eq!(calls[2].body["age_s"], 0);
        assert_eq!(calls[2].body["stats"]["messages_sent"], 3);
        assert_eq!(calls[2].body["emotes"][0]["count"], 2);
    }

    #[tokio::test]
    async fn a_refusal_for_values_drops_the_batch_and_the_loop_goes_on() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        b.fake
            .push(ok(400, r#"{"error":"invalid","code":"22023"}"#));
        b.rig.drive("1", true, 0).await;
        assert_eq!(b.fake.calls().len(), 1);
        assert!(b.rig.lock().slots.is_empty());
        assert!(b.rig.lock().amounts.is_empty());
    }

    #[tokio::test]
    async fn the_switch_picks_the_path_before_the_first_send_and_never_moves_a_sealed_batch() {
        let b = bench();
        add(&b, "3", Stat::MessagesSent, 1);
        b.rig.drive("3", true, 0).await;
        assert!(
            b.fake.calls().is_empty(),
            "off: nothing is sealed, today's path keeps it"
        );
        assert_eq!(b.rig.lock().amounts.len(), 1);
        add(&b, "1", Stat::MessagesSent, 2);
        b.fake.push(ok(503, ""));
        b.rig.drive("1", true, 0).await;
        b.on.lock().unwrap().remove("1");
        add(&b, "1", Stat::MessagesSent, 5);
        b.rig.drive("1", true, 0).await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 2);
        assert_eq!(
            calls[1].body["batch"], "batch-1",
            "the sealed batch retries the new endpoint"
        );
        assert_eq!(
            b.rig.lock().amounts[&("1".to_string(), Stat::MessagesSent)],
            5,
            "the new count waits for today's path"
        );
    }

    #[tokio::test]
    async fn a_second_flush_while_one_is_in_flight_sends_nothing() {
        let b = bench();
        let gate = Arc::new(Notify::new());
        *b.fake.hold.lock().unwrap() = Some(Arc::clone(&gate));
        add(&b, "1", Stat::MessagesSent, 3);
        let first = tokio::spawn({
            let rig = Arc::clone(&b.rig);
            async move { rig.drive("1", true, 0).await }
        });
        tokio::time::sleep(Duration::from_millis(30)).await;
        b.rig.drive("1", false, 0).await;
        assert_eq!(b.fake.calls().len(), 1);
        gate.notify_one();
        first.await.unwrap();
        assert_eq!(b.fake.calls().len(), 1);
    }

    #[tokio::test]
    async fn an_answer_for_a_replaced_batch_is_ignored() {
        let mut held = Pending::default();
        held.slots.insert(
            "1".into(),
            Slot {
                batch: Some(Batch {
                    id: "new".into(),
                    left_at: None,
                    stats: BTreeMap::new(),
                    emotes: vec![],
                }),
                send_no: 0,
                stuck: 0,
                keep_call: 0,
            },
        );
        let job = Job {
            number: 9,
            id: "old".into(),
            age_s: 0,
            started_at: 5,
            refresh: false,
            body: Value::Null,
        };
        let fin = apply_finish(&mut held, "1", &job, &settled_answer(), 0);
        assert!(!fin.go_on && !fin.settled);
        assert_eq!(held.slots["1"].batch.as_ref().unwrap().id, "new");
    }

    #[tokio::test]
    async fn a_401_is_retried_once_for_the_primary_under_the_same_id_and_kept_for_a_linked_account()
    {
        let b = bench();
        b.fake.primary.lock().unwrap().insert("1".into());
        *b.fake.fresh_token.lock().unwrap() = Some("tok-2".into());
        add(&b, "1", Stat::MessagesSent, 3);
        b.fake.push(ok(401, "{}"));
        b.rig.drive("1", true, 0).await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 2);
        assert_eq!(calls[0].body["batch"], calls[1].body["batch"]);
        assert_eq!(calls[1].bearer.as_deref(), Some("tok-2"));
        add(&b, "2", Stat::MessagesSent, 3);
        b.fake.push(ok(401, "{}"));
        b.rig.drive("2", true, 0).await;
        assert_eq!(
            b.fake.calls().iter().filter(|c| c.account == "2").count(),
            1
        );
        assert!(b.rig.lock().slots["2"].batch.is_some());
    }

    #[tokio::test]
    async fn a_door_or_exit_send_never_retries_a_401() {
        let b = bench();
        b.fake.primary.lock().unwrap().insert("1".into());
        *b.fake.fresh_token.lock().unwrap() = Some("tok-2".into());
        add(&b, "1", Stat::MessagesSent, 3);
        b.fake.push(ok(401, "{}"));
        b.rig.drive("1", false, 3).await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 1);
        assert!(!calls[0].refresh);
        assert_eq!(b.rig.lock().slots["1"].keep_call, 3);
    }

    #[tokio::test]
    async fn follow_on_sends_after_a_door_or_exit_call_never_refresh() {
        let b = bench();
        let gate = Arc::new(Notify::new());
        *b.fake.hold.lock().unwrap() = Some(Arc::clone(&gate));
        add(&b, "1", Stat::MessagesSent, 3);
        let timer = tokio::spawn({
            let rig = Arc::clone(&b.rig);
            async move { rig.drive("1", true, 0).await }
        });
        tokio::time::sleep(Duration::from_millis(30)).await;
        add(&b, "1", Stat::MessagesSent, 4);
        b.rig.next_call();
        *b.fake.hold.lock().unwrap() = None;
        gate.notify_one();
        timer.await.unwrap();
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 2);
        assert!(
            calls[0].refresh,
            "the send begun before the call may refresh"
        );
        assert!(
            !calls[1].refresh,
            "the follow-on begun after the call never does"
        );
        assert_eq!(calls[1].body["stats"]["messages_sent"], 4);
    }

    #[tokio::test]
    async fn flush_members_with_nothing_to_send_returns_at_once_and_starts_nothing() {
        let b = bench();
        add(&b, "3", Stat::MessagesSent, 1);
        let started = std::time::Instant::now();
        b.rig
            .flush_members(&["1".to_string(), "3".to_string()], Duration::from_secs(5))
            .await;
        assert!(started.elapsed() < Duration::from_millis(200));
        assert!(b.fake.calls().is_empty());
    }

    #[tokio::test]
    async fn flush_members_with_only_a_refused_row_returns_at_once() {
        let b = bench();
        add_emote(
            &b,
            "1",
            EmoteUse {
                provider: "youtube".into(),
                ..kekw("bad", 1)
            },
        );
        let started = std::time::Instant::now();
        b.rig
            .flush_members(&["1".to_string()], Duration::from_secs(5))
            .await;
        assert!(started.elapsed() < Duration::from_millis(200));
        assert!(b.fake.calls().is_empty());
        assert!(b.rig.lock().emotes.is_empty());
    }

    #[tokio::test]
    async fn flush_members_sends_without_refresh_and_waits_for_the_answer() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        b.rig
            .flush_members(&["1".to_string()], Duration::from_secs(5))
            .await;
        let calls = b.fake.calls();
        assert_eq!(calls.len(), 1);
        assert!(!calls[0].refresh);
        assert!(b.rig.lock().slots.is_empty());
    }

    #[tokio::test]
    async fn flush_members_stops_waiting_at_the_bound_and_never_cancels_the_send() {
        let b = bench();
        let gate = Arc::new(Notify::new());
        *b.fake.hold.lock().unwrap() = Some(Arc::clone(&gate));
        add(&b, "1", Stat::MessagesSent, 3);
        let started = std::time::Instant::now();
        b.rig
            .flush_members(&["1".to_string()], Duration::from_millis(80))
            .await;
        assert!(
            started.elapsed() >= Duration::from_millis(70)
                && started.elapsed() < Duration::from_secs(2)
        );
        assert_ne!(b.rig.lock().slots["1"].send_no, 0, "still in flight");
        gate.notify_one();
        tokio::time::sleep(Duration::from_millis(60)).await;
        assert!(
            b.rig.lock().slots.is_empty(),
            "it settled after the door stopped waiting"
        );
    }

    #[tokio::test]
    async fn exit_waits_for_a_send_already_in_flight_and_the_counts_that_followed_it() {
        let b = bench();
        let gate = Arc::new(Notify::new());
        *b.fake.hold.lock().unwrap() = Some(Arc::clone(&gate));
        add(&b, "1", Stat::MessagesSent, 3);
        let timer = tokio::spawn({
            let rig = Arc::clone(&b.rig);
            async move { rig.drive("1", true, 0).await }
        });
        tokio::time::sleep(Duration::from_millis(30)).await;
        add(&b, "1", Stat::MessagesSent, 4);
        assert!(b.rig.exit_work(&accounts(&["1"])));
        let exit = tokio::spawn({
            let rig = Arc::clone(&b.rig);
            async move { rig.run_exit(&accounts(&["1"])).await }
        });
        tokio::time::sleep(Duration::from_millis(30)).await;
        assert!(!exit.is_finished());
        *b.fake.hold.lock().unwrap() = None;
        gate.notify_waiters();
        gate.notify_one();
        timer.await.unwrap();
        exit.await.unwrap();
        let sent: i64 = b
            .fake
            .calls()
            .iter()
            .map(|c| c.body["stats"]["messages_sent"].as_i64().unwrap())
            .sum();
        assert_eq!(sent, 7);
        assert!(b.rig.lock().slots.is_empty() && b.rig.lock().amounts.is_empty());
    }

    #[tokio::test]
    async fn exit_with_only_a_kept_batch_for_a_signed_out_member_returns_at_once() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        b.fake.push(ok(503, ""));
        b.rig.drive("1", true, 0).await;
        assert!(!b.rig.exit_work(&accounts(&[])));
        assert!(b.rig.exit_work(&accounts(&["1"])));
        b.fake.push(ok(503, ""));
        let started = std::time::Instant::now();
        b.rig.run_exit(&accounts(&["1"])).await;
        assert!(started.elapsed() < Duration::from_secs(1));
        assert!(b.rig.lock().slots["1"].batch.is_some());
    }

    #[test]
    fn the_timer_stops_only_when_there_is_nothing_it_may_send() {
        let b = bench();
        assert_eq!(b.rig.settle_timer(&accounts(&["1"]), 0), TimerStep::Stopped);
        add(&b, "1", Stat::MessagesSent, 1);
        b.rig.lock().running = true;
        assert_eq!(b.rig.settle_timer(&accounts(&["1"]), 0), TimerStep::Wait);
        assert_eq!(
            b.rig.settle_timer(&accounts(&[]), 0),
            TimerStep::Stopped,
            "new-path counts of a signed-out member wait for an account"
        );
        b.rig.lock().running = true;
        add(&b, "3", Stat::MessagesSent, 1);
        assert_eq!(
            b.rig.settle_timer(&accounts(&[]), 0),
            TimerStep::Wait,
            "today's path counts whether or not the member is an account"
        );
        assert_eq!(b.rig.settle_timer(&accounts(&[]), 7), TimerStep::Redo);
        b.rig.lock().amounts.clear();
        b.rig
            .lock()
            .retry_amounts
            .insert(("9".into(), Stat::MessagesSent), 1);
        assert_eq!(
            b.rig.settle_timer(&accounts(&[]), 0),
            TimerStep::Wait,
            "a put-back retry is work"
        );
    }

    #[test]
    fn saving_the_accounts_starts_a_stopped_timer_only_when_there_is_work_for_an_account() {
        let b = bench();
        assert!(!b.rig.accounts_saved(&accounts(&["1"])));
        add(&b, "1", Stat::MessagesSent, 1);
        assert!(!b.rig.accounts_saved(&accounts(&[])));
        assert!(b.rig.accounts_saved(&accounts(&["1"])));
        assert!(!b.rig.accounts_saved(&accounts(&["1"])), "already running");
        assert_eq!(b.rig.lock().epoch, 4);
    }

    #[tokio::test]
    async fn a_held_batch_of_a_signed_out_member_is_not_sent_by_the_timer() {
        let b = bench();
        add(&b, "1", Stat::MessagesSent, 3);
        b.fake.push(ok(503, ""));
        b.rig.drive("1", true, 0).await;
        b.rig.tick(&accounts(&["2"])).await;
        assert_eq!(b.fake.calls().len(), 1);
        b.rig.tick(&accounts(&["1"])).await;
        assert_eq!(b.fake.calls().len(), 2);
        assert!(b.rig.lock().slots.is_empty());
    }

    #[test]
    fn today_s_path_takes_the_retries_and_the_pending_counts_of_members_whose_switch_is_off() {
        let mut held = Pending::default();
        held.amounts.insert(("1".into(), Stat::MessagesSent), 5);
        held.amounts.insert(("3".into(), Stat::MessagesSent), 7);
        held.emotes.insert(("1".into(), "a".into()), kekw("a", 2));
        held.emotes.insert(("3".into(), "a".into()), kekw("a", 4));
        held.retry_amounts
            .insert(("1".into(), Stat::StreamsWatched), 2);
        held.retry_amounts
            .insert(("3".into(), Stat::MessagesSent), 1);
        held.retry_emotes
            .insert(("1".into(), "r".into()), kekw("r", 1));
        let on = |m: &str| m == "1";
        assert!(legacy_work(&held, &on));
        let (amounts, emotes) = take_legacy(&mut held, &on);
        assert_eq!(amounts.len(), 2);
        assert_eq!(
            amounts[&("3".to_string(), Stat::MessagesSent)],
            8,
            "pending and retry for one key are summed"
        );
        assert_eq!(
            amounts[&("1".to_string(), Stat::StreamsWatched)],
            2,
            "a retry stays on today's path even when the switch is on"
        );
        assert!(!amounts.contains_key(&("1".to_string(), Stat::MessagesSent)));
        assert_eq!(emotes.len(), 2);
        assert!(
            emotes.contains_key(&("3".to_string(), "a".to_string()))
                && emotes.contains_key(&("1".to_string(), "r".to_string()))
        );
        assert_eq!(
            held.amounts.len(),
            1,
            "the pending counts of a member with the switch on wait for their batch"
        );
        assert_eq!(held.emotes.len(), 1);
        assert!(held.retry_amounts.is_empty() && held.retry_emotes.is_empty());
        assert!(!legacy_work(&held, &on));
        assert!(legacy_work(&held, &|_: &str| false));
    }

    #[test]
    fn block_in_place_waits_on_a_worker_thread_and_on_a_plain_thread() {
        let rt = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .unwrap();
        let (tx, rx) = std::sync::mpsc::channel::<()>();
        let sender = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(50));
            let _ = tx.send(());
        });
        let got = rt.block_on(async {
            tokio::spawn(async move {
                tokio::task::block_in_place(|| rx.recv_timeout(Duration::from_secs(2)).is_ok())
            })
            .await
            .unwrap()
        });
        assert!(got);
        sender.join().unwrap();
        let (tx, rx) = std::sync::mpsc::channel::<()>();
        tx.send(()).unwrap();
        assert!(std::thread::spawn(move || tokio::task::block_in_place(|| rx
            .recv_timeout(Duration::from_secs(1))
            .is_ok()))
        .join()
        .unwrap());
    }

    #[test]
    fn info_lines_are_written_only_inside_the_gated_note() {
        let src = include_str!("member_batches.rs").replace("\r\n", "\n");
        let live = &src[..src.find("#[cfg(test)]\nmod tests {").unwrap()];
        assert_eq!(live.matches("info!(").count(), 1);
        let start = live.find("fn note(&self").unwrap();
        let body = &live[start..start + live[start..].find("\n    }\n").unwrap()];
        assert!(
            body.contains("if !(self.listed)(member)")
                && body.find("self.listed").unwrap() < body.find("info!(").unwrap()
        );
        assert!(!live.contains("debug!(\"[Stats] batch"));
    }

    #[test]
    fn the_rig_reads_the_contract_numbers() {
        let contract: Value = serde_json::from_str(include_str!(
            "../../tests/fixtures/member_counts.contract.json"
        ))
        .unwrap();
        for stat in ALL_STATS {
            assert_eq!(
                contract["stat_floors"][stat.column()].as_i64(),
                Some(stat.batch_cap()),
                "{}",
                stat.column()
            );
        }
        assert_eq!(
            contract["emote_count_floor"].as_i64(),
            Some(EMOTE_COUNT_CAP)
        );
        assert_eq!(
            contract["emote_entry_floor"].as_u64(),
            Some(MAX_ENTRIES as u64)
        );
        assert_eq!(
            contract["body_bytes_floor"].as_u64(),
            Some(MAX_BODY_BYTES as u64)
        );
        assert_eq!(
            contract["text_max_scalars"].as_u64(),
            Some(TEXT_MAX_SCALARS as u64)
        );
        assert_eq!(
            contract["url_max_scalars"].as_u64(),
            Some(URL_MAX_SCALARS as u64)
        );
        let providers: Vec<&str> = contract["providers"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_str().unwrap())
            .collect();
        assert_eq!(providers, ALL_PROVIDERS.to_vec());
    }

    #[test]
    fn the_site_copies_of_the_contract_files_are_byte_identical_when_the_site_is_checked_out() {
        let root = std::env::var("SN_APP_ROOT")
            .map(std::path::PathBuf::from)
            .unwrap_or_else(|_| {
                std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
                    .join("..")
                    .join("..")
                    .join("streamnook.app")
            });
        let utils = root.join("functions").join("utils");
        if !utils.is_dir() {
            println!(
                "note: {} is not there, so the site copies of the contract files were not compared",
                utils.display()
            );
            return;
        }
        let pairs: [(&str, &[u8]); 2] = [
            (
                "memberCounts.contract.json",
                include_bytes!("../../tests/fixtures/member_counts.contract.json"),
            ),
            (
                "memberCounts.cases.json",
                include_bytes!("../../tests/fixtures/member_counts.cases.json"),
            ),
        ];
        for (site_name, ours) in pairs {
            let theirs =
                std::fs::read(utils.join(site_name)).unwrap_or_else(|e| panic!("{site_name}: {e}"));
            assert!(theirs == ours, "{site_name} differs from the app copy");
        }
    }

    #[test]
    fn every_contract_answer_reads_as_its_listed_outcome() {
        let contract: Value = serde_json::from_str(include_str!(
            "../../tests/fixtures/member_counts.contract.json"
        ))
        .unwrap();
        let answers = contract["answers"].as_array().unwrap();
        assert!(answers.len() >= 13);
        for answer in answers {
            let status = answer["status"].as_u64().unwrap() as u16;
            let got = match classify(&ok(status, &answer["body"].to_string()), 0) {
                Outcome::Settle => "settle",
                Outcome::Reseal => "reseal",
                Outcome::Drop(_) => "drop",
                Outcome::Keep(_) => "keep",
            };
            assert_eq!(
                got,
                answer["outcome"].as_str().unwrap(),
                "{status} {}",
                answer["body"]
            );
        }
    }

    fn expand(v: &Value) -> String {
        match v {
            Value::String(s) => s.clone(),
            Value::Object(o) => {
                let prefix = o.get("prefix").and_then(Value::as_str).unwrap_or("");
                let unit = o["repeat"].as_str().unwrap();
                format!(
                    "{prefix}{}",
                    unit.repeat(o["times"].as_u64().unwrap() as usize)
                )
            }
            other => panic!("not text: {other}"),
        }
    }

    #[test]
    fn the_shared_case_rows_are_refused_or_kept_as_listed() {
        let cases: Vec<Value> = serde_json::from_str(include_str!(
            "../../tests/fixtures/member_counts.cases.json"
        ))
        .unwrap();
        assert!(cases.len() >= 25);
        for case in cases {
            let row = &case["row"];
            let u = EmoteUse {
                id: expand(&row["id"]),
                name: expand(&row["name"]),
                provider: row["provider"].as_str().unwrap().to_string(),
                url: expand(&row["url"]),
                count: row["count"].as_i64().unwrap(),
            };
            let cleaned = clean_emote(&u);
            assert_eq!(
                cleaned.is_some(),
                case["valid"].as_bool().unwrap(),
                "{}",
                case["name"]
            );
            if let Some(cleaned) = cleaned {
                assert_eq!(
                    !cleaned.url.is_empty(),
                    case["url_kept"].as_bool().unwrap(),
                    "{}",
                    case["name"]
                );
            }
        }
    }
}
