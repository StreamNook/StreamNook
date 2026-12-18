//! The Recap's meme page: chat's top emotes right now (7TV's all-time top and
//! this week's trending, 7tv.io v4 GQL, Verified 2026-12-04), with the ones the
//! viewer has sent through StreamNook lit up and a verdict on how fluent in
//! chat that makes them.
//!
//! The board is everyone's, so it is read once a day; the viewer's counts are
//! their own `user_emote_usage` rows for just those names (all time, like the
//! rest of StreamNook's part), kept ten minutes. Emote names are matched
//! exactly, from any provider: a KEKW is a KEKW.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::services::member_profile;
use crate::services::twitch_recap_story::RecapEmote;

const GQL: &str = "https://7tv.io/v4/gql";
/// How long the board is reused, and how long one read of it may take.
const BOARD_KEEP: Duration = Duration::from_secs(24 * 60 * 60);
const BOARD_DEADLINE: Duration = Duration::from_secs(4);
/// How long the viewer's counts are reused.
const COUNTS_KEEP: Duration = Duration::from_secs(10 * 60);
/// Emotes on the wall, and on the trending strip.
const WALL: usize = 30;
const TRENDING: usize = 10;
/// Top emotes the wall leaves out: too suggestive for a picture people share.
const SKIP: [&str; 1] = ["BOOBA"];

/// One emote of the board.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct BoardEmote {
    pub id: String,
    pub name: String,
    /// It moves: its still frame is a separate `_static` file.
    pub animated: bool,
}

#[derive(Clone, Debug, PartialEq, Default)]
pub(crate) struct Board {
    pub top: Vec<BoardEmote>,
    pub trending: Vec<BoardEmote>,
}

/// One tile of the wall: lit when the viewer has sent it.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapMeme {
    pub id: String,
    pub text: String,
    /// Moving when lit, its first frame when dim.
    pub image_url: String,
    /// Its first frame, as a PNG: the fallback, and the share picture's.
    pub still_url: String,
    /// "1,520 uses", or None when never sent.
    pub count_text: Option<String>,
}

/// The meme page, all words ready to show.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapMemes {
    /// "7".
    pub known_text: String,
    /// "of chat's top 30 emotes are in your vocabulary".
    pub known_label: String,
    /// "Chronically online".
    pub verdict: String,
    /// "Touch grass. Respectfully."
    pub verdict_line: String,
    /// The wall's emote that says the verdict best, when it is on the wall.
    pub verdict_emote: Option<RecapEmote>,
    /// The top emotes in chat's order.
    pub wall: Vec<RecapMeme>,
    /// The viewer's most sent emote of the wall.
    pub go_to: Option<RecapEmote>,
    /// What chat picked up this week, moving (small: 2x).
    pub trending: Vec<RecapMeme>,
}

/// An emote's art at 4x, for the big ones.
fn art(id: &str) -> String {
    format!("https://cdn.7tv.app/emote/{id}/4x.webp")
}

/// An emote's moving art at 3x, for a lit tile and the trending strip.
fn tile_art(id: &str) -> String {
    format!("https://cdn.7tv.app/emote/{id}/3x.webp")
}

/// An emote's first frame at 3x as a PNG (a few KB, where the moving file of
/// a top emote is up to a megabyte), for the wall's dim tiles and the share
/// picture. A still emote has no `_static` file: its own PNG is the still.
fn still_art(e: &BoardEmote) -> String {
    let file = if e.animated { "3x_static.png" } else { "3x.png" };
    format!("https://cdn.7tv.app/emote/{}/{file}", e.id)
}

/// The verdict for knowing `known` of `of`: its title, its line and the emote
/// that says it.
fn verdict(known: usize, of: usize) -> (String, String, &'static str) {
    let f = if of == 0 { 0.0 } else { known as f64 / of as f64 };
    if known == 0 {
        (
            crate::services::i18n::t("rs-recap-memes-verdict-zero-title"),
            crate::services::i18n::t("rs-recap-memes-verdict-zero-line"),
            "Clueless",
        )
    } else if f < 0.15 {
        (
            crate::services::i18n::t("rs-recap-memes-verdict-tourist-title"),
            crate::services::i18n::t("rs-recap-memes-verdict-tourist-line"),
            "modCheck",
        )
    } else if f < 0.35 {
        (
            crate::services::i18n::t("rs-recap-memes-verdict-casual-title"),
            crate::services::i18n::t("rs-recap-memes-verdict-casual-line"),
            "xdd",
        )
    } else if f < 0.6 {
        (
            crate::services::i18n::t("rs-recap-memes-verdict-fluent-title"),
            crate::services::i18n::t("rs-recap-memes-verdict-fluent-line"),
            "catJAM",
        )
    } else if f < 0.85 {
        (
            crate::services::i18n::t("rs-recap-memes-verdict-online-title"),
            crate::services::i18n::t("rs-recap-memes-verdict-online-line"),
            "Aware",
        )
    } else {
        (
            crate::services::i18n::t("rs-recap-memes-verdict-royalty-title"),
            crate::services::i18n::t("rs-recap-memes-verdict-royalty-line"),
            "GIGACHAD",
        )
    }
}

