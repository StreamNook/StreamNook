// The React side of hover pause (utils/hoverPause.ts): the viewer's setting,
// the list's input listeners, and the chip's view. Nothing here renders per
// mouse move: the listeners call the controller, and only the chip re-renders,
// when what it shows changes.

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAppStore } from '../stores/AppStore';
import { useBadgeSpotlightStore } from '../stores/badgeSpotlightStore';
import { useEmoteCardStore } from '../stores/emoteCardStore';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { PICKER_EVENT } from '../services/moderation';
import { armThaw } from '../components/chat/chatHold';
import {
  CHAT_HOLD_EVENT,
  HOVER_PAUSE_ROOT_ATTR,
  liveChatHolds,
  readHoverPauseConfig,
  type ChatHoldDetail,
  type HoverPauseConfig,
  type HoverPauseController,
  type HoverPauseView,
} from '../utils/hoverPause';

/** The viewer's hover pause setting, snapped to what the controller takes. */
export function useHoverPauseConfig(): HoverPauseConfig {
  const mode = useAppStore((s) => s.settings.chat_render?.pause_on);
  const ms = useAppStore((s) => s.settings.chat_render?.pause_resume_ms);
  const holdWhileHovered = useAppStore((s) => s.settings.chat_render?.pause_hold_while_hovered);
  return useMemo(
    () => readHoverPauseConfig({ pause_on: mode, pause_resume_ms: ms, pause_hold_while_hovered: holdWhileHovered }),
    [mode, ms, holdWhileHovered],
  );
}

/** What the chip shows; re-renders only when that changes. */
export function useHoverPauseView(controller: HoverPauseController): HoverPauseView {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getServerSnapshot);
}

/**
 * Feeds `controller` from the list's root while `active` (hover pause on and
 * taking input): mouse moves and leaves, wheels (as activity, in the capture
 * phase, so a line button's own wheel still counts), presses, the reason
 * picker, badge strips and the in-window card (`chatHold`), a selection inside
 * the list, the emote card and the selection menu opened over it, and the
 * window losing focus. `scrolledUpRef` is the list's scrolled-up flag: a list
 * on its way to a scroll pause takes no move.
 */
