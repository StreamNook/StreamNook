//! Release notes for the changelog popup, fetched, cached and parsed here so the
//! webview only draws them.
//!
//! The source is GitHub's release list, whose bodies are the `CHANGELOG.md`
//! sections the release workflow extracts: an optional
//! `## <emoji> New: <headline>` + `> <blurb>` lead, then `### <section>` groups
//! of `- **Title**: description` bullets. Images, callouts and loose paragraphs
//! keep their place in document order.

use once_cell::sync::Lazy;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

const RELEASES_URL: &str = "https://api.github.com/repos/StreamNook/StreamNook/releases?per_page=20";
const ANDROID_MANIFEST_URL: &str = "https://streamnook.app/api/v1/update-android";
const CACHE_FILE: &str = "changelog_releases.json";

// ---------------------------------------------------------------------------
// Parsed notes
// ---------------------------------------------------------------------------

/// Which glyph a section gets, decided from its heading's words so the older
/// "Added / Fixed / Changed" releases get the same marks as the emoji ones.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SectionKind {
    Fixes,
    Performance,
    Maintenance,
    Removed,
    Plugins,
    Interface,
    Changes,
    Features,
    Other,
}

/// A platform the notes name, drawn as its logo.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Platform {
    Windows,
    Macos,
    Android,
    Iphone,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct NoteItem {
    /// The change's headline: a bold title, or a plain bullet's first sentence.
    pub title: String,
    pub desc: String,
    /// A one-sentence bullet with no bold title: the whole line is the change.
    pub plain: bool,
    /// Who asked for it or reported it, taken off the end of the bullet
    /// ("Requested by Raxx (SN-301).") so the popup can credit them on their own.
    pub credit: Option<Credit>,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CreditKind {
    Requested,
    Reported,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct CreditPerson {
    pub name: String,
    /// The report's `SN-<n>`, when the notes name it.
    pub id: Option<String>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct Credit {
    pub kind: CreditKind,
    pub people: Vec<CreditPerson>,
}

/// One render node. Consecutive bullets collapse into ONE section, so they
/// share a single box with hairlines between them.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(tag = "t", rename_all = "snake_case")]
pub enum NoteNode {
    Hero {
        title: String,
        desc: String,
    },
    Image {
        url: String,
        alt: String,
    },
    Note {
        desc: String,
    },
    /// A heading that names platforms ("Windows and macOS", "Android and
    /// iPhone", "Everywhere"); the sections under it are theirs. An empty list
    /// is every platform. Never reaches the app: `for_device` keeps only the
    /// groups for the device it runs on and drops the headings.
    Platform {
        label: String,
        platforms: Vec<Platform>,
    },
    Section {
        label: Option<String>,
        kind: SectionKind,
        intro: Vec<String>,
        items: Vec<NoteItem>,
    },
}

#[derive(Serialize, Clone, Debug)]
pub struct ChangelogRelease {
    /// Without a leading "v".
    pub version: String,
    /// RFC 3339 from GitHub, or a bare `YYYY-MM-DD` from the offline fallback.
    pub published_at: Option<String>,
    pub prerelease: bool,
    pub notes: Vec<NoteNode>,
}

#[derive(Serialize, Clone, Debug)]
pub struct Changelog {
    /// Newest first.
    pub releases: Vec<ChangelogRelease>,
}

static VERSION_LINE_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"^#{0,3}\s*\[.*?\]\s*-\s*\d{4}-\d{2}-\d{2}").unwrap());
static IMAGE_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"^!\[(.*?)\]\((.+?)\)\s*$").unwrap());
static LEADING_JUNK_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"^[^A-Za-z0-9]+").unwrap());
static HERO_NEW_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?i)^[^A-Za-z0-9]*\bNew:\s*").unwrap());
static BULLET_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"^[-*]\s+").unwrap());
static BOLD_ITEM_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"^\*\*(.+?)\*\*\s*[:—-]?\s*(.*)$").unwrap());
static CALLOUT_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"^\[!\w+\]$").unwrap());
// "Requested by X (SN-1) and Y (SN-2)." as the bullet's own last sentence.
static CREDIT_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?:^|([.!?])\s+)(Requested|Reported) by ([^.]+?)\.?\s*$").unwrap());
static CREDIT_SPLIT_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r",\s*(?:and\s+)?|\s+and\s+").unwrap());
static CREDIT_PERSON_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"^(.+?)\s*\((SN-\d+)\)$").unwrap());

/// The bullet without its trailing credit sentence, and the credit.
fn split_credit(text: &str) -> (String, Option<Credit>) {
    let Some(c) = CREDIT_RE.captures(text) else {
        return (text.to_string(), None);
    };
    let kind = if &c[2] == "Requested" { CreditKind::Requested } else { CreditKind::Reported };
    let people: Vec<CreditPerson> = CREDIT_SPLIT_RE
        .split(c[3].trim())
        .map(str::trim)
        .filter(|p| !p.is_empty())
        .map(|p| match CREDIT_PERSON_RE.captures(p) {
            Some(m) => CreditPerson { name: m[1].to_string(), id: Some(m[2].to_string()) },
            None => CreditPerson { name: p.to_string(), id: None },
        })
        .collect();
    if people.is_empty() {
        return (text.to_string(), None);
    }
    let whole = c.get(0).expect("match");
    // Keep the sentence end the credit followed.
    let end = c.get(1).map(|p| p.as_str()).unwrap_or("");
    let rest = format!("{}{}", &text[..whole.start()], end).trim().to_string();
    // A bullet that is nothing but those words is the change itself.
    if rest.is_empty() {
        return (text.to_string(), None);
    }
    (rest, Some(Credit { kind, people }))
}

