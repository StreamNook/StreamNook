// HTTP_CLIENT below kept as a thin file-local alias for the shared client so
// existing `HTTP_CLIENT.clone()` call sites continue to work; the underlying
// instance is the global default in `crate::services::http`.
lazy_static::lazy_static! { static ref HTTP_CLIENT: reqwest::Client = crate::services::http::client().clone(); }

use crate::models::drops::*;
use crate::models::settings::AppState;
use crate::services::drops_auth_service::{DropsAuthService, DropsDeviceCodeInfo};
use crate::services::i18n::{t, t_args};
use log::{debug, error, warn};
use crate::rt::AppHandle;
use sn_i18n::FluentValue;
use tauri::{Emitter, Manager, State};

/// The Drops page model (services/drops_overview.rs): campaigns joined with
/// live progress and the inventory, per game, with ownership worked out.
///
/// `reuse_campaigns` rebuilds from the cached campaigns (after a claim, which
/// only moves a reward into the inventory); otherwise campaigns are loaded
/// first, since that load is what refreshes the live progress map, and new
/// campaigns in favourite games are announced.
#[tauri::command]
pub async fn get_drops_overview(
    app: AppHandle,
    state: State<'_, AppState>,
    reuse_campaigns: bool,
) -> Result<crate::services::drops_overview::DropsOverview, String> {
    Ok(build_drops_overview(&app, &state, reuse_campaigns, !reuse_campaigns).await)
}

/// The last Drops page model built for this Drops sign-in, at any age, or None
/// before the first. Answers at once (no drops lock, no network): the page
/// draws it on open and calls `get_drops_overview` behind it for fresh numbers.
#[tauri::command]
pub fn get_cached_drops_overview() -> Option<crate::services::drops_overview::DropsOverview> {
    crate::services::drops_overview::last()
}

/// Build the Drops page model a little after start-up, so even the first open
/// of the Drops page draws at once. Quiet: no new-campaign announcements (the
/// page's own read makes those), and nothing at all without a Drops sign-in.
#[cfg(desktop)]
pub fn warm_drops_overview(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        // Off the start-up path: chat, the player and Home come first.
        tokio::time::sleep(std::time::Duration::from_secs(45)).await;
        if crate::services::drops_overview::last().is_some() || !DropsAuthService::is_authenticated().await {
            return;
        }
        let Some(state) = app.try_state::<AppState>() else { return };
        let _ = build_drops_overview(&app, &state, false, false).await;
    });
}

/// The Drops page model, kept as the one the page opens on next time.
/// `announce` posts new campaigns in favourite games (the page's own reads).
pub(crate) async fn build_drops_overview(
    app: &AppHandle,
    state: &AppState,
    reuse_campaigns: bool,
    announce: bool,
) -> crate::services::drops_overview::DropsOverview {
    use crate::services::drops_overview;

    let epoch = DropsAuthService::token_epoch();
    let seq = drops_overview::next_build();
    let started = std::time::Instant::now();
    let gather = async {
        let drops_service = state.drops_service.lock().await;
        let locked_ms = started.elapsed().as_millis();
        let cached = if reuse_campaigns {
            drops_service.cached_campaigns_snapshot().await
        } else {
            None
        };
        // Campaigns and inventory are independent reads; fetch them together.
        // Only record a fetch timestamp when campaigns came from the bounded
        // cached/fresh read (not an unbounded reuse_campaigns snapshot after a
        // claim), so inventory reconciliation never demotes newly-launched
        // campaigns against a stale snapshot (SN-725).
        let campaigns = async {
            match cached {
                Some(campaigns) => Some((campaigns, None)),
                None => match drops_service.get_all_active_campaigns_cached_with_ts().await {
                    Ok((campaigns, fetched_at)) => Some((campaigns, Some(fetched_at))),
                    Err(e) => {
                        log::warn!("[Drops] overview: campaign list failed: {}", e);
                        None
                    }
                },
            }
        };
        let (campaigns, inventory) =
            tokio::join!(campaigns, drops_service.fetch_inventory_with_fallback());
        let (inventory, inventory_stale) = match inventory {
            Ok((inv, stale)) => (Some(inv), stale),
            Err(e) => {
                log::warn!("[Drops] overview: inventory failed: {}", e);
                (None, false)
            }
        };
        let statistics = Some(drops_service.get_statistics().await);
        let progress = drops_service.get_drop_progress().await;
        let favorites = drops_service.get_settings().await.favorite_games;
        (campaigns, statistics, inventory, inventory_stale, progress, favorites, locked_ms)
    };
    // Rewards this account cannot earn yet: evolution stages Twitch reports in
    // progress (Gengar filling up without Gastly), and tiers Twitch holds
    // behind their campaign's other rewards (the Golden Iguana read as Ready).
    let ((campaigns, statistics, inventory, inventory_stale, progress, favorites, locked_ms), known, locked) = tokio::join!(
        gather,
        drops_overview::badge_titles(),
        crate::services::evolution::locked_rewards(app)
    );
    log::debug!(
        "[Drops] overview in {} ms (waited {} ms for the drops lock)",
        started.elapsed().as_millis(),
        locked_ms
    );

    // A read that failed (Twitch hiccup, offline) is not the page's new truth:
    // the last whole model stays, so a refresh never blanks the page, is never
    // kept for the next open, and never resets the favourites' seen list (an
    // empty list there made the next good read announce every campaign).
    let (campaigns_ok, inventory_ok) = (campaigns.is_some(), inventory.is_some());
    let complete = campaigns_ok && inventory_ok;
    let (campaigns, campaigns_fetched_at) = campaigns.unwrap_or_else(|| (Vec::new(), None));
    let build = || {
        let mut built = drops_overview::overview_with_campaigns_fetched_at(
            &campaigns,
            campaigns_fetched_at,
            progress,
            inventory,
            statistics,
            known,
            &locked,
        );
        built.favorite_games = favorites.clone();
        built.inventory_stale = inventory_stale;
        built
    };
    if !complete {
        return drops_overview::for_incomplete_read(drops_overview::last(), campaigns_ok, inventory_ok, build);
    }
    let overview = build();
    if announce {
        let show = state
            .settings
            .lock()
            .map(|s| s.live_notifications.show_favorite_drops_notifications)
            .unwrap_or(false);
        drops_overview::announce_new_favorite_campaigns(app, &overview.games, &favorites, show);
    }
    drops_overview::remember(epoch, seq, &overview);
    overview
}

/// The phones' Drops segment (services/rewards_drops.rs): in progress,
/// available now and recently earned, grouped by game, every line worked out.
/// `refresh` reads Twitch again; otherwise the last read is re-filtered.
#[tauri::command]
pub async fn get_rewards_drops(
    state: State<'_, AppState>,
    query: Option<String>,
    refresh: bool,
) -> Result<crate::services::rewards_drops::RewardsDrops, String> {
    Ok(crate::services::rewards_drops::get(&state.drops_service, query.as_deref().unwrap_or(""), refresh).await)
}

/// The drop being earned on the watched stream, for the phones' bar in the
/// player (services/watch_drop.rs). None when there is nothing to show; the
/// inventory is only read when a campaign counts on this channel.
#[tauri::command]
pub async fn get_watch_drop(
    state: State<'_, AppState>,
    channel_id: Option<String>,
    login: String,
    game_id: Option<String>,
    game_name: Option<String>,
) -> Result<Option<crate::services::watch_drop::WatchDrop>, String> {
    Ok(crate::services::watch_drop::get(
        &state.drops_service,
        channel_id.as_deref().unwrap_or(""),
        &login,
        game_id.as_deref().unwrap_or(""),
        game_name.as_deref().unwrap_or(""),
    )
    .await)
}

/// What the account can earn on the channel it is earning on, for chat's
/// drops bar and drawer and the title-bar badge (services/watch_drops.rs). A
/// pure read: `watch-drops://changed` carries every later change.
#[tauri::command]
pub fn get_watch_drops() -> crate::services::watch_drops::WatchDropsSnapshot {
    crate::services::watch_drops::current()
}

/// Tuck chat's drops lip away into a thin line, or bring it back. Rust brings
/// it back on its own when something is worth showing.
#[tauri::command]
pub fn set_drops_lip_hidden(hidden: bool) {
    crate::services::watch_drops::set_lip_hidden(hidden);
}

/// The farmed stream stalled: true for exactly one caller per episode, so a
/// popout or a reloaded window never acts on it twice.
#[tauri::command]
pub fn ack_drop_stall(episode: u64) -> bool {
    crate::services::watch_drops::ack_stall(episode)
}

#[tauri::command]
pub async fn get_drops_settings(state: State<'_, AppState>) -> Result<DropsSettings, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_settings().await)
}

/// Announced after every drops-settings save with the whole saved settings. The
/// Drops center refreshes from it, and a drops-automation plugin forwards it to
/// its engine, so no surface keeps acting on an older copy.
pub const DROPS_SETTINGS_UPDATED_EVENT: &str = "drops-settings-updated";

/// Serializes drops-settings saves, so a patch's read-modify-write cannot
/// interleave with another save and lose its keys.
pub(crate) static DROPS_SETTINGS_WRITE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[tauri::command]
pub async fn update_drops_settings(
    app: AppHandle,
    settings: DropsSettings,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let _write = DROPS_SETTINGS_WRITE.lock().await;
    apply_drops_settings(&app, &state, settings, None).await
}

/// Changes only the named top-level drops settings, applied onto the copy Rust
/// holds, and returns the result. A surface holding an older copy (the Drops
/// center, while the Autopilot page saved something) would otherwise send it
/// back whole and revert the other surface's change.
#[tauri::command]
pub async fn patch_drops_settings(
    app: AppHandle,
    patch: serde_json::Map<String, serde_json::Value>,
    state: State<'_, AppState>,
) -> Result<DropsSettings, String> {
    let _write = DROPS_SETTINGS_WRITE.lock().await;
    let current = state.drops_service.lock().await.get_settings().await;
    let next = apply_drops_patch(&current, patch)?;
    apply_drops_settings(&app, &state, next, None).await?;
    // The stored copy, not the patch result: `told_keep_running` is Rust's own,
    // and a patch may have named it.
    Ok(state.drops_service.lock().await.get_settings().await)
}

