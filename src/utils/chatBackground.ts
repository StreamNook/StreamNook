import type { ChatBackgroundStyle } from '../types';

export const CHAT_BACKGROUND_OPTIONS: { value: ChatBackgroundStyle; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'gradient', label: 'Soft glow' },
  { value: 'dots', label: 'Dot grid' },
  { value: 'grid', label: 'Fine grid' },
  { value: 'mesh', label: 'Aurora mesh' },
  { value: 'vignette', label: 'Vignette' },
];

const KNOWN = new Set<string>(CHAT_BACKGROUND_OPTIONS.map((o) => o.value));

/** A stored chat background held to the known set: anything else reads as the plain ground. */
export function normalizeChatBackground(value?: string | null): ChatBackgroundStyle {
  return value && KNOWN.has(value) ? (value as ChatBackgroundStyle) : 'default';
}

/** The `data-chat-bg` attribute value for a surface: absent for the plain ground. */
export function chatBackgroundAttr(value?: string | null): ChatBackgroundStyle | undefined {
  const style = normalizeChatBackground(value);
  return style === 'default' ? undefined : style;
}