/// Longest a headline cut at a colon may be; past it the colon is mid-thought.
const COLON_HEADLINE_MAX: usize = 90;

/// A plain bullet's headline and the rest. The headline is what comes before
/// the first sentence's colon ("MultiNook has a Sliced layout: every stream
/// side by side" leads with "MultiNook has a Sliced layout"), else the first
/// sentence. A headline loses its closing period; what follows a colon starts
/// with a capital. `None` for a one-sentence bullet with no such colon.
fn headline(text: &str) -> Option<(String, String)> {
    let (head, rest) = match first_sentence(text) {
        Some((h, r)) => (h, r),
        None => (text.to_string(), String::new()),
    };
    let mut depth = 0i32;
    let mut colon = None;
    for (at, ch) in head.char_indices() {
        match ch {
            '[' | '(' => depth += 1,
            ']' | ')' => depth = (depth - 1).max(0),
            ':' if depth == 0 && head[at + 1..].starts_with(' ') => {
                colon = Some(at);
                break;
            }
            _ => {}
        }
    }
    if let Some(at) = colon.filter(|&at| at <= COLON_HEADLINE_MAX) {
        let after = head[at + 1..].trim();
        if after.len() >= 12 {
            let mut chars = after.chars();
            let first = chars.next().map(|c| c.to_uppercase().collect::<String>()).unwrap_or_default();
            let mut desc = format!("{first}{}", chars.as_str());
            if !rest.is_empty() {
                desc = format!("{desc} {rest}");
            }
            return Some((head[..at].trim().to_string(), desc));
        }
    }
    if rest.is_empty() {
        return None;
    }
    let title = head.strip_suffix('.').unwrap_or(&head).to_string();
    Some((title, rest))
}

/// A plain bullet's first sentence and the rest, when it has more than one. A
/// sentence ends at `.`, `!` or `?` followed by a space and a capital, a digit,
/// a quote or a link, outside any `[...]` or `(...)`, so "kick.com" or a link's
/// label never cuts it.
fn first_sentence(text: &str) -> Option<(String, String)> {
    let chars: Vec<(usize, char)> = text.char_indices().collect();
    let mut depth = 0i32;
    for (i, &(at, ch)) in chars.iter().enumerate() {
        match ch {
            '[' | '(' => depth += 1,
            ']' | ')' => depth = (depth - 1).max(0),
            '.' | '!' | '?' if depth == 0 => {
                let Some(&(_, next)) = chars.get(i + 1) else { return None };
                if !next.is_whitespace() {
                    continue;
                }
                let starts = chars[i + 1..].iter().find(|(_, c)| !c.is_whitespace());
                let Some(&(from, first)) = starts else { return None };
                if first.is_uppercase() || first.is_ascii_digit() || matches!(first, '"' | '[' | '“' | '/') {
                    let head = text[..at + ch.len_utf8()].trim().to_string();
                    let rest = text[from..].trim().to_string();
                    return Some((head, rest));
                }
            }
            _ => {}
        }
    }
    None
}
static WORD_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"[A-Za-z]+").unwrap());

fn platform_word(word: &str) -> Option<Platform> {
    match word {
        "windows" => Some(Platform::Windows),
        "macos" => Some(Platform::Macos),
        "android" => Some(Platform::Android),
        "iphone" | "ios" => Some(Platform::Iphone),
        _ => None,
    }
}

/// The platforms a `###` heading is about, or `None` for an ordinary section
/// heading ("Features"). "Everywhere" is every platform (an empty list), and
/// "Mobile" the two phones.
fn heading_platforms(label: &str) -> Option<Vec<Platform>> {
    let mut found: Vec<Platform> = Vec::new();
    let mut everywhere = false;
    for word in WORD_RE.find_iter(label).map(|m| m.as_str().to_lowercase()) {
        let named: Vec<Platform> = match word.as_str() {
            "everywhere" => {
                everywhere = true;
                vec![]
            }
            "mobile" => vec![Platform::Android, Platform::Iphone],
            "desktop" => vec![Platform::Windows, Platform::Macos],
            w => platform_word(w).into_iter().collect(),
        };
        for p in named {
            if !found.contains(&p) {
                found.push(p);
            }
        }
    }
    if everywhere {
        return Some(Vec::new());
    }
    (!found.is_empty()).then_some(found)
}
static BOILERPLATE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(
        r"(?i)^(#{1,4}\s*(installation|install|bundle components|downloads?|how to (install|update))\b|installation$)",
    )
    .unwrap()
});