/// The page from the board and the viewer's sends per name. None without a
/// board to show.
pub(crate) fn build(board: &Board, sent: &HashMap<String, u64>) -> Option<RecapMemes> {
    if board.top.is_empty() {
        return None;
    }
    let count_of = |name: &str| sent.get(name).copied().filter(|n| *n > 0);
    let uses = |n: u64| {
        let shown = member_profile::grouped(n);
        crate::services::i18n::t_args(
            "rs-recap-memes-uses",
            &[
                ("count", sn_i18n::FluentValue::from(i64::try_from(n).unwrap_or(i64::MAX))),
                ("shown", sn_i18n::FluentValue::from(shown.as_str())),
            ],
        )
    };
    let wall: Vec<RecapMeme> = board
        .top
        .iter()
        .map(|e| {
            let count_text = count_of(&e.name).map(uses);
            RecapMeme {
                id: e.id.clone(),
                text: e.name.clone(),
                // Only the ones you sent move; thirty moving tiles would be
                // megabytes and a busy wall.
                image_url: if count_text.is_some() { tile_art(&e.id) } else { still_art(e) },
                still_url: still_art(e),
                count_text,
            }
        })
        .collect();
    let known = wall.iter().filter(|m| m.count_text.is_some()).count();
    let (title, line, face) = verdict(known, wall.len());
    let as_emote = |e: &BoardEmote, count_text: String| RecapEmote {
        id: e.id.clone(),
        text: e.name.clone(),
        image_url: art(&e.id),
        count_text,
    };
    let go_to = board
        .top
        .iter()
        .filter_map(|e| count_of(&e.name).map(|n| (e, n)))
        .max_by_key(|(_, n)| *n)
        .map(|(e, n)| as_emote(e, uses(n)));
    Some(RecapMemes {
        known_text: known.to_string(),
        known_label: crate::services::i18n::t_args(
            "rs-recap-memes-known-label",
            &[("count", sn_i18n::FluentValue::from(wall.len() as i64))],
        ),
        verdict: title,
        verdict_line: line,
        verdict_emote: board.top.iter().find(|e| e.name == face).map(|e| as_emote(e, String::new())),
        go_to,
        trending: board
            .trending
            .iter()
            .map(|e| RecapMeme {
                id: e.id.clone(),
                text: e.name.clone(),
                image_url: format!("https://cdn.7tv.app/emote/{}/2x.webp", e.id),
                still_url: still_art(e),
                count_text: None,
            })
            .collect(),
        wall,
    })
}

/// The board from 7TV's answer: public emotes only, never zero-width overlays,
/// NSFW or the skipped ones, each name once.
pub(crate) fn board_from(data: &Value) -> Board {
    let pick = |key: &str, take: usize, skip: &[String]| -> Vec<BoardEmote> {
        let mut seen: Vec<String> = skip.to_vec();
        data.pointer(&format!("/{key}/search/items"))
            .and_then(Value::as_array)
            .map(|items| {
                items
                    .iter()
                    .filter(|i| {
                        let flag = |f: &str| i.pointer(&format!("/flags/{f}")).and_then(Value::as_bool);
                        flag("publicListed") != Some(false)
                            && flag("nsfw") != Some(true)
                            && flag("defaultZeroWidth") != Some(true)
                    })
                    .filter_map(|i| {
                        let id = i.get("id").and_then(Value::as_str)?.trim();
                        let name = i.get("defaultName").and_then(Value::as_str)?.trim();
                        let ok = !id.is_empty()
                            && id.chars().all(|c| c.is_ascii_alphanumeric())
                            && !name.is_empty()
                            && !SKIP.contains(&name)
                            && !seen.iter().any(|s| s == name);
                        ok.then(|| {
                            seen.push(name.to_string());
                            BoardEmote {
                                id: id.into(),
                                name: name.into(),
                                animated: i.pointer("/flags/animated").and_then(Value::as_bool).unwrap_or(false),
                            }
                        })
                    })
                    .take(take)
                    .collect()
            })
            .unwrap_or_default()
    };
    let top = pick("top", WALL, &[]);
    // The trending strip shows what is new, not the wall again.
    let names: Vec<String> = top.iter().map(|e| e.name.clone()).collect();
    let trending = pick("trending", TRENDING, &names);
    Board { top, trending }
}

