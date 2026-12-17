use super::*;
use crate::models::drops::{CompletedDrop, InventoryItem};
use crate::services::legendary_chests::{CollectionEmote, CollectionFamily};
use sn_i18n::LocaleId;

const NOW: i64 = 1_766_000_000_000;
const HOUR: i64 = 3_600_000;

fn tr() -> Translator {
    Translator::new(LocaleId::EnUs)
}

fn campaign(id: &str, game: &str, start: i64, end: i64, drops: serde_json::Value) -> DropCampaign {
    serde_json::from_value(serde_json::json!({
        "id": id, "name": id, "game_id": "1", "game_name": game, "description": "",
        "image_url": "", "start_at": chrono::DateTime::from_timestamp_millis(start).unwrap(),
        "end_at": chrono::DateTime::from_timestamp_millis(end).unwrap(),
        "time_based_drops": drops,
    }))
    .unwrap()
}

fn drop(id: &str, minutes: i32, benefit: &str, name: &str, kind: &str) -> serde_json::Value {
    serde_json::json!({
        "id": id, "name": name, "required_minutes_watched": minutes,
        "benefit_edges": [{ "id": benefit, "name": name, "image_url": format!("https://x/{benefit}.png"), "distribution_type": kind }],
    })
}

fn owned(rows: &[(&str, &str, &str)]) -> OwnedSnapshot {
    OwnedSnapshot {
        rows: rows
            .iter()
            .map(|(id, kind, owner)| OwnedRow { id: id.to_string(), name: id.to_string(), emote_type: kind.to_string(), owner_id: owner.to_string(), animated: false })
            .collect(),
        followers: Vec::new(),
        fetched_ms: NOW,
        state: OwnedState::Fresh,
    }
}

fn inventory(progress: &[(&str, &str, i32, i32)], claimed: &[&str]) -> InventoryResponse {
    let items = progress
        .iter()
        .map(|(campaign_id, drop_id, done, total)| {
            let mut c = campaign(campaign_id, "Game", NOW - HOUR, NOW + 100 * HOUR, serde_json::json!([drop(drop_id, *total, "b", "x", "EMOTE")]));
            c.time_based_drops[0].progress = Some(serde_json::from_value(serde_json::json!({
                "campaign_id": campaign_id, "drop_id": drop_id, "current_minutes_watched": done,
                "required_minutes_watched": total, "is_claimed": false, "last_updated": "2026-12-16T00:00:00Z",
            })).unwrap());
            InventoryItem { campaign: c, status: crate::models::drops::CampaignStatus::Active, progress_percentage: 0.0, total_drops: 1, claimed_drops: 0, drops_in_progress: 1 }
        })
        .collect();
    InventoryResponse {
        items,
        total_campaigns: 0,
        active_campaigns: 0,
        upcoming_campaigns: 0,
        expired_campaigns: 0,
        completed_drops: claimed
            .iter()
            .map(|id| CompletedDrop {
                id: id.to_string(),
                name: "TGA2026 Emote".into(),
                image_url: String::new(),
                game_name: None,
                is_connected: false,
                required_account_link: None,
                last_awarded_at: chrono::DateTime::from_timestamp_millis(NOW - HOUR).unwrap(),
                total_count: 1,
            })
            .collect(),
    }
}

fn inputs(campaigns: Vec<DropCampaign>, inv: Option<InventoryResponse>, owned: OwnedSnapshot) -> Inputs {
    Inputs {
        signed_in: true,
        drops_signed_in: true,
        drops_is_main: true,
        campaigns: Some(emote_campaigns(&campaigns, NOW)),
        inventory: inv,
        owned,
        season: None,
        channel_names: HashMap::new(),
        refreshing: false,
        now: NOW,
    }
}

fn season(owned: u32, total: u32) -> SeasonView {
    let emotes = (0..total)
        .map(|i| CollectionEmote {
            id: format!("leg{i}"),
            token: format!("Leg{i}"),
            tier: crate::services::legendary_emotes::Tier::Rare,
            family: "Kappa".into(),
            owned: i < owned,
            animated: false,
            silhouette_url: None,
        })
        .collect();
    SeasonView {
        name: "Legendary Emotes".into(),
        owned,
        total,
        families: vec![CollectionFamily { family: "Kappa".into(), emotes }],
        chests_line: None,
        can_open: false,
        bonus_line: None,
        bonus: None,
        ends_line: None,
        ends_at: Some("2027-07-27T00:00:00Z".into()),
        how_to_earn: vec!["Open Emote Chests".into()],
    }
}

