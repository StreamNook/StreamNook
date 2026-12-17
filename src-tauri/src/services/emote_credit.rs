//! Who made an emote, for the hover cards in chat and the emote menu.
//!
//! Resolved lazily, one emote at a time, when a hover card opens: nothing rides
//! on chat messages. The emote sets Rust already holds answer first (7TV, BTTV
//! and FFZ carry their uploader), then the provider's per-emote API:
//!
//! - 7TV `GET /v3/emotes/{id}` (owner, original name)
//! - FFZ `GET /v1/emote/{id}` (owner, artist)
//! - Twitch GQL `emote(id)` (owner channel and artist; Helix has no per-id
//!   lookup and no artist field)
//!
//! BetterTTV's per-emote endpoint only answers requests that claim to come from
//! betterttv.com, so a BTTV emote outside every loaded set gets no credit.
//!
//! Clicking an emote asks for the detail: each creator as a chip with their
//! picture and where it goes (a Twitch account opens StreamNook's profile
//! view; 7TV, BetterTTV and FFZ open the creator's page there), plus the
//! emote's own page. Links are built here from validated ids.
//!
//! Answers are cached per (provider, id) in a bounded LRU, and concurrent asks
//! for the same emote share one request.

use std::num::NonZeroUsize;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use log::debug;
use lru::LruCache;
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT};
use serde::Serialize;
use tokio::sync::OnceCell;

use crate::services::emote_service::{Emote, EmoteSet};
use crate::services::legendary_emotes::LegendaryMark;
use sn_i18n::{FluentValue, Translator};

const CACHE_CAPACITY: usize = 512;
/// A miss (unknown emote, failed request) is asked again after this long.
const NEGATIVE_TTL: Duration = Duration::from_secs(10 * 60);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(6);
const BATCH_TIMEOUT: Duration = Duration::from_secs(10);
const WEB_CLIENT_ID: &str = env!("TWITCH_WEB_CLIENT_ID");

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum CreditProvider {
    Twitch,
    SevenTv,
    Bttv,
    Ffz,
}

impl CreditProvider {
    pub fn parse(s: &str) -> Option<Self> {
        match s.to_ascii_lowercase().as_str() {
            "twitch" => Some(Self::Twitch),
            "7tv" | "seventv" => Some(Self::SevenTv),
            "bttv" | "betterttv" => Some(Self::Bttv),
            "ffz" | "frankerfacez" => Some(Self::Ffz),
            _ => None,
        }
    }

    pub fn wire(self) -> &'static str {
        match self {
            Self::Twitch => "twitch",
            Self::SevenTv => "7tv",
            Self::Bttv => "bttv",
            Self::Ffz => "ffz",
        }
    }

    /// The provider's name as people know it, for the card's words.
    pub fn label(self) -> &'static str {
        match self {
            Self::Twitch => "Twitch",
            Self::SevenTv => "7TV",
            Self::Bttv => "BetterTTV",
            Self::Ffz => "FrankerFaceZ",
        }
    }

    /// Whether `id` has this provider's shape. Ids go into request URLs, so
    /// anything else is refused before a request is built.
    pub fn valid_id(self, id: &str) -> bool {
        let alnum = |c: char| c.is_ascii_alphanumeric();
        match self {
            // ULID (26) or a legacy 24-hex ObjectId.
            Self::SevenTv => (id.len() == 24 || id.len() == 26) && id.chars().all(alnum),
            Self::Bttv => id.len() == 24 && id.chars().all(|c| c.is_ascii_hexdigit()),
            Self::Ffz => !id.is_empty() && id.len() <= 12 && id.chars().all(|c| c.is_ascii_digit()),
            // `25`, `emotesv2_<32 hex>`.
            Self::Twitch => {
                let body = id.strip_prefix("emotesv2_").unwrap_or(id);
                !body.is_empty() && id.len() <= 64 && body.chars().all(|c| c.is_ascii_alphanumeric())
            }
        }
    }
}

/// What kind of emote a card names. Cached as a kind, never as words, so a
/// card is worded in the app's language when it is read (`apply_words`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CreditKind {
    Sub,
    Follower,
    Bits,
    ChannelPoints,
    HypeTrain,
    Prime,
    Turbo,
    Global,
    Reward,
    Legendary,
    Personal,
    Channel,
}

impl CreditKind {
    pub const ALL: [CreditKind; 12] = [
        CreditKind::Sub,
        CreditKind::Follower,
        CreditKind::Bits,
        CreditKind::ChannelPoints,
        CreditKind::HypeTrain,
        CreditKind::Prime,
        CreditKind::Turbo,
        CreditKind::Global,
        CreditKind::Reward,
        CreditKind::Legendary,
        CreditKind::Personal,
        CreditKind::Channel,
    ];

    /// The kind on its own ("Sub emote").
    pub fn label_key(self) -> &'static str {
        match self {
            CreditKind::Sub => "emote-kind-sub",
            CreditKind::Follower => "emote-kind-follower",
            CreditKind::Bits => "emote-kind-bits",
            CreditKind::ChannelPoints => "emote-kind-channel-points",
            CreditKind::HypeTrain => "emote-kind-hype-train",
            CreditKind::Prime => "emote-kind-prime",
            CreditKind::Turbo => "emote-kind-turbo",
            CreditKind::Global => "emote-kind-global",
            CreditKind::Reward => "emote-kind-reward",
            CreditKind::Legendary => "emote-kind-legendary",
            CreditKind::Personal => "emote-kind-personal",
            CreditKind::Channel => "emote-kind-channel",
        }
    }

    /// The kind with the provider's name, taking `$provider` ("Twitch sub emote").
    pub fn card_key(self) -> &'static str {
        match self {
            CreditKind::Sub => "emote-card-kind-sub",
            CreditKind::Follower => "emote-card-kind-follower",
            CreditKind::Bits => "emote-card-kind-bits",
            CreditKind::ChannelPoints => "emote-card-kind-channel-points",
            CreditKind::HypeTrain => "emote-card-kind-hype-train",
            CreditKind::Prime => "emote-card-kind-prime",
            CreditKind::Turbo => "emote-card-kind-turbo",
            CreditKind::Global => "emote-card-kind-global",
            CreditKind::Reward => "emote-card-kind-reward",
            CreditKind::Legendary => "emote-card-kind-legendary",
            CreditKind::Personal => "emote-card-kind-personal",
            CreditKind::Channel => "emote-card-kind-channel",
        }
    }
}

