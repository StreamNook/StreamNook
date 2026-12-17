//! A Twitch channel's charity fundraiser (Twitch Charity, which the sitewide
//! "Together for Good" drive runs on): which charity, how much is raised, and
//! the goal, read the way twitch.tv's own Donate panel reads it.
//!
//! What twitch.tv does (web bundle, verified 2026-12-01): every fundraiser is
//! per channel, `channel.activeCharityCampaign` (null when the channel is not
//! fundraising). The panel (`CharityPanel_Query`) shows the first charity, its
//! `donationTotal` against `goal.targetContributions`, both in the currency's
//! smallest unit, with the currency and exponent taken from the campaign's
//! first offer's `previewPrice` (USD and 2 when absent). Without a goal it
//! reads "We've raised {total}". The data is public: no sign-in is needed.
//!
//! Donating is never done here. Twitch's own page `twitch.tv/charity/<login>`
//! (route `charity/:channelLogin`, its `CharityPanelPage`) is the same panel
//! its "Donate to Charity" button opens, with Twitch's checkout behind it, and
//! the app opens it in the signed-in panel exactly as it opens `/subs/<login>`
//! for Subscribe (`commands::twitch::open_charity_window`).

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use sn_i18n::FluentValue;

use crate::services::i18n::t_args;
use crate::services::twitch_web_gql::post;

/// Fresh enough for a button and a progress line; donations land in chat as
/// they happen, and the channel state re-reads on its own cadence.
const TTL: Duration = Duration::from_secs(90);
const CACHE_CAP: usize = 64;

const CAMPAIGN_QUERY: &str = "query ChannelCharityCampaign($login: String!) { user(login: $login) { id channel { id activeCharityCampaign { id charities { id name logoURL } donationTotal goal { targetContributions } offers(withEligibility: false) { id listing { chargeModel { internal { previewPrice { currency exponent } } } } } } } } }";

/// A channel's live fundraiser, ready to show.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct CharityCampaign {
    pub id: String,
    /// The charity being raised for (the campaign's first, as Twitch shows).
    pub charity_name: String,
    pub charity_logo_url: Option<String>,
    /// Raised so far, in the currency's smallest unit.
    pub raised: i64,
    /// The goal in the same unit; None when the channel set none.
    pub goal: Option<i64>,
    pub currency: String,
    /// "$2,031.00".
    pub raised_text: String,
    /// "$10,000.00"; None without a goal.
    pub goal_text: Option<String>,
    /// 0 to 100, toward the goal; None without a goal.
    pub percent: Option<u8>,
    /// The line under the bar, as twitch.tv words it: "$2,031.00 raised of
    /// $10,000.00", or "$2,031.00 raised" when there is no goal.
    pub progress_text: String,
}

fn cache() -> &'static Mutex<HashMap<String, (Instant, Option<CharityCampaign>)>> {
    static CACHE: std::sync::OnceLock<Mutex<HashMap<String, (Instant, Option<CharityCampaign>)>>> =
        std::sync::OnceLock::new();
    CACHE.get_or_init(|| {
        crate::services::i18n::on_locale_changed(|_| {
            if let Ok(mut map) = cache().lock() {
                map.clear();
            }
        });
        Mutex::new(HashMap::new())
    })
}

fn key_of(login: &str) -> String {
    login.trim().trim_start_matches('#').to_ascii_lowercase()
}

/// The channel's fundraiser (`None` when it runs none), cached briefly.
/// `fresh` skips the cache: the Donate panel just closed, and a donation may
/// have changed the total.
pub async fn channel_campaign(login: &str, fresh: bool) -> Result<Option<CharityCampaign>, String> {
    let key = key_of(login);
    if key.is_empty() {
        return Ok(None);
    }
    if !fresh {
        if let Some((at, held)) = cache().lock().unwrap_or_else(|e| e.into_inner()).get(&key) {
            if at.elapsed() < TTL {
                return Ok(held.clone());
            }
        }
    }
    let json = post(
        None,
        serde_json::json!({ "operationName": "ChannelCharityCampaign", "query": CAMPAIGN_QUERY, "variables": { "login": key } }),
        "Charity",
    )
    .await?;
    let campaign = read_campaign(&json)?;
    let mut cache = cache().lock().unwrap_or_else(|e| e.into_inner());
    if cache.len() >= CACHE_CAP && !cache.contains_key(&key) {
        if let Some(oldest) = cache.iter().min_by_key(|(_, (at, _))| *at).map(|(k, _)| k.clone()) {
            cache.remove(&oldest);
        }
    }
    cache.insert(key, (Instant::now(), campaign.clone()));
    Ok(campaign)
}

