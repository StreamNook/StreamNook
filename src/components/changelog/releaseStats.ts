// The release at a glance, for the What's New header: how many new things, how
// many fixes, and how many people asked for or reported them. Counting only;
// Rust parsed and grouped the notes.
import type { ChangelogNode } from '../../types';

export interface ReleaseStats {
  added: number;
  fixed: number;
  /** Distinct people credited, by name (any case). */
  people: number;
}

export function releaseStats(nodes: ChangelogNode[] | null | undefined): ReleaseStats {
  let added = 0;
  let fixed = 0;
  const people = new Set<string>();
  for (const node of nodes ?? []) {
    if (node.t !== 'section') continue;
    if (node.kind === 'features') added += node.items.length;
    else if (node.kind === 'fixes') fixed += node.items.length;
    for (const item of node.items) {
      for (const p of item.credit?.people ?? []) people.add(p.name.toLowerCase());
    }
  }
  return { added, fixed, people: people.size };
}
