//! Persistent auto-advancing Stream Queue shared across Desktop, Android, and iPhone.
//!
//! Stores ordered channels in `Settings.stream_queue`, performs lazy per-provider live
//! checks, enforces playable-provider and mobile-watchability rules, and performs
//! atomic TOCTOU-safe pops when a solo stream or MultiNook tile ends or switches category.

use std::collections::{HashMap, HashSet};

use once_cell::sync::Lazy;
use serde::Serialize;
use tauri::Emitter;

use crate::models::provider_stream::ProviderStream;
use crate::models::settings::{
    sanitize_queued_stream, AppState, QueuedStream, Settings, StreamQueueSettings, MAX_QUEUE_ITEMS,
};
use crate::models::stream::TwitchStream;
use crate::rt::AppHandle;
use crate::services::i18n::{t, t_args};
use crate::services::providers::key::{make_key, parse_key, stream_key};
use crate::services::twitch_service::TwitchService;
use crate::services::unified_discover::DiscoverRow;
use sn_i18n::FluentValue;

pub const STREAM_QUEUE_CHANGED: &str = "stream-queue://changed";

const PROVIDER_SWEEP_CHUNK: usize = 25;

static QUEUE_POP_LOCK: Lazy<tokio::sync::Mutex<()>> = Lazy::new(|| tokio::sync::Mutex::new(()));

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct QueuedStreamStatus {
    pub key: String,
    pub provider: String,
    pub login: String,
    pub is_live: bool,
    pub title: Option<String>,
    pub game_name: Option<String>,
    pub viewer_count: Option<u32>,
    pub profile_image_url: Option<String>,
    pub user_name: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum PopQueueOutcome {
    Loaded {
        stream: DiscoverRow,
        skipped_offline: usize,
    },
    AllOffline {
        count: usize,
    },
    Empty,
    Cancelled,
}

pub fn normalize_raw_key(raw: &str) -> String {
    let trimmed = raw.trim();
    let parsed = if let Some((p, ch)) = trimmed.split_once(':') {
        let lower_p = p.to_ascii_lowercase();
        parse_key(&format!("{lower_p}:{ch}"))
    } else {
        parse_key(trimmed)
    };
    stream_key(&parsed.provider, &parsed.channel)
}

pub fn item_key(item: &QueuedStream) -> String {
    stream_key(&item.provider, &item.login)
}

pub fn canonical_item_matches(item: &QueuedStream, target_norm_key: &str) -> bool {
    if item_key(item).eq_ignore_ascii_case(target_norm_key) {
        return true;
    }
    if item.provider == "youtube" {
        if let Some(uid) = item.user_id.as_deref() {
            if stream_key("youtube", uid).eq_ignore_ascii_case(target_norm_key) {
                return true;
            }
        }
    }
    false
}

fn item_matches_parts(
    item: &QueuedStream,
    provider: &str,
    login: &str,
    user_id: Option<&str>,
) -> bool {
    let norm_provider = provider.trim().to_ascii_lowercase();
    let p = if norm_provider.is_empty() {
        "twitch"
    } else {
        norm_provider.as_str()
    };
    let target = stream_key(p, login);
    if canonical_item_matches(item, &target) {
        return true;
    }
    if p == "youtube" {
        if let Some(uid) = user_id.map(str::trim).filter(|s| !s.is_empty()) {
            let alt = stream_key("youtube", uid);
            if canonical_item_matches(item, &alt) {
                return true;
            }
        }
    }
    false
}

fn normalize_exclude_keys(exclude_keys: &[String]) -> HashSet<String> {
    exclude_keys
        .iter()
        .map(|raw| normalize_raw_key(raw).to_ascii_lowercase())
        .filter(|k| !k.is_empty())
        .collect()
}

fn item_is_excluded(item: &QueuedStream, excluded: &HashSet<String>) -> bool {
    if excluded.contains(&item_key(item).to_ascii_lowercase()) {
        return true;
    }
    if item.provider == "youtube" {
        if let Some(uid) = item.user_id.as_deref() {
            if excluded.contains(&stream_key("youtube", uid).to_ascii_lowercase()) {
                return true;
            }
        }
    }
    false
}

pub fn filter_candidates<'a>(
    items: &'a [QueuedStream],
    exclude_keys: &[String],
    can_watch_fn: impl Fn(&str) -> bool,
) -> Vec<&'a QueuedStream> {
    let excluded = normalize_exclude_keys(exclude_keys);
    items
        .iter()
        .filter(|item| can_watch_fn(&item.provider) && !item_is_excluded(item, &excluded))
        .collect()
}

