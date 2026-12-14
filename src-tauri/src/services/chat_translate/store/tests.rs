use super::*;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use tokio::io::{AsyncReadExt, AsyncWriteExt};

/// A directory of its own, deleted with the test.
struct Folder(PathBuf);

impl Folder {
    fn new(name: &str) -> Folder {
        let path = std::env::temp_dir().join(format!("sn-translate-{name}-{}", uuid::Uuid::new_v4()));
        Folder(path)
    }

    fn files(&self) -> Vec<String> {
        let mut names: Vec<String> = std::fs::read_dir(&self.0)
            .map(|dir| dir.flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect())
            .unwrap_or_default();
        names.sort();
        names
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// Serves packed files by name, as the CDN does.
struct Cdn {
    url: String,
    asked: Arc<AtomicUsize>,
    wrong: Arc<AtomicBool>,
    /// Held while a test wants downloads to hang after their first bytes.
    stall: Arc<tokio::sync::Semaphore>,
}

async fn serve(files: HashMap<String, Vec<u8>>, stalled: bool) -> Cdn {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let cdn = Cdn {
        url: format!("http://{}/", listener.local_addr().unwrap()),
        asked: Arc::default(),
        wrong: Arc::default(),
        stall: Arc::new(tokio::sync::Semaphore::new(if stalled { 0 } else { 1_000 })),
    };
    let (asked, wrong, stall) = (Arc::clone(&cdn.asked), Arc::clone(&cdn.wrong), Arc::clone(&cdn.stall));
    tokio::spawn(async move {
        while let Ok((mut socket, _)) = listener.accept().await {
            asked.fetch_add(1, Ordering::SeqCst);
            let (files, wrong, stall) = (files.clone(), Arc::clone(&wrong), Arc::clone(&stall));
            tokio::spawn(async move {
                let mut head = vec![0; 4096];
                let n = socket.read(&mut head).await.unwrap_or(0);
                let head = String::from_utf8_lossy(&head[..n]).into_owned();
                let name = head.split_whitespace().nth(1).unwrap_or("").trim_start_matches('/').trim_end_matches(".zst");
                let Some(body) = files.get(name) else {
                    let _ = socket.write_all(b"HTTP/1.1 404 No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await;
                    return;
                };
                let body = if wrong.load(Ordering::SeqCst) { vec![7; body.len()] } else { body.clone() };
                let head = format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
                let _ = socket.write_all(head.as_bytes()).await;
                let _ = socket.write_all(&body[..body.len() / 2]).await;
                let _ = stall.acquire().await;
                let _ = socket.write_all(&body[body.len() / 2..]).await;
            });
        }
    });
    cdn
}

struct World {
    directions: &'static [Direction],
    files: HashMap<String, Vec<u8>>,
}

impl World {
    fn direction(&self, from: &str, to: &str) -> &'static Direction {
        self.directions.iter().find(|d| d.from == from && d.to == to).unwrap()
    }
}

/// Spanish and German, both ways. Each language shares one word list between its two
/// directions, as some real ones do.
fn world() -> World {
    let mut files = HashMap::new();
    let mut file = |text: &str| {
        let plain = text.repeat(500).into_bytes();
        let packed = ruzstd::encoding::compress_to_vec(plain.as_slice(), ruzstd::encoding::CompressionLevel::Fastest);
        let made = ModelFile { sha256: sha256(&plain), size: plain.len() as u64, packed: packed.len() as u64 };
        files.insert(made.sha256.clone(), packed);
        made
    };
    let mut directions = Vec::new();
    for code in ["es", "de"] {
        for (from, to) in [(code, "en"), ("en", code)] {
            directions.push(Direction {
                from: from.to_string(),
                to: to.to_string(),
                model: file(&format!("model {from} {to}")),
                src: file(&format!("words {code}")),
                trg: file(&format!("words {code}")),
            });
        }
    }
    World { directions: Box::leak(directions.into_boxed_slice()), files }
}

fn quiet() -> Box<Announce> {
    Box::new(|_| {})
}

fn idle_worker() -> Arc<Worker> {
    Worker::new(Box::new(|_| Err(Reason::Engine)))
}

fn find<'a>(languages: &'a Languages, code: &str) -> Option<&'a Language> {
    languages.languages.iter().find(|l| l.code == code)
}

