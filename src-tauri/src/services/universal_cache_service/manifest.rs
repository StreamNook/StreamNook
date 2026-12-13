//! The cache manifest as it is held in memory and as it is written to disk.
//!
//! In memory a cached file's entry is a small struct (`FileEntry`) rather than
//! the JSON it is written as; any entry that does not have that exact shape
//! (badge metadata, an older record) is kept whole.
//!
//! On disk there are two files. `manifest.json` holds every entry in the format
//! every version has written, plus the name of the journal that belongs to it.
//! `manifest.journal` holds what changed since: a first line with that name,
//! then one JSON line per change. A flush appends its changes as one block; once
//! the journal has grown large the whole manifest is written again under a new
//! name, which makes the old journal void. A crash therefore leaves either the
//! old manifest with its journal or the new manifest alone, and a last line cut
//! short is skipped.

use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io::{Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::Arc;

use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

use super::{expired, CacheMetadata, CacheType, UniversalCacheEntry, UniversalCacheManifest, CACHE_VERSION};

/// `source` of every cached file's entry.
pub(super) const FILE_SOURCE: &str = "universal_file";

const SECS_PER_DAY: u64 = 24 * 60 * 60;

/// Folders kept for sharing between entries. A cache has one per cache type; the
/// limit only bounds what a damaged manifest can add.
const MAX_SHARED_FOLDERS: usize = 32;

/// A journal smaller than this never causes the manifest to be written again.
const JOURNAL_MIN_BYTES: u64 = 1024 * 1024;

/// The number of `at` (seconds since the epoch) in days.
pub(super) fn day_of(at: u64) -> u32 {
    u32::try_from(at / SECS_PER_DAY).unwrap_or(u32::MAX) & DAY_BITS
}

/// The folder of `path`, with its separator, and the file name.
fn split_path(path: &str) -> Option<(&str, &str)> {
    let name_at = path.rfind(['/', '\\'])? + 1;
    Some(path.split_at(name_at))
}

/// The name of the folder that holds `path`, and the file name.
pub(super) fn file_place(path: &str) -> Option<(&str, &str)> {
    let (folder, name) = split_path(path)?;
    let folder = folder.trim_end_matches(['/', '\\']);
    Some((folder.rsplit(['/', '\\']).next().unwrap_or(folder), name))
}

const DAY_BITS: u32 = (1 << 30) - 1;
/// Set while a window may hold this file's path, for this run only.
const HANDED_OUT: u32 = 1 << 30;
/// Set while the day is newer than the one on disk.
const UNSAVED: u32 = 1 << 31;

/// The entry of one cached file. Its id is the key it is stored under.
pub(super) struct FileEntry {
    folder: Arc<str>,
    /// The file name, then the URL it came from.
    text: Box<str>,
    stored_at: u64,
    expiry_days: u32,
    /// The day the file was last used (0 when never since it was stored), with
    /// `HANDED_OUT` and `UNSAVED`. Changed under the manifest's read lock by
    /// lookups, and under its write lock by everything else.
    used: AtomicU32,
    name_len: u16,
    cache_type: CacheType,
}

impl FileEntry {
    fn name(&self) -> &str {
        &self.text[..usize::from(self.name_len)]
    }

    fn url(&self) -> &str {
        &self.text[usize::from(self.name_len)..]
    }

    fn path(&self) -> String {
        [&*self.folder, self.name()].concat()
    }

    fn stamp(&self) -> Option<u32> {
        Some(self.used.load(Ordering::Relaxed) & DAY_BITS).filter(|day| *day != 0)
    }

    /// A file with no stamp counts as used on the day it was stored.
    fn used_day(&self) -> u32 {
        self.stamp().unwrap_or_else(|| day_of(self.stored_at))
    }

    /// Notes that the file's path was handed to a window `today`. Returns
    /// whether the day on disk is now out of date.
    fn mark_used(&self, today: u32) -> bool {
        if self.used_day() == today {
            self.used.fetch_or(HANDED_OUT, Ordering::Relaxed);
            return false;
        }
        self.used.store(today | HANDED_OUT | UNSAVED, Ordering::Relaxed);
        true
    }

    /// The day to write, when it is not on disk yet.
    fn take_unsaved_day(&mut self) -> Option<u32> {
        let used = self.used.get_mut();
        let unsaved = *used & UNSAVED != 0;
        *used &= !UNSAVED;
        unsaved.then_some(*used & DAY_BITS)
    }

    fn wire<'a>(&'a self, key: &'a str) -> WireFile<'a> {
        WireFile {
            id: key.into(),
            cache_type: self.cache_type.clone(),
            data: WireData {
                local_path: self.path().into(),
                url: self.url().into(),
                file_name: self.name().into(),
            },
            metadata: WireMetadata {
                timestamp: self.stored_at,
                expiry_days: self.expiry_days,
                source: FILE_SOURCE.into(),
                version: CACHE_VERSION,
            },
            used: self.stamp(),
        }
    }

    fn to_entry(&self, key: &str) -> UniversalCacheEntry {
        UniversalCacheEntry {
            id: key.to_string(),
            cache_type: self.cache_type.clone(),
            data: serde_json::json!({
                "local_path": self.path(),
                "url": self.url(),
                "file_name": self.name(),
            }),
            metadata: CacheMetadata {
                timestamp: self.stored_at,
                expiry_days: self.expiry_days,
                source: FILE_SOURCE.to_string(),
                version: CACHE_VERSION,
            },
            position: None,
        }
    }
}

/// A cached file's entry as it is written, which is the shape every version has
/// written, plus `used`. Anything else in the entry makes it unreadable as this,
/// and it is then kept whole.
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct WireFile<'a> {
    #[serde(borrow)]
    id: Cow<'a, str>,
    cache_type: CacheType,
    #[serde(borrow)]
    data: WireData<'a>,
    #[serde(borrow)]
    metadata: WireMetadata<'a>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    used: Option<u32>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct WireData<'a> {
    #[serde(borrow)]
    local_path: Cow<'a, str>,
    #[serde(borrow)]
    url: Cow<'a, str>,
    #[serde(borrow)]
    file_name: Cow<'a, str>,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct WireMetadata<'a> {
    timestamp: u64,
    expiry_days: u32,
    #[serde(borrow)]
    source: Cow<'a, str>,
    version: u32,
}

impl<'a> WireFile<'a> {
    fn of(entry: &'a UniversalCacheEntry) -> Option<Self> {
        let data = entry.data.as_object().filter(|data| data.len() == 3)?;
        let text = |name: &str| data.get(name).and_then(|v| v.as_str()).map(Cow::Borrowed);
        if entry.position.is_some() {
            return None;
        }
        Some(WireFile {
            id: entry.id.as_str().into(),
            cache_type: entry.cache_type.clone(),
            data: WireData { local_path: text("local_path")?, url: text("url")?, file_name: text("file_name")? },
            metadata: WireMetadata {
                timestamp: entry.metadata.timestamp,
                expiry_days: entry.metadata.expiry_days,
                source: entry.metadata.source.as_str().into(),
                version: entry.metadata.version,
            },
            used: None,
        })
    }
}

/// One manifest entry in memory.
pub(super) enum Held {
    File(FileEntry),
    Data(Box<UniversalCacheEntry>),
}

impl Held {
    pub(super) fn to_entry(&self, key: &str) -> UniversalCacheEntry {
        match self {
            Held::File(file) => file.to_entry(key),
            Held::Data(entry) => UniversalCacheEntry::clone(entry),
        }
    }

    /// The entry, when it is kept whole.
    pub(super) fn as_data(&self) -> Option<&UniversalCacheEntry> {
        match self {
            Held::File(_) => None,
            Held::Data(entry) => Some(entry),
        }
    }

    pub(super) fn cache_type(&self) -> &CacheType {
        match self {
            Held::File(file) => &file.cache_type,
            Held::Data(entry) => &entry.cache_type,
        }
    }

    pub(super) fn source(&self) -> &str {
        match self {
            Held::File(_) => FILE_SOURCE,
            Held::Data(entry) => &entry.metadata.source,
        }
    }

    pub(super) fn stored_at(&self) -> u64 {
        match self {
            Held::File(file) => file.stored_at,
            Held::Data(entry) => entry.metadata.timestamp,
        }
    }

    pub(super) fn is_expired_at(&self, now: u64) -> bool {
        match self {
            Held::File(file) => expired(file.stored_at, file.expiry_days, now),
            Held::Data(entry) => expired(entry.metadata.timestamp, entry.metadata.expiry_days, now),
        }
    }

    pub(super) fn url(&self) -> Option<&str> {
        match self {
            Held::File(file) => Some(file.url()),
            Held::Data(entry) => entry.data.get("url").and_then(|u| u.as_str()),
        }
    }

    /// The path of the file the entry names, if it names one.
    pub(super) fn file_path(&self) -> Option<String> {
        match self {
            Held::File(file) => Some(file.path()),
            Held::Data(entry) => super::entry_file_path(entry).map(str::to_string),
        }
    }

    /// The name of the folder the entry's file sits in, and the file's name.
    pub(super) fn file_place(&self) -> Option<(&str, &str)> {
        match self {
            Held::File(file) => {
                let folder = file.folder.trim_end_matches(['/', '\\']);
                Some((folder.rsplit(['/', '\\']).next().unwrap_or(folder), file.name()))
            }
            Held::Data(entry) => super::entry_file_path(entry).and_then(file_place),
        }
    }

    /// The day the file was last used.
    pub(super) fn used_day(&self) -> u32 {
        match self {
            Held::File(file) => file.used_day(),
            Held::Data(entry) => day_of(entry.metadata.timestamp),
        }
    }

    /// Whether a window was given the file's path during this run.
    pub(super) fn was_handed_out(&self) -> bool {
        match self {
            Held::File(file) => file.used.load(Ordering::Relaxed) & HANDED_OUT != 0,
            Held::Data(_) => false,
        }
    }
}

/// The manifest file the entries in memory were last written to.
#[derive(Clone)]
pub(super) struct Base {
    /// Name shared by the manifest file and its journal.
    pub(super) generation: String,
    pub(super) manifest_len: u64,
    pub(super) journal_len: u64,
    /// `last_sync` as it is on disk.
    pub(super) last_sync: Option<u64>,
}

impl Base {
    /// Whether the journal has room for `more` bytes before the whole manifest
    /// should be written again.
    pub(super) fn journal_takes(&self, more: usize) -> bool {
        self.journal_len + more as u64 <= JOURNAL_MIN_BYTES.max(self.manifest_len / 2)
    }
}

/// What changed since the last flush.
pub(super) struct Unsaved {
    changed: HashSet<Box<str>>,
    /// Files whose last-used day changed and nothing else, by that day.
    used: BTreeMap<u32, Vec<Box<str>>>,
}

/// The manifest's entries. Every change is noted until a flush takes it, so no
/// caller has to say what it changed.
#[derive(Default)]
pub(super) struct Entries {
    map: HashMap<Box<str>, Held>,
    folders: Vec<Arc<str>>,
    changed: HashSet<Box<str>>,
    /// Whether any file has a last-used day that is not on disk.
    stamped: AtomicBool,
    /// `None` until the entries are on disk with a journal beside them. The next
    /// flush then writes the whole manifest.
    pub(super) base: Option<Base>,
}

impl Entries {
    pub(super) fn len(&self) -> usize {
        self.map.len()
    }

    pub(super) fn is_empty(&self) -> bool {
        self.map.is_empty()
    }

    pub(super) fn get(&self, key: &str) -> Option<&Held> {
        self.map.get(key)
    }

    pub(super) fn contains_key(&self, key: &str) -> bool {
        self.map.contains_key(key)
    }

    pub(super) fn iter(&self) -> impl Iterator<Item = (&str, &Held)> {
        self.map.iter().map(|(key, held)| (&**key, held))
    }

    pub(super) fn values(&self) -> impl Iterator<Item = &Held> {
        self.map.values()
    }

    pub(super) fn into_entries(self) -> impl Iterator<Item = (String, UniversalCacheEntry)> {
        self.map.into_iter().map(|(key, held)| {
            let entry = match held {
                Held::File(file) => file.to_entry(&key),
                Held::Data(entry) => *entry,
            };
            (key.into_string(), entry)
        })
    }

    pub(super) fn insert(&mut self, key: String, entry: UniversalCacheEntry) -> Option<Held> {
        let key = key.into_boxed_str();
        let compact = WireFile::of(&entry).and_then(|wire| self.compact(&key, &wire));
        let held = match compact {
            Some(file) => Held::File(file),
            None => Held::Data(Box::new(entry)),
        };
        self.changed.insert(key.clone());
        self.map.insert(key, held)
    }

    pub(super) fn remove(&mut self, key: &str) -> Option<Held> {
        let (key, held) = self.map.remove_entry(key)?;
        self.changed.insert(key);
        Some(held)
    }

    /// Sets the position of an entry that is kept whole; a cached file has none.
    pub(super) fn set_position(&mut self, key: &str, position: u32) {
        if let Some(Held::Data(entry)) = self.map.get_mut(key) {
            if entry.position != Some(position) {
                entry.position = Some(position);
                self.changed.insert(key.into());
            }
        }
    }

    /// Notes that the path of `held`, one of these entries, was handed to a
    /// window `today`. It reaches the disk with the next flush.
    pub(super) fn mark_used(&self, held: &Held, today: u32) {
        if let Held::File(file) = held {
            if file.mark_used(today) {
                self.stamped.store(true, Ordering::Relaxed);
            }
        }
    }

    /// Gives back the room that entries no longer here took.
    pub(super) fn shrink(&mut self) {
        self.map.shrink_to_fit();
    }

    pub(super) fn has_unsaved_days(&self) -> bool {
        self.stamped.load(Ordering::Relaxed)
    }

    pub(super) fn take_unsaved(&mut self) -> Unsaved {
        let changed = std::mem::take(&mut self.changed);
        let mut used: BTreeMap<u32, Vec<Box<str>>> = BTreeMap::new();
        if std::mem::take(self.stamped.get_mut()) {
            for (key, held) in &mut self.map {
                let Held::File(file) = held else {
                    continue;
                };
                if let Some(day) = file.take_unsaved_day().filter(|_| !changed.contains(key)) {
                    used.entry(day).or_default().push(key.clone());
                }
            }
        }
        Unsaved { changed, used }
    }

    fn shared_folder(&mut self, folder: &str) -> Arc<str> {
        if let Some(known) = self.folders.iter().find(|known| ***known == *folder) {
            return known.clone();
        }
        let fresh: Arc<str> = folder.into();
        if self.folders.len() < MAX_SHARED_FOLDERS {
            self.folders.push(fresh.clone());
        }
        fresh
    }

    /// `wire` as a `FileEntry`, when writing that entry back gives `wire` again.
    fn compact(&mut self, key: &str, wire: &WireFile) -> Option<FileEntry> {
        let (folder, name) = split_path(&wire.data.local_path)?;
        let exact = wire.id == key
            && wire.metadata.source == FILE_SOURCE
            && wire.metadata.version == CACHE_VERSION
            && wire.data.file_name == name;
        if !exact {
            return None;
        }
        Some(FileEntry {
            name_len: u16::try_from(name.len()).ok()?,
            folder: self.shared_folder(folder),
            text: [name, &*wire.data.url].concat().into_boxed_str(),
            stored_at: wire.metadata.timestamp,
            expiry_days: wire.metadata.expiry_days,
            used: AtomicU32::new(wire.used.unwrap_or(0) & DAY_BITS),
            cache_type: wire.cache_type.clone(),
        })
    }

    /// Puts an entry read from disk in place, without noting a change. Returns
    /// whether this build can read it.
    fn place(&mut self, key: &str, raw: &RawValue) -> bool {
        let file = serde_json::from_str::<WireFile>(raw.get()).ok().and_then(|wire| self.compact(key, &wire));
        let held = match file {
            Some(file) => Held::File(file),
            None => match serde_json::from_str::<UniversalCacheEntry>(raw.get()) {
                Ok(entry) => Held::Data(Box::new(entry)),
                Err(_) => return false,
            },
        };
        self.map.insert(key.into(), held);
        true
    }
}

impl FromIterator<(String, UniversalCacheEntry)> for Entries {
    fn from_iter<I: IntoIterator<Item = (String, UniversalCacheEntry)>>(entries: I) -> Self {
        let mut held = Entries::default();
        for (key, entry) in entries {
            held.insert(key, entry);
        }
        held
    }
}

impl<'de> Deserialize<'de> for Entries {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Ok(HashMap::<String, UniversalCacheEntry>::deserialize(deserializer)?.into_iter().collect())
    }
}

/// Entries this build cannot read, as they were.
pub(super) type Foreign = Vec<(String, serde_json::Value)>;

fn set_aside(foreign: &mut Foreign, key: String, raw: &RawValue) {
    if let Ok(value) = serde_json::from_str(raw.get()) {
        foreign.retain(|(known, _)| *known != key);
        foreign.push((key, value));
    }
}

/// A manifest's `entries`, read one at a time: each converts as it is read, and
/// one this build cannot read is set aside instead of failing the whole file.
#[derive(Default)]
struct LenientEntries {
    known: Entries,
    foreign: Foreign,
}

impl<'de> Deserialize<'de> for LenientEntries {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        struct EntriesVisitor;
        impl<'de> serde::de::Visitor<'de> for EntriesVisitor {
            type Value = LenientEntries;
            fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
                f.write_str("a map of cache entries")
            }
            fn visit_map<A: serde::de::MapAccess<'de>>(self, mut map: A) -> Result<LenientEntries, A::Error> {
                let mut out = LenientEntries::default();
                while let Some((key, raw)) = map.next_entry::<String, &'de RawValue>()? {
                    if !out.known.place(&key, raw) {
                        set_aside(&mut out.foreign, key, raw);
                    }
                }
                Ok(out)
            }
        }
        deserializer.deserialize_map(EntriesVisitor)
    }
}

