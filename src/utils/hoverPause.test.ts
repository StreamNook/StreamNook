// Run with: npm test
//
// Hover pause's controller (SN-299): a moved mouse freezes the list, stillness
// or leaving thaws it after the delay, holds keep it frozen, and nothing here
// reaches the owner's pause. A fake clock and timer drive every case.
import { describe, expect, it, vi } from 'vitest';
import {
  COUNTDOWN_SHOW_AFTER_MS,
  createHoverPause,
  drainMode,
  drainTiming,
  HOVER_BAND_PX,
  hoverBandPx,
  hoverPauseText,
  IDLE_VIEW,
  joinView,
  newerThan,
  readHoverPauseConfig,
  TICK_MS,
  type HoverPauseConfig,
  type ThawCause,
} from './hoverPause';

const HOVER: HoverPauseConfig = { mode: 'hover', resumeMs: 750, holdWhileHovered: false };

/** A controller on a fake clock and timer, connected to recording view calls. */
function rig(opts: { freeze?: () => boolean; cfg?: HoverPauseConfig } = {}) {
  let t = 0;
  let timer: (() => void) | null = null;
  const timers = { started: 0, stopped: 0 };
  const thaws: ThawCause[] = [];
  const freeze = vi.fn(opts.freeze ?? (() => true));
  const c = createHoverPause({
    now: () => t,
    every: (ms, fn) => {
      expect(ms).toBe(TICK_MS);
      timers.started += 1;
      timer = fn;
      return () => {
        timers.stopped += 1;
        timer = null;
      };
    },
  });
  c.connect({ freeze, unfreeze: (cause) => thaws.push(cause) });
  c.configure(opts.cfg ?? HOVER);
  let point = 0;
  return {
    c,
    freeze,
    thaws,
    timers,
    at(ms: number) {
      t = ms;
    },
    /** A move to a new point at `ms`. */
    move(ms: number) {
      t = ms;
      point += 1;
      c.move(point, point);
    },
    /** The timer firing at `ms` (only while it runs). */
    tick(ms: number) {
      t = ms;
      timer?.();
    },
    running: () => timer !== null,
  };
}

