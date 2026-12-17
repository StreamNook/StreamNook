//! The one thread that translates. It starts with the first job, serves clicks before
//! auto-translated lines, keeps a few engines loaded and ends after a quiet spell.

use super::catalog::Direction;
use super::{Problem, Reason};
use std::collections::VecDeque;
use std::num::NonZeroUsize;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tokio::sync::oneshot;

const AUTO_WAITING: usize = 64;
/// How long a line may be passed over for one whose engine is already loaded.
const PATIENCE: Duration = Duration::from_secs(1);
/// A line this old has scrolled on.
const STALE: Duration = Duration::from_secs(15);
const CACHED: usize = 2_048;
const ENGINES: usize = if cfg!(mobile) { 2 } else { 3 };
const QUIET: Duration = Duration::from_secs(180);

pub trait Translate {
    fn translate(&self, text: &str) -> String;
}

pub type Loader = dyn Fn(&'static Direction) -> Result<Box<dyn Translate>, Reason> + Send + Sync;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Stopped {
    /// Newer lines mattered more.
    Shed,
    Failed(Problem),
}

type Answer = Result<Vec<String>, Stopped>;

struct Job {
    route: Vec<&'static Direction>,
    spans: Vec<String>,
    room: Option<String>,
    asked: Instant,
    reply: oneshot::Sender<Answer>,
}

#[derive(Default)]
struct Queue {
    clicks: VecDeque<Job>,
    auto: VecDeque<Job>,
    unloads: Vec<(Option<String>, oneshot::Sender<()>)>,
    running: bool,
}

type CacheKey = (String, &'static str, &'static str);

pub struct Worker {
    queue: Mutex<Queue>,
    wake: Condvar,
    cache: Mutex<lru::LruCache<CacheKey, String>>,
    load: Box<Loader>,
    quiet: Duration,
}

struct Loaded {
    direction: &'static Direction,
    engine: Box<dyn Translate>,
}

impl Worker {
    pub fn new(load: Box<Loader>) -> Arc<Worker> {
        Worker::ending_after(load, QUIET)
    }

    fn ending_after(load: Box<Loader>, quiet: Duration) -> Arc<Worker> {
        Arc::new(Worker {
            queue: Mutex::default(),
            wake: Condvar::new(),
            cache: Mutex::new(lru::LruCache::new(NonZeroUsize::new(CACHED).expect("not zero"))),
            load,
            quiet,
        })
    }

    fn queue(&self) -> MutexGuard<'_, Queue> {
        self.queue.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Translates `spans` along `route`. `room` marks an auto-translated line, which may be
    /// shed when the chat is faster than the engine; a click has none and never is.
    pub async fn translate(self: &Arc<Self>, route: Vec<&'static Direction>, spans: Vec<String>, room: Option<String>) -> Answer {
        if let Some(done) = self.from_cache(&route, &spans) {
            return Ok(done);
        }
        let (reply, answer) = oneshot::channel();
        self.add(Job { route, spans, room, asked: Instant::now(), reply });
        answer.await.unwrap_or(Err(Stopped::Shed))
    }

    fn add(self: &Arc<Self>, job: Job) {
        let mut queue = self.queue();
        if job.room.is_none() {
            queue.clicks.push_back(job);
        } else {
            if queue.auto.len() >= AUTO_WAITING {
                shed_from_the_busiest_room(&mut queue.auto);
            }
            queue.auto.push_back(job);
        }
        self.start(&mut queue);
    }

    /// Drops the lines waiting for a language, frees its engines and returns once they are
    /// gone.
    pub async fn unload(self: &Arc<Self>, language: &str) {
        let uses = |job: &Job| job.route.iter().any(|d| d.language() == language);
        let gone = {
            let mut queue = self.queue();
            queue.clicks.retain(|job| !uses(job));
            queue.auto.retain(|job| !uses(job));
            self.ask_to_unload(&mut queue, Some(language.to_string()))
        };
        let _ = gone.await;
    }

    /// Drops the auto-translated lines and frees every engine. Clicked lines still get
    /// their answer.
    #[cfg(mobile)]
    pub async fn unload_all(self: &Arc<Self>) {
        let gone = {
            let mut queue = self.queue();
            queue.auto.clear();
            self.ask_to_unload(&mut queue, None)
        };
        let _ = gone.await;
    }

    fn ask_to_unload(&self, queue: &mut Queue, language: Option<String>) -> oneshot::Receiver<()> {
        let (done, gone) = oneshot::channel();
        if queue.running {
            queue.unloads.push((language, done));
            self.wake.notify_one();
        }
        gone
    }

    pub fn forget_results(&self) {
        self.cache.lock().unwrap_or_else(|e| e.into_inner()).clear();
    }

