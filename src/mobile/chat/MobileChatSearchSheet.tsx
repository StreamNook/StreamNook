import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { MagnifyingGlass, X } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { SegmentedControl, type Segment } from '../ui/SegmentedControl';
import { ProviderLogo } from '../../components/ProviderLogo';
import type { ChatSearchHit } from '../../components/chat/ChatSearchBar';
import { useChatTabsStore } from './chatTabsStore';
import { requestSearchJump } from '../../stores/chatSearchJumpStore';
import type { ProviderId } from '../../types/providers';
import { Logger } from '../../utils/logger';
import { formatWhen } from '../../utils/formatWhen';

interface Props {
  open: boolean;
  onClose: () => void;
  sliceKey: string | null;
  channelLabel?: string | null;
}

type SearchScope = 'this' | 'all';

const LIMIT = 100;
const DEBOUNCE_MS = 120;
const F_DELETED = 1 << 15;
const HAS_IN_PREDICATE = /(?:^|\s)!?in:/i;

const SCOPE_SEGMENTS: Segment<SearchScope>[] = [
  { value: 'this', label: 'This chat' },
  { value: 'all', label: 'All open chats' },
];

function formatTime(ts: number): string {
  if (!ts) return '';
  return formatWhen(new Date(ts), [], { hour: 'numeric', minute: '2-digit' });
}

function providerFromKey(key: string): ProviderId {
  if (key.startsWith('kick:')) return 'kick';
  if (key.startsWith('youtube:')) return 'youtube';
  if (key.startsWith('tiktok:')) return 'tiktok';
  return 'twitch';
}

export const MobileChatSearchSheet: React.FC<Props> = ({
  open,
  onClose,
  sliceKey,
  channelLabel,
}) => {
  const tabs = useChatTabsStore((s) => s.tabs);
  const [scope, setScope] = useState<SearchScope>(sliceKey ? 'this' : 'all');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<ChatSearchHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const seqRef = useRef(0);

  const openTabKeys = useMemo(() => tabs.map((t) => t.channel), [tabs]);
  const tabByKey = useMemo(() => {
    const map = new Map<string, (typeof tabs)[number]>();
    for (const t of tabs) map.set(t.channel.toLowerCase(), t);
    return map;
  }, [tabs]);

  const effectiveScope: SearchScope = sliceKey ? scope : 'all';
  const trimmed = query.trim();
  const hasExplicitIn = HAS_IN_PREDICATE.test(trimmed);
  const requestChannel = hasExplicitIn ? null : effectiveScope === 'this' ? sliceKey : null;

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open || !trimmed || openTabKeys.length === 0) return;
    const mySeq = ++seqRef.current;
    const timer = setTimeout(async () => {
      try {
        const res = await invoke<ChatSearchHit[]>('search_chat', {
          channel: requestChannel,
          query: trimmed,
          limit: LIMIT,
          channels: openTabKeys,
        });
        if (seqRef.current !== mySeq) return;
        setHits(res);
        setError(null);
      } catch (e) {
        if (seqRef.current !== mySeq) return;
        setHits([]);
        setError(typeof e === 'string' ? e : 'Search failed');
        Logger.warn('[MobileChatSearch] search_chat failed:', e);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, trimmed, requestChannel, openTabKeys]);

  const visibleHits = trimmed && openTabKeys.length > 0 ? hits : [];
  const visibleError = trimmed && openTabKeys.length > 0 ? error : null;

  const handleSelectHit = useCallback(
    (hit: ChatSearchHit) => {
      const targetKey = hit.channel.toLowerCase();
      onClose();
      const currentKey = (sliceKey ?? '').toLowerCase();
      if (targetKey !== currentKey && tabByKey.has(targetKey)) {
        const matchedTab = tabByKey.get(targetKey)!;
        useChatTabsStore.getState().setActive(matchedTab.channel);
      }
      requestSearchJump({ id: hit.id, channel: targetKey });
    },
    [onClose, sliceKey, tabByKey],
  );

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={effectiveScope === 'this' && channelLabel ? `Search · ${channelLabel}` : 'Search chat'}
      maxHeightFraction={0.84}
      fill
      flush
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 space-y-2.5 border-b border-borderSubtle px-4 pb-3 pt-1">
          {sliceKey && tabs.length > 1 && (
            <SegmentedControl
              label="Search scope"
              segments={SCOPE_SEGMENTS}
              value={effectiveScope}
              onChange={setScope}
              fill
            />
          )}
          <label className="glass-input flex items-center gap-2 rounded-xl px-3 py-2.5 focus-within:border-accent/50">
            <MagnifyingGlass size={16} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                effectiveScope === 'this'
                  ? 'Search messages (from:, is:sub, badge:, !)'
                  : 'Search all open chats (in:, from:, is:sub)'
              }
              className="min-w-0 flex-1 bg-transparent text-[15px] text-textPrimary outline-none placeholder:text-textMuted"
              spellCheck={false}
              aria-label="Search chat messages"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setHits([]);
                  setError(null);
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-textSecondary active:opacity-70"
              >
                <X size={13} weight="bold" aria-hidden />
              </button>
            )}
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
          {openTabKeys.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-textSecondary">
              No open chats to search.
            </div>
          ) : visibleError ? (
            <div className="px-4 py-4 text-[13px] text-error">{visibleError}</div>
          ) : trimmed && visibleHits.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-textSecondary">
              Nothing in recent history matches.
            </div>
          ) : !trimmed ? (
            <div className="px-4 py-6 text-center text-[13px] text-textMuted">
              Type a word or a name, or narrow it with from:user or is:sub.
            </div>
          ) : (
            <ul className="space-y-1" role="listbox">
              {visibleHits.map((hit) => {
                const tab = tabByKey.get(hit.channel.toLowerCase());
                const provider = tab?.provider ?? providerFromKey(hit.channel);
                const label = tab?.label ?? hit.channel.replace(/^[a-z]+:/, '');
                return (
                  <li key={`${hit.channel}:${hit.id}`} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onClick={() => handleSelectHit(hit)}
                      className={`flex w-full flex-col gap-0.5 rounded-xl px-3 py-2.5 text-left transition-colors active:bg-textPrimary/[0.08] ${
                        hit.flags & F_DELETED ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-textMuted">
                        <span className="font-mono tabular-nums">{formatTime(hit.ts_ms)}</span>
                        {effectiveScope === 'all' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-borderSubtle bg-textPrimary/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-textSecondary">
                            <ProviderLogo provider={provider} size={10} className="shrink-0" />
                            <span className="max-w-[110px] truncate">#{label}</span>
                          </span>
                        )}
                        <span
                          className="truncate text-[12px] font-semibold text-textPrimary"
                          style={hit.color ? { color: hit.color } : undefined}
                        >
                          {hit.display_name || hit.login}
                        </span>
                      </div>
                      <div
                        className={`line-clamp-2 text-[13.5px] leading-snug text-textPrimary ${
                          hit.flags & F_DELETED ? 'line-through' : ''
                        }`}
                      >
                        {hit.content}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </MobileSheet>
  );
};
