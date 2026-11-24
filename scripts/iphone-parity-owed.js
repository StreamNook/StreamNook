// The iPhone app's owed work. Called by scripts/android-build.sh release mode
// only. Desktop releases ship no phone code.
//
// src/iphoneParityOwed.json lists features that reached the Android app but
// not yet the iPhone app, one row each: { "id", "what", "landedAt" }. A row
// lands with the first commit that makes its feature visible on Android, and
// the iPhone session removes it in the commit that lands the iPhone work.
//
//   node scripts/iphone-parity-owed.js [path-to-list]
//
// Exit 0: nothing owed, or SN_IPHONE_PARITY_OVERRIDE holds a reason (printed).
// Exit 1: work is owed (the refusal is printed), or the list is missing or
// cannot be read. The override never opens a list that cannot be read.
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, '..', 'src', 'iphoneParityOwed.json');
const MALFORMED =
  'Release stopped: the list of iPhone work still to do could not be read (src/iphoneParityOwed.json).';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The rows of the list; throws when it is missing or not the expected shape. */
function readOwed(file) {
  const rows = JSON.parse(fs.readFileSync(file || DEFAULT_FILE, 'utf8'));
  if (!Array.isArray(rows)) throw new Error('the list is not an array');
  const ids = new Set();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('a row is not an object');
    for (const key of ['id', 'what', 'landedAt']) {
      if (typeof row[key] !== 'string' || row[key].trim() === '') throw new Error('a row has no ' + key);
    }
    if (!DATE.test(row.landedAt)) throw new Error(row.id + ': landedAt is not YYYY-MM-DD');
    if (ids.has(row.id)) throw new Error(row.id + ' is listed twice');
    ids.add(row.id);
  }
  return rows;
}

/** What the release prints while work is owed. */
function refusal(rows) {
  return [
    'Release stopped: the iPhone app still needs these before StreamNook can ship:',
    ...rows.map((row) => '  - ' + row.what + ' (' + row.id + ')'),
    'Build them in the iPhone app first, then run the release again.',
    'To release without them, run it again with SN_IPHONE_PARITY_OVERRIDE="<why>".',
  ].join('\n');
}

/** The override's reason, trimmed; '' (unset, empty or only spaces) is no override. */
function overrideReason(env) {
  const raw = env && typeof env.SN_IPHONE_PARITY_OVERRIDE === 'string' ? env.SN_IPHONE_PARITY_OVERRIDE : '';
  return raw.trim();
}

/** The exit code for one run; everything it says goes to stderr. */
function run(argv, env) {
  let rows;
  try {
    rows = readOwed(argv[0]);
  } catch {
    process.stderr.write(MALFORMED + '\n');
    return 1;
  }
  if (rows.length === 0) return 0;
  const reason = overrideReason(env);
  if (reason) {
    process.stderr.write('Released without the iPhone work: ' + reason + '\n');
    return 0;
  }
  process.stderr.write(refusal(rows) + '\n');
  return 1;
}

module.exports = { DEFAULT_FILE, MALFORMED, readOwed, refusal, overrideReason, run };

if (require.main === module) {
  process.exit(run(process.argv.slice(2), process.env));
}
