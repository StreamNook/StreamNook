//! On-disk per-channel emote dictionary cache.
//!
//! The emote IMAGE bytes are cached elsewhere (universal_cache_service), keyed by
//! emote id. That cache cannot tell chat "this word is an emote": it has no names
//! and no per-channel grouping. This module persists the per-channel name->emote
//! dictionary (the whole EmoteSet) so the chat tokenizer can load disk-first. The
//! payoff: chat recognizes a channel's emotes instantly on join with no network
//! round-trip, keeps working while 7TV is slow or down, and survives restarts.
//! It is the dictionary counterpart to the prefetch's image cache, and mirrors
//! Chatterino7's readProviderEmotesCache / writeProviderEmotesCache.
//!
//! Files live at <cache_dir>/emote_sets/<channel_id>.json, one per channel.
//! Kick and YouTube 7TV sets, which are keyed differently and hold their own
//! emote shape, live beside them as <provider>-<key>.json (`load_provider`).
//! Once after launch, the set files nothing has read or written for
//! `UNTOUCHED_DAYS` are deleted (`sweep_untouched`).

use anyhow::{Context, Result};
use log::{debug, warn};
use once_cell::sync::Lazy;
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::services::cache_service::get_cache_dir;
use crate::services::emote_service::EmoteSet;

/// Format version of the stored dictionary. Bumped when the composition rule
/// changes in a way that makes every existing file wrong, so `save`'s
/// don't-shrink guard steps aside and the first authoritative fetch rewrites
/// them. Old files still LOAD (a stale seed beats none for the seconds until
/// that fetch lands); they just stop being protected.
///
/// - 2 (2026-09-07): 7TV rows are the channel set plus globals, keyed by name.
///   Version 1 files carry ~250 trending rows that were never the channel's and
///   are missing every channel alias the trending or global row won by id, so
///   they are strictly larger AND strictly wrong, which is exactly the case the
///   don't-shrink guard would otherwise defend forever.
const DICTIONARY_VERSION: u32 = 3;

// Process-lifetime map of sanitized channel id -> (7TV emote count, format
// version) of the stored set, so save()'s don't-shrink check does not need to
// re-read and re-parse the whole file (thousands of emotes) on every save.
// Seeded as sets pass through load()/write_set(); a miss falls back to one load().
static SEVEN_TV_COUNTS: Lazy<Mutex<HashMap<String, (usize, u32)>>> =
    Lazy::new(|| Mutex::new(HashMap::new()));

fn record_count(channel_id: &str, count: usize, version: u32) {
    let key = sanitize_id(channel_id);
    if key.is_empty() {
        return;
    }
    if let Ok(mut map) = SEVEN_TV_COUNTS.lock() {
        map.insert(key, (count, version));
    }
}

fn known_count(channel_id: &str) -> Option<(usize, u32)> {
    let key = sanitize_id(channel_id);
    if key.is_empty() {
        return None;
    }
    SEVEN_TV_COUNTS.lock().ok().and_then(|m| m.get(&key).copied())
}

/// Wrapper persisted to disk: the set, when it was written, and the format
/// version it was written under. `set` round-trips through EmoteSet's own
/// serde, so the 7TV array stays under the "7tv" key exactly like the live API
/// shape. Files written before versioning deserialize as version 0.
#[derive(Deserialize)]
struct StoredEmoteSet {
    saved_at: u64,
    #[serde(default)]
    version: u32,
    set: EmoteSet,
}

fn store_dir() -> Result<PathBuf> {
    let dir = get_cache_dir()?.join("emote_sets");
    if !dir.exists() {
        fs::create_dir_all(&dir).context("Failed to create emote_sets cache directory")?;
    }
    Ok(dir)
}

/// channel_id is a Twitch numeric user id, but sanitize defensively so a
/// malformed id can never escape the directory. Also keys SEVEN_TV_COUNTS, so
/// two raw ids mapping to the same file share one count.
fn sanitize_id(channel_id: &str) -> String {
    channel_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect()
}

