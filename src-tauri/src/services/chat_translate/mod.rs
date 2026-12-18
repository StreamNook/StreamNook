//! Chat translation on this device, with Firefox's models. No chat line leaves the device;
//! only the language files come from the network.
//!
//! - `catalog`: the languages and their files
//! - `detect`, `room`: which language a line is in, with the help of the chat around it
//! - `sources`: which languages auto-translate touches
//! - `tidy`: makes chat easier for the engine to read
//! - `store`: files on disk and downloads
//! - `worker`: the thread that runs the engine

#![deny(dead_code, unused_imports)]

mod catalog;
mod detect;
mod room;
mod sources;
mod store;
mod tidy;
mod worker;

use crate::models::settings::Settings;
use catalog::Direction;
pub use catalog::Offered;
use detect::{detect, is_chinese, Guess};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, LazyLock};
pub use sources::Sources;
pub use store::Languages;
use store::Store;
use worker::{Stopped, Worker};

const MAX_CHARS: usize = 2_000;

/// What a line needs before auto-translate touches it, in a room that speaks the language
/// and in one that does not.
const SURE_AT_HOME: f32 = 0.6;
const SURE_ABROAD: f32 = 0.8;
/// Clicking Translate says the line is foreign, so only near certainty answers "already".
const SURE_ALREADY: f32 = 0.85;
const CLICK_SURE: f32 = 0.5;
const CLICK_PLAUSIBLE: f32 = 0.15;

/// Said in every chat, whatever its language.
const UNIVERSAL: &[&str] = &[
    "gg", "lol", "lmao", "o7", "w", "l", "f", "xd", "omg", "wtf", "haha", "pog", "kekw", "rip", "ez", "glhf", "brb",
    "afk", "ty", "thx", "np", "ok", "okay", "yes", "no", "hi", "hey", "yo", "bye", "gn", "gm", "true", "real", "based",
    "copium",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    UnknownLanguage,
    Unsupported,
    Offline,
    DiskFull,
    DiskRefused,
    BadFile,
    Engine,
    Cancelled,
}

/// Why a line was not translated, and the language whose files are to blame. A route can
/// need two languages, and only one of them may be missing.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Problem {
    pub reason: Reason,
    pub language: Option<&'static str>,
}

impl From<Reason> for Problem {
    fn from(reason: Reason) -> Problem {
        Problem { reason, language: None }
    }
}