#[derive(Deserialize)]
struct LenientManifest {
    version: u32,
    last_sync: Option<u64>,
    #[serde(default)]
    journal: Option<String>,
    #[serde(default)]
    entries: LenientEntries,
}

/// Read a manifest, setting aside any entry this build cannot read.
pub(super) fn parse_manifest(json: &str) -> serde_json::Result<(UniversalCacheManifest, Foreign)> {
    let raw: LenientManifest = serde_json::from_str(json)?;
    let mut entries = raw.entries.known;
    entries.base = raw.journal.map(|generation| Base {
        generation,
        manifest_len: json.len() as u64,
        journal_len: 0,
        last_sync: raw.last_sync,
    });
    Ok((UniversalCacheManifest { version: raw.version, last_sync: raw.last_sync, entries }, raw.entries.foreign))
}

/// `entries` as written: this build's entries, then each set-aside one it has
/// no entry for under the same key, without building a second map.
struct EntriesOut<'a> {
    known: &'a Entries,
    foreign: &'a [(String, serde_json::Value)],
}

impl Serialize for EntriesOut<'_> {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        use serde::ser::SerializeMap;
        let extra = self.foreign.iter().filter(|(k, _)| !self.known.contains_key(k)).count();
        let mut map = serializer.serialize_map(Some(self.known.len() + extra))?;
        for (key, held) in self.known.iter() {
            match held {
                Held::File(file) => map.serialize_entry(key, &file.wire(key))?,
                Held::Data(entry) => map.serialize_entry(key, &**entry)?,
            }
        }
        for (k, v) in self.foreign {
            if !self.known.contains_key(k) {
                map.serialize_entry(k, v)?;
            }
        }
        map.end()
    }
}

