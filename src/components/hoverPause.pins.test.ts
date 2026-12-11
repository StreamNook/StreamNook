// Run with: npm test
//
// SN-299 source pins (Guard: each catches a later edit and may pass on a tree
// without the feature). Hover pause lives in the chat list; its owners carry
// only the named edits, every auto-scroll site reads both gates, and nothing
// in it renders impurely or brings key mode back.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raw = (rel: string) => readFileSync(resolve(__dirname, '..', rel), 'utf8').replace(/\r\n/g, '\n');
/** Code only: comments may name what the code must not hold. */
const code = (rel: string) =>
  raw(rel)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
const between = (src: string, from: string, to: string) => {
  const at = src.indexOf(from);
  expect(at, `missing ${from}`).toBeGreaterThanOrEqual(0);
  const end = src.indexOf(to, at + from.length);
  expect(end, `missing ${to} after ${from}`).toBeGreaterThan(at);
  return src.slice(at, end);
};
const count = (src: string, needle: string) => src.split(needle).length - 1;

const widget = raw('components/ChatWidget.tsx');
const blended = raw('components/multichat/BlendedChatPane.tsx');
const list = raw('components/ChatMessageList.tsx');
const SET_CHAT_PAUSED = '(next: boolean, opts?: { force?: boolean; scrollToBottom?: boolean })';

describe('the owners carry only the named edits', () => {
  it('ChatWidget offers hover pause on its one list, keyed by what it shows', () => {
    const panelList = between(widget, '<ChatMessageList\n            messages={shownMessages}', '/>');
    expect(panelList).toContain('hoverPause\n');
    expect(panelList).toContain('viewKey={`${channelKey ?? \'\'}|${filterId ?? \'\'}|${localViewKey}|${viewEpoch}`}');
    expect(panelList).toContain('drawnRef={drawnRef}');
    expect(count(widget.replace("'../utils/hoverPause'", ''), 'hoverPause')).toBe(1);
    expect(count(widget, 'viewKey=')).toBe(1);
    expect(widget).toContain('viewEpoch={viewEpoch}');
  });

  it("ChatWidget's jump, carry and card hold sit where they belong", () => {
    expect(between(widget, 'const scrollToMessage = useCallback(', 'const handleReplyClick = useCallback(')).toContain(
      'drawnRef.current?.(messageId)',
    );
    expect(between(widget, 'const handlePauseIntent = useCallback(', 'const handleListScroll = useCallback(')).toContain(
      'if (opts?.unseen) setPauseCarry(opts.unseen);',
    );
    expect(widget).toContain('if (!isPaused && pauseCarry !== 0) setPauseCarry(0);');
    expect(count(widget, 'setPauseCarry(')).toBe(2);
    expect(widget).toContain('carried={pauseCarry}');
    expect(
      between(widget, 'const handleUsernameClick = useCallback(', 'handleUsernameClickRef.current = handleUsernameClick;'),
    ).toContain("chatHold(anchor, 'userCard')");
  });

  it('the merged feed offers it and counts from before the carried rows', () => {
    expect(blended).toContain('seqRef.current.next - carryRef.current');
    const feedList = between(blended, '<ChatMessageList', '/>');
    expect(feedList).toContain('hoverPause\n');
    expect(feedList).toContain('hoverPauseOff={hoverPauseOff}');
    expect(count(blended, 'hoverPause\n')).toBe(1);
  });

  it("neither owner holds hover state or changes its pause's shape", () => {
    for (const src of [widget, blended]) {
      expect(src).toContain(SET_CHAT_PAUSED);
      expect(src).not.toContain('createHoverPause');
      expect(src).not.toContain('useHoverPause');
    }
  });

  it('only the desktop owners opt in, and click-through takes the input away', () => {
    expect(raw('components/multichat/ChatOverlayWindow.tsx')).toContain('hoverPauseOff={clickThrough}');
    for (const rel of ['mobile/chat/MobileChatPane.tsx', 'components/ClipModal.tsx']) {
      expect(raw(rel), rel).not.toContain('hoverPause');
    }
  });
});

