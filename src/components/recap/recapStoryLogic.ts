// Pure rules of the Recap story: which key does what, which press pages, which
// press is window chrome, where focus goes on close, and the shell's own words.
// The phone story (B3) reuses the paging, swipe and copy rules.
import type { CSSProperties } from 'react';
import type { RecapAnswerState, RecapCard, RecapCardKind, RecapEmote, RecapPage, RecapStory, ShareResult } from '../../types/recap';
import { t as translate, type TranslateFn } from '../../i18n';

export const TWITCH_PURPLE = '#9146FF';

/** The story is a dark stage on every theme (RecapField paints it): each
 *  shell puts these text colors on its column. */
export const RECAP_STAGE_TEXT = {
  '--color-text-primary': '#f7f5ff',
  '--color-text-secondary': 'rgba(240, 236, 255, 0.7)',
} as CSSProperties;

export function cardOf<K extends RecapCardKind>(story: RecapStory, kind: K): Extract<RecapCard, { kind: K }> | undefined {
  return story.cards.find((c): c is Extract<RecapCard, { kind: K }> => c.kind === kind);
}

/** The story's pages before the share card: Twitch's cards, then StreamNook's
 *  when the story carries its part (the newest year's only). Its counts page
 *  comes only when there is something on it past the hours. */
export function storyPages(story: RecapStory): RecapPage[] {
  const pages: RecapPage[] = [...story.cards];
  if (story.hours_math) {
    const intro = pages.findIndex((p) => p.kind === 'intro');
    pages.splice(intro + 1, 0, { kind: 'hours_math' });
  }
  // What came out this year and is yours, at the end of Twitch's year: before
  // the thank-you and the years, which close it.
  if (story.collection) {
    const closing = pages.findIndex((p) => p.kind === 'thank_you' || p.kind === 'years');
    pages.splice(closing < 0 ? pages.length : closing, 0, { kind: 'collection' });
  }
  const sn = story.streamnook;
  if (!sn) return pages;
  const more = sn.stats.length > 0 || sn.favorite !== null || sn.emotes.length > 0;
  pages.push({ kind: 'streamnook_hours' });
  if (more) pages.push({ kind: 'streamnook_stats' });
  if (story.memes && story.memes.wall.length > 0) pages.push({ kind: 'streamnook_memes' });
  return pages;
}

export function decorEmote(story: RecapStory, name: string): RecapEmote | null {
  return story.decor?.find((e) => e.text === name) ?? null;
}

/** The share pictures the share card offers, in its order: Twitch's Recap
 *  (Twitch's own image when it has one, else ours), and with StreamNook's part
 *  also StreamNook's picture and the two together. */
export type SharePick = 'twitch' | 'streamnook' | 'both';
export function sharePicks(story: RecapStory): SharePick[] {
  return story.streamnook ? ['twitch', 'streamnook', 'both'] : ['twitch'];
}

/** Presses and keys on these act on the control and never page the story. */
export const RECAP_CONTROLS = 'button, a, video, [data-recap-control]';

type Closest = { closest?: (selector: string) => unknown };

export function insideRecapControl(target: EventTarget | null): boolean {
  const el = target as Closest | null;
  return !!el && typeof el.closest === 'function' && el.closest(RECAP_CONTROLS) !== null;
}

function isVideo(target: EventTarget | null): boolean {
  return (target as { tagName?: unknown } | null)?.tagName === 'VIDEO';
}

export type RecapStep = 'next' | 'back' | 'close';

/**
 * The key table. Esc always closes. Space and Enter page unless they
 * landed on a control, which then acts once on its own. Left and Right page
 * everywhere except on the video, which seeks with them. Every other key is
 * left alone. The caller skips modifier chords before asking.
 */
export function recapKeyStep(key: string, target: EventTarget | null): RecapStep | null {
  switch (key) {
    case 'Escape':
      return 'close';
    case ' ':
    case 'Spacebar':
    case 'Enter':
      return insideRecapControl(target) ? null : 'next';
    case 'ArrowRight':
      return isVideo(target) ? null : 'next';
    case 'ArrowLeft':
      return isVideo(target) ? null : 'back';
    default:
      return null;
  }
}

