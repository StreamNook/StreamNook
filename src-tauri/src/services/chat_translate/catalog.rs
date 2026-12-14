//! The languages StreamNook can translate and the files each one needs.
//!
//! `models.json` is compiled in and written by `tools/translation-models/models.mjs`. The app
//! only downloads files named there and checks each against the hash it holds.

use serde::Deserialize;
use std::collections::BTreeMap;
use std::sync::LazyLock;

#[derive(Debug, Deserialize)]
pub struct ModelFile {
    pub sha256: String,
    pub size: u64,
    pub packed: u64,
}

/// One translation direction. Every direction has English on one side.
#[derive(Debug, Deserialize)]
pub struct Direction {
    pub from: String,
    pub to: String,
    pub model: ModelFile,
    pub src: ModelFile,
    pub trg: ModelFile,
}

impl Direction {
    /// The language this direction belongs to: its side that is not English.
    pub fn language(&self) -> &str {
        if self.from == ENGLISH {
            &self.to
        } else {
            &self.from
        }
    }

    /// The files to download, each once.
    pub fn files(&self) -> Vec<&ModelFile> {
        let mut files = vec![&self.model, &self.src];
        if self.trg.sha256 != self.src.sha256 {
            files.push(&self.trg);
        }
        files
    }

    pub fn packed(&self) -> u64 {
        self.files().iter().map(|f| f.packed).sum()
    }
}

#[derive(Debug, Deserialize)]
struct Catalog {
    names: BTreeMap<String, String>,
    directions: Vec<Direction>,
}

pub const ENGLISH: &str = "en";

static CATALOG: LazyLock<Catalog> =
    LazyLock::new(|| serde_json::from_str(include_str!("models.json")).expect("models.json is checked by a test"));

pub fn directions() -> &'static [Direction] {
    &CATALOG.directions
}

pub fn direction(from: &str, to: &str) -> Option<&'static Direction> {
    CATALOG.directions.iter().find(|d| d.from == from && d.to == to)
}

/// The catalog's own copy of a language code, when it has one.
pub fn known(code: &str) -> Option<&'static str> {
    CATALOG.names.get_key_value(code).map(|(code, _)| code.as_str())
}

pub fn name(code: &str) -> Option<&'static str> {
    CATALOG.names.get(code).map(String::as_str)
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Offered {
    pub code: &'static str,
    pub name: &'static str,
    /// What it takes to download, to read it in English.
    pub bytes: u64,
}

pub fn offered() -> Vec<Offered> {
    let mut all: Vec<_> = directions()
        .iter()
        .filter(|d| d.to == ENGLISH)
        .filter_map(|d| Some(Offered { code: &d.from, name: name(&d.from)?, bytes: d.packed() }))
        .collect();
    all.sort_by_key(|offered| offered.name);
    all
}

/// The directions that take `from` to `to`: one when either side is English, else two
/// through English.
pub fn route(from: &str, to: &str) -> Option<Vec<&'static Direction>> {
    if from == ENGLISH || to == ENGLISH {
        return Some(vec![direction(from, to)?]);
    }
    Some(vec![direction(from, ENGLISH)?, direction(ENGLISH, to)?])
}

/// The catalog code for an app or device language code (`zh-TW`, `no`, `fil`).
pub fn code_for(app_code: &str) -> Option<&'static str> {
    let mapped = match app_code {
        "zh-CN" | "zh" => "zh-Hans",
        "zh-TW" => "zh-Hant",
        "no" | "nn" => "nb",
        "fil" => "tl",
        "iw" => "he",
        "in" => "id",
        other => other,
    };
    known(mapped)
}

/// Languages that read as one another in chat, so a line in one is not translated to another.
pub fn same_for_readers(a: &str, b: &str) -> bool {
    const CLOSE: &[&[&str]] = &[&["hr", "bs", "sr"], &["id", "ms"]];
    a == b || CLOSE.iter().any(|group| group.contains(&a) && group.contains(&b))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn every_direction_is_complete_and_goes_through_english() {
        let mut seen = HashSet::new();
        assert!(directions().len() > 100);
        for d in directions() {
            assert!(seen.insert((&d.from, &d.to)), "{} to {} twice", d.from, d.to);
            assert!((d.from == ENGLISH) != (d.to == ENGLISH), "{} to {}", d.from, d.to);
            assert!(name(d.language()).is_some(), "no name for {}", d.language());
            for file in d.files() {
                assert_eq!(file.sha256.len(), 64);
                assert!(file.sha256.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)));
                assert!((10_000..80_000_000).contains(&file.size), "{} bytes", file.size);
                assert!(file.packed <= file.size);
            }
        }
        for d in directions() {
            assert!(direction(&d.to, &d.from).is_some(), "{} has only one direction", d.language());
        }
    }

    #[test]
    fn every_language_the_settings_offer_has_files_both_ways() {
        let source = include_str!("../../../../src/utils/chatTranslation.ts");
        let start = source.find("TARGET_LANGUAGE_OPTIONS").expect("the options list");
        let list = &source[start..start + source[start..].find("];").expect("the end of the list")];
        let codes: Vec<&str> =
            list.split("code: '").skip(1).map(|rest| rest.split('\'').next().unwrap()).filter(|c| *c != "auto").collect();
        assert!(codes.len() >= 20, "{codes:?}");
        for code in codes {
            let mapped = code_for(code).unwrap_or_else(|| panic!("{code} is offered but has no files"));
            if mapped != ENGLISH {
                assert!(direction(ENGLISH, mapped).is_some(), "nothing translates to {code}");
                assert!(direction(mapped, ENGLISH).is_some(), "nothing translates from {code}");
            }
        }
    }

    #[test]
    fn a_route_without_english_takes_two_files() {
        let legs = route("es", "de").unwrap();
        assert_eq!(legs.iter().map(|d| (d.from.as_str(), d.to.as_str())).collect::<Vec<_>>(), [("es", "en"), ("en", "de")]);
        assert_eq!(route("ja", "en").unwrap().len(), 1);
        assert!(route("ka", "en").is_none());
    }
}