fn section_kind(label: &str) -> SectionKind {
    let l = label.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| l.contains(w));
    if has(&["bug", "fix"]) {
        SectionKind::Fixes
    } else if has(&["perf", "latency", "speed", "faster"]) {
        SectionKind::Performance
    } else if has(&["mainten", "chore", "housekeep", "internal"]) {
        SectionKind::Maintenance
    } else if has(&["remov", "deprecat"]) {
        SectionKind::Removed
    } else if has(&["plugin"]) {
        SectionKind::Plugins
    } else if has(&["interface", "design", "look", "theme"]) {
        SectionKind::Interface
    } else if has(&["chang", "improv", "update"]) {
        SectionKind::Changes
    } else if has(&["feature", "new", "add"]) {
        SectionKind::Features
    } else {
        SectionKind::Other
    }
}

#[derive(Default)]
struct Parser {
    nodes: Vec<NoteNode>,
    hero: Option<(String, Vec<String>)>,
    /// Index into `nodes` of the section still taking bullets.
    section: Option<usize>,
    /// A blockquote spans several source lines; a bare ">" splits paragraphs.
    quote: Option<Vec<Vec<String>>>,
}

impl Parser {
    fn flush_hero(&mut self) {
        if let Some((title, desc)) = self.hero.take() {
            let desc = desc.join(" ").trim().to_string();
            self.nodes.push(NoteNode::Hero { title, desc });
        }
    }

    fn push_note(&mut self, desc: String) {
        if desc.is_empty() {
            return;
        }
        // Text straight under a section heading introduces that section; text
        // after its bullets ends it.
        if let Some(i) = self.section {
            if let Some(NoteNode::Section { intro, items, .. }) = self.nodes.get_mut(i) {
                if items.is_empty() {
                    intro.push(desc);
                    return;
                }
            }
        }
        self.section = None;
        self.nodes.push(NoteNode::Note { desc });
    }

    fn flush_quote(&mut self) {
        let Some(quote) = self.quote.take() else { return };
        let paragraphs: Vec<String> = quote
            .into_iter()
            .map(|p| p.join(" ").trim().to_string())
            .filter(|p| !p.is_empty())
            .collect();
        if let Some((_, desc)) = self.hero.as_mut() {
            desc.extend(paragraphs);
            return;
        }
        for p in paragraphs {
            self.push_note(p);
        }
    }

    fn open_section(&mut self, label: Option<String>) -> usize {
        let kind = label.as_deref().map(section_kind).unwrap_or(SectionKind::Other);
        self.nodes.push(NoteNode::Section { label, kind, intro: Vec::new(), items: Vec::new() });
        let i = self.nodes.len() - 1;
        self.section = Some(i);
        i
    }

    fn line(&mut self, raw: &str) {
        let line = raw.trim();

        if let Some(rest) = line.strip_prefix('>') {
            let t = rest.trim();
            let quote = self.quote.get_or_insert_with(|| vec![Vec::new()]);
            // GitHub callout markers ("[!NOTE]") carry no words of their own.
            if CALLOUT_RE.is_match(t) {
                return;
            }
            if t.is_empty() {
                if quote.last().is_some_and(|p| !p.is_empty()) {
                    quote.push(Vec::new());
                }
                return;
            }
            if let Some(p) = quote.last_mut() {
                p.push(t.to_string());
            }
            return;
        }
        self.flush_quote();
        if line.is_empty() {
            return;
        }

        // Version/date line: the popup header already shows the version.
        if VERSION_LINE_RE.is_match(line) || line == "---" {
            self.flush_hero();
            return;
        }
        if let Some(c) = IMAGE_RE.captures(line) {
            self.flush_hero();
            self.section = None;
            self.nodes.push(NoteNode::Image { alt: c[1].to_string(), url: c[2].to_string() });
            return;
        }
        // A `####` heading is a section inside a platform heading.
        if let Some(rest) = line.strip_prefix("####") {
            if rest.starts_with(char::is_whitespace) {
                self.flush_hero();
                let label = LEADING_JUNK_RE.replace(rest.trim(), "").trim().to_string();
                self.open_section(Some(label));
                return;
            }
        }
        if let Some(rest) = line.strip_prefix("###") {
            if rest.starts_with(char::is_whitespace) {
                self.flush_hero();
                let label = LEADING_JUNK_RE.replace(rest.trim(), "").trim().to_string();
                match heading_platforms(&label) {
                    Some(platforms) => {
                        self.section = None;
                        self.nodes.push(NoteNode::Platform { label, platforms });
                    }
                    None => {
                        self.open_section(Some(label));
                    }
                }
                return;
            }
        }
        // Headline (## 🎉 New: ...) becomes the lead; strip the emoji + "New:".
        if let Some(rest) = line.strip_prefix("##") {
            if rest.starts_with(char::is_whitespace) {
                self.flush_hero();
                self.section = None;
                let title = HERO_NEW_RE.replace(rest.trim(), "");
                let title = LEADING_JUNK_RE.replace(&title, "").trim().to_string();
                self.hero = Some((title, Vec::new()));
                return;
            }
        }
        if BULLET_RE.is_match(line) {
            self.flush_hero();
            let (text, credit) = split_credit(&BULLET_RE.replace(line, ""));
            let item = match BOLD_ITEM_RE.captures(&text) {
                Some(c) => NoteItem { title: c[1].to_string(), desc: c[2].to_string(), plain: false, credit },
                None => match headline(&text) {
                    Some((title, desc)) => NoteItem { title, desc, plain: false, credit },
                    None => NoteItem { title: text, desc: String::new(), plain: true, credit },
                },
            };
            let i = match self.section {
                Some(i) => i,
                None => self.open_section(None),
            };
            if let Some(NoteNode::Section { items, .. }) = self.nodes.get_mut(i) {
                items.push(item);
            }
            return;
        }
        self.flush_hero();
        self.push_note(line.to_string());
    }
}