/// What the hover card shows under the emote's name, and (in detail mode) the
/// creator chips and links the emote card shows when the emote is clicked.
#[derive(Serialize, Debug, Clone, Default, PartialEq)]
pub struct EmoteCredit {
    pub provider: &'static str,
    /// The uploader (7TV, BTTV, FFZ) or the channel that owns it (Twitch).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub owner_name: Option<String>,
    /// The person who drew it, where the provider records one (Twitch, FFZ).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub artist_name: Option<String>,
    /// The emote's own name when the channel shows it under an alias.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub original_name: Option<String>,
    /// What kind of emote it is, worded into `kind_label` when the answer is read.
    #[serde(skip)]
    pub kind: Option<CreditKind>,
    /// The kind in the app's language: "Sub emote", "Legendary emote · Divine".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kind_label: Option<String>,
    /// The hover card's first line in the app's language: "Art by Seabii", "From xqc", "Twitch".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hover_line: Option<String>,
    /// The hover card's second line: "pokimane · Sub emote", "Alias of xqcTours · 7TV".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hover_detail: Option<String>,
    /// A Legendary Emote's rarity tier and family.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub legendary: Option<LegendaryMark>,
    /// The people to credit, artist first, each with where their chip goes.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub creators: Vec<Creator>,
    /// The emote's own page on its provider (none for Twitch).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page_url: Option<String>,
    /// Click card only: the line under the emote's name ("Alias of PogU · 7TV channel emote").
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    /// Click card only: the words on the emote page's button ("Open on 7TV").
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page_label: Option<String>,
    /// Click card only, when the provider answered and credits nobody: "7TV doesn't list who
    /// made this one." Never set on a lookup that failed.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub empty_line: Option<String>,
}

/// One person on the emote card.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Creator {
    /// `artist` (drew it), `uploader` (added it to the provider) or `channel`
    /// (a Twitch emote's channel).
    pub role: &'static str,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    pub link: CreatorLink,
    /// The small label over the chip: "Art by", "Made by", "From the channel".
    pub role_label: String,
    /// Where the chip goes, in words: "Twitch profile", "7TV profile".
    pub destination: String,
}

/// One person on the card. The words on their chip are put on by
/// `creator_words` when the card is read, in the app's language.
fn creator(role: &'static str, name: String, avatar_url: Option<String>, link: CreatorLink) -> Creator {
    Creator { role, name, avatar_url, link, role_label: String::new(), destination: String::new() }
}

/// Where a creator chip goes: a Twitch account opens StreamNook's own profile
/// view; everyone else their page on the emote's provider.
#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum CreatorLink {
    Twitch {
        login: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        id: Option<String>,
    },
    Web {
        url: String,
        site: &'static str,
    },
}

impl EmoteCredit {
    fn has_credit(&self) -> bool {
        self.owner_name.is_some() || self.artist_name.is_some()
    }
}

// ── link and avatar hygiene ───────────────────────────────────────────────
// Everything below lands in an <a> or <img> the page renders, so each piece
// is checked for its provider's shape and every link is built here, never
// passed through from a payload.

fn is_seventv_user_id(s: &str) -> bool {
    (s.len() == 26 || s.len() == 24) && s.chars().all(|c| c.is_ascii_alphanumeric())
}

fn is_bttv_user_id(s: &str) -> bool {
    s.len() == 24 && s.chars().all(|c| c.is_ascii_hexdigit())
}

fn is_ffz_name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 40 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn is_twitch_login(s: &str) -> bool {
    !s.is_empty() && s.len() <= 25 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn is_twitch_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 20 && s.chars().all(|c| c.is_ascii_digit())
}

/// An https image URL, or None. 7TV hands out protocol-relative ones.
fn avatar(url: Option<String>) -> Option<String> {
    let url = url?;
    let url = if url.starts_with("//") { format!("https:{url}") } else { url };
    (url.starts_with("https://") && url.len() <= 512 && !url.chars().any(|c| c.is_whitespace() || c == '"'))
        .then_some(url)
}

fn seventv_creator(id: Option<String>, name: String, avatar_url: Option<String>) -> Option<Creator> {
    let id = id.filter(|i| is_seventv_user_id(i))?;
    Some(creator(
        "uploader",
        name,
        avatar(avatar_url),
        CreatorLink::Web { url: format!("https://7tv.app/users/{id}"), site: "7TV" },
    ))
}

fn bttv_creator(id: Option<String>, name: String, avatar_url: Option<String>) -> Option<Creator> {
    let id = id.filter(|i| is_bttv_user_id(i))?;
    Some(creator(
        "uploader",
        name,
        avatar(avatar_url),
        CreatorLink::Web { url: format!("https://betterttv.com/users/{id}"), site: "BetterTTV" },
    ))
}

fn ffz_creator(role: &'static str, login: Option<String>, name: String) -> Option<Creator> {
    let login = login.filter(|l| is_ffz_name(l))?;
    Some(creator(
        role,
        name,
        None,
        CreatorLink::Web {
            url: format!("https://www.frankerfacez.com/{}/submissions", login.to_lowercase()),
            site: "FrankerFaceZ",
        },
    ))
}

fn twitch_creator(role: &'static str, person: &serde_json::Value) -> Option<Creator> {
    let login = non_empty(person.get("login")).filter(|l| is_twitch_login(l))?;
    Some(creator(
        role,
        non_empty(person.get("displayName")).unwrap_or_else(|| login.clone()),
        avatar(non_empty(person.get("profileImageURL"))),
        CreatorLink::Twitch {
            id: non_empty(person.get("id")).filter(|i| is_twitch_id(i)),
            login: login.to_lowercase(),
        },
    ))
}

/// The emote's page on its provider. Ids were validated by the caller.
fn page_url(provider: CreditProvider, id: &str) -> Option<String> {
    match provider {
        CreditProvider::SevenTv => Some(format!("https://7tv.app/emotes/{id}")),
        CreditProvider::Bttv => Some(format!("https://betterttv.com/emotes/{id}")),
        CreditProvider::Ffz => Some(format!("https://www.frankerfacez.com/emoticon/{id}")),
        CreditProvider::Twitch => None,
    }
}

// ── caches ────────────────────────────────────────────────────────────────

type Cell<T> = Arc<OnceCell<(Option<T>, Instant)>>;
type Memo<T> = Mutex<LruCache<String, Cell<T>>>;

fn credit_cache() -> &'static Memo<EmoteCredit> {
    static CACHE: OnceLock<Memo<EmoteCredit>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(LruCache::new(NonZeroUsize::new(CACHE_CAPACITY).unwrap())))
}

/// Creator avatars looked up on the side (a BetterTTV uploader's Twitch
/// picture, an FFZ user's), keyed `tw:{twitch id}` / `ffz:{name}`.
fn avatar_cache() -> &'static Memo<String> {
    static CACHE: OnceLock<Memo<String>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(LruCache::new(NonZeroUsize::new(CACHE_CAPACITY).unwrap())))
}

/// Forget every answer (the emote cache's "clear" action).
pub fn clear() {
    if let Ok(mut c) = credit_cache().lock() {
        c.clear();
    }
    if let Ok(mut c) = avatar_cache().lock() {
        c.clear();
    }
}

/// The cell for one key: the cached answer, or the one request in flight.
/// A stale miss is replaced so it is asked again.
fn cell_for<T>(memo: &Memo<T>, key: &str) -> Cell<T> {
    let mut c = memo.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(cell) = c.get(key) {
        let stale_miss = matches!(cell.get(), Some((None, at)) if at.elapsed() > NEGATIVE_TTL);
        if !stale_miss {
            return cell.clone();
        }
    }
    let cell: Cell<T> = Arc::new(OnceCell::new());
    c.put(key.to_string(), cell.clone());
    cell
}

