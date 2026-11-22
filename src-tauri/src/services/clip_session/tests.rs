use super::*;
use std::sync::atomic::{AtomicUsize, Ordering};

const GOLDEN: &str = include_str!("../../../../src/utils/clipSession.golden.json");

fn live_target(title: &str) -> Target {
    check_target(Some("123"), "Streamer", Some("Streamer"), Some(title), None, None).unwrap()
}

fn vod_target(offset: f64) -> Target {
    check_target(Some("123"), "streamer", Some("Streamer"), None, Some("999"), Some(offset)).unwrap()
}

fn draft() -> Draft {
    Draft {
        raw_media_id: "raw1".into(),
        preview_url: "https://example.invalid/raw.mp4".into(),
        window: 90.0,
        start: 60.0,
        end: 90.0,
    }
}

fn filing() -> Filing {
    Filing {
        owner: Some("me".into()),
        title: "Big play".into(),
        channel_id: "123".into(),
        login: "streamer".into(),
        name: "Streamer".into(),
        length: 30.0,
        live: true,
    }
}

/// Create, pressed by the account that opened the editor ("me"), with the credential signed in now.
fn fin(id: u64, start: f64, length: f64, title: &str) -> Ev {
    Ev::Finish {
        id,
        start: Some(start),
        length: Some(length),
        title: title.into(),
        token: Some("tok".into()),
        owner: Some("me".into()),
    }
}

/// Runs events through `apply` the way `feed` does (a change bumps the revision).
fn run(state: &mut State, ev: Ev) -> (Answer, Vec<Effect>, bool) {
    let out = apply(state, ev);
    if out.2 {
        state.rev += 1;
    }
    out
}

fn editing(state: &mut State) -> u64 {
    run(state, Ev::Open { target: live_target("Big play"), owner: Some("me".into()) });
    let id = state.envelope().view.unwrap().id;
    run(state, Ev::Captured { id, draft: draft(), fill: Fill::default(), token: "tok".into() });
    id
}

#[test]
fn a_target_is_checked_and_words_say_why_not() {
    assert_eq!(check_target(None, "  ", None, None, None, None), Err(ClipFail::NoStream));
    assert_eq!(check_target(Some("1"), "kick:foo", None, None, None, None), Err(ClipFail::NotTwitch));
    assert_eq!(check_target(Some("abc"), "foo", None, None, None, None), Err(ClipFail::NotTwitch));
    assert_eq!(check_target(None, "foo", None, None, Some("v1"), Some(40.0)), Err(ClipFail::NotTwitch));
    assert_eq!(check_target(None, "foo", None, None, Some("12"), None), Err(ClipFail::Loading));
    assert_eq!(check_target(None, "foo", None, None, Some("12"), Some(f64::NAN)), Err(ClipFail::Loading));
    let t = check_target(None, "Foo_Bar", None, None, Some(""), Some(f64::NAN)).unwrap();
    assert!(t.live(), "an empty video id is a live clip");
    assert_eq!((t.login.as_str(), t.name.as_str()), ("foo_bar", "foo_bar"));
}

#[test]
fn every_failure_reads_as_one_sentence() {
    let all = [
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
        ClipFail::Other,
    ];
    for f in all {
        let w = f.words();
        assert!(w.ends_with('.'), "{f:?}: {w}");
        assert!(!w.contains('\u{2014}') && !w.contains("__typename") && !w.contains("HTTP"), "{f:?}: {w}");
    }
    assert!(!ClipFail::EarlyVod.retry() && ClipFail::EarlyLive.retry());
    assert!(!ClipFail::Words { text: "This channel has clips turned off.".into(), retry: false }.retry());
}

#[test]
fn the_offset_is_the_uptime_by_the_server_clock() {
    let now = chrono::DateTime::parse_from_rfc3339("2026-10-18T10:01:00Z").unwrap().timestamp_millis();
    assert_eq!(start_offset("2026-10-18T10:00:00Z", now), Ok(60.0));
    assert_eq!(start_offset("", now), Err(ClipFail::NoStart));
    assert_eq!(start_offset("2026-10-18T10:05:00Z", now), Ok(0.0));
}

