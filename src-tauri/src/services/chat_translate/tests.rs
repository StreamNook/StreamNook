use super::*;
use crate::models::settings::ChatTranslationSettings;
use serde_json::json;

fn line(id: &str, spans: &[&str], channel: &str) -> Line {
    Line { id: id.into(), text_spans: spans.iter().map(|s| s.to_string()).collect(), channel: channel.into() }
}

fn click_language(text: &str, to: &'static str, familiar: &[&str]) -> Option<&'static str> {
    language_of_click(&detect(text).unwrap(), to, |l| familiar.contains(&l))
}

#[test]
fn a_click_says_already_only_when_nearly_certain() {
    assert_eq!(click_language("that clutch was insane how did he hit that", "en", &[]), Some("en"));
    assert_eq!(click_language("no puedo creer que haya fallado ese tiro", "en", &[]), Some("es"));
    assert_eq!(click_language("今のプレイ上手すぎる", "en", &[]), Some("ja"));
}

#[test]
fn an_unclear_click_takes_a_language_we_have_or_says_it_cannot_tell() {
    let guess = Guess { ranked: vec![("gl", 0.4), ("es", 0.3), ("pt", 0.2), ("en", 0.1)], by_script: false, letters: 7, words: 2 };
    assert_eq!(language_of_click(&guess, "en", |_| false), None);
    assert_eq!(language_of_click(&guess, "en", |l| l == "es"), Some("es"));
    assert_eq!(language_of_click(&guess, "en", |l| l == "fr"), None, "never a language it does not look like");
}

fn offline_translator(name: &str) -> Translator {
    let folder = std::env::temp_dir().join(format!("sn-translate-{name}-{}", uuid::Uuid::new_v4()));
    Translator { store: Store::unreachable(folder), worker: Worker::new(Box::new(|_| Err(Reason::Engine))) }
}

#[tokio::test]
async fn a_failed_download_blames_the_language_that_is_missing() {
    let translator = offline_translator("blame");
    let failed = translator.click(line("1", &["that clutch was insane how did he hit that"], "a"), "de".into()).await;
    assert_eq!((failed.status, failed.reason), (Status::Failed, Some(Reason::Offline)));
    assert_eq!(failed.detected_lang, "en");
    assert_eq!(failed.problem_name.as_deref(), Some("German"), "English is never downloaded");
}

#[tokio::test]
async fn a_click_always_gets_an_answer() {
    let translator = offline_translator("answer");
    for text in ["123", "???", "o"] {
        let answer = translator.click(line(text, &[text], "a"), "en".into()).await;
        assert_ne!(answer.status, Status::Skipped, "{text}");
    }
}

#[tokio::test]
async fn auto_leaves_chinese_alone_for_someone_who_reads_chinese() {
    let translator = offline_translator("chinese");
    let lines = ["晚安", "台灣隊加油", "主播今天几点下播", "笑死", "太強了吧", "好厉害", "這個遊戲很難", "真的假的", "今天的比赛真的太精彩了"];
    for target in ["zh-TW", "zh-CN"] {
        for text in lines {
            let answer = translator.auto(line(text, &[text], "chinese-room"), target, &Sources::default()).await;
            assert_eq!(answer.status, Status::SameLanguage, "{text} for {target}");
        }
    }
    assert!(translator.store.languages().await.languages.is_empty(), "and downloads nothing");
    let own = translator.click(line("1", &["晚安"], "chinese-room"), "zh-TW".into()).await;
    assert_eq!(own.status, Status::SameLanguage);
}

#[tokio::test]
async fn auto_leaves_the_languages_someone_left_out() {
    let translator = offline_translator("left-out");
    let only_german = Sources::of(&ChatTranslationSettings {
        auto_translate_from: crate::models::settings::TranslateFrom::Only,
        auto_translate_languages: vec!["de".into()],
        ..ChatTranslationSettings::default()
    });
    for text in ["no puedo creer que haya fallado ese tiro", "cuando vuelve a jugar con sus amigos esta semana"] {
        translator.auto(line(text, &[text], "spanish-room"), "en", &only_german).await;
    }
    assert!(translator.store.languages().await.languages.is_empty(), "nothing is downloaded for a language left out");
    let clicked = translator.click(line("1", &["no puedo creer que haya fallado ese tiro"], "spanish-room"), "en".into()).await;
    assert_eq!(clicked.detected_lang, "es", "a click still means it");
}

#[test]
fn lines_everyone_understands_are_left_alone() {
    for text in ["gg", "LOL", "gg ez", "o7", "W", "haha lol", "xD", "123", "??"] {
        assert!(!worth_translating(text), "{text}");
    }
    for text in ["hola", "草", "привет", "que buena gg"] {
        assert!(worth_translating(text), "{text}");
    }
}

#[test]
fn words_go_back_between_the_emotes_with_their_spacing() {
    let raw: Vec<String> = ["Hola ", "", " ", " amigo!", "😀 "].map(String::from).to_vec();
    let spans = Spans::of(&raw);
    assert_eq!(spans.tidied("es"), ["Hola.", "Amigo!"]);
    assert_eq!(spans.filled(&raw, &["Hello.".into(), "Friend!".into()]), ["Hello ", "", " ", " Friend!", "😀 "]);
    assert_eq!(spans.filled(&raw, &[String::new(), "Friend!".into()])[0], "Hola ", "nothing is ever lost");
}

#[test]
fn a_huge_paste_is_cut_not_refused() {
    let raw = vec!["hola ".repeat(1_000), "y mas".to_string()];
    let spans = Spans::of(&raw);
    assert_eq!(spans.0.len(), 1);
    assert_eq!(spans.joined().chars().count(), MAX_CHARS);
}

#[test]
fn an_unchanged_line_is_not_called_translated() {
    let same = |out: &str| {
        let line = line("1", &["Faker "], "a");
        let spans = Spans::of(&line.text_spans);
        Translation::done(line, &spans, vec![out.into()], "es", "en").status
    };
    assert_eq!(same("faker."), Status::SameLanguage);
    assert_eq!(same("Forger."), Status::Translated);
}

#[test]
fn language_codes_are_read_in_every_form_a_device_gives_them() {
    for (raw, code) in [
        ("EN_us", Some("en")), ("pt-BR", Some("pt")), ("zh-Hant-HK", Some("zh-TW")), ("zh_CN", Some("zh-CN")),
        ("zh", Some("zh-CN")), ("auto", None), ("", None), ("fil-PH", Some("fil")),
    ] {
        assert_eq!(normalize_canonical_lang(raw).as_deref(), code, "{raw}");
    }
    assert_eq!(model_target("zh-TW"), "zh-Hant");
    assert_eq!(model_target("no"), "nb");
    assert_eq!(model_target("fil"), "tl");
}

#[test]
fn the_reader_gets_a_language_that_has_files() {
    let mut settings = Settings::default();
    assert_eq!(resolve_target_language(None, &settings), "en");
    settings.chat_translation.target_language = "de".into();
    assert_eq!(resolve_target_language(None, &settings), "de");
    assert_eq!(resolve_target_language(Some("fr"), &settings), "fr");
    assert_eq!(resolve_target_language(Some("auto"), &settings), "de");
    settings.chat_translation.target_language = "auto".into();
    settings.app_language = Some("es".into());
    assert_eq!(resolve_target_language(None, &settings), "es");
    settings.app_language = Some("eo".into());
    assert!(catalog::code_for(&resolve_target_language(None, &settings)).is_some());
}

#[test]
fn saved_settings_from_before_still_load() {
    let old = json!({
        "target_language": null,
        "engine": "deepl",
        "custom_endpoint": "https://x",
        "auto_translate_global": "yes",
        "auto_translate_channels": ["  Twitch:Alpha  ", "twitch:alpha", 42, "", "__BLENDED__"],
        "show_translate_button": null
    });
    let loaded: ChatTranslationSettings = serde_json::from_value(old).unwrap();
    let expected = ChatTranslationSettings {
        auto_translate_channels: vec!["twitch:alpha".into(), "__blended__".into()],
        ..ChatTranslationSettings::default()
    };
    assert_eq!(loaded, expected);
    let saved = serde_json::to_value(&loaded).unwrap();
    assert!(saved.get("engine").is_none() && saved.get("custom_endpoint").is_none());
}

#[test]
fn no_chat_line_can_leave_the_device() {
    for source in [
        include_str!("mod.rs"),
        include_str!("detect.rs"),
        include_str!("room.rs"),
        include_str!("tidy.rs"),
        include_str!("worker.rs"),
        include_str!("../../commands/chat_translate.rs"),
    ] {
        for network in ["http", "reqwest", "fetch_resumable", "TcpStream"] {
            assert!(!source.contains(network), "{network}");
        }
    }
}

/// The whole path with the real files: `cargo test real_chat -- --ignored --nocapture`.
#[tokio::test]
#[ignore = "downloads language files from the CDN"]
async fn real_chat_is_translated_with_the_real_files() {
    let folder = std::env::temp_dir().join(format!("sn-translate-real-{}", std::process::id()));
    let store = Store::new(folder.clone(), Box::new(|_| {}));
    let files = Arc::clone(&store);
    let translator = Translator { store, worker: Worker::new(Box::new(move |d| files.load(d))) };
    for (n, (text, to, word)) in [
        ("alguien sabe a que hora empieza el torneo", "en", "tournament"),
        ("esse jogo ta muito caro no brasil", "en", "Brazil"),
        ("今のプレイ上手すぎる！", "en", "good"),
        ("alguien sabe a que hora empieza el torneo", "de", "Turnier"),
        ("what time does the tournament start", "zh-TW", "比賽"),
    ]
    .into_iter()
    .enumerate()
    {
        let start = std::time::Instant::now();
        let done = translator.click(line(&n.to_string(), &[text], "real"), to.to_string()).await;
        println!("{:>6} ms  {text}  ->  {:?}", start.elapsed().as_millis(), done.translated_spans);
        assert_eq!(done.status, Status::Translated, "{done:?}");
        assert!(done.translated_spans[0].contains(word), "{done:?}");
    }
    let mut seen = Vec::new();
    for text in ["hoy no ha jugado nada bien la verdad", "cuando vuelve a jugar con sus amigos", "gg", "that was actually so clean"] {
        seen.push(translator.auto(line(text, &[text], "auto-room"), "en", &Sources::default()).await.status);
    }
    assert_eq!(seen, [Status::Translated, Status::Translated, Status::Skipped, Status::SameLanguage]);
    translator.store.remove("es", &translator.worker).await.unwrap();
    assert!(!translator.store.installed().await.contains("es"));
    let _ = std::fs::remove_dir_all(folder);
}
