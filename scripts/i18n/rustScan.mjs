// Finds English text in the Rust app that reaches people without the sn-i18n catalogs.
// Shared by src/i18n/rustSinks.test.ts (the ratchet) and the Rust lanes (per-file checks).
// Usage:
//   node scripts/i18n/rustScan.mjs <file...>     each remaining `file:line [sink] text`, then `REMAINING n`
//   node scripts/i18n/rustScan.mjs --summary     totals per sink over every scanned file
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES, ROOT, catalogKeys, descKey, slugifyKey } from './scan.mjs';

export const RUST_ROOTS = ['src-tauri/src', 'src-tauri/crates'];
export const BASELINE_PATH = join(ROOT, 'src/i18n/rustSinks.baseline.json');
export const ALLOWLIST_PATH = join(ROOT, 'src/i18n/rustSinks.allowlist.json');
export const ALLOWLIST_REASONS = ['brand', 'ui-code', 'hidden-window', 'dev-only', 'outward-decided'];
export const SINKS = ['TITLE', 'TRAY', 'OSNOTIF', 'CHAT', 'ERR', 'RETURN', 'DISCORD', 'IMAGE', 'CATALOG', 'DYNKEY'];

export const BRAND_WORDS = ['StreamNook', 'Twitch', '7TV', 'BTTV', 'BetterTTV', 'FFZ', 'FrankerFaceZ', 'YouTube', 'Kick', 'TikTok', 'Discord'];

export const RUST_KEY_PREFIXES = [
  'rs-', 'tray-', 'emote-picker-', 'emote-credit-', 'emote-hover-', 'emote-card-', 'emote-kind-', 'emote-catalog-',
  'reward-', 'chat-event-category-', 'common-', 'settings-', 'chat-commands-', 'alert-type-', 'notice-type-', 'legendary-',
];

export const ERR_SERVICE_FILES = [
  'src-tauri/src/services/unban_requests.rs',
  'src-tauri/src/services/chat_warning.rs',
  'src-tauri/src/services/points_notify.rs',
  'src-tauri/src/services/chatter_card.rs',
  'src-tauri/src/services/touch_mod_slider.rs',
];

export const CATALOG_JSON_FILES = [
  'src-tauri/src/services/settings_catalog.json',
  'src-tauri/src/services/alert_types.json',
  'src-tauri/src/services/notice_types.json',
  'src/utils/accolades.catalog.json',
  'src/utils/hoursRoasts.json',
];

const KEY_DEFINING_FILE = 'src-tauri/src/services/i18n.rs';
const COMMAND_CATALOG_FILE = 'src-tauri/src/services/command_catalog.rs';
const CHAT_FILES = new Set([
  'src-tauri/src/services/slash_dispatch.rs',
  'src-tauri/src/services/slash_commands.rs',
  'src-tauri/src/commands/slash_commands.rs',
]);
const ANY_LITERAL_FILES = new Map([
  ['src-tauri/src/services/discord_presence.rs', 'DISCORD'],
  ['src-tauri/src/services/recap_share_image.rs', 'IMAGE'],
]);
const RETURN_FIELDS = [
  'title', 'body', 'label', 'message', 'text', 'line', 'detail', 'hint', 'subtitle', 'placeholder', 'action_label',
  'status', 'reason', 'description', 'heading', 'kicker', 'caption', 'summary', 'tooltip', 'problem', 'drop_reason', 'pin_error',
];
const RETURN_FIELD_SET = new Set(RETURN_FIELDS);
const QUIET_MACROS = /\b(?:info|warn|error|debug|trace|println|eprintln|print|eprint|panic|unreachable|unimplemented|todo|assert\w*|debug_assert\w*)!\s*[([{]/g;
const SKIPPED_DIRECTORIES = new Set(['tests', 'fixtures', 'target', 'node_modules']);
const brandSet = new Set(BRAND_WORDS);

export function repoRel(file) {
  return relative(ROOT, resolve(ROOT, file)).split(sep).join('/');
}

export function rustSourceFiles() {
  const found = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (SKIPPED_DIRECTORIES.has(entry.name) || repoRel(full) === 'src-tauri/crates/sn-i18n') continue;
        walk(full);
      } else if (entry.name.endsWith('.rs') && !/(^|_)tests?\.rs$/.test(entry.name) && entry.name !== 'testkit.rs') {
        found.push(repoRel(full));
      }
    }
  };
  for (const root of RUST_ROOTS) walk(join(ROOT, root));
  return [...found, ...CATALOG_JSON_FILES].sort();
}

