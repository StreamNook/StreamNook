//! The clip editor's trim rule: one rule for every shell.
//!
//! A clip is a stretch of the footage Twitch captured (a window of about 90 seconds), from 5 to 60
//! seconds long. The shells drag the handles every frame, so they run a port of these functions
//! (`src/utils/clipTrim.ts`, iPhone `SNKit/ClipTrim.swift`); all three are pinned to the same cases
//! in `src/utils/clipTrim.fixture.json`. Rust's answer is the one that counts: `clip_session` settles
//! every selection and title it receives through here.
//!
//! Bounds are applied as an explicit max then min (never `f64::clamp`, which panics when the bounds
//! cross), and the label is integer math, so every language rounds it the same way.

use unicode_segmentation::UnicodeSegmentation;

/// Twitch's shortest clip.
pub const MIN_SECONDS: f64 = 5.0;
/// Twitch's longest clip.
pub const MAX_SECONDS: f64 = 60.0;
/// The selection a new editor starts with: the last 30 seconds of the window, the moment watched.
pub const DEFAULT_SECONDS: f64 = 30.0;
/// How far outside the selection a grip still takes a touch (points or px).
pub const GRIP_ZONE: f64 = 36.0;
/// The longest title, in UTF-16 units (what Twitch's own web editor counts).
pub const TITLE_UTF16: usize = 100;

/// What a touch on the timeline takes hold of.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Grip {
    Start,
    End,
    Body,
    Track,
}

/// The selection a new editor starts with: the window's last 30 seconds (all of a shorter window).
pub fn default_selection(window: f64) -> (f64, f64) {
    let len = DEFAULT_SECONDS.min(window);
    (window - len, window)
}

/// A selection made valid for a window: `(start, length)`, the length kept within 5 to 60 seconds
/// and the window, the start within the window. None when a number is not finite or the window is
/// shorter than a clip can be.
pub fn settle(start: f64, length: f64, window: f64) -> Option<(f64, f64)> {
    if !start.is_finite() || !length.is_finite() || !window.is_finite() || window < MIN_SECONDS {
        return None;
    }
    let len = length.max(MIN_SECONDS).min(MAX_SECONDS.min(window));
    let s = start.max(0.0).min(window - len);
    Some((s, len))
}

/// Where a drag of `delta` seconds on `grip` leaves a selection `(s0, e0)` in a window: `(start, end)`.
/// A start drag stops 5 seconds before the end, 60 before it and at 0; an end drag 5 after the start,
/// 60 after it and at the window's end; a body drag keeps the length inside the window.
pub fn drag(grip: Grip, s0: f64, e0: f64, delta: f64, window: f64) -> (f64, f64) {
    if !delta.is_finite() {
        return (s0, e0);
    }
    match grip {
        Grip::Start => {
            let s = (s0 + delta).min(e0 - MIN_SECONDS).max((e0 - MAX_SECONDS).max(0.0));
            if e0 - s < MIN_SECONDS {
                ((e0 - MIN_SECONDS).max(0.0), e0)
            } else {
                (s, e0)
            }
        }
        Grip::End => {
            let e = (e0 + delta).min(s0 + MAX_SECONDS).max(s0 + MIN_SECONDS).min(window);
            (s0, e)
        }
        Grip::Body => {
            let len = e0 - s0;
            let s = (s0 + delta).min(window - len).max(0.0);
            (s, (s + len).min(window))
        }
        Grip::Track => (s0, e0),
    }
}

/// What a touch at `x` takes, for a selection drawn from `start_x` to `end_x` (same units). The grips
/// are drawn outside the selection, so their zones reach outward only and never overlap: inside the
/// selection is the body.
pub fn grip_at(x: f64, start_x: f64, end_x: f64) -> Grip {
    if x >= start_x && x <= end_x {
        Grip::Body
    } else if x < start_x && x >= start_x - GRIP_ZONE {
        Grip::Start
    } else if x > end_x && x <= end_x + GRIP_ZONE {
        Grip::End
    } else {
        Grip::Track
    }
}

fn clock(t: f64) -> String {
    let whole = t.max(0.0).floor() as u64;
    format!("{}:{:02}", whole / 60, whole % 60)
}

/// "0:22 to 0:51 · 28.9s": where the selection starts and ends and how long it is.
pub fn selection_label(start: f64, end: f64) -> String {
    let tenths = ((end - start).max(0.0) * 10.0 + 0.5).floor() as u64;
    format!("{} to {} · {}.{}s", clock(start), clock(end), tenths / 10, tenths % 10)
}

/// The longest start of `raw` that fits the title limit, cut between whole characters as people
/// see them (an emoji family or a flag is never split). A single character longer than the whole
/// limit is cut between its code points instead.
pub fn title_cut(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len().min(4 * TITLE_UTF16));
    let mut used = 0usize;
    for g in raw.graphemes(true) {
        let n = g.encode_utf16().count();
        if used + n <= TITLE_UTF16 {
            out.push_str(g);
            used += n;
            continue;
        }
        if n > TITLE_UTF16 {
            for c in g.chars() {
                let k = c.len_utf16();
                if used + k > TITLE_UTF16 {
                    break;
                }
                out.push(c);
                used += k;
            }
        }
        break;
    }
    out
}