export function useHoverPauseInput(
  controller: HoverPauseController,
  root: HTMLElement | null,
  active: boolean,
  scrolledUpRef: { readonly current: boolean },
): void {
  // The list is going: any freeze ends straight to live.
  useEffect(() => () => controller.detach(), [controller]);

  useEffect(() => {
    if (!active || !root) return;
    const el = root;
    el.setAttribute(HOVER_PAUSE_ROOT_ATTR, '');
    // A lifted press waits for its click (or the backstop) before it lets go,
    // so a thaw never moves the button under it first (chat/chatHold.ts).
    let pressed = false;
    let thaw: (() => void) | null = null;
    let recheckRaf: number | null = null;
    const disarm = () => {
      thaw?.();
      thaw = null;
    };
    const cancelRecheck = () => {
      if (recheckRaf !== null) {
        cancelAnimationFrame(recheckRaf);
        recheckRaf = null;
      }
    };
    const recheckHover = () => {
      cancelRecheck();
      recheckRaf = requestAnimationFrame(() => {
        recheckRaf = null;
        if (
          !scrolledUpRef.current &&
          document.visibilityState === 'visible' &&
          document.hasFocus() &&
          el.matches(':hover')
        ) {
          controller.reenter();
        }
      });
    };
    const letGo = () => {
      pressed = false;
      controller.release('press');
    };
    const onMove = (e: PointerEvent) => {
      // A button-up lost outside the window.
      if (e.buttons === 0 && pressed && thaw === null) letGo();
      if (e.pointerType !== 'mouse' || scrolledUpRef.current) return;
      controller.move(e.screenX, e.screenY);
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !scrolledUpRef.current) controller.reenter();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') controller.leave();
    };
    const onWheel = () => controller.activity();
    const onDown = () => {
      disarm();
      pressed = true;
      controller.hold('press');
    };
    const onUp = (e: PointerEvent) => {
      if (pressed) {
        disarm();
        thaw = armThaw(window, () => {
          thaw = null;
          letGo();
        });
      }
      // A drag (a selection) that ends outside the list has left it.
      const box = el.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) {
        controller.leave();
      }
    };
    const onCancel = () => {
      disarm();
      letGo();
    };
    const onPicker = (e: Event) => {
      const row = e.target as Element;
      if ((e as CustomEvent<{ open?: boolean }>).detail?.open) controller.hold('picker', row);
      else controller.release('picker', row);
    };
    const onChatHold = (e: Event) => {
      const d = (e as CustomEvent<ChatHoldDetail>).detail;
      if (!d) return;
      if (d.on) controller.hold(d.token, d.anchor);
      else {
        controller.release(d.token, d.anchor);
        recheckHover();
      }
    };
    const onSelection = () => {
      const sel = document.getSelection();
      const within = !!sel && !sel.isCollapsed && !!sel.anchorNode && el.contains(sel.anchorNode);
      if (within) controller.hold('select');
      else controller.release('select');
    };
    const onBlur = () => {
      disarm();
      cancelRecheck();
      pressed = false;
      controller.blur();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onBlur();
    };
    // The emote card and the selection menu float free of the rows: each holds
    // the list the mouse was over when it opened, and only that list.
    let cardHeld = false;
    const stopCard = useEmoteCardStore.subscribe((s, prev) => {
      if (s.emote && !prev.emote && el.matches(':hover')) {
        cardHeld = true;
        controller.hold('card');
      } else if (!s.emote && cardHeld) {
        cardHeld = false;
        controller.release('card');
        recheckHover();
      }
    });
    let badgeCardHeld = false;
    const stopBadgeCard = useBadgeSpotlightStore.subscribe((s, prev) => {
      if (
        s.badge &&
        !prev.badge &&
        !s.fromBadges &&
        (el.matches(':hover') || liveChatHolds(el).some((h) => h.token === 'fold'))
      ) {
        badgeCardHeld = true;
        controller.hold('badgeCard');
      } else if (!s.badge && badgeCardHeld) {
        badgeCardHeld = false;
        controller.release('badgeCard');
        recheckHover();
      }
    });
    let emoteSpotlightHeld = false;
    const stopEmoteSpotlight = useAppStore.subscribe((s, prev) => {
      if (s.emoteSpotlight && !prev.emoteSpotlight && el.matches(':hover')) {
        emoteSpotlightHeld = true;
        controller.hold('emoteSpotlight');
      } else if (!s.emoteSpotlight && emoteSpotlightHeld) {
        emoteSpotlightHeld = false;
        controller.release('emoteSpotlight');
        recheckHover();
      }
    });
    let menuHeld = false;
    const stopMenu = useContextMenuStore.subscribe((s, prev) => {
      if (s.isOpen && !prev.isOpen && el.matches(':hover')) {
        menuHeld = true;
        controller.hold('menu');
      } else if (!s.isOpen && menuHeld) {
        menuHeld = false;
        controller.release('menu');
        recheckHover();
      }
    });
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('wheel', onWheel, { capture: true, passive: true });
    el.addEventListener('pointerdown', onDown, true);
    el.addEventListener(PICKER_EVENT, onPicker);
    el.addEventListener(CHAT_HOLD_EVENT, onChatHold);
    // Holds that began while input was away (a strip or the user card still open).
    for (const h of liveChatHolds(el)) controller.hold(h.token, h.anchor);
    // Capture: a badge strip stops its own button-up and cancel in the bubble phase.
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('blur', onBlur);
    document.addEventListener('selectionchange', onSelection);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('wheel', onWheel, { capture: true });
      el.removeEventListener('pointerdown', onDown, true);
      el.removeEventListener(PICKER_EVENT, onPicker);
      el.removeEventListener(CHAT_HOLD_EVENT, onChatHold);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('selectionchange', onSelection);
      document.removeEventListener('visibilitychange', onVisibility);
      stopCard();
      stopBadgeCard();
      stopEmoteSpotlight();
      stopMenu();
      cancelRecheck();
      disarm();
      el.removeAttribute(HOVER_PAUSE_ROOT_ATTR);
      // Hover pause turned off or the input went away: holds go, and a
      // freeze stays for `configure`, which joins it (never a jump to live).
      controller.inputGone();
    };
  }, [controller, root, active, scrolledUpRef]);
}
