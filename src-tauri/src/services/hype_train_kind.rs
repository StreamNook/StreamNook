//! What kind of hype train a channel is running, and how every StreamNook
//! surface draws it. Twitch runs several kinds now (`hypeTrainType`: REGULAR,
//! GOLDEN_KAPPA, TREASURE, MYTHIC, COMMUNITY, PINATA) and themes some regular
//! ones: during the GTA VI event a regular train on a channel streaming GTA VI
//! (or a shared train with any participant there) is a Heist Train. Twitch
//! gates that theme behind an experiment flag nobody outside can read, so it is
//! gated here on the event's window instead.
//!
//! The words and the palette are decided here once; the desktop, Android and
//! iPhone bars and the stream-card badges draw what this says and pick no
//! colors of their own. A regular train sends no palette: the apps keep their
//! own theme-colored rainbow for it.

use crate::services::i18n::{t, t_args};
use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;

/// Where Twitch keeps its hype train marks (read from twitch.tv's banner
/// code, 2026-11-21; each one checked to answer).
const TWITCH_ASSETS: &str = "https://static-cdn.jtvnw.net/twilight-static-assets";

/// Twitch's category id for Grand Theft Auto VI.
pub const GTA_VI_GAME_ID: &str = "1867279146";

/// The Heist Train theme ends with the GTA VI event (Nov 18 to 30, 2026):
/// 2026-12-01 00:00 UTC.
pub const HEIST_THEME_UNTIL_MS: i64 = 1_796_083_200_000;

/// A treasure train's sub-gift discount: `discount_percent` off gift subs once
/// the train reaches `unlock_level`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Treasure {
    pub discount_percent: i32,
    pub unlock_level: i32,
}

/// How a type of train is told apart at a glance. The card stays the app's own glass; the type
/// lives in the progress and the label:
/// - `fill`: the track's gradient, one tile that flows like the regular
///   rainbow (first and last stop the same, so the flow loops), also the
///   fill's glow and sparks, and the card's faint tint;
/// - `accent`: the type words in the label ("Heist Train"), the timer ring, the
///   level-up words; clients darken it on light themes;
/// - `badge`: the stream card's chip, one color.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Palette {
    pub fill: Vec<String>,
    pub accent: String,
    pub badge: String,
}

/// The kind of train and everything the bars and badges say about it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TrainLook {
    /// `regular`, `golden_kappa`, `treasure`, `mythic`, `community`, `pinata` or `promo`.
    pub kind: String,
    /// `heist` for a regular train in the GTA VI theme.
    pub theme: Option<String>,
    pub shared: bool,
    pub all_time_high: bool,
    pub treasure: Option<Treasure>,
    /// "Hype Train", "Heist Train", "Shared Heist Train", ...
    pub name: String,
    /// The badge's word: "Heist", "Golden", ... empty for a plain train (the
    /// badge says "LVL").
    pub short_name: String,
    /// What the bar says as the train starts, when its kind has words of its own.
    pub kickoff: Option<String>,
    /// The treasure discount in words, Twitch's numbers: "-35% gifts from L5"
    /// (what is read out, and the desktop's tooltip).
    pub treasure_words: Option<String>,
    /// The type words before "· Level n" in the bar: "Heist Train", "Golden
    /// Kappa", "Treasure Train", "Shared Heist Train", "Shared Hype Train";
    /// empty for a plain train (the bar says just "Level n").
    pub bar_name: String,
    /// The same words shortened, for a tight row: "Heist", "Golden Kappa",
    /// "Shared Heist".
    pub bar_name_short: String,
    /// The bar's treasure chip, short: "-35% at L5".
    pub treasure_short: Option<String>,
    /// None: the app's own look (a regular train).
    pub palette: Option<Palette>,
    /// Twitch's own mark for the kind (the heist glitch logo, the gold coin,
    /// the Golden Kappa, ...), drawn before the bar's name. Loaded from
    /// Twitch's CDN, never bundled. None for a plain train.
    pub icon: Option<String>,
    /// Twitch's trophy for an all-time-high train.
    pub trophy_icon: Option<String>,
    /// The channel's own hype train color, when it set one (kept for later; a
    /// regular train still draws the app's rainbow).
    pub channel_color: Option<String>,
}

