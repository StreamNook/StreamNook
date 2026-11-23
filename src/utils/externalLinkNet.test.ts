// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { externalLinkTarget } from './externalLinkNet';

function clickOn(html: string, opts: MouseEventInit & { type?: string; prevent?: boolean } = {}) {
  document.body.innerHTML = html;
  const target = document.querySelector('[data-hit]') as Element;
  const e = new MouseEvent(opts.type ?? 'click', { bubbles: true, cancelable: true, button: opts.button ?? 0 });
  Object.defineProperty(e, 'target', { value: target });
  if (opts.prevent) e.preventDefault();
  return externalLinkTarget(e);
}

describe('externalLinkTarget', () => {
  it('takes a plain blank-target web link, also from a child of the anchor', () => {
    expect(clickOn('<a data-hit href="https://docs.streamnook.app/ad-free-server" target="_blank">x</a>')).toBe(
      'https://docs.streamnook.app/ad-free-server',
    );
    expect(clickOn('<a href="https://example.com/" target="_blank"><span data-hit>x</span></a>')).toBe(
      'https://example.com/',
    );
  });

  it('takes a middle click through auxclick', () => {
    expect(
      clickOn('<a data-hit href="https://example.com/" target="_blank">x</a>', { type: 'auxclick', button: 1 }),
    ).toBe('https://example.com/');
  });

  it('leaves a link a handler already took', () => {
    expect(clickOn('<a data-hit href="https://example.com/" target="_blank">x</a>', { prevent: true })).toBeNull();
  });

  it('leaves in-app links, other schemes and right clicks alone', () => {
    expect(clickOn('<a data-hit href="https://example.com/">x</a>')).toBeNull();
    expect(clickOn('<a data-hit href="streamnook://open/drops" target="_blank">x</a>')).toBeNull();
    expect(clickOn('<a data-hit href="https://example.com/" target="_blank">x</a>', { button: 2 })).toBeNull();
    expect(clickOn('<button data-hit>x</button>')).toBeNull();
  });
});