pub fn filter_live_provider_rows(rows: Vec<ProviderStream>) -> HashMap<String, ProviderStream> {
    let mut map = HashMap::new();
    for row in rows.into_iter().filter(|row| row.is_live) {
        let primary = stream_key(&row.provider, &row.user_login).to_ascii_lowercase();
        if row.provider == "youtube" && !row.user_id.is_empty() {
            let alt = stream_key("youtube", &row.user_id).to_ascii_lowercase();
            map.entry(alt).or_insert_with(|| row.clone());
        }
        map.insert(primary, row);
    }
    map
}

fn lookup_provider_live(
    map: &HashMap<String, ProviderStream>,
    item: &QueuedStream,
) -> Option<ProviderStream> {
    let primary = item_key(item).to_ascii_lowercase();
    if let Some(row) = map.get(&primary) {
        return Some(row.clone());
    }
    if item.provider == "youtube" {
        if let Some(uid) = item.user_id.as_deref() {
            let alt = stream_key("youtube", uid).to_ascii_lowercase();
            if let Some(row) = map.get(&alt) {
                return Some(row.clone());
            }
        }
    }
    None
}

fn fallback_row(item: &QueuedStream) -> DiscoverRow {
    let display = item.user_name.clone().unwrap_or_else(|| item.login.clone());
    if item.provider == "twitch" {
        DiscoverRow::Twitch(TwitchStream {
            id: String::new(),
            user_id: item.user_id.clone().unwrap_or_default(),
            user_name: display,
            user_login: item.login.clone(),
            title: String::new(),
            viewer_count: 0,
            game_id: String::new(),
            game_name: String::new(),
            thumbnail_url: String::new(),
            started_at: String::new(),
            broadcaster_type: None,
            profile_image_url: item.profile_image_url.clone(),
            is_live: Some(false),
            tags: None,
            language: None,
            drops_earnable: false,
        })
    } else {
        DiscoverRow::Provider(ProviderStream {
            provider: item.provider.clone(),
            key: make_key(&item.provider, &item.login),
            id: String::new(),
            user_id: item.user_id.clone().unwrap_or_default(),
            user_login: item.login.clone(),
            user_name: display,
            title: String::new(),
            viewer_count: 0,
            game_id: String::new(),
            game_name: String::new(),
            category_thumbnail: None,
            thumbnail_url: String::new(),
            started_at: String::new(),
            profile_image_url: item.profile_image_url.clone(),
            is_live: false,
            watch_url: crate::services::providers::watch_urls::watch_url(
                &item.provider,
                &item.login,
            ),
            tags: None,
        })
    }
}

async fn fetch_twitch_live_map(logins: &[String]) -> HashMap<String, TwitchStream> {
    if logins.is_empty() {
        return HashMap::new();
    }
    let rows = if TwitchService::get_token().await.is_ok() {
        TwitchService::check_streams_online(logins)
            .await
            .unwrap_or_default()
    } else {
        let mut live = Vec::new();
        for chunk in logins.chunks(100) {
            if let Ok(part) = TwitchService::get_live_public(&[], chunk).await {
                live.extend(part);
            }
        }
        live
    };
    let mut map = HashMap::new();
    for row in rows {
        map.insert(row.user_login.to_ascii_lowercase(), row);
    }
    map
}