/// Parse one release body into render nodes, dropping the download and
/// installation boilerplate release_manager.ps1 appends.
pub fn parse_notes(content: &str) -> Vec<NoteNode> {
    let mut p = Parser::default();
    for raw in content.lines() {
        if BOILERPLATE_RE.is_match(raw.trim()) {
            break;
        }
        p.line(raw);
    }
    p.flush_quote();
    p.flush_hero();
    p.nodes
}

/// The platforms this build runs on, as the notes' headings name them. Linux
/// has no heading of its own: it takes what both desktop platforms take.
fn this_device() -> &'static [Platform] {
    if cfg!(target_os = "windows") {
        &[Platform::Windows]
    } else if cfg!(target_os = "macos") {
        &[Platform::Macos]
    } else if cfg!(target_os = "android") {
        &[Platform::Android]
    } else {
        &[Platform::Windows, Platform::Macos]
    }
}

/// One release's notes as this device sees them. The release body groups
/// changes under platform headings, but the phones ship on their own schedule
/// with their own notes, so a group for another platform is dropped, and the
/// sections of the groups that remain merge by name: one Features, one Bug
/// Fixes, everything in them yours. The headings go too, since everything left
/// applies here. Within a merged section the changes every platform got lead
/// (wherever "Everywhere" sat in the notes), then this platform's own.
fn for_device(nodes: Vec<NoteNode>, here: &[Platform]) -> Vec<NoteNode> {
    let mut out: Vec<NoteNode> = Vec::new();
    // Beside `out`: how many of each node's items came from "Everywhere".
    let mut shared: Vec<usize> = Vec::new();
    // Text before any platform heading is about every platform.
    let mut everywhere = true;
    let mut keep = true;
    for node in nodes {
        match node {
            NoteNode::Platform { platforms, .. } => {
                everywhere = platforms.is_empty();
                keep = everywhere || here.iter().all(|p| platforms.contains(p));
            }
            _ if !keep => {}
            NoteNode::Section { label: Some(label), kind, intro, items } => {
                let same = out.iter().position(|n| {
                    matches!(n, NoteNode::Section { label: Some(l), .. } if l.eq_ignore_ascii_case(&label))
                });
                let added = if everywhere { items.len() } else { 0 };
                match same {
                    Some(at) => {
                        if let Some(NoteNode::Section { intro: i, items: it, .. }) = out.get_mut(at) {
                            i.extend(intro);
                            if everywhere {
                                let own = it.split_off(shared[at]);
                                it.extend(items);
                                it.extend(own);
                            } else {
                                it.extend(items);
                            }
                        }
                        shared[at] += added;
                    }
                    None => {
                        out.push(NoteNode::Section { label: Some(label), kind, intro, items });
                        shared.push(added);
                    }
                }
            }
            other => {
                out.push(other);
                shared.push(0);
            }
        }
    }
    out
}

fn notes_here(body: &str) -> Vec<NoteNode> {
    for_device(parse_notes(body), this_device())
}

// ---------------------------------------------------------------------------
// Fetch + cache
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
struct GithubRelease {
    tag_name: String,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    published_at: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
}

/// The raw list, not the parsed one, so a parser change applies to what is
/// already cached.
#[derive(Serialize, Deserialize, Default)]
struct DiskCache {
    etag: Option<String>,
    releases: Vec<GithubRelease>,
}

fn cache_path() -> Option<PathBuf> {
    crate::services::cache_service::get_cache_dir().ok().map(|d| d.join(CACHE_FILE))
}

