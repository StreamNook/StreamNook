// Which languages auto-translate touches: every one, only the picked ones, or all but them.
use super::catalog;
use super::detect::is_chinese;
use crate::models::settings::{ChatTranslationSettings, TranslateFrom};

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Sources {
    from: TranslateFrom,
    languages: Vec<&'static str>,
}

impl Sources {
    pub fn of(settings: &ChatTranslationSettings) -> Sources {
        let languages = settings.auto_translate_languages.iter().filter_map(|code| catalog::code_for(code)).collect();
        Sources { from: settings.auto_translate_from, languages }
    }

    /// With nothing picked, every language is included whatever the choice.
    pub fn include(&self, language: &str) -> bool {
        let picked = self
            .languages
            .iter()
            .any(|held| catalog::same_for_readers(held, language) || (is_chinese(held) && is_chinese(language)));
        match self.from {
            _ if self.languages.is_empty() => true,
            TranslateFrom::Every => true,
            TranslateFrom::Only => picked,
            TranslateFrom::Except => !picked,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sources(from: TranslateFrom, languages: &[&str]) -> Sources {
        Sources::of(&ChatTranslationSettings {
            auto_translate_from: from,
            auto_translate_languages: languages.iter().map(|l| l.to_string()).collect(),
            ..ChatTranslationSettings::default()
        })
    }

    #[test]
    fn only_the_picked_languages_or_all_but_them() {
        let only = sources(TranslateFrom::Only, &["de", "zh-CN", "nope"]);
        assert!(only.include("de") && only.include("zh-Hant"));
        assert!(!only.include("es"));
        let except = sources(TranslateFrom::Except, &["es", "hr"]);
        assert!(!except.include("es") && !except.include("sr"));
        assert!(except.include("de"));
        assert!(sources(TranslateFrom::Every, &["de"]).include("es"));
        assert!(sources(TranslateFrom::Only, &[]).include("es"));
    }
}
