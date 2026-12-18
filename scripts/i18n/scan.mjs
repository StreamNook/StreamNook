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
  'text', 'desc', 'note', 'emptyNote', 'notice', 'sub', 'error', 'warning', 'info', 'tip', 'reason', 'status', 'prompt',
  'question', 'words', 'short', 'long', 'spoken', 'headline', 'lead', 'confirm', 'confirmLabel', 'cancelLabel', 'actionLabel',
  'buttonLabel', 'emptyLabel', 'name', 'displayName', 'helper', 'help', 'unit', 'suffix', 'prefix',
]);
const MESSAGE_SINKS = new Set(['addToast', 'showToast', 'setError', 'setStatus', 'setNotice', 'setHint', 'confirm', 'alert']);
const SKIPPED_DIRECTORY_PATHS = new Set(['i18n', 'test']);
const SKIPPED_DIRECTORY_NAMES = new Set(['__fixtures__', 'node_modules']);
const DEV_ONLY_FILES = new Set(['devReactInstrumentation.ts', 'devCosmetics.ts', 'devAtmospheres.ts']);
const TEST_OR_DECLARATION_FILE = /\.(test|spec|cases)\.tsx?$|\.d\.ts$/;
const SETTINGS_INDEX_FILES = new Set(['src/components/settings/searchIndex.ts', 'src/components/settings/settingsTree.ts']);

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
  return leftover.some((word) => /\p{L}/u.test(word) && [...word].length > 1);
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

const NON_TEXT_ATTRIBUTE = /^(\w*ClassName|componentName|preserveAspectRatio|className|class|style|id|key|ref|href|src|srcSet|type|value|defaultValue|role|name|rel|target|method|action|htmlFor|tabIndex|autoComplete|autoCapitalize|inputMode|enterKeyHint|pattern|accept|form|d|viewBox|fill|stroke|xmlns|xmlnsXlink|transform|points|offset|stopColor|gradientUnits|clipPath|mask|filter|lang|dir|dangerouslySetInnerHTML|loading|decoding|referrerPolicy|sandbox|allow|crossOrigin|draggable|spellCheck|layoutId|layout|initial|animate|exit|variants|transition|whileHover|whileTap|mode|side|align|sideOffset|size|variant|tone|icon|kind|as|to|path|route|testId|data-[\w-]+|aria-(controls|describedby|labelledby|owns|haspopup|current|live|hidden|expanded|selected|checked|pressed|disabled|modal|orientation|sort|autocomplete|activedescendant))$/;
const NON_TEXT_PROPERTY = new Set([
  'id', 'key', 'value', 'type', 'kind', 'className', 'class', 'icon', 'href', 'url', 'src', 'path', 'route', 'event', 'command',
  'action', 'mode', 'variant', 'tone', 'color', 'style', 'testId', 'slug', 'code', 'locale', 'lang', 'format', 'pattern', 'regex',
  'selector', 'channel', 'login', 'username', 'emote', 'emoteName', 'shortcut', 'keys', 'combo', 'accelerator', 'mime', 'ext',
]);
const MESSAGE_SETTER = /^set\w*(Error|Notice|Status|Message|Hint|Text|Label|Title|Note|Warning|Caption|Prompt)$/;
const EXCLUDED_CALLEES = new Set([
  't', 'tOr', 'or', 'translate', 'pt', 'invoke', 'emit', 'emitTo', 'listen', 'once', 'require', 'querySelector', 'querySelectorAll',
  'getElementById', 'closest', 'matches', 'setAttribute', 'getAttribute', 'removeAttribute', 'hasAttribute', 'addEventListener',
  'removeEventListener', 'dispatchEvent', 'matchMedia', 'fetch', 'includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf',
  'replace', 'replaceAll', 'split', 'match', 'matchAll', 'test', 'exec', 'has', 'get', 'delete', 'getItem', 'setItem', 'removeItem',
  'postMessage', 'mark', 'measure', 'describe', 'it', 'expect', 'assert', 'RegExp', 'Symbol', 'localeCompare', 'padStart', 'padEnd',
  'warnOnce', 'createElement', 'getPropertyValue', 'setProperty', 'trackEvent', 'track', 'Error', 'TypeError', 'RangeError',
  'log', 'warn', 'error', 'info', 'debug', 'trace', 'group', 'groupCollapsed', 'time', 'timeEnd', 'count', 'table',
]);

