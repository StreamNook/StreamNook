//! Every settings row the phones show, with the paths it writes and the
//! words people search for it by. Settings search ranks rows against a query;
//! the "changed from default" review lists the rows whose paths differ from a
//! fresh install. The rows live in `settings_catalog.json` beside this file.

use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct CatalogRow {
    /// The settings page: `player`, `adFree`, `chat`, `moderation`, `theme`, `notifications`, `automations`, `cache`, `support`.
    pub page: String,
    pub section: String,
    pub title: String,
    #[serde(default)]
    pub paths: Vec<String>,
    /// Drawn nested under another row.
    #[serde(default)]
    pub nested: bool,
    #[serde(default)]
    pub detail: String,
    #[serde(default)]
    pub aliases: Vec<String>,
    /// The brand whose logo stands in for its name in the title (`7tv`, `ffz`, `bttv`).
    #[serde(default)]
    pub logo: Option<String>,
    /// For a nested row, the title of the row it is drawn under, so a search
    /// hit can say where it lives ("Size" under "GIFs" is not the emote "Size").
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub under: Option<String>,
    /// Not drawn on the iPhone, where it does nothing yet: search and the
    /// changed review skip it there. Its saved value is kept, and Android and
    /// desktop still show it.
    #[serde(default, skip_serializing)]
    pub hidden_on_ios: bool,
    /// What this build must have for the row to be drawn at all: a
    /// `client_capabilities` field (`combined_chat`), `watch:<platform>`
    /// for a row that only touches that platform, or `alert:<type>` for a
    /// row about an alert type (`services::alert_types`) this build must
    /// send. `|` between names means any
    /// one of them. Search and the changed review skip the row on a build
    /// without it, on every platform, so they hide exactly what the pages hide.
    #[serde(default, skip_serializing)]
    pub needs: Option<String>,
    /// Localized title in the active locale (`title` stays canonical English as an id).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title_text: Option<String>,
    /// Localized section header in the active locale (`section` stays canonical English as an id).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub section_text: Option<String>,
    /// Localized description in the active locale (`detail` stays canonical English).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub detail_text: Option<String>,
    /// Localized parent row title for a nested row (`under` stays canonical English).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub under_text: Option<String>,
}

impl CatalogRow {
    fn section_key(&self) -> String {
        format!("settings-section-{}", crate::services::i18n::slugify_key(&self.section))
    }

    fn title_scoped_key(&self) -> String {
        format!(
            "settings-row-{}-{}",
            crate::services::i18n::slugify_key(&self.section),
            crate::services::i18n::slugify_key(&self.title),
        )
    }

    fn title_key(&self) -> String {
        format!("settings-row-{}", crate::services::i18n::slugify_key(&self.title))
    }

    fn detail_desc_key(&self) -> String {
        crate::services::i18n::desc_key(&self.detail)
    }

    fn detail_scoped_key(&self) -> String {
        format!("{}-desc", self.title_scoped_key())
    }

    fn detail_row_key(&self) -> String {
        format!("{}-desc", self.title_key())
    }

    fn aliases_key(&self) -> String {
        format!("settings-aliases-{}", crate::services::i18n::slugify_key(&self.title))
    }

    fn under_scoped_key(&self) -> String {
        format!(
            "settings-row-{}-{}",
            crate::services::i18n::slugify_key(&self.section),
            crate::services::i18n::slugify_key(self.under.as_deref().unwrap_or("")),
        )
    }

    fn under_title_key(&self) -> String {
        format!("settings-row-{}", crate::services::i18n::slugify_key(self.under.as_deref().unwrap_or("")))
    }
}

/// Whether this build has the capability `need` names.
fn build_has(need: &str) -> bool {
    if let Some(platform) = need.strip_prefix("watch:") {
        return crate::services::account_roster::can_watch(platform);
    }
    if let Some(alert) = need.strip_prefix("alert:") {
        return crate::services::alert_types::works(alert);
    }
    if let Some(notice) = need.strip_prefix("notice:") {
        return crate::services::notice_types::shows(notice);
    }
    if need == "smiley_style" {
        return crate::services::twitch_smiley_style::row_shown();
    }
    crate::services::client_capabilities::has(need)
}

/// Whether a row is drawn on this platform's settings pages, given what the
/// build has (`has` answers one capability name).
fn shown(row: &CatalogRow, ios: bool, has: &dyn Fn(&str) -> bool) -> bool {
    if ios && row.hidden_on_ios {
        return false;
    }
    match row.needs.as_deref() {
        Some(needs) => needs.split('|').map(str::trim).any(|n| has(n)),
        None => true,
    }
}

const IOS: bool = cfg!(target_os = "ios");

#[derive(Deserialize)]
struct Catalog {
    rows: Vec<CatalogRow>,
}

/// A nested row sits under the nearest row above it on the same page and
/// section that is not nested itself.
fn link_nested(rows: &mut [CatalogRow]) {
    let mut parent: Option<(String, String, String)> = None;
    for row in rows.iter_mut() {
        if !row.nested {
            parent = Some((row.page.clone(), row.section.clone(), row.title.clone()));
            continue;
        }
        row.under = parent
            .as_ref()
            .filter(|(page, section, _)| *page == row.page && *section == row.section)
            .map(|(_, _, title)| title.clone());
    }
}

static ROWS: Lazy<Vec<CatalogRow>> = Lazy::new(|| {
    let mut rows = serde_json::from_str::<Catalog>(include_str!("settings_catalog.json")).map(|c| c.rows).unwrap_or_default();
    link_nested(&mut rows);
    rows
});

pub fn rows() -> &'static [CatalogRow] {
    &ROWS
}

/// The order pages are listed in, so ties read top to bottom like the You tab.
const PAGE_ORDER: &[&str] =
    &["player", "adFree", "chat", "moderation", "theme", "notifications", "automations", "cache", "support"];

fn page_name(page: &str) -> &'static str {
    match page {
        "player" => "player",
        "adFree" => "ad-free ad free",
        "chat" => "chat",
        "moderation" => "moderation mod",
        "theme" => "theme",
        "notifications" => "notifications",
        "automations" => "automations rules",
        "cache" => "cache",
        _ => "support",
    }
}

fn localized_page_name(page: &str) -> String {
    normalize(&crate::services::i18n::t(match page {
        "player" => "settings-page-player",
        "adFree" => "settings-page-ad-free",
        "chat" => "settings-page-chat",
        "moderation" => "settings-page-moderation",
        "theme" => "settings-page-theme",
        "notifications" => "settings-page-notifications",
        "automations" => "settings-page-automations",
        "cache" => "settings-page-cache",
        _ => "settings-page-support",
    }))
}

fn localized_section(row: &CatalogRow) -> String {
    crate::services::i18n::try_t(&row.section_key()).unwrap_or_else(|| row.section.clone())
}

