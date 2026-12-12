//! A member's profile views through `/api/v1/profile/view`. One record holds
//! both ways a view can be counted: today's per-session set (one count per
//! member until the app restarts) and the API's mark per viewer and member,
//! kept for twelve hours. A view marked either way blocks the other way, and a
//! mark is set before the request leaves, so a resend is never made.

use std::collections::{BTreeMap, HashSet};
use std::sync::Mutex;

use serde_json::{json, Value};

use crate::commands::streamnook_api::ApiResponse;
use crate::services::member_batches::Sender;

pub(crate) const PATH: &str = "/api/v1/profile/view";
pub(crate) const WINDOW_S: u64 = 12 * 3600;

#[derive(Default)]
pub(crate) struct Seen {
    today: HashSet<String>,
    api: BTreeMap<(String, String), u64>,
}

impl Seen {
    fn api_fresh(&self, viewer: &str, member: &str, now: u64) -> bool {
        self.api
            .get(&(viewer.to_string(), member.to_string()))
            .is_some_and(|at| now.saturating_sub(*at) < WINDOW_S)
    }

    /// Today's path: true when this view may be sent, and marks it.
    pub(crate) fn begin_today(&mut self, viewer: &str, member: &str, now: u64) -> bool {
        if self.api_fresh(viewer, member, now) {
            return false;
        }
        self.today.insert(member.to_string())
    }

    pub(crate) fn forget_today(&mut self, member: &str) {
        self.today.remove(member);
    }

    /// The API path: true when this view may be sent, and marks it.
    pub(crate) fn begin_api(&mut self, viewer: &str, member: &str, now: u64) -> bool {
        if self.today.contains(member) || self.api_fresh(viewer, member, now) {
            return false;
        }
        self.api
            .insert((viewer.to_string(), member.to_string()), now);
        true
    }

    pub(crate) fn forget_api(&mut self, viewer: &str, member: &str) {
        self.api.remove(&(viewer.to_string(), member.to_string()));
    }
}

#[derive(Debug, PartialEq)]
pub(crate) enum Answer {
    Total(u64),
    NoCount,
    Retry,
}

pub(crate) fn read_answer(result: &Result<ApiResponse, String>) -> Answer {
    let Ok(resp) = result else {
        return Answer::Retry;
    };
    let body: Value = serde_json::from_str(&resp.body).unwrap_or(Value::Null);
    let error = body.get("error").and_then(Value::as_str).unwrap_or("");
    match resp.status {
        200 => match (
            body.get("counted").and_then(Value::as_bool),
            body.get("views").and_then(Value::as_u64),
        ) {
            (Some(true), Some(total)) => Answer::Total(total),
            (Some(_), _) => Answer::NoCount,
            _ => Answer::Retry,
        },
        400 if error == "invalid_id" || error == "invalid_viewer" => Answer::NoCount,
        _ => Answer::Retry,
    }
}

fn locked(seen: &Mutex<Seen>) -> std::sync::MutexGuard<'_, Seen> {
    seen.lock().unwrap_or_else(|e| e.into_inner())
}

