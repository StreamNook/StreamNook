use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DropCampaign {
    pub id: String,
    pub name: String,
    pub game_id: String,
    pub game_name: String,
    pub description: String,
    pub image_url: String,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub time_based_drops: Vec<TimeBasedDrop>,
    #[serde(default)]
    pub is_account_connected: bool,
    #[serde(default)]
    pub allowed_channels: Vec<AllowedChannel>,
    #[serde(default)]
    pub is_acl_based: bool,
    #[serde(default)]
    pub details_url: Option<String>, // "About this drop" link
    #[serde(default)]
    pub account_link: Option<String>, // publisher "connect account" URL (Twitch accountLinkURL)
    /// Each reward keeps its own progress instead of sharing one running
    /// watch-time count (the container and daily-watch drops Twitch lists
    /// apart from its standard campaign list).
    #[serde(default)]
    pub separate_progress: bool,
    /// `game_id` is a real Twitch category. False for a campaign that runs
    /// across categories, whose `game_id` only groups it for display; such an
    /// id must never reach a category lookup.
    #[serde(default = "default_true")]
    pub has_category: bool,
    /// Every category a stream can be live in for this campaign to credit:
    /// Twitch's own list for a drop that counts in several (the Pokémon balls
    /// count in 21). Empty means `game_id` alone.
    #[serde(default)]
    pub category_ids: Vec<String>,
    /// The game account is not linked, `account_link` is set, and a reward
    /// here is one Twitch grants only to a linked account. Set by
    /// `drops_service::stamp_link_needs`.
    #[serde(default)]
    pub needs_link: bool,
    /// The line shown with Connect when `needs_link`; None otherwise.
    #[serde(default)]
    pub link_prompt: Option<String>,
}

impl DropCampaign {
    /// A stream in this category credits the campaign: one of its categories
    /// by id when the stream carries one, else its game by name.
    pub fn counts_in(&self, game_id: &str, game_name: &str) -> bool {
        if !game_id.is_empty() {
            if self.category_ids.iter().any(|c| c == game_id) {
                return true;
            }
            if self.has_category && self.game_id == game_id {
                return true;
            }
        }
        !game_name.is_empty() && self.game_name.to_lowercase() == game_name.to_lowercase()
    }

    /// Watching this channel can earn the campaign, its category aside. An
    /// unrestricted campaign earns on any channel; a restricted one (the ACL
    /// flag, or any allow-list) only on a listed channel, matched by id or
    /// login. A restricted campaign that parsed to no channels earns nowhere,
    /// and neither does an unknown channel.
    pub fn earnable_on(&self, channel_id: &str, login: &str) -> bool {
        if !self.is_acl_based && self.allowed_channels.is_empty() {
            return true;
        }
        let login = login.to_lowercase();
        self.allowed_channels.iter().any(|c| {
            (!channel_id.is_empty() && c.id == channel_id) || (!login.is_empty() && c.name.to_lowercase() == login)
        })
    }

    /// A restricted campaign that names this channel: the channel takes part
    /// in it whatever it is streaming. Twitch credits some of these outside the
    /// campaign's category (Fortnite's Treasure Hours on a streamer in Just
    /// Chatting, 2026-12-02), so the inventory is worth reading to see.
    pub fn lists_channel(&self, channel_id: &str, login: &str) -> bool {
        (self.is_acl_based || !self.allowed_channels.is_empty()) && self.earnable_on(channel_id, login)
    }
}