#[test]
fn the_same_clip_keeps_the_editor_and_another_replaces_it() {
    let mut s = State::default();
    let id = editing(&mut s);
    // The same live stream: kept, nothing changes.
    let (_, effects, changed) = run(&mut s, Ev::Open { target: live_target(""), owner: None });
    assert!(effects.is_empty() && !changed);
    // `/clip some words` on the same stream: the words become the title, the box reseeds.
    let seq = s.envelope().view.unwrap().title_seq;
    run(&mut s, Ev::Open { target: live_target("some  words"), owner: None });
    let v = s.envelope().view.unwrap();
    assert_eq!((v.id, v.title.as_str(), v.title_seq), (id, "some words", seq + 1));
    // A video of the same channel is another clip: replaced, a capture starts.
    let (_, effects, _) = run(&mut s, Ev::Open { target: vod_target(100.0), owner: None });
    assert!(matches!(effects.as_slice(), [Effect::SpawnBegin { .. }]));
    assert_ne!(s.envelope().view.unwrap().id, id);
}

#[test]
fn replacing_a_capture_still_running_stops_it_and_drops_its_answer() {
    let mut s = State::default();
    run(&mut s, Ev::Open { target: live_target("a"), owner: None });
    let first = s.envelope().view.unwrap().id;
    let (_, effects, _) = run(&mut s, Ev::Open { target: vod_target(100.0), owner: None });
    assert_eq!(effects.first(), Some(&Effect::AbortBegin));
    // The old capture answers late: ignored, nothing published.
    let (_, _, changed) = run(&mut s, Ev::Captured { id: first, draft: draft(), fill: Fill::default(), token: "t".into() });
    assert!(!changed);
    assert_eq!(s.envelope().view.unwrap().phase, "preparing");
}

#[test]
fn a_draft_applies_only_while_editing_and_in_order() {
    let mut s = State::default();
    let id = editing(&mut s);
    run(&mut s, Ev::Draft { id, seq: 2, selection: Some((40.0, 70.0)), title: None });
    // An older draft arrives after a newer one: dropped.
    let (_, _, changed) = run(&mut s, Ev::Draft { id, seq: 1, selection: Some((0.0, 30.0)), title: None });
    assert!(!changed);
    let v = s.envelope().view.unwrap();
    assert_eq!((v.start, v.end), (Some(40.0), Some(70.0)));
    // A title draft keeps the spaces typed so far and does not reseed the box.
    run(&mut s, Ev::Draft { id, seq: 3, selection: None, title: Some("Big ".into()) });
    let v = s.envelope().view.unwrap();
    assert_eq!((v.title.as_str(), v.title_seq), ("Big ", 1));
    // Once making, a late draft changes nothing.
    run(&mut s, fin(id, 40.0, 30.0, "Big play"));
    let (_, _, changed) = run(&mut s, Ev::Draft { id, seq: 4, selection: Some((0.0, 30.0)), title: Some("x".into()) });
    assert!(!changed);
}

#[test]
fn create_settles_the_selection_and_title_and_says_what_is_missing() {
    let mut s = State::default();
    let id = editing(&mut s);
    let (answer, effects, _) = run(&mut s, fin(id, 70.0, 30.0, "  "));
    assert_eq!(answer, Answer::Done);
    assert!(effects.is_empty());
    assert_eq!(s.envelope().view.unwrap().error.as_deref(), Some(NO_TITLE_WORDS));
    // Past the window's end: settled back inside it.
    let (_, effects, _) = run(&mut s, fin(id, 70.0, 30.0, " Big  play "));
    match effects.as_slice() {
        [Effect::SpawnFinish { start, length, title, token, .. }] => {
            assert_eq!((*start, *length, title.as_str(), token.as_str()), (60.0, 30.0, "Big play", "tok"));
        }
        other => panic!("{other:?}"),
    }
    let v = s.envelope().view.unwrap();
    assert_eq!((v.phase, v.start, v.end, s.envelope().finishing), ("making", Some(60.0), Some(90.0), 1));
    // A second tap while making: nothing new starts.
    let (answer, effects, changed) = run(&mut s, fin(id, 60.0, 30.0, "x"));
    assert_eq!(answer, Answer::Done);
    assert!(effects.is_empty() && !changed);
    // An intent for a closed editor is stale.
    assert_eq!(run(&mut s, fin(id + 5, 1.0, 5.0, "x")).0, Answer::Stale);
}

