//! Twitch Legendary Emotes: which Twitch emote ids are legendary, at which
//! rarity tier, and of which family (`PogChampDivine` is the Divine tier of
//! the PogChamp family).
//!
//! Helix lists a legendary emote with no type and no owner, so a tier word at
//! the end of a name never decides alone. The registry learns an id from:
//! - the compiled seed: Twitch's ten families, four tiers each, read from its
//!   web bundle,
//! - `legendary_emotes.json` in the cache folder: ids confirmed before,
//! - a confirmation asked after the viewer's Twitch emote list is fetched:
//!   one batched `StreamNookEmoteCredit` request
//!   (`emote_credit::twitch_emote_batch`) for the unknown untyped names that
//!   end in a tier word, where Twitch's `COLLECTIONS` type marks a legendary
//!   emote,
//! - chat share notices (`emotelevelingchestshare`), whose tags name each
//!   pulled emote's id, token and tier.
//!
//! Every change saves the merged map (one writer, at most once every two
//! seconds) and emits `legendary-emotes-updated` to every window.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock, RwLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::services::emote_credit::CreditProvider;
use crate::services::emote_service::{Emote, EmoteProvider};

/// Emitted to every window when the registry gains or changes an entry.
pub const LEGENDARY_EMOTES_UPDATED_EVENT: &str = "legendary-emotes-updated";

/// The msg-id of a chat notice sharing what a chatter pulled from an Emote Chest.
pub const SHARE_MSG_ID: &str = "emotelevelingchestshare";

const STORE_FILE: &str = "legendary_emotes.json";
const STORE_VERSION: u32 = 1;
const SAVE_DELAY: Duration = Duration::from_secs(2);
const SHARE_DELAY: Duration = Duration::from_secs(2);
const CONFIRM_BATCH: usize = 30;
const _: () = assert!(CONFIRM_BATCH <= crate::services::twitch_limits::GQL_MAX_BATCHED_OPERATIONS);
const CONFIRM_MAX_PER_FETCH: usize = 4 * CONFIRM_BATCH;
const MAX_PULLS: usize = 10;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Tier {
    Uncommon,
    Rare,
    Epic,
    Divine,
}

impl Tier {
    pub const ALL: [Tier; 4] = [Tier::Uncommon, Tier::Rare, Tier::Epic, Tier::Divine];