/// Path for a channel's dictionary file.
fn path_for(channel_id: &str) -> Result<PathBuf> {
    let safe = sanitize_id(channel_id);
    if safe.is_empty() {
        anyhow::bail!("empty/invalid channel id");
    }
    Ok(store_dir()?.join(format!("{}.json", safe)))
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

const DAY: Duration = Duration::from_secs(24 * 60 * 60);

/// Days a set file may go without being read or written before it is deleted.
const UNTOUCHED_DAYS: u32 = 30;

/// Set files read or written by this run, by file name. The sweep never deletes
/// one of them.
static USED_THIS_RUN: Lazy<Mutex<HashSet<String>>> = Lazy::new(|| Mutex::new(HashSet::new()));

fn note_used(used: &Mutex<HashSet<String>>, path: &Path) {
    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
        used.lock().unwrap_or_else(|e| e.into_inner()).insert(name.to_string());
    }
}

/// Moves the modified time of a set that was just read to now, at most once a
/// day, so the file of a channel that is still visited never looks abandoned.
fn refresh_modified(path: &Path, now: SystemTime) {
    let modified = fs::metadata(path).and_then(|m| m.modified());
    let fresh = modified.is_ok_and(|at| now.duration_since(at).map_or(true, |age| age < DAY));
    if fresh {
        return;
    }
    let touched = fs::OpenOptions::new().write(true).open(path).and_then(|file| file.set_modified(now));
    if let Err(e) = touched {
        debug!("[EmoteSetCache] could not refresh {}: {}", path.display(), e);
    }
}

/// The saved file's bytes, with its 7TV image URLs in the format the app asks
/// for today. `None` when there is no file yet, the normal cold path.
fn read_set_file(path: &Path) -> Option<Vec<u8>> {
    note_used(&USED_THIS_RUN, path);
    let mut bytes = fs::read(path).ok()?;
    refresh_modified(path, SystemTime::now());
    seventv_avif_to_webp(&mut bytes);
    Some(bytes)
}

const SEVENTV_EMOTE_URL: &[u8] = b"https://cdn.7tv.app/emote/";

/// Rewrites every 7TV emote URL in a saved set from `<tier>.avif` (or
/// `<tier>_static.avif`) to `.webp`, in place. Sets saved by earlier versions
/// name the AVIF files; any other URL is left alone.
fn seventv_avif_to_webp(json: &mut [u8]) {
    let mut from = 0;
    while let Some(found) = json[from..].windows(SEVENTV_EMOTE_URL.len()).position(|w| w == SEVENTV_EMOTE_URL) {
        let start = from + found + SEVENTV_EMOTE_URL.len();
        let end = json[start..].iter().position(|b| *b == b'"').map_or(json.len(), |n| start + n);
        if is_tiered_avif(&json[start..end]) {
            json[end - 5..end].copy_from_slice(b".webp");
        }
        from = end;
    }
}

/// Whether `rest`, a 7TV emote URL after `/emote/`, is `<id>/<tier>.avif` or
/// `<id>/<tier>_static.avif`.
fn is_tiered_avif(rest: &[u8]) -> bool {
    let Some(slash) = rest.iter().position(|b| *b == b'/') else {
        return false;
    };
    let (id, file) = (&rest[..slash], &rest[slash + 1..]);
    let Some(stem) = file.strip_suffix(b".avif") else {
        return false;
    };
    let tier = stem.strip_suffix(b"_static").unwrap_or(stem);
    !id.is_empty() && matches!(tier, b"1x" | b"2x" | b"3x" | b"4x")
}

/// Whether `name` is the file of a channel's emote set. Other small records
/// (sign-in ids, smiley styles) share the folder and are never swept.
fn is_set_file(name: &str) -> bool {
    let Some(stem) = name.strip_suffix(".json") else {
        return false;
    };
    let twitch = !stem.is_empty() && stem.bytes().all(|b| b.is_ascii_digit());
    twitch || stem.starts_with("kick7tv-") || stem.starts_with("youtube7tv-")
}

