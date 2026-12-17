//! The clip editor's one session for the whole app.
//!
//! Every shell (desktop, Android, iPhone) opens the editor through `clip_open`, renders the
//! `SessionView` it is sent and sends intents back (`clip_draft`, `clip_finish`, `clip_close`).
//! Rust owns the rest: what is clipped (the live broadcast and its uptime, or a video and its
//! playhead), the 30 second rule, capturing the footage, the default selection and the limits,
//! settling the selection and the title, making the clip, filing it in "Your clips", waiting for
//! Twitch to render it, and every failure as a sentence.
//!
//! One session at a time: a second open of the same target keeps the editor, another target
//! replaces it (aborting a capture still running). Closing while the clip is being made only lets
//! go of the view: the finish runs on, detached, and files the clip when Twitch answers.
//!
//! Every change bumps one revision and is published as `ClipState { rev, view }` on
//! `CLIP_SESSION_CHANGED` and returned by every command, so a shell keeps the newest it has seen.
//! The transitions are the pure `apply`; `ClipSessions::feed` runs them under one lock, starts and
//! stops tasks inside that same block, and publishes before unlocking. Nothing awaits under the
//! lock. Twitch, the clock, the task runtime and the event sink come in through `ClipBackend`,
//! the spawner and `ClipSink`, so the tests run without a network or an app.

use crate::services::clip_trim;
use crate::services::i18n::t;
use crate::services::my_clips::MyClip;
use futures::future::BoxFuture;
use serde::Serialize;
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// Every session change, payload `ClipState`.
pub const CLIP_SESSION_CHANGED: &str = "clip-session://changed";

/// Before a capture: a stream must have run this long (a clip covers the moments before it).
pub const EARLY_SECONDS: f64 = 30.0;

// --- Failures -------------------------------------------------------------------------------

/// Why a clip step failed, typed from where it happens, so every shell reads one sentence.
#[derive(Debug, Clone, PartialEq)]
pub enum ClipFail {
    /// A sentence already (Twitch's refusals, said plainly), and whether trying again can help.
    Words { text: String, retry: bool },
    Reauth,
    Offline,
    Throttled,
    /// Never reached Twitch.
    Network,
    /// The request went out but no usable answer came back (an operation that changes nothing).
    Unsent,
    /// A create whose answer timed out: the clip may exist.
    UnknownTimeout,
    /// A create whose connection dropped: the clip may exist.
    UnknownDropped,
    EarlyLive,
    EarlyVod,
    NoStart,
    Short,
    RawMediaGone,
    NotTwitch,
    NoStream,
    Loading,
    /// The account changed between opening the editor and Create.
    OtherAccount,
    Other,
}

impl ClipFail {
    fn words_key(&self) -> &'static str {
        match self {
            ClipFail::Reauth => "rs-clip-session-reauth",
            ClipFail::Offline => "rs-clip-session-offline",
            ClipFail::Throttled => "rs-clip-session-throttled",
            ClipFail::Network | ClipFail::Unsent => "rs-clip-session-network",
            ClipFail::UnknownTimeout => "rs-clip-session-unknown-timeout",
            ClipFail::UnknownDropped => "rs-clip-session-unknown-dropped",
            ClipFail::EarlyLive => "rs-clip-session-early-live",
            ClipFail::EarlyVod => "rs-clip-session-early-vod",
            ClipFail::NoStart => "rs-clip-session-no-start",
            ClipFail::Short => "rs-clip-session-short",
            ClipFail::RawMediaGone => "rs-clip-session-raw-media-gone",
            ClipFail::NotTwitch => "rs-clip-session-not-twitch",
            ClipFail::NoStream => "rs-clip-session-no-stream",
            ClipFail::Loading => "rs-clip-session-loading",
            ClipFail::OtherAccount => "rs-clip-session-other-account",
            ClipFail::Other | ClipFail::Words { .. } => "rs-clip-session-other",
        }
    }

    pub fn words(&self) -> String {
        match self {
            ClipFail::Words { text, .. } => text.clone(),
            other => t(other.words_key()),
        }
    }

    /// Whether "Try again" can help (it starts the editor over with a fresh target).
    pub fn retry(&self) -> bool {
        match self {
            ClipFail::Words { retry, .. } => *retry,
            ClipFail::Reauth | ClipFail::EarlyVod | ClipFail::NotTwitch | ClipFail::NoStream | ClipFail::OtherAccount => {
                false
            }
            _ => true,
        }
    }

    fn is_unknown(&self) -> bool {
        matches!(self, ClipFail::UnknownTimeout | ClipFail::UnknownDropped)
    }
}