const BOARD_QUERY: &str = "query{\
top:emotes{search(query:\"\",sort:{sortBy:TOP_ALL_TIME,order:DESCENDING},page:1,perPage:40){items{id defaultName flags{animated defaultZeroWidth nsfw publicListed}}}}\
trending:emotes{search(query:\"\",sort:{sortBy:TRENDING_WEEKLY,order:DESCENDING},page:1,perPage:40){items{id defaultName flags{animated defaultZeroWidth nsfw publicListed}}}}\
}";

async fn read_board() -> Result<Board, String> {
    let res = crate::services::http::client()
        .post(GQL)
        .json(&serde_json::json!({ "query": BOARD_QUERY }))
        .send()
        .await
        .map_err(|e| format!("7TV: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("7TV: {}", res.status()));
    }
    let body: Value = res.json().await.map_err(|e| format!("7TV: {e}"))?;
    let board = board_from(body.get("data").unwrap_or(&Value::Null));
    if board.top.is_empty() {
        return Err("7TV: no top emotes".into());
    }
    Ok(board)
}

static BOARD: Mutex<Option<(Instant, Board)>> = Mutex::new(None);

/// Chat's top emotes, read at most once a day. A read that fails is not kept,
/// but the last board still stands in for it.
async fn board() -> Option<Board> {
    let last = BOARD.lock().unwrap_or_else(|e| e.into_inner()).clone();
    if let Some((at, board)) = &last {
        if at.elapsed() < BOARD_KEEP {
            return Some(board.clone());
        }
    }
    match tokio::time::timeout(BOARD_DEADLINE, read_board()).await {
        Ok(Ok(board)) => {
            *BOARD.lock().unwrap_or_else(|e| e.into_inner()) = Some((Instant::now(), board.clone()));
            Some(board)
        }
        Ok(Err(e)) => {
            log::debug!("[RecapMemes] board unavailable: {e}");
            last.map(|(_, b)| b)
        }
        Err(_) => last.map(|(_, b)| b),
    }
}

/// The viewer's sends of these names, summed over providers.
async fn read_sent(member_id: &str, names: &[&str]) -> Result<HashMap<String, u64>, String> {
    let id: String = member_id.chars().filter(char::is_ascii_digit).collect();
    // Only plain names go in the filter; any other never matches anyway.
    let list: Vec<String> = names
        .iter()
        .filter(|n| n.chars().all(|c| c.is_ascii_alphanumeric() || c == '_'))
        .map(|n| format!("\"{n}\""))
        .collect();
    if id.is_empty() || list.is_empty() {
        return Ok(HashMap::new());
    }
    let rows = crate::services::streamnook_backend::select(
        "user_emote_usage",
        &format!("select=emote_name,count&twitch_user_id=eq.{id}&emote_name=in.({})", list.join(",")),
    )
    .await?;
    Ok(sent_from(&rows))
}

pub(crate) fn sent_from(rows: &[Value]) -> HashMap<String, u64> {
    let mut sent = HashMap::new();
    for r in rows {
        let Some(name) = r.get("emote_name").and_then(Value::as_str) else { continue };
        let n = r.get("count").and_then(Value::as_f64).unwrap_or(0.0).max(0.0) as u64;
        *sent.entry(name.to_string()).or_insert(0) += n;
    }
    sent
}

struct Kept {
    locale: sn_i18n::LocaleId,
    at: Instant,
    memes: Option<RecapMemes>,
}

static KEPT: Mutex<Option<HashMap<String, Kept>>> = Mutex::new(None);

/// The meme page for a member, or None when the board or their counts did not
/// answer in time.
pub(crate) async fn for_member(member_id: &str) -> Option<RecapMemes> {
    let active_locale = crate::services::i18n::locale();
    {
        let kept = KEPT.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(k) = kept.as_ref().and_then(|m| m.get(member_id)) {
            if k.locale == active_locale && k.at.elapsed() < COUNTS_KEEP {
                return k.memes.clone();
            }
        }
    }
    let board = board().await?;
    let names: Vec<&str> = board.top.iter().map(|e| e.name.as_str()).collect();
    let sent = match tokio::time::timeout(BOARD_DEADLINE, read_sent(member_id, &names)).await {
        Ok(Ok(sent)) => sent,
        Ok(Err(e)) => {
            log::debug!("[RecapMemes] counts unavailable: {e}");
            return None;
        }
        Err(_) => return None,
    };
    let memes = build(&board, &sent);
    KEPT.lock()
        .unwrap_or_else(|e| e.into_inner())
        .get_or_insert_with(HashMap::new)
        .insert(member_id.to_string(), Kept { locale: active_locale, at: Instant::now(), memes: memes.clone() });
    memes
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn item(id: &str, name: &str) -> Value {
        json!({ "id": id, "defaultName": name, "flags": { "defaultZeroWidth": false, "nsfw": false, "publicListed": true } })
    }

    #[test]
    fn the_board_keeps_public_plain_emotes_once_and_trending_skips_the_wall() {
        let mut zw = item("Z1", "IceCold");
        zw["flags"]["defaultZeroWidth"] = json!(true);
        let mut nsfw = item("N1", "Spicy");
        nsfw["flags"]["nsfw"] = json!(true);
        let data = json!({
            "top": { "search": { "items": [item("A1", "GIGACHAD"), item("B1", "BOOBA"), zw, nsfw, item("C1", "KEKW"), item("C2", "KEKW"), item("bad/id", "Evil")] } },
            "trending": { "search": { "items": [item("A1", "GIGACHAD"), item("T1", "hewwo")] } },
        });
        let board = board_from(&data);
        let names: Vec<&str> = board.top.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(names, ["GIGACHAD", "KEKW"]);
        let trending: Vec<&str> = board.trending.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(trending, ["hewwo"]);
    }

    fn board(names: &[&str]) -> Board {
        Board {
            // Every other one moves.
            top: names
                .iter()
                .enumerate()
                .map(|(i, n)| BoardEmote { id: format!("E{i}"), name: (*n).into(), animated: i % 2 == 1 })
                .collect(),
            trending: vec![BoardEmote { id: "T0".into(), name: "hewwo".into(), animated: true }],
        }
    }

    #[test]
    fn the_page_lights_what_you_sent_and_names_your_go_to() {
        let b = board(&["GIGACHAD", "KEKW", "Aware", "catJAM", "Clueless"]);
        let sent = sent_from(&[
            json!({ "emote_name": "KEKW", "count": 1500 }),
            json!({ "emote_name": "KEKW", "count": 20 }),
            json!({ "emote_name": "Aware", "count": 1 }),
            json!({ "emote_name": "Clueless", "count": 0 }),
        ]);
        let page = build(&b, &sent).expect("a page");
        assert_eq!(page.known_text, "2");
        assert_eq!(page.known_label, "of chat's top 5 emotes are in your vocabulary");
        let lit: Vec<(&str, Option<&str>)> = page.wall.iter().map(|m| (m.text.as_str(), m.count_text.as_deref())).collect();
        assert_eq!(
            lit,
            [("GIGACHAD", None), ("KEKW", Some("1,520 uses")), ("Aware", Some("1 use")), ("catJAM", None), ("Clueless", None)]
        );
        let go_to = page.go_to.expect("a go-to");
        assert_eq!((go_to.text.as_str(), go_to.count_text.as_str()), ("KEKW", "1,520 uses"));
        // A dim tile is its light first frame (a still emote's own PNG); a
        // lit one moves.
        assert_eq!(page.wall[0].image_url, "https://cdn.7tv.app/emote/E0/3x.png");
        assert_eq!(page.wall[3].image_url, "https://cdn.7tv.app/emote/E3/3x_static.png");
        assert_eq!(page.wall[1].image_url, "https://cdn.7tv.app/emote/E1/3x.webp");
        assert_eq!(page.wall[1].still_url, "https://cdn.7tv.app/emote/E1/3x_static.png");
        assert_eq!(go_to.image_url, "https://cdn.7tv.app/emote/E1/4x.webp");
        assert_eq!(page.trending.len(), 1);
        // Two of five is "Fluent in chat", said by catJAM from the wall.
        assert_eq!(page.verdict, "Fluent in chat");
        assert_eq!(page.verdict_emote.map(|e| e.text), Some("catJAM".into()));
    }

    #[test]
    fn the_verdict_climbs_with_what_you_know() {
        assert_eq!(verdict(0, 30).0, "Meme-free zone");
        assert_eq!(verdict(3, 30).0, "Tourist");
        assert_eq!(verdict(8, 30).0, "Casual chatter");
        assert_eq!(verdict(15, 30).0, "Fluent in chat");
        assert_eq!(verdict(20, 30).0, "Chronically online");
        assert_eq!(verdict(30, 30).0, "Meme royalty");
        assert_eq!(build(&Board::default(), &HashMap::new()), None);
    }
}
