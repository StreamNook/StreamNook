//! Live playback on a link that changes under it ("Auto" on every platform).
//!
//! The relay resolves one rendition and serves it for the whole session. On a
//! home connection that is right: the source rendition (8 to 9 Mbit/s at
//! 1080p60) arrives many times faster than real time. On a cellular, weak
//! Wi-Fi or busy home link it often cannot arrive in real time at all, and
//! nothing ever stepped down, so the player sat on a frozen frame for as long
//! as the link stayed bad. This module is the one place that decides, for each
//! live stream (the solo player and every MultiNook tile, on every platform):
//!
//! - **which rung of the ladder to play**, from measured throughput (each whole
//!   segment the player or the origin downloads is a sample) and from stalls
//!   the player reports and tails the origin loses. Down quickly, up slowly,
//!   and each up that fails doubles the wait before the next one;
//! - **how much extra distance from the live edge** to keep: one second per
//!   stall, given back half a second at a time while playback stays clean, so a
//!   good link returns to the tight edge and a bad one stops stalling. Only
//!   the old phone rules (tests) hand it out; every app's player learns its
//!   own cushion per channel.
//!
//! Two rule sets (`Rules`). Every app runs the desktop's; the governor the
//! phones first shipped stays for its unit tests. The desktop's is held to
//! "never hitch": it judges only warm samples (never the
//! first transfer of a session or one taken while a switch settles), steps
//! down only on the median of at least four of them against the rate the
//! rung's content measurably runs at, measures twice and keeps the faster
//! segment before blaming the link for a stall, never steps down for a lost
//! tail, and moves only where the switch is seamless (spliced into the
//! playlist the player reads). Where it would reload the player, desktop Auto
//! holds the rung it started on. The phones may reload (`reload_ok`): a phone
//! on the move loses signal mid-stream, and a second's reload onto a rung the
//! link carries beats a stream frozen until the signal comes back. So on the
//! phones' low-latency path a stall, or two tails the origin lost, has the
//! link measured, and a link that cannot carry the rung steps down at once.
//!
//! Only "Auto" sessions change rendition (`auto` on every platform, and the
//! phones' "best", which is what they shipped as Auto); a quality the viewer
//! picked by name, and the desktop's "best", stay put. A start picks its rung
//! from two timed downloads before the first frame, so a weak link starts on a
//! rung it can carry. A MultiNook tile never moves its own rung: the grid
//! shares one link.
//!
//! The decisions are pure (`Governor`, time passed in) and unit-tested; the
//! runtime half below applies them through the stream's `Route`: a seamless
//! switch of the upstream media playlist on the whole-segment path, or on the
//! phones a relay restart otherwise, announced to the player as
//! `playback-adapt`.

use log::info;
use once_cell::sync::Lazy;
use serde::Serialize;
use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// One rung of the ladder: a video rendition.
#[derive(Debug, Clone, PartialEq)]
pub struct Rung {
    pub name: String,
    pub bandwidth: u64,
    pub url: String,
    /// The video codec family (`avc1`, `hvc1`, `av01`). A switch inside one
    /// family can be spliced into the running playlist; across families the
    /// player needs a fresh decoder, so the relay restarts instead.
    pub family: String,
}

/// EWMA half-lives in samples. hls.js uses 3 and 9 for live; the estimate is
/// the lower of the two, so a sudden drop counts at once and a sudden rise
/// counts only once it holds.
const FAST_HALF_LIFE: f64 = 3.0;
const SLOW_HALF_LIFE: f64 = 9.0;
/// A sample smaller than this is mostly time to first byte (a 160p segment, a
/// part) and says little about the link's rate.
const MIN_SAMPLE_BYTES: u64 = 64 * 1024;
/// A rung is sustainable when the link carries it this much faster than real
/// time. Below it every segment eats into the buffer.
const SUSTAIN_FACTOR: f64 = 1.2;
/// A step down picks the best rung whose bitrate fits in this share of the
/// estimate, leaving room for the link to wobble.
const PICK_FACTOR: f64 = 0.7;
/// A step up needs the estimate to carry the next rung at this share.
const UP_FACTOR: f64 = 0.7;
/// Samples on the current rung before its throughput is trusted for a step up.
const UP_MIN_SAMPLES: u32 = 4;
/// Clean playback before the first step up is tried.
const UP_HOLD_BASE: f64 = 30.0;
/// The longest the step-up wait grows to after repeated failed ups.
const UP_HOLD_MAX: f64 = 480.0;
/// A step down this soon after a step up marks the up as failed.
const UP_FAIL_WINDOW: f64 = 60.0;
/// After any switch, stalls and samples are ignored this long: the switch
/// itself can cost a short rebuffer, and that must not cascade.
const SETTLE: f64 = 8.0;
/// A single stall this long steps down on its own.
const LONG_STALL: f64 = 3.0;
/// Two stalls (or lost tails) within this window step down.
const STALL_WINDOW: f64 = 60.0;
/// With throughput this far above the rung's bitrate, a stall is jitter, not
/// a rate problem: the cushion grows and the rung stays.
const JITTER_HEADROOM: f64 = 2.0;
/// Cushion added per stall and per lost tail, and its ceiling.
const CUSHION_PER_STALL: f64 = 1.0;
const CUSHION_PER_TAIL: f64 = 0.5;
const CUSHION_MAX: f64 = 4.0;
/// Clean playback that gives back one decay step of cushion.
const CUSHION_DECAY_AFTER: f64 = 45.0;
const CUSHION_DECAY_STEP: f64 = 0.5;
/// How long a link that could not hold a rung is remembered across sessions.
const REMEMBER_FOR: Duration = Duration::from_secs(600);
/// Throughput older than this no longer describes the link: trouble is
/// measured afresh instead of judged by it.
const FRESH_FOR: f64 = 30.0;
/// At most one measurement of the playing rung in this long.
const MEASURE_EVERY: f64 = 15.0;
/// Desktop rules: the warm samples the median needs before it may move the
/// rung, and how many recent ones it keeps.
const WARM_MIN: usize = 4;
const WARM_KEEP: usize = 8;
/// Desktop: the start pick moves off the rung only when even the faster of
/// its first downloads ran below this share of what the rung's content
/// measurably needs. A link that carries the rung, or nearly does, keeps it.
const START_FACTOR: f64 = 0.8;
/// Downloads the start pick needs, each timed from its first byte.
const START_SAMPLES: usize = 2;
/// How long the start pick reads each segment it downloads itself.
const START_READ: Duration = Duration::from_millis(1500);
/// How long a phone's trouble measure reads each segment. A link too weak for
/// the rung would take far longer than this to deliver a whole one, so the
/// read stops here and its rate is what arrived so far.
const MEASURE_READ: Duration = Duration::from_secs(3);
/// A capped read this long says what the link carries even when little
/// arrived (a dying link brings only a few kilobytes).
const CAPPED_READ_MIN_SECS: f64 = 1.0;
/// Phones: the start pick's own downloads end by this long after they begin,
/// with whatever finished. On a dead link they could otherwise take half a
/// minute before the player is even handed a URL.
const PHONE_START_BUDGET: Duration = Duration::from_secs(4);
/// Phones: a first-frame watch's measure ends by this long.
const WATCH_MEASURE_BUDGET: Duration = Duration::from_secs(4);
/// Phones: how long a load may show no first frame before the link is measured.
const START_WAIT: f64 = 6.0;
/// What a first-frame watch's measure is for.
pub const WATCH_WHY: &str = "no first frame";
/// A first-frame watch's step when its reads brought nothing at all: the rung
/// moves, but nothing is learned for the next start (`Governor::start_moved`).
pub const WATCH_BLIND: &str = "no first frame, nothing arrived";
/// Phones on cellular start no higher than this (720p60 on Twitch's ladder is
/// about 3.2 to 3.4 Mbit/s, 1080p60 about 7.6), unless the link held more on
/// cellular in the last ten minutes.
pub const CELLULAR_START_BW: u64 = 3_600_000;
/// How long a rung must play cleanly before it counts as held: the next start
/// on this network may begin there, and a climb that held lifts the ceiling.
const HOLD_PROVES: f64 = UP_FAIL_WINDOW;
/// How long one Twitch live segment plays. Twitch cuts every rendition into
/// segments of this length, so a relay's own download of one also says what
/// the rung's content really runs at.
pub const TWITCH_SEGMENT_SECS: f64 = 2.0;

/// Which decisions a session makes.
///
/// `Phone` is the governor the phones first shipped (kept for its tests):
/// stalls and lost tails step down at once, judged by an EWMA of every
/// transfer, and a relay restart is an acceptable way to switch. `Desktop` is held to a player that must never
/// hitch: it judges only warm samples, steps down only when the measured link
/// cannot carry what the rung measurably needs, and moves only where the
/// switch is seamless (spliced into the playlist the player already reads).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rules {
    Phone,
    Desktop,
}

/// What kind of network the phone is on, as the phone reports it
/// (`report_playback_health` "network"). Unknown behaves as before any
/// report: no cellular start cap. Ethernet and other wired or Wi-Fi links
/// count as Wi-Fi.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum NetKind {
    #[default]
    Unknown,
    Wifi,
    Cellular,
}

impl NetKind {
    pub fn parse(kind: &str) -> Self {
        match kind {
            "cellular" => NetKind::Cellular,
            "wifi" | "ethernet" | "other" => NetKind::Wifi,
            _ => NetKind::Unknown,
        }
    }
}

/// Something a session learned about its network that the next start on the
/// same kind of network should know.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Learned {
    /// The link could not hold a rung of this bitrate.
    Ceiling(u64),
    /// A climb held: the ceiling is now this (None: nothing the link failed).
    Lifted(Option<u64>),
    /// A rung of this bitrate played cleanly for `HOLD_PROVES`.
    Proven(u64),
}

/// One first-frame watch: a load the player began and has not shown a frame of.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Loading {
    /// When it began (or the time the watch was moved on to while the app was
    /// away), on the governor's clock.
    pub since: f64,
    /// The player's number for this load; its first frame carries the same.
    pub load_id: u64,
    /// A measure found the link carries the rung: the load is stuck for some
    /// other reason, and this watch asks nothing more of the link.
    pub judged: bool,
}

/// What the governor wants done.
#[derive(Debug, Clone, PartialEq)]
pub enum Decision {
    /// Play rung `to` (an index into the ladder, 0 = best).
    Switch { to: usize, why: &'static str },
    /// Measure the link on rung `rung` before stepping up to it (the parts
    /// path streams in real time, so its own transfers never show headroom).
    Probe { rung: usize },
    /// Time whole segments of the rung playing now before acting on `why`:
    /// with no warm throughput, a stall cannot tell a link too slow for the
    /// rung from a hiccup on a fast one.
    Measure { why: &'static str },
}

/// One timed download of a whole segment: `bytes` in `secs`, and how long
/// that segment plays when the playlist says (`content_secs`).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Measured {
    pub bytes: u64,
    pub secs: f64,
    pub content_secs: Option<f64>,
}

impl Measured {
    /// The link's rate over this download, in bits per second.
    pub fn bps(&self) -> f64 {
        self.bytes as f64 * 8.0 / self.secs.max(0.001)
    }
}

/// One warm desktop sample: the link's rate, and the rate the rung's content
/// actually runs at when the segment's length is known.
#[derive(Debug, Clone, Copy)]
struct Warm {
    bps: f64,
    content_bps: Option<f64>,
    at: f64,
}

/// The middle value (the mean of the two middle ones for an even count).
fn median(mut values: Vec<f64>) -> f64 {
    values.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let n = values.len();
    if n == 0 {
        return 0.0;
    }
    if n % 2 == 1 {
        values[n / 2]
    } else {
        (values[n / 2 - 1] + values[n / 2]) / 2.0
    }
}

/// The pure decision core. Times are seconds on any monotonic clock.
#[derive(Debug, Clone)]
pub struct Governor {
    ladder: Vec<Rung>,
    current: usize,
    /// False when the viewer picked a rendition by name: only the cushion moves.
    auto: bool,
    rules: Rules,
    /// Phone rules: the EWMA estimate of every transfer.
    fast: Option<f64>,
    slow: Option<f64>,
    /// Desktop rules: warm samples since the last switch, newest last.
    warm: Vec<Warm>,
    /// Desktop rules: the next transfer rides a connection that has not
    /// warmed up yet (the first of a session).
    cold_pending: bool,
    /// When the newest kept sample landed.
    last_sample: Option<f64>,
    last_measure: Option<f64>,
    /// Samples taken since the last switch.
    samples: u32,
    /// Stalls and lost tails, by time, inside `STALL_WINDOW`.
    troubles: Vec<f64>,
    last_switch: f64,
    last_up: Option<f64>,
    up_hold: f64,
    last_trouble: f64,
    last_probe: Option<f64>,
    cushion: f64,
    last_decay: f64,
    /// The best rung bitrate this session proved the link could not hold.
    ceiling_bw: Option<u64>,
    /// A MultiNook tile: it shares the link with the rest of the grid, so its
    /// own share never moves its rung.
    tile: bool,
    /// Whether a switch now would be seamless (spliced, no reload).
    seamless: bool,
    /// Whether a switch that reloads the player is allowed (the phones).
    reload_ok: bool,
    /// The stream is parked: no player is loading it, so a probe would be the
    /// only download it makes.
    parked: bool,
    /// Desktop: the downloads before the first frame (the start pick's
    /// evidence), until the pick is made.
    start_samples: Vec<Measured>,
    start_done: bool,
    /// Phones: the start pick's own downloads were asked (the playlist answered
    /// or timed out, and a segment was asked for), and whether one of them
    /// arrived whole. Without `start_asked` a missing sample is no evidence.
    start_asked: bool,
    start_whole: bool,
    /// Why automatic switches are held now, once logged for this episode.
    held: Option<&'static str>,
    /// The kind of network the phone is on now.
    kind: NetKind,
    /// What this session learned for the next start, not yet written down.
    lessons: Vec<(NetKind, Learned)>,
    /// Phones: since when the playing rung has played cleanly, unparked, on
    /// one kind of network; and whether that hold was already counted.
    held_since: Option<f64>,
    hold_counted: bool,
    /// Phones: the load the player began and has shown no frame of yet.
    loading: Option<Loading>,
    /// The player's newest load number.
    latest_load: u64,
    /// When the first-frame watch last asked for a measure, and when it last
    /// looked (for moving the watch on while the app was away).
    last_watch: Option<f64>,
    watch_seen: Option<f64>,
}

impl Governor {
    /// A governor on the desktop's rules.
    pub fn new(ladder: Vec<Rung>, current: usize, auto: bool, now: f64) -> Self {
        Self::with_rules(ladder, current, auto, Rules::Desktop, now)
    }

    pub fn with_rules(ladder: Vec<Rung>, current: usize, auto: bool, rules: Rules, now: f64) -> Self {
        let current = current.min(ladder.len().saturating_sub(1));
        Self {
            ladder,
            current,
            auto,
            rules,
            fast: None,
            slow: None,
            warm: Vec::new(),
            cold_pending: true,
            last_sample: None,
            last_measure: None,
            samples: 0,
            troubles: Vec::new(),
            last_switch: now,
            last_up: None,
            up_hold: UP_HOLD_BASE,
            last_trouble: now,
            last_probe: None,
            cushion: 0.0,
            last_decay: now,
            ceiling_bw: None,
            tile: false,
            seamless: true,
            reload_ok: false,
            parked: false,
            start_samples: Vec::new(),
            start_done: false,
            start_asked: false,
            start_whole: false,
            held: None,
            kind: NetKind::Unknown,
            lessons: Vec::new(),
            held_since: None,
            hold_counted: false,
            loading: None,
            latest_load: 0,
            last_watch: None,
            watch_seen: None,
        }
    }

    pub fn current(&self) -> usize {
        self.current
    }

    pub fn ladder(&self) -> &[Rung] {
        &self.ladder
    }

    pub fn rules(&self) -> Rules {
        self.rules
    }

    /// Extra seconds behind the live edge the player should keep.
    pub fn cushion(&self) -> f64 {
        self.cushion
    }

    /// The phone rules' throughput estimate in bits per second, once there
    /// is one.
    pub fn estimate(&self) -> Option<f64> {
        match (self.fast, self.slow) {
            (Some(f), Some(s)) => Some(f.min(s)),
            _ => None,
        }
    }

    /// The highest rung bitrate this session found the link cannot hold.
    pub fn ceiling(&self) -> Option<u64> {
        self.ceiling_bw
    }

    pub fn auto(&self) -> bool {
        self.auto
    }

    /// A MultiNook tile never moves its own rung (see `tile`).
    pub fn set_tile(&mut self, tile: bool) {
        self.tile = tile;
    }

    /// Whether a switch now would be seamless; the runtime asks the stream's
    /// route before every decision.
    pub fn set_seamless(&mut self, seamless: bool) {
        self.seamless = seamless;
    }

    /// Whether a switch that reloads the player may be made (the phones).
    pub fn set_reload_ok(&mut self, reload_ok: bool) {
        self.reload_ok = reload_ok;
    }

    pub fn reload_ok(&self) -> bool {
        self.reload_ok
    }

    /// The next switch reloads the player and that is allowed: any codec
    /// family will do, since the player builds a fresh decoder anyway.
    fn reloads(&self) -> bool {
        self.reload_ok && !self.seamless
    }

    /// Whether the stream is parked; the runtime asks the stream's route
    /// before every decision. A parked stream is never probed.
    pub fn set_parked(&mut self, parked: bool) {
        self.parked = parked;
        // Time paused is not time the link held the rung.
        if parked {
            self.held_since = None;
        }
    }

    /// The kind of network the phone is on; the runtime sets it before every
    /// decision. A hold that spans a change of network proves nothing.
    pub fn set_kind(&mut self, kind: NetKind) {
        if kind != self.kind {
            self.kind = kind;
            self.held_since = None;
        }
    }

    pub fn kind(&self) -> NetKind {
        self.kind
    }

    /// What this session learned for the next start since this was last asked.
    pub fn take_lessons(&mut self) -> Vec<(NetKind, Learned)> {
        std::mem::take(&mut self.lessons)
    }

    /// The load the player has shown no frame of yet, if any.
    pub fn loading(&self) -> Option<Loading> {
        self.loading
    }

    /// Whether this session watches its loads: Auto on a phone, not a tile.
    fn watches(&self) -> bool {
        self.auto && self.reload_ok && !self.tile
    }

    /// The player began load `load_id` (a start, a reload, a rebuild). True
    /// when it is now watched for its first frame.
    pub fn note_load(&mut self, load_id: u64, now: f64) -> bool {
        self.latest_load = self.latest_load.max(load_id);
        if !self.watches() || load_id < self.latest_load {
            return false;
        }
        self.loading = Some(Loading { since: now, load_id, judged: false });
        self.held_since = None;
        // The away correction counts from this load, never from an older one.
        self.watch_seen = Some(now);
        true
    }

    /// The player showed the first frame of load `load_id`. A frame of an
    /// older load (a player already replaced) changes nothing.
    pub fn note_first_frame(&mut self, load_id: u64) {
        if self.loading.is_some_and(|l| l.load_id == load_id) {
            self.loading = None;
        }
    }

    /// A stall ended: the player was playing, so nothing is loading.
    pub fn note_playing(&mut self) {
        self.loading = None;
    }

    /// A switch announced a reload: the player loads anew from now. Its own
    /// "load" follows with a new number and replaces this; until then the
    /// watch counts from the announce.
    fn reload_announced(&mut self, now: f64) {
        if self.watches() {
            self.loading = Some(Loading { since: now, load_id: self.latest_load, judged: false });
            self.last_watch = None;
            self.watch_seen = Some(now);
        }
    }

    /// The first-frame watch's look, once a tick. `away`: the app is out of
    /// sight or the stream parked, so the time since the last look is not the
    /// link's and the watch moves on with it. `lost`: seconds the process did
    /// not run (an iPhone suspended past the tick it asked for), likewise. The
    /// two describe the same gap when both apply, so away time alone counts
    /// then.
    pub fn watch_tick(&mut self, away: bool, lost: f64, now: f64) {
        if let Some(l) = self.loading.as_mut() {
            let moved = if away {
                self.watch_seen.map_or(0.0, |seen| (now - seen).max(0.0))
            } else {
                lost.max(0.0)
            };
            l.since += moved;
        }
        self.watch_seen = Some(now);
    }

    /// The first-frame watch's decision: a load with no first frame after
    /// `START_WAIT` has the link measured (`WATCH_WHY`), at most once per
    /// `START_WAIT`, and never again once a measure found the link fine.
    pub fn start_watch(&mut self, now: f64) -> Option<Decision> {
        if !self.watches() || self.parked {
            return None;
        }
        let l = self.loading?;
        if l.judged || now - l.since < START_WAIT || self.last_watch.is_some_and(|t| now - t < START_WAIT) {
            return None;
        }
        if self.current + 1 >= self.ladder.len() {
            // The floor: nothing lower to start on. The platforms' own give-up
            // acts from here.
            self.loading = None;
            return None;
        }
        self.last_watch = Some(now);
        Some(Decision::Measure { why: WATCH_WHY })
    }