impl Default for TrainLook {
    fn default() -> Self {
        train_look(&Facts::default())
    }
}

/// What Twitch says about one train.
#[derive(Debug, Clone, Default)]
pub struct Facts<'a> {
    /// `hypeTrainType`, as Twitch spells it.
    pub train_type: Option<&'a str>,
    pub golden_kappa: bool,
    pub treasure: bool,
    pub promo: bool,
    pub shared: bool,
    pub all_time_high: bool,
    /// `treasureTrainDetails`: discount percent and the level it unlocks at.
    pub treasure_details: Option<(i32, i32)>,
    /// The channel's category and every shared participant's.
    pub games: Vec<&'a str>,
    pub channel_color: Option<&'a str>,
    pub now_ms: i64,
}

fn kind_of(f: &Facts) -> &'static str {
    match f.train_type.map(str::to_ascii_uppercase).as_deref() {
        Some("PROMO") | Some("PROMO_TRAIN") | Some("BONUS_ROUND") => "promo",
        Some("REGULAR") if f.promo => "promo",
        Some("REGULAR") => "regular",
        Some("GOLDEN_KAPPA") => "golden_kappa",
        Some("TREASURE") => "treasure",
        Some("MYTHIC") => "mythic",
        Some("COMMUNITY") => "community",
        Some("PINATA") => "pinata",
        // No type (an older answer): the flags still say promo, golden or treasure.
        None if f.promo => "promo",
        None if f.golden_kappa => "golden_kappa",
        None if f.treasure => "treasure",
        // A promo train with an unrecognized type string still shows as promo.
        _ if f.promo => "promo",
        // A kind Twitch adds later draws as a regular train until it has a look.
        _ => "regular",
    }
}

fn palette(fill: &[&str], accent: &str, badge: &str) -> Option<Palette> {
    Some(Palette {
        fill: fill.iter().map(|c| c.to_string()).collect(),
        accent: accent.to_string(),
        badge: badge.to_string(),
    })
}

#[derive(Clone, Copy)]
enum TrainVariant {
    Regular,
    Heist,
    GoldenKappa,
    Treasure,
    Mythic,
    Community,
    Pinata,
    Promo,
}

#[derive(Clone, Copy)]
struct TrainKey {
    variant: TrainVariant,
    shared: bool,
}

impl TrainKey {
    fn name_key(self) -> &'static str {
        self.variant.name_key(self.shared)
    }
}
impl TrainVariant {
    #[cfg(test)]
    const ALL: [TrainVariant; 8] = [
        TrainVariant::Regular,
        TrainVariant::Heist,
        TrainVariant::GoldenKappa,
        TrainVariant::Treasure,
        TrainVariant::Mythic,
        TrainVariant::Community,
        TrainVariant::Pinata,
        TrainVariant::Promo,
    ];