/// You can earn drops by watching this channel in this category right now:
/// some active campaign counts in the category AND is earnable on the channel.
/// Never "this game has drops", which promises what the channel cannot keep.
pub fn earnable_here(campaigns: &[DropCampaign], channel_id: &str, login: &str, game_id: &str, game_name: &str) -> bool {
    campaigns
        .iter()
        .any(|c| c.counts_in(game_id, game_name) && c.earnable_on(channel_id, login))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AllowedChannel {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimeBasedDrop {
    pub id: String,
    pub name: String,
    /// Watch time required in minutes. Twitch API returns as "requiredMinutesWatched" (camelCase)
    #[serde(alias = "requiredMinutesWatched", default)]
    pub required_minutes_watched: i32,
    /// Benefit info. Twitch API returns as "benefitEdges" (camelCase)
    #[serde(alias = "benefitEdges", default)]
    pub benefit_edges: Vec<DropBenefit>,
    /// Progress data for this drop - NOT renamed to "self" so frontend can access as "progress"
    #[serde(default)]
    pub progress: Option<DropProgress>,
    /// Whether this drop can be auto-collected (time-based drops with required_minutes > 0)
    /// Drops with required_minutes_watched == 0 are event-based, badge-based, or require
    /// special actions (subscriptions, purchases, etc.) and cannot be auto-collected
    #[serde(default = "default_collectible", alias = "is_mineable")]
    pub is_collectible: bool,
    /// Subscriptions (or gifted subs) the reward needs. 0 = none.
    #[serde(default)]
    pub required_subs: u32,
    /// Separate days the watch time must be met on (Twitch's rolling 24-hour
    /// windows). 0 or 1 = once; `required_minutes_watched` is the total.
    #[serde(default)]
    pub required_days: u32,
    /// The reward is one drawn at random from this many.
    #[serde(default)]
    pub random_of: Option<u32>,
    /// A draw with exactly one reward left the viewer does not hold: what it
    /// will give. Twitch never repeats a reward, so it is certain.
    #[serde(default)]
    pub next_reward: Option<DropBenefit>,
    /// Twitch holds this reward until the campaign's earlier rewards are
    /// earned (`hasPreconditionsMet: false` on a second-list reward tier, the
    /// GTAVI Golden Iguana): never ready, never claimed, out of reach.
    #[serde(default)]
    pub needs_earlier: bool,
    /// Every reward a second-list draw can give (`random_of` > 1), each named
    /// and marked when the account holds it, so a reward list shows the six
    /// Chains instead of one mystery box. Empty for anything else.
    #[serde(default)]
    pub pool_rewards: Vec<PoolReward>,
    /// A subscription tier that only gets a container (a Special Great Ball):
    /// another tier draws from the same pool and opens it. Not a reward of its
    /// own. A subscription tier that draws its reward itself (GTAVI's sub
    /// emotes and badges) is not one.
    #[serde(default)]
    pub obtains_container: bool,
    /// Drops of the same campaign that must be claimed before this one
    /// counts (Twitch's `preconditionDrops` on a standard campaign). Twitch
    /// starts its minutes only after they are claimed.
    #[serde(default)]
    pub precondition_drops: Vec<String>,
    /// The account holds the container this tier opens, not yet opened (a
    /// Night Out ball from the sub): Twitch lists an unopened ball in the
    /// account's earned rewards under the tier's own reward id.
    #[serde(default)]
    pub holds_container: bool,
    /// Twitch grants it only once the campaign's game account is linked (a
    /// reward that is not a badge or emote, on a campaign that `needs_link`).
    /// Its minutes still count. Set by `drops_service::stamp_link_needs`.
    #[serde(default)]
    pub needs_link: bool,
}

/// One reward a draw can give: a pool member.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PoolReward {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub image_url: String,
    /// "badge", "emote" or "item", from Twitch's distribution type.
    #[serde(default)]
    pub kind: String,
    /// The account already holds it; Twitch never gives it again.
    #[serde(default)]
    pub held: bool,
}

fn default_collectible() -> bool {
    true
}

impl TimeBasedDrop {
    /// Calculate if this drop is collectible based on required minutes
    pub fn calculate_is_collectible(&self) -> bool {
        self.required_minutes_watched > 0
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DropBenefit {
    pub id: String,
    pub name: String,
    /// Image URL for the benefit. Twitch API returns as "imageAssetURL" (camelCase)
    #[serde(alias = "imageAssetURL", default)]
    pub image_url: String,
    /// Distribution type - "BADGE" for Twitch chat badges, "DIRECT_ENTITLEMENT" for in-game items
    /// Badge drops cannot be verified via gameEventDrops API, only in-game items can
    #[serde(default)]
    pub distribution_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DropProgress {
    pub campaign_id: String,
    pub drop_id: String,
    pub current_minutes_watched: i32,
    pub required_minutes_watched: i32,
    pub is_claimed: bool,
    pub last_updated: DateTime<Utc>,
    /// The dropInstanceID from Twitch API - required for claiming drops
    /// Format is typically: "UserID#CampaignID#DropID" or a unique ID
    #[serde(default)]
    pub drop_instance_id: Option<String>,
    /// Twitch's own progress detail for multi-day and subscription drops.
    #[serde(default)]
    pub twitch_progress: Option<TwitchProgress>,
}

/// Progress Twitch reports for a drop beyond plain minutes.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TwitchProgress {
    pub days_done: u32,
    /// Minutes in the current day window; 0 once that window has lapsed.
    pub minutes_today: u32,
    pub window_expires_at: Option<DateTime<Utc>>,
    /// Minutes rose within the last few minutes: this is being earned now.
    pub accruing: bool,
    pub subs_done: u32,
    /// Earned and waiting to be claimed (Twitch's `CLAIMABLE`).
    pub ready_to_claim: bool,
    /// What the viewer got (or holds to claim): for a random draw, the one
    /// reward that came out.
    #[serde(default)]
    pub earned: Option<DropBenefit>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClaimedDrop {
    pub id: String,
    pub campaign_id: String,
    pub drop_id: String,
    pub drop_name: String,
    pub game_name: String,
    pub benefit_name: String,
    pub benefit_image_url: String,
    pub claimed_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelPointsBalance {
    pub channel_id: String,
    pub channel_name: String,
    pub balance: i32,
    pub last_updated: DateTime<Utc>,
    /// Custom channel points name (e.g., "Kisses" for Hamlinz). None = default "Channel Points"
    #[serde(default)]
    pub points_name: Option<String>,
    /// Custom channel points icon URL. None = uses default Twitch icon
    #[serde(default)]
    pub points_icon_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelPointsClaim {
    pub id: String,
    pub channel_id: String,
    pub channel_name: String,
    pub points_earned: i32,
    pub claimed_at: DateTime<Utc>,
    pub claim_type: ChannelPointsClaimType,
}

/// Result of claiming a bonus chest. `points_earned` is the exact amount the
/// claim credited (`claim.pointsEarnedTotal` in the mutation response, which
/// includes any active multipliers), and `new_balance` is the post-claim
/// total. Both come straight from the `ClaimCommunityPoints` payload.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BonusClaimResult {
    pub new_balance: i32,
    pub points_earned: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ChannelPointsClaimType {
    Watch,      // Regular watch time bonus
    Raid,       // Participated in raid
    Prediction, // Prediction reward
    Bonus,      // Bonus chest claim
    Other,
}

/// A custom channel reward that users can redeem with channel points
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelReward {
    pub id: String,
    pub title: String,
    pub cost: i32,
    pub prompt: Option<String>,
    pub image_url: Option<String>,
    pub background_color: String,
    pub is_enabled: bool,
    pub is_paused: bool,
    pub is_in_stock: bool,
    pub is_user_input_required: bool,
    pub cooldown_expires_at: Option<String>,
    pub max_per_stream: Option<i32>,
    pub max_per_user_per_stream: Option<i32>,
    pub global_cooldown_seconds: Option<i32>,
    /// Built-in reward type (`SEND_HIGHLIGHTED_MESSAGE`, ...); None for a
    /// streamer-defined reward.
    #[serde(default)]
    pub reward_type: Option<String>,
    /// Channel-wide redemptions this stream. Twitch reports no per-viewer
    /// count, so only the per-stream cap can be judged ahead of a redeem.
    #[serde(default)]
    pub redemptions_redeemed_current_stream: Option<i32>,
    /// Only subscribers may redeem it (a custom reward's `isSubOnly`).
    #[serde(default)]
    pub is_sub_only: bool,
    /// Twitch hides it from subscribers (a built-in reward's
    /// `isHiddenForSubs`, e.g. the sub-only bypass and the emote unlocks).
    #[serde(default)]
    pub is_hidden_for_subs: bool,
    /// What a built-in reward does. Twitch sends no prompt for those, so this
    /// is ours; custom rewards carry the streamer's `prompt` instead.
    #[serde(default)]
    pub description: Option<String>,
    /// Whether the viewer can redeem this reward right now. Re-judged in Rust
    /// when the room or the stream changes; the menu shows it as-is.
    #[serde(default)]
    pub availability: RewardAvailability,
    /// What redeeming it involves and the words for it
    /// (services/reward_redeem.rs), stamped with the verdict.
    #[serde(default)]
    pub view: RewardView,
}

/// How a reward is redeemed and what its controls say, for every shell.
#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
pub struct RewardView {
    /// `highlight`, `sub_message`, `random_emote`, `choose_emote`,
    /// `modify_emote`, `input` or `standard`.
    pub kind: String,
    /// The redeem carries the viewer's typed text.
    pub takes_text: bool,
    /// The cost for a narrow pill: "950", "3k", "2.5k", "1.2M".
    pub cost_label: String,
    /// The action button: "Redeem", "Send highlighted", "Send", "Choose emote".
    pub action: String,
    /// The action button while it works: "Redeeming...", "Sending...".
    pub busy: String,
    /// The text box's placeholder, for a reward that takes text.
    pub placeholder: Option<String>,
    /// "Can't be undone", for a reward redeemed with one press.
    pub hint: Option<String>,
}

/// Why a reward cannot be redeemed right now. Earlier variants win when
/// several apply.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RewardBlock {
    Disabled,
    Paused,
    OutOfStock,
    MaxPerStreamReached,
    OnCooldown,
    NotEnoughPoints,
    /// The sub-only bypass message while chat is not in sub-only mode.
    NeedsSubOnlyMode,
    /// The sub-only bypass message for the broadcaster, a moderator or a VIP,
    /// who chat in sub-only mode without it.
    AlreadyCanChat,
    /// The sub-only bypass message while chat's room state is unknown (chat
    /// reconnecting), so whether it would work cannot be judged.
    ChatReconnecting,
    /// A subscriber-only reward and a viewer who is not subscribed.
    SubscribersOnly,
    /// A reward with a per-stream limit while the channel is offline.
    OnlyWhileLive,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RewardAvailability {
    pub redeemable: bool,
    pub reason: Option<RewardBlock>,
    /// Unix ms when a running cooldown ends; None when none is running.
    pub cooldown_until_ms: Option<i64>,
    /// False only when the viewer's balance is known and below the cost.
    pub affordable: bool,
    /// A few words for the list row ("Sub-only mode only"); None when
    /// redeemable. A running cooldown's countdown is appended by the view.
    #[serde(default)]
    pub label: Option<String>,
    /// The full sentence for the reward's detail view.
    #[serde(default)]
    pub detail: Option<String>,
}

impl Default for RewardAvailability {
    fn default() -> Self {
        Self {
            redeemable: true,
            reason: None,
            cooldown_until_ms: None,
            affordable: true,
            label: None,
            detail: None,
        }
    }
}

/// The reward list for one channel plus the viewer's balance it was judged
/// against. Also the payload of the `channel-rewards` event, sent when Rust
/// re-judges the list (sub-only mode toggled, the stream went live or off).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelRewardsSnapshot {
    /// The channel's Twitch login, lowercase.
    #[serde(default)]
    pub login: String,
    pub rewards: Vec<ChannelReward>,
    /// The viewer's points on this channel; None when Twitch did not report
    /// one (points off, or the account cannot earn here).
    pub balance: Option<i64>,
    /// Unix ms the verdicts were computed at.
    pub fetched_at_ms: i64,
}

/// Result of attempting to redeem a channel reward
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RedemptionResult {
    pub success: bool,
    pub error_code: Option<String>,
    pub error_message: Option<String>,
    pub new_balance: Option<i32>,
    /// For emote unlock rewards - contains info about the unlocked emote
    #[serde(default)]
    pub unlocked_emote: Option<UnlockedEmote>,
}

/// Information about an unlocked emote (for random emote unlock rewards)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnlockedEmote {
    pub id: String,
    pub name: String,
    pub image_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DropsStatistics {
    pub total_drops_claimed: i32,
    pub total_channel_points_earned: i32,
    pub active_campaigns: i32,
    pub drops_in_progress: i32,
    pub recent_claims: Vec<ClaimedDrop>,
    pub channel_points_history: Vec<ChannelPointsClaim>,
}

/// Represents a reserved watch slot for the current stream (in-memory, not persisted)
/// Used to ensure one watch token always goes to the stream the user is actively watching
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ReservedStreamSlot {
    pub channel_id: Option<String>,
    pub channel_login: Option<String>,
    pub reserved_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PriorityChannel {
    pub channel_id: String,
    pub channel_login: String,
    pub display_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DropsSettings {
    pub auto_claim_drops: bool,
    pub auto_claim_channel_points: bool,
    pub notify_on_drop_available: bool,
    pub notify_on_drop_claimed: bool,
    pub notify_on_points_claimed: bool,
    pub check_interval_seconds: u64,
    // Automation-specific settings
    #[serde(alias = "auto_mining_enabled")]
    pub automation_enabled: bool,
    pub priority_games: Vec<String>,
    pub excluded_games: HashSet<String>,
    pub priority_mode: PriorityMode,
    pub watch_interval_seconds: u64,
    // UI-only settings (not used for automation logic)
    /// Games the user has favorited for visual tracking - sorts them to top of list
    /// This is separate from priority_games which affects automation behavior
    #[serde(default)]
    pub favorite_games: Vec<String>,
    // Watch token allocation settings
    /// When TRUE (default), one watch token is always reserved for the currently-watched stream
    /// This ensures presence in chat for gifted sub eligibility
    /// Power users can set this FALSE to reclaim the token for more efficient channel points collection
    #[serde(default = "default_true")]
    pub reserve_token_for_current_stream: bool,
    /// Channels the user wants to prioritize for background channel-points collection.
    /// When non-empty, rotation only selects from this list (falls back to all if none are live)
    #[serde(default, alias = "priority_farm_channels")]
    pub priority_channels: Vec<PriorityChannel>,
    /// When true, background collection ignores `priority_channels` and instead
    /// rotates through the channels the user has favorited that are currently
    /// live. The favorites themselves live in `AppSettings.favorite_streamers`;
    /// the host tags each live channel it hands the plugin with a `favorite`
    /// flag, so the plugin just filters to those.
    #[serde(default, alias = "farm_from_favorites")]
    pub prefer_favorites: bool,
    /// When true, drops automation works first on campaigns that award a
    /// global badge the account is missing and can earn by watching now.
    #[serde(default = "default_true")]
    pub prefer_missing_badges: bool,
    /// When true and no Pokémon is equipped to evolve, automation equips a
    /// line the account can evolve and moves to the next when one finishes.
    /// A line the viewer picked is always followed.
    #[serde(default = "default_true")]
    pub auto_pick_evolution: bool,
    /// The Missing badges switch: drops automation works through every
    /// watch-based badge the account is missing, with or without a run the
    /// viewer started. Off until the viewer turns it on.
    #[serde(default)]
    pub collect_missing_badges: bool,
    /// With Missing badges on, closing StreamNook keeps it running in the
    /// tray so badges are still collected. On by default.
    #[serde(default = "default_true")]
    pub keep_running_when_closed: bool,
    /// With both of the above on, start in the tray when the viewer signs in
    /// to the computer. This machine's choice: a settings import keeps it.
    #[serde(default)]
    pub start_at_login: bool,
    /// When true, Autopilot pauses while the viewer watches a stream that earns
    /// drops of its own so the watched stream can take Twitch's single drop
    /// slot. Off by default so Autopilot keeps going on its target drop.
    #[serde(default)]
    pub pause_for_watched_drops: bool,
    /// The one-time "still running in the tray" notice was shown. Written by
    /// Rust only; a settings import keeps this machine's value.
    #[serde(default)]
    pub told_keep_running: bool,
    // Recovery settings
    #[serde(default)]
    pub recovery_settings: RecoverySettings,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum PriorityMode {
    PriorityOnly,  // Only collect priority games
    EndingSoonest, // Prioritize campaigns ending soon
    LowAvailFirst, // Prioritize low availability campaigns
}

impl Default for DropsSettings {
    fn default() -> Self {
        Self {
            auto_claim_drops: true,
            // Background points farming is opt-in (matching drops-farmer's own
            // Settings::default), so a fresh or reset config never starts
            // farming channel points on boot while switched off (SN-534).
            auto_claim_channel_points: false,
            notify_on_drop_available: true,
            notify_on_drop_claimed: true,
            notify_on_points_claimed: false,
            check_interval_seconds: 60,
            // Automation defaults
            automation_enabled: false,
            priority_games: Vec::new(),
            excluded_games: HashSet::new(),
            priority_mode: PriorityMode::PriorityOnly,
            watch_interval_seconds: 20,
            // UI defaults
            favorite_games: Vec::new(),
            // Watch token allocation defaults (ON by default - matches Twitch native behavior)
            reserve_token_for_current_stream: true,
            // Priority channels default (empty = rotate all followed)
            priority_channels: Vec::new(),
            // Prefer-favorites off by default (uses the priority list / all followed)
            prefer_favorites: false,
            // Missing badges first, on by default: it only reorders campaigns
            prefer_missing_badges: true,
            // Pick an evolution line when none is equipped, on by default
            auto_pick_evolution: true,
            // Missing badges is opt-in; when on, it keeps running in the tray
            collect_missing_badges: false,
            keep_running_when_closed: true,
            start_at_login: false,
            pause_for_watched_drops: false,
            told_keep_running: false,
            // Recovery defaults
            recovery_settings: RecoverySettings::default(),
        }
    }
}

// ============================================
// RECOVERY SYSTEM MODELS
// ============================================

/// Settings for automatic collection recovery behavior
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecoverySettings {
    /// How long without progress before considering collection "stale" (in seconds)
    /// Default: 420 (7 minutes)
    pub stale_progress_threshold_seconds: u64,
    /// How long to blacklist a streamer after issues (in seconds)
    /// Default: 600 (10 minutes)
    pub streamer_blacklist_duration_seconds: u64,
    /// How long to deprioritize a stuck campaign (in seconds)
    /// Default: 1800 (30 minutes)
    pub campaign_deprioritize_duration_seconds: u64,
    /// Interval for checking stream status (separate from watch payload) (in seconds)
    /// Default: 180 (3 minutes)
    pub stream_status_check_interval_seconds: u64,
    /// Recovery behavior mode
    pub recovery_mode: RecoveryMode,
    /// Whether to notify user when recovery actions are taken
    pub notify_on_recovery_action: bool,
    /// Whether to detect and handle game category changes
    pub detect_game_category_change: bool,
}

impl Default for RecoverySettings {
    fn default() -> Self {
        Self {
            stale_progress_threshold_seconds: 420,        // 7 minutes
            streamer_blacklist_duration_seconds: 600,     // 10 minutes
            campaign_deprioritize_duration_seconds: 1800, // 30 minutes
            stream_status_check_interval_seconds: 180,    // 3 minutes
            recovery_mode: RecoveryMode::Automatic,
            notify_on_recovery_action: true,
            detect_game_category_change: true,
        }
    }
}

/// Recovery behavior mode
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum RecoveryMode {
    /// Automatically switch streamers/campaigns when issues detected (5-7 min threshold)
    Automatic,
    /// More relaxed thresholds (15 min), notify first before auto-switching
    Relaxed,
    /// Only notify user, never auto-switch
    ManualOnly,
}

/// A temporarily blacklisted streamer (in-memory, not persisted)
#[derive(Debug, Clone)]
pub struct BlacklistedStreamer {
    pub channel_id: String,
    pub channel_name: String,
    pub reason: BlacklistReason,
    pub blacklisted_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// Reason why a streamer was blacklisted
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum BlacklistReason {
    /// Multiple watch payload failures
    WatchPayloadFailures,
    /// Streamer went offline
    WentOffline,
    /// Progress stalled while watching
    StaleProgress,
    /// Streamer changed to non-drops game category
    GameCategoryChanged,
}

/// A temporarily deprioritized campaign
#[derive(Debug, Clone)]
pub struct DeprioritizedCampaign {
    pub campaign_id: String,
    pub campaign_name: String,
    pub game_name: String,
    pub reason: DeprioritizeReason,
    pub deprioritized_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// Reason why a campaign was deprioritized
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum DeprioritizeReason {
    /// No online streamers available
    NoStreamersAvailable,
    /// All streamers for this campaign failed
    AllStreamersFailed,
    /// Progress stalled across multiple streamers
    StaleProgressPersistent,
}

/// Event emitted when a recovery action is taken
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecoveryEvent {
    pub event_type: RecoveryEventType,
    pub timestamp: DateTime<Utc>,
    pub details: RecoveryEventDetails,
}

/// Types of recovery events
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum RecoveryEventType {
    StreamerSwitched,
    StreamerBlacklisted,
    CampaignDeprioritized,
    CampaignRotated,
    StaleProgressDetected,
    GameCategoryChanged,
    StreamerWentOffline,
}

/// Details about a recovery event
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecoveryEventDetails {
    pub from_channel: Option<String>,
    pub to_channel: Option<String>,
    pub from_campaign: Option<String>,
    pub to_campaign: Option<String>,
    pub reason: String,
}

/// Extended automation status with recovery tracking
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutomationStatusExtended {
    /// Base automation status
    #[serde(flatten)]
    pub base: AutomationStatus,
    /// When progress last increased (for stale detection)
    pub last_progress_increase_at: Option<DateTime<Utc>>,
    /// Last known progress value (for detecting increases)
    pub last_known_progress_minutes: i32,
    /// Current streamer's game category (for change detection)
    pub current_streamer_game: Option<String>,
    /// Recent recovery events (for UI display)
    pub recent_recovery_events: Vec<RecoveryEvent>,
}

impl Default for AutomationStatusExtended {
    fn default() -> Self {
        Self {
            base: AutomationStatus::default(),
            last_progress_increase_at: None,
            last_known_progress_minutes: 0,
            current_streamer_game: None,
            recent_recovery_events: Vec::new(),
        }
    }
}

/// Tracking state for the recovery watchdog (in-memory)
#[derive(Debug, Clone)]
pub struct RecoveryWatchdogState {
    /// Blacklisted streamers (temporary, in-memory)
    pub blacklisted_streamers: HashMap<String, BlacklistedStreamer>,
    /// Deprioritized campaigns (temporary, in-memory)
    pub deprioritized_campaigns: HashMap<String, DeprioritizedCampaign>,
    /// When the last stream status check was performed
    pub last_stream_status_check: Option<DateTime<Utc>>,
    /// When progress last increased
    pub last_progress_increase_at: Option<DateTime<Utc>>,
    /// Last known progress value
    pub last_known_progress_minutes: i32,
    /// The expected game category for the current campaign
    pub expected_game_category: Option<String>,
}

impl Default for RecoveryWatchdogState {
    fn default() -> Self {
        Self {
            blacklisted_streamers: HashMap::new(),
            deprioritized_campaigns: HashMap::new(),
            last_stream_status_check: None,
            last_progress_increase_at: None,
            last_known_progress_minutes: 0,
            expected_game_category: None,
        }
    }
}

impl RecoveryWatchdogState {
    /// Check if a streamer is currently blacklisted
    pub fn is_streamer_blacklisted(&self, channel_id: &str) -> bool {
        if let Some(blacklisted) = self.blacklisted_streamers.get(channel_id) {
            Utc::now() < blacklisted.expires_at
        } else {
            false
        }
    }

    /// Check if a campaign is currently deprioritized
    pub fn is_campaign_deprioritized(&self, campaign_id: &str) -> bool {
        if let Some(deprioritized) = self.deprioritized_campaigns.get(campaign_id) {
            Utc::now() < deprioritized.expires_at
        } else {
            false
        }
    }

    /// Add a streamer to the blacklist
    pub fn blacklist_streamer(
        &mut self,
        channel_id: String,
        channel_name: String,
        reason: BlacklistReason,
        duration_seconds: u64,
    ) {
        let now = Utc::now();
        self.blacklisted_streamers.insert(
            channel_id.clone(),
            BlacklistedStreamer {
                channel_id,
                channel_name,
                reason,
                blacklisted_at: now,
                expires_at: now + chrono::Duration::seconds(duration_seconds as i64),
            },
        );
    }

    /// Deprioritize a campaign
    pub fn deprioritize_campaign(
        &mut self,
        campaign_id: String,
        campaign_name: String,
        game_name: String,
        reason: DeprioritizeReason,
        duration_seconds: u64,
    ) {
        let now = Utc::now();
        self.deprioritized_campaigns.insert(
            campaign_id.clone(),
            DeprioritizedCampaign {
                campaign_id,
                campaign_name,
                game_name,
                reason,
                deprioritized_at: now,
                expires_at: now + chrono::Duration::seconds(duration_seconds as i64),
            },
        );
    }

    /// Clean up expired blacklist/deprioritize entries
    pub fn cleanup_expired(&mut self) {
        let now = Utc::now();
        self.blacklisted_streamers.retain(|_, v| v.expires_at > now);
        self.deprioritized_campaigns
            .retain(|_, v| v.expires_at > now);
    }

    /// Update progress tracking - returns true if progress increased
    pub fn update_progress(&mut self, new_progress_minutes: i32) -> bool {
        let increased = new_progress_minutes > self.last_known_progress_minutes;
        if increased {
            self.last_progress_increase_at = Some(Utc::now());
        }
        self.last_known_progress_minutes = new_progress_minutes;
        increased
    }

    /// Check if progress is stale based on threshold
    pub fn is_progress_stale(&self, threshold_seconds: u64) -> bool {
        if let Some(last_increase) = self.last_progress_increase_at {
            let stale_threshold = chrono::Duration::seconds(threshold_seconds as i64);
            Utc::now() - last_increase > stale_threshold
        } else {
            // If we've never seen progress increase but have been running, consider it stale
            // after the threshold
            false
        }
    }
}

// Channel information for automation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActiveChannel {
    pub id: String,
    #[serde(rename = "display_name")]
    pub name: String,
    pub game_id: String,
    pub game_name: String,
    #[serde(rename = "viewer_count")]
    pub viewers: i32,
    pub drops_enabled: bool,
    #[serde(rename = "is_live")]
    pub is_online: bool,
    pub is_acl_based: bool,
}

// Automation status information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AutomationStatus {
    pub is_running: bool,
    pub current_channel: Option<ActiveChannel>,
    pub current_campaign: Option<String>,
    pub current_drop: Option<CurrentDropInfo>,
    pub eligible_channels: Vec<ActiveChannel>,
    pub last_update: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurrentDropInfo {
    pub drop_id: String,
    pub drop_name: String,
    pub drop_image: Option<String>, // Benefit image URL for display
    pub campaign_name: String,
    pub game_name: String,
    pub current_minutes: i32,
    pub required_minutes: i32,
    pub progress_percentage: f32,
    pub estimated_completion: Option<DateTime<Utc>>,
}

impl Default for AutomationStatus {
    fn default() -> Self {
        Self {
            is_running: false,
            current_channel: None,
            current_campaign: None,
            current_drop: None,
            eligible_channels: Vec::new(),
            last_update: Utc::now(),
        }
    }
}

// GQL Models for fetching inventory
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GqlInventoryResponse {
    pub data: GqlData,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GqlData {
    pub current_user: CurrentUser,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CurrentUser {
    pub inventory: Inventory,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Inventory {
    pub drop_campaigns_in_progress: Option<Vec<DropCampaignInProgress>>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DropCampaignInProgress {
    pub id: String,
    pub name: String,
    pub status: String,
    pub game: Game,
    #[serde(rename = "self")]
    pub account_info: AccountInfo,
    pub time_based_drops: Vec<GqlTimeBasedDrop>,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AccountInfo {
    pub is_account_connected: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: String,
    pub name: String,
    pub box_art_url: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GqlTimeBasedDrop {
    pub id: String,
    pub name: String,
    pub required_minutes_watched: i32,
    #[serde(rename = "self")]
    pub drop_instance: Option<DropInstance>,
    pub benefit_edges: Vec<BenefitEdge>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DropInstance {
    pub id: String,
    pub current_minutes_watched: i32,
    pub is_claimed: bool,
    pub drop_instance_id: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BenefitEdge {
    pub benefit: Benefit,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Benefit {
    pub id: String,
    pub name: String,
    pub image_asset_url: String,
}

// Inventory-specific models
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InventoryItem {
    pub campaign: DropCampaign,
    pub status: CampaignStatus,
    pub progress_percentage: f32,
    pub total_drops: i32,
    pub claimed_drops: i32,
    pub drops_in_progress: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum CampaignStatus {
    Active,
    Upcoming,
    Expired,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InventoryResponse {
    pub items: Vec<InventoryItem>,
    pub total_campaigns: i32,
    pub active_campaigns: i32,
    pub upcoming_campaigns: i32,
    pub expired_campaigns: i32,
    pub completed_drops: Vec<CompletedDrop>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GameEventDrop {
    pub id: String,
    pub last_awarded_at: DateTime<Utc>,
}

/// Represents a completed/claimed drop from the user's permanent inventory
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompletedDrop {
    pub id: String,
    pub name: String,
    pub image_url: String,
    pub game_name: Option<String>,
    pub is_connected: bool,
    pub required_account_link: Option<String>,
    pub last_awarded_at: DateTime<Utc>,
    pub total_count: i32,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn campaign(game_id: &str, game: &str, acl: bool, allowed: &[(&str, &str)], categories: &[&str]) -> DropCampaign {
        serde_json::from_value(serde_json::json!({
            "id": "c", "name": "c", "game_id": game_id, "game_name": game, "description": "",
            "image_url": "", "start_at": "2026-01-01T00:00:00Z", "end_at": "2027-01-01T00:00:00Z",
            "time_based_drops": [], "is_acl_based": acl,
            "allowed_channels": allowed.iter().map(|(id, name)| serde_json::json!({"id": id, "name": name})).collect::<Vec<_>>(),
            "category_ids": categories,
        }))
        .unwrap()
    }

    #[test]
    fn unrestricted_campaigns_earn_on_any_channel_in_their_game() {
        let c = campaign("1", "Rust", false, &[], &[]);
        assert!(earnable_here(&[c.clone()], "9", "anyone", "1", "Rust"));
        assert!(earnable_here(&[c.clone()], "9", "anyone", "", "rust"));
        assert!(!earnable_here(&[c], "9", "anyone", "2", "Other"));
    }

    #[test]
    fn restricted_campaigns_earn_only_on_listed_channels() {
        let c = campaign("1", "Rust", false, &[("42", "Streamer")], &[]);
        assert!(c.earnable_on("42", ""));
        assert!(c.earnable_on("", "streamer"));
        assert!(!c.earnable_on("9", "someone"));
        assert!(!c.earnable_on("", ""));
        let empty_acl = campaign("1", "Rust", true, &[], &[]);
        assert!(!empty_acl.earnable_on("42", "streamer"));
    }

    #[test]
    fn a_campaign_over_several_categories_counts_in_each() {
        let c = campaign("1", "Pokemon", false, &[], &["5", "6"]);
        assert!(c.counts_in("6", "Some Other Game"));
        assert!(!c.counts_in("7", "Some Other Game"));
    }
}

#[cfg(test)]
mod missing_badges_settings_tests {
    use super::*;

    /// A settings file from before these fields: each takes its own default.
    #[test]
    fn drops_settings_new_fields_default() {
        let old: DropsSettings = serde_json::from_value(serde_json::json!({
            "auto_claim_drops": true, "auto_claim_channel_points": true,
            "notify_on_drop_available": true, "notify_on_drop_claimed": true,
            "notify_on_points_claimed": false, "check_interval_seconds": 60,
            "automation_enabled": false, "priority_games": [], "excluded_games": [],
            "priority_mode": "PriorityOnly", "watch_interval_seconds": 20
        }))
        .unwrap();
        assert!(!old.collect_missing_badges);
        assert!(old.keep_running_when_closed);
        assert!(!old.start_at_login);
        assert!(!old.pause_for_watched_drops);
        assert!(!old.told_keep_running);
        let fresh = DropsSettings::default();
        assert!(!fresh.collect_missing_badges);
        assert!(fresh.keep_running_when_closed);
        assert!(!fresh.start_at_login);
        assert!(!fresh.pause_for_watched_drops);
        assert!(!fresh.told_keep_running);
    }

    #[test]
    fn pause_for_watched_drops_round_trips_through_settings_json() {
        let mut settings = crate::models::settings::Settings::default();
        assert!(!settings.drops.pause_for_watched_drops);
        settings.drops.pause_for_watched_drops = true;
        let json = serde_json::to_string(&settings).unwrap();
        let reloaded: crate::models::settings::Settings = serde_json::from_str(&json).unwrap();
        assert!(reloaded.drops.pause_for_watched_drops);

        settings.drops.pause_for_watched_drops = false;
        let json_off = serde_json::to_string(&settings).unwrap();
        let reloaded_off: crate::models::settings::Settings = serde_json::from_str(&json_off).unwrap();
        assert!(!reloaded_off.drops.pause_for_watched_drops);
    }
}
