use log::debug;
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::services::hype_train_kind::{train_look, Facts, TrainLook, HEIST_THEME_UNTIL_MS};

// Use Twitch web client ID - works without authentication for read operations
const WEB_CLIENT_ID: &str = env!("TWITCH_WEB_CLIENT_ID");
const GQL_URL: &str = "https://gql.twitch.tv/gql";

// Raw documents, not persisted hashes: the train's kind, treasure and shared
// details are newer than any hash Twitch keeps for anonymous callers (the
// web's own newer bulk hash answers PersistedQueryNotFound). All public.

/// One request per watch poll: whether the channel runs a train and of what
/// kind, and the train itself (progress, treasure discount, shared
/// participants with their categories, the channel's color, its category).
///
/// The two halves disagree at both ends of a train and at every level (recorded on 25 live trains,
/// 2026-12-12). `execution` is the train: it is gone the second the timer runs out and changes its
/// level, goal and end time together. The status list trails it: it says "active" for about 8 s
/// more, can flicker back after that, and its `level` arrives 3 to 13 s late and can bounce. So the
/// execution says whether a train runs and how far it is, and the status list only what kind it is.
const LIVE_QUERY: &str = "query HypeTrainLive($channelIDs: [ID!]!, $login: String!) { allActiveHypeTrainStatuses(channelIDs: $channelIDs) { id level hypeTrainType isGoldenKappaTrain isAllTimeHighTrain isTreasureTrain isSharedTrain channel { id } } user(login: $login) { stream { game { id } } channel { hypeTrain { execution { id startedAt expiresAt endedAt isGoldenKappaTrain isTreasureTrain self { isEligibleForRewards } treasureTrainDetails { discountPercentage discountLevelThreshold } sharedHypeTrainDetails { sharedProgress { user { id stream { game { id } } } } } config { primaryHexColor participationConversionRates { source action value } potentialRewards { level value { __typename ... on HypeTrainEmoteReward { emote { id token } } ... on HypeTrainBadgeReward { badge { id setID title description imageURL(size: DOUBLE) } } } } } variantTrainDetails { __typename ... on PromoTrainDetails { sponsorBannerEligibility { shouldShowSponsorLogo sponsor } topGifters { items { edges { node { rank score user { id login displayName } } } } } } } progress { progression goal total level { value } } } } } } }";

/// The stream cards' badges: which of many channels run a train, and its kind.
const BADGES_QUERY: &str = "query HypeTrainBadges($channelIDs: [ID!]!) { allActiveHypeTrainStatuses(channelIDs: $channelIDs) { id level hypeTrainType isGoldenKappaTrain isAllTimeHighTrain isTreasureTrain isSharedTrain channel { id } } }";

/// The categories of the channels running a regular train, asked only while
/// the Heist Train theme runs (a heist is a regular train on GTA VI).
const GAMES_QUERY: &str = "query HypeTrainGames($ids: [ID!]!) { users(ids: $ids) { id stream { game { id } } } }";

