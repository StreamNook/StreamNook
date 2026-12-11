use crate::models::settings::Settings;
use crate::services::token_vault::CachedCredential;
use lru::LruCache;
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, VecDeque};
use std::future::Future;
use std::net::{Ipv4Addr, Ipv6Addr};
use std::num::NonZeroUsize;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::{watch, Semaphore};
use url::{Host, Url};

const CACHE_CAPACITY: usize = 2_048;
const MAX_INPUT_CHARS: usize = 2_000;
const AUTO_WINDOW_LIMIT: usize = 25;
const AUTO_WINDOW_SECS: u64 = 60;
const REQUEST_TIMEOUT_SECS: u64 = 8;
const AUTO_CONCURRENCY: usize = 2;
const TOTAL_CONCURRENCY: usize = 4;

const UNIVERSAL_CHAT_TOKENS: &[&str] = &[
    "gg", "lol", "lmao", "o7", "w", "l", "f", "xd", "omg", "wtf", "haha", "pog", "kekw", "rip",
    "ez", "glhf", "brb", "afk", "ty", "thx", "np", "ok", "okay", "yes", "no", "hi", "hey", "yo",
    "bye", "gn", "gm", "true", "real", "based", "copium",
];

const STOPWORDS_EN: &[&str] = &[
    "the", "and", "that", "have", "for", "not", "with", "you", "this", "but", "his", "from",
    "they", "would", "there", "their", "what", "about", "which", "when", "just", "should", "could",
    "really", "going", "think", "because", "your", "been", "were", "will", "them",
];

const STOPWORDS_ES: &[&str] = &[
    "que", "los", "las", "una", "por", "para", "con", "pero", "como", "esto", "esta", "todo",
    "muy", "porque", "cuando", "donde", "puedo", "puede", "tengo", "estoy", "aqui", "tambien",
    "siempre", "nunca", "ahora", "bien", "gracias", "hola", "amigo", "creerlo",
];

const STOPWORDS_FR: &[&str] = &[
    "les",
    "des",
    "une",
    "pour",
    "avec",
    "dans",
    "mais",
    "pas",
    "vous",
    "nous",
    "tout",
    "comme",
    "tres",
    "bien",
    "merci",
    "quoi",
    "alors",
    "toujours",
    "jamais",
    "maintenant",
    "vraiment",
    "bonjour",
    "salut",
];

const STOPWORDS_DE: &[&str] = &[
    "der", "die", "das", "und", "nicht", "ich", "ist", "ein", "eine", "mit", "auf", "fur", "aber",
    "auch", "noch", "schon", "wenn", "oder", "sind", "wird", "kann", "hier", "danke", "wirklich",
    "immer", "hallo",
];

const STOPWORDS_PT: &[&str] = &[
    "nao", "uma", "com", "para", "por", "mais", "como", "mas", "voce", "isso", "muito", "tudo",
    "bem", "agora", "aqui", "sempre", "nunca", "obrigado", "porque", "quando", "tambem", "estou",
    "tenho",
];

const STOPWORDS_IT: &[&str] = &[
    "che", "non", "per", "una", "con", "sono", "come", "tutto", "anche", "questo", "quella",
    "molto", "grazie", "sempre", "adesso", "perche", "quando", "davvero", "bene", "ciao",
];

const LANGUAGE_STOPWORDS: &[(&str, &[&str])] = &[
    ("en", STOPWORDS_EN),
    ("es", STOPWORDS_ES),
    ("fr", STOPWORDS_FR),
    ("de", STOPWORDS_DE),
    ("pt", STOPWORDS_PT),
    ("it", STOPWORDS_IT),
];

const NON_ENGLISH_DIACRITICS: &[char] = &[
    '¿', '¡', 'ñ', 'ç', 'ß', 'ä', 'ö', 'ü', 'é', 'è', 'ê', 'ã', 'õ',
];

static MARKER_REGEX: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?:\s*⟦\s*SN\s*(\d+)\s*⟧\s*)").expect("valid marker regex"));

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
struct TranslationApiKeys {
    #[serde(default)]
    deepl: Option<String>,
    #[serde(default)]
    libre: Option<String>,
}

