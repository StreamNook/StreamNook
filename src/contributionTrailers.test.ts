// Every SN item a commit message names since the last release tag must be
// closed or marked partial by a `Contribution:` / `Contribution-Partial:` /
// `Contribution-Mitigated:` trailer somewhere in the same range. Penrose reads
// only trailers when it marks items shipped, so an id left in a subject line
// alone never ships (Wave 1 and Wave 2 of 8.12.0 did exactly that).
//
// Shorthand lists ("SN-927/928/884") count every number in them. A range
// ("SN-873..SN-926") hides which ids it means, so it fails on its own until a
// later commit in the range names the ranged commit's sha next to its trailers.
// SN_TRAILER_RANGE overrides the range checked (e.g. v8.11.0..HEAD~2).
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const TRAILER = /^\s*Contributions?(?:-(?:Partial|Mitigated))?:\s*(.+)$/i;
const LIST = /SN-(\d{1,9})((?:\s*\/\s*(?:SN-)?\d{1,9}\b)*)/gi;
const RANGE = /SN-\d{1,9}\s*(?:\.\.\.?|–|—|\bto\b|\bthrough\b)\s*SN-\d{1,9}/gi;

interface Commit {
  sha: string;
  message: string;
}

interface Findings {
  untrailered: string[];
  unlinkedRanges: string[];
}

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

function splitCommits(log: string): Commit[] {
  return log
    .split(/^COMMIT:/m)
    .filter(Boolean)
    .map((chunk) => {
      const newline = chunk.indexOf('\n');
      return { sha: chunk.slice(0, newline).trim(), message: chunk.slice(newline + 1) };
    });
}

function keysIn(text: string): string[] {
  const keys: string[] = [];
  for (const m of text.matchAll(LIST)) {
    keys.push(`SN-${Number(m[1])}`);
    for (const n of m[2].match(/\d{1,9}/g) ?? []) keys.push(`SN-${Number(n)}`);
  }
  return keys;
}

function findings(log: string): Findings {
  const commits = splitCommits(log);
  const trailered = new Set<string>();
  const mentioned = new Map<string, string>();
  const ranges: { sha: string; text: string }[] = [];
  for (const { sha, message } of commits) {
    for (const line of message.split(/\r?\n/)) {
      const trailer = TRAILER.exec(line);
      if (trailer) {
        for (const key of keysIn(trailer[1])) trailered.add(key);
        continue;
      }
      for (const key of keysIn(line)) if (!mentioned.has(key)) mentioned.set(key, sha.slice(0, 8));
      for (const m of line.matchAll(RANGE)) ranges.push({ sha, text: m[0] });
    }
  }
  const links = (sha: string) =>
    commits.some((c) => c.sha !== sha && c.message.includes(sha.slice(0, 8)) && keysIn(c.message.split(/\r?\n/).filter((l) => TRAILER.test(l)).join(' ')).length > 0);
  return {
    untrailered: [...mentioned].filter(([key]) => !trailered.has(key)).map(([key, sha]) => `${key} (named in ${sha})`),
    unlinkedRanges: ranges.filter((r) => !links(r.sha)).map((r) => `${r.text} (in ${r.sha.slice(0, 8)})`),
  };
}

const LINK_HINT = 'name each id in a "Contribution: SN-<n>" (or Contribution-Partial) trailer; for a commit already made, add a new commit whose body names its sha and carries the trailers';

describe('Contribution trailers', () => {
  it('counts every number in a shorthand list and accepts a trailer from any commit in the range', () => {
    const log = [
      'COMMIT:aaaaaaaa11',
      'fix: Wave 2 bug batch (SN-927/928/884, SN-900), 3 files',
      'COMMIT:bbbbbbbb22',
      'fix(x): thing (SN-5)',
      '',
      'Contribution: SN-5',
      'COMMIT:cccccccc33',
      'chore(contrib): link fixes',
      '',
      'Contribution-Partial: SN-900, SN-884',
    ].join('\n');
    expect(findings(log)).toEqual({ untrailered: ['SN-927 (named in aaaaaaaa)', 'SN-928 (named in aaaaaaaa)'], unlinkedRanges: [] });
  });

  it('fails an id range until a later commit names that commit next to trailers', () => {
    const ranged = ['COMMIT:dddddddd44', 'fix(wave1): drops (SN-873..SN-926)'];
    const link = ['COMMIT:eeeeeeee55', 'chore(contrib): link', '', 'dddddddd fixed: SN-873 SN-900 SN-926', '', 'Contribution: SN-873', 'Contribution: SN-900', 'Contribution: SN-926'];
    expect(findings(ranged.join('\n')).unlinkedRanges).toEqual(['SN-873..SN-926 (in dddddddd)']);
    expect(findings([...ranged, ...link].join('\n'))).toEqual({ untrailered: [], unlinkedRanges: [] });
  });

  const tag = git(['describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD'])?.trim();
  const range = process.env.SN_TRAILER_RANGE || (tag ? `${tag}..HEAD` : '');
  it.skipIf(!range)('every SN id named since the last release tag has a trailer', () => {
    const found = findings(git(['log', '--format=COMMIT:%H%n%B', range]) ?? '');
    expect(found, LINK_HINT).toEqual({ untrailered: [], unlinkedRanges: [] });
  });
});