/// Create headers for GQL requests (no auth required for read operations)
fn create_gql_headers() -> HeaderMap {
    let device_id = Uuid::new_v4().to_string().replace("-", "");
    let session_id = Uuid::new_v4().to_string().replace("-", "");

    let mut headers = HeaderMap::new();
    headers.insert("Client-ID", HeaderValue::from_static(WEB_CLIENT_ID));
    headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
    headers.insert("X-Device-Id", HeaderValue::from_str(&device_id).unwrap());
    headers.insert(
        "Client-Session-Id",
        HeaderValue::from_str(&session_id).unwrap(),
    );
    headers
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

// ============================================================================
// GQL RESPONSE STRUCTS
// ============================================================================

#[derive(Debug, Deserialize)]
struct GqlResponse<T> {
    data: Option<T>,
    #[serde(default)]
    errors: Vec<GqlError>,
}

#[derive(Debug, Deserialize)]
struct GqlError {
    #[serde(default)]
    message: String,
}

#[derive(Debug, Deserialize)]
struct StatusesData {
    #[serde(rename = "allActiveHypeTrainStatuses")]
    all_active_hype_train_statuses: Option<Vec<ActiveHypeTrainStatus>>,
}

#[derive(Debug, Deserialize)]
struct ActiveHypeTrainStatus {
    id: String,
    channel: IdOnly,
    level: i32,
    #[serde(rename = "hypeTrainType")]
    hype_train_type: Option<String>,
    #[serde(rename = "isGoldenKappaTrain")]
    is_golden_kappa_train: Option<bool>,
    #[serde(rename = "isAllTimeHighTrain")]
    is_all_time_high_train: Option<bool>,
    #[serde(rename = "isTreasureTrain")]
    is_treasure_train: Option<bool>,
    #[serde(rename = "isSharedTrain")]
    is_shared_train: Option<bool>,
}

impl ActiveHypeTrainStatus {
    fn facts<'a>(&'a self, games: Vec<&'a str>, now_ms: i64) -> Facts<'a> {
        Facts {
            train_type: self.hype_train_type.as_deref(),
            golden_kappa: self.is_golden_kappa_train.unwrap_or(false),
            treasure: self.is_treasure_train.unwrap_or(false),
            shared: self.is_shared_train.unwrap_or(false),
            all_time_high: self.is_all_time_high_train.unwrap_or(false),
            games,
            now_ms,
            ..Facts::default()
        }
    }
}

#[derive(Debug, Deserialize)]
struct IdOnly {
    id: String,
}

#[derive(Debug, Deserialize)]
struct LiveData {
    #[serde(rename = "allActiveHypeTrainStatuses")]
    all_active_hype_train_statuses: Option<Vec<ActiveHypeTrainStatus>>,
    user: Option<LiveUser>,
}

#[derive(Debug, Deserialize)]
struct LiveUser {
    stream: Option<StreamGame>,
    channel: Option<LiveChannel>,
}

#[derive(Debug, Deserialize)]
struct StreamGame {
    game: Option<IdOnly>,
}

#[derive(Debug, Deserialize)]
struct LiveChannel {
    #[serde(rename = "hypeTrain")]
    hype_train: Option<HypeTrainContainer>,
}

#[derive(Debug, Deserialize)]
struct HypeTrainContainer {
    execution: Option<HypeTrainExecution>,
}

#[derive(Debug, Deserialize)]
struct HypeTrainExecution {
    id: String,
    #[serde(rename = "endedAt")]
    ended_at: Option<String>,
    #[serde(rename = "isGoldenKappaTrain")]
    is_golden_kappa_train: Option<bool>,
    #[serde(rename = "startedAt")]
    started_at: Option<String>,
    #[serde(rename = "expiresAt")]
    expires_at: Option<String>,
    #[serde(rename = "isTreasureTrain")]
    is_treasure_train: Option<bool>,
    #[serde(rename = "self")]
    viewer_self: Option<HypeTrainViewerSelf>,
    #[serde(rename = "treasureTrainDetails")]
    treasure_train_details: Option<TreasureDetails>,
    #[serde(rename = "sharedHypeTrainDetails")]
    shared_hype_train_details: Option<SharedDetails>,
    #[serde(rename = "variantTrainDetails")]
    variant_train_details: Option<VariantTrainDetails>,
    config: Option<TrainConfig>,
    progress: Option<HypeTrainProgress>,
}

#[derive(Debug, Deserialize)]
struct HypeTrainViewerSelf {
    #[serde(rename = "isEligibleForRewards")]
    is_eligible_for_rewards: Option<bool>,
}

#[derive(Debug, Deserialize)]
struct VariantTrainDetails {
    #[serde(rename = "__typename")]
    typename: Option<String>,
    #[serde(rename = "topGifters")]
    top_gifters: Option<TopGiftersContainer>,
}

#[derive(Debug, Deserialize)]
struct TopGiftersContainer {
    items: Option<TopGiftersConnection>,
}

#[derive(Debug, Deserialize)]
struct TopGiftersConnection {
    #[serde(default)]
    edges: Vec<TopGifterEdge>,
}

#[derive(Debug, Deserialize)]
struct TopGifterEdge {
    node: Option<TopGifterNode>,
}

#[derive(Debug, Deserialize)]
struct TopGifterNode {
    rank: Option<i32>,
    score: Option<i32>,
    user: Option<TopGifterUser>,
}

#[derive(Debug, Deserialize)]
struct TopGifterUser {
    login: Option<String>,
    #[serde(rename = "displayName")]
    display_name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TreasureDetails {
    #[serde(rename = "discountPercentage")]
    discount_percentage: Option<i32>,
    #[serde(rename = "discountLevelThreshold")]
    discount_level_threshold: Option<i32>,
}

#[derive(Debug, Deserialize)]
struct SharedDetails {
    #[serde(rename = "sharedProgress", default)]
    shared_progress: Option<Vec<SharedProgress>>,
}

#[derive(Debug, Deserialize)]
struct SharedProgress {
    user: Option<SharedUser>,
}

#[derive(Debug, Deserialize)]
struct SharedUser {
    stream: Option<StreamGame>,
}

#[derive(Debug, Deserialize)]
struct TrainConfig {
    #[serde(rename = "primaryHexColor")]
    primary_hex_color: Option<String>,
    #[serde(rename = "participationConversionRates", default)]
    participation_conversion_rates: Vec<ConversionRate>,
    #[serde(rename = "potentialRewards", default)]
    potential_rewards: Vec<PotentialReward>,
}

#[derive(Debug, Deserialize)]
struct ConversionRate {
    source: Option<String>,
    action: Option<String>,
    value: Option<i32>,
}

#[derive(Debug, Deserialize)]
struct PotentialReward {
    level: Option<i32>,
    value: Option<PotentialRewardValue>,
}

#[derive(Debug, Deserialize)]
struct PotentialRewardValue {
    #[serde(rename = "__typename")]
    typename: Option<String>,
    emote: Option<RewardEmoteNode>,
    badge: Option<RewardBadgeNode>,
}

#[derive(Debug, Deserialize)]
struct RewardEmoteNode {
    id: Option<String>,
    token: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RewardBadgeNode {
    id: Option<String>,
    #[serde(rename = "setID")]
    set_id: Option<String>,
    title: Option<String>,
    description: Option<String>,
    #[serde(rename = "imageURL")]
    image_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct HypeTrainProgress {
    progression: Option<i32>, // current progress within level (this is the key field!)
    goal: Option<i32>,        // total points needed for current level
    total: Option<i32>,       // total contributions across all levels
    level: Option<LevelValue>,
}

#[derive(Debug, Deserialize)]
struct LevelValue {
    value: i32,
}

#[derive(Debug, Deserialize)]
struct GamesData {
    users: Option<Vec<Option<GameUser>>>,
}

#[derive(Debug, Deserialize)]
struct GameUser {
    id: String,
    stream: Option<StreamGame>,
}

/// One raw document to Twitch; attaches OAuth when `token` is provided.
async fn post_with_token<T: for<'de> Deserialize<'de>>(
    operation: &str,
    query: &str,
    variables: serde_json::Value,
    token: Option<&str>,
) -> Result<T, String> {
    let body = serde_json::json!({ "operationName": operation, "query": query, "variables": variables });
    let mut headers = create_gql_headers();
    if let Some(tok) = token.map(str::trim).filter(|t| !t.is_empty()) {
        if let Ok(val) = HeaderValue::from_str(&format!("OAuth {tok}")) {
            headers.insert(AUTHORIZATION, val);
        }
    }
    let response = crate::services::http::client()
        .post(GQL_URL)
        .headers(headers)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;
    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status()));
    }
    let text = response.text().await.map_err(|e| format!("Read error: {}", e))?;
    let parsed: GqlResponse<T> = serde_json::from_str(&text).map_err(|e| format!("Parse error: {}", e))?;
    if let Some(first) = parsed.errors.first() {
        return Err(format!("{operation}: {}", first.message));
    }
    parsed.data.ok_or_else(|| format!("{operation}: no data"))
}

/// One raw document to Twitch, anonymously; GraphQL errors are an error.
async fn post<T: for<'de> Deserialize<'de>>(operation: &str, query: &str, variables: serde_json::Value) -> Result<T, String> {
    post_with_token(operation, query, variables, None).await
}

/// Try with the signed-in Twitch OAuth token so `execution.self.isEligibleForRewards`
/// populates; fall back to anonymous headers if signed out or if the authed read fails.
async fn post_maybe_authed<T: for<'de> Deserialize<'de>>(
    operation: &str,
    query: &str,
    variables: serde_json::Value,
) -> Result<T, String> {
    if let Ok(token) = crate::services::twitch_service::TwitchService::get_token().await {
        if !token.trim().is_empty() {
            match post_with_token(operation, query, variables.clone(), Some(&token)).await {
                Ok(data) => return Ok(data),
                Err(err) => {
                    debug!("[HypeTrain] authed {operation} failed ({err}), falling back to anonymous");
                }
            }
        }
    }
    post(operation, query, variables).await
}

// ============================================================================
// PUBLIC API STRUCTS (sent to frontend)
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PromoBadgeReward {
    pub id: String,
    pub set_id: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    pub image_url: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PromoEmoteReward {
    pub id: String,
    pub token: String,
    pub image_url: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PromoLevelReward {
    pub level: i32,
    pub unlocked: bool,
    pub claimed: bool,
    pub badges: Vec<PromoBadgeReward>,
    pub emotes: Vec<PromoEmoteReward>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PromoTopGifter {
    pub rank: i32,
    pub score: i32,
    pub login: String,
    pub display_name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PromoTrainDetails {
    pub level: i32,
    pub progression: i32,
    pub goal: i32,
    pub gifts_to_next: Option<i32>,
    pub is_eligible_for_rewards: Option<bool>,
    pub rewards: Vec<PromoLevelReward>,
    pub top_gifters: Vec<PromoTopGifter>,
    pub discount_percent: Option<i32>,
    pub ends_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HypeTrainStatus {
    pub is_active: bool,
    pub id: Option<String>,
    pub level: i32,
    pub progress: i32,
    pub goal: i32,
    pub total: i32,
    pub started_at: Option<String>,
    pub expires_at: Option<String>,
    pub is_level_up: bool,
    /// Kept for older builds; `look.kind` says it now.
    pub is_golden_kappa: bool,
    /// The kind of train and how the bars draw it.
    pub look: TrainLook,
    /// Structured Bonus Round / Promo Train leveling details when active.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub promo: Option<PromoTrainDetails>,
}

impl Default for HypeTrainStatus {
    fn default() -> Self {
        HypeTrainStatus {
            is_active: false,
            id: None,
            level: 1,
            progress: 0,
            goal: 0,
            total: 0,
            started_at: None,
            expires_at: None,
            is_level_up: false,
            is_golden_kappa: false,
            look: TrainLook::default(),
            promo: None,
        }
    }
}

/// Lightweight status for bulk queries (badge display)
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct HypeTrainBulkStatus {
    pub channel_id: String,
    pub is_active: bool,
    pub level: i32,
    pub is_golden_kappa: bool,
    /// The kind of train, for the badge's color and word.
    pub look: TrainLook,
}

/// Fetch Hype Train status for multiple channels in a single GQL request
/// Used for badge display on stream cards in Home and Sidebar
#[tauri::command]
pub async fn get_bulk_hype_train_status(
    channel_ids: Vec<String>,
) -> Result<Vec<HypeTrainBulkStatus>, String> {
    if channel_ids.is_empty() {
        return Ok(vec![]);
    }
    let data: StatusesData =
        post("HypeTrainBadges", BADGES_QUERY, serde_json::json!({ "channelIDs": channel_ids })).await?;
    let active_trains = data.all_active_hype_train_statuses.unwrap_or_default();
    let now = now_ms();

    // A heist is a regular train on GTA VI: while the theme runs, ask the
    // categories of the channels running a regular train (a small second ask,
    // only when there are any). Without an answer they stay regular.
    let regular: Vec<String> = active_trains
        .iter()
        .filter(|t| now < HEIST_THEME_UNTIL_MS && t.hype_train_type.as_deref().map_or(true, |k| k.eq_ignore_ascii_case("REGULAR")))
        .map(|t| t.channel.id.clone())
        .collect();
    let mut games: std::collections::HashMap<String, String> = std::collections::HashMap::new();
    if !regular.is_empty() {
        match post::<GamesData>("HypeTrainGames", GAMES_QUERY, serde_json::json!({ "ids": regular })).await {
            Ok(found) => {
                for user in found.users.unwrap_or_default().into_iter().flatten() {
                    if let Some(game) = user.stream.and_then(|s| s.game) {
                        games.insert(user.id, game.id);
                    }
                }
            }
            Err(e) => debug!("[HypeTrain] categories for the badges: {e}"),
        }
    }

    let active_map: std::collections::HashMap<&str, &ActiveHypeTrainStatus> =
        active_trains.iter().map(|t| (t.channel.id.as_str(), t)).collect();

    Ok(channel_ids
        .iter()
        .map(|channel_id| match active_map.get(channel_id.as_str()) {
            Some(train) => {
                let game: Vec<&str> = games.get(channel_id).map(|g| vec![g.as_str()]).unwrap_or_default();
                HypeTrainBulkStatus {
                    channel_id: channel_id.clone(),
                    is_active: true,
                    level: train.level,
                    is_golden_kappa: train.is_golden_kappa_train.unwrap_or(false),
                    look: train_look(&train.facts(game, now)),
                }
            }
            None => HypeTrainBulkStatus {
                channel_id: channel_id.clone(),
                is_active: false,
                level: 0,
                is_golden_kappa: false,
                look: TrainLook::default(),
            },
        })
        .collect())
}

/// Fetch current Hype Train status for a channel via GQL: one request asks
/// whether it runs a train (and its kind) and reads the train itself.
#[tauri::command]
pub async fn get_hype_train_status(
    channel_id: String,
    channel_login: String,
) -> Result<HypeTrainStatus, String> {
    let data: LiveData = post_maybe_authed(
        "HypeTrainLive",
        LIVE_QUERY,
        serde_json::json!({ "channelIDs": [channel_id], "login": channel_login }),
    )
    .await?;

    Ok(status_of(data, &channel_id, &channel_login, now_ms()))
}

const BONUS_ROUND_DEFAULT_DISCOUNT_PERCENT: i32 = 35;

fn gift_sub_points(rates: &[ConversionRate]) -> Option<i32> {
    rates
        .iter()
        .find(|r| {
            r.source.as_deref().is_some_and(|s| s.eq_ignore_ascii_case("SUBS"))
                && r.action.as_deref().is_some_and(|a| a.eq_ignore_ascii_case("TIER_1_GIFTED_SUB"))
        })
        .or_else(|| {
            rates.iter().find(|r| {
                r.source.as_deref().is_some_and(|s| s.eq_ignore_ascii_case("SUBS"))
                    && r.action.as_deref().is_some_and(|a| a.to_ascii_uppercase().contains("GIFT"))
            })
        })
        .and_then(|r| r.value)
        .filter(|&v| v > 0)
}

fn build_promo_details(
    exec: &HypeTrainExecution,
    level: i32,
    progression: i32,
    goal: i32,
) -> PromoTrainDetails {
    let is_eligible_for_rewards = exec.viewer_self.as_ref().and_then(|s| s.is_eligible_for_rewards);
    let remaining = (goal - progression).max(0);
    let gifts_to_next = exec
        .config
        .as_ref()
        .and_then(|c| gift_sub_points(&c.participation_conversion_rates))
        .map(|per_gift| if remaining == 0 { 0 } else { (remaining + per_gift - 1) / per_gift });

    let mut by_level: std::collections::BTreeMap<i32, (Vec<PromoBadgeReward>, Vec<PromoEmoteReward>)> =
        std::collections::BTreeMap::new();
    if let Some(cfg) = exec.config.as_ref() {
        for item in &cfg.potential_rewards {
            let Some(reward_level) = item.level.filter(|&l| l >= 1) else { continue };
            let Some(val) = item.value.as_ref() else { continue };
            let entry = by_level.entry(reward_level).or_default();
            match val.typename.as_deref() {
                Some("HypeTrainBadgeReward") => {
                    if let Some(badge) = val.badge.as_ref() {
                        let id = badge.id.clone().unwrap_or_default();
                        let image_url = badge.image_url.clone().unwrap_or_default();
                        if !id.is_empty() && !image_url.is_empty() {
                            entry.0.push(PromoBadgeReward {
                                id,
                                set_id: badge.set_id.clone().unwrap_or_default(),
                                title: badge.title.clone().unwrap_or_default(),
                                description: badge.description.clone().filter(|d| !d.trim().is_empty()),
                                image_url,
                            });
                        }
                    }
                }
                Some("HypeTrainEmoteReward") => {
                    if let Some(emote) = val.emote.as_ref() {
                        let id = emote.id.clone().unwrap_or_default();
                        let token = emote.token.clone().unwrap_or_default();
                        if !id.is_empty() && !token.is_empty() {
                            let image_url =
                                format!("https://static-cdn.jtvnw.net/emoticons/v2/{id}/default/dark/2.0");
                            entry.1.push(PromoEmoteReward { id, token, image_url });
                        }
                    }
                }
                _ => {}
            }
        }
    }

    let rewards: Vec<PromoLevelReward> = by_level
        .into_iter()
        .map(|(reward_level, (badges, emotes))| {
            let unlocked = level >= reward_level;
            let claimed = unlocked && is_eligible_for_rewards == Some(true);
            PromoLevelReward { level: reward_level, unlocked, claimed, badges, emotes }
        })
        .collect();

    let mut top_gifters: Vec<PromoTopGifter> = exec
        .variant_train_details
        .as_ref()
        .and_then(|v| v.top_gifters.as_ref())
        .and_then(|tg| tg.items.as_ref())
        .map(|conn| {
            conn.edges
                .iter()
                .filter_map(|edge| {
                    let node = edge.node.as_ref()?;
                    let user = node.user.as_ref()?;
                    let login = user.login.clone().filter(|s| !s.is_empty())?;
                    let display_name = user
                        .display_name
                        .clone()
                        .filter(|s| !s.is_empty())
                        .unwrap_or_else(|| login.clone());
                    Some(PromoTopGifter {
                        rank: node.rank.unwrap_or(0),
                        score: node.score.unwrap_or(0),
                        login,
                        display_name,
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    top_gifters.sort_by_key(|g| g.rank);
    top_gifters.truncate(5);

    let discount_percent = exec
        .treasure_train_details
        .as_ref()
        .and_then(|d| d.discount_percentage)
        .filter(|&p| p > 0)
        .or(Some(BONUS_ROUND_DEFAULT_DISCOUNT_PERCENT));

    PromoTrainDetails {
        level,
        progression,
        goal,
        gifts_to_next,
        is_eligible_for_rewards,
        rewards,
        top_gifters,
        discount_percent,
        ends_at: exec.expires_at.clone(),
    }
}

/// The train in one answer. No execution (or an ended one) is no train, whatever the status list
/// still says.
fn status_of(data: LiveData, channel_id: &str, channel_login: &str, now: i64) -> HypeTrainStatus {
    let train_status =
        data.all_active_hype_train_statuses.unwrap_or_default().into_iter().find(|s| s.channel.id == channel_id);
    let user = data.user;
    let channel_game = user.as_ref().and_then(|u| u.stream.as_ref()).and_then(|s| s.game.as_ref()).map(|g| g.id.clone());
    let Some(exec) = user
        .and_then(|u| u.channel)
        .and_then(|c| c.hype_train)
        .and_then(|h| h.execution)
        .filter(|e| e.ended_at.is_none())
    else {
        return HypeTrainStatus::default();
    };
    let Some(steps) = exec.progress.as_ref().filter(|p| p.goal.unwrap_or(0) > 0) else {
        return HypeTrainStatus::default();
    };
    let (progress, goal, total) = (steps.progression.unwrap_or(0), steps.goal.unwrap_or(0), steps.total.unwrap_or(0));
    let level =
        steps.level.as_ref().map(|l| l.value).or(train_status.as_ref().map(|s| s.level)).unwrap_or(1).max(1);
    let golden = exec.is_golden_kappa_train.unwrap_or(false)
        || train_status.as_ref().and_then(|s| s.is_golden_kappa_train).unwrap_or(false);

    // Every category the train runs in: the channel's and each shared participant's.
    let mut games: Vec<String> = channel_game.into_iter().collect();
    if let Some(shared) = exec.shared_hype_train_details.as_ref() {
        for part in shared.shared_progress.iter().flatten() {
            if let Some(game) = part.user.as_ref().and_then(|u| u.stream.as_ref()).and_then(|s| s.game.as_ref()) {
                games.push(game.id.clone());
            }
        }
    }
    let games: Vec<&str> = games.iter().map(String::as_str).collect();
    let mut facts = match train_status.as_ref() {
        Some(status) => status.facts(games, now),
        None => Facts { games, now_ms: now, ..Facts::default() },
    };
    facts.golden_kappa = golden;
    facts.treasure |= exec.is_treasure_train.unwrap_or(false);
    let is_promo = exec
        .variant_train_details
        .as_ref()
        .and_then(|v| v.typename.as_deref())
        .is_some_and(|t| t == "PromoTrainDetails")
        || train_status
            .as_ref()
            .and_then(|s| s.hype_train_type.as_deref())
            .map(str::to_ascii_uppercase)
            .is_some_and(|t| matches!(t.as_str(), "PROMO" | "PROMO_TRAIN" | "BONUS_ROUND"));
    facts.promo = is_promo;
    facts.treasure_details = exec
        .treasure_train_details
        .as_ref()
        .and_then(|d| Some((d.discount_percentage?, d.discount_level_threshold.unwrap_or(1))));
    facts.channel_color = exec.config.as_ref().and_then(|c| c.primary_hex_color.as_deref());
    let look = train_look(&facts);
    let promo = is_promo.then(|| build_promo_details(&exec, level, progress, goal));

    debug!(
        "[HypeTrain] {} level {} ({}{}) {}/{} on {}",
        look.name, level, look.kind, look.theme.as_deref().map(|t| format!(", {t}")).unwrap_or_default(),
        progress, goal, channel_login
    );

    HypeTrainStatus {
        is_active: true,
        is_golden_kappa: golden,
        // The id the status list gives the same train, so a train keeps one id whichever half answers.
        id: Some(format!("{channel_id}-{}", exec.id)),
        level,
        progress,
        goal,
        total,
        started_at: exec.started_at,
        expires_at: exec.expires_at,
        is_level_up: false,
        look,
        promo,
    }
}

/// Show `login`'s hype train in this window. One poll per channel serves every
/// surface in every window (see services/hype_train_watch.rs).
#[tauri::command]
pub async fn hype_train_watch(
    app: crate::rt::AppHandle,
    window: crate::rt::WebviewWindow,
    login: String,
    channel_id: Option<String>,
    name: Option<String>,
) -> Result<(), String> {
    crate::services::hype_train_watch::watch(
        &app,
        window.label(),
        &login,
        channel_id,
        name.as_deref().unwrap_or_default(),
    );
    Ok(())
}

/// Stop showing `login`'s hype train in this window.
#[tauri::command]
pub async fn hype_train_unwatch(window: crate::rt::WebviewWindow, login: String) -> Result<(), String> {
    crate::services::hype_train_watch::unwatch(window.label(), &login);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    const CHANNEL: &str = "150731000";

    fn answer(status: Value, execution: Value) -> HypeTrainStatus {
        let data: LiveData = serde_json::from_value(json!({
            "allActiveHypeTrainStatuses": status,
            "user": { "stream": { "game": { "id": "1" } }, "channel": { "hypeTrain": { "execution": execution } } },
        }))
        .unwrap();
        status_of(data, CHANNEL, "chan", 0)
    }

    fn listed(level: i32) -> Value {
        json!([{ "id": format!("{CHANNEL}-59c40b"), "level": level, "channel": { "id": CHANNEL }, "hypeTrainType": "REGULAR" }])
    }

    fn running(level: i32, progression: i32, goal: i32) -> Value {
        json!({ "id": "59c40b", "startedAt": "2026-12-12T23:00:00Z", "expiresAt": "2026-12-12T23:05:00Z", "endedAt": null,
                "progress": { "progression": progression, "goal": goal, "total": 9600, "level": { "value": level } } })
    }

    #[test]
    fn a_train_whose_details_are_gone_is_over_though_the_list_still_says_active() {
        assert!(answer(listed(5), running(5, 1800, 3000)).is_active);
        assert!(!answer(listed(5), Value::Null).is_active, "the 8 s after the timer ran out");
        let mut ended = running(5, 1800, 3000);
        ended["endedAt"] = json!("2026-12-12T23:05:00Z");
        assert!(!answer(listed(5), ended).is_active);
    }

    #[test]
    fn the_level_is_the_trains_own_and_never_the_late_one() {
        let up = answer(listed(13), running(16, 10460, 22400));
        assert_eq!((up.level, up.progress, up.goal), (16, 10460, 22400));
    }

    #[test]
    fn a_train_shows_before_the_list_has_it_under_the_same_id() {
        let early = answer(json!([]), running(2, 0, 2500));
        assert!(early.is_active);
        assert_eq!(early.id, answer(listed(2), running(2, 0, 2500)).id);
    }

    #[test]
    fn parses_promo_train_details_rewards_eligibility_gifts_to_next_and_top_gifters() {
        let mut exec = running(6, 1250, 3000);
        exec["self"] = json!({ "isEligibleForRewards": false });
        exec["config"] = json!({
            "primaryHexColor": "#9146FF",
            "participationConversionRates": [
                { "source": "BITS", "action": "CHEER", "value": 1 },
                { "source": "SUBS", "action": "TIER_1_GIFTED_SUB", "value": 500 }
            ],
            "potentialRewards": [
                {
                    "level": 1,
                    "value": {
                        "__typename": "HypeTrainBadgeReward",
                        "badge": {
                            "id": "1",
                            "setID": "bonus-round-2026",
                            "title": "Epic Gifter",
                            "description": "Gifted during Bonus Round",
                            "imageURL": "https://static-cdn.jtvnw.net/badges/v1/epic/2"
                        }
                    }
                },
                {
                    "level": 2,
                    "value": {
                        "__typename": "HypeTrainEmoteReward",
                        "emote": { "id": "305954156", "token": "BonusHype" }
                    }
                },
                {
                    "level": 6,
                    "value": {
                        "__typename": "HypeTrainBadgeReward",
                        "badge": {
                            "id": "6",
                            "setID": "bonus-round-2026",
                            "title": "Ultra Gifter",
                            "description": null,
                            "imageURL": "https://static-cdn.jtvnw.net/badges/v1/ultra/2"
                        }
                    }
                },
                {
                    "level": 9,
                    "value": {
                        "__typename": "HypeTrainBadgeReward",
                        "badge": {
                            "id": "9",
                            "setID": "bonus-round-2026",
                            "title": "Ultimate Gifter",
                            "description": "Reached Level 9",
                            "imageURL": "https://static-cdn.jtvnw.net/badges/v1/ultimate/2"
                        }
                    }
                }
            ]
        });
        exec["variantTrainDetails"] = json!({
            "__typename": "PromoTrainDetails",
            "sponsorBannerEligibility": { "shouldShowSponsorLogo": false, "sponsor": null },
            "topGifters": {
                "items": {
                    "edges": [
                        { "node": { "rank": 2, "score": 10, "user": { "id": "2", "login": "bob", "displayName": "Bob" } } },
                        { "node": { "rank": 1, "score": 25, "user": { "id": "1", "login": "alice", "displayName": "Alice" } } }
                    ]
                }
            }
        });

        let status = answer(listed(6), exec.clone());
        assert!(status.is_active);
        assert_eq!(status.look.kind, "promo");
        assert_eq!(status.look.name, "Bonus Round");
        let promo = status.promo.expect("promo details parsed");
        assert_eq!(promo.level, 6);
        assert_eq!(promo.progression, 1250);
        assert_eq!(promo.goal, 3000);
        // 1750 remaining / 500 per gift = ceil(3.5) = 4
        assert_eq!(promo.gifts_to_next, Some(4));
        assert_eq!(promo.is_eligible_for_rewards, Some(false));
        assert_eq!(promo.discount_percent, Some(35));
        assert_eq!(promo.rewards.len(), 4);
        assert!(promo.rewards[0].unlocked && !promo.rewards[0].claimed);
        assert_eq!(promo.rewards[1].emotes[0].image_url, "https://static-cdn.jtvnw.net/emoticons/v2/305954156/default/dark/2.0");
        assert!(promo.rewards[2].unlocked && !promo.rewards[2].claimed);
        assert!(!promo.rewards[3].unlocked && !promo.rewards[3].claimed);
        assert_eq!(promo.top_gifters.len(), 2);
        assert_eq!(promo.top_gifters[0].login, "alice");
        assert_eq!(promo.top_gifters[1].login, "bob");

        // When viewer IS eligible, unlocked levels up to 6 are claimed; level 9 stays locked.
        exec["self"] = json!({ "isEligibleForRewards": true });
        let eligible = answer(listed(6), exec).promo.expect("eligible promo");
        assert_eq!(eligible.is_eligible_for_rewards, Some(true));
        assert!(eligible.rewards[0].claimed);
        assert!(eligible.rewards[2].claimed);
        assert!(!eligible.rewards[3].claimed);
    }

    #[test]
    fn regular_train_has_no_promo_payload() {
        let regular = answer(listed(3), running(3, 500, 2000));
        assert_eq!(regular.look.kind, "regular");
        assert!(regular.promo.is_none());
    }
}
