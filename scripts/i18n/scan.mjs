// Finds user-visible English in src/ that does not reach the sn-i18n catalogs.
// Shared by src/i18n/coverage.test.ts (the ratchet) and scripts/i18n/lane.mjs (per-file checks).
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const require = createRequire(join(ROOT, 'package.json'));
const ts = require('typescript');

export const SRC = join(ROOT, 'src');
export const LOCALES_DIR = join(ROOT, 'src-tauri/crates/sn-i18n/locales');
export const LOCALES = ['en-US', 'de', 'es', 'fr', 'ja', 'pt-BR'];
export const ALLOWLIST_PATH = join(ROOT, 'src/i18n/coverage.allowlist.json');

const JSX_ATTRIBUTES = new Set([
  'title', 'aria-label', 'placeholder', 'alt', 'label', 'description', 'help',
  'tooltip', 'hint', 'subtitle', 'heading', 'emptyText', 'caption', 'content',
]);
const PROSE_VARIABLE = /(label|title|text|message|hint|caption|tooltip|heading|description|placeholder|prompt|words|copy|line|reason|status|detail)$/i;
const PROSE_PROPERTIES = new Set([
  'label', 'title', 'description', 'hint', 'placeholder', 'tooltip', 'subtitle', 'heading', 'body',
  'message', 'emptyText', 'caption', 'detail', 'blurb', 'summary', 'shortLabel', 'cta', 'ariaLabel',
]);
const MESSAGE_SINKS = new Set(['addToast', 'showToast', 'setError', 'setStatus', 'setNotice', 'setHint', 'confirm', 'alert']);
const SKIPPED_DIRECTORY_PATHS = new Set(['i18n', 'test']);
const SKIPPED_DIRECTORY_NAMES = new Set(['__fixtures__', 'node_modules']);
const DEV_ONLY_FILES = new Set(['devReactInstrumentation.ts', 'devCosmetics.ts', 'devAtmospheres.ts']);
const TEST_OR_DECLARATION_FILE = /\.(test|spec|cases)\.tsx?$|\.d\.ts$/;
const SETTINGS_INDEX_FILES = new Set(['src/components/settings/searchIndex.ts', 'src/components/settings/settingsTree.ts']);
const SETTINGS_OPTION_DIRECTORIES = ['src/components/settings/', 'src/mobile/screens/', 'src/components/plugins/'];

