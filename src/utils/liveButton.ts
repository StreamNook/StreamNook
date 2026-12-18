// The LIVE control both players inject into Plyr's bar: red at the live edge,
// grey when behind (buffering, paused, rewound, or a swap in flight), and the
// one click that gets back there. Its look lives in globals.css
// (`.plyr__control.sn-live-btn`); this is its markup and its painter.

import type { TranslateFn } from '../i18n';

export type LiveButtonState = 'live' | 'behind' | 'catching-up';

export const LIVE_BUTTON_TIP_KEYS: Record<LiveButtonState, string> = {
  live: 'live-button-live',
  behind: 'live-button-behind',
  'catching-up': 'live-button-catching-up',
};

/** Static markup for `injectPlyrControl`; the state is painted afterwards. */
export const LIVE_BUTTON_HTML =
  '<span class="sn-live-btn__dot" aria-hidden="true"></span>' +
  '<span class="sn-live-btn__label">LIVE</span>' +
  '<span class="plyr__tooltip" role="tooltip"></span>';

/** The state a freshly inserted LIVE control starts in: behind when the viewer
 *  is rewound or the video is paused (a paused player is never at the edge),
 *  otherwise whatever the page last knew. */
export function initialLiveButtonState(o: {
  rewound: boolean;
  paused: boolean;
  last: LiveButtonState;
}): LiveButtonState {
  return o.rewound || o.paused ? 'behind' : o.last;
}

/** Paints the injected LIVE control. Idempotent: returns at once when the
 *  state and label it shows already match, so callers can be generous with it. */
export function paintLiveButton(btn: HTMLButtonElement, state: LiveButtonState, t: TranslateFn): void {
  const label = t(LIVE_BUTTON_TIP_KEYS[state]);
  if (btn.dataset.state === state && btn.getAttribute('aria-label') === label) return;
  btn.dataset.state = state;
  btn.setAttribute('aria-label', label);
  const tip = btn.querySelector('.plyr__tooltip');
  if (tip) tip.textContent = label;
}