fn localized_title(row: &CatalogRow) -> String {
    crate::services::i18n::try_t(&row.title_scoped_key())
        .or_else(|| crate::services::i18n::try_t(&row.title_key()))
        .unwrap_or_else(|| row.title.clone())
}

fn localized_detail(row: &CatalogRow) -> Option<String> {
    if row.detail.is_empty() {
        return None;
    }
    Some(
        crate::services::i18n::try_t(&row.detail_desc_key())
            .or_else(|| crate::services::i18n::try_t(&row.detail_scoped_key()))
            .or_else(|| crate::services::i18n::try_t(&row.detail_row_key()))
            .unwrap_or_else(|| row.detail.clone()),
    )
}

fn localized_under(row: &CatalogRow) -> Option<String> {
    let under = row.under.as_ref()?;
    Some(
        crate::services::i18n::try_t(&row.under_scoped_key())
            .or_else(|| crate::services::i18n::try_t(&row.under_title_key()))
            .unwrap_or_else(|| under.clone()),
    )
}

fn localized_aliases(row: &CatalogRow) -> Vec<String> {
    if row.aliases.is_empty() || crate::services::i18n::locale() == sn_i18n::LocaleId::EnUs {
        return Vec::new();
    }
    crate::services::i18n::try_t(&row.aliases_key())
        .map(|raw| {
            raw.split([',', '、'])
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(normalize)
                .collect()
        })
        .unwrap_or_default()
}

/// Clone a row with its localized display fields filled in for the active locale.
pub fn localize_row(row: &CatalogRow) -> CatalogRow {
    let mut out = row.clone();
    out.title_text = Some(localized_title(row));
    out.section_text = Some(localized_section(row));
    out.detail_text = localized_detail(row);
    out.under_text = localized_under(row);
    out
}

fn normalize(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '&' || c == '!' || c == '@' { c } else { ' ' })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Whether a word of `haystack` starts with `token`; a phrase token must start
/// at a word.
fn has_word_prefix(haystack: &str, token: &str) -> bool {
    if token.contains(' ') {
        return format!(" {haystack}").contains(&format!(" {token}"));
    }
    haystack.split(' ').any(|w| w.starts_with(token))
}

/// The words both settings searches share (the desktop one reads the same file
/// through `src/components/settings/searchWords.ts`): filler a person types
/// around what they mean, and groups of words for the same idea.
#[derive(Deserialize)]
struct SearchWords {
    filler: Vec<String>,
    groups: Vec<Vec<String>>,
}

static WORDS: Lazy<SearchWords> = Lazy::new(|| {
    serde_json::from_str(include_str!("../../../src/components/settings/searchWords.json")).expect("searchWords.json")
});

static FILLER: Lazy<std::collections::HashSet<&'static str>> =
    Lazy::new(|| WORDS.filler.iter().map(String::as_str).collect());

static GROUP_OF: Lazy<std::collections::HashMap<&'static str, &'static [String]>> = Lazy::new(|| {
    WORDS.groups.iter().flat_map(|g| g.iter().map(move |w| (w.as_str(), g.as_slice()))).collect()
});

static MAX_PHRASE: Lazy<usize> = Lazy::new(|| {
    WORDS.groups.iter().flatten().chain(WORDS.filler.iter()).map(|w| w.split(' ').count()).max().unwrap_or(1)
});

/// Endings a whole-word match accepts, so "label" finds "labels" and "labeled".
const SUFFIXES: &[&str] = &["", "s", "es", "e", "d", "ed", "er", "ing"];

/// One idea of a query: what was typed for it, and other words that mean the same.
#[derive(Clone, Debug, PartialEq)]
struct Concept {
    literal: String,
    alike: Vec<String>,
}

/// A typed word with a plural or verb ending taken off ("names" -> "name").
fn stem(w: &str) -> String {
    let n = w.chars().count();
    if n > 4 && w.ends_with("ing") {
        return w[..w.len() - 3].to_string();
    }
    if n > 4 && w.ends_with("ed") {
        return w[..w.len() - 2].to_string();
    }
    if n > 3 && w.ends_with('s') && !w.ends_with("ss") {
        return w[..w.len() - 1].to_string();
    }
    w.to_string()
}

fn group_for(word: &str, stem: &str) -> Option<&'static [String]> {
    [word.to_string(), stem.to_string(), format!("{stem}e"), format!("{word}s")]
        .iter()
        .find_map(|w| GROUP_OF.get(w.as_str()).copied())
}

/// The ideas in a normalized query, in the order typed, each once: filler is
/// dropped, a phrase from a group is one idea, and each idea carries the other
/// words of its group. Nothing but filler is searched as typed.
fn query_concepts(query: &str) -> Vec<Concept> {
    let words: Vec<&str> = query.split(' ').filter(|w| !w.is_empty()).collect();
    let mut concepts: Vec<Concept> = Vec::new();
    let mut seen = std::collections::HashSet::new();
    let mut add = |literal: &str, id: &str, alike: Vec<String>| {
        if !seen.insert(id.to_string()) {
            return;
        }
        let mut unique: Vec<String> = Vec::new();
        for w in alike {
            if w != literal && !unique.contains(&w) {
                unique.push(w);
            }
        }
        concepts.push(Concept { literal: literal.to_string(), alike: unique });
    };
    let mut i = 0;
    'outer: while i < words.len() {
        for n in (2..=(*MAX_PHRASE).min(words.len() - i)).rev() {
            let phrase = words[i..i + n].join(" ");
            if FILLER.contains(phrase.as_str()) {
                i += n;
                continue 'outer;
            }
            if let Some(group) = GROUP_OF.get(phrase.as_str()) {
                add(&phrase, &group[0], group.to_vec());
                i += n;
                continue 'outer;
            }
        }
        let word = words[i];
        i += 1;
        if FILLER.contains(word) {
            continue;
        }
        let stem = stem(word);
        let group = group_for(word, &stem);
        let mut alike: Vec<String> = group.map(<[String]>::to_vec).unwrap_or_default();
        if stem != word && stem.chars().count() >= 3 {
            alike.push(stem.clone());
        }
        alike.retain(|w| w != word);
        let id = group.map(|g| g[0].clone()).unwrap_or_else(|| stem.clone());
        add(word, &id, alike);
    }
    if concepts.is_empty() {
        return words.iter().map(|w| Concept { literal: w.to_string(), alike: Vec::new() }).collect();
    }
    concepts
}

/// How many of a query's ideas a row must answer: all of one or two, most of more.
fn concepts_required(count: usize) -> usize {
    if count <= 2 {
        count
    } else {
        (count * 3).div_ceil(5)
    }
}

/// One searchable text of a row, as space-padded words and a word set.
struct Field {
    padded: String,
    words: std::collections::HashSet<String>,
}

