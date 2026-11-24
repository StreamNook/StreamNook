// SN-296, HARD never-drop-fps: a chat badge strip takes the viewer's badge
// order as a prop and subscribes to no store for it. One subscription per
// badge row is what this pin keeps out.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(resolve(__dirname, 'ChatBadgeIcons.tsx'), 'utf8');

describe('ChatBadgeIcons reads no store', () => {
  // Guard: passes on dev today (ChatBadgeIcons.tsx has none of these); it fails
  // only when a later edit adds a per-row subscription or store read.
  it('names no store hook or store read', () => {
    for (const name of ['useAppStore', 'useBadgeOrder', 'useStore', 'getState']) {
      expect(source, `ChatBadgeIcons.tsx must not use ${name}: pass the rank prop instead`).not.toContain(name);
    }
  });

  it('takes the rank as a required prop', () => {
    expect(source).toMatch(/\n {2}rank: BadgeOrderRank;\r?\n/);
  });
});

const SRC = resolve(__dirname, '..', '..');
function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

describe('every badge strip gets the viewer order', () => {
  const callers = sources(SRC).filter((p) => readFileSync(p, 'utf8').includes('<ChatBadgeIcons'));

  // Guard: passes on dev today (no caller passes a rank yet). The required prop
  // alone would let a later caller pass the default rank and ignore the setting.
  it('no caller outside tests passes the default rank', () => {
    expect(callers.length).toBeGreaterThanOrEqual(5);
    for (const p of callers) {
      expect(readFileSync(p, 'utf8'), relative(SRC, p)).not.toContain('rank={DEFAULT_BADGE_ORDER_RANK}');
    }
  });

  // Fails without the change: no caller reads the order.
  it('chat rows build the rank from their chat_design read; the other surfaces read it once per component', () => {
    const read = (p: string) => readFileSync(resolve(SRC, p), 'utf8');
    expect(read('components/ChatMessage.tsx')).toContain('rankForStored(chatDesign?.badge_order)');
    for (const p of [
      'components/activity/ActivityFeedWidget.tsx',
      'components/chat/PinnedChatter.tsx',
      'components/settings/ChatPreview.tsx',
      'components/settings/profile/ProfileChatPreview.tsx',
    ]) {
      expect(read(p), p).toContain('const badgeRank = useBadgeOrder();');
    }
  });
});