impl Problem {
    fn with(direction: &'static Direction, reason: Reason) -> Problem {
        Problem { reason, language: Some(direction.language()) }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct Line {
    pub id: String,
    /// The line's text between emotes, mentions and links, in order.
    pub text_spans: Vec<String>,
    /// The room the line was said in.
    pub channel: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Status {
    Translated,
    SameLanguage,
    Skipped,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Translation {
    pub id: String,
    pub status: Status,
    pub translated_spans: Vec<String>,
    pub detected_lang: String,
    pub target_lang: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<Reason>,
    /// The language `reason` is about.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub problem_name: Option<String>,
}

struct Translator {
    store: Arc<Store>,
    worker: Arc<Worker>,
}

static TRANSLATOR: LazyLock<Option<Translator>> = LazyLock::new(|| {
    let announce = |languages: Languages| {
        use tauri::Emitter;
        if let Some(app) = crate::services::providers::app_handle() {
            let _ = app.emit("chat-translation-languages", languages);
        }
    };
    let store = Store::new(store::folder()?, Box::new(announce));
    let files = Arc::clone(&store);
    let worker = Worker::new(Box::new(move |direction| files.load(direction)));
    Some(Translator { store, worker })
});

fn translator() -> Result<&'static Translator, String> {
    TRANSLATOR.as_ref().ok_or_else(|| crate::services::i18n::t("rs-chat-translate-no-folder"))
}

/// A person clicked Translate. Answers once, after any download, with the translation or
/// the reason there is none.
pub async fn translate_click(line: Line, target: String) -> Result<Translation, String> {
    Ok(translator()?.click(line, target).await)
}

/// New lines of chats that translate themselves. Never waits for a download.
pub async fn translate_auto(lines: Vec<Line>, target: String, sources: Sources) -> Result<Vec<Translation>, String> {
    if crate::services::window_visibility::phone_idle() {
        return Ok(lines.into_iter().map(|line| Translation::skipped(line, &target)).collect());
    }
    let translator = translator()?;
    translator.store.read_in(model_target(&target), &sources);
    Ok(futures::future::join_all(lines.into_iter().map(|line| translator.auto(line, &target, &sources))).await)
}

pub async fn languages() -> Result<Languages, String> {
    Ok(translator()?.store.languages().await)
}

/// Every language that can be downloaded ahead of time, by name.
pub fn offered() -> Vec<Offered> {
    catalog::offered()
}

/// Gets a language someone asked for by name: what chats are waiting for, else all it takes
/// to read it in `target`.
pub async fn get_language(code: &str, target: &str) -> Result<(), String> {
    translator()?.store.get(code, model_target(target)).await;
    Ok(())
}

/// Stops a language on its way and keeps what is already here.
pub async fn stop_language(code: &str) -> Result<(), String> {
    let translator = translator()?;
    translator.store.stop(code, &translator.worker).await
}

pub async fn remove_language(code: &str) -> Result<(), String> {
    let translator = translator()?;
    translator.worker.forget_results();
    translator.store.remove(code, &translator.worker).await
}

/// Frees the engines and finished translations: the system is short of memory, or the
/// phone app left the screen.
#[cfg(mobile)]
pub async fn free_memory() {
    if let Some(translator) = LazyLock::get(&TRANSLATOR).and_then(Option::as_ref) {
        translator.worker.forget_results();
        translator.worker.unload_all().await;
    }
}

impl Translator {
    async fn click(&self, line: Line, target: String) -> Translation {
        let to = model_target(&target);
        let spans = Spans::of(&line.text_spans);
        let Some(guess) = detect(&spans.joined()).map(|guess| guess.read_by(to)) else {
            return Translation::failed(line, "und", &target, Reason::UnknownLanguage.into());
        };
        let installed = self.store.installed().await;
        let room = room::key(&line.channel);
        let from = room::with(&room, |room| {
            let settled = room.settle(&guess);
            let from = language_of_click(&settled, to, |l| installed.contains(l) || room.speaks(l));
            room.hear(&line.id, &spans.joined(), &guess);
            from
        });
        let Some(from) = from else {
            return Translation::failed(line, "und", &target, Reason::UnknownLanguage.into());
        };
        if catalog::same_for_readers(from, to) {
            return Translation::same(line, from, &target);
        }
        let Some(route) = catalog::route(from, to) else {
            return Translation::failed(line, from, &target, Reason::Unsupported.into());
        };
        match self.run_click(&route, &spans.tidied(from), &line.id).await {
            Ok(done) => Translation::done(line, &spans, done, from, &target),
            Err(problem) => Translation::failed(line, from, &target, problem),
        }
    }

    /// A damaged file is deleted when it is found, so one more try downloads it again.
    async fn run_click(&self, route: &[&'static Direction], spans: &[String], id: &str) -> Result<Vec<String>, Problem> {
        let mut retried = false;
        loop {
            self.store.get_for_click(route, id).await?;
            match self.worker.translate(route.to_vec(), spans.to_vec(), None).await {
                Ok(done) => return Ok(done),
                Err(Stopped::Failed(Problem { reason: Reason::BadFile, .. })) if !retried => retried = true,
                Err(Stopped::Failed(problem)) => return Err(problem),
                Err(Stopped::Shed) => return Err(Reason::Cancelled.into()),
            }
        }
    }

    async fn auto(&self, line: Line, target: &str, sources: &Sources) -> Translation {
        let to = model_target(target);
        let spans = Spans::of(&line.text_spans);
        let text = spans.joined();
        let guess = if worth_translating(&text) { detect(&text) } else { None };
        let Some(guess) = guess else {
            return Translation::skipped(line, target);
        };
        let key = room::key(&line.channel);
        let (settled, at_home, earned) = room::with(&key, |room| {
            room.hear(&line.id, &text, &guess);
            let settled = room.settle(&guess);
            (settled.clone(), room.speaks(settled.language()), room.earns(settled.language()))
        });
        let from = settled.language();
        if catalog::same_for_readers(from, to) || (is_chinese(from) && is_chinese(to)) {
            return Translation::same(line, from, target);
        }
        if settled.confidence() < if at_home { SURE_AT_HOME } else { SURE_ABROAD } {
            return Translation::skipped(line, target);
        }
        if !sources.include(from) {
            return Translation::skipped(line, target);
        }
        let Some(route) = catalog::route(from, to) else {
            return Translation::skipped(line, target);
        };
        if !self.store.check_for_room(&route, &key, earned).await {
            return Translation::skipped(line, target);
        }
        match self.worker.translate(route, spans.tidied(from), Some(key)).await {
            Ok(done) => Translation::done(line, &spans, done, from, target),
            Err(_) => Translation::skipped(line, target),
        }
    }
}

/// The language to translate a clicked line from. `None` when nothing is likely enough to
/// act on; the language itself when it is the reader's own.
fn language_of_click(guess: &Guess, to: &'static str, familiar: impl Fn(&str) -> bool) -> Option<&'static str> {
    if guess.chance_of(to) >= SURE_ALREADY {
        return Some(to);
    }
    let mut others = guess.ranked.iter().filter(|(language, _)| !catalog::same_for_readers(language, to));
    let Some((best, _)) = others.clone().next() else {
        return Some(to);
    };
    let rest: f32 = others.clone().map(|(_, p)| p).sum();
    if rest > 0.0 && guess.chance_of(best) / rest >= CLICK_SURE {
        return Some(best);
    }
    others.find(|(language, p)| p / rest >= CLICK_PLAUSIBLE && familiar(language)).map(|(language, _)| *language)
}

fn worth_translating(text: &str) -> bool {
    let words: Vec<String> = text
        .split_whitespace()
        .map(|word| word.trim_matches(|c: char| !c.is_alphanumeric()).to_lowercase())
        .filter(|word| word.chars().any(char::is_alphabetic))
        .collect();
    let letters = words.iter().flat_map(|w| w.chars()).filter(|c| c.is_alphabetic()).count();
    let alphabetic_script = text.chars().filter(|c| c.is_alphabetic()).all(|c| (c as u32) < 0x0530);
    (letters >= 3 || !alphabetic_script) && letters > 0 && words.iter().any(|w| !UNIVERSAL.contains(&w.as_str()))
}

struct Span {
    at: usize,
    before: String,
    text: String,
    after: String,
}

/// The spans of a line that hold text, with the white space around each kept aside.
struct Spans(Vec<Span>);

impl Spans {
    fn of(raw: &[String]) -> Spans {
        let mut left = MAX_CHARS;
        let spans = raw.iter().enumerate().filter_map(|(at, raw)| {
            let trimmed = raw.trim();
            let text: String = trimmed.chars().take(left).collect();
            left -= text.chars().count();
            if !text.chars().any(char::is_alphabetic) {
                return None;
            }
            let start = raw.len() - raw.trim_start().len();
            let end = start + trimmed.len();
            Some(Span { at, before: raw[..start].to_string(), text, after: raw[end..].to_string() })
        });
        Spans(spans.collect())
    }

    fn joined(&self) -> String {
        self.0.iter().map(|span| span.text.as_str()).collect::<Vec<_>>().join(" ")
    }

    fn tidied(&self, language: &str) -> Vec<String> {
        self.0.iter().map(|span| tidy::before(&span.text, language)).collect()
    }

    /// The line's spans with the translated ones in place. A span the engine left empty
    /// keeps its original text.
    fn filled(&self, original: &[String], translated: &[String]) -> Vec<String> {
        let mut out = original.to_vec();
        for (span, text) in self.0.iter().zip(translated) {
            let text = tidy::after(&span.text, text);
            if !text.is_empty() {
                out[span.at] = format!("{}{text}{}", span.before, span.after);
            }
        }
        out
    }
}

impl Translation {
    fn new(line: Line, status: Status, from: &str, target: &str) -> Translation {
        Translation {
            id: line.id,
            status,
            translated_spans: line.text_spans,
            detected_lang: from.to_string(),
            target_lang: target.to_string(),
            reason: None,
            problem_name: None,
        }
    }

    fn skipped(line: Line, target: &str) -> Translation {
        Translation::new(line, Status::Skipped, "und", target)
    }

    fn same(line: Line, from: &str, target: &str) -> Translation {
        Translation::new(line, Status::SameLanguage, from, target)
    }

    fn failed(line: Line, from: &str, target: &str, problem: Problem) -> Translation {
        let language = problem.language.unwrap_or(from);
        let name = catalog::name(language).map(str::to_string).or_else(|| detect::unsupported_name(language));
        Translation {
            reason: Some(problem.reason),
            problem_name: name,
            ..Translation::new(line, Status::Failed, from, target)
        }
    }

    fn done(line: Line, spans: &Spans, translated: Vec<String>, from: &str, target: &str) -> Translation {
        let filled = spans.filled(&line.text_spans, &translated);
        let unchanged = filled.iter().zip(&line.text_spans).all(|(a, b)| a.to_lowercase() == b.to_lowercase());
        if unchanged {
            return Translation::same(line, from, target);
        }
        Translation { translated_spans: filled, ..Translation::new(line, Status::Translated, from, target) }
    }
}

fn model_target(target: &str) -> &'static str {
    catalog::code_for(target).unwrap_or(catalog::ENGLISH)
}

pub fn normalize_canonical_lang(raw: &str) -> Option<String> {
    let cleaned = raw.trim().replace('_', "-");
    let mut parts = cleaned.split('-').filter(|p| !p.is_empty());
    let primary = parts.next()?.to_ascii_lowercase();
    if !(2..=3).contains(&primary.len()) || !primary.bytes().all(|b| b.is_ascii_alphabetic()) {
        return None;
    }
    if primary != "zh" {
        return Some(primary);
    }
    let traditional = parts.any(|part| matches!(part.to_ascii_lowercase().as_str(), "hant" | "tw" | "hk" | "mo"));
    Some(if traditional { "zh-TW" } else { "zh-CN" }.to_string())
}

/// The reader's language: what they picked, else the app's, else the device's. One that has
/// no files falls through to the next, and to English at the end.
pub fn resolve_target_language(picked: Option<&str>, settings: &Settings) -> String {
    let device = crate::services::i18n::effective_device_locales();
    let choices = [picked, Some(settings.chat_translation.target_language.as_str()), settings.app_language.as_deref()];
    let mut usable = choices
        .into_iter()
        .flatten()
        .chain(device.iter().map(String::as_str))
        .filter_map(normalize_canonical_lang)
        .filter(|code| catalog::code_for(code).is_some());
    usable.next().unwrap_or_else(|| catalog::ENGLISH.to_string())
}

#[cfg(test)]
mod tests;