    fn name_key(self, shared: bool) -> &'static str {
        match (self, shared) {
            (TrainVariant::Regular, false) => "rs-hype-train-name-regular",
            (TrainVariant::Heist, false) => "rs-hype-train-name-heist",
            (TrainVariant::GoldenKappa, false) => "rs-hype-train-name-golden-kappa",
            (TrainVariant::Treasure, false) => "rs-hype-train-name-treasure",
            (TrainVariant::Mythic, false) => "rs-hype-train-name-mythic",
            (TrainVariant::Community, false) => "rs-hype-train-name-community",
            (TrainVariant::Pinata, false) => "rs-hype-train-name-pinata",
            (TrainVariant::Promo, false) => "rs-hype-train-name-promo",
            (TrainVariant::Regular, true) => "rs-hype-train-name-shared-regular",
            (TrainVariant::Heist, true) => "rs-hype-train-name-shared-heist",
            (TrainVariant::GoldenKappa, true) => "rs-hype-train-name-shared-golden-kappa",
            (TrainVariant::Treasure, true) => "rs-hype-train-name-shared-treasure",
            (TrainVariant::Mythic, true) => "rs-hype-train-name-shared-mythic",
            (TrainVariant::Community, true) => "rs-hype-train-name-shared-community",
            (TrainVariant::Pinata, true) => "rs-hype-train-name-shared-pinata",
            (TrainVariant::Promo, true) => "rs-hype-train-name-shared-promo",
        }
    }

    fn short_key(self) -> Option<&'static str> {
        match self {
            TrainVariant::Regular => None,
            TrainVariant::Heist => Some("rs-hype-train-short-heist"),
            TrainVariant::GoldenKappa => Some("rs-hype-train-short-golden"),
            TrainVariant::Treasure => Some("rs-hype-train-short-treasure"),
            TrainVariant::Mythic => Some("rs-hype-train-short-mythic"),
            TrainVariant::Community => Some("rs-hype-train-short-community"),
            TrainVariant::Pinata => Some("rs-hype-train-short-pinata"),
            TrainVariant::Promo => Some("rs-hype-train-short-promo"),
        }
    }

    fn bar_name_key(self, shared: bool) -> Option<&'static str> {
        match (self, shared) {
            (TrainVariant::Regular, false) => None,
            (TrainVariant::GoldenKappa, false) => Some("rs-hype-train-bar-golden-kappa"),
            (TrainVariant::GoldenKappa, true) => Some("rs-hype-train-bar-shared-golden-kappa"),
            _ => Some(self.name_key(shared)),
        }
    }

    fn bar_short_key(self, shared: bool) -> Option<&'static str> {
        match (self, shared) {
            (TrainVariant::Regular, false) => None,
            (TrainVariant::Regular, true) => Some("rs-hype-train-bar-short-shared-regular"),
            (TrainVariant::GoldenKappa, false) => Some("rs-hype-train-bar-golden-kappa"),
            (TrainVariant::GoldenKappa, true) => Some("rs-hype-train-bar-shared-golden-kappa"),
            (other, false) => other.short_key(),
            (TrainVariant::Heist, true) => Some("rs-hype-train-bar-short-shared-heist"),
            (TrainVariant::Treasure, true) => Some("rs-hype-train-bar-short-shared-treasure"),
            (TrainVariant::Mythic, true) => Some("rs-hype-train-bar-short-shared-mythic"),
            (TrainVariant::Community, true) => Some("rs-hype-train-bar-short-shared-community"),
            (TrainVariant::Pinata, true) => Some("rs-hype-train-bar-short-shared-pinata"),
            (TrainVariant::Promo, true) => Some("rs-hype-train-bar-short-shared-promo"),
        }
    }
}