/// `journal` comes before the entries, so it can be read from the file's head.
#[derive(Serialize)]
struct ManifestOut<'a> {
    version: u32,
    last_sync: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    journal: Option<&'a str>,
    entries: EntriesOut<'a>,
}

fn manifest_out<'a>(
    manifest: &'a UniversalCacheManifest,
    foreign: &'a [(String, serde_json::Value)],
    journal: Option<&'a str>,
) -> ManifestOut<'a> {
    ManifestOut {
        version: manifest.version,
        last_sync: manifest.last_sync,
        journal,
        entries: EntriesOut { known: &manifest.entries, foreign },
    }
}

/// The manifest as written to disk, with the set-aside entries back in, named
/// `journal` when a journal will belong to it.
pub(super) fn encode_manifest(
    manifest: &UniversalCacheManifest,
    foreign: &[(String, serde_json::Value)],
    journal: Option<&str>,
) -> serde_json::Result<Vec<u8>> {
    serde_json::to_vec(&manifest_out(manifest, foreign, journal))
}

/// The manifest indented for a person or a diff to read.
pub(super) fn encode_readable(manifest: &UniversalCacheManifest) -> serde_json::Result<String> {
    serde_json::to_string_pretty(&manifest_out(manifest, &[], None))
}

/// Whether the manifest at `path` is the one named `generation`.
pub(super) fn manifest_is(path: &Path, generation: &str) -> bool {
    let mut head = Vec::new();
    let read = fs::File::open(path).and_then(|file| file.take(256).read_to_end(&mut head));
    let name = format!("\"journal\":\"{generation}\"");
    read.is_ok() && head.windows(name.len()).any(|w| w == name.as_bytes())
}

