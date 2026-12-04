// The Recap shelf's years for the signed-in account (Rust `recap_shelf`),
// newest first, asked again when the account changes or Rust's Home card moves
// (a new year arrives with a probe). Empty while signed out or with none.
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import type { RecapShelfYear } from '../../types/recap';

export function useRecapShelf(): readonly RecapShelfYear[] {
  const userId = useAppStore((s) => (s.isAuthenticated ? (s.currentUser?.user_id ?? null) : null));
  const homeYear = useAppStore((s) => s.recapHomeCard?.year ?? null);
  const [shelf, setShelf] = useState<{ user: string; years: readonly RecapShelfYear[] } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    invoke<RecapShelfYear[]>('recap_shelf')
      .then((years) => {
        if (live) setShelf({ user: userId, years });
      })
      .catch(() => {
        if (live) setShelf({ user: userId, years: [] });
      });
    return () => {
      live = false;
    };
  }, [userId, homeYear]);
  return userId && shelf?.user === userId ? shelf.years : [];
}
