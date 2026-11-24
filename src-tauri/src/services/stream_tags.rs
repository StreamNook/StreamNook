//! Twitch's stream tag rules, in one place: which picks the Tag page may ask
//! for, how tag search answers are cleaned, and how the signed-out viewer
//! poll learns a live stream's tags.
//!
//! Twitch tags are letters and digits, 1 to 25 characters, no spaces. Its tag
//! filter ignores case only (verified 2026-11-23): a full-width, accented or
//! small-capital tag is a different tag to Twitch. So picks and Twitch
//! equality use `pick_key` (lowercase); only the suggestion list groups
//! lookalikes, by `look_key`. No tag is ever removed: Twitch's drops tags
//! (`DropsEnabled` and its localized forms) show as Twitch's own site shows
//! them, from every source.

use std::collections::{HashMap, HashSet};
use std::future::Future;
use std::time::Duration;

use icu_normalizer::{ComposingNormalizerBorrowed, DecomposingNormalizerBorrowed};
use log::debug;

use crate::models::stream::TwitchStream;
use crate::services::category_tags::TagSuggestions;
use crate::services::twitch_service::TwitchService;

/// At most this many tags on one Tag page.
pub const MAX_PICKED_TAGS: usize = 5;
/// Twitch's longest tag, counted in Unicode scalars (`chars().count()`).
pub const MAX_TAG_CHARS: usize = 25;
/// Verified 2026-11-23: root `streams` refuses `first` over 30.
pub const ROOT_STREAMS_MAX_FIRST: u32 = 30;
/// Verified 2026-11-23: `searchFreeformTags` refuses `first` over 100.
pub const SEARCH_MAX_FIRST: u32 = 100;
/// The most suggestions one tag search answers.
pub const SEARCH_MAX_LIMIT: u32 = 20;
/// How long a failed tag search waits before its one retry.
pub const SEARCH_RETRY_MS: u64 = 1500;
/// The most the signed-out tags read may add to a viewer poll or a MultiNook
/// refresh.
pub const PUBLIC_TAGS_TIMEOUT: Duration = Duration::from_secs(3);

/// Twitch's own tag equality: the Unicode default full lowercase mapping
/// (final sigma included). The TS twin is `toLowerCase()` (`hasTag`).
pub fn pick_key(s: &str) -> String {
    s.to_lowercase()
}

/// The Latin small-capital letters as plain lowercase letters, plus the
/// dotless `i` (U+0131), which `look_key` folds to `i` for grouping only.
fn small_capital(c: char) -> Option<char> {
    let plain = match c as u32 {
        0x1D00 => 'a',
        0x0299 => 'b',
        0x1D04 => 'c',
        0x1D05 => 'd',
        0x1D07 => 'e',
        0xA730 => 'f',
        0x0262 => 'g',
        0x029C => 'h',
        0x026A => 'i',
        0x1D0A => 'j',
        0x1D0B => 'k',
        0x029F => 'l',
        0x1D0D => 'm',
        0x0274 => 'n',
        0x1D0F => 'o',
        0x1D18 => 'p',
        0xA7AF => 'q',
        0x0280 => 'r',
        0xA731 => 's',
        0x1D1B => 't',
        0x1D1C => 'u',
        0x1D20 => 'v',
        0x1D21 => 'w',
        0x028F => 'y',
        0x1D22 => 'z',
        0x0131 => 'i',
        _ => return None,
    };
    Some(plain)
}

/// One of the 25 small-capital letters. The dotless `i` is an ordinary
/// Turkish letter, so a label holding it is never skipped for it.
fn is_small_capital(c: char) -> bool {
    small_capital(c).is_some() && c as u32 != 0x0131
}

/// Whether `s` holds a small-capital letter.
pub fn has_small_capital(s: &str) -> bool {
    s.chars().any(is_small_capital)
}

/// The combining diacritic blocks only. Thai, Devanagari and other scripts'
/// vowel signs are combining marks too, and stay, so two different words in
/// those scripts never fold together.
fn is_diacritic(c: char) -> bool {
    matches!(
        c as u32,
        0x0300..=0x036F | 0x1AB0..=0x1AFF | 0x1DC0..=0x1DFF | 0x20D0..=0x20FF | 0xFE20..=0xFE2F
    )
}

