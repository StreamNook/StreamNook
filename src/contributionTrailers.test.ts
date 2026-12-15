// Every SN item a commit message names since the last release tag must be
// closed or marked partial by a `Contribution:` / `Contribution-Partial:` /
// `Contribution-Mitigated:` trailer somewhere in the same range. Penrose reads
// only trailers when it marks items shipped, so an id left in a subject line
// alone never ships (Wave 1 and Wave 2 of 8.12.0 did exactly that).
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const KEY = /SN-\d{1,9}/gi;
const TRAILER = /^\s*Contributions?(?:-(?:Partial|Mitigated))?:\s*(.+)$/i;

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

function untrailedMentions(log: string): Map<string, string> {
  const trailered = new Set<string>();
  const mentioned = new Map<string, string>();
  let commit = '';
  for (const line of log.split(/\r?\n/)) {
    if (line.startsWith('COMMIT:')) {
      commit = line.slice(7, 15);
      continue;
    }
    const trailer = TRAILER.exec(line);
    const keys = (trailer ? trailer[1] : line).match(KEY) ?? [];
    for (const raw of keys) {
      const key = raw.toUpperCase();
      if (trailer) trailered.add(key);
      else if (!mentioned.has(key)) mentioned.set(key, commit);
    }
  }
  for (const key of trailered) mentioned.delete(key);
  return mentioned;
}

describe('Contribution trailers', () => {
  it('reads subject-only ids as untrailered and trailers anywhere in the range as covering them', () => {
    const log = [
      'COMMIT:aaaaaaaa11',
      'fix: Wave 2 bug batch (SN-927/928/884, SN-900)',
      'COMMIT:bbbbbbbb22',
      'fix(x): thing (SN-5)',
      '',
      'Contribution: SN-5',
      'COMMIT:cccccccc33',
      'chore(contrib): link fixes',
      '',
      'Contribution-Partial: SN-900',
    ].join('\n');
    expect([...untrailedMentions(log)]).toEqual([['SN-927', 'aaaaaaaa']]);
  });

  const tag = git(['describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD'])?.trim();
  it.skipIf(!tag)('every SN id named since the last release tag has a trailer', () => {
    const log = git(['log', '--format=COMMIT:%H%n%B', `${tag}..HEAD`]) ?? '';
    const missing = [...untrailedMentions(log)].map(([key, sha]) => `${key} (named in ${sha})`);
    expect(missing, `add a "Contribution: SN-<n>" (or Contribution-Partial) trailer for these, in a new commit if the original is already made`).toEqual([]);
  });
});