#[test]
fn create_never_makes_a_clip_on_an_account_that_did_not_open_the_editor() {
    let mut s = State::default();
    let id = editing(&mut s);
    let other = Ev::Finish {
        id,
        start: Some(60.0),
        length: Some(30.0),
        title: "Big play".into(),
        token: Some("someone-else".into()),
        owner: Some("someone".into()),
    };
    let (_, effects, _) = run(&mut s, other);
    assert!(effects.is_empty());
    let v = s.envelope().view.unwrap();
    assert_eq!((v.phase, v.restartable), ("failed", false));
    assert_eq!(v.error, Some(ClipFail::OtherAccount.words()));
    // The same account a fresh credential: Create uses the one signed in now.
    let mut s = State::default();
    let id = editing(&mut s);
    let fresh = Ev::Finish {
        id,
        start: Some(60.0),
        length: Some(30.0),
        title: "Big play".into(),
        token: Some("renewed".into()),
        owner: Some("me".into()),
    };
    match run(&mut s, fresh).1.as_slice() {
        [Effect::SpawnFinish { token, .. }] => assert_eq!(token, "renewed"),
        other => panic!("{other:?}"),
    }
}

#[test]
fn closing_while_making_lets_the_finish_run_on_and_file_the_clip() {
    let mut s = State::default();
    let id = editing(&mut s);
    run(&mut s, fin(id, 60.0, 30.0, "Big play"));
    run(&mut s, Ev::Close { id });
    assert!(s.envelope().view.is_none());
    assert_eq!(s.envelope().finishing, 1);
    let (_, effects, _) = run(&mut s, Ev::Made { id, slug: "S".into(), filing: filing(), at_ms: 7, token: "tok".into() });
    assert!(s.envelope().view.is_none(), "a closed editor never comes back by itself");
    assert_eq!(s.envelope().finishing, 0);
    match effects.as_slice() {
        [Effect::Record { owner, clip }, Effect::SpawnRender { slug, token, .. }] => {
            assert_eq!((owner.as_deref(), clip.slug.as_str(), slug.as_str(), token.as_str()), (Some("me"), "S", "S", "tok"));
        }
        other => panic!("{other:?}"),
    }
}

#[test]
fn a_create_that_may_have_worked_is_never_sent_again() {
    let mut s = State::default();
    let id = editing(&mut s);
    run(&mut s, fin(id, 60.0, 30.0, "Big play"));
    run(&mut s, Ev::FinishFailed { id, fail: ClipFail::UnknownTimeout });
    let v = s.envelope().view.unwrap();
    assert_eq!((v.phase, v.restartable), ("failed", true));
    assert_eq!(run(&mut s, fin(id, 60.0, 30.0, "x")).0, Answer::Stale);
    // A refusal (copyrighted music) goes back to editing: move to a moment without music.
    let mut s = State::default();
    let id = editing(&mut s);
    run(&mut s, fin(id, 60.0, 30.0, "Big play"));
    let music = ClipFail::Words { text: "Twitch won't make this clip because it has copyrighted music in it. Try a moment without music.".into(), retry: false };
    run(&mut s, Ev::FinishFailed { id, fail: music });
    let v = s.envelope().view.unwrap();
    assert_eq!((v.phase, v.start, v.title.as_str()), ("editing", Some(60.0), "Big play"));
}

#[test]
fn the_capture_fills_an_unresolved_room_but_never_a_chosen_title() {
    let mut s = State::default();
    let target = check_target(None, "someone", None, None, None, None).unwrap();
    run(&mut s, Ev::Open { target, owner: None });
    let id = s.envelope().view.unwrap().id;
    let fill = Fill { channel_id: "77".into(), name: "SomeOne".into(), title: "Live title".into() };
    run(&mut s, Ev::Captured { id, draft: draft(), fill: fill.clone(), token: "t".into() });
    let v = s.envelope().view.unwrap();
    assert_eq!((v.channel_id.as_str(), v.channel_name.as_str(), v.title.as_str(), v.title_seq), ("77", "SomeOne", "Live title", 2));
    let mut s = State::default();
    run(&mut s, Ev::Open { target: live_target("Mine"), owner: None });
    let id = s.envelope().view.unwrap().id;
    run(&mut s, Ev::Captured { id, draft: draft(), fill, token: "t".into() });
    assert_eq!(s.envelope().view.unwrap().title, "Mine");
}

