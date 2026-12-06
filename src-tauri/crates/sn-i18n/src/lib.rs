//! Pure-Rust Mozilla Fluent localization engine and embedded catalogs for StreamNook.
//!
//! Zero Tauri, WebView, or network dependencies so desktop, Android, iPhone,
//! and any future native Rust UI share one canonical localization source.

use std::borrow::Cow;
use std::collections::{BTreeMap, BTreeSet};

use fluent_bundle::concurrent::FluentBundle;
pub use fluent_bundle::{FluentArgs, FluentResource, FluentValue};
use fluent_syntax::ast;
use serde::{Deserialize, Serialize};
use unic_langid::LanguageIdentifier;

const FTL_EN_US: &str = include_str!("../locales/en-US.ftl");
const FTL_FR: &str = include_str!("../locales/fr.ftl");
const FTL_ES: &str = include_str!("../locales/es.ftl");
const FTL_DE: &str = include_str!("../locales/de.ftl");
const FTL_PT_BR: &str = include_str!("../locales/pt-BR.ftl");
const FTL_JA: &str = include_str!("../locales/ja.ftl");

/// Every supported UI locale in StreamNook.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum LocaleId {
    EnUs,
    Fr,
    Es,
    De,
    PtBr,
    Ja,
}

impl LocaleId {
    pub const ALL: &'static [LocaleId] = &[
        LocaleId::EnUs,
        LocaleId::Fr,
        LocaleId::Es,
        LocaleId::De,
        LocaleId::PtBr,
        LocaleId::Ja,
    ];

    pub const fn code(self) -> &'static str {
        match self {
            LocaleId::EnUs => "en-US",
            LocaleId::Fr => "fr",
            LocaleId::Es => "es",
            LocaleId::De => "de",
            LocaleId::PtBr => "pt-BR",
            LocaleId::Ja => "ja",
        }
    }

    pub const fn short_code(self) -> &'static str {
        match self {
            LocaleId::EnUs => "EN",
            LocaleId::Fr => "FR",
            LocaleId::Es => "ES",
            LocaleId::De => "DE",
            LocaleId::PtBr => "PT",
            LocaleId::Ja => "JA",
        }
    }

    pub const fn native_name(self) -> &'static str {
        match self {
            LocaleId::EnUs => "English",
            LocaleId::Fr => "Français",
            LocaleId::Es => "Español",
            LocaleId::De => "Deutsch",
            LocaleId::PtBr => "Português (Brasil)",
            LocaleId::Ja => "日本語",
        }
    }

    pub const fn ftl_source(self) -> &'static str {
        match self {
            LocaleId::EnUs => FTL_EN_US,
            LocaleId::Fr => FTL_FR,
            LocaleId::Es => FTL_ES,
            LocaleId::De => FTL_DE,
            LocaleId::PtBr => FTL_PT_BR,
            LocaleId::Ja => FTL_JA,
        }
    }

    /// Parse a BCP-47 or POSIX locale tag (including `-u-`/`-t-`/`-x-` extensions
    /// and `.UTF-8` / `@euro` suffixes) into a supported starter locale.
    pub fn from_tag(tag: &str) -> Option<Self> {
        let trimmed = tag.trim();
        if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
            return None;
        }
        let primary = trimmed
            .split(['-', '_', '.', '@'])
            .next()?
            .to_ascii_lowercase();
        match primary.as_str() {
            "c" | "posix" => None,
            "en" => Some(LocaleId::EnUs),
            "fr" => Some(LocaleId::Fr),
            "es" => Some(LocaleId::Es),
            "de" => Some(LocaleId::De),
            "pt" => Some(LocaleId::PtBr),
            "ja" => Some(LocaleId::Ja),
            _ => None,
        }
    }
}

/// Resolve the active locale from an optional user override and the ordered list
/// of OS preferred locales (`requested -> device preference list -> EnUs`).
pub fn negotiate<S: AsRef<str>>(requested: Option<&str>, device: &[S]) -> LocaleId {
    if let Some(req) = requested {
        if let Some(id) = LocaleId::from_tag(req) {
            return id;
        }
    }
    for tag in device {
        if let Some(id) = LocaleId::from_tag(tag.as_ref()) {
            return id;
        }
    }
    LocaleId::EnUs
}

