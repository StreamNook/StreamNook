import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { AnimatePresence, motion } from 'framer-motion';
import { MagnifyingGlass, X } from 'phosphor-react';
import type { ProviderId } from '../../types/providers';
import { ProviderLogo } from '../ProviderLogo';
import type { ChatSearchHit } from './ChatSearchBar';
import { isImeComposing } from '../../utils/imeComposing';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { Logger } from '../../utils/logger';
import { Tooltip } from '../ui/Tooltip';
import { formatWhen } from '../../utils/formatWhen';
import { t as translate, useT } from '../../i18n';

export interface GlobalSearchChannel {
  key: string;
  label: string;
  provider: ProviderId;
}

export interface GlobalChatSearchModalProps {
  open: boolean;
  onClose: () => void;
  openChannels: readonly GlobalSearchChannel[];
  onSelectHit: (hit: ChatSearchHit) => void;
}

const LIMIT = 150;
const DEBOUNCE_MS = 60;
const F_DELETED = 1 << 15;
const HAS_IN_PREDICATE = /(?:^|\s)!?in:/i;

function stripInPredicates(raw: string): string {
  return raw
    .replace(/(?:^|\s)!?in:(?:"[^"]*"|\S+)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HINTS: ReadonlyArray<{ label: string; insert: string; tipKey: string }> = [
  { label: 'from:', insert: 'from:', tipKey: 'global-chat-search-modal-tip-from' },
  { label: 'in:', insert: 'in:', tipKey: 'global-chat-search-modal-tip-in' },
  { label: 'is:sub', insert: 'is:sub ', tipKey: 'global-chat-search-modal-tip-is' },
  { label: 'badge:', insert: 'badge:', tipKey: 'global-chat-search-modal-tip-badge' },
  { label: 'has:link', insert: 'has:link ', tipKey: 'global-chat-search-modal-tip-link' },
  { label: 'regex:', insert: 'regex:', tipKey: 'global-chat-search-modal-tip-regex' },
  { label: '!', insert: '!', tipKey: 'global-chat-search-modal-tip-not' },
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

function bareChannelName(key: string): string {
  return key.replace(/^[a-z]+:/, '');
}

export default function GlobalChatSearchModal({
  open,
  onClose,
  openChannels,
  onSelectHit,
}: GlobalChatSearchModalProps) {
  const t = useT();
  const adjustNameColor = useNameColorAdjust();
  const [query, setQuery] = useState('');
  const [selectedPillKey, setSelectedPillKey] = useState<string | null>(null);
  const [hits, setHits] = useState<ChatSearchHit[]>([]);
  const [searchedKey, setSearchedKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const seqRef = useRef(0);

  const openChannelKeys = useMemo(() => openChannels.map((c) => c.key), [openChannels]);
  const channelLabelMap = useMemo(() => {
    const map = new Map<string, GlobalSearchChannel>();
    for (const ch of openChannels) map.set(ch.key, ch);
    return map;
  }, [openChannels]);

  const effectiveSelectedPill =
    selectedPillKey && openChannelKeys.includes(selectedPillKey) ? selectedPillKey : null;
  const trimmedQuery = query.trim();
  const hasExplicitIn = HAS_IN_PREDICATE.test(trimmedQuery);
  const requestChannel = hasExplicitIn ? null : effectiveSelectedPill;
  const requestKey =
    open && trimmedQuery && openChannelKeys.length > 0
      ? `${requestChannel ?? '*'}::${openChannelKeys.join(',')}::${trimmedQuery}`
      : '';
  const isSearching = requestKey !== '' && searchedKey !== requestKey;

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !trimmedQuery || openChannelKeys.length === 0) return;
    const mySeq = ++seqRef.current;
    const myKey = requestKey;
    const timer = setTimeout(async () => {
      try {
        const res = await invoke<ChatSearchHit[]>('search_chat', {
          channel: requestChannel,
          query: trimmedQuery,
          limit: LIMIT,
          channels: openChannelKeys,
        });
        if (seqRef.current !== mySeq) return;
        setHits(res);
        setError(null);
        setActiveIndex(0);
        setSearchedKey(myKey);
      } catch (e) {
        if (seqRef.current !== mySeq) return;
        setHits([]);
        setError(typeof e === 'string' ? e : translate('global-chat-search-modal-search-failed'));
        setSearchedKey(myKey);
        Logger.warn('[GlobalChatSearch] search_chat failed:', e);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, trimmedQuery, requestChannel, openChannelKeys, requestKey]);

  const visibleHits = trimmedQuery && openChannelKeys.length > 0 ? hits : [];
  const visibleError = trimmedQuery && openChannelKeys.length > 0 ? error : null;
  const clampedActive =
    visibleHits.length > 0 ? Math.min(activeIndex, visibleHits.length - 1) : 0;

  useEffect(() => {
    if (!open || visibleHits.length === 0) return;
    const el = listRef.current?.children[clampedActive] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, clampedActive, visibleHits.length]);

  const selectHit = useCallback(
    (hit: ChatSearchHit) => {
      onClose();
      onSelectHit(hit);
    },
    [onClose, onSelectHit],
  );

  const insertHint = (text: string) => {
    setQuery((prev) => (prev.endsWith(' ') || prev.length === 0 ? prev + text : `${prev} ${text}`));
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(e)) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(Math.max(0, visibleHits.length - 1), i + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isSearching) return;
      const hit = visibleHits[clampedActive];
      if (hit) selectHit(hit);
    }
  };

  const countLabel =
    !trimmedQuery || isSearching
      ? ''
      : visibleHits.length >= LIMIT
        ? t('global-chat-search-modal-matches-limit', { limit: LIMIT })
        : t('global-chat-search-modal-matches', { count: visibleHits.length });

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[var(--sn-z-global-search)] flex items-start justify-center bg-black/45 px-4 pt-[10vh] backdrop-blur-md"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('global-chat-search-modal-aria')}
            data-sn-owns-keys=""
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="liquid-glass-panel flex max-h-[72vh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border border-borderSubtle shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-borderSubtle px-4 py-2.5">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-textSecondary">
                  {t('global-chat-search-modal-title')}
                </span>
                <span className="truncate text-[11px] text-textMuted">
                  {openChannels.length === 0
                    ? t('global-chat-search-modal-no-open-chats')
                    : t('global-chat-search-modal-open-chats', { count: openChannels.length })}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden items-center gap-1 sm:flex">
                  <kbd className="rounded border border-borderSubtle bg-textPrimary/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-textSecondary">
                    {t('global-chat-search-modal-up-down')}
                  </kbd>
                  <kbd className="rounded border border-borderSubtle bg-textPrimary/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-textSecondary">
                    Enter
                  </kbd>
                  <kbd className="rounded border border-borderSubtle bg-textPrimary/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-textSecondary">
                    Esc
                  </kbd>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('global-chat-search-modal-close')}
                  className="grid h-6 w-6 place-items-center rounded-lg text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                >
                  <X size={13} weight="bold" aria-hidden />
                </button>
              </div>
            </div>

            <div className="px-4 pb-2.5 pt-3">
              <label className="glass-input flex items-center gap-2.5 rounded-xl px-3 py-2 focus-within:border-accent/50 [html[data-theme-tone=light]_&]:bg-white/75 [html[data-theme-tone=light]_&]:shadow-none">
                <MagnifyingGlass size={15} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={t('global-chat-search-modal-placeholder')}
                  className="min-w-0 flex-1 bg-transparent text-[13.5px] text-textPrimary outline-none placeholder:text-textMuted"
                  spellCheck={false}
                  aria-label={t('global-chat-search-modal-input-aria')}
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setHits([]);
                      setSearchedKey('');
                      setError(null);
                      inputRef.current?.focus();
                    }}
                    aria-label={t('global-chat-search-modal-clear')}
                    className="grid h-5 w-5 shrink-0 place-items-center rounded text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                  >
                    <X size={11} weight="bold" aria-hidden />
                  </button>
                )}
                {countLabel && (
                  <span className="shrink-0 text-[11px] tabular-nums text-textSecondary">
                    {countLabel}
                  </span>
                )}
              </label>

              {openChannels.length > 1 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label={t('global-chat-search-modal-scope')}>
                  <button
                    type="button"
                    aria-pressed={effectiveSelectedPill === null || hasExplicitIn}
                    onClick={() => {
                      if (hasExplicitIn) setQuery((prev) => stripInPredicates(prev));
                      setSelectedPillKey(null);
                      inputRef.current?.focus();
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      effectiveSelectedPill === null || hasExplicitIn
                        ? 'border-accent/45 bg-accent/15 text-accent-on-surface'
                        : 'border-borderSubtle bg-textPrimary/[0.04] text-textSecondary hover:bg-textPrimary/[0.08] hover:text-textPrimary'
                    }`}
                  >
                    {t('global-chat-search-modal-all-open')}
                  </button>
                  {openChannels.map((ch) => {
                    const active = effectiveSelectedPill === ch.key && !hasExplicitIn;
                    return (
                      <button
                        key={ch.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (hasExplicitIn) setQuery((prev) => stripInPredicates(prev));
                          setSelectedPillKey(ch.key);
                          inputRef.current?.focus();
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-accent/45 bg-accent/15 text-accent-on-surface'
                            : 'border-borderSubtle bg-textPrimary/[0.04] text-textSecondary hover:bg-textPrimary/[0.08] hover:text-textPrimary'
                        }`}
                      >
                        <ProviderLogo provider={ch.provider} size={11} className="shrink-0" />
                        <span className="max-w-[130px] truncate">{ch.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {!trimmedQuery && openChannels.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                  {HINTS.map((h) => (
                    <Tooltip key={h.label} content={t(h.tipKey)} describe>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => insertHint(h.insert)}
                        className="rounded-full border border-borderSubtle bg-textPrimary/[0.04] px-2 py-0.5 font-mono text-[10.5px] text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                      >
                        {h.label}
                      </button>
                    </Tooltip>
                  ))}
                </div>
              )}
            </div>

            {openChannels.length === 0 ? (
              <div className="border-t border-borderSubtle px-4 py-8 text-center text-xs text-textSecondary">
                {t('global-chat-search-modal-none-to-search')}
              </div>
            ) : visibleError && !isSearching ? (
              <div className="border-t border-borderSubtle px-4 py-4 text-xs text-error">
                {visibleError}
              </div>
            ) : trimmedQuery && visibleHits.length === 0 && isSearching ? (
              <div className="border-t border-borderSubtle px-4 py-8 text-center text-xs text-textMuted">
                {t('global-chat-search-modal-searching')}
              </div>
            ) : trimmedQuery && !isSearching && visibleHits.length === 0 ? (
              <div className="border-t border-borderSubtle px-4 py-8 text-center text-xs text-textSecondary">
                {t('global-chat-search-modal-no-matches')}
              </div>
            ) : visibleHits.length > 0 ? (
              <ul
                ref={listRef}
                role="listbox"
                className={`custom-scrollbar min-h-0 flex-1 overflow-y-auto border-t border-borderSubtle p-1.5 transition-opacity ${
                  isSearching ? 'opacity-60' : ''
                }`}
              >
                {visibleHits.map((hit, idx) => {
                  const chMeta = channelLabelMap.get(hit.channel);
                  const prov = chMeta?.provider ?? providerFromKey(hit.channel);
                  const chLabel = chMeta?.label ?? bareChannelName(hit.channel);
                  const isActive = idx === clampedActive;
                  return (
                    <li
                      key={`${hit.channel}:${hit.id}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectHit(hit)}
                      className={`my-0.5 flex cursor-pointer items-baseline gap-2 rounded-lg px-3 py-2 transition-colors ${
                        isActive ? 'bg-textPrimary/[0.10]' : 'hover:bg-textPrimary/[0.06]'
                      } ${hit.flags & F_DELETED ? 'opacity-55' : ''}`}
                    >
                      <span className="min-w-[54px] shrink-0 whitespace-nowrap font-mono text-[10.5px] tabular-nums text-textMuted">
                        {formatTime(hit.ts_ms)}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-borderSubtle bg-textPrimary/[0.05] px-1.5 py-[1px] text-[10px] font-medium text-textSecondary">
                        <ProviderLogo provider={prov} size={10} className="shrink-0" />
                        <span className="max-w-[96px] truncate">#{chLabel}</span>
                      </span>
                      <span
                        className="shrink-0 text-[12.5px] font-semibold text-textPrimary"
                        style={hit.color ? { color: adjustNameColor(hit.color) } : undefined}
                      >
                        {hit.display_name || hit.login}
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate text-[12.5px] text-textPrimary ${
                          hit.flags & F_DELETED ? 'line-through' : ''
                        }`}
                      >
                        {hit.content}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