#[test]
fn the_envelope_matches_the_golden_every_shell_decodes() {
    let golden: serde_json::Value = serde_json::from_str(GOLDEN).unwrap();
    let want = golden["entries"].as_array().unwrap();
    let mut got = Vec::new();
    let mut s = State::default();
    run(&mut s, Ev::Open { target: live_target("Big play"), owner: Some("me".into()) });
    got.push(s.envelope());
    run(&mut s, Ev::Captured { id: 1, draft: draft(), fill: Fill::default(), token: "tok".into() });
    got.push(s.envelope());
    run(&mut s, fin(1, 50.0, 30.0, "Big play"));
    got.push(s.envelope());
    run(&mut s, Ev::Made { id: 1, slug: "SlugA".into(), filing: filing(), at_ms: 1, token: "tok".into() });
    run(&mut s, Ev::Render { id: 1, state: "ready", play_url: Some("https://example.invalid/clip.mp4".into()) });
    got.push(s.envelope());
    let mut f = State::default();
    run(&mut f, Ev::Open { target: vod_target(10.0), owner: None });
    run(&mut f, Ev::CaptureFailed { id: 1, fail: ClipFail::EarlyVod });
    got.push(f.envelope());
    run(&mut s, Ev::Close { id: 1 });
    got.push(s.envelope());
    assert_eq!(got.len(), want.len());
    for (g, w) in got.iter().zip(want) {
        assert_eq!(&serde_json::to_value(g).unwrap(), w);
    }
}

// --- The flows, through a fake Twitch ------------------------------------------------------

#[derive(Default)]
struct FakeTwitch {
    started_at: String,
    window: f64,
    finish: Mutex<Vec<Result<String, ClipFail>>>,
    renders: AtomicUsize,
    ready_after: usize,
    recorded: Mutex<Vec<(Option<String>, String)>>,
    thumbs: Mutex<Vec<String>>,
}

#[async_trait::async_trait]
impl ClipBackend for FakeTwitch {
    async fn token(&self) -> Result<String, ClipFail> {
        Ok("tok".into())
    }
    async fn live(&self, _id: Option<&str>, login: &str) -> Result<LiveSource, ClipFail> {
        Ok(LiveSource {
            broadcast_id: format!("b-{login}"),
            started_at: self.started_at.clone(),
            title: "Live title".into(),
            user_id: "77".into(),
            user_name: "Streamer".into(),
            server_now_ms: Some(chrono::DateTime::parse_from_rfc3339("2026-10-18T10:10:00Z").unwrap().timestamp_millis()),
        })
    }
    async fn capture(&self, _t: &str, _v: Option<&str>, b: Option<&str>, offset: f64) -> Result<Capture, ClipFail> {
        Ok(Capture { raw_media_id: format!("raw-{}-{offset}", b.unwrap_or("vod")), preview_url: "p".into(), window: self.window })
    }
    async fn finish(&self, _t: &str, _r: &str, _s: f64, _l: f64, _title: &str) -> Result<String, ClipFail> {
        self.finish.lock().unwrap().remove(0)
    }
    async fn render(&self, _t: &str, _slug: &str) -> Result<RenderStatus, ClipFail> {
        let n = self.renders.fetch_add(1, Ordering::SeqCst) + 1;
        Ok(RenderStatus { ready: n >= self.ready_after, thumbnail: Some("thumb".into()) })
    }
    async fn play_url(&self, _slug: &str) -> Result<String, ClipFail> {
        Ok("play".into())
    }
    fn owner(&self) -> Option<String> {
        Some("me".into())
    }
    fn now_ms(&self) -> i64 {
        5
    }
    fn record(&self, owner: Option<&str>, clip: MyClip) {
        self.recorded.lock().unwrap().push((owner.map(str::to_string), clip.slug));
    }
    fn set_thumbnail(&self, _owner: Option<&str>, _slug: &str, url: &str) {
        self.thumbs.lock().unwrap().push(url.to_string());
    }
}

#[derive(Default)]
struct Recorder(Mutex<Vec<ClipState>>);