    /// What a first-frame watch's measure found, for load `load_id`. Nothing
    /// when that load has shown its frame meanwhile or another began. A link
    /// that carries the rung ends the watch for this load; a slow one starts on
    /// the rung that fits; a link that delivered nothing at all in the reads
    /// steps one rung. Reads that could not be asked (no playlist URL, an
    /// error answer) are no evidence.
    pub fn note_watch_measured(&mut self, reads: &ReadsSummary, load_id: u64, now: f64) -> Option<Decision> {
        let l = self.loading?;
        if l.load_id != load_id || !self.watches() {
            return None;
        }
        self.last_measure = Some(now);
        let last = self.ladder.len().checked_sub(1)?;
        if self.current >= last {
            self.loading = None;
            return None;
        }
        let usable = reads
            .best
            .filter(|m| m.secs > 0.0 && (m.bytes >= MIN_SAMPLE_BYTES || m.secs >= CAPPED_READ_MIN_SECS));
        match usable {
            Some(m) => {
                let link = m.bps();
                let rate = m
                    .content_secs
                    .filter(|s| *s > 0.0)
                    .map_or_else(|| self.content_rate(), |s| m.bytes as f64 * 8.0 / s);
                if link >= rate * SUSTAIN_FACTOR {
                    self.judge_load();
                    return None;
                }
                self.fit_below(link).map(|to| Decision::Switch { to, why: WATCH_WHY })
            }
            // A link answering nothing at all (a tunnel, a lift) is no measure of
            // what it carries: one rung, and nothing learned (`WATCH_BLIND`).
            None if reads.asked && !reads.finished_whole => Some(Decision::Switch { to: self.current + 1, why: WATCH_BLIND }),
            None => {
                self.judge_load();
                None
            }
        }
    }

    fn judge_load(&mut self) {
        if let Some(l) = self.loading.as_mut() {
            l.judged = true;
        }
    }

    /// Phones: a rung that played cleanly for `HOLD_PROVES`, unparked and on one
    /// kind of network, counts as held: the next start on this network may
    /// begin there, and when it was reached by a climb the ceiling lifts to
    /// the rung above it (gone at the top).
    fn note_hold(&mut self, now: f64) {
        if !self.watches() || self.parked || self.loading.is_some() {
            self.held_since = None;
            return;
        }
        if self.hold_counted {
            return;
        }
        let Some(since) = self.held_since else {
            self.held_since = Some(now);
            return;
        };
        // Clean means clean: a stall or a lost tail restarts the hold.
        if now - since.max(self.last_trouble) < HOLD_PROVES {
            return;
        }
        self.hold_counted = true;
        self.lessons.push((self.kind, Learned::Proven(self.bw(self.current))));
        if self.last_up == Some(self.last_switch) {
            let lifted = self.current.checked_sub(1).map(|above| self.bw(above));
            self.ceiling_bw = lifted;
            self.lessons.push((self.kind, Learned::Lifted(lifted)));
        }
    }

    fn settling(&self, now: f64) -> bool {
        now - self.last_switch < SETTLE
    }

    /// Whether automatic switches are off for now: a tile never moves, and on
    /// the desktop nothing moves where the switch would reload the player.
    fn holds(&self) -> bool {
        self.tile || (self.rules == Rules::Desktop && !self.seamless && !self.reload_ok)
    }

    /// Why automatic switches are held, while they are.
    fn hold_reason(&self) -> Option<&'static str> {
        if self.tile {
            Some("a MultiNook tile never moves its own rung")
        } else if self.rules == Rules::Desktop && !self.seamless && !self.reload_ok {
            Some("a switch here would reload the player")
        } else {
            None
        }
    }

    /// The hold logged for this episode, if one is running.
    pub fn holding(&self) -> Option<&'static str> {
        self.held
    }

    /// A decision the hold stopped: logged once per hold episode.
    fn hold(&mut self, would: &str) -> Option<Decision> {
        let reason = self.hold_reason()?;
        if self.held != Some(reason) {
            self.held = Some(reason);
            let rung = self.ladder.get(self.current).map_or("", |r| r.name.as_str());
            info!("[LinkAdapt] holding {rung}: {reason} ({would})");
        }
        None
    }

    /// One whole transfer: `bytes` in `secs`, of a segment that plays
    /// `content_secs` when that is known.
    pub fn note_throughput(&mut self, bytes: u64, secs: f64, content_secs: Option<f64>, now: f64) -> Option<Decision> {
        self.note_start_sample(Measured { bytes, secs, content_secs });
        match self.rules {
            Rules::Phone => {
                if !self.add_ewma(bytes, secs) {
                    return None;
                }
                self.samples += 1;
                self.decide_phone(now)
            }
            Rules::Desktop => {
                if !self.add_warm(bytes, secs, content_secs, now) {
                    return None;
                }
                self.decide_desktop(now)
            }
        }
    }

    /// Phone rules: folds one transfer into the EWMAs; false when it is too
    /// small to say anything about the link's rate.
    fn add_ewma(&mut self, bytes: u64, secs: f64) -> bool {
        if bytes < MIN_SAMPLE_BYTES || secs <= 0.0 {
            return false;
        }
        let bps = bytes as f64 * 8.0 / secs.max(0.001);
        let ewma = |prev: Option<f64>, half: f64| {
            let alpha = 1.0 - 0.5f64.powf(1.0 / half);
            Some(prev.map_or(bps, |p| p + (bps - p) * alpha))
        };
        self.fast = ewma(self.fast, FAST_HALF_LIFE);
        self.slow = ewma(self.slow, SLOW_HALF_LIFE);
        true
    }

    /// Desktop rules: keeps one transfer when it says something about the
    /// warm link. The first transfer of a session rides a cold connection
    /// (slow start), and one taken while a switch settles still carries the
    /// switch; both are dropped, never judged.
    fn add_warm(&mut self, bytes: u64, secs: f64, content_secs: Option<f64>, now: f64) -> bool {
        if bytes < MIN_SAMPLE_BYTES || secs <= 0.0 {
            return false;
        }
        if self.cold_pending {
            self.cold_pending = false;
            return false;
        }
        if self.settling(now) {
            return false;
        }
        let bps = bytes as f64 * 8.0 / secs.max(0.001);
        let content_bps = content_secs.filter(|s| *s > 0.0).map(|s| bytes as f64 * 8.0 / s);
        self.warm.retain(|w| now - w.at <= FRESH_FOR);
        self.warm.push(Warm { bps, content_bps, at: now });
        if self.warm.len() > WARM_KEEP {
            self.warm.remove(0);
        }
        self.last_sample = Some(now);
        self.samples += 1;
        true
    }

    /// Desktop rules: the median link rate of the fresh warm samples, once
    /// there are at least `WARM_MIN` of them.
    fn warm_median(&self, now: f64) -> Option<f64> {
        let fresh: Vec<f64> = self
            .warm
            .iter()
            .filter(|w| now - w.at <= FRESH_FOR)
            .map(|w| w.bps)
            .collect();
        if fresh.len() < WARM_MIN {
            return None;
        }
        Some(median(fresh))
    }

    /// The rate the playing rung's content really runs at: measured from the
    /// warm samples whose segment length is known, else what it declares.
    fn content_rate(&self) -> f64 {
        let known: Vec<f64> = self.warm.iter().filter_map(|w| w.content_bps).collect();
        if known.len() >= 2 {
            median(known)
        } else {
            self.bw(self.current) as f64
        }
    }

    /// How far the playing rung's real rate sits from the bitrate it declares,
    /// so the other rungs' declared bitrates are read the same way.
    fn content_scale(&self) -> f64 {
        let declared = self.bw(self.current) as f64;
        if declared > 0.0 {
            self.content_rate() / declared
        } else {
            1.0
        }
    }

    /// Desktop rules: the best rung below the playing one that `link` carries
    /// with room to spare, in the playing rung's codec family (crossing
    /// families needs a fresh decoder, which is a reload). The lowest such
    /// rung when none fits; None when there is nowhere seamless to go. A
    /// switch that reloads anyway (`reloads`) may land in any family.
    fn fit_below(&self, link: f64) -> Option<usize> {
        let family = &self.ladder.get(self.current)?.family;
        let scale = self.content_scale();
        // A switch before the first frame always reloads (`switch_to`), so any
        // family will do then too.
        let any_family = self.reloads() || self.loading.is_some();
        let below: Vec<usize> = (self.current + 1..self.ladder.len())
            .filter(|&i| any_family || &self.ladder[i].family == family)
            .collect();
        let lowest = *below.last()?;
        Some(
            below
                .iter()
                .copied()
                .find(|&i| self.bw(i) as f64 * scale <= link * PICK_FACTOR)
                .unwrap_or(lowest),
        )
    }

    /// Desktop rules: the next rung up in the playing rung's codec family.
    fn next_up(&self) -> Option<usize> {
        let family = &self.ladder.get(self.current)?.family;
        (0..self.current).rev().find(|&i| &self.ladder[i].family == family)
    }

    fn step_down_desktop(&self, link: f64, why: &'static str) -> Option<Decision> {
        self.fit_below(link).map(|to| Decision::Switch { to, why })
    }

    /// Desktop rules: trouble steps down only when the measured link cannot
    /// carry what the rung measurably needs. Warm samples answer that when
    /// there are enough; otherwise the link is measured first, at most every
    /// `MEASURE_EVERY`, and nothing moves until it is.
    fn judge_desktop(&mut self, why: &'static str, now: f64) -> Option<Decision> {
        if let Some(link) = self.warm_median(now) {
            if link >= self.content_rate() * SUSTAIN_FACTOR {
                return None;
            }
            return self.step_down_desktop(link, why);
        }
        if self.last_measure.is_none_or(|t| now - t >= MEASURE_EVERY) {
            self.last_measure = Some(now);
            return Some(Decision::Measure { why });
        }
        None
    }

    /// A stall the player reported: `secs` long so far (`ended` false while it
    /// is still frozen).
    pub fn note_stall(&mut self, secs: f64, ended: bool, now: f64) -> Option<Decision> {
        if self.settling(now) {
            return None;
        }
        if ended && secs >= 0.5 {
            self.add_trouble(now, CUSHION_PER_STALL);
        }
        if !self.auto {
            return None;
        }
        if self.holds() {
            if self.rules == Rules::Desktop && (secs >= LONG_STALL || self.recent_troubles(now) >= 2) {
                return self.hold("after stalls");
            }
            return None;
        }
        match self.rules {
            Rules::Phone => {
                let jitter = self
                    .estimate()
                    .is_some_and(|e| e >= self.bw(self.current) as f64 * JITTER_HEADROOM);
                if jitter {
                    return None;
                }
                if secs >= LONG_STALL {
                    return self.step_down("a long stall");
                }
                if self.recent_troubles(now) >= 2 {
                    return self.step_down("repeated stalls");
                }
                None
            }
            Rules::Desktop => {
                let why = if secs >= LONG_STALL {
                    "a long stall"
                } else if self.recent_troubles(now) >= 2 {
                    "repeated stalls"
                } else {
                    return None;
                };
                self.judge_desktop(why, now)
            }
        }
    }

    /// The origin gave up on a segment's tail (slower than real time, or a
    /// dead transfer): the player will meet a hole.
    pub fn note_tail_loss(&mut self, now: f64) -> Option<Decision> {
        if self.settling(now) {
            return None;
        }
        match self.rules {
            Rules::Phone => {
                self.add_trouble(now, CUSHION_PER_TAIL);
                if self.auto && !self.holds() && self.recent_troubles(now) >= 2 {
                    return self.step_down("lost segment tails");
                }
                None
            }
            // A lost tail is as often the broadcaster's ingest as the link, so
            // on the desktop it never moves the rung; it only restarts the
            // clean-playback clock a step up waits for. On a phone it is the
            // first sign of a link going bad on the low-latency path (the
            // player only stalls after it), so two troubles have the link
            // measured; the measure, not the tails, decides, so an ingest
            // hiccup on a fast link moves nothing.
            Rules::Desktop => {
                self.last_trouble = now;
                if !self.reload_ok || !self.auto || self.holds() {
                    return None;
                }
                self.troubles.push(now);
                if self.recent_troubles(now) >= 2 {
                    return self.judge_desktop("lost segment tails", now);
                }
                None
            }
        }
    }

    /// The measurement a `Measure` asked for: the faster of two whole warm
    /// segments of the playing rung, or `None` when none arrived.
    pub fn note_measured(&mut self, sample: Option<Measured>, why: &'static str, now: f64) -> Option<Decision> {
        self.last_measure = Some(now);
        if self.settling(now) || !self.auto || self.holds() {
            return None;
        }
        // Nothing arrived: no evidence the link is the cause (a broadcast can
        // stall just as well), so the rung stays.
        let m = sample?;
        // A phone's read is capped (`MEASURE_READ`): one that ran a second or
        // more measured the link even when only a little arrived.
        let capped = self.reload_ok && m.secs >= CAPPED_READ_MIN_SECS;
        if m.secs <= 0.0 || (m.bytes < MIN_SAMPLE_BYTES && !capped) {
            return None;
        }
        let link = m.bps();
        let rate = m
            .content_secs
            .filter(|s| *s > 0.0)
            .map_or_else(|| self.content_rate(), |s| m.bytes as f64 * 8.0 / s);
        if link >= rate * SUSTAIN_FACTOR {
            return None;
        }
        self.step_down_desktop(link, why)
    }

    /// A download before the first frame, timed from its first byte: the
    /// start pick's evidence (desktop only, until the pick is made).
    pub fn note_start_sample(&mut self, sample: Measured) {
        if self.rules == Rules::Desktop
            && !self.start_done
            && self.start_samples.len() < 2 * START_SAMPLES
            && sample.bytes >= MIN_SAMPLE_BYTES
            && sample.secs > 0.0
        {
            self.start_samples.push(sample);
        }
    }

    /// Phones: one of the start pick's own capped reads (`timed_reads`). A read
    /// that ran `CAPPED_READ_MIN_SECS` or more measured the link even when only
    /// a little arrived: a link that brings 40 KB in a second and a half is a
    /// slow link, not a missing sample. Only these reads count small; a relay's
    /// own downloads keep the 64 KB floor (`note_start_sample`).
    pub fn note_start_capped_sample(&mut self, sample: Measured) {
        if self.reload_ok && sample.secs >= CAPPED_READ_MIN_SECS && sample.bytes < MIN_SAMPLE_BYTES {
            if self.rules == Rules::Desktop && !self.start_done && self.start_samples.len() < 2 * START_SAMPLES {
                self.start_samples.push(sample);
            }
            return;
        }
        self.note_start_sample(sample);
    }

    /// The start pick's own reads were asked (`asked`), and one arrived whole
    /// (`whole`): see `start_asked`.
    pub fn note_start_reads(&mut self, asked: bool, whole: bool) {
        self.start_asked |= asked;
        self.start_whole |= whole;
    }

    /// Whether the start pick still needs downloads of its own (the
    /// whole-segment path's relay downloads nothing before the player).
    pub fn start_wants_samples(&self) -> bool {
        self.rules == Rules::Desktop
            && !self.start_done
            && self.auto
            && !self.tile
            && self.start_samples.len() < START_SAMPLES
    }

    /// The faster of the start pick's downloads, in bits per second.
    pub fn start_link(&self) -> Option<f64> {
        self.start_samples.iter().map(|m| m.bps()).reduce(f64::max)
    }

    /// The start pick, before the player has loaded anything: the rung to
    /// start on instead when the link clearly cannot carry this one. Switching
    /// now costs no freeze on any path, so it is made where later switches are
    /// held, but never for a tile (the grid shares one link). It needs
    /// `START_SAMPLES` downloads timed from their first byte and moves only
    /// when even the faster one ran under `START_FACTOR` of the rung's
    /// measured content rate, so a healthy link, one slow cold download or a
    /// borderline link all keep the start. Any rung may be picked: nothing
    /// has been decoded yet. Made once.
    ///
    /// The phones judge thinner evidence, since a dead-slow link is exactly the
    /// one that yields fewer than two samples in the time: one sample is judged
    /// by the same rule, and none at all, when the reads were asked and nothing
    /// arrived whole, starts one rung lower. Reads that could not be asked are
    /// no evidence and keep the start.
    pub fn start_check(&mut self, _now: f64) -> Option<usize> {
        let samples = std::mem::take(&mut self.start_samples);
        self.start_done = true;
        if self.rules == Rules::Phone || !self.auto || self.tile {
            return None;
        }
        let last = self.ladder.len().checked_sub(1)?;
        if self.reload_ok && samples.is_empty() {
            let nothing_came = self.start_asked && !self.start_whole;
            return (nothing_came && self.current < last).then_some(self.current + 1);
        }
        let needed = if self.reload_ok { 1 } else { START_SAMPLES };
        if samples.len() < needed {
            return None;
        }
        let link = samples.iter().map(|m| m.bps()).fold(0.0, f64::max);
        let measured: Vec<f64> = samples
            .iter()
            .filter_map(|m| m.content_secs.filter(|s| *s > 0.0).map(|s| m.bytes as f64 * 8.0 / s))
            .collect();
        let declared = self.bw(self.current) as f64;
        let content = if measured.is_empty() { declared } else { median(measured) };
        if link >= content * START_FACTOR {
            return None;
        }
        let scale = if declared > 0.0 { content / declared } else { 1.0 };
        if self.current >= last {
            return None;
        }
        Some(
            (self.current + 1..=last)
                .find(|&i| self.bw(i) as f64 * scale <= link * PICK_FACTOR)
                .unwrap_or(last),
        )
    }

    /// A periodic look with no new evidence: decays the cushion and considers a
    /// step up.
    pub fn tick(&mut self, now: f64) -> Option<Decision> {
        self.decay(now);
        self.note_hold(now);
        match self.rules {
            Rules::Phone => self.decide_phone(now),
            Rules::Desktop => self.decide_desktop(now),
        }
    }

    /// The relay switched to rung `to` (a decision applied, or a probe's step).
    pub fn switched(&mut self, to: usize, now: f64) {
        let up = to < self.current;
        if !up {
            if let Some(t) = self.last_up {
                if now - t < UP_FAIL_WINDOW {
                    self.up_hold = (self.up_hold * 2.0).min(UP_HOLD_MAX);
                }
            }
            let ceiling = self
                .ceiling_bw
                .map_or(self.bw(self.current), |c| c.min(self.bw(self.current)));
            self.ceiling_bw = Some(ceiling);
            if to > self.current {
                self.lessons.push((self.kind, Learned::Ceiling(ceiling)));
            }
        } else {
            self.last_up = Some(now);
        }
        self.current = to.min(self.ladder.len().saturating_sub(1));
        self.last_switch = now;
        self.samples = 0;
        self.held_since = None;
        self.hold_counted = false;
        // The phones' estimate carries over: it measured the link, not the
        // rung. The desktop judges each rung by samples taken on it.
        self.warm.clear();
        self.troubles.clear();
        self.last_trouble = now;
    }

    /// The start pick moved the start to rung `to` before anything played. Not
    /// a switch down: the link never failed to hold the rung it left, so
    /// nothing is learned for the next start (a guess on thin evidence would
    /// otherwise start every later session a rung lower again).
    pub fn start_moved(&mut self, to: usize, now: f64) {
        self.current = to.min(self.ladder.len().saturating_sub(1));
        self.last_switch = now;
        self.samples = 0;
        self.held_since = None;
        self.hold_counted = false;
        self.warm.clear();
        self.troubles.clear();
        self.last_trouble = now;
    }

    /// The link carried a probe of rung `rung`: `bytes` in `secs`.
    pub fn note_probe(&mut self, rung: usize, bytes: u64, secs: f64, now: f64) -> Option<Decision> {
        self.last_probe = Some(now);
        if secs <= 0.0 || rung >= self.ladder.len() {
            return None;
        }
        let bps = bytes as f64 * 8.0 / secs;
        let need = match self.rules {
            Rules::Phone => self.bw(rung) as f64,
            Rules::Desktop => self.bw(rung) as f64 * self.content_scale(),
        };
        if rung < self.current && !self.holds() && bps * UP_FACTOR >= need && self.up_ready(now) {
            return Some(Decision::Switch { to: rung, why: "the link carries more" });
        }
        // A probe costs a whole segment of the richer rung: on a link that
        // cannot carry it, ask less and less often.
        self.up_hold = (self.up_hold * 2.0).min(UP_HOLD_MAX);
        None
    }

    fn bw(&self, i: usize) -> u64 {
        self.ladder.get(i).map_or(0, |r| r.bandwidth)
    }

    fn add_trouble(&mut self, now: f64, cushion: f64) {
        self.troubles.push(now);
        self.last_trouble = now;
        self.last_decay = now;
        self.cushion = (self.cushion + cushion).min(CUSHION_MAX);
    }

    fn recent_troubles(&mut self, now: f64) -> usize {
        self.troubles.retain(|t| now - t <= STALL_WINDOW);
        self.troubles.len()
    }

    fn decay(&mut self, now: f64) {
        while self.cushion > 0.0
            && now - self.last_trouble >= CUSHION_DECAY_AFTER
            && now - self.last_decay >= CUSHION_DECAY_AFTER
        {
            self.cushion = (self.cushion - CUSHION_DECAY_STEP).max(0.0);
            self.last_decay += CUSHION_DECAY_AFTER;
        }
    }

    fn up_ready(&self, now: f64) -> bool {
        self.auto
            && self.current > 0
            && !self.settling(now)
            && now - self.last_trouble >= self.up_hold
            && now - self.last_switch >= self.up_hold.min(UP_HOLD_BASE)
    }

    /// Phone rules: one rung down, or straight to what the estimate fits when
    /// that is lower.
    fn step_down(&mut self, why: &'static str) -> Option<Decision> {
        let last = self.ladder.len().saturating_sub(1);
        if self.current >= last {
            return None;
        }
        let mut to = self.current + 1;
        if let Some(est) = self.estimate() {
            let fit = (to..=last)
                .find(|&i| self.bw(i) as f64 <= est * PICK_FACTOR)
                .unwrap_or(last);
            to = to.max(fit);
        }
        Some(Decision::Switch { to, why })
    }

    /// Phone rules: the decisions the phones shipped.
    fn decide_phone(&mut self, now: f64) -> Option<Decision> {
        if !self.auto || self.ladder.len() < 2 || self.settling(now) || self.holds() {
            return None;
        }
        if let Some(est) = self.estimate() {
            let cur = self.bw(self.current) as f64;
            if self.samples >= 2 && est < cur * SUSTAIN_FACTOR {
                return self.step_down("throughput below the bitrate");
            }
            if self.up_ready(now) && self.samples >= UP_MIN_SAMPLES {
                let next = self.current - 1;
                if est * UP_FACTOR >= self.bw(next) as f64 {
                    return Some(Decision::Switch { to: next, why: "the link carries more" });
                }
                return None;
            }
        }
        // No transfers of our own to judge by (the parts path): measure the
        // next rung once the clean-playback hold has passed.
        if self.up_ready(now)
            && !self.parked
            && self.samples < UP_MIN_SAMPLES
            && self.last_probe.is_none_or(|t| now - t >= self.up_hold)
        {
            self.last_probe = Some(now);
            return Some(Decision::Probe { rung: self.current - 1 });
        }
        None
    }

    /// Desktop rules: step down only on the median of warm samples against
    /// what the rung measurably needs; step up only with room to spare, so the
    /// new rung clears the bar with margin and the two never alternate.
    fn decide_desktop(&mut self, now: f64) -> Option<Decision> {
        if !self.auto || self.ladder.len() < 2 || self.settling(now) {
            return None;
        }
        if self.holds() {
            // What it would do, to say so once.
            let falls = self.warm_median(now).is_some_and(|link| link < self.content_rate() * SUSTAIN_FACTOR);
            return if falls { self.hold("the link cannot carry it") } else { None };
        }
        self.held = None;
        if let Some(link) = self.warm_median(now) {
            if link < self.content_rate() * SUSTAIN_FACTOR {
                return self.step_down_desktop(link, "throughput below the bitrate");
            }
            if self.up_ready(now) {
                if let Some(next) = self.next_up() {
                    if link * UP_FACTOR >= self.bw(next) as f64 * self.content_scale() {
                        return Some(Decision::Switch { to: next, why: "the link carries more" });
                    }
                }
            }
            return None;
        }
        // No warm samples of its own yet: measure the next rung up once the
        // clean-playback hold has passed.
        if self.up_ready(now) && !self.parked && self.last_probe.is_none_or(|t| now - t >= self.up_hold) {
            if let Some(next) = self.next_up() {
                self.last_probe = Some(now);
                return Some(Decision::Probe { rung: next });
            }
        }
        None
    }
}

