import type { ChatBackgroundStyle } from '../types';

export const CHAT_BACKGROUND_OPTIONS: { value: ChatBackgroundStyle; labelKey: string }[] = [
  { value: 'default', labelKey: 'common-default' },
  { value: 'gradient', labelKey: 'chat-background-soft-glow' },
  { value: 'dots', labelKey: 'chat-background-dot-grid' },
  { value: 'grid', labelKey: 'chat-background-fine-grid' },
  { value: 'mesh', labelKey: 'chat-background-aurora-mesh' },
  { value: 'vignette', labelKey: 'chat-background-vignette' },
];

const KNOWN = new Set<string>(CHAT_BACKGROUND_OPTIONS.map((o) => o.value));

export function normalizeChatBackground(value?: string | null): ChatBackgroundStyle {
  return value && KNOWN.has(value) ? (value as ChatBackgroundStyle) : 'default';
}

/** The `data-chat-bg` attribute value for a surface: absent for the plain ground. */
export function chatBackgroundAttr(value?: string | null): ChatBackgroundStyle | undefined {
  const style = normalizeChatBackground(value);
  return style === 'default' ? undefined : style;
}