impl std::fmt::Display for ClipFail {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.words())
    }
}

impl std::error::Error for ClipFail {}

/// The sentence for a closed or replaced editor that is still sent an intent.
pub const STALE_WORDS: &str = "This clip editor closed. Open it again.";
/// The sentence under the title box when Create is pressed with no title.
pub const NO_TITLE_WORDS: &str = "Add a title to make your clip.";

/// Localized [`STALE_WORDS`].
pub fn stale_words() -> String {
    t("rs-clip-session-stale")
}

/// Localized [`NO_TITLE_WORDS`].
pub fn no_title_words() -> String {
    t("rs-clip-session-no-title")
}

// --- Target ---------------------------------------------------------------------------------

/// What is clipped. A live target may arrive with an empty channel id, name or title (a `/clip`
/// typed in a room the shell has not resolved); the capture fills them from the live answer.
#[derive(Debug, Clone, PartialEq)]
pub struct Target {
    pub channel_id: String,
    pub login: String,
    pub name: String,
    pub title: String,
    pub vod_id: Option<String>,
    pub vod_offset: Option<f64>,
}

impl Target {
    pub fn live(&self) -> bool {
        self.vod_id.is_none()
    }

    /// The same clip: the same channel and the same video (both none for a live stream).
    pub fn same(&self, other: &Target) -> bool {
        self.login == other.login && self.vod_id == other.vod_id
    }
}

fn is_twitch_login(login: &str) -> bool {
    (1..=25).contains(&login.len())
        && login.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_')
}

fn all_digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

/// The target a shell asked for, checked: a Twitch login (a provider key such as `kick:x` or an
/// empty login is refused with words), a numeric id when one is given, a numeric video id with a
/// finite playhead for a video.
pub fn check_target(
    channel_id: Option<&str>,
    login: &str,
    name: Option<&str>,
    title: Option<&str>,
    vod_id: Option<&str>,
    vod_offset: Option<f64>,
) -> Result<Target, ClipFail> {
    let login = login.trim().to_lowercase();
    if login.is_empty() {
        return Err(ClipFail::NoStream);
    }
    if login.contains(':') || !is_twitch_login(&login) {
        return Err(ClipFail::NotTwitch);
    }
    let channel_id = channel_id.map(str::trim).unwrap_or("").to_string();
    if !channel_id.is_empty() && !all_digits(&channel_id) {
        return Err(ClipFail::NotTwitch);
    }
    let vod_id = vod_id.map(str::trim).filter(|v| !v.is_empty()).map(str::to_string);
    if vod_id.as_deref().is_some_and(|v| !all_digits(v)) {
        return Err(ClipFail::NotTwitch);
    }
    let vod_offset = match vod_id {
        Some(_) => match vod_offset {
            Some(o) if o.is_finite() => Some(o.max(0.0)),
            _ => return Err(ClipFail::Loading),
        },
        None => None,
    };
    let name = name.map(str::trim).filter(|n| !n.is_empty()).unwrap_or(&login).to_string();
    Ok(Target {
        channel_id,
        login,
        name,
        title: title.unwrap_or("").to_string(),
        vod_id,
        vod_offset,
    })
}

/// How long a live stream has run at `now_ms`, from Twitch's `started_at`.
pub fn start_offset(started_at: &str, now_ms: i64) -> Result<f64, ClipFail> {
    let started = chrono::DateTime::parse_from_rfc3339(started_at.trim()).map_err(|_| ClipFail::NoStart)?;
    Ok(((now_ms - started.timestamp_millis()) as f64 / 1000.0).max(0.0))
}

// --- What Twitch answers (the backend's types) ----------------------------------------------

/// A live stream, for a live clip: the broadcast id `CreateRawMedia` wants and what fills an
/// unresolved target.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct LiveSource {
    pub broadcast_id: String,
    pub started_at: String,
    pub title: String,
    pub user_id: String,
    pub user_name: String,
    /// The answer's `Date` header, so a skewed local clock does not move the clip.
    pub server_now_ms: Option<i64>,
}

/// Captured footage.
#[derive(Debug, Clone, PartialEq)]
pub struct Capture {
    pub raw_media_id: String,
    pub preview_url: String,
    pub window: f64,
}