fn apply_drops_patch(
    current: &DropsSettings,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<DropsSettings, String> {
    let touches_priority = patch.contains_key("priority_games");
    let touches_excluded = patch.contains_key("excluded_games");
    let mut value = serde_json::to_value(current).map_err(|e| e.to_string())?;
    let fields = value
        .as_object_mut()
        .ok_or_else(|| "drops settings did not serialize to an object".to_string())?;
    for (key, v) in patch {
        fields.insert(key, v);
    }
    let mut next: DropsSettings =
        serde_json::from_value(value).map_err(|e| format!("Invalid drops settings change: {e}"))?;
    // Keep priority_games and excluded_games mutually exclusive (SN-633):
    // adding a game to priority removes it from excluded, and vice versa.
    if touches_priority && !touches_excluded {
        let prio: std::collections::HashSet<String> =
            next.priority_games.iter().map(|g| g.to_lowercase()).collect();
        next.excluded_games.retain(|g| !prio.contains(&g.to_lowercase()));
    } else if touches_excluded && !touches_priority {
        let excl: std::collections::HashSet<String> =
            next.excluded_games.iter().map(|g| g.to_lowercase()).collect();
        next.priority_games.retain(|g| !excl.contains(&g.to_lowercase()));
    } else if touches_priority && touches_excluded {
        let excl: std::collections::HashSet<String> =
            next.excluded_games.iter().map(|g| g.to_lowercase()).collect();
        next.priority_games.retain(|g| !excl.contains(&g.to_lowercase()));
    }
    Ok(next)
}

/// The one way drops settings are saved: the drops service, the main settings,
/// disk, the realtime points socket, the plugin hand-off, the event and, on
/// desktop, the Missing badges background mode (autostart and tray).
///
/// It never takes `DROPS_SETTINGS_WRITE`: every caller holds it across its own
/// read-modify-write and this call (the two drops commands, a settings import,
/// a backup restore, `background_mode::mark_told`), so saves cannot interleave.
/// `told_keep_running` is Rust's own: whatever the caller sent is replaced by
/// the stored value, unless `told_override` names one (only `mark_told` does).
pub async fn apply_drops_settings(
    app: &AppHandle,
    state: &AppState,
    mut next: DropsSettings,
    told_override: Option<bool>,
) -> Result<(), String> {
    // Update the in-memory drops service settings, keeping the copy it held for
    // the background-mode hook below.
    let previous = {
        let drops_service = state.drops_service.lock().await;
        let previous = drops_service.get_settings().await;
        next.told_keep_running = told_override.unwrap_or(previous.told_keep_running);
        drops_service.update_settings(next.clone()).await;
        previous
    };

    // Also persist to the main settings file so changes survive app restart
    {
        let mut app_settings = state.settings.lock().map_err(|e| e.to_string())?;
        app_settings.drops = next.clone();
    }

    // Flush synchronously to disk so toggling automation / channel points
    // farming off right before exit is never lost to the 2s debounce (SN-534).
    let settings_to_save = {
        let app_settings = state.settings.lock().map_err(|e| e.to_string())?;
        app_settings.clone()
    };
    crate::commands::settings::write_settings_to_disk_sync(&settings_to_save)?;

    // Keep the realtime points socket in line with the automation master toggle so
    // the plugin's background earns start (or stop) producing channel-points
    // notifications immediately, without waiting for a relaunch. No-op when the
    // flag is unchanged.
    state
        .background_service
        .lock()
        .await
        .set_automation_active(next.auto_claim_channel_points)
        .await;

    let _ = app.emit(DROPS_SETTINGS_UPDATED_EVENT, &next);
    state.plugin_host.push_drops_settings();
    #[cfg(desktop)]
    {
        if previous.pause_for_watched_drops != next.pause_for_watched_drops {
            state.watch_heartbeat.wake_follow();
            let app_clone = app.clone();
            tauri::async_runtime::spawn(async move {
                crate::plugin_host::events::push_viewer_watching(&app_clone, false).await;
            });
        }
        crate::services::background_mode::on_drops_settings_saved(app, &previous, &next);
    }
    #[cfg(not(desktop))]
    let _ = previous;
    Ok(())
}

#[tauri::command]
pub async fn get_active_drop_campaigns(
    state: State<'_, AppState>,
) -> Result<Vec<DropCampaign>, String> {
    let drops_service = state.drops_service.lock().await;
    // Use cached version to avoid excessive API calls when UI opens
    drops_service
        .get_all_active_campaigns_cached()
        .await
        .map_err(|e| e.to_string())
}

/// Games for a game picker: the ones running drops now first, then Twitch's
/// category search. Names come back exactly as Twitch writes them, which is
/// what a games list must hold for a drop campaign to match it.
#[tauri::command]
pub async fn suggest_drop_games(
    query: String,
    limit: u32,
    state: State<'_, AppState>,
) -> Result<Vec<crate::services::game_suggest::GameSuggestion>, String> {
    // Every drop game that matches is listed (an empty query lists them all);
    // `limit` caps the whole list, Twitch's search adds at most 25 more.
    let limit = limit.clamp(1, 300);
    let drop_games = drop_games(&state).await;
    let searched = if query.trim().chars().count() >= 2 {
        crate::services::twitch_service::TwitchService::search_categories(query.trim(), 25)
            .await
            .unwrap_or_default()
            .into_iter()
            .map(|c| crate::services::game_suggest::GameSuggestion {
                box_art_url: crate::services::game_suggest::sized_box_art(&c.box_art_url),
                id: c.id,
                name: c.name,
                drop_campaigns: 0,
            })
            .collect()
    } else {
        Vec::new()
    };
    Ok(crate::services::game_suggest::rank(&query, &drop_games, searched, limit as usize))
}

/// The games a saved list names, in its order, with art and drop counts, so a
/// picker can draw what is already picked. A name that is neither a drop game
/// nor a Twitch category comes back with no id.
#[tauri::command]
pub async fn describe_games(
    names: Vec<String>,
    state: State<'_, AppState>,
) -> Result<Vec<crate::services::game_suggest::GameSuggestion>, String> {
    let drop_games = drop_games(&state).await;
    let unmatched: Vec<String> = names
        .iter()
        .filter(|n| !drop_games.iter().any(|g| g.name.eq_ignore_ascii_case(n)))
        .cloned()
        .collect();
    let found: Vec<_> = if unmatched.is_empty() {
        Vec::new()
    } else {
        crate::services::twitch_service::TwitchService::categories_by_name(&unmatched)
            .await
            .unwrap_or_default()
            .iter()
            .filter_map(category_suggestion)
            .collect()
    };
    Ok(crate::services::game_suggest::describe(&names, &drop_games, &found))
}

/// Every game running drop campaigns now, one entry each, with the box art
/// Twitch lists on its campaigns. Both of Twitch's drop lists count: a
/// campaign without a category of its own (the Pokémon balls) is listed under
/// the name the engine matches it by. Reads the campaign cache as it is, so a
/// picker never refreshes the live progress the title bar shows; only an empty
/// cache is filled.
async fn drop_games(state: &State<'_, AppState>) -> Vec<crate::services::game_suggest::GameSuggestion> {
    use crate::services::game_suggest::{sized_box_art, GameSuggestion};
    let campaigns = {
        let drops_service = state.drops_service.lock().await;
        match drops_service.cached_campaigns_snapshot().await {
            Some(c) if !c.is_empty() => c,
            _ => match drops_service.fetch_all_active_campaigns_from_api().await {
                Ok(c) => {
                    drops_service.prime_campaign_cache(&c).await;
                    c
                }
                Err(_) => Vec::new(),
            },
        }
    };
    let mut games: Vec<GameSuggestion> = Vec::new();
    for c in campaigns.iter().filter(|c| !c.game_name.trim().is_empty()) {
        let existing = games.iter_mut().find(|g| {
            if !c.game_id.is_empty() {
                g.id == c.game_id
            } else {
                g.name.eq_ignore_ascii_case(&c.game_name)
            }
        });
        match existing {
            Some(g) => {
                g.drop_campaigns += 1;
                if g.box_art_url.is_empty() {
                    g.box_art_url = sized_box_art(&c.image_url);
                }
            }
            None => games.push(GameSuggestion {
                // A category-less campaign's game_id only groups it for
                // display; it still needs an id here to read as a real game.
                id: if c.game_id.is_empty() { c.id.clone() } else { c.game_id.clone() },
                name: c.game_name.clone(),
                box_art_url: sized_box_art(&c.image_url),
                drop_campaigns: 1,
            }),
        }
    }
    games
}

/// A Helix category (`{id, name, box_art_url}`) as a suggestion.
fn category_suggestion(v: &serde_json::Value) -> Option<crate::services::game_suggest::GameSuggestion> {
    Some(crate::services::game_suggest::GameSuggestion {
        id: v.get("id")?.as_str()?.to_string(),
        name: v.get("name")?.as_str()?.to_string(),
        box_art_url: crate::services::game_suggest::sized_box_art(
            v.get("box_art_url").and_then(|u| u.as_str()).unwrap_or_default(),
        ),
        drop_campaigns: 0,
    })
}

/// Re-fetch active campaigns to pick up a fresh `is_account_connected` after the user connects
/// their account, bypassing the 5-minute cache. Deliberately does NOT run the progress-map sync
/// (unlike `get_active_drop_campaigns`), so a connection refresh can't snap live automation
/// progress backward; it only re-primes the campaign cache so later opens stay consistent.
#[tauri::command]
pub async fn refresh_drops_connection_status(
    state: State<'_, AppState>,
) -> Result<Vec<DropCampaign>, String> {
    let drops_service = state.drops_service.lock().await;
    let campaigns = drops_service
        .fetch_all_active_campaigns_from_api()
        .await
        .map_err(|e| e.to_string())?;
    drops_service.prime_campaign_cache(&campaigns).await;
    Ok(campaigns)
}

#[tauri::command]
pub async fn get_drops_inventory(state: State<'_, AppState>) -> Result<InventoryResponse, String> {
    let drops_service = state.drops_service.lock().await;
    drops_service
        .fetch_inventory_with_fallback()
        .await
        .map(|(inv, _)| inv)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_drop_progress(state: State<'_, AppState>) -> Result<Vec<DropProgress>, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_drop_progress().await)
}

/// Which of these channels are currently offering the campaign, straight from
/// Twitch. The channel picker uses it so an allow-listed streamer is offered
/// when Twitch says the drop is earnable there and hidden when it isn't.
#[tauri::command]
pub async fn get_campaign_eligible_channels(
    campaign_id: String,
    channel_ids: Vec<String>,
    state: State<'_, AppState>,
) -> Result<Vec<String>, String> {
    let drops_service = state.drops_service.lock().await;
    drops_service
        .campaign_eligible_channels(&campaign_id, &channel_ids)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn claim_drop(
    app_handle: crate::rt::AppHandle,
    drop_id: String,
    drop_instance_id: Option<String>,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let outcome = {
        let drops_service = state.drops_service.lock().await;
        drops_service
            .claim_drop(&drop_id, drop_instance_id.as_deref())
            .await
            .map_err(|e| e.to_string())?
    };
    crate::services::watch_drops::claimed(
        &drop_id,
        crate::services::drops_service::on_claim_outcome(outcome),
        chrono::Utc::now(),
        false,
    );
    // A claimed reward can be a badge; the missing-badges list should drop it now.
    crate::services::badge_standing::collection_may_have_changed(&app_handle);
    crate::services::emote_standing::rewards_may_have_changed();
    // The claim went through, so the drops count the accolades read has moved.
    crate::services::own_accolades::poke(crate::services::own_accolades::Poke::DropClaim);
    Ok(match outcome {
        crate::services::drops_service::ClaimOutcome::Claimed => "claimed",
        crate::services::drops_service::ClaimOutcome::AlreadyClaimed => "already_claimed",
    }
    .to_string())
}

#[tauri::command]
pub async fn check_channel_points(
    channel_id: String,
    channel_name: String,
    state: State<'_, AppState>,
) -> Result<Option<ChannelPointsClaim>, String> {
    let drops_service = state.drops_service.lock().await;
    drops_service
        .check_channel_points(&channel_id, &channel_name)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn claim_channel_points(
    channel_id: String,
    channel_name: String,
    claim_id: String,
    app: AppHandle,
) -> Result<BonusClaimResult, String> {
    // A click on the chest button. Automatic claims take the same path from
    // services::watched_chest, which also reports the claim.
    crate::services::watched_chest::claim(&app, &channel_id, &channel_name, &claim_id).await
}

#[tauri::command]
pub async fn get_drops_statistics(state: State<'_, AppState>) -> Result<DropsStatistics, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_statistics().await)
}

#[tauri::command]
pub async fn get_claimed_drops(state: State<'_, AppState>) -> Result<Vec<ClaimedDrop>, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_claimed_drops().await)
}

#[tauri::command]
pub async fn get_channel_points_history(
    state: State<'_, AppState>,
) -> Result<Vec<ChannelPointsClaim>, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_channel_points_history().await)
}

#[tauri::command]
pub async fn get_channel_points_balance(
    channel_id: String,
    state: State<'_, AppState>,
) -> Result<Option<ChannelPointsBalance>, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_channel_points_balance(&channel_id).await)
}

#[tauri::command]
pub async fn get_all_channel_points_balances(
    state: State<'_, AppState>,
) -> Result<Vec<ChannelPointsBalance>, String> {
    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_all_channel_points_balances().await)
}

/// Record the live balance the chat widget reads when you open a channel, so
/// the leaderboard and points accolades have an accurate figure immediately
/// instead of waiting for the realtime socket's first watch-time earn.
#[tauri::command]
pub async fn record_channel_points_balance(
    channel_id: String,
    channel_name: String,
    balance: i32,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let drops_service = state.drops_service.lock().await;
    drops_service
        .update_channel_points_balance(&channel_id, &channel_name, balance)
        .await;
    Ok(())
}

lazy_static::lazy_static! {
    static ref LAST_BALANCES_REFRESH: std::sync::Mutex<Option<std::time::Instant>> =
        std::sync::Mutex::new(None);
}