async fn fetch_provider_live_map(
    provider: &str,
    logins: &[String],
) -> HashMap<String, ProviderStream> {
    if logins.is_empty() {
        return HashMap::new();
    }
    let chunk_size = match provider {
        "youtube" | "tiktok" => PROVIDER_SWEEP_CHUNK,
        _ => 100,
    };
    let mut all = Vec::new();
    for chunk in logins.chunks(chunk_size) {
        if let Ok(rows) = crate::commands::provider_browse::provider_live_check(
            provider.to_string(),
            chunk.to_vec(),
        )
        .await
        {
            all.extend(rows);
        }
    }
    filter_live_provider_rows(all)
}

pub fn add_item_in(
    queue: &mut StreamQueueSettings,
    item: QueuedStream,
    prepend: bool,
) -> Result<bool, String> {
    let Some(mut clean) = sanitize_queued_stream(item) else {
        return Err(t("rs-stream-queue-invalid-channel"));
    };
    if clean.added_at_ms == 0 {
        clean.added_at_ms = chrono::Utc::now().timestamp_millis().max(0) as u64;
    }
    let existing_pos = queue.items.iter().position(|it| {
        item_matches_parts(it, &clean.provider, &clean.login, clean.user_id.as_deref())
    });
    if let Some(pos) = existing_pos {
        let mut existing = queue.items.remove(pos);
        if existing.user_id.is_none() {
            existing.user_id = clean.user_id;
        }
        if clean.user_name.is_some() {
            existing.user_name = clean.user_name;
        }
        if clean.profile_image_url.is_some() {
            existing.profile_image_url = clean.profile_image_url;
        }
        if prepend {
            queue.items.insert(0, existing);
        } else {
            queue.items.insert(pos, existing);
        }
        return Ok(true);
    }
    if prepend {
        queue.items.insert(0, clean);
        if queue.items.len() > MAX_QUEUE_ITEMS {
            queue.items.truncate(MAX_QUEUE_ITEMS);
        }
        return Ok(true);
    }
    if queue.items.len() >= MAX_QUEUE_ITEMS {
        return Err(t_args(
            "rs-stream-queue-full",
            &[("max", FluentValue::from(MAX_QUEUE_ITEMS as i64))],
        ));
    }
    queue.items.push(clean);
    Ok(true)
}

pub fn remove_item_in(
    queue: &mut StreamQueueSettings,
    provider: &str,
    login: &str,
    user_id: Option<&str>,
) -> bool {
    let before = queue.items.len();
    queue
        .items
        .retain(|it| !item_matches_parts(it, provider, login, user_id));
    queue.items.len() != before
}

pub fn reorder_items_in(queue: &mut StreamQueueSettings, ordered_keys: &[String]) -> bool {
    let prev = queue.items.clone();
    let mut remaining = std::mem::take(&mut queue.items);
    let mut reordered = Vec::with_capacity(remaining.len());
    for raw in ordered_keys {
        let norm = normalize_raw_key(raw);
        if let Some(pos) = remaining
            .iter()
            .position(|it| canonical_item_matches(it, &norm))
        {
            reordered.push(remaining.remove(pos));
        }
    }
    reordered.extend(remaining);
    queue.items = reordered;
    queue.items != prev
}

fn emit_changed(app: &AppHandle, queue: &StreamQueueSettings) {
    let _ = app.emit(STREAM_QUEUE_CHANGED, queue);
}

pub fn get_queue(state: &AppState) -> Result<StreamQueueSettings, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    Ok(settings.stream_queue.clone())
}

pub fn add_item(
    app: &AppHandle,
    state: &AppState,
    item: QueuedStream,
    prepend: bool,
) -> Result<StreamQueueSettings, String> {
    let mut updated = None;
    let changed =
        crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
            let did_change = add_item_in(&mut copy.stream_queue, item, prepend)?;
            updated = Some(copy.stream_queue.clone());
            Ok(did_change)
        })?;
    let queue = match updated {
        Some(q) => q,
        None => get_queue(state)?,
    };
    if changed {
        emit_changed(app, &queue);
    }
    Ok(queue)
}