/// A made clip's render state.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct RenderStatus {
    pub ready: bool,
    pub thumbnail: Option<String>,
}

/// Everything the session needs from outside: Twitch, the account, "Your clips".
#[async_trait::async_trait]
pub trait ClipBackend: Send + Sync {
    /// The drops credential every clip call uses, read once per session.
    async fn token(&self) -> Result<String, ClipFail>;
    async fn live(&self, channel_id: Option<&str>, login: &str) -> Result<LiveSource, ClipFail>;
    async fn capture(
        &self,
        token: &str,
        vod_id: Option<&str>,
        broadcast_id: Option<&str>,
        offset: f64,
    ) -> Result<Capture, ClipFail>;
    /// Makes the clip; the slug.
    async fn finish(&self, token: &str, raw_media_id: &str, start: f64, length: f64, title: &str) -> Result<String, ClipFail>;
    async fn render(&self, token: &str, slug: &str) -> Result<RenderStatus, ClipFail>;
    async fn play_url(&self, slug: &str) -> Result<String, ClipFail>;
    /// The account "Your clips" files under (the primary account), read when the editor opens.
    fn owner(&self) -> Option<String>;
    fn now_ms(&self) -> i64;
    fn record(&self, owner: Option<&str>, clip: MyClip);
    fn set_thumbnail(&self, owner: Option<&str>, slug: &str, url: &str);
}

/// Where changes go: the app's event to every window, or a test's list.
pub trait ClipSink: Send + Sync {
    fn publish(&self, state: &ClipState);
}

/// Starts a task and hands back its abort handle.
pub type Spawner = Arc<dyn Fn(BoxFuture<'static, ()>) -> tokio::task::AbortHandle + Send + Sync>;

// --- The view every shell renders ------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MadeView {
    pub slug: String,
    pub url: String,
    pub edit_url: String,
    pub title: String,
    pub channel_name: String,
    pub login: String,
    pub channel_id: String,
    pub length_label: String,
    /// "rendering", "ready", "slow" (past 45 s) or "gaveUp" (past 5 minutes).
    pub render_state: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub play_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionView {
    pub id: u64,
    /// "preparing", "editing", "making", "made" or "failed".
    pub phase: &'static str,
    pub channel_id: String,
    pub login: String,
    pub channel_name: String,
    /// "live" or "vod".
    pub source: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub window_seconds: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub start: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub end: Option<f64>,
    pub min_seconds: f64,
    pub max_seconds: f64,
    pub title: String,
    /// Bumped whenever Rust sets the title itself (a shell reseeds its title box then).
    pub title_seq: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    pub restartable: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub made: Option<MadeView>,
}

/// What every command returns and every change publishes.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ClipState {
    pub rev: u64,
    pub view: Option<SessionView>,
    /// Finishes still running, closed editors included (the iPhone keeps itself awake for them).
    pub finishing: u32,
}

// --- The session ----------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Phase {
    Preparing,
    Editing,
    Making,
    Made,
    Failed,
}

impl Phase {
    fn name(self) -> &'static str {
        match self {
            Phase::Preparing => "preparing",
            Phase::Editing => "editing",
            Phase::Making => "making",
            Phase::Made => "made",
            Phase::Failed => "failed",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Draft {
    pub raw_media_id: String,
    pub preview_url: String,
    pub window: f64,
    pub start: f64,
    pub end: f64,
}

/// The live answer's facts that fill an unresolved target.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Fill {
    pub channel_id: String,
    pub name: String,
    pub title: String,
}

#[derive(Debug, Clone)]
struct Session {
    id: u64,
    target: Target,
    owner: Option<String>,
    phase: Phase,
    draft: Option<Draft>,
    token: Option<String>,
    title: String,
    title_seq: u64,
    /// A draft or a `/clip` set the title: the capture's fill leaves it alone.
    title_locked: bool,
    draft_seq: u64,
    error: Option<String>,
    restartable: bool,
    made: Option<MadeView>,
}

impl Session {
    fn view(&self) -> SessionView {
        SessionView {
            id: self.id,
            phase: self.phase.name(),
            channel_id: self.target.channel_id.clone(),
            login: self.target.login.clone(),
            channel_name: self.target.name.clone(),
            source: if self.target.live() { "live" } else { "vod" },
            preview_url: self.draft.as_ref().map(|d| d.preview_url.clone()),
            window_seconds: self.draft.as_ref().map(|d| d.window),
            start: self.draft.as_ref().map(|d| d.start),
            end: self.draft.as_ref().map(|d| d.end),
            min_seconds: clip_trim::MIN_SECONDS,
            max_seconds: clip_trim::MAX_SECONDS,
            title: self.title.clone(),
            title_seq: self.title_seq,
            error: self.error.clone(),
            restartable: self.restartable,
            made: self.made.clone(),
        }
    }
}

/// The store's plain state: what `apply` reads and writes (cheap to clone).
#[derive(Debug, Clone, Default)]
pub struct State {
    pub rev: u64,
    next_id: u64,
    finishing: u32,
    session: Option<Session>,
}

impl State {
    pub fn envelope(&self) -> ClipState {
        ClipState {
            rev: self.rev,
            view: self.session.as_ref().map(Session::view),
            finishing: self.finishing,
        }
    }