#[derive(Serialize)]
struct PutLine<'a, E> {
    put: (&'a str, E),
}

#[derive(Serialize)]
struct DelLine<'a> {
    del: &'a str,
}

#[derive(Serialize)]
struct UsedLine<'a> {
    used: (u32, &'a [Box<str>]),
}

#[derive(Serialize)]
struct SyncLine {
    last_sync: Option<u64>,
}

/// One line of the journal, whichever of them it is.
#[derive(Deserialize)]
struct JournalLine<'a> {
    #[serde(default)]
    base: Option<String>,
    #[serde(default, borrow)]
    put: Option<(String, &'a RawValue)>,
    #[serde(default)]
    del: Option<String>,
    #[serde(default)]
    used: Option<(u32, Vec<String>)>,
    #[serde(default)]
    last_sync: Option<u64>,
}

fn push_line<T: Serialize>(block: &mut Vec<u8>, line: &T) -> serde_json::Result<()> {
    serde_json::to_writer(&mut *block, line)?;
    block.push(b'\n');
    Ok(())
}

/// The journal lines that bring a manifest holding everything but `unsaved` up
/// to `manifest`. Each line states what is true now, so one read twice does no
/// harm.
pub(super) fn encode_changes(
    manifest: &UniversalCacheManifest,
    unsaved: &Unsaved,
    sync_on_disk: Option<u64>,
) -> serde_json::Result<Vec<u8>> {
    let mut block = Vec::new();
    for key in &unsaved.changed {
        let key: &str = key;
        match manifest.entries.get(key) {
            Some(Held::File(file)) => push_line(&mut block, &PutLine { put: (key, file.wire(key)) })?,
            Some(Held::Data(entry)) => push_line(&mut block, &PutLine { put: (key, &**entry) })?,
            None => push_line(&mut block, &DelLine { del: key })?,
        }
    }
    for (day, keys) in &unsaved.used {
        push_line(&mut block, &UsedLine { used: (*day, keys.as_slice()) })?;
    }
    if manifest.last_sync != sync_on_disk {
        push_line(&mut block, &SyncLine { last_sync: manifest.last_sync })?;
    }
    Ok(block)
}