/// Serializable metadata for one available UI language.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LocaleDescriptor {
    pub code: String,
    pub short_code: String,
    pub native_name: String,
}

/// Returns descriptors for all supported starter locales in display order.
pub fn available_locales() -> Vec<LocaleDescriptor> {
    LocaleId::ALL
        .iter()
        .map(|l| LocaleDescriptor {
            code: l.code().to_string(),
            short_code: l.short_code().to_string(),
            native_name: l.native_name().to_string(),
        })
        .collect()
}

/// Wire payload delivered to WebView and FFI shells at boot and on locale switch.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LocaleBundlePayload {
    pub revision: u64,
    pub locale: String,
    pub requested: Option<String>,
    pub detected: String,
    pub ftl: String,
    pub available: Vec<LocaleDescriptor>,
}

fn build_bundle(locale: LocaleId) -> FluentBundle<FluentResource> {
    let langid: LanguageIdentifier = locale
        .code()
        .parse()
        .expect("canonical LocaleId code must be valid LanguageIdentifier");
    let mut bundle = FluentBundle::new_concurrent(vec![langid]);
    bundle.set_use_isolating(false);
    let source = locale.ftl_source().replace("\r\n", "\n");
    let resource = match FluentResource::try_new(source) {
        Ok(res) => res,
        Err((res, _errs)) => res,
    };
    let _ = bundle.add_resource(resource);
    bundle
}

/// Thread-safe (`Send + Sync`) Fluent translator for one active locale with
/// automatic `en-US` fallback.
pub struct Translator {
    locale: LocaleId,
    active: FluentBundle<FluentResource>,
    fallback: Option<FluentBundle<FluentResource>>,
}

impl Translator {
    pub fn new(locale: LocaleId) -> Self {
        let active = build_bundle(locale);
        let fallback = if locale == LocaleId::EnUs {
            None
        } else {
            Some(build_bundle(LocaleId::EnUs))
        };
        Self {
            locale,
            active,
            fallback,
        }
    }

    pub const fn locale(&self) -> LocaleId {
        self.locale
    }

    pub fn t(&self, id: &str) -> String {
        self.try_format_inner(id, None)
            .unwrap_or_else(|| id.to_string())
    }

    pub fn try_t(&self, id: &str) -> Option<String> {
        self.try_format_inner(id, None)
    }