    fn start(self: &Arc<Self>, queue: &mut Queue) {
        if queue.running {
            self.wake.notify_one();
            return;
        }
        let worker = Arc::clone(self);
        let thread = std::thread::Builder::new().name("chat-translate".into()).spawn(move || {
            if catch_unwind(AssertUnwindSafe(|| worker.run())).is_err() {
                log::warn!("[ChatTranslate] the translation thread failed; the next line starts another");
                worker.let_everyone_go();
            }
        });
        match thread {
            Ok(_) => queue.running = true,
            Err(e) => {
                log::warn!("[ChatTranslate] no thread to translate on: {e}");
                let waiting: Vec<Job> = queue.clicks.drain(..).chain(queue.auto.drain(..)).collect();
                for job in waiting {
                    let _ = job.reply.send(Err(Stopped::Failed(Reason::Engine.into())));
                }
            }
        }
    }

    /// Answers every waiting line by dropping it, so none waits for a thread that is gone.
    fn let_everyone_go(&self) {
        *self.queue() = Queue::default();
    }

    fn run(&self) {
        yield_to_everything_else();
        let mut loaded: Vec<Loaded> = Vec::new();
        while let Some(job) = self.next(&mut loaded) {
            let answer = self.work(&job, &mut loaded);
            let _ = job.reply.send(answer);
        }
        drop(loaded);
        return_memory();
    }

    /// The next job, or `None` once nothing came for a while. `running` turns false under
    /// the lock that jobs are added under, so no job can be left behind.
    fn next(&self, loaded: &mut Vec<Loaded>) -> Option<Job> {
        let mut queue = self.queue();
        loop {
            for (language, done) in queue.unloads.drain(..) {
                loaded.retain(|l| language.as_deref().is_some_and(|language| l.direction.language() != language));
                return_memory();
                let _ = done.send(());
            }
            if let Some(job) = queue.clicks.pop_front() {
                return Some(job);
            }
            if let Some(job) = next_auto(&mut queue.auto, loaded) {
                return Some(job);
            }
            let (held, waited) = self.wake.wait_timeout(queue, self.quiet).unwrap_or_else(|e| e.into_inner());
            queue = held;
            let idle = queue.clicks.is_empty() && queue.auto.is_empty() && queue.unloads.is_empty();
            if waited.timed_out() && idle {
                queue.running = false;
                return None;
            }
        }
    }

    fn work(&self, job: &Job, loaded: &mut Vec<Loaded>) -> Answer {
        if job.reply.is_closed() || (job.room.is_some() && job.asked.elapsed() > STALE) {
            return Err(Stopped::Shed);
        }
        let mut spans = job.spans.clone();
        for direction in &job.route {
            for span in &mut spans {
                let key = (span.clone(), direction.from.as_str(), direction.to.as_str());
                let held = self.cache.lock().unwrap_or_else(|e| e.into_inner()).get(&key).cloned();
                *span = match held {
                    Some(done) => done,
                    None => {
                        let done = self.run_engine(direction, span, loaded)?;
                        self.cache.lock().unwrap_or_else(|e| e.into_inner()).put(key, done.clone());
                        done
                    }
                };
            }
        }
        Ok(spans)
    }

    fn run_engine(&self, direction: &'static Direction, text: &str, loaded: &mut Vec<Loaded>) -> Result<String, Stopped> {
        let at = match loaded.iter().position(|l| std::ptr::eq(l.direction, direction)) {
            Some(at) => at,
            None => {
                if loaded.len() >= ENGINES {
                    loaded.remove(0);
                }
                let engine = catch_unwind(AssertUnwindSafe(|| (self.load)(direction)))
                    .unwrap_or(Err(Reason::BadFile))
                    .map_err(|reason| Stopped::Failed(Problem::with(direction, reason)))?;
                loaded.push(Loaded { direction, engine });
                loaded.len() - 1
            }
        };
        let current = loaded.remove(at);
        let done = catch_unwind(AssertUnwindSafe(|| current.engine.translate(text)));
        match done {
            Ok(text) => {
                loaded.push(current);
                Ok(text)
            }
            Err(_) => {
                log::warn!("[ChatTranslate] the {} to {} engine failed on a line", direction.from, direction.to);
                Err(Stopped::Failed(Problem::with(direction, Reason::Engine)))
            }
        }
    }