export function isEnglish(raw) {
  const text = raw.replace(/\{\{|\}\}/g, '').replace(/\{[^{}]*\}/g, '').replace(/\s+/g, ' ').trim();
  if (!/\p{L}{2,}/u.test(text)) return false;
  if (!/\s/.test(text) && !/^\p{Lu}/u.test(text)) return false;
  if (/^[a-z0-9_.:/-]+$/.test(text)) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\/\S*$/i.test(text) || /^www\.\S+$/.test(text)) return false;
  if (/^[a-z]+\/[a-z0-9.+-]+(;\s*\S+)?$/i.test(text)) return false;
  if (/^[A-Z][A-Z0-9_]*:?$/.test(text)) return false;
  const words = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return !words.every((word) => brandSet.has(word));
}

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function lineAt(starts, offset) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

const ESCAPES = { n: '\n', t: '\t', r: '\r', 0: '\0', '\\': '\\', '"': '"', "'": "'" };

function decodeEscapes(body) {
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== '\\') {
      out += c;
      continue;
    }
    const next = body[i + 1];
    if (next === '\n' || next === '\r') {
      i += 1;
      while (i + 1 < body.length && /\s/.test(body[i + 1])) i += 1;
    } else if (next === 'u' && body[i + 2] === '{') {
      const end = body.indexOf('}', i + 3);
      out += String.fromCodePoint(parseInt(body.slice(i + 3, end).replace(/_/g, ''), 16));
      i = end;
    } else if (next === 'x') {
      out += String.fromCharCode(parseInt(body.slice(i + 2, i + 4), 16));
      i += 3;
    } else {
      out += ESCAPES[next] ?? next;
      i += 1;
    }
  }
  return out;
}

function isIdentChar(c) {
  return c !== undefined && /[A-Za-z0-9_]/.test(c);
}

export function lexRust(text) {
  const masked = text.split('');
  const literals = new Map();
  const blankRange = (from, to) => {
    for (let k = from; k < to; k++) if (masked[k] !== '\n') masked[k] = ' ';
  };
  const maskLiteral = (from, to) => {
    for (let k = from; k < to; k++) if (masked[k] !== '\n') masked[k] = '_';
    masked[from] = '"';
    masked[to - 1] = '"';
  };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      const end = text.indexOf('\n', i);
      const stop = end === -1 ? text.length : end;
      blankRange(i, stop);
      i = stop;
      continue;
    }
    if (c === '/' && next === '*') {
      let depth = 1;
      let j = i + 2;
      while (j < text.length && depth > 0) {
        if (text[j] === '/' && text[j + 1] === '*') {
          depth += 1;
          j += 2;
        } else if (text[j] === '*' && text[j + 1] === '/') {
          depth -= 1;
          j += 2;
        } else {
          j += 1;
        }
      }
      blankRange(i, j);
      i = j;
      continue;
    }
    if (!isIdentChar(text[i - 1])) {
      const raw = /^(b?)r(#*)"/.exec(text.slice(i, i + 260));
      if (raw) {
        const close = `"${raw[2]}`;
        const bodyStart = i + raw[0].length;
        const bodyEnd = text.indexOf(close, bodyStart);
        const end = bodyEnd === -1 ? text.length : bodyEnd + close.length;
        literals.set(i, { start: i, end, value: text.slice(bodyStart, bodyEnd === -1 ? text.length : bodyEnd), byte: raw[1] === 'b' });
        maskLiteral(i, end);
        i = end;
        continue;
      }
    }
    if (c === '"' || (c === 'b' && next === '"' && !isIdentChar(text[i - 1]))) {
      const bodyStart = c === '"' ? i + 1 : i + 2;
      let j = bodyStart;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      const end = Math.min(j + 1, text.length);
      literals.set(i, { start: i, end, value: decodeEscapes(text.slice(bodyStart, j)), byte: c === 'b' });
      maskLiteral(i, end);
      i = end;
      continue;
    }
    if (c === "'") {
      if (next === '\\') {
        const end = text.indexOf("'", i + 3);
        if (end !== -1) {
          maskLiteral(i, end + 1);
          i = end + 1;
          continue;
        }
      } else {
        const cp = text.codePointAt(i + 1);
        const width = cp !== undefined && cp > 0xffff ? 2 : 1;
        if (text[i + 1 + width] === "'") {
          maskLiteral(i, i + 2 + width);
          i += 2 + width;
          continue;
        }
      }
    }
    i += 1;
  }
  return { masked: masked.join(''), literals };
}