function isLogCall(call) {
  const callee = call.expression;
  if (!ts.isPropertyAccessExpression(callee)) return false;
  const owner = callee.expression.getText();
  return /^(console|Logger|logger|log|sentry|Sentry|perf|metrics)$/.test(owner);
}

function isLocaleArgument(literal) {
  const call = literal.parent;
  if (!call || !(ts.isCallExpression(call) || ts.isNewExpression(call))) return false;
  const text = call.expression.getText();
  return /toLocale(Date|Time)?String$|Intl\.\w+|formatWhen$|NumberFormat$|DateTimeFormat$|RelativeTimeFormat$|PluralRules$|ListFormat$/.test(text);
}

function isTransparent(parent, child) {
  if (
    ts.isParenthesizedExpression(parent) ||
    ts.isAsExpression(parent) ||
    ts.isNonNullExpression(parent) ||
    ts.isSatisfiesExpression(parent) ||
    ts.isTypeAssertionExpression(parent)
  ) {
    return true;
  }
  if (ts.isConditionalExpression(parent)) return parent.condition !== child;
  if (ts.isBinaryExpression(parent)) {
    const operator = parent.operatorToken.kind;
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return parent.right === child;
    return operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken || operator === ts.SyntaxKind.PlusToken;
  }
  return false;
}

const OPTION_TRANSLATING_TAGS = new Set(['SegmentedSelect', 'SwitchList']);

