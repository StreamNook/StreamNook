import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(__dirname, p), 'latin1').replace(/\r\n/g, '\n');

describe('the reply bar over the composer', () => {
  it('draws who you reply to the way their chat row does, through the pinned message\'s chatter look', () => {
    const card = read('ReplyContextCard.tsx');
    expect(card).toContain('<PinnedChatter');
    expect(card).toContain('variant="line"');
    expect(card).toContain('shownName={row.metadata?.shown_name}');
    expect(card).toContain('className="sn-elbow"');
    // Motion Off and Performance mode show it at once: no entrance, no glide.
    expect(card).toContain('const [enter] = useState(() => !instant)');
    expect(card).toContain("data-enter={enter ? '' : undefined}");
    expect(card).toContain('if (!enter || !rowId || !quoteRef.current) return;');
  });

  it('is fed the replied-to row when a reply starts, and replaces the old plain strip', () => {
    const widget = read('../ChatWidget.tsx');
    expect(widget).toContain("const row = messagesRef.current.find((m) => typeof m !== 'string' && m.id === messageId);");
    expect(widget).toContain('<ReplyContextCard');
    expect(widget).not.toContain('Replying to <span className="text-accent font-semibold">');
  });

  it('is the one reply bar on every surface', () => {
    for (const file of [
      '../multichat/SplitInputRouter.tsx',
      '../multichat/BlendedChatPane.tsx',
      '../modroom/ModRoomPane.tsx',
      '../../mobile/chat/MobileChatInput.tsx',
    ]) {
      const src = read(file);
      expect(src, file).toContain('<ReplyContextCard');
      expect(src, file).not.toMatch(/>\s*Replying to\s*</);
    }
  });
});
