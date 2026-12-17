//! Which language a chat line is written in.
//!
//! Scripts used by one language name it outright. Latin, Cyrillic, Arabic and Devanagari
//! lines go through `langid.bin`, a small character n-gram model trained on Tatoeba
//! sentences made to look like chat (short, no accents or capitals, shorthand). It is tied
//! to the languages and the `words`, `features` and `bucket` functions below.

use std::cmp::Ordering;
use std::collections::HashSet;
use std::sync::LazyLock;

const LANGUAGES: &[&str] = &[
    "en", "es", "pt", "fr", "de", "it", "pl", "tr", "nl", "sv", "da", "nb", "fi", "hu", "cs", "sk", "sl", "hr", "ro",
    "id", "tl", "vi", "ca", "gl", "eu", "et", "lv", "lt", "sq", "is", "az", "ru", "uk", "be", "bg", "sr", "ar", "fa",
    "ur", "hi", "mr",
];
const BUCKETS: usize = 16_384;
/// How many Latin letters one letter of any other script counts for in a mixed line.
const LETTER_WORTH_OUTSIDE_LATIN: usize = 3;

/// Languages told apart by their script that no model covers yet, with their names.
pub fn unsupported_name(code: &str) -> Option<String> {
    Some(crate::services::i18n::t(match code {
        "ka" => "rs-chat-translate-lang-ka",
        "hy" => "rs-chat-translate-lang-hy",
        "am" => "rs-chat-translate-lang-am",
        "km" => "rs-chat-translate-lang-km",
        "lo" => "rs-chat-translate-lang-lo",
        "my" => "rs-chat-translate-lang-my",
        "si" => "rs-chat-translate-lang-si",
        "pa" => "rs-chat-translate-lang-pa",
        _ => return None,
    }))
}

#[derive(Debug, Clone, PartialEq)]
pub struct Guess {
    /// Candidates, most likely first. Never empty.
    pub ranked: Vec<(&'static str, f32)>,
    /// The script alone named the language.
    pub by_script: bool,
    pub letters: usize,
    pub words: usize,
}

impl Guess {
    pub fn language(&self) -> &'static str {
        self.ranked[0].0
    }

    /// How likely the leading language is. Both written forms of Chinese count for either.
    pub fn confidence(&self) -> f32 {
        let lead = self.language();
        let same = |language: &str| language == lead || (is_chinese(language) && is_chinese(lead));
        self.ranked.iter().filter(|(l, _)| same(l)).map(|(_, p)| p).sum()
    }

    /// The language is clear, and for Chinese the written form too.
    pub fn is_settled_by_script(&self) -> bool {
        self.by_script && self.ranked[0].1 >= 0.8
    }

    /// The guess for someone who reads `language`: Chinese that could be either written form
    /// is the form they read.
    pub fn read_by(&self, language: &'static str) -> Guess {
        let either_form = is_chinese(self.language()) && self.chance_of(SIMPLIFIED) == self.chance_of(TRADITIONAL);
        if !either_form || !is_chinese(language) {
            return self.clone();
        }
        let mut ranked: Vec<_> = self.ranked.iter().copied().filter(|(l, _)| !is_chinese(l)).collect();
        ranked.insert(0, (language, self.confidence()));
        Guess { ranked, ..self.clone() }
    }

    pub fn chance_of(&self, language: &str) -> f32 {
        self.ranked.iter().find(|(l, _)| *l == language).map_or(0.0, |(_, p)| *p)
    }