impl ClipSink for Recorder {
    fn publish(&self, state: &ClipState) {
        self.0.lock().unwrap().push(state.clone());
    }
}

fn store(twitch: Arc<FakeTwitch>, sink: Arc<Recorder>) -> Arc<ClipSessions> {
    let spawn: Spawner = Arc::new(|f| tokio::spawn(f).abort_handle());
    let pace = RenderPace {
        fast: Duration::from_millis(10),
        slow: Duration::from_millis(20),
        slow_after: Duration::from_millis(100),
        give_up_after: Duration::from_millis(400),
        read_timeout: Duration::from_millis(50),
        play_timeout: Duration::from_millis(50),
    };
    ClipSessions::with_pace(twitch, sink, spawn, pace)
}

async fn settle_tasks() {
    for _ in 0..50 {
        tokio::task::yield_now().await;
        tokio::time::sleep(Duration::from_millis(5)).await;
    }
}

#[tokio::test(start_paused = true)]
async fn a_live_clip_goes_from_capture_to_a_rendered_clip() {
    let twitch = Arc::new(FakeTwitch {
        started_at: "2026-10-18T10:00:00Z".into(),
        window: 90.0,
        finish: Mutex::new(vec![Ok("Slug1".into())]),
        ready_after: 3,
        ..Default::default()
    });
    let sink = Arc::new(Recorder::default());
    let s = store(Arc::clone(&twitch), Arc::clone(&sink));
    let (_, opened) = s.feed(Ev::Open { target: live_target(""), owner: Some("me".into()) });
    let id = opened.view.unwrap().id;
    settle_tasks().await;
    let v = s.snapshot().view.unwrap();
    // 10 minutes of uptime by the server's clock; the default selection; the live title filled.
    assert_eq!((v.phase, v.start, v.end, v.title.as_str()), ("editing", Some(60.0), Some(90.0), "Live title"));
    s.feed(fin(id, v.start.unwrap(), 30.0, &v.title));
    settle_tasks().await;
    let v = s.snapshot().view.unwrap();
    let made = v.made.unwrap();
    assert_eq!((v.phase, made.render_state, made.play_url.as_deref()), ("made", "ready", Some("play")));
    assert_eq!(twitch.recorded.lock().unwrap().as_slice(), &[(Some("me".to_string()), "Slug1".to_string())]);
    assert_eq!(twitch.thumbs.lock().unwrap().as_slice(), &["thumb".to_string()]);
    // Every publish has a higher revision than the last.
    let revs: Vec<u64> = sink.0.lock().unwrap().iter().map(|e| e.rev).collect();
    assert!(revs.windows(2).all(|w| w[1] > w[0]), "{revs:?}");
}

#[tokio::test(start_paused = true)]
async fn an_early_video_and_too_little_footage_say_so() {
    let twitch = Arc::new(FakeTwitch { window: 3.0, ..Default::default() });
    let s = store(Arc::clone(&twitch), Arc::new(Recorder::default()));
    s.feed(Ev::Open { target: vod_target(12.0), owner: None });
    settle_tasks().await;
    assert_eq!(s.snapshot().view.unwrap().error, Some(ClipFail::EarlyVod.words()));
    s.feed(Ev::Open { target: vod_target(120.0), owner: None });
    settle_tasks().await;
    assert_eq!(s.snapshot().view.unwrap().error, Some(ClipFail::Short.words()));
}

#[tokio::test(start_paused = true)]
async fn a_render_that_never_finishes_gives_up_instead_of_waiting_forever() {
    let twitch = Arc::new(FakeTwitch {
        started_at: "2026-10-18T10:00:00Z".into(),
        window: 90.0,
        finish: Mutex::new(vec![Ok("Slug2".into())]),
        ready_after: usize::MAX,
        ..Default::default()
    });
    let s = store(Arc::clone(&twitch), Arc::new(Recorder::default()));
    let (_, opened) = s.feed(Ev::Open { target: live_target("x"), owner: Some("me".into()) });
    let id = opened.view.unwrap().id;
    settle_tasks().await;
    s.feed(fin(id, 60.0, 30.0, "x"));
    for _ in 0..4 {
        settle_tasks().await;
    }
    assert_eq!(s.snapshot().view.unwrap().made.unwrap().render_state, "gaveUp");
}