/// Invisible characters that make no title on their own (Unicode Default_Ignorable, the common
/// ones). The TS and Swift ports carry the same list.
pub fn is_default_ignorable(c: char) -> bool {
    matches!(c as u32,
        0x00AD | 0x034F | 0x061C | 0x115F | 0x1160 | 0x17B4 | 0x17B5 | 0x180B..=0x180F
        | 0x200B..=0x200F | 0x202A..=0x202E | 0x2060..=0x206F | 0x3164 | 0xFE00..=0xFE0F
        | 0xFEFF | 0xFFA0)
}

/// The title a clip is made with: every run of white space (Unicode White_Space, what
/// `char::is_whitespace` tests) becomes one space, the ends are trimmed, then `title_cut`. A title
/// of nothing but invisible characters is empty.
pub fn title(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut space = false;
    for c in raw.chars() {
        if c.is_whitespace() {
            space = true;
            continue;
        }
        if space && !out.is_empty() {
            out.push(' ');
        }
        space = false;
        out.push(c);
    }
    // Spaces between invisible characters are no title either.
    if out.chars().all(|c| c == ' ' || is_default_ignorable(c)) {
        return String::new();
    }
    title_cut(&out).trim_end().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const FIXTURE: &str = include_str!("../../../src/utils/clipTrim.fixture.json");

    fn fixture() -> Value {
        serde_json::from_str(FIXTURE).expect("clipTrim.fixture.json parses")
    }

    /// A fixture number: a JSON number, or "inf", "-inf" or "nan" (JSON has no words for those).
    fn num(v: &Value) -> f64 {
        match v {
            Value::Number(n) => n.as_f64().expect("number"),
            Value::String(s) if s == "inf" => f64::INFINITY,
            Value::String(s) if s == "-inf" => f64::NEG_INFINITY,
            Value::String(s) if s == "nan" => f64::NAN,
            other => panic!("not a fixture number: {other}"),
        }
    }

    /// A fixture string: plain, or `[[piece, times], ...]` joined (long titles stay readable).
    fn text(v: &Value) -> String {
        match v {
            Value::String(s) => s.clone(),
            Value::Array(parts) => parts
                .iter()
                .map(|p| {
                    let piece = p[0].as_str().expect("piece");
                    let times = p[1].as_u64().expect("times") as usize;
                    piece.repeat(times)
                })
                .collect(),
            other => panic!("not a fixture string: {other}"),
        }
    }

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() <= 1e-9
    }

    fn grip(name: &str) -> Grip {
        match name {
            "start" => Grip::Start,
            "end" => Grip::End,
            "body" => Grip::Body,
            "track" => Grip::Track,
            other => panic!("not a grip: {other}"),
        }
    }

    #[test]
    fn default_selection_matches_the_fixture() {
        for case in fixture()["default"].as_array().unwrap() {
            let (s, e) = default_selection(num(&case["window"]));
            let want = &case["want"];
            assert!(close(s, num(&want[0])) && close(e, num(&want[1])), "{case}: got ({s}, {e})");
        }
    }

    #[test]
    fn settle_matches_the_fixture() {
        for case in fixture()["settle"].as_array().unwrap() {
            let got = settle(num(&case["start"]), num(&case["length"]), num(&case["window"]));
            match (&case["want"], got) {
                (Value::Null, None) => {}
                (Value::Array(w), Some((s, l))) => {
                    assert!(close(s, num(&w[0])) && close(l, num(&w[1])), "{case}: got ({s}, {l})")
                }
                (want, got) => panic!("{case}: want {want}, got {got:?}"),
            }
        }
    }

    #[test]
    fn drag_matches_the_fixture() {
        for case in fixture()["drag"].as_array().unwrap() {
            let (s, e) = drag(
                grip(case["grip"].as_str().unwrap()),
                num(&case["s0"]),
                num(&case["e0"]),
                num(&case["delta"]),
                num(&case["window"]),
            );
            let want = &case["want"];
            assert!(close(s, num(&want[0])) && close(e, num(&want[1])), "{case}: got ({s}, {e})");
        }
    }

    #[test]
    fn grip_at_matches_the_fixture() {
        for case in fixture()["gripAt"].as_array().unwrap() {
            let got = grip_at(num(&case["x"]), num(&case["startX"]), num(&case["endX"]));
            assert_eq!(got, grip(case["want"].as_str().unwrap()), "{case}");
        }
    }

    #[test]
    fn label_matches_the_fixture() {
        for case in fixture()["label"].as_array().unwrap() {
            let got = selection_label(num(&case["start"]), num(&case["end"]));
            assert_eq!(got, case["want"].as_str().unwrap(), "{case}");
        }
    }

    #[test]
    fn title_cut_and_title_match_the_fixture() {
        for case in fixture()["titleCut"].as_array().unwrap() {
            let got = title_cut(&text(&case["raw"]));
            assert_eq!(got, text(&case["want"]), "{case}");
            assert!(got.encode_utf16().count() <= TITLE_UTF16, "{case}");
        }
        for case in fixture()["title"].as_array().unwrap() {
            assert_eq!(title(&text(&case["raw"])), text(&case["want"]), "{case}");
        }
    }

    #[test]
    fn the_rule_never_panics_on_crossed_bounds() {
        // f64::clamp would panic here (min above max).
        assert_eq!(drag(Grip::Start, 0.0, 3.0, -1.0, 90.0), (0.0, 3.0));
        assert!(settle(1.0, 7.000_000_000_000_001, 7.0).is_some());
        assert_eq!(settle(f64::NAN, 10.0, 90.0), None);
    }
}