async fn until(mut done: impl FnMut() -> bool) {
    for _ in 0..400 {
        if done() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    panic!("never happened");
}

#[tokio::test]
async fn a_click_downloads_checks_and_keeps_a_language() {
    let (world, folder) = (world(), Folder::new("click"));
    let cdn = serve(world.files.clone(), false).await;
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let route = [world.direction("es", "en")];
    assert_eq!(store.get_for_click(&route, "1").await, Ok(()));
    let spanish = store.languages().await;
    let spanish = find(&spanish, "es").unwrap();
    assert_eq!(spanish.state, LanguageState::Installed);
    assert_eq!(spanish.bytes, route[0].model.size + route[0].src.size);
    assert!(spanish.waiting_ids.is_empty());
    assert_eq!(folder.files().len(), 2, "nothing half done is left");

    let again = Store::serving(world.directions, folder.0.clone(), "http://127.0.0.1:1/".into(), quiet());
    assert!(again.installed().await.contains("es"));
    assert_eq!(again.get_for_click(&route, "2").await, Ok(()), "works with no network");
}

#[tokio::test]
async fn everyone_waiting_for_a_language_shares_one_download() {
    let (world, folder) = (world(), Folder::new("share"));
    let cdn = serve(world.files.clone(), true).await;
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let route = [world.direction("es", "en")];
    let clicks: Vec<_> = (0..10)
        .map(|n| {
            let store = Arc::clone(&store);
            tokio::spawn(async move { store.get_for_click(&route, &format!("{n}")).await })
        })
        .collect();
    assert!(!store.check_for_room(&route, "room", true).await);
    until(|| store.state().waiting.len() == 10).await;
    let during = store.languages().await;
    let spanish = find(&during, "es").unwrap();
    assert_eq!(spanish.state, LanguageState::Downloading);
    assert_eq!(spanish.waiting_ids.len(), 10);
    assert_eq!(spanish.rooms, ["room"]);
    until(|| store.state().languages().languages[0].percent > 0).await;
    cdn.stall.add_permits(100);
    for click in clicks {
        assert_eq!(click.await.unwrap(), Ok(()));
    }
    assert_eq!(cdn.asked.load(Ordering::SeqCst), 2, "one request for each of its two files");
    let after = store.languages().await;
    assert!(find(&after, "es").unwrap().rooms.is_empty());
    assert!(after.rev > during.rev);
}

#[tokio::test]
async fn a_route_of_two_waits_for_both() {
    let (world, folder) = (world(), Folder::new("both"));
    let cdn = serve(world.files.clone(), false).await;
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let route = [world.direction("es", "en"), world.direction("en", "de")];
    assert_eq!(store.get_for_click(&route, "1").await, Ok(()));
    assert_eq!(store.installed().await, HashSet::from(["es", "de"]));
}

#[tokio::test]
async fn a_file_that_is_not_what_was_promised_is_never_kept() {
    let (world, folder) = (world(), Folder::new("wrong"));
    let cdn = serve(world.files.clone(), false).await;
    cdn.wrong.store(true, Ordering::SeqCst);
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let route = [world.direction("es", "en")];
    assert_eq!(store.get_for_click(&route, "1").await, Err(Problem { reason: Reason::BadFile, language: Some("es") }));
    assert!(folder.files().is_empty());
    let failed = store.languages().await;
    let spanish = find(&failed, "es").unwrap();
    assert_eq!((spanish.state, spanish.reason), (LanguageState::Failed, Some(Reason::BadFile)));

    let asked = cdn.asked.load(Ordering::SeqCst);
    assert!(!store.check_for_room(&route, "room", true).await);
    tokio::time::sleep(Duration::from_millis(50)).await;
    assert_eq!(cdn.asked.load(Ordering::SeqCst), asked, "auto leaves a bad file alone");

    cdn.wrong.store(false, Ordering::SeqCst);
    assert_eq!(store.get_for_click(&route, "2").await, Ok(()), "a click tries again");
}

#[tokio::test]
async fn no_network_says_offline_and_holds_auto_back() {
    let (world, folder) = (world(), Folder::new("offline"));
    let store = Store::serving(world.directions, folder.0.clone(), "http://127.0.0.1:1/".into(), quiet());
    let route = [world.direction("es", "en")];
    assert_eq!(store.get_for_click(&route, "1").await, Err(Problem { reason: Reason::Offline, language: Some("es") }));
    assert!(store.state().held_back(&key(route[0])));
    let long_ago = Instant::now().checked_sub(HOLDS[0] + Duration::from_secs(1));
    if let Some(at) = long_ago {
        store.state().failures.get_mut(&key(route[0])).unwrap().at = at;
        assert!(!store.state().held_back(&key(route[0])), "auto may try again after a minute");
    }
}

#[tokio::test]
async fn a_removed_language_stays_away_until_someone_asks() {
    let (world, folder) = (world(), Folder::new("removed"));
    let cdn = serve(world.files.clone(), false).await;
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let route = [world.direction("es", "en"), world.direction("en", "de")];
    store.get_for_click(&route, "1").await.unwrap();
    store.remove("es", &idle_worker()).await.unwrap();
    assert_eq!(store.installed().await, HashSet::from(["de"]));
    assert_eq!(folder.files().len(), 3, "German's two files and the note of what was removed");

    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let asked = cdn.asked.load(Ordering::SeqCst);
    assert!(!store.check_for_room(&route[..1], "room", true).await);
    tokio::time::sleep(Duration::from_millis(50)).await;
    assert_eq!(cdn.asked.load(Ordering::SeqCst), asked, "auto does not bring it back, even after a restart");
    let languages = store.languages().await;
    let spanish = find(&languages, "es").unwrap();
    assert_eq!((spanish.state, spanish.rooms.as_slice()), (LanguageState::Removed, ["room".to_string()].as_slice()));

    store.get("es", "en").await;
    until(|| store.state().has(route[0])).await;
    until(|| store.state().downloads.is_empty()).await;
    assert_eq!(find(&store.languages().await, "es").unwrap().state, LanguageState::Installed);
}

#[tokio::test]
async fn removing_a_language_stops_its_download_and_answers_who_waited() {
    let (world, folder) = (world(), Folder::new("cancel"));
    let cdn = serve(world.files.clone(), true).await;
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let route = [world.direction("es", "en")];
    let click = {
        let store = Arc::clone(&store);
        tokio::spawn(async move { store.get_for_click(&route, "1").await })
    };
    until(|| cdn.asked.load(Ordering::SeqCst) == 1).await;
    tokio::time::timeout(Duration::from_secs(2), store.remove("es", &idle_worker())).await.expect("at once").unwrap();
    assert_eq!(click.await.unwrap().map_err(|p| p.reason), Err(Reason::Cancelled));
    cdn.stall.add_permits(100);
    tokio::time::sleep(Duration::from_millis(50)).await;
    assert_eq!(folder.files(), [REMOVED]);
    assert_eq!(store.get_for_click(&route, "2").await, Ok(()), "asking again starts afresh");
}

#[test]
fn a_file_that_finishes_after_its_language_was_removed_is_not_kept() {
    let (world, folder) = (world(), Folder::new("late"));
    let store = Store::serving(world.directions, folder.0.clone(), String::new(), quiet());
    let file = &world.direction("es", "en").model;
    let install = |cancelled: bool| store.install(file, &world.files[&file.sha256], &watch::channel(cancelled).1);
    assert_eq!(install(true), Err(Reason::Cancelled));
    assert!(folder.files().is_empty());
    assert_eq!(install(false), Ok(()));
    assert_eq!(folder.files(), [file.sha256.clone()]);
}

#[tokio::test]
async fn stopping_a_download_keeps_what_is_already_here() {
    let (world, folder) = (world(), Folder::new("stop"));
    let cdn = serve(world.files.clone(), false).await;
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    let (here, coming) = ([world.direction("es", "en")], [world.direction("en", "es")]);
    store.get_for_click(&here, "1").await.unwrap();

    let stalled = serve(world.files.clone(), true).await;
    let store = Store::serving(world.directions, folder.0.clone(), stalled.url.clone(), quiet());
    assert!(!store.check_for_room(&coming, "room", true).await);
    until(|| stalled.asked.load(Ordering::SeqCst) == 1).await;
    store.stop("es", &idle_worker()).await.unwrap();
    let languages = store.languages().await;
    assert_eq!(find(&languages, "es").unwrap().state, LanguageState::Installed);
    assert!(store.state().has(here[0]));
    assert!(!store.check_for_room(&coming, "room", true).await);
    assert!(store.state().downloads.is_empty(), "auto does not start it again");

    stalled.stall.add_permits(100);
    assert_eq!(store.get_for_click(&coming, "2").await, Ok(()), "a click does");

    let empty = Folder::new("stop-all");
    let store = Store::serving(world.directions, empty.0.clone(), serve(world.files.clone(), true).await.url, quiet());
    assert!(!store.check_for_room(&here, "room", true).await);
    store.stop("es", &idle_worker()).await.unwrap();
    assert_eq!(find(&store.languages().await, "es").unwrap().state, LanguageState::Removed, "with nothing here it is a removal");
}

#[tokio::test]
async fn another_target_language_forgets_what_rooms_were_waiting_for() {
    let (world, folder) = (world(), Folder::new("target"));
    let store = Store::serving(world.directions, folder.0.clone(), "http://127.0.0.1:1/".into(), quiet());
    let route = [world.direction("en", "de")];
    store.read_in("de", &Sources::default());
    assert!(!store.check_for_room(&route, "room", true).await);
    until(|| store.state().downloads.is_empty()).await;
    store.read_in("de", &Sources::default());
    assert_eq!(find(&store.languages().await, "de").unwrap().rooms, ["room"]);
    store.read_in("en", &Sources::default());
    assert!(find(&store.languages().await, "de").unwrap().rooms.is_empty());
}

#[tokio::test]
async fn a_route_names_the_language_that_failed() {
    let (world, folder) = (world(), Folder::new("blame"));
    let cdn = serve(world.files.clone(), false).await;
    let spanish = [world.direction("es", "en")];
    Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet()).get_for_click(&spanish, "1").await.unwrap();
    let store = Store::serving(world.directions, folder.0.clone(), "http://127.0.0.1:1/".into(), quiet());
    let failed = store.get_for_click(&[spanish[0], world.direction("en", "de")], "2").await;
    assert_eq!(failed, Err(Problem { reason: Reason::Offline, language: Some("de") }));
}

