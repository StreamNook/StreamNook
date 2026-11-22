//! "Your clips": the clips this account made, on any channel and in any app,
//! newest first.
//!
//! The list is Twitch's own, the one behind the Creator Dashboard's "Clips I've
//! Created" tab (`ContentClipsManager_User` with `role: CURATOR`). Helix cannot
//! list clips by who made them; this GQL answers anonymously on the Android
//! client id, pages included.
//!
//! The core also keeps a local record per account (the same owner as Continue
//! Watching, a shared `anon` file when signed out): the clip session files every
//! clip it makes here, so a clip shows at once, before Twitch lists it. A local
//! clip Twitch does not list is shown only while it is fresh (`STAND_IN`), or
//! when it is older than the oldest clip Twitch's pages reached, or when Twitch
//! did not answer. "Remove from Your clips" hides a slug for that account; the
//! clip stays on Twitch. Bounded at `CAP` clips.
//!
//! A clip renders for a few seconds after it is made, so its local thumbnail
//! arrives later (`set_thumbnail`, from the render wait).

use crate::services::account_store::AccountStore;
use crate::services::cache_service::get_app_data_dir;
use crate::services::vod_progress_service;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const STORE_DIR: &str = "my_clips";
const CAP: usize = 300;
/// Hidden slugs kept per account.
const HIDDEN_CAP: usize = 2000;

/// The Creator Dashboard's clips table query (persisted).
const CLIPS_MANAGER_HASH: &str = "ee50cfceb2c0b68cf736a6c7489fef1707e2e1ee3d10a02f0df165ee849cf459";
/// Clips per page (Twitch answers up to 100).
const PAGE: usize = 100;
/// How long a clip made here shows before Twitch lists it.
const STAND_IN: Duration = Duration::from_secs(60 * 60);
/// Twitch's answer is reused this long, so the re-reads a new thumbnail or
/// clip causes do not each go to Twitch.
const TWITCH_TTL: Duration = Duration::from_secs(60);
/// One read of Twitch's list, all pages.
const TWITCH_TIMEOUT: Duration = Duration::from_secs(10);

/// Serializes reads and writes of the account file.
static LOCK: Mutex<()> = Mutex::new(());

/// Twitch's last answer: (login, when, clips, whether the pages ran out before `CAP`).
static TWITCH_CACHE: Mutex<Option<(String, Instant, TwitchList)>> = Mutex::new(None);

