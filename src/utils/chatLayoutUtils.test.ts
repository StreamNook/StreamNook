/**
 * Unit tests for chat row padding geometry across Cozy, Compact, and Twitch presets.
 */
import { describe, expect, it } from 'vitest';
import {
  calculateChatRowPadding,
  calculateHalfPadding,
  drawnMessageGap,
  normalizePaddingStyle,
  paddingStyleReservePx,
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

  it('names the gap a padding style really draws between two messages', () => {
    expect(drawnMessageGap(8, 'cozy')).toBe(8);
    expect(drawnMessageGap(8, 'compact')).toBe(4);
    expect(drawnMessageGap(8, 'twitch')).toBe(10);
    expect(drawnMessageGap(20, 'compact')).toBe(10);
    expect(drawnMessageGap(8, undefined)).toBe(drawnMessageGap(8, 'cozy'));
  });

  it('reserves what a style lacks of the tallest style, so every style fills the same height', () => {
    for (const spacing of [0, 8, 14, 20]) {
      const totals = ['cozy', 'compact', 'twitch'].map(
        (style) => 3 * drawnMessageGap(spacing, style) + paddingStyleReservePx(spacing, style, 3),
      );
      expect(new Set(totals).size).toBe(1);
    }
    expect(paddingStyleReservePx(8, 'twitch', 3)).toBe(0);
    expect(paddingStyleReservePx(8, 'compact', 3)).toBe(18);
  });
});
