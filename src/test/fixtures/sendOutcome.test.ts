import { expect, it } from 'vitest';
import { cheerOutcome, droppedOutcome, sentOutcome, slowedOutcome, unconfirmedOutcome } from './sendOutcome';

const base = ['drop_reason', 'is_sent', 'message_id', 'unconfirmed'];
const keysOf = (outcome: object) => Object.keys(outcome).sort();

it('each send outcome has the keys Rust serializes for SentMessage', () => {
  expect(keysOf(sentOutcome())).toEqual([...base, 'slow_mode_wait_ms'].sort());
  expect(keysOf(droppedOutcome())).toEqual(base);
  expect(keysOf(slowedOutcome(3000))).toEqual([...base, 'slow_mode_wait_ms'].sort());
  expect(keysOf(unconfirmedOutcome())).toEqual(base);
  expect(keysOf(cheerOutcome('Cheer100 hi'))).toEqual([...base, 'cheer'].sort());
});
