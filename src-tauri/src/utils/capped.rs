//! Small caches with one entry per channel, user or game, which forget the
//! entry used longest ago once they are full.

use lru::LruCache;
use std::collections::HashMap;
use std::num::NonZeroUsize;
use std::time::{Duration, Instant};

pub type Capped<V> = LruCache<String, V>;

/// How many channels, users or games such a cache remembers.
pub const CAP: usize = 256;

pub fn capped<V>() -> Capped<V> {
    capped_at(CAP)
}

pub fn capped_at<V>(cap: usize) -> Capped<V> {
    LruCache::new(NonZeroUsize::new(cap.max(1)).unwrap_or(NonZeroUsize::MIN))
}

/// Puts an entry in. A full cache lets go of the entry used longest ago that
/// `in_use` does not name, so a chat open all day keeps its own.
pub fn put_keeping<V>(cache: &mut Capped<V>, key: String, value: V, in_use: impl Fn(&str) -> bool) {
    if cache.len() >= cache.cap().get() && !cache.contains(&key) {
        let idle = cache.iter().rev().map(|(k, _)| k).find(|k| !in_use(k.as_str())).cloned();
        if let Some(idle) = idle {
            cache.pop(&idle);
        }
    }
    cache.put(key, value);
}

/// Puts an answer in a map of timed answers, dropping those `ttl` has already
/// made useless.
pub fn put_fresh<V>(map: &mut HashMap<String, (Instant, V)>, key: String, value: V, ttl: Duration) {
    map.retain(|_, (at, _)| at.elapsed() < ttl);
    map.insert(key, (Instant::now(), value));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn answers_past_their_time_go_when_a_new_one_comes_in() {
        let ttl = Duration::from_millis(40);
        let mut map = HashMap::new();
        for i in 0..50 {
            put_fresh(&mut map, format!("old{i}"), i, ttl);
        }
        std::thread::sleep(ttl + Duration::from_millis(20));
        put_fresh(&mut map, "new".into(), 1, ttl);
        assert_eq!(map.len(), 1);
        assert_eq!(map.get("new").map(|(_, v)| *v), Some(1));
        put_fresh(&mut map, "newer".into(), 2, Duration::from_secs(60));
        assert!(map.contains_key("new"), "an answer still good stays");
    }

    #[test]
    fn a_full_cache_forgets_the_entry_used_longest_ago() {
        let mut cache = capped::<usize>();
        for i in 0..CAP {
            cache.put(format!("c{i}"), i);
        }
        assert_eq!(cache.get("c0"), Some(&0), "read again, so recent");
        for i in CAP..CAP + 10 {
            cache.put(format!("c{i}"), i);
        }
        assert_eq!(cache.len(), CAP);
        assert!(cache.contains("c0"));
        assert!(!cache.contains("c1"));
        assert!(cache.contains(format!("c{}", CAP + 9).as_str()));
    }

    #[test]
    fn an_entry_in_use_outlives_any_number_of_newer_ones() {
        let mut cache = capped_at::<usize>(4);
        let open = |k: &str| k == "open";
        put_keeping(&mut cache, "open".into(), 0, open);
        for i in 0..20 {
            put_keeping(&mut cache, format!("c{i}"), i, open);
        }
        assert_eq!(cache.len(), 4);
        assert_eq!(cache.peek("open"), Some(&0));
        assert!(cache.contains("c19"));
        assert!(!cache.contains("c0"));
    }
}