export const UNTRANSLATED_WORDS = [
  { words: ['StreamNook', 'Twitch', 'Kick', 'YouTube', 'TikTok', 'Discord', 'GIPHY', 'Giphy', '7TV', 'BTTV', 'FFZ', 'BetterTTV', 'FrankerFaceZ', 'Streamlink', 'MultiChat', 'MultiNook', 'Spotify', 'GitHub', 'Patreon', 'Ko-fi', 'PayPal', 'OBS', 'Windows', 'macOS', 'Android', 'iPhone', 'iOS', 'Linux', 'WebView2', 'Chromium', 'Firefox', 'Google', 'Apple', 'Supabase', 'Hermes', 'IRC', 'HLS', 'LL-HLS', 'EventSub', 'PubSub', 'API', 'URL', 'JSON', 'CSS', 'HTML', 'GIF', 'GIFs', 'AVIF', 'WebP', 'PNG', 'MP4', 'HEVC', 'AV1', 'H.264', 'VOD', 'VODs', 'HDR', 'RTMP', 'Prime', 'Turbo', 'Bits', 'X'], reason: 'brand, product or format name' },
  { words: ['Enter', 'Esc', 'Escape', 'Tab', 'Ctrl', 'Shift', 'Alt', 'Cmd', 'Option', 'Space', 'Backspace', 'PgUp', 'PgDn', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'], reason: 'key cap' },
];

const untranslatedWordSet = new Set(UNTRANSLATED_WORDS.flatMap((group) => group.words));

export function slugifyKey(raw) {
  return raw.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const UTF8 = new TextEncoder();
export function descKey(raw) {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  const words = slugifyKey(normalized).split('-').filter(Boolean).slice(0, 5);
  const prefix = words.join('-') || 'text';
  let h = 0x811c9dc5;
  for (const byte of UTF8.encode(normalized)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `settings-desc-${prefix}-${(h & 0xffff).toString(16).padStart(4, '0')}`;
}

export function needsTranslation(text) {
  const trimmed = text.replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/\p{L}/u.test(trimmed)) return false;
  if ([...trimmed].length === 1) return false;
  if (/^(https?:\/\/|www\.|mailto:)\S+$/.test(trimmed)) return false;
  if (/^[/@#][\w.-]+$/.test(trimmed)) return false;
  if (/^#[0-9a-f]{3,8}$/i.test(trimmed)) return false;
  const tokens = trimmed.split(' ');
  if (tokens.every((token) => /^[a-z0-9:[\]/.#%!_-]+$/.test(token)) && tokens.filter((token) => /[-[:]/.test(token)).length * 2 >= tokens.length) return false;
  const leftover = trimmed
    .split(/[\s+·•/|,:()\-–—]+/u)
    .filter((word) => word && !untranslatedWordSet.has(word) && !/^[\d.%×x]+$/u.test(word));
  return leftover.some((word) => /\p{L}/u.test(word));
}

export function catalogKeys(locale = 'en-US') {
  const text = readFileSync(join(LOCALES_DIR, `${locale}.ftl`), 'utf8');
  return new Set([...text.matchAll(/^([a-z][a-z0-9_-]*)[ \t]*=/gm)].map((match) => match[1]));
}

export function readAllowlist() {
  if (!existsSync(ALLOWLIST_PATH)) return [];
  return JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'));
}

export function repoPath(file) {
  return relative(ROOT, file).split(sep).join('/');
}

export function sourceFiles(directory = SRC) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      const inside = relative(SRC, full).split(sep).join('/');
      if (SKIPPED_DIRECTORY_PATHS.has(inside) || SKIPPED_DIRECTORY_NAMES.has(entry.name)) continue;
      found.push(...sourceFiles(full));
    } else if (/\.tsx?$/.test(entry.name) && !TEST_OR_DECLARATION_FILE.test(entry.name) && !DEV_ONLY_FILES.has(entry.name)) {
      found.push(full);
    }
  }
  return found;
}

function valueLiterals(expression) {
  if (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isNonNullExpression(expression) ||
    ts.isSatisfiesExpression(expression)
  ) {
    return valueLiterals(expression.expression);
  }
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression) || ts.isTemplateExpression(expression)) {
    return [expression];
  }
  if (ts.isConditionalExpression(expression)) return [...valueLiterals(expression.whenTrue), ...valueLiterals(expression.whenFalse)];
  if (ts.isBinaryExpression(expression)) {
    const operator = expression.operatorToken.kind;
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return valueLiterals(expression.right);
    if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken || operator === ts.SyntaxKind.PlusToken) {
      return [...valueLiterals(expression.left), ...valueLiterals(expression.right)];
    }
  }
  return [];
}

function staticText(literal) {
  if (ts.isTemplateExpression(literal)) return [literal.head.text, ...literal.templateSpans.map((span) => span.literal.text)].join(' ');
  return literal.text;
}

function attributeLiterals(attribute) {
  const initializer = attribute.initializer;
  if (!initializer) return [];
  if (ts.isStringLiteral(initializer)) return [initializer];
  if (ts.isJsxExpression(initializer) && initializer.expression) return valueLiterals(initializer.expression);
  return [];
}

function literalAttribute(attributes, name) {
  for (const attribute of attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || !ts.isIdentifier(attribute.name) || attribute.name.text !== name) continue;
    const literals = attributeLiterals(attribute);
    if (literals.length === 1 && !ts.isTemplateExpression(literals[0])) return staticText(literals[0]);
  }
  return null;
}

function calleeName(call) {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return '';
}

function looksLikeProse(text) {
  const trimmed = text.trim();
  return /^[A-Z][a-z]/.test(trimmed) || /[a-z]+ [a-z]+/i.test(trimmed);
}

function looksLikeSentence(text) {
  const trimmed = text.trim();
  return /^[A-Z][a-z']*(\s+\S+)+/.test(trimmed) && /\s[a-z]{2,}/.test(trimmed);
}

function settingsResolver(keys) {
  const has = (key) => keys.has(key);
  const rowKeys = (sec, slug) => (sec ? [`settings-row-${sec}-${slug}`, `settings-row-${slug}`] : [`settings-row-${slug}`]);
  const anyRowSuffix = (slug) => {
    for (const key of keys) if (key.startsWith('settings-row-') && key.endsWith(`-${slug}`)) return true;
    return false;
  };
  const rowTitle = (sec, title) => {
    const base = title.indexOf(': ') > 0 ? title.slice(0, title.indexOf(': ')) : title;
    return rowKeys(sec, slugifyKey(base)).some(has) || rowKeys(sec, slugifyKey(title)).some(has);
  };
  const copy = (raw, scopes, suffix) => has(descKey(raw)) || scopes.some((scope) => has(`${scope}-${suffix}`));
  return {
    rowTitle,
    rowCopy: (sec, title, raw, suffix) => copy(raw, rowKeys(sec, slugifyKey(title ?? '')), suffix),
    sectionLabel: (label) => has(`settings-section-${slugifyKey(label)}`),
    sectionCopy: (label, raw) => copy(raw, [`settings-section-${slugifyKey(label)}`], 'desc'),
    subTitle: (sec, row, title) => {
      const slug = slugifyKey(title);
      return [`settings-sub-${slug}`, `settings-row-${slug}`, `settings-sub-${row}-${slug}`, `settings-sub-${sec}-${row}-${slug}`].some(has);
    },
    subCopy: (title, raw) => copy(raw, [`settings-sub-${slugifyKey(title)}`, `settings-row-${slugifyKey(title)}`], 'desc'),
    option: (label) => has(`settings-opt-${slugifyKey(label)}`),
    indexed: (raw) => {
      const slug = slugifyKey(raw);
      return (
        has(descKey(raw)) ||
        has(`settings-row-${slug}`) ||
        anyRowSuffix(slug) ||
        has(`settings-sub-${slug}`) ||
        has(`settings-section-${slug}`) ||
        has(`settings-page-${slug}`)
      );
    },
  };
}

export function scanSource(path, text, keys) {
  const isTsx = path.endsWith('.tsx');
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, isTsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const resolver = settingsResolver(keys);
  const inSettingsOptions = SETTINGS_OPTION_DIRECTORIES.some((prefix) => path.startsWith(prefix));
  const isSettingsIndex = SETTINGS_INDEX_FILES.has(path);
  const findings = [];
  const record = (node, raw, kind) => {
    if (!needsTranslation(raw)) return;
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    findings.push({ file: path, line, kind, text: raw.replace(/\s+/g, ' ').trim() });
  };

  const settingsAttributeResolved = (tag, name, raw, context) => {
    if (tag === 'SettingsRow' && name === 'title') return resolver.rowTitle(context.section, raw);
    if (tag === 'SettingsRow' && (name === 'description' || name === 'help')) {
      return resolver.rowCopy(context.section, context.rowTitle, raw, name === 'help' ? 'help' : 'desc');
    }
    if (tag === 'SettingsSection' && name === 'label') return resolver.sectionLabel(raw);
    if (tag === 'SettingsSection' && name === 'description') return resolver.sectionCopy(context.sectionLabel ?? '', raw);
    if (tag === 'SubControl' && name === 'title') return resolver.subTitle(context.section, context.row, raw);
    if (tag === 'SubControl' && name === 'description') return resolver.subCopy(context.subTitle ?? '', raw);
    return false;
  };

  const visit = (node, context) => {
    let next = context;
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (opening) {
      const tag = opening.tagName.getText(source);
      if (tag === 'SettingsSection') {
        const label = literalAttribute(opening.attributes, 'label');
        next = { ...context, section: label ? slugifyKey(label) : context.section, sectionLabel: label ?? context.sectionLabel };
      } else if (tag === 'SettingsRow') {
        const title = literalAttribute(opening.attributes, 'title');
        next = { ...context, row: title ? slugifyKey(title) : context.row, rowTitle: title ?? context.rowTitle };
      } else if (tag === 'SubControl') {
        next = { ...context, subTitle: literalAttribute(opening.attributes, 'title') ?? undefined };
      }
      for (const attribute of opening.attributes.properties) {
        if (!ts.isJsxAttribute(attribute) || !ts.isIdentifier(attribute.name) || !JSX_ATTRIBUTES.has(attribute.name.text)) continue;
        for (const literal of attributeLiterals(attribute)) {
          const raw = staticText(literal);
          if (!ts.isTemplateExpression(literal) && settingsAttributeResolved(tag, attribute.name.text, raw, next)) continue;
          record(literal, raw, `${attribute.name.text}:${tag}`);
        }
      }
    } else if (ts.isJsxText(node)) {
      record(node, node.text, 'text');
    } else if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) && PROSE_PROPERTIES.has(node.name.text)) {
      for (const literal of valueLiterals(node.initializer)) {
        const raw = staticText(literal);
        if (!looksLikeProse(raw)) continue;
        if (!ts.isTemplateExpression(literal)) {
          if (isSettingsIndex && resolver.indexed(raw)) continue;
          if (inSettingsOptions && node.name.text === 'label' && resolver.option(raw)) continue;
        }
        record(literal, raw, `prop:${node.name.text}`);
      }
    } else if (
      (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && PROSE_VARIABLE.test(node.name.text)) ||
      (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left) && PROSE_VARIABLE.test(node.left.text))
    ) {
      const assigned = ts.isVariableDeclaration(node) ? node.initializer : node.right;
      for (const literal of valueLiterals(assigned)) {
        const raw = staticText(literal);
        if (looksLikeProse(raw)) record(literal, raw, 'variable');
      }
    } else if ((ts.isReturnStatement(node) && node.expression) || (ts.isArrowFunction(node) && !ts.isBlock(node.body))) {
      const returned = ts.isReturnStatement(node) ? node.expression : node.body;
      for (const literal of valueLiterals(returned)) {
        const raw = staticText(literal);
        if (looksLikeSentence(raw)) record(literal, raw, 'return');
      }
    } else if (ts.isCallExpression(node) && MESSAGE_SINKS.has(calleeName(node)) && node.arguments.length > 0) {
      for (const literal of valueLiterals(node.arguments[0])) record(literal, staticText(literal), `call:${calleeName(node)}`);
    }
    ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(source, {});
  return findings;
}

export function scanFiles(files, { keys = catalogKeys(), allowlist = readAllowlist() } = {}) {
  const allowed = new Map();
  for (const entry of allowlist) {
    const id = `${entry.file}\u0000${entry.text}`;
    allowed.set(id, (allowed.get(id) ?? 0) + (entry.count ?? 1));
  }
  const byFile = new Map();
  for (const file of files) {
    const path = repoPath(file);
    const findings = scanSource(path, readFileSync(file, 'utf8'), keys).filter((finding) => {
      const id = `${finding.file}\u0000${finding.text}`;
      const left = allowed.get(id) ?? 0;
      if (left <= 0) return true;
      allowed.set(id, left - 1);
      return false;
    });
    if (findings.length > 0) byFile.set(path, findings);
  }
  return byFile;
}