pub fn remove_item(
    app: &AppHandle,
    state: &AppState,
    provider: &str,
    login: &str,
    user_id: Option<&str>,
) -> Result<StreamQueueSettings, String> {
    let mut updated = None;
    let changed =
        crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
            let did_change = remove_item_in(&mut copy.stream_queue, provider, login, user_id);
            updated = Some(copy.stream_queue.clone());
            Ok(did_change)
        })?;
    let queue = match updated {
        Some(q) => q,
        None => get_queue(state)?,
    };
    if changed {
        emit_changed(app, &queue);
    }
    Ok(queue)
}

pub fn reorder_items(
    app: &AppHandle,
    state: &AppState,
    ordered_keys: &[String],
) -> Result<StreamQueueSettings, String> {
    let mut updated = None;
    let changed =
        crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
            let did_change = reorder_items_in(&mut copy.stream_queue, ordered_keys);
            updated = Some(copy.stream_queue.clone());
            Ok(did_change)
        })?;
    let queue = match updated {
        Some(q) => q,
        None => get_queue(state)?,
    };
    if changed {
        emit_changed(app, &queue);
    }
    Ok(queue)
}

pub fn clear_items(app: &AppHandle, state: &AppState) -> Result<StreamQueueSettings, String> {
    let mut updated = None;
    let changed =
        crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
            if copy.stream_queue.items.is_empty() {
                updated = Some(copy.stream_queue.clone());
                return Ok(false);
            }
            copy.stream_queue.items.clear();
            updated = Some(copy.stream_queue.clone());
            Ok(true)
        })?;
    let queue = match updated {
        Some(q) => q,
        None => get_queue(state)?,
    };
    if changed {
        emit_changed(app, &queue);
    }
    Ok(queue)
}

pub fn set_options(
    app: &AppHandle,
    state: &AppState,
    advance_on_offline: Option<bool>,
    advance_on_category_change: Option<bool>,
    skip_offline: Option<bool>,
) -> Result<StreamQueueSettings, String> {
    let mut updated = None;
    let changed =
        crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
            let prev = copy.stream_queue.clone();
            if let Some(v) = advance_on_offline {
                copy.stream_queue.advance_on_offline = v;
            }
            if let Some(v) = advance_on_category_change {
                copy.stream_queue.advance_on_category_change = v;
            }
            if let Some(v) = skip_offline {
                copy.stream_queue.skip_offline = v;
            }
            let did_change = copy.stream_queue != prev;
            updated = Some(copy.stream_queue.clone());
            Ok(did_change)
        })?;
    let queue = match updated {
        Some(q) => q,
        None => get_queue(state)?,
    };
    if changed {
        emit_changed(app, &queue);
    }
    Ok(queue)
}

pub fn consume_if_queued(
    app: &AppHandle,
    state: &AppState,
    provider: &str,
    login: &str,
    user_id: Option<&str>,
) {
    let has_match = state
        .settings
        .lock()
        .map(|s| {
            s.stream_queue
                .items
                .iter()
                .any(|it| item_matches_parts(it, provider, login, user_id))
        })
        .unwrap_or(false);
    if !has_match {
        return;
    }
    let _ = remove_item(app, state, provider, login, user_id);
}

