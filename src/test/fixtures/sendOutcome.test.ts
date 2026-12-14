import { expect, it } from 'vitest';
import { cheerOutcome, droppedOutcome, heldOutcome, sentOutcome, slowedOutcome, unconfirmedOutcome } from './sendOutcome';
import keys from './sendOutcomeKeys.json';

const keysOf = (outcome: object) => Object.keys(outcome).sort();

it('each send outcome has the keys Rust serializes for SentMessage', () => {
  expect(keysOf(sentOutcome())).toEqual(keys.sent);
  expect(keysOf(droppedOutcome())).toEqual(keys.dropped);
  expect(keysOf(slowedOutcome(3000))).toEqual(keys.slowed);
  expect(keysOf(unconfirmedOutcome())).toEqual(keys.unconfirmed);
  expect(keysOf(heldOutcome())).toEqual(keys.held);
  const cheer = cheerOutcome('Cheer100 hi');
  expect(keysOf(cheer)).toEqual(keys.cheer);
  expect(keysOf(cheer.cheer!)).toEqual(keys.cheerCheck);
});