/// Deletes the emote sets of channels nobody has opened for `UNTOUCHED_DAYS`.
/// Reads the folder, so call it from a blocking thread.
pub fn sweep_untouched() {
    let Ok(dir) = store_dir() else {
        return;
    };
    let removed = sweep_untouched_in(&dir, SystemTime::now(), &USED_THIS_RUN);
    if removed > 0 {
        log::info!("[EmoteSetCache] removed {removed} emote sets untouched for {UNTOUCHED_DAYS} days");
    }
}

/// `sweep_untouched` of `dir` at `now`. A file in `used` stays whatever its age;
/// `used` is held from that check until the file is deleted, and a read adds its
/// file there first, so a set being read is never deleted under the reader.
fn sweep_untouched_in(dir: &Path, now: SystemTime, used: &Mutex<HashSet<String>>) -> usize {
    let Ok(files) = fs::read_dir(dir) else {
        return 0;
    };
    let mut removed = 0;
    for file in files.flatten() {
        let name = file.file_name();
        let Some(name) = name.to_str().filter(|name| is_set_file(name)) else {
            continue;
        };
        let untouched = file
            .metadata()
            .and_then(|m| m.modified())
            .is_ok_and(|at| now.duration_since(at).is_ok_and(|age| age > DAY * UNTOUCHED_DAYS));
        if !untouched {
            continue;
        }
        let used = used.lock().unwrap_or_else(|e| e.into_inner());
        if !used.contains(name) && fs::remove_file(file.path()).is_ok() {
            removed += 1;
        }
    }
    removed
}

fn read_stored(channel_id: &str) -> Option<StoredEmoteSet> {
    let path = path_for(channel_id).ok()?;
    let bytes = read_set_file(&path)?;
    match serde_json::from_slice::<StoredEmoteSet>(&bytes) {
        Ok(stored) => {
            record_count(channel_id, stored.set.seven_tv.len(), stored.version);
            Some(stored)
        }
        Err(e) => {
            warn!(
                "[EmoteSetCache] failed to parse {} (treating as absent): {}",
                path.display(),
                e
            );
            None
        }
    }
}

/// Load a channel's stored emote set, if present. Returns it regardless of age
/// or format version: a stale dictionary is far better than none for chat
/// recognition, and callers refresh in the background. Returns None when there
/// is no file or it can't be parsed (a corrupt file is treated as absent and
/// gets overwritten on next save).
pub fn load(channel_id: &str) -> Option<EmoteSet> {
    read_stored(channel_id).map(|stored| {
        let mut set = stored.set;
        // Files written before the smilies were renamed hold Helix's pattern
        // names (`\:-?\)`); read them as the faces a fresh fetch gives.
        crate::services::twitch_smilies::tidy_names(&mut set.twitch);
        // A dictionary saved before a switch of the account's smiley style.
        crate::services::twitch_smilies::wear_own(&mut set.twitch);
        set
    })
}

/// Persist a channel's emote set, but NEVER let a deficient fetch shrink a good
/// stored set. If a current-format file already exists with MORE 7TV emotes
/// than `set`, keep the existing one. A failed or partial live fetch
/// (globals-only from a tripped circuit breaker, or a timed-out channel set)
/// therefore cannot overwrite a healthy dictionary. Growth (a streamer added
/// emotes), first writes, and rewrites of an OLDER-format file always go
/// through. Use this when the set's completeness is uncertain (e.g. the AFK
/// prefetch). For a fetch known to be authoritative, use [`save_force`].
pub fn save(channel_id: &str, set: &EmoteSet) {
    // Consult the process-lifetime count map; only a miss pays the full file
    // read + parse (which records the count for next time).
    let existing = match known_count(channel_id) {
        Some(c) => Some(c),
        None => read_stored(channel_id).map(|s| (s.set.seven_tv.len(), s.version)),
    };
    if let Some((existing_count, existing_version)) = existing {
        if existing_version >= DICTIONARY_VERSION && set.seven_tv.len() < existing_count {
            debug!(
                "[EmoteSetCache] keeping stored set for {} (7TV {} >= incoming {}), not shrinking",
                channel_id,
                existing_count,
                set.seven_tv.len()
            );
            return;
        }
    }
    write_set(channel_id, set);
}