pub async fn queue_status(state: &AppState) -> Result<Vec<QueuedStreamStatus>, String> {
    let items = {
        let settings = state.settings.lock().map_err(|e| e.to_string())?;
        settings.stream_queue.items.clone()
    };
    if items.is_empty() {
        return Ok(Vec::new());
    }
    let mut twitch_logins = Vec::new();
    let mut kick_logins = Vec::new();
    let mut youtube_logins = Vec::new();
    let mut tiktok_logins = Vec::new();
    for item in &items {
        if !crate::services::account_roster::can_watch(&item.provider) {
            continue;
        }
        match item.provider.as_str() {
            "twitch" => twitch_logins.push(item.login.clone()),
            "kick" => kick_logins.push(item.login.clone()),
            "youtube" => youtube_logins.push(item.login.clone()),
            "tiktok" => tiktok_logins.push(item.login.clone()),
            _ => {}
        }
    }
    let (twitch_map, kick_map, youtube_map, tiktok_map) = tokio::join!(
        fetch_twitch_live_map(&twitch_logins),
        fetch_provider_live_map("kick", &kick_logins),
        fetch_provider_live_map("youtube", &youtube_logins),
        fetch_provider_live_map("tiktok", &tiktok_logins),
    );
    let statuses = items
        .iter()
        .map(|item| {
            let key = item_key(item);
            match item.provider.as_str() {
                "twitch" => {
                    if let Some(s) = twitch_map.get(&item.login.to_ascii_lowercase()) {
                        QueuedStreamStatus {
                            key,
                            provider: item.provider.clone(),
                            login: item.login.clone(),
                            is_live: true,
                            title: Some(s.title.clone()).filter(|v| !v.is_empty()),
                            game_name: Some(s.game_name.clone()).filter(|v| !v.is_empty()),
                            viewer_count: Some(s.viewer_count),
                            profile_image_url: s
                                .profile_image_url
                                .clone()
                                .or_else(|| item.profile_image_url.clone()),
                            user_name: Some(s.user_name.clone())
                                .filter(|v| !v.is_empty())
                                .or_else(|| item.user_name.clone()),
                        }
                    } else {
                        QueuedStreamStatus {
                            key,
                            provider: item.provider.clone(),
                            login: item.login.clone(),
                            is_live: false,
                            title: None,
                            game_name: None,
                            viewer_count: None,
                            profile_image_url: item.profile_image_url.clone(),
                            user_name: item.user_name.clone(),
                        }
                    }
                }
                provider => {
                    let map = match provider {
                        "kick" => &kick_map,
                        "youtube" => &youtube_map,
                        "tiktok" => &tiktok_map,
                        _ => &kick_map,
                    };
                    if let Some(r) = lookup_provider_live(map, item) {
                        QueuedStreamStatus {
                            key,
                            provider: item.provider.clone(),
                            login: item.login.clone(),
                            is_live: true,
                            title: Some(r.title.clone()).filter(|v| !v.is_empty()),
                            game_name: Some(r.game_name.clone()).filter(|v| !v.is_empty()),
                            viewer_count: Some(r.viewer_count),
                            profile_image_url: r
                                .profile_image_url
                                .clone()
                                .or_else(|| item.profile_image_url.clone()),
                            user_name: Some(r.user_name.clone())
                                .filter(|v| !v.is_empty())
                                .or_else(|| item.user_name.clone()),
                        }
                    } else {
                        QueuedStreamStatus {
                            key,
                            provider: item.provider.clone(),
                            login: item.login.clone(),
                            is_live: false,
                            title: None,
                            game_name: None,
                            viewer_count: None,
                            profile_image_url: item.profile_image_url.clone(),
                            user_name: item.user_name.clone(),
                        }
                    }
                }
            }
        })
        .collect();
    Ok(statuses)
}