/// Whether one `CODECS` entry names an audio codec.
fn is_audio_codec(codec: &str) -> bool {
    let c = codec.trim().to_ascii_lowercase();
    ["mp4a", "ac-3", "ec-3", "opus", "flac", "alac", "mp3"]
        .iter()
        .any(|a| c.starts_with(a))
}

/// The video codec family of a rendition's `CODECS` (`avc1`, `hvc1`, `av01`):
/// the first entry that is not audio, wherever it sits in the list.
pub fn codec_family(codecs: Option<&str>) -> String {
    codecs
        .into_iter()
        .flat_map(|c| c.split(','))
        .map(str::trim)
        .find(|c| !c.is_empty() && !is_audio_codec(c))
        .map(|c| c.split('.').next().unwrap_or(c).to_ascii_lowercase())
        .unwrap_or_default()
}

/// The ladder a session adapts over: the selected rendition, then every video
/// rendition below its bitrate, best first. The selected one is the top, so
/// "Auto" never climbs above what the screen cap chose.
pub fn ladder_from(
    variants: &[crate::services::twitch_resolver::Variant],
    selected_url: &str,
) -> (Vec<Rung>, usize) {
    let Some(sel) = variants.iter().find(|v| v.url == selected_url) else {
        return (Vec::new(), 0);
    };
    let sel_bw = sel.bandwidth.unwrap_or(u64::MAX);
    let mut rungs: Vec<Rung> = variants
        .iter()
        .filter(|v| v.height.is_some() && v.bandwidth.is_some())
        .filter(|v| v.url == selected_url || v.bandwidth.unwrap_or(0) < sel_bw)
        .map(|v| Rung {
            name: v.name.clone(),
            bandwidth: v.bandwidth.unwrap_or(0),
            url: v.url.clone(),
            family: codec_family(v.codecs.as_deref()),
        })
        .collect();
    rungs.sort_by(|a, b| b.bandwidth.cmp(&a.bandwidth));
    // One rung per name. Where two renditions share one (a tier offered in
    // two codecs), the resolver's pick keeps it, so starting a session never
    // trades the codec it chose.
    let mut out: Vec<Rung> = Vec::with_capacity(rungs.len());
    for r in rungs {
        match out.iter_mut().find(|p| p.name == r.name) {
            Some(kept) if r.url == selected_url => *kept = r,
            Some(_) => {}
            None => out.push(r),
        }
    }
    let current = out.iter().position(|r| r.url == selected_url).unwrap_or(0);
    (out, current)
}

/// The width of a tier the platform lists without one, from its height and
/// the ladder's shape: 16:9 on a landscape ladder, 9:16 on a portrait one (a
/// tall stream's 1280-high tier is 720 wide, not 2275).
fn fallback_width(height: u32, portrait: bool) -> u32 {
    if portrait {
        height * 9 / 16
    } else {
        height * 16 / 9
    }
}

/// The ladder for a platform adapter's quality list (best first), with the
/// pick known by name. A rendition the platform lists without a bitrate (or
/// as 0) gets one estimated from its pixels against the tallest one that has
/// it, so YouTube's 1440p and 2160p tiers can be climbed down from.
pub fn ladder_from_qualities(
    qualities: &[crate::services::providers::source::PlaybackQuality],
    selected_name: &str,
) -> (Vec<Rung>, usize) {
    let known = qualities
        .iter()
        .filter(|q| q.bandwidth.is_some_and(|b| b > 0))
        .filter_map(|q| Some((q.height?, q.width, q.fps, q.bandwidth?)))
        .max_by_key(|(h, ..)| *h);
    let portrait = crate::services::twitch_view::ladder_portrait(qualities.iter().map(|q| (q.width, q.height))) == Some(true);
    let pixels = |h: u32, w: Option<u32>| w.unwrap_or_else(|| fallback_width(h, portrait)) as f64 * h as f64;
    let variants: Vec<crate::services::twitch_resolver::Variant> = qualities
        .iter()
        .filter(|q| q.height.is_some())
        .filter_map(|q| {
            let h = q.height?;
            let bandwidth = match q.bandwidth.filter(|b| *b > 0) {
                Some(b) => b,
                None => {
                    let (kh, kw, kfps, kb) = known?;
                    let area = pixels(h, q.width) / pixels(kh, kw);
                    let rate = (q.fps.unwrap_or(30.0) / kfps.unwrap_or(30.0)).max(0.5);
                    (kb as f64 * area.powf(0.75) * rate.sqrt()) as u64
                }
            };
            Some(crate::services::twitch_resolver::Variant {
                name: q.name.clone(),
                group_id: q.name.clone(),
                width: q.width,
                height: Some(h),
                fps: q.fps,
                codecs: None,
                bandwidth: Some(bandwidth),
                // Rungs are told apart by name: an adapter switches by name,
                // and a tier it serves through its own relay has no URL.
                url: format!("{}#{}", q.url, q.name),
            })
        })
        .collect();
    let Some(sel) = variants.iter().find(|v| v.name.eq_ignore_ascii_case(selected_name)) else {
        return (Vec::new(), 0);
    };
    let (mut ladder, current) = ladder_from(&variants, &sel.url.clone());
    for r in &mut ladder {
        if let Some((url, _)) = r.url.rsplit_once('#') {
            r.url = url.to_string();
        }
    }
    (ladder, current)
}

/// The rung a new session should start on: the selected one, unless a link
/// remembered from moments ago could not hold it.
pub fn start_rung(ladder: &[Rung], selected: usize, remembered_bw: Option<u64>) -> usize {
    let Some(limit) = remembered_bw else {
        return selected;
    };
    (selected..ladder.len())
        .find(|&i| ladder[i].bandwidth < limit)
        .unwrap_or(ladder.len().saturating_sub(1))
}

/// The rung a phone's Auto start begins on: below a rung this network failed to
/// hold lately (`start_rung`), and on cellular no higher than
/// `CELLULAR_START_BW`, or than the best rung cellular held cleanly lately
/// (`proven`) when that is more. A phone on cellular starting at the screen's
/// full quality spent its first seconds loading a rung the link could not
/// carry. Never above the selected rung.
pub fn phone_start_rung(
    ladder: &[Rung],
    selected: usize,
    kind: NetKind,
    ceiling: Option<u64>,
    proven: Option<u64>,
) -> usize {
    let remembered = start_rung(ladder, selected, ceiling);
    if kind != NetKind::Cellular || ladder.is_empty() {
        return remembered;
    }
    let cap = CELLULAR_START_BW.max(proven.unwrap_or(0));
    let capped = (selected..ladder.len())
        .find(|&i| ladder[i].bandwidth <= cap)
        .unwrap_or(ladder.len() - 1);
    capped.max(remembered)
}

/// What one kind of network taught: the best rung bitrate it could not hold
/// lately, and the best it held cleanly, each with when that was learned.
#[derive(Debug, Clone, Copy, Default)]
pub struct LinkMemory {
    ceiling: Option<(Instant, u64)>,
    proven: Option<(Instant, u64)>,
}

/// Writes one lesson into `memory` (`now` is when it was learned). A lifted
/// ceiling of None removes the kind's ceiling: the link held the top.
pub fn learn(memory: &mut HashMap<NetKind, LinkMemory>, kind: NetKind, fact: Learned, now: Instant) {
    let entry = memory.entry(kind).or_default();
    match fact {
        Learned::Ceiling(bw) => entry.ceiling = Some((now, bw)),
        // A lift never lowers the remembered ceiling, and never makes one: a
        // session that started below it and climbed part of the way says
        // nothing about the rungs above where it held.
        Learned::Lifted(None) => entry.ceiling = None,
        Learned::Lifted(Some(bw)) => entry.ceiling = entry.ceiling.map(|(_, had)| (now, had.max(bw))),
        Learned::Proven(bw) => entry.proven = Some((now, bw)),
    }
}

/// The ceiling and the held rung `kind` remembers at `now`; anything older
/// than `REMEMBER_FOR` is forgotten.
pub fn recall(memory: &mut HashMap<NetKind, LinkMemory>, kind: NetKind, now: Instant) -> (Option<u64>, Option<u64>) {
    let Some(entry) = memory.get_mut(&kind) else { return (None, None) };
    let fresh = |slot: &mut Option<(Instant, u64)>| match *slot {
        Some((at, bw)) if now.saturating_duration_since(at) < REMEMBER_FOR => Some(bw),
        Some(_) => {
            *slot = None;
            None
        }
        None => None,
    };
    let ceiling = fresh(&mut entry.ceiling);
    let proven = fresh(&mut entry.proven);
    (ceiling, proven)
}

// ── Runtime ────────────────────────────────────────────────────────────────

/// The solo player's stream id; MultiNook tiles use their cell ids.
pub const SOLO: &str = crate::services::stream_server::SOLO_STREAM_ID;

/// Lets the shaped-network harness (`link_soak`) run with the governor off,
/// for the "before" numbers.
static OFF: AtomicBool = AtomicBool::new(false);
/// Lets the harness run the phones' rules on a desktop test build.
static PHONE_RULES: AtomicBool = AtomicBool::new(false);

#[cfg(test)]
pub fn force_enabled(on: bool) {
    OFF.store(!on, Ordering::Relaxed);
}

#[cfg(test)]
pub fn force_phone_rules(on: bool) {
    PHONE_RULES.store(on, Ordering::Relaxed);
}

/// Whether live streams adapt (every platform; off only in the harness).
pub fn enabled() -> bool {
    !OFF.load(Ordering::Relaxed)
}

/// The old phone rules, kept only for their unit tests. Every app runs the
/// desktop's rules: its players learn their own cushion per channel and the
/// origin keeps its home deadlines.
pub fn phone_rules() -> bool {
    PHONE_RULES.load(Ordering::Relaxed)
}

/// Lets the harness allow reloading switches on a desktop test build, as the
/// phones do.
static RELOADS: AtomicBool = AtomicBool::new(false);

#[cfg(test)]
pub fn force_reloads(on: bool) {
    RELOADS.store(on, Ordering::Relaxed);
}

/// Whether a solo stream's Auto may switch where the switch reloads the
/// player: on the phones. Their main route is the low-latency path, where
/// every switch is a reload, and a phone loses signal mid-stream (a car, a
/// train): holding the start rung there froze the stream until the signal
/// came back. The desktop sits on a steady link and keeps "never hitch".
pub fn reloads_allowed() -> bool {
    cfg!(mobile) || RELOADS.load(Ordering::Relaxed)
}

/// What applying a switch returns: the URL the player reloads on, or None
/// when the switch was spliced into the playlist it is already reading.
pub type SwitchFuture = Pin<Box<dyn Future<Output = anyhow::Result<Option<String>>> + Send>>;

/// The error a route's `switch` returns when it left the relay untouched
/// because the relay is parked: no switch happened. It is a type, not a
/// message, so it is still recognized after a caller wraps it with context.
#[derive(Debug)]
pub struct RelayParked;

impl std::fmt::Display for RelayParked {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("parked")
    }
}

impl std::error::Error for RelayParked {}

/// Whether `e` is (or wraps) a `RelayParked` refusal.
pub fn refused_by_park(e: &anyhow::Error) -> bool {
    e.downcast_ref::<RelayParked>().is_some() || e.chain().any(|cause| cause.is::<RelayParked>())
}

/// How one stream is served. The relay knows how to move it to another rung
/// (splice or restart) and whether its player's own downloads cross the
/// internet; this module only decides when and to what.
pub trait Route: Send + Sync {
    /// Serve rung `to` from now on. `same_decoder`: it shares the playing
    /// rung's codec family.
    fn switch(&self, to: Rung, same_decoder: bool) -> SwitchFuture;

    /// Whether the player's whole-segment downloads time the real link. Not
    /// when a local relay hands them over from memory or prefetches them
    /// (its own fetches are reported instead).
    fn player_measures_link(&self) -> bool;

    /// Whether moving to another rung of the playing codec family now is
    /// seamless: spliced into the playlist the player reads, no reload. The
    /// desktop moves only then.
    fn seamless(&self) -> bool {
        false
    }

    /// How long one of this stream's segments plays when the platform fixes
    /// it, so the relay's own downloads also time what the rung needs.
    fn segment_secs(&self) -> Option<f64> {
        None
    }

    /// Whether an ad is playing: its segments say nothing about the rung.
    fn ads_playing(&self) -> bool {
        false
    }

    /// Whether the stream is parked (no player is loading it and nothing is
    /// downloading): a probe or a switch would restart it.
    fn parked(&self) -> bool {
        false
    }
}

struct Session {
    gov: Governor,
    epoch: Instant,
    /// Unique per `begin`, so a switch applied after the session changed is
    /// dropped.
    generation: u64,
    applying: bool,
    last_cushion_sent: f64,
    route: Arc<dyn Route>,
    /// The discontinuity counter of the player's last reported segment.
    last_cc: Option<u64>,
    /// Wakes this generation's ticker at once when a load begins, so the
    /// first-frame watch starts its one-second looks from a fresh baseline.
    wake: Arc<tokio::sync::Notify>,
}

static SESSIONS: Lazy<Mutex<HashMap<String, Session>>> = Lazy::new(|| Mutex::new(HashMap::new()));
static GENERATION: AtomicU64 = AtomicU64::new(0);
/// What each kind of network taught the solo player lately (`learn`, `recall`).
static MEMORY: Lazy<Mutex<HashMap<NetKind, LinkMemory>>> = Lazy::new(|| Mutex::new(HashMap::new()));
/// The kind of network the phone reported last.
static NETWORK: Mutex<NetKind> = Mutex::new(NetKind::Unknown);

fn sessions() -> std::sync::MutexGuard<'static, HashMap<String, Session>> {
    SESSIONS.lock().unwrap_or_else(|e| e.into_inner())
}

/// The phone says what kind of network it is on now ("wifi", "cellular",
/// anything else is unknown).
pub fn note_network(kind: &str) {
    let kind = NetKind::parse(kind);
    let mut slot = NETWORK.lock().unwrap_or_else(|e| e.into_inner());
    if *slot != kind {
        info!("[LinkAdapt] network: {kind:?}");
        *slot = kind;
    }
}

fn network() -> NetKind {
    *NETWORK.lock().unwrap_or_else(|e| e.into_inner())
}

/// Writes down what the solo player's session learned for the next start.
/// Tiles share the link with the grid, so theirs say nothing.
fn keep_lessons(stream_id: &str, gov: &mut Governor) {
    let lessons = gov.take_lessons();
    if lessons.is_empty() {
        return;
    }
    file_lessons(&mut MEMORY.lock().unwrap_or_else(|e| e.into_inner()), stream_id, lessons, Instant::now());
}

/// Writes `lessons` from `stream_id`'s session into `memory`: the solo
/// player's only.
fn file_lessons(
    memory: &mut HashMap<NetKind, LinkMemory>,
    stream_id: &str,
    lessons: Vec<(NetKind, Learned)>,
    now: Instant,
) {
    if stream_id != SOLO {
        return;
    }
    for (kind, fact) in lessons {
        learn(memory, kind, fact, now);
    }
}

/// Seconds a tick woke later than the sleep it asked for allows: time the
/// process did not run, which is not the link's.
fn lost_time(gap: Duration, asked: Duration) -> f64 {
    gap.saturating_sub(asked + WAKE_SLACK).as_secs_f64()
}

/// A deadline `budget` from now on the phones (`reload_ok`), none elsewhere.
pub fn phone_deadline(budget: Duration) -> Option<Instant> {
    reloads_allowed().then(|| Instant::now() + budget)
}

/// What the players hear about: the stream it concerns, the rung now
/// playing, the extra cushion, and the URL to reload on after a restart.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdaptEvent {
    pub stream_id: String,
    pub quality: String,
    pub auto: bool,
    pub extra_cushion: f64,
    pub url: Option<String>,
    pub reason: String,
}

/// A live session is starting for `stream_id` on `variants` with
/// `selected_url` chosen. Returns the rung to actually serve: the selected
/// one, or for the solo player in "Auto" a lower one when the link remembered
/// from moments ago could not hold it. None when there is no ladder to adapt
/// over; the caller then serves its own pick and nothing adapts.
pub fn begin(
    stream_id: &str,
    variants: &[crate::services::twitch_resolver::Variant],
    selected_url: &str,
    auto: bool,
    route: Arc<dyn Route>,
) -> Option<Rung> {
    let (ladder, selected) = ladder_from(variants, selected_url);
    begin_ladder(stream_id, ladder, selected, auto, route)
}

/// `begin` for a platform adapter's quality list, where the pick is known by
/// name (YouTube's 1440p and up have no playlist URL of their own).
pub fn begin_named(
    stream_id: &str,
    qualities: &[crate::services::providers::source::PlaybackQuality],
    selected_name: &str,
    auto: bool,
    route: Arc<dyn Route>,
) -> Option<Rung> {
    let (ladder, selected) = ladder_from_qualities(qualities, selected_name);
    begin_ladder(stream_id, ladder, selected, auto, route)
}