static API_KEYS: CachedCredential<TranslationApiKeys> =
    CachedCredential::new(".chat_translate_keys");

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TranslateRequest {
    pub text_spans: Vec<String>,
    #[serde(default)]
    pub target_language: Option<String>,
    #[serde(default)]
    pub is_auto: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TranslateResponse {
    pub translated_spans: Vec<String>,
    pub detected_lang: String,
    pub target_lang: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub retry_after_secs: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TranslationProviderStatus {
    pub has_deepl_key: bool,
    pub has_libre_key: bool,
    pub resolved_target_lang: String,
    pub rate_limited_secs: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct CacheKey {
    joined_active: String,
    target_lang: String,
    engine: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct CachedTranslation {
    active_spans: Vec<String>,
    detected_lang: String,
    same_language: bool,
}

#[derive(Debug, Clone)]
enum UpstreamError {
    RateLimited(u64),
    Failed(String),
}

#[derive(Debug, Default)]
struct CircuitBreaker {
    open_until: Option<Instant>,
    consecutive_trips: u32,
}

impl CircuitBreaker {
    fn remaining_secs(&mut self, now: Instant) -> u64 {
        let Some(until) = self.open_until else {
            return 0;
        };
        if now >= until {
            self.open_until = None;
            return 0;
        }
        let rem = until.duration_since(now);
        let secs = rem.as_secs();
        if rem.subsec_nanos() > 0 {
            secs + 1
        } else {
            secs.max(1)
        }
    }

    fn trip(&mut self, now: Instant) -> u64 {
        self.consecutive_trips = self.consecutive_trips.saturating_add(1);
        let backoff_secs: u64 = match self.consecutive_trips {
            1 => 15,
            2 => 30,
            3 => 60,
            _ => 120,
        };
        self.open_until = Some(now + Duration::from_secs(backoff_secs));
        backoff_secs
    }

    fn record_success(&mut self) {
        self.consecutive_trips = 0;
        self.open_until = None;
    }
}

struct ActiveSpan {
    orig_idx: usize,
    lead_ws: String,
    trimmed: String,
    trail_ws: String,
}

struct TranslateRuntime {
    cache: Mutex<LruCache<CacheKey, CachedTranslation>>,
    breaker: Mutex<CircuitBreaker>,
    in_flight:
        Mutex<HashMap<CacheKey, watch::Sender<Option<Result<CachedTranslation, UpstreamError>>>>>,
    auto_window: Mutex<VecDeque<Instant>>,
    auto_sem: Semaphore,
    total_sem: Semaphore,
}

impl TranslateRuntime {
    fn new() -> Self {
        Self {
            cache: Mutex::new(LruCache::new(
                NonZeroUsize::new(CACHE_CAPACITY).expect("non-zero cache capacity"),
            )),
            breaker: Mutex::new(CircuitBreaker::default()),
            in_flight: Mutex::new(HashMap::new()),
            auto_window: Mutex::new(VecDeque::new()),
            auto_sem: Semaphore::new(AUTO_CONCURRENCY),
            total_sem: Semaphore::new(TOTAL_CONCURRENCY),
        }
    }

    fn clear_cache(&self) {
        let mut cache = self.cache.lock().unwrap_or_else(|e| e.into_inner());
        cache.clear();
    }

    fn rate_limited_secs(&self) -> u64 {
        let mut breaker = self.breaker.lock().unwrap_or_else(|e| e.into_inner());
        breaker.remaining_secs(Instant::now())
    }

    fn check_and_record_auto_budget(&self, now: Instant) -> Result<(), u64> {
        let mut window = self.auto_window.lock().unwrap_or_else(|e| e.into_inner());
        let cutoff = Duration::from_secs(AUTO_WINDOW_SECS);
        while let Some(&oldest) = window.front() {
            if now.duration_since(oldest) >= cutoff {
                window.pop_front();
            } else {
                break;
            }
        }
        if window.len() >= AUTO_WINDOW_LIMIT {
            let oldest = *window.front().expect("window non-empty");
            let elapsed = now.duration_since(oldest);
            let remaining = cutoff.saturating_sub(elapsed);
            let secs = if remaining.subsec_nanos() > 0 {
                remaining.as_secs() + 1
            } else {
                remaining.as_secs()
            };
            return Err(secs.max(1));
        }
        window.push_back(now);
        Ok(())
    }

    fn trip_breaker(&self) -> u64 {
        let mut breaker = self.breaker.lock().unwrap_or_else(|e| e.into_inner());
        breaker.trip(Instant::now())
    }

    fn record_upstream_success(&self) {
        let mut breaker = self.breaker.lock().unwrap_or_else(|e| e.into_inner());
        breaker.record_success();
    }

    fn cache_get(&self, key: &CacheKey) -> Option<CachedTranslation> {
        let mut cache = self.cache.lock().unwrap_or_else(|e| e.into_inner());
        cache.get(key).cloned()
    }

    fn cache_put(&self, key: CacheKey, entry: CachedTranslation) {
        let mut cache = self.cache.lock().unwrap_or_else(|e| e.into_inner());
        cache.put(key, entry);
    }

    fn subscribe_in_flight(
        &self,
        key: &CacheKey,
    ) -> Option<watch::Receiver<Option<Result<CachedTranslation, UpstreamError>>>> {
        let map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
        map.get(key).map(|tx| tx.subscribe())
    }
}

static RUNTIME: LazyLock<Arc<TranslateRuntime>> =
    LazyLock::new(|| Arc::new(TranslateRuntime::new()));

pub fn clear_cache() {
    RUNTIME.clear_cache();
}

pub fn current_rate_limited_secs() -> u64 {
    RUNTIME.rate_limited_secs()
}

pub async fn set_api_key(provider: String, api_key: String) -> Result<bool, String> {
    let normalized = provider.trim().to_ascii_lowercase();
    if !matches!(normalized.as_str(), "deepl" | "libretranslate") {
        return Err("Unsupported translation provider.".to_string());
    }
    let trimmed = api_key.trim().to_string();
    let has_key = !trimmed.is_empty();

    tokio::task::spawn_blocking(move || -> Result<bool, String> {
        let cell = API_KEYS.cell();
        let mut guard = cell
            .lock()
            .map_err(|_| "Key store unavailable.".to_string())?;
        let mut keys = guard.clone().unwrap_or_default();
        let value = if trimmed.is_empty() {
            None
        } else {
            Some(trimmed)
        };
        match normalized.as_str() {
            "deepl" => keys.deepl = value,
            "libretranslate" => keys.libre = value,
            _ => unreachable!(),
        }
        if keys.deepl.is_none() && keys.libre.is_none() {
            API_KEYS.remove_file();
            *guard = None;
        } else {
            API_KEYS
                .store(&keys)
                .map_err(|_| "Could not save translation API key.".to_string())?;
            *guard = Some(keys);
        }
        Ok(has_key)
    })
    .await
    .map_err(|_| "Could not save translation API key.".to_string())?
}

pub async fn get_api_keys_status() -> (bool, bool) {
    tokio::task::spawn_blocking(|| {
        let cell = API_KEYS.cell();
        let Ok(guard) = cell.lock() else {
            return (false, false);
        };
        let Some(ref keys) = *guard else {
            return (false, false);
        };
        (
            keys.deepl.as_deref().is_some_and(|s| !s.is_empty()),
            keys.libre.as_deref().is_some_and(|s| !s.is_empty()),
        )
    })
    .await
    .unwrap_or((false, false))
}

async fn load_api_key(provider: &str) -> Result<Option<String>, String> {
    let provider_owned = provider.to_string();
    tokio::task::spawn_blocking(move || {
        let cell = API_KEYS.cell();
        let guard = cell
            .lock()
            .map_err(|_| "Key store unavailable.".to_string())?;
        let Some(ref keys) = *guard else {
            return Ok(None);
        };
        let found = match provider_owned.as_str() {
            "deepl" => keys.deepl.clone(),
            "libretranslate" => keys.libre.clone(),
            _ => None,
        };
        Ok(found.filter(|s| !s.is_empty()))
    })
    .await
    .map_err(|_| "Key store unavailable.".to_string())?
}

pub fn normalize_canonical_lang(raw: &str) -> Option<String> {
    let cleaned = raw.trim().replace('_', "-");
    if cleaned.is_empty() || cleaned.eq_ignore_ascii_case("auto") {
        return None;
    }
    let mut parts = cleaned.split('-').filter(|p| !p.is_empty());
    let primary = parts.next()?.to_ascii_lowercase();
    if !(2..=3).contains(&primary.len()) || !primary.bytes().all(|b| b.is_ascii_alphabetic()) {
        return None;
    }
    if primary == "zh" {
        for part in parts {
            let lower = part.to_ascii_lowercase();
            if matches!(lower.as_str(), "hant" | "tw" | "hk" | "mo") {
                return Some("zh-TW".to_string());
            }
            if matches!(lower.as_str(), "hans" | "cn" | "sg") {
                return Some("zh-CN".to_string());
            }
        }
        return Some("zh-CN".to_string());
    }
    Some(primary)
}

pub fn resolve_target_language(request_lang: Option<&str>, settings: &Settings) -> String {
    if let Some(req) = request_lang {
        if let Some(code) = normalize_canonical_lang(req) {
            return code;
        }
    }
    if let Some(code) = normalize_canonical_lang(&settings.chat_translation.target_language) {
        return code;
    }
    if let Some(ref app_lang) = settings.app_language {
        if let Some(code) = normalize_canonical_lang(app_lang) {
            return code;
        }
    }
    for locale in crate::services::i18n::effective_device_locales() {
        if let Some(code) = normalize_canonical_lang(&locale) {
            return code;
        }
    }
    "en".to_string()
}

pub fn provider_target_lang(canonical: &str, engine: &str) -> String {
    match engine {
        "deepl" => match canonical {
            "zh-CN" => "ZH-HANS".to_string(),
            "zh-TW" => "ZH-HANT".to_string(),
            "en" => "EN-US".to_string(),
            "pt" => "PT-BR".to_string(),
            other => other.to_ascii_uppercase(),
        },
        "libretranslate" => match canonical {
            "zh-CN" | "zh-TW" => "zh".to_string(),
            other => other.split('-').next().unwrap_or("en").to_ascii_lowercase(),
        },
        _ => canonical.to_string(),
    }
}

pub async fn get_provider_status(settings: &Settings) -> TranslationProviderStatus {
    let (has_deepl_key, has_libre_key) = get_api_keys_status().await;
    TranslationProviderStatus {
        has_deepl_key,
        has_libre_key,
        resolved_target_lang: resolve_target_language(None, settings),
        rate_limited_secs: current_rate_limited_secs(),
    }
}

fn is_cjk_or_compact_script(ch: char) -> bool {
    let cp = ch as u32;
    (0x4E00..=0x9FFF).contains(&cp)
        || (0x3400..=0x4DBF).contains(&cp)
        || (0x3040..=0x30FF).contains(&cp)
        || (0xAC00..=0xD7AF).contains(&cp)
        || (0x1100..=0x11FF).contains(&cp)
        || (0x3130..=0x318F).contains(&cp)
        || (0x0E00..=0x0E7F).contains(&cp)
}

fn script_of_char(ch: char) -> Option<&'static str> {
    let cp = ch as u32;
    if (0xAC00..=0xD7AF).contains(&cp)
        || (0x1100..=0x11FF).contains(&cp)
        || (0x3130..=0x318F).contains(&cp)
    {
        return Some("ko");
    }
    if (0x3040..=0x30FF).contains(&cp) {
        return Some("ja");
    }
    if (0x0400..=0x04FF).contains(&cp) {
        return Some("ru");
    }
    if (0x0600..=0x06FF).contains(&cp) {
        return Some("ar");
    }
    if (0x0370..=0x03FF).contains(&cp) {
        return Some("el");
    }
    if (0x0E00..=0x0E7F).contains(&cp) {
        return Some("th");
    }
    if (0x0590..=0x05FF).contains(&cp) {
        return Some("he");
    }
    None
}

fn diacritic_opposes_target(ch: char, target: &str) -> bool {
    let lower = ch.to_lowercase().next().unwrap_or(ch);
    if !NON_ENGLISH_DIACRITICS.contains(&lower) {
        return false;
    }
    match lower {
        '¿' | '¡' | 'ñ' => target != "es",
        'ß' | 'ä' | 'ö' | 'ü' => target != "de",
        'ã' | 'õ' => target != "pt",
        'ç' => !matches!(target, "fr" | "pt"),
        'é' | 'è' | 'ê' => !matches!(target, "fr" | "es" | "pt" | "it"),
        _ => false,
    }
}

#[derive(Debug, PartialEq, Eq)]
enum PreFilterVerdict {
    Translate,
    Skip,
    SameLanguage,
}

fn pre_filter_auto(active: &[ActiveSpan], canonical_target: &str) -> PreFilterVerdict {
    if active.is_empty() {
        return PreFilterVerdict::Skip;
    }
    let total_chars: usize = active.iter().map(|s| s.trimmed.chars().count()).sum();
    if total_chars > MAX_INPUT_CHARS {
        return PreFilterVerdict::Skip;
    }

    let combined = active
        .iter()
        .map(|s| s.trimmed.as_str())
        .collect::<Vec<_>>()
        .join(" ");

    let mut alpha_count = 0usize;
    let mut has_compact_script = false;
    let mut script_counts: HashMap<&'static str, usize> = HashMap::new();
    let mut opposing_diacritics = 0usize;

    for ch in combined.chars() {
        if ch.is_alphabetic() {
            alpha_count += 1;
            if is_cjk_or_compact_script(ch) {
                has_compact_script = true;
            }
            if let Some(script) = script_of_char(ch) {
                *script_counts.entry(script).or_insert(0) += 1;
            }
        }
        if diacritic_opposes_target(ch, canonical_target) {
            opposing_diacritics += 1;
        }
    }

    if alpha_count == 0 {
        return PreFilterVerdict::Skip;
    }
    if alpha_count < 3 && !has_compact_script {
        return PreFilterVerdict::Skip;
    }

    let tokens: Vec<String> = combined
        .split_whitespace()
        .map(|tok| {
            tok.trim_matches(|c: char| !c.is_alphanumeric())
                .to_ascii_lowercase()
        })
        .filter(|tok| !tok.is_empty())
        .collect();

    if tokens.is_empty() {
        return PreFilterVerdict::Skip;
    }

    let all_universal = tokens.iter().all(|tok| {
        !tok.chars().any(char::is_alphabetic) || UNIVERSAL_CHAT_TOKENS.contains(&tok.as_str())
    });
    if all_universal {
        return PreFilterVerdict::Skip;
    }

    if let Some((&dominant_script, &count)) = script_counts.iter().max_by_key(|(_, c)| **c) {
        if count * 5 >= alpha_count * 3 && dominant_script == canonical_target {
            return PreFilterVerdict::SameLanguage;
        }
    }

    if opposing_diacritics == 0 {
        let mut target_hits = 0usize;
        let mut opposing_hits = 0usize;
        let has_target_list = LANGUAGE_STOPWORDS
            .iter()
            .any(|(lang, _)| *lang == canonical_target);

        if has_target_list {
            for tok in &tokens {
                for &(lang, list) in LANGUAGE_STOPWORDS {
                    if list.contains(&tok.as_str()) {
                        if lang == canonical_target {
                            target_hits += 1;
                        } else {
                            opposing_hits += 1;
                        }
                    }
                }
            }
            if target_hits >= 2 && opposing_hits == 0 {
                return PreFilterVerdict::SameLanguage;
            }
        }
    }

    PreFilterVerdict::Translate
}

fn extract_active_spans(text_spans: &[String]) -> Vec<ActiveSpan> {
    let mut active = Vec::new();
    for (orig_idx, raw) in text_spans.iter().enumerate() {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let start = raw.find(trimmed).unwrap_or(0);
        let end = start + trimmed.len();
        active.push(ActiveSpan {
            orig_idx,
            lead_ws: raw[..start].to_string(),
            trimmed: trimmed.to_string(),
            trail_ws: raw[end..].to_string(),
        });
    }
    active
}

fn truncate_active_for_manual(active: &mut [ActiveSpan]) {
    let mut remaining = MAX_INPUT_CHARS;
    for span in active.iter_mut() {
        let count = span.trimmed.chars().count();
        if count <= remaining {
            remaining -= count;
        } else if remaining == 0 {
            span.trimmed.clear();
        } else {
            span.trimmed = span.trimmed.chars().take(remaining).collect();
            remaining = 0;
        }
    }
}

fn stitch_active_spans(trimmed_spans: &[String]) -> String {
    if trimmed_spans.len() <= 1 {
        return trimmed_spans.first().cloned().unwrap_or_default();
    }
    let mut out = String::new();
    for (idx, span) in trimmed_spans.iter().enumerate() {
        if idx > 0 {
            out.push_str(&format!("\n⟦SN{}⟧\n", idx - 1));
        }
        out.push_str(span);
    }
    out
}

fn split_stitched_translation(translated: &str, expected_count: usize) -> Vec<String> {
    if expected_count <= 1 {
        let cleaned = MARKER_REGEX.replace_all(translated, " ").trim().to_string();
        return vec![cleaned];
    }

    let expected_markers = expected_count - 1;
    let mut parts = Vec::with_capacity(expected_count);
    let mut last_end = 0usize;
    let mut matched_idx = 0usize;
    let mut valid = true;

    for caps in MARKER_REGEX.captures_iter(translated) {
        let Some(full) = caps.get(0) else {
            valid = false;
            break;
        };
        let Some(num_match) = caps.get(1) else {
            valid = false;
            break;
        };
        let parsed = num_match.as_str().parse::<usize>().ok();
        if parsed != Some(matched_idx) {
            valid = false;
            break;
        }
        parts.push(translated[last_end..full.start()].trim().to_string());
        last_end = full.end();
        matched_idx += 1;
    }

    if valid && matched_idx == expected_markers {
        parts.push(translated[last_end..].trim().to_string());
        if parts.len() == expected_count {
            return parts;
        }
    }

    let cleaned = MARKER_REGEX
        .replace_all(translated, " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let mut fallback = Vec::with_capacity(expected_count);
    fallback.push(cleaned);
    for _ in 1..expected_count {
        fallback.push(String::new());
    }
    fallback
}

fn expand_active_spans(
    original_spans: &[String],
    active: &[ActiveSpan],
    translated_active: &[String],
) -> Vec<String> {
    let mut out = original_spans.to_vec();
    for (k, span) in active.iter().enumerate() {
        let translated = translated_active
            .get(k)
            .map(|s| s.trim())
            .unwrap_or_default();
        if translated.is_empty() {
            let bounded_non_final = span.orig_idx > 0
                && span.orig_idx + 1 < out.len()
                && (!span.lead_ws.is_empty() || !span.trail_ws.is_empty());
            out[span.orig_idx] = if bounded_non_final {
                " ".to_string()
            } else {
                String::new()
            };
        } else {
            out[span.orig_idx] = format!("{}{}{}", span.lead_ws, translated, span.trail_ws);
        }
    }
    out
}

fn is_blocked_ipv4(ip: Ipv4Addr) -> bool {
    ip.is_unspecified() || ip.is_link_local() || ip.is_multicast() || ip.is_broadcast()
}

fn is_blocked_ipv6(ip: Ipv6Addr) -> bool {
    if ip.is_unspecified() || ip.is_multicast() {
        return true;
    }
    if (ip.segments()[0] & 0xffc0) == 0xfe80 {
        return true;
    }
    if let Some(mapped) = ip.to_ipv4_mapped() {
        return is_blocked_ipv4(mapped);
    }
    false
}

fn is_loopback_host(host: &Host<&str>) -> bool {
    match host {
        Host::Domain(d) => d.eq_ignore_ascii_case("localhost"),
        Host::Ipv4(v4) => v4.is_loopback(),
        Host::Ipv6(v6) => {
            v6.is_loopback() || v6.to_ipv4_mapped().is_some_and(|v4| v4.is_loopback())
        }
    }
}

pub fn validate_libretranslate_endpoint(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Enter a LibreTranslate server URL in Chat Translation settings.".to_string());
    }
    let parsed =
        Url::parse(trimmed).map_err(|_| "LibreTranslate server URL is not valid.".to_string())?;
    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return Err("LibreTranslate server URL must use http or https.".to_string());
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("LibreTranslate server URL cannot contain credentials.".to_string());
    }
    if parsed.query().is_some() || parsed.fragment().is_some() {
        return Err(
            "LibreTranslate server URL cannot include query parameters or fragments.".to_string(),
        );
    }
    let Some(host) = parsed.host() else {
        return Err("LibreTranslate server URL must include a host.".to_string());
    };
    match &host {
        Host::Domain(domain) => {
            if *domain == "0.0.0.0" {
                return Err("LibreTranslate server host is not allowed.".to_string());
            }
        }
        Host::Ipv4(v4) => {
            if is_blocked_ipv4(*v4) {
                return Err("LibreTranslate server IP address is not allowed.".to_string());
            }
        }
        Host::Ipv6(v6) => {
            if is_blocked_ipv6(*v6) {
                return Err("LibreTranslate server IP address is not allowed.".to_string());
            }
        }
    }
    if scheme == "http" && !is_loopback_host(&host) {
        return Err("HTTPS is required for non-local LibreTranslate servers.".to_string());
    }
    Ok(parsed.as_str().trim_end_matches('/').to_string())
}

fn parse_gtx_payload(body: &str) -> Result<(String, String), String> {
    let trimmed = body.trim_start();
    if trimmed.starts_with('<') {
        return Err("html_response".to_string());
    }
    let json: Value = serde_json::from_str(body).map_err(|_| "invalid_json".to_string())?;
    let segments = json
        .get(0)
        .and_then(|v| v.as_array())
        .ok_or_else(|| "missing_segments".to_string())?;

    let mut translated = String::new();
    for seg in segments {
        if let Some(chunk) = seg.get(0).and_then(|v| v.as_str()) {
            translated.push_str(chunk);
        }
    }
    let detected = json
        .get(2)
        .and_then(|v| v.as_str())
        .or_else(|| {
            json.get(8)
                .and_then(|v| v.get(0))
                .and_then(|v| v.get(0))
                .and_then(|v| v.as_str())
        })
        .unwrap_or("und")
        .to_string();

    Ok((translated, detected))
}

fn parse_gtx_response_or_trip(
    runtime: &TranslateRuntime,
    body: &str,
) -> Result<(String, String), UpstreamError> {
    match parse_gtx_payload(body) {
        Ok(parsed) => Ok(parsed),
        Err(_) => {
            let backoff = runtime.trip_breaker();
            Err(UpstreamError::RateLimited(backoff))
        }
    }
}

async fn call_google_gtx(
    runtime: &TranslateRuntime,
    joined: &str,
    target_lang: &str,
) -> Result<(String, String), UpstreamError> {
    let tl = provider_target_lang(target_lang, "google_gtx");
    let endpoint = format!(
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={}&dt=t",
        urlencoding::encode(&tl)
    );
    let body = format!("q={}", urlencoding::encode(joined));

    let response = crate::services::http::client_no_redirect()
        .post(&endpoint)
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body(body)
        .send()
        .await
        .map_err(|_| UpstreamError::Failed("Translation request failed.".to_string()))?;

    let status = response.status();
    if status.as_u16() == 429 || status.as_u16() == 503 || status.is_redirection() {
        let backoff = runtime.trip_breaker();
        return Err(UpstreamError::RateLimited(backoff));
    }
    if !status.is_success() {
        return Err(UpstreamError::Failed(format!(
            "Translation service returned HTTP {}.",
            status.as_u16()
        )));
    }

    let text = response
        .text()
        .await
        .map_err(|_| UpstreamError::Failed("Could not read translation response.".to_string()))?;

    parse_gtx_response_or_trip(runtime, &text)
}

async fn call_libretranslate(
    runtime: &TranslateRuntime,
    endpoint_raw: &str,
    joined: &str,
    target_lang: &str,
) -> Result<(String, String), UpstreamError> {
    let base = validate_libretranslate_endpoint(endpoint_raw).map_err(UpstreamError::Failed)?;
    let api_key = load_api_key("libretranslate")
        .await
        .map_err(UpstreamError::Failed)?;
    let tl = provider_target_lang(target_lang, "libretranslate");

    let mut payload = serde_json::json!({
        "q": joined,
        "source": "auto",
        "target": tl,
        "format": "text"
    });
    if let Some(key) = api_key {
        payload["api_key"] = Value::String(key);
    }

    let response = crate::services::http::client_no_redirect()
        .post(format!("{base}/translate"))
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .json(&payload)
        .send()
        .await
        .map_err(|_| UpstreamError::Failed("Could not reach LibreTranslate server.".to_string()))?;

    let status = response.status();
    if status.as_u16() == 429 || status.as_u16() == 503 {
        let backoff = runtime.trip_breaker();
        return Err(UpstreamError::RateLimited(backoff));
    }
    if status.is_redirection() {
        return Err(UpstreamError::Failed(
            "LibreTranslate server redirected the request.".to_string(),
        ));
    }
    if !status.is_success() {
        return Err(UpstreamError::Failed(format!(
            "LibreTranslate returned HTTP {}.",
            status.as_u16()
        )));
    }

    let json: Value = response
        .json()
        .await
        .map_err(|_| UpstreamError::Failed("Invalid LibreTranslate response.".to_string()))?;
    let translated = json
        .get("translatedText")
        .and_then(|v| v.as_str())
        .ok_or_else(|| UpstreamError::Failed("Missing translated text.".to_string()))?
        .to_string();
    let detected = json
        .get("detectedLanguage")
        .and_then(|v| v.get("language"))
        .and_then(|v| v.as_str())
        .unwrap_or("und")
        .to_string();
    Ok((translated, detected))
}

async fn call_deepl(
    runtime: &TranslateRuntime,
    joined: &str,
    target_lang: &str,
) -> Result<(String, String), UpstreamError> {
    let Some(api_key) = load_api_key("deepl").await.map_err(UpstreamError::Failed)? else {
        return Err(UpstreamError::Failed(
            "Add a DeepL API key in Chat Translation settings.".to_string(),
        ));
    };
    let endpoint = if api_key.ends_with(":fx") {
        "https://api-free.deepl.com/v2/translate"
    } else {
        "https://api.deepl.com/v2/translate"
    };
    let tl = provider_target_lang(target_lang, "deepl");
    let payload = serde_json::json!({
        "text": [joined],
        "target_lang": tl
    });

    let response = crate::services::http::client_no_redirect()
        .post(endpoint)
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .header("Authorization", format!("DeepL-Auth-Key {api_key}"))
        .json(&payload)
        .send()
        .await
        .map_err(|_| UpstreamError::Failed("Could not reach DeepL.".to_string()))?;

    let status = response.status();
    if status.as_u16() == 429 || status.as_u16() == 503 {
        let backoff = runtime.trip_breaker();
        return Err(UpstreamError::RateLimited(backoff));
    }
    if status.as_u16() == 403 {
        return Err(UpstreamError::Failed(
            "DeepL rejected the API key. Check your key in Chat Translation settings.".to_string(),
        ));
    }
    if status.as_u16() == 456 {
        return Err(UpstreamError::Failed(
            "DeepL translation quota exceeded.".to_string(),
        ));
    }
    if status.is_redirection() || !status.is_success() {
        return Err(UpstreamError::Failed(format!(
            "DeepL returned HTTP {}.",
            status.as_u16()
        )));
    }

    let json: Value = response
        .json()
        .await
        .map_err(|_| UpstreamError::Failed("Invalid DeepL response.".to_string()))?;
    let first = json
        .get("translations")
        .and_then(|v| v.get(0))
        .ok_or_else(|| UpstreamError::Failed("Missing DeepL translation.".to_string()))?;
    let translated = first
        .get("text")
        .and_then(|v| v.as_str())
        .ok_or_else(|| UpstreamError::Failed("Missing DeepL translated text.".to_string()))?
        .to_string();
    let detected = first
        .get("detected_source_language")
        .and_then(|v| v.as_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_else(|| "und".to_string());
    Ok((translated, detected))
}

fn build_response_from_cached(
    original_spans: &[String],
    active: &[ActiveSpan],
    canonical_target: &str,
    cached: &CachedTranslation,
) -> TranslateResponse {
    if cached.same_language {
        return TranslateResponse {
            translated_spans: original_spans.to_vec(),
            detected_lang: cached.detected_lang.clone(),
            target_lang: canonical_target.to_string(),
            status: "same_language".to_string(),
            retry_after_secs: None,
        };
    }
    TranslateResponse {
        translated_spans: expand_active_spans(original_spans, active, &cached.active_spans),
        detected_lang: cached.detected_lang.clone(),
        target_lang: canonical_target.to_string(),
        status: "translated".to_string(),
        retry_after_secs: None,
    }
}

fn rate_limited_response(
    original_spans: &[String],
    canonical_target: &str,
    retry_after_secs: u64,
) -> TranslateResponse {
    TranslateResponse {
        translated_spans: original_spans.to_vec(),
        detected_lang: "und".to_string(),
        target_lang: canonical_target.to_string(),
        status: "rate_limited".to_string(),
        retry_after_secs: Some(retry_after_secs.max(1)),
    }
}

async fn await_in_flight(
    mut rx: watch::Receiver<Option<Result<CachedTranslation, UpstreamError>>>,
) -> Option<Result<CachedTranslation, UpstreamError>> {
    loop {
        if let Some(result) = rx.borrow().clone() {
            return Some(result);
        }
        if rx.changed().await.is_err() {
            return rx.borrow().clone();
        }
    }
}

async fn translate_with_runtime<F, Fut>(
    runtime: Arc<TranslateRuntime>,
    request: TranslateRequest,
    settings: &Settings,
    fetch: F,
) -> Result<TranslateResponse, String>
where
    F: Fn(String, String, String) -> Fut,
    Fut: Future<Output = Result<(String, String), UpstreamError>>,
{
    let canonical_target = resolve_target_language(request.target_language.as_deref(), settings);
    let engine = settings.chat_translation.engine.clone();
    let mut active = extract_active_spans(&request.text_spans);

    if active.is_empty() {
        return Ok(TranslateResponse {
            translated_spans: request.text_spans,
            detected_lang: "und".to_string(),
            target_lang: canonical_target,
            status: "skipped".to_string(),
            retry_after_secs: None,
        });
    }

    if request.is_auto {
        match pre_filter_auto(&active, &canonical_target) {
            PreFilterVerdict::Skip => {
                return Ok(TranslateResponse {
                    translated_spans: request.text_spans,
                    detected_lang: "und".to_string(),
                    target_lang: canonical_target,
                    status: "skipped".to_string(),
                    retry_after_secs: None,
                });
            }
            PreFilterVerdict::SameLanguage => {
                return Ok(TranslateResponse {
                    translated_spans: request.text_spans,
                    detected_lang: canonical_target.clone(),
                    target_lang: canonical_target,
                    status: "same_language".to_string(),
                    retry_after_secs: None,
                });
            }
            PreFilterVerdict::Translate => {}
        }
    } else {
        truncate_active_for_manual(&mut active);
        active.retain(|s| !s.trimmed.is_empty());
        if active.is_empty() {
            return Ok(TranslateResponse {
                translated_spans: request.text_spans,
                detected_lang: "und".to_string(),
                target_lang: canonical_target,
                status: "skipped".to_string(),
                retry_after_secs: None,
            });
        }
    }

    let trimmed_spans: Vec<String> = active.iter().map(|s| s.trimmed.clone()).collect();
    let key = CacheKey {
        joined_active: trimmed_spans.join("\0"),
        target_lang: canonical_target.clone(),
        engine: engine.clone(),
    };

    let mut retried_after_cancel = false;

    loop {
        if let Some(cached) = runtime.cache_get(&key) {
            return Ok(build_response_from_cached(
                &request.text_spans,
                &active,
                &canonical_target,
                &cached,
            ));
        }

        let breaker_rem = runtime.rate_limited_secs();
        if breaker_rem > 0 {
            return Ok(rate_limited_response(
                &request.text_spans,
                &canonical_target,
                breaker_rem,
            ));
        }

        if let Some(rx) = runtime.subscribe_in_flight(&key) {
            match await_in_flight(rx).await {
                Some(Ok(cached)) => {
                    return Ok(build_response_from_cached(
                        &request.text_spans,
                        &active,
                        &canonical_target,
                        &cached,
                    ));
                }
                Some(Err(UpstreamError::RateLimited(secs))) => {
                    return Ok(rate_limited_response(
                        &request.text_spans,
                        &canonical_target,
                        secs,
                    ));
                }
                Some(Err(UpstreamError::Failed(msg))) => return Err(msg),
                None => {
                    if retried_after_cancel {
                        return Err("Translation request was cancelled.".to_string());
                    }
                    retried_after_cancel = true;
                    continue;
                }
            }
        }

        let _auto_permit = if request.is_auto {
            let permit = runtime
                .auto_sem
                .acquire()
                .await
                .map_err(|_| "Translation worker unavailable.".to_string())?;

            let breaker_rem = runtime.rate_limited_secs();
            if breaker_rem > 0 {
                drop(permit);
                return Ok(rate_limited_response(
                    &request.text_spans,
                    &canonical_target,
                    breaker_rem,
                ));
            }

            if let Some(cached) = runtime.cache_get(&key) {
                return Ok(build_response_from_cached(
                    &request.text_spans,
                    &active,
                    &canonical_target,
                    &cached,
                ));
            }
            if let Some(rx) = runtime.subscribe_in_flight(&key) {
                drop(permit);
                match await_in_flight(rx).await {
                    Some(Ok(cached)) => {
                        return Ok(build_response_from_cached(
                            &request.text_spans,
                            &active,
                            &canonical_target,
                            &cached,
                        ));
                    }
                    Some(Err(UpstreamError::RateLimited(secs))) => {
                        return Ok(rate_limited_response(
                            &request.text_spans,
                            &canonical_target,
                            secs,
                        ));
                    }
                    Some(Err(UpstreamError::Failed(msg))) => return Err(msg),
                    None => {
                        if retried_after_cancel {
                            return Err("Translation request was cancelled.".to_string());
                        }
                        retried_after_cancel = true;
                        continue;
                    }
                }
            }

            if let Err(retry_secs) = runtime.check_and_record_auto_budget(Instant::now()) {
                drop(permit);
                return Ok(rate_limited_response(
                    &request.text_spans,
                    &canonical_target,
                    retry_secs,
                ));
            }
            Some(permit)
        } else {
            None
        };

        enum LeaderSlot {
            Hit(CachedTranslation),
            Join(watch::Receiver<Option<Result<CachedTranslation, UpstreamError>>>),
            Leader(watch::Sender<Option<Result<CachedTranslation, UpstreamError>>>),
        }

        let slot = {
            if let Some(cached) = runtime.cache_get(&key) {
                LeaderSlot::Hit(cached)
            } else {
                let mut map = runtime.in_flight.lock().unwrap_or_else(|e| e.into_inner());
                if let Some(existing) = map.get(&key) {
                    LeaderSlot::Join(existing.subscribe())
                } else {
                    let (tx, _rx) = watch::channel(None);
                    map.insert(key.clone(), tx.clone());
                    LeaderSlot::Leader(tx)
                }
            }
        };

        let tx = match slot {
            LeaderSlot::Hit(cached) => {
                return Ok(build_response_from_cached(
                    &request.text_spans,
                    &active,
                    &canonical_target,
                    &cached,
                ));
            }
            LeaderSlot::Join(rx) => {
                drop(_auto_permit);
                match await_in_flight(rx).await {
                    Some(Ok(cached)) => {
                        return Ok(build_response_from_cached(
                            &request.text_spans,
                            &active,
                            &canonical_target,
                            &cached,
                        ));
                    }
                    Some(Err(UpstreamError::RateLimited(secs))) => {
                        return Ok(rate_limited_response(
                            &request.text_spans,
                            &canonical_target,
                            secs,
                        ));
                    }
                    Some(Err(UpstreamError::Failed(msg))) => return Err(msg),
                    None => {
                        if retried_after_cancel {
                            return Err("Translation request was cancelled.".to_string());
                        }
                        retried_after_cancel = true;
                        continue;
                    }
                }
            }
            LeaderSlot::Leader(tx) => tx,
        };

        let key_for_guard = key.clone();
        let runtime_for_guard = Arc::clone(&runtime);
        let _in_flight_guard = scopeguard::guard((), move |()| {
            let mut map = runtime_for_guard
                .in_flight
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            map.remove(&key_for_guard);
        });

        let _total_permit = runtime
            .total_sem
            .acquire()
            .await
            .map_err(|_| "Translation worker unavailable.".to_string())?;

        let breaker_rem = runtime.rate_limited_secs();
        if breaker_rem > 0 {
            let _ = tx.send(Some(Err(UpstreamError::RateLimited(breaker_rem))));
            return Ok(rate_limited_response(
                &request.text_spans,
                &canonical_target,
                breaker_rem,
            ));
        }

        let stitched = stitch_active_spans(&trimmed_spans);
        let upstream_result = fetch(stitched, canonical_target.clone(), engine.clone()).await;

        match upstream_result {
            Ok((translated_text, raw_detected)) => {
                runtime.record_upstream_success();
                let split_spans = split_stitched_translation(&translated_text, trimmed_spans.len());
                let detected_lang =
                    normalize_canonical_lang(&raw_detected).unwrap_or_else(|| "und".to_string());
                let identical_text = split_spans
                    .iter()
                    .zip(trimmed_spans.iter())
                    .all(|(a, b)| a.trim().eq_ignore_ascii_case(b.trim()));
                let same_language = detected_lang == canonical_target && identical_text;

                let cached = CachedTranslation {
                    active_spans: split_spans,
                    detected_lang,
                    same_language,
                };
                runtime.cache_put(key.clone(), cached.clone());
                let _ = tx.send(Some(Ok(cached.clone())));
                return Ok(build_response_from_cached(
                    &request.text_spans,
                    &active,
                    &canonical_target,
                    &cached,
                ));
            }
            Err(UpstreamError::RateLimited(secs)) => {
                let _ = tx.send(Some(Err(UpstreamError::RateLimited(secs))));
                return Ok(rate_limited_response(
                    &request.text_spans,
                    &canonical_target,
                    secs,
                ));
            }
            Err(UpstreamError::Failed(msg)) => {
                let _ = tx.send(Some(Err(UpstreamError::Failed(msg.clone()))));
                return Err(msg);
            }
        }
    }
}

pub async fn translate_chat_message(
    request: TranslateRequest,
    settings: &Settings,
) -> Result<TranslateResponse, String> {
    let runtime = Arc::clone(&RUNTIME);
    let custom_endpoint = settings.chat_translation.custom_endpoint.clone();
    translate_with_runtime(
        Arc::clone(&runtime),
        request,
        settings,
        move |joined, target_lang, engine| {
            let runtime = Arc::clone(&runtime);
            let custom_endpoint = custom_endpoint.clone();
            async move {
                match engine.as_str() {
                    "libretranslate" => {
                        call_libretranslate(&runtime, &custom_endpoint, &joined, &target_lang).await
                    }
                    "deepl" => call_deepl(&runtime, &joined, &target_lang).await,
                    _ => call_google_gtx(&runtime, &joined, &target_lang).await,
                }
            }
        },
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::settings_fields::get_settings_view_from;
    use crate::models::settings::ChatTranslationSettings;
    use serde_json::json;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use tokio::sync::Notify;

    fn test_settings() -> Settings {
        let mut s = Settings::default();
        s.chat_translation.target_language = "en".to_string();
        s.chat_translation.engine = "google_gtx".to_string();
        s
    }

    #[test]
    fn active_span_stitching_preserves_boundary_whitespace() {
        let orig = vec!["Hola ".to_string(), " ".to_string(), " amigo".to_string()];
        let active = extract_active_spans(&orig);
        assert_eq!(active.len(), 2);
        let trimmed: Vec<String> = active.iter().map(|s| s.trimmed.clone()).collect();
        let stitched = stitch_active_spans(&trimmed);
        assert_eq!(stitched, "Hola\n⟦SN0⟧\namigo");

        let split = split_stitched_translation("Hello\n⟦SN0⟧\nfriend", 2);
        assert_eq!(split, vec!["Hello", "friend"]);
        assert_eq!(
            split_stitched_translation("Hello\n⟦ SN 0 ⟧\nfriend", 2),
            vec!["Hello", "friend"]
        );

        let expanded = expand_active_spans(&orig, &active, &split);
        assert_eq!(expanded, vec!["Hello ", " ", " friend"]);
    }

    #[test]
    fn resilient_marker_drop_fallback_never_leaks_markers() {
        let split = split_stitched_translation("Hello ⟦SN99⟧ world ⟦SN0⟧ friend", 3);
        assert_eq!(split.len(), 3);
        assert!(!split[0].contains("⟦SN"));
        assert_eq!(split[0], "Hello world friend");
        assert_eq!(split[1], "");
        assert_eq!(split[2], "");
    }

    #[test]
    fn pre_filter_rules_and_cross_language_stopword_discipline() {
        let check = |text: &str, target: &str| {
            let spans = vec![text.to_string()];
            let active = extract_active_spans(&spans);
            pre_filter_auto(&active, target)
        };

        assert_eq!(check("   ", "en"), PreFilterVerdict::Skip);
        assert_eq!(check("gg lol kekw o7", "en"), PreFilterVerdict::Skip);
        assert_eq!(check("ok!", "en"), PreFilterVerdict::Skip);
        assert_eq!(check("ab", "en"), PreFilterVerdict::Skip);
        assert_eq!(check("日本", "en"), PreFilterVerdict::Translate);
        assert_eq!(check("안녕", "en"), PreFilterVerdict::Translate);
        assert_eq!(check("안녕하세요", "ko"), PreFilterVerdict::SameLanguage);
        assert_eq!(check("no puedo creerlo", "en"), PreFilterVerdict::Translate);
        assert_eq!(check("no me digas that", "en"), PreFilterVerdict::Translate);
        assert_eq!(
            check("this is really café and ñ", "en"),
            PreFilterVerdict::Translate
        );
        assert_eq!(
            check("I think this is really cool and that works", "en"),
            PreFilterVerdict::SameLanguage
        );
    }

    #[test]
    fn provider_target_lang_maps_all_engines() {
        assert_eq!(provider_target_lang("zh-CN", "google_gtx"), "zh-CN");
        assert_eq!(provider_target_lang("zh-TW", "google_gtx"), "zh-TW");
        assert_eq!(provider_target_lang("zh-CN", "deepl"), "ZH-HANS");
        assert_eq!(provider_target_lang("zh-TW", "deepl"), "ZH-HANT");
        assert_eq!(provider_target_lang("en", "deepl"), "EN-US");
        assert_eq!(provider_target_lang("pt", "deepl"), "PT-BR");
        assert_eq!(provider_target_lang("es", "deepl"), "ES");
        assert_eq!(provider_target_lang("zh-CN", "libretranslate"), "zh");
        assert_eq!(provider_target_lang("zh-TW", "libretranslate"), "zh");
        assert_eq!(provider_target_lang("pt", "libretranslate"), "pt");
    }

    #[test]
    fn libretranslate_endpoint_blocks_ssrf_and_cleartext_http() {
        assert!(validate_libretranslate_endpoint("https://translate.example.com/").is_ok());
        assert_eq!(
            validate_libretranslate_endpoint("http://localhost:5000/").unwrap(),
            "http://localhost:5000"
        );
        assert!(validate_libretranslate_endpoint("http://127.0.0.1:5000").is_ok());
        assert!(validate_libretranslate_endpoint("http://[::1]:5000").is_ok());

        assert!(validate_libretranslate_endpoint("http://translate.example.com").is_err());
        assert!(validate_libretranslate_endpoint("http://0.0.0.0:5000").is_err());
        assert!(validate_libretranslate_endpoint("http://[::]:5000").is_err());
        assert!(validate_libretranslate_endpoint("http://169.254.169.254/latest").is_err());
        assert!(validate_libretranslate_endpoint("https://[fe80::1]/").is_err());
        assert!(validate_libretranslate_endpoint("https://[::ffff:169.254.169.254]/").is_err());
        assert!(validate_libretranslate_endpoint("http://[::ffff:0.0.0.0]/").is_err());
        assert!(
            validate_libretranslate_endpoint("https://user:pass@translate.example.com").is_err()
        );
        assert!(validate_libretranslate_endpoint("https://translate.example.com?foo=1").is_err());
        assert!(validate_libretranslate_endpoint("https://translate.example.com#frag").is_err());
        assert!(validate_libretranslate_endpoint("ftp://translate.example.com").is_err());
    }

    #[test]
    fn lenient_serde_and_legacy_zero_diff_changed_paths() {
        let mut legacy = serde_json::to_value(Settings::default()).unwrap();
        legacy.as_object_mut().unwrap().remove("chat_translation");
        let parsed: Settings = serde_json::from_value(legacy).unwrap();
        assert_eq!(parsed.chat_translation, ChatTranslationSettings::default());

        let view = get_settings_view_from(serde_json::to_value(&parsed).unwrap());
        let translation_diffs: Vec<_> = view
            .changed
            .iter()
            .filter(|p| p.starts_with("chat_translation"))
            .collect();
        assert!(
            translation_diffs.is_empty(),
            "legacy JSON produced unexpected diffs: {translation_diffs:?}"
        );

        let malformed = json!({
            "target_language": null,
            "engine": "evil_provider",
            "custom_endpoint": 123,
            "auto_translate_global": "yes",
            "auto_translate_channels": ["  Twitch:Alpha  ", "twitch:alpha", 42, "", "__BLENDED__"],
            "show_translate_button": null
        });
        let ct: ChatTranslationSettings = serde_json::from_value(malformed).unwrap();
        assert_eq!(ct.target_language, "auto");
        assert_eq!(ct.engine, "google_gtx");
        assert_eq!(ct.custom_endpoint, "");
        assert!(!ct.auto_translate_global);
        assert_eq!(
            ct.auto_translate_channels,
            vec!["twitch:alpha".to_string(), "__blended__".to_string()]
        );
        assert!(ct.show_translate_button);
    }

    #[test]
    fn gtx_html_sorry_response_fails_parse_and_trips_breaker() {
        let runtime = TranslateRuntime::new();
        assert_eq!(runtime.rate_limited_secs(), 0);
        let sorry =
            parse_gtx_response_or_trip(&runtime, "<html><body>Sorry...</body></html>");
        assert!(matches!(sorry, Err(UpstreamError::RateLimited(15))));
        assert!(runtime.rate_limited_secs() > 0);

        let clean_runtime = TranslateRuntime::new();
        let (text, lang) = parse_gtx_response_or_trip(
            &clean_runtime,
            r#"[[["Hello ","Hola ",null,null,10],[null,null],["friend","amigo"]],null,"es"]"#,
        )
        .unwrap();
        assert_eq!(text, "Hello friend");
        assert_eq!(lang, "es");
        assert_eq!(clean_runtime.rate_limited_secs(), 0);
    }

    #[tokio::test]
    async fn nul_cache_key_reuses_active_spans_with_different_outer_spacers() {
        let runtime = Arc::new(TranslateRuntime::new());
        let settings = test_settings();
        let calls = Arc::new(AtomicUsize::new(0));

        let c1 = Arc::clone(&calls);
        let r1 = translate_with_runtime(
            Arc::clone(&runtime),
            TranslateRequest {
                text_spans: vec!["".to_string(), "Hola ".to_string(), "".to_string()],
                target_language: Some("en".to_string()),
                is_auto: false,
            },
            &settings,
            move |_, _, _| {
                let c = Arc::clone(&c1);
                async move {
                    c.fetch_add(1, Ordering::SeqCst);
                    Ok(("Hello".to_string(), "es".to_string()))
                }
            },
        )
        .await
        .unwrap();
        assert_eq!(r1.translated_spans, vec!["", "Hello ", ""]);

        let c2 = Arc::clone(&calls);
        let r2 = translate_with_runtime(
            Arc::clone(&runtime),
            TranslateRequest {
                text_spans: vec![" Hola".to_string()],
                target_language: Some("en".to_string()),
                is_auto: false,
            },
            &settings,
            move |_, _, _| {
                let c = Arc::clone(&c2);
                async move {
                    c.fetch_add(1, Ordering::SeqCst);
                    Ok(("WRONG".to_string(), "es".to_string()))
                }
            },
        )
        .await
        .unwrap();
        assert_eq!(r2.translated_spans, vec![" Hello"]);
        assert_eq!(calls.load(Ordering::SeqCst), 1);

        let c3 = Arc::clone(&calls);
        let r3 = translate_with_runtime(
            Arc::clone(&runtime),
            TranslateRequest {
                text_spans: vec!["Hola".to_string(), "amigo".to_string()],
                target_language: Some("en".to_string()),
                is_auto: false,
            },
            &settings,
            move |_, _, _| {
                let c = Arc::clone(&c3);
                async move {
                    c.fetch_add(1, Ordering::SeqCst);
                    Ok(("Hello\n⟦SN0⟧\nfriend".to_string(), "es".to_string()))
                }
            },
        )
        .await
        .unwrap();
        assert_eq!(r3.translated_spans, vec!["Hello", "friend"]);
        assert_eq!(calls.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn raii_in_flight_cleanup_on_cancelled_leader_and_waiter_retry() {
        let runtime = Arc::new(TranslateRuntime::new());
        let settings = test_settings();
        let entered = Arc::new(Notify::new());
        let gate = Arc::new(Notify::new());

        let rt1 = Arc::clone(&runtime);
        let s1 = settings.clone();
        let entered1 = Arc::clone(&entered);
        let gate1 = Arc::clone(&gate);
        let leader = tokio::spawn(async move {
            translate_with_runtime(
                rt1,
                TranslateRequest {
                    text_spans: vec!["Hola mundo".to_string()],
                    target_language: Some("en".to_string()),
                    is_auto: false,
                },
                &s1,
                move |_, _, _| {
                    let e = Arc::clone(&entered1);
                    let g = Arc::clone(&gate1);
                    async move {
                        e.notify_one();
                        g.notified().await;
                        Ok(("Hello world".to_string(), "es".to_string()))
                    }
                },
            )
            .await
        });

        entered.notified().await;

        let rt2 = Arc::clone(&runtime);
        let s2 = settings.clone();
        let waiter = tokio::spawn(async move {
            translate_with_runtime(
                rt2,
                TranslateRequest {
                    text_spans: vec!["Hola mundo".to_string()],
                    target_language: Some("en".to_string()),
                    is_auto: false,
                },
                &s2,
                move |_, _, _| async move {
                    Ok(("Hello world retried".to_string(), "es".to_string()))
                },
            )
            .await
        });

        tokio::task::yield_now().await;
        leader.abort();
        let _ = leader.await;

        let res = waiter.await.unwrap().unwrap();
        assert_eq!(res.status, "translated");
        assert_eq!(res.translated_spans, vec!["Hello world retried"]);
        assert!(runtime.in_flight.lock().unwrap().is_empty());
    }

    #[tokio::test]
    async fn two_semaphore_manual_never_starves_behind_auto_and_budget_returns_retry_after() {
        let runtime = Arc::new(TranslateRuntime::new());
        let settings = test_settings();
        let started = Arc::new(AtomicUsize::new(0));
        let release = Arc::new(Notify::new());

        let mut auto_tasks = Vec::new();
        for i in 0..2 {
            let rt = Arc::clone(&runtime);
            let s = settings.clone();
            let st = Arc::clone(&started);
            let rel = Arc::clone(&release);
            auto_tasks.push(tokio::spawn(async move {
                translate_with_runtime(
                    rt,
                    TranslateRequest {
                        text_spans: vec![format!("Hola amigo numero {i}")],
                        target_language: Some("en".to_string()),
                        is_auto: true,
                    },
                    &s,
                    move |_, _, _| {
                        let st = Arc::clone(&st);
                        let rel = Arc::clone(&rel);
                        async move {
                            st.fetch_add(1, Ordering::SeqCst);
                            rel.notified().await;
                            Ok(("Hello friend".to_string(), "es".to_string()))
                        }
                    },
                )
                .await
            }));
        }

        while started.load(Ordering::SeqCst) < 2 {
            tokio::task::yield_now().await;
        }

        let manual = translate_with_runtime(
            Arc::clone(&runtime),
            TranslateRequest {
                text_spans: vec!["Buenos dias".to_string()],
                target_language: Some("en".to_string()),
                is_auto: false,
            },
            &settings,
            |_, _, _| async move { Ok(("Good morning".to_string(), "es".to_string())) },
        )
        .await
        .unwrap();
        assert_eq!(manual.translated_spans, vec!["Good morning"]);

        release.notify_waiters();
        for t in auto_tasks {
            let _ = t.await.unwrap().unwrap();
        }

        let rt_budget = Arc::new(TranslateRuntime::new());
        for i in 0..AUTO_WINDOW_LIMIT {
            let r = translate_with_runtime(
                Arc::clone(&rt_budget),
                TranslateRequest {
                    text_spans: vec![format!("Hola mensaje {i}")],
                    target_language: Some("en".to_string()),
                    is_auto: true,
                },
                &settings,
                |_, _, _| async move { Ok(("Hello msg".to_string(), "es".to_string())) },
            )
            .await
            .unwrap();
            assert_eq!(r.status, "translated");
        }
        let limited = translate_with_runtime(
            Arc::clone(&rt_budget),
            TranslateRequest {
                text_spans: vec!["Hola mensaje extra".to_string()],
                target_language: Some("en".to_string()),
                is_auto: true,
            },
            &settings,
            |_, _, _| async move { Ok(("Never".to_string(), "es".to_string())) },
        )
        .await
        .unwrap();
        assert_eq!(limited.status, "rate_limited");
        assert!(limited.retry_after_secs.unwrap_or(0) >= 1);
    }

    #[tokio::test]
    async fn circuit_breaker_opens_on_rate_limit_and_gates_requests() {
        let runtime = Arc::new(TranslateRuntime::new());
        let settings = test_settings();
        let rt_for_fetch = Arc::clone(&runtime);
        let first = translate_with_runtime(
            Arc::clone(&runtime),
            TranslateRequest {
                text_spans: vec!["Hola".to_string()],
                target_language: Some("en".to_string()),
                is_auto: false,
            },
            &settings,
            move |_, _, _| {
                let rt = Arc::clone(&rt_for_fetch);
                async move { Err(UpstreamError::RateLimited(rt.trip_breaker())) }
            },
        )
        .await
        .unwrap();
        assert_eq!(first.status, "rate_limited");
        assert_eq!(first.retry_after_secs, Some(15));

        let called = Arc::new(AtomicUsize::new(0));
        let called_clone = Arc::clone(&called);
        let second = translate_with_runtime(
            Arc::clone(&runtime),
            TranslateRequest {
                text_spans: vec!["Adios".to_string()],
                target_language: Some("en".to_string()),
                is_auto: false,
            },
            &settings,
            move |_, _, _| {
                let c = Arc::clone(&called_clone);
                async move {
                    c.fetch_add(1, Ordering::SeqCst);
                    Ok(("Bye".to_string(), "es".to_string()))
                }
            },
        )
        .await
        .unwrap();
        assert_eq!(second.status, "rate_limited");
        assert!(second.retry_after_secs.unwrap_or(0) >= 1);
        assert_eq!(called.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn queued_auto_task_sees_open_breaker_after_semaphore_acquire() {
        let runtime = Arc::new(TranslateRuntime::new());
        let settings = test_settings();
        let entered = Arc::new(AtomicUsize::new(0));
        let release_first = Arc::new(Notify::new());
        let release_second = Arc::new(Notify::new());

        let rt1 = Arc::clone(&runtime);
        let s1 = settings.clone();
        let entered1 = Arc::clone(&entered);
        let rel1 = Arc::clone(&release_first);
        let task1 = tokio::spawn(async move {
            let rt_fetch = Arc::clone(&rt1);
            translate_with_runtime(
                rt1,
                TranslateRequest {
                    text_spans: vec!["Hola uno".to_string()],
                    target_language: Some("en".to_string()),
                    is_auto: true,
                },
                &s1,
                move |_, _, _| {
                    let e = Arc::clone(&entered1);
                    let r = Arc::clone(&rel1);
                    let rt_inner = Arc::clone(&rt_fetch);
                    async move {
                        e.fetch_add(1, Ordering::SeqCst);
                        r.notified().await;
                        Err(UpstreamError::RateLimited(rt_inner.trip_breaker()))
                    }
                },
            )
            .await
        });

        let rt2 = Arc::clone(&runtime);
        let s2 = settings.clone();
        let entered2 = Arc::clone(&entered);
        let rel2 = Arc::clone(&release_second);
        let task2 = tokio::spawn(async move {
            translate_with_runtime(
                rt2,
                TranslateRequest {
                    text_spans: vec!["Hola dos".to_string()],
                    target_language: Some("en".to_string()),
                    is_auto: true,
                },
                &s2,
                move |_, _, _| {
                    let e = Arc::clone(&entered2);
                    let r = Arc::clone(&rel2);
                    async move {
                        e.fetch_add(1, Ordering::SeqCst);
                        r.notified().await;
                        Ok(("Hello two".to_string(), "es".to_string()))
                    }
                },
            )
            .await
        });

        while entered.load(Ordering::SeqCst) < 2 {
            tokio::task::yield_now().await;
        }

        let task3_fetched = Arc::new(AtomicUsize::new(0));
        let task3_fetched_clone = Arc::clone(&task3_fetched);
        let rt3 = Arc::clone(&runtime);
        let s3 = settings.clone();
        let task3 = tokio::spawn(async move {
            translate_with_runtime(
                rt3,
                TranslateRequest {
                    text_spans: vec!["Hola tres".to_string()],
                    target_language: Some("en".to_string()),
                    is_auto: true,
                },
                &s3,
                move |_, _, _| {
                    let c = Arc::clone(&task3_fetched_clone);
                    async move {
                        c.fetch_add(1, Ordering::SeqCst);
                        Ok(("Hello three".to_string(), "es".to_string()))
                    }
                },
            )
            .await
        });

        for _ in 0..10 {
            tokio::task::yield_now().await;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;

        release_first.notify_one();
        let res1 = task1.await.unwrap().unwrap();
        assert_eq!(res1.status, "rate_limited");

        let res3 = task3.await.unwrap().unwrap();
        assert_eq!(res3.status, "rate_limited");
        assert!(res3.retry_after_secs.unwrap_or(0) >= 1);
        assert_eq!(task3_fetched.load(Ordering::SeqCst), 0);
        assert_eq!(runtime.auto_window.lock().unwrap().len(), 2);

        release_second.notify_one();
        let _ = task2.await.unwrap().unwrap();
    }

    #[test]
    fn backup_import_resets_translation_engine_and_custom_endpoint() {
        let src = include_str!("../commands/settings.rs").replace("\r\n", "\n");
        let start = src
            .find("pub(crate) fn apply_imported_settings(")
            .expect("apply_imported_settings present");
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        assert!(
            body.contains("imported.chat_translation.engine = \"google_gtx\".into();"),
            "apply_imported_settings must reset chat_translation.engine to google_gtx"
        );
        assert!(
            body.contains("imported.chat_translation.custom_endpoint.clear();"),
            "apply_imported_settings must clear chat_translation.custom_endpoint"
        );
    }
}
