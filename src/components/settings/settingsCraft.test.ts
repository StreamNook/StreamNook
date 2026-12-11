import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', ...parts), 'utf8');

describe('settings craft', () => {
  const primitives = read('settings', '_primitives.tsx');

  it('centers a row control on the title line and keeps description words from standing alone', () => {
    expect(primitives).toContain('<div className="flex h-5 flex-shrink-0 items-center">{control}</div>');
    expect(primitives).toContain('text-[13px] font-medium leading-5 text-textPrimary');
    expect(primitives).toMatch(/text-textSecondary text-pretty/);
  });

  it('draws unselected segmented labels in the secondary text color', () => {
    expect(primitives).toContain("'text-textSecondary hover:text-textPrimary'");
    expect(primitives).not.toContain("'text-textMuted hover:text-textSecondary'");
  });

  it('reads the router placeholder and the picker counts at the text colors that hold 4.5:1', () => {
    expect(read('multichat', 'SplitInputRouter.tsx')).toContain('placeholder-textSecondary');
    expect(read('multichat', 'SplitInputRouter.tsx')).not.toContain('placeholder-textMuted');
    expect(read('chat', 'EmotePickerPanel.tsx')).not.toContain("'sn-emote-tab-count text-[10px] opacity-70'");
  });

  it('shows the island preview message at a strength that holds 4.5:1', () => {
    expect(read('DynamicIsland.tsx')).toContain('font-normal text-white/75">{latestNotification.data.body}');
  });
});
