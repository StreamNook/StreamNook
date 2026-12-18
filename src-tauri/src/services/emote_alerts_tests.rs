use super::*;
use crate::models::drops::{CompletedDrop, InventoryItem};
use crate::services::emote_standing::EmoteDrop;
use sn_i18n::LocaleId;

const NOW: i64 = 1_766_000_000_000;
const HOUR: i64 = 3_600_000;

fn campaign(id: &str, start: i64, end: i64) -> EmoteCampaign {
    EmoteCampaign {
        id: id.into(),
        name: id.into(),
        game: "Sea of Thieves".into(),
        has_category: true,
        image_url: String::new(),
        start_ms: start,
        end_ms: end,
        drops: vec![EmoteDrop {
            drop_id: format!("{id}-drop"),
            benefit_id: format!("{id}-benefit"),
            name: "SoTSkull".into(),
            image_url: String::new(),
            required_minutes: 120,
            required_subs: 0,
            required_days: 0,
            random_of: None,
            needs_link: false,
        }],
        channels: None,
        needs_link: false,
        link_prompt: None,
        account_link: None,
    }
}

fn inventory(drop_id: &str, minutes: i32, claimed_benefit: Option<&str>) -> InventoryResponse {
    let mut c: crate::models::drops::DropCampaign = serde_json::from_value(serde_json::json!({
        "id": "c", "name": "c", "game_id": "1", "game_name": "G", "description": "", "image_url": "",
        "start_at": "2026-01-01T00:00:00Z", "end_at": "2027-01-01T00:00:00Z",
        "time_based_drops": [{ "id": drop_id, "name": "d", "required_minutes_watched": 120 }],
    }))
    .unwrap();
    c.time_based_drops[0].progress = Some(
        serde_json::from_value(serde_json::json!({
            "campaign_id": "c", "drop_id": drop_id, "current_minutes_watched": minutes,
            "required_minutes_watched": 120, "is_claimed": false, "last_updated": "2026-12-16T00:00:00Z",
        }))
        .unwrap(),
    );
    InventoryResponse {
        items: vec![InventoryItem { campaign: c, status: crate::models::drops::CampaignStatus::Active, progress_percentage: 0.0, total_drops: 1, claimed_drops: 0, drops_in_progress: 1 }],
        total_campaigns: 1,
        active_campaigns: 1,
        upcoming_campaigns: 0,
        expired_campaigns: 0,
        completed_drops: claimed_benefit
            .map(|id| CompletedDrop {
                id: id.into(),
                name: String::new(),
                image_url: String::new(),
                game_name: None,
                is_connected: false,
                required_account_link: None,
                last_awarded_at: chrono::DateTime::from_timestamp_millis(NOW).unwrap(),
                total_count: 1,
            })
            .into_iter()
            .collect(),
    }
}

fn keys(store: &Store) -> Vec<String> {
    store.pending.iter().map(|a| a.key.clone()).collect()
}

#[test]
fn only_campaigns_started_after_alerts_were_turned_on_and_within_a_week_are_new() {
    assert!(announces_as_new(NOW - HOUR, NOW - 2 * HOUR, NOW));
    assert!(!announces_as_new(NOW - 3 * HOUR, NOW - 2 * HOUR, NOW), "before alerts were on");
    assert!(!announces_as_new(NOW - 8 * DAY_MS, NOW - 30 * DAY_MS, NOW), "older than a week");
    assert!(!announces_as_new(NOW + HOUR, 0, NOW), "not started");
}

#[test]
fn a_new_campaign_is_announced_once_and_a_launch_announces_nothing_old() {
    let mut store = Store::default();
    let old = campaign("old", NOW - 10 * HOUR, NOW + 100 * HOUR);
    let floor = NOW - 5 * HOUR;
    evaluate(&mut store, "u", floor, &[old.clone()], None, NOW);
    assert!(store.pending.is_empty(), "running before alerts were on");
    let fresh = campaign("fresh", NOW - HOUR, NOW + 100 * HOUR);
    evaluate(&mut store, "u", floor, &[old.clone(), fresh.clone()], None, NOW);
    assert_eq!(keys(&store), ["fresh:new"]);
    evaluate(&mut store, "u", floor, &[old.clone(), fresh.clone()], None, NOW);
    assert_eq!(keys(&store), ["fresh:new"], "pending once");
    mark_delivered(&mut store, &["fresh:new".to_string()]);
    evaluate(&mut store, "u", floor, &[old, fresh], None, NOW + HOUR);
    assert!(store.pending.is_empty(), "delivered is never raised again");
}

