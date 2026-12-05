// The What's New header counts what is in a release and who shaped it.
import { describe, expect, it } from 'vitest';
import type { ChangelogNode } from '../../types';
import { releaseStats } from './releaseStats';

const item = (title: string, people: string[] = []) => ({
  title,
  desc: '',
  plain: true,
  credit: people.length ? { kind: 'requested' as const, people: people.map((name) => ({ name, id: null })) } : null,
});

describe('releaseStats', () => {
  it('counts features and fixes, and each person once', () => {
    const nodes: ChangelogNode[] = [
      { t: 'section', label: 'Features', kind: 'features', intro: [], items: [item('a', ['Raxx']), item('b')] },
      { t: 'section', label: 'Bug Fixes', kind: 'fixes', intro: [], items: [item('c', ['ypxle'])] },
      { t: 'section', label: 'New', kind: 'features', intro: [], items: [item('d', ['raxx', 'killa'])] },
      { t: 'section', label: 'Plugins', kind: 'plugins', intro: [], items: [item('e')] },
    ];
    expect(releaseStats(nodes)).toEqual({ added: 3, fixed: 1, people: 3 });
  });

  it('is all zero with no notes', () => {
    expect(releaseStats(null)).toEqual({ added: 0, fixed: 0, people: 0 });
  });
});
