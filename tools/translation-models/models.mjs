// Builds and checks the language files StreamNook translates chat with.
//
//   node tools/translation-models/models.mjs fetch  <dir>   download from Mozilla, write models.json
//   node tools/translation-models/models.mjs upload <dir>   put every file on the CDN bucket
//   node tools/translation-models/models.mjs verify         read every file back from the public address
//
// The models are Mozilla's (Firefox Translations, MPL-2.0). The app only ever asks for the
// files named in models.json and checks each one against the hash written there.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { zstdDecompressSync } from 'node:zlib';

const RECORDS =
  'https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models-v2/records';
const MOZILLA_FILES = 'https://firefox-settings-attachments.cdn.mozilla.net/';
const PUBLIC = 'https://cdn.streamnook.app/translate/';
const BUCKET = 'streamnook-cdn';
const CATALOG = fileURLToPath(new URL('../../src-tauri/src/services/chat_translate/models.json', import.meta.url));
const ROLES = { model: ['model'], vocab: ['src', 'trg'], srcvocab: ['src'], trgvocab: ['trg'] };
const RELEASED = /^3\.\d+$/;

const run = promisify(execFile);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const minor = (version) => Number(version.split('.')[1]);

async function pool(items, width, work) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: width }, async () => {
      while (queue.length > 0) await work(queue.shift());
    }),
  );
}

async function bytesOf(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} ${url}`);
  return Buffer.from(await answer.arrayBuffer());
}

function check(name, packed, file) {
  if (packed.length !== file.packed) throw new Error(`${name}: ${packed.length} bytes, expected ${file.packed}`);
  const plain = zstdDecompressSync(packed);
  if (plain.length !== file.size || sha256(plain) !== file.sha256) throw new Error(`${name}: wrong contents`);
}

async function fetchAll(dir) {
  mkdirSync(dir, { recursive: true });
  const { data } = await (await fetch(RECORDS)).json();
  const newest = new Map();
  for (const record of data) {
    if (!RELEASED.test(record.version) || !ROLES[record.fileType]) continue;
    const key = `${record.sourceLanguage} ${record.targetLanguage}`;
    const held = newest.get(key);
    if (!held || minor(record.version) > minor(held[0].version)) newest.set(key, [record]);
    else if (held[0].version === record.version) held.push(record);
  }
  const directions = [];
  await pool([...newest.values()], 8, async (records) => {
    const { sourceLanguage: from, targetLanguage: to, version } = records[0];
    const files = {};
    for (const record of records) {
      const file = {
        sha256: record.decompressedHash,
        size: record.decompressedSize,
        packed: record.attachment.size,
      };
      const path = join(dir, `${file.sha256}.zst`);
      const packed = existsSync(path) ? readFileSync(path) : await bytesOf(MOZILLA_FILES + record.attachment.location);
      check(`${from}>${to} ${record.fileType}`, packed, file);
      writeFileSync(path, packed);
      for (const role of ROLES[record.fileType]) files[role] = file;
    }
    if (!files.model || !files.src || !files.trg) throw new Error(`${from}>${to}: incomplete`);
    if (from !== 'en' && to !== 'en') throw new Error(`${from}>${to}: not through English`);
    directions.push({ from, to, version, model: files.model, src: files.src, trg: files.trg });
  });
  directions.sort((a, b) => `${a.from} ${a.to}`.localeCompare(`${b.from} ${b.to}`, 'en'));
  const display = new Intl.DisplayNames('en', { type: 'language', languageDisplay: 'standard' });
  const codes = [...new Set(directions.flatMap((d) => [d.from, d.to]))].sort();
  const names = Object.fromEntries(codes.map((code) => [code, code === 'nb' ? 'Norwegian' : display.of(code)]));
  writeFileSync(CATALOG, `${JSON.stringify({ names, directions }, null, 1)}\n`);
  console.log(`${directions.length} directions, ${codes.length} languages`);
}

function catalogFiles() {
  const { directions } = JSON.parse(readFileSync(CATALOG, 'utf8'));
  const files = new Map();
  for (const d of directions) for (const file of [d.model, d.src, d.trg]) files.set(file.sha256, file);
  return [...files.values()];
}

async function upload(dir) {
  const files = catalogFiles();
  const done = join(dir, 'uploaded.txt');
  const held = new Set(existsSync(done) ? readFileSync(done, 'utf8').split('\n') : []);
  const missing = files.filter((file) => !held.has(file.sha256));
  console.log(`${files.length} files, ${missing.length} to upload`);
  const wrangler = process.env.WRANGLER;
  if (!wrangler) throw new Error('set WRANGLER to the path of wrangler.js');
  await pool(missing, 4, async (file) => {
    const path = join(dir, `${file.sha256}.zst`);
    check(file.sha256, readFileSync(path), file);
    await run(process.execPath, [
      wrangler, 'r2', 'object', 'put', `${BUCKET}/translate/${file.sha256}.zst`,
      '--remote', '--file', path, '--content-type', 'application/zstd',
      '--cache-control', 'public, max-age=31536000, immutable',
    ]);
    held.add(file.sha256);
    writeFileSync(done, [...held].join('\n'));
    if (held.size % 25 === 0) console.log(`${held.size} of ${files.length}`);
  });
  console.log('uploaded');
}

async function verify() {
  const files = catalogFiles();
  let good = 0;
  const bad = [];
  await pool(files, 6, async (file) => {
    try {
      check(file.sha256, await bytesOf(`${PUBLIC}${file.sha256}.zst`), file);
      good += 1;
    } catch (error) {
      bad.push(String(error));
    }
  });
  console.log(`${good} of ${files.length} files are public and correct`);
  if (bad.length > 0) {
    console.error(bad.join('\n'));
    process.exit(1);
  }
}

const [command, dir] = process.argv.slice(2);
if (command === 'fetch' && dir) await fetchAll(dir);
else if (command === 'upload' && dir) await upload(dir);
else if (command === 'verify') await verify();
else {
  console.error('usage: models.mjs fetch <dir> | upload <dir> | verify');
  process.exit(2);
}
