//! The commands waiting for one running plugin.
//!
//! Requests and the shutdown always get through: playback and settings ride on
//! them. Events are bounded, because a plugin that falls behind a busy chat
//! would otherwise hold every line of it in memory. Chat lines are the first
//! to be left out, and a plugin that missed some is named in the log.

use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::Arc;

use log::warn;
use tokio::sync::mpsc::{self, error::SendError};

use super::process::SupCmd;

/// Chat lines are left out while this many events wait.
const EVENT_LIMIT: usize = 1_000;
/// Every other event (stream start and stop, the watch tick, settings) still
/// gets in past a backlog of chat, up to this many more.
const OTHER_EVENTS_EXTRA: usize = 200;
const CHAT_EVENT: &str = "on_chat_message";

#[derive(Default)]
struct Backlog {
    events: AtomicUsize,
    left_out: AtomicU64,
}

#[derive(Clone)]
pub struct CmdSender {
    plugin_id: Arc<str>,
    tx: mpsc::UnboundedSender<SupCmd>,
    backlog: Arc<Backlog>,
}

pub struct CmdReceiver {
    plugin_id: Arc<str>,
    rx: mpsc::UnboundedReceiver<SupCmd>,
    backlog: Arc<Backlog>,
}

pub fn command_queue(plugin_id: &str) -> (CmdSender, CmdReceiver) {
    let (tx, rx) = mpsc::unbounded_channel();
    let backlog = Arc::new(Backlog::default());
    let plugin_id: Arc<str> = plugin_id.into();
    (
        CmdSender { plugin_id: plugin_id.clone(), tx, backlog: backlog.clone() },
        CmdReceiver { plugin_id, rx, backlog },
    )
}

impl CmdSender {
    /// Queues `cmd`; fails only when the plugin is no longer running. An event
    /// left out for a full queue is counted, not an error.
    pub fn send(&self, cmd: SupCmd) -> Result<(), SendError<SupCmd>> {
        let limit = match &cmd {
            SupCmd::Event { method, .. } if method == CHAT_EVENT => Some(EVENT_LIMIT),
            SupCmd::Event { .. } => Some(EVENT_LIMIT + OTHER_EVENTS_EXTRA),
            _ => None,
        };
        let Some(limit) = limit else {
            return self.tx.send(cmd);
        };
        let room = self
            .backlog
            .events
            .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |waiting| (waiting < limit).then_some(waiting + 1));
        if room.is_err() {
            if self.backlog.left_out.fetch_add(1, Ordering::SeqCst) == 0 {
                warn!("[PluginHost] {} is {limit} events behind; leaving new ones out until it catches up", self.plugin_id);
            }
            return Ok(());
        }
        self.tx.send(cmd).inspect_err(|_| {
            self.backlog.events.fetch_sub(1, Ordering::SeqCst);
        })
    }

    pub fn same_channel(&self, other: &Self) -> bool {
        self.tx.same_channel(&other.tx)
    }
}

impl CmdReceiver {
    pub async fn recv(&mut self) -> Option<SupCmd> {
        let cmd = self.rx.recv().await;
        if matches!(cmd, Some(SupCmd::Event { .. })) && self.backlog.events.fetch_sub(1, Ordering::SeqCst) == 1 {
            let left_out = self.backlog.left_out.swap(0, Ordering::SeqCst);
            if left_out > 0 {
                warn!("[PluginHost] {} caught up; it missed {left_out} event(s)", self.plugin_id);
            }
        }
        cmd
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use tokio::sync::oneshot;

    fn event(method: &str, n: usize) -> SupCmd {
        SupCmd::Event { method: method.to_string(), params: json!(n) }
    }

    async fn drain(rx: &mut CmdReceiver, count: usize) -> Vec<SupCmd> {
        let mut out = Vec::new();
        for _ in 0..count {
            out.push(rx.recv().await.expect("queued"));
        }
        out
    }

    #[tokio::test]
    async fn a_backlog_of_chat_is_bounded_and_holds_back_nothing_else() {
        let (tx, mut rx) = command_queue("slow");
        for n in 0..EVENT_LIMIT * 3 {
            tx.send(event(CHAT_EVENT, n)).ok().unwrap();
        }
        assert_eq!(rx.rx.len(), EVENT_LIMIT);

        tx.send(event("on_stream_stop", 0)).ok().unwrap();
        let (reply, _answer) = oneshot::channel();
        tx.send(SupCmd::Request { method: "invoke_action".into(), params: json!(null), reply }).ok().unwrap();
        tx.send(SupCmd::Shutdown).ok().unwrap();
        assert_eq!(rx.rx.len(), EVENT_LIMIT + 3);

        let all = drain(&mut rx, EVENT_LIMIT + 3).await;
        assert!(matches!(&all[0], SupCmd::Event { params, .. } if *params == json!(0)), "in the order they came");
        assert!(matches!(&all[EVENT_LIMIT], SupCmd::Event { method, .. } if method == "on_stream_stop"));
        assert!(matches!(all[EVENT_LIMIT + 1], SupCmd::Request { .. }));
        assert!(matches!(all[EVENT_LIMIT + 2], SupCmd::Shutdown));
    }

    #[tokio::test]
    async fn requests_get_in_however_many_events_wait() {
        let (tx, rx) = command_queue("stuck");
        for n in 0..EVENT_LIMIT * 2 {
            tx.send(event("on_watch_tick", n)).ok().unwrap();
        }
        assert_eq!(rx.rx.len(), EVENT_LIMIT + OTHER_EVENTS_EXTRA);
        for _ in 0..EVENT_LIMIT {
            let (reply, _answer) = oneshot::channel();
            tx.send(SupCmd::Request { method: "m".into(), params: json!(null), reply }).ok().unwrap();
        }
        assert_eq!(rx.rx.len(), EVENT_LIMIT * 2 + OTHER_EVENTS_EXTRA);
    }

    #[tokio::test]
    async fn a_plugin_that_catches_up_hears_everything_again() {
        let (tx, mut rx) = command_queue("brief");
        for n in 0..EVENT_LIMIT + 5 {
            tx.send(event(CHAT_EVENT, n)).ok().unwrap();
        }
        assert_eq!(tx.backlog.left_out.load(Ordering::SeqCst), 5);
        drain(&mut rx, EVENT_LIMIT).await;
        assert_eq!(tx.backlog.left_out.load(Ordering::SeqCst), 0);
        tx.send(event(CHAT_EVENT, 1)).ok().unwrap();
        assert_eq!(rx.rx.len(), 1);
        drop(rx);
        assert!(tx.send(event(CHAT_EVENT, 2)).is_err(), "the plugin is gone");
        assert!(tx.send(SupCmd::Shutdown).is_err());
    }
}
