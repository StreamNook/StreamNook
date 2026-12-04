/**
 * Fetches Satoshi, the default interface font, which this repository may not
 * carry.
 *
 * Satoshi is under Fontshare's ITF Free Font License, not the SIL OFL like the
 * other fonts in src/assets/fonts. That licence lets an application embed it,
 * which the built app does, but section 02 forbids distributing the font file
 * through a repository or a publicly accessible server, and forbids format
 * conversion. A public git repository is exactly that, so the file is fetched
 * per machine instead, straight from Fontshare, byte for byte as they publish
 * it (never converted).
 *
 * The URLs are read out of Fontshare's own stylesheet rather than written
 * here: the CDN paths carry hashes that change when they republish, and a
 * hardcoded one would rot into a 404 that looks like a network failure.
 *
 * `postinstall` runs it without --required: a failed fetch is never fatal
 * there, because globals.css only names Satoshi first and the font stack falls
 * back. `prebuild` runs it with --required, because a build is what ships,
 * and nobody who installs the app will ever run this script.
 *
 * Run: node scripts/fetch-fonts.mjs [--force] [--required]
 */
/* global console, fetch, process, TextDecoder */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fontsDir = join(root, 'src', 'assets', 'fonts');
const stylesheet = 'https://api.fontshare.com/v2/css?f%5B%5D=satoshi@1,2';

/** The faces globals.css declares, by the @font-face style Fontshare gives them. */
const faces = [
  { style: 'normal', file: 'Satoshi-Variable.woff2' },
  { style: 'italic', file: 'Satoshi-VariableItalic.woff2' },
];

const force = process.argv.includes('--force');
const required = process.argv.includes('--required');

/** That the bytes are a woff2 and not a captive portal's HTML page. */
function isWoff2(bytes) {
  return bytes.length > 1024 && new TextDecoder().decode(bytes.subarray(0, 4)) === 'wOF2';
}

/** The woff2 URL of the @font-face block whose font-style is `style`. */
function woff2For(css, style) {
  for (const block of css.split('@font-face').slice(1)) {
    if (!new RegExp(`font-style:\\s*${style}\\b`).test(block)) continue;
    const found = block.match(/\/\/cdn\.fontshare\.com\/[^'")]+\.woff2/);
    if (found) return `https:${found[0]}`;
  }
  throw new Error(`no ${style} woff2 in Fontshare's stylesheet`);
}

const missing = faces.filter(({ file }) => {
  const path = join(fontsDir, file);
  return force || !existsSync(path) || !isWoff2(readFileSync(path));
});

if (missing.length === 0) {
  console.log('ok   Satoshi present');
  process.exit(0);
}

try {
  const css = await fetch(stylesheet).then((r) => {
    if (!r.ok) throw new Error(`Fontshare answered ${r.status}`);
    return r.text();
  });
  for (const { style, file } of missing) {
    const url = woff2For(css, style);
    const bytes = new Uint8Array(
      await fetch(url).then((r) => {
        if (!r.ok) throw new Error(`the ${style} face answered ${r.status}`);
        return r.arrayBuffer();
      }),
    );
    if (!isWoff2(bytes)) throw new Error(`the ${style} face was not a woff2`);
    mkdirSync(fontsDir, { recursive: true });
    writeFileSync(join(fontsDir, file), bytes);
    console.log(`ok   ${file} fetched from Fontshare (${bytes.length} bytes)`);
  }
} catch (err) {
  console.warn(`warn Satoshi was not fetched: ${err.message}`);
  if (required) {
    console.error('     A build may not ship without it. Fix the network, or run');
    console.error('     `node scripts/fetch-fonts.mjs` before building.');
    process.exit(1);
  }
  console.warn('     The app draws in the next font of its stack until then.');
  console.warn('     Run `node scripts/fetch-fonts.mjs` once there is a network.');
}