/// Query the channel-points balance of EVERY followed channel (live or not) and
/// populate the shared store, so the leaderboard and the points accolades show
/// your full holdings without opening each channel one by one. Balance is
/// account state queried by login, so nothing has to be live. Throttled to once
/// per 30s unless `force`, to absorb rapid remounts. Returns the full store.
#[tauri::command]
pub async fn refresh_followed_channel_points(
    force: Option<bool>,
    state: State<'_, AppState>,
) -> Result<Vec<ChannelPointsBalance>, String> {
    use crate::services::twitch_service::TwitchService;

    const REFRESH_THROTTLE: std::time::Duration = std::time::Duration::from_secs(30);
    if !force.unwrap_or(false) {
        let recent = LAST_BALANCES_REFRESH
            .lock()
            .ok()
            .and_then(|g| *g)
            .map(|last| last.elapsed() < REFRESH_THROTTLE)
            .unwrap_or(false);
        if recent {
            let drops_service = state.drops_service.lock().await;
            return Ok(drops_service.get_all_channel_points_balances().await);
        }
    }

    // The same credentials a chat's own balance read tries, in the same order:
    // the Drops token under its Android client, then the twitch.tv session under
    // the web client. With the session only, the board still covers every
    // followed channel instead of just the chats opened since start-up.
    let mut credentials: Vec<(&str, String)> = Vec::new();
    if let Ok(token) = DropsAuthService::get_token().await {
        credentials.push((env!("TWITCH_ANDROID_CLIENT_ID"), token));
    }
    let session = tokio::time::timeout(std::time::Duration::from_secs(2), state.twitch_auth.get_token()).await;
    if let Ok(Ok(token)) = session {
        if !token.is_empty() {
            credentials.push((crate::services::auth_proxy::TWITCH_WEB_CLIENT_ID, token));
        }
    }
    if credentials.is_empty() {
        return Err("Not signed in to Twitch".to_string());
    }

    // Drain the full followed list (live or offline): (login, channel_id).
    let mut channels: Vec<(String, String)> = Vec::new();
    let mut cursor: Option<String> = None;
    loop {
        match TwitchService::get_all_followed_channels(100, cursor.clone()).await {
            Ok((page, next)) => {
                for s in page {
                    if !s.user_login.is_empty() && !s.user_id.is_empty() {
                        channels.push((s.user_login, s.user_id));
                    }
                }
                match next {
                    Some(c) => cursor = Some(c),
                    None => break,
                }
            }
            Err(e) => return Err(format!("Failed to list followed channels: {}", e)),
        }
    }

    // Batched 35 operations per request (Twitch GQL's per-batch ceiling), through
    // the same persisted query and client the rewards menu reads balances with.
    // Collect off-lock so the network walk never stalls chat/automation, which also
    // hold the drops service mutex.
    let mut found: Vec<(String, String, i32)> = Vec::new(); // (channel_id, login, balance)
    let mut preferred_cred = 0usize;
    let mut answered_batches = 0usize;
    for chunk in channels.chunks(crate::services::twitch_limits::GQL_MAX_BATCHED_OPERATIONS) {
        let logins: Vec<String> = chunk.iter().map(|(login, _)| login.clone()).collect();
        // A batch that was refused, or where not one channel was answered (a
        // dead token answers `{"data":{}}` or public channels with `self: null`),
        // goes to the next credential. Remember whichever credential worked so
        // later chunks do not burn requests on a dead first token.
        let mut answered = None;
        for offset in 0..credentials.len() {
            let idx = (preferred_cred + offset) % credentials.len();
            let (client_id, token) = &credentials[idx];
            match points_balances_batch_as(client_id, token, &logins).await {
                Ok(b) if b.iter().any(|(_, balance)| balance.is_some()) => {
                    preferred_cred = idx;
                    answered = Some(b);
                    break;
                }
                Ok(_) => warn!("[ChannelPoints] balance batch of {} channels: nothing answered", chunk.len()),
                Err(e) => warn!("[ChannelPoints] balance batch of {} channels: {}", chunk.len(), e),
            }
        }
        let Some(balances) = answered else {
            error!("[ChannelPoints] balance batch of {} channels failed with every sign-in", chunk.len());
            continue;
        };
        answered_batches += 1;
        for ((login, balance), (_, channel_id)) in balances.into_iter().zip(chunk) {
            if let Some(bal) = balance.filter(|b| *b > 0) {
                found.push((channel_id.clone(), login, bal.min(i32::MAX as u64) as i32));
            }
        }
    }

    {
        let drops_service = state.drops_service.lock().await;
        for (channel_id, login, balance) in &found {
            drops_service
                .update_channel_points_balance(channel_id, login, *balance)
                .await;
        }
    }

    if channels.is_empty() || answered_batches > 0 {
        if let Ok(mut g) = LAST_BALANCES_REFRESH.lock() {
            *g = Some(std::time::Instant::now());
        }
    }

    let drops_service = state.drops_service.lock().await;
    Ok(drops_service.get_all_channel_points_balances().await)
}

/// Shared active-channel chokepoint: points the parity heartbeat at the
/// channel now on screen and forwards the matching stream event to plugins.
/// Every caller of start/update monitoring funnels through here, including
/// MultiNook's focused tile (`watch_session::set_grid_focus`).
async fn report_active_channel(state: &State<'_, AppState>, channel_id: &str, login: &str) {
    let previous = state
        .watch_heartbeat
        .set_target(channel_id.to_string(), login.to_string())
        .await;
    let kind = match previous.as_deref() {
        None => "start",
        Some(prev) if prev != channel_id => "change",
        _ => return, // same channel re-registered; nothing changed
    };
    let _ = state
        .plugin_host
        .report_stream_event(
            kind,
            Some(channel_id.to_string()),
            Some(login.to_string()),
            None,
        )
        .await;
    // Follow the on-screen channel with the realtime socket so its bonus chest
    // surfaces instantly and its predictions come through.
    state
        .background_service
        .lock()
        .await
        .set_watched_channel(channel_id.to_string(), login.to_string())
        .await;
}

/// A window pointing drops monitoring at its channel. It runs under the lock
/// every move of earning runs under, and does nothing once main is gone, so a
/// late call from a closing window cannot re-aim what the main teardown just
/// stopped. No Rust code calls this command: Rust uses `monitor_watched_channel`,
/// which takes no lock (its callers already hold it).
#[tauri::command]
pub async fn start_drops_monitoring(
    channel_id: String,
    channel_name: String,
    app_handle: AppHandle,
) -> Result<(), String> {
    let _aim = crate::services::watch_start::earning_aim().await;
    #[cfg(desktop)]
    if !crate::services::window_visibility::window_open(&app_handle, "main") {
        return Ok(());
    }
    monitor_watched_channel(&app_handle, channel_id, channel_name).await;
    Ok(())
}

/// Point drops monitoring and the active-channel chokepoint at a channel
/// now on screen. `start_drops_monitoring`, for callers inside Rust.
pub async fn monitor_watched_channel(app: &AppHandle, channel_id: String, login: String) {
    let state = app.state::<AppState>();
    {
        let drops_service = state.drops_service.lock().await;
        drops_service
            .start_monitoring(channel_id.clone(), login.clone(), app.clone())
            .await;
    }
    report_active_channel(&state, &channel_id, &login).await;
}

#[tauri::command]
pub async fn stop_drops_monitoring(state: State<'_, AppState>) -> Result<(), String> {
    stop_monitoring_for(&state).await;
    Ok(())
}

/// `stop_drops_monitoring` for Rust code holding only the app handle (the main
/// teardown). Nothing to stop when the app state is not registered.
pub async fn stop_drops_monitoring_inner(app: &AppHandle) {
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    stop_monitoring_for(&state).await;
}

/// What stopping drops monitoring does, on the state itself: the monitor, the
/// heartbeat target (reported to the plugin host), the realtime channel.
async fn stop_monitoring_for(state: &AppState) {
    {
        let drops_service = state.drops_service.lock().await;
        drops_service.stop_monitoring().await;
    }
    if let Some(prev) = state.watch_heartbeat.clear_target().await {
        let _ = state
            .plugin_host
            .report_stream_event("stop", Some(prev), None, None)
            .await;
    }
    state
        .background_service
        .lock()
        .await
        .clear_watched_channel()
        .await;
}

#[tauri::command]
pub async fn update_monitoring_channel(
    channel_id: String,
    channel_name: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    {
        let drops_service = state.drops_service.lock().await;
        drops_service
            .update_current_channel(channel_id.clone(), channel_name.clone())
            .await;
    }
    report_active_channel(&state, &channel_id, &channel_name).await;
    Ok(())
}

/// What a player's video is doing, for the earning gate
/// (services/earning_gate.rs): `playing`, `paused`, `paused_now`, `hidden` or
/// `teardown`. `slot` names a MultiNook tile's player instead of the main one.
#[tauri::command]
pub async fn report_player_state(
    app: AppHandle,
    window: crate::rt::Window,
    state: String,
    slot: Option<String>,
) -> Result<(), String> {
    let parsed = crate::services::earning_gate::PlayerState::parse(&state)
        .ok_or_else(|| format!("Unknown player state: {state}"))?;
    crate::services::earning_gate::report(&app, window.label(), slot, parsed);
    Ok(())
}

// Drops Authentication commands