fn begin_ladder(
    stream_id: &str,
    ladder: Vec<Rung>,
    selected: usize,
    auto: bool,
    route: Arc<dyn Route>,
) -> Option<Rung> {
    end(stream_id);
    if !enabled() {
        return None;
    }
    if ladder.is_empty() {
        return None;
    }
    // The phones start below a rung this network just failed to hold, and on
    // cellular no higher than it carries (they can climb back, reloading if
    // they must). The desktop starts at its pick: where a switch would reload
    // the player it never climbs back, so a guess low would last the whole
    // session.
    let kind = network();
    let start = if auto && stream_id == SOLO && (phone_rules() || reloads_allowed()) {
        let (ceiling, proven) = recall(&mut MEMORY.lock().unwrap_or_else(|e| e.into_inner()), kind, Instant::now());
        phone_start_rung(&ladder, selected, kind, ceiling, proven)
    } else {
        selected
    };
    let rung = ladder[start].clone();
    if start != selected {
        info!(
            "[LinkAdapt] starting on {} instead of {} ({:?}): what this network held lately",
            ladder[start].name, ladder[selected].name, kind
        );
    }
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let rules = if phone_rules() { Rules::Phone } else { Rules::Desktop };
    let mut gov = Governor::with_rules(ladder, start, auto, rules, 0.0);
    // A tile's share of a link the grid splits says nothing about the link.
    gov.set_tile(stream_id != SOLO);
    gov.set_reload_ok(reloads_allowed());
    gov.set_kind(kind);
    let wake = Arc::new(tokio::sync::Notify::new());
    sessions().insert(
        stream_id.to_string(),
        Session {
            gov,
            epoch: Instant::now(),
            generation,
            applying: false,
            last_cushion_sent: 0.0,
            route,
            last_cc: None,
            wake: wake.clone(),
        },
    );
    tauri::async_runtime::spawn(ticker(stream_id.to_string(), generation, wake));
    // The players show the rung "Auto" plays; Rust says what it is from the
    // start, so a label never outlives its stream.
    announce(stream_id, None, "start");
    Some(rung)
}

/// How often the ticker looks: every five seconds, and every second while a
/// load waits for its first frame.
const TICK_EVERY: Duration = Duration::from_secs(5);
const WATCH_EVERY: Duration = Duration::from_secs(1);
/// A wake later than the sleep asked for by more than this means the process
/// did not run (an iPhone suspended): that time is not the link's.
const WAKE_SLACK: Duration = Duration::from_millis(1500);

/// Looks every few seconds while the session lives: the parts path reports
/// nothing during clean playback, and that is exactly when the cushion should
/// shrink and a step up be tried. While a load waits for its first frame it
/// looks every second for the first-frame watch; a new load wakes it at once
/// (`wake`, this generation's own), so the watch counts from a fresh start.
async fn ticker(stream_id: String, generation: u64, wake: Arc<tokio::sync::Notify>) {
    let mut last_look = Instant::now();
    let mut last_tick = Instant::now();
    loop {
        let asked = if watching(&stream_id, generation) { WATCH_EVERY } else { TICK_EVERY };
        let woke = tokio::select! {
            _ = tokio::time::sleep(asked) => false,
            _ = wake.notified() => true,
        };
        let live = sessions()
            .get(&stream_id)
            .is_some_and(|s| s.generation == generation);
        if !live {
            return;
        }
        let gap = last_look.elapsed();
        last_look = Instant::now();
        if woke {
            // A load just began: its watch starts from here.
            continue;
        }
        watch(&stream_id, lost_time(gap, asked));
        if last_tick.elapsed() >= TICK_EVERY {
            last_tick = Instant::now();
            tick(&stream_id);
        }
    }
}

/// Whether `generation`'s session has a load waiting for its first frame.
fn watching(stream_id: &str, generation: u64) -> bool {
    sessions()
        .get(stream_id)
        .is_some_and(|s| s.generation == generation && s.gov.loading().is_some())
}

/// The first-frame watch's look. The time moves on without the watch while the
/// app is out of sight or the stream parked, and over `lost` seconds the
/// process did not run; the decision itself goes through `with_session`.
fn watch(stream_id: &str, lost: f64) {
    // Asked with the sessions lock released, like `with_session`'s route calls.
    let Some(route) = sessions().get(stream_id).map(|s| s.route.clone()) else { return };
    let away = route.parked() || !crate::services::app_presence::snapshot().foreground;
    {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id) else { return };
        if s.gov.loading().is_none() {
            return;
        }
        let now = s.epoch.elapsed().as_secs_f64();
        s.gov.watch_tick(away, lost, now);
    }
    if !away {
        with_session(stream_id, |g, now| g.start_watch(now));
    }
}

/// The player began load `load_id` of `stream_id` (`report_playback_health`
/// "load"). Straight under the sessions lock, whatever decision is running:
/// a watch's measure in flight must see that a newer load began.
pub fn note_load(stream_id: &str, load_id: u64) {
    let mut guard = sessions();
    let Some(s) = guard.get_mut(stream_id) else { return };
    let now = s.epoch.elapsed().as_secs_f64();
    if s.gov.note_load(load_id, now) {
        s.wake.notify_one();
    }
}

/// The player showed load `load_id`'s first frame. Straight under the lock,
/// like `note_load`, so a watch's measure in flight sees it and changes
/// nothing.
pub fn note_first_frame(stream_id: &str, load_id: u64) {
    if let Some(s) = sessions().get_mut(stream_id) {
        s.gov.note_first_frame(load_id);
    }
}

/// The stream ended (stop, a VOD, another channel, a tile closed, or an
/// upstream this module has no ladder for). What the solo player's link
/// learned stays remembered for the next start.
pub fn end(stream_id: &str) {
    let old = sessions().remove(stream_id);
    if let Some(mut s) = old {
        keep_lessons(stream_id, &mut s.gov);
        // Nothing adapts this stream any more (an empty quality says so).
        crate::services::stream_server::emit_playback_adapt(&AdaptEvent {
            stream_id: stream_id.to_string(),
            quality: String::new(),
            auto: false,
            extra_cushion: 0.0,
            url: None,
            reason: "end".to_string(),
        });
    }
}

/// The session `begin` just made for `stream_id`, to hand to `start_check`.
pub fn generation(stream_id: &str) -> Option<u64> {
    sessions().get(stream_id).map(|s| s.generation)
}

/// Right after the relay came up and before the player loads: the rung to
/// restart the relay on when warm downloads say the link cannot carry the one
/// it started with (`Governor::start_check`). Already recorded as the rung
/// playing; None keeps the start. Only for the session this start began
/// (`generation`): a start that a newer one overtook must not move the newer
/// stream. Never written to the remembered link (`start_moved`): a start's
/// guess is not evidence a later session should start below.
pub fn start_check(stream_id: &str, generation: Option<u64>) -> Option<Rung> {
    let generation = generation?;
    let rung = {
        let mut guard = sessions();
        let s = guard
            .get_mut(stream_id)
            .filter(|s| s.generation == generation && !s.applying)?;
        let now = s.epoch.elapsed().as_secs_f64();
        let est = s.gov.start_link().unwrap_or(0.0);
        let to = s.gov.start_check(now)?;
        let from = s.gov.ladder().get(s.gov.current())?.name.clone();
        s.gov.start_moved(to, now);
        let rung = s.gov.ladder().get(to)?.clone();
        info!(
            "[LinkAdapt] {}: starting on {} instead of {}: the first downloads measured {:.2} Mbit/s",
            stream_id,
            rung.name,
            from,
            est / 1e6
        );
        rung
    };
    announce(stream_id, None, "start");
    Some(rung)
}

/// Before `start_check`, on a stream whose relay downloaded nothing of its own
/// (the whole-segment path; the parts origin's backfill already timed two
/// segments): download the starting rung's newest segments so the start pick
/// has its evidence before the first frame. "Auto" solo only. On the phones
/// the reads end by `PHONE_START_BUDGET` with what finished, and a read that
/// ran a second counts however little it brought.
pub async fn start_measure(stream_id: &str, generation: Option<u64>) {
    let Some(generation) = generation else { return };
    let (url, phone) = {
        let guard = sessions();
        let Some(s) = guard.get(stream_id).filter(|s| s.generation == generation) else { return };
        if !s.gov.start_wants_samples() {
            return;
        }
        match s.gov.ladder().get(s.gov.current()) {
            Some(rung) => (rung.url.clone(), s.gov.reload_ok()),
            None => return,
        }
    };
    let deadline = phone.then(|| Instant::now() + PHONE_START_BUDGET);
    let reads = timed_reads(&url, START_SAMPLES, START_READ, deadline).await;
    let mut guard = sessions();
    if let Some(s) = guard.get_mut(stream_id).filter(|s| s.generation == generation) {
        s.gov.note_start_reads(reads.asked, reads.finished_whole);
        for m in reads.samples {
            if phone {
                s.gov.note_start_capped_sample(m);
            } else {
                s.gov.note_start_sample(m);
            }
        }
    }
}

/// What `timed_reads` found.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Reads {
    /// One per segment that sent a first byte.
    pub samples: Vec<Measured>,
    /// The link was asked: the playlist answered with success (or ran out of
    /// time) and a segment was asked for. False when nothing could be asked
    /// (no URL, an error answer, a playlist that does not parse): then missing
    /// samples are no evidence about the link at all.
    pub asked: bool,
    /// A segment's whole body arrived within its read.
    pub finished_whole: bool,
}

/// What a decision needs of `Reads`: the fastest sample and the two flags.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct ReadsSummary {
    pub best: Option<Measured>,
    pub asked: bool,
    pub finished_whole: bool,
}

impl Reads {
    pub fn summary(&self) -> ReadsSummary {
        ReadsSummary {
            best: self
                .samples
                .iter()
                .copied()
                .filter(|m| m.secs > 0.0)
                .reduce(|a, b| if b.bps() > a.bps() { b } else { a }),
            asked: self.asked,
            finished_whole: self.finished_whole,
        }
    }
}

/// Timed downloads of the newest `count` segments of `playlist_url`, one
/// after the other, each timed from its first byte (its connection's setup
/// left out) and read for at most `read` (the start pick's evidence, and a
/// phone's trouble measure). A part read carries the share of the segment's
/// length its bytes are, from the length header, so what the rung's content
/// runs at is known too. `deadline` ends everything (the playlist request,
/// each segment request and each read) at that instant, with what finished.
async fn timed_reads(playlist_url: &str, count: usize, read: Duration, deadline: Option<Instant>) -> Reads {
    let mut out = Reads::default();
    let left = |cap: Duration| deadline.map_or(cap, |d| cap.min(d.saturating_duration_since(Instant::now())));
    let Ok(base) = reqwest::Url::parse(playlist_url) else { return out };
    let client = crate::services::http::client();
    let text = match tokio::time::timeout(left(Duration::from_secs(8)), async {
        let resp = client.get(base.clone()).send().await.ok()?.error_for_status().ok()?;
        resp.text().await.ok()
    })
    .await
    {
        Ok(Some(text)) => text,
        // No answer at all in the time: the link carried nothing.
        Err(_) => {
            out.asked = true;
            return out;
        }
        Ok(None) => return out,
    };
    for (uri, length) in newest_segments(&text, count) {
        let Ok(url) = base.join(&uri) else { continue };
        if deadline.is_some_and(|d| Instant::now() >= d) {
            break;
        }
        out.asked = true;
        let sent = tokio::time::timeout(left(Duration::from_secs(10)), client.get(url).send()).await;
        let Ok(Ok(resp)) = sent else { continue };
        let Ok(mut resp) = resp.error_for_status() else { continue };
        let total = resp.content_length();
        let started = Instant::now();
        let mut first_at: Option<Instant> = None;
        let mut bytes: u64 = 0;
        while let Some(rest) = read.checked_sub(started.elapsed()) {
            let rest = left(rest);
            if rest.is_zero() {
                break;
            }
            match tokio::time::timeout(rest, resp.chunk()).await {
                Ok(Ok(Some(chunk))) => {
                    if first_at.is_none() {
                        first_at = Some(Instant::now());
                    } else {
                        bytes += chunk.len() as u64;
                    }
                }
                Ok(Ok(None)) => {
                    out.finished_whole = true;
                    break;
                }
                _ => break,
            }
        }
        let secs = first_at.map_or(0.0, |t| t.elapsed().as_secs_f64());
        let content_secs = match (total, length) {
            (Some(total), Some(len)) if total > 0 => Some(len * bytes as f64 / total as f64),
            _ => None,
        };
        if first_at.is_some() {
            out.samples.push(Measured { bytes, secs, content_secs });
        }
    }
    out
}

/// Every MultiNook tile's session ends (the grid closed or was promoted).
pub fn end_tiles() {
    sessions().retain(|id, _| id == SOLO);
}

/// A tile became the solo player without resolving again: its session, rung
/// and what it learned about the link carry over under `to`, now applied
/// through `route`. Returns false when the tile was not adapting.
pub fn handover(from: &str, to: &str, route: Arc<dyn Route>) -> bool {
    let Some(mut s) = sessions().remove(from) else {
        return false;
    };
    end(to);
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    s.generation = generation;
    s.applying = false;
    s.route = route;
    s.gov.set_tile(to != SOLO);
    // A wake of its own: the old generation's ticker may still be waiting on
    // the old one, and must not take the new ticker's wake.
    let wake = Arc::new(tokio::sync::Notify::new());
    s.wake = wake.clone();
    sessions().insert(to.to_string(), s);
    tauri::async_runtime::spawn(ticker(to.to_string(), generation, wake));
    announce(to, None, "handover");
    true
}

/// The rung playing now and the extra cushion, for logs and the harness.
pub fn snapshot(stream_id: &str) -> Option<(String, f64)> {
    let guard = sessions();
    let s = guard.get(stream_id)?;
    Some((s.gov.ladder()[s.gov.current()].name.clone(), s.gov.cushion()))
}

/// The codec family of the rung playing now (`hvc1`, `av01`, `avc1`), so a
/// player that cannot decode it can say which one failed.
pub fn playing_family(stream_id: &str) -> Option<String> {
    let guard = sessions();
    let s = guard.get(stream_id)?;
    Some(s.gov.ladder().get(s.gov.current())?.family.clone())
}

/// The name of the rung playing now, while the stream adapts.
pub fn current_quality(stream_id: &str) -> Option<String> {
    snapshot(stream_id).map(|(name, _)| name)
}

/// Extra seconds behind the live edge to keep: 0 with no session, and on the
/// desktop, whose players keep their own learned cushion.
pub fn extra_cushion(stream_id: &str) -> f64 {
    if !phone_rules() {
        return 0.0;
    }
    sessions().get(stream_id).map_or(0.0, |s| s.gov.cushion())
}

fn with_session(stream_id: &str, f: impl FnOnce(&mut Governor, f64) -> Option<Decision>) {
    // Asked with the sessions lock released: the route may look at the
    // origin, whose own lock is sometimes held while it reads the cushion.
    let Some(route) = sessions().get(stream_id).map(|s| s.route.clone()) else { return };
    let seamless = route.seamless();
    let parked = route.parked();
    let (decision, generation, cushion_moved) = {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id) else { return };
        s.gov.set_seamless(seamless);
        s.gov.set_parked(parked);
        s.gov.set_kind(network());
        let now = s.epoch.elapsed().as_secs_f64();
        let d = if s.applying { None } else { f(&mut s.gov, now) };
        keep_lessons(stream_id, &mut s.gov);
        if d.is_some() {
            s.applying = true;
        }
        let moved = phone_rules() && (s.gov.cushion() - s.last_cushion_sent).abs() >= 0.5;
        if moved {
            s.last_cushion_sent = s.gov.cushion();
        }
        (d, s.generation, moved)
    };
    match decision {
        Some(d) => {
            tauri::async_runtime::spawn(apply(stream_id.to_string(), d, generation));
        }
        None if cushion_moved => announce(stream_id, None, "cushion"),
        None => {}
    }
}

/// Relay downloads in flight per stream, and how many have started, so a
/// download that ran alone (it timed the link) can be told from one that
/// shared it with others (each of those timed a share of the link).
static TRANSFERS: Lazy<Mutex<HashMap<String, (usize, u64)>>> = Lazy::new(|| Mutex::new(HashMap::new()));

/// One relay download timed for the governor (`begin_transfer`). It becomes
/// a sample only when no other download of the same stream overlapped it.
pub struct Transfer {
    stream_id: String,
    /// The stream's start count when this one began.
    seq: u64,
    alone_at_start: bool,
    t0: Instant,
    open: bool,
}

/// A relay download of `stream_id` is starting now.
pub fn begin_transfer(stream_id: &str) -> Transfer {
    let mut map = TRANSFERS.lock().unwrap_or_else(|e| e.into_inner());
    let entry = map.entry(stream_id.to_string()).or_insert((0, 0));
    let alone_at_start = entry.0 == 0;
    entry.0 += 1;
    entry.1 += 1;
    Transfer {
        stream_id: stream_id.to_string(),
        seq: entry.1,
        alone_at_start,
        t0: Instant::now(),
        open: true,
    }
}

impl Transfer {
    /// The download finished with `bytes`: a sample when nothing overlapped it.
    pub fn finish(mut self, bytes: u64) {
        if self.close() {
            note_throughput(&self.stream_id, bytes, self.t0.elapsed().as_secs_f64());
        }
    }

    /// Leaves the in-flight count; true when no other download of the stream
    /// was running when this one began or started while it ran.
    fn close(&mut self) -> bool {
        if !self.open {
            return false;
        }
        self.open = false;
        let mut map = TRANSFERS.lock().unwrap_or_else(|e| e.into_inner());
        let Some(entry) = map.get_mut(&self.stream_id) else { return false };
        entry.0 = entry.0.saturating_sub(1);
        let alone = self.alone_at_start && entry.1 == self.seq;
        if entry.0 == 0 {
            map.remove(&self.stream_id);
        }
        alone
    }
}

impl Drop for Transfer {
    fn drop(&mut self) {
        self.close();
    }
}

/// A whole segment a relay downloaded from the internet itself (the parts
/// origin's backfill and catch-up, a provider relay's segment fetches).
pub fn note_throughput(stream_id: &str, bytes: u64, secs: f64) {
    let route = sessions().get(stream_id).map(|s| s.route.clone());
    let content = route.and_then(|r| r.segment_secs());
    with_session(stream_id, |g, now| g.note_throughput(bytes, secs, content, now));
}

/// A whole segment the player downloaded, `content_secs` long, on
/// discontinuity run `cc`. Counted only where that download crossed the
/// internet; behind a relay that serves from memory it timed loopback, and the
/// relay reports its own fetches instead. On the desktop an ad's segments, and
/// the first segment of each new discontinuity run (an ad's edge, a timeline
/// the player is still joining), are left out.
pub fn note_player_segment(stream_id: &str, bytes: u64, secs: f64, content_secs: Option<f64>, cc: Option<u64>) {
    // The route is asked with the sessions lock released: it may look at the
    // origin, whose own lock is sometimes held while it reads the cushion.
    let Some(route) = sessions().get(stream_id).map(|s| s.route.clone()) else { return };
    if !route.player_measures_link() {
        return;
    }
    let desktop = !phone_rules();
    if desktop && route.ads_playing() {
        return;
    }
    let first_of_run = {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id) else { return };
        let changed = cc.is_some() && s.last_cc.is_some() && s.last_cc != cc;
        if cc.is_some() {
            s.last_cc = cc;
        }
        changed
    };
    if desktop && first_of_run {
        return;
    }
    let content = content_secs.filter(|c| *c > 0.0).or_else(|| route.segment_secs());
    with_session(stream_id, |g, now| g.note_throughput(bytes, secs, content, now));
}

/// A stall the player reported.
pub fn note_stall(stream_id: &str, secs: f64, ended: bool) {
    if ended {
        info!("[LinkAdapt] {}: stall ended after {:.0} ms", stream_id, secs * 1000.0);
        // It played again, so nothing is loading. Straight under the lock, so
        // a watch's measure in flight sees it (see `note_first_frame`).
        if let Some(s) = sessions().get_mut(stream_id) {
            s.gov.note_playing();
        }
    }
    with_session(stream_id, |g, now| g.note_stall(secs, ended, now));
}

/// The parts origin gave up on a segment's tail.
pub fn note_tail_loss(stream_id: &str) {
    with_session(stream_id, |g, now| g.note_tail_loss(now));
}

/// Periodic look (the player's reports drive it; this catches clean stretches
/// with nothing to report).
pub fn tick(stream_id: &str) {
    // Asked with the sessions lock released, like `with_session`'s route calls.
    let Some(route) = sessions().get(stream_id).map(|s| s.route.clone()) else { return };
    let parked = route.parked();
    with_session(stream_id, move |g, now| tick_unless_parked(parked, g, now));
}

/// The governor's periodic look, except while the stream is parked: a probe or
/// a switch then would restart the relay it parked.
fn tick_unless_parked(parked: bool, g: &mut Governor, now: f64) -> Option<Decision> {
    if parked {
        return None;
    }
    g.tick(now)
}

fn announce(stream_id: &str, url: Option<String>, reason: &str) {
    let event = {
        let guard = sessions();
        let Some(s) = guard.get(stream_id) else { return };
        let rung = &s.gov.ladder()[s.gov.current()];
        AdaptEvent {
            stream_id: stream_id.to_string(),
            quality: rung.name.clone(),
            auto: s.gov.auto(),
            extra_cushion: if phone_rules() { s.gov.cushion() } else { 0.0 },
            url,
            reason: reason.to_string(),
        }
    };
    crate::services::stream_server::emit_playback_adapt(&event);
}