/// The key the suggestion list groups lookalikes by: NFKD (full-width and
/// other compatibility forms to plain ones), combining diacritics dropped,
/// small capitals and the dotless `i` mapped, then lowercased.
pub fn look_key(s: &str) -> String {
    let plain: String = DecomposingNormalizerBorrowed::new_nfkd()
        .normalize(s)
        .chars()
        .filter(|c| !is_diacritic(*c))
        .map(|c| small_capital(c).unwrap_or(c))
        .collect();
    plain.to_lowercase()
}

/// Whether `s` is already in NFKC: false for full-width forms, decomposed
/// accents and other compatibility characters.
pub fn nfkc_stable(s: &str) -> bool {
    ComposingNormalizerBorrowed::new_nfkc().normalize(s) == s
}

/// One tag as Twitch takes it: every whitespace char (Unicode White_Space,
/// what `char::is_whitespace` tests) removed; `None` when nothing is left,
/// when it is longer than 25 characters, or when its NFKD form holds a
/// control char or ASCII punctuation or a symbol (so a full-width `!` is
/// refused like `!`). Letters and combining marks of every script pass. The
/// text comes back as written, never folded.
pub fn clean_tag(raw: &str) -> Option<String> {
    let tag: String = raw.chars().filter(|c| !c.is_whitespace()).collect();
    if tag.is_empty() || tag.chars().count() > MAX_TAG_CHARS {
        return None;
    }
    let refused = DecomposingNormalizerBorrowed::new_nfkd()
        .normalize(&tag)
        .chars()
        .any(|c| c.is_control() || c.is_ascii_punctuation());
    if refused {
        return None;
    }
    Some(tag)
}

/// The Tag page's picks as Twitch should get them: each cleaned, the first of
/// each `pick_key` kept, at most five. Nothing valid is an error: an empty
/// `freeformTags` list asks Twitch for every live stream.
pub fn clean_picked_tags(raw: &[String]) -> Result<Vec<String>, String> {
    let mut seen = HashSet::new();
    let picked: Vec<String> = raw
        .iter()
        .filter_map(|r| clean_tag(r))
        .filter(|t| seen.insert(pick_key(t)))
        .take(MAX_PICKED_TAGS)
        .collect();
    if picked.is_empty() {
        Err("no tags to look for".to_string())
    } else {
        Ok(picked)
    }
}

/// Twitch's tag names for a search, cleaned: only labels already clean (a
/// label with a space is dropped, never rewritten), grouped by `look_key` in
/// Twitch's order of first appearance. Each group keeps the label Twitch
/// ranks first, skipping a label only when it is not NFKC-stable or holds a
/// small capital (then the next one in Twitch's order that passes); when none
/// passes, the group's first label stays. The survivor sits at its group's
/// first place. At most `limit`.
pub fn clean_suggestions(raw: &[String], limit: usize) -> Vec<String> {
    let mut groups: Vec<Vec<&str>> = Vec::new();
    let mut index: HashMap<String, usize> = HashMap::new();
    for label in raw {
        if clean_tag(label).as_deref() != Some(label.as_str()) {
            continue;
        }
        let key = look_key(label);
        match index.get(&key) {
            Some(&at) => groups[at].push(label.as_str()),
            None => {
                index.insert(key, groups.len());
                groups.push(vec![label.as_str()]);
            }
        }
    }
    groups
        .into_iter()
        .map(|group| {
            group
                .iter()
                .copied()
                .find(|l| nfkc_stable(l) && !has_small_capital(l))
                .unwrap_or(group[0])
                .to_string()
        })
        .take(limit)
        .collect()
}

/// The typed text offered as "Show streams tagged ...": cleaned, as written;
/// `None` when it is not a valid tag or a shown label is the same tag to
/// Twitch (`pick_key`). `Espanol` shown still offers a typed `Espanol` with
/// an accent: they are two tags to Twitch.
pub fn offer_typed(query: &str, labels: &[String]) -> Option<String> {
    let typed = clean_tag(query)?;
    let key = pick_key(&typed);
    if labels.iter().any(|l| pick_key(l) == key) {
        None
    } else {
        Some(typed)
    }
}

/// How many names to ask Twitch for: lookalike groups shorten the list, so
/// twice the limit plus ten, never above Twitch's cap.
pub fn search_first(limit: u32) -> u32 {
    limit.saturating_mul(2).saturating_add(10).min(SEARCH_MAX_FIRST)
}

/// What one tag search does: answer at once with no request, or ask Twitch.
#[derive(Debug, PartialEq)]
pub enum SearchPlan {
    Skip(TagSuggestions),
    Ask { query: String, first: u32, limit: usize },
}

