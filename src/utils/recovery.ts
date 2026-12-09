/** The shortest wait between two restarts of one player. */
export const RECOVERY_COOLDOWN_MS = 15_000;
/** How many times a player's recovery re-arms after a restart that left it in place. */
export const RECOVERY_MAX_REARMS = 3;

/**
 * One recovery per player. The resume check, the freeze watchdog and the
 * behind-live watchdog all end in the function this returns. It restarts the
 * player only when the player it was made for is still the current one,
 * nothing refuses a restart right now and no restart of it is still running;
 * a refused or stale call does not use the recovery up, so a later trigger can
 * still run it.
 *
 * A restart that returns a promise re-arms the recovery when it settles with
 * the same player still current (the restart failed and left it in place).
 * Each re-armed restart waits twice as long after the previous start as the
 * one before it (15 s, 30 s, 60 s), so a fast failure can never loop. Once the
 * last re-armed restart has failed, the next trigger calls `onGiveUp` instead
 * of restarting. A
 * restart that returns nothing runs once per player.
 * Returns whether this call started the restart.
 */
export function createRecovery<A extends unknown[]>(o: {
  /** Whether the player this guard belongs to is still the live one. */
  current: () => boolean;
  /** Whether a restart is not allowed right now (a swap or a switch is running). */
  refused: () => boolean;
  /** Stops the player's own checks before the restart. */
  stop: () => void;
  /** Restarts the player; a returned promise settles when the restart is over. */
  restart: (...args: A) => void | Promise<unknown>;
  /** Called once when the player is still stuck after every re-armed restart. */
  onGiveUp?: () => void;
}): (...args: A) => boolean {
  let running = false;
  let spent = false;
  let gaveUp = false;
  let starts = 0;
  let lastStart = 0;
  return (...args) => {
    if (running || spent || gaveUp || !o.current() || o.refused()) return false;
    if (starts > RECOVERY_MAX_REARMS) {
      gaveUp = true;
      o.onGiveUp?.();
      return false;
    }
    if (starts > 0 && Date.now() - lastStart < RECOVERY_COOLDOWN_MS * 2 ** (starts - 1)) return false;
    running = true;
    starts += 1;
    lastStart = Date.now();
    o.stop();
    const done = o.restart(...args);
    if (done instanceof Promise) {
      const settle = () => {
        if (o.current()) running = false;
      };
      done.then(settle, settle);
    } else {
      spent = true;
    }
    return true;
  };
}