/// Appends `block` to the journal named `generation` at `path` in one write,
/// starting the file over when it is another manifest's, and returns its length.
pub(super) fn append_journal(path: &Path, generation: &str, block: &[u8]) -> std::io::Result<u64> {
    let header = format!("{{\"base\":\"{generation}\"}}\n").into_bytes();
    let mut head = vec![0_u8; header.len()];
    let ours = fs::File::open(path).and_then(|mut file| file.read_exact(&mut head)).is_ok() && head == header;
    let (mut file, bytes) = if ours {
        (fs::OpenOptions::new().append(true).open(path)?, block.to_vec())
    } else {
        (fs::File::create(path)?, [header.as_slice(), block].concat())
    };
    file.write_all(&bytes)?;
    file.sync_data()?;
    Ok(file.metadata()?.len())
}

/// Applies the journal in `bytes` to `manifest`, when it is that manifest's. A
/// line cut short or damaged is skipped, and the next flush then writes the whole
/// manifest, so nothing is ever appended behind it.
pub(super) fn replay_journal(manifest: &mut UniversalCacheManifest, foreign: &mut Foreign, bytes: &[u8]) {
    let Some(generation) = manifest.entries.base.as_ref().map(|base| base.generation.clone()) else {
        return;
    };
    let whole = bytes.iter().rposition(|b| *b == b'\n').map_or(0, |at| at + 1);
    let mut lines = bytes[..whole].split(|b| *b == b'\n');
    let header = lines.next().and_then(|line| serde_json::from_slice::<JournalLine>(line).ok());
    if header.and_then(|line| line.base).as_ref() != Some(&generation) {
        return;
    }
    let mut damaged = whole != bytes.len();
    for line in lines.filter(|line| !line.is_empty()) {
        match serde_json::from_slice::<JournalLine>(line) {
            Ok(line) => apply_line(manifest, foreign, line),
            Err(_) => damaged = true,
        }
    }
    let on_disk = manifest.last_sync;
    manifest.entries.base = manifest.entries.base.take().filter(|_| !damaged).map(|base| Base {
        journal_len: bytes.len() as u64,
        last_sync: on_disk,
        ..base
    });
}