#[test]
fn an_emote_drop_is_earnable_with_inventory_minutes_soonest_first() {
    let later = campaign("late", "WoT", NOW - HOUR, NOW + 400 * HOUR, serde_json::json!([drop("d2", 15, "b2", "WoTSteve", "EMOTE")]));
    let sooner = campaign("sot", "Sea of Thieves", NOW - HOUR, NOW + 300 * HOUR, serde_json::json!([drop("d1", 120, "b1", "SoTSkull", "EMOTE")]));
    let inv = inventory(&[("sot", "d1", 57, 120)], &[]);
    let s = build(&inputs(vec![later, sooner], Some(inv), owned(&[])), &tr());
    assert_eq!(s.state, "list");
    let titles: Vec<_> = s.strip.rows.iter().map(|r| r.title.as_str()).collect();
    assert_eq!(titles, ["SoTSkull", "WoTSteve"]);
    let p = s.strip.rows[0].progress.as_ref().expect("progress from the inventory");
    assert_eq!((p.done, p.total), (57, 120));
    assert_eq!(s.strip.rows[0].action.as_ref().unwrap().target, "campaign:sot");
}

#[test]
fn a_claimed_benefit_moves_to_earned_by_id_whatever_its_name() {
    let c = campaign("tga", "Awards", NOW - HOUR, NOW + 50 * HOUR, serde_json::json!([drop("d", 30, "benefit-1", "TGA2026", "EMOTE")]));
    let s = build(&inputs(vec![c], Some(inventory(&[], &["benefit-1"])), owned(&[])), &tr());
    assert!(s.strip.rows.is_empty());
    assert_eq!(s.earned.len(), 1);
    assert_eq!(s.earned[0].title, "TGA2026");
}

#[test]
fn only_emote_benefits_and_running_campaigns_are_listed() {
    let badge = campaign("b", "G", NOW - HOUR, NOW + 50 * HOUR, serde_json::json!([drop("d", 30, "x", "Badge", "BADGE")]));
    let ended = campaign("e", "G", NOW - 9 * HOUR, NOW - HOUR, serde_json::json!([drop("d", 30, "y", "Old", "EMOTE")]));
    let s = build(&inputs(vec![badge, ended], None, owned(&[])), &tr());
    assert!(s.strip.rows.is_empty());
    assert_eq!(s.state, "none");
}

#[test]
fn a_reward_pool_with_emotes_reads_one_of_n() {
    let pool = serde_json::json!([{
        "id": "p", "name": "Holiday pick", "required_minutes_watched": 60, "benefit_edges": [],
        "pool_rewards": [
            { "id": "e1", "name": "A", "kind": "emote" },
            { "id": "e2", "name": "B", "kind": "emote" },
            { "id": "e3", "name": "C", "kind": "emote" },
        ],
    }]);
    let s = build(&inputs(vec![campaign("r", "G", NOW - HOUR, NOW + 30 * HOUR, pool)], None, owned(&[])), &tr());
    assert_eq!(s.strip.rows.len(), 1);
    assert_eq!(s.strip.rows[0].title, "Holiday pick");
    assert!(s.strip.rows[0].random_note.is_some());
}

#[test]
fn owned_emotes_sort_into_their_kinds_and_everyone_s_globals_stay_out() {
    let s = build(
        &inputs(Vec::new(), None, owned(&[("1", "globals", ""), ("2", "smilies", ""), ("3", "hypetrain", "9"), ("4", "prime", ""), ("5", "subscriptions", "42"), ("6", "twofactor", "")])),
        &tr(),
    );
    let kinds: Vec<_> = s.groups.iter().map(|g| g.kind).collect();
    assert_eq!(kinds, [EmoteKind::HypeTrain, EmoteKind::TwoFactor, EmoteKind::Prime]);
    assert_eq!(s.channel_fold.count, 1);
    assert_eq!(s.channel_fold.channels[0].owner_id, "42");
}