describe('hover pause never pauses the owner', () => {
  it('its files call no owner pause, and the list keeps its pause calls', () => {
    for (const rel of ['utils/hoverPause.ts', 'hooks/useHoverPause.ts', 'components/chat/HoverPauseChip.tsx']) {
      const src = code(rel);
      for (const name of ['setChatPaused', 'onPauseIntent', 'onResumeIntent']) expect(src, `${rel} ${name}`).not.toContain(name);
    }
    // Wheel, scrollbar press, touch, keyboard (PageUp/Home/ArrowUp) and an
    // upward select drag.
    expect(count(list, 'onPauseIntent?.(')).toBe(5);
    expect(count(list, 'onPauseIntentRef.current?.(')).toBe(2);
  });
});

describe('every auto-scroll site reads both gates', () => {
  it('the press release, the observer and the arrival pins', () => {
    const release = between(list, 'function release() {', 'function onUp() {');
    const observer = between(list, 'const ro = new ResizeObserver(', 'ro.observe(target);');
    const arrival = between(list, 'const isChannelLoad = prevCount === 0', '}, [lastMessageId, isPaused, messages.length, cancelAutoScrollTimers]);');
    for (const [name, site] of [
      ['release', release],
      ['observer', observer],
      ['arrival', arrival],
    ] as const) {
      expect(site, name).toContain('hoverFrozenRef.current');
      expect(site, name).toContain('joinedRef.current');
    }
    // The arrival effect, its 50 ms pin and its 150 ms pin.
    expect(count(arrival, 'joinedRef.current')).toBe(3);
    expect(count(arrival, 'hoverFrozenRef.current')).toBe(3);
  });

  it('the glide stops for a freeze only, and the snap swaps a join in its frame', () => {
    const step = between(list, 'const step = (now: number) => {', 'resumeRafRef.current = requestAnimationFrame(step);\n  }, [');
    expect(step).toContain('if (!node || userScrolledUpRef.current || hoverFrozenRef.current) {');
    expect(step).not.toContain('joinedRef.current');
    expect(list).toMatch(
      /requestAnimationFrame\(\(\) => \{\n\s*if \(programmaticScrollModeRef\.current === 'bottom'\) \{\n\s*isScrollingProgrammatically\.current = false;\n\s*programmaticScrollModeRef\.current = 'none';\n\s*\}\n\s*settleJoinRef\.current\('landing'\);/,
    );
    expect(count(list, 'isPausedRef.current = isPaused;')).toBe(1);
    expect(list).toMatch(/useLayoutEffect\(\(\) => \{\n\s*isPausedRef\.current = isPaused;/);
  });
});

describe('pure render, no transitions, no key mode', () => {
  it('no transition anywhere in it, and the controller is made with no arguments', () => {
    for (const rel of ['components/ChatMessageList.tsx', 'utils/hoverPause.ts', 'hooks/useHoverPause.ts']) {
      expect(code(rel), rel).not.toContain('startTransition');
    }
    expect(list).toContain('useState(() => createHoverPause())');
    expect(count(list, 'createHoverPause(')).toBe(1);
  });

  it('the drain is timed in a layout effect, once', () => {
    const chip = code('components/chat/HoverPauseChip.tsx');
    expect(count(chip, 'performance.now(')).toBe(1);
    expect(chip).toContain('drainTiming(startedAt, ms, performance.now())');
    expect(between(chip, 'useLayoutEffect(', '}, [startedAt, ms]);')).toContain('performance.now(');
    expect(chip).not.toContain('animationDelay');
  });

  it('reads no event timestamps (one clock)', () => {
    expect(code('hooks/useHoverPause.ts')).not.toContain('timeStamp');
  });

  it('has no key mode', () => {
    const types = between(raw('types/index.ts'), 'export interface ChatRenderSettings {', '\n}');
    for (const src of [code('utils/hoverPause.ts'), code('hooks/useHoverPause.ts'), types]) {
      for (const name of ['pause_key', 'keydown', 'keyup', 'hover_or_key']) expect(src).not.toContain(name);
    }
  });
});

describe('the chip on every theme', () => {
  it('draws its track in the text ink and rises into the listening pill', () => {
    const css = raw('components/chat/hoverPauseChip.css');
    expect(css).toMatch(/\.sn-hover-chip-track \{[^}]*color-mix\(in srgb, var\(--color-text-primary\) 12%, transparent\)/);
    expect(css).toMatch(/\.sn-hover-chip \{[^}]*transition: transform/);
    expect(css).toMatch(/\.sn-chat-panel:has\(\[data-listening-shape\]\) \.sn-hover-chip \{[^}]*--tw-translate-y: -44px;/);
  });
});