/** A click on card space: the left third goes back, the rest goes on. */
export function recapZoneStep(x: number, left: number, width: number): 'next' | 'back' {
  return width > 0 && x - left < width / 3 ? 'back' : 'next';
}

export const RECAP_SWIPE_PX = 48;

/** A drag across card space pages when it is mostly sideways and at least
 *  RECAP_SWIPE_PX long. A drag that started on a control is that control's. */
export function recapSwipeStep(dx: number, dy: number, fromControl: boolean): 'next' | 'back' | null {
  if (fromControl) return null;
  if (Math.abs(dx) < RECAP_SWIPE_PX || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'next' : 'back';
}

/**
 * Window chrome a press may land on without closing the story: ClipModal
 * (it opens over the story), the title bar's bare drag surface itself (never
 * its button clusters), the window buttons and the Linux resize edges. Named
 * pieces only, so every new surface is outside by default.
 */
export function storyChromeInside(target: Element): boolean {
  return (
    target.closest('[data-clip-modal]') !== null ||
    target.matches('[data-titlebar]') ||
    target.closest('.titlebar-window-controls') !== null ||
    target.closest('[data-window-edge]') !== null
  );
}

/**
 * Where focus goes when the story closes, or null to leave it.
 * Only when focus is still the story's (inside it, on body, or nowhere): a
 * press on the search box or the palette keeps its focus. Then the opener if it
 * is still in the page, else Home's scroll container.
 */
export function focusAfterClose(
  active: Element | null,
  root: Element | null,
  body: Element | null,
  opener: HTMLElement | null,
  fallback: HTMLElement | null,
): HTMLElement | null {
  const ours = active === null || active === body || (root !== null && root.contains(active));
  if (!ours) return null;
  if (opener !== null && opener !== body && opener.isConnected) return opener;
  return fallback;
}

/** Focus an element that may not take focus (a scroll container) without a
 *  focus ring or a scroll jump. The borrowed tabindex goes when focus leaves. */
export function focusQuietly(el: HTMLElement): void {
  if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) {
    const outline = el.style.outline;
    el.setAttribute('tabindex', '-1');
    el.style.outline = 'none';
    el.addEventListener(
      'blur',
      () => {
        el.removeAttribute('tabindex');
        el.style.outline = outline;
      },
      { once: true },
    );
  }
  el.focus({ preventScroll: true });
}

const SHARE_RESULT_KEYS: Record<ShareResult, string> = {
  copied: 'common-copied',
  saved: 'recap-story-logic-saved',
  shared: 'recap-story-logic-shared',
  link_copied: 'recap-story-logic-link-copied',
};

/** What a share button says for 1.5 s after it worked. */
export function shareResultText(result: ShareResult, t: TranslateFn = translate): string {
  return t(SHARE_RESULT_KEYS[result]);
}

/** A command's `Err` is already a short sentence from Rust; anything else
 *  (a JS fault, an empty answer) gets a plain one. */
export function sentenceFrom(err: unknown, t: TranslateFn = translate): string {
  return typeof err === 'string' && err.trim() !== '' ? err : t('recap-story-logic-failed');
}

export type RecapStateAction = 'sign_in' | 'retry' | null;

export interface RecapStateCopy {
  title: string;
  body: string;
  action: RecapStateAction;
}

export function recapStateCopy(state: Exclude<RecapAnswerState, 'ready'>, year: number, t: TranslateFn = translate): RecapStateCopy {
  switch (state) {
    case 'not_ready':
      return {
        title: t('recap-state-not-ready-title', { year: String(year) }),
        body: t('recap-state-not-ready-body'),
        action: null,
      };
    case 'signed_out':
      return {
        title: t('recap-state-signed-out-title'),
        body: t('recap-state-signed-out-body'),
        action: 'sign_in',
      };
    case 'account_mismatch':
      return {
        title: t('recap-state-mismatch-title'),
        body: t('recap-state-mismatch-body'),
        action: 'sign_in',
      };
    case 'failed':
      return {
        title: t('recap-state-failed-title'),
        body: t('recap-state-failed-body'),
        action: 'retry',
      };
  }
}

export function recapStateButton(action: Exclude<RecapStateAction, null>, t: TranslateFn = translate): string {
  return action === 'retry' ? t('common-try-again') : t('recap-state-sign-in-again');
}
