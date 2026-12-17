import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BATCH_DURATION_DESCRIPTION, batchDurationLabel } from '../../utils/batchDurationLabel';
import { t } from '../../i18n';

const chatSettings = readFileSync(join(__dirname, 'ChatSettings.tsx'), 'utf8');

describe('message batching row', () => {
  it('reads its value in seconds', () => {
    expect(batchDurationLabel(0, t)).toBe('Instant (every frame)');
    expect(batchDurationLabel(50, t)).toBe('0.05 s');
    expect(batchDurationLabel(500, t)).toBe('0.5 s');
    expect(batchDurationLabel(1000, t)).toBe('1 s');
  });

  it('says lines can show up to that much later in busy chats, and that a slow chat shows them at once', () => {
    expect(BATCH_DURATION_DESCRIPTION).toMatch(/busy chat/);
    expect(BATCH_DURATION_DESCRIPTION).toMatch(/up to this much later/);
    expect(BATCH_DURATION_DESCRIPTION).toMatch(/slow chat shows every line at once/);
    expect(chatSettings).toContain('description={BATCH_DURATION_DESCRIPTION}');
    expect(chatSettings).toContain('batchDurationLabel(batchDurationMs, t)');
  });
});

describe('Chat settings labels', () => {
  it('names the spacing the padding style really draws', () => {
    expect(chatSettings).toContain('`Spacing: ${drawnMessageGap(cd.message_spacing ?? 8, cd.padding_style)}px`');
  });

  it('spells the match choice "Starts with"', () => {
    expect(chatSettings).not.toContain("label: 'Starts With'");
    expect(chatSettings.match(/label: 'Starts with'/g)?.length).toBeGreaterThanOrEqual(4);
  });
});