pub async fn pop_next_target<F>(
    app: &AppHandle,
    state: &AppState,
    exclude_keys: &[String],
    force_key: Option<&str>,
    should_commit: F,
) -> PopQueueOutcome
where
    F: FnOnce(&Settings) -> bool,
{
    let _guard = QUEUE_POP_LOCK.lock().await;
    let (items, skip_offline) = match state.settings.lock() {
        Ok(s) => (s.stream_queue.items.clone(), s.stream_queue.skip_offline),
        Err(_) => return PopQueueOutcome::Cancelled,
    };
    if items.is_empty() {
        return PopQueueOutcome::Empty;
    }

    if let Some(raw_force) = force_key {
        let norm_force = normalize_raw_key(raw_force);
        let Some(item) = items
            .iter()
            .find(|it| canonical_item_matches(it, &norm_force))
            .cloned()
        else {
            return PopQueueOutcome::Empty;
        };
        if !crate::services::account_roster::can_watch(&item.provider) {
            return PopQueueOutcome::Empty;
        }
        let stream = if item.provider == "twitch" {
            let map = fetch_twitch_live_map(&[item.login.clone()]).await;
            if let Some(mut s) = map.get(&item.login.to_ascii_lowercase()).cloned() {
                if s.profile_image_url.is_none() {
                    s.profile_image_url = item.profile_image_url.clone();
                }
                DiscoverRow::Twitch(s)
            } else {
                fallback_row(&item)
            }
        } else {
            let map = fetch_provider_live_map(&item.provider, &[item.login.clone()]).await;
            if let Some(mut r) = lookup_provider_live(&map, &item) {
                if r.profile_image_url.is_none() {
                    r.profile_image_url = item.profile_image_url.clone();
                }
                DiscoverRow::Provider(r)
            } else {
                fallback_row(&item)
            }
        };
        let winning_key = item_key(&item);
        let mut committed = false;
        let mut updated_queue = None;
        let _ = crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
            if !should_commit(copy) {
                return Ok(false);
            }
            let Some(pos) = copy
                .stream_queue
                .items
                .iter()
                .position(|it| canonical_item_matches(it, &winning_key))
            else {
                return Ok(false);
            };
            copy.stream_queue.items.remove(pos);
            committed = true;
            updated_queue = Some(copy.stream_queue.clone());
            Ok(true)
        });
        if !committed {
            return PopQueueOutcome::Cancelled;
        }
        if let Some(queue) = updated_queue {
            emit_changed(app, &queue);
        }
        return PopQueueOutcome::Loaded {
            stream,
            skipped_offline: 0,
        };
    }

    let candidates = filter_candidates(
        &items,
        exclude_keys,
        crate::services::account_roster::can_watch,
    );
    if candidates.is_empty() {
        return PopQueueOutcome::Empty;
    }

    let mut twitch_live: Option<HashMap<String, TwitchStream>> = None;
    let mut provider_live: HashMap<String, HashMap<String, ProviderStream>> = HashMap::new();
    let mut skipped_offline: usize = 0;
    let mut chosen: Option<(QueuedStream, DiscoverRow)> = None;

    for item in &candidates {
        if item.provider == "twitch" {
            let map = match twitch_live.as_ref() {
                Some(existing) => existing,
                None => {
                    let logins: Vec<String> = candidates
                        .iter()
                        .filter(|c| c.provider == "twitch")
                        .map(|c| c.login.clone())
                        .collect();
                    let fetched = fetch_twitch_live_map(&logins).await;
                    twitch_live.insert(fetched)
                }
            };
            if let Some(mut s) = map.get(&item.login.to_ascii_lowercase()).cloned() {
                if s.profile_image_url.is_none() {
                    s.profile_image_url = item.profile_image_url.clone();
                }
                chosen = Some(((*item).clone(), DiscoverRow::Twitch(s)));
                break;
            }
            if !skip_offline {
                chosen = Some(((*item).clone(), fallback_row(item)));
                break;
            }
            skipped_offline += 1;
        } else {
            if !provider_live.contains_key(&item.provider) {
                let logins: Vec<String> = candidates
                    .iter()
                    .filter(|c| c.provider == item.provider)
                    .map(|c| c.login.clone())
                    .collect();
                let fetched = fetch_provider_live_map(&item.provider, &logins).await;
                provider_live.insert(item.provider.clone(), fetched);
            }
            let live_hit = provider_live
                .get(&item.provider)
                .and_then(|map| lookup_provider_live(map, item));
            if let Some(mut r) = live_hit {
                if r.profile_image_url.is_none() {
                    r.profile_image_url = item.profile_image_url.clone();
                }
                chosen = Some(((*item).clone(), DiscoverRow::Provider(r)));
                break;
            }
            if !skip_offline {
                chosen = Some(((*item).clone(), fallback_row(item)));
                break;
            }
            skipped_offline += 1;
        }
    }

    let Some((winning_item, stream)) = chosen else {
        return PopQueueOutcome::AllOffline {
            count: skipped_offline,
        };
    };

    let winning_key = item_key(&winning_item);
    let mut committed = false;
    let mut updated_queue = None;
    let _ = crate::commands::settings::commit_settings(app, state, &["stream_queue"], |copy| {
        if !should_commit(copy) {
            return Ok(false);
        }
        let Some(pos) = copy
            .stream_queue
            .items
            .iter()
            .position(|it| canonical_item_matches(it, &winning_key))
        else {
            return Ok(false);
        };
        copy.stream_queue.items.remove(pos);
        committed = true;
        updated_queue = Some(copy.stream_queue.clone());
        Ok(true)
    });
    if !committed {
        return PopQueueOutcome::Cancelled;
    }
    if let Some(queue) = updated_queue {
        emit_changed(app, &queue);
    }
    PopQueueOutcome::Loaded {
        stream,
        skipped_offline,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn queued(provider: &str, login: &str, user_id: Option<&str>) -> QueuedStream {
        QueuedStream {
            provider: provider.to_string(),
            login: login.to_string(),
            user_id: user_id.map(str::to_string),
            user_name: None,
            profile_image_url: None,
            added_at_ms: 1,
        }
    }

    fn provider_row(provider: &str, login: &str, user_id: &str, is_live: bool) -> ProviderStream {
        ProviderStream {
            provider: provider.to_string(),
            key: make_key(provider, login),
            id: String::new(),
            user_id: user_id.to_string(),
            user_login: login.to_string(),
            user_name: login.to_string(),
            title: "Live".to_string(),
            viewer_count: 120,
            game_id: String::new(),
            game_name: "Just Chatting".to_string(),
            category_thumbnail: None,
            thumbnail_url: String::new(),
            started_at: String::new(),
            profile_image_url: None,
            is_live,
            watch_url: format!("https://example.com/{login}"),
            tags: None,
        }
    }

    #[test]
    fn normalize_raw_key_handles_mixed_case_prefixes_and_bare_twitch() {
        assert_eq!(normalize_raw_key("Twitch:Shroud"), "shroud");
        assert_eq!(normalize_raw_key("twitch:Shroud"), "shroud");
        assert_eq!(normalize_raw_key("shroud"), "shroud");
        assert_eq!(normalize_raw_key("Kick:xQc"), "kick:xqc");
        assert_eq!(normalize_raw_key("YouTube:UCabc123"), "youtube:UCabc123");
    }

    #[test]
    fn filter_candidates_matches_normalized_exclude_keys_and_watchability() {
        let items = vec![
            queued("twitch", "shroud", None),
            queued("kick", "xqc", None),
            queued("youtube", "UCabc123", Some("UCabc123")),
            queued("twitch", "tarik", None),
        ];
        let excluded = vec!["Twitch:Shroud".to_string(), "Kick:XQC".to_string()];
        let desktop = filter_candidates(&items, &excluded, |_| true);
        let desktop_keys: Vec<String> = desktop.into_iter().map(item_key).collect();
        assert_eq!(desktop_keys, vec!["youtube:UCabc123", "tarik"]);

        let mobile = filter_candidates(&items, &excluded, |p| p == "twitch" || p == "kick");
        let mobile_keys: Vec<String> = mobile.into_iter().map(item_key).collect();
        assert_eq!(mobile_keys, vec!["tarik"]);
    }

    #[test]
    fn filter_live_provider_rows_drops_offline_kick_and_tiktok_rows() {
        let rows = vec![
            provider_row("kick", "offline_chan", "1", false),
            provider_row("kick", "live_chan", "2", true),
            provider_row("tiktok", "offline_tt", "3", false),
            provider_row("youtube", "vid12345678", "UCchan1", true),
        ];
        let live = filter_live_provider_rows(rows);
        assert!(!live.contains_key("kick:offline_chan"));
        assert!(!live.contains_key("tiktok:offline_tt"));
        assert!(live.contains_key("kick:live_chan"));
        assert!(live.contains_key("youtube:ucchan1"));
    }

    #[test]
    fn stream_queue_settings_deserializes_bool_defaults_and_rejects_unplayable_providers() {
        let parsed: StreamQueueSettings = serde_json::from_value(serde_json::json!({
            "items": [
                { "provider": "Twitch", "login": "Shroud" },
                { "provider": "twitch", "login": "shroud" },
                { "provider": "rumble", "login": "blocked" },
                { "provider": "x", "login": "blocked2" },
                { "provider": "youtube", "login": "vid12345678", "userId": "UCdurable123" },
                { "provider": "youtube", "login": "UCdurable123" },
                { "provider": "tiktok", "login": "@creator" }
            ]
        }))
        .expect("deserializes partial stream_queue");
        assert!(parsed.advance_on_offline);
        assert!(!parsed.advance_on_category_change);
        assert!(parsed.skip_offline);
        assert_eq!(parsed.items.len(), 3);
        assert_eq!(parsed.items[0].login, "shroud");
        assert_eq!(parsed.items[1].login, "UCdurable123");
        assert_eq!(parsed.items[2].provider, "tiktok");
    }

    #[test]
    fn add_remove_and_reorder_respect_dedupe_prepend_and_cap() {
        let mut q = StreamQueueSettings::default();
        assert!(add_item_in(&mut q, queued("rumble", "nope", None), false).is_err());
        assert!(add_item_in(&mut q, queued("twitch", "a", None), false).unwrap());
        assert!(add_item_in(&mut q, queued("kick", "b", None), false).unwrap());
        assert!(add_item_in(&mut q, queued("twitch", "a", None), true).unwrap());
        assert_eq!(q.items.len(), 2);
        assert_eq!(q.items[0].login, "a");

        assert!(reorder_items_in(
            &mut q,
            &["Kick:B".to_string(), "Twitch:A".to_string()]
        ));
        assert_eq!(q.items[0].login, "b");
        assert_eq!(q.items[1].login, "a");

        assert!(remove_item_in(&mut q, "kick", "B", None));
        assert_eq!(q.items.len(), 1);
        assert_eq!(q.items[0].login, "a");

        for i in 0..(MAX_QUEUE_ITEMS - 1) {
            assert!(add_item_in(&mut q, queued("twitch", &format!("ch{i}"), None), false).unwrap());
        }
        assert_eq!(q.items.len(), MAX_QUEUE_ITEMS);
        assert!(add_item_in(&mut q, queued("twitch", "overflow", None), false).is_err());
        assert!(add_item_in(&mut q, queued("twitch", "front", None), true).unwrap());
        assert_eq!(q.items.len(), MAX_QUEUE_ITEMS);
        assert_eq!(q.items[0].login, "front");
    }

    #[test]
    fn adopt_backend_owned_preserves_queue_items() {
        let mut auth = Settings::default();
        auth.stream_queue
            .items
            .push(queued("twitch", "shroud", None));
        let mut incoming = Settings::default();
        incoming.stream_queue.advance_on_category_change = true;
        incoming.adopt_backend_owned(&auth);
        assert_eq!(incoming.stream_queue.items.len(), 1);
        assert_eq!(incoming.stream_queue.items[0].login, "shroud");
        assert!(incoming.stream_queue.advance_on_category_change);
    }
}
