const SEARCH_JUMP_EVENT = 'sn-chat-search-jump';
const JUMP_TTL_MS = 15_000;

export type ChatSearchJumpOutcome =
  | 'landed'
  | 'hidden_by_filter'
  | 'collapsed_or_hidden'
  | 'missing';

export interface ChatSearchJump {
  id: string;
  channel: string;
  targetSurface?: 'blended' | 'pane';
  requestedAt: number;
}

let pendingJump: ChatSearchJump | null = null;
let activeBlendCompanions: string[] = [];

export function requestSearchJump(jump: Omit<ChatSearchJump, 'requestedAt'>): void {
  pendingJump = {
    ...jump,
    channel: jump.channel.trim().replace(/^#/, '').toLowerCase(),
    requestedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SEARCH_JUMP_EVENT));
  }
}

export function takeSearchJump(
  matcher: (j: ChatSearchJump) => boolean,
): ChatSearchJump | null {
  if (!pendingJump) return null;
  if (Date.now() - pendingJump.requestedAt > JUMP_TTL_MS) {
    pendingJump = null;
    return null;
  }
  if (!matcher(pendingJump)) return null;
  const taken = pendingJump;
  pendingJump = null;
  return taken;
}

export function clearSearchJump(): void {
  pendingJump = null;
}

export function onSearchJump(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(SEARCH_JUMP_EVENT, fn);
  return () => window.removeEventListener(SEARCH_JUMP_EVENT, fn);
}

export function setActiveBlendCompanions(keys: readonly string[]): void {
  const next: string[] = [];
  for (const raw of keys) {
    const norm = raw.trim().replace(/^#/, '').toLowerCase();
    if (norm && !next.includes(norm)) next.push(norm);
  }
  activeBlendCompanions = next;
}

export function getActiveBlendCompanions(): string[] {
  return activeBlendCompanions.slice();
}