/// Counts one view of `member` for `viewer` through the API, answering the new
/// total when the server counted it. A failed request gives its mark back so
/// the next open tries again; any other answer keeps it.
pub(crate) async fn count(
    sender: &dyn Sender,
    seen: &Mutex<Seen>,
    now: u64,
    viewer: &str,
    member: &str,
) -> Option<u64> {
    if !locked(seen).begin_api(viewer, member, now) {
        return None;
    }
    let body = json!({ "id": member, "viewer": viewer });
    let result = sender.send(PATH, viewer, &body, true).await.outcome;
    match read_answer(&result) {
        Answer::Total(total) => Some(total),
        Answer::NoCount => None,
        Answer::Retry => {
            locked(seen).forget_api(viewer, member);
            None
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::member_batches::SendResult;
    use async_trait::async_trait;
    use std::sync::Arc;

    struct Say(
        Mutex<Vec<Result<ApiResponse, String>>>,
        Mutex<Vec<(String, Value)>>,
    );

    #[async_trait]
    impl Sender for Say {
        async fn send(&self, path: &str, account: &str, body: &Value, refresh: bool) -> SendResult {
            assert!(refresh && path == PATH);
            self.1
                .lock()
                .unwrap()
                .push((account.to_string(), body.clone()));
            SendResult {
                outcome: self.0.lock().unwrap().remove(0),
                bearer: None,
            }
        }
        async fn send_with(&self, _p: &str, _a: &str, _b: &Value, _t: &str) -> SendResult {
            unreachable!()
        }
        async fn token_after_reject(&self, _a: &str, _r: &str) -> Option<String> {
            None
        }
    }

    fn resp(status: u16, body: &str) -> Result<ApiResponse, String> {
        Ok(ApiResponse {
            status,
            ok: (200..300).contains(&status),
            body: body.into(),
        })
    }

    #[test]
    fn the_answers_read_as_the_plan_says() {
        assert_eq!(
            read_answer(&resp(200, r#"{"counted":true,"views":42}"#)),
            Answer::Total(42)
        );
        assert_eq!(
            read_answer(&resp(200, r#"{"counted":false}"#)),
            Answer::NoCount
        );
        assert_eq!(
            read_answer(&resp(200, r#"{"counted":true,"views":null}"#)),
            Answer::NoCount
        );
        assert_eq!(
            read_answer(&resp(400, r#"{"error":"invalid_id"}"#)),
            Answer::NoCount
        );
        assert_eq!(
            read_answer(&resp(400, r#"{"error":"invalid_viewer"}"#)),
            Answer::NoCount
        );
        assert_eq!(read_answer(&resp(200, "{}")), Answer::Retry);
        for status in [401, 403, 409, 500, 503] {
            assert_eq!(
                read_answer(&resp(status, r#"{"error":"retry"}"#)),
                Answer::Retry
            );
        }
        assert_eq!(read_answer(&Err("network: x".into())), Answer::Retry);
    }

    #[test]
    fn the_api_mark_blocks_for_twelve_hours_then_lets_the_view_count_again() {
        let mut seen = Seen::default();
        assert!(seen.begin_api("1", "2", 100));
        assert!(!seen.begin_api("1", "2", 100 + WINDOW_S - 1));
        assert!(seen.begin_api("1", "2", 100 + WINDOW_S));
        assert!(seen.begin_api("1", "3", 100));
        assert!(
            seen.begin_api("9", "2", 100 + WINDOW_S - 1),
            "another viewer has its own mark"
        );
        seen.forget_api("1", "3");
        assert!(seen.begin_api("1", "3", 101));
    }

    #[test]
    fn today_s_session_set_blocks_once_per_member_until_forgotten() {
        let mut seen = Seen::default();
        assert!(seen.begin_today("1", "2", 0));
        assert!(!seen.begin_today("1", "2", 99_999_999));
        seen.forget_today("2");
        assert!(seen.begin_today("1", "2", 0));
    }

    #[test]
    fn a_view_marked_either_way_blocks_the_other_way() {
        let mut seen = Seen::default();
        assert!(seen.begin_today("1", "2", 10));
        assert!(
            !seen.begin_api("1", "2", 11),
            "counted today: the API does not count it again"
        );
        assert!(seen.begin_api("1", "3", 10));
        assert!(
            !seen.begin_today("1", "3", 11),
            "counted through the API: today's path does not count it again"
        );
        assert!(
            seen.begin_today("1", "3", 10 + WINDOW_S),
            "twelve hours later it may count again"
        );
    }

    #[tokio::test]
    async fn a_counted_view_keeps_its_mark_and_a_failed_one_gives_it_back() {
        let seen = Mutex::new(Seen::default());
        let say = Arc::new(Say(
            Mutex::new(vec![
                resp(200, r#"{"counted":true,"views":7}"#),
                resp(503, "{}"),
                resp(200, r#"{"counted":false}"#),
            ]),
            Mutex::new(vec![]),
        ));
        assert_eq!(count(&*say, &seen, 10, "1", "2").await, Some(7));
        assert_eq!(count(&*say, &seen, 20, "1", "2").await, None);
        assert_eq!(
            say.1.lock().unwrap().len(),
            1,
            "no second request inside twelve hours"
        );
        assert_eq!(
            say.1.lock().unwrap()[0],
            ("1".to_string(), json!({ "id": "2", "viewer": "1" }))
        );
        assert_eq!(count(&*say, &seen, 10, "1", "3").await, None);
        assert!(
            locked(&seen).begin_api("1", "3", 11),
            "a failed view may try again on the next open"
        );
        locked(&seen).forget_api("1", "3");
        assert_eq!(count(&*say, &seen, 12, "1", "3").await, None);
        assert!(
            !locked(&seen).begin_api("1", "3", 13),
            "a counted:false answer keeps the mark"
        );
    }
}
