// Recent searches shown under the main search bar, persisted to localStorage so
// the list is shared across windows. History is kept per scope (the view a
// search was launched from: following / discover / categories) as an object of
// `scope -> RecentSearch[]`.

/** `'tags'` rows replay by opening the Tag page (SN-298); an older build skips them. */
export type SearchMode = 'streamers' | 'categories' | 'tags';

export interface RecentSearch {
  query: string;
  mode: SearchMode;
}

type Store = Record<string, RecentSearch[]>;

const KEY = 'streamnook.search.recent';
const MAX = 8;

function isRecent(r: unknown): r is RecentSearch {
  return (
    !!r &&
    typeof (r as RecentSearch).query === 'string' &&
    ((r as RecentSearch).mode === 'streamers' ||
      (r as RecentSearch).mode === 'categories' ||
      (r as RecentSearch).mode === 'tags')
  );
}

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    // Current shape is an object of scope -> array. Anything else (e.g. the
    // legacy single flat array) is discarded so each scope starts clean.
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Store = {};
    for (const [scope, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(list)) out[scope] = list.filter(isRecent).slice(0, MAX);
    }
    return out;
  } catch {
    return {};
  }
}

function saveStore(store: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

export function loadRecentSearches(scope: string): RecentSearch[] {
  return loadStore()[scope] ?? [];
}

// An earlier duplicate (same text + mode, case-insensitive) is dropped so the
// most recent use floats to the top.
export function addRecentSearch(scope: string, query: string, mode: SearchMode): RecentSearch[] {
  const q = query.trim();
  const store = loadStore();
  const cur = store[scope] ?? [];
  if (!q) return cur;
  const rest = cur.filter((r) => !(r.query.toLowerCase() === q.toLowerCase() && r.mode === mode));
  const next = [{ query: q, mode }, ...rest].slice(0, MAX);
  store[scope] = next;
  saveStore(store);
  return next;
}

export function removeRecentSearch(scope: string, query: string, mode: SearchMode): RecentSearch[] {
  const store = loadStore();
  const next = (store[scope] ?? []).filter((r) => !(r.query === query && r.mode === mode));
  store[scope] = next;
  saveStore(store);
  return next;
}

export function clearRecentSearches(scope: string): RecentSearch[] {
  const store = loadStore();
  delete store[scope];
  saveStore(store);
  return [];
}

export function clearAllRecentSearches(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