async fn memo<T, F, Fut>(memo_ref: &'static Memo<T>, key: String, fetch: F) -> Option<T>
where
    T: Clone,
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Option<T>>,
{
    let cell = cell_for(memo_ref, &key);
    cell.get_or_init(|| async {
        let got = fetch().await;
        if got.is_none() {
            debug!("[EmoteCredit] nothing for {}", key);
        }
        (got, Instant::now())
    })
    .await
    .0
    .clone()
}

// ── resolve ───────────────────────────────────────────────────────────────

/// Credit for one emote. `shown_name` is the name chat or the menu shows (an
/// alias reveals itself against the provider's own name). `held` looks the id
/// up in the sets Rust already holds; it runs before any request. `detail`
/// is the click card: creators with avatars and links, and the emote's page.
pub async fn resolve(
    provider: CreditProvider,
    id: &str,
    shown_name: Option<&str>,
    held: Option<HeldEmote>,
    detail: bool,
) -> Option<EmoteCredit> {
    if !provider.valid_id(id) {
        return None;
    }
    // Whether the provider (or a set Rust holds) answered: only then may the card say nobody is
    // credited. A failed request answers nothing.
    let definite: bool;
    let mut credit = if provider == CreditProvider::Bttv {
        definite = held.is_some();
        // No public per-id endpoint: what the sets hold is all there is.
        let mut c = held.as_ref().map(|h| credit_from_held(provider, h)).unwrap_or(EmoteCredit {
            provider: provider.wire(),
            ..Default::default()
        });
        if detail {
            if let Some(h) = &held {
                let pic = match h.owner_twitch_id.as_deref() {
                    Some(tid) => twitch_avatar(tid).await,
                    None => None,
                };
                c.creators = h
                    .owner_name
                    .clone()
                    .and_then(|name| bttv_creator(h.owner_ref.clone(), name, pic))
                    .into_iter()
                    .collect();
            }
        }
        c
    } else {
        // A hover is answered from the sets when they know the uploader; the
        // click card always asks the provider, whose answer carries avatars.
        let from_sets = held
            .as_ref()
            .filter(|_| !detail && provider != CreditProvider::Twitch)
            .map(|h| credit_from_held(provider, h))
            .filter(EmoteCredit::has_credit);
        match from_sets {
            Some(c) => {
                definite = true;
                c
            }
            None => {
                let key = format!("{}:{}", provider.wire(), id);
                let fetched = memo(credit_cache(), key, || async move {
                    match provider {
                        CreditProvider::SevenTv => fetch_seventv(id).await,
                        CreditProvider::Ffz => fetch_ffz(id).await,
                        CreditProvider::Twitch => fetch_twitch(id).await,
                        CreditProvider::Bttv => None,
                    }
                })
                .await;
                definite = fetched.is_some();
                let mut c = fetched.unwrap_or(EmoteCredit { provider: provider.wire(), ..Default::default() });
                if detail && provider == CreditProvider::Ffz {
                    for person in &mut c.creators {
                        if let CreatorLink::Web { url, .. } = &person.link {
                            let name = url
                                .trim_start_matches("https://www.frankerfacez.com/")
                                .trim_end_matches("/submissions")
                                .to_string();
                            person.avatar_url = ffz_avatar(&name).await;
                        }
                    }
                }
                c
            }
        }
    };
    if !detail {
        // The hover card shows names only; links ride on the click card.
        credit.creators.clear();
    } else {
        credit.page_url = page_url(provider, id);
    }
    // The alias is a property of where the emote is shown, not of the emote.
    credit.original_name = match (&credit.original_name, shown_name) {
        (Some(own), Some(shown)) if own != shown => Some(own.clone()),
        (Some(_), None) => credit.original_name.clone(),
        _ => None,
    };
    if let Some(h) = held {
        if credit.kind.is_none() {
            credit.kind = h.kind;
        }
    }
    if credit.kind == Some(CreditKind::Legendary) {
        credit.owner_name = None;
        credit.artist_name = None;
        credit.creators.clear();
        if credit.legendary.is_none() {
            credit.legendary = crate::services::legendary_emotes::mark_for(Some(id), shown_name);
        }
    }
    apply_words(&mut credit, provider, definite, detail, &crate::services::i18n::translator());
    Some(credit)
}

/// The card's words in `tr`'s language, put on after the cached answer is read
/// so a language switch never serves old words: the kind on every card, and on
/// the click card (`detail`) the subtitle, the page button, the "nobody listed"
/// line and each creator chip's labels.
fn apply_words(credit: &mut EmoteCredit, provider: CreditProvider, definite: bool, detail: bool, tr: &Translator) {
    let label = credit.kind.map(|kind| kind_words(kind, credit.legendary.as_ref(), tr));
    credit.kind_label = label;
    hover_words(credit, provider, tr);
    if detail {
        card_words(credit, provider, definite, tr);
    }
}

fn dot_joined(parts: &[&str]) -> String {
    parts.iter().filter(|p| !p.is_empty()).copied().collect::<Vec<_>>().join(" · ")
}

/// The hover card's two lines: who made or owns it, then what it is and where it lives.
/// A Twitch emote's owner is the channel it belongs to and its artist, where Twitch
/// records one, is who drew it; elsewhere the owner is whoever added it.
fn hover_words(credit: &mut EmoteCredit, provider: CreditProvider, tr: &Translator) {
    let label = provider.label();
    let kind = credit.kind_label.clone().unwrap_or_default();
    let alias = credit
        .original_name
        .as_deref()
        .map(|n| tr.t_args("emote-hover-alias", &[("name", FluentValue::from(n))]))
        .unwrap_or_default();
    let owner = credit.owner_name.as_deref();
    let artist = credit.artist_name.as_deref();
    let (line, detail) = match (provider, artist, owner) {
        (CreditProvider::Twitch, Some(a), _) => (
            tr.t_args("emote-hover-art-by", &[("name", FluentValue::from(a))]),
            dot_joined(&[owner.unwrap_or(""), if kind.is_empty() { label } else { kind.as_str() }]),
        ),
        (CreditProvider::Twitch, None, Some(o)) => (
            tr.t_args("emote-hover-from", &[("name", FluentValue::from(o))]),
            dot_joined(&[label, &kind]),
        ),
        (CreditProvider::Twitch, None, None) => (label.to_string(), kind.clone()),
        (_, Some(a), _) => {
            let by = match owner {
                Some(o) if o != a => tr.t_args("emote-hover-added-by", &[("name", FluentValue::from(o))]),
                _ => String::new(),
            };
            let first = if alias.is_empty() { by.as_str() } else { alias.as_str() };
            (tr.t_args("emote-hover-art-by", &[("name", FluentValue::from(a))]), dot_joined(&[first, label]))
        }
        (_, None, Some(o)) => {
            let first = if alias.is_empty() { kind.as_str() } else { alias.as_str() };
            (tr.t_args("emote-hover-by", &[("name", FluentValue::from(o))]), dot_joined(&[first, label]))
        }
        (_, None, None) => (label.to_string(), dot_joined(&[&alias, &kind])),
    };
    credit.hover_line = Some(line);
    credit.hover_detail = Some(detail);
}

fn tier_word(mark: Option<&LegendaryMark>, tr: &Translator) -> Option<String> {
    mark.map(|m| tr.t(m.tier.word_key()))
}

/// The kind on its own: "Sub emote", "Legendary emote · Divine".
fn kind_words(kind: CreditKind, mark: Option<&LegendaryMark>, tr: &Translator) -> String {
    match (kind, tier_word(mark, tr)) {
        (CreditKind::Legendary, Some(tier)) => {
            tr.t_args("emote-kind-legendary-tier", &[("tier", FluentValue::from(tier))])
        }
        _ => tr.t(kind.label_key()),
    }
}

/// The kind after the provider's name: "Twitch sub emote", "Twitch Legendary emote · Divine".
fn kind_subtitle(kind: CreditKind, mark: Option<&LegendaryMark>, provider: &str, tr: &Translator) -> String {
    match (kind, tier_word(mark, tr)) {
        (CreditKind::Legendary, Some(tier)) => tr.t_args(
            "emote-card-kind-legendary-tier",
            &[("provider", FluentValue::from(provider)), ("tier", FluentValue::from(tier))],
        ),
        _ => tr.t_args(kind.card_key(), &[("provider", FluentValue::from(provider))]),
    }
}

/// The click card's words. "Nobody listed" only when the provider answered and
/// named nobody at all (a named owner whose link failed the checks still shows
/// on the hover line), and never for a Legendary Emote, which has no maker to name.
fn card_words(credit: &mut EmoteCredit, provider: CreditProvider, definite: bool, tr: &Translator) {
    let label = provider.label();
    let kind = match credit.kind {
        Some(k) => kind_subtitle(k, credit.legendary.as_ref(), label, tr),
        None => label.to_string(),
    };
    credit.subtitle = Some(match &credit.original_name {
        Some(own) => tr.t_args(
            "emote-card-alias-of",
            &[("name", FluentValue::from(own.as_str())), ("kind", FluentValue::from(kind))],
        ),
        None => kind,
    });
    credit.page_label =
        credit.page_url.as_ref().map(|_| tr.t_args("emote-card-open-on", &[("site", FluentValue::from(label))]));
    let legendary = credit.kind == Some(CreditKind::Legendary);
    credit.empty_line = (definite && !legendary && credit.creators.is_empty() && !credit.has_credit())
        .then(|| tr.t_args("emote-card-nobody-listed", &[("site", FluentValue::from(label))]));
    for person in &mut credit.creators {
        creator_words(person, tr);
    }
}

/// A creator chip's label ("Art by") and destination ("Twitch profile").
fn creator_words(person: &mut Creator, tr: &Translator) {
    person.role_label = tr.t(match person.role {
        "artist" => "emote-card-role-artist",
        "channel" => "emote-card-role-channel",
        _ => "emote-card-role-uploader",
    });
    let site = match &person.link {
        CreatorLink::Twitch { .. } => "Twitch",
        CreatorLink::Web { site, .. } => *site,
    };
    person.destination = tr.t_args("emote-card-profile", &[("site", FluentValue::from(site))]);
}

/// An emote found in a set Rust holds, with where it sat.
#[derive(Clone, Debug)]
pub struct HeldEmote {
    pub owner_name: Option<String>,
    pub original_name: Option<String>,
    pub kind: Option<CreditKind>,
    /// The creator's id on the provider (7TV / BTTV id, FFZ name).
    pub owner_ref: Option<String>,
    /// The creator's Twitch id, where the set knows it (BetterTTV).
    pub owner_twitch_id: Option<String>,
}

fn credit_from_held(provider: CreditProvider, h: &HeldEmote) -> EmoteCredit {
    let creators = h
        .owner_name
        .clone()
        .and_then(|name| match provider {
            CreditProvider::SevenTv => seventv_creator(h.owner_ref.clone(), name, None),
            CreditProvider::Bttv => bttv_creator(h.owner_ref.clone(), name, None),
            CreditProvider::Ffz => ffz_creator("uploader", h.owner_ref.clone(), name),
            CreditProvider::Twitch => None,
        })
        .into_iter()
        .collect();
    EmoteCredit {
        provider: provider.wire(),
        owner_name: h.owner_name.clone(),
        artist_name: None,
        original_name: h.original_name.clone(),
        kind: h.kind,
        creators,
        page_url: None,
        ..Default::default()
    }
}

/// Look `id` up in one emote set, by provider.
pub fn find_in_set(set: &EmoteSet, provider: CreditProvider, id: &str, seventv_global: bool) -> Option<HeldEmote> {
    let list: &[Emote] = match provider {
        CreditProvider::Twitch => &set.twitch,
        CreditProvider::SevenTv => &set.seven_tv,
        CreditProvider::Bttv => &set.bttv,
        CreditProvider::Ffz => &set.ffz,
    };
    list.iter().find(|e| e.id == id).map(|e| held_from(provider, e, seventv_global))
}

pub fn held_from(provider: CreditProvider, e: &Emote, seventv_global: bool) -> HeldEmote {
    let global = match provider {
        CreditProvider::SevenTv => seventv_global,
        CreditProvider::Twitch => matches!(e.emote_type.as_deref(), Some("globals" | "smilies")),
        _ => e.emote_type.as_deref() == Some(crate::services::emote_match::GLOBAL_EMOTE_TYPE),
    };
    let personal = e.emote_type.as_deref() == Some(crate::services::emote_match::PERSONAL_EMOTE_TYPE);
    let kind = if personal {
        Some(CreditKind::Personal)
    } else if provider == CreditProvider::Twitch && crate::services::legendary_emotes::lookup(&e.id).is_some() {
        Some(CreditKind::Legendary)
    } else if provider == CreditProvider::Twitch {
        twitch_kind(e.emote_type.as_deref().unwrap_or_default())
    } else if global {
        Some(CreditKind::Global)
    } else {
        Some(CreditKind::Channel)
    };
    HeldEmote {
        owner_name: e.owner_name.clone(),
        original_name: e.original_name.clone(),
        kind,
        owner_ref: e.owner_ref.clone(),
        owner_twitch_id: if provider == CreditProvider::Bttv { e.owner_id.clone() } else { None },
    }
}

/// Helix `emote_type` and GQL `type` name the same kinds in two spellings;
/// GQL's `COLLECTIONS` is a Legendary Emote.
fn twitch_kind(kind: &str) -> Option<CreditKind> {
    Some(match kind.to_ascii_lowercase().as_str() {
        "subscriptions" => CreditKind::Sub,
        "follower" => CreditKind::Follower,
        "bitstier" | "bits_badge_tiers" => CreditKind::Bits,
        "channelpoints" | "channel_points" => CreditKind::ChannelPoints,
        "hypetrain" | "hype_train" => CreditKind::HypeTrain,
        "prime" => CreditKind::Prime,
        "turbo" => CreditKind::Turbo,
        "globals" | "smilies" => CreditKind::Global,
        "limitedtime" | "limited_time" | "rewards" | "reward" => CreditKind::Reward,
        "collections" => CreditKind::Legendary,
        _ => return None,
    })
}

fn non_empty(v: Option<&serde_json::Value>) -> Option<String> {
    v.and_then(|v| v.as_str()).map(str::trim).filter(|s| !s.is_empty()).map(str::to_string)
}

async fn get_json(url: &str) -> Option<serde_json::Value> {
    let resp = crate::services::http::client()
        .get(url)
        .timeout(REQUEST_TIMEOUT)
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    resp.json().await.ok()
}

async fn fetch_seventv(id: &str) -> Option<EmoteCredit> {
    let json = get_json(&format!("https://7tv.io/v3/emotes/{id}")).await?;
    Some(parse_seventv(&json))
}

pub(crate) fn parse_seventv(json: &serde_json::Value) -> EmoteCredit {
    // A deleted uploader comes back as a null owner.
    let owner_name =
        non_empty(json.pointer("/owner/display_name")).or_else(|| non_empty(json.pointer("/owner/username")));
    let creators = owner_name
        .clone()
        .and_then(|name| {
            seventv_creator(non_empty(json.pointer("/owner/id")), name, non_empty(json.pointer("/owner/avatar_url")))
        })
        .into_iter()
        .collect();
    EmoteCredit {
        provider: "7tv",
        owner_name,
        artist_name: None,
        original_name: non_empty(json.get("name")),
        kind: None,
        creators,
        page_url: None,
        ..Default::default()
    }
}

async fn fetch_ffz(id: &str) -> Option<EmoteCredit> {
    let json = get_json(&format!("https://api.frankerfacez.com/v1/emote/{id}")).await?;
    Some(parse_ffz(&json))
}

pub(crate) fn parse_ffz(json: &serde_json::Value) -> EmoteCredit {
    let e = json.get("emote").unwrap_or(json);
    let person = |p: &str| {
        let login = non_empty(e.pointer(&format!("{p}/name")));
        let shown = non_empty(e.pointer(&format!("{p}/display_name"))).or_else(|| login.clone());
        (login, shown)
    };
    let (owner_login, owner_name) = person("/owner");
    let (artist_login, artist_name) = person("/artist");
    let mut creators = Vec::new();
    if let Some(name) = artist_name.clone() {
        creators.extend(ffz_creator("artist", artist_login.clone(), name));
    }
    if let Some(name) = owner_name.clone() {
        // The artist often uploaded it too: one chip is enough.
        if owner_login != artist_login || artist_login.is_none() {
            creators.extend(ffz_creator("uploader", owner_login, name));
        }
    }
    EmoteCredit {
        provider: "ffz",
        owner_name,
        artist_name,
        original_name: non_empty(e.get("name")),
        kind: None,
        creators,
        page_url: None,
        ..Default::default()
    }
}

/// An FFZ user's picture: `/v1/user/{name}` names their Twitch id, and FFZ's
/// avatar URL for it redirects to the Twitch image.
async fn ffz_avatar(name: &str) -> Option<String> {
    if !is_ffz_name(name) {
        return None;
    }
    let name = name.to_lowercase();
    memo(avatar_cache(), format!("ffz:{name}"), || async move {
        let json = get_json(&format!("https://api.frankerfacez.com/v1/user/{name}")).await?;
        let tid = json
            .pointer("/user/twitch_id")
            .and_then(|v| v.as_u64().map(|n| n.to_string()).or_else(|| v.as_str().map(str::to_string)))
            .filter(|t| is_twitch_id(t))?;
        Some(format!("https://cdn.frankerfacez.com/avatar/twitch/{tid}"))
    })
    .await
}

fn gql_headers() -> HeaderMap {
    let mut headers = HeaderMap::new();
    headers.insert("Client-ID", HeaderValue::from_static(WEB_CLIENT_ID));
    headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
    if let Ok(v) = HeaderValue::from_str(&crate::services::twitch_service::gql_device_id()) {
        headers.insert("X-Device-Id", v);
    }
    headers
}

async fn gql(operation: &str, query: &str, variables: serde_json::Value) -> Option<serde_json::Value> {
    let body = serde_json::json!({ "operationName": operation, "query": query, "variables": variables });
    let resp = crate::services::http::client()
        .post("https://gql.twitch.tv/gql")
        .headers(gql_headers())
        .timeout(REQUEST_TIMEOUT)
        .json(&body)
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    resp.json().await.ok()
}

/// One request asking Twitch about many emotes: a JSON array of the
/// `StreamNookEmoteCredit` operation, one per id (anonymous, web client id).
/// The answer per id in request order, or None when the request failed or
/// the answer is not an array of the request's length.
pub(crate) async fn twitch_emote_batch(ids: &[String]) -> Option<Vec<serde_json::Value>> {
    if ids.is_empty() || ids.len() > crate::services::twitch_limits::GQL_MAX_BATCHED_OPERATIONS {
        return None;
    }
    let body: Vec<serde_json::Value> = ids
        .iter()
        .map(|id| {
            serde_json::json!({
                "operationName": "StreamNookEmoteCredit",
                "query": TWITCH_EMOTE_QUERY,
                "variables": { "id": id },
            })
        })
        .collect();
    let resp = crate::services::http::client()
        .post("https://gql.twitch.tv/gql")
        .headers(gql_headers())
        .timeout(BATCH_TIMEOUT)
        .json(&body)
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    batch_answers(resp.json().await.ok()?, ids.len())
}

/// The elements of a batch answer, only when it is an array of `expected`
/// elements (Twitch answers an oversized batch with one error object).
pub(crate) fn batch_answers(answer: serde_json::Value, expected: usize) -> Option<Vec<serde_json::Value>> {
    match answer {
        serde_json::Value::Array(items) if items.len() == expected => Some(items),
        _ => None,
    }
}

const TWITCH_EMOTE_QUERY: &str = "query StreamNookEmoteCredit($id: ID!) { emote(id: $id) { id type \
     artist { id login displayName profileImageURL(width: 70) } \
     owner { id login displayName profileImageURL(width: 70) } } }";

async fn fetch_twitch(id: &str) -> Option<EmoteCredit> {
    // The id travels as a variable, never spliced into the query.
    let json = gql("StreamNookEmoteCredit", TWITCH_EMOTE_QUERY, serde_json::json!({ "id": id })).await?;
    parse_twitch(&json)
}

const TWITCH_AVATAR_QUERY: &str =
    "query StreamNookUserAvatar($id: ID!) { user(id: $id, lookupType: ALL) { profileImageURL(width: 70) } }";

/// A Twitch account's picture by id (a BetterTTV uploader's).
async fn twitch_avatar(twitch_id: &str) -> Option<String> {
    if !is_twitch_id(twitch_id) {
        return None;
    }
    let tid = twitch_id.to_string();
    memo(avatar_cache(), format!("tw:{tid}"), || async move {
        let json = gql("StreamNookUserAvatar", TWITCH_AVATAR_QUERY, serde_json::json!({ "id": tid })).await?;
        avatar(non_empty(json.pointer("/data/user/profileImageURL")))
    })
    .await
}

pub(crate) fn parse_twitch(json: &serde_json::Value) -> Option<EmoteCredit> {
    let e = json.pointer("/data/emote").filter(|v| !v.is_null())?;
    let kind = e.get("type").and_then(|v| v.as_str()).and_then(twitch_kind);
    if kind == Some(CreditKind::Legendary) {
        let id = non_empty(e.get("id"));
        let token = non_empty(e.get("token"));
        return Some(EmoteCredit {
            provider: "twitch",
            kind,
            legendary: crate::services::legendary_emotes::mark_for(id.as_deref(), token.as_deref()),
            ..Default::default()
        });
    }
    let name =|p: &str| non_empty(e.pointer(&format!("{p}/displayName"))).or_else(|| non_empty(e.pointer(&format!("{p}/login"))));
    let mut creators = Vec::new();
    if let Some(artist) = e.get("artist").filter(|v| !v.is_null()) {
        creators.extend(twitch_creator("artist", artist));
    }
    if let Some(owner) = e.get("owner").filter(|v| !v.is_null()) {
        creators.extend(twitch_creator("channel", owner));
    }
    Some(EmoteCredit {
        provider: "twitch",
        owner_name: name("/owner"),
        artist_name: name("/artist"),
        original_name: None,
        kind,
        creators,
        page_url: None,
        ..Default::default()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn ids_are_checked_per_provider() {
        assert!(CreditProvider::SevenTv.valid_id("01G3WEGZN0000ET2J0MQP5YJ0G"));
        assert!(CreditProvider::SevenTv.valid_id("60ae958e229664e8667aea38"));
        assert!(!CreditProvider::SevenTv.valid_id("../users/1"));
        assert!(CreditProvider::Bttv.valid_id("5f3eb452b2efd65d77e867ed"));
        assert!(!CreditProvider::Bttv.valid_id("5f3eb452b2efd65d77e867eZ"));
        assert!(CreditProvider::Ffz.valid_id("246878"));
        assert!(!CreditProvider::Ffz.valid_id("246878?x=1"));
        assert!(CreditProvider::Twitch.valid_id("25"));
        assert!(CreditProvider::Twitch.valid_id("emotesv2_07fb2f0da3534f058a9f02b31b4eaf8b"));
        assert!(!CreditProvider::Twitch.valid_id("emotesv2_"));
        assert!(!CreditProvider::Twitch.valid_id("1 OR 1"));
    }

    #[test]
    fn seventv_owner_and_null_owner() {
        let c = parse_seventv(&json!({ "name": "xqcTours", "owner": { "username": "a", "display_name": "Alpha" } }));
        assert_eq!(c.owner_name.as_deref(), Some("Alpha"));
        assert_eq!(c.original_name.as_deref(), Some("xqcTours"));
        let deleted = parse_seventv(&json!({ "name": "x", "owner": null }));
        assert_eq!(deleted.owner_name, None);
    }

    #[test]
    fn ffz_owner_and_artist() {
        let c = parse_ffz(&json!({ "emote": {
            "name": "WideHard",
            "owner": { "_id": 1, "name": "own", "display_name": "Own" },
            "artist": { "name": "drawer", "display_name": "" }
        }}));
        assert_eq!(c.owner_name.as_deref(), Some("Own"));
        assert_eq!(c.artist_name.as_deref(), Some("drawer"));
    }

    #[test]
    fn twitch_owner_artist_and_kind() {
        let c = parse_twitch(&json!({ "data": { "emote": {
            "id": "emotesv2_x", "type": "SUBSCRIPTIONS",
            "artist": { "login": "seabii", "displayName": "Seabii" },
            "owner": { "login": "pokimane", "displayName": "pokimane" }
        }}}))
        .unwrap();
        assert_eq!(c.owner_name.as_deref(), Some("pokimane"));
        assert_eq!(c.artist_name.as_deref(), Some("Seabii"));
        assert_eq!(c.kind, Some(CreditKind::Sub));
        let kappa = parse_twitch(&json!({ "data": { "emote": { "type": "GLOBALS", "owner": null, "artist": null } } })).unwrap();
        assert_eq!(kappa.kind, Some(CreditKind::Global));
        assert!(kappa.owner_name.is_none());
        assert!(parse_twitch(&json!({ "data": { "emote": null } })).is_none());
    }

    #[test]
    fn held_labels() {
        let mut e = Emote {
            id: "1".into(),
            name: "a".into(),
            url: String::new(),
            provider: crate::services::emote_service::EmoteProvider::BTTV,
            is_zero_width: None,
            local_url: None,
            emote_type: Some("global".into()),
            owner_id: None,
            owner_name: None,
            original_name: None,
            owner_ref: None,
            width: None,
            height: None,
            modifier_flags: None,
            ffz_sub_only: None,
            animated: None,
            is_unlisted: false,
        };
        assert_eq!(held_from(CreditProvider::Bttv, &e, false).kind, Some(CreditKind::Global));
        e.emote_type = None;
        e.owner_name = Some("forsen".into());
        let h = held_from(CreditProvider::Bttv, &e, false);
        assert_eq!(h.kind, Some(CreditKind::Channel));
        assert_eq!(h.owner_name.as_deref(), Some("forsen"));
    }

    #[test]
    fn seventv_creator_links_to_their_profile_with_a_fixed_avatar() {
        let c = parse_seventv(&json!({ "name": "GAMBA", "owner": {
            "id": "01FFFKKA2R0007P57XYW0BHEQV", "display_name": "victorleporc_",
            "avatar_url": "//cdn.7tv.app/user/x/profile-picture/y/4x.gif"
        }}));
        assert_eq!(c.creators.len(), 1);
        let p = &c.creators[0];
        assert_eq!(p.role, "uploader");
        assert_eq!(p.avatar_url.as_deref(), Some("https://cdn.7tv.app/user/x/profile-picture/y/4x.gif"));
        assert_eq!(p.link, CreatorLink::Web { url: "https://7tv.app/users/01FFFKKA2R0007P57XYW0BHEQV".into(), site: "7TV" });
        // An id that is not 7TV's shape gets no chip, never a crafted link.
        let bad = parse_seventv(&json!({ "owner": { "id": "../../evil", "display_name": "x" } }));
        assert!(bad.creators.is_empty());
        assert_eq!(bad.owner_name.as_deref(), Some("x"));
    }

    #[test]
    fn ffz_artist_and_uploader_chips_merge_when_the_same_person() {
        let both = parse_ffz(&json!({ "emote": {
            "owner": { "name": "own", "display_name": "Own" },
            "artist": { "name": "drawer", "display_name": "Drawer" }
        }}));
        let roles: Vec<_> = both.creators.iter().map(|c| c.role).collect();
        assert_eq!(roles, ["artist", "uploader"]);
        assert_eq!(both.creators[1].link, CreatorLink::Web {
            url: "https://www.frankerfacez.com/own/submissions".into(),
            site: "FrankerFaceZ",
        });
        let same = parse_ffz(&json!({ "emote": {
            "owner": { "name": "drawer", "display_name": "Drawer" },
            "artist": { "name": "drawer", "display_name": "Drawer" }
        }}));
        assert_eq!(same.creators.len(), 1);
        assert_eq!(same.creators[0].role, "artist");
    }

    #[test]
    fn twitch_creators_open_the_in_app_profile() {
        let c = parse_twitch(&json!({ "data": { "emote": {
            "type": "SUBSCRIPTIONS",
            "artist": { "id": "73755633", "login": "seabii", "displayName": "Seabii", "profileImageURL": "https://static-cdn.jtvnw.net/a.png" },
            "owner": { "id": "44445592", "login": "pokimane", "displayName": "pokimane", "profileImageURL": "http://insecure/b.png" }
        }}}))
        .unwrap();
        assert_eq!(c.creators.len(), 2);
        assert_eq!(c.creators[0].role, "artist");
        assert_eq!(c.creators[0].link, CreatorLink::Twitch { login: "seabii".into(), id: Some("73755633".into()) });
        assert_eq!(c.creators[0].avatar_url.as_deref(), Some("https://static-cdn.jtvnw.net/a.png"));
        assert_eq!(c.creators[1].role, "channel");
        // Only https pictures are drawn.
        assert_eq!(c.creators[1].avatar_url, None);
    }

    #[test]
    fn bttv_creator_comes_from_the_set() {
        let h = HeldEmote {
            owner_name: Some("NightDev".into()),
            original_name: None,
            kind: Some(CreditKind::Channel),
            owner_ref: Some("5561169bd6b9d206222a8c19".into()),
            owner_twitch_id: Some("29045896".into()),
        };
        let c = credit_from_held(CreditProvider::Bttv, &h);
        assert_eq!(c.creators[0].link, CreatorLink::Web {
            url: "https://betterttv.com/users/5561169bd6b9d206222a8c19".into(),
            site: "BetterTTV",
        });
        assert_eq!(page_url(CreditProvider::Bttv, "54fa92ee01e468494b85b553").as_deref(), Some("https://betterttv.com/emotes/54fa92ee01e468494b85b553"));
        assert_eq!(page_url(CreditProvider::Twitch, "25"), None);
    }

    fn wire() -> serde_json::Value {
        serde_json::from_str(include_str!("../../../src/services/emoteCardWire.json")).unwrap()
    }

    fn wire_held(w: &serde_json::Value) -> HeldEmote {
        let h = &w["bttv"]["held"];
        HeldEmote {
            owner_name: h["owner_name"].as_str().map(String::from),
            original_name: h["original_name"].as_str().map(String::from),
            kind: Some(CreditKind::Channel),
            owner_ref: h["owner_ref"].as_str().map(String::from),
            owner_twitch_id: h["owner_twitch_id"].as_str().map(String::from),
        }
    }

    #[tokio::test]
    async fn the_click_card_says_its_words_on_the_wire() {
        let w = wire();
        let id = w["args"]["id"].as_str().unwrap();
        let held = wire_held(&w);
        assert!(held.owner_twitch_id.is_none(), "the case never reaches the network");
        let c = resolve(CreditProvider::Bttv, id, Some("monkaS"), Some(held.clone()), true).await.unwrap();
        assert_eq!(serde_json::to_value(&c).unwrap(), w["bttv"]["wire"]);
        // Held with nobody named: the sets answered, so the card may say nobody is listed.
        let nobody = HeldEmote { owner_name: None, owner_ref: None, ..held.clone() };
        let c = resolve(CreditProvider::Bttv, id, Some("monkaS"), Some(nobody), true).await.unwrap();
        assert_eq!(serde_json::to_value(&c).unwrap(), w["bttvNobody"]["wire"]);
        // Nothing held and no endpoint: nothing answered, so no such line.
        let c = resolve(CreditProvider::Bttv, id, Some("monkaS"), None, true).await.unwrap();
        assert_eq!(c.subtitle.as_deref(), Some("BetterTTV"));
        assert_eq!(c.page_label.as_deref(), Some("Open on BetterTTV"));
        assert_eq!(c.empty_line, None);
        // A hover asks for no words.
        let c = resolve(CreditProvider::Bttv, id, Some("monkaS"), Some(held), false).await.unwrap();
        assert!(c.subtitle.is_none() && c.page_label.is_none() && c.empty_line.is_none());
    }

    #[tokio::test]
    async fn the_alias_is_said_for_where_the_emote_is_shown() {
        let w = wire();
        let id = w["args"]["id"].as_str().unwrap();
        let held = HeldEmote { original_name: Some("monkaS".into()), ..wire_held(&w) };
        let shown_as_alias = resolve(CreditProvider::Bttv, id, Some("monkaSHAKE"), Some(held.clone()), true).await.unwrap();
        assert_eq!(shown_as_alias.subtitle.as_deref(), Some("Alias of monkaS · BetterTTV channel emote"));
        let shown_as_itself = resolve(CreditProvider::Bttv, id, Some("monkaS"), Some(held), true).await.unwrap();
        assert_eq!(shown_as_itself.subtitle.as_deref(), Some("BetterTTV channel emote"));
    }

    #[test]
    fn twitch_card_words_match_the_wire() {
        let w = wire();
        let mut c = parse_twitch(&w["twitch"]["gql"]).unwrap();
        apply_words(&mut c, CreditProvider::Twitch, true, true, &en());
        assert_eq!(serde_json::to_value(&c).unwrap(), w["twitch"]["wire"]);
    }

    #[test]
    fn a_failed_lookup_never_says_nobody_is_listed() {
        let mut c = EmoteCredit { provider: "7tv", page_url: Some("https://7tv.app/emotes/x".into()), ..Default::default() };
        apply_words(&mut c, CreditProvider::SevenTv, false, true, &en());
        assert_eq!(c.subtitle.as_deref(), Some("7TV"));
        assert_eq!(c.page_label.as_deref(), Some("Open on 7TV"));
        assert_eq!(c.empty_line, None);
        apply_words(&mut c, CreditProvider::SevenTv, true, true, &en());
        assert_eq!(c.empty_line.as_deref(), Some("7TV doesn't list who made this one."));
    }

    #[test]
    fn a_named_owner_without_a_chip_is_never_called_nobody() {
        // The provider named someone, but no link passed the checks, so no chip was made.
        let mut c = EmoteCredit { provider: "7tv", owner_name: Some("Alpha".into()), ..Default::default() };
        apply_words(&mut c, CreditProvider::SevenTv, true, true, &en());
        assert!(c.creators.is_empty());
        assert_eq!(c.empty_line, None);
    }

    #[test]
    fn kind_words_keep_twitch_product_names() {
        let words = |kind: CreditKind| {
            let mut c = EmoteCredit { provider: "twitch", kind: Some(kind), ..Default::default() };
            apply_words(&mut c, CreditProvider::Twitch, false, true, &en());
            c.subtitle.unwrap()
        };
        assert_eq!(words(CreditKind::Sub), "Twitch sub emote");
        assert_eq!(words(CreditKind::Global), "Twitch global emote");
        assert_eq!(words(CreditKind::ChannelPoints), "Twitch Channel Points emote");
        assert_eq!(words(CreditKind::HypeTrain), "Twitch Hype Train emote");
        assert_eq!(words(CreditKind::Bits), "Twitch Bits emote");
        assert_eq!(words(CreditKind::Prime), "Twitch Prime emote");
        assert_eq!(words(CreditKind::Legendary), "Twitch Legendary emote");
    }

    #[test]
    fn creator_words_name_the_role_and_the_destination() {
        let worded = |mut person: Creator| {
            creator_words(&mut person, &en());
            (person.role_label, person.destination)
        };
        let artist = creator("artist", "Seabii".into(), None, CreatorLink::Twitch { login: "seabii".into(), id: None });
        assert_eq!(worded(artist), ("Art by".to_string(), "Twitch profile".to_string()));
        let channel = creator("channel", "pokimane".into(), None, CreatorLink::Twitch { login: "pokimane".into(), id: None });
        assert_eq!(worded(channel).0, "From the channel");
        let uploader = creator("uploader", "Alpha".into(), None, CreatorLink::Web { url: "https://7tv.app/users/x".into(), site: "7TV" });
        assert_eq!(worded(uploader), ("Made by".to_string(), "7TV profile".to_string()));
    }

    #[test]
    fn avatars_must_be_plain_https() {
        assert_eq!(avatar(Some("//cdn.7tv.app/a.avif".into())).as_deref(), Some("https://cdn.7tv.app/a.avif"));
        assert_eq!(avatar(Some("javascript:alert(1)".into())), None);
        assert_eq!(avatar(Some("https://x/a b.png".into())), None);
        assert_eq!(avatar(None), None);
    }

    fn en() -> Translator {
        Translator::new(sn_i18n::LocaleId::EnUs)
    }

    const POGCHAMP_DIVINE_GQL: &str = r#"{"data":{"emote":{"id":"emotesv2_3aa2f02d0443434e9b0d1f37158ffb07","token":"PogChampDivine","type":"COLLECTIONS","assetType":"ANIMATED","artist":null,"owner":{"login":"qa_tw_partner","displayName":"qa_TW_Partner"}}}}"#;

    #[test]
    fn a_legendary_emote_names_its_rarity_and_never_the_qa_account() {
        use crate::services::legendary_emotes::Tier;
        let json: serde_json::Value = serde_json::from_str(POGCHAMP_DIVINE_GQL).unwrap();
        let parsed = parse_twitch(&json).unwrap();
        assert!(parsed.creators.is_empty());
        assert_eq!(parsed.owner_name, None);
        assert_eq!(parsed.artist_name, None);
        assert_eq!(parsed.kind, Some(CreditKind::Legendary));
        assert_eq!(parsed.legendary, Some(LegendaryMark { tier: Tier::Divine, family: "PogChamp".into() }));

        let mut c = parsed.clone();
        apply_words(&mut c, CreditProvider::Twitch, true, true, &en());
        assert_eq!(c.empty_line, None);
        let wire: serde_json::Value =
            serde_json::from_str(include_str!("../../../src/services/legendaryWire.json")).unwrap();
        assert_eq!(serde_json::to_value(&c).unwrap(), wire["credit"]);

        let mut de = parsed.clone();
        apply_words(&mut de, CreditProvider::Twitch, true, true, &Translator::new(sn_i18n::LocaleId::De));
        assert_eq!(de.kind_label.as_deref(), Some("Legendäres Emote · Göttlich"));
        assert_eq!(de.subtitle.as_deref(), Some("Legendäres Twitch-Emote · Göttlich"));
        let mut ja = parsed;
        apply_words(&mut ja, CreditProvider::Twitch, true, true, &Translator::new(sn_i18n::LocaleId::Ja));
        assert_eq!(ja.kind_label.as_deref(), Some("レジェンダリーエモート · ディバイン"));
        assert_eq!(ja.subtitle.as_deref(), Some("Twitch のレジェンダリーエモート · ディバイン"));
    }

    #[test]
    fn the_hover_lines_are_in_the_app_language() {
        let de = Translator::new(sn_i18n::LocaleId::De);
        let mut twitch = EmoteCredit {
            provider: "twitch",
            owner_name: Some("pokimane".into()),
            artist_name: Some("Seabii".into()),
            kind: Some(CreditKind::Sub),
            ..Default::default()
        };
        apply_words(&mut twitch, CreditProvider::Twitch, true, false, &de);
        assert_eq!(twitch.hover_line.as_deref(), Some("Gezeichnet von Seabii"));
        assert_eq!(twitch.hover_detail, Some(format!("pokimane · {}", twitch.kind_label.clone().unwrap())));

        let mut channel = EmoteCredit { provider: "twitch", owner_name: Some("xqc".into()), kind: Some(CreditKind::Sub), ..Default::default() };
        apply_words(&mut channel, CreditProvider::Twitch, true, false, &de);
        assert_eq!(channel.hover_line.as_deref(), Some("Von xqc"));

        let mut alias = EmoteCredit {
            provider: "7tv",
            owner_name: Some("Alpha".into()),
            original_name: Some("xqcTours".into()),
            kind: Some(CreditKind::Channel),
            ..Default::default()
        };
        apply_words(&mut alias, CreditProvider::SevenTv, true, false, &de);
        assert_eq!(alias.hover_line.as_deref(), Some("von Alpha"));
        assert_eq!(alias.hover_detail.as_deref(), Some("Alias von xqcTours · 7TV"));

        let mut ffz = EmoteCredit { provider: "ffz", owner_name: Some("Own".into()), artist_name: Some("Drawer".into()), ..Default::default() };
        apply_words(&mut ffz, CreditProvider::Ffz, true, false, &en());
        assert_eq!(ffz.hover_line.as_deref(), Some("Art by Drawer"));
        assert_eq!(ffz.hover_detail.as_deref(), Some("Added by Own · FrankerFaceZ"));
    }

    #[test]
    fn a_held_legendary_emote_is_legendary_before_twitch_answers() {
        let e: Emote = serde_json::from_value(json!({
            "id": "emotesv2_95f5135618d04406a6314adf79735c64", "name": "PogChampUncommon", "url": "",
            "provider": "twitch", "emote_type": "none", "owner_id": ""
        }))
        .unwrap();
        assert_eq!(held_from(CreditProvider::Twitch, &e, false).kind, Some(CreditKind::Legendary));
    }

    #[test]
    fn a_batch_answer_counts_only_as_an_array_of_the_request_length() {
        assert_eq!(batch_answers(json!([{}, {}]), 2).map(|a| a.len()), Some(2));
        assert_eq!(batch_answers(json!([{}]), 2), None);
        assert_eq!(batch_answers(json!({ "errors": [{ "message": "too many operations" }] }), 1), None);
    }
}