function inTranslatingOptionList(property) {
  const array = property.parent?.parent;
  const expression = array?.parent;
  const attribute = expression?.parent;
  if (!array || !ts.isArrayLiteralExpression(array) || !expression || !ts.isJsxExpression(expression)) return false;
  if (!attribute || !ts.isJsxAttribute(attribute) || !ts.isIdentifier(attribute.name)) return false;
  if (attribute.name.text !== 'options' && attribute.name.text !== 'items') return false;
  const tag = attribute.parent.parent.tagName.getText();
  return OPTION_TRANSLATING_TAGS.has(tag.replace(/<.*$/, ''));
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

  const classifyLiteral = (literal, context) => {
    const raw = staticText(literal);
    if (!needsTranslation(raw)) return;
    const isTemplate = ts.isTemplateExpression(literal);
    let child = literal;
    let parent = literal.parent;
    while (parent && isTransparent(parent, child)) {
      child = parent;
      parent = parent.parent;
    }
    if (!parent || parent.name === child || ts.isComputedPropertyName(parent)) return;
    if (ts.isJsxExpression(parent) && parent.parent && !ts.isJsxAttribute(parent.parent)) {
      record(literal, raw, 'jsx-expression');
      return;
    }
    const attribute = ts.isJsxAttribute(parent) ? parent : ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent) ? parent.parent : null;
    if (attribute) {
      const name = attribute.name.getText(source);
      if (NON_TEXT_ATTRIBUTE.test(name)) return;
      const tag = attribute.parent.parent.tagName.getText(source);
      if (!JSX_ATTRIBUTES.has(name) && !looksLikeProse(raw)) return;
      if (!isTemplate && settingsAttributeResolved(tag, name, raw, context)) return;
      record(literal, raw, `${name}:${tag}`);
      return;
    }
    if (ts.isPropertyAssignment(parent) && parent.initializer === child) {
      const name = ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name) ? parent.name.text : '';
      if (!isTemplate && isSettingsIndex && resolver.indexed(raw)) return;
      if (!isTemplate && name === 'label' && inTranslatingOptionList(parent) && keys.has(`settings-opt-${slugifyKey(raw)}`)) return;
      if (NON_TEXT_PROPERTY.has(name)) return;
      if (PROSE_PROPERTIES.has(name) ? looksLikeProse(raw) : looksLikeSentence(raw)) record(literal, raw, `prop:${name}`);
      return;
    }
    if (ts.isVariableDeclaration(parent) || (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken)) {
      const target = ts.isVariableDeclaration(parent) ? parent.name : parent.left;
      const name = ts.isIdentifier(target) ? target.text : ts.isPropertyAccessExpression(target) ? target.name.text : '';
      if (PROSE_VARIABLE.test(name) ? looksLikeProse(raw) : looksLikeSentence(raw)) record(literal, raw, 'variable');
      return;
    }
    if (ts.isBinaryExpression(parent) || ts.isCaseClause(parent) || ts.isElementAccessExpression(parent)) return;
    if (ts.isReturnStatement(parent) || (ts.isArrowFunction(parent) && parent.body === child)) {
      if (looksLikeProse(raw)) record(literal, raw, 'return');
      return;
    }
    if (ts.isNewExpression(parent) || ts.isThrowStatement(parent) || ts.isTaggedTemplateExpression(parent)) return;
    if (ts.isCallExpression(parent)) {
      const callee = calleeName(parent);
      if (EXCLUDED_CALLEES.has(callee) || isLogCall(parent)) return;
      const position = parent.arguments.indexOf(child);
      if (MESSAGE_SINKS.has(callee) || MESSAGE_SETTER.test(callee)) {
        if (position === 0) record(literal, raw, `call:${callee}`);
      }
      else if (looksLikeSentence(raw)) record(literal, raw, `call:${callee}`);
      return;
    }
    if (ts.isArrayLiteralExpression(parent)) {
      if (looksLikeProse(raw)) record(literal, raw, 'array');
      return;
    }
    if (
      ts.isImportDeclaration(parent) ||
      ts.isExportDeclaration(parent) ||
      ts.isLiteralTypeNode(parent) ||
      ts.isExternalModuleReference(parent) ||
      ts.isEnumMember(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isTypeReferenceNode(parent)
    ) {
      return;
    }
    if (looksLikeSentence(raw)) record(literal, raw, 'other');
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
    } else if (ts.isJsxText(node)) {
      record(node, node.text, 'text');
    } else if (ts.isCallExpression(node) && /^toLocale(Date|Time)?String$/.test(calleeName(node)) && node.arguments.length === 0) {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      findings.push({ file: path, line, kind: 'locale', text: `${calleeName(node)}() follows the OS language; use useFormat()/formatNow()` });
    } else if (ts.isStringLiteral(node) && /^en(-US)?$/.test(node.text) && isLocaleArgument(node)) {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      findings.push({ file: path, line, kind: 'locale', text: `'${node.text}' fixes the format to English; use useFormat()/formatNow()` });
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      classifyLiteral(node, context);
    }
    ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(source, {});
  return findings;
}

export function scanFiles(files, { keys = catalogKeys(), allowlist = readAllowlist() } = {}) {
  const allowed = new Map();
  const wholeKinds = new Set(allowlist.filter((entry) => entry.kind && entry.text === undefined).map((entry) => `${entry.file}\u0000${entry.kind}`));
  for (const entry of allowlist) {
    if (entry.text === undefined) continue;
    const id = `${entry.file}\u0000${entry.text}`;
    allowed.set(id, (allowed.get(id) ?? 0) + (entry.count ?? 1));
  }
  const byFile = new Map();
  for (const file of files) {
    const path = repoPath(file);
    const findings = scanSource(path, readFileSync(file, 'utf8'), keys).filter((finding) => {
      if (wholeKinds.has(`${finding.file}\u0000${finding.kind}`)) return false;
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