fn apply_line(manifest: &mut UniversalCacheManifest, foreign: &mut Foreign, line: JournalLine) {
    if let Some((key, raw)) = line.put {
        if !manifest.entries.place(&key, raw) {
            set_aside(foreign, key, raw);
        }
    }
    if let Some(key) = line.del {
        manifest.entries.map.remove(key.as_str());
    }
    if let Some((day, keys)) = line.used {
        for key in keys {
            if let Some(Held::File(file)) = manifest.entries.map.get_mut(key.as_str()) {
                *file.used.get_mut() = day & DAY_BITS;
            }
        }
    }
    if line.last_sync.is_some() {
        manifest.last_sync = line.last_sync;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FOLDER: &str = "C:\\Users\\someone\\AppData\\Local\\StreamNook\\cache\\universal\\emotes\\";

    fn file_entry(id: &str, url: &str, name: &str) -> UniversalCacheEntry {
        UniversalCacheEntry {
            id: format!("file:{id}"),
            cache_type: CacheType::Emote,
            data: serde_json::json!({ "local_path": format!("{FOLDER}{name}"), "url": url, "file_name": name }),
            metadata: CacheMetadata {
                timestamp: 1_793_654_851,
                expiry_days: 7,
                source: FILE_SOURCE.into(),
                version: CACHE_VERSION,
            },
            position: None,
        }
    }

    fn seventv(i: usize) -> UniversalCacheEntry {
        let id = format!("01KV8KXZV6GSGW98G295R{i:05}");
        file_entry(
            &format!("{id}@1x"),
            &format!("https://cdn.7tv.app/emote/{id}/1x.webp"),
            &format!("{id}@1x-a4aae68b.webp"),
        )
    }

    fn twitch(i: usize) -> UniversalCacheEntry {
        let id = format!("emotesv2_952aea70d2d24d1b842a7d7b01f{i:05}");
        file_entry(
            &format!("twitch-{id}"),
            &format!("https://static-cdn.jtvnw.net/emoticons/v2/{id}/default/dark/3.0"),
            &format!("twitch-{id}-c862b533.gif"),
        )
    }

    fn manifest_with(entries: impl IntoIterator<Item = UniversalCacheEntry>) -> UniversalCacheManifest {
        UniversalCacheManifest {
            version: CACHE_VERSION,
            last_sync: Some(5),
            entries: entries.into_iter().map(|e| (e.id.clone(), e)).collect(),
        }
    }

    fn as_json(entry: &UniversalCacheEntry) -> serde_json::Value {
        serde_json::to_value(entry).unwrap()
    }

    #[test]
    fn an_entry_takes_under_400_bytes_of_memory() {
        const COUNT: usize = 1500;
        const ALLOCATION: usize = 16;
        for make in [seventv as fn(usize) -> UniversalCacheEntry, twitch] {
            let entries = manifest_with((0..COUNT).map(make)).entries;
            assert_eq!(entries.folders.len(), 1, "one folder is shared");
            let slots = entries.map.capacity() * 8 / 7 * (std::mem::size_of::<(Box<str>, Held)>() + 1);
            let text: usize = entries
                .map
                .iter()
                .map(|(key, held)| match held {
                    Held::File(file) => key.len() + file.text.len() + 2 * ALLOCATION,
                    Held::Data(_) => panic!("a cached file is held compactly"),
                })
                .sum();
            let each = (slots + text) / COUNT;
            assert!(each < 400, "{each} bytes an entry");
        }
    }

    #[test]
    fn a_manifest_every_version_wrote_is_read_and_written_back_the_same() {
        let file = as_json(&twitch(1));
        let badge = serde_json::json!({
            "id": "metadata:x", "cache_type": "badge", "position": 3,
            "data": { "date_added": "1 March 2026" },
            "metadata": { "timestamp": 9, "expiry_days": 0, "source": "badgebase", "version": 1 },
        });
        let mut odd = as_json(&seventv(2));
        odd["data"]["extra"] = serde_json::json!(true);
        let usual = seventv(4).id;
        let mut old = serde_json::json!({
            "version": 1, "last_sync": 77,
            "entries": { "file:a-key-of-its-own": file, "metadata:x": badge, "file:odd": odd },
        });
        old["entries"][usual.as_str()] = as_json(&seventv(4));

        let (manifest, foreign) = parse_manifest(&old.to_string()).unwrap();
        assert!(foreign.is_empty());
        assert_eq!(manifest.entries.len(), 4);
        assert!(manifest.entries.get(&usual).unwrap().as_data().is_none(), "a cached file is held compactly");
        assert!(manifest.entries.base.is_none(), "a manifest without a journal name has none");
        let again: serde_json::Value = serde_json::from_slice(&encode_manifest(&manifest, &[], None).unwrap()).unwrap();
        assert_eq!(again, old);
    }

    #[test]
    fn a_journal_brings_the_manifest_up_to_date() {
        let start = manifest_with([seventv(1), seventv(2), seventv(3)]);
        let json = encode_manifest(&start, &[], Some("g1")).unwrap();
        let read = || parse_manifest(std::str::from_utf8(&json).unwrap()).unwrap();

        let (mut now, _) = read();
        now.entries.take_unsaved();
        now.entries.insert(twitch(9).id, twitch(9));
        now.entries.remove(&seventv(2).id).unwrap();
        now.entries.mark_used(now.entries.get(&seventv(3).id).unwrap(), 20_900);
        now.last_sync = Some(6);
        let unsaved = now.entries.take_unsaved();
        let block = encode_changes(&now, &unsaved, Some(5)).unwrap();
        let journal = [&b"{\"base\":\"g1\"}\n"[..], block.as_slice()].concat();

        let (mut later, mut foreign) = read();
        replay_journal(&mut later, &mut foreign, &journal);
        assert_eq!(later.entries.len(), 3);
        assert_eq!(as_json(&later.entries.get(&twitch(9).id).unwrap().to_entry(&twitch(9).id)), as_json(&twitch(9)));
        assert!(!later.entries.contains_key(&seventv(2).id));
        assert_eq!(later.entries.get(&seventv(3).id).unwrap().used_day(), 20_900);
        assert_eq!(later.last_sync, Some(6));
        let base = later.entries.base.as_ref().unwrap();
        assert_eq!((base.journal_len, base.last_sync), (journal.len() as u64, Some(6)));

        let (mut other, mut foreign) = read();
        let voided = [&b"{\"base\":\"g0\"}\n"[..], block.as_slice()].concat();
        replay_journal(&mut other, &mut foreign, &voided);
        assert!(other.entries.contains_key(&seventv(2).id), "another manifest's journal is ignored");
        assert_eq!(other.entries.len(), 3);
    }

    #[test]
    fn a_torn_last_line_is_skipped_and_the_lines_before_it_count() {
        let json = encode_manifest(&manifest_with([seventv(1)]), &[], Some("g1")).unwrap();
        let mut journal = b"{\"base\":\"g1\"}\n".to_vec();
        for i in [2, 3] {
            let id = seventv(i).id;
            push_line(&mut journal, &PutLine { put: (id.as_str(), seventv(i)) }).unwrap();
        }
        for cut in [1, 2, 40] {
            let (mut manifest, mut foreign) = parse_manifest(std::str::from_utf8(&json).unwrap()).unwrap();
            replay_journal(&mut manifest, &mut foreign, &journal[..journal.len() - cut]);
            assert!(manifest.entries.contains_key(&seventv(1).id) && manifest.entries.contains_key(&seventv(2).id));
            assert!(!manifest.entries.contains_key(&seventv(3).id), "{cut} bytes short");
            assert!(manifest.entries.base.is_none(), "the next flush writes the whole manifest");
        }
        let mut zeroed = journal.clone();
        zeroed.extend([0_u8; 64]);
        let (mut manifest, mut foreign) = parse_manifest(std::str::from_utf8(&json).unwrap()).unwrap();
        replay_journal(&mut manifest, &mut foreign, &zeroed);
        assert_eq!(manifest.entries.len(), 3, "a tail of zeros after a power cut is skipped");
    }

    #[test]
    fn a_journaled_entry_of_a_newer_version_is_set_aside() {
        let json = encode_manifest(&manifest_with([]), &[], Some("g1")).unwrap();
        let journal = b"{\"base\":\"g1\"}\n{\"put\":[\"b\",{\"id\":\"b\",\"cache_type\":\"futuretype\"}]}\n{\"later\":1}\n";
        let (mut manifest, mut foreign) = parse_manifest(std::str::from_utf8(&json).unwrap()).unwrap();
        replay_journal(&mut manifest, &mut foreign, journal);
        assert!(manifest.entries.is_empty());
        assert_eq!(foreign.len(), 1);
        assert_eq!(foreign[0].1["cache_type"], "futuretype");
    }

    #[test]
    fn a_file_is_stamped_once_a_day_and_counts_from_its_download_until_then() {
        let mut entries = manifest_with([seventv(1)]).entries;
        entries.take_unsaved();
        let key = seventv(1).id;
        let stored = day_of(1_793_654_851);
        assert_eq!(entries.get(&key).unwrap().used_day(), stored);
        assert!(!entries.get(&key).unwrap().was_handed_out());

        entries.mark_used(entries.get(&key).unwrap(), stored);
        assert!(!entries.has_unsaved_days(), "the day it was stored needs no stamp");
        assert!(entries.get(&key).unwrap().was_handed_out());

        entries.mark_used(entries.get(&key).unwrap(), stored + 3);
        assert!(entries.has_unsaved_days());
        assert_eq!(entries.get(&key).unwrap().used_day(), stored + 3);
        let unsaved = entries.take_unsaved();
        assert!(unsaved.changed.is_empty());
        assert_eq!(unsaved.used[&(stored + 3)].len(), 1);

        entries.mark_used(entries.get(&key).unwrap(), stored + 3);
        assert!(!entries.has_unsaved_days(), "a second use that day changes nothing");
    }
}
