// @vitest-environment happy-dom
// A closed share offer stays closed through a channel switch, a restart and another window.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
  vi.resetModules();
});

async function mount() {
  const offers = await import('./closedOffers');
  const host = document.createElement('div');
  const root = createRoot(host);
  const show = (id: string | null) =>
    act(() => {
      const Probe = () => <>{offers.useOfferClosed(id) ? 'closed' : 'open'}</>;
      root.render(<Probe />);
    });
  return { offers, host, show };
}

it('closes one offer and not the next one for the same channel', async () => {
  const { offers, host, show } = await mount();
  await show('resub:a');
  expect(host.textContent).toBe('open');
  act(() => offers.closeOffer('resub:a'));
  expect(host.textContent).toBe('closed');
  await show('resub:b');
  expect(host.textContent).toBe('open');
  await show(null);
  expect(host.textContent).toBe('open');
});

it('is still closed after the app starts again', async () => {
  const first = await mount();
  first.offers.closeOffer(first.offers.streakOffer({ milestone_id: 'm1' }));
  vi.resetModules();
  const second = await mount();
  await second.show('streak:m1');
  expect(second.host.textContent).toBe('closed');
});

it('keeps what another window closed, and hears about it', async () => {
  const { offers, host, show } = await mount();
  await show('resub:theirs');
  localStorage.setItem('sn-closed-chat-offers', '["resub:theirs"]');
  offers.closeOffer('resub:mine');
  expect(JSON.parse(localStorage.getItem('sn-closed-chat-offers')!)).toEqual(['resub:theirs', 'resub:mine']);
  localStorage.setItem('sn-closed-chat-offers', '[]');
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'sn-closed-chat-offers' }));
  });
  expect(host.textContent).toBe('open');
});

it('forgets the oldest past 200', async () => {
  const { offers } = await mount();
  for (let n = 0; n < 205; n++) offers.closeOffer(`resub:${n}`);
  const kept = JSON.parse(localStorage.getItem('sn-closed-chat-offers')!) as string[];
  expect(kept).toHaveLength(200);
  expect(kept[0]).toBe('resub:5');
});