    /// The English word Twitch ends a legendary emote's token with.
    pub fn suffix(self) -> &'static str {
        match self {
            Tier::Uncommon => "Uncommon",
            Tier::Rare => "Rare",
            Tier::Epic => "Epic",
            Tier::Divine => "Divine",
        }
    }

    /// The Fluent key of the tier's word.
    pub fn word_key(self) -> &'static str {
        match self {
            Tier::Uncommon => "legendary-tier-uncommon",
            Tier::Rare => "legendary-tier-rare",
            Tier::Epic => "legendary-tier-epic",
            Tier::Divine => "legendary-tier-divine",
        }
    }

    /// The family and tier a token's ending names (`PogChampDivine` gives
    /// `("PogChamp", Divine)`), when something is left before the tier word.
    pub fn from_suffix(token: &str) -> Option<(&str, Tier)> {
        Tier::ALL.into_iter().find_map(|tier| {
            let base = token.strip_suffix(tier.suffix())?;
            (!base.is_empty()).then_some((base, tier))
        })
    }

    /// A rarity as Twitch sends it: the chat notice's digit (`2` Uncommon to
    /// `5` Divine), the word (`EPIC`, any case) or `CHEST_TIER_2` to `CHEST_TIER_5`.
    pub fn from_tag(raw: &str) -> Option<Tier> {
        let from_digit = |digit: &str| match digit {
            "2" => Some(Tier::Uncommon),
            "3" => Some(Tier::Rare),
            "4" => Some(Tier::Epic),
            "5" => Some(Tier::Divine),
            _ => None,
        };
        let raw = raw.trim();
        if let Some(tier) = from_digit(raw) {
            return Some(tier);
        }
        let upper = raw.to_ascii_uppercase();
        match upper.as_str() {
            "UNCOMMON" => Some(Tier::Uncommon),
            "RARE" => Some(Tier::Rare),
            "EPIC" => Some(Tier::Epic),
            "DIVINE" => Some(Tier::Divine),
            other => other.strip_prefix("CHEST_TIER_").and_then(from_digit),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct LegendaryMark {
    pub tier: Tier,
    pub family: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct LegendaryPull {
    pub id: String,
    pub token: String,
    pub tier: Tier,
}

/// Twitch's ten families, each with its four ids in tier order (Uncommon,
/// Rare, Epic, Divine), from its web bundle (read 2026-12-16).
const SEED: [(&str, [&str; 4]); 10] = [
    (
        "ClapHands",
        [
            "emotesv2_c4832af449b04d17a3bc2bcd972e0520",
            "emotesv2_42a4b5d8570b45619b68d1caf5b97d70",
            "emotesv2_137908a37c524811ae46288e7224b905",
            "emotesv2_b55c315424a540b48615403a24bcc022",
        ],
    ),
    (
        "CoolCat",
        [
            "emotesv2_0b77380c437e49618c56d01f4f9a8e77",
            "emotesv2_d07e2bc9117940c09e322652d7e7e0a7",
            "emotesv2_9429256d351d43fb8e462a603de73c0d",
            "emotesv2_b1a1ae0c049e48e6905ba64fd8f0eec6",
        ],
    ),
    (
        "WhoaFace",
        [
            "emotesv2_593b3a5bd2d44d7d99ae2b514f3b2ad2",
            "emotesv2_7d9b976f733e41fab643a746f48b5b90",
            "emotesv2_4168886a1cf64c2a841c7616d500747f",
            "emotesv2_e4379717a7c144d4be68d72d9a862bd5",
        ],
    ),
    (
        "HeyGuys",
        [
            "emotesv2_bb6d5e6d44c64e83bd237afe0b496daf",
            "emotesv2_42c738e41ae04340af3ed453399b5d05",
            "emotesv2_1ccc0a5863844fe18ed446e25edc257d",
            "emotesv2_928cb5cb1ded48a18f6cc30d023a4938",
        ],
    ),
    (
        "HmmFace",
        [
            "emotesv2_41dbae9f593b49e48367290bdc03c85d",
            "emotesv2_79edfd43d1b8468fb8c7a960976a48ea",
            "emotesv2_502daa845b04460ba88b95c04dfbec08",
            "emotesv2_4ac62741aa2b479fb3003a83b9c49860",
        ],
    ),
    (
        "Kappa",
        [
            "emotesv2_ed8d8abb13fe43bfb4bb40530d795b8e",
            "emotesv2_14253cd3d3e74d7ea4025c366c1c1df7",
            "emotesv2_b2f558ef3e3148d9b6c5ef0a12e71b7c",
            "emotesv2_b4a08d6c12a74388a213d454eacd3626",
        ],
    ),
    (
        "LUL",
        [
            "emotesv2_88330fc1631548629a01c60ee0446963",
            "emotesv2_fafc35a31a234c49afa9f366cbc2832b",
            "emotesv2_ee8bbd6cde674bb7add3a7cd1366419b",
            "emotesv2_32664d3b16e543d8a2c8fe2cb7011503",
        ],
    ),
    (
        "NotLikeThis",
        [
            "emotesv2_367d7252e4e4442da50980c00a3500bf",
            "emotesv2_2896363d5cdf4109879a0dfdb44efa03",
            "emotesv2_5eb28ae5cf364387b644f6f865abcf51",
            "emotesv2_44dbb00804704ba0858655733dfbcfac",
        ],
    ),
    (
        "PogChamp",
        [
            "emotesv2_95f5135618d04406a6314adf79735c64",
            "emotesv2_437a8a9988544919a751401c7cc4cc49",
            "emotesv2_51289163f1d1484b92c0ea2dd68a8d3b",
            "emotesv2_3aa2f02d0443434e9b0d1f37158ffb07",
        ],
    ),
    (
        "YappingDuck",
        [
            "emotesv2_0fc868cc13614c5c98457056938d1562",
            "emotesv2_714f26c3392d4b2da953b86fd72fcfe2",
            "emotesv2_cdb98556a8674833bd88b46e2f2f6168",
            "emotesv2_99cb848624e542b39b5a5d06c8c53d60",
        ],
    ),
];

fn seed() -> &'static HashMap<String, LegendaryMark> {
    static SEEDED: OnceLock<HashMap<String, LegendaryMark>> = OnceLock::new();
    SEEDED.get_or_init(|| {
        SEED.iter()
            .flat_map(|(family, ids)| {
                ids.iter()
                    .zip(Tier::ALL)
                    .map(move |(id, tier)| (id.to_string(), LegendaryMark { tier, family: family.to_string() }))
            })
            .collect()
    })
}

fn with_seed(mut marks: HashMap<String, LegendaryMark>) -> HashMap<String, LegendaryMark> {
    marks.extend(seed().iter().map(|(id, mark)| (id.clone(), mark.clone())));
    marks
}

fn registry() -> &'static RwLock<HashMap<String, LegendaryMark>> {
    static REGISTRY: OnceLock<RwLock<HashMap<String, LegendaryMark>>> = OnceLock::new();
    REGISTRY.get_or_init(|| {
        let stored = store_file()
            .and_then(|path| std::fs::read(path).ok())
            .map(|bytes| decode(&bytes))
            .unwrap_or_default();
        RwLock::new(with_seed(stored))
    })
}

/// The tier and family of a Twitch emote id, when the registry knows it.
pub fn lookup(id: &str) -> Option<LegendaryMark> {
    registry().read().unwrap_or_else(|e| e.into_inner()).get(id).cloned()
}

/// The registry's mark for `id`, else the one `token`'s ending names. Only for
/// an emote Twitch already called legendary (`COLLECTIONS`).
pub fn mark_for(id: Option<&str>, token: Option<&str>) -> Option<LegendaryMark> {
    id.and_then(lookup).or_else(|| {
        let (family, tier) = Tier::from_suffix(token?)?;
        Some(LegendaryMark { tier, family: family.to_string() })
    })
}

/// Adds or updates one entry. True when the registry changed.
pub fn learn(id: &str, mark: LegendaryMark) -> bool {
    learn_many(vec![(id.to_string(), mark)])
}

/// Adds or updates entries, then saves and tells every window once when
/// anything changed. Seed ids, ids that are not Twitch's shape and marks with
/// no family are left alone. True when the registry changed.
pub fn learn_many(marks: Vec<(String, LegendaryMark)>) -> bool {
    let changed = {
        let mut map = registry().write().unwrap_or_else(|e| e.into_inner());
        let mut changed = false;
        for (id, mark) in marks {
            if seed().contains_key(&id) || !CreditProvider::Twitch.valid_id(&id) || mark.family.is_empty() {
                continue;
            }
            if map.get(&id) != Some(&mark) {
                map.insert(id, mark);
                changed = true;
            }
        }
        changed
    };
    if changed {
        schedule_save();
        emit_updated();
    }
    changed
}

fn emit_updated() {
    use tauri::Emitter;
    if let Some(app) = crate::services::providers::app_handle() {
        let _ = app.emit(LEGENDARY_EMOTES_UPDATED_EVENT, ());
    }
}

#[derive(Serialize)]
struct StoredRef<'a> {
    version: u32,
    marks: &'a HashMap<String, LegendaryMark>,
}

