import { describe, expect, it } from 'vitest';
import type { Settings } from '../types';
import { voteCardWaits } from './voteCards';

describe('a live poll or prediction', () => {
  it('waits as one line until someone chooses otherwise', () => {
    expect(voteCardWaits(undefined, 'polls')).toBe(true);
    expect(voteCardWaits({} as Settings['chat_design'], 'predictions')).toBe(true);
    expect(voteCardWaits({ polls_start_collapsed: false } as Settings['chat_design'], 'polls')).toBe(false);
    expect(voteCardWaits({ polls_start_collapsed: false } as Settings['chat_design'], 'predictions')).toBe(true);
  });
});