#[test]
fn legendary_counts_come_from_the_season_never_the_helix_list() {
    let mut input = inputs(Vec::new(), None, owned(&[]));
    input.season = Some(season(9, 20));
    let s = build(&input, &tr());
    let card = s.strip.rows.iter().find(|r| r.key == "legendary").expect("a Legendary card");
    assert_eq!(card.progress.as_ref().map(|p| (p.done, p.total)), Some((9, 20)));
    let group = s.groups.iter().find(|g| g.kind == EmoteKind::Legendary).unwrap();
    assert_eq!(group.owned, 9);
    assert_eq!(group.tiles.len(), 20);
    input.season = None;
    let s = build(&input, &tr());
    assert!(s.strip.rows.iter().all(|r| r.key != "legendary"));
}

#[test]
fn progress_from_another_drops_account_is_never_shown() {
    let c = campaign("sot", "G", NOW - HOUR, NOW + 300 * HOUR, serde_json::json!([drop("d1", 120, "b1", "SoTSkull", "EMOTE")]));
    let mut input = inputs(vec![c], Some(inventory(&[("sot", "d1", 57, 120)], &[])), owned(&[]));
    input.drops_is_main = false;
    let s = build(&input, &tr());
    assert!(s.strip.rows[0].progress.is_none());
}

#[test]
fn the_states_say_why_nothing_is_listed() {
    let mut input = inputs(Vec::new(), None, owned(&[]));
    input.signed_in = false;
    assert_eq!(build(&input, &tr()).state, "signed_out");
    input.signed_in = true;
    input.campaigns = None;
    assert_eq!(build(&input, &tr()).state, "loading");
    input.drops_signed_in = false;
    let s = build(&input, &tr());
    assert_eq!(s.state, "none");
    assert!(s.campaigns_ready, "no Drops sign-in never waits on a list that cannot come");
}

#[test]
fn the_next_change_is_the_soonest_last_day_or_end() {
    let c = campaign("sot", "G", NOW - HOUR, NOW + 30 * HOUR, serde_json::json!([drop("d1", 120, "b1", "S", "EMOTE")]));
    let s = build(&inputs(vec![c], None, owned(&[])), &tr());
    assert_eq!(s.next_change_ms, Some(NOW + 6 * HOUR));
}

#[test]
fn catch_up_counts_a_campaign_once() {
    let c = campaign("sot", "G", NOW - HOUR, NOW + 300 * HOUR, serde_json::json!([drop("d1", 120, "b1", "S", "EMOTE")]));
    let s = build(&inputs(vec![c], Some(inventory(&[("sot", "d1", 57, 120)], &[])), owned(&[])), &tr());
    let catch = s.strip.catch_up.expect("time left to watch");
    assert_eq!(catch.stats[0].value, "1h 3m");
}

#[test]
fn a_large_account_answer_stays_small() {
    let mut snap = owned(&[]);
    snap.rows = (0..2000)
        .map(|i| OwnedRow {
            id: format!("emotesv2_{i:032}"),
            name: format!("chan{}Hype", i % 300),
            emote_type: "subscriptions".into(),
            owner_id: format!("{}", 100_000 + i % 300),
            animated: false,
        })
        .collect();
    let s = build(&inputs(Vec::new(), None, snap), &tr());
    let bytes = serde_json::to_vec(&s).unwrap().len();
    assert!(bytes < 2000 * 110, "{bytes} bytes for 2000 emotes");
}

#[test]
fn only_store_campaigns_writes_the_campaign_cache() {
    let drops = include_str!("drops_service.rs").replace("\r\n", "\n");
    let watch = include_str!("watch_drops.rs").replace("\r\n", "\n");
    assert!(!drops.contains("cached_campaigns.write()") && !watch.contains("cached_campaigns.write()"));
    assert!(!watch.contains("cached_campaigns.write().await = "));
    assert_eq!(drops.matches("*slot = Some((campaigns.to_vec(), Utc::now()))").count(), 1, "the one write is inside store_campaigns");
    let setter = &drops[drops.find("pub(crate) async fn store_campaigns(").unwrap()..];
    assert!(setter[..setter.find("\n}\n").unwrap()].contains("emote_standing::campaigns_changed(campaigns, true)"));
}

#[test]
fn a_plain_standing_never_reads_the_campaigns_in_a_way_that_resets_progress() {
    let src = include_str!("emote_standing.rs").replace("\r\n", "\n");
    assert!(!src.contains("get_all_active_campaigns_cached"));
    assert!(!src.contains("update_campaigns_and_progress"));
}