describe('freezing and thawing', () => {
  // Fails without the change: there is no controller.
  it('freezes on a move and thaws once the mouse has kept still for the delay', () => {
    const r = rig();
    r.move(0);
    expect(r.freeze).toHaveBeenCalledTimes(1);
    expect(r.c.isFrozen()).toBe(true);
    r.tick(740);
    expect(r.thaws).toEqual([]);
    r.tick(760);
    expect(r.thaws).toEqual(['timer']);
    expect(r.c.isFrozen()).toBe(false);
  });

  // Fails if a leave thaws at once (FFZ's own 64 ms) or never.
  it('counts the same delay from the moment the mouse left', () => {
    const r = rig();
    r.move(0);
    r.at(300);
    r.c.leave();
    r.tick(1040);
    expect(r.thaws).toEqual([]);
    r.tick(1060);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if WebKit's moves under a still pointer count: chat would stay frozen.
  it('takes a move to the same screen point for no move at all', () => {
    const r = rig();
    r.at(0);
    r.c.move(10, 10);
    r.at(600);
    r.c.move(10, 10);
    r.tick(760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if a refusal (an empty list) leaves the controller thinking it froze.
  it('asks again on the next move after a refused freeze', () => {
    let allow = false;
    const r = rig({ freeze: () => allow });
    r.move(0);
    expect(r.c.isFrozen()).toBe(false);
    expect(r.running()).toBe(false);
    allow = true;
    r.move(10);
    expect(r.c.isFrozen()).toBe(true);
    expect(r.freeze).toHaveBeenCalledTimes(2);
  });

  // Fails without `connect`: the list would have to hand over refs at creation.
  it('freezes nothing before the list connects, or after it lets go', () => {
    const freeze = vi.fn(() => false);
    const c = createHoverPause({ now: () => 0, every: () => () => {} });
    c.configure(HOVER);
    c.move(1, 1);
    expect(c.isFrozen()).toBe(false);
    const disconnect = c.connect({ freeze, unfreeze: () => {} });
    c.move(2, 2);
    expect(freeze).toHaveBeenCalledTimes(1);
    disconnect();
    c.leave();
    c.move(3, 3);
    expect(freeze).toHaveBeenCalledTimes(1);
  });

  // Fails if hover pause runs for everyone.
  it('ignores every move while it is off', () => {
    const r = rig({ cfg: { mode: 'scroll', resumeMs: 750, holdWhileHovered: false } });
    r.move(0);
    r.move(10);
    expect(r.freeze).not.toHaveBeenCalled();
    expect(r.timers.started).toBe(0);
  });

  // Fails if each list keeps an interval running forever.
  it('runs its timer only while frozen', () => {
    const r = rig();
    r.move(0);
    expect(r.timers).toEqual({ started: 1, stopped: 0 });
    r.move(100);
    expect(r.timers.started).toBe(1);
    r.tick(900);
    expect(r.timers).toEqual({ started: 1, stopped: 1 });
    r.move(1000);
    r.c.scrollTook();
    expect(r.timers).toEqual({ started: 2, stopped: 2 });
  });

  // Fails if bursts of movement can storm the list with renders.
  it('alternates one freeze and one thaw per burst, the thaws at least the delay apart', () => {
    let now = 0;
    const events: Array<[string, number]> = [];
    const r = rig({
      freeze: () => {
        events.push(['freeze', now]);
        return true;
      },
      cfg: { mode: 'hover', resumeMs: 250, holdWhileHovered: false },
    });
    for (now = 0; now <= 10_000; now += 10) {
      if (now % 400 < 100) r.move(now);
      if (now % TICK_MS === 0) {
        const before = r.thaws.length;
        r.tick(now);
        if (r.thaws.length > before) events.push(['thaw', now]);
      }
    }
    expect(events.length).toBeGreaterThan(20);
    events.forEach(([kind], i) => expect(kind).toBe(i % 2 === 0 ? 'freeze' : 'thaw'));
    const thawsAt = events.filter(([kind]) => kind === 'thaw').map(([, at]) => at);
    for (let i = 1; i < thawsAt.length; i += 1) expect(thawsAt[i] - thawsAt[i - 1]).toBeGreaterThanOrEqual(250);
  });
});

describe('what the chip sees', () => {
  // Fails if every move emits: the chip would re-render per move.
  it('emits once for a hundred moves while frozen', () => {
    const r = rig();
    const seen = vi.fn();
    r.c.subscribe(seen);
    r.move(0);
    const first = r.c.getSnapshot();
    for (let i = 1; i < 100; i += 1) r.move(i);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(r.c.getSnapshot()).toBe(first);
    expect(first).toEqual({ reason: 'hover', countdown: null });
  });

  // Fails if the drain shows while the mouse moves (it flickers) or waits after a leave.
  it('shows the countdown after the mouse rests, and at once when it leaves', () => {
    const r = rig();
    r.move(0);
    r.tick(100);
    expect(r.c.getSnapshot().countdown).toBeNull();
    r.tick(160);
    expect(r.c.getSnapshot().countdown).toEqual({ startedAt: 0, ms: 750 });
    r.move(200);
    expect(r.c.getSnapshot().countdown).toBeNull();
    r.at(210);
    r.c.leave();
    expect(r.c.getSnapshot().countdown).toEqual({ startedAt: 210, ms: 750 });
    expect(COUNTDOWN_SHOW_AFTER_MS).toBe(150);
  });

  // Fails if a server render or an idle list draws a chip.
  it('is idle while not frozen, and on the server', () => {
    const r = rig();
    expect(r.c.getSnapshot()).toBe(IDLE_VIEW);
    expect(r.c.getServerSnapshot()).toBe(IDLE_VIEW);
    r.move(0);
    expect(r.c.getServerSnapshot()).toBe(IDLE_VIEW);
  });
});

describe('the owner pause and the resumes the viewer asked for', () => {
  // Fails if hover keeps its snapshot over a reply jump, or freezes over the owner's pill.
  it('ends a freeze when the owner pauses, and freezes nothing while it is paused', () => {
    const r = rig();
    r.move(0);
    r.c.ownerPaused(true);
    expect(r.thaws).toEqual(['owner']);
    expect(r.c.getSnapshot()).toBe(IDLE_VIEW);
    r.move(100);
    r.move(200);
    expect(r.freeze).toHaveBeenCalledTimes(1);
  });

  // Fails if the next small move after a Resume stops its glide.
  it('waits after an owner pause ends until the mouse leaves or rests for the delay', () => {
    const r = rig();
    r.at(0);
    r.c.ownerPaused(true);
    r.at(1000);
    r.c.ownerPaused(false);
    r.move(1010);
    expect(r.freeze).not.toHaveBeenCalled();
    r.at(1020);
    r.c.leave();
    r.move(1030);
    expect(r.freeze).toHaveBeenCalledTimes(1);

    const s = rig();
    s.at(0);
    s.c.ownerPaused(true);
    s.at(1000);
    s.c.ownerPaused(false);
    s.move(1760);
    expect(s.freeze).toHaveBeenCalledTimes(1);
  });

  // Fails if the rest counts from a move made before the resume (quietFrom left at 100).
  it('counts that rest from the resume, not from a move before it', () => {
    for (const resume of ['owner', 'click'] as const) {
      const r = rig();
      r.move(100);
      if (resume === 'owner') {
        r.at(150);
        r.c.ownerPaused(true);
        r.at(2000);
        r.c.ownerPaused(false);
      } else {
        r.at(2000);
        r.c.resumeClick();
      }
      const before = r.freeze.mock.calls.length;
      r.move(2100);
      expect(r.freeze.mock.calls.length, resume).toBe(before);
      r.move(2900);
      expect(r.freeze.mock.calls.length, resume).toBe(before + 1);
    }
  });

  // Fails if the wheel-up's pause takes over a frozen snapshot, or two thaws run.
  it('thaws once for a scroll gesture, and not at all when nothing is frozen', () => {
    const r = rig();
    r.c.scrollTook();
    expect(r.thaws).toEqual([]);
    r.move(0);
    r.c.scrollTook();
    r.c.scrollTook();
    expect(r.thaws).toEqual(['scroll']);
  });

  // Fails if the chip does nothing while "Taking action" shows.
  it('resumes from the chip past every hold, then waits for a leave', () => {
    const r = rig();
    const a = { isConnected: true };
    r.move(0);
    r.c.hold('picker', a);
    expect(r.c.getSnapshot().reason).toBe('action');
    r.at(100);
    r.c.resumeClick();
    expect(r.thaws).toEqual(['click']);
    r.move(200);
    expect(r.freeze).toHaveBeenCalledTimes(1);
    r.at(300);
    r.c.leave();
    r.move(400);
    expect(r.freeze).toHaveBeenCalledTimes(2);
  });
});

describe('holds', () => {
  // Fails if the picker's row slides away under it.
  it('keeps chat frozen while a picker is open, and counts the delay from its close', () => {
    const r = rig();
    const a = { isConnected: true };
    r.move(0);
    r.c.hold('picker', a);
    for (let ms = 50; ms <= 5000; ms += 50) r.tick(ms);
    expect(r.thaws).toEqual([]);
    expect(r.c.getSnapshot()).toEqual({ reason: 'action', countdown: null });
    r.at(5000);
    r.c.release('picker', a);
    r.tick(5740);
    expect(r.thaws).toEqual([]);
    r.tick(5760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if 20 selectionchange events need 20 collapses.
  it('takes a repeated on-or-off hold as one', () => {
    for (const token of ['select', 'card', 'press'] as const) {
      const r = rig();
      r.move(0);
      for (let i = 0; i < 20; i += 1) r.c.hold(token);
      r.at(1000);
      r.c.release(token);
      r.tick(1760);
      expect(r.thaws, token).toEqual(['timer']);
    }
  });

  // Fails if closing one of two strips thaws under the other, or a trimmed strip never lets go.
  it('counts one picker or strip hold per anchor, and drops one whose row is gone', () => {
    const r = rig();
    const a = { isConnected: true };
    const b = { isConnected: true };
    r.move(0);
    r.c.hold('fold', a);
    r.c.hold('fold', b);
    r.at(100);
    r.c.release('fold', a);
    r.tick(2000);
    expect(r.thaws).toEqual([]);
    b.isConnected = false;
    r.tick(2050);
    expect(r.c.getSnapshot().reason).toBe('hover');
    r.tick(2790);
    expect(r.thaws).toEqual([]);
    r.tick(2810);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if an unmatched release drops another strip's hold.
  it('lets go only of the hold whose anchor it is told', () => {
    const r = rig();
    const a = { isConnected: true };
    const b = { isConnected: true };
    r.move(0);
    r.c.hold('fold', a);
    r.c.release('fold', b);
    r.c.release('fold');
    r.tick(2000);
    expect(r.thaws).toEqual([]);
    r.at(2000);
    r.c.release('fold', a);
    r.tick(2760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if a picker trimmed before the freeze blocks the first thaw and shows "Taking action".
  it('drops a picker whose row left the page before the freeze', () => {
    const r = rig();
    const a = { isConnected: true };
    r.c.hold('picker', a);
    a.isConnected = false;
    r.move(0);
    expect(r.c.isFrozen()).toBe(true);
    expect(r.c.getSnapshot().reason).toBe('hover');
    r.tick(760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if clicks flash "Taking action", or chat thaws under a click.
  it('blocks the thaw for a press without saying "Taking action"', () => {
    const r = rig();
    r.move(0);
    r.c.hold('press');
    r.tick(200);
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: null });
    for (let ms = 250; ms <= 5000; ms += 50) r.tick(ms);
    expect(r.thaws).toEqual([]);
    r.at(5000);
    r.c.release('press');
    r.tick(5760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if a selection made or kept after leaving holds chat with nobody there.
  it('counts a selection only while the mouse is over the list', () => {
    const r = rig();
    r.move(0);
    r.at(100);
    r.c.leave();
    r.at(200);
    r.c.hold('select');
    r.tick(860);
    expect(r.thaws).toEqual(['timer']);
    r.move(1000);
    r.tick(3000);
    expect(r.thaws).toEqual(['timer']);
    expect(r.c.getSnapshot().reason).toBe('action');
    r.at(3000);
    r.c.release('select');
    r.tick(3760);
    expect(r.thaws).toEqual(['timer', 'timer']);
  });

  // Fails if the user card and the selection menu share one hold: closing the
  // menu let the list thaw under the still-open card.
  it('keeps the user card hold when the selection menu closes, and the other way round', () => {
    const r = rig();
    const card = { isConnected: true };
    r.move(0);
    r.c.hold('userCard', card);
    r.c.hold('menu');
    r.at(100);
    r.c.release('menu');
    r.c.leave();
    for (let ms = 150; ms <= 3000; ms += 50) r.tick(ms);
    expect(r.thaws).toEqual([]);
    r.c.hold('menu');
    r.at(3000);
    r.c.release('userCard', card);
    for (let ms = 3050; ms <= 6000; ms += 50) r.tick(ms);
    expect(r.thaws).toEqual([]);
    r.at(6000);
    r.c.release('menu');
    r.tick(6760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails without the 'menu' hold: rows slide from under an open menu.
  it('holds through a menu opened over the list, wherever the mouse goes', () => {
    const r = rig();
    r.move(0);
    r.c.hold('menu');
    r.at(100);
    r.c.leave();
    expect(r.c.getSnapshot().reason).toBe('action');
    for (let ms = 150; ms <= 5000; ms += 50) r.tick(ms);
    expect(r.thaws).toEqual([]);
    r.at(5000);
    r.c.release('menu');
    r.tick(5760);
    expect(r.thaws).toEqual(['timer']);
  });

  // Fails if a press across Alt+Tab freezes chat, or a selection after the blur still holds it.
  it('lets go of a press when the window loses focus, and takes it as a leave', () => {
    const r = rig();
    r.move(0);
    r.c.hold('press');
    r.at(100);
    r.c.blur();
    expect(r.c.getSnapshot().countdown).toEqual({ startedAt: 100, ms: 750 });
    r.at(200);
    r.c.hold('select');
    r.tick(860);
    expect(r.thaws).toEqual(['timer']);
  });
});

describe('settings and lifetime', () => {
  // Fails if turning it off leaves chat frozen, or a new delay waits on the old one.
  it('thaws when hover pause is turned off, and re-bases a running countdown on a new delay', () => {
    const r = rig();
    r.move(0);
    r.c.configure({ mode: 'scroll', resumeMs: 750, holdWhileHovered: false });
    expect(r.thaws).toEqual(['config']);

    const s = rig();
    s.move(0);
    s.at(10);
    s.c.leave();
    s.c.configure({ mode: 'hover', resumeMs: 2500, holdWhileHovered: false });
    expect(s.c.getSnapshot().countdown).toEqual({ startedAt: 10, ms: 2500 });
    s.tick(770);
    expect(s.thaws).toEqual([]);
    s.tick(2520);
    expect(s.thaws).toEqual(['timer']);
  });

  // Fails if turning hover off goes through detach (straight to live) instead of the config join.
  it('keeps the freeze for the config change when the input goes away', () => {
    const r = rig();
    r.move(0);
    r.c.hold('select');
    r.c.hold('card');
    r.c.inputGone();
    expect(r.thaws).toEqual([]);
    expect(r.c.isFrozen()).toBe(true);
    expect(r.c.getSnapshot().reason).toBe('hover');
    r.c.configure({ mode: 'scroll', resumeMs: 750, holdWhileHovered: false });
    expect(r.thaws).toEqual(['config']);
  });

  // Fails if unmount leaves a snapshot, or a re-attach freezes on a fake move.
  it('detaches once, drops every hold, and keeps the last point', () => {
    const r = rig();
    r.at(0);
    r.c.move(5, 5);
    r.c.hold('card');
    r.c.hold('fold', { isConnected: true });
    r.c.detach();
    expect(r.thaws).toEqual(['detach']);
    expect(r.timers.stopped).toBe(1);
    r.c.detach();
    expect(r.thaws).toEqual(['detach']);
    r.at(100);
    r.c.move(5, 5);
    expect(r.freeze).toHaveBeenCalledTimes(1);
    r.c.move(6, 6);
    expect(r.freeze).toHaveBeenCalledTimes(2);
    expect(r.c.getSnapshot().reason).toBe('hover');
  });
});

describe('the settings it reads', () => {
  // Fails if a round-1 or hand-edited value drives the controller.
  it('snaps a stored mode and delay to what it takes', () => {
    for (const mode of ['key', 'hover_or_key', 'bogus', undefined]) {
      expect(readHoverPauseConfig({ pause_on: mode as never }).mode, String(mode)).toBe('scroll');
    }
    expect(readHoverPauseConfig({ pause_on: 'hover' }).mode).toBe('hover');
    expect(readHoverPauseConfig({ pause_on: 'hover', pause_key: 'alt' } as never)).toEqual({
      mode: 'hover',
      resumeMs: 750,
      holdWhileHovered: false,
    });
    const ms = (v: unknown) => readHoverPauseConfig({ pause_resume_ms: v as never }).resumeMs;
    expect([0, 600, 625, 99999, '750', 'abc'].map(ms)).toEqual([250, 500, 500, 5000, 750, 750]);
    expect(readHoverPauseConfig(undefined)).toEqual({ mode: 'scroll', resumeMs: 750, holdWhileHovered: false });
    expect(readHoverPauseConfig({ pause_hold_while_hovered: true }).holdWhileHovered).toBe(true);
    for (const v of [false, undefined, 'true', 1, null]) {
      expect(readHoverPauseConfig({ pause_hold_while_hovered: v as never }).holdWhileHovered, String(v)).toBe(false);
    }
  });

  // Fails if everyone gets a band, or hover mode gets none.
  it('reserves the band only where hover pause is offered and on', () => {
    expect(HOVER_BAND_PX).toBe(26);
    expect(hoverBandPx({ mode: 'hover', resumeMs: 750, holdWhileHovered: false }, true)).toBe(26);
    expect(hoverBandPx({ mode: 'scroll', resumeMs: 750, holdWhileHovered: false }, true)).toBe(0);
    expect(hoverBandPx({ mode: 'hover', resumeMs: 750, holdWhileHovered: false }, false)).toBe(0);
  });

  // Fails if the drain restarts full, moves under Reduced, or the chip names the wrong reason.
  it('times the drain from where it started, follows the motion setting, and names the reason', () => {
    expect(drainTiming(1000, 750, 1150)).toEqual({ duration: 750, delay: -150 });
    expect(drainMode('full')).toBe('drain');
    expect(drainMode(undefined)).toBe('drain');
    expect(drainMode('reduced')).toBe('fade');
    expect(drainMode('off')).toBe('none');
    expect(hoverPauseText('hover')).toBe('Paused on hover');
    expect(hoverPauseText('action')).toBe('Taking action');
  });
});

type Row = { id: string | null; v: number };
const row = (id: string | null, v = 0): Row => ({ id, v });
const idOf = (m: Row) => m.id;
const ids = (rows: readonly Row[]) => rows.map((m) => m.id);

describe('joining a held view to live', () => {
  // Fails with the round-3 rule: [1,2,opt,real,4] (the echo duplicated) and base's stale objects.
  it('keeps the held rows up to the newest one live still has, then live, with live objects', () => {
    expect(ids(joinView([row('1'), row('2'), row('opt')], [row('1'), row('2'), row('real'), row('4')], idOf))).toEqual([
      '1',
      '2',
      'real',
      '4',
    ]);
    const base = [row('1'), row('2'), row('3')];
    const live = [row('2'), row('3'), row('4'), row('5')];
    const joined = joinView(base, live, idOf);
    expect(ids(joined)).toEqual(['1', '2', '3', '4', '5']);
    expect(joined[0]).toBe(base[0]);
    expect(joined[1]).toBe(live[0]);
    expect(joined[2]).toBe(live[1]);
    expect(ids(joinView([row('1'), row('2'), row(null)], [row('2'), row(null), row('5')], idOf))).toEqual([
      '1',
      '2',
      null,
      '5',
    ]);
    const edited = row('3', 1);
    const withEdit = joinView(base, [row('2'), edited], idOf);
    expect(ids(withEdit)).toEqual(['1', '2', '3']);
    expect(withEdit[2]).toBe(edited);
    expect(ids(joinView(base, [row('6'), row('7')], idOf))).toEqual(['1', '2', '3', '6', '7']);
    expect(joinView(base, [base[1], base[2]], idOf)).toBe(base);
    expect(ids(joinView(base, [row('0'), base[1], base[2], row('4')], idOf))).toEqual(['1', '2', '3', '4']);
  });

  // Fails without the helper: a scroll thaw has no count to hand the owner.
  it('counts the live rows after the newest held row live still has', () => {
    const base = [row('1'), row('2'), row('3')];
    expect(newerThan(base, [row('2'), row('3'), row('4'), row('5')], idOf)).toBe(2);
    expect(newerThan(base, [row('6'), row('7')], idOf)).toBe(0);
    expect(newerThan(base, [row('2'), row('3')], idOf)).toBe(0);
    expect(newerThan([row('1'), row('2'), row(null)], [row('2'), row(null), row('5')], idOf)).toBe(2);
  });
});

describe('hold while hovered', () => {
  const HOLD: HoverPauseConfig = { mode: 'hover', resumeMs: 750, holdWhileHovered: true };

  it('holds indefinitely while inside without countdown, then counts down on leave or blur', () => {
    const r = rig({ cfg: HOLD });
    r.move(0);
    for (let ms = 50; ms <= 10_000; ms += 50) r.tick(ms);
    expect(r.thaws).toEqual([]);
    expect(r.c.isFrozen()).toBe(true);
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: null });

    r.at(10_000);
    r.c.leave();
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: { startedAt: 10_000, ms: 750 } });
    r.tick(10_740);
    expect(r.thaws).toEqual([]);
    r.tick(10_760);
    expect(r.thaws).toEqual(['timer']);

    const b = rig({ cfg: HOLD });
    b.move(0);
    b.tick(5000);
    expect(b.thaws).toEqual([]);
    b.at(5000);
    b.c.blur();
    expect(b.c.getSnapshot()).toEqual({ reason: 'hover', countdown: { startedAt: 5000, ms: 750 } });
    b.tick(5740);
    expect(b.thaws).toEqual([]);
    b.tick(5760);
    expect(b.thaws).toEqual(['timer']);
  });

  it('resets quietFrom when holdWhileHovered turns off while frozen and inside', () => {
    const r = rig({ cfg: HOLD });
    r.move(0);
    r.tick(5000);
    expect(r.c.isFrozen()).toBe(true);

    r.at(5000);
    r.c.configure({ mode: 'hover', resumeMs: 750, holdWhileHovered: false });
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: null });
    r.tick(5200);
    expect(r.thaws).toEqual([]);
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: { startedAt: 5000, ms: 750 } });
    r.tick(5740);
    expect(r.thaws).toEqual([]);
    r.tick(5760);
    expect(r.thaws).toEqual(['timer']);
  });

  it('keeps resume suppression active across continuous moves and clears on leave, blur, or rest', () => {
    for (const trigger of ['click', 'owner'] as const) {
      const r = rig({ cfg: HOLD });
      r.move(0);
      if (trigger === 'click') {
        r.at(100);
        r.c.resumeClick();
      } else {
        r.at(100);
        r.c.ownerPaused(true);
        r.at(200);
        r.c.ownerPaused(false);
      }
      const before = r.freeze.mock.calls.length;
      r.move(300);
      r.move(600);
      r.move(900);
      expect(r.freeze.mock.calls.length, `${trigger}-continuous`).toBe(before);

      r.move(1700);
      expect(r.freeze.mock.calls.length, `${trigger}-rest`).toBe(before + 1);
    }

    const byLeave = rig({ cfg: HOLD });
    byLeave.move(0);
    byLeave.at(100);
    byLeave.c.resumeClick();
    byLeave.move(200);
    expect(byLeave.freeze).toHaveBeenCalledTimes(1);
    byLeave.at(250);
    byLeave.c.leave();
    byLeave.move(300);
    expect(byLeave.freeze).toHaveBeenCalledTimes(2);

    const byBlur = rig({ cfg: HOLD });
    byBlur.move(0);
    byBlur.at(100);
    byBlur.c.resumeClick();
    byBlur.move(200);
    expect(byBlur.freeze).toHaveBeenCalledTimes(1);
    byBlur.at(250);
    byBlur.c.blur();
    byBlur.move(300);
    expect(byBlur.freeze).toHaveBeenCalledTimes(2);
  });

  it('reenter restores inside when frozen and does nothing when not frozen', () => {
    const r = rig({ cfg: HOLD });
    r.c.reenter();
    expect(r.c.isFrozen()).toBe(false);
    expect(r.freeze).not.toHaveBeenCalled();

    r.move(0);
    r.at(100);
    r.c.leave();
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: { startedAt: 100, ms: 750 } });
    r.at(200);
    r.c.reenter();
    expect(r.c.getSnapshot()).toEqual({ reason: 'hover', countdown: null });
    r.tick(5000);
    expect(r.thaws).toEqual([]);
  });

  it('holds for badgeCard and emoteSpotlight independently of card', () => {
    const r = rig();
    r.move(0);
    r.c.hold('card');
    r.c.hold('badgeCard');
    r.c.hold('emoteSpotlight');
    expect(r.c.getSnapshot()).toEqual({ reason: 'action', countdown: null });

    r.at(100);
    r.c.release('card');
    r.tick(3000);
    expect(r.thaws).toEqual([]);
    expect(r.c.getSnapshot().reason).toBe('action');

    r.at(3000);
    r.c.release('badgeCard');
    r.tick(6000);
    expect(r.thaws).toEqual([]);
    expect(r.c.getSnapshot().reason).toBe('action');

    r.at(6000);
    r.c.release('emoteSpotlight');
    expect(r.c.getSnapshot().reason).toBe('hover');
    r.tick(6740);
    expect(r.thaws).toEqual([]);
    r.tick(6760);
    expect(r.thaws).toEqual(['timer']);
  });
});
