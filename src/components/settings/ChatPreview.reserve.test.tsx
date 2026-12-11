// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: class {},
  getCurrentWebviewWindow: () => ({ label: 'main', listen: vi.fn() }),
}));

import { MessageLayoutPreview, type PreviewDesign } from './ChatPreview';
import type { ChatPaddingStyle } from '../../utils/chatLayoutUtils';

const design = (padding_style: ChatPaddingStyle, message_spacing = 8): PreviewDesign => ({
  show_dividers: true,
  alternating_backgrounds: false,
  chat_background: 'default',
  message_spacing,
  padding_style,
  font_size: 14,
  font_weight: 400,
  show_timestamps: false,
  show_timestamp_seconds: false,
  timestamp_format: '12h',
  timestamp_position: 'inline',
  username_separator: 'none',
  username_style: 'plain',
  username_accent_source: 'user',
});

describe('MessageLayoutPreview height', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const verticalPadding = (style: ChatPaddingStyle, spacing: number): number => {
    act(() => root.render(<MessageLayoutPreview design={design(style, spacing)} entrance="none" />));
    const lines = [...host.querySelectorAll<HTMLElement>('.chat-message-row > div > div')];
    const rows = lines.reduce((sum, line) => sum + parseFloat(line.style.paddingTop) + parseFloat(line.style.paddingBottom), 0);
    const reserve = host.querySelector<HTMLElement>('[data-preview-reserve]');
    return rows + parseFloat(reserve?.style.height ?? '0');
  };

  it('holds one height whichever padding style is previewed, so hovering a style never moves the control below', () => {
    for (const spacing of [0, 8, 14, 20]) {
      const heights = (['cozy', 'compact', 'twitch'] as const).map((style) => verticalPadding(style, spacing));
      expect(new Set(heights).size, `spacing ${spacing}: ${heights.join(', ')}`).toBe(1);
    }
  });

  it('adds the reserve only to the styles shorter than the tallest', () => {
    verticalPadding('compact', 8);
    expect(parseFloat(host.querySelector<HTMLElement>('[data-preview-reserve]')!.style.height)).toBeGreaterThan(0);
    verticalPadding('twitch', 8);
    expect(parseFloat(host.querySelector<HTMLElement>('[data-preview-reserve]')!.style.height)).toBe(0);
  });
});
