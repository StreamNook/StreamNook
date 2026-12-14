//! What a chat room has been speaking lately. It settles short lines that could be several
//! languages, and decides when auto-translate may download one.

use super::detect::{detect, Guess};
use std::collections::hash_map::DefaultHasher;
use std::collections::VecDeque;
use std::hash::{Hash, Hasher};
use std::num::NonZeroUsize;
use std::sync::{LazyLock, Mutex};

const ROOMS: usize = 64;
const LINES: usize = 200;
/// Solid lines a room needs before it has a say in other lines.
const VOICE: usize = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Trust {
    Weak,
    Solid,
    Strong,
}

fn trust_in(guess: &Guess) -> Trust {
    let enough = |letters: usize, confidence: f32, words: usize| {
        if guess.by_script {
            guess.is_settled_by_script() && guess.letters >= letters
        } else {
            guess.confidence() >= confidence && guess.words >= words
        }
    };
    if enough(6, 0.9, 4) {
        Trust::Strong
    } else if enough(2, 0.8, 3) {
        Trust::Solid
    } else {
        Trust::Weak
    }
}

struct Line {
    language: &'static str,
    trust: Trust,
    id: u64,
    text: u64,
}

#[derive(Default)]
pub struct Room {
    lines: VecDeque<Line>,
}

fn fingerprint(text: &str) -> u64 {
    let mut hasher = DefaultHasher::new();
    text.to_lowercase().split_whitespace().for_each(|word| word.hash(&mut hasher));
    hasher.finish()
}

impl Room {
    fn from_history(texts: &[String]) -> Room {
        let mut room = Room::default();
        for text in texts {
            if let Some(guess) = detect(text) {
                room.hear(text, text, &guess);
            }
        }
        room
    }

    /// Counts a line once, however many windows show it or people paste it.
    pub fn hear(&mut self, id: &str, text: &str, guess: &Guess) {
        let (id, text) = (fingerprint(id), fingerprint(text));
        if self.lines.iter().any(|line| line.id == id || line.text == text) {
            return;
        }
        if self.lines.len() == LINES {
            self.lines.pop_front();
        }
        self.lines.push_back(Line { language: guess.language(), trust: trust_in(guess), id, text });
    }

    fn count(&self, language: &str, trust: Trust) -> usize {
        self.lines.iter().filter(|line| line.language == language && line.trust >= trust).count()
    }

    fn solid(&self) -> usize {
        self.lines.iter().filter(|line| line.trust >= Trust::Solid).count()
    }

    pub fn speaks(&self, language: &str) -> bool {
        self.count(language, Trust::Solid) > 0
    }

    pub fn settle(&self, guess: &Guess) -> Guess {
        let solid = self.solid();
        if solid < VOICE {
            return guess.clone();
        }
        guess.weighed(|language| self.count(language, Trust::Solid) as f32 / solid as f32)
    }

    /// Whether enough of the room speaks `language` to download it without being asked.
    pub fn earns(&self, language: &str) -> bool {
        let strong = self.count(language, Trust::Strong);
        let solid = self.count(language, Trust::Solid);
        (strong >= 3 && strong * 50 >= self.lines.len()) || (solid >= 2 && solid * 2 > self.solid())
    }
}

static MEMORY: LazyLock<Mutex<lru::LruCache<String, Room>>> =
    LazyLock::new(|| Mutex::new(lru::LruCache::new(NonZeroUsize::new(ROOMS).expect("not zero"))));

/// The form a room is remembered under, whatever form a window names it in.
pub fn key(channel: &str) -> String {
    let key = channel.trim().trim_start_matches('#').to_lowercase();
    key.strip_prefix("twitch:").map(str::to_string).unwrap_or(key)
}

/// Runs `f` on a room's memory, filled from the chat already held the first time.
pub fn with<R>(key: &str, f: impl FnOnce(&mut Room) -> R) -> R {
    let known = MEMORY.lock().unwrap_or_else(|e| e.into_inner()).contains(key);
    let fresh = (!known).then(|| Room::from_history(&crate::services::chat_history::ChatHistory::recent_texts(key, LINES)));
    let mut memory = MEMORY.lock().unwrap_or_else(|e| e.into_inner());
    f(memory.get_or_insert_mut(key.to_string(), || fresh.unwrap_or_default()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn room(lines: &[&str]) -> Room {
        Room::from_history(&lines.iter().map(|l| l.to_string()).collect::<Vec<_>>())
    }

    const SPANISH: [&str; 6] = [
        "no puedo creer que haya fallado ese tiro",
        "alguien sabe a que hora empieza el torneo",
        "el streamer esta muy cansado dejenlo dormir",
        "que buena jugada acaba de hacer hermano",
        "hoy no ha jugado nada bien la verdad",
        "cuando vuelve a jugar con sus amigos",
    ];

    #[test]
    fn an_english_chat_never_earns_another_language() {
        let lines = include_str!("english_chat.txt");
        let mut room = Room::default();
        for line in lines.lines() {
            if let Some(guess) = detect(line) {
                room.hear(line, line, &guess);
            }
            for other in ["es", "pt", "fr", "de", "it", "fi", "hu", "nl", "ca", "ro", "da", "nb", "sv", "id", "tl", "az", "tr"] {
                assert!(!room.earns(other), "{other} after {line}");
            }
        }
        assert!(room.lines.len() > 100);
        assert!(room.speaks("en"));
    }

    #[test]
    fn three_clear_lines_earn_a_language_and_one_does_not() {
        assert!(!room(&SPANISH[..1]).earns("es"));
        assert!(room(&SPANISH[..3]).earns("es"));
    }

    #[test]
    fn scripts_count_letters_because_they_have_no_word_gaps() {
        assert!(room(&["今のプレイ上手すぎる", "初見ですよろしくお願いします", "もう一回やってほしい"]).earns("ja"));
        assert!(room(&["今天的比赛真的太精彩了", "主播今天几点下播", "这个游戏真的很难玩"]).earns("zh-Hans"));
        assert!(room(&["สวัสดีครับทุกคน", "วันนี้เล่นเกมอะไร", "เก่งมากเลยครับ"]).earns("th"));
    }

    #[test]
    fn the_same_line_counts_once() {
        let mut room = Room::default();
        let guess = detect(SPANISH[0]).unwrap();
        room.hear("1", SPANISH[0], &guess);
        room.hear("1", SPANISH[0], &guess);
        room.hear("2", &SPANISH[0].to_uppercase(), &guess);
        assert_eq!(room.lines.len(), 1);
    }

    #[test]
    fn a_spanish_room_reads_a_short_line_as_spanish() {
        let guess = detect("que pasa").unwrap();
        assert_eq!(room(&SPANISH).settle(&guess).language(), "es");
        assert!(room(&SPANISH).settle(&guess).confidence() > 0.6);
    }

    #[test]
    fn two_rooms_do_not_share_a_memory() {
        let guess = detect(SPANISH[0]).unwrap();
        with("test-room-a", |room| room.hear("1", SPANISH[0], &guess));
        assert!(with("test-room-a", |room| room.speaks("es")));
        assert!(!with("test-room-b", |room| room.speaks("es")));
    }
}