impl Field {
    fn new(normalized: &str) -> Self {
        Field {
            padded: format!(" {normalized} "),
            words: normalized.split(' ').filter(|w| !w.is_empty()).map(str::to_string).collect(),
        }
    }

    /// Whether it holds `word` (or a phrase) as a whole word, with an ending allowed.
    fn has_word(&self, word: &str) -> bool {
        if word.contains(' ') {
            SUFFIXES.iter().any(|s| self.padded.contains(&format!(" {word}{s} ")))
        } else {
            SUFFIXES.iter().any(|s| self.words.contains(&format!("{word}{s}")))
        }
    }

    fn has_alike(&self, concept: &Concept) -> bool {
        concept.alike.iter().any(|w| self.has_word(w))
    }
}

/// How well one row answers the query, as (ideas answered, ideas typed exactly
/// as the row says them, points); `None` when too few ideas land. A hit in the
/// title counts most, then an alias, the section, the page and the
/// description; a word that only means the same earns three quarters.
fn score(row: &CatalogRow, query: &str, concepts: &[Concept]) -> Option<(usize, usize, u32)> {
    if concepts.is_empty() {
        return None;
    }
    let title = normalize(&row.title);
    let title_loc = normalize(&localized_title(row));
    let mut aliases: Vec<String> = row.aliases.iter().map(|a| normalize(a)).collect();
    for a in localized_aliases(row) {
        if !a.is_empty() && !aliases.contains(&a) {
            aliases.push(a);
        }
    }
    let section = normalize(&row.section);
    let section_loc = normalize(&localized_section(row));
    let page = page_name(&row.page);
    let page_loc = localized_page_name(&row.page);
    let detail = normalize(&row.detail);
    let detail_loc = localized_detail(row).map(|d| normalize(&d)).unwrap_or_default();
    let paths = row.paths.join(" ").replace(['.', '_'], " ");
    let title_combined = if title_loc != title { format!("{title} {title_loc}") } else { title.clone() };
    let section_combined = if section_loc != section { format!("{section} {section_loc}") } else { section.clone() };
    let page_combined = if page_loc != page { format!("{page} {page_loc}") } else { page.to_string() };
    let detail_combined = if !detail_loc.is_empty() && detail_loc != detail { format!("{detail} {detail_loc}") } else { detail.clone() };
    let alike_fields = [
        (Field::new(&title_combined), 30u32),
        (Field::new(&aliases.join(" ")), 16),
        (Field::new(&section_combined), 10),
        (Field::new(&page_combined), 6),
        (Field::new(&detail_combined), 5),
    ];
    let (mut matched, mut exact, mut total) = (0usize, 0usize, 0u32);
    for concept in concepts {
        let token = concept.literal.as_str();
        let best = [
            (has_word_prefix(&title, token) || has_word_prefix(&title_loc, token), 30),
            (title.contains(token) || title_loc.contains(token), 20),
            (aliases.iter().any(|a| has_word_prefix(a, token)), 16),
            (has_word_prefix(&section, token) || has_word_prefix(&section_loc, token), 10),
            (has_word_prefix(page, token) || has_word_prefix(&page_loc, token), 6),
            (has_word_prefix(&detail, token) || has_word_prefix(&detail_loc, token), 5),
            (paths.contains(token), 3),
        ]
        .iter()
        .filter(|(hit, _)| *hit)
        .map(|(_, points)| *points)
        .max();
        if let Some(points) = best {
            matched += 1;
            exact += 1;
            total += points;
        } else if let Some((_, points)) = alike_fields.iter().find(|(field, _)| field.has_alike(concept)) {
            matched += 1;
            total += points * 3 / 4;
        }
    }
    if matched < concepts_required(concepts.len()) {
        return None;
    }
    if title == query || title_loc == query {
        total += 60;
    } else if title.starts_with(query) || title_loc.starts_with(query) {
        total += 40;
    }
    if aliases.iter().any(|a| a == query) {
        total += 30;
    }
    if row.nested {
        total = total.saturating_sub(2);
    }
    Some((matched, exact, total))
}

/// The rows that answer `query`, best first (at most `limit`).
pub fn search(query: &str, limit: usize) -> Vec<CatalogRow> {
    search_on(query, limit, IOS, &build_has)
}

fn search_on(query: &str, limit: usize, ios: bool, has: &dyn Fn(&str) -> bool) -> Vec<CatalogRow> {
    let query = normalize(query);
    let concepts = query_concepts(&query);
    let mut hits: Vec<((usize, usize, u32), usize, &CatalogRow)> = rows()
        .iter()
        .enumerate()
        .filter(|(_, row)| shown(row, ios, has))
        .filter_map(|(i, row)| score(row, &query, &concepts).map(|s| (s, i, row)))
        .collect();
    // Most ideas answered first, then most typed exactly as the row says them,
    // then where they landed; ties keep catalog order.
    hits.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
    hits.into_iter().take(limit).map(|(_, _, row)| localize_row(row)).collect()
}

/// Whether a row's paths include a changed leaf, or hold one, or sit inside one.
fn row_changed(row: &CatalogRow, changed: &[String]) -> bool {
    row.paths.iter().any(|path| {
        changed.iter().any(|c| c == path || c.starts_with(&format!("{path}.")) || path.starts_with(&format!("{c}.")))
    })
}

/// The rows whose settings differ from a fresh install, in page order.
pub fn changed_rows(changed: &[String]) -> Vec<CatalogRow> {
    changed_rows_on(changed, IOS, &build_has)
}