async fn apply(stream_id: String, decision: Decision, generation: u64) {
    match decision {
        Decision::Switch { to, why } => {
            switch_to(&stream_id, to, why, generation).await;
        }
        Decision::Probe { rung } => probe(&stream_id, rung, generation).await,
        Decision::Measure { why } => measure(&stream_id, why, generation).await,
    }
    if let Some(s) = sessions().get_mut(&stream_id) {
        if s.generation == generation {
            s.applying = false;
        }
    }
}

/// Rung `i`, the rung playing now, the stream's route, whether a reloading
/// switch is allowed, and whether a load waits for its first frame, while
/// `generation` is still the session.
fn rung_of(stream_id: &str, generation: u64, i: usize) -> Option<(Rung, Rung, Arc<dyn Route>, bool, bool)> {
    let guard = sessions();
    let s = guard.get(stream_id).filter(|s| s.generation == generation)?;
    let from = s.gov.ladder().get(s.gov.current())?.clone();
    Some((
        s.gov.ladder().get(i)?.clone(),
        from,
        s.route.clone(),
        s.gov.reload_ok(),
        s.gov.loading().is_some(),
    ))
}

/// What `switch_to` did with a decision to move to another rung.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SwitchOutcome {
    /// The route moved the stream and the move was recorded.
    Applied,
    /// Nothing was attempted: the session changed, the move would reload the
    /// player, or the route was already parked.
    Skipped,
    /// The route refused because the relay is parked; nothing moved.
    RefusedByPark,
    /// The route failed for another reason.
    Failed,
}

async fn switch_to(stream_id: &str, to: usize, why: &'static str, generation: u64) -> SwitchOutcome {
    let Some((rung, from, route, reload_ok, loading)) = rung_of(stream_id, generation, to) else {
        return SwitchOutcome::Skipped;
    };
    // Before the first frame the player is stuck on its first download of the
    // old rung: a splice into the playlist cannot help it, so the relay
    // restarts and the player reloads on every path.
    let same_decoder = rung.family == from.family && !loading;
    let name = rung.name.clone();
    if !phone_rules() && !reload_ok && !(same_decoder && route.seamless()) {
        info!("[LinkAdapt] {}: holding {}: a switch to {} would reload the player", stream_id, from.name, name);
        return SwitchOutcome::Skipped;
    }
    if route.parked() {
        return SwitchOutcome::Skipped;
    }
    info!("[LinkAdapt] {}: {} -> {} ({})", stream_id, from.name, rung.name, why);
    let reload = match route.switch(rung, same_decoder).await {
        Ok(reload) => reload,
        Err(e) if refused_by_park(&e) => {
            // Nothing moved: no switch is recorded and nothing is announced,
            // so the governor judges the rung again once the player resumes.
            log::debug!("[LinkAdapt] {}: switch skipped: relay parked", stream_id);
            return SwitchOutcome::RefusedByPark;
        }
        Err(e) => {
            log::warn!("[LinkAdapt] {}: switch to {} failed: {}", stream_id, name, e);
            return SwitchOutcome::Failed;
        }
    };
    {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id).filter(|s| s.generation == generation) else {
            return SwitchOutcome::Skipped;
        };
        let now = s.epoch.elapsed().as_secs_f64();
        if why == WATCH_BLIND {
            s.gov.start_moved(to, now);
        } else {
            s.gov.switched(to, now);
        }
        keep_lessons(stream_id, &mut s.gov);
        // Before the announce, so the player's own "load" for the reload
        // always lands after this and is never overwritten by it.
        if reload.is_some() {
            s.gov.reload_announced(now);
            s.wake.notify_one();
        }
    }
    announce(stream_id, reload, why);
    SwitchOutcome::Applied
}

/// Times one whole, already-published segment of rung `rung`'s playlist.
async fn probe(stream_id: &str, rung: usize, generation: u64) {
    let Some((target, _, route, _, _)) = rung_of(stream_id, generation, rung) else { return };
    if route.parked() {
        return;
    }
    let count = if phone_rules() { 1 } else { 2 };
    let measured = measure_segment(&target.url, count).await;
    let decision = {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id).filter(|s| s.generation == generation) else {
            return;
        };
        let now = s.epoch.elapsed().as_secs_f64();
        match measured {
            Some(m) => {
                info!("[LinkAdapt] {}: probe {}: {:.2} Mbit/s", stream_id, target.name, m.bps() / 1e6);
                s.gov.note_probe(rung, m.bytes, m.secs, now)
            }
            None => s.gov.note_probe(rung, 0, 0.0, now),
        }
    };
    if let Some(Decision::Switch { to, why }) = decision {
        switch_to(stream_id, to, why, generation).await;
    }
}

/// Times two whole segments of the rung playing now (the first warms the
/// connection), then lets the governor judge the trouble by the faster one.
/// A phone reads each for at most `MEASURE_READ`: on a link too weak for the
/// rung a whole segment takes many seconds, and the stream is frozen while it
/// waits.
async fn measure(stream_id: &str, why: &'static str, generation: u64) {
    let current = {
        let guard = sessions();
        guard
            .get(stream_id)
            .filter(|s| s.generation == generation)
            .and_then(|s| {
                s.gov
                    .ladder()
                    .get(s.gov.current())
                    .cloned()
                    .map(|rung| (rung, s.route.clone(), s.gov.reload_ok()))
            })
    };
    let Some((rung, route, capped)) = current else { return };
    // A parked stream downloads nothing, a measure included.
    if route.parked() {
        return;
    }
    if why == WATCH_WHY {
        watch_measure(stream_id, &rung, generation).await;
        return;
    }
    let measured = if capped {
        timed_reads(&rung.url, 2, MEASURE_READ, None).await.summary().best
    } else {
        measure_segment(&rung.url, 2).await
    };
    if let Some(m) = measured {
        info!("[LinkAdapt] {}: measured {} after {}: {:.2} Mbit/s", stream_id, rung.name, why, m.bps() / 1e6);
    } else {
        info!("[LinkAdapt] {}: {} after {}: no segment arrived", stream_id, rung.name, why);
    }
    let decision = {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id).filter(|s| s.generation == generation) else {
            return;
        };
        let now = s.epoch.elapsed().as_secs_f64();
        s.gov.note_measured(measured, why, now)
    };
    if let Some(Decision::Switch { to, why }) = decision {
        switch_to(stream_id, to, why, generation).await;
    }
}

/// The first-frame watch's measure of `rung`, the rung loading with no frame:
/// two capped reads ending by `WATCH_MEASURE_BUDGET`, judged for the load that
/// asked. A frame that arrived meanwhile, or a newer load, makes it change
/// nothing (`Governor::note_watch_measured`).
async fn watch_measure(stream_id: &str, rung: &Rung, generation: u64) {
    let Some(load_id) = sessions()
        .get(stream_id)
        .filter(|s| s.generation == generation)
        .and_then(|s| s.gov.loading())
        .map(|l| l.load_id)
    else {
        return;
    };
    let reads = timed_reads(&rung.url, 2, MEASURE_READ, Some(Instant::now() + WATCH_MEASURE_BUDGET)).await;
    let summary = reads.summary();
    match summary.best {
        Some(m) => info!(
            "[LinkAdapt] {}: {} shows no first frame: measured {:.2} Mbit/s",
            stream_id,
            rung.name,
            m.bps() / 1e6
        ),
        None => info!(
            "[LinkAdapt] {}: {} shows no first frame: no segment arrived (asked: {})",
            stream_id, rung.name, summary.asked
        ),
    }
    let decision = {
        let mut guard = sessions();
        let Some(s) = guard.get_mut(stream_id).filter(|s| s.generation == generation) else {
            return;
        };
        let now = s.epoch.elapsed().as_secs_f64();
        s.gov.note_watch_measured(&summary, load_id, now)
    };
    if let Some(Decision::Switch { to, why }) = decision {
        switch_to(stream_id, to, why, generation).await;
    }
}

/// The newest `count` whole segments a media playlist lists, oldest first:
/// each URI with how long it plays (`#EXTINF`).
fn newest_segments(playlist: &str, count: usize) -> Vec<(String, Option<f64>)> {
    let mut out: Vec<(String, Option<f64>)> = Vec::new();
    let mut dur: Option<f64> = None;
    for line in playlist.lines().map(str::trim) {
        if let Some(v) = line.strip_prefix("#EXTINF:") {
            dur = v.split(',').next().and_then(|d| d.trim().parse().ok());
        } else if !line.is_empty() && !line.starts_with('#') {
            out.push((line.to_string(), dur.take()));
        }
    }
    let skip = out.len().saturating_sub(count);
    out.split_off(skip)
}

