import { describe, expect, it } from 'vitest';
import { extractLivePickerToken } from './livePickerQuery';

describe('extractLivePickerToken', () => {
  it('extracts the word touching the caret and reports its bounds', () => {
    expect(extractLivePickerToken('hello pep', 9)).toEqual({ token: 'pep', start: 6, end: 9 });
    expect(extractLivePickerToken('hello pep world', 7)).toEqual({ token: 'pep', start: 6, end: 9 });
    expect(extractLivePickerToken('peepo', 5)).toEqual({ token: 'peepo', start: 0, end: 5 });
    expect(extractLivePickerToken('line1\npep', 9)).toEqual({ token: 'pep', start: 6, end: 9 });
  });

  it('strips a leading colon while keeping the colon inside the replacement span', () => {
    expect(extractLivePickerToken('hello :pep', 10)).toEqual({ token: 'pep', start: 6, end: 10 });
    expect(extractLivePickerToken(':pe', 3)).toEqual({ token: 'pe', start: 0, end: 3 });
    expect(extractLivePickerToken('hello :p', 8)).toBeNull();
  });

  it('returns null for slash commands, mentions, trailing whitespace, and short words', () => {
    expect(extractLivePickerToken('/add pep', 8)).toBeNull();
    expect(extractLivePickerToken('/7tv search pep', 15)).toBeNull();
    expect(extractLivePickerToken('hello @peepo', 12)).toBeNull();
    expect(extractLivePickerToken('hello ', 6)).toBeNull();
    expect(extractLivePickerToken('hello  world', 6)).toBeNull();
    expect(extractLivePickerToken('hello a', 7)).toBeNull();
    expect(extractLivePickerToken('pep', 0)).toBeNull();
    expect(extractLivePickerToken('', 0)).toBeNull();
  });

  it('clamps out-of-range caret positions safely', () => {
    expect(extractLivePickerToken('hello pep', 99)).toEqual({ token: 'pep', start: 6, end: 9 });
    expect(extractLivePickerToken('hello pep', -4)).toBeNull();
  });
});