    pub fn t_args(&self, id: &str, args: &[(&str, FluentValue<'_>)]) -> String {
        self.try_t_args(id, args).unwrap_or_else(|| id.to_string())
    }

    pub fn try_t_args(&self, id: &str, args: &[(&str, FluentValue<'_>)]) -> Option<String> {
        let mut fluent_args = FluentArgs::with_capacity(args.len());
        for (k, v) in args {
            fluent_args.set(*k, v.clone());
        }
        self.try_format_inner(id, Some(&fluent_args))
    }

    fn try_format_inner(&self, id: &str, args: Option<&FluentArgs<'_>>) -> Option<String> {
        if let Some(formatted) = Self::format_from(&self.active, id, args) {
            return Some(formatted);
        }
        if let Some(ref fb) = self.fallback {
            if let Some(formatted) = Self::format_from(fb, id, args) {
                return Some(formatted);
            }
        }
        None
    }

    fn format_from(
        bundle: &FluentBundle<FluentResource>,
        id: &str,
        args: Option<&FluentArgs<'_>>,
    ) -> Option<String> {
        let msg = bundle.get_message(id)?;
        let pattern = msg.value()?;
        let mut errors = Vec::new();
        let out: Cow<'_, str> = bundle.format_pattern(pattern, args, &mut errors);
        Some(out.into_owned())
    }
}

#[derive(Default)]
struct CatalogIndex {
    messages: BTreeMap<String, (bool, BTreeSet<String>)>,
    terms: BTreeMap<String, BTreeSet<String>>,
    vars: BTreeMap<(String, Option<String>), BTreeSet<String>>,
    msg_refs: Vec<(String, String, Option<String>)>,
    term_refs: Vec<(String, String, Option<String>)>,
}

fn collect_pattern_info<S: AsRef<str>>(
    owner: &str,
    pattern: &ast::Pattern<S>,
    vars: &mut BTreeSet<String>,
    msg_refs: &mut Vec<(String, String, Option<String>)>,
    term_refs: &mut Vec<(String, String, Option<String>)>,
) {
    for elem in &pattern.elements {
        if let ast::PatternElement::Placeable { expression } = elem {
            collect_expr_info(owner, expression, vars, msg_refs, term_refs);
        }
    }
}

fn collect_expr_info<S: AsRef<str>>(
    owner: &str,
    expr: &ast::Expression<S>,
    vars: &mut BTreeSet<String>,
    msg_refs: &mut Vec<(String, String, Option<String>)>,
    term_refs: &mut Vec<(String, String, Option<String>)>,
) {
    match expr {
        ast::Expression::Select { selector, variants } => {
            collect_inline_info(owner, selector, vars, msg_refs, term_refs);
            for variant in variants {
                collect_pattern_info(owner, &variant.value, vars, msg_refs, term_refs);
            }
        }
        ast::Expression::Inline(inline) => {
            collect_inline_info(owner, inline, vars, msg_refs, term_refs);
        }
    }
}

fn collect_call_args_info<S: AsRef<str>>(
    owner: &str,
    args: &ast::CallArguments<S>,
    vars: &mut BTreeSet<String>,
    msg_refs: &mut Vec<(String, String, Option<String>)>,
    term_refs: &mut Vec<(String, String, Option<String>)>,
) {
    for arg in &args.positional {
        collect_inline_info(owner, arg, vars, msg_refs, term_refs);
    }
    for named in &args.named {
        collect_inline_info(owner, &named.value, vars, msg_refs, term_refs);
    }
}

fn collect_inline_info<S: AsRef<str>>(
    owner: &str,
    inline: &ast::InlineExpression<S>,
    vars: &mut BTreeSet<String>,
    msg_refs: &mut Vec<(String, String, Option<String>)>,
    term_refs: &mut Vec<(String, String, Option<String>)>,
) {
    match inline {
        ast::InlineExpression::VariableReference { id } => {
            vars.insert(id.name.as_ref().to_string());
        }
        ast::InlineExpression::FunctionReference { arguments, .. } => {
            collect_call_args_info(owner, arguments, vars, msg_refs, term_refs);
        }
        ast::InlineExpression::MessageReference { id, attribute } => {
            msg_refs.push((
                owner.to_string(),
                id.name.as_ref().to_string(),
                attribute.as_ref().map(|a| a.name.as_ref().to_string()),
            ));
        }
        ast::InlineExpression::TermReference {
            id,
            attribute,
            arguments,
        } => {
            term_refs.push((
                owner.to_string(),
                id.name.as_ref().to_string(),
                attribute.as_ref().map(|a| a.name.as_ref().to_string()),
            ));
            if let Some(call_args) = arguments {
                collect_call_args_info(owner, call_args, vars, msg_refs, term_refs);
            }
        }
        ast::InlineExpression::Placeable { expression } => {
            collect_expr_info(owner, expression, vars, msg_refs, term_refs);
        }
        ast::InlineExpression::StringLiteral { .. }
        | ast::InlineExpression::NumberLiteral { .. } => {}
    }
}

fn inspect_catalog(locale: LocaleId) -> Result<CatalogIndex, Vec<String>> {
    let mut errors = Vec::new();
    let code = locale.code();
    let source = locale.ftl_source().replace("\r\n", "\n");

    let ast_res = match fluent_syntax::parser::parse(source.as_str()) {
        Ok(res) => res,
        Err((res, parse_errs)) => {
            for e in parse_errs {
                errors.push(format!("{code}: parse error: {e:?}"));
            }
            res
        }
    };

    let langid: LanguageIdentifier = code.parse().expect("valid canonical locale");
    let mut bundle = FluentBundle::new_concurrent(vec![langid]);
    bundle.set_use_isolating(false);
    match FluentResource::try_new(source.clone()) {
        Ok(resource) => {
            if let Err(add_errs) = bundle.add_resource(resource) {
                for e in add_errs {
                    errors.push(format!("{code}: bundle error (duplicate id?): {e:?}"));
                }
            }
        }
        Err((_, errs)) => {
            for e in errs {
                errors.push(format!("{code}: resource error: {e:?}"));
            }
        }
    }

    let mut index = CatalogIndex::default();
    for entry in &ast_res.body {
        match entry {
            ast::Entry::Junk { content } => {
                errors.push(format!("{code}: junk entry: {:?}", content.trim()));
            }
            ast::Entry::Message(msg) => {
                let id = msg.id.name.to_string();
                let mut attrs = BTreeSet::new();
                if let Some(val) = &msg.value {
                    let mut v = BTreeSet::new();
                    collect_pattern_info(
                        &id,
                        val,
                        &mut v,
                        &mut index.msg_refs,
                        &mut index.term_refs,
                    );
                    index.vars.insert((id.clone(), None), v);
                }
                for attr in &msg.attributes {
                    let attr_name = attr.id.name.to_string();
                    attrs.insert(attr_name.clone());
                    let mut v = BTreeSet::new();
                    let owner = format!("{id}.{attr_name}");
                    collect_pattern_info(
                        &owner,
                        &attr.value,
                        &mut v,
                        &mut index.msg_refs,
                        &mut index.term_refs,
                    );
                    index.vars.insert((id.clone(), Some(attr_name)), v);
                }
                if index
                    .messages
                    .insert(id.clone(), (msg.value.is_some(), attrs))
                    .is_some()
                {
                    errors.push(format!("{code}: duplicate message id `{id}`"));
                }
            }
            ast::Entry::Term(term) => {
                let id = term.id.name.to_string();
                let mut attrs = BTreeSet::new();
                let mut v = BTreeSet::new();
                collect_pattern_info(
                    &format!("-{id}"),
                    &term.value,
                    &mut v,
                    &mut index.msg_refs,
                    &mut index.term_refs,
                );
                for attr in &term.attributes {
                    let attr_name = attr.id.name.to_string();
                    attrs.insert(attr_name.clone());
                    let mut av = BTreeSet::new();
                    collect_pattern_info(
                        &format!("-{id}.{attr_name}"),
                        &attr.value,
                        &mut av,
                        &mut index.msg_refs,
                        &mut index.term_refs,
                    );
                }
                if index.terms.insert(id.clone(), attrs).is_some() {
                    errors.push(format!("{code}: duplicate term id `-{id}`"));
                }
            }
            ast::Entry::Comment(_)
            | ast::Entry::GroupComment(_)
            | ast::Entry::ResourceComment(_) => {}
        }
    }

    for (owner, target, attr) in &index.msg_refs {
        match index.messages.get(target) {
            None => errors.push(format!(
                "{code}: `{owner}` references unknown message `{target}`"
            )),
            Some((has_val, attrs)) => match attr {
                Some(a) if !attrs.contains(a) => errors.push(format!(
                    "{code}: `{owner}` references unknown message attribute `{target}.{a}`"
                )),
                None if !has_val => errors.push(format!(
                    "{code}: `{owner}` references message `{target}` which has no value"
                )),
                _ => {}
            },
        }
    }

    for (owner, target, attr) in &index.term_refs {
        match index.terms.get(target) {
            None => errors.push(format!(
                "{code}: `{owner}` references unknown term `-{target}`"
            )),
            Some(attrs) => {
                if let Some(a) = attr {
                    if !attrs.contains(a) {
                        errors.push(format!(
                            "{code}: `{owner}` references unknown term attribute `-{target}.{a}`"
                        ));
                    }
                }
            }
        }
    }

    if errors.is_empty() {
        Ok(index)
    } else {
        Err(errors)
    }
}

/// Validate every embedded `.ftl` catalog for parse hygiene, duplicate IDs,
/// message/attribute parity against `en-US`, recursive variable placeholder parity,
/// and valid message/term/attribute references.
pub fn validate_all_catalogs() -> Result<(), Vec<String>> {
    let mut all_errors = Vec::new();
    let base = match inspect_catalog(LocaleId::EnUs) {
        Ok(idx) => idx,
        Err(errs) => {
            all_errors.extend(errs);
            return Err(all_errors);
        }
    };

    for &locale in LocaleId::ALL {
        if locale == LocaleId::EnUs {
            continue;
        }
        let code = locale.code();
        let idx = match inspect_catalog(locale) {
            Ok(i) => i,
            Err(errs) => {
                all_errors.extend(errs);
                continue;
            }
        };

        for (id, (base_has_val, base_attrs)) in &base.messages {
            match idx.messages.get(id) {
                None => all_errors.push(format!("{code}: missing message `{id}`")),
                Some((has_val, attrs)) => {
                    if has_val != base_has_val {
                        all_errors.push(format!(
                            "{code}: message `{id}` value presence differs from en-US"
                        ));
                    }
                    for a in base_attrs.difference(attrs) {
                        all_errors.push(format!("{code}: missing attribute `{id}.{a}`"));
                    }
                    for a in attrs.difference(base_attrs) {
                        all_errors.push(format!("{code}: extra attribute `{id}.{a}`"));
                    }
                }
            }
        }
        for id in idx.messages.keys() {
            if !base.messages.contains_key(id) {
                all_errors.push(format!("{code}: extra message `{id}` not in en-US"));
            }
        }
        for (key, base_vars) in &base.vars {
            if let Some(other_vars) = idx.vars.get(key) {
                if other_vars != base_vars {
                    all_errors.push(format!(
                        "{code}: variables mismatch for `{}`: expected {:?}, got {:?}",
                        match &key.1 {
                            Some(a) => format!("{}.{}", key.0, a),
                            None => key.0.clone(),
                        },
                        base_vars,
                        other_vars
                    ));
                }
            }
        }
    }

    if all_errors.is_empty() {
        Ok(())
    } else {
        Err(all_errors)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn translator_is_send_and_sync() {
        fn assert_send_sync<T: Send + Sync>() {}
        assert_send_sync::<Translator>();
    }

    #[test]
    fn all_catalogs_are_valid_and_complete() {
        if let Err(errs) = validate_all_catalogs() {
            panic!("catalog validation failed:\n{}", errs.join("\n"));
        }
    }

    #[test]
    fn negotiate_handles_extensions_posix_lists_and_fallbacks() {
        let empty: Vec<String> = vec![];
        assert_eq!(negotiate(None, &empty), LocaleId::EnUs);
        assert_eq!(negotiate(Some("auto"), &["fr-CA"]), LocaleId::Fr);
        assert_eq!(negotiate(Some(""), &["es-419"]), LocaleId::Es);
        assert_eq!(negotiate(None, &["pt-PT"]), LocaleId::PtBr);
        assert_eq!(negotiate(None, &["ja-JP-u-ca-japanese"]), LocaleId::Ja);
        assert_eq!(negotiate(None, &["fr-FR-u-hc-h23"]), LocaleId::Fr);
        assert_eq!(negotiate(None, &["pt_BR.UTF-8"]), LocaleId::PtBr);
        assert_eq!(negotiate(None, &["de_DE@euro"]), LocaleId::De);
        assert_eq!(negotiate(None, &["ko-KR", "ja-JP", "en-US"]), LocaleId::Ja);
        assert_eq!(negotiate(None, &["C", "POSIX"]), LocaleId::EnUs);
        assert_eq!(negotiate(Some("ko"), &empty), LocaleId::EnUs);
        assert_eq!(negotiate(Some("ko"), &["ja-JP"]), LocaleId::Ja);
        assert_eq!(negotiate(Some("fr"), &["en-US"]), LocaleId::Fr);
    }

    #[test]
    fn translator_formats_without_bidi_marks_and_falls_back() {
        for &locale in LocaleId::ALL {
            let tr = Translator::new(locale);
            assert_eq!(tr.locale(), locale);
            let collecting = tr.t_args(
                "tray-bg-collecting",
                &[
                    ("name", FluentValue::from("Drop")),
                    ("cur", FluentValue::from(15)),
                    ("req", FluentValue::from(60)),
                ],
            );
            assert!(!collecting.is_empty());
            assert!(
                !collecting.contains('\u{2068}') && !collecting.contains('\u{2069}'),
                "bidi isolation mark leaked in {locale:?}: {collecting:?}"
            );
            assert_eq!(tr.t("nonexistent-key-xyz"), "nonexistent-key-xyz");
        }
        let en = Translator::new(LocaleId::EnUs);
        assert_eq!(
            en.t_args(
                "tray-bg-collecting",
                &[
                    ("name", FluentValue::from("Apex")),
                    ("cur", FluentValue::from(5)),
                    ("req", FluentValue::from(30)),
                ]
            ),
            "Collecting Apex, 5 of 30 min"
        );
    }
}