#[derive(Debug, Clone, Default, PartialEq)]
struct TwitchList {
    clips: Vec<MyClip>,
    /// Every clip Twitch has was read (no page left).
    complete: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MyClip {
    /// Twitch's clip slug.
    pub slug: String,
    pub title: String,
    pub channel_id: String,
    pub channel_login: String,
    pub channel_name: String,
    /// Unix milliseconds.
    pub made_at: i64,
    pub duration_seconds: f64,
    /// "live" or "vod" for a clip made here, "twitch" for one Twitch listed.
    pub source: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub thumbnail_url: Option<String>,
}

impl MyClip {
    /// The link people open: the channel's own clip page.
    pub fn url(&self) -> String {
        clip_url(&self.channel_login, &self.slug)
    }
}

pub fn clip_url(login: &str, slug: &str) -> String {
    if login.is_empty() {
        format!("https://clips.twitch.tv/{slug}")
    } else {
        format!("https://www.twitch.tv/{}/clip/{slug}", login.to_lowercase())
    }
}

fn storage_path() -> Result<PathBuf, String> {
    storage_path_for(vod_progress_service::owner_id().as_deref())
}

/// The file of one account (`anon` when signed out).
fn storage_path_for(owner: Option<&str>) -> Result<PathBuf, String> {
    let owner = owner.filter(|o| !o.is_empty()).unwrap_or("anon");
    let dir = get_app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?
        .join(STORE_DIR);
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create my_clips directory: {e}"))?;
    Ok(dir.join(format!("{owner}.json")))
}

fn read(path: &PathBuf) -> Vec<MyClip> {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write(path: &PathBuf, clips: &[MyClip]) -> Result<(), String> {
    let json = serde_json::to_string(clips).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
}

/// Put a new clip first; a slug already listed is replaced, and the list keeps `CAP`.
fn insert(clips: &mut Vec<MyClip>, clip: MyClip) {
    clips.retain(|c| c.slug != clip.slug);
    clips.insert(0, clip);
    clips.truncate(CAP);
}

pub fn record(clip: MyClip) -> Result<(), String> {
    record_for(vod_progress_service::owner_id().as_deref(), clip)
}

/// Files a clip under the account that opened the editor, even if another signed in meanwhile.
pub fn record_for(owner: Option<&str>, clip: MyClip) -> Result<(), String> {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let path = storage_path_for(owner)?;
    let mut clips = read(&path);
    insert(&mut clips, clip);
    write(&path, &clips)
}

fn hidden_path(path: &PathBuf) -> PathBuf {
    path.with_extension("hidden.json")
}

fn read_hidden(path: &PathBuf) -> Vec<String> {
    fs::read_to_string(hidden_path(path))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

/// "Your clips": Twitch's list of the clips the signed-in account made, with the
/// clips made here that Twitch has not listed yet, newest first.
pub async fn list_merged() -> Vec<MyClip> {
    let account = AccountStore::primary().filter(|a| !a.login.trim().is_empty());
    let twitch = match &account {
        Some(a) => twitch_created(&a.login.to_lowercase()).await,
        None => None,
    };
    let (local, hidden) = tokio::task::spawn_blocking(|| {
        let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
        match storage_path() {
            Ok(p) => (read(&p), read_hidden(&p)),
            Err(_) => (Vec::new(), Vec::new()),
        }
    })
    .await
    .unwrap_or_default();
    let hidden: HashSet<String> = hidden.into_iter().collect();
    merge(twitch.as_ref(), &local, &hidden, chrono::Utc::now().timestamp_millis())
}

/// Twitch's list with the local stand-ins (see the module note), hidden slugs left out.
fn merge(twitch: Option<&TwitchList>, local: &[MyClip], hidden: &HashSet<String>, now_ms: i64) -> Vec<MyClip> {
    let mut out: Vec<MyClip> = Vec::new();
    let mut seen: HashSet<&str> = HashSet::new();
    match twitch {
        Some(list) => {
            let oldest = list.clips.iter().map(|c| c.made_at).min();
            for clip in &list.clips {
                if seen.insert(clip.slug.as_str()) {
                    let mut row = clip.clone();
                    if row.thumbnail_url.is_none() {
                        row.thumbnail_url =
                            local.iter().find(|l| l.slug == clip.slug).and_then(|l| l.thumbnail_url.clone());
                    }
                    out.push(row);
                }
            }
            for clip in local {
                let fresh = now_ms - clip.made_at < STAND_IN.as_millis() as i64;
                let beyond_reach = !list.complete && oldest.is_some_and(|o| clip.made_at < o);
                if (fresh || beyond_reach) && seen.insert(clip.slug.as_str()) {
                    out.push(clip.clone());
                }
            }
        }
        None => {
            for clip in local {
                if seen.insert(clip.slug.as_str()) {
                    out.push(clip.clone());
                }
            }
        }
    }
    out.retain(|c| !hidden.contains(&c.slug));
    out.sort_by(|a, b| b.made_at.cmp(&a.made_at));
    out.truncate(CAP);
    out
}

/// Twitch's list for `login`: the cached answer while fresh, else up to `CAP`
/// clips read now. None when Twitch did not answer and nothing is cached.
async fn twitch_created(login: &str) -> Option<TwitchList> {
    let cached = TWITCH_CACHE.lock().unwrap_or_else(|e| e.into_inner()).clone();
    if let Some((who, at, list)) = &cached {
        if who == login && at.elapsed() < TWITCH_TTL {
            return Some(list.clone());
        }
    }
    match tokio::time::timeout(TWITCH_TIMEOUT, read_twitch_created(login)).await {
        Ok(Ok(list)) => {
            *TWITCH_CACHE.lock().unwrap_or_else(|e| e.into_inner()) = Some((login.to_string(), Instant::now(), list.clone()));
            Some(list)
        }
        failed => {
            let why = match failed {
                Ok(Err(e)) => e,
                _ => "timed out".to_string(),
            };
            log::warn!("[MyClips] Twitch's clip list did not load: {why}");
            // A stale answer for the same account beats the local record alone.
            cached.filter(|(who, _, _)| who == login).map(|(_, _, list)| list)
        }
    }
}

async fn read_twitch_created(login: &str) -> Result<TwitchList, String> {
    let mut clips = Vec::new();
    let mut cursor: Option<String> = None;
    loop {
        let body = serde_json::json!({
            "operationName": "ContentClipsManager_User",
            "variables": {
                "login": login,
                "limit": PAGE,
                "cursor": cursor,
                "includeReferrals": false,
                "includeGuestsStarParticipants": true,
                "criteria": {
                    "period": "ALL_TIME",
                    "sort": "CREATED_AT_DESC",
                    "isFeatured": null,
                    "freeText": null,
                    "role": "CURATOR",
                    "curatorIDs": [],
                    "gameNames": [],
                    "gameIDs": [],
                },
            },
            "extensions": { "persistedQuery": { "version": 1, "sha256Hash": CLIPS_MANAGER_HASH } },
        });
        let value = crate::services::twitch_service::TwitchService::gql_public_read(body)
            .await
            .map_err(|e| e.to_string())?;
        let (page, next) = parse_created_page(&value)?;
        clips.extend(page);
        match next {
            Some(next) if clips.len() < CAP => cursor = Some(next),
            Some(_) => return Ok(TwitchList { clips, complete: false }),
            None => return Ok(TwitchList { clips, complete: true }),
        }
    }
}

/// One page of `ContentClipsManager_User`: its clips and the cursor of the next
/// page, if there is one.
fn parse_created_page(value: &serde_json::Value) -> Result<(Vec<MyClip>, Option<String>), String> {
    let list = value
        .pointer("/data/user/clips")
        .filter(|v| v.is_object())
        .ok_or_else(|| "no clips in the answer".to_string())?;
    let str_at = |v: &serde_json::Value, p: &str| v.pointer(p).and_then(|s| s.as_str()).unwrap_or("").to_string();
    let edges = list.get("edges").and_then(|e| e.as_array()).cloned().unwrap_or_default();
    let mut clips = Vec::new();
    for edge in &edges {
        let Some(node) = edge.get("node") else { continue };
        let slug = str_at(node, "/slug");
        if slug.is_empty() {
            continue;
        }
        let Some(made_at) = chrono::DateTime::parse_from_rfc3339(&str_at(node, "/createdAt"))
            .ok()
            .map(|d| d.timestamp_millis())
        else {
            continue;
        };
        let login = str_at(node, "/broadcaster/login");
        let name = str_at(node, "/broadcaster/displayName");
        clips.push(MyClip {
            slug,
            title: str_at(node, "/title"),
            channel_id: str_at(node, "/broadcaster/id"),
            channel_name: if name.is_empty() { login.clone() } else { name },
            channel_login: login,
            made_at,
            duration_seconds: node.get("durationSeconds").and_then(|d| d.as_f64()).unwrap_or(0.0),
            source: "twitch".to_string(),
            thumbnail_url: Some(str_at(node, "/thumbnailURL")).filter(|t| !t.is_empty()),
        });
    }
    let more = list.pointer("/pageInfo/hasNextPage").and_then(|b| b.as_bool()).unwrap_or(false);
    // Only the last edge carries a cursor.
    let next = edges
        .last()
        .and_then(|e| e.get("cursor"))
        .and_then(|c| c.as_str())
        .filter(|c| !c.is_empty())
        .map(str::to_string);
    Ok((clips, if more { next } else { None }))
}

pub fn set_thumbnail(slug: &str, url: &str) -> Result<(), String> {
    set_thumbnail_for(vod_progress_service::owner_id().as_deref(), slug, url)
}

pub fn set_thumbnail_for(owner: Option<&str>, slug: &str, url: &str) -> Result<(), String> {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let path = storage_path_for(owner)?;
    let mut clips = read(&path);
    let Some(clip) = clips.iter_mut().find(|c| c.slug == slug) else {
        return Ok(());
    };
    clip.thumbnail_url = Some(url.to_string());
    write(&path, &clips)
}

/// Takes a clip off "Your clips" for this account: its local record goes and the
/// slug is hidden from Twitch's list (the clip itself stays on Twitch).
pub fn forget(slug: &str) -> Result<(), String> {
    let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let path = storage_path()?;
    let mut clips = read(&path);
    clips.retain(|c| c.slug != slug);
    write(&path, &clips)?;
    let mut hidden = read_hidden(&path);
    hide(&mut hidden, slug);
    let json = serde_json::to_string(&hidden).map_err(|e| e.to_string())?;
    let target = hidden_path(&path);
    let tmp = target.with_extension("tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &target).map_err(|e| e.to_string())
}

/// Newest hidden slug first, no repeats, at most `HIDDEN_CAP`.
fn hide(hidden: &mut Vec<String>, slug: &str) {
    hidden.retain(|s| s != slug);
    hidden.insert(0, slug.to_string());
    hidden.truncate(HIDDEN_CAP);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn clip(slug: &str) -> MyClip {
        MyClip {
            slug: slug.to_string(),
            title: "t".to_string(),
            channel_id: "1".to_string(),
            channel_login: "Jynxzi".to_string(),
            channel_name: "Jynxzi".to_string(),
            made_at: 0,
            duration_seconds: 30.0,
            source: "live".to_string(),
            thumbnail_url: None,
        }
    }

    #[test]
    fn newest_first_without_repeats() {
        let mut clips = vec![clip("a"), clip("b")];
        insert(&mut clips, clip("b"));
        assert_eq!(clips.iter().map(|c| c.slug.as_str()).collect::<Vec<_>>(), ["b", "a"]);
    }

    #[test]
    fn the_list_keeps_its_cap() {
        let mut clips = Vec::new();
        for i in 0..CAP + 5 {
            insert(&mut clips, clip(&i.to_string()));
        }
        assert_eq!(clips.len(), CAP);
        assert_eq!(clips[0].slug, (CAP + 4).to_string());
    }

    fn made(slug: &str, at: i64) -> MyClip {
        MyClip { made_at: at, ..clip(slug) }
    }

    fn slugs(clips: &[MyClip]) -> Vec<&str> {
        clips.iter().map(|c| c.slug.as_str()).collect()
    }

    const HOUR: i64 = 60 * 60 * 1000;
    const NOW: i64 = 1_000 * HOUR;

    #[test]
    fn twitch_lists_and_a_fresh_clip_stands_in_until_it_does() {
        let twitch = TwitchList { clips: vec![made("t1", NOW - 2 * HOUR), made("t2", NOW - 9 * HOUR)], complete: true };
        // "new" was made here a minute ago and Twitch has not listed it; "gone" is
        // an old local clip Twitch no longer has (deleted elsewhere).
        let local = vec![made("new", NOW - 60_000), made("t1", NOW - 2 * HOUR), made("gone", NOW - 5 * HOUR)];
        let out = merge(Some(&twitch), &local, &HashSet::new(), NOW);
        assert_eq!(slugs(&out), ["new", "t1", "t2"]);
    }

    #[test]
    fn local_clips_older_than_twitchs_pages_reached_still_show() {
        let twitch = TwitchList { clips: vec![made("t1", NOW - 2 * HOUR)], complete: false };
        let local = vec![made("mid", NOW - 3 * HOUR + HOUR), made("old", NOW - 50 * HOUR)];
        let out = merge(Some(&twitch), &local, &HashSet::new(), NOW);
        assert_eq!(slugs(&out), ["t1", "old"], "the newer unlisted local clip is past its stand-in time");
    }

    #[test]
    fn without_twitch_the_local_record_is_the_list_and_hidden_slugs_never_show() {
        let local = vec![made("a", NOW - 50 * HOUR), made("b", NOW - 60 * HOUR)];
        let hidden: HashSet<String> = ["b".to_string()].into();
        assert_eq!(slugs(&merge(None, &local, &hidden, NOW)), ["a"]);
        let twitch = TwitchList { clips: vec![made("b", NOW)], complete: true };
        assert!(merge(Some(&twitch), &[], &hidden, NOW).is_empty());
    }

    #[test]
    fn a_twitch_row_without_a_thumbnail_borrows_the_local_one() {
        let twitch = TwitchList { clips: vec![made("t1", NOW)], complete: true };
        let local = vec![MyClip { thumbnail_url: Some("local.jpg".into()), ..made("t1", NOW) }];
        assert_eq!(merge(Some(&twitch), &local, &HashSet::new(), NOW)[0].thumbnail_url.as_deref(), Some("local.jpg"));
    }

    #[test]
    fn hiding_keeps_the_newest_without_repeats() {
        let mut hidden = vec!["a".to_string(), "b".to_string()];
        hide(&mut hidden, "b");
        assert_eq!(hidden, ["b", "a"]);
    }

    #[test]
    fn a_clips_manager_page_reads_as_clips_and_a_cursor() {
        let page = serde_json::json!({ "data": { "user": { "clips": {
            "pageInfo": { "hasNextPage": true },
            "edges": [
                { "cursor": null, "node": {
                    "slug": "TastyFair-Zy4", "title": "GTA 6", "createdAt": "2026-11-22T04:46:02Z",
                    "durationSeconds": 30, "thumbnailURL": "https://static-cdn.jtvnw.net/x.jpg",
                    "broadcaster": { "id": "472066926", "login": "theburntpeanut", "displayName": "TheBurntPeanut" } } },
                { "cursor": null, "node": { "slug": "", "createdAt": "2026-11-22T04:46:02Z" } },
                { "cursor": "MTI=", "node": {
                    "slug": "Old", "title": "tres", "createdAt": "2020-06-01T15:10:35Z", "durationSeconds": 18,
                    "thumbnailURL": "", "broadcaster": null } }
            ] } } } });
        let (clips, next) = parse_created_page(&page).unwrap();
        assert_eq!(next.as_deref(), Some("MTI="));
        assert_eq!(slugs(&clips), ["TastyFair-Zy4", "Old"]);
        assert_eq!(clips[0].channel_name, "TheBurntPeanut");
        assert_eq!(clips[0].url(), "https://www.twitch.tv/theburntpeanut/clip/TastyFair-Zy4");
        assert_eq!(clips[0].made_at, 1_795_322_762_000);
        assert_eq!(clips[1].thumbnail_url, None);
        assert_eq!(clips[1].url(), "https://clips.twitch.tv/Old");

        let last = serde_json::json!({ "data": { "user": { "clips": {
            "pageInfo": { "hasNextPage": false }, "edges": [ { "cursor": "MjI=", "node": {
                "slug": "A", "createdAt": "2020-06-01T15:10:35Z" } } ] } } } });
        assert_eq!(parse_created_page(&last).unwrap().1, None);
        let refused = serde_json::json!({ "data": { "user": { "clips": null } } });
        assert!(parse_created_page(&refused).is_err());
    }

    #[test]
    fn links_open_the_channel_clip_page() {
        assert_eq!(clip("Abc").url(), "https://www.twitch.tv/jynxzi/clip/Abc");
        assert_eq!(clip_url("", "Abc"), "https://clips.twitch.tv/Abc");
    }
}