/// Persist a channel's emote set unconditionally, even if it is smaller than what
/// is on disk. Use ONLY when the caller knows the fetch was authoritative (the
/// 7TV channel endpoint definitively answered), so a legitimate emote removal is
/// written through instead of being blocked by the don't-shrink guard.
pub fn save_force(channel_id: &str, set: &EmoteSet) {
    write_set(channel_id, set);
}

fn write_set(channel_id: &str, set: &EmoteSet) {
    let path = match path_for(channel_id) {
        Ok(p) => p,
        Err(e) => {
            warn!("[EmoteSetCache] skip save, bad channel id {}: {}", channel_id, e);
            return;
        }
    };
    note_used(&USED_THIS_RUN, &path);
    // Serialize by reference (no clone of the set) via a transient JSON value.
    let value = serde_json::json!({
        "saved_at": now_secs(),
        "version": DICTIONARY_VERSION,
        "set": set
    });
    match serde_json::to_vec(&value) {
        Ok(bytes) => {
            if let Err(e) = fs::write(&path, &bytes) {
                warn!("[EmoteSetCache] failed to write {}: {}", path.display(), e);
            } else {
                record_count(channel_id, set.seven_tv.len(), DICTIONARY_VERSION);
                debug!(
                    "[EmoteSetCache] saved {} ({} 7TV emotes, {} bytes)",
                    channel_id,
                    set.seven_tv.len(),
                    bytes.len()
                );
            }
        }
        Err(e) => warn!("[EmoteSetCache] failed to serialize {}: {}", channel_id, e),
    }
}

/// A non-Twitch 7TV set (Kick, YouTube), stored beside the Twitch
/// dictionaries as `<provider>-<key>.json`. Those sets otherwise lived in memory
/// only, so every start rendered the first minute of 7TV words in that chat as
/// text while a large set downloaded, and rows already parsed never recover.
pub fn load_provider<T: serde::de::DeserializeOwned>(provider: &str, key: &str) -> Option<T> {
    let path = path_for(&format!("{provider}-{key}")).ok()?;
    let bytes = read_set_file(&path)?;
    match serde_json::from_slice::<T>(&bytes) {
        Ok(v) => Some(v),
        Err(e) => {
            warn!("[EmoteSetCache] failed to parse {} (treating as absent): {}", path.display(), e);
            None
        }
    }
}

/// Persist a non-Twitch 7TV set. Callers save only complete answers.
pub fn save_provider<T: serde::Serialize>(provider: &str, key: &str, value: &T) {
    let path = match path_for(&format!("{provider}-{key}")) {
        Ok(p) => p,
        Err(e) => {
            warn!("[EmoteSetCache] skip save, bad key {provider}-{key}: {e}");
            return;
        }
    };
    note_used(&USED_THIS_RUN, &path);
    match serde_json::to_vec(value) {
        Ok(bytes) => {
            if let Err(e) = fs::write(&path, &bytes) {
                warn!("[EmoteSetCache] failed to write {}: {}", path.display(), e);
            }
        }
        Err(e) => warn!("[EmoteSetCache] failed to serialize {provider}-{key}: {e}"),
    }
}