/// Blank text, or text over 25 characters once its spaces are removed, asks
/// nothing. Otherwise the trimmed text is sent with its spaces (Twitch's
/// search ignores them). `limit` is held to 1 to 20.
pub fn search_plan(query: &str, limit: u32) -> SearchPlan {
    let limit = limit.clamp(1, SEARCH_MAX_LIMIT);
    let query = query.trim();
    let bare = query.chars().filter(|c| !c.is_whitespace()).count();
    if bare == 0 || bare > MAX_TAG_CHARS {
        return SearchPlan::Skip(TagSuggestions { labels: Vec::new(), offer_typed: None, retry_after_ms: None });
    }
    SearchPlan::Ask { query: query.to_string(), first: search_first(limit), limit: limit as usize }
}

/// The answer for one read: Twitch's names cleaned and the typed offer, or,
/// when the read failed, no names, the offer against none, and a retry hint.
pub fn answer_from(query: &str, limit: usize, read: Result<Vec<String>, String>) -> TagSuggestions {
    match read {
        Ok(raw) => {
            let labels = clean_suggestions(&raw, limit);
            let offer = offer_typed(query, &labels);
            TagSuggestions { labels, offer_typed: offer, retry_after_ms: None }
        }
        Err(_) => TagSuggestions {
            labels: Vec::new(),
            offer_typed: offer_typed(query, &[]),
            retry_after_ms: Some(SEARCH_RETRY_MS),
        },
    }
}

/// Tag names Twitch knows for typed text, for every tag search box. Never an
/// error: a failed read answers `retry_after_ms` with the typed offer kept.
pub async fn search(query: &str, limit: u32) -> TagSuggestions {
    match search_plan(query, limit) {
        SearchPlan::Skip(answer) => answer,
        SearchPlan::Ask { query, first, limit } => {
            let read = TwitchService::search_stream_tags(&query, first).await.map_err(|e| e.to_string());
            if let Err(e) = &read {
                debug!("[StreamTags] tag search failed: {e}");
            }
            answer_from(&query, limit, read)
        }
    }
}

/// A page the hidden-channels filter emptied while Twitch has more: read one
/// more page, or paging would stop at a page of hidden channels.
pub fn needs_second_read(raw_len: usize, kept_len: usize, next: Option<&str>) -> bool {
    raw_len > 0 && kept_len == 0 && next.is_some()
}

/// One live user's tags from the signed-out tags read: the broadcast's start
/// and its tags exactly as Twitch sent them.
#[derive(Clone, Debug, PartialEq)]
pub struct PublicTags {
    pub created_at: String,
    pub tags: Vec<String>,
}

/// Puts the public tags read's answer on the rows that do not know their
/// tags: by user id, only for the same broadcast (`created_at` equal to the
/// row's `started_at`, and not empty). An empty list is "known none". A row
/// that knows its tags, an id the answer lacks and another broadcast's
/// answer leave the row as it is.
pub fn merge_public_tags(rows: &mut [TwitchStream], answer: &HashMap<String, PublicTags>) {
    for row in rows.iter_mut().filter(|r| r.tags.is_none()) {
        if let Some(found) = answer.get(&row.user_id) {
            if !found.created_at.is_empty() && found.created_at == row.started_at {
                row.tags = Some(found.tags.clone());
            }
        }
    }
}

/// Asks Twitch, with no account, for the tags of the rows that do not know
/// them (the signed-out viewer poll's rows, signed-out MultiNook tiles). It
/// returns nothing: a failed or slow read only logs and leaves those rows
/// unknown, so no liveness answer ever waits on it past 3 s or fails for it.
pub async fn fill_public_tags(rows: &mut [TwitchStream]) {
    fill_public_tags_with(rows, |ids| async move { TwitchService::get_stream_tags_public(&ids).await }).await
}

