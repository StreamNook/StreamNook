//! Cosmetic Look Presets ("Closet") persistence, validation, and parallel batch apply.

use crate::commands::chat_identity::{gql_badge_update_checked, GqlBadgeUpdateOutcome};
use crate::models::settings::{
    sanitize_cosmetic_look, ClosetChoice, ClosetTwitchBadge, CosmeticLook, MAX_CLOSET_LOOKS,
};
use crate::rt::AppHandle;
use crate::services::chat_row_view;
use crate::services::profile_view::{normalize_twitch_chat_color, twitch_chat_color_hex};
use crate::services::seventv_auth_service::SevenTVCosmeticsService;
use crate::services::seventv_cosmetics_resolver as resolver;
use crate::services::twitch_service::TwitchService;
use crate::AppState;
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashSet;
use tauri::Emitter;

pub const COSMETICS_CLOSET_APPLIED: &str = "cosmetics-closet://applied";
pub const COSMETICS_CLOSET_CHANGED: &str = "cosmetics-closet://changed";

static CLOSET_APPLY_LOCK: Lazy<tokio::sync::Mutex<()>> = Lazy::new(|| tokio::sync::Mutex::new(()));

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum ClosetAppliedSlot {
    Unchanged,
    Cleared,
    Set {
        id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        def: Option<Value>,
    },
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ClosetSlotError {
    pub slot: String,
    pub message: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ClosetApplyResult {
    pub look_id: String,
    pub look_name: String,
    pub user_id: String,
    pub applied: Vec<String>,
    pub skipped: Vec<String>,
    pub failed: Vec<ClosetSlotError>,
    pub seventv_paint: ClosetAppliedSlot,
    pub seventv_badge: ClosetAppliedSlot,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub chat_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub twitch_badge: Option<ClosetTwitchBadge>,
    pub streamnook_badge: ClosetAppliedSlot,
}

pub fn get_looks(state: &AppState) -> Result<Vec<CosmeticLook>, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    Ok(settings.cosmetics.looks.clone())
}

pub fn save_look(
    app: &AppHandle,
    state: &AppState,
    mut look: CosmeticLook,
) -> Result<Vec<CosmeticLook>, String> {
    if look.id.trim().is_empty() {
        look.id = uuid::Uuid::new_v4().to_string();
    }
    let now = chrono::Utc::now().timestamp_millis().max(0) as u64;
    let clean = sanitize_cosmetic_look(look)
        .ok_or_else(|| crate::services::i18n::t("rs-cosmetic-closet-name-required"))?;

    let mut updated = Vec::new();
    crate::commands::settings::commit_settings(app, state, &["cosmetics"], |settings| {
        if let Some(existing) = settings
            .cosmetics
            .looks
            .iter_mut()
            .find(|item| item.id == clean.id)
        {
            let created_at_ms = if existing.created_at_ms > 0 {
                existing.created_at_ms
            } else if clean.created_at_ms > 0 {
                clean.created_at_ms
            } else {
                now
            };
            *existing = CosmeticLook {
                created_at_ms,
                updated_at_ms: now,
                ..clean.clone()
            };
        } else {
            if settings.cosmetics.looks.len() >= MAX_CLOSET_LOOKS {
                return Err(crate::services::i18n::t_args(
                    "rs-cosmetic-closet-max-looks",
                    &[("count", sn_i18n::FluentValue::from(MAX_CLOSET_LOOKS as i64))],
                ));
            }
            let created_at_ms = if clean.created_at_ms > 0 {
                clean.created_at_ms
            } else {
                now
            };
            settings.cosmetics.looks.push(CosmeticLook {
                created_at_ms,
                updated_at_ms: now,
                ..clean.clone()
            });
        }
        updated = settings.cosmetics.looks.clone();
        Ok(true)
    })?;

    let _ = app.emit(COSMETICS_CLOSET_CHANGED, &updated);
    Ok(updated)
}

pub fn delete_look(
    app: &AppHandle,
    state: &AppState,
    id: &str,
) -> Result<Vec<CosmeticLook>, String> {
    let target = id.trim();
    let mut updated = Vec::new();
    let changed =
        crate::commands::settings::commit_settings(app, state, &["cosmetics"], |settings| {
            let before = settings.cosmetics.looks.len();
            settings.cosmetics.looks.retain(|look| look.id != target);
            updated = settings.cosmetics.looks.clone();
            Ok(settings.cosmetics.looks.len() != before)
        })?;

    if changed {
        let _ = app.emit(COSMETICS_CLOSET_CHANGED, &updated);
    }
    Ok(updated)
}

fn reorder_vec(looks: &[CosmeticLook], ordered_ids: &[String]) -> Vec<CosmeticLook> {
    let mut seen = HashSet::new();
    let mut out = Vec::with_capacity(looks.len());
    for raw_id in ordered_ids {
        let id = raw_id.trim();
        if !seen.insert(id.to_string()) {
            continue;
        }
        if let Some(found) = looks.iter().find(|look| look.id == id) {
            out.push(found.clone());
        }
    }
    for look in looks {
        if seen.insert(look.id.clone()) {
            out.push(look.clone());
        }
    }
    out
}

pub fn reorder_looks(
    app: &AppHandle,
    state: &AppState,
    ordered_ids: &[String],
) -> Result<Vec<CosmeticLook>, String> {
    let mut updated = Vec::new();
    let changed =
        crate::commands::settings::commit_settings(app, state, &["cosmetics"], |settings| {
            let next = reorder_vec(&settings.cosmetics.looks, ordered_ids);
            let diff = next != settings.cosmetics.looks;
            settings.cosmetics.looks = next.clone();
            updated = next;
            Ok(diff)
        })?;

    if changed {
        let _ = app.emit(COSMETICS_CLOSET_CHANGED, &updated);
    }
    Ok(updated)
}

fn find_cosmetic_by_id(items: &[Value], id: &str) -> Option<Value> {
    items
        .iter()
        .find(|item| item.get("id").and_then(Value::as_str) == Some(id))
        .cloned()
}

fn is_cannot_wear(def: &Value) -> bool {
    def.get("accessible").and_then(Value::as_bool) == Some(false)
}

pub(crate) fn post_apply_worn_slices(
    inventory: &resolver::UserCosmetics,
    paint: &ClosetAppliedSlot,
    badge: &ClosetAppliedSlot,
) -> (Vec<Value>, Vec<Value>) {
    let pick_slice = |list: &[Value], slot: &ClosetAppliedSlot| -> Vec<Value> {
        match slot {
            ClosetAppliedSlot::Cleared => Vec::new(),
            ClosetAppliedSlot::Set { id, def } => def
                .clone()
                .or_else(|| find_cosmetic_by_id(list, id))
                .into_iter()
                .collect(),
            ClosetAppliedSlot::Unchanged => list
                .iter()
                .find(|v| v.get("selected").and_then(Value::as_bool).unwrap_or(false))
                .cloned()
                .into_iter()
                .collect(),
        }
    };
    (
        pick_slice(&inventory.paints, paint),
        pick_slice(&inventory.badges, badge),
    )
}

pub(crate) fn should_resolve_worn_from_fallback(
    inventory_loaded: bool,
    paint: &ClosetAppliedSlot,
    badge: &ClosetAppliedSlot,
) -> bool {
    let missing_def = matches!(paint, ClosetAppliedSlot::Set { def: None, .. })
        || matches!(badge, ClosetAppliedSlot::Set { def: None, .. });
    missing_def
        || (!inventory_loaded
            && (matches!(paint, ClosetAppliedSlot::Unchanged)
                || matches!(badge, ClosetAppliedSlot::Unchanged)))
}

pub(crate) fn post_apply_worn_view(
    inventory: &resolver::UserCosmetics,
    paint: &ClosetAppliedSlot,
    badge: &ClosetAppliedSlot,
) -> chat_row_view::WornView {
    let (paint_slice, badge_slice) = post_apply_worn_slices(inventory, paint, badge);
    chat_row_view::worn_view(&paint_slice, &badge_slice)
}

pub async fn apply_look(
    app: &AppHandle,
    state: &AppState,
    id: &str,
    user_id: String,
    _login: String,
) -> Result<ClosetApplyResult, String> {
    let _apply_guard = CLOSET_APPLY_LOCK.lock().await;

    let look = {
        let settings = state.settings.lock().map_err(|e| e.to_string())?;
        settings
            .cosmetics
            .looks
            .iter()
            .find(|l| l.id == id.trim())
            .cloned()
    }
    .ok_or_else(|| crate::services::i18n::t("rs-cosmetic-closet-not-found"))?;

    let needs_seventv = !matches!(look.seventv_paint, ClosetChoice::Keep)
        || !matches!(look.seventv_badge, ClosetChoice::Keep);
    let needs_sn = !matches!(look.streamnook_badge, ClosetChoice::Keep);

    let (seventv_signed_in, seventv_uid, inventory, inventory_loaded) = if needs_seventv {
        let (status, inv) = tokio::join!(
            crate::commands::seventv_cosmetics::get_seventv_auth_status(),
            resolver::inventory(&user_id),
        );
        let inventory_loaded = inv.is_some();
        let inv = inv.unwrap_or_default();
        let uid = status.user_id.or_else(|| inv.seventv_user_id.clone());
        (status.is_authenticated, uid, inv, inventory_loaded)
    } else {
        (false, None, resolver::UserCosmetics::default(), false)
    };

    let is_sn_member = if needs_sn {
        crate::services::cosmetics_registry::ready(std::time::Duration::from_secs(5)).await;
        crate::services::cosmetics_registry::is_member(&user_id)
    } else {
        false
    };

    let twitch_badge_choice = look.twitch_badge.clone();
    let seventv_badge_choice = look.seventv_badge.clone();
    let seventv_paint_choice = look.seventv_paint.clone();
    let chat_color_choice = look.chat_color.clone();
    let sn_badge_choice = look.streamnook_badge.clone();

    let uid_for_color = user_id.clone();
    let uid_for_sn = user_id.clone();
    let stv_uid_badge = seventv_uid.clone();
    let stv_uid_paint = seventv_uid.clone();
    let inv_badges = &inventory.badges;
    let inv_paints = &inventory.paints;

    let twitch_badge_fut = async move {
        match twitch_badge_choice {
            ClosetChoice::Keep | ClosetChoice::Clear => Ok(None),
            ClosetChoice::Set(b) => match gql_badge_update_checked(&b.set_id, &b.version).await {
                GqlBadgeUpdateOutcome::Ok => Ok(Some(b)),
                GqlBadgeUpdateOutcome::NoDropsAuth => {
                    Err(crate::services::i18n::t("rs-cosmetic-closet-drops-signin-required"))
                }
                GqlBadgeUpdateOutcome::GqlError(msg) => Err(msg),
                GqlBadgeUpdateOutcome::Http(code) => {
                    let status = code.to_string();
                    Err(crate::services::i18n::t_args(
                        "rs-cosmetic-closet-twitch-http",
                        &[("status", sn_i18n::FluentValue::from(status.as_str()))],
                    ))
                }
                GqlBadgeUpdateOutcome::Network(msg) => Err(crate::services::i18n::t_args(
                    "rs-cosmetic-closet-network-error",
                    &[("error", sn_i18n::FluentValue::from(msg.as_str()))],
                )),
            },
        }
    };

    let seventv_badge_fut = async move {
        match seventv_badge_choice {
            ClosetChoice::Keep => Ok(ClosetAppliedSlot::Unchanged),
            ClosetChoice::Clear => {
                let Some(uid) = stv_uid_badge.filter(|_| seventv_signed_in) else {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-connect-seventv-badge"));
                };
                SevenTVCosmeticsService::set_active_badge(&uid, None)
                    .await
                    .map(|_| ClosetAppliedSlot::Cleared)
                    .map_err(|e| e.to_string())
            }
            ClosetChoice::Set(c) => {
                let Some(uid) = stv_uid_badge.filter(|_| seventv_signed_in) else {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-connect-seventv-badge"));
                };
                let found_def = find_cosmetic_by_id(inv_badges, &c.id);
                if found_def.as_ref().is_some_and(is_cannot_wear) {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-seventv-sub-badge"));
                }
                SevenTVCosmeticsService::set_active_badge(&uid, Some(&c.id))
                    .await
                    .map(|_| ClosetAppliedSlot::Set {
                        id: c.id,
                        def: found_def,
                    })
                    .map_err(|e| e.to_string())
            }
        }
    };

    let seventv_paint_fut = async move {
        match seventv_paint_choice {
            ClosetChoice::Keep => Ok(ClosetAppliedSlot::Unchanged),
            ClosetChoice::Clear => {
                let Some(uid) = stv_uid_paint.filter(|_| seventv_signed_in) else {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-connect-seventv-paint"));
                };
                SevenTVCosmeticsService::set_active_paint(&uid, None)
                    .await
                    .map(|_| ClosetAppliedSlot::Cleared)
                    .map_err(|e| e.to_string())
            }
            ClosetChoice::Set(c) => {
                let Some(uid) = stv_uid_paint.filter(|_| seventv_signed_in) else {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-connect-seventv-paint"));
                };
                let found_def = find_cosmetic_by_id(inv_paints, &c.id);
                if found_def.as_ref().is_some_and(is_cannot_wear) {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-seventv-sub-paint"));
                }
                SevenTVCosmeticsService::set_active_paint(&uid, Some(&c.id))
                    .await
                    .map(|_| ClosetAppliedSlot::Set {
                        id: c.id,
                        def: found_def,
                    })
                    .map_err(|e| e.to_string())
            }
        }
    };

    let chat_color_fut = async move {
        match chat_color_choice {
            ClosetChoice::Keep | ClosetChoice::Clear => Ok(None),
            ClosetChoice::Set(raw) => {
                let normalized = normalize_twitch_chat_color(&raw);
                if normalized.is_empty() {
                    return Ok(None);
                }
                TwitchService::update_user_chat_color(&uid_for_color, &normalized)
                    .await
                    .map(|_| Some(twitch_chat_color_hex(&normalized).unwrap_or(normalized)))
                    .map_err(|e| e.to_string())
            }
        }
    };

    let sn_badge_fut = async move {
        match sn_badge_choice {
            ClosetChoice::Keep => Ok(ClosetAppliedSlot::Unchanged),
            ClosetChoice::Clear => {
                if !is_sn_member {
                    return Ok(ClosetAppliedSlot::Unchanged);
                }
                crate::commands::sn_cosmetics::equip_streamnook_badge(uid_for_sn, None, Some(true))
                    .await
                    .map(|_| ClosetAppliedSlot::Cleared)
            }
            ClosetChoice::Set(slug) => {
                if !is_sn_member {
                    return Err(crate::services::i18n::t("rs-cosmetic-closet-membership-required"));
                }
                crate::commands::sn_cosmetics::equip_streamnook_badge(
                    uid_for_sn,
                    Some(slug.clone()),
                    Some(false),
                )
                .await
                .map(|_| ClosetAppliedSlot::Set {
                    id: slug,
                    def: None,
                })
            }
        }
    };

    let (tw_res, stv_badge_res, stv_paint_res, color_res, sn_res) = tokio::join!(
        twitch_badge_fut,
        seventv_badge_fut,
        seventv_paint_fut,
        chat_color_fut,
        sn_badge_fut,
    );

    let mut applied = Vec::new();
    let mut skipped = Vec::new();
    let mut failed = Vec::new();

    let twitch_badge = match tw_res {
        Ok(Some(b)) => {
            applied.push("twitch_badge".to_string());
            Some(b)
        }
        Ok(None) => {
            skipped.push("twitch_badge".to_string());
            None
        }
        Err(message) => {
            failed.push(ClosetSlotError {
                slot: "twitch_badge".to_string(),
                message,
            });
            None
        }
    };

    let seventv_badge = match stv_badge_res {
        Ok(ClosetAppliedSlot::Unchanged) => {
            skipped.push("seventv_badge".to_string());
            ClosetAppliedSlot::Unchanged
        }
        Ok(slot) => {
            applied.push("seventv_badge".to_string());
            slot
        }
        Err(message) => {
            failed.push(ClosetSlotError {
                slot: "seventv_badge".to_string(),
                message,
            });
            ClosetAppliedSlot::Unchanged
        }
    };

    let seventv_paint = match stv_paint_res {
        Ok(ClosetAppliedSlot::Unchanged) => {
            skipped.push("seventv_paint".to_string());
            ClosetAppliedSlot::Unchanged
        }
        Ok(slot) => {
            applied.push("seventv_paint".to_string());
            slot
        }
        Err(message) => {
            failed.push(ClosetSlotError {
                slot: "seventv_paint".to_string(),
                message,
            });
            ClosetAppliedSlot::Unchanged
        }
    };

    let chat_color = match color_res {
        Ok(Some(c)) => {
            applied.push("chat_color".to_string());
            Some(c)
        }
        Ok(None) => {
            skipped.push("chat_color".to_string());
            None
        }
        Err(message) => {
            failed.push(ClosetSlotError {
                slot: "chat_color".to_string(),
                message,
            });
            None
        }
    };

    let streamnook_badge = match sn_res {
        Ok(ClosetAppliedSlot::Unchanged) => {
            skipped.push("streamnook_badge".to_string());
            ClosetAppliedSlot::Unchanged
        }
        Ok(slot) => {
            applied.push("streamnook_badge".to_string());
            slot
        }
        Err(message) => {
            failed.push(ClosetSlotError {
                slot: "streamnook_badge".to_string(),
                message,
            });
            ClosetAppliedSlot::Unchanged
        }
    };

    let paint_pick = match &seventv_paint {
        ClosetAppliedSlot::Cleared => Some(None),
        ClosetAppliedSlot::Set { id, .. } => Some(Some(id.as_str())),
        ClosetAppliedSlot::Unchanged => None,
    };
    let badge_pick = match &seventv_badge {
        ClosetAppliedSlot::Cleared => Some(None),
        ClosetAppliedSlot::Set { id, .. } => Some(Some(id.as_str())),
        ClosetAppliedSlot::Unchanged => None,
    };

    if paint_pick.is_some() || badge_pick.is_some() {
        resolver::note_own_pick(&user_id, paint_pick, badge_pick);
        if chat_row_view::enabled() {
            let view = if should_resolve_worn_from_fallback(
                inventory_loaded,
                &seventv_paint,
                &seventv_badge,
            ) {
                let worn = resolver::resolve(user_id.clone()).await;
                chat_row_view::worn_view(&worn.data.paints, &worn.data.badges)
            } else {
                post_apply_worn_view(&inventory, &seventv_paint, &seventv_badge)
            };
            let frame = chat_row_view::cosmetics_frame("", "twitch", &user_id, &view);
            crate::services::irc_service::post_frame_to_all(frame).await;
        }
    }

    let result = ClosetApplyResult {
        look_id: look.id,
        look_name: look.name,
        user_id,
        applied,
        skipped,
        failed,
        seventv_paint,
        seventv_badge,
        chat_color,
        twitch_badge,
        streamnook_badge,
    };

    let _ = app.emit(COSMETICS_CLOSET_APPLIED, &result);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::settings::{sanitize_cosmetic_looks, ClosetSeventvCosmetic};
    use serde_json::json;

    #[test]
    fn sanitize_normalizes_named_hex_and_coerces_twitch_clear() {
        let raw = CosmeticLook {
            id: "  look-a  ".into(),
            name: "  Cyber Look  ".into(),
            twitch_badge: ClosetChoice::Clear,
            seventv_badge: ClosetChoice::Clear,
            seventv_paint: ClosetChoice::Set(ClosetSeventvCosmetic {
                id: "  p1  ".into(),
                name: Some("  Neon  ".into()),
                image_url: Some("   ".into()),
            }),
            chat_color: ClosetChoice::Set("#1E90FF".into()),
            streamnook_badge: ClosetChoice::Clear,
            created_at_ms: 1,
            updated_at_ms: 2,
        };
        let clean = sanitize_cosmetic_look(raw).expect("valid look");
        assert_eq!(clean.id, "look-a");
        assert_eq!(clean.name, "Cyber Look");
        assert_eq!(clean.twitch_badge, ClosetChoice::Keep);
        assert_eq!(clean.seventv_badge, ClosetChoice::Clear);
        assert_eq!(
            clean.seventv_paint,
            ClosetChoice::Set(ClosetSeventvCosmetic {
                id: "p1".into(),
                name: Some("Neon".into()),
                image_url: None,
            })
        );
        assert_eq!(clean.chat_color, ClosetChoice::Set("dodger_blue".into()));
        assert_eq!(clean.streamnook_badge, ClosetChoice::Clear);

        let prime = CosmeticLook {
            chat_color: ClosetChoice::Set("#A1B2C3".into()),
            ..clean.clone()
        };
        assert_eq!(
            sanitize_cosmetic_look(prime).unwrap().chat_color,
            ClosetChoice::Set("#a1b2c3".into())
        );

        let cleared_color = CosmeticLook {
            chat_color: ClosetChoice::Clear,
            ..clean
        };
        assert_eq!(
            sanitize_cosmetic_look(cleared_color).unwrap().chat_color,
            ClosetChoice::Keep
        );
    }

    #[test]
    fn sanitize_caps_looks_and_dedupes_ids() {
        let looks: Vec<CosmeticLook> = (0..30)
            .map(|i| CosmeticLook {
                id: if i == 1 {
                    "id-0".into()
                } else {
                    format!("id-{i}")
                },
                name: format!("Look {i}"),
                twitch_badge: ClosetChoice::Keep,
                seventv_badge: ClosetChoice::Keep,
                seventv_paint: ClosetChoice::Keep,
                chat_color: ClosetChoice::Keep,
                streamnook_badge: ClosetChoice::Keep,
                created_at_ms: i as u64,
                updated_at_ms: i as u64,
            })
            .collect();
        let clean = sanitize_cosmetic_looks(looks);
        assert_eq!(clean.len(), MAX_CLOSET_LOOKS);
        assert_eq!(clean[0].id, "id-0");
        assert_eq!(clean[1].id, "id-2");
    }

    #[test]
    fn post_apply_worn_view_clears_without_falling_back_to_first_inventory_item() {
        let paint_a = json!({
            "id": "paint-a",
            "name": "Paint A",
            "selected": true,
            "data": {
                "layers": [{
                    "id": "l1",
                    "opacity": 1.0,
                    "ty": {
                        "__typename": "PaintLayerTypeSingleColor",
                        "color": { "hex": "#ff0000", "r": 255, "g": 0, "b": 0, "a": 255 }
                    }
                }],
                "shadows": []
            }
        });
        let paint_b = json!({
            "id": "paint-b",
            "name": "Paint B",
            "data": {
                "layers": [{
                    "id": "l2",
                    "opacity": 1.0,
                    "ty": {
                        "__typename": "PaintLayerTypeSingleColor",
                        "color": { "hex": "#00ff00", "r": 0, "g": 255, "b": 0, "a": 255 }
                    }
                }],
                "shadows": []
            }
        });
        let badge_a = json!({
            "id": "badge-a",
            "name": "Badge A",
            "selected": true,
            "images": [{ "url": "https://cdn.7tv.app/badge/badge-a/4x.webp", "mime": "image/webp", "scale": 4 }]
        });
        let inventory = resolver::UserCosmetics {
            paints: vec![paint_a, paint_b.clone()],
            badges: vec![badge_a],
            ..Default::default()
        };

        let cleared = post_apply_worn_view(
            &inventory,
            &ClosetAppliedSlot::Cleared,
            &ClosetAppliedSlot::Unchanged,
        );
        assert!(cleared.paint.is_none());
        assert_eq!(
            cleared.badge.as_ref().and_then(|b| b.id.as_deref()),
            Some("badge-a")
        );

        let swapped = post_apply_worn_view(
            &inventory,
            &ClosetAppliedSlot::Set {
                id: "paint-b".into(),
                def: Some(paint_b),
            },
            &ClosetAppliedSlot::Cleared,
        );
        assert_eq!(
            swapped.paint.as_ref().map(|p| p.id.as_str()),
            Some("paint-b")
        );
        assert!(swapped.badge.is_none());
    }

    #[test]
    fn reorder_vec_places_ordered_ids_first_and_keeps_remaining() {
        let mk = |id: &str| CosmeticLook {
            id: id.into(),
            name: id.into(),
            twitch_badge: ClosetChoice::Keep,
            seventv_badge: ClosetChoice::Keep,
            seventv_paint: ClosetChoice::Keep,
            chat_color: ClosetChoice::Keep,
            streamnook_badge: ClosetChoice::Keep,
            created_at_ms: 0,
            updated_at_ms: 0,
        };
        let list = vec![mk("a"), mk("b"), mk("c")];
        let next = reorder_vec(&list, &["c".into(), "a".into(), "c".into()]);
        let ids: Vec<&str> = next.iter().map(|l| l.id.as_str()).collect();
        assert_eq!(ids, vec!["c", "a", "b"]);
    }

    #[test]
    fn applied_slot_serializes_with_status_tag() {
        assert_eq!(
            serde_json::to_value(ClosetAppliedSlot::Unchanged).unwrap(),
            json!({ "status": "unchanged" })
        );
        assert_eq!(
            serde_json::to_value(ClosetAppliedSlot::Cleared).unwrap(),
            json!({ "status": "cleared" })
        );
        assert_eq!(
            serde_json::to_value(ClosetAppliedSlot::Set {
                id: "p1".into(),
                def: None
            })
            .unwrap(),
            json!({ "status": "set", "id": "p1" })
        );
    }

    #[test]
    fn should_resolve_worn_from_fallback_covers_transient_inventory_and_missing_defs() {
        let paint_def = Some(json!({ "id": "p1" }));
        let badge_def = Some(json!({ "id": "b1" }));

        assert!(should_resolve_worn_from_fallback(
            false,
            &ClosetAppliedSlot::Cleared,
            &ClosetAppliedSlot::Unchanged,
        ));
        assert!(should_resolve_worn_from_fallback(
            false,
            &ClosetAppliedSlot::Unchanged,
            &ClosetAppliedSlot::Set {
                id: "b1".into(),
                def: badge_def,
            },
        ));
        assert!(!should_resolve_worn_from_fallback(
            false,
            &ClosetAppliedSlot::Cleared,
            &ClosetAppliedSlot::Cleared,
        ));
        assert!(should_resolve_worn_from_fallback(
            true,
            &ClosetAppliedSlot::Set {
                id: "p1".into(),
                def: None,
            },
            &ClosetAppliedSlot::Unchanged,
        ));
        assert!(!should_resolve_worn_from_fallback(
            true,
            &ClosetAppliedSlot::Set {
                id: "p1".into(),
                def: paint_def,
            },
            &ClosetAppliedSlot::Unchanged,
        ));
    }
}