    fn current(&mut self, id: u64) -> Option<&mut Session> {
        self.session.as_mut().filter(|s| s.id == id)
    }
}

/// What a finish needs to file its clip, carried by the task so a detached finish still files it.
#[derive(Debug, Clone, PartialEq)]
pub struct Filing {
    pub owner: Option<String>,
    pub title: String,
    pub channel_id: String,
    pub login: String,
    pub name: String,
    pub length: f64,
    pub live: bool,
}

/// Something that happened.
#[derive(Debug, Clone)]
pub enum Ev {
    Open { target: Target, owner: Option<String> },
    Captured { id: u64, draft: Draft, fill: Fill, token: String },
    CaptureFailed { id: u64, fail: ClipFail },
    Draft { id: u64, seq: u64, selection: Option<(f64, f64)>, title: Option<String> },
    /// Create. `token` and `owner` are read fresh at the press: the clip is made with the
    /// credential signed in now, and only for the account that opened the editor.
    Finish { id: u64, start: Option<f64>, length: Option<f64>, title: String, token: Option<String>, owner: Option<String> },
    Made { id: u64, slug: String, filing: Filing, at_ms: i64, token: String },
    FinishFailed { id: u64, fail: ClipFail },
    Render { id: u64, state: &'static str, play_url: Option<String> },
    Close { id: u64 },
}

/// Work `apply` asks for; `feed` runs it.
#[derive(Debug, Clone, PartialEq)]
pub enum Effect {
    AbortBegin,
    SpawnBegin { id: u64, target: Target },
    SpawnFinish { id: u64, token: String, raw_media_id: String, start: f64, length: f64, title: String, filing: Filing },
    Record { owner: Option<String>, clip: MyClip },
    SpawnRender { id: u64, token: String, slug: String, owner: Option<String> },
}

/// How a command's event went.
#[derive(Debug, Clone, PartialEq)]
pub enum Answer {
    Done,
    Refused(ClipFail),
    Stale,
}

/// The transitions. Returns the answer, the work to start, and whether anything changed (a change
/// bumps the revision and is published; a no-op is neither).
pub fn apply(state: &mut State, ev: Ev) -> (Answer, Vec<Effect>, bool) {
    match ev {
        Ev::Open { target, owner } => open(state, target, owner),
        Ev::Captured { id, draft, fill, token } => {
            let Some(s) = state.current(id).filter(|s| s.phase == Phase::Preparing) else {
                return (Answer::Done, vec![], false);
            };
            if s.target.channel_id.is_empty() {
                s.target.channel_id = fill.channel_id;
            }
            if s.target.name == s.target.login && !fill.name.trim().is_empty() {
                s.target.name = fill.name;
            }
            if s.title.is_empty() && !s.title_locked && !fill.title.is_empty() {
                s.title = clip_trim::title(&fill.title);
                s.title_seq += 1;
            }
            s.phase = Phase::Editing;
            s.draft = Some(draft);
            s.token = Some(token);
            s.error = None;
            (Answer::Done, vec![], true)
        }
        Ev::CaptureFailed { id, fail } => {
            let Some(s) = state.current(id).filter(|s| s.phase == Phase::Preparing) else {
                return (Answer::Done, vec![], false);
            };
            s.phase = Phase::Failed;
            s.error = Some(fail.words());
            s.restartable = fail.retry();
            (Answer::Done, vec![], true)
        }
        Ev::Draft { id, seq, selection, title } => {
            let Some(s) = state.current(id).filter(|s| s.phase == Phase::Editing && seq > s.draft_seq) else {
                return (Answer::Done, vec![], false);
            };
            s.draft_seq = seq;
            if let (Some((start, end)), Some(draft)) = (selection, s.draft.as_mut()) {
                if let Some((st, len)) = clip_trim::settle(start, end - start, draft.window) {
                    draft.start = st;
                    draft.end = st + len;
                }
            }
            if let Some(t) = title {
                s.title = clip_trim::title_cut(&t);
                s.title_locked = true;
            }
            (Answer::Done, vec![], true)
        }
        Ev::Finish { id, start, length, title, token: fresh, owner } => {
            let Some(s) = state.current(id) else {
                return (Answer::Stale, vec![], false);
            };
            match s.phase {
                // A second tap on Create: the first is already making it.
                Phase::Making => return (Answer::Done, vec![], false),
                Phase::Editing => {}
                _ => return (Answer::Stale, vec![], false),
            }
            // Signed out, or another account signed in since the editor opened: never make the
            // clip on an account that did not open it.
            if owner != s.owner {
                s.phase = Phase::Failed;
                s.error = Some(ClipFail::OtherAccount.words());
                s.restartable = false;
                return (Answer::Done, vec![], true);
            }
            let title = clip_trim::title(&title);
            if title.is_empty() {
                s.error = Some(no_title_words());
                return (Answer::Done, vec![], true);
            }
            let Some(token) = fresh.or_else(|| s.token.clone()) else {
                s.phase = Phase::Failed;
                s.error = Some(ClipFail::Reauth.words());
                s.restartable = false;
                return (Answer::Done, vec![], true);
            };
            let Some(draft) = s.draft.as_mut() else {
                return (Answer::Stale, vec![], false);
            };
            let Some((st, len)) = start.zip(length).and_then(|(a, b)| clip_trim::settle(a, b, draft.window)) else {
                s.error = Some(ClipFail::Other.words());
                return (Answer::Done, vec![], true);
            };
            draft.start = st;
            draft.end = st + len;
            let raw_media_id = draft.raw_media_id.clone();
            s.title = title.clone();
            s.title_locked = true;
            s.phase = Phase::Making;
            s.error = None;
            let filing = Filing {
                owner: s.owner.clone(),
                title: title.clone(),
                channel_id: s.target.channel_id.clone(),
                login: s.target.login.clone(),
                name: s.target.name.clone(),
                length: len,
                live: s.target.live(),
            };
            state.finishing += 1;
            (
                Answer::Done,
                vec![Effect::SpawnFinish { id, token, raw_media_id, start: st, length: len, title, filing }],
                true,
            )
        }
        Ev::Made { id, slug, filing, at_ms, token } => {
            state.finishing = state.finishing.saturating_sub(1);
            let clip = MyClip {
                slug: slug.clone(),
                title: filing.title.clone(),
                channel_id: filing.channel_id.clone(),
                channel_login: filing.login.clone(),
                channel_name: filing.name.clone(),
                made_at: at_ms,
                duration_seconds: filing.length,
                source: if filing.live { "live" } else { "vod" }.to_string(),
                thumbnail_url: None,
            };
            if let Some(s) = state.current(id).filter(|s| s.phase == Phase::Making) {
                s.phase = Phase::Made;
                s.made = Some(MadeView {
                    url: clip.url(),
                    edit_url: format!("https://clips.twitch.tv/{slug}/edit"),
                    slug: slug.clone(),
                    title: filing.title.clone(),
                    channel_name: filing.name.clone(),
                    login: filing.login.clone(),
                    channel_id: filing.channel_id.clone(),
                    length_label: crate::services::channel_media::clip_length(filing.length),
                    render_state: "rendering",
                    play_url: None,
                });
            }
            (
                Answer::Done,
                vec![
                    Effect::Record { owner: filing.owner.clone(), clip },
                    Effect::SpawnRender { id, token, slug, owner: filing.owner },
                ],
                true,
            )
        }
        Ev::FinishFailed { id, fail } => {
            state.finishing = state.finishing.saturating_sub(1);
            if state.current(id).is_none() {
                // Closed while it was being made: the editor's note said it might not be made.
                log::warn!("[Clip] a clip closed while being made was not made: {fail:?}");
            }
            if let Some(s) = state.current(id).filter(|s| s.phase == Phase::Making) {
                s.error = Some(fail.words());
                if fail.is_unknown() || fail == ClipFail::RawMediaGone {
                    // The same footage is never sent again: Try again captures new footage.
                    s.phase = Phase::Failed;
                    s.restartable = true;
                } else {
                    s.phase = Phase::Editing;
                }
            }
            (Answer::Done, vec![], true)
        }
        Ev::Render { id, state: render_state, play_url } => {
            let Some(made) = state
                .current(id)
                .filter(|s| s.phase == Phase::Made)
                .and_then(|s| s.made.as_mut())
            else {
                return (Answer::Done, vec![], false);
            };
            if made.render_state == render_state && made.play_url == play_url {
                return (Answer::Done, vec![], false);
            }
            made.render_state = render_state;
            if play_url.is_some() {
                made.play_url = play_url;
            }
            (Answer::Done, vec![], true)
        }
        Ev::Close { id } => {
            let Some(phase) = state.current(id).map(|s| s.phase) else {
                return (Answer::Done, vec![], false);
            };
            state.session = None;
            let effects = if phase == Phase::Preparing { vec![Effect::AbortBegin] } else { vec![] };
            (Answer::Done, effects, true)
        }
    }
}

fn open(state: &mut State, target: Target, owner: Option<String>) -> (Answer, Vec<Effect>, bool) {
    if let Some(s) = state.session.as_mut() {
        if s.target.same(&target) && matches!(s.phase, Phase::Preparing | Phase::Editing | Phase::Making) {
            // The same clip again: keep the editor and what the person did in it. Words typed
            // after `/clip` become the title, except while the clip is already being made.
            let words = clip_trim::title(&target.title);
            if !words.is_empty() && s.phase != Phase::Making && words != s.title {
                s.title = words;
                s.title_locked = true;
                s.title_seq += 1;
                return (Answer::Done, vec![], true);
            }
            return (Answer::Done, vec![], false);
        }
    }
    let mut effects = Vec::new();
    if state.session.as_ref().is_some_and(|s| s.phase == Phase::Preparing) {
        effects.push(Effect::AbortBegin);
    }
    state.next_id += 1;
    let id = state.next_id;
    let title = clip_trim::title(&target.title);
    state.session = Some(Session {
        id,
        owner,
        phase: Phase::Preparing,
        draft: None,
        token: None,
        title_locked: !title.is_empty(),
        title,
        title_seq: 1,
        draft_seq: 0,
        error: None,
        restartable: false,
        made: None,
        target: target.clone(),
    });
    effects.push(Effect::SpawnBegin { id, target });
    (Answer::Done, effects, true)
}

// --- The begin flow -------------------------------------------------------------------------

/// From a target to captured footage: the live broadcast and its uptime (or the video and its
/// playhead), the 30 second rule, the capture, the default selection.
pub async fn begin_flow(backend: &dyn ClipBackend, target: &Target) -> Result<(Draft, Fill, String), ClipFail> {
    let token = backend.token().await?;
    let mut fill = Fill::default();
    let (broadcast_id, offset) = match &target.vod_id {
        Some(_) => (None, target.vod_offset.ok_or(ClipFail::Loading)?),
        None => {
            let id = Some(target.channel_id.as_str()).filter(|c| !c.is_empty());
            let live = backend.live(id, &target.login).await?;
            let now = live.server_now_ms.unwrap_or_else(|| backend.now_ms());
            let offset = start_offset(&live.started_at, now)?;
            fill = Fill { channel_id: live.user_id, name: live.user_name, title: live.title };
            (Some(live.broadcast_id), offset)
        }
    };
    if offset < EARLY_SECONDS {
        return Err(if target.live() { ClipFail::EarlyLive } else { ClipFail::EarlyVod });
    }
    let capture = backend
        .capture(&token, target.vod_id.as_deref(), broadcast_id.as_deref(), offset)
        .await?;
    if !(capture.window >= clip_trim::MIN_SECONDS) {
        return Err(ClipFail::Short);
    }
    let (start, end) = clip_trim::default_selection(capture.window);
    Ok((
        Draft {
            raw_media_id: capture.raw_media_id,
            preview_url: capture.preview_url,
            window: capture.window,
            start,
            end,
        },
        fill,
        token,
    ))
}

// --- The store ------------------------------------------------------------------------------

struct Inner {
    state: State,
    begin: Option<tokio::task::AbortHandle>,
}

/// The app's clip session: the state, one lock, and the outside world.
pub struct ClipSessions {
    inner: Mutex<Inner>,
    backend: Arc<dyn ClipBackend>,
    sink: Arc<dyn ClipSink>,
    spawn: Spawner,
    /// How long the render task waits between reads (tests shorten it).
    render_pace: RenderPace,
}

/// The render wait's timing.
#[derive(Debug, Clone, Copy)]
pub struct RenderPace {
    pub fast: Duration,
    pub slow: Duration,
    pub slow_after: Duration,
    pub give_up_after: Duration,
    pub read_timeout: Duration,
    pub play_timeout: Duration,
}

impl Default for RenderPace {
    fn default() -> Self {
        RenderPace {
            fast: Duration::from_millis(1500),
            slow: Duration::from_secs(5),
            slow_after: Duration::from_secs(45),
            give_up_after: Duration::from_secs(300),
            read_timeout: Duration::from_secs(3),
            play_timeout: Duration::from_secs(8),
        }
    }
}

/// Feeds its event when dropped, unless disarmed: a task that panics or is dropped still ends
/// its step (a capture "fails", a finish is "unknown", a render "gives up").
struct TaskGuard {
    store: Arc<ClipSessions>,
    ev: Option<Ev>,
}

impl TaskGuard {
    fn disarm(mut self) {
        self.ev = None;
    }
}

impl Drop for TaskGuard {
    fn drop(&mut self) {
        if let Some(ev) = self.ev.take() {
            self.store.feed(ev);
        }
    }
}

impl ClipSessions {
    pub fn new(backend: Arc<dyn ClipBackend>, sink: Arc<dyn ClipSink>, spawn: Spawner) -> Arc<Self> {
        Self::with_pace(backend, sink, spawn, RenderPace::default())
    }