/// Connect Drops: Twitch's approval in the platform's sign-in sheet, which
/// follow and channel points ride on too. True once the grant is stored (at
/// once when it already is); false when the person closed the sheet.
#[tauri::command]
pub async fn connect_twitch_approval() -> Result<bool, String> {
    crate::services::twitch_approval::ensure()
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn start_drops_device_flow() -> Result<DropsDeviceCodeInfo, String> {
    DropsAuthService::start_device_flow()
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn poll_drops_token(
    app: AppHandle,
    device_code: String,
    interval: u64,
    expires_in: u64,
) -> Result<String, String> {
    let token = DropsAuthService::poll_for_token(&device_code, interval, expires_in)
        .await
        .map_err(|e| e.to_string())?;
    // Dismiss the in-app drops login overlay the instant we have the token, so it
    // doesn't linger after the user authorizes. (Desktop-only overlay; mobile logs
    // in via device-code with no popup window to dismiss.)
    #[cfg(desktop)]
    crate::commands::twitch::dismiss_login_overlay(&app, "drops-login");
    Ok(token)
}

#[tauri::command]
pub async fn drops_logout() -> Result<(), String> {
    DropsAuthService::logout().await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn is_drops_authenticated() -> Result<bool, String> {
    Ok(DropsAuthService::is_authenticated().await)
}

#[tauri::command]
pub async fn validate_drops_token() -> Result<bool, String> {
    DropsAuthService::validate_token()
        .await
        .map_err(|e| e.to_string())
}

/// Live streams in any of a drop's qualifying categories, most-watched first:
/// where a drop that counts in several categories can be watched.
#[tauri::command]
pub async fn get_streams_in_categories(
    state: State<'_, AppState>,
    category_ids: Vec<String>,
    limit: u32,
) -> Result<Vec<crate::models::stream::TwitchStream>, String> {
    crate::services::twitch_service::TwitchService::get_streams_in_categories(
        &state,
        &category_ids,
        limit.clamp(1, 100),
    )
    .await
    .map_err(|e| e.to_string())
}

#[cfg(not(target_os = "ios"))]
#[tauri::command]
pub async fn open_drop_details(app_handle: AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;

    app_handle
        .opener()
        .open_url(url, None::<String>)
        .map_err(|e| format!("Failed to open drops details: {}", e))
}

#[cfg(target_os = "ios")]
#[tauri::command]
pub async fn open_drop_details(_app_handle: AppHandle, url: String) -> Result<(), String> {
    crate::ios_ffi::open_url(&url)
}

/// The prediction card for a channel a shell just opened (`{ channel_id,
/// view }`, view null when none runs). `channel_login` lets Rust word it in
/// the channel's points name.
#[tauri::command]
pub async fn get_channel_prediction(
    channel_id: String,
    channel_login: Option<String>,
) -> crate::services::predictions::PredictionPush {
    crate::services::predictions::current(channel_id.trim(), channel_login.as_deref()).await
}

/// What a bet of `amount` (digits as typed) on `outcome_id` would say: the
/// clamped amount, the button, the confirm's words. Spends nothing.
#[tauri::command]
pub async fn prediction_bet(
    channel_id: String,
    outcome_id: String,
    amount: Option<String>,
) -> Option<crate::services::predictions::BetView> {
    crate::services::predictions::bet(channel_id.trim(), &outcome_id, amount.as_deref()).await
}

/// The confirm's yes: put `amount` channel points on `outcome_id`.
#[tauri::command]
pub async fn predict(
    channel_id: String,
    outcome_id: String,
    amount: i64,
) -> crate::services::predictions::PredictOutcome {
    crate::services::predictions::predict(channel_id.trim(), &outcome_id, amount).await
}

/// The top of a chat column: which of the poll, prediction and drop cards show, the one
/// that is open, and the most height they may take (`services/chat_top_stack.rs`).
#[tauri::command]
pub fn chat_top_stack(
    request: crate::services::chat_top_stack::StackRequest,
) -> crate::services::chat_top_stack::StackLayout {
    crate::services::chat_top_stack::layout(&request)
}

/// The widget dock beside the picture on a large window: where each docked widget draws, what
/// folded, the "Add a widget" row, a live card's takeover and the gallery
/// (`services/watch_dock.rs`).
#[tauri::command]
pub fn watch_dock_layout(
    request: crate::services::watch_dock::DockRequest,
) -> crate::services::watch_dock::DockLayout {
    crate::services::watch_dock::layout(&request)
}

/// The widget list after one change the viewer made (add, remove, resize, move, reset); the
/// phones write the answer to `watch_dock.widgets` whole.
#[tauri::command]
pub fn watch_dock_edit(
    widgets: Option<Vec<crate::services::watch_dock::DockWidget>>,
    edit: crate::services::watch_dock::DockEdit,
) -> Vec<crate::services::watch_dock::DockWidget> {
    crate::services::watch_dock::edit(widgets.as_deref(), &edit)
}

/// The poll card for `channel_id` now, read from Twitch when Rust has none,
/// and followed until the poll ends (`poll-state` pushes).
#[tauri::command]
pub async fn watch_channel_poll_view(
    channel_id: String,
) -> Result<Option<crate::services::poll_view::PollView>, String> {
    let poll = crate::services::slash_commands::watch_poll_now(channel_id.trim(), None).await?;
    Ok(poll.and_then(|p| crate::services::poll_view::view_of(&p, chrono::Utc::now().timestamp_millis())))
}

// Prediction commands
#[tauri::command]
pub async fn place_prediction(
    event_id: String,
    outcome_id: String,
    points: i32,
    channel_id: String,
) -> Result<serde_json::Value, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use the mobile/Android client ID for GQL queries
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

    let token = DropsAuthService::get_token()
        .await
        .map_err(|e| format!("Failed to get token: {}", e))?;

    let client = HTTP_CLIENT.clone();

    // Use the MakePrediction GQL mutation
    let mutation = r#"
    mutation MakePrediction($input: MakePredictionInput!) {
        makePrediction(input: $input) {
            prediction {
                id
                points
            }
            error {
                code
            }
        }
    }
    "#;

    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .json(&json!({
            "operationName": "MakePrediction",
            "query": mutation,
            "variables": {
                "input": {
                    "eventID": event_id,
                    "outcomeID": outcome_id,
                    "points": points,
                    "transactionID": uuid::Uuid::new_v4().to_string()
                }
            }
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to send prediction request: {}", e))?;

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse prediction response: {}", e))?;

    // Check for errors in the response
    if let Some(error) = result["data"]["makePrediction"]["error"].as_object() {
        let error_code = error
            .get("code")
            .and_then(|v| v.as_str())
            .unwrap_or("UNKNOWN");
        return Err(format!("Prediction failed: {}", error_code));
    }

    // Log successful prediction
    if let Some(prediction) = result["data"]["makePrediction"]["prediction"].as_object() {
        let pred_id = prediction.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let pred_points = prediction
            .get("points")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);
        debug!(
            "Prediction placed successfully! ID: {}, Points: {}",
            pred_id, pred_points
        );
    }

    Ok(result)
}

// Poll commands
//
// Twitch has no GQL read for polls (the web client learns them over PubSub), so
// there's no `get_active_poll` counterpart to the running-prediction read in
// `services::predictions` — the PubSub service feeds the overlay. This command is the interactive half: it
// casts a free (base) vote. Auth mirrors `place_prediction`: Android client id +
// OAuth drops token, using the persisted-query hash captured from the web vote.
#[tauri::command]
pub async fn vote_on_poll(
    poll_id: String,
    choice_id: String,
    channel_id: String,
) -> Result<serde_json::Value, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
    // Persisted hash for `ChannelPollContext_VoteInPoll`, captured via
    // scripts/twitch-gql-server.js. If Twitch rotates the query this hash goes
    // stale (PersistedQueryNotFound) — re-capture and update it here.
    const VOTE_IN_POLL_HASH: &str =
        "1280e27b0f3c7ae60b5714bd569771ea50635778473182e6e959e2dcfcc16e3c";

    // This sends the free vote, which Twitch allows once per poll (more votes
    // cost channel points, not offered here). A second one is refused here
    // rather than sent.
    if crate::services::slash_commands::my_poll_vote(&poll_id).is_some() {
        return Err(t("rs-drops-poll-already-voted"));
    }

    let token = DropsAuthService::get_token()
        .await
        .map_err(|e| t_args("rs-drops-poll-token-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let client = HTTP_CLIENT.clone();

    // The vote's userID must be the drops-authenticated account (the token owner),
    // so resolve it from the token rather than trusting a frontend-supplied id.
    let validate: serde_json::Value = client
        .get("https://id.twitch.tv/oauth2/validate")
        .header("Authorization", format!("OAuth {}", token))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-poll-validate-failed", &[("error", FluentValue::from(e.to_string()))]))?
        .json()
        .await
        .map_err(|e| t_args("rs-drops-poll-parse-validation-failed", &[("error", FluentValue::from(e.to_string()))]))?;
    let user_id = validate["user_id"]
        .as_str()
        .ok_or_else(|| t("rs-drops-poll-voter-id-failed"))?
        .to_string();

    // Fresh 32-char hex idempotency key per vote (matches the web client's voteID).
    let vote_id = uuid::Uuid::new_v4().simple().to_string();

    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .json(&json!({
            "operationName": "ChannelPollContext_VoteInPoll",
            "variables": {
                "input": {
                    "pollID": poll_id,
                    "choiceID": choice_id,
                    "userID": user_id,
                    "voteID": vote_id,
                    // Free/base vote. Channel-points/bits votes would put the
                    // spend here; not supported yet.
                    "tokens": null
                }
            },
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": VOTE_IN_POLL_HASH
                }
            }
        }))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-poll-send-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| t_args("rs-drops-poll-parse-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    // Surface a GQL-level error (stale hash, bad token) if present.
    if let Some(errors) = result.get("errors").and_then(|v| v.as_array()) {
        if let Some(first) = errors.first() {
            let msg = first
                .get("message")
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-drops-poll-unknown-gql-error"));
            return Err(t_args("rs-drops-poll-vote-failed", &[("error", FluentValue::from(msg.as_str()))]));
        }
    }

    // Surface a payload-level error (e.g. poll locked/closed).
    if let Some(error) = result["data"]["voteInPoll"]["error"].as_object() {
        if !error.is_empty() {
            let code = error
                .get("code")
                .and_then(|v| v.as_str())
                .unwrap_or("UNKNOWN");
            return Err(t_args("rs-drops-poll-vote-rejected", &[("code", FluentValue::from(code))]));
        }
    }

    debug!(
        "Poll vote cast on channel {}: poll {} choice {}",
        channel_id, poll_id, choice_id
    );
    // The banner and `/vote` both read this, so either way of voting marks
    // the choice in every banner showing the poll.
    crate::services::slash_commands::announce_my_vote(&channel_id, &poll_id, &choice_id);

    Ok(result)
}

#[tauri::command]
pub async fn get_channel_points_for_channel(
    channel_login: String,
) -> Result<serde_json::Value, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use the web client ID for this read query.
    const CLIENT_ID: &str = env!("TWITCH_WEB_CLIENT_ID");

    let token = DropsAuthService::get_token()
        .await
        .map_err(|e| format!("Failed to get token: {}", e))?;

    let client = HTTP_CLIENT.clone();

    // Include communityPointsSettings to get custom points name and icon
    let query = r#"
    query ChannelPointsContext($channelLogin: String!) {
        user(login: $channelLogin) {
            id
            login
            displayName
            channel {
                id
                communityPointsSettings {
                    name
                    image {
                        url
                    }
                }
                self {
                    communityPoints {
                        balance
                        availableClaim {
                            id
                        }
                    }
                }
            }
        }
    }
    "#;

    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .json(&json!({
            "operationName": "ChannelPointsContext",
            "query": query,
            "variables": {
                "channelLogin": channel_login.to_lowercase()
            }
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch channel points: {}", e))?;

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse channel points response: {}", e))?;

    Ok(result)
}

// Channel Points Rewards commands

// Persisted query hash for ChannelPointsContext - captured from Twitch's network traffic
// This should return communityPointsSettings including customRewards
pub(crate) const CHANNEL_POINTS_CONTEXT_HASH: &str =
    "374314de591e69925fce3ddc2bcf085796f56ebb8cad67a0daa3165c03adc345";

// Captured GQL hashes for channel points redemptions
const SEND_HIGHLIGHTED_CHAT_MESSAGE_HASH: &str =
    "bb187d763156dc5c25c6457e1b32da6c5033cb7504854e6d33a8b876d10444b6";
const UNLOCK_RANDOM_SUBSCRIBER_EMOTE_HASH: &str =
    "f548e89966b21d0094f3dc35233232eb6ec76d63e02594c8a494407712a85350";
// Modify single emote operations
#[allow(dead_code)]
const MODIFY_EMOTE_OWNED_EMOTES_HASH: &str =
    "e882551bf6a6abf14a1ec2deac4fe9a0af22f89f863818f7228da98d6b849cb4";
#[allow(dead_code)]
const AVAILABLE_EMOTES_FOR_CHANNEL_HASH: &str =
    "6c45e0ecaa823cc7db3ecdd1502af2223c775bdcfb0f18a3a0ce9a0b7db8ef6c";
const EMOTE_PICKER_USER_SUBSCRIPTION_PRODUCTS_HASH: &str =
    "511bebfb513d0127d24a7fe49aa2b7717306a611e1f4269a93e0cc76e8a65a81";
const UNLOCK_MODIFIED_EMOTE_HASH: &str =
    "30e8cc29b1d6d96809f5e35f5e7a550ae8bf5d26966a9637d919477ffd0bfc52";
// Note: UnlockChosenSubscriberEmote uses inline query (no persisted hash)

/// Parse a custom reward from the GQL response
fn parse_reward(
    reward: &serde_json::Value,
    _is_automatic: bool,
) -> Option<crate::models::drops::ChannelReward> {
    let id = reward["id"].as_str()?.to_string();
    let title = reward["title"].as_str().unwrap_or_default().to_string();
    let cost = reward["cost"].as_i64().unwrap_or(0) as i32;
    let prompt = reward["prompt"].as_str().map(|s| s.to_string());

    // Get image URL - prefer custom image, fallback to default
    let image_url = reward["image"]["url"]
        .as_str()
        .or_else(|| reward["defaultImage"]["url"].as_str())
        .map(|s| s.to_string());

    let background_color = reward["backgroundColor"]
        .as_str()
        .unwrap_or("#9147FF")
        .to_string();
    let is_enabled = reward["isEnabled"].as_bool().unwrap_or(true);
    let is_paused = reward["isPaused"].as_bool().unwrap_or(false);
    let is_in_stock = reward["isInStock"].as_bool().unwrap_or(true);
    let is_user_input_required = reward["isUserInputRequired"].as_bool().unwrap_or(false);
    let cooldown_expires_at = reward["cooldownExpiresAt"].as_str().map(|s| s.to_string());
    let max_per_stream = enabled_setting(reward, "maxPerStreamSetting", "maxPerStream");
    let max_per_user_per_stream =
        enabled_setting(reward, "maxPerUserPerStreamSetting", "maxPerUserPerStream");
    let global_cooldown_seconds =
        enabled_setting(reward, "globalCooldownSetting", "globalCooldownSeconds");

    Some(crate::models::drops::ChannelReward {
        id,
        title,
        cost,
        prompt,
        image_url,
        background_color,
        is_enabled,
        is_paused,
        is_in_stock,
        is_user_input_required,
        cooldown_expires_at,
        max_per_stream,
        max_per_user_per_stream,
        global_cooldown_seconds,
        reward_type: None,
        redemptions_redeemed_current_stream: redemptions_this_stream(reward),
        is_sub_only: reward["isSubOnly"].as_bool().unwrap_or(false),
        is_hidden_for_subs: false,
        description: None,
        availability: Default::default(),
        view: Default::default(),
    })
}

/// A reward limit Twitch sends as `{ isEnabled, <field> }`; None when the
/// streamer has it switched off.
fn enabled_setting(reward: &serde_json::Value, setting: &str, field: &str) -> Option<i32> {
    if reward[setting]["isEnabled"].as_bool().unwrap_or(false) {
        reward[setting][field].as_i64().map(|v| v as i32)
    } else {
        None
    }
}

fn redemptions_this_stream(reward: &serde_json::Value) -> Option<i32> {
    reward["redemptionsRedeemedCurrentStream"]
        .as_i64()
        .map(|v| v as i32)
}

use crate::services::channel_rewards::{built_in_description_text, HIGHLIGHTED_MESSAGE_REWARD, SUB_MODE_BYPASS_REWARD};

/// Parse an automatic (built-in) reward from the GQL response
fn parse_automatic_reward(
    reward: &serde_json::Value,
) -> Option<crate::models::drops::ChannelReward> {
    let id = reward["id"].as_str()?.to_string();
    let id_fallback = id.clone();
    let reward_type = reward["type"].as_str().unwrap_or(&id_fallback);
    let pricing_type = reward["pricingType"].as_str().unwrap_or("CHANNEL_POINTS");

    // Skip Bits-based rewards using the pricingType field
    if pricing_type == "BITS" {
        return None;
    }

    // Convert type to human-readable title for Channel Points rewards only
    let title = match reward_type {
        "SEND_HIGHLIGHTED_MESSAGE" => t("rs-drops-reward-highlight"),
        "SINGLE_MESSAGE_BYPASS_SUB_MODE" => t("rs-drops-reward-sub-mode"),
        "RANDOM_SUB_EMOTE_UNLOCK" => t("rs-drops-reward-random-emote"),
        "CHOSEN_SUB_EMOTE_UNLOCK" => t("rs-drops-reward-choose-emote"),
        "CHOSEN_MODIFIED_SUB_EMOTE_UNLOCK" => t("rs-drops-reward-modify-emote"),
        "SEND_GIGANTIFIED_EMOTE" => t("rs-drops-reward-gigantify-emote"),
        _ => reward_type.replace('_', " "),
    };

    // Cost lookup for automatic rewards: streamer's override `cost` if set, else
    // `defaultCost` (the current tiered price the official Twitch web client sends in
    // the redeem mutation). `minimumCost` is just the floor — sending it instead of
    // defaultCost causes a server-side REWARD_COST_MISMATCH. Verified against captured
    // RedeemCustomReward/Unlock* mutations on 2026-05-18.
    let cost = reward["cost"]
        .as_i64()
        .or_else(|| reward["defaultCost"].as_i64())
        .unwrap_or(0) as i32;

    // Skip rewards with 0 cost (they might be event-based or subscription only)
    if cost == 0 {
        return None;
    }

    let is_enabled = reward["isEnabled"].as_bool().unwrap_or(true);

    // Skip disabled rewards only (don't filter isHiddenForSubs - show them anyway)
    if !is_enabled {
        return None;
    }

    // Get background color - prefer custom, fallback to default
    let background_color = reward["backgroundColor"]
        .as_str()
        .or_else(|| reward["defaultBackgroundColor"].as_str())
        .unwrap_or("#9147FF")
        .to_string();

    // Get image URL - prefer custom image, fallback to default (use url2x for better quality)
    let image_url = reward["image"]["url2x"]
        .as_str()
        .or_else(|| reward["image"]["url"].as_str())
        .or_else(|| reward["defaultImage"]["url2x"].as_str())
        .or_else(|| reward["defaultImage"]["url"].as_str())
        .map(|s| s.to_string());

    Some(crate::models::drops::ChannelReward {
        id,
        title,
        cost,
        prompt: None,
        image_url,
        background_color,
        is_enabled,
        is_paused: false,
        is_in_stock: reward["isInStock"].as_bool().unwrap_or(true),
        is_user_input_required: reward_type == HIGHLIGHTED_MESSAGE_REWARD
            || reward_type == SUB_MODE_BYPASS_REWARD,
        cooldown_expires_at: reward["cooldownExpiresAt"].as_str().map(|s| s.to_string()),
        max_per_stream: enabled_setting(reward, "maxPerStreamSetting", "maxPerStream"),
        max_per_user_per_stream: enabled_setting(
            reward,
            "maxPerUserPerStreamSetting",
            "maxPerUserPerStream",
        ),
        global_cooldown_seconds: enabled_setting(
            reward,
            "globalCooldownSetting",
            "globalCooldownSeconds",
        ),
        reward_type: Some(reward_type.to_string()),
        redemptions_redeemed_current_stream: redemptions_this_stream(reward),
        is_sub_only: false,
        is_hidden_for_subs: reward["isHiddenForSubs"].as_bool().unwrap_or(false),
        description: built_in_description_text(reward_type),
        availability: Default::default(),
        view: Default::default(),
    })
}

/// The last reward list read for a channel, judged now, or `None`. The menu
/// paints this at once and fetches a fresh list beside it.
#[tauri::command]
pub async fn get_cached_channel_rewards(
    channel_login: String,
) -> Result<Option<crate::models::drops::ChannelRewardsSnapshot>, String> {
    Ok(crate::services::channel_rewards::cached(&channel_login).await)
}

/// `body` sent with `token` under `client_id`, or `None` when Twitch refused
/// it (a dead token, a client id it does not take) or named no channel.
async fn points_gql(client_id: &str, token: &str, body: &serde_json::Value) -> Option<serde_json::Value> {
    let resp = HTTP_CLIENT
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", client_id)
        .header("Authorization", format!("OAuth {token}"))
        .header("X-Device-Id", crate::services::twitch_service::gql_device_id())
        .json(body)
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let answer: serde_json::Value = resp.json().await.ok()?;
    // `ChannelPointsContext` is a public query, so an expired/revoked OAuth token
    // still gets HTTP 200 with the public channel object and `"self": null`.
    // Require a non-null `self` object so `points_context` falls back to the
    // web session token (and only then to `gql_public_read`) instead of keeping
    // an anonymous answer with no balance.
    let has_viewer = ["/data/community/channel", "/data/channel"]
        .iter()
        .any(|p| answer.pointer(&format!("{p}/self")).is_some_and(|s| s.is_object()));
    has_viewer.then_some(answer)
}

/// One request's worth of `ChannelPointsContext` operations (the persisted query
/// the rewards menu sends), one per login.
pub(crate) fn points_batch_body(logins: &[String]) -> Vec<serde_json::Value> {
    logins
        .iter()
        .map(|login| {
            serde_json::json!({
                "operationName": "ChannelPointsContext",
                "variables": {
                    "channelLogin": login.to_lowercase(),
                    "includeGoalTypes": ["CREATOR", "BOOST"]
                },
                "extensions": {
                    "persistedQuery": { "version": 1, "sha256Hash": CHANNEL_POINTS_CONTEXT_HASH }
                }
            })
        })
        .collect()
}

/// Each operation's balance in a batch answer, by index: `None` for one that came
/// back with `errors`, 0 for a channel that is gone or where points are off for
/// the viewer. An answer that is not a list, or whose length does not match the
/// batch, is an error (results map to requests by position only).
pub(crate) fn points_batch_balances(answer: &serde_json::Value, expected: usize) -> Result<Vec<Option<u64>>, String> {
    let items = answer.as_array().ok_or("the batch answer is not a list")?;
    if items.len() != expected {
        return Err(format!("the batch answered {} of {expected}", items.len()));
    }
    Ok(items
        .iter()
        .map(|item| {
            if item.get("errors").is_some() {
                return None;
            }
            // An answer that names neither field (`{"data":{}}`) was not
            // answered at all: a refused token or a refused connection reads
            // like that, and must not pass for "no points here".
            let data = item.get("data")?;
            if data.get("community").is_none() && data.get("channel").is_none() {
                return None;
            }
            let balance = ["/data/community/channel", "/data/channel"]
                .iter()
                .find_map(|base| item.pointer(&format!("{base}/self/communityPoints/balance")))
                .and_then(serde_json::Value::as_i64);
            Some(balance.map_or(0, |b| b.max(0) as u64))
        })
        .collect())
}

/// Whether a `ChannelPointsContext` batch answer carried an authenticated viewer.
/// `ChannelPointsContext` is public, so a stale/revoked OAuth token still gets
/// HTTP 200 with public channel objects and `"self": null` on every entry. If at
/// least one channel resolved but NOT ONE had a `self` object, the token was
/// unauthenticated and callers must try the next credential.
pub(crate) fn points_batch_has_viewer(answer: &serde_json::Value) -> bool {
    let Some(items) = answer.as_array() else {
        return false;
    };
    let mut any_channel = false;
    let mut any_self = false;
    for item in items {
        for base in ["/data/community/channel", "/data/channel"] {
            if let Some(ch) = item.pointer(base).filter(|c| c.is_object()) {
                any_channel = true;
                if ch.get("self").is_some_and(|s| s.is_object()) {
                    any_self = true;
                }
            }
        }
    }
    !any_channel || any_self
}

/// The viewer's channel points in each of `logins` (one batch, at most
/// `GQL_MAX_BATCHED_OPERATIONS`), read with the Drops token under the Android
/// client it was issued to, as the rewards menu reads it. A refused or unreadable
/// batch is an error; an operation that failed on its own is `None`.
pub(crate) async fn points_balances_batch(token: &str, logins: &[String]) -> Result<Vec<(String, Option<u64>)>, String> {
    points_balances_batch_as(env!("TWITCH_ANDROID_CLIENT_ID"), token, logins).await
}

/// `points_balances_batch` under any client id with a token issued to it (the
/// twitch.tv session goes with the web client id).
async fn points_balances_batch_as(
    client_id: &str,
    token: &str,
    logins: &[String],
) -> Result<Vec<(String, Option<u64>)>, String> {
    let resp = HTTP_CLIENT
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", client_id)
        .header("Authorization", format!("OAuth {token}"))
        .header("X-Device-Id", crate::services::twitch_service::gql_device_id())
        .json(&points_batch_body(logins))
        .send()
        .await
        .map_err(|e| format!("the batch failed: {e}"))?;
    // Status first: an over-cap batch returns 400 with valid JSON.
    let status = resp.status();
    let answer: serde_json::Value = resp.json().await.map_err(|e| format!("the batch was unreadable: {e}"))?;
    if !status.is_success() {
        return Err(format!("the batch was refused: HTTP {status}: {answer}"));
    }
    let balances = points_batch_balances(&answer, logins.len())?;
    if !points_batch_has_viewer(&answer) {
        return Err("the batch answered without a signed-in viewer (self was null for every channel)".to_string());
    }
    Ok(logins.iter().cloned().zip(balances).collect())
}

/// The channel's `ChannelPointsContext`. The reward list is public, so it
/// never waits on a sign-in: the Drops token first (the one redemptions use),
/// then the twitch.tv session the app is signed in with (still the viewer's own
/// balance), then an anonymous read that carries the list alone.
async fn points_context(
    body: &serde_json::Value,
    auth: &crate::services::twitch_auth_service::TwitchAuthService,
) -> Result<serde_json::Value, String> {
    use crate::services::drops_auth_service::DropsAuthService;

    if let Ok(token) = DropsAuthService::get_token().await {
        if let Some(answer) = points_gql(env!("TWITCH_ANDROID_CLIENT_ID"), &token, body).await {
            return Ok(answer);
        }
    }
    let session = tokio::time::timeout(std::time::Duration::from_secs(2), auth.get_token()).await;
    if let Ok(Ok(token)) = session {
        if !token.is_empty() {
            let web = crate::services::auth_proxy::TWITCH_WEB_CLIENT_ID;
            if let Some(answer) = points_gql(web, &token, body).await {
                return Ok(answer);
            }
        }
    }
    crate::services::twitch_service::TwitchService::gql_public_read(body.clone())
        .await
        .map_err(|e| t_args("rs-drops-fetch-rewards-failed", &[("error", FluentValue::from(e.to_string()))]))
}

#[tauri::command]
pub async fn get_channel_rewards(
    channel_id: String, // Actually channel login (username)
    state: State<'_, AppState>,
) -> Result<crate::models::drops::ChannelRewardsSnapshot, String> {
    use serde_json::json;

    // Use ChannelPointsContext with includeGoalTypes (captured from Twitch)
    let body = json!({
        "operationName": "ChannelPointsContext",
        "variables": {
            "channelLogin": channel_id.to_lowercase(),
            "includeGoalTypes": ["CREATOR", "BOOST"]
        },
        "extensions": {
            "persistedQuery": {
                "version": 1,
                "sha256Hash": CHANNEL_POINTS_CONTEXT_HASH
            }
        }
    });
    let result = points_context(&body, &state.twitch_auth).await?;

    debug!(
        "[ChannelRewards] Raw response: {}",
        serde_json::to_string_pretty(&result).unwrap_or_default()
    );

    // Parse the response into ChannelReward structs
    let mut rewards = Vec::new();

    // Get the communityPointsSettings object
    let settings = result["data"]["community"]["channel"]["communityPointsSettings"]
        .as_object()
        .or_else(|| result["data"]["channel"]["communityPointsSettings"].as_object());

    if let Some(settings) = settings {
        // Parse custom rewards (streamer-defined)
        if let Some(custom_rewards) = settings.get("customRewards").and_then(|v| v.as_array()) {
            for reward in custom_rewards {
                if let Some(parsed) = parse_reward(reward, false) {
                    rewards.push(parsed);
                }
            }
        }

        // Parse automatic rewards (built-in Twitch rewards like Highlight Message)
        if let Some(auto_rewards) = settings.get("automaticRewards").and_then(|v| v.as_array()) {
            for reward in auto_rewards {
                if let Some(parsed) = parse_automatic_reward(reward) {
                    rewards.push(parsed);
                }
            }
        }
    }

    // Sort rewards by cost (cheapest first)
    rewards.sort_by(|a, b| a.cost.cmp(&b.cost));

    // The same answer carries the viewer's balance under the channel's `self`
    // edge (null when points are off for this viewer).
    let balance = ["/data/community/channel", "/data/channel"]
        .iter()
        .find_map(|base| result.pointer(&format!("{base}/self/communityPoints/balance")))
        .and_then(|b| b.as_i64());
    let points_name = settings
        .and_then(|s| s.get("name"))
        .and_then(|n| n.as_str())
        .map(str::to_string);
    let fetched_at_ms = chrono::Utc::now().timestamp_millis();

    // Judged against the room (sub-only mode, the viewer's sub badge) and the
    // stream, and re-judged and pushed when those change.
    Ok(crate::services::channel_rewards::judge_fetched(
        &channel_id,
        rewards,
        balance,
        points_name,
        fetched_at_ms,
    )
    .await)
}

/// Redeem a reward by id, for every shell (services/reward_redeem.rs): Rust
/// looks it up in its judged list, refuses one the verdict blocks, routes it
/// by its built-in type and keeps the retry-safe transaction id. `text` is the
/// typed answer or message; `emote_id` / `emote_name` an emote unlock's pick.
#[tauri::command]
pub async fn redeem_reward(
    channel_login: String,
    channel_id: String,
    reward_id: String,
    text: Option<String>,
    emote_id: Option<String>,
    emote_name: Option<String>,
) -> Result<crate::services::reward_redeem::RedeemOutcome, String> {
    Ok(crate::services::reward_redeem::redeem(&channel_login, &channel_id, &reward_id, text, emote_id, emote_name).await)
}

#[tauri::command]
pub async fn redeem_channel_reward(
    channel_id: String,
    reward_id: String,
    cost: i32,
    title: String,
    prompt: Option<String>,
    text_input: Option<String>,
    transaction_id: Option<String>,
) -> Result<crate::models::drops::RedemptionResult, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Mirrors send_highlighted_message: Android client ID + Android-flow token + dashless IDs.
    // Persisted query hash captured from the official Twitch web client via scripts/twitch-gql-server.js
    // (operation renamed server-side from RedeemCommunityPointsCustomReward -> RedeemCustomReward,
    // and `pricingType` + `prompt` are now required in the input).
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
    const REDEEM_CUSTOM_REWARD_HASH: &str =
        "d56249a7adb4978898ea3412e196688d4ac3cea1c0c2dfd65561d229ea5dcc42";

    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!(
            "redeem_channel_reward: no Drops/Android token (channel={}, reward={}): {}",
            channel_id,
            reward_id,
            e
        );
        crate::services::channel_rewards::signed_out_text()
    })?;

    let client = HTTP_CLIENT.clone();

    // The menu's id for this redeem, so a retry is recognised by Twitch.
    let transaction_id = crate::services::channel_rewards::transaction_id_or_new(transaction_id);
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();

    let mut input = json!({
        "channelID": channel_id,
        "cost": cost,
        "pricingType": "POINTS",
        "prompt": prompt.unwrap_or_default(),
        "rewardID": reward_id,
        "title": title,
        "transactionID": transaction_id,
    });
    // `prompt` is the streamer's question, echoed back for the properties
    // check; the viewer's answer to it travels as `textInput`.
    if let Some(text) = text_input.map(|t| t.trim().to_string()).filter(|t| !t.is_empty()) {
        input["textInput"] = json!(text);
    }

    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&json!({
            "operationName": "RedeemCustomReward",
            "variables": { "input": input },
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": REDEEM_CUSTOM_REWARD_HASH
                }
            }
        }))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-redeem-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let status = response.status();
    let response_text = response
        .text()
        .await
        .map_err(|e| t_args("rs-drops-redeem-read-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    if status == reqwest::StatusCode::UNAUTHORIZED {
        log::warn!(
            "redeem_channel_reward unauthorized (401, channel={}, reward={}): {}",
            channel_id,
            reward_id,
            response_text.chars().take(500).collect::<String>()
        );
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some("UNAUTHENTICATED".to_string()),
            error_message: Some(crate::services::channel_rewards::signed_out_text()),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    if !status.is_success() {
        log::warn!(
            "redeem_channel_reward non-2xx (status={}, channel={}, reward={}): {}",
            status,
            channel_id,
            reward_id,
            response_text.chars().take(1000).collect::<String>()
        );
    } else {
        log::info!(
            "redeem_channel_reward response (status={}, channel={}, reward={}): {}",
            status,
            channel_id,
            reward_id,
            response_text.chars().take(2000).collect::<String>()
        );
    }

    let result: serde_json::Value = match serde_json::from_str(&response_text) {
        Ok(v) => v,
        Err(e) => {
            log::error!(
                "redeem_channel_reward: failed to parse body as JSON: {} | body: {}",
                e,
                response_text.chars().take(2000).collect::<String>()
            );
            return Err(t_args("rs-drops-redeem-parse-failed", &[("error", FluentValue::from(e.to_string()))]));
        }
    };

    // Surface top-level GraphQL errors (e.g. PersistedQueryNotFound, integrity errors)
    if let Some(errors) = result["errors"].as_array() {
        if !errors.is_empty() {
            let msg = errors[0]["message"]
                .as_str()
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-drops-unknown-graphql-error"));
            let code = errors[0]["extensions"]["code"].as_str().unwrap_or("");
            log::error!(
                "redeem_channel_reward GraphQL errors: {}",
                serde_json::to_string(&errors).unwrap_or_default()
            );
            return Ok(crate::models::drops::RedemptionResult {
                success: false,
                error_code: Some(if code.is_empty() {
                    "GRAPHQL_ERROR".to_string()
                } else {
                    code.to_string()
                }),
                error_message: Some(t_args("rs-drops-twitch-gql-error", &[("error", FluentValue::from(msg.as_str()))])),
                new_balance: None,
                unlocked_emote: None,
            });
        }
    }

    // Twitch's new RedeemCustomReward payload shape is just { error, __typename } — no
    // `redemption` object on success. `error: null` is the success indicator; non-null is failure.
    let payload = &result["data"]["redeemCommunityPointsCustomReward"];
    if payload.is_object() {
        if let Some(error) = payload["error"].as_object() {
            let error_code = error
                .get("code")
                .and_then(|v| v.as_str())
                .unwrap_or("UNKNOWN");
            // A retry of a redeem that already went through.
            if error_code == crate::services::channel_rewards::ALREADY_COMMITTED {
                return Ok(crate::models::drops::RedemptionResult {
                    success: true,
                    error_code: None,
                    error_message: None,
                    new_balance: None,
                    unlocked_emote: None,
                });
            }
            log::warn!(
                "redeem_channel_reward Twitch error (channel={}, reward={}): code={}",
                channel_id,
                reward_id,
                error_code
            );
            return Ok(crate::models::drops::RedemptionResult {
                success: false,
                error_code: Some(error_code.to_string()),
                error_message: Some(match error_code {
                    "INSUFFICIENT_POINTS" => t("rs-drops-err-not-enough-points"),
                    "NOT_AVAILABLE" => t("rs-drops-err-reward-unavailable"),
                    "MAX_PER_STREAM_EXCEEDED" => t("rs-drops-err-max-per-stream"),
                    "MAX_PER_USER_PER_STREAM_EXCEEDED" => t("rs-drops-err-already-redeemed"),
                    "COOLDOWN" => t("rs-drops-err-cooldown"),
                    "PROPERTIES_MISMATCH" => t("rs-drops-err-reward-changed"),
                    _ => t_args("rs-drops-err-redemption-code", &[("code", FluentValue::from(error_code))]),
                }),
                new_balance: None,
                unlocked_emote: None,
            });
        }

        // error is explicitly null (or missing) on the payload → success
        debug!(
            "Successfully redeemed reward {} for {} points on channel {}",
            reward_id, cost, channel_id
        );
        return Ok(crate::models::drops::RedemptionResult {
            success: true,
            error_code: None,
            error_message: None,
            new_balance: None,
            unlocked_emote: None,
        });
    }

    // Unexpected response
    log::error!(
        "redeem_channel_reward unexpected shape (status={}, channel={}, reward={}): {}",
        status,
        channel_id,
        reward_id,
        serde_json::to_string(&result).unwrap_or_default()
    );
    Ok(crate::models::drops::RedemptionResult {
        success: false,
        error_code: Some("UNKNOWN".to_string()),
        error_message: Some(t("rs-drops-err-unexpected-response")),
        new_balance: None,
        unlocked_emote: None,
    })
}

#[tauri::command]
pub async fn send_highlighted_message(
    channel_id: String,
    message: String,
    cost: i32,
    transaction_id: Option<String>,
) -> Result<crate::models::drops::RedemptionResult, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use mobile client ID - less strict integrity requirements than web
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!(
            "send_highlighted_message: no Drops/Android token (channel={}): {}",
            channel_id,
            e
        );
        crate::services::channel_rewards::signed_out_text()
    })?;

    let client = HTTP_CLIENT.clone();

    // The menu's id for this message, so a retry is recognised by Twitch; the
    // device and session ids are fresh (UUID without dashes, lowercase).
    let transaction_id = crate::services::channel_rewards::transaction_id_or_new(transaction_id);
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();

    // Use the captured persisted query hash with required headers
    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&json!({
            "operationName": "SendHighlightedChatMessage",
            "variables": {
                "input": {
                    "channelID": channel_id,
                    "cost": cost,
                    "message": message,
                    "transactionID": transaction_id
                }
            },
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": SEND_HIGHLIGHTED_CHAT_MESSAGE_HASH
                }
            }
        }))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-highlight-send-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let status = response.status();
    if status == reqwest::StatusCode::UNAUTHORIZED {
        log::warn!("send_highlighted_message unauthorized (401, channel={})", channel_id);
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some("UNAUTHENTICATED".to_string()),
            error_message: Some(crate::services::channel_rewards::signed_out_text()),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| t_args("rs-drops-parse-response-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    debug!(
        "[SendHighlightedMessage] Response: {}",
        serde_json::to_string_pretty(&result).unwrap_or_default()
    );

    // Check for errors
    if let Some(errors) = result["errors"].as_array() {
        if !errors.is_empty() {
            let error_msg = errors
                .first()
                .and_then(|e| e["message"].as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-drops-unknown-error"));
            log::warn!(
                "channel_points_gql error (channel={}): {}",
                channel_id,
                error_msg
            );
            return Ok(crate::models::drops::RedemptionResult {
                success: false,
                error_code: Some("GQL_ERROR".to_string()),
                error_message: Some(error_msg),
                new_balance: None,
                unlocked_emote: None,
            });
        }
    }

    // Check for mutation-specific errors
    if let Some(error) = result["data"]["sendHighlightedChatMessage"]["error"].as_object() {
        let error_code = error
            .get("code")
            .and_then(|v| v.as_str())
            .unwrap_or("UNKNOWN");
        // A retry of a message that already went through.
        if error_code == crate::services::channel_rewards::ALREADY_COMMITTED {
            return Ok(crate::models::drops::RedemptionResult {
                success: true,
                error_code: None,
                error_message: None,
                new_balance: None,
                unlocked_emote: None,
            });
        }
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some(error_code.to_string()),
            error_message: Some(match error_code {
                "INSUFFICIENT_POINTS" => t("rs-drops-err-not-enough-points"),
                "MESSAGE_TOO_LONG" => t("rs-drops-err-message-too-long"),
                "RATE_LIMITED" => t("rs-drops-err-highlight-rate-limited"),
                _ => t_args("rs-drops-err-send-code", &[("code", FluentValue::from(error_code))]),
            }),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    // Check for successful send
    if result["data"]["sendHighlightedChatMessage"].is_object() {
        debug!(
            "Successfully sent highlighted message to channel {} for {} points",
            channel_id, cost
        );

        return Ok(crate::models::drops::RedemptionResult {
            success: true,
            error_code: None,
            error_message: None,
            new_balance: None,
            unlocked_emote: None,
        });
    }

    // Unexpected response
    Ok(crate::models::drops::RedemptionResult {
        success: false,
        error_code: Some("UNKNOWN".to_string()),
        error_message: Some(t("rs-drops-err-unexpected-response")),
        new_balance: None,
        unlocked_emote: None,
    })
}

/// Send one message through sub-only mode with the channel's built-in
/// "Send a Message in Sub-Only Mode" reward. `channel_id` is numeric,
/// `channel_login` the Twitch login whose room state gates it.
#[tauri::command]
pub async fn send_sub_mode_message(
    channel_id: String,
    channel_login: String,
    message: String,
    cost: i32,
    transaction_id: Option<String>,
) -> Result<crate::models::drops::RedemptionResult, String> {
    use crate::services::channel_rewards as rewards;
    use crate::services::drops_auth_service::DropsAuthService;

    let refuse = |code: &str, text: String| crate::models::drops::RedemptionResult {
        success: false,
        error_code: Some(code.to_string()),
        error_message: Some(text),
        new_balance: None,
        unlocked_emote: None,
    };
    let message = message.trim();
    if message.is_empty() {
        return Ok(refuse("EMPTY", t("rs-drops-err-empty-message")));
    }
    if message.chars().count() > rewards::CHAT_MESSAGE_MAX {
        return Ok(refuse("TOO_LONG", t("rs-drops-err-over-500-chars")));
    }
    // Twitch only takes it while chat is sub-only and the viewer cannot
    // already chat there; a stale view never spends.
    if let Some((code, text)) = rewards::sub_mode_send_refusal_text(&channel_login) {
        return Ok(refuse(code, text));
    }

    // Same client and credential as the other built-in reward redeems.
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!("send_sub_mode_message: no Drops/Android token (channel={}): {}", channel_id, e);
        crate::services::channel_rewards::signed_out_text()
    })?;
    // The menu keeps one id per message, so a retry after a lost answer is
    // recognised by Twitch instead of posting and charging twice.
    let transaction_id = rewards::transaction_id_or_new(transaction_id);
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();

    let response = match HTTP_CLIENT
        .clone()
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&rewards::sub_mode_message_request(&channel_id, message, cost, &transaction_id))
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            log::warn!("send_sub_mode_message channel={} transport error: {}", channel_id, e);
            return Ok(refuse("NETWORK", t("rs-drops-err-unreachable")));
        }
    };
    let status = response.status().as_u16();
    let body = match response.text().await {
        Ok(b) => b,
        Err(e) => {
            log::warn!("send_sub_mode_message channel={} status={} unreadable body: {}", channel_id, status, e);
            return Ok(refuse("NETWORK", t("rs-drops-err-unreachable")));
        }
    };
    let parsed: serde_json::Value = serde_json::from_str(&body).unwrap_or(serde_json::Value::Null);

    let points_name = rewards::points_name_of(&channel_login);
    let outcome = rewards::sub_mode_message_outcome(status, &parsed, points_name.as_deref());
    if outcome.success {
        log::info!("send_sub_mode_message channel={} success=true status={}", channel_id, status);
    } else {
        // Twitch's own answer, for the report the toast cannot carry. It holds
        // the balance and an error code, never the token.
        let head: String = body.chars().take(2000).collect();
        log::warn!(
            "send_sub_mode_message channel={} success=false code={:?} status={}: {}",
            channel_id,
            outcome.error_code,
            status,
            head
        );
    }
    Ok(outcome)
}