#[test]
fn turning_alerts_back_on_moves_the_floor_and_clears_what_waited() {
    let mut store = Store::default();
    let c = campaign("c", NOW - HOUR, NOW + 100 * HOUR);
    evaluate(&mut store, "u", NOW - 2 * HOUR, &[c.clone()], None, NOW);
    assert_eq!(keys(&store), ["c:new"]);
    evaluate(&mut store, "u", NOW, &[c], None, NOW);
    assert!(store.pending.is_empty(), "started before the new floor");
}

#[test]
fn another_account_starts_from_nothing() {
    let mut store = Store::default();
    let c = campaign("c", NOW - HOUR, NOW + 100 * HOUR);
    evaluate(&mut store, "a", NOW - 2 * HOUR, &[c.clone()], None, NOW);
    mark_delivered(&mut store, &["c:new".to_string()]);
    evaluate(&mut store, "b", NOW - 2 * HOUR, &[c], None, NOW);
    assert_eq!(keys(&store), ["c:new"]);
    assert_eq!(store.user_id, "b");
}

#[test]
fn closing_needs_real_progress_and_fails_closed_without_an_inventory() {
    let mut store = Store::default();
    let closing = campaign("c", NOW - 50 * HOUR, NOW + 5 * HOUR);
    evaluate(&mut store, "u", NOW - 10 * HOUR, &[closing.clone()], None, NOW);
    assert!(store.pending.is_empty(), "no inventory: no guess");
    evaluate(&mut store, "u", NOW - 10 * HOUR, &[closing.clone()], Some(&inventory("c-drop", 0, None)), NOW);
    assert!(store.pending.is_empty(), "not started");
    evaluate(&mut store, "u", NOW - 10 * HOUR, &[closing], Some(&inventory("c-drop", 57, None)), NOW);
    assert_eq!(keys(&store), ["c:closing"]);
    assert_eq!(store.pending[0].done, 57);
}

#[test]
fn a_claimed_emote_drops_out_of_what_waits() {
    let mut store = Store::default();
    let c = campaign("c", NOW - HOUR, NOW + 100 * HOUR);
    evaluate(&mut store, "u", NOW - 2 * HOUR, &[c.clone()], None, NOW);
    assert_eq!(keys(&store), ["c:new"]);
    evaluate(&mut store, "u", NOW - 2 * HOUR, &[c], Some(&inventory("c-drop", 120, Some("c-benefit"))), NOW);
    assert!(store.pending.is_empty());
}

#[test]
fn alerts_are_worded_in_the_app_language() {
    let mut store = Store::default();
    evaluate(&mut store, "u", NOW - 2 * HOUR, &[campaign("c", NOW - HOUR, NOW + 100 * HOUR)], None, NOW);
    let en = word(&store.pending[0], NOW, &Translator::new(LocaleId::EnUs));
    let ja = word(&store.pending[0], NOW, &Translator::new(LocaleId::Ja));
    assert_ne!(en.title, ja.title);
    assert_eq!(en.tab, "twitch-emotes");
    assert_eq!(en.id, "emote-drop:c:new");
}

#[test]
fn the_page_drain_is_the_only_desktop_door_that_marks_the_window_route_delivered() {
    let src = include_str!("emote_alerts.rs").replace("\r\n", "\n");
    let flush = &src[src.find("async fn flush_desktop(").unwrap()..];
    let flush = &flush[..flush.find("\n}\n").unwrap()];
    let ping = flush.find("EMOTE_ALERTS_PENDING_EVENT").unwrap();
    let after_ping = &flush[ping..];
    assert!(after_ping[..after_ping.find("return;").unwrap()].lines().count() <= 2, "the ping returns before marking anything");
    assert!(flush.contains("Permission::Granted"), "a system toast counts only with permission");
}