    /// The answer when every step of the way is already known.
    fn from_cache(&self, route: &[&'static Direction], spans: &[String]) -> Option<Vec<String>> {
        let mut cache = self.cache.lock().unwrap_or_else(|e| e.into_inner());
        let mut spans = spans.to_vec();
        for direction in route {
            for span in &mut spans {
                let key = (std::mem::take(span), direction.from.as_str(), direction.to.as_str());
                *span = cache.get(&key)?.clone();
            }
        }
        Some(spans)
    }
}

fn next_auto(jobs: &mut VecDeque<Job>, loaded: &[Loaded]) -> Option<Job> {
    let oldest = jobs.front()?;
    if oldest.asked.elapsed() > PATIENCE {
        return jobs.pop_front();
    }
    let ready = |job: &Job| job.route.iter().all(|d| loaded.iter().any(|l| std::ptr::eq(l.direction, *d)));
    let at = jobs.iter().position(ready).unwrap_or(0);
    jobs.remove(at)
}

fn shed_from_the_busiest_room(jobs: &mut VecDeque<Job>) {
    let waiting = |room: &Option<String>| jobs.iter().filter(|job| job.room == *room).count();
    let busiest = jobs.iter().map(|job| job.room.clone()).max_by_key(waiting);
    if let Some(at) = busiest.and_then(|room| jobs.iter().position(|job| job.room == room)) {
        if let Some(job) = jobs.remove(at) {
            let _ = job.reply.send(Err(Stopped::Shed));
        }
    }
}

/// Video, the game beside it and the rest of the app all come first.
fn yield_to_everything_else() {
    #[cfg(windows)]
    {
        use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_BELOW_NORMAL};
        // SAFETY: the pseudo handle always names the calling thread.
        let _ = unsafe { SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL) };
    }
    #[cfg(any(target_os = "linux", target_os = "android"))]
    // SAFETY: on Linux a zero id names the calling thread; the call touches no memory.
    unsafe {
        libc::setpriority(libc::PRIO_PROCESS, 0, 10);
    }
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    // SAFETY: sets the calling thread's own class and touches no memory.
    unsafe {
        libc::pthread_set_qos_class_self_np(libc::qos_class_t::QOS_CLASS_UTILITY, 0);
    }
}