#[tauri::command]
pub async fn unlock_random_emote(
    channel_id: String,
    cost: i32,
) -> Result<crate::models::drops::RedemptionResult, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use mobile client ID - less strict integrity requirements
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!("unlock_emote: no Drops/Android token (channel={}): {}", channel_id, e);
        crate::services::channel_rewards::signed_out_text()
    })?;

    let client = HTTP_CLIENT.clone();

    // Generate IDs
    let transaction_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();

    // Use the captured persisted query hash
    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&json!({
            "operationName": "UnlockRandomSubscriberEmote",
            "variables": {
                "input": {
                    "channelID": channel_id,
                    "cost": cost,
                    "transactionID": transaction_id
                }
            },
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": UNLOCK_RANDOM_SUBSCRIBER_EMOTE_HASH
                }
            }
        }))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-unlock-emote-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let status = response.status();
    if status == reqwest::StatusCode::UNAUTHORIZED {
        log::warn!("unlock_emote unauthorized (401, channel={})", channel_id);
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some("UNAUTHENTICATED".to_string()),
            error_message: Some(crate::services::channel_rewards::signed_out_text()),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| t_args("rs-drops-parse-response-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    debug!(
        "[UnlockRandomEmote] Response: {}",
        serde_json::to_string_pretty(&result).unwrap_or_default()
    );

    // Check for errors
    if let Some(errors) = result["errors"].as_array() {
        if !errors.is_empty() {
            let error_msg = errors
                .first()
                .and_then(|e| e["message"].as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-drops-unknown-error"));
            log::warn!(
                "channel_points_gql error (channel={}): {}",
                channel_id,
                error_msg
            );
            return Ok(crate::models::drops::RedemptionResult {
                success: false,
                error_code: Some("GQL_ERROR".to_string()),
                error_message: Some(error_msg),
                new_balance: None,
                unlocked_emote: None,
            });
        }
    }

    // Check for mutation-specific errors
    if let Some(error) = result["data"]["unlockRandomSubscriberEmote"]["error"].as_object() {
        let error_code = error
            .get("code")
            .and_then(|v| v.as_str())
            .unwrap_or("UNKNOWN");
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some(error_code.to_string()),
            error_message: Some(match error_code {
                "INSUFFICIENT_POINTS" => t("rs-drops-err-not-enough-points"),
                "NOT_AVAILABLE" => t("rs-drops-err-emote-unlock-unavailable"),
                "ALREADY_UNLOCKED" => t("rs-drops-err-all-emotes-unlocked"),
                _ => t_args("rs-drops-err-unlock-code", &[("code", FluentValue::from(error_code))]),
            }),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    // Check for successful unlock - parse the emote info for the reveal popup
    if let Some(unlock_data) = result["data"]["unlockRandomSubscriberEmote"].as_object() {
        // Try to extract the unlocked emote info
        let unlocked_emote = unlock_data
            .get("unlockedEmote")
            .or_else(|| unlock_data.get("emote"))
            .and_then(|emote| {
                let id = emote["id"].as_str()?.to_string();
                let name = emote["token"]
                    .as_str()
                    .or_else(|| emote["name"].as_str())
                    .map(str::to_string)
                    .unwrap_or_else(|| t("rs-drops-unknown-emote"));
                // Build emote image URL (Twitch CDN format)
                let image_url = emote["images"]["url"]
                    .as_str()
                    .or_else(|| emote["images"]["url2x"].as_str())
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| {
                        format!(
                            "https://static-cdn.jtvnw.net/emoticons/v2/{}/default/dark/2.0",
                            id
                        )
                    });
                Some(crate::models::drops::UnlockedEmote {
                    id,
                    name,
                    image_url,
                })
            });

        debug!(
            "Successfully unlocked random emote on channel {} for {} points: {:?}",
            channel_id, cost, unlocked_emote
        );

        return Ok(crate::models::drops::RedemptionResult {
            success: true,
            error_code: None,
            error_message: None,
            new_balance: None,
            unlocked_emote,
        });
    }

    Ok(crate::models::drops::RedemptionResult {
        success: false,
        error_code: Some("UNKNOWN".to_string()),
        error_message: Some(t("rs-drops-err-unexpected-response")),
        new_balance: None,
        unlocked_emote: None,
    })
}

/// Represents an available modification for an emote
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct EmoteModification {
    pub id: String,          // The full modified emote ID (e.g., "1022569_BW")
    pub modifier_id: String, // The modifier type (e.g., "MOD_BW")
    pub token: String,       // The modified emote name (e.g., "hamzSleep_BW")
}

/// Represents an emote that can be modified via channel points
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct ModifiableEmote {
    pub id: String,
    pub token: String, // The emote name/code
    pub emote_type: Option<String>,
    pub modifications: Vec<EmoteModification>, // Available modifications
}

/// Get the list of emotes that can be modified for a channel
#[tauri::command]
pub async fn get_modifiable_emotes(channel_id: String) -> Result<Vec<ModifiableEmote>, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use mobile Android client ID
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!("get_modifiable_emotes: no Drops/Android token (channel={}): {}", channel_id, e);
        crate::services::channel_rewards::signed_out_text()
    })?;

    let client = HTTP_CLIENT.clone();

    // Generate required headers
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();

    // Use ChannelPointsContext to get emote variants with modifications
    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&json!({
            "operationName": "ChannelPointsContext",
            "variables": {
                "channelLogin": channel_id
            },
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": CHANNEL_POINTS_CONTEXT_HASH
                }
            }
        }))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-fetch-modifiable-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        log::warn!("get_modifiable_emotes unauthorized (401, channel={})", channel_id);
        return Err(crate::services::channel_rewards::signed_out_text());
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| t_args("rs-drops-parse-response-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    debug!(
        "[ChannelPointsContext] Fetching emote variants for channel {}",
        channel_id
    );

    // Parse the emotes from the response
    // Response structure: data.community.channel.communityPointsSettings.emoteVariants[]
    let mut emotes = Vec::new();

    if let Some(variants) = result
        .get("data")
        .and_then(|d| d.get("community"))
        .and_then(|c| c.get("channel"))
        .and_then(|ch| ch.get("communityPointsSettings"))
        .and_then(|s| s.get("emoteVariants"))
        .and_then(|e| e.as_array())
    {
        for variant in variants {
            // Check if this emote is unlockable
            let is_unlockable = variant
                .get("isUnlockable")
                .and_then(|u| u.as_bool())
                .unwrap_or(false);

            if !is_unlockable {
                continue;
            }

            // Get base emote info
            let base_emote = variant.get("emote");
            if base_emote.is_none() {
                continue;
            }
            let base_emote = base_emote.unwrap();

            let id = base_emote.get("id").and_then(|i| i.as_str()).unwrap_or("");
            let token = base_emote
                .get("token")
                .and_then(|t| t.as_str())
                .unwrap_or(id);

            if id.is_empty() {
                continue;
            }

            // Parse modifications
            let mut modifications = Vec::new();
            if let Some(mods) = variant.get("modifications").and_then(|m| m.as_array()) {
                for modification in mods {
                    let mod_emote = modification.get("emote");
                    let modifier = modification.get("modifier");

                    if let (Some(mod_emote), Some(modifier)) = (mod_emote, modifier) {
                        let mod_id = mod_emote.get("id").and_then(|i| i.as_str()).unwrap_or("");
                        let mod_token = mod_emote
                            .get("token")
                            .and_then(|t| t.as_str())
                            .unwrap_or(mod_id);
                        let modifier_id = modifier.get("id").and_then(|i| i.as_str()).unwrap_or("");

                        if !mod_id.is_empty() {
                            modifications.push(EmoteModification {
                                id: mod_id.to_string(),
                                modifier_id: modifier_id.to_string(),
                                token: mod_token.to_string(),
                            });
                        }
                    }
                }
            }

            emotes.push(ModifiableEmote {
                id: id.to_string(),
                token: token.to_string(),
                emote_type: Some("SUBSCRIPTION".to_string()),
                modifications,
            });
        }
    }

    debug!(
        "[ChannelPointsContext] Found {} unlockable emotes for channel {}",
        emotes.len(),
        channel_id
    );
    Ok(emotes)
}