#[test]
fn every_catalog_word_is_in_all_six_languages() {
    let source_keys: Vec<String> = [include_str!("emote_standing.rs"), include_str!("emote_alerts.rs")]
        .iter()
        .flat_map(|src| src.split('"').filter(|s| s.starts_with("emote-catalog-") && !s.ends_with('-') && !s.contains('{')).map(str::to_string).collect::<Vec<_>>())
        .collect();
    let mut keys: Vec<String> = source_keys;
    for kind in ["drops", "legendary", "hype-train", "events", "two-factor", "prime", "turbo", "channel"] {
        keys.push(format!("emote-catalog-group-{kind}"));
        keys.push(format!("emote-catalog-how-{kind}"));
    }
    keys.extend(["alert-type-emote_drops-title", "alert-type-emote_drops-detail", "settings-row-emote-drops"].map(String::from));
    keys.sort();
    keys.dedup();
    assert!(keys.len() > 40, "{} keys", keys.len());
    let args = [
        ("count", FluentValue::from(2_i64)),
        ("done", FluentValue::from(1_i64)),
        ("total", FluentValue::from(2_i64)),
        ("owned", FluentValue::from(1_i64)),
        ("days", FluentValue::from(3_i64)),
        ("time", FluentValue::from("18:00")),
        ("emote", FluentValue::from("SoTSkull")),
        ("game", FluentValue::from("Sea of Thieves")),
        ("ends", FluentValue::from("x")),
    ];
    for locale in LocaleId::ALL {
        let tr = Translator::new(*locale);
        let source = locale.ftl_source().replace("\r\n", "\n");
        for key in &keys {
            let line = format!("{key} =");
            assert!(source.lines().any(|l| l.starts_with(&line)), "{key} is missing from {}.ftl", locale.code());
            assert!(tr.try_t_args(key, &args).is_some(), "{key} does not resolve in {}", locale.code());
        }
    }
}

#[test]
fn german_build_translates_strip_chips_time_and_catch_up() {
    let de = Translator::new(LocaleId::De);
    let c = campaign("sot", "Sea of Thieves", NOW - HOUR, NOW + 13 * 24 * HOUR, serde_json::json!([drop("d1", 120, "b1", "SoTSkull", "EMOTE")]));
    let inv = inventory(&[("sot", "d1", 57, 120)], &[]);
    let s = build(&inputs(vec![c], Some(inv), owned(&[])), &de);
    assert_eq!(s.strip.closes, "in 13 T.");
    assert_eq!(s.strip.rows[0].time_left, "noch 13 T.");
    assert_eq!(s.strip.rows[0].chips[0].text, "2 Std.");
    assert_eq!(s.strip.rows[0].chips[0].hint, "2 Std. schauen");
    assert_eq!(s.strip.catch_up.as_ref().unwrap().stats[0].value, "1 Std. 3 Min.");
}

#[test]
fn cold_unknown_answer_never_caches_zero_earnable_count() {
    let mut input = inputs(Vec::new(), None, owned(&[]));
    input.campaigns = None;
    let cold = build(&input, &tr());
    assert!(!cold.campaigns_ready);
    assert_eq!(next_cached_earnable(None, &cold, Refresh::None, false), None);
    assert_eq!(next_cached_earnable(Some(2), &cold, Refresh::None, false), Some(2));

    let ready_empty = build(&inputs(Vec::new(), None, owned(&[])), &tr());
    assert!(ready_empty.campaigns_ready);
    assert_eq!(next_cached_earnable(None, &ready_empty, Refresh::None, false), None);
    assert_eq!(next_cached_earnable(None, &ready_empty, Refresh::IfStale, false), Some(0));

    let c = campaign("sot", "Sea of Thieves", NOW - HOUR, NOW + 300 * HOUR, serde_json::json!([drop("d1", 120, "b1", "SoTSkull", "EMOTE")]));
    let ready_one = build(&inputs(vec![c], None, owned(&[])), &tr());
    assert_eq!(next_cached_earnable(None, &ready_one, Refresh::None, false), Some(1));
}

#[test]
fn failed_owned_state_surfaces_stale_note() {
    let mut snap = owned(&[]);
    snap.state = OwnedState::Failed;
    let s = build(&inputs(Vec::new(), None, snap), &tr());
    assert!(s.stale_note.is_some());
}