fn changed_rows_on(changed: &[String], ios: bool, has: &dyn Fn(&str) -> bool) -> Vec<CatalogRow> {
    let mut rows: Vec<(usize, usize, CatalogRow)> = rows()
        .iter()
        .enumerate()
        .filter(|(_, row)| shown(row, ios, has) && row_changed(row, changed))
        .map(|(i, row)| (PAGE_ORDER.iter().position(|p| *p == row.page).unwrap_or(PAGE_ORDER.len()), i, localize_row(row)))
        .collect();
    rows.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.cmp(&b.1)));
    rows.into_iter().map(|(_, _, row)| row).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn titles(rows: &[CatalogRow]) -> Vec<&str> {
        rows.iter().map(|r| r.title.as_str()).collect()
    }

    #[test]
    fn the_catalog_loads_and_names_real_settings() {
        assert!(rows().len() > 150);
        assert!(rows().iter().all(|r| PAGE_ORDER.contains(&r.page.as_str())));
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        let mut known = fresh.clone();
        crate::commands::settings_fields::fill_absent(&mut known, &crate::commands::settings_fields::frontend_owned_defaults());
        // Every path's top-level group is a real settings key (lists and maps may be absent).
        for row in rows() {
            for path in &row.paths {
                let top = path.split('.').next().unwrap();
                assert!(
                    known.get(top).is_some() || matches!(top, "custom_themes" | "chat_header" | "chat_highlights" | "chat_filters" | "chat_commands" | "chat_customization" | "font" | "font_custom" | "glass_transparency"),
                    "{} has an unknown path {path}",
                    row.title
                );
            }
        }
    }

    #[test]
    fn search_finds_rows_by_title_alias_and_section() {
        assert_eq!(search("text size", 3)[0].title, "Text size");
        assert_eq!(search("ads", 3)[0].title, "Ad-free playback");
        assert!(titles(&search("pip", 5)).contains(&"Background play"));
        assert!(titles(&search("nightbot", 5)).contains(&"Known bots"));
        assert!(search("zzzz nothing", 5).is_empty());
        assert!(search("   ", 5).is_empty());
    }

    #[derive(Deserialize)]
    struct WordCases {
        concepts: Vec<ConceptCase>,
        finds: Vec<FindCase>,
    }

    #[derive(Deserialize)]
    struct ConceptCase {
        query: String,
        literals: Vec<String>,
        alike: Vec<String>,
    }

    #[derive(Deserialize)]
    struct FindCase {
        query: String,
        title: String,
        top: usize,
    }

    fn word_cases() -> WordCases {
        serde_json::from_str(include_str!("../../../src/components/settings/searchWords.cases.json")).unwrap()
    }

    /// The desktop search reads queries the same way (searchWords.test.ts runs these cases).
    #[test]
    fn queries_read_as_the_shared_cases_say() {
        for case in word_cases().concepts {
            let concepts = query_concepts(&normalize(&case.query));
            let literals: Vec<&str> = concepts.iter().map(|c| c.literal.as_str()).collect();
            assert_eq!(literals, case.literals, "{}", case.query);
            for w in &case.alike {
                assert!(concepts.iter().any(|c| c.alike.contains(w)), "{}: no concept accepts {w}", case.query);
            }
        }
    }

    /// Loose words find the row meant: "readability", "emote name beside" and
    /// "name next to the emote" all came back empty before.
    #[test]
    fn loose_words_find_the_row_meant() {
        for case in word_cases().finds {
            let found = search_on(&case.query, case.top, false, &everything);
            assert!(titles(&found).contains(&case.title.as_str()), "{} gave {:?}", case.query, titles(&found));
        }
        assert_eq!([1, 2, 3, 4, 5, 6].map(concepts_required), [1, 2, 2, 3, 3, 4]);
    }

    #[test]
    fn a_word_that_only_means_the_same_ranks_below_the_word_itself() {
        // "Emote words" says "emote captions"; its nested Word size row says neither word exactly.
        let found = search_on("emote captions", 10, false, &everything);
        assert_eq!(titles(&found).first(), Some(&"Emote words"));
        assert!(Field::new("show the word typed with each emote").has_word("with each"));
        assert!(!Field::new("show the word typed").has_word("ype"));
    }

    #[test]
    fn nested_rows_name_the_row_they_sit_under() {
        let gif = rows().iter().find(|r| r.paths.iter().any(|p| p == "chat_design.gif_scale")).unwrap();
        assert_eq!(gif.under.as_deref(), Some("GIFs"));
        let emote = rows().iter().find(|r| r.paths.iter().any(|p| p == "chat_design.emote_scale")).unwrap();
        assert_eq!(emote.under, None);
        assert!(rows().iter().filter(|r| r.nested).all(|r| r.under.is_some()), "a nested row has no row above it");
    }

    #[test]
    fn changed_rows_follow_prefixes() {
        let rows = changed_rows(&["chat_design.font_size".into(), "chat_blend.platforms.kick".into()]);
        let t = titles(&rows);
        assert!(t.contains(&"Text size"));
        assert!(t.contains(&"Platforms"));
        assert!(!t.contains(&"Spacing"));
    }

    fn everything(_: &str) -> bool {
        true
    }

    fn nothing(_: &str) -> bool {
        false
    }

    #[test]
    fn rows_hidden_on_the_iphone_stay_for_other_platforms() {
        assert!(titles(&search_on("scrollbar marks", 5, false, &everything)).contains(&"Scrollbar marks"));
        assert!(!titles(&search_on("scrollbar marks", 5, true, &everything)).contains(&"Scrollbar marks"));
        let changed = ["chat_blend.platforms.kick".to_string(), "chat_design.font_size".to_string()];
        assert!(titles(&changed_rows_on(&changed, false, &everything)).contains(&"Platforms"));
        let ios = changed_rows_on(&changed, true, &everything);
        assert!(!titles(&ios).contains(&"Platforms"));
        assert!(titles(&ios).contains(&"Text size"));
        // The flag never reaches a client.
        let row = rows().iter().find(|r| r.hidden_on_ios).unwrap();
        assert!(serde_json::to_value(row).unwrap().get("hidden_on_ios").is_none());
    }

    #[test]
    fn zoom_to_fill_row_on_both_phones() {
        for ios in [false, true] {
            let hit = search_on("zoom to fill", 3, ios, &nothing);
            assert_eq!(hit.first().map(|r| r.title.as_str()), Some("Zoom to fill"), "ios {ios}");
            assert_eq!(hit[0].paths, vec!["video_player.zoom_to_fill".to_string()]);
            let changed = changed_rows_on(&["video_player.zoom_to_fill".to_string()], ios, &nothing);
            assert!(titles(&changed).contains(&"Zoom to fill"), "ios {ios}");
        }
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        assert!(crate::commands::settings_fields::get_path(&fresh, "video_player.zoom_to_fill").is_some());
    }

    #[test]
    fn flip_video_horizontal_row_is_searchable_and_tracks_changes() {
        for ios in [false, true] {
            let hit = search_on("flip video", 3, ios, &nothing);
            assert_eq!(hit.first().map(|r| r.title.as_str()), Some("Flip video horizontally"), "ios {ios}");
            assert_eq!(hit[0].paths, vec!["video_player.flip_video_horizontal".to_string()]);
            let changed = changed_rows_on(&["video_player.flip_video_horizontal".to_string()], ios, &nothing);
            assert!(titles(&changed).contains(&"Flip video horizontally"), "ios {ios}");
        }
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        assert_eq!(
            crate::commands::settings_fields::get_path(&fresh, "video_player.flip_video_horizontal"),
            Some(&serde_json::Value::Bool(false))
        );
    }

    #[test]
    fn brightness_and_volume_swipes_row_on_both_phones_and_on_by_default() {
        for ios in [false, true] {
            let hit = search_on("brightness", 3, ios, &nothing);
            assert!(titles(&hit).contains(&"Brightness and volume swipes"), "ios {ios}");
            let changed = changed_rows_on(&["video_player.swipe_dials".to_string()], ios, &nothing);
            assert!(titles(&changed).contains(&"Brightness and volume swipes"), "ios {ios}");
        }
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        assert_eq!(
            crate::commands::settings_fields::get_path(&fresh, "video_player.swipe_dials"),
            Some(&serde_json::Value::Bool(true))
        );
        // A settings file from before the switch keeps the swipes.
        let mut v = serde_json::to_value(crate::models::settings::VideoPlayerSettings::default()).unwrap();
        v.as_object_mut().unwrap().remove("swipe_dials");
        let old: crate::models::settings::VideoPlayerSettings = serde_json::from_value(v).unwrap();
        assert!(old.swipe_dials);
    }

    #[test]
    fn when_you_unpause_defaults_to_resume_and_is_found_by_its_words() {
        let nothing = |_: &str| false;
        for ios in [false, true] {
            let hit = search_on("jump to live", 3, ios, &nothing);
            assert!(titles(&hit).contains(&"When you unpause"), "ios {ios}");
            let changed = changed_rows_on(&["video_player.unpause_behavior".to_string()], ios, &nothing);
            assert!(titles(&changed).contains(&"When you unpause"), "ios {ios}");
        }
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        assert_eq!(
            crate::commands::settings_fields::get_path(&fresh, "video_player.unpause_behavior"),
            Some(&serde_json::json!("resume"))
        );
        // A settings file from before the choice keeps today's behavior.
        let mut v = serde_json::to_value(crate::models::settings::VideoPlayerSettings::default()).unwrap();
        v.as_object_mut().unwrap().remove("unpause_behavior");
        let old: crate::models::settings::VideoPlayerSettings = serde_json::from_value(v).unwrap();
        assert_eq!(old.unpause_behavior, "resume");
    }

    #[test]
    fn timestamp_position_defaults_inline_and_sits_under_timestamps() {
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        assert_eq!(
            crate::commands::settings_fields::get_path(&fresh, "chat_design.timestamp_position"),
            Some(&serde_json::json!("inline"))
        );
        let row = rows()
            .iter()
            .find(|r| r.paths.iter().any(|p| p == "chat_design.timestamp_position"))
            .expect("a Position row");
        assert!(row.nested);
        assert_eq!(row.under.as_deref(), Some("Timestamps"));
    }

    #[test]
    fn rows_a_build_lacks_are_hidden_from_search_and_changed() {
        // A build without combined chat (a phone) finds none of its rows, on
        // Android as well as the iPhone.
        assert!(titles(&search_on("merged feed", 5, false, &everything)).contains(&"Merged feed"));
        assert!(!titles(&search_on("merged feed", 5, false, &nothing)).contains(&"Merged feed"));
        assert!(!titles(&search_on("scrollbar marks", 5, false, &nothing)).contains(&"Scrollbar marks"));
        let changed = ["chat_blend.platforms.kick".to_string(), "chat_design.font_size".to_string()];
        let lacking = changed_rows_on(&changed, false, &nothing);
        assert!(!titles(&lacking).contains(&"Platforms"));
        assert!(titles(&lacking).contains(&"Text size"), "a row with no needs always shows");

        // One capability at a time: only the rows that need it go.
        let no_youtube = |n: &str| n != "watch:youtube";
        assert!(!titles(&search_on("currency", 5, false, &no_youtube)).contains(&"Currency"));
        assert!(titles(&search_on("merged feed", 5, false, &no_youtube)).contains(&"Merged feed"));
        // `|` is any of: pictures show while either platform can be watched.
        let tiktok_only = |n: &str| n == "watch:tiktok";
        assert!(titles(&search_on("pictures in chat", 5, false, &tiktok_only)).contains(&"Pictures in chat"));
        assert!(!titles(&search_on("pictures in chat", 5, false, &nothing)).contains(&"Pictures in chat"));

        // The flag never reaches a client either.
        let row = rows().iter().find(|r| r.needs.is_some()).unwrap();
        assert!(serde_json::to_value(row).unwrap().get("needs").is_none());
    }

    #[test]
    fn every_need_names_a_real_capability() {
        let known = ["combined_chat", "chat_dock", "scrollbar_marks", "spell_dictionary", "hover_pause", "smiley_style"];
        for row in rows() {
            for need in row.needs.iter().flat_map(|n| n.split('|')) {
                let alert = need.strip_prefix("alert:").is_some_and(|id| crate::services::alert_types::ids().contains(&id));
                let notice = need.strip_prefix("notice:").is_some_and(|id| crate::services::notice_types::ids().contains(&id));
                let ok = known.contains(&need)
                    || alert
                    || notice
                    || matches!(need, "watch:youtube" | "watch:tiktok" | "watch:twitch" | "watch:kick");
                assert!(ok, "{} needs an unknown capability {need}", row.title);
            }
        }
    }

    #[test]
    fn alert_rows_follow_the_alert_list() {
        // The iPhone sends mentions and go-lives: search finds those rows and none of the others.
        let iphone = |n: &str| match n.strip_prefix("alert:") {
            Some(id) => crate::services::alert_types::works_on(id, "ios"),
            None => true,
        };
        let android = |n: &str| match n.strip_prefix("alert:") {
            Some(id) => crate::services::alert_types::works_on(id, "android"),
            None => true,
        };
        for title in ["Mentions and replies", "Live channels", "Which channels"] {
            assert!(titles(&search_on(&title.to_lowercase(), 5, true, &iphone)).contains(&title), "{title} on iPhone");
        }
        for title in ["Live channels", "Which channels", "Drops", "New badges"] {
            assert!(titles(&search_on(&title.to_lowercase(), 5, false, &android)).contains(&title), "{title} on Android");
        }
        for title in ["Drops", "New badges"] {
            assert!(!titles(&search_on(&title.to_lowercase(), 5, true, &iphone)).contains(&title), "{title} on iPhone");
        }
        // Every type a phone lists has its row on the Notifications page, by the same title.
        for platform in ["android", "ios"] {
            for alert in crate::services::alert_types::for_platform(platform) {
                let row = rows().iter().find(|r| r.paths.contains(&alert.setting)).unwrap_or_else(|| panic!("no row for {}", alert.id));
                assert_eq!((row.page.as_str(), row.section.as_str(), row.title.as_str()), ("notifications", "Notify me about", alert.title.as_str()));
                assert_eq!(row.detail, alert.detail, "{} words differ", alert.id);
                assert_eq!(row.needs.as_deref(), Some(format!("alert:{}", alert.id).as_str()));
            }
        }
    }

    #[test]
    fn notice_rows_follow_the_notice_list() {
        for platform in ["desktop", "android", "ios"] {
            for notice in crate::services::notice_types::for_platform(platform) {
                let row = rows().iter().find(|r| r.paths.contains(&notice.setting)).unwrap_or_else(|| panic!("no row for {}", notice.id));
                assert_eq!((row.page.as_str(), row.section.as_str(), row.title.as_str()), ("notifications", "Small notices", notice.title.as_str()));
                assert_eq!(row.detail, notice.detail, "{} words differ", notice.id);
                assert_eq!(row.needs.as_deref(), Some(format!("notice:{}", notice.id).as_str()));
            }
        }
        // Android searches find the two it shows and none of the desktop-only ones.
        let android = |n: &str| match n.strip_prefix("notice:") {
            Some(id) => crate::services::notice_types::shows_on(id, "android"),
            None => true,
        };
        assert!(titles(&search_on("copied", 5, false, &android)).contains(&"Copied"));
        assert!(!titles(&search_on("welcome back", 5, false, &android)).contains(&"Welcome back"));
        let iphone = |n: &str| match n.strip_prefix("notice:") {
            Some(id) => crate::services::notice_types::shows_on(id, "ios"),
            None => true,
        };
        for title in ["Drop claimed", "Copied"] {
            assert!(titles(&search_on(&title.to_lowercase(), 5, true, &iphone)).contains(&title), "{title} on iPhone");
        }
        for title in ["Welcome back", "Quality changes", "Stream restarted", "Resumed video"] {
            assert!(!titles(&search_on(&title.to_lowercase(), 5, true, &iphone)).contains(&title), "{title} on iPhone");
        }
    }

    #[test]
    fn this_build_answers_needs_from_rust() {
        assert_eq!(build_has("combined_chat"), cfg!(desktop));
        assert_eq!(build_has("watch:youtube"), cfg!(desktop));
        assert!(build_has("watch:kick"));
    }

    #[test]
    fn rows_every_phone_draws_are_never_hidden() {
        for title in ["Wallet balance", "Resume VODs", "VOD positions"] {
            assert!(titles(&search_on(&title.to_lowercase(), 5, true, &nothing)).contains(&title), "{title}");
        }
        let wallet = rows().iter().find(|r| r.title == "Wallet balance").unwrap();
        assert!(!wallet.detail.to_lowercase().contains("hover"), "phones have no hover");
    }

    #[test]
    fn keep_tinted_sits_under_highlight_on_every_phone() {
        for ios in [false, true] {
            let hit = search_on("keep tinted", 3, ios, &nothing);
            assert_eq!(hit[0].title, "Keep tinted");
            assert_eq!(hit[0].paths, ["chat_design.mention_hold"]);
            assert_eq!(hit[0].under.as_deref(), Some("Highlight"));
        }
    }

    #[test]
    fn only_after_a_colon_sits_under_emotes_and_matching_under_chatter_names() {
        for ios in [false, true] {
            let hit = search_on("only after a colon", 3, ios, &nothing);
            assert_eq!(hit[0].paths, ["chat_input.emote_suggest_colon_only"]);
            assert_eq!(hit[0].under.as_deref(), Some("Emotes"));
        }
        let matching = rows().iter().find(|r| r.paths.iter().any(|p| p == "chat_input.emote_tab_complete_match_mode")).unwrap();
        assert_eq!(matching.under.as_deref(), Some("Chatter names"));
        // A fresh install has it off, so on then off again is not a change.
        let defaults = crate::commands::settings_fields::default_settings_value();
        assert_eq!(defaults["chat_input"]["emote_suggest_colon_only"], serde_json::json!(false));
    }

    #[test]
    fn moderation_rows_live_on_their_own_page() {
        // Every moderation row sits on the Moderation page, none on Chat.
        for row in rows() {
            let moderation = row.paths.iter().any(|p| {
                p.starts_with("moderation.") || p.starts_with("chat_design.mod_slider") || p == "chat_design.mod_hold_buttons"
            });
            assert_eq!(moderation, row.page == "moderation", "{} is on {}", row.title, row.page);
        }
        for ios in [false, true] {
            let swipe = search_on("swipe to moderate", 3, ios, &nothing);
            assert_eq!((swipe[0].page.as_str(), swipe[0].section.as_str()), ("moderation", "Moderating Messages"));
            let hold = search_on("hold menu buttons", 3, ios, &nothing);
            assert_eq!((hold[0].page.as_str(), hold[0].paths[0].as_str()), ("moderation", "chat_design.mod_hold_buttons"));
            let lengths = search_on("timeout lengths", 3, ios, &nothing);
            assert_eq!((lengths[0].page.as_str(), lengths[0].section.as_str()), ("moderation", "User Cards"));
        }
        // Changed settings lists them after Chat and before Theme.
        let changed = ["chat_design.mod_slider_timeouts".to_string(), "chat_design.font_size".to_string(), "theme".to_string()];
        let pages: Vec<String> = changed_rows_on(&changed, false, &nothing).into_iter().map(|r| r.page).collect();
        let at = |page: &str| pages.iter().position(|p| p == page).unwrap();
        assert!(at("chat") < at("moderation") && at("moderation") < at("theme"), "{pages:?}");
        assert_eq!(rows().iter().find(|r| r.title == "Steps").unwrap().paths.len(), 3);
    }

    #[test]
    fn pinned_messages_rows_show_on_every_phone() {
        for ios in [false, true] {
            let style = search_on("hide pinned", 3, ios, &nothing);
            assert_eq!((style[0].section.as_str(), style[0].title.as_str()), ("Pinned Messages", "Style"), "ios {ios}");
            assert_eq!(style[0].under.as_deref(), Some("Collapsed"));
            let changed = changed_rows_on(&["chat_design.pinned_collapsed_style".to_string()], ios, &nothing);
            assert_eq!(titles(&changed), ["Style"], "ios {ios}");
        }
    }
    #[test]
    fn automation_rows_sit_on_their_own_page() {
        for ios in [false, true] {
            let hit = search_on("pace", 3, ios, &nothing);
            assert_eq!((hit[0].page.as_str(), hit[0].title.as_str()), ("automations", "Messages a minute"), "ios {ios}");
        }
        let gap = rows().iter().find(|r| r.paths.iter().any(|p| p == "automation_prefs.other_channel_gap_seconds")).unwrap();
        assert_eq!(gap.under.as_deref(), Some("Post in other channels"));
        let changed = [
            "automation_prefs.sends_per_minute".to_string(),
            "chat_design.font_size".to_string(),
            "live_notifications.push_notifications".to_string(),
        ];
        let pages: Vec<String> = changed_rows_on(&changed, false, &everything).into_iter().map(|r| r.page).collect();
        let at = |page: &str| pages.iter().position(|p| p == page).unwrap();
        assert!(at("chat") < at("notifications") && at("notifications") < at("automations"), "{pages:?}");
        let defaults = crate::commands::settings_fields::default_settings_value();
        assert_eq!(defaults["automation_prefs"]["sends_per_minute"], serde_json::json!(10));
        assert_eq!(defaults["automation_prefs"]["chat_notes"], serde_json::json!(true));
    }

    /// The Fundraiser card switch: on for a new install, and found by the words
    /// people use for it on every phone.
    #[test]
    fn the_fundraiser_card_row_is_on_by_default_and_found_by_its_words() {
        let fresh = serde_json::to_value(crate::models::settings::Settings::default()).unwrap();
        assert_eq!(
            crate::commands::settings_fields::get_path(&fresh, "chat_design.fundraiser_card"),
            Some(&serde_json::json!(true))
        );
        for ios in [false, true] {
            for word in ["donate", "charity", "fundraiser"] {
                let hit = search_on(word, 3, ios, &nothing);
                assert_eq!(hit.first().map(|r| r.title.as_str()), Some("Fundraiser card"), "{word} on ios {ios}");
                assert_eq!(hit[0].paths, ["chat_design.fundraiser_card"]);
                assert_eq!((hit[0].page.as_str(), hit[0].section.as_str()), ("chat", "Fundraisers"));
            }
        }
    }

    #[test]
    fn keep_screen_on_is_searchable_in_the_chats_tab_section() {
        let hit = search_on("keep screen on", 3, false, &nothing);
        assert_eq!(hit[0].title, "Keep screen on");
        assert_eq!(hit[0].section, "Chats Tab");
    }

    #[test]
    fn app_language_is_searchable_on_android_and_ios() {
        for query in ["App language", "langue"] {
            for ios in [false, true] {
                let hit = search_on(query, 3, ios, &nothing);
                assert_eq!(
                    hit.first().map(|r| r.title.as_str()),
                    Some("App language"),
                    "query {query} (ios={ios})"
                );
                assert_eq!(
                    (hit[0].page.as_str(), hit[0].section.as_str()),
                    ("theme", "Language")
                );
            }
        }
    }

    #[test]
    fn small_chat_settings_are_searchable_on_all_platforms() {
        let hype = rows().iter().find(|r| r.paths == ["chat_design.show_hype_train"]).expect("Hype Train bar");
        assert_eq!((hype.page.as_str(), hype.section.as_str(), hype.title.as_str()), ("chat", "Hype Train", "Hype Train bar"));
        assert!(!hype.nested);
        assert!(!hype.hidden_on_ios);

        let confetti = rows().iter().find(|r| r.paths == ["chat_design.hype_confetti"]).expect("Level-up confetti");
        let cleanup = rows().iter().find(|r| r.paths == ["chat_design.confetti_auto_clear"]).expect("Confetti cleanup");
        assert!(!confetti.nested);
        assert!(!cleanup.nested);

        let emote_tab = rows().iter().find(|r| r.paths == ["chat_input.default_emote_tab"]).expect("Default emote tab");
        assert_eq!((emote_tab.page.as_str(), emote_tab.section.as_str(), emote_tab.title.as_str()), ("chat", "Chat Input", "Default emote tab"));
        assert!(!emote_tab.nested);
        assert!(!emote_tab.hidden_on_ios);

        let bits = rows().iter().find(|r| r.paths == ["chat_input.hide_bits_balance"]).expect("Hide bits balance");
        assert_eq!((bits.page.as_str(), bits.section.as_str(), bits.title.as_str()), ("chat", "Chat Input", "Hide bits balance"));
        assert!(bits.nested);
        assert_eq!(bits.under.as_deref(), Some("Wallet balance"));
        assert!(!bits.hidden_on_ios);

        for ios in [false, true] {
            assert_eq!(search_on("hype train bar", 3, ios, &nothing)[0].title, "Hype Train bar");
            assert_eq!(search_on("default emote tab", 3, ios, &nothing)[0].title, "Default emote tab");
            assert_eq!(search_on("hide bits balance", 3, ios, &nothing)[0].title, "Hide bits balance");
        }
    }

    #[test]
    fn repeated_messages_rows_show_on_ios() {
        let repeat_rows: Vec<_> = rows()
            .iter()
            .filter(|r| r.paths.iter().any(|p| p.starts_with("message_repeat.")))
            .collect();
        assert_eq!(repeat_rows.len(), 7);
        for row in &repeat_rows {
            assert!(!row.hidden_on_ios, "{} is hidden on iOS", row.paths[0]);
        }
        for ios in [false, true] {
            for query in ["repeated", "copypasta"] {
                let hit = search_on(query, 3, ios, &nothing);
                assert_eq!(hit[0].paths, ["message_repeat.mode"], "{query} on ios={ios}");
                assert_eq!(hit[0].title, "Collapse repeats", "{query} on ios={ios}");
            }
        }
    }

    #[test]
    fn chat_profiles_row_is_phone_compatible_and_searchable() {
        let profile_rows: Vec<_> = rows()
            .iter()
            .filter(|r| r.paths.iter().any(|p| p.starts_with("chat_profiles.")))
            .collect();
        assert_eq!(profile_rows.len(), 1);
        let row = profile_rows[0];
        assert_eq!((row.page.as_str(), row.section.as_str(), row.title.as_str()), ("chat", "Chat Profiles", "Chat profiles"));
        assert_eq!(row.paths, ["chat_profiles.active_id", "chat_profiles.profiles"]);
        assert!(!row.hidden_on_ios);
        let lower_detail = row.detail.to_lowercase();
        assert!(!lower_detail.contains("click"));
        assert!(!lower_detail.contains("hover"));
        for ios in [false, true] {
            let hit = search_on("chat profiles", 3, ios, &nothing);
            assert_eq!(hit[0].title, "Chat profiles", "ios={ios}");
        }
    }

    #[test]
    fn chat_translation_row_is_phone_compatible_and_searchable() {
        let translation_rows: Vec<_> = rows()
            .iter()
            .filter(|r| r.paths.iter().any(|p| p.starts_with("chat_translation.")))
            .collect();
        assert_eq!(translation_rows.len(), 1);
        let row = translation_rows[0];
        assert_eq!(
            (row.page.as_str(), row.section.as_str(), row.title.as_str()),
            ("chat", "Chat Translation", "Chat translation")
        );
        assert_eq!(
            row.paths,
            [
                "chat_translation.target_language",
                "chat_translation.auto_translate_global",
                "chat_translation.auto_translate_channels",
                "chat_translation.auto_translate_from",
                "chat_translation.auto_translate_languages",
                "chat_translation.show_translate_button"
            ]
        );
        assert!(!row.hidden_on_ios);
        let lower_detail = row.detail.to_lowercase();
        assert!(!lower_detail.contains("click"));
        assert!(!lower_detail.contains("hover"));
        for ios in [false, true] {
            let hit = search_on("chat translation", 3, ios, &nothing);
            assert_eq!(hit[0].title, "Chat translation", "ios={ios}");
        }
    }

    #[test]
    fn emote_colon_match_mode_and_blur_unlisted_rows_are_cataloged() {
        let colon_mode = rows()
            .iter()
            .find(|r| r.paths.iter().any(|p| p == "chat_input.emote_colon_match_mode"))
            .expect("emote_colon_match_mode row");
        assert!(colon_mode.nested);
        assert_eq!(colon_mode.under.as_deref(), Some("Emotes"));
        assert!(!colon_mode.hidden_on_ios);

        let blur = rows()
            .iter()
            .find(|r| r.paths.iter().any(|p| p == "chat_design.blur_unlisted_7tv_emotes"))
            .expect("blur_unlisted_7tv_emotes row");
        assert!(!blur.nested);
        assert!(!blur.hidden_on_ios);
        let lower_detail = blur.detail.to_lowercase();
        assert!(!lower_detail.contains("click"));
        assert!(!lower_detail.contains("hover"));

        let defaults = crate::commands::settings_fields::default_settings_value();
        assert_eq!(defaults["chat_input"]["emote_colon_match_mode"], serde_json::json!("includes"));
        assert_eq!(defaults["chat_design"]["blur_unlisted_7tv_emotes"], serde_json::json!(false));

        for ios in [false, true] {
            let hit = search_on("blur unlisted 7tv", 3, ios, &nothing);
            assert_eq!(hit[0].paths, ["chat_design.blur_unlisted_7tv_emotes"], "ios={ios}");
        }
    }

    #[test]
    fn streamnook_highlight_rows_are_phone_compatible_and_searchable() {
        let tier = rows()
            .iter()
            .find(|r| r.paths == ["chat_highlights.streamnook_tier_highlights"])
            .expect("streamnook_tier_highlights row");
        assert_eq!(
            (tier.page.as_str(), tier.section.as_str(), tier.title.as_str()),
            ("chat", "StreamNook", "Tier highlights")
        );
        assert!(!tier.nested);
        assert!(!tier.hidden_on_ios);

        let alerts = rows()
            .iter()
            .find(|r| r.paths == ["chat_highlights.streamnook_user_notify"])
            .expect("streamnook_user_notify row");
        assert_eq!(
            (alerts.page.as_str(), alerts.section.as_str(), alerts.title.as_str()),
            ("chat", "StreamNook", "StreamNook user alerts")
        );
        assert!(!alerts.nested);
        assert!(!alerts.hidden_on_ios);

        for row in [tier, alerts] {
            let lower = row.detail.to_lowercase();
            assert!(!lower.contains("click"));
            assert!(!lower.contains("hover"));
            assert!(!lower.contains("dynamic island"));
        }

        let defaults = crate::commands::settings_fields::default_settings_value();
        assert_eq!(defaults["chat_highlights"]["streamnook_tier_highlights"], serde_json::json!(false));
        assert_eq!(defaults["chat_highlights"]["streamnook_user_notify"], serde_json::json!("off"));

        for ios in [false, true] {
            assert_eq!(search_on("ethereal", 3, ios, &nothing)[0].title, "Tier highlights", "ios={ios}");
            assert_eq!(search_on("streamnook user alerts", 3, ios, &nothing)[0].title, "StreamNook user alerts", "ios={ios}");
        }
    }

    #[test]
    fn chat_background_row_is_phone_compatible_and_searchable() {
        let row = rows()
            .iter()
            .find(|r| r.paths == ["chat_design.chat_background"])
            .expect("chat_background row");
        assert_eq!(
            (row.page.as_str(), row.section.as_str(), row.title.as_str()),
            ("chat", "Message Layout", "Chat background")
        );
        assert!(!row.nested);
        assert!(!row.hidden_on_ios);
        let lower = row.detail.to_lowercase();
        assert!(!lower.contains("click"));
        assert!(!lower.contains("hover"));
        assert!(!lower.contains("dynamic island"));

        let defaults = crate::commands::settings_fields::default_settings_value();
        assert_eq!(defaults["chat_design"]["chat_background"], serde_json::json!("default"));

        for ios in [false, true] {
            let hit = search_on("chat background", 3, ios, &nothing);
            assert_eq!(hit[0].title, "Chat background", "ios={ios}");
        }
    }

    #[test]
    fn padding_style_modifier_text_and_batching_rows_are_cataloged() {
        let expected = [
            ("chat_design.padding_style", "Message Layout", "Padding style"),
            ("chat_design.show_emote_modifier_text", "Emote Effects", "Show emote modifier text"),
            ("chat_render.batch_duration_ms", "Chat Behavior", "Message batching"),
        ];
        for (path, section, title) in expected {
            let row = rows()
                .iter()
                .find(|r| r.paths == [path])
                .unwrap_or_else(|| panic!("missing catalog row for {path}"));
            assert_eq!((row.page.as_str(), row.section.as_str(), row.title.as_str()), ("chat", section, title));
            assert!(!row.nested);
            assert!(!row.hidden_on_ios);
            let lower = row.detail.to_lowercase();
            assert!(!lower.contains("click"));
            assert!(!lower.contains("hover"));
            assert!(!lower.contains("dynamic island"));
        }

        let defaults = crate::commands::settings_fields::default_settings_value();
        assert_eq!(defaults["chat_design"]["padding_style"], serde_json::json!("cozy"));
        assert_eq!(defaults["chat_design"]["show_emote_modifier_text"], serde_json::json!(false));
        assert_eq!(defaults["chat_render"]["batch_duration_ms"], serde_json::json!(0));

        for ios in [false, true] {
            assert_eq!(search_on("padding style", 3, ios, &nothing)[0].title, "Padding style", "ios={ios}");
            assert_eq!(
                search_on("show emote modifier text", 3, ios, &nothing)[0].title,
                "Show emote modifier text",
                "ios={ios}"
            );
            assert_eq!(search_on("message batching", 3, ios, &nothing)[0].title, "Message batching", "ios={ios}");
        }
    }

    #[test]
    fn every_catalog_row_resolves_in_all_locales() {
        for &locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(locale);
            for row in rows() {
                assert!(
                    tr.try_t(&row.section_key()).is_some(),
                    "{}: missing {} in {}",
                    row.title,
                    row.section_key(),
                    locale.code()
                );
                assert!(
                    tr.try_t(&row.title_scoped_key()).is_some() || tr.try_t(&row.title_key()).is_some(),
                    "{}: missing title key in {}",
                    row.title,
                    locale.code()
                );
                if !row.detail.is_empty() {
                    assert!(
                        tr.try_t(&row.detail_desc_key()).is_some()
                            || tr.try_t(&row.detail_scoped_key()).is_some()
                            || tr.try_t(&row.detail_row_key()).is_some(),
                        "{}: missing detail key ({}) in {}",
                        row.title,
                        row.detail_desc_key(),
                        locale.code()
                    );
                }
                if !row.aliases.is_empty() {
                    assert!(
                        tr.try_t(&row.aliases_key()).is_some(),
                        "{}: missing {} in {}",
                        row.title,
                        row.aliases_key(),
                        locale.code()
                    );
                }
            }
        }
    }
}