#[derive(Deserialize)]
struct Stored {
    #[serde(default)]
    marks: HashMap<String, LegendaryMark>,
}

fn store_file() -> Option<PathBuf> {
    if cfg!(test) {
        return None;
    }
    crate::services::cache_service::get_cache_dir().ok().map(|dir| dir.join(STORE_FILE))
}

pub(crate) fn encode(marks: &HashMap<String, LegendaryMark>) -> Vec<u8> {
    serde_json::to_vec(&StoredRef { version: STORE_VERSION, marks }).unwrap_or_default()
}

/// The entries a saved file holds; a file that does not parse holds none.
pub(crate) fn decode(bytes: &[u8]) -> HashMap<String, LegendaryMark> {
    let Ok(stored) = serde_json::from_slice::<Stored>(bytes) else {
        return HashMap::new();
    };
    stored
        .marks
        .into_iter()
        .filter(|(id, mark)| CreditProvider::Twitch.valid_id(id) && !mark.family.is_empty())
        .collect()
}

static SAVE_PENDING: AtomicBool = AtomicBool::new(false);

fn schedule_save() {
    if store_file().is_none() || SAVE_PENDING.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async {
        tokio::time::sleep(SAVE_DELAY).await;
        SAVE_PENDING.store(false, Ordering::Release);
        let _ = tauri::async_runtime::spawn_blocking(save_now).await;
    });
}

