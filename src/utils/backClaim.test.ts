// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { claimBack, runBackClaim } from './backClaim';

describe('backClaim', () => {
  it('takes Back first while claimed, newest claim first, and lets go once released', () => {
    expect(runBackClaim()).toBe(false);
    const calls: string[] = [];
    const releaseOld = claimBack(() => {
      calls.push('old');
      return true;
    });
    const releaseNew = claimBack(() => {
      calls.push('new');
      return true;
    });
    expect(runBackClaim()).toBe(true);
    expect(calls).toEqual(['new']);
    releaseNew();
    expect(runBackClaim()).toBe(true);
    expect(calls).toEqual(['new', 'old']);
    releaseOld();
    expect(runBackClaim()).toBe(false);
  });

  it('a claim that answers false passes Back on', () => {
    const release = claimBack(() => false);
    expect(runBackClaim()).toBe(false);
    release();
  });
});
