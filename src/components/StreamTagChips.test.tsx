// @vitest-environment happy-dom
// SN-298: the glass tag line over the video. Every chip and "+N" take clicks
// under a pointer-events-none overlay (the line itself does not), a chip opens
// its tag without the click reaching the player, "+N" expands in place, and
// an equal new array keeps the line expanded.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StreamTagChips from './StreamTagChips';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// happy-dom lays nothing out: chips from index `wrapAt` on read as the second line.
const proto = HTMLElement.prototype;
const saved = {
  offsetTop: Object.getOwnPropertyDescriptor(proto, 'offsetTop'),
  clientWidth: Object.getOwnPropertyDescriptor(proto, 'clientWidth'),
};
function stubLayout(wrapAt: number) {
  Object.defineProperty(proto, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      const i = this.getAttribute('data-tag-chip');
      return i !== null && Number(i) >= wrapAt ? 24 : 0;
    },
  });
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get: () => 400 });
}
function restoreLayout() {
  for (const key of ['offsetTop', 'clientWidth'] as const) {
    const d = saved[key];
    if (d) Object.defineProperty(proto, key, d);
    else Reflect.deleteProperty(proto, key);
  }
}

let host: HTMLElement;
let root: Root;
const onOpen = vi.fn((_tag: string) => {});
const parentClick = vi.fn((_e: unknown) => {});

function Harness({ tags }: { tags: readonly string[] }) {
  return (
    <div onClick={parentClick}>
      <StreamTagChips tags={tags} look="glass" onOpen={onOpen} />
    </div>
  );
}

const draw = async (tags: readonly string[]) => {
  await act(async () => {
    root.render(<Harness tags={tags} />);
  });
};
const chips = () => Array.from(host.querySelectorAll<HTMLButtonElement>('[data-tag-chip]'));
const more = () => host.querySelector<HTMLButtonElement>('[data-tag-more]');

beforeEach(() => {
  stubLayout(2);
  onOpen.mockClear();
  parentClick.mockClear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  restoreLayout();
});

describe('StreamTagChips', () => {
  it('every chip and "+N" take clicks; the line itself does not', async () => {
    // Fails without pointer-events-auto: under VideoPlayer's pointer-events-none overlay the chips draw but take no click.
    await draw(['English', 'Chill', 'Speedrun', 'DropsEnabled']);
    expect(chips()).toHaveLength(2);
    expect(more()?.textContent).toBe('+2');
    for (const b of [...chips(), more()!]) expect(b.className.split(' ')).toContain('pointer-events-auto');
    expect(host.querySelector('[data-tag-line]')!.className.split(' ')).not.toContain('pointer-events-auto');
  });

  it('a chip opens its tag, keeps the click from the player and lets go of focus', async () => {
    // Fails without stopPropagation: the click also toggles the player under the overlay.
    await draw(['English', 'Chill']);
    const chip = chips()[0];
    expect(chip.getAttribute('aria-label')).toBe('Show streams tagged English');
    chip.focus();
    await act(async () => {
      chip.click();
    });
    expect(onOpen).toHaveBeenCalledWith('English');
    expect(parentClick).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(chip);
  });

  it('"+N" expands in place, and an equal new array keeps it expanded', async () => {
    // Fails with identity-keyed resets: each minute's viewer update collapsed an expanded line.
    await draw(['English', 'Chill', 'Speedrun', 'DropsEnabled']);
    await act(async () => {
      more()!.click();
    });
    expect(parentClick).not.toHaveBeenCalled();
    expect(chips()).toHaveLength(4);
    expect(more()).toBeNull();
    await draw(['English', 'Chill', 'Speedrun', 'DropsEnabled']);
    expect(chips()).toHaveLength(4);
    await draw(['English', 'Chill', 'Speedrun', 'Art']);
    expect(chips()).toHaveLength(2);
    expect(more()?.textContent).toBe('+2');
  });

  it('draws nothing without tags', async () => {
    await draw([]);
    expect(host.querySelector('[data-tag-line]')).toBeNull();
  });
});