fn save_now() {
    static WRITE_LOCK: Mutex<()> = Mutex::new(());
    let _writer = WRITE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let Some(path) = store_file() else {
        return;
    };
    let bytes = encode(&registry().read().unwrap_or_else(|e| e.into_inner()));
    if let Err(e) = write_atomic(&path, &bytes) {
        log::debug!("[legendary_emotes] could not save: {e}");
    }
}

fn write_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut tmp_name = path.file_name().unwrap_or_default().to_os_string();
    tmp_name.push(".tmp");
    let tmp = path.with_file_name(tmp_name);
    std::fs::write(&tmp, bytes)?;
    if std::fs::rename(&tmp, path).is_err() {
        let res = std::fs::write(path, bytes);
        let _ = std::fs::remove_file(&tmp);
        res?;
    }
    Ok(())
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Candidate {
    pub id: String,
    pub token: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Verdict {
    Legendary(LegendaryMark),
    NotLegendary,
    Unknown,
}

/// Ids asked about in this run. A clean answer that is not `COLLECTIONS` keeps
/// its id here, so it is never asked again this run; an unanswered one leaves.
fn asked() -> &'static Mutex<HashSet<String>> {
    static ASKED: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
    ASKED.get_or_init(|| Mutex::new(HashSet::new()))
}

/// The Twitch emotes worth asking about: no type (missing, empty or `none`),
/// no owner, a name ending in a tier word, a Twitch-shaped id the registry
/// does not know, not asked this run. Each one picked is marked asked.
pub(crate) fn pick_candidates(emotes: &[Emote], asked: &mut HashSet<String>) -> Vec<Candidate> {
    let mut out = Vec::new();
    for e in emotes {
        if out.len() == CONFIRM_MAX_PER_FETCH {
            break;
        }
        let untyped = matches!(e.emote_type.as_deref(), None | Some("" | "none"));
        let ownerless = e.owner_id.as_deref().map_or(true, str::is_empty);
        if e.provider != EmoteProvider::Twitch
            || !untyped
            || !ownerless
            || Tier::from_suffix(&e.name).is_none()
            || !CreditProvider::Twitch.valid_id(&e.id)
            || lookup(&e.id).is_some()
            || !asked.insert(e.id.clone())
        {
            continue;
        }
        out.push(Candidate { id: e.id.clone(), token: e.name.clone() });
    }
    out
}

/// After the viewer's Twitch emote list is fetched: asks Twitch about the
/// names that may be legendary, in the background.
pub fn confirm_after_fetch(emotes: &[Emote]) {
    let picked = {
        let mut asked = asked().lock().unwrap_or_else(|e| e.into_inner());
        pick_candidates(emotes, &mut asked)
    };
    if picked.is_empty() {
        return;
    }
    tauri::async_runtime::spawn(confirm(picked));
}

async fn confirm(picked: Vec<Candidate>) {
    for chunk in picked.chunks(CONFIRM_BATCH) {
        let ids: Vec<String> = chunk.iter().map(|c| c.id.clone()).collect();
        let answers = crate::services::emote_credit::twitch_emote_batch(&ids).await;
        apply_verdicts(&verdicts(chunk, answers.as_deref()));
    }
}

/// What one element of the batch answer says about its candidate.
pub(crate) fn verdict(token: &str, element: &serde_json::Value) -> Verdict {
    let errors = element.get("errors").and_then(|e| e.as_array()).is_some_and(|a| !a.is_empty());
    let kind = element.pointer("/data/emote/type").and_then(|v| v.as_str());
    match (errors, kind) {
        (false, Some("COLLECTIONS")) => match Tier::from_suffix(token) {
            Some((family, tier)) => Verdict::Legendary(LegendaryMark { tier, family: family.to_string() }),
            None => Verdict::Unknown,
        },
        (false, Some(_)) => Verdict::NotLegendary,
        _ => Verdict::Unknown,
    }
}

/// Each candidate with its verdict, from the answer in request order. No
/// answer (a failed request) leaves every candidate unknown.
pub(crate) fn verdicts(chunk: &[Candidate], answers: Option<&[serde_json::Value]>) -> Vec<(Candidate, Verdict)> {
    chunk
        .iter()
        .enumerate()
        .map(|(i, candidate)| {
            let found = answers
                .and_then(|all| all.get(i))
                .map_or(Verdict::Unknown, |element| verdict(&candidate.token, element));
            (candidate.clone(), found)
        })
        .collect()
}