fn read_cache() -> Option<DiskCache> {
    let bytes = std::fs::read(cache_path()?).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn write_cache(cache: &DiskCache) {
    let Some(path) = cache_path() else { return };
    match serde_json::to_vec(cache) {
        Ok(bytes) => {
            if let Err(e) = std::fs::write(&path, bytes) {
                log::warn!("[Changelog] could not write the release cache: {e}");
            }
        }
        Err(e) => log::warn!("[Changelog] could not serialise the release cache: {e}"),
    }
}

/// GitHub's conditional request: with the cached ETag it answers 304 when
/// nothing changed, and a 304 does not count against the 60/hour
/// unauthenticated limit, so checking on every open is free.
async fn fetch_releases(cached: Option<&DiskCache>) -> Result<Option<DiskCache>, String> {
    let mut req = crate::services::http::client()
        .get(RELEASES_URL)
        .header("Accept", "application/vnd.github+json")
        .header("User-Agent", "StreamNook");
    if let Some(etag) = cached.and_then(|c| c.etag.as_deref()) {
        req = req.header("If-None-Match", etag);
    }
    let res = req.send().await.map_err(|e| format!("GitHub request failed: {e}"))?;
    if res.status() == reqwest::StatusCode::NOT_MODIFIED {
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(format!("GitHub answered HTTP {}", res.status()));
    }
    let etag = res
        .headers()
        .get(reqwest::header::ETAG)
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);
    let releases: Vec<GithubRelease> =
        res.json().await.map_err(|e| format!("Could not read GitHub's release list: {e}"))?;
    Ok(Some(DiskCache {
        etag,
        releases: releases.into_iter().filter(|r| !r.draft).collect(),
    }))
}

fn normalize(tag: &str) -> String {
    tag.trim().trim_start_matches(['v', 'V']).to_string()
}

fn build(cache: &DiskCache) -> Changelog {
    Changelog {
        releases: cache
            .releases
            .iter()
            .map(|r| ChangelogRelease {
                version: normalize(&r.tag_name),
                published_at: r.published_at.clone(),
                prerelease: r.prerelease,
                notes: notes_here(r.body.as_deref().unwrap_or_default()),
            })
            .collect(),
    }
}

/// The release list, newest first. Falls back to the cached list when GitHub
/// cannot be reached, and to `fallback_version`'s section of CHANGELOG.md when
/// there is no cache either.
pub async fn load(fallback_version: Option<String>) -> Result<Changelog, String> {
    let cached = read_cache();
    match fetch_releases(cached.as_ref()).await {
        Ok(Some(fresh)) => {
            write_cache(&fresh);
            return Ok(build(&fresh));
        }
        Ok(None) => {
            if let Some(c) = &cached {
                return Ok(build(c));
            }
        }
        Err(e) => {
            log::warn!("[Changelog] {e}");
            if let Some(c) = cached.as_ref().filter(|c| !c.releases.is_empty()) {
                return Ok(build(c));
            }
        }
    }

    let notes = crate::commands::settings::get_release_notes(fallback_version).await?;
    Ok(Changelog {
        releases: vec![ChangelogRelease {
            version: normalize(&notes.version),
            published_at: Some(notes.published_at).filter(|d| !d.is_empty()),
            prerelease: false,
            notes: notes_here(&notes.body),
        }],
    })
}

/// How many published releases sit after `current`, up to and including
/// `latest`, from the cached list. None when the cache is cold: an honest
/// "there is an update" beats a made-up count. The list holds the newest 20,
/// so a very old client gets the floor, which is why the copy says "at least".
pub fn releases_behind(current: &str, latest: &str) -> Option<u32> {
    use crate::commands::components::parse_version;
    let (cur, lat) = (parse_version(current)?, parse_version(latest)?);
    let cache = read_cache()?;
    let n = cache
        .releases
        .iter()
        .filter(|r| !r.prerelease)
        .filter_map(|r| parse_version(&r.tag_name))
        .filter(|v| cmp(v, &cur).is_gt() && cmp(v, &lat).is_le())
        .count() as u32;
    (n > 0).then_some(n)
}

fn cmp(a: &[u64], b: &[u64]) -> std::cmp::Ordering {
    let len = a.len().max(b.len());
    (0..len)
        .map(|i| a.get(i).copied().unwrap_or(0).cmp(&b.get(i).copied().unwrap_or(0)))
        .find(|o| o.is_ne())
        .unwrap_or(std::cmp::Ordering::Equal)
}

// ---------------------------------------------------------------------------
// Android
// ---------------------------------------------------------------------------

/// What an Android change is about, for its icon. A small set with an honest
/// fallback: a confidently wrong icon reads worse than a neutral one.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ChangeTopic {
    Audio,
    Power,
    Playback,
    Profile,
    Link,
    Chat,
    Notifications,
    Fix,
    Build,
    Other,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct AndroidChange {
    pub title: String,
    pub body: String,
    pub topic: ChangeTopic,
}

#[derive(Serialize, Clone, Debug)]
pub struct AndroidRelease {
    pub version: String,
    pub published_at: Option<String>,
    pub changes: Vec<AndroidChange>,
    /// The APK's size in bytes, shown before someone commits to a download.
    pub size: Option<u64>,
}

#[derive(Deserialize)]
struct AndroidManifest {
    version: String,
    #[serde(default)]
    notes: Option<String>,
    #[serde(default)]
    published_at: Option<String>,
    #[serde(default)]
    size: Option<u64>,
}

static SENTENCE_RE: Lazy<Regex> =
    // The whitespace after the stop is load-bearing: without it "0.1.9" and
    // "e.g." split a sentence in half.
    Lazy::new(|| Regex::new(r"(?s)^(.+?[.!?])\s+(.+)$").unwrap());