/// Downloads the newest `count` whole segments `playlist_url` lists, one
/// after the other on the same client, and returns the fastest.
async fn measure_segment(playlist_url: &str, count: usize) -> Option<Measured> {
    let client = crate::services::http::client();
    let text = client
        .get(playlist_url)
        .timeout(Duration::from_secs(8))
        .send()
        .await
        .ok()?
        .text()
        .await
        .ok()?;
    let base = reqwest::Url::parse(playlist_url).ok()?;
    let mut best: Option<Measured> = None;
    for (uri, content_secs) in newest_segments(&text, count) {
        let Ok(url) = base.join(&uri) else { continue };
        let t0 = Instant::now();
        let fetched = async {
            client
                .get(url)
                .timeout(Duration::from_secs(10))
                .send()
                .await
                .ok()?
                .error_for_status()
                .ok()?
                .bytes()
                .await
                .ok()
        }
        .await;
        let Some(bytes) = fetched else { continue };
        let m = Measured {
            bytes: bytes.len() as u64,
            secs: t0.elapsed().as_secs_f64(),
            content_secs,
        };
        if best.is_none_or(|b| m.bps() > b.bps()) {
            best = Some(m);
        }
    }
    best
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ladder() -> Vec<Rung> {
        [("1080p60", 8_200_000), ("720p60", 3_420_000), ("480p30", 1_430_000), ("360p30", 630_000), ("160p30", 230_000)]
            .iter()
            .map(|(n, b)| Rung {
                name: n.to_string(),
                bandwidth: *b,
                url: format!("u/{n}"),
                family: "avc1".into(),
            })
            .collect()
    }

    /// A 2 s segment of `bw` bits/s downloaded at `link` bits/s.
    fn seg(bw: u64, link: f64) -> (u64, f64) {
        let bytes = bw / 8 * 2;
        (bytes, bytes as f64 * 8.0 / link)
    }

    /// A governor on the phones' rules.
    fn phone(current: usize, auto: bool) -> Governor {
        Governor::with_rules(ladder(), current, auto, Rules::Phone, 0.0)
    }

    /// A governor on the desktop's rules.
    fn desk(current: usize) -> Governor {
        Governor::with_rules(ladder(), current, true, Rules::Desktop, 0.0)
    }

    /// Feeds `n` warm 2 s segments of `bw` at `link` from `t`, two seconds
    /// apart, after spending the session's cold first sample. Returns the
    /// first decision and the time after the last sample.
    fn feed(g: &mut Governor, bw: u64, link: f64, mut t: f64, n: usize) -> (Option<Decision>, f64) {
        let (b, s) = seg(bw, link);
        if g.cold_pending {
            g.note_throughput(b, s, Some(2.0), t);
            t += 2.0;
        }
        let mut first = None;
        for _ in 0..n {
            let d = g.note_throughput(b, s, Some(2.0), t);
            first = first.or(d);
            t += 2.0;
        }
        (first, t)
    }

    // ── Phone rules: what the phones shipped (ios/v2), unchanged ──

    #[test]
    fn phone_a_fast_home_link_never_moves() {
        let mut g = phone(0, true);
        let mut t = 10.0;
        for _ in 0..300 {
            let (b, s) = seg(8_200_000, 200e6);
            assert_eq!(g.note_throughput(b, s, None, t), None);
            assert_eq!(g.tick(t), None);
            t += 2.0;
        }
        assert_eq!(g.current(), 0);
        assert_eq!(g.cushion(), 0.0);
    }

    #[test]
    fn phone_a_link_below_the_bitrate_steps_straight_to_what_fits() {
        let mut g = phone(0, true);
        let (b, s) = seg(8_200_000, 4e6);
        assert_eq!(g.note_throughput(b, s, None, 10.0), None, "one sample is not enough");
        // 4 Mbit/s * 0.7 = 2.8: 720p60 (3.42) does not fit, 480p30 does.
        assert_eq!(
            g.note_throughput(b, s, None, 12.0),
            Some(Decision::Switch { to: 2, why: "throughput below the bitrate" })
        );
    }

    #[test]
    fn phone_a_long_stall_steps_down_with_no_throughput_known() {
        let mut g = phone(0, true);
        assert_eq!(g.note_stall(1.0, false, 20.0), None);
        assert_eq!(
            g.note_stall(3.2, false, 22.0),
            Some(Decision::Switch { to: 1, why: "a long stall" })
        );
    }

    #[test]
    fn phone_two_short_stalls_in_a_minute_step_down_and_grow_the_cushion() {
        let mut g = phone(0, true);
        assert_eq!(g.note_stall(0.8, true, 20.0), None);
        assert_eq!(g.cushion(), 1.0);
        assert_eq!(
            g.note_stall(0.9, true, 50.0),
            Some(Decision::Switch { to: 1, why: "repeated stalls" })
        );
        assert_eq!(g.cushion(), 2.0);
    }

    #[test]
    fn phone_stalls_on_a_link_with_headroom_only_grow_the_cushion() {
        let mut g = phone(1, true);
        for i in 0..4 {
            let (b, s) = seg(3_420_000, 30e6);
            g.note_throughput(b, s, None, 10.0 + i as f64);
        }
        assert_eq!(g.note_stall(1.0, true, 20.0), None);
        assert_eq!(g.note_stall(5.0, true, 25.0), None);
        assert_eq!(g.current(), 1);
        assert_eq!(g.cushion(), 2.0);
    }

    #[test]
    fn phone_the_cushion_comes_back_while_playback_stays_clean() {
        let mut g = phone(0, false);
        g.note_stall(1.0, true, 10.0);
        g.note_stall(1.0, true, 12.0);
        assert_eq!(g.cushion(), 2.0);
        g.tick(12.0 + 44.0);
        assert_eq!(g.cushion(), 2.0);
        g.tick(12.0 + 45.0);
        assert_eq!(g.cushion(), 1.5);
        g.tick(12.0 + 4.0 * 45.0);
        assert_eq!(g.cushion(), 0.0);
    }

    #[test]
    fn phone_a_named_quality_never_switches() {
        let mut g = phone(0, false);
        let (b, s) = seg(8_200_000, 1e6);
        for i in 0..5 {
            assert_eq!(g.note_throughput(b, s, None, 10.0 + i as f64 * 2.0), None);
        }
        assert_eq!(g.note_stall(10.0, false, 30.0), None);
    }

    #[test]
    fn phone_switches_settle_before_the_next_decision() {
        let mut g = phone(0, true);
        g.switched(1, 20.0);
        assert_eq!(g.note_stall(5.0, false, 24.0), None);
        assert_eq!(
            g.note_stall(5.0, false, 29.0),
            Some(Decision::Switch { to: 2, why: "a long stall" })
        );
    }

    #[test]
    fn phone_steps_up_after_clean_playback_with_headroom_and_backs_off_when_it_fails() {
        let mut g = phone(0, true);
        g.switched(2, 10.0); // down to 480p30
        let mut t = 20.0;
        let mut up = None;
        while t < 200.0 && up.is_none() {
            let (b, s) = seg(1_430_000, 6e6); // 6 * 0.7 = 4.2 >= 3.42
            up = g.note_throughput(b, s, None, t);
            t += 2.0;
        }
        assert_eq!(up, Some(Decision::Switch { to: 1, why: "the link carries more" }));
        assert!(t - 10.0 >= UP_HOLD_BASE);
        g.switched(1, t);
        // It fails within the window: the next up waits twice as long.
        g.switched(2, t + 20.0);
        assert_eq!(g.up_hold, UP_HOLD_BASE * 2.0);
    }

    #[test]
    fn phone_the_parts_path_probes_before_stepping_up() {
        let mut g = phone(0, true);
        g.switched(1, 5.0);
        assert_eq!(g.tick(20.0), None);
        assert_eq!(g.tick(40.0), Some(Decision::Probe { rung: 0 }));
        assert_eq!(g.tick(41.0), None, "one probe per hold");
        let (b, s) = seg(8_200_000, 5e6);
        assert_eq!(g.note_probe(0, b, s, 42.0), None, "5 Mbit/s cannot carry the source");
        assert_eq!(g.up_hold, UP_HOLD_BASE * 2.0, "a failed probe waits longer for the next");
        assert_eq!(g.tick(42.0 + UP_HOLD_BASE + 1.0), None);
        assert_eq!(g.tick(42.0 + UP_HOLD_BASE * 2.0), Some(Decision::Probe { rung: 0 }));
        let (b, s) = seg(8_200_000, 20e6);
        assert_eq!(
            g.note_probe(0, b, s, 110.0),
            Some(Decision::Switch { to: 0, why: "the link carries more" })
        );
    }

    #[test]
    fn phone_lost_tails_count_as_trouble() {
        let mut g = phone(0, true);
        assert_eq!(g.note_tail_loss(20.0), None);
        assert_eq!(g.cushion(), 0.5);
        assert_eq!(
            g.note_tail_loss(30.0),
            Some(Decision::Switch { to: 1, why: "lost segment tails" })
        );
    }

    #[test]
    fn phone_the_bottom_rung_has_nowhere_to_go() {
        let mut g = phone(4, true);
        assert_eq!(g.note_stall(9.0, false, 20.0), None);
    }

    #[test]
    fn phone_never_moves_at_the_start_and_never_measures() {
        let mut g = phone(0, true);
        let (b, s) = seg(8_200_000, 2e6);
        g.note_throughput(b, s, None, 1.0);
        g.note_throughput(b, s, None, 2.0);
        assert_eq!(g.start_check(2.5), None);
        // Trouble on the phone steps down at once, as it always did.
        assert!(matches!(g.note_stall(4.0, false, 20.0), Some(Decision::Switch { .. })));
    }

    // ── Desktop rules: never hitch ──

    #[test]
    fn desktop_a_fast_home_link_never_moves() {
        let mut g = desk(0);
        let mut t = 10.0;
        for _ in 0..300 {
            let (b, s) = seg(8_200_000, 200e6);
            assert_eq!(g.note_throughput(b, s, Some(2.0), t), None);
            assert_eq!(g.tick(t), None);
            t += 2.0;
        }
        assert_eq!(g.current(), 0);
    }

    #[test]
    fn desktop_never_judges_cold_or_settling_samples() {
        let mut g = desk(0);
        let (b, s) = seg(8_200_000, 4e6);
        // The session's first transfer (cold), then three inside the start's
        // settle: none of them count.
        for t in [1.0, 3.0, 5.0, 7.0] {
            assert_eq!(g.note_throughput(b, s, Some(2.0), t), None);
        }
        assert!(g.warm.is_empty());
        // After it, four warm samples before anything moves.
        for t in [10.0, 12.0, 14.0] {
            assert_eq!(g.note_throughput(b, s, Some(2.0), t), None);
        }
        // 4 Mbit/s * 0.7 = 2.8: 720p60 (3.42) does not fit, 480p30 does.
        assert_eq!(
            g.note_throughput(b, s, Some(2.0), 16.0),
            Some(Decision::Switch { to: 2, why: "throughput below the bitrate" })
        );
    }

    #[test]
    fn desktop_the_first_sample_of_a_session_is_dropped_even_after_settle() {
        let mut g = desk(0);
        let (b, s) = seg(8_200_000, 4e6);
        for t in [10.0, 12.0, 14.0, 16.0] {
            assert_eq!(g.note_throughput(b, s, Some(2.0), t), None);
        }
        assert_eq!(g.warm.len(), 3, "the first was cold");
        assert!(g.note_throughput(b, s, Some(2.0), 18.0).is_some());
    }

    #[test]
    fn desktop_one_slow_sample_among_fast_ones_moves_nothing() {
        let mut g = desk(0);
        let (fb, fs) = seg(8_200_000, 20e6);
        let (sb, ss) = seg(8_200_000, 2e6);
        g.note_throughput(fb, fs, Some(2.0), 9.0); // cold
        for (i, (b, s)) in [(fb, fs), (fb, fs), (sb, ss), (fb, fs), (fb, fs)].into_iter().enumerate() {
            assert_eq!(g.note_throughput(b, s, Some(2.0), 10.0 + 2.0 * i as f64), None);
        }
        assert_eq!(g.current(), 0);
    }

    #[test]
    fn desktop_judges_the_measured_content_rate_not_the_declared_one() {
        // The rung declares 8.2 Mbit/s but its segments run at 6; the link
        // carries 8, which is 1.33x what the content needs.
        let bytes = 1_500_000u64;
        let secs = bytes as f64 * 8.0 / 8e6;
        let mut g = desk(0);
        g.note_throughput(bytes, secs, Some(2.0), 9.0); // cold
        for i in 0..6 {
            assert_eq!(g.note_throughput(bytes, secs, Some(2.0), 10.0 + 2.0 * i as f64), None);
        }
        // Judged by the declared bitrate instead, 8 < 8.2 * 1.2 would step down.
        let mut h = desk(0);
        h.note_throughput(bytes, secs, None, 9.0); // cold
        let mut moved = None;
        for i in 0..4 {
            moved = moved.or(h.note_throughput(bytes, secs, None, 10.0 + 2.0 * i as f64));
        }
        assert!(moved.is_some());
    }

    #[test]
    fn desktop_a_stall_on_a_warm_fast_link_keeps_the_rung() {
        let mut g = desk(0);
        let (_, t) = feed(&mut g, 8_200_000, 40e6, 10.0, 4);
        assert_eq!(g.note_stall(5.0, false, t), None);
        assert_eq!(g.note_stall(1.0, true, t + 1.0), None);
        assert_eq!(g.note_stall(1.0, true, t + 2.0), None);
        assert_eq!(g.current(), 0);
    }

    #[test]
    fn desktop_a_stall_with_no_warm_samples_measures_first() {
        let mut g = desk(0);
        assert_eq!(g.note_stall(1.0, false, 20.0), None, "a short stall alone is not trouble");
        assert_eq!(g.note_stall(3.5, false, 40.0), Some(Decision::Measure { why: "a long stall" }));
        // The faster of the two segments came in at 160 Mbit/s: a hiccup.
        let fast = Measured { bytes: 2_050_000, secs: 0.1, content_secs: Some(2.0) };
        assert_eq!(g.note_measured(Some(fast), "a long stall", 41.0), None);
        assert_eq!(g.current(), 0);
    }

    #[test]
    fn desktop_a_measured_link_that_cannot_carry_the_rung_steps_down() {
        let mut g = desk(0);
        assert_eq!(g.note_stall(4.0, false, 20.0), Some(Decision::Measure { why: "a long stall" }));
        // 8.2 Mbit/s of content arriving at 4 Mbit/s.
        let slow = Measured { bytes: 2_050_000, secs: 2_050_000.0 * 8.0 / 4e6, content_secs: Some(2.0) };
        assert_eq!(
            g.note_measured(Some(slow), "a long stall", 22.0),
            Some(Decision::Switch { to: 2, why: "a long stall" })
        );
        // 1.1x the content's rate is not enough headroom either.
        let mut h = desk(0);
        h.note_stall(4.0, false, 20.0);
        let tight = Measured { bytes: 2_050_000, secs: 2_050_000.0 * 8.0 / (8.2e6 * 1.1), content_secs: Some(2.0) };
        assert!(h.note_measured(Some(tight), "a long stall", 22.0).is_some());
    }

    #[test]
    fn desktop_a_measurement_that_brought_nothing_keeps_the_rung() {
        let mut g = desk(0);
        assert_eq!(g.note_stall(4.0, false, 20.0), Some(Decision::Measure { why: "a long stall" }));
        assert_eq!(g.note_measured(None, "a long stall", 30.0), None);
        // And it does not measure again inside the window: no evidence, no move.
        assert_eq!(g.note_stall(4.0, false, 32.0), None);
        assert_eq!(g.note_stall(4.0, false, 46.0), Some(Decision::Measure { why: "a long stall" }));
        assert_eq!(g.current(), 0);
    }

    #[test]
    fn desktop_lost_tails_never_step_down() {
        let mut g = desk(0);
        for t in [20.0, 25.0, 30.0, 35.0, 40.0] {
            assert_eq!(g.note_tail_loss(t), None);
        }
        assert_eq!(g.current(), 0);
        // Even on a slow link: the throughput decides that, never the tails.
        let (_, t) = feed(&mut g, 8_200_000, 4e6, 50.0, 4);
        assert_eq!(g.note_tail_loss(t), None);
        assert_eq!(g.note_tail_loss(t + 1.0), None);
    }

    #[test]
    fn desktop_holds_where_a_switch_would_reload_the_player() {
        let mut g = desk(0);
        g.set_seamless(false);
        let (d, t) = feed(&mut g, 8_200_000, 4e6, 10.0, 6);
        assert_eq!(d, None);
        assert_eq!(g.note_stall(5.0, false, t), None);
        assert_eq!(g.tick(t + 100.0), None);
        // The same evidence moves it once the switch can be spliced.
        g.set_seamless(true);
        assert!(matches!(feed(&mut g, 8_200_000, 4e6, t + 102.0, 4).0, Some(Decision::Switch { .. })));
    }

    /// The phones today: the desktop's rules, allowed to reload the player,
    /// on the low-latency path, where every switch reloads.
    fn phone_now(current: usize) -> Governor {
        let mut g = desk(current);
        g.set_reload_ok(true);
        g.set_seamless(false);
        g
    }

    #[test]
    fn phone_a_long_stall_on_the_low_latency_path_measures_and_steps_down() {
        let mut g = phone_now(0);
        assert_eq!(g.note_stall(3.5, false, 20.0), Some(Decision::Measure { why: "a long stall" }));
        // A 3 s capped read on a 3 Mbit/s link: 480p30 is what fits.
        let slow = Measured { bytes: 1_125_000, secs: 3.0, content_secs: None };
        assert_eq!(
            g.note_measured(Some(slow), "a long stall", 24.0),
            Some(Decision::Switch { to: 2, why: "a long stall" })
        );
        // A hiccup on a fast link moves nothing.
        let mut h = phone_now(0);
        h.note_stall(3.5, false, 20.0);
        let fast = Measured { bytes: 6_000_000, secs: 0.5, content_secs: None };
        assert_eq!(h.note_measured(Some(fast), "a long stall", 21.0), None);
    }

    #[test]
    fn phone_a_dying_link_goes_to_the_bottom_rung() {
        // Only 20 KB arrived in a 3 s read: under the sample floor, but the
        // read ran its whole window, so it measured the link.
        let mut g = phone_now(0);
        g.note_stall(4.0, false, 20.0);
        let dying = Measured { bytes: 20_000, secs: 3.0, content_secs: None };
        assert_eq!(
            g.note_measured(Some(dying), "a long stall", 24.0),
            Some(Decision::Switch { to: 4, why: "a long stall" })
        );
        // The desktop never trusts a read that small.
        let mut d = desk(0);
        d.note_stall(4.0, false, 20.0);
        assert_eq!(d.note_measured(Some(dying), "a long stall", 24.0), None);
    }

    #[test]
    fn phone_lost_tails_have_the_link_measured() {
        let mut g = phone_now(0);
        assert_eq!(g.note_tail_loss(20.0), None);
        assert_eq!(g.note_tail_loss(25.0), Some(Decision::Measure { why: "lost segment tails" }));
        // The broadcaster's ingest, not the link: the measure keeps the rung.
        let fast = Measured { bytes: 6_000_000, secs: 0.5, content_secs: None };
        assert_eq!(g.note_measured(Some(fast), "lost segment tails", 27.0), None);
        assert_eq!(g.current(), 0);
        // A stall and a lost tail in one minute are two troubles as well.
        let mut h = phone_now(0);
        h.note_stall(1.0, true, 20.0);
        assert_eq!(h.note_tail_loss(30.0), Some(Decision::Measure { why: "lost segment tails" }));
    }

    #[test]
    fn phone_a_reloading_step_down_may_change_codec_family() {
        let r = |name: &str, bw: u64, family: &str| Rung {
            name: name.into(),
            bandwidth: bw,
            url: format!("u/{name}"),
            family: family.into(),
        };
        // An HEVC source with only H.264 below it: the desktop has nowhere
        // seamless to go, a phone reloading anyway takes the H.264 rung.
        let lone = vec![r("1440p60", 9_000_000, "hvc1"), r("1080p60", 8_000_000, "avc1"), r("720p60", 3_400_000, "avc1")];
        let mut g = Governor::with_rules(lone, 0, true, Rules::Desktop, 0.0);
        g.set_reload_ok(true);
        g.set_seamless(false);
        g.note_stall(4.0, false, 20.0);
        let slow = Measured { bytes: 2_250_000, secs: 3.0, content_secs: None }; // 6 Mbit/s
        assert_eq!(
            g.note_measured(Some(slow), "a long stall", 24.0),
            Some(Decision::Switch { to: 2, why: "a long stall" })
        );
    }

    #[test]
    fn phone_climbs_back_by_probing_once_the_link_recovers() {
        let mut g = phone_now(0);
        g.switched(2, 10.0); // stepped down to 480p30 in a dead zone
        g.cold_pending = false;
        assert_eq!(g.tick(30.0), None, "too soon after the step down");
        assert_eq!(g.tick(45.0), Some(Decision::Probe { rung: 1 }));
        // The next rung's segment came in at 6 Mbit/s: 720p60 fits.
        let (b, s) = seg(3_420_000, 6e6);
        assert_eq!(g.note_probe(1, b, s, 46.0), Some(Decision::Switch { to: 1, why: "the link carries more" }));
    }

    #[test]
    fn phone_a_tile_still_never_moves() {
        let mut g = phone_now(0);
        g.set_tile(true);
        assert_eq!(g.note_stall(9.0, false, 20.0), None);
        assert_eq!(g.note_tail_loss(21.0), None);
        assert_eq!(g.note_tail_loss(22.0), None);
    }

    #[test]
    fn desktop_a_tile_never_moves_its_own_rung() {
        let mut g = desk(0);
        g.set_tile(true);
        let (d, t) = feed(&mut g, 8_200_000, 2e6, 10.0, 8);
        assert_eq!(d, None);
        assert_eq!(g.note_stall(9.0, false, t), None);
        assert_eq!(g.start_check(t), None);
    }

    #[test]
    fn desktop_steps_down_only_inside_the_codec_family() {
        let r = |name: &str, bw: u64, family: &str| Rung {
            name: name.into(),
            bandwidth: bw,
            url: format!("u/{name}"),
            family: family.into(),
        };
        let mixed = vec![
            r("1440p60", 9_000_000, "hvc1"),
            r("1080p60h", 5_000_000, "hvc1"),
            r("1080p60", 8_000_000, "avc1"),
            r("720p60", 3_400_000, "avc1"),
        ];
        let mut g = Governor::with_rules(mixed.clone(), 0, true, Rules::Desktop, 0.0);
        let (d, _) = feed(&mut g, 9_000_000, 4e6, 10.0, 4);
        assert_eq!(d, Some(Decision::Switch { to: 1, why: "throughput below the bitrate" }));
        // An HEVC source with nothing else HEVC below it has nowhere seamless to go.
        let lone = vec![mixed[0].clone(), mixed[2].clone(), mixed[3].clone()];
        let mut h = Governor::with_rules(lone, 0, true, Rules::Desktop, 0.0);
        assert_eq!(feed(&mut h, 9_000_000, 2e6, 10.0, 6).0, None);
    }

    #[test]
    fn desktop_steps_up_with_room_and_never_alternates() {
        let mut g = desk(0);
        g.switched(2, 10.0); // on 480p30
        g.cold_pending = false;
        let mut t = 20.0;
        let mut up = None;
        while t < 200.0 && up.is_none() {
            let (b, s) = seg(1_430_000, 6e6); // 6 * 0.7 = 4.2 >= 3.42
            up = g.note_throughput(b, s, Some(2.0), t);
            t += 2.0;
        }
        assert_eq!(up, Some(Decision::Switch { to: 1, why: "the link carries more" }));
        g.switched(1, t);
        // The same 6 Mbit/s carries 720p60 with 1.75x to spare and cannot reach
        // the source: nothing moves either way for minutes.
        for _ in 0..150 {
            let (b, s) = seg(3_420_000, 6e6);
            assert_eq!(g.note_throughput(b, s, Some(2.0), t), None);
            assert_eq!(g.tick(t), None);
            t += 2.0;
        }
        assert_eq!(g.current(), 1);
    }

    #[test]
    fn desktop_a_weak_start_picks_the_rung_that_fits_before_the_first_frame() {
        // The parts origin's two backfill segments of 8.2 Mbit/s content, both
        // at 4 Mbit/s: 4 * 0.7 = 2.8 carries 480p30 (1.43), not 720p60.
        let mut g = desk(0);
        let (b, s) = seg(8_200_000, 4e6);
        g.note_throughput(b, s, Some(2.0), 1.0);
        g.note_throughput(b, s, Some(2.0), 2.0);
        assert_eq!(g.start_check(2.5), Some(2));
        // Made once: later evidence goes to the running rules.
        assert_eq!(g.start_check(3.0), None);
    }

    #[test]
    fn desktop_a_healthy_start_keeps_the_top_even_after_one_slow_cold_download() {
        let mut g = desk(0);
        let (b, cold) = seg(8_200_000, 3e6);
        let (_, warm) = seg(8_200_000, 270e6);
        g.note_throughput(b, cold, Some(2.0), 1.0);
        g.note_throughput(b, warm, Some(2.0), 2.0);
        assert_eq!(g.start_check(2.5), None);
        // One download is not enough to move at all.
        let mut h = desk(0);
        h.note_throughput(b, cold, Some(2.0), 1.0);
        assert!(h.start_wants_samples(), "the start pick downloads its own");
        assert_eq!(h.start_check(2.5), None);
    }

    #[test]
    fn desktop_a_borderline_start_keeps_the_top() {
        // 7 Mbit/s for 8.2 Mbit/s of content: 85%, above the 80% bar.
        let mut g = desk(0);
        let (b, s) = seg(8_200_000, 7e6);
        g.note_throughput(b, s, Some(2.0), 1.0);
        g.note_throughput(b, s, Some(2.0), 2.0);
        assert_eq!(g.start_check(2.5), None);
        // Judged by what the content measurably runs at: 6 Mbit/s of real
        // content (declared 8.2) arriving at 5.5 is 92% of it.
        let mut h = desk(0);
        let bytes = 1_500_000u64;
        let secs = bytes as f64 * 8.0 / 5.5e6;
        h.note_throughput(bytes, secs, Some(2.0), 1.0);
        h.note_throughput(bytes, secs, Some(2.0), 2.0);
        assert_eq!(h.start_check(2.5), None);
    }

    #[test]
    fn desktop_the_start_pick_runs_where_later_switches_hold_but_never_for_a_tile() {
        let (b, s) = seg(8_200_000, 2e6);
        let mut g = desk(0);
        g.set_seamless(false); // the parts path: no seamless switch after the start
        g.note_throughput(b, s, Some(2.0), 1.0);
        g.note_throughput(b, s, Some(2.0), 2.0);
        // 2 * 0.7 = 1.4: 360p30 (0.63) is the best that fits, any family.
        assert_eq!(g.start_check(2.5), Some(3));
        let mut t = desk(0);
        t.set_tile(true);
        t.note_throughput(b, s, Some(2.0), 1.0);
        t.note_throughput(b, s, Some(2.0), 2.0);
        assert!(!t.start_wants_samples());
        assert_eq!(t.start_check(2.5), None);
        let mut p = phone(0, true);
        p.note_throughput(b, s, None, 1.0);
        p.note_throughput(b, s, None, 2.0);
        assert_eq!(p.start_check(2.5), None, "the phones never move here");
    }

    #[test]
    fn desktop_a_hold_is_logged_once_per_episode() {
        let mut g = desk(0);
        g.set_seamless(false);
        let (d, t) = feed(&mut g, 8_200_000, 4e6, 10.0, 6);
        assert_eq!(d, None);
        assert_eq!(g.holding(), Some("a switch here would reload the player"));
        // Still held: the episode is not logged again.
        g.held = Some("a switch here would reload the player");
        assert_eq!(g.note_stall(5.0, false, t), None);
        assert_eq!(g.holding(), Some("a switch here would reload the player"));
        // The switch becomes seamless: it moves, and the episode ends.
        g.set_seamless(true);
        assert!(matches!(feed(&mut g, 8_200_000, 4e6, t + 2.0, 4).0, Some(Decision::Switch { .. })));
        assert_eq!(g.holding(), None);
        // A healthy held stream logs nothing.
        let mut h = desk(0);
        h.set_seamless(false);
        assert_eq!(feed(&mut h, 8_200_000, 40e6, 10.0, 6).0, None);
        assert_eq!(h.holding(), None);
    }

    #[test]
    fn desktop_probes_the_next_rung_when_it_has_no_samples() {
        let mut g = desk(0);
        g.switched(1, 5.0);
        assert_eq!(g.tick(20.0), None);
        assert_eq!(g.tick(40.0), Some(Decision::Probe { rung: 0 }));
        let (b, s) = seg(8_200_000, 5e6);
        assert_eq!(g.note_probe(0, b, s, 42.0), None);
        assert_eq!(g.up_hold, UP_HOLD_BASE * 2.0);
    }

    /// A route that reports itself parked.
    struct Parked;

    impl Route for Parked {
        fn switch(&self, _to: Rung, _same_decoder: bool) -> SwitchFuture {
            Box::pin(async { Ok(None) })
        }

        fn player_measures_link(&self) -> bool {
            false
        }

        fn parked(&self) -> bool {
            true
        }
    }

    #[test]
    fn a_parked_route_yields_no_decision_from_tick() {
        let route: Arc<dyn Route> = Arc::new(Parked);
        assert!(route.parked());
        assert!(!Still.parked(), "a route is not parked unless it says so");
        let mut g = desk(0);
        g.switched(1, 5.0);
        assert_eq!(tick_unless_parked(route.parked(), &mut g, 40.0), None);
        // The same look on a route that is not parked would probe.
        assert_eq!(tick_unless_parked(Still.parked(), &mut g, 40.0), Some(Decision::Probe { rung: 0 }));
    }

    #[test]
    fn a_parked_route_gets_no_probe_under_either_rule_set() {
        let parked: Arc<dyn Route> = Arc::new(Parked);
        let moving: Arc<dyn Route> = Arc::new(Still);

        let mut p = phone(0, true);
        p.switched(1, 5.0);
        p.set_parked(parked.parked());
        assert_eq!(p.decide_phone(40.0), None, "a parked phone stream is not probed");
        p.set_parked(moving.parked());
        assert_eq!(p.decide_phone(40.0), Some(Decision::Probe { rung: 0 }));

        let mut d = desk(0);
        d.switched(1, 5.0);
        d.set_parked(parked.parked());
        assert_eq!(d.decide_desktop(40.0), None, "a parked desktop stream is not probed");
        d.set_parked(moving.parked());
        assert_eq!(d.decide_desktop(40.0), Some(Decision::Probe { rung: 0 }));
    }

    #[test]
    fn desktop_the_bottom_rung_has_nowhere_to_go() {
        let mut g = desk(4);
        let (d, _) = feed(&mut g, 230_000, 50_000.0, 10.0, 6);
        assert_eq!(d, None);
    }

    // ── The runtime half ──

    /// A route that applies nothing; these tests only read the decisions.
    struct Still;

    impl Route for Still {
        fn switch(&self, _to: Rung, _same_decoder: bool) -> SwitchFuture {
            Box::pin(async { Ok(None) })
        }

        fn player_measures_link(&self) -> bool {
            false
        }
    }

    /// A whole-segment route whose player times the link; `ads` says an ad
    /// is playing.
    struct Direct {
        ads: bool,
    }

    impl Route for Direct {
        fn switch(&self, _to: Rung, _same_decoder: bool) -> SwitchFuture {
            Box::pin(async { Ok(None) })
        }

        fn player_measures_link(&self) -> bool {
            true
        }

        fn seamless(&self) -> bool {
            true
        }

        fn segment_secs(&self) -> Option<f64> {
            Some(TWITCH_SEGMENT_SECS)
        }

        fn ads_playing(&self) -> bool {
            self.ads
        }
    }

    /// A session well past its start (settled and warm), on `route`.
    fn settled_session(id: &str, route: Arc<dyn Route>) {
        let mut gov = Governor::with_rules(ladder(), 0, true, Rules::Desktop, 0.0);
        gov.cold_pending = false;
        let epoch = Instant::now().checked_sub(Duration::from_secs(60)).unwrap_or_else(Instant::now);
        sessions().insert(
            id.to_string(),
            Session {
                gov,
                epoch,
                generation: 0,
                applying: false,
                last_cushion_sent: 0.0,
                route,
                last_cc: None,
                wake: Arc::new(tokio::sync::Notify::new()),
            },
        );
    }

    fn warm_count(id: &str) -> usize {
        sessions().get(id).map_or(0, |s| s.gov.warm.len())
    }

    /// A seamless route that counts the switches it is asked to apply; `parked`
    /// says whether it reports itself parked.
    struct Counting {
        parked: bool,
        switches: Arc<AtomicU64>,
    }

    impl Route for Counting {
        fn switch(&self, _to: Rung, _same_decoder: bool) -> SwitchFuture {
            self.switches.fetch_add(1, Ordering::SeqCst);
            Box::pin(async { Ok(None) })
        }

        fn player_measures_link(&self) -> bool {
            false
        }

        fn seamless(&self) -> bool {
            true
        }

        fn parked(&self) -> bool {
            self.parked
        }
    }

    #[test]
    fn a_parked_route_is_never_probed_or_switched() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();

        let parked_id = "test-parked-route";
        let parked_switches = Arc::new(AtomicU64::new(0));
        settled_session(
            parked_id,
            Arc::new(Counting { parked: true, switches: parked_switches.clone() }),
        );
        rt.block_on(probe(parked_id, 0, 0));
        assert!(
            sessions().get(parked_id).unwrap().gov.last_probe.is_none(),
            "a parked stream is not probed"
        );
        rt.block_on(switch_to(parked_id, 1, "test", 0));
        assert_eq!(parked_switches.load(Ordering::SeqCst), 0, "a parked stream is not switched");
        end(parked_id);

        // The same call on a route that is not parked does switch.
        let live_id = "test-unparked-route";
        let live_switches = Arc::new(AtomicU64::new(0));
        settled_session(
            live_id,
            Arc::new(Counting { parked: false, switches: live_switches.clone() }),
        );
        rt.block_on(switch_to(live_id, 1, "test", 0));
        assert_eq!(live_switches.load(Ordering::SeqCst), 1);
        end(live_id);
    }

    /// A seamless route whose relay is parked only once the switch is
    /// attempted: it refuses with the parked error.
    struct Refusing {
        attempts: Arc<AtomicU64>,
    }

    impl Route for Refusing {
        fn switch(&self, _to: Rung, _same_decoder: bool) -> SwitchFuture {
            self.attempts.fetch_add(1, Ordering::SeqCst);
            Box::pin(async { Err(anyhow::Error::new(RelayParked)) })
        }

        fn player_measures_link(&self) -> bool {
            false
        }

        fn seamless(&self) -> bool {
            true
        }
    }

    #[test]
    fn a_refused_switch_is_not_recorded() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();
        let id = "test-refused-switch";
        let attempts = Arc::new(AtomicU64::new(0));
        settled_session(id, Arc::new(Refusing { attempts: attempts.clone() }));
        let (current, last_switch, up_hold) = {
            let guard = sessions();
            let gov = &guard.get(id).unwrap().gov;
            (gov.current(), gov.last_switch, gov.up_hold)
        };

        let outcome = rt.block_on(switch_to(id, 1, "test", 0));

        assert_eq!(attempts.load(Ordering::SeqCst), 1, "the switch was attempted");
        assert_eq!(outcome, SwitchOutcome::RefusedByPark, "the refusal was read as a park");
        let guard = sessions();
        let gov = &guard.get(id).unwrap().gov;
        assert_eq!(gov.current(), current, "the rung is unchanged");
        assert_eq!(gov.last_switch, last_switch, "no switch is recorded");
        assert_eq!(gov.up_hold, up_hold, "no back-off follows");
        drop(guard);
        end(id);
    }

    #[test]
    fn the_park_refusal_is_recognized_through_context() {
        use anyhow::Context;

        let plain = anyhow::Error::new(RelayParked);
        assert!(refused_by_park(&plain));
        assert_eq!(plain.to_string(), "parked");

        let wrapped = Err::<(), _>(anyhow::Error::new(RelayParked)).context("x").unwrap_err();
        assert_eq!(wrapped.to_string(), "x");
        assert!(refused_by_park(&wrapped), "context does not hide the park");

        assert!(!refused_by_park(&anyhow::anyhow!("parked")), "the word alone is not the type");
        assert!(!refused_by_park(&anyhow::anyhow!("boom").context("x")));
    }

    #[test]
    fn a_parked_stream_is_not_probed_or_measured() {
        // The governor's own look: a parked stream makes no probe.
        let mut g = desk(0);
        g.switched(1, 5.0);
        g.set_parked(true);
        assert_eq!(g.tick(40.0), None, "a parked stream is not probed");
        g.set_parked(false);
        assert_eq!(g.tick(40.0), Some(Decision::Probe { rung: 0 }));

        // The runtime's measure: a parked route returns before any download.
        let rt = tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();
        let id = "test-parked-measure";
        settled_session(
            id,
            Arc::new(Counting { parked: true, switches: Arc::new(AtomicU64::new(0)) }),
        );
        rt.block_on(measure(id, "test", 0));
        assert!(
            sessions().get(id).unwrap().gov.last_measure.is_none(),
            "a parked stream is not measured"
        );
        end(id);
    }

    #[test]
    fn a_start_overtaken_by_a_newer_one_cannot_move_it() {
        // Two starts of one stream overlap (a named start, then an Auto swap a
        // moment later). The older start's check must not restart the relay
        // the newer start is already serving, and a cold start moves nothing.
        let id = "test-overtaken-start";
        begin_ladder(id, ladder(), 0, true, Arc::new(Still));
        let older = generation(id);
        begin_ladder(id, ladder(), 0, true, Arc::new(Still));
        let newer = generation(id);
        assert_ne!(older, newer);
        // Any id but the solo player's starts as a tile, which never gets a
        // start pick: play the solo player's part without touching its session.
        sessions().get_mut(id).unwrap().gov.set_tile(false);
        let (b, s) = seg(8_200_000, 2e6);
        note_throughput(id, b, s);
        note_throughput(id, b, s);
        assert!(start_check(id, older).is_none(), "the older start moved the newer stream");
        assert_eq!(
            start_check(id, newer).map(|r| r.name),
            Some("360p30".to_string()),
            "the start it owns is picked"
        );
        end(id);
    }

    #[test]
    fn ad_segments_and_the_first_of_a_new_run_are_left_out() {
        let (b, s) = seg(8_200_000, 40e6);
        let ads = "test-ad-segments";
        settled_session(ads, Arc::new(Direct { ads: true }));
        note_player_segment(ads, b, s, Some(2.0), Some(0));
        note_player_segment(ads, b, s, Some(2.0), Some(0));
        assert_eq!(warm_count(ads), 0);
        end(ads);

        let runs = "test-discontinuity-runs";
        settled_session(runs, Arc::new(Direct { ads: false }));
        note_player_segment(runs, b, s, Some(2.0), Some(3));
        note_player_segment(runs, b, s, Some(2.0), Some(3));
        assert_eq!(warm_count(runs), 2);
        // A discontinuity: its first segment is dropped, the next counts.
        note_player_segment(runs, b, s, Some(2.0), Some(4));
        assert_eq!(warm_count(runs), 2);
        note_player_segment(runs, b, s, Some(2.0), Some(4));
        assert_eq!(warm_count(runs), 3);
        end(runs);
    }

    #[test]
    fn only_a_download_that_ran_alone_counts() {
        let id = "test-overlapping-transfers";
        // Alone: in and out with nothing else running.
        let a = begin_transfer(id);
        assert!(a.alone_at_start);
        let mut a = a;
        assert!(a.close());
        // Two overlapping: neither ran alone.
        let mut b = begin_transfer(id);
        let mut c = begin_transfer(id);
        assert!(!c.close(), "it began while another ran");
        assert!(!b.close(), "another began while it ran");
        // A dropped transfer leaves the count, so the next one is alone again.
        drop(begin_transfer(id));
        let mut d = begin_transfer(id);
        assert!(d.close());
    }

    #[test]
    fn newest_segments_reads_the_tail_of_the_playlist_with_lengths() {
        let pl = "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:9\n#EXTINF:2.000,live\na.ts\n#EXTINF:2.000,live\nb.ts\n\
                  #EXTINF:1.700,live\nc.ts\n#EXT-X-TWITCH-PREFETCH:https://cdn/d.ts\n";
        assert_eq!(
            newest_segments(pl, 2),
            vec![("b.ts".to_string(), Some(2.0)), ("c.ts".to_string(), Some(1.7))]
        );
        assert_eq!(newest_segments(pl, 9).len(), 3);
        assert!(newest_segments("#EXTM3U\n", 2).is_empty());
    }

    #[test]
    fn the_codec_family_is_the_video_entry_wherever_it_sits() {
        assert_eq!(codec_family(Some("avc1.64002A,mp4a.40.2")), "avc1");
        assert_eq!(codec_family(Some("mp4a.40.2,avc1.64002A")), "avc1");
        assert_eq!(codec_family(Some("mp4a.40.2, hvc1.1.2.L150")), "hvc1");
        assert_eq!(codec_family(Some("ec-3,av01.0.08M.08")), "av01");
        assert_eq!(codec_family(Some("mp4a.40.2")), "");
        assert_eq!(codec_family(None), "");
    }

    #[test]
    fn the_pick_keeps_its_name_against_a_richer_twin() {
        use crate::services::twitch_resolver::Variant;
        let v = |url: &str, bw: u64, codecs: &str| Variant {
            name: "1080p60".into(),
            group_id: url.into(),
            width: None,
            height: Some(1080),
            fps: None,
            codecs: Some(codecs.into()),
            bandwidth: Some(bw),
            url: url.into(),
        };
        let variants = vec![
            v("u/h264", 8_000_000, "avc1.64002A,mp4a.40.2"),
            v("u/hevc", 6_000_000, "hvc1.1.2.L150,mp4a.40.2"),
            Variant { name: "720p60".into(), height: Some(720), ..v("u/720", 3_400_000, "avc1.4D401F") },
        ];
        let (rungs, cur) = ladder_from(&variants, "u/hevc");
        assert_eq!(rungs[cur].url, "u/hevc", "the resolver chose HEVC; the ladder keeps it");
        assert_eq!(rungs.len(), 2);
    }

    #[test]
    fn a_provider_ladder_is_named_and_estimates_missing_bitrates() {
        use crate::services::providers::source::PlaybackQuality;
        let q = |name: &str, h: u32, w: u32, bw: Option<u64>, url: &str| PlaybackQuality {
            name: name.into(),
            url: url.into(),
            width: Some(w),
            height: Some(h),
            fps: Some(60.0),
            bandwidth: bw,
        };
        let qualities = vec![
            q("2160p60", 2160, 3840, Some(0), ""),
            q("1440p60", 1440, 2560, None, ""),
            q("1080p60", 1080, 1920, Some(6_000_000), "https://yt/1080.m3u8"),
            q("720p60", 720, 1280, Some(3_000_000), "https://yt/720.m3u8"),
            PlaybackQuality { height: None, ..q("audio_only", 0, 0, Some(128_000), "https://yt/a.m3u8") },
        ];
        let (rungs, cur) = ladder_from_qualities(&qualities, "2160p60");
        let names: Vec<_> = rungs.iter().map(|r| r.name.as_str()).collect();
        assert_eq!(names, ["2160p60", "1440p60", "1080p60", "720p60"]);
        assert_eq!(cur, 0);
        assert!(rungs[0].bandwidth > rungs[1].bandwidth && rungs[1].bandwidth > 6_000_000);
        assert_eq!(rungs[2].url, "https://yt/1080.m3u8", "URLs come back without the name key");
        assert_eq!(rungs[0].url, "");
        let (rungs, cur) = ladder_from_qualities(&qualities, "1080p60");
        assert_eq!((rungs.len(), cur), (2, 0));
        assert!(ladder_from_qualities(&qualities, "480p").0.is_empty());
    }

    #[test]
    fn a_missing_width_follows_the_ladders_shape() {
        assert_eq!(fallback_width(1080, false), 1920);
        assert_eq!(fallback_width(1280, true), 720);
        use crate::services::providers::source::PlaybackQuality;
        let q = |name: &str, w: Option<u32>, h: u32, bw: Option<u64>| PlaybackQuality {
            name: name.into(),
            url: format!("https://p/{name}.m3u8"),
            width: w,
            height: Some(h),
            fps: Some(30.0),
            bandwidth: bw,
        };
        // A portrait ladder whose middle rung lists no width or bitrate: its
        // estimate is a quarter of the area, as a 9:16 rung, not a 16:9 one.
        let qualities = vec![
            q("1920p", Some(1080), 1920, Some(6_000_000)),
            q("1280p", None, 1280, None),
            q("852p", Some(480), 852, Some(1_000_000)),
        ];
        let (rungs, _) = ladder_from_qualities(&qualities, "1920p");
        let mid = rungs.iter().find(|r| r.name == "1280p").expect("estimated rung");
        let area = (720.0 * 1280.0) / (1080.0 * 1920.0);
        assert_eq!(mid.bandwidth, (6_000_000f64 * f64::powf(area, 0.75)) as u64);
    }

    #[test]
    fn every_step_of_a_vertical_session_is_a_portrait_rung() {
        use crate::services::twitch_view::{narrow, tests::fixture, View};
        let tall = crate::services::twitch_resolver::parse_master(&narrow(&fixture("dual_v2"), View::Vertical));
        let (rungs, cur) = ladder_from(&tall, "https://v2.example/1080p60-portrait.m3u8");
        assert_eq!(cur, 0);
        assert_eq!(rungs.len(), 5);
        assert!(rungs.iter().all(|r| r.url.contains("-portrait")), "{rungs:?}");
    }

    #[test]
    fn a_remembered_link_starts_below_the_rung_it_could_not_hold() {
        let l = ladder();
        assert_eq!(start_rung(&l, 0, None), 0);
        assert_eq!(start_rung(&l, 0, Some(8_200_000)), 1);
        assert_eq!(start_rung(&l, 0, Some(3_420_000)), 2);
        assert_eq!(start_rung(&l, 2, Some(8_200_000)), 2);
        assert_eq!(start_rung(&l, 0, Some(100)), 4);
    }

    #[test]
    fn the_ladder_never_climbs_above_the_pick_and_skips_audio() {
        use crate::services::twitch_resolver::Variant;
        let v = |name: &str, h: u32, bw: u64, codecs: &str| Variant {
            name: name.into(),
            group_id: name.into(),
            width: None,
            height: Some(h),
            fps: None,
            codecs: Some(codecs.into()),
            bandwidth: Some(bw),
            url: format!("u/{name}"),
        };
        let variants = vec![
            v("1440p60", 1440, 9_000_000, "hvc1.1.2.L150,mp4a.40.2"),
            v("1080p60", 1080, 8_000_000, "avc1.64002A,mp4a.40.2"),
            v("720p60", 720, 3_400_000, "avc1.4D401F,mp4a.40.2"),
            v("480p30", 480, 1_400_000, "avc1.4D401F,mp4a.40.2"),
            Variant { height: None, codecs: Some("mp4a.40.2".into()), ..v("audio_only", 0, 160_000, "") },
        ];
        let (rungs, cur) = ladder_from(&variants, "u/1080p60");
        let names: Vec<_> = rungs.iter().map(|r| r.name.as_str()).collect();
        assert_eq!(names, ["1080p60", "720p60", "480p30"]);
        assert_eq!(cur, 0);
        let (rungs, cur) = ladder_from(&variants, "u/720p60");
        assert_eq!(rungs.len(), 2);
        assert_eq!(cur, 0);
        let (rungs, _) = ladder_from(&variants, "u/1440p60");
        let families: Vec<_> = rungs.iter().map(|r| r.family.as_str()).collect();
        assert_eq!(families, ["hvc1", "avc1", "avc1", "avc1"], "an HEVC pick steps down into H.264");
        assert!(ladder_from(&variants, "u/missing").0.is_empty());
    }

    // ── Phone Auto on a weak link: the start, the memory, the first-frame watch ──

    /// The landscape ladder of a real Twitch master (`dual_v2.m3u8`), picked at 1080p60.
    fn real_ladder() -> Vec<Rung> {
        let master = include_str!("fixtures/twitch_view/dual_v2.m3u8");
        let variants: Vec<_> = crate::services::twitch_resolver::parse_master(master)
            .into_iter()
            .filter(|v| !v.url.contains("portrait"))
            .collect();
        let (rungs, cur) = ladder_from(&variants, "https://v2.example/1080p60.m3u8");
        assert_eq!(cur, 0);
        rungs
    }

    #[test]
    fn cellular_starts_at_720p60_on_a_real_ladder_and_wifi_at_the_pick() {
        let l = real_ladder();
        assert_eq!(l[0].bandwidth, 7_635_509, "1080p60 first");
        let cell = phone_start_rung(&l, 0, NetKind::Cellular, None, None);
        assert_eq!(l[cell].bandwidth, 3_233_003, "720p60 (3.23 Mbit/s) fits under the cellular cap");
        assert_eq!(phone_start_rung(&l, 0, NetKind::Wifi, None, None), 0);
        assert_eq!(phone_start_rung(&l, 0, NetKind::Unknown, None, None), 0);
        // A remembered ceiling wins when it is lower.
        let low = phone_start_rung(&l, 0, NetKind::Cellular, Some(l[1].bandwidth), None);
        assert_eq!(l[low].bandwidth, 1_340_210, "480p30");
        // Cellular that held 1080p60 lately starts there again (a channel switch, a pivot).
        assert_eq!(phone_start_rung(&l, 0, NetKind::Cellular, None, Some(l[0].bandwidth)), 0);
        // Never above the pick.
        assert_eq!(phone_start_rung(&l, 2, NetKind::Cellular, None, Some(l[0].bandwidth)), 2);
    }

    #[test]
    fn what_a_network_learned_is_kept_per_kind_and_forgotten_after_ten_minutes() {
        let mut memory = HashMap::new();
        let t0 = Instant::now();
        learn(&mut memory, NetKind::Cellular, Learned::Ceiling(3_000_000), t0);
        learn(&mut memory, NetKind::Cellular, Learned::Proven(1_300_000), t0);
        assert_eq!(recall(&mut memory, NetKind::Cellular, t0), (Some(3_000_000), Some(1_300_000)));
        assert_eq!(recall(&mut memory, NetKind::Wifi, t0), (None, None), "a cellular lesson never caps Wi-Fi");
        // A lift raises the ceiling, never lowers it, and never makes one.
        learn(&mut memory, NetKind::Cellular, Learned::Lifted(Some(7_000_000)), t0);
        assert_eq!(recall(&mut memory, NetKind::Cellular, t0).0, Some(7_000_000));
        learn(&mut memory, NetKind::Cellular, Learned::Lifted(Some(1_000_000)), t0);
        assert_eq!(recall(&mut memory, NetKind::Cellular, t0).0, Some(7_000_000));
        learn(&mut memory, NetKind::Wifi, Learned::Lifted(Some(1_000_000)), t0);
        assert_eq!(recall(&mut memory, NetKind::Wifi, t0).0, None);
        // A climb that held to the top removes the ceiling; the held rung stays.
        learn(&mut memory, NetKind::Cellular, Learned::Lifted(None), t0);
        assert_eq!(recall(&mut memory, NetKind::Cellular, t0), (None, Some(1_300_000)));
        let later = t0 + REMEMBER_FOR + Duration::from_secs(1);
        assert_eq!(recall(&mut memory, NetKind::Cellular, later), (None, None));
    }

    #[test]
    fn a_session_files_only_what_it_learned_under_the_network_it_learned_it_on() {
        let mut g = phone_now(0);
        g.set_kind(NetKind::Cellular);
        // Plays with no switch: nothing to write, so nothing earlier is erased.
        assert_eq!(g.tick(5.0), None);
        assert!(g.take_lessons().is_empty());
        // A fall on cellular, then the session ends on Wi-Fi: the lesson is cellular's.
        g.switched(1, 10.0);
        g.set_kind(NetKind::Wifi);
        assert_eq!(g.take_lessons(), vec![(NetKind::Cellular, Learned::Ceiling(8_200_000))]);
        // The start pick's own move is a guess, never a lesson.
        let mut s = phone_now(0);
        s.start_moved(1, 2.0);
        assert!(s.take_lessons().is_empty());
        assert_eq!(s.ceiling(), None);
    }

    #[test]
    fn a_held_climb_lifts_the_ceiling_and_a_held_rung_is_proven() {
        let mut g = phone_now(0);
        g.set_kind(NetKind::Cellular);
        g.switched(1, 10.0); // fell from 1080p60
        g.take_lessons();
        g.switched(0, 50.0); // climbed back
        g.tick(51.0);
        assert!(g.take_lessons().is_empty(), "not held yet");
        g.tick(112.0);
        assert_eq!(
            g.take_lessons(),
            vec![(NetKind::Cellular, Learned::Proven(8_200_000)), (NetKind::Cellular, Learned::Lifted(None))]
        );
        assert_eq!(g.ceiling(), None);
        // Counted once per rung.
        g.tick(200.0);
        assert!(g.take_lessons().is_empty());

        // A climb that fell again within the minute lifts nothing.
        let mut f = phone_now(1);
        f.switched(0, 0.0);
        f.tick(1.0);
        f.switched(1, 30.0);
        f.take_lessons();
        f.tick(31.0);
        f.tick(95.0);
        assert_eq!(f.take_lessons(), vec![(NetKind::Unknown, Learned::Proven(3_420_000))], "held, but not climbed to");

        // Time parked or across a change of network proves nothing.
        let mut p = phone_now(1);
        p.tick(0.0);
        p.set_parked(true);
        p.tick(30.0);
        p.set_parked(false);
        p.tick(40.0);
        p.tick(90.0);
        assert!(p.take_lessons().is_empty(), "the hold restarted at 40 s");
        p.set_kind(NetKind::Cellular);
        p.tick(101.0);
        assert!(p.take_lessons().is_empty(), "the hold restarted on the new network");
    }

    #[test]
    fn a_phone_start_judges_thin_evidence_and_the_desktop_keeps_its_rule() {
        // Nothing arrived from reads that were asked: one rung down, never a lesson.
        let mut g = phone_now(0);
        g.note_start_reads(true, false);
        assert_eq!(g.start_check(0.0), Some(1));
        // Reads that could not be asked are no evidence.
        let mut n = phone_now(0);
        n.note_start_reads(false, false);
        assert_eq!(n.start_check(0.0), None);
        // A tiny segment that arrived whole is a fine link, not a missing sample.
        let mut w = phone_now(3);
        w.note_start_reads(true, true);
        assert_eq!(w.start_check(0.0), None);
        // One sample is judged: a fast one keeps, a slow one picks the fit.
        let mut fast = phone_now(0);
        let (b, s) = seg(8_200_000, 40e6);
        fast.note_start_capped_sample(Measured { bytes: b, secs: s, content_secs: Some(2.0) });
        assert_eq!(fast.start_check(0.0), None);
        let mut slow = phone_now(0);
        slow.note_start_capped_sample(Measured { bytes: 400_000, secs: 1.5, content_secs: Some(2.0 * 400_000.0 / 2_050_000.0) });
        assert_eq!(slow.start_check(0.0), Some(2), "2.1 Mbit/s starts on 480p30");
        // The desktop still needs two samples and moves on none.
        let mut d = desk(0);
        d.note_start_reads(true, false);
        d.note_start_sample(Measured { bytes: 375_000, secs: 1.5, content_secs: None });
        assert_eq!(d.start_check(0.0), None);
    }

    #[test]
    fn a_capped_small_start_read_counts_on_a_phone_only() {
        let small = Measured { bytes: 40_000, secs: 1.5, content_secs: None };
        let mut p = phone_now(0);
        p.note_start_capped_sample(small);
        assert_eq!(p.start_check(0.0), Some(4), "0.2 Mbit/s starts at the bottom");
        let mut d = desk(0);
        d.note_start_capped_sample(small);
        d.note_start_capped_sample(small);
        assert_eq!(d.start_check(0.0), None, "the desktop keeps its 64 KB floor");
        // A relay download of zero bytes is never a sample, on a phone either.
        let mut z = phone_now(0);
        z.note_throughput(0, 9.0, None, 0.0);
        z.note_throughput(0, 9.0, None, 0.0);
        assert!(z.start_samples.is_empty());
    }

    #[test]
    fn the_watch_measures_a_load_with_no_frame_after_six_seconds() {
        let mut g = phone_now(0);
        assert!(g.note_load(1, 10.0));
        assert_eq!(g.start_watch(15.9), None);
        assert_eq!(g.start_watch(16.0), Some(Decision::Measure { why: WATCH_WHY }));
        assert_eq!(g.start_watch(17.0), None, "at most once per wait");
        assert_eq!(g.start_watch(22.0), Some(Decision::Measure { why: WATCH_WHY }));
        // A frame ends it; a frame of an older load does not.
        g.note_first_frame(0);
        assert!(g.loading().is_some());
        g.note_first_frame(1);
        assert_eq!(g.loading(), None);
        assert_eq!(g.start_watch(40.0), None);

        // Never for a named pick, a tile, a parked stream, or the desktop.
        let mut named = phone_now(0);
        named.auto = false;
        assert!(!named.note_load(1, 0.0));
        let mut tile = phone_now(0);
        tile.set_tile(true);
        assert!(!tile.note_load(1, 0.0));
        let mut parked = phone_now(0);
        parked.note_load(1, 0.0);
        parked.set_parked(true);
        assert_eq!(parked.start_watch(10.0), None);
        let mut d = desk(0);
        assert!(!d.note_load(1, 0.0));
    }

    #[test]
    fn a_stall_end_ends_the_watch_and_a_stall_does_not() {
        let mut g = phone_now(0);
        g.note_load(3, 0.0);
        g.note_stall(2.0, false, 1.0);
        assert!(g.loading().is_some());
        g.note_playing();
        assert_eq!(g.loading(), None);
    }

    #[test]
    fn the_watch_moves_on_while_away_and_over_lost_time() {
        let mut g = phone_now(0);
        g.note_load(1, 0.0);
        g.watch_tick(false, 0.0, 1.0);
        g.watch_tick(true, 0.0, 4.0); // 3 s away
        assert_eq!(g.loading().unwrap().since, 3.0);
        g.watch_tick(false, 2.0, 5.0); // 2 s the process did not run
        assert_eq!(g.loading().unwrap().since, 5.0);
        assert_eq!(g.start_watch(10.0), None);
        assert!(g.start_watch(11.0).is_some());

        // A load that begins while away counts from itself, not from an older load's last look.
        g.note_first_frame(1);
        g.note_load(2, 600.0);
        g.watch_tick(true, 0.0, 601.0);
        assert_eq!(g.loading().unwrap().since, 601.0);
        // Away and suspended describe one gap: it counts once.
        g.watch_tick(true, 60.0, 662.0);
        assert_eq!(g.loading().unwrap().since, 662.0);
        // The ticker's arithmetic: only time past the asked sleep and its slack is lost.
        assert_eq!(lost_time(Duration::from_secs(5), Duration::from_secs(5)), 0.0);
        assert_eq!(lost_time(Duration::from_secs(5), Duration::from_secs(1)), 2.5);
        assert_eq!(lost_time(Duration::from_millis(2400), Duration::from_secs(1)), 0.0);
    }

    fn summary(best: Option<Measured>, asked: bool, whole: bool) -> ReadsSummary {
        ReadsSummary { best, asked, finished_whole: whole }
    }

    #[test]
    fn a_watch_measure_starts_on_the_rung_the_link_carries() {
        // A 2.4 Mbit/s link under 1080p60: 480p30 fits at 0.7 of it.
        let mut g = phone_now(0);
        g.note_load(1, 0.0);
        let slow = Measured { bytes: 900_000, secs: 3.0, content_secs: None };
        assert_eq!(
            g.note_watch_measured(&summary(Some(slow), true, false), 1, 6.0),
            Some(Decision::Switch { to: 2, why: WATCH_WHY })
        );
        // It ignores SETTLE: a switch a moment ago does not hold it.
        let mut s = phone_now(0);
        s.switched(0, 5.0);
        s.note_load(1, 5.0);
        assert!(s.note_watch_measured(&summary(Some(slow), true, false), 1, 11.0).is_some());
        // Nothing arrived from asked reads: one rung, learned as nothing.
        let mut n = phone_now(0);
        n.note_load(1, 0.0);
        assert_eq!(
            n.note_watch_measured(&summary(None, true, false), 1, 6.0),
            Some(Decision::Switch { to: 1, why: WATCH_BLIND })
        );
        // Reads that could not be asked: nothing, and the load is not asked about again.
        let mut q = phone_now(0);
        q.note_load(1, 0.0);
        assert_eq!(q.note_watch_measured(&summary(None, false, false), 1, 6.0), None);
        assert_eq!(q.start_watch(30.0), None);
        // A link that carries the rung: nothing, and no second measure for this load.
        let mut f = phone_now(0);
        f.note_load(1, 0.0);
        let (b, sec) = seg(8_200_000, 40e6);
        let fast = Measured { bytes: b, secs: sec, content_secs: Some(2.0) };
        assert_eq!(f.note_watch_measured(&summary(Some(fast), true, true), 1, 6.0), None);
        assert_eq!(f.start_watch(30.0), None);
        // A new load is watched afresh.
        f.note_load(2, 31.0);
        assert!(f.start_watch(37.0).is_some());
        // At the floor nothing is lower: the watch ends.
        let mut b4 = phone_now(4);
        b4.note_load(1, 0.0);
        assert_eq!(b4.start_watch(6.0), None);
        assert_eq!(b4.loading(), None);
    }

    #[test]
    fn a_watch_measure_for_a_load_that_showed_its_frame_changes_nothing() {
        let mut g = phone_now(0);
        g.note_load(1, 0.0);
        g.note_first_frame(1);
        let slow = Measured { bytes: 750_000, secs: 3.0, content_secs: None };
        assert_eq!(g.note_watch_measured(&summary(Some(slow), true, false), 1, 6.0), None);
        // A newer load began while it read: also nothing.
        let mut h = phone_now(0);
        h.note_load(1, 0.0);
        h.note_load(2, 5.0);
        assert_eq!(h.note_watch_measured(&summary(Some(slow), true, false), 1, 6.0), None);
        // An older load number never replaces a newer one.
        assert!(!h.note_load(1, 7.0));
        assert_eq!(h.loading().unwrap().load_id, 2);
    }

    #[test]
    fn a_reload_announce_rearms_the_watch_and_any_family_fits_while_loading() {
        let mut g = phone_now(0);
        g.reload_announced(20.0);
        assert_eq!(g.loading().map(|l| l.since), Some(20.0));
        // While loading the step may cross codec families (it reloads anyway).
        let mut ladder = ladder();
        ladder[0].family = "hvc1".into();
        let mut h = Governor::with_rules(ladder, 0, true, Rules::Desktop, 0.0);
        h.set_reload_ok(true);
        h.set_seamless(true);
        assert_eq!(h.fit_below(2.4e6), None, "a seamless move stays in HEVC, and there is none below");
        h.note_load(1, 0.0);
        assert_eq!(h.fit_below(2.4e6), Some(2));
    }

    /// A route that records the `same_decoder` it was asked with and answers a reload URL.
    struct Recording {
        same: Arc<Mutex<Vec<bool>>>,
    }

    impl Route for Recording {
        fn switch(&self, _to: Rung, same_decoder: bool) -> SwitchFuture {
            self.same.lock().unwrap().push(same_decoder);
            Box::pin(async { Ok(Some("http://127.0.0.1/stream.m3u8?t=1".to_string())) })
        }

        fn player_measures_link(&self) -> bool {
            false
        }

        fn seamless(&self) -> bool {
            true
        }
    }

    #[test]
    fn a_switch_before_the_first_frame_always_reloads() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();
        let id = "test-switch-while-loading";
        let same = Arc::new(Mutex::new(Vec::new()));
        settled_session(id, Arc::new(Recording { same: same.clone() }));
        sessions().get_mut(id).unwrap().gov.set_reload_ok(true);
        rt.block_on(switch_to(id, 1, "test", 0));
        note_load(id, 1);
        rt.block_on(switch_to(id, 2, "test", 0));
        assert_eq!(*same.lock().unwrap(), vec![true, false], "spliced while playing, reloaded while loading");
        // The announce re-armed the watch; the player's own load then replaces it.
        let since = sessions().get(id).unwrap().gov.loading().map(|l| l.load_id);
        assert_eq!(since, Some(1));
        // A step taken because nothing at all arrived moves the rung but learns nothing.
        assert_eq!(sessions().get(id).unwrap().gov.ceiling(), Some(3_420_000));
        let blind = "test-blind-step";
        settled_session(blind, Arc::new(Recording { same: Arc::new(Mutex::new(Vec::new())) }));
        sessions().get_mut(blind).unwrap().gov.set_reload_ok(true);
        rt.block_on(switch_to(blind, 1, WATCH_BLIND, 0));
        let g = sessions().get(blind).unwrap().gov.clone();
        assert_eq!((g.current(), g.ceiling()), (1, None));
        end(blind);
        end(id);
    }

    #[test]
    fn a_held_rung_that_stalled_is_not_proven() {
        let mut g = phone_now(1);
        g.tick(0.0);
        g.note_stall(1.0, true, 30.0); // a short stall half way
        g.tick(61.0);
        assert!(g.take_lessons().is_empty(), "the hold restarted at the stall");
        g.tick(91.0);
        assert_eq!(g.take_lessons(), vec![(NetKind::Unknown, Learned::Proven(3_420_000))]);
    }

    #[test]
    fn what_the_solo_player_learned_reaches_the_next_start_on_its_network() {
        let t0 = Instant::now();
        let mut memory = HashMap::new();
        // A cellular session falls from 1080p60, then ends: the next cellular start is below it.
        let mut fell = phone_now(0);
        fell.set_kind(NetKind::Cellular);
        fell.switched(1, 10.0);
        file_lessons(&mut memory, SOLO, fell.take_lessons(), t0);
        let (ceiling, proven) = recall(&mut memory, NetKind::Cellular, t0);
        assert_eq!(phone_start_rung(&ladder(), 0, NetKind::Cellular, ceiling, proven), 1);
        // A session that plays with no switch and ends leaves it in place.
        let mut quiet = phone_now(1);
        quiet.set_kind(NetKind::Cellular);
        quiet.tick(5.0);
        file_lessons(&mut memory, SOLO, quiet.take_lessons(), t0);
        assert_eq!(recall(&mut memory, NetKind::Cellular, t0).0, Some(8_200_000));
        // One that climbs back to the top and holds lifts it, and 1080p60 is proven on cellular.
        let mut climbed = phone_now(1);
        climbed.set_kind(NetKind::Cellular);
        climbed.switched(0, 10.0);
        climbed.tick(11.0);
        climbed.tick(75.0);
        file_lessons(&mut memory, SOLO, climbed.take_lessons(), t0);
        let (ceiling, proven) = recall(&mut memory, NetKind::Cellular, t0);
        assert_eq!((ceiling, proven), (None, Some(8_200_000)));
        assert_eq!(phone_start_rung(&ladder(), 0, NetKind::Cellular, ceiling, proven), 0);
        // A tile's lessons are never filed.
        let mut tile = phone_now(0);
        tile.set_kind(NetKind::Wifi);
        tile.switched(1, 10.0);
        file_lessons(&mut memory, "slot-1", tile.take_lessons(), t0);
        assert_eq!(recall(&mut memory, NetKind::Wifi, t0), (None, None));
    }

    #[test]
    fn a_frame_that_arrives_during_the_watch_measure_wins() {
        let rt = tokio::runtime::Builder::new_multi_thread().worker_threads(2).enable_all().build().unwrap();
        rt.block_on(async {
            let url = serve(&["part.ts"]).await;
            let rung = Rung { name: "1080p60".into(), bandwidth: 8_200_000, url, family: "avc1".into() };
            for framed in [true, false] {
                let id = if framed { "test-watch-framed" } else { "test-watch-stuck" };
                let same = Arc::new(Mutex::new(Vec::new()));
                settled_session(id, Arc::new(Recording { same: same.clone() }));
                sessions().get_mut(id).unwrap().gov.set_reload_ok(true);
                note_load(id, 1);
                let reading = tokio::spawn({
                    let rung = rung.clone();
                    async move { watch_measure(id, &rung, 0).await }
                });
                if framed {
                    tokio::time::sleep(Duration::from_millis(400)).await;
                    crate::commands::streaming::report_playback_health(
                        "first_frame".into(),
                        None,
                        None,
                        Some(id.into()),
                        None,
                        None,
                        None,
                        Some(1),
                    );
                }
                reading.await.unwrap();
                let current = sessions().get(id).unwrap().gov.current();
                if framed {
                    assert_eq!((current, same.lock().unwrap().len()), (0, 0), "the started stream is left alone");
                } else {
                    assert!(current > 0, "a 40 kbit/s read with no frame steps down");
                }
                end(id);
            }
        });
    }

    #[test]
    fn load_and_first_frame_land_while_a_decision_is_applying() {
        let id = "test-load-while-applying";
        settled_session(id, Arc::new(Still));
        {
            let mut guard = sessions();
            let s = guard.get_mut(id).unwrap();
            s.gov.set_reload_ok(true);
            s.applying = true;
        }
        crate::commands::streaming::report_playback_health(
            "load".into(),
            None,
            None,
            Some(id.into()),
            None,
            None,
            None,
            Some(4),
        );
        assert_eq!(sessions().get(id).unwrap().gov.loading().map(|l| l.load_id), Some(4));
        crate::commands::streaming::report_playback_health(
            "first_frame".into(),
            None,
            None,
            Some(id.into()),
            None,
            None,
            None,
            Some(4),
        );
        assert_eq!(sessions().get(id).unwrap().gov.loading(), None);
        // Without a load number both are ignored.
        crate::commands::streaming::report_playback_health("load".into(), None, None, Some(id.into()), None, None, None, None);
        assert_eq!(sessions().get(id).unwrap().gov.loading(), None);
        end(id);
    }

    /// A tiny HTTP server on loopback for `timed_reads`: `/pl.m3u8` lists `segs`; `/whole.ts`
    /// sends 100 KB and ends; `/part.ts` sends 20 KB of a 500 KB body then hangs; `/hang.ts`
    /// never answers; anything else is a 404.
    async fn serve(segs: &'static [&'static str]) -> String {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            loop {
                let Ok((mut sock, _)) = listener.accept().await else { return };
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 2048];
                    let n = sock.read(&mut buf).await.unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]).to_string();
                    let path = req.split_whitespace().nth(1).unwrap_or("").to_string();
                    let head = |len: usize| format!("HTTP/1.1 200 OK\r\nContent-Length: {len}\r\nConnection: close\r\n\r\n");
                    match path.as_str() {
                        "/pl.m3u8" => {
                            let mut body = String::from("#EXTM3U\n#EXT-X-TARGETDURATION:2\n");
                            for s in segs {
                                body.push_str(&format!("#EXTINF:2.0,live\n/{s}\n"));
                            }
                            let _ = sock.write_all(format!("{}{}", head(body.len()), body).as_bytes()).await;
                        }
                        "/whole.ts" => {
                            let _ = sock.write_all(head(100_000).as_bytes()).await;
                            let _ = sock.write_all(&vec![7u8; 100_000]).await;
                        }
                        "/part.ts" => {
                            let _ = sock.write_all(head(500_000).as_bytes()).await;
                            for _ in 0..4 {
                                let _ = sock.write_all(&vec![7u8; 5_000]).await;
                                let _ = sock.flush().await;
                                tokio::time::sleep(Duration::from_millis(50)).await;
                            }
                            tokio::time::sleep(Duration::from_secs(30)).await;
                        }
                        "/hang.ts" => tokio::time::sleep(Duration::from_secs(30)).await,
                        "/missing.m3u8" => {
                            // An error answer whose body would parse as a playlist.
                            let body = "#EXTM3U\n#EXTINF:2.0,live\n/whole.ts\n";
                            let _ = sock
                                .write_all(
                                    format!("HTTP/1.1 404 Not Found\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len())
                                        .as_bytes(),
                                )
                                .await;
                        }
                        _ => {
                            let _ = sock.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await;
                        }
                    }
                });
            }
        });
        format!("http://{addr}/pl.m3u8")
    }

    #[test]
    fn timed_reads_return_what_finished_by_the_deadline() {
        let rt = tokio::runtime::Builder::new_multi_thread().worker_threads(2).enable_all().build().unwrap();
        rt.block_on(async {
            // One segment whole, one that hangs mid-body.
            let url = serve(&["whole.ts", "part.ts"]).await;
            let t0 = Instant::now();
            let reads = timed_reads(&url, 2, Duration::from_secs(10), Some(Instant::now() + Duration::from_secs(2))).await;
            assert!(t0.elapsed() < Duration::from_secs(4), "the deadline ends the hanging read");
            assert!(reads.asked && reads.finished_whole);
            assert_eq!(reads.samples.len(), 2, "both segments sent a first byte");

            // A segment that never answers its request.
            let url = serve(&["hang.ts"]).await;
            let t0 = Instant::now();
            let reads = timed_reads(&url, 2, Duration::from_secs(10), Some(Instant::now() + Duration::from_secs(1))).await;
            assert!(t0.elapsed() < Duration::from_secs(3), "the deadline ends the request too");
            assert!(reads.asked && reads.samples.is_empty() && !reads.finished_whole);

            // No URL, and an error answer: nothing could be asked.
            let none = timed_reads("", 2, Duration::from_secs(1), None).await;
            assert!(!none.asked);
            let base = serve(&[]).await;
            let missing = timed_reads(&base.replace("pl.m3u8", "missing.m3u8"), 2, Duration::from_secs(1), None).await;
            assert!(!missing.asked && missing.samples.is_empty(), "an error answer is never read as a playlist");
        });
    }

    #[test]
    fn report_playback_health_routes_the_new_events() {
        let src = include_str!("../commands/streaming.rs").replace("\r\n", "\n");
        let start = src.find("pub fn report_playback_health(").unwrap();
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        assert!(body.contains("\"load\" =>") && body.contains("link_adapt::note_load(id, load_id)"));
        assert!(body.contains("\"first_frame\" =>") && body.contains("link_adapt::note_first_frame(id, load_id)"));
        assert!(body.contains("\"network\" => crate::services::link_adapt::note_network("));
        // The relay's start: a cut backfill body is skipped and never reported, on one budget.
        let origin = include_str!("ll_origin.rs").replace("\r\n", "\n");
        assert!(origin.contains("let Ok(bytes) = resp.bytes().await.map(|b| b.to_vec()) else { continue };"));
        assert!(origin.contains("let deadline = crate::services::link_adapt::phone_deadline(START_BUDGET);"));
        assert!(origin.contains(".timeout(time_left(FETCH_TIMEOUT, deadline))"));
        // The WebView's network API needs the permission declared.
        let manifest = include_str!("../../gen/android/app/src/main/AndroidManifest.xml");
        assert!(manifest.contains("android.permission.ACCESS_NETWORK_STATE"));
    }
}