fn apply_verdicts(results: &[(Candidate, Verdict)]) {
    let unknown: Vec<&str> = results
        .iter()
        .filter(|(_, v)| *v == Verdict::Unknown)
        .map(|(c, _)| c.id.as_str())
        .collect();
    if !unknown.is_empty() {
        let mut asked = asked().lock().unwrap_or_else(|e| e.into_inner());
        for id in unknown {
            asked.remove(id);
        }
    }
    let learned: Vec<(String, LegendaryMark)> = results
        .iter()
        .filter_map(|(c, v)| match v {
            Verdict::Legendary(mark) => Some((c.id.clone(), mark.clone())),
            _ => None,
        })
        .collect();
    if !learned.is_empty() {
        learn_many(learned);
    }
}

/// The emotes a share notice names, read from `msg-param-emote-id-N`,
/// `-token-N` and `-rarity-N` from N = 0 up to the first missing id (at most
/// `MAX_PULLS`), rarest first. A rarity Twitch sends in a form not known here
/// falls back to the registry, then to the token's ending; a pull with no
/// tier at all is left out. None when nothing is named.
pub fn pulls_from_tags(tags: &HashMap<String, String>) -> Option<Vec<LegendaryPull>> {
    let mut pulls = Vec::new();
    for n in 0..MAX_PULLS {
        let Some(id) = tags.get(&format!("msg-param-emote-id-{n}")).filter(|id| !id.is_empty()) else {
            break;
        };
        if !CreditProvider::Twitch.valid_id(id) {
            continue;
        }
        let known = lookup(id);
        let tag_token = tags.get(&format!("msg-param-emote-token-{n}")).filter(|t| !t.is_empty());
        let tier = tags
            .get(&format!("msg-param-emote-rarity-{n}"))
            .and_then(|raw| Tier::from_tag(raw))
            .or_else(|| known.as_ref().map(|mark| mark.tier))
            .or_else(|| tag_token.and_then(|t| Tier::from_suffix(t)).map(|(_, tier)| tier));
        let Some(tier) = tier else {
            continue;
        };
        let token = match (tag_token, &known) {
            (Some(t), _) => t.clone(),
            (None, Some(mark)) => format!("{}{}", mark.family, mark.tier.suffix()),
            (None, None) => continue,
        };
        pulls.push(LegendaryPull { id: id.clone(), token, tier });
    }
    pulls.sort_by(|a, b| b.tier.cmp(&a.tier));
    (!pulls.is_empty()).then_some(pulls)
}

/// The mark a pull teaches: its tier, and its token without the tier word.
fn mark_of_pull(pull: &LegendaryPull) -> Option<LegendaryMark> {
    let family = pull
        .token
        .strip_suffix(pull.tier.suffix())
        .filter(|base| !base.is_empty())
        .or_else(|| Tier::from_suffix(&pull.token).map(|(base, _)| base))?;
    Some(LegendaryMark { tier: pull.tier, family: family.to_string() })
}

static PENDING_SHARES: Mutex<Vec<(String, LegendaryMark)>> = Mutex::new(Vec::new());
static SHARE_FLUSH_PENDING: AtomicBool = AtomicBool::new(false);