static PARAGRAPH_RE: Lazy<Regex> = Lazy::new(|| Regex::new(r"\n\s*\n").unwrap());

fn topic(title: &str) -> ChangeTopic {
    let t = title.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| t.contains(w));
    if has(&["audio", "listen", "lock", "media control", "background", "picture-in-picture"]) {
        ChangeTopic::Audio
    } else if has(&["batter", "cooler", "hot", "power", "data", "performance", "quality"]) {
        ChangeTopic::Power
    } else if has(&["pause", "play", "stream", "video", "buffer", "latency"]) {
        ChangeTopic::Playback
    } else if has(&["profile", "badge", "paint", "identity", "avatar", "cosmetic"]) {
        ChangeTopic::Profile
    } else if has(&["link", "clip"]) {
        ChangeTopic::Link
    } else if has(&["chat", "reply", "message", "emote"]) {
        ChangeTopic::Chat
    } else if has(&["notification", "alert"]) {
        ChangeTopic::Notifications
    } else if has(&["fix", "bug", "no longer", "stuck", "crash"]) {
        ChangeTopic::Fix
    } else if has(&["emulator", "build", "install", "update"]) {
        ChangeTopic::Build
    } else {
        ChangeTopic::Other
    }
}

/// Every paragraph in the Android manifest is a headline sentence then the
/// detail, so splitting on the first stop gives a real title and body.
pub fn parse_android_changes(notes: &str) -> Vec<AndroidChange> {
    PARAGRAPH_RE
        .split(notes)
        .map(str::trim)
        .filter(|p| !p.is_empty())
        .map(|para| {
            let (title, body) = match SENTENCE_RE.captures(para) {
                Some(c) => (c[1].trim_end_matches('.').to_string(), c[2].trim().to_string()),
                None => (para.trim_end_matches('.').to_string(), String::new()),
            };
            AndroidChange { topic: topic(&title), title, body }
        })
        .collect()
}