    pub fn with_pace(
        backend: Arc<dyn ClipBackend>,
        sink: Arc<dyn ClipSink>,
        spawn: Spawner,
        render_pace: RenderPace,
    ) -> Arc<Self> {
        Arc::new(ClipSessions {
            inner: Mutex::new(Inner { state: State::default(), begin: None }),
            backend,
            sink,
            spawn,
            render_pace,
        })
    }

    pub fn backend(&self) -> &dyn ClipBackend {
        self.backend.as_ref()
    }

    /// The newest state, for a shell that mounts or comes back.
    pub fn snapshot(&self) -> ClipState {
        self.inner.lock().unwrap_or_else(|e| e.into_inner()).state.envelope()
    }

    fn is_current(&self, id: u64) -> bool {
        let inner = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        inner.state.session.as_ref().is_some_and(|s| s.id == id)
    }

    /// Runs one event: the transition, the tasks it starts or stops, the publish, all under the
    /// lock (nothing in here awaits). Filing a clip happens after the lock is let go, then its
    /// thumbnail wait starts.
    pub fn feed(self: &Arc<Self>, ev: Ev) -> (Answer, ClipState) {
        let mut records = Vec::new();
        let mut renders = Vec::new();
        let (answer, envelope) = {
            let mut inner = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            let mut next = inner.state.clone();
            let (answer, effects, changed) = apply(&mut next, ev);
            if changed {
                next.rev += 1;
            }
            inner.state = next;
            for effect in effects {
                match effect {
                    Effect::AbortBegin => {
                        if let Some(h) = inner.begin.take() {
                            h.abort();
                        }
                    }
                    Effect::SpawnBegin { id, target } => {
                        if let Some(h) = inner.begin.take() {
                            h.abort();
                        }
                        let store = Arc::clone(self);
                        inner.begin = Some((self.spawn)(Box::pin(async move { store.run_begin(id, target).await })));
                    }
                    Effect::SpawnFinish { id, token, raw_media_id, start, length, title, filing } => {
                        let store = Arc::clone(self);
                        (self.spawn)(Box::pin(async move {
                            store.run_finish(id, token, raw_media_id, start, length, title, filing).await
                        }));
                    }
                    Effect::Record { owner, clip } => records.push((owner, clip)),
                    Effect::SpawnRender { id, token, slug, owner } => renders.push((id, token, slug, owner)),
                }
            }
            let envelope = inner.state.envelope();
            if changed {
                self.sink.publish(&envelope);
            }
            (answer, envelope)
        };
        for (owner, clip) in records {
            self.backend.record(owner.as_deref(), clip);
        }
        for (id, token, slug, owner) in renders {
            let store = Arc::clone(self);
            (self.spawn)(Box::pin(async move { store.run_render(id, token, slug, owner).await }));
        }
        (answer, envelope)
    }