/// The file `load_provider` and `save_provider` use for `provider` and `key`.
pub(crate) fn provider_path(provider: &str, key: &str) -> Option<PathBuf> {
    path_for(&format!("{provider}-{key}")).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("sn-emote-sets-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn file_aged(dir: &Path, name: &str, days: u32, now: SystemTime) -> PathBuf {
        let path = dir.join(name);
        fs::write(&path, b"{}").unwrap();
        fs::OpenOptions::new().write(true).open(&path).unwrap().set_modified(now - DAY * days).unwrap();
        path
    }

    #[test]
    fn only_sets_untouched_for_thirty_days_and_not_in_use_are_deleted() {
        let dir = scratch_dir("sweep");
        let now = SystemTime::now();
        let gone = [
            file_aged(&dir, "101400190.json", 31, now),
            file_aged(&dir, "kick7tv-someone.json", 40, now),
            file_aged(&dir, "youtube7tv-ucabc.json", 400, now),
        ];
        let kept = [
            file_aged(&dir, "118202507.json", 29, now),
            file_aged(&dir, "121513552.json", 90, now),
            file_aged(&dir, "login_ids-all.json", 400, now),
            file_aged(&dir, "twitch_smiley_style-249031143.json", 400, now),
        ];
        let used = Mutex::new(HashSet::new());
        note_used(&used, &kept[1]);

        assert_eq!(sweep_untouched_in(&dir, now, &used), 3);
        assert!(gone.iter().all(|f| !f.exists()));
        assert!(kept.iter().all(|f| f.exists()), "recent sets, the one in use and other records stay");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn reading_a_set_keeps_it_from_the_next_sweep() {
        let dir = scratch_dir("touch");
        let now = SystemTime::now();
        let path = file_aged(&dir, "101400190.json", 29, now);
        refresh_modified(&path, now);
        let next_run = Mutex::new(HashSet::new());
        assert_eq!(sweep_untouched_in(&dir, now + DAY * 2, &next_run), 0, "a visited channel stays");
        assert_eq!(sweep_untouched_in(&dir, now + DAY * 31, &next_run), 1);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_saved_set_never_names_a_7tv_avif() {
        let dir = scratch_dir("avif");
        let path = dir.join("101400190.json");
        let saved = concat!(
            r#"{"a":"https://cdn.7tv.app/emote/01FMDRJGJ00001FS6N1BY0TQNG/1x.avif","#,
            r#""b":"https://cdn.7tv.app/emote/60ae7316f7c927fad14e6ca2/4x_static.avif","#,
            r#""c":"https://cdn.7tv.app/emote/60ae7316f7c927fad14e6ca2/2x.webp","#,
            r#""d":"https://cdn.other.example/emote/1/1x.avif","#,
            r#""e":"https://cdn.7tv.app/paint/1/layer/2/1x.avif","#,
            r#""f":"https://cdn.7tv.app/emote/60ae7316f7c927fad14e6ca2/notes.avif","#,
            r#""name":"café.avif"}"#,
        );
        fs::write(&path, saved).unwrap();

        let read: HashMap<String, String> = serde_json::from_slice(&read_set_file(&path).unwrap()).unwrap();

        assert_eq!(read["a"], "https://cdn.7tv.app/emote/01FMDRJGJ00001FS6N1BY0TQNG/1x.webp");
        assert_eq!(read["b"], "https://cdn.7tv.app/emote/60ae7316f7c927fad14e6ca2/4x_static.webp");
        assert_eq!(read["c"], "https://cdn.7tv.app/emote/60ae7316f7c927fad14e6ca2/2x.webp");
        assert_eq!(read["d"], "https://cdn.other.example/emote/1/1x.avif", "another provider is untouched");
        assert_eq!(read["e"], "https://cdn.7tv.app/paint/1/layer/2/1x.avif", "only emotes change");
        assert_eq!(read["f"], "https://cdn.7tv.app/emote/60ae7316f7c927fad14e6ca2/notes.avif");
        assert_eq!(read["name"], "caf\u{e9}.avif");
        let _ = fs::remove_dir_all(&dir);
    }
}
