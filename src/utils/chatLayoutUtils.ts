/**
 * Chat Layout Utilities
 *
 * Minimal utilities for chat message layout.
 * With native CSS virtualization (content-visibility: auto), the browser handles
 * all height calculations. Only padding calculation is needed.
 */

export type ChatPaddingStyle = 'cozy' | 'compact' | 'twitch';

export interface ChatRowPadding {
  padX: number;
  padY: number;
}

export function normalizePaddingStyle(paddingStyle?: string | null): ChatPaddingStyle {
  if (paddingStyle === 'compact' || paddingStyle === 'twitch') return paddingStyle;
  return 'cozy';
}

export function calculateChatRowPadding(
  messageSpacing: number,
  paddingStyle?: string | null,
): ChatRowPadding {
  switch (normalizePaddingStyle(paddingStyle)) {
    case 'compact':
      return { padX: 8, padY: Math.max(2, Math.round(messageSpacing / 4)) };
    case 'twitch':
      return { padX: 20, padY: Math.max(5, Math.round(messageSpacing / 2)) };
    case 'cozy':
    default:
      return { padX: 12, padY: Math.max(4, messageSpacing / 2) };
  }
}

const PADDING_STYLES: ChatPaddingStyle[] = ['cozy', 'compact', 'twitch'];

export function drawnMessageGap(messageSpacing: number, paddingStyle?: string | null): number {
  return calculateChatRowPadding(messageSpacing, paddingStyle).padY * 2;
}

export function paddingStyleReservePx(
  messageSpacing: number,
  paddingStyle: string | null | undefined,
  rows: number,
): number {
  const tallest = Math.max(...PADDING_STYLES.map((style) => calculateChatRowPadding(messageSpacing, style).padY));
  return rows * 2 * (tallest - calculateChatRowPadding(messageSpacing, paddingStyle).padY);
}

export function calculateHalfPadding(messageSpacing: number): number {
  return calculateChatRowPadding(messageSpacing, 'cozy').padY;
}
