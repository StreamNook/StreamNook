//! The language files on this device: what is here, what is on its way, what went wrong and
//! who is waiting. Every window draws from the one payload made here.

use super::catalog::{self, Direction, ModelFile};
use super::worker::{Translate, Worker};
use super::{Problem, Reason, Sources};
use crate::services::universal_cache_service::{fetch_resumable_with, FetchStop, Patience};
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::io::Read;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tokio::sync::{watch, OnceCell};

const FILES_AT: &str = "https://cdn.streamnook.app/translate/";
const REMOVED: &str = "removed.json";
const PATIENCE: Patience = Patience { attempts: 8, backoff: Duration::from_secs(1), dead_connections: 2 };
/// How long auto-translate leaves a failed download alone, by how often it failed.
const HOLDS: [Duration; 3] = [Duration::from_secs(60), Duration::from_secs(5 * 60), Duration::from_secs(30 * 60)];

type Key = (&'static str, &'static str);

fn key(direction: &'static Direction) -> Key {
    (&direction.from, &direction.to)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum LanguageState {
    Installed,
    Downloading,
    Failed,
    Removed,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Language {
    pub code: String,
    pub name: String,
    pub state: LanguageState,
    pub bytes: u64,
    pub percent: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<Reason>,
    /// The clicked messages this download will answer.
    pub waiting_ids: Vec<String>,
    /// The rooms where auto-translate wants this language.
    pub rooms: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Languages {
    /// Grows with every change, so a late answer never replaces a newer one.
    pub rev: u64,
    pub languages: Vec<Language>,
}

type Done = Option<Result<(), Reason>>;

struct Download {
    received: u64,
    done: watch::Receiver<Done>,
    cancel: watch::Sender<bool>,
}

struct Failure {
    reason: Reason,
    at: Instant,
    times: usize,
}

struct State {
    directions: &'static [Direction],
    rev: u64,
    present: HashMap<&'static str, u64>,
    trusted: HashSet<&'static str>,
    downloads: HashMap<Key, Download>,
    failures: HashMap<Key, Failure>,
    removed: BTreeSet<String>,
    wanted: BTreeMap<&'static str, BTreeSet<Key>>,
    rooms: BTreeMap<&'static str, BTreeSet<String>>,
    waiting: HashMap<String, Vec<&'static str>>,
    /// The language chats were last translated into, and from which ones.
    reader: Option<(&'static str, Sources)>,
}

impl State {
    fn new(directions: &'static [Direction]) -> State {
        State {
            directions,
            rev: 0,
            present: HashMap::new(),
            trusted: HashSet::new(),
            downloads: HashMap::new(),
            failures: HashMap::new(),
            removed: BTreeSet::new(),
            wanted: BTreeMap::new(),
            rooms: BTreeMap::new(),
            waiting: HashMap::new(),
            reader: None,
        }
    }

    fn has(&self, direction: &Direction) -> bool {
        direction.files().iter().all(|file| self.present.contains_key(file.sha256.as_str()))
    }

    fn held_back(&self, key: &Key) -> bool {
        self.failures.get(key).is_some_and(|failure| {
            let passing = matches!(failure.reason, Reason::Offline);
            !passing || failure.at.elapsed() < HOLDS[(failure.times - 1).min(HOLDS.len() - 1)]
        })
    }

    fn languages(&mut self) -> Languages {
        self.rev += 1;
        let mut codes: BTreeSet<&'static str> = self.rooms.keys().copied().collect();
        codes.extend(self.waiting.values().flatten());
        codes.extend(self.directions.iter().filter(|d| self.has(d)).map(Direction::language));
        codes.extend(self.downloads.keys().chain(self.failures.keys()).map(language_of));
        let languages = codes.into_iter().filter_map(|code| self.language(code)).collect();
        Languages { rev: self.rev, languages }
    }

    fn language(&self, code: &'static str) -> Option<Language> {
        let directions: Vec<_> = self.directions.iter().filter(|d| d.language() == code).collect();
        let files: HashMap<&str, u64> = directions
            .iter()
            .filter(|d| self.has(d))
            .flat_map(|d| d.files())
            .map(|f| (f.sha256.as_str(), f.size))
            .collect();
        let coming: Vec<_> = directions.iter().filter_map(|d| Some((self.downloads.get(&key(d))?, d.packed()))).collect();
        let failed = directions.iter().filter_map(|d| self.failures.get(&key(d))).find(|f| f.reason != Reason::Cancelled);
        let (state, reason) = if !coming.is_empty() {
            (LanguageState::Downloading, None)
        } else if let Some(failure) = failed {
            (LanguageState::Failed, Some(failure.reason))
        } else if self.removed.contains(code) {
            (LanguageState::Removed, None)
        } else if !files.is_empty() {
            (LanguageState::Installed, None)
        } else {
            return None;
        };
        let (received, total) = coming.iter().fold((0, 0), |sum, (d, packed)| (sum.0 + d.received, sum.1 + packed));
        let mut waiting_ids: Vec<String> =
            self.waiting.iter().filter(|(_, codes)| codes.contains(&code)).map(|(id, _)| id.clone()).collect();
        waiting_ids.sort();
        Some(Language {
            code: code.to_string(),
            name: catalog::name(code)?.to_string(),
            state,
            bytes: files.values().sum(),
            percent: if total == 0 { 0 } else { (received * 100 / total).min(99) as u8 },
            reason,
            waiting_ids,
            rooms: self.rooms.get(code).map(|rooms| rooms.iter().cloned().collect()).unwrap_or_default(),
        })
    }
}

fn language_of(key: &Key) -> &'static str {
    if key.0 == catalog::ENGLISH {
        key.1
    } else {
        key.0
    }
}

pub type Announce = dyn Fn(Languages) + Send + Sync;

pub struct Store {
    directions: &'static [Direction],
    folder: PathBuf,
    source: String,
    state: Mutex<State>,
    read: OnceCell<()>,
    announce: Box<Announce>,
}

impl Store {
    pub fn new(folder: PathBuf, announce: Box<Announce>) -> Arc<Store> {
        Store::serving(catalog::directions(), folder, FILES_AT.to_string(), announce)
    }

    fn serving(directions: &'static [Direction], folder: PathBuf, source: String, announce: Box<Announce>) -> Arc<Store> {
        let state = Mutex::new(State::new(directions));
        Arc::new(Store { directions, folder, source, state, read: OnceCell::new(), announce })
    }

    #[cfg(test)]
    pub fn unreachable(folder: PathBuf) -> Arc<Store> {
        Store::serving(catalog::directions(), folder, "http://127.0.0.1:1/".into(), Box::new(|_| {}))
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn tell(&self) {
        let languages = self.state().languages();
        (self.announce)(languages);
    }

    /// Reads the folder once, before anything else, and clears what no catalog entry names.
    async fn ready(self: &Arc<Self>) {
        self.read
            .get_or_init(|| async {
                let store = Arc::clone(self);
                let read = tokio::task::spawn_blocking(move || store.read_folder()).await;
                if let Err(e) = read {
                    log::warn!("[ChatTranslate] language folder not read: {e}");
                }
            })
            .await;
    }

    fn read_folder(&self) {
        let sizes: HashMap<&'static str, u64> =
            self.directions.iter().flat_map(Direction::files).map(|f| (f.sha256.as_str(), f.size)).collect();
        let mut present = HashMap::new();
        let entries = std::fs::read_dir(&self.folder).map(|dir| dir.flatten().collect::<Vec<_>>()).unwrap_or_default();
        for entry in entries {
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if name == REMOVED {
                continue;
            }
            match sizes.get_key_value(name.as_ref()) {
                Some((sha, size)) if entry.metadata().is_ok_and(|m| m.len() == *size) => {
                    present.insert(*sha, *size);
                }
                _ => {
                    let _ = std::fs::remove_file(entry.path());
                }
            }
        }
        let removed = std::fs::read(self.folder.join(REMOVED)).ok();
        let removed = removed.and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default();
        let mut state = self.state();
        state.present = present;
        state.removed = removed;
    }

    pub async fn languages(self: &Arc<Self>) -> Languages {
        self.ready().await;
        self.state().languages()
    }

    /// The languages with at least one direction here.
    pub async fn installed(self: &Arc<Self>) -> HashSet<&'static str> {
        self.ready().await;
        let state = self.state();
        self.directions.iter().filter(|d| state.has(d)).map(Direction::language).collect()
    }

    /// Notes the language chats are being translated into, and from which ones. What rooms
    /// wanted under another choice is wanted no more.
    pub fn read_in(&self, language: &'static str, sources: &Sources) {
        let forgot = {
            let mut state = self.state();
            if state.reader.as_ref().is_some_and(|(held, from)| *held == language && from == sources) {
                return;
            }
            state.reader = Some((language, sources.clone()));
            state.wanted.clear();
            !std::mem::take(&mut state.rooms).is_empty()
        };
        if forgot {
            self.tell();
        }
    }

    /// Gets everything `route` needs for a clicked message and returns once it is here or
    /// cannot be.
    pub async fn get_for_click(self: &Arc<Self>, route: &[&'static Direction], id: &str) -> Result<(), Problem> {
        self.ready().await;
        let missing: Vec<_> = {
            let state = self.state();
            route.iter().copied().filter(|d| !state.has(d)).collect()
        };
        if missing.is_empty() {
            return Ok(());
        }
        self.allow(missing.iter().map(|d| d.language()));
        self.state().waiting.insert(id.to_string(), missing.iter().map(|d| d.language()).collect());
        let store = Arc::clone(self);
        let no_longer_waiting = scopeguard::guard(id.to_string(), move |id| {
            store.state().waiting.remove(&id);
            store.tell();
        });
        let downloads: Vec<_> = missing.iter().map(|d| (*d, self.start(d))).collect();
        self.tell();
        for (direction, done) in downloads {
            finished(done).await.map_err(|reason| Problem::with(direction, reason))?;
        }
        drop(no_longer_waiting);
        Ok(())
    }

    /// Whether `route` can run now. If not, notes that `room` wants it, and starts the
    /// download when `may_start` and nothing holds it back.
    pub async fn check_for_room(self: &Arc<Self>, route: &[&'static Direction], room: &str, may_start: bool) -> bool {
        self.ready().await;
        let mut changed = false;
        let mut start = Vec::new();
        {
            let mut state = self.state();
            let missing: Vec<_> = route.iter().copied().filter(|d| !state.has(d)).collect();
            if missing.is_empty() {
                return true;
            }
            for direction in missing {
                let (key, code) = (key(direction), direction.language());
                let coming = state.downloads.contains_key(&key);
                if !coming && !may_start {
                    continue;
                }
                state.wanted.entry(code).or_default().insert(key);
                changed |= state.rooms.entry(code).or_default().insert(room.to_string());
                if !coming && !state.removed.contains(code) && !state.held_back(&key) {
                    start.push(direction);
                }
            }
        }
        for direction in &start {
            self.start(direction);
        }
        if changed || !start.is_empty() {
            self.tell();
        }
        false
    }

    /// Someone asked for this language by name: after a failure or a removal, or ahead of
    /// time, to read it in `to`.
    pub async fn get(self: &Arc<Self>, code: &str, to: &str) {
        self.ready().await;
        let Some(code) = catalog::known(code) else { return };
        let wanted = self.state().wanted.get(code).cloned().unwrap_or_default();
        let legs: BTreeSet<Key> = if !wanted.is_empty() {
            wanted
        } else {
            let from = if code == to { catalog::ENGLISH } else { code };
            catalog::route(from, to).unwrap_or_default().into_iter().map(key).collect()
        };
        let directions: Vec<_> = self.directions.iter().filter(|d| legs.contains(&key(d))).collect();
        self.allow(directions.iter().map(|d| d.language()));
        for direction in directions {
            if !self.state().has(direction) {
                self.start(direction);
            }
        }
        self.tell();
    }

    /// Stops a language on its way. What is here of it stays, and auto-translate leaves the
    /// rest alone until someone asks. With nothing here yet, this is a removal.
    pub async fn stop(self: &Arc<Self>, code: &str, worker: &Arc<Worker>) -> Result<(), String> {
        self.ready().await;
        let code = catalog::known(code).ok_or_else(|| format!("no language {code}"))?;
        let stopping: Option<Vec<_>> = {
            let mut state = self.state();
            let here = self.directions.iter().any(|d| d.language() == code && state.has(d));
            here.then(|| {
                let coming: Vec<_> = state.downloads.keys().filter(|key| language_of(key) == code).copied().collect();
                let stop = |key: Key| {
                    state.failures.insert(key, Failure { reason: Reason::Cancelled, at: Instant::now(), times: 1 });
                    let download = &state.downloads[&key];
                    let _ = download.cancel.send(true);
                    download.done.clone()
                };
                coming.into_iter().map(stop).collect()
            })
        };
        let Some(stopping) = stopping else {
            return self.remove(code, worker).await;
        };
        for done in stopping {
            let _ = finished(done).await;
        }
        self.tell();
        Ok(())
    }

    /// Deletes a language and keeps auto-translate from bringing it back. Downloads are
    /// cancelled under the lock a finished file is put in place under, so none lands after.
    pub async fn remove(self: &Arc<Self>, code: &str, worker: &Arc<Worker>) -> Result<(), String> {
        self.ready().await;
        let code = catalog::known(code).ok_or_else(|| format!("no language {code}"))?;
        let mut stopping = Vec::new();
        {
            let mut state = self.state();
            state.removed.insert(code.to_string());
            state.failures.retain(|key, _| language_of(key) != code);
            for download in state.downloads.iter().filter(|(key, _)| language_of(key) == code).map(|(_, d)| d) {
                let _ = download.cancel.send(true);
                stopping.push(download.done.clone());
            }
        }
        for done in stopping {
            let _ = finished(done).await;
        }
        worker.unload(code).await;
        let store = Arc::clone(self);
        let deleted = tokio::task::spawn_blocking(move || store.delete_files(code)).await.map_err(|e| e.to_string())?;
        self.tell();
        deleted
    }

    fn delete_files(&self, code: &'static str) -> Result<(), String> {
        self.write_removed();
        let mut state = self.state();
        let files_of = |wanted: &dyn Fn(&Direction) -> bool| -> HashSet<&'static str> {
            self.directions.iter().filter(|d| wanted(d)).flat_map(Direction::files).map(|f| f.sha256.as_str()).collect()
        };
        let kept = files_of(&|d| d.language() != code && state.has(d));
        let doomed = files_of(&|d| d.language() == code);
        let mut outcome = Ok(());
        for sha in doomed.difference(&kept) {
            match std::fs::remove_file(self.folder.join(sha)) {
                Err(e) if e.kind() != std::io::ErrorKind::NotFound => outcome = Err(e.to_string()),
                _ => {
                    state.present.remove(sha);
                    state.trusted.remove(sha);
                }
            }
        }
        outcome
    }

    fn allow(&self, codes: impl Iterator<Item = &'static str>) {
        let changed = {
            let mut state = self.state();
            codes.fold(false, |changed, code| {
                state.failures.retain(|key, _| language_of(key) != code);
                state.removed.remove(code) || changed
            })
        };
        if changed {
            self.write_removed();
        }
    }

    fn write_removed(&self) {
        let removed = self.state().removed.clone();
        let written = std::fs::create_dir_all(&self.folder)
            .and_then(|()| std::fs::write(self.folder.join(REMOVED), serde_json::to_vec(&removed).unwrap_or_default()));
        if let Err(e) = written {
            log::warn!("[ChatTranslate] removed languages not saved: {e}");
        }
    }

    /// Joins the download of a direction, or starts it. It runs on its own, so a window that
    /// closes does not stop it.
    fn start(self: &Arc<Self>, direction: &'static Direction) -> watch::Receiver<Done> {
        let mut state = self.state();
        if let Some(download) = state.downloads.get(&key(direction)) {
            return download.done.clone();
        }
        let (tell_done, done) = watch::channel(None);
        let (cancel, mut cancelled) = watch::channel(false);
        state.wanted.entry(direction.language()).or_default().insert(key(direction));
        state.downloads.insert(key(direction), Download { received: 0, done: done.clone(), cancel });
        drop(state);
        let store = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            let watched = cancelled.clone();
            let outcome = tokio::select! {
                outcome = store.download(direction, &watched) => outcome,
                _ = cancelled.wait_for(|stop| *stop) => Err(Reason::Cancelled),
            };
            store.settle(direction, outcome);
            let _ = tell_done.send(Some(outcome));
            store.tell();
        });
        done
    }

    fn settle(&self, direction: &'static Direction, outcome: Result<(), Reason>) {
        let mut state = self.state();
        state.downloads.remove(&key(direction));
        match outcome {
            Ok(()) => {
                state.failures.remove(&key(direction));
                let code = direction.language();
                let complete = state.wanted.get(code).is_none_or(|wanted| {
                    self.directions.iter().filter(|d| wanted.contains(&key(d))).all(|d| state.has(d))
                });
                if complete {
                    state.rooms.remove(code);
                }
            }
            Err(Reason::Cancelled) => {}
            Err(reason) => {
                let times = state.failures.get(&key(direction)).map_or(0, |f| f.times) + 1;
                log::warn!("[ChatTranslate] {} to {} not downloaded: {reason:?}", direction.from, direction.to);
                state.failures.insert(key(direction), Failure { reason, at: Instant::now(), times });
            }
        }
    }

    async fn download(self: &Arc<Self>, direction: &'static Direction, cancelled: &watch::Receiver<bool>) -> Result<(), Reason> {
        let mut before = 0;
        for file in direction.files() {
            if !self.state().present.contains_key(file.sha256.as_str()) {
                let packed = self.fetch(direction, file, before).await?;
                let (store, cancelled) = (Arc::clone(self), cancelled.clone());
                tokio::task::spawn_blocking(move || store.install(file, &packed, &cancelled)).await.map_err(|_| Reason::BadFile)??;
            }
            before += file.packed;
        }
        Ok(())
    }

    async fn fetch(self: &Arc<Self>, direction: &'static Direction, file: &ModelFile, before: u64) -> Result<Vec<u8>, Reason> {
        let url = format!("{}{}.zst", self.source, file.sha256);
        let store = Arc::clone(self);
        let total = direction.packed();
        let step = |bytes: u64| bytes * 20 / total;
        let progress = move |bytes: usize| {
            let now = before + bytes as u64;
            let moved = store.state().downloads.get_mut(&key(direction)).is_some_and(|download| {
                let moved = step(now) != step(download.received);
                download.received = now;
                moved
            });
            if moved {
                store.tell();
            }
        };
        let client = crate::services::http::client();
        let fetched = fetch_resumable_with(client, &url, file.packed as usize, PATIENCE, &progress).await;
        fetched.map(|(bytes, _)| bytes).map_err(|stop| match stop {
            FetchStop::Unreachable(_) | FetchStop::RefusedByRelay(_) | FetchStop::GaveUp { .. } => Reason::Offline,
            FetchStop::Refused(_) | FetchStop::TooLarge(_) => Reason::BadFile,
        })
    }

    fn install(&self, file: &'static ModelFile, packed: &[u8], cancelled: &watch::Receiver<bool>) -> Result<(), Reason> {
        let plain = unpack(packed, file)?;
        std::fs::create_dir_all(&self.folder).map_err(disk)?;
        #[cfg(target_os = "ios")]
        crate::services::token_vault::exclude_from_backup(&self.folder);
        let partial = self.folder.join(format!("{}.part", uuid::Uuid::new_v4()));
        let partial = scopeguard::guard(partial, |partial| {
            let _ = std::fs::remove_file(partial);
        });
        std::fs::write(&*partial, &plain).map_err(disk)?;
        let mut state = self.state();
        if *cancelled.borrow() {
            return Err(Reason::Cancelled);
        }
        if !state.present.contains_key(file.sha256.as_str()) {
            std::fs::rename(&*partial, self.folder.join(&file.sha256)).map_err(disk)?;
            state.present.insert(&file.sha256, file.size);
            state.trusted.insert(&file.sha256);
        }
        Ok(())
    }

    /// Loads the engine for a direction, checking each file against its hash the first time
    /// it is used in a run. A file that does not match is deleted, so it is fetched again.
    pub fn load(&self, direction: &'static Direction) -> Result<Box<dyn Translate>, Reason> {
        let model = self.trusted_bytes(&direction.model)?;
        let src = self.trusted_bytes(&direction.src)?;
        let trg = self.trusted_bytes(&direction.trg)?;
        let engine = fxtranslate::engine::Engine::from_bytes(&model, &src, &trg).map_err(|e| {
            log::warn!("[ChatTranslate] {} to {} does not load: {e}", direction.from, direction.to);
            Reason::Engine
        })?;
        Ok(Box::new(Firefox(engine)))
    }

    fn trusted_bytes(&self, file: &'static ModelFile) -> Result<Vec<u8>, Reason> {
        let path = self.folder.join(&file.sha256);
        let bytes = match std::fs::read(&path) {
            Ok(bytes) => bytes,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Vec::new(),
            Err(e) => {
                log::warn!("[ChatTranslate] {} can't be read: {e}", path.display());
                return Err(Reason::DiskRefused);
            }
        };
        let trusted = self.state().trusted.contains(file.sha256.as_str());
        if bytes.len() as u64 == file.size && (trusted || sha256(&bytes) == file.sha256) {
            self.state().trusted.insert(&file.sha256);
            return Ok(bytes);
        }
        log::warn!("[ChatTranslate] {} is damaged; it will be downloaded again", path.display());
        let _ = std::fs::remove_file(&path);
        let mut state = self.state();
        state.present.remove(file.sha256.as_str());
        state.trusted.remove(file.sha256.as_str());
        Err(Reason::BadFile)
    }
}

struct Firefox(fxtranslate::engine::Engine);

impl Translate for Firefox {
    fn translate(&self, text: &str) -> String {
        self.0.translate_long(text)
    }
}

async fn finished(mut done: watch::Receiver<Done>) -> Result<(), Reason> {
    let outcome = done.wait_for(Option::is_some).await;
    outcome.ok().and_then(|outcome| *outcome).unwrap_or(Err(Reason::Cancelled))
}

fn unpack(packed: &[u8], file: &ModelFile) -> Result<Vec<u8>, Reason> {
    let mut plain = Vec::with_capacity(file.size as usize);
    let decoder = ruzstd::decoding::StreamingDecoder::new(packed).map_err(|_| Reason::BadFile)?;
    decoder.take(file.size + 1).read_to_end(&mut plain).map_err(|_| Reason::BadFile)?;
    if plain.len() as u64 == file.size && sha256(&plain) == file.sha256 {
        Ok(plain)
    } else {
        Err(Reason::BadFile)
    }
}

fn sha256(bytes: &[u8]) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

fn disk(error: std::io::Error) -> Reason {
    if error.kind() == std::io::ErrorKind::StorageFull {
        Reason::DiskFull
    } else {
        Reason::DiskRefused
    }
}

pub fn folder() -> Option<PathBuf> {
    crate::services::cache_service::get_app_data_dir().ok().map(|dir| dir.join("translate"))
}

#[cfg(test)]
mod tests;