/// The campaign out of a `ChannelCharityCampaign` answer: `Ok(None)` when the
/// channel runs none, `Err` when Twitch did not answer for the channel at all
/// (so a failed read never hides a fundraiser that is running).
pub fn read_campaign(json: &serde_json::Value) -> Result<Option<CharityCampaign>, String> {
    let channel = json
        .pointer("/data/user/channel")
        .filter(|c| !c.is_null())
        .ok_or("Twitch did not answer for that channel")?;
    let Some(c) = channel.get("activeCharityCampaign").filter(|c| !c.is_null()) else {
        return Ok(None);
    };
    let Some(charity) = c.pointer("/charities/0").filter(|c| !c.is_null()) else {
        return Ok(None);
    };
    let str_at = |v: &serde_json::Value, p: &str| {
        v.pointer(p).and_then(|s| s.as_str()).map(str::trim).filter(|s| !s.is_empty()).map(str::to_string)
    };
    let Some(charity_name) = str_at(charity, "/name") else {
        return Ok(None);
    };
    let price = c.pointer("/offers/0/listing/chargeModel/internal/previewPrice");
    let currency = price
        .and_then(|p| str_at(p, "/currency"))
        .unwrap_or_else(|| "USD".to_string())
        .to_ascii_uppercase();
    // Twitch's widget: `previewPrice.exponent || 2`.
    let exponent = price
        .and_then(|p| p.get("exponent"))
        .and_then(|e| e.as_u64())
        .filter(|e| *e > 0 && *e <= 4)
        .unwrap_or(2) as u32;
    let raised = c.get("donationTotal").and_then(|v| v.as_i64()).unwrap_or(0).max(0);
    let goal = c.pointer("/goal/targetContributions").and_then(|v| v.as_i64()).filter(|g| *g > 0);
    let raised_text = money(raised, exponent, &currency);
    let goal_text = goal.map(|g| money(g, exponent, &currency));
    let percent = goal.map(|g| if raised >= g { 100 } else { ((raised as f64 / g as f64) * 100.0).floor() as u8 });
    let progress_text = match &goal_text {
        Some(g) => t_args(
            "rs-charity-raised-of-goal",
            &[
                ("raised", FluentValue::from(raised_text.as_str())),
                ("goal", FluentValue::from(g.as_str())),
            ],
        ),
        None => t_args(
            "rs-charity-raised",
            &[("raised", FluentValue::from(raised_text.as_str()))],
        ),
    };
    Ok(Some(CharityCampaign {
        id: str_at(c, "/id").unwrap_or_default(),
        charity_name,
        charity_logo_url: str_at(charity, "/logoURL"),
        raised,
        goal,
        currency,
        raised_text,
        goal_text,
        percent,
        progress_text,
    }))
}

/// An amount in the currency's smallest unit as twitch.tv's Donate panel
/// writes it: "$2,031.00", always with the cents. Twitch Charity runs in USD,
/// CAD, AUD, GBP and EUR; anything else is written with its code.
pub fn money(minor: i64, exponent: u32, currency: &str) -> String {
    let scale = 10i64.pow(exponent);
    let whole = minor / scale;
    let frac = minor % scale;
    let mut digits = whole.to_string();
    let mut grouped = String::new();
    while digits.len() > 3 {
        let tail = digits.split_off(digits.len() - 3);
        grouped = format!(",{tail}{grouped}");
    }
    grouped = format!("{digits}{grouped}");
    if exponent > 0 {
        grouped = format!("{grouped}.{:0width$}", frac, width = exponent as usize);
    }
    match currency {
        "USD" => format!("${grouped}"),
        "CAD" => format!("CA${grouped}"),
        "AUD" => format!("A${grouped}"),
        "GBP" => format!("£{grouped}"),
        "EUR" => format!("€{grouped}"),
        other => format!("{other} {grouped}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn answer(campaign: serde_json::Value) -> serde_json::Value {
        serde_json::json!({ "data": { "user": { "id": "1", "channel": { "id": "1", "activeCharityCampaign": campaign } } } })
    }

    #[test]
    fn reads_a_live_fundraiser_as_twitch_shows_it() {
        // Furball_Farm's answer on 2026-12-01, trimmed.
        let json = answer(serde_json::json!({
            "id": "3M4Yu8rR035xyL9YLFfrVsZC89q",
            "charities": [{ "id": "PPGF:2834704", "name": "Furball Farm Cat Sanctuary", "logoURL": "https://dv937kdqscwem.cloudfront.net/ppgf/2834704/100.png" }],
            "donationTotal": 203100,
            "goal": { "targetContributions": 1000000 },
            "offers": [{ "id": "o", "listing": { "chargeModel": { "internal": { "previewPrice": { "currency": "USD", "exponent": 2 } } } } }]
        }));
        let c = read_campaign(&json).unwrap().unwrap();
        assert_eq!(c.charity_name, "Furball Farm Cat Sanctuary");
        // Word for word what twitch.tv/charity/furball_farm showed that day.
        assert_eq!(c.raised_text, "$2,031.00");
        assert_eq!(c.goal_text.as_deref(), Some("$10,000.00"));
        assert_eq!(c.percent, Some(20));
        assert_eq!(c.progress_text, "$2,031.00 raised of $10,000.00");
    }

    #[test]
    fn no_goal_reads_as_raised_only_and_past_goal_caps_at_100() {
        let json = answer(serde_json::json!({
            "id": "c", "charities": [{ "id": "x", "name": "Cause" }], "donationTotal": 1737869, "goal": null, "offers": []
        }));
        let c = read_campaign(&json).unwrap().unwrap();
        assert_eq!(c.progress_text, "$17,378.69 raised");
        assert_eq!(c.percent, None);
        let over = answer(serde_json::json!({
            "id": "c", "charities": [{ "id": "x", "name": "Cause" }], "donationTotal": 500, "goal": { "targetContributions": 400 }, "offers": []
        }));
        assert_eq!(read_campaign(&over).unwrap().unwrap().percent, Some(100));
    }

    #[test]
    fn no_fundraiser_is_none_and_no_channel_is_an_error() {
        assert_eq!(read_campaign(&answer(serde_json::Value::Null)).unwrap(), None);
        assert!(read_campaign(&serde_json::json!({ "data": { "user": null } })).is_err());
    }

    #[test]
    fn money_groups_and_names_its_currency() {
        assert_eq!(money(0, 2, "USD"), "$0.00");
        assert_eq!(money(123456789, 2, "USD"), "$1,234,567.89");
        assert_eq!(money(250000, 2, "GBP"), "£2,500.00");
        assert_eq!(money(1005, 2, "EUR"), "€10.05");
        assert_eq!(money(100, 2, "JPY"), "JPY 1.00");
    }
}