/// The Android release notes. None is the manifest's documented "nothing
/// published yet" state (HTTP 503).
pub async fn load_android() -> Result<Option<AndroidRelease>, String> {
    let res = crate::services::sn_transport::send(crate::services::http::client().get(ANDROID_MANIFEST_URL))
        .await
        .map_err(|e| format!("Could not reach the update server: {e}"))?;
    if !res.status().is_success() {
        return Ok(None);
    }
    let m: AndroidManifest =
        res.json().await.map_err(|e| format!("Could not read the Android manifest: {e}"))?;
    Ok(Some(AndroidRelease {
        version: m.version,
        published_at: m.published_at,
        changes: m.notes.as_deref().map(parse_android_changes).unwrap_or_default(),
        size: m.size,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(title: &str, desc: &str, plain: bool) -> NoteItem {
        NoteItem { title: title.into(), desc: desc.into(), plain, credit: None }
    }

    fn person(name: &str, id: Option<&str>) -> CreditPerson {
        CreditPerson { name: name.into(), id: id.map(Into::into) }
    }

    #[test]
    fn a_plain_bullet_leads_with_its_first_sentence() {
        let nodes = parse_notes(
            "#### Bug Fixes\n- Streams play on Windows again. Since December 1, Twitch sent empty answers.\n- A channel you follow on kick.com shows up within 20 minutes.\n- [Hover pause](streamnook://settings/Chat/Hover%20pause) stops chat. It picks up again.",
        );
        let NoteNode::Section { items, .. } = &nodes[0] else { panic!("{nodes:?}") };
        assert_eq!(items[0], item("Streams play on Windows again", "Since December 1, Twitch sent empty answers.", false));
        assert_eq!(items[1], item("A channel you follow on kick.com shows up within 20 minutes.", "", true));
        assert_eq!(items[2].title, "[Hover pause](streamnook://settings/Chat/Hover%20pause) stops chat");
        assert_eq!(items[2].desc, "It picks up again.");
    }

    #[test]
    fn a_short_lead_before_a_colon_is_the_headline() {
        let nodes = parse_notes(
            "#### Features\n- MultiNook has a Sliced layout: every stream side by side, each with its own chat under it.\n- A long opening that keeps going well past where a headline should ever stop, and then it really, finally reaches: the colon.\n- Ratio: 2:1.",
        );
        let NoteNode::Section { items, .. } = &nodes[0] else { panic!("{nodes:?}") };
        assert_eq!(
            items[0],
            item("MultiNook has a Sliced layout", "Every stream side by side, each with its own chat under it.", false)
        );
        // Past the limit, or with too little after it, the colon stays words.
        assert!(items[1].plain);
        assert!(items[2].plain);
    }

    #[test]
    fn the_credit_comes_off_the_end_of_a_bullet() {
        let nodes = parse_notes(
            "#### Features\n- Chat from: pick a platform. Combined is still there. Requested by Raxx (SN-301).\n- When you unpause picks where a stream starts. Requested by zoox (SN-247) and twisteeR (SN-302).\n- Sign-in works. Reported by ypxle (SN-295)\n- Requested by nobody in particular, this is the change.",
        );
        let NoteNode::Section { items, .. } = &nodes[0] else { panic!("{nodes:?}") };
        assert_eq!(items[0].title, "Chat from");
        assert_eq!(items[0].desc, "Pick a platform. Combined is still there.");
        assert_eq!(
            items[0].credit,
            Some(Credit { kind: CreditKind::Requested, people: vec![person("Raxx", Some("SN-301"))] })
        );
        assert_eq!(items[1].title, "When you unpause picks where a stream starts.");
        assert_eq!(items[1].desc, "");
        assert_eq!(
            items[1].credit.as_ref().map(|c| c.people.clone()),
            Some(vec![person("zoox", Some("SN-247")), person("twisteeR", Some("SN-302"))])
        );
        assert_eq!(items[2].credit.as_ref().map(|c| c.kind), Some(CreditKind::Reported));
        assert_eq!(items[2].title, "Sign-in works.");
        // A credit word that is not the bullet's own last sentence stays words.
        assert!(items[3].credit.is_none());
    }

    fn section(label: Option<&str>, kind: SectionKind, items: Vec<NoteItem>) -> NoteNode {
        NoteNode::Section { label: label.map(Into::into), kind, intro: vec![], items }
    }

    #[test]
    fn platform_headings_hold_the_sections_under_them() {
        let nodes = parse_notes(
            "### Windows and macOS\n\n#### Features\n- Picker.\n\n#### Bug Fixes\n- Tiles play.\n\n### Android and iPhone\n\n#### Features\n- Tall streams.\n\n### Android\n- Inbox in the title row.\n\n### Everywhere\n- Notices.",
        );
        assert_eq!(
            nodes,
            vec![
                NoteNode::Platform {
                    label: "Windows and macOS".into(),
                    platforms: vec![Platform::Windows, Platform::Macos]
                },
                section(Some("Features"), SectionKind::Features, vec![item("Picker.", "", true)]),
                section(Some("Bug Fixes"), SectionKind::Fixes, vec![item("Tiles play.", "", true)]),
                NoteNode::Platform {
                    label: "Android and iPhone".into(),
                    platforms: vec![Platform::Android, Platform::Iphone]
                },
                section(Some("Features"), SectionKind::Features, vec![item("Tall streams.", "", true)]),
                NoteNode::Platform { label: "Android".into(), platforms: vec![Platform::Android] },
                section(None, SectionKind::Other, vec![item("Inbox in the title row.", "", true)]),
                NoteNode::Platform { label: "Everywhere".into(), platforms: vec![] },
                section(None, SectionKind::Other, vec![item("Notices.", "", true)]),
            ]
        );
    }

    #[test]
    fn a_device_sees_only_its_own_changes_in_one_list() {
        let body = "## New: Sliced\n\n### Windows and macOS\n\n#### Features\n- Picker.\n\n#### Bug Fixes\n- Tiles play.\n\n### Windows\n\n#### Bug Fixes\n- Tray icon.\n\n### Android and iPhone\n\n#### Features\n- Tall streams.\n\n### Everywhere\n\n#### Features\n- Notices.\n\n#### Bug Fixes\n- Clips open.";
        let hero = NoteNode::Hero { title: "Sliced".into(), desc: String::new() };
        let on = |here: &[Platform]| for_device(parse_notes(body), here);
        // No headings left; the shared changes lead the desktop ones, even
        // though "Everywhere" came last, and the phones' are gone.
        assert_eq!(
            on(&[Platform::Macos]),
            vec![
                hero.clone(),
                section(
                    Some("Features"),
                    SectionKind::Features,
                    vec![item("Notices.", "", true), item("Picker.", "", true)]
                ),
                section(
                    Some("Bug Fixes"),
                    SectionKind::Fixes,
                    vec![item("Clips open.", "", true), item("Tiles play.", "", true)]
                ),
            ]
        );
        // A heading for one desktop is that desktop's alone, after the shared fix.
        let windows = on(&[Platform::Windows]);
        assert_eq!(
            windows[2],
            section(
                Some("Bug Fixes"),
                SectionKind::Fixes,
                vec![item("Clips open.", "", true), item("Tiles play.", "", true), item("Tray icon.", "", true)]
            )
        );
        // Linux takes only what both desktops take.
        assert_eq!(on(&[Platform::Windows, Platform::Macos]), on(&[Platform::Macos]));
        // A phone keeps its group and the shared one, shared first.
        assert_eq!(
            on(&[Platform::Android])[1],
            section(
                Some("Features"),
                SectionKind::Features,
                vec![item("Notices.", "", true), item("Tall streams.", "", true)]
            )
        );
        // Two shared groups keep their own order at the front.
        let twice = for_device(
            parse_notes("### Windows and macOS\n\n#### Features\n- Picker.\n\n### Everywhere\n\n#### Features\n- One.\n- Two."),
            &[Platform::Windows],
        );
        assert_eq!(
            twice,
            vec![section(
                Some("Features"),
                SectionKind::Features,
                vec![item("One.", "", true), item("Two.", "", true), item("Picker.", "", true)]
            )]
        );
    }

    #[test]
    fn emoji_headings_of_older_releases_still_nest() {
        let nodes = parse_notes("### 🖥️ Windows and macOS\n\n#### ✨ Features\n- Drops line.\n\n### 📱 Mobile\n- Whispers.");
        assert_eq!(
            nodes,
            vec![
                NoteNode::Platform {
                    label: "Windows and macOS".into(),
                    platforms: vec![Platform::Windows, Platform::Macos]
                },
                section(Some("Features"), SectionKind::Features, vec![item("Drops line.", "", true)]),
                NoteNode::Platform { label: "Mobile".into(), platforms: vec![Platform::Android, Platform::Iphone] },
                section(None, SectionKind::Other, vec![item("Whispers.", "", true)]),
            ]
        );
    }

    #[test]
    fn only_platform_words_make_a_platform_heading() {
        assert_eq!(heading_platforms("Features"), None);
        assert_eq!(heading_platforms("Bug Fixes"), None);
        assert_eq!(heading_platforms("macOS"), Some(vec![Platform::Macos]));
        assert_eq!(heading_platforms("Desktop and mobile"), Some(vec![Platform::Windows, Platform::Macos, Platform::Android, Platform::Iphone]));
    }

    #[test]
    fn groups_consecutive_bullets_under_their_heading() {
        let nodes = parse_notes(
            "## [8.6.4] - 2026-09-18\n\n## 🎉 New: a fresh look\n> Softer surfaces and a\n> floating strip.\n\n---\n\n### ✨ Features\n- **A new look.** Softer surfaces.\n- **Notifications.** In the title bar.\n\n### 🔧 Maintenance\n- Builds run in parallel.",
        );
        assert_eq!(
            nodes,
            vec![
                NoteNode::Hero {
                    title: "a fresh look".into(),
                    desc: "Softer surfaces and a floating strip.".into()
                },
                NoteNode::Section {
                    label: Some("Features".into()),
                    kind: SectionKind::Features,
                    intro: vec![],
                    items: vec![
                        item("A new look.", "Softer surfaces.", false),
                        item("Notifications.", "In the title bar.", false),
                    ],
                },
                NoteNode::Section {
                    label: Some("Maintenance".into()),
                    kind: SectionKind::Maintenance,
                    intro: vec![],
                    items: vec![item("Builds run in parallel.", "", true)],
                },
            ]
        );
    }

    #[test]
    fn joins_a_multi_line_callout_and_drops_the_marker() {
        let nodes = parse_notes("> [!NOTE]\n> **Two releases** in\n> one day.\n>\n> Second paragraph.");
        assert_eq!(
            nodes,
            vec![
                NoteNode::Note { desc: "**Two releases** in one day.".into() },
                NoteNode::Note { desc: "Second paragraph.".into() },
            ]
        );
    }

    #[test]
    fn text_under_a_heading_is_its_intro_and_text_after_bullets_is_not() {
        let nodes = parse_notes("### Plugins\nNow opt-in.\n- **Autopilot**: farms points.\nClosing words.");
        assert_eq!(
            nodes,
            vec![
                NoteNode::Section {
                    label: Some("Plugins".into()),
                    kind: SectionKind::Plugins,
                    intro: vec!["Now opt-in.".into()],
                    items: vec![item("Autopilot", "farms points.", false)],
                },
                NoteNode::Note { desc: "Closing words.".into() },
            ]
        );
    }

    #[test]
    fn stops_at_the_installation_boilerplate() {
        assert_eq!(parse_notes("- **Fix**: works.\n### Installation\n- Grab the 7z.").len(), 1);
    }

    #[test]
    fn keeps_a_lead_image_in_place() {
        let nodes = parse_notes("![Chat grows up](https://x/y.webp)\n## 🎉 New: Chat grows up\n> Blurb.");
        assert_eq!(
            nodes[0],
            NoteNode::Image { url: "https://x/y.webp".into(), alt: "Chat grows up".into() }
        );
        assert!(matches!(&nodes[1], NoteNode::Hero { title, .. } if title == "Chat grows up"));
    }

    #[test]
    fn section_kinds_cover_old_and_new_headings() {
        assert_eq!(section_kind("Bug Fixes"), SectionKind::Fixes);
        assert_eq!(section_kind("Fixed"), SectionKind::Fixes);
        assert_eq!(section_kind("Added"), SectionKind::Features);
        assert_eq!(section_kind("Changed"), SectionKind::Changes);
        assert_eq!(section_kind("Also from us"), SectionKind::Other);
    }

    #[test]
    fn android_paragraphs_split_on_the_first_real_stop() {
        let changes = parse_android_changes(
            "Much easier on the battery. Quality now matches the screen.\n\nFixed 0.1.9 crash on resume",
        );
        assert_eq!(changes[0].title, "Much easier on the battery");
        assert_eq!(changes[0].body, "Quality now matches the screen.");
        assert_eq!(changes[0].topic, ChangeTopic::Power);
        assert_eq!(changes[1].title, "Fixed 0.1.9 crash on resume");
        assert_eq!(changes[1].topic, ChangeTopic::Fix);
    }
}