/// The look for one train.
pub fn train_look(f: &Facts) -> TrainLook {
    let kind = kind_of(f);
    let heist = kind == "regular" && f.now_ms < HEIST_THEME_UNTIL_MS && f.games.iter().any(|g| *g == GTA_VI_GAME_ID);
    // Each type's colors, after Twitch's own banners: heist's GTA blue, pink
    // and orange; golden's gold; treasure's cyan to purple; mythic's bronze
    // to gold; community's blue; pinata's party colors (ours).
    let (variant, colors) = match (kind, heist) {
        (_, true) => (
            TrainVariant::Heist,
            palette(&["#445ed6", "#fc52ae", "#ed815f", "#fc52ae", "#445ed6"], "#fc52ae", "#fc52ae"),
        ),
        ("golden_kappa", _) => (
            TrainVariant::GoldenKappa,
            palette(&["#b8860b", "#ffd700", "#fff1b8", "#ffd700", "#b8860b"], "#f0b400", "#ffc83d"),
        ),
        ("treasure", _) => (
            TrainVariant::Treasure,
            palette(&["#22c7e6", "#7c3aed", "#22c7e6"], "#22b8dd", "#3fd0ff"),
        ),
        ("mythic", _) => (
            TrainVariant::Mythic,
            palette(&["#8c5a2b", "#d9a94a", "#ffd760", "#d9a94a", "#8c5a2b"], "#d9a94a", "#ffd760"),
        ),
        ("community", _) => (
            TrainVariant::Community,
            palette(&["#1f69ff", "#9ec3ff", "#1f69ff"], "#4d8dff", "#6aa5ff"),
        ),
        ("pinata", _) => (
            TrainVariant::Pinata,
            palette(&["#d9407a", "#f08a24", "#2fb3c4", "#f08a24", "#d9407a"], "#f08a24", "#f08a24"),
        ),
        ("promo", _) => (
            TrainVariant::Promo,
            palette(&["#7c3aed", "#38bdf8", "#ec4899", "#38bdf8", "#7c3aed"], "#c084fc", "#a855f7"),
        ),
        _ => (TrainVariant::Regular, None),
    };
    let train = TrainKey { variant, shared: f.shared };
    let name = t(train.name_key());
    let short_name = variant.short_key().map(t).unwrap_or_default();
    let treasure = (kind == "treasure")
        .then_some(f.treasure_details)
        .flatten()
        .filter(|(pct, _)| *pct > 0)
        .map(|(discount_percent, unlock_level)| Treasure { discount_percent, unlock_level: unlock_level.max(1) });
    let treasure_words = treasure.as_ref().map(|tr| {
        t_args(
            "rs-hype-train-treasure-words",
            &[
                ("percent", FluentValue::from(i64::from(tr.discount_percent))),
                ("level", FluentValue::from(i64::from(tr.unlock_level))),
            ],
        )
    });
    let treasure_short = treasure.as_ref().map(|tr| {
        t_args(
            "rs-hype-train-treasure-short",
            &[
                ("percent", FluentValue::from(i64::from(tr.discount_percent))),
                ("level", FluentValue::from(i64::from(tr.unlock_level))),
            ],
        )
    });
    // The bar's type words: the kind's name ("Golden Kappa" without "Train",
    // which reads as one already), "Shared" before it; shortened to the
    // kind's word for a tight row ("Golden Kappa" keeps both, "Golden" alone
    // reads as a color).
    let bar_name = variant.bar_name_key(f.shared).map(t).unwrap_or_default();
    let bar_name_short = variant.bar_short_key(f.shared).map(t).unwrap_or_default();
    // Twitch's own mark per type; a plain train keeps the app's train glyph.
    let icon = match (kind, heist) {
        (_, true) => Some(format!("{TWITCH_ASSETS}/heist-train-glitch.png")),
        ("golden_kappa", _) => Some("https://static-cdn.jtvnw.net/emoticons/v2/80393/default/dark/3.0".to_string()),
        ("treasure", _) => Some(format!("{TWITCH_ASSETS}/Hype_Train_Banner_Icon_Gold_Coin.png")),
        ("mythic", _) => Some(format!("{TWITCH_ASSETS}/mythic_train_icon.png")),
        ("community", _) => Some(format!("{TWITCH_ASSETS}/1a923a797768495fad684853aafd3bf281a60b7c.png")),
        _ if f.shared => Some(format!("{TWITCH_ASSETS}/avatar-shared-hype-train-icon.svg")),
        _ => None,
    };
    TrainLook {
        kind: kind.to_string(),
        theme: heist.then(|| "heist".to_string()),
        shared: f.shared,
        all_time_high: f.all_time_high,
        treasure,
        name,
        short_name,
        kickoff: heist.then(|| t("rs-hype-train-heist-kickoff")),
        treasure_words,
        bar_name,
        bar_name_short,
        treasure_short,
        palette: colors,
        icon,
        trophy_icon: f.all_time_high.then(|| format!("{TWITCH_ASSETS}/hype-train-trophy.png")),
        channel_color: f
            .channel_color
            .map(str::trim)
            .filter(|c| !c.is_empty())
            .map(|c| if c.starts_with('#') { c.to_string() } else { format!("#{c}") }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DURING: i64 = 1_795_000_000_000; // 2026-11-19, inside the GTA VI event

    fn facts(train_type: Option<&'static str>) -> Facts<'static> {
        Facts { train_type, now_ms: DURING, ..Facts::default() }
    }

    #[test]
    fn every_kind_twitch_names_maps_to_its_own() {
        for (twitch, kind, name) in [
            ("REGULAR", "regular", "Hype Train"),
            ("GOLDEN_KAPPA", "golden_kappa", "Golden Kappa Train"),
            ("TREASURE", "treasure", "Treasure Train"),
            ("MYTHIC", "mythic", "Mythic Train"),
            ("COMMUNITY", "community", "Community Train"),
            ("PINATA", "pinata", "Piñata Train"),
            ("PROMO", "promo", "Bonus Round"),
            ("PROMO_TRAIN", "promo", "Bonus Round"),
            ("BONUS_ROUND", "promo", "Bonus Round"),
        ] {
            let look = train_look(&facts(Some(twitch)));
            assert_eq!(look.kind, kind, "{twitch}");
            assert_eq!(look.name, name, "{twitch}");
            assert_eq!(look.palette.is_none(), kind == "regular", "{twitch}");
        }
    }

    #[test]
    fn an_unknown_type_stays_regular_and_a_missing_one_reads_the_flags() {
        let look = train_look(&facts(Some("ROCKET")));
        assert_eq!((look.kind.as_str(), look.palette.is_none()), ("regular", true));
        assert_eq!(train_look(&Facts { golden_kappa: true, ..facts(None) }).kind, "golden_kappa");
        assert_eq!(train_look(&Facts { treasure: true, ..facts(None) }).kind, "treasure");
        assert_eq!(train_look(&Facts { promo: true, ..facts(None) }).kind, "promo");
        assert_eq!(train_look(&Facts { promo: true, ..facts(Some("REGULAR")) }).kind, "promo");
        assert_eq!(train_look(&facts(None)).kind, "regular");
        // The type wins over a stale flag.
        assert_eq!(train_look(&Facts { golden_kappa: true, ..facts(Some("MYTHIC")) }).kind, "mythic");
    }

    #[test]
    fn heist_is_a_regular_train_on_gta_vi_inside_the_event() {
        let on_gta = Facts { games: vec![GTA_VI_GAME_ID], ..facts(Some("REGULAR")) };
        let look = train_look(&on_gta);
        assert_eq!(look.theme.as_deref(), Some("heist"));
        assert_eq!(look.kind, "regular");
        assert_eq!(look.name, "Heist Train");
        assert_eq!(look.short_name, "Heist");
        assert_eq!(look.kickoff.as_deref(), Some("The Heist Is On!"));
        assert!(look.icon.as_deref().is_some_and(|u| u.ends_with("/heist-train-glitch.png")));
        assert!(train_look(&facts(Some("REGULAR"))).icon.is_none(), "a plain train wears no mark");
        // The fill flows: its tile starts and ends on the same color.
        let fill = look.palette.as_ref().map(|p| p.fill.clone()).unwrap_or_default();
        assert_eq!((fill.first(), fill.last()), (Some(&"#445ed6".to_string()), Some(&"#445ed6".to_string())));
        assert_eq!((look.bar_name.as_str(), look.bar_name_short.as_str()), ("Heist Train", "Heist"));
        // Another category, another kind, or after the event: no heist.
        assert!(train_look(&Facts { games: vec!["509658"], ..facts(Some("REGULAR")) }).theme.is_none());
        assert!(train_look(&Facts { games: vec![GTA_VI_GAME_ID], ..facts(Some("GOLDEN_KAPPA")) }).theme.is_none());
        assert!(train_look(&Facts { now_ms: HEIST_THEME_UNTIL_MS, ..on_gta.clone() }).theme.is_none());
        assert!(train_look(&Facts { now_ms: HEIST_THEME_UNTIL_MS - 1, ..on_gta }).theme.is_some());
    }

    #[test]
    fn a_shared_train_is_heist_when_any_participant_plays_gta_vi() {
        let look = train_look(&Facts { shared: true, games: vec!["509658", GTA_VI_GAME_ID], ..facts(Some("REGULAR")) });
        assert_eq!(look.theme.as_deref(), Some("heist"));
        assert_eq!(look.name, "Shared Heist Train");
        assert_eq!((look.bar_name.as_str(), look.bar_name_short.as_str()), ("Shared Heist Train", "Shared Heist"));
        let shared_plain = train_look(&Facts { shared: true, ..facts(Some("REGULAR")) });
        assert_eq!((shared_plain.bar_name.as_str(), shared_plain.bar_name_short.as_str()), ("Shared Hype Train", "Shared"));
        assert!(shared_plain.icon.as_deref().is_some_and(|u| u.ends_with("/avatar-shared-hype-train-icon.svg")));
        // The type words: "Golden Kappa" without "Train"; a plain train has none.
        let golden = train_look(&facts(Some("GOLDEN_KAPPA")));
        assert_eq!((golden.bar_name.as_str(), golden.bar_name_short.as_str()), ("Golden Kappa", "Golden Kappa"));
        assert!(golden.icon.as_deref().is_some_and(|u| u.ends_with("/80393/default/dark/3.0")));
        let plain = train_look(&facts(Some("REGULAR")));
        assert_eq!((plain.bar_name.as_str(), plain.icon.as_deref()), ("", None));
    }

    #[test]
    fn a_treasure_train_carries_twitchs_numbers() {
        let look = train_look(&Facts { treasure_details: Some((35, 5)), ..facts(Some("TREASURE")) });
        assert_eq!(look.treasure, Some(Treasure { discount_percent: 35, unlock_level: 5 }));
        assert_eq!(look.treasure_words.as_deref(), Some("-35% gifts from L5"));
        assert_eq!(look.treasure_short.as_deref(), Some("-35% at L5"));
        assert_eq!((look.bar_name.as_str(), look.bar_name_short.as_str()), ("Treasure Train", "Treasure"));
        // Details on another kind, or no discount, say nothing.
        assert!(train_look(&Facts { treasure_details: Some((35, 5)), ..facts(Some("REGULAR")) }).treasure.is_none());
        assert!(train_look(&Facts { treasure_details: Some((0, 5)), ..facts(Some("TREASURE")) }).treasure_words.is_none());
    }

    #[test]
    fn all_time_high_and_the_channel_color_ride_along() {
        let look = train_look(&Facts { all_time_high: true, channel_color: Some("9147FF"), ..facts(Some("REGULAR")) });
        assert!(look.all_time_high);
        assert!(look.trophy_icon.as_deref().is_some_and(|u| u.ends_with("/hype-train-trophy.png")));
        assert_eq!(look.channel_color.as_deref(), Some("#9147FF"));
        assert!(look.palette.is_none(), "a regular train keeps the app's own look");
        assert_eq!(TrainLook::default().name, "Hype Train");
    }

    #[test]
    fn every_train_variant_key_resolves_in_all_locales() {
        for &locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(locale);
            for variant in TrainVariant::ALL {
                for shared in [false, true] {
                    let key = variant.name_key(shared);
                    assert!(tr.try_t(key).is_some(), "{key} missing in {}", locale.code());
                    if let Some(k) = variant.short_key() {
                        assert!(tr.try_t(k).is_some(), "{k} missing in {}", locale.code());
                    }
                    if let Some(k) = variant.bar_name_key(shared) {
                        assert!(tr.try_t(k).is_some(), "{k} missing in {}", locale.code());
                    }
                    if let Some(k) = variant.bar_short_key(shared) {
                        assert!(tr.try_t(k).is_some(), "{k} missing in {}", locale.code());
                    }
                }
            }
        }
    }
}
