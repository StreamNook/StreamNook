//! Small clean-ups that help the engine read chat. Each rule is here because it moved real
//! chat lines closer to a reference translation; stretched letters are left alone because
//! squeezing them did the opposite.

type Shorthand = (&'static str, &'static str);

const SPANISH: &[Shorthand] = &[
    ("q", "que"), ("k", "que"), ("xq", "porque"), ("pq", "porque"), ("porq", "porque"), ("xk", "porque"),
    ("tb", "también"), ("tmb", "también"), ("bn", "bien"), ("toy", "estoy"), ("ta", "está"), ("tas", "estás"),
    ("pa", "para"), ("d", "de"), ("x", "por"), ("xfa", "por favor"), ("porfa", "por favor"),
    ("finde", "fin de semana"), ("msj", "mensaje"), ("grax", "gracias"), ("ntp", "no te preocupes"),
    ("wey", "amigo"), ("guey", "amigo"),
];

const PORTUGUESE: &[Shorthand] = &[
    ("q", "que"), ("vc", "você"), ("vcs", "vocês"), ("pq", "porque"), ("tb", "também"), ("tbm", "também"),
    ("mt", "muito"), ("mto", "muito"), ("mta", "muita"), ("mts", "muitos"), ("eh", "é"), ("ta", "está"),
    ("tá", "está"), ("to", "estou"), ("tô", "estou"), ("tava", "estava"), ("pra", "para"), ("pro", "para o"),
    ("n", "não"), ("ñ", "não"), ("hj", "hoje"), ("agr", "agora"), ("dps", "depois"), ("blz", "beleza"),
    ("vlw", "valeu"), ("obg", "obrigado"), ("cmg", "comigo"), ("ctg", "contigo"), ("msm", "mesmo"),
    ("nd", "nada"), ("td", "tudo"), ("qnd", "quando"), ("qm", "quem"), ("oq", "o que"), ("slk", "nossa"),
    ("mn", "mano"), ("vei", "cara"), ("véi", "cara"),
];

const FRENCH: &[Shorthand] = &[
    ("mdr", "haha"), ("mdrr", "haha"), ("ptdr", "haha"), ("jpp", "je n'en peux plus"), ("jsp", "je ne sais pas"),
    ("tkt", "ne t'inquiète pas"), ("stp", "s'il te plaît"), ("svp", "s'il vous plaît"), ("slt", "salut"),
    ("bjr", "bonjour"), ("bsr", "bonsoir"), ("cc", "coucou"), ("c", "c'est"), ("cest", "c'est"), ("ct", "c'était"),
    ("jai", "j'ai"), ("jsuis", "je suis"), ("chui", "je suis"), ("pk", "pourquoi"), ("pq", "pourquoi"),
    ("pcq", "parce que"), ("qqn", "quelqu'un"), ("tlm", "tout le monde"), ("dsl", "désolé"), ("deso", "désolé"),
    ("bcp", "beaucoup"), ("auj", "aujourd'hui"), ("mtn", "maintenant"), ("ds", "dans"), ("ya", "il y a"),
    ("y'a", "il y a"), ("frr", "frère"), ("wsh", "wesh"),
];

const GERMAN: &[Shorthand] = &[
    ("digga", "Alter"), ("diggah", "Alter"), ("digger", "Alter"), ("vllt", "vielleicht"), ("vlt", "vielleicht"),
    ("iwie", "irgendwie"), ("iwas", "irgendwas"), ("iwo", "irgendwo"), ("iwann", "irgendwann"), ("jz", "jetzt"),
    ("jtz", "jetzt"), ("ne", "eine"), ("nen", "einen"), ("ner", "einer"), ("nem", "einem"), ("is", "ist"),
    ("nich", "nicht"), ("ned", "nicht"), ("net", "nicht"), ("eig", "eigentlich"), ("eigtl", "eigentlich"),
    ("bzw", "beziehungsweise"), ("kp", "keine Ahnung"), ("ka", "keine Ahnung"), ("hab", "habe"),
    ("gn8", "gute Nacht"), ("glaub", "glaube"), ("wär", "wäre"), ("ma", "mal"),
];

fn shorthands(language: &str) -> &'static [Shorthand] {
    match language {
        "es" => SPANISH,
        "pt" => PORTUGUESE,
        "fr" => FRENCH,
        "de" => GERMAN,
        _ => &[],
    }
}

/// The text to hand the engine for a span written in `language`.
pub fn before(span: &str, language: &str) -> String {
    let table = shorthands(language);
    let cased: Vec<char> = span.chars().filter(|c| c.is_lowercase() || c.is_uppercase()).collect();
    let shouting = cased.len() >= 4 && cased.iter().all(|c| c.is_uppercase());
    let mut out = String::with_capacity(span.len() + 8);
    for word in span.split_whitespace() {
        let word = if shouting { word.to_lowercase() } else { word.to_string() };
        let core = word.trim_matches(|c: char| !c.is_alphanumeric());
        let lower = core.to_lowercase();
        let expanded = table.iter().find(|(short, _)| *short == lower).map(|(_, full)| word.replacen(core, full, 1));
        if !out.is_empty() {
            out.push(' ');
        }
        out.push_str(expanded.as_deref().unwrap_or(&word));
    }
    let mut chars = out.chars();
    if let Some(first) = chars.next() {
        out = first.to_uppercase().chain(chars).collect();
    }
    if closes_without_a_stop(&out) {
        out.push('.');
    }
    out
}

/// The engine's answer for `span`, without the full stop `before` asked for.
pub fn after(span: &str, translated: &str) -> String {
    let translated = translated.trim();
    let added = closes_without_a_stop(span.trim());
    match translated.strip_suffix(['.', '。']) {
        Some(rest) if added && !rest.ends_with('.') => rest.trim_end().to_string(),
        _ => translated.to_string(),
    }
}

fn closes_without_a_stop(text: &str) -> bool {
    text.chars().next_back().is_some_and(char::is_alphanumeric)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shorthand_grows_only_in_its_own_language() {
        assert_eq!(before("vc jogou mt hj", "pt"), "Você jogou muito hoje.");
        assert_eq!(before("xq no viene, tb?", "es"), "Porque no viene, también?");
        assert_eq!(before("net ma is", "de"), "Nicht mal ist.");
        assert_eq!(before("net ma is", "nl"), "Net ma is.");
    }

    #[test]
    fn shouting_becomes_a_sentence_and_names_keep_their_capitals() {
        assert_eq!(before("VAMOS EQUIPO!", "es"), "Vamos equipo!");
        assert_eq!(before("hola Juan", "es"), "Hola Juan.");
        assert_eq!(before("GG", "es"), "GG.");
    }

    #[test]
    fn the_stop_we_add_is_taken_off_and_theirs_stays() {
        assert_eq!(after("hola amigo", "Hello friend."), "Hello friend");
        assert_eq!(after("Hola amigo.", "Hello friend."), "Hello friend.");
        assert_eq!(after("hola amigo", "Hello friend..."), "Hello friend...");
        assert_eq!(after("que pasa?", "What's up?"), "What's up?");
    }
}
