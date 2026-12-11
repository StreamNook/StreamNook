/**
 * Unit tests for chat row padding geometry across Cozy, Compact, and Twitch presets.
 */
import { describe, expect, it } from 'vitest';
import {
  calculateChatRowPadding,
  calculateHalfPadding,
  normalizePaddingStyle,
} from './chatLayoutUtils';

describe('chatLayoutUtils', () => {
  it('normalizes known and unknown padding styles', () => {
    expect(normalizePaddingStyle('cozy')).toBe('cozy');
    expect(normalizePaddingStyle('compact')).toBe('compact');
    expect(normalizePaddingStyle('twitch')).toBe('twitch');
    expect(normalizePaddingStyle(undefined)).toBe('cozy');
    expect(normalizePaddingStyle(null)).toBe('cozy');
    expect(normalizePaddingStyle('invalid')).toBe('cozy');
  });

  it('computes Cozy geometry identically to legacy half-padding', () => {
    expect(calculateChatRowPadding(8, 'cozy')).toEqual({ padX: 12, padY: 4 });
    expect(calculateChatRowPadding(0, 'cozy')).toEqual({ padX: 12, padY: 4 });
    expect(calculateChatRowPadding(16, 'cozy')).toEqual({ padX: 12, padY: 8 });
    expect(calculateChatRowPadding(9, 'cozy')).toEqual({ padX: 12, padY: 4.5 });
    expect(calculateHalfPadding(12)).toBe(calculateChatRowPadding(12, 'cozy').padY);
  });

  it('computes Compact geometry with tighter horizontal and vertical padding', () => {
    expect(calculateChatRowPadding(0, 'compact')).toEqual({ padX: 8, padY: 2 });
    expect(calculateChatRowPadding(8, 'compact')).toEqual({ padX: 8, padY: 2 });
    expect(calculateChatRowPadding(12, 'compact')).toEqual({ padX: 8, padY: 3 });
    expect(calculateChatRowPadding(20, 'compact')).toEqual({ padX: 8, padY: 5 });
  });

  it('computes Twitch geometry with 20px side inset and airy vertical floor', () => {
    expect(calculateChatRowPadding(0, 'twitch')).toEqual({ padX: 20, padY: 5 });
    expect(calculateChatRowPadding(8, 'twitch')).toEqual({ padX: 20, padY: 5 });
    expect(calculateChatRowPadding(14, 'twitch')).toEqual({ padX: 20, padY: 7 });
    expect(calculateChatRowPadding(15, 'twitch')).toEqual({ padX: 20, padY: 8 });
  });
});