const OPENERS = { '(': ')', '[': ']', '{': '}' };
const CLOSERS = new Set([')', ']', '}']);

export function matchBracket(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (OPENERS[c]) depth += 1;
    else if (CLOSERS.has(c)) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return masked.length - 1;
}

function topLevelArgs(masked, open) {
  const close = matchBracket(masked, open);
  const args = [];
  let depth = 0;
  let start = open + 1;
  for (let i = open + 1; i < close; i++) {
    const c = masked[i];
    if (OPENERS[c]) depth += 1;
    else if (CLOSERS.has(c)) depth -= 1;
    else if (c === ',' && depth === 0) {
      args.push([start, i]);
      start = i + 1;
    }
  }
  if (masked.slice(start, close).trim()) args.push([start, close]);
  return args;
}

function blankSpan(chars, from, to) {
  for (let k = from; k < to; k++) if (chars[k] !== '\n') chars[k] = ' ';
}

function blankQuietSpans(masked) {
  const chars = masked.split('');
  const cfgTest = /#\[cfg\(\s*(?:all\(\s*)?test\b[^\]]*\]/g;
  for (const match of masked.matchAll(cfgTest)) {
    let i = match.index + match[0].length;
    for (;;) {
      while (i < masked.length && /\s/.test(masked[i])) i += 1;
      if (masked[i] === '#' && masked[i + 1] === '[') i = matchBracket(masked, i + 1) + 1;
      else break;
    }
    let depth = 0;
    let end = masked.length;
    for (let j = i; j < masked.length; j++) {
      const c = masked[j];
      if (c === '{' && depth === 0) {
        end = matchBracket(masked, j) + 1;
        break;
      }
      if (c === ';' && depth === 0) {
        end = j + 1;
        break;
      }
      if (c === '(' || c === '[') depth += 1;
      else if (c === ')' || c === ']') depth -= 1;
    }
    blankSpan(chars, match.index, end);
  }
  for (const match of masked.matchAll(QUIET_MACROS)) {
    const open = match.index + match[0].length - 1;
    blankSpan(chars, open, matchBracket(masked, open) + 1);
  }
  for (const match of masked.matchAll(/\.expect\s*\(/g)) {
    const open = match.index + match[0].length - 1;
    blankSpan(chars, open, matchBracket(masked, open) + 1);
  }
  return chars.join('');
}

const WRAPPERS = /(?:Some|Ok|format!|String::from|std::string::String::from|Cow::from|Cow::Borrowed|Box::from)\s*\(\s*/y;

function literalExprAt(code, literals, pos) {
  let i = pos;
  for (let guard = 0; guard < 4; guard++) {
    while (i < code.length && /[\s&]/.test(code[i])) i += 1;
    if (code[i] === '"') return literals.get(i) ?? null;
    WRAPPERS.lastIndex = i;
    const wrapped = WRAPPERS.exec(code);
    if (!wrapped) return null;
    i = WRAPPERS.lastIndex;
  }
  return null;
}

function collapse(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function xmlText(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/[\w:-]+="[^"]*"/g, ' ');
}

export function readKeySets() {
  return Object.fromEntries(LOCALES.map((locale) => [locale, catalogKeys(locale)]));
}

function resolvesEverywhere(keySets, key) {
  return LOCALES.every((locale) => keySets[locale].has(key));
}

function missingIn(keySets, key) {
  return LOCALES.filter((locale) => !keySets[locale].has(key));
}

function scanRust(rel, text, keySets) {
  const { masked: lexed, literals } = lexRust(text);
  const code = blankQuietSpans(lexed);
  const starts = lineStarts(text);
  const live = (lit) => lit && !lit.byte && code[lit.start] === '"';
  const found = new Map();
  const add = (sink, lit, shown) => {
    if (!live(lit) || found.has(lit.start)) return;
    if (!isEnglish(shown ?? lit.value)) return;
    found.set(lit.start, { file: rel, line: lineAt(starts, lit.start), sink, text: collapse(lit.value) });
  };
  const at = (pos) => literalExprAt(code, literals, pos);

  for (const m of code.matchAll(/\.(?:title|set_title|tooltip|set_tooltip|add_filter)\s*\(/g)) add('TITLE', at(m.index + m[0].length));

  const menuText = [
    [/\b(?:MenuItem|CheckMenuItem|Submenu)::with_id\s*\(/g, 2],
    [/\bSubmenu::with_id_and_items\s*\(/g, 2],
    [/\b(?:MenuItem|CheckMenuItem|Submenu)::new\s*\(/g, 1],
    [/\bSubmenu::with_items\s*\(/g, 1],
  ];
  for (const [pattern, index] of menuText) {
    for (const m of code.matchAll(pattern)) {
      const arg = topLevelArgs(code, m.index + m[0].length - 1)[index];
      if (arg) add('TRAY', at(arg[0]));
    }
  }

  for (const m of code.matchAll(/\b(?:MirroredNotice|RichToast|ToastRow|ToastProgress)\s*\{/g)) {
    for (const [from, to] of topLevelArgs(code, m.index + m[0].length - 1)) {
      const field = /^\s*([a-z_][a-z0-9_]*)\s*:(?!:)/.exec(code.slice(from, to));
      if (field) add('OSNOTIF', at(from + field[0].length));
    }
  }
  for (const m of code.matchAll(/\bNotification::new\s*\(|\.notification\(\)\s*\.builder\(\)/g)) {
    let depth = 0;
    let end = code.length;
    for (let j = m.index + m[0].length; j < code.length; j++) {
      const c = code[j];
      if (OPENERS[c]) depth += 1;
      else if (CLOSERS.has(c)) {
        if (depth === 0) {
          end = j;
          break;
        }
        depth -= 1;
      } else if (c === ';' && depth === 0) {
        end = j;
        break;
      }
    }
    const chain = code.slice(0, end);
    const calls = /\.(?:summary|body|title|subtitle)\s*\(/g;
    calls.lastIndex = m.index;
    for (let call = calls.exec(chain); call; call = calls.exec(chain)) add('OSNOTIF', at(call.index + call[0].length));
  }
  const toastXml = /\bfn\s+toast_xml\b/.exec(code);
  if (toastXml) {
    const open = code.indexOf('{', toastXml.index);
    const close = matchBracket(code, open);
    for (const lit of literals.values()) {
      if (lit.start > open && lit.start < close) add('OSNOTIF', lit, xmlText(lit.value));
    }
  }

  if (CHAT_FILES.has(rel)) {
    for (const m of code.matchAll(/\.(?:ok|err|info|say|toast)\s*\(/g)) add('CHAT', at(m.index + m[0].length));
  }
  for (const m of code.matchAll(/\bnotice_frame\s*\(/g)) {
    const arg = topLevelArgs(code, m.index + m[0].length - 1)[1];
    if (arg) add('CHAT', at(arg[0]));
  }

  if (rel.startsWith('src-tauri/src/commands/') || ERR_SERVICE_FILES.includes(rel)) {
    const errPatterns = [
      /\bErr\s*\(/g,
      /\.ok_or\s*\(/g,
      /\.ok_or_else\s*\(\s*(?:move\s*)?\|\s*\|/g,
      /\.map_err\s*\(\s*(?:move\s*)?\|[^|]*\|/g,
    ];
    for (const pattern of errPatterns) for (const m of code.matchAll(pattern)) add('ERR', at(m.index + m[0].length));
  }

  const fields = new RegExp(`\\b(?:${RETURN_FIELDS.join('|')})\\s*:(?!:)`, 'g');
  for (const m of code.matchAll(fields)) {
    if (/[.\w]/.test(code[m.index - 1] ?? '')) continue;
    add('RETURN', at(m.index + m[0].length));
  }
  for (const lit of literals.values()) {
    if (!live(lit) || !RETURN_FIELD_SET.has(lit.value)) continue;
    const colon = /^\s*:(?!:)/.exec(code.slice(lit.end, lit.end + 40));
    if (colon) add('RETURN', at(lit.end + colon[0].length));
  }

  const anySink = ANY_LITERAL_FILES.get(rel);
  if (anySink) for (const lit of literals.values()) add(anySink, lit);

  if (rel === COMMAND_CATALOG_FILE) {
    for (const m of code.matchAll(/(?<!fn\s+)\bcmd\s*\(/g)) {
      const args = topLevelArgs(code, m.index + m[0].length - 1);
      const name = args[0] && literals.get(code.indexOf('"', args[0][0]));
      if (!name) continue;
      for (const [index, suffix] of [[4, 'desc'], [5, 'details']]) {
        const lit = args[index] && at(args[index][0]);
        if (!live(lit) || !lit.value.trim()) continue;
        if (resolvesEverywhere(keySets, `chat-commands-${slugifyKey(name.value)}-${suffix}`)) continue;
        found.set(lit.start, { file: rel, line: lineAt(starts, lit.start), sink: 'CATALOG', text: collapse(lit.value) });
      }
    }
  }

  const keyProblems = [];
  if (rel !== KEY_DEFINING_FILE) {
    for (const m of code.matchAll(/(?<![\w])(?:try_t_args|try_t|t_args|t)\s*\(/g)) {
      if (/\bfn\s+$/.test(code.slice(Math.max(0, m.index - 8), m.index))) continue;
      const arg = topLevelArgs(code, m.index + m[0].length - 1)[0];
      if (!arg) continue;
      const argCode = code.slice(arg[0], arg[1]).trim().replace(/^&\s*/, '');
      const line = lineAt(starts, m.index);
      const checkKey = (key) => {
        const missing = missingIn(keySets, key);
        if (missing.length > 0) keyProblems.push({ file: rel, line, sink: 'KEY', text: `${key} is missing from ${missing.join(', ')}` });
        if (!RUST_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          keyProblems.push({ file: rel, line, sink: 'KEY', text: `${key} needs an rs- prefix (or a listed shared prefix)` });
        }
      };
      if (/^"_*"$/.test(argCode.replace(/\n/g, '_'))) {
        const lit = literals.get(code.indexOf('"', arg[0]));
        if (lit) checkKey(lit.value);
        continue;
      }
      if (/\w+_key\s*\(\s*\)$/.test(argCode)) continue;
      if (/^(?:match|if)\b/.test(argCode)) {
        const keys = [...literals.values()].filter((lit) => lit.start > arg[0] && lit.start < arg[1] && /^[a-z0-9]+(?:-[a-z0-9_]+)+$/.test(lit.value));
        if (keys.length > 0) {
          keys.forEach((lit) => checkKey(lit.value));
          continue;
        }
      }
      found.set(`key:${m.index}`, { file: rel, line, sink: 'DYNKEY', text: collapse(text.slice(arg[0], arg[1])) });
    }
  }

  return { findings: [...found.values()].sort((a, b) => a.line - b.line), keyProblems };
}

function jsonLocator(text) {
  const starts = lineStarts(text);
  let cursor = 0;
  return (value) => {
    const needle = JSON.stringify(value);
    let index = text.indexOf(needle, cursor);
    if (index === -1) index = text.indexOf(needle);
    if (index === -1) return 0;
    cursor = index + needle.length;
    return lineAt(starts, index);
  };
}

function scanJson(rel, text, keySets) {
  const data = JSON.parse(text);
  const lineOf = jsonLocator(text);
  const findings = [];
  const report = (value, keys) => {
    const line = lineOf(value);
    if (keys.some((key) => resolvesEverywhere(keySets, key))) return;
    findings.push({ file: rel, line, sink: 'CATALOG', text: collapse(value) });
  };
  const siblingKey = (owner, field) => (typeof owner?.[`${field}_key`] === 'string' ? [owner[`${field}_key`]] : []);

  if (rel.endsWith('settings_catalog.json')) {
    const sections = new Set();
    for (const row of data.rows ?? []) {
      const section = slugifyKey(row.section ?? '');
      if (row.section && !sections.has(row.section)) {
        sections.add(row.section);
        report(row.section, [`settings-section-${section}`, ...siblingKey(row, 'section')]);
      }
      const title = slugifyKey(row.title ?? '');
      const rowKeys = [`settings-row-${section}-${title}`, `settings-row-${title}`];
      if (row.title) report(row.title, [...rowKeys, ...siblingKey(row, 'title')]);
      if (row.detail) report(row.detail, [descKey(row.detail), ...rowKeys.map((key) => `${key}-desc`), ...siblingKey(row, 'detail')]);
      if (Array.isArray(row.aliases) && row.aliases.length > 0) {
        const keys = [`settings-aliases-${title}`];
        if (!keys.some((key) => resolvesEverywhere(keySets, key))) {
          findings.push({ file: rel, line: lineOf(row.aliases[0]), sink: 'CATALOG', text: `aliases of ${row.title}: ${row.aliases.join(', ')}` });
        }
      }
    }
  } else if (rel.endsWith('alert_types.json') || rel.endsWith('notice_types.json')) {
    const prefix = rel.endsWith('alert_types.json') ? 'alert-type' : 'notice-type';
    for (const entry of data.types ?? data.notices ?? []) {
      for (const field of ['title', 'detail']) {
        if (typeof entry[field] === 'string' && entry[field]) report(entry[field], [`${prefix}-${entry.id}-${field}`, ...siblingKey(entry, field)]);
      }
    }
  } else {
    const walk = (node, owner, field, index) => {
      if (typeof node === 'string') {
        if (!isEnglish(node)) return;
        const keys = index === undefined ? siblingKey(owner, field) : [owner?.[`${field}_keys`]?.[index]].filter((key) => typeof key === 'string');
        report(node, keys);
      } else if (Array.isArray(node)) {
        node.forEach((item, i) => walk(item, owner, field, i));
      } else if (node && typeof node === 'object') {
        for (const [name, value] of Object.entries(node)) {
          if (name.endsWith('_key') || name.endsWith('_keys') || name === 'key' || name === 'id' || name === 'icon') continue;
          walk(value, node, name, undefined);
        }
      }
    };
    walk(data, null, '', undefined);
  }
  return { findings: findings.sort((a, b) => a.line - b.line), keyProblems: [] };
}

export function scanRustSource(rel, source, keySets = readKeySets()) {
  const text = source.replace(/\r\n/g, '\n');
  return rel.endsWith('.json') ? scanJson(rel, text, keySets) : scanRust(rel, text, keySets);
}

export function scanRustFile(file, keySets = readKeySets()) {
  const rel = repoRel(file);
  return scanRustSource(rel, readFileSync(resolve(ROOT, rel), 'utf8'), keySets);
}

export function readRustAllowlist() {
  if (!existsSync(ALLOWLIST_PATH)) return [];
  return JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'));
}

export function scanRustFiles(files = rustSourceFiles(), { keySets = readKeySets(), allowlist = readRustAllowlist() } = {}) {
  const byFile = new Map();
  for (const file of files) {
    const rel = repoRel(file);
    const { findings, keyProblems } = scanRustFile(rel, keySets);
    const allowed = allowlist.filter((entry) => entry.file === rel);
    const kept = findings.filter((finding) => !allowed.some((entry) => entry.text === finding.text));
    if (kept.length > 0 || keyProblems.length > 0) byFile.set(rel, { findings: kept, keyProblems });
  }
  return byFile;
}

function main(args) {
  const summary = args.includes('--summary');
  const files = args.filter((arg) => arg !== '--summary');
  const byFile = scanRustFiles(files.length > 0 ? files : rustSourceFiles());
  const totals = Object.fromEntries([...SINKS, 'KEY'].map((sink) => [sink, 0]));
  let remaining = 0;
  for (const [, { findings, keyProblems }] of byFile) {
    for (const f of [...findings, ...keyProblems]) {
      if (!summary) console.log(`${f.file}:${f.line} [${f.sink}] ${f.text}`);
      totals[f.sink] += 1;
      remaining += 1;
    }
  }
  if (summary) {
    for (const [sink, count] of Object.entries(totals)) console.log(`${sink} ${count}`);
    console.log(`FILES ${byFile.size}`);
  }
  console.log(`REMAINING ${remaining}`);
  return remaining;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2)) === 0 ? 0 : 1;
}