/// Unlock/modify a specific emote using channel points
#[tauri::command]
pub async fn unlock_modified_emote(
    channel_id: String,
    emote_id: String,
    cost: i32,
) -> Result<crate::models::drops::RedemptionResult, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use mobile Android client ID
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!("get_modifiable_emotes: no Drops/Android token (channel={}): {}", channel_id, e);
        crate::services::channel_rewards::signed_out_text()
    })?;

    let client = HTTP_CLIENT.clone();

    // Generate required headers and transaction ID
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();
    let transaction_id = uuid::Uuid::new_v4().to_string().replace("-", "");

    debug!(
        "[UnlockModifiedEmote] Unlocking emote {} on channel {} for {} points (txn: {})",
        emote_id, channel_id, cost, transaction_id
    );

    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&json!({
            "operationName": "UnlockModifiedEmote",
            "variables": {
                "input": {
                    "channelID": channel_id,
                    "emoteID": emote_id,
                    "cost": cost,
                    "transactionID": transaction_id
                }
            },
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": UNLOCK_MODIFIED_EMOTE_HASH
                }
            }
        }))
        .send()
        .await
        .map_err(|e| t_args("rs-drops-unlock-emote-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let status = response.status();
    if status == reqwest::StatusCode::UNAUTHORIZED {
        log::warn!("unlock_emote unauthorized (401, channel={})", channel_id);
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some("UNAUTHENTICATED".to_string()),
            error_message: Some(crate::services::channel_rewards::signed_out_text()),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| t_args("rs-drops-parse-response-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    debug!(
        "[UnlockModifiedEmote] Response: {}",
        serde_json::to_string_pretty(&result).unwrap_or_default()
    );

    // Check for GQL errors
    if let Some(errors) = result.get("errors").and_then(|e| e.as_array()) {
        if !errors.is_empty() {
            let error_msg = errors[0]
                .get("message")
                .and_then(|m| m.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-drops-unknown-error"));
            return Ok(crate::models::drops::RedemptionResult {
                success: false,
                error_code: Some("GQL_ERROR".to_string()),
                error_message: Some(error_msg),
                new_balance: None,
                unlocked_emote: None,
            });
        }
    }

    // Check for mutation-specific errors (response uses unlockChosenModifiedSubscriberEmote)
    if let Some(error) = result["data"]["unlockChosenModifiedSubscriberEmote"]["error"].as_object()
    {
        let error_code = error
            .get("code")
            .and_then(|v| v.as_str())
            .unwrap_or("UNKNOWN");
        return Ok(crate::models::drops::RedemptionResult {
            success: error_code == "EMOTE_ALREADY_ENTITLED", // Already owned counts as success
            error_code: Some(error_code.to_string()),
            error_message: Some(match error_code {
                "INSUFFICIENT_POINTS" => t("rs-drops-err-not-enough-points"),
                "NOT_AVAILABLE" => t("rs-drops-err-this-reward-unavailable"),
                "COOLDOWN" => t("rs-drops-err-cooldown"),
                "EMOTE_ALREADY_ENTITLED" => t("rs-drops-err-modified-emote-owned"),
                _ => t_args("rs-drops-err-modify-code", &[("code", FluentValue::from(error_code))]),
            }),
            new_balance: result["data"]["unlockChosenModifiedSubscriberEmote"]["balance"]
                .as_i64()
                .map(|b| b as i32),
            unlocked_emote: None,
        });
    }

    // Check for success - error should be null and balance should be present
    let payload = &result["data"]["unlockChosenModifiedSubscriberEmote"];
    if payload.is_object() && payload["error"].is_null() {
        let new_balance = payload["balance"].as_i64().map(|b| b as i32);

        // Construct the unlocked emote from the emote_id we sent
        // Token is the emote code (e.g., hamzPoo_SQ)
        let emote_token = emote_id
            .replace("_", " ")
            .split(' ')
            .next()
            .unwrap_or(&emote_id);
        let unlocked_emote = Some(crate::models::drops::UnlockedEmote {
            id: emote_id.clone(),
            name: emote_id.clone(), // We don't have the token, use ID
            image_url: format!(
                "https://static-cdn.jtvnw.net/emoticons/v2/{}/default/dark/2.0",
                emote_id
            ),
        });

        debug!(
            "Successfully modified emote {} on channel {} - New balance: {:?}",
            emote_id, channel_id, new_balance
        );

        return Ok(crate::models::drops::RedemptionResult {
            success: true,
            error_code: None,
            error_message: None,
            new_balance,
            unlocked_emote,
        });
    }

    // Unexpected response
    Ok(crate::models::drops::RedemptionResult {
        success: false,
        error_code: Some("UNKNOWN".to_string()),
        error_message: Some(t("rs-drops-err-unexpected-response")),
        new_balance: None,
        unlocked_emote: None,
    })
}

/// Unlock a specific chosen emote using channel points (not random)
#[tauri::command]
pub async fn unlock_chosen_emote(
    channel_id: String,
    emote_id: String,
    cost: i32,
) -> Result<crate::models::drops::RedemptionResult, String> {
    use crate::services::drops_auth_service::DropsAuthService;
    use serde_json::json;

    // Use mobile Android client ID
    const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

    let token = DropsAuthService::get_token().await.map_err(|e| {
        log::warn!("get_modifiable_emotes: no Drops/Android token (channel={}): {}", channel_id, e);
        crate::services::channel_rewards::signed_out_text()
    })?;

    let client = HTTP_CLIENT.clone();

    // Generate required headers and transaction ID
    let device_id = uuid::Uuid::new_v4().to_string().replace("-", "");
    let session_id = uuid::Uuid::new_v4().to_string().replace("-", "")[..16].to_string();
    let transaction_id = uuid::Uuid::new_v4().to_string().replace("-", "");

    debug!(
        "[UnlockChosenEmote] Unlocking emote {} on channel {} for {} points (txn: {})",
        emote_id, channel_id, cost, transaction_id
    );

    let payload = json!({
        "operationName": "UnlockChosenSubscriberEmote",
        "query": r#"mutation UnlockChosenSubscriberEmote($input: UnlockChosenSubscriberEmoteInput!) {
  unlockChosenSubscriberEmote(input: $input) {
    balance
    error {
      code
      __typename
    }
    __typename
  }
}"#,
        "variables": {
            "input": {
                "channelID": channel_id,
                "emoteID": emote_id,
                "cost": cost,
                "transactionID": transaction_id
            }
        }
    });

    debug!(
        "[UnlockChosenEmote] Sending payload: {}",
        serde_json::to_string_pretty(&payload).unwrap_or_default()
    );

    let response = client
        .post("https://gql.twitch.tv/gql")
        .header("Client-Id", CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("X-Device-Id", &device_id)
        .header("Client-Session-Id", &session_id)
        .json(&payload)
        .send()
        .await
        .map_err(|e| t_args("rs-drops-unlock-emote-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    let status = response.status();
    if status == reqwest::StatusCode::UNAUTHORIZED {
        log::warn!("unlock_emote unauthorized (401, channel={})", channel_id);
        return Ok(crate::models::drops::RedemptionResult {
            success: false,
            error_code: Some("UNAUTHENTICATED".to_string()),
            error_message: Some(crate::services::channel_rewards::signed_out_text()),
            new_balance: None,
            unlocked_emote: None,
        });
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| t_args("rs-drops-parse-response-failed", &[("error", FluentValue::from(e.to_string()))]))?;

    debug!(
        "[UnlockChosenEmote] Response: {}",
        serde_json::to_string_pretty(&result).unwrap_or_default()
    );

    // Check for GQL errors
    if let Some(errors) = result.get("errors").and_then(|e| e.as_array()) {
        if !errors.is_empty() {
            let error_msg = errors[0]
                .get("message")
                .and_then(|m| m.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-drops-unknown-error"));
            return Ok(crate::models::drops::RedemptionResult {
                success: false,
                error_code: Some("GQL_ERROR".to_string()),
                error_message: Some(error_msg),
                new_balance: None,
                unlocked_emote: None,
            });
        }
    }

    // Check for mutation-specific errors
    if let Some(error) = result["data"]["unlockChosenSubscriberEmote"]["error"].as_object() {
        let error_code = error
            .get("code")
            .and_then(|v| v.as_str())
            .unwrap_or("UNKNOWN");
        return Ok(crate::models::drops::RedemptionResult {
            success: error_code == "EMOTE_ALREADY_ENTITLED", // Already owned counts as success
            error_code: Some(error_code.to_string()),
            error_message: Some(match error_code {
                "INSUFFICIENT_POINTS" => t("rs-drops-err-not-enough-points"),
                "NOT_AVAILABLE" => t("rs-drops-err-this-reward-unavailable"),
                "COOLDOWN" => t("rs-drops-err-cooldown"),
                "EMOTE_ALREADY_ENTITLED" => t("rs-drops-err-emote-owned"),
                _ => t_args("rs-drops-err-unlock-code", &[("code", FluentValue::from(error_code))]),
            }),
            new_balance: result["data"]["unlockChosenSubscriberEmote"]["balance"]
                .as_i64()
                .map(|b| b as i32),
            unlocked_emote: None,
        });
    }

    // Check for success - error should be null and balance should be present
    let payload = &result["data"]["unlockChosenSubscriberEmote"];
    if payload.is_object() && payload["error"].is_null() {
        let new_balance = payload["balance"].as_i64().map(|b| b as i32);

        // Construct the unlocked emote from the emote_id we sent
        // (the response doesn't include emote info)
        let unlocked_emote = Some(crate::models::drops::UnlockedEmote {
            id: emote_id.clone(),
            name: emote_id.clone(), // We'll use the token from frontend
            image_url: format!(
                "https://static-cdn.jtvnw.net/emoticons/v2/{}/default/dark/2.0",
                emote_id
            ),
        });

        debug!(
            "Successfully unlocked emote {} on channel {} - New balance: {:?}",
            emote_id, channel_id, new_balance
        );

        return Ok(crate::models::drops::RedemptionResult {
            success: true,
            error_code: None,
            error_message: None,
            new_balance,
            unlocked_emote,
        });
    }

    // Unexpected response
    Ok(crate::models::drops::RedemptionResult {
        success: false,
        error_code: Some("UNKNOWN".to_string()),
        error_message: Some(t("rs-drops-err-unexpected-response")),
        new_balance: None,
        unlocked_emote: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_patch_changes_only_its_keys() {
        let current = DropsSettings {
            priority_games: vec!["Rust".to_string()],
            ..DropsSettings::default()
        };
        let mut patch = serde_json::Map::new();
        patch.insert("auto_claim_drops".to_string(), serde_json::json!(false));
        let next = apply_drops_patch(&current, patch).unwrap();
        assert!(!next.auto_claim_drops);
        assert_eq!(next.priority_games, vec!["Rust".to_string()]);
        assert_eq!(next.auto_claim_channel_points, current.auto_claim_channel_points);
    }

    #[test]
    fn a_patch_of_the_wrong_type_is_refused() {
        let mut patch = serde_json::Map::new();
        patch.insert("auto_claim_drops".to_string(), serde_json::json!("yes"));
        assert!(apply_drops_patch(&DropsSettings::default(), patch).is_err());
    }

    #[test]
    fn parsed_rewards_carry_limits_cooldowns_and_type() {
        let custom = serde_json::json!({
            "id": "c1", "title": "Run an ad", "cost": 100,
            "isEnabled": true, "isPaused": false, "isInStock": true,
            "cooldownExpiresAt": "2023-11-14T22:14:20Z",
            "redemptionsRedeemedCurrentStream": 3,
            "maxPerStreamSetting": { "isEnabled": true, "maxPerStream": 3 },
            "maxPerUserPerStreamSetting": { "isEnabled": false, "maxPerUserPerStream": 1 },
            "globalCooldownSetting": { "isEnabled": true, "globalCooldownSeconds": 60 }
        });
        let c = parse_reward(&custom, false).unwrap();
        assert_eq!(c.max_per_stream, Some(3));
        assert_eq!(c.max_per_user_per_stream, None);
        assert_eq!(c.global_cooldown_seconds, Some(60));
        assert_eq!(c.redemptions_redeemed_current_stream, Some(3));
        assert_eq!(c.reward_type, None);

        let auto = serde_json::json!({
            "id": "1:SEND_HIGHLIGHTED_MESSAGE", "type": "SEND_HIGHLIGHTED_MESSAGE",
            "cost": null, "defaultCost": 100, "isEnabled": true, "isInStock": true,
            "pricingType": "POINTS", "cooldownExpiresAt": "2023-11-14T22:14:20Z",
            "globalCooldownSetting": { "isEnabled": true, "globalCooldownSeconds": 30 }
        });
        let a = parse_automatic_reward(&auto).unwrap();
        assert_eq!(a.reward_type.as_deref(), Some(HIGHLIGHTED_MESSAGE_REWARD));
        assert!(a.is_user_input_required);
        assert_eq!(a.cooldown_expires_at.as_deref(), Some("2023-11-14T22:14:20Z"));
        assert_eq!(a.global_cooldown_seconds, Some(30));
        assert!(!a.is_hidden_for_subs);
        assert_eq!(a.description, None, "the title says what it does");
    }

    #[test]
    fn parsed_rewards_carry_sub_flags_and_descriptions() {
        let custom = serde_json::json!({
            "id": "c2", "title": "VIP for a day", "cost": 50000,
            "isSubOnly": true, "prompt": "Pick a colour"
        });
        let c = parse_reward(&custom, false).unwrap();
        assert!(c.is_sub_only);
        assert_eq!(c.prompt.as_deref(), Some("Pick a colour"));
        assert_eq!(c.description, None);

        let bypass = serde_json::json!({
            "id": "1:SINGLE_MESSAGE_BYPASS_SUB_MODE", "type": "SINGLE_MESSAGE_BYPASS_SUB_MODE",
            "cost": 3000, "defaultCost": 350, "isEnabled": true, "isHiddenForSubs": true,
            "pricingType": "POINTS"
        });
        let b = parse_automatic_reward(&bypass).unwrap();
        assert_eq!(b.title, "Send a Message in Sub-Only Mode");
        assert!(b.is_hidden_for_subs);
        assert!(b.is_user_input_required);
        assert_eq!(b.prompt, None);
        assert_eq!(b.description, None, "the title says what it does");
    }

    #[test]
    fn a_points_batch_asks_the_persisted_query_once_per_login() {
        let body = points_batch_body(&["XQC".to_string(), "shroud".to_string()]);
        assert_eq!(body.len(), 2);
        assert_eq!(body[0]["operationName"], "ChannelPointsContext");
        assert_eq!(body[0]["variables"]["channelLogin"], "xqc", "logins are sent lowercased");
        assert_eq!(body[1]["variables"]["channelLogin"], "shroud");
        assert_eq!(body[0]["extensions"]["persistedQuery"]["sha256Hash"], CHANNEL_POINTS_CONTEXT_HASH);
        assert!(body[0].get("query").is_none(), "no inline document");
    }

    #[test]
    fn a_points_batch_answer_maps_by_position_and_marks_failed_items() {
        let item = |balance: serde_json::Value| {
            serde_json::json!({ "data": { "community": { "channel": { "self": { "communityPoints": { "balance": balance } } } } } })
        };
        let answer = serde_json::json!([
            item(serde_json::json!(1200)),
            { "errors": [{ "message": "service timeout" }] },
            { "data": { "community": { "channel": null } } },
            { "data": { "community": { "channel": { "self": null } } } },
            item(serde_json::json!(-3)),
            { "data": {} },
            { "data": { "community": null } },
        ]);
        assert_eq!(
            points_batch_balances(&answer, 7),
            Ok(vec![Some(1200), None, Some(0), Some(0), Some(0), None, Some(0)])
        );
        assert!(points_batch_balances(&answer, 4).is_err(), "a length that does not match is not mapped");
        assert!(points_batch_balances(&serde_json::json!({ "error": "Bad Request" }), 1).is_err());
    }

    #[test]
    fn points_batch_has_viewer_rejects_unauthenticated_self_null_batches() {
        let anon = serde_json::json!([
            { "data": { "community": { "channel": { "self": null } } } },
            { "data": { "community": { "channel": { "self": null } } } },
        ]);
        assert!(!points_batch_has_viewer(&anon), "every channel had self: null -> dead/unauthenticated token");

        let mixed = serde_json::json!([
            { "data": { "community": { "channel": { "self": null } } } },
            { "data": { "community": { "channel": { "self": { "communityPoints": { "balance": 0 } } } } } },
        ]);
        assert!(points_batch_has_viewer(&mixed), "at least one channel carried a self object -> authenticated");

        let all_gone = serde_json::json!([
            { "data": { "community": null } },
            { "data": { "community": { "channel": null } } },
        ]);
        assert!(points_batch_has_viewer(&all_gone), "no live channel objects to judge auth on");
    }
}