#[tokio::test]
async fn a_room_that_has_not_earned_a_language_changes_nothing() {
    let (world, folder) = (world(), Folder::new("unearned"));
    let cdn = serve(world.files.clone(), false).await;
    let told = Arc::new(AtomicUsize::new(0));
    let counter = Arc::clone(&told);
    let announce = Box::new(move |_| {
        counter.fetch_add(1, Ordering::SeqCst);
    });
    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), announce);
    assert!(!store.check_for_room(&[world.direction("es", "en")], "room", false).await);
    assert!(store.languages().await.languages.is_empty());
    assert_eq!(cdn.asked.load(Ordering::SeqCst) + told.load(Ordering::SeqCst), 0);
}

#[tokio::test]
async fn a_damaged_file_is_found_deleted_and_fetched_again() {
    let (world, folder) = (world(), Folder::new("damaged"));
    let cdn = serve(world.files.clone(), false).await;
    let route = [world.direction("es", "en")];
    Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet()).get_for_click(&route, "1").await.unwrap();
    let model = &route[0].model;
    std::fs::write(folder.0.join(&model.sha256), vec![0; model.size as usize]).unwrap();
    std::fs::write(folder.0.join("stranger"), b"x").unwrap();

    let store = Store::serving(world.directions, folder.0.clone(), cdn.url.clone(), quiet());
    assert!(store.installed().await.contains("es"), "the right size passes the first look");
    assert!(!folder.files().contains(&"stranger".to_string()));
    assert_eq!(store.load(route[0]).err(), Some(Reason::BadFile));
    assert!(!store.installed().await.contains("es"));
    assert_eq!(store.get_for_click(&route, "2").await, Ok(()));
    assert_eq!(std::fs::read(folder.0.join(&model.sha256)).unwrap().len() as u64, model.size);
}
