use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub const PROVISIONAL_ID_PREFIXES: &[&str] = &["local-", "kick-local-"];

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct ReplyThreadDesc {
    pub id: String,
    pub parent_msg_id: Option<String>,
    pub thread_root_id: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct ReplyThreadPlanRequest {
    pub messages: Vec<ReplyThreadDesc>,
    pub parent_msg_id: String,
    pub thread_root_id: Option<String>,
    pub previous_root_id: Option<String>,
    pub previous_reply_ids: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct ReplyThreadPlanItem {
    pub id: String,
    pub in_history: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct ReplyThreadPlan {
    pub root_id: String,
    pub root_in_history: bool,
    pub keep_previous_root: bool,
    pub should_open_drawer: bool,
    pub replies: Vec<ReplyThreadPlanItem>,
}

fn non_empty(s: Option<&str>) -> Option<&str> {
    s.filter(|v| !v.is_empty())
}

pub fn is_real_message_id(id: &str) -> bool {
    !id.is_empty() && !PROVISIONAL_ID_PREFIXES.iter().any(|p| id.starts_with(p))
}

pub fn plan_reply_thread(req: &ReplyThreadPlanRequest) -> ReplyThreadPlan {
    let parent_id = non_empty(Some(req.parent_msg_id.as_str()));
    let root_id = non_empty(req.thread_root_id.as_deref())
        .or(parent_id)
        .unwrap_or("");

    if root_id.is_empty() {
        return ReplyThreadPlan {
            root_id: String::new(),
            root_in_history: false,
            keep_previous_root: false,
            should_open_drawer: true,
            replies: Vec::new(),
        };
    }

    let mut seen: HashSet<&str> = HashSet::new();
    let mut live_replies: Vec<&str> = Vec::new();
    let mut live_reply_ids: HashSet<&str> = HashSet::new();

    for m in &req.messages {
        let id = m.id.as_str();
        if id.is_empty() || !seen.insert(id) {
            continue;
        }
        if id == root_id {
            continue;
        }
        let msg_parent = non_empty(m.parent_msg_id.as_deref());
        let msg_thread_root = non_empty(m.thread_root_id.as_deref());
        let belongs = msg_thread_root == Some(root_id)
            || msg_parent == Some(root_id)
            || (parent_id.is_some() && msg_parent == parent_id)
            || parent_id == Some(id);
        if belongs {
            live_replies.push(id);
            live_reply_ids.insert(id);
        }
    }

    let root_in_history = seen.contains(root_id);
    let should_open_drawer = !root_in_history || live_replies.len() >= 2;
    let same_thread = non_empty(req.previous_root_id.as_deref()) == Some(root_id);

    let keep_previous_root = same_thread && !root_in_history;
    let mut replies: Vec<ReplyThreadPlanItem> = Vec::new();

    if same_thread {
        let mut seen_scrolled: HashSet<&str> = HashSet::new();
        for prev_id in &req.previous_reply_ids {
            let id = prev_id.as_str();
            if id == root_id
                || live_reply_ids.contains(id)
                || seen.contains(id)
                || !is_real_message_id(id)
                || !seen_scrolled.insert(id)
            {
                continue;
            }
            replies.push(ReplyThreadPlanItem {
                id: id.to_string(),
                in_history: false,
            });
        }
    }

    for id in live_replies {
        replies.push(ReplyThreadPlanItem {
            id: id.to_string(),
            in_history: true,
        });
    }

    ReplyThreadPlan {
        root_id: root_id.to_string(),
        root_in_history,
        keep_previous_root,
        should_open_drawer,
        replies,
    }
}

pub fn replied_thread_root(messages: &[ReplyThreadDesc], message_id: &str) -> Option<String> {
    if message_id.is_empty() {
        return None;
    }

    let has_reply = messages.iter().any(|m| {
        !m.id.is_empty()
            && m.id != message_id
            && (non_empty(m.parent_msg_id.as_deref()) == Some(message_id)
                || non_empty(m.thread_root_id.as_deref()) == Some(message_id))
    });
    if !has_reply {
        return None;
    }

    let target = messages.iter().find(|m| m.id == message_id);
    let root = target
        .and_then(|t| {
            non_empty(t.thread_root_id.as_deref()).or_else(|| non_empty(t.parent_msg_id.as_deref()))
        })
        .unwrap_or(message_id);
    Some(root.to_string())
}

pub fn plan_json(request_json: &str) -> String {
    let req: ReplyThreadPlanRequest = serde_json::from_str(request_json).unwrap_or_default();
    serde_json::to_string(&plan_reply_thread(&req)).unwrap_or_else(|_| "{}".to_string())
}

pub fn root_json(messages_json: &str, message_id: &str) -> Option<String> {
    let messages: Vec<ReplyThreadDesc> = serde_json::from_str(messages_json).unwrap_or_default();
    replied_thread_root(&messages, message_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Deserialize)]
    struct FixtureFile {
        real_id_cases: Vec<RealIdCase>,
        plan_cases: Vec<PlanCase>,
        multi_tick_cases: Vec<MultiTickCase>,
        root_cases: Vec<RootCase>,
    }

    #[derive(Deserialize)]
    struct RealIdCase {
        id: String,
        expected: bool,
    }

    #[derive(Deserialize)]
    struct PlanCase {
        name: String,
        request: ReplyThreadPlanRequest,
        expected: ReplyThreadPlan,
    }

    #[derive(Deserialize)]
    struct MultiTickCase {
        name: String,
        parent_msg_id: String,
        thread_root_id: Option<String>,
        ticks: Vec<TickStep>,
    }

    #[derive(Deserialize)]
    struct TickStep {
        messages: Vec<ReplyThreadDesc>,
        expected: ReplyThreadPlan,
    }

    #[derive(Deserialize)]
    struct RootCase {
        name: String,
        messages: Vec<ReplyThreadDesc>,
        message_id: String,
        expected: Option<String>,
    }

    const FIXTURE_JSON: &str = include_str!("../../tests/fixtures/reply_thread_cases.json");

    #[test]
    fn shared_fixture_cases_match() {
        let fixture: FixtureFile = serde_json::from_str(FIXTURE_JSON).expect("valid fixture json");

        for case in &fixture.real_id_cases {
            assert_eq!(
                is_real_message_id(&case.id),
                case.expected,
                "real_id_case {:?}",
                case.id
            );
        }

        for case in &fixture.plan_cases {
            let actual = plan_reply_thread(&case.request);
            assert_eq!(actual, case.expected, "plan_case {}", case.name);

            let req_json = serde_json::to_string(&case.request).expect("serialize request");
            let from_json: ReplyThreadPlan =
                serde_json::from_str(&plan_json(&req_json)).expect("deserialize plan_json");
            assert_eq!(from_json, case.expected, "plan_json {}", case.name);
        }

        for case in &fixture.multi_tick_cases {
            let mut prev_root_id: Option<String> = None;
            let mut prev_reply_ids: Vec<String> = Vec::new();
            for (idx, tick) in case.ticks.iter().enumerate() {
                let req = ReplyThreadPlanRequest {
                    messages: tick.messages.clone(),
                    parent_msg_id: case.parent_msg_id.clone(),
                    thread_root_id: case.thread_root_id.clone(),
                    previous_root_id: prev_root_id.clone(),
                    previous_reply_ids: prev_reply_ids.clone(),
                };
                let actual = plan_reply_thread(&req);
                assert_eq!(
                    actual, tick.expected,
                    "multi_tick_case {} tick {}",
                    case.name, idx
                );
                prev_root_id = Some(actual.root_id.clone());
                prev_reply_ids = actual.replies.iter().map(|r| r.id.clone()).collect();
            }
        }

        for case in &fixture.root_cases {
            let actual = replied_thread_root(&case.messages, &case.message_id);
            assert_eq!(actual, case.expected, "root_case {}", case.name);

            let msgs_json = serde_json::to_string(&case.messages).expect("serialize messages");
            assert_eq!(
                root_json(&msgs_json, &case.message_id),
                case.expected,
                "root_json {}",
                case.name
            );
        }
    }

    #[test]
    fn malformed_json_ffi_never_panics() {
        for bad in ["", "{", "not json", "[]", "{\"messages\": 123}", "null"] {
            let out = plan_json(bad);
            let parsed: ReplyThreadPlan =
                serde_json::from_str(&out).expect("plan_json always outputs valid json");
            assert_eq!(parsed.root_id, "");
            assert!(!parsed.root_in_history);
            assert!(!parsed.keep_previous_root);
            assert!(parsed.should_open_drawer);
            assert!(parsed.replies.is_empty());

            assert_eq!(root_json(bad, "msg-1"), None);
            assert_eq!(root_json(bad, ""), None);
        }
    }
}