/// `fill_public_tags` with the read passed in (the tests' slow fake).
pub(crate) async fn fill_public_tags_with<F, Fut>(rows: &mut [TwitchStream], read: F)
where
    F: FnOnce(Vec<String>) -> Fut,
    Fut: Future<Output = anyhow::Result<HashMap<String, PublicTags>>>,
{
    let ids: Vec<String> = rows
        .iter()
        .filter(|r| r.tags.is_none() && !r.user_id.is_empty())
        .map(|r| r.user_id.clone())
        .collect();
    if ids.is_empty() {
        return;
    }
    match tokio::time::timeout(PUBLIC_TAGS_TIMEOUT, read(ids)).await {
        Ok(Ok(answer)) => merge_public_tags(rows, &answer),
        Ok(Err(e)) => debug!("[StreamTags] public tags read failed: {e}; tags left unknown"),
        Err(_) => debug!("[StreamTags] public tags read took over 3 s; tags left unknown"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Test text with `<hex>` standing for one code point, so no vector
    /// depends on how an editor stores accents, widths or Greek letters.
    fn u(s: &str) -> String {
        let mut out = String::new();
        let mut rest = s;
        while let Some(open) = rest.find('<') {
            out.push_str(&rest[..open]);
            let close = rest[open..].find('>').expect("a closing >") + open;
            let code = u32::from_str_radix(&rest[open + 1..close], 16).expect("a hex code point");
            out.push(char::from_u32(code).expect("a code point"));
            rest = &rest[close + 1..];
        }
        out.push_str(rest);
        out
    }

    fn us(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| u(s)).collect()
    }

    fn strings(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    /// Full-width "Vtuber".
    const WIDE_VTUBER: &str = "<FF36><FF54><FF55><FF42><FF45><FF52>";
    /// "Vtuber" with every letter but the first full-width.
    const HALF_WIDE_VTUBER: &str = "v<FF54><FF55><FF42><FF45><FF52>";
    /// Small-capital "art".
    const SMALL_ART: &str = "<1D00><280><1D1B>";
    /// "Espanol" with a precomposed n-tilde.
    const ESPANOL_TILDE: &str = "Espa<F1>ol";
    /// Thai, with no combining sign, and a Thai word with two combining signs.
    const THAI: &str = "<E20><E32><E29><E32><E44><E17><E22>";
    const THAI_MARKS: &str = "<E17><E35><E48>";
    /// Devanagari, with a combining sign.
    const DEVANAGARI: &str = "<939><93F><902><926><940>";
    const JAPANESE: &str = "<65E5><672C><8A9E>";

    fn row(user_id: &str, started_at: &str, tags: Option<&[&str]>) -> TwitchStream {
        let mut r: TwitchStream = serde_json::from_value(serde_json::json!({
            "id": "s", "user_id": user_id, "user_name": user_id, "user_login": user_id,
            "title": "t", "viewer_count": 1, "game_name": "Art", "thumbnail_url": "", "started_at": started_at
        }))
        .expect("a minimal stream row");
        r.tags = tags.map(strings);
        r
    }

    fn public(created_at: &str, tags: &[&str]) -> PublicTags {
        PublicTags { created_at: created_at.to_string(), tags: strings(tags) }
    }

    /// The source of one function: from its head to the first line that closes
    /// it at `indent`. CRLF is normalized (the Windows checkout is CRLF).
    fn body(src: &str, head: &str, indent: &str) -> String {
        let src = src.replace("\r\n", "\n");
        let start = src.find(head).unwrap_or_else(|| panic!("{head} not found"));
        let close = format!("\n{indent}}}\n");
        let end = src[start..].find(&close).unwrap_or_else(|| panic!("{head} never closes")) + start;
        src[start..end].to_string()
    }

    /// This file's own code, its test module cut off, CRLF normalized.
    fn live_source() -> String {
        let src = include_str!("stream_tags.rs").replace("\r\n", "\n");
        let cut = src.find("#[cfg(test)]").expect("the test module");
        src[..cut].to_string()
    }

    #[test]
    fn clean_picked_tags_rules() {
        // Fails without clean_picked_tags: `[]` would ask Twitch for every live stream and spaced tags match nothing.
        let mut raw = us(&[" English ", "english", "dark souls", ""]);
        raw.push("x".repeat(26));
        raw.extend(us(&["x!y", "x<FF01>y", "DropsEnabled", WIDE_VTUBER, "Vtuber", "a"]));
        assert_eq!(clean_picked_tags(&raw), Ok(us(&["English", "darksouls", "DropsEnabled", WIDE_VTUBER, "Vtuber"])));
        assert!(clean_picked_tags(&us(&["", "   ", "x!y", "x<FF01>y"])).is_err());
        assert!(clean_picked_tags(&[]).is_err());
    }

    #[test]
    fn clean_picked_tags_keeps_lookalikes() {
        // Fails without case-only dedupe: a width fold merges two tags Twitch keeps apart.
        assert_eq!(clean_picked_tags(&us(&[WIDE_VTUBER, "Vtuber"])), Ok(us(&[WIDE_VTUBER, "Vtuber"])));
        assert_eq!(clean_picked_tags(&strings(&["Vtuber", "VTUBER"])), Ok(strings(&["Vtuber"])));
    }

    #[test]
    fn system_tags_are_ordinary_tags() {
        // Fails without: a leftover system-tag rule would refuse or drop Twitch's drops tags here.
        assert_eq!(clean_tag("DropsEnabled").as_deref(), Some("DropsEnabled"));
        assert_eq!(clean_tag(&u("Drops<6709><52B9>")), Some(u("Drops<6709><52B9>")));
        let drops = strings(&["DropsEnabled", "DropsActivados", "DropsAktiviert"]);
        assert_eq!(clean_suggestions(&drops, 8), drops);
        assert_eq!(offer_typed("DropsEnabled", &[]), Some("DropsEnabled".to_string()));
    }

    #[test]
    fn no_system_tag_code_remains() {
        // Guard: passes before the change; fails if a round 2 system-tag helper is copied back in.
        let needles = [concat!("is_system", "_tag"), concat!("without_system", "_tags"), concat!("de_row", "_tags"), concat!("SYSTEM", "_TAG")];
        let sources = [
            ("stream_tags.rs", live_source()),
            ("models/stream.rs", include_str!("../models/stream.rs").to_string()),
            ("twitch_service.rs", include_str!("twitch_service.rs").to_string()),
        ];
        for (file, src) in &sources {
            for needle in needles {
                assert!(!src.contains(needle), "{file} names {needle}");
            }
        }
    }

    #[test]
    fn look_key_folds_lookalikes() {
        // Fails without look_key: accents, widths and small capitals never group.
        for (text, key) in [
            (WIDE_VTUBER, "vtuber"),
            (HALF_WIDE_VTUBER, "vtuber"),
            ("Engl<ED>sh", "english"),
            ("Engli<301>sh", "english"),
            (SMALL_ART, "art"),
            ("Engl<131>sh", "english"),
            (THAI, THAI),
            (THAI_MARKS, THAI_MARKS),
            (DEVANAGARI, DEVANAGARI),
            (JAPANESE, JAPANESE),
        ] {
            assert_eq!(look_key(&u(text)), u(key), "{text}");
        }
    }

    #[test]
    fn clean_suggestions_keeps_twitchs_first() {
        // Fails without the round 3 survivor rule: a plain-ASCII rule gives ["Espanol"] and ["Kadin"].
        assert_eq!(clean_suggestions(&us(&[ESPANOL_TILDE, "Espanol"]), 8), us(&[ESPANOL_TILDE]));
        assert_eq!(clean_suggestions(&us(&["Espanol", ESPANOL_TILDE]), 8), us(&["Espanol"]));
        assert_eq!(clean_suggestions(&us(&[WIDE_VTUBER, "Vtuber"]), 8), us(&["Vtuber"]));
        let mut crowd = us(&[WIDE_VTUBER, HALF_WIDE_VTUBER, "Vtuber", SMALL_ART, "art", "a b"]);
        crowd.push("x".repeat(26));
        assert_eq!(clean_suggestions(&crowd, 8), us(&["Vtuber", "art"]));
        let english = us(&["English", "Engl<ED>sh", "engl<EC>sh", "<FF25><FF2E><FF27><FF2C><FF29><FF33><FF28>", "Engl<131>sh", "EnglishFriendly"]);
        assert_eq!(clean_suggestions(&english, 8), us(&["English", "EnglishFriendly"]));
        assert_eq!(clean_suggestions(&us(&["Engli<301>sh", "Engl<ED>sh"]), 8), us(&["Engl<ED>sh"]), "decomposed is not NFKC-stable");
        assert_eq!(clean_suggestions(&us(&[SMALL_ART]), 8), us(&[SMALL_ART]), "no label passes: the first stays");
        assert_eq!(clean_suggestions(&us(&["Kad<131>n", "Kadin"]), 8), us(&["Kad<131>n"]), "the dotless i is no small capital");
        assert_eq!(clean_suggestions(&us(&[THAI]), 8), us(&[THAI]));
        assert_eq!(clean_suggestions(&us(&["x", WIDE_VTUBER, "y", "Vtuber"]), 8), us(&["x", "Vtuber", "y"]), "the survivor takes its group's first place");
        assert_eq!(clean_suggestions(&strings(&["a1", "a2", "a3"]), 2), strings(&["a1", "a2"]));
    }

    #[test]
    fn nfkc_stable_and_small_capitals() {
        // Fails without the helpers the survivor rule reads.
        for stable in [ESPANOL_TILDE, "Vtuber", THAI] {
            assert!(nfkc_stable(&u(stable)), "{stable}");
        }
        for unstable in [WIDE_VTUBER, "Engli<301>sh", "<FB01>re"] {
            assert!(!nfkc_stable(&u(unstable)), "{unstable}");
        }
        assert!(has_small_capital(&u(SMALL_ART)));
        assert!(!has_small_capital(&u("Kad<131>n")));
        assert!(!has_small_capital("art"));
    }

    #[test]
    fn normalizers_are_built_per_use() {
        // Guard: keeps the decision "normalizers built per use, no static" from drifting.
        let src = live_source();
        // Whitespace-free, so a call broken across lines still matches.
        let compact: String = src.split_whitespace().collect();
        assert!(compact.contains(concat!("DecomposingNormalizerBorrowed::new_nfkd()", ".normalize(")));
        assert!(compact.contains(concat!("ComposingNormalizerBorrowed::new_nfkc()", ".normalize(")));
        let static_normalizer = src.lines().any(|l| {
            let t = l.trim_start();
            (t.starts_with("static ") || t.starts_with("pub static ") || t.starts_with("pub(crate) static ")) && t.contains("Normalizer")
        });
        assert!(!static_normalizer, "a normalizer held in a static");
    }

    #[test]
    fn offer_typed_rules() {
        // Fails without offer_typed: each surface offered "dark souls", which matches nothing.
        assert_eq!(offer_typed("dark souls", &strings(&["darksouls3"])), Some("darksouls".to_string()));
        assert_eq!(offer_typed("vtuber", &strings(&["VTuber"])), None);
        assert_eq!(offer_typed(&u(WIDE_VTUBER), &[]), Some(u(WIDE_VTUBER)));
        assert_eq!(offer_typed(&u(ESPANOL_TILDE), &strings(&["Espanol"])), Some(u(ESPANOL_TILDE)));
        assert_eq!(offer_typed("DropsEnabled", &[]), Some("DropsEnabled".to_string()));
        for bad in ["x!", "x<FF01>", "", "   "] {
            assert_eq!(offer_typed(&u(bad), &[]), None, "{bad}");
        }
        assert_eq!(offer_typed(&"x".repeat(26), &[]), None);
    }

    #[test]
    fn pick_key_vectors() {
        // Fails without the Unicode default lowercase on this side. The TS twin (`hasTag` in
        // src/utils/streamTags.test.ts) runs this same table.
        for (text, key) in [
            ("<39F><394><39F><3A3>", "<3BF><3B4><3BF><3C2>"),
            ("<3A3><391>", "<3C3><3B1>"),
            ("<130>stanbul", "i<307>stanbul"),
            ("<1C5>", "<1C6>"),
            ("Vtuber", "vtuber"),
        ] {
            assert_eq!(pick_key(&u(text)), u(key), "{text}");
        }
        for (a, b) in [
            ("<130>stanbul", "i<307>stanbul"),
            ("<1C5>", "<1C6>"),
            ("Vtuber", "vtuber"),
            ("<39F><394><39F><3A3>", "<3BF><3B4><3BF><3C2>"),
        ] {
            assert_eq!(pick_key(&u(a)), pick_key(&u(b)), "{a} / {b}");
        }
        for (a, b) in [("<3BF><3B4><3BF><3C3>", "<39F><394><39F><3A3>"), (WIDE_VTUBER, "vtuber")] {
            assert_ne!(pick_key(&u(a)), pick_key(&u(b)), "{a} / {b}");
        }
    }

    #[test]
    fn clean_tag_whitespace_vectors() {
        // Fails without White_Space removal (char::is_whitespace). The TS twin `stripTagSpace` runs this table.
        for raw in ["a<85>b", "a<3000>b", "a<A0>b", "a<9>b"] {
            assert_eq!(clean_tag(&u(raw)).as_deref(), Some("ab"), "{raw}");
        }
        assert_eq!(clean_tag(&u("a<FEFF>b")), Some(u("a<FEFF>b")), "U+FEFF is not White_Space");
    }

    #[test]
    fn merge_public_tags_rules() {
        // Fails without merge_public_tags: signed-out chips never refresh, or a restarted broadcast gets old tags.
        let mut rows = vec![
            row("1", "T1", None),
            row("2", "T2", None),
            row("3", "T3", None),
            row("4", "T4", Some(&["Kept"])),
            row("5", "T5", None),
            row("6", "", None),
        ];
        let answer: HashMap<String, PublicTags> = [
            ("1", public("T1", &["English", "DropsEnabled"])),
            ("2", public("T2", &[])),
            ("3", public("OTHER", &["Old"])),
            ("4", public("T4", &["New"])),
            ("6", public("", &["X"])),
        ]
        .into_iter()
        .map(|(id, p)| (id.to_string(), p))
        .collect();
        merge_public_tags(&mut rows, &answer);
        assert_eq!(rows[0].tags, Some(strings(&["English", "DropsEnabled"])), "every tag as Twitch sent it");
        assert_eq!(rows[1].tags, Some(Vec::new()), "an empty list is known none");
        assert_eq!(rows[2].tags, None, "another broadcast's tags are not this one's");
        assert_eq!(rows[3].tags, Some(strings(&["Kept"])), "known tags are not replaced");
        assert_eq!(rows[4].tags, None, "an id the answer lacks stays unknown");
        assert_eq!(rows[5].tags, None, "no broadcast start, no match");
        // The failure path's state: nothing answered, nothing known.
        let mut failed = vec![row("1", "T1", None)];
        merge_public_tags(&mut failed, &HashMap::new());
        assert_eq!(failed[0].tags, None);
    }

    #[tokio::test(start_paused = true)]
    async fn fill_public_tags_gives_up_after_3_s() {
        // Fails without the timeout: the 10 s fake holds the call (and the viewer poll) for 10 s.
        let mut rows = vec![row("1", "T1", None)];
        let answer: HashMap<String, PublicTags> = [("1".to_string(), public("T1", &["English"]))].into_iter().collect();
        let start = tokio::time::Instant::now();
        fill_public_tags_with(&mut rows, move |_ids| async move {
            tokio::time::sleep(Duration::from_secs(10)).await;
            Ok::<_, anyhow::Error>(answer)
        })
        .await;
        assert_eq!(start.elapsed(), Duration::from_secs(3));
        assert_eq!(rows[0].tags, None);
    }

    #[tokio::test(start_paused = true)]
    async fn fill_public_tags_asks_only_for_unknown_rows_and_fills_them() {
        // Fails without fill_public_tags_with: no read, no tags; or known rows asked again.
        let mut rows = vec![row("1", "T1", None), row("2", "T2", Some(&["A"]))];
        let answer: HashMap<String, PublicTags> = [("1".to_string(), public("T1", &["English"]))].into_iter().collect();
        let seen = std::cell::RefCell::new(Vec::new());
        fill_public_tags_with(&mut rows, |ids| {
            *seen.borrow_mut() = ids;
            async move { Ok::<_, anyhow::Error>(answer) }
        })
        .await;
        assert_eq!(*seen.borrow(), strings(&["1"]));
        assert_eq!(rows[0].tags, Some(strings(&["English"])));
        assert_eq!(rows[1].tags, Some(strings(&["A"])));
    }

    #[tokio::test(start_paused = true)]
    async fn fill_public_tags_keeps_rows_unknown_on_an_error() {
        // Fails if an error were read as "known none" (Some([])).
        let mut rows = vec![row("1", "T1", None)];
        fill_public_tags_with(&mut rows, |_ids| async {
            Err::<HashMap<String, PublicTags>, _>(anyhow::anyhow!("Twitch answered HTTP 429"))
        })
        .await;
        assert_eq!(rows[0].tags, None);
    }

    #[tokio::test(start_paused = true)]
    async fn fill_public_tags_asks_nothing_when_every_row_knows() {
        // Fails without the early return: a signed-in session would send a public read every poll.
        let calls = std::cell::Cell::new(0u32);
        let mut rows = vec![row("1", "T1", Some(&["A"])), row("2", "T2", Some(&[]))];
        fill_public_tags_with(&mut rows, |_ids| {
            calls.set(calls.get() + 1);
            async { Ok::<_, anyhow::Error>(HashMap::new()) }
        })
        .await;
        assert_eq!(calls.get(), 0);
    }

    #[test]
    fn fill_public_tags_is_bounded_and_returns_nothing() {
        // Fails without the 3 s bound, or with a Result that a caller could `?` into no liveness answer.
        let src = live_source();
        assert!(src.contains(concat!("PUBLIC_TAGS_TIMEOUT: Duration = ", "Duration::from_secs(3)")));
        assert!(src.contains(concat!("tokio::time::timeout(", "PUBLIC_TAGS_TIMEOUT,")));
        let plain = &src[src.find("pub async fn fill_public_tags(").expect("fill_public_tags")..];
        assert!(!plain[..plain.find('{').unwrap()].contains("->"), "fill_public_tags returns ()");
        let with = &src[src.find("pub(crate) async fn fill_public_tags_with<").expect("fill_public_tags_with")..];
        assert!(!with[..with.find("where").unwrap()].contains("->"), "fill_public_tags_with returns ()");
    }

    #[test]
    fn answer_from_on_failure() {
        // Fails without answer_from: a failed read could not say so, and the typed offer was lost.
        assert_eq!(
            answer_from("dark souls", 8, Err("Twitch answered HTTP 429".to_string())),
            TagSuggestions { labels: Vec::new(), offer_typed: Some("darksouls".to_string()), retry_after_ms: Some(1500) }
        );
        assert_eq!(
            answer_from("vtub", 8, Ok(strings(&["VTuber", "vtuber", "VTuberEN"]))),
            TagSuggestions { labels: strings(&["VTuber", "VTuberEN"]), offer_typed: Some("vtub".to_string()), retry_after_ms: None }
        );
    }

    #[test]
    fn search_plan_skips_blank_and_long_text() {
        // Fails without search_plan: every keystroke and a pasted page would reach Twitch.
        for blank in ["", "   "] {
            assert_eq!(search_plan(blank, 8), SearchPlan::Skip(TagSuggestions::default()), "{blank:?}");
        }
        assert_eq!(search_plan(&"x".repeat(26), 8), SearchPlan::Skip(TagSuggestions::default()));
        assert_eq!(search_plan(" vtub ", 8), SearchPlan::Ask { query: "vtub".to_string(), first: 26, limit: 8 });
        let spaced = format!("{} {}", "x".repeat(20), "y".repeat(5));
        assert_eq!(search_plan(&spaced, 8), SearchPlan::Ask { query: spaced.clone(), first: 26, limit: 8 });
        assert_eq!(search_plan("dark souls", 0), SearchPlan::Ask { query: "dark souls".to_string(), first: 12, limit: 1 });
        assert_eq!(search_plan("vtub", 500), SearchPlan::Ask { query: "vtub".to_string(), first: 50, limit: 20 });
    }

    #[test]
    fn search_first_scales_and_caps() {
        // Fails without search_first: lookalike groups shorten the list below the limit.
        assert_eq!(search_first(8), 26);
        assert_eq!(search_first(20), 50);
        assert_eq!(search_first(45), 100);
        assert_eq!(search_first(u32::MAX), 100);
    }

    #[test]
    fn needs_second_read_rules() {
        // Fails without needs_second_read: paging stops at a page of hidden channels.
        assert!(needs_second_read(3, 0, Some("gql:c")));
        assert!(!needs_second_read(3, 1, Some("gql:c")), "something left to show");
        assert!(!needs_second_read(0, 0, Some("gql:c")), "Twitch sent nothing");
        assert!(!needs_second_read(3, 0, None), "no next page");
    }

    #[test]
    fn get_streams_by_tags_command_filters_and_stamps() {
        // Fails without the command's post-steps: hidden channels show and drops marks vanish on the Tag page.
        let commands = include_str!("../commands/twitch.rs");
        let command = body(commands, "pub async fn get_streams_by_tags(", "");
        for needle in ["clean_picked_tags(", "retain_twitch(&mut streams,", "Realm::Browse", "stamp_drops(&mut streams)", "needs_second_read("] {
            assert!(command.contains(needle), "get_streams_by_tags lacks {needle}");
        }
        assert!(!command.contains("record_streams"), "cross-category rows must not churn the category tag pools");
        let search = body(commands, "pub async fn search_stream_tags(", "");
        assert!(search.contains("Ok(crate::services::stream_tags::search(&query, limit).await)"));
        let service = include_str!("twitch_service.rs");
        for head in ["pub async fn get_streams_by_tags(", "pub async fn search_stream_tags(", "pub async fn get_stream_tags_public("] {
            let read = body(service, head, "    ");
            assert!(read.contains("Self::gql_public_read("), "{head}");
            assert!(!read.contains("TWITCH_GQL_CLIENT_ID"), "{head}");
        }
    }
}
