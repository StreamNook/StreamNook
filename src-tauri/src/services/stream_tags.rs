//! Twitch's stream tag rules, in one place: which picks the Tag page may ask
//! for, how tag search answers are cleaned, and how the signed-out viewer
//! poll learns a live stream's tags.
//!
//! Twitch tags are letters and digits, 1 to 25 characters, no spaces. Its tag
//! filter ignores case only (verified 2026-11-23): a full-width, accented or
//! small-capital tag is a different tag to Twitch. No tag is ever removed:
//! Twitch's drops tags (`DropsEnabled` and its localized forms) show as
//! Twitch's own site shows them.

use std::time::Duration;

/// At most this many tags on one Tag page.
pub const MAX_PICKED_TAGS: usize = 5;
/// Twitch's longest tag, counted in Unicode scalars (`chars().count()`).
pub const MAX_TAG_CHARS: usize = 25;
/// Verified 2026-11-23: root `streams` refuses `first` over 30.
pub const ROOT_STREAMS_MAX_FIRST: u32 = 30;
/// Verified 2026-11-23: `searchFreeformTags` refuses `first` over 100.
pub const SEARCH_MAX_FIRST: u32 = 100;
/// The most suggestions one tag search answers.
pub const SEARCH_MAX_LIMIT: u32 = 20;
/// How long a failed tag search waits before its one retry.
pub const SEARCH_RETRY_MS: u64 = 1500;
/// The most the signed-out tags read may add to a viewer poll or a MultiNook
/// refresh.
pub const PUBLIC_TAGS_TIMEOUT: Duration = Duration::from_secs(3);