    /// The same guess with each candidate weighed by how much of the room speaks it.
    pub fn weighed(&self, share: impl Fn(&str) -> f32) -> Guess {
        const FLOOR: f32 = 0.05;
        let mut ranked: Vec<_> = self.ranked.iter().map(|(l, p)| (*l, p * (FLOOR + share(l)))).collect();
        let total: f32 = ranked.iter().map(|(_, p)| p).sum();
        ranked.iter_mut().for_each(|(_, p)| *p /= total);
        ranked.sort_by(|a, b| b.1.total_cmp(&a.1));
        Guess { ranked, ..self.clone() }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Script {
    Latin,
    Cyrillic,
    Arabic,
    Devanagari,
    Han,
    Kana,
    Single(&'static str),
}

fn script_of(c: char) -> Option<Script> {
    Some(match c as u32 {
        0x3005..=0x3007 | 0x3400..=0x4DBF | 0x4E00..=0x9FFF => Script::Han,
        0x3041..=0x30FF | 0xFF66..=0xFF9D => Script::Kana,
        0x1100..=0x11FF | 0x3130..=0x318F | 0xAC00..=0xD7AF => Script::Single("ko"),
        0x0400..=0x052F => Script::Cyrillic,
        0x0600..=0x06FF | 0x0750..=0x077F | 0xFB50..=0xFDFF | 0xFE70..=0xFEFC => Script::Arabic,
        0x0900..=0x097F => Script::Devanagari,
        0x0370..=0x03FF | 0x1F00..=0x1FFF => Script::Single("el"),
        0x0590..=0x05FF => Script::Single("he"),
        0x0E00..=0x0E7F => Script::Single("th"),
        0x0980..=0x09FF => Script::Single("bn"),
        0x0A80..=0x0AFF => Script::Single("gu"),
        0x0B80..=0x0BFF => Script::Single("ta"),
        0x0C00..=0x0C7F => Script::Single("te"),
        0x0C80..=0x0CFF => Script::Single("kn"),
        0x0D00..=0x0D7F => Script::Single("ml"),
        0x10A0..=0x10FF => Script::Single("ka"),
        0x0530..=0x058F => Script::Single("hy"),
        0x1200..=0x137F => Script::Single("am"),
        0x1780..=0x17FF => Script::Single("km"),
        0x0E80..=0x0EFF => Script::Single("lo"),
        0x1000..=0x109F => Script::Single("my"),
        0x0D80..=0x0DFF => Script::Single("si"),
        0x0A00..=0x0A7F => Script::Single("pa"),
        _ if c.is_alphabetic() && (c as u32) < 0x0250 || (0x1E00..=0x1EFF).contains(&(c as u32)) => Script::Latin,
        _ => return None,
    })
}

fn group_of(language: &str) -> Script {
    match language {
        "ru" | "uk" | "be" | "bg" | "sr" => Script::Cyrillic,
        "ar" | "fa" | "ur" => Script::Arabic,
        "hi" | "mr" => Script::Devanagari,
        _ => Script::Latin,
    }
}

/// `None` when the text has no letters a language could be read from.
pub fn detect(text: &str) -> Option<Guess> {
    let mut counts: Vec<(Script, usize)> = Vec::new();
    let mut letters = 0;
    for script in text.chars().filter_map(script_of) {
        letters += 1;
        match counts.iter_mut().find(|(s, _)| *s == script) {
            Some((_, n)) => *n += 1,
            None => counts.push((script, 1)),
        }
    }
    let count = |script: Script| counts.iter().find(|(s, _)| *s == script).map_or(0, |(_, n)| *n);
    let words = text.split_whitespace().filter(|w| w.chars().any(char::is_alphabetic)).count();
    let only = |ranked: Vec<(&'static str, f32)>| Some(Guess { ranked, by_script: true, letters, words });

    let (kana, han) = (count(Script::Kana), count(Script::Han));
    let weight = |(script, n): &(Script, usize)| if *script == Script::Latin { *n } else { n * LETTER_WORTH_OUTSIDE_LATIN };
    let spoken = counts.iter().filter(|(s, _)| !matches!(s, Script::Kana | Script::Han)).map(weight).max().unwrap_or(0);
    if (kana + han) * LETTER_WORTH_OUTSIDE_LATIN > spoken {
        return only(if kana > 0 { vec![("ja", 1.0)] } else { chinese(text) });
    }
    match counts.iter().max_by_key(|entry| weight(entry))?.0 {
        Script::Single(language) => only(vec![(language, 1.0)]),
        script => {
            let ranked = classify(text, script)?;
            Some(Guess { ranked, by_script: false, letters, words })
        }
    }
}

const SIMPLIFIED: &str = "zh-Hans";
const TRADITIONAL: &str = "zh-Hant";

pub fn is_chinese(language: &str) -> bool {
    language == SIMPLIFIED || language == TRADITIONAL
}

/// Common characters that only one written form of Chinese uses: those GB 2312 has and Big5
/// lacks on the first line, and the other way around on the second.
static FORMS: LazyLock<[HashSet<char>; 2]> = LazyLock::new(|| {
    let mut lines = include_str!("chinese_forms.txt").lines().map(|line| line.chars().collect());
    [(); 2].map(|()| lines.next().unwrap_or_default())
});

/// Han characters alone: the written form picks between the two kinds of Chinese, and
/// Japanese stays possible so a Japanese room can claim the line.
fn chinese(text: &str) -> Vec<(&'static str, f32)> {
    let [simplified, traditional] = [0, 1].map(|form| text.chars().filter(|c| FORMS[form].contains(c)).count());
    match simplified.cmp(&traditional) {
        Ordering::Greater => vec![(SIMPLIFIED, 0.85), (TRADITIONAL, 0.08), ("ja", 0.07)],
        Ordering::Less => vec![(TRADITIONAL, 0.85), (SIMPLIFIED, 0.08), ("ja", 0.07)],
        Ordering::Equal => vec![(SIMPLIFIED, 0.425), (TRADITIONAL, 0.425), ("ja", 0.15)],
    }
}

struct Model {
    scale: f32,
    weights: &'static [u8],
}

static MODEL: LazyLock<Model> = LazyLock::new(|| {
    let bytes: &'static [u8] = include_bytes!("langid.bin");
    let (scale, weights) = bytes.split_at(4);
    assert_eq!(weights.len(), BUCKETS * LANGUAGES.len(), "langid.bin does not match this list of languages");
    Model { scale: f32::from_le_bytes([scale[0], scale[1], scale[2], scale[3]]), weights }
});

fn classify(text: &str, script: Script) -> Option<Vec<(&'static str, f32)>> {
    let n = LANGUAGES.len();
    let mut sums = vec![0i32; n];
    let count = features(&words(text), |bucket| {
        for (sum, weight) in sums.iter_mut().zip(&MODEL.weights[bucket * n..(bucket + 1) * n]) {
            *sum += i32::from(*weight as i8);
        }
    });
    if count == 0 {
        return None;
    }
    let scale = MODEL.scale / (count as f32).sqrt();
    let mut ranked: Vec<(&'static str, f32)> =
        LANGUAGES.iter().zip(&sums).filter(|(l, _)| group_of(l) == script).map(|(l, s)| (*l, *s as f32 * scale)).collect();
    let top = ranked.iter().map(|(_, s)| *s).fold(f32::MIN, f32::max);
    ranked.iter_mut().for_each(|(_, s)| *s = (*s - top).exp());
    let total: f32 = ranked.iter().map(|(_, p)| p).sum();
    ranked.iter_mut().for_each(|(_, p)| *p /= total);
    ranked.sort_by(|a, b| b.1.total_cmp(&a.1));
    Some(ranked)
}

fn words(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut word = String::new();
    let mut run = 0;
    for c in text.chars().flat_map(char::to_lowercase) {
        if c.is_alphabetic() || ('\u{300}'..='\u{36f}').contains(&c) || ('\u{900}'..='\u{97f}').contains(&c) {
            run = if word.ends_with(c) { run + 1 } else { 1 };
            if run <= 2 {
                word.push(c);
            }
        } else if !word.is_empty() && c != '\'' && c != '’' {
            out.push(std::mem::take(&mut word));
            run = 0;
        }
    }
    if !word.is_empty() {
        out.push(word);
    }
    out
}

fn features(words: &[String], mut each: impl FnMut(usize)) -> usize {
    let mut count = 0;
    for word in words {
        let chars: Vec<char> = std::iter::once('<').chain(word.chars()).chain(std::iter::once('>')).collect();
        for n in 1..=4usize {
            for gram in chars.windows(n) {
                if n == 1 && (gram[0] == '<' || gram[0] == '>') {
                    continue;
                }
                each(bucket(gram, n as u32));
                count += 1;
            }
        }
        if chars.len() > 4 {
            each(bucket(&chars, 9));
            count += 1;
        }
    }
    count
}

fn bucket(gram: &[char], salt: u32) -> usize {
    let mut hash = 0x811c_9dc5u32 ^ salt.wrapping_mul(0x9e37_79b1);
    for &c in gram {
        for byte in (c as u32).to_le_bytes() {
            hash = (hash ^ u32::from(byte)).wrapping_mul(0x0100_0193);
        }
    }
    ((hash ^ (hash >> 15)) as usize) % BUCKETS
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chat_lines_are_read_without_accents_or_capitals() {
        for (language, lines) in [
            ("es", ["no puedo creer que haya fallado ese tiro", "alguien sabe a que hora empieza el torneo", "que buena jugada hermano"]),
            ("pt", ["boa noite galera cheguei agora", "esse jogo ta muito caro no brasil", "nao acredito que ele errou isso"]),
            ("fr", ["c'est quoi la musique en fond svp", "il est trop fort ce mec", "bonsoir a tous comment ca va"]),
            ("de", ["kann mir jemand sagen welche maus er benutzt", "ich schaue dich schon seit drei jahren", "was macht der da digga"]),
            ("it", ["ma che cosa sta facendo questo", "non ci posso credere ragazzi", "buonasera a tutti come state"]),
            ("pl", ["kiedy zaczyna sie turniej", "nie wiem co on robi", "ale gra niesamowita"]),
            ("tr", ["bu oyun ne zaman cikacak", "cok iyi oynuyorsun abi", "herkese iyi aksamlar"]),
            ("en", ["that clutch was insane how did he hit that", "what time does the tournament start", "first time here love the vibes"]),
            ("ru", ["привет чат что я пропустил", "когда начнется турнир", "это было просто невероятно"]),
            ("uk", ["привіт чат що я пропустив", "коли почнеться турнір", "це було просто неймовірно"]),
            ("tl", ["ang galing mo naman kuya", "anong oras magsisimula ang laro", "salamat sa stream mo"]),
        ] {
            for line in lines {
                let guess = detect(line).unwrap();
                assert_eq!(guess.language(), language, "{line}: {:?}", &guess.ranked[..3]);
                assert!(!guess.by_script);
            }
        }
    }

    #[test]
    fn a_script_of_its_own_names_the_language() {
        for (line, language) in [
            ("今のプレイ上手すぎる！", "ja"), ("草ｗ", "zh-Hans"), ("ㅋㅋㅋㅋ 진짜 웃기네", "ko"), ("主播今天几点下播", "zh-Hans"),
            ("這個遊戲很難", "zh-Hant"), ("สวัสดีครับทุกคน", "th"), ("καλησπέρα σε όλους", "el"), ("ערב טוב לכולם", "he"),
            ("გამარჯობა", "ka"), ("gg お疲れ様でした", "ja"),
        ] {
            let guess = detect(line).unwrap();
            assert_eq!(guess.language(), language, "{line}");
            assert!(guess.by_script, "{line}");
        }
        assert_eq!(unsupported_name("ka").as_deref(), Some("Georgian"));
    }

    #[test]
    fn chinese_that_could_be_either_form_is_the_readers_own() {
        for line in ["晚安", "主播加油", "笑死", "真的假的"] {
            let guess = detect(line).unwrap();
            assert!(!guess.is_settled_by_script(), "{line}");
            assert!(guess.confidence() > 0.8, "it is still clearly Chinese: {line}");
            assert_eq!(guess.read_by("zh-Hant").language(), "zh-Hant");
            assert_eq!(guess.read_by("zh-Hans").language(), "zh-Hans");
            assert_eq!(guess.read_by("en"), guess);
        }
        for line in ["what time does the tournament start", "今のプレイ上手すぎる", "alguien sabe a que hora empieza"] {
            let guess = detect(line).unwrap();
            assert_eq!(guess.read_by("zh-Hant"), guess, "{line}");
        }
        for (line, form) in [("好厉害", "zh-Hans"), ("太強了吧", "zh-Hant"), ("台灣隊加油", "zh-Hant"), ("今天的比赛真的太精彩了", "zh-Hans")] {
            let guess = detect(line).unwrap();
            assert!(guess.is_settled_by_script(), "{line}");
            assert_eq!(guess.read_by("zh-Hant").language(), form, "{line}");
            assert_eq!(guess.read_by("zh-Hans").language(), form, "{line}");
        }
    }

    #[test]
    fn a_line_without_letters_has_no_language() {
        for line in ["", "123 !!!", "🔥🔥", "... ???"] {
            assert!(detect(line).is_none(), "{line}");
        }
    }

    #[test]
    fn every_language_the_model_knows_can_be_translated() {
        for language in LANGUAGES {
            assert!(super::super::catalog::known(language).is_some(), "{language}");
        }
    }

    #[test]
    fn a_room_settles_a_line_that_could_be_two_languages() {
        let alone = detect("草").unwrap();
        assert_eq!(alone.language(), "zh-Hans");
        assert_eq!(alone.weighed(|l| if l == "ja" { 1.0 } else { 0.0 }).language(), "ja");
    }
}