    async fn run_begin(self: Arc<Self>, id: u64, target: Target) {
        let guard = TaskGuard { store: Arc::clone(&self), ev: Some(Ev::CaptureFailed { id, fail: ClipFail::Other }) };
        let result = begin_flow(self.backend.as_ref(), &target).await;
        guard.disarm();
        match result {
            Ok((draft, fill, token)) => self.feed(Ev::Captured { id, draft, fill, token }),
            Err(fail) => self.feed(Ev::CaptureFailed { id, fail }),
        };
    }

    async fn run_finish(
        self: Arc<Self>,
        id: u64,
        token: String,
        raw_media_id: String,
        start: f64,
        length: f64,
        title: String,
        filing: Filing,
    ) {
        let guard = TaskGuard {
            store: Arc::clone(&self),
            ev: Some(Ev::FinishFailed { id, fail: ClipFail::UnknownDropped }),
        };
        let result = self.backend.finish(&token, &raw_media_id, start, length, &title).await;
        guard.disarm();
        match result {
            Ok(slug) => {
                let at_ms = self.backend.now_ms();
                self.feed(Ev::Made { id, slug, filing, at_ms, token })
            }
            Err(fail) => self.feed(Ev::FinishFailed { id, fail }),
        };
    }

    async fn run_render(self: Arc<Self>, id: u64, token: String, slug: String, owner: Option<String>) {
        let guard = TaskGuard {
            store: Arc::clone(&self),
            ev: Some(Ev::Render { id, state: "gaveUp", play_url: None }),
        };
        let pace = self.render_pace;
        let started = tokio::time::Instant::now();
        let mut thumbnail_done = false;
        let mut said_slow = false;
        loop {
            let elapsed = started.elapsed();
            if elapsed >= pace.give_up_after {
                self.feed(Ev::Render { id, state: "gaveUp", play_url: None });
                break;
            }
            // A closed editor only needs the thumbnail: once it is in "Your clips" the wait ends.
            if !self.is_current(id) && thumbnail_done {
                break;
            }
            if !said_slow && elapsed >= pace.slow_after {
                said_slow = true;
                self.feed(Ev::Render { id, state: "slow", play_url: None });
            }
            if let Ok(Ok(status)) = tokio::time::timeout(pace.read_timeout, self.backend.render(&token, &slug)).await {
                if status.ready {
                    if !thumbnail_done {
                        thumbnail_done = true;
                        if let Some(thumb) = status.thumbnail.as_deref() {
                            self.backend.set_thumbnail(owner.as_deref(), &slug, thumb);
                        }
                    }
                    if !self.is_current(id) {
                        break;
                    }
                    if let Ok(Ok(url)) = tokio::time::timeout(pace.play_timeout, self.backend.play_url(&slug)).await {
                        self.feed(Ev::Render { id, state: "ready", play_url: Some(url) });
                        break;
                    }
                }
            }
            let wait = if started.elapsed() < pace.slow_after { pace.fast } else { pace.slow };
            tokio::time::sleep(wait).await;
        }
        guard.disarm();
    }
}

// --- The app's sink ------------------------------------------------------------------------

/// Publishes to every window (only the main window and the phone shell listen).
pub struct AppSink(pub crate::rt::AppHandle);

impl ClipSink for AppSink {
    fn publish(&self, state: &ClipState) {
        use tauri::Emitter;
        if let Err(e) = self.0.emit(CLIP_SESSION_CHANGED, state) {
            log::warn!("[Clip] could not publish the clip session: {e}");
        }
    }
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod i18n_tests {
    use super::*;
    use sn_i18n::{LocaleId, Translator};

    #[test]
    fn every_clip_fail_key_resolves_in_all_locales() {
        let variants = [
            ClipFail::Reauth,
            ClipFail::Offline,
            ClipFail::Throttled,
            ClipFail::Network,
            ClipFail::Unsent,
            ClipFail::UnknownTimeout,
            ClipFail::UnknownDropped,
            ClipFail::EarlyLive,
            ClipFail::EarlyVod,
            ClipFail::NoStart,
            ClipFail::Short,
            ClipFail::RawMediaGone,
            ClipFail::NotTwitch,
            ClipFail::NoStream,
            ClipFail::Loading,
            ClipFail::OtherAccount,
            ClipFail::Other,
        ];
        for &locale in LocaleId::ALL {
            let tr = Translator::new(locale);
            for variant in &variants {
                assert!(
                    tr.try_t(variant.words_key()).is_some(),
                    "{} missing in {}",
                    variant.words_key(),
                    locale.code()
                );
            }
        }
    }
}