/// Linux and Android keep freed memory for later unless asked for it back.
fn return_memory() {
    #[cfg(all(target_os = "linux", target_env = "gnu"))]
    // SAFETY: asks the allocator to release free pages; no arguments point anywhere.
    unsafe {
        libc::malloc_trim(0);
    }
    #[cfg(target_os = "android")]
    {
        const M_PURGE: libc::c_int = -101;
        extern "C" {
            fn mallopt(option: libc::c_int, value: libc::c_int) -> libc::c_int;
        }
        // SAFETY: Android's documented call for releasing free pages.
        unsafe {
            mallopt(M_PURGE, 0);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::catalog::{direction, route};
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    struct Fake(String);

    impl Translate for Fake {
        fn translate(&self, text: &str) -> String {
            match text {
                "boom" => panic!("engine failed"),
                "slow" => std::thread::sleep(Duration::from_millis(200)),
                _ => {}
            }
            format!("{}<{text}>", self.0)
        }
    }

    fn worker(quiet: Duration) -> (Arc<Worker>, Arc<AtomicUsize>) {
        let loads = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&loads);
        let load = move |d: &'static Direction| -> Result<Box<dyn Translate>, Reason> {
            counter.fetch_add(1, Ordering::SeqCst);
            Ok(Box::new(Fake(d.to.clone())))
        };
        (Worker::ending_after(Box::new(load), quiet), loads)
    }

    fn text(s: &str) -> Vec<String> {
        vec![s.to_string()]
    }

    fn one(from: &str, to: &str) -> Vec<&'static Direction> {
        vec![direction(from, to).unwrap()]
    }

    const LONG: Duration = Duration::from_secs(30);

    async fn until_an_engine_is_running(loads: &AtomicUsize) {
        let deadline = Instant::now() + Duration::from_secs(10);
        while loads.load(Ordering::SeqCst) == 0 {
            assert!(Instant::now() < deadline, "the translation thread never started");
            tokio::time::sleep(Duration::from_millis(2)).await;
        }
    }

    #[tokio::test]
    async fn a_route_through_english_runs_both_engines_in_order() {
        let (worker, loads) = worker(LONG);
        let done = worker.translate(route("es", "de").unwrap(), text("hola"), None).await;
        assert_eq!(done, Ok(text("de<en<hola>>")));
        assert_eq!(loads.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn a_failing_line_costs_only_itself() {
        let (worker, loads) = worker(LONG);
        assert_eq!(worker.translate(one("es", "en"), text("boom"), None).await, Err(Stopped::Failed(Problem { reason: Reason::Engine, language: Some("es") })));
        assert_eq!(worker.translate(one("es", "en"), text("hola"), None).await, Ok(text("en<hola>")));
        assert_eq!(loads.load(Ordering::SeqCst), 2, "the engine that failed is not used again");
    }

    struct FailsWhenFreed;

    impl Translate for FailsWhenFreed {
        fn translate(&self, text: &str) -> String {
            text.to_uppercase()
        }
    }

    impl Drop for FailsWhenFreed {
        fn drop(&mut self) {
            panic!("engine failed while it was freed");
        }
    }

    #[tokio::test]
    async fn a_thread_that_dies_leaves_no_one_waiting() {
        let worker = Worker::ending_after(Box::new(|_| Ok(Box::new(FailsWhenFreed))), LONG);
        assert_eq!(worker.translate(one("es", "en"), text("hola"), None).await, Ok(text("HOLA")));
        worker.unload("es").await;
        while worker.queue().running {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        let next = tokio::time::timeout(Duration::from_secs(5), worker.translate(one("es", "en"), text("adios"), None));
        assert_eq!(next.await.expect("answered"), Ok(text("ADIOS")));
    }

    #[tokio::test]
    async fn a_repeated_line_is_answered_without_the_engine() {
        let (worker, _) = worker(Duration::from_millis(20));
        worker.translate(one("es", "en"), text("hola"), None).await.unwrap();
        while worker.queue().running {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        assert_eq!(worker.translate(one("es", "en"), text("hola"), Some("a".into())).await, Ok(text("en<hola>")));
        assert!(!worker.queue().running);
    }

    #[tokio::test]
    async fn it_ends_when_quiet_and_starts_again() {
        let (worker, loads) = worker(Duration::from_millis(20));
        for round in 0..20 {
            worker.translate(one("es", "en"), text(&format!("linea {round}")), None).await.unwrap();
            tokio::time::sleep(Duration::from_millis(18 + round % 5)).await;
        }
        while worker.queue().running {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        assert!(loads.load(Ordering::SeqCst) > 1, "the engine was freed in between");
    }

    #[tokio::test]
    async fn a_click_goes_first_and_the_busiest_room_gives_way() {
        let (worker, loads) = worker(LONG);
        let mut lines = Vec::new();
        let ask = |text_: String, room: Option<&str>| {
            let (worker, room) = (Arc::clone(&worker), room.map(str::to_string));
            tokio::spawn(async move {
                let done = worker.translate(one("es", "en"), text(&text_), room).await;
                (done, Instant::now())
            })
        };
        let first = ask("slow".into(), Some("busy"));
        until_an_engine_is_running(&loads).await;
        let quiet_room = ask("calma".into(), Some("quiet"));
        tokio::time::sleep(Duration::from_millis(5)).await;
        for n in 0..AUTO_WAITING + 10 {
            lines.push(ask(format!("linea {n}"), Some("busy")));
            tokio::task::yield_now().await;
        }
        let click = ask("clic".into(), None);
        let (clicked, clicked_at) = click.await.unwrap();
        assert_eq!(clicked, Ok(text("en<clic>")));
        assert!(first.await.unwrap().0.is_ok());
        let (calm, calm_at) = quiet_room.await.unwrap();
        assert_eq!(calm, Ok(text("en<calma>")), "a flood elsewhere never drops a quiet room");
        assert!(clicked_at <= calm_at);
        let mut shed = 0;
        for line in lines {
            shed += usize::from(line.await.unwrap().0 == Err(Stopped::Shed));
        }
        assert_eq!(shed, 11);
    }

    #[tokio::test]
    async fn mixed_languages_load_each_engine_once() {
        let (worker, loads) = worker(LONG);
        let hold = {
            let worker = Arc::clone(&worker);
            tokio::spawn(async move { worker.translate(one("es", "en"), text("slow"), Some("a".into())).await })
        };
        until_an_engine_is_running(&loads).await;
        let lines: Vec<_> = (0..40)
            .map(|n| {
                let worker = Arc::clone(&worker);
                let from = ["es", "pt", "fr", "ja", "ko"][n % 5];
                tokio::spawn(async move { worker.translate(one(from, "en"), text(&format!("{n}")), Some("a".into())).await })
            })
            .collect();
        hold.await.unwrap().unwrap();
        for line in lines {
            line.await.unwrap().unwrap();
        }
        assert_eq!(loads.load(Ordering::SeqCst), 5);
    }

    #[tokio::test]
    async fn unloading_waits_for_the_engine_and_drops_its_lines() {
        let (worker, loads) = worker(LONG);
        worker.translate(one("es", "en"), text("hola"), None).await.unwrap();
        worker.unload("es").await;
        worker.translate(one("es", "en"), text("adios"), None).await.unwrap();
        assert_eq!(loads.load(Ordering::SeqCst), 2);
        worker.unload("fr").await;
        worker.translate(one("es", "en"), text("gracias"), None).await.unwrap();
        assert_eq!(loads.load(Ordering::SeqCst), 2, "another language stays loaded");
    }
}
