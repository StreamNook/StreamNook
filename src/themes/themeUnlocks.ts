import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from '../stores/AppStore';
import { getAccolades } from '../services/supabaseService';
import { settingsOnceLoaded } from '../utils/settingsOnceLoaded';
import type { Theme } from './index';

export const NOOKMAS_ACCOLADE_ID = 'nookmas_2026';

export interface ThemeUnlockRule {
  accoladeId: string;
  /** Inclusive UTC bounds of the limited claim window (every timezone). */
  windowStartMs: number;
  windowEndMs: number;
}

/** Built-in themes that are only claimable during a limited window and kept
 *  forever once their accolade is earned. */
export const THEME_UNLOCKS: Readonly<Record<string, ThemeUnlockRule>> = {
  nookmas: {
    accoladeId: NOOKMAS_ACCOLADE_ID,
    // Dec 1 00:00 UTC+14 through Dec 31 23:59:59 UTC-12 (every timezone in Dec 2026).
    windowStartMs: Date.parse('2026-11-30T10:00:00Z'),
    windowEndMs: Date.parse('2027-01-01T11:59:59Z'),
  },
};

const STORAGE_KEY = 'sn-theme-unlock-accolades';
const AUTO_APPLY_KEY = 'sn-nookmas-2026-auto-applied';
const PREV_THEME_KEY = 'sn-nookmas-2026-prev-theme';

let announcedNookmasThisSession = false;

/** True when `useNookmasAutoApply` already announced ASCII Eve this session,
 *  so `useRewardGrantedToast` does not stack a second NookMas toast on top. */
export function didAnnounceNookmasThisSession(): boolean {
  return announcedNookmasThisSession;
}

/** Pure decision for the one-time December 2026 auto-apply of ASCII Eve. */
export function shouldAutoApplyNookmas(
  activeThemeId: string | null | undefined,
  alreadyApplied: boolean,
  nowMs: number = Date.now(),
): boolean {
  if (alreadyApplied) return false;
  if (activeThemeId === 'nookmas') return false;
  const rule = THEME_UNLOCKS.nookmas;
  return nowMs >= rule.windowStartMs && nowMs <= rule.windowEndMs;
}

/** Main-window-only one-time seasonal auto-apply: on the first launch in
 *  December 2026 after settings load, switches to ASCII Eve once, remembers
 *  the user's prior theme, and offers a one-click "Switch back" toast. */
export function useNookmasAutoApply(): void {
  useEffect(() => {
    let cancelled = false;
    void settingsOnceLoaded().then((loaded) => {
      if (cancelled || !loaded) return;
      let alreadyApplied = false;
      try {
        alreadyApplied = localStorage.getItem(AUTO_APPLY_KEY) === '1';
      } catch {
        return;
      }
      if (!shouldAutoApplyNookmas(loaded.theme, alreadyApplied)) {
        // Still mark applied when already wearing ASCII Eve in December so a
        // later switch away is never overridden.
        if (!alreadyApplied && loaded.theme === 'nookmas') {
          try {
            localStorage.setItem(AUTO_APPLY_KEY, '1');
          } catch {
            // ignore
          }
        }
        return;
      }
      const prevTheme = loaded.theme || 'winters-glass';
      try {
        localStorage.setItem(AUTO_APPLY_KEY, '1');
        localStorage.setItem(PREV_THEME_KEY, prevTheme);
      } catch {
        return;
      }
      announcedNookmasThisSession = true;
      const store = useAppStore.getState();
      void store.updateSettings({ ...store.settings, theme: 'nookmas' });
      store.addToast(
        'Happy NookMas! Switched to the limited ASCII Eve theme (yours to keep forever, plus Snowfall in Profile > Customize).',
        'success',
        {
          label: 'Switch back',
          onClick: () => {
            const latest = useAppStore.getState();
            void latest.updateSettings({ ...latest.settings, theme: prevTheme });
          },
        },
        { alwaysShow: true },
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);
}

function readCachedAccolades(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeCachedAccolades(ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // localStorage unavailable
  }
}

/** True when a theme may be shown/picked by this user:
 *  - ungated themes are always unlocked,
 *  - a theme the user is already wearing stays unlocked (never evicted offline),
 *  - holding the required accolade keeps the theme unlocked permanently,
 *  - during the open claim window anyone can preview and pick it. */
export function isThemeUnlocked(
  themeId: string,
  earnedAccolades: ReadonlySet<string>,
  activeThemeId?: string | null,
  nowMs: number = Date.now(),
): boolean {
  const rule = THEME_UNLOCKS[themeId];
  if (!rule) return true;
  if (activeThemeId === themeId) return true;
  if (earnedAccolades.has(rule.accoladeId)) return true;
  return nowMs >= rule.windowStartMs && nowMs <= rule.windowEndMs;
}

export function filterUnlockedThemes(
  list: readonly Theme[],
  earnedAccolades: ReadonlySet<string>,
  activeThemeId?: string | null,
  nowMs: number = Date.now(),
): Theme[] {
  return list.filter((t) => isThemeUnlocked(t.id, earnedAccolades, activeThemeId, nowMs));
}

const TRACKED_ACCOLADES = new Set(Object.values(THEME_UNLOCKS).map((r) => r.accoladeId));

/** Live set of earned accolades that gate built-in themes. Seeds from
 *  localStorage so offline launches keep previously earned themes, refreshes
 *  from Rust (`get_accolades`) when signed in, and updates on `reward-granted`. */
export function useEarnedThemeAccolades(): ReadonlySet<string> {
  const userId = useAppStore((s) => s.currentUser?.user_id ?? null);
  const [earned, setEarned] = useState<Set<string>>(readCachedAccolades);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const refresh = () => {
      getAccolades(userId)
        .then((list) => {
          if (cancelled) return;
          const relevant = list.filter((id) => TRACKED_ACCOLADES.has(id));
          if (relevant.length === 0) return;
          setEarned((prev) => {
            const next = new Set(prev);
            let changed = false;
            for (const id of relevant) {
              if (!next.has(id)) {
                next.add(id);
                changed = true;
              }
            }
            if (changed) writeCachedAccolades(next);
            return changed ? next : prev;
          });
        })
        .catch(() => {
          // Transient offline/network error: keep cached unlocks intact.
        });
    };

    refresh();

    let unlisten: (() => void) | undefined;
    listen('reward-granted', refresh)
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => {
        // Non-Tauri test/browser environment
      });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [userId]);

  return earned;
}