/// Learns from a share notice's pulls without slowing the chat parse: only
/// what the registry does not already say is queued, and the queue is learned
/// in the background two seconds after its first entry.
pub fn note_shared_pulls(pulls: &[LegendaryPull]) {
    let fresh: Vec<(String, LegendaryMark)> = pulls
        .iter()
        .filter_map(|pull| {
            let mark = mark_of_pull(pull)?;
            if lookup(&pull.id).as_ref() == Some(&mark) {
                return None;
            }
            Some((pull.id.clone(), mark))
        })
        .collect();
    if fresh.is_empty() {
        return;
    }
    PENDING_SHARES.lock().unwrap_or_else(|e| e.into_inner()).extend(fresh);
    if SHARE_FLUSH_PENDING.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async {
        tokio::time::sleep(SHARE_DELAY).await;
        SHARE_FLUSH_PENDING.store(false, Ordering::Release);
        let batch = std::mem::take(&mut *PENDING_SHARES.lock().unwrap_or_else(|e| e.into_inner()));
        learn_many(batch);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn mark(tier: Tier, family: &str) -> LegendaryMark {
        LegendaryMark { tier, family: family.into() }
    }

    fn candidate(id: &str, token: &str) -> Candidate {
        Candidate { id: id.into(), token: token.into() }
    }

    fn pull(id: &str, token: &str, tier: Tier) -> LegendaryPull {
        LegendaryPull { id: id.into(), token: token.into(), tier }
    }

    fn helix(id: &str, name: &str, kind: Option<&str>, owner: Option<&str>) -> Emote {
        serde_json::from_value(json!({
            "id": id, "name": name, "url": "", "provider": "twitch", "emote_type": kind, "owner_id": owner
        }))
        .expect("emote")
    }

    fn tags(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    #[test]
    fn tiers_read_every_form_twitch_sends() {
        assert_eq!(Tier::from_tag("2"), Some(Tier::Uncommon));
        assert_eq!(Tier::from_tag("3"), Some(Tier::Rare));
        assert_eq!(Tier::from_tag("4"), Some(Tier::Epic));
        assert_eq!(Tier::from_tag("5"), Some(Tier::Divine));
        assert_eq!(Tier::from_tag("epic"), Some(Tier::Epic));
        assert_eq!(Tier::from_tag("DIVINE"), Some(Tier::Divine));
        assert_eq!(Tier::from_tag("CHEST_TIER_3"), Some(Tier::Rare));
        assert_eq!(Tier::from_tag("chest_tier_2"), Some(Tier::Uncommon));
        assert_eq!(Tier::from_tag("1"), None);
        assert_eq!(Tier::from_tag("CHEST_TIER_6"), None);
        assert_eq!(Tier::from_tag(""), None);
        assert_eq!(serde_json::to_value(Tier::Divine).unwrap(), json!("divine"));
        assert!(Tier::Divine > Tier::Epic && Tier::Epic > Tier::Rare && Tier::Rare > Tier::Uncommon);
    }

    #[test]
    fn a_tier_word_names_a_family_only_when_something_is_left() {
        assert_eq!(Tier::from_suffix("PogChampDivine"), Some(("PogChamp", Tier::Divine)));
        assert_eq!(Tier::from_suffix("LULEpic"), Some(("LUL", Tier::Epic)));
        assert_eq!(Tier::from_suffix("WhoaFaceUncommon"), Some(("WhoaFace", Tier::Uncommon)));
        assert_eq!(Tier::from_suffix("Rare"), None);
        assert_eq!(Tier::from_suffix("RareCandy"), None);
        assert_eq!(Tier::from_suffix("Kappa"), None);
    }

    #[test]
    fn the_seed_holds_ten_families_in_tier_order() {
        assert_eq!(seed().len(), 40);
        for tier in Tier::ALL {
            assert_eq!(seed().values().filter(|m| m.tier == tier).count(), 10, "{tier:?}");
        }
        assert_eq!(lookup("emotesv2_95f5135618d04406a6314adf79735c64"), Some(mark(Tier::Uncommon, "PogChamp")));
        assert_eq!(lookup("emotesv2_3aa2f02d0443434e9b0d1f37158ffb07"), Some(mark(Tier::Divine, "PogChamp")));
        assert_eq!(lookup("emotesv2_b1a1ae0c049e48e6905ba64fd8f0eec6"), Some(mark(Tier::Divine, "CoolCat")));
        assert_eq!(lookup("emotesv2_ee8bbd6cde674bb7add3a7cd1366419b"), Some(mark(Tier::Epic, "LUL")));
        assert_eq!(lookup("25"), None);
    }

    #[test]
    fn a_confirmed_mark_survives_a_reload_and_the_seed_always_wins() {
        let foo = "emotesv2_3e9e0000000000000000000000000001";
        let pog = "emotesv2_95f5135618d04406a6314adf79735c64";
        let mut marks = HashMap::new();
        marks.insert(foo.to_string(), mark(Tier::Epic, "Foo"));
        marks.insert(pog.to_string(), mark(Tier::Divine, "Wrong"));
        marks.insert("../evil".to_string(), mark(Tier::Rare, "Evil"));
        let reloaded = with_seed(decode(&encode(&marks)));
        assert_eq!(reloaded.get(foo), Some(&mark(Tier::Epic, "Foo")));
        assert_eq!(reloaded.get(pog), Some(&mark(Tier::Uncommon, "PogChamp")));
        assert!(!reloaded.contains_key("../evil"));
        assert_eq!(reloaded.len(), 41);
        assert!(decode(b"not json").is_empty());
    }

    #[test]
    fn only_unknown_untyped_ownerless_names_with_a_tier_word_are_asked_once() {
        let mut seventv = helix("emotesv2_2e9e0000000000000000000000000006", "SevenEpic", Some("none"), Some(""));
        seventv.provider = EmoteProvider::SevenTV;
        let emotes = vec![
            helix("emotesv2_2e9e0000000000000000000000000001", "FooEpic", Some("none"), Some("")),
            helix("emotesv2_2e9e0000000000000000000000000002", "RareCandy", Some("none"), Some("")),
            helix("emotesv2_2e9e0000000000000000000000000003", "BarRare", Some("none"), Some("42")),
            helix("emotesv2_2e9e0000000000000000000000000004", "BazDivine", Some("subscriptions"), Some("")),
            helix("emotesv2_95f5135618d04406a6314adf79735c64", "PogChampUncommon", Some("none"), Some("")),
            helix("emotesv2_2e9e0000000000000000000000000005", "QuxUncommon", None, None),
            helix("../evil", "EvilEpic", Some("none"), Some("")),
            seventv,
        ];
        let mut asked = HashSet::new();
        assert_eq!(
            pick_candidates(&emotes, &mut asked),
            vec![
                candidate("emotesv2_2e9e0000000000000000000000000001", "FooEpic"),
                candidate("emotesv2_2e9e0000000000000000000000000005", "QuxUncommon"),
            ]
        );
        assert!(pick_candidates(&emotes, &mut asked).is_empty(), "never asked twice in one run");
    }

    #[test]
    fn each_answer_in_the_batch_decides_only_its_own_emote() {
        let chunk = [
            candidate("a1", "FooEpic"),
            candidate("a2", "BarRare"),
            candidate("a3", "BazDivine"),
            candidate("a4", "QuxUncommon"),
        ];
        let answers = [
            json!({ "data": { "emote": { "type": "COLLECTIONS" } } }),
            json!({ "data": { "emote": { "type": "GLOBALS" } } }),
            json!({ "data": { "emote": null } }),
            json!({ "errors": [{ "message": "service timeout" }], "data": { "emote": { "type": "COLLECTIONS" } } }),
        ];
        let got: Vec<Verdict> = verdicts(&chunk, Some(&answers[..])).into_iter().map(|(_, v)| v).collect();
        assert_eq!(
            got,
            vec![
                Verdict::Legendary(mark(Tier::Epic, "Foo")),
                Verdict::NotLegendary,
                Verdict::Unknown,
                Verdict::Unknown,
            ]
        );
        let failed: Vec<Verdict> = verdicts(&chunk, None).into_iter().map(|(_, v)| v).collect();
        assert_eq!(failed, vec![Verdict::Unknown; 4]);
    }

    #[test]
    fn answers_teach_what_twitch_confirmed_and_ask_again_what_it_left_unanswered() {
        let foo = candidate("emotesv2_1e9e0000000000000000000000000001", "FooEpic");
        let bar = candidate("emotesv2_1e9e0000000000000000000000000002", "BarRare");
        let baz = candidate("emotesv2_1e9e0000000000000000000000000003", "BazDivine");
        {
            let mut asked = asked().lock().unwrap_or_else(|e| e.into_inner());
            for c in [&foo, &bar, &baz] {
                asked.insert(c.id.clone());
            }
        }
        let answers = [
            json!({ "data": { "emote": { "type": "COLLECTIONS" } } }),
            json!({ "data": { "emote": { "type": "GLOBALS" } } }),
            json!({ "data": { "emote": null } }),
        ];
        apply_verdicts(&verdicts(&[foo.clone(), bar.clone(), baz.clone()], Some(&answers[..])));
        assert_eq!(lookup(&foo.id), Some(mark(Tier::Epic, "Foo")));
        assert_eq!(lookup(&bar.id), None);
        assert_eq!(lookup(&baz.id), None);
        let asked = asked().lock().unwrap_or_else(|e| e.into_inner());
        assert!(asked.contains(&bar.id), "a clean answer of another kind is remembered for the run");
        assert!(!asked.contains(&baz.id), "an unanswered emote is asked again at the next fetch");
    }

    #[test]
    fn a_share_notice_reads_every_rarity_form_and_falls_back_to_what_is_known() {
        let t = tags(&[
            ("msg-param-emote-id-0", "emotesv2_4e9e0000000000000000000000000001"),
            ("msg-param-emote-token-0", "FooUncommon"),
            ("msg-param-emote-rarity-0", "UNCOMMON"),
            ("msg-param-emote-id-1", "emotesv2_4e9e0000000000000000000000000002"),
            ("msg-param-emote-token-1", "BarRare"),
            ("msg-param-emote-rarity-1", "CHEST_TIER_3"),
            ("msg-param-emote-id-2", "emotesv2_3aa2f02d0443434e9b0d1f37158ffb07"),
            ("msg-param-emote-rarity-2", "9"),
            ("msg-param-emote-id-3", "emotesv2_4e9e0000000000000000000000000003"),
            ("msg-param-emote-token-3", "BazEpic"),
            ("msg-param-emote-rarity-3", "LEGENDARY"),
            ("msg-param-emote-id-4", "emotesv2_4e9e0000000000000000000000000004"),
            ("msg-param-emote-token-4", "Qux"),
            ("msg-param-emote-id-6", "emotesv2_4e9e0000000000000000000000000006"),
            ("msg-param-emote-token-6", "NeverReadDivine"),
            ("msg-param-emote-rarity-6", "5"),
        ]);
        assert_eq!(
            pulls_from_tags(&t),
            Some(vec![
                pull("emotesv2_3aa2f02d0443434e9b0d1f37158ffb07", "PogChampDivine", Tier::Divine),
                pull("emotesv2_4e9e0000000000000000000000000003", "BazEpic", Tier::Epic),
                pull("emotesv2_4e9e0000000000000000000000000002", "BarRare", Tier::Rare),
                pull("emotesv2_4e9e0000000000000000000000000001", "FooUncommon", Tier::Uncommon),
            ])
        );
        assert_eq!(pulls_from_tags(&tags(&[("msg-param-emote-token-0", "FooEpic")])), None);
    }

    #[test]
    fn a_pull_teaches_its_token_without_the_tier_word() {
        assert_eq!(mark_of_pull(&pull("x", "LULEpic", Tier::Epic)), Some(mark(Tier::Epic, "LUL")));
        assert_eq!(mark_of_pull(&pull("x", "Epic", Tier::Epic)), None);
        assert_eq!(mark_of_pull(&pull("x", "Kappa", Tier::Rare)), None);
    }

    #[test]
    fn every_key_the_rust_code_reads_is_in_all_six_catalogs() {
        const KEYS: &[&str] = &[
            "chat-legendary-share",
            "emote-picker-section-legendary",
            "emote-picker-section-global",
            "emote-picker-section-bits",
            "emote-picker-section-follower",
            "emote-picker-section-channel-points",
            "emote-picker-section-channel",
            "emote-picker-section-personal",
            "emote-picker-section-standard",
            "emote-picker-section-wide",
            "emote-picker-section-ultra-wide",
            "emote-picker-section-most-used",
            "emote-picker-section-recent",
            "emote-kind-legendary-tier",
            "emote-card-kind-legendary-tier",
            "emote-card-alias-of",
            "emote-card-open-on",
            "emote-card-profile",
            "emote-card-nobody-listed",
            "emote-card-role-artist",
            "emote-card-role-uploader",
            "emote-card-role-channel",
            "emote-hover-art-by",
            "emote-hover-from",
            "emote-hover-added-by",
            "emote-hover-by",
            "emote-hover-alias",
            "chat-event-category-subscription",
            "chat-event-category-gift",
            "chat-event-category-raid",
            "chat-event-category-cheer",
            "chat-event-category-milestone",
            "chat-event-category-redemption",
            "chat-event-category-follow",
            "chat-event-category-announcement",
            "chat-event-category-legendary",
            "chat-event-category-twitch-cheer",
            "chat-event-category-youtube-cheer",
            "chat-event-category-tiktok-cheer",
        ];
        let mut keys: Vec<&str> = KEYS.to_vec();
        keys.extend(Tier::ALL.iter().map(|t| t.word_key()));
        keys.extend(
            crate::services::emote_credit::CreditKind::ALL
                .iter()
                .flat_map(|k| [k.label_key(), k.card_key()]),
        );
        for locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(*locale);
            let source = locale.ftl_source().replace("\r\n", "\n");
            for key in &keys {
                assert!(tr.try_t(key).is_some(), "{key} does not resolve in {}", locale.code());
                let line = format!("{key} =");
                assert!(source.lines().any(|l| l.starts_with(&line)), "{key} is missing from {}.ftl", locale.code());
            }
        }
    }
}
