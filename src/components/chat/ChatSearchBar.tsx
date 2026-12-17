// In-pane chat search (Ctrl+F). The corpus lives in Rust
// (services/chat_history.rs): this panel sends the query and renders at most
// `LIMIT` compact hits. Predicates follow Chatterino's search popup:
// from:name, in:channel, badge:name, subtier:N, has:link, regex:pattern,
// is:sub|highlighted|system|first-msg|cheer-msg|redemption|reply|shared|
// deleted|mention, each negatable with a leading "!".
//
// Visual language mirrors CommandAutocomplete: a `.glass-flyout` panel
// with a labelled header and kbd hints, a neumorphic input, and rounded rows.

import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { motion } from 'framer-motion';
import { MagnifyingGlass, X } from 'phosphor-react';
import { Logger } from '../../utils/logger';
import { isImeComposing } from '../../utils/imeComposing';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import type { ChatSearchJumpOutcome } from '../../stores/chatSearchJumpStore';
import { GLAZE_PILL } from '../ui/glazeButtons';
import { Tooltip } from '../ui/Tooltip';
import { formatWhen } from '../../utils/formatWhen';
import { t as translate, useT } from '../../i18n';

export interface ChatSearchHit {
  id: string;
  channel: string;
  ts_ms: number;
  login: string;
  display_name: string;
  user_id: string;
  content: string;
  color?: string;
  flags: number;
}

interface ChatSearchBarProps {
  channelKey: string | null;
  channels?: string[];
  onJumpTo: (messageId: string, hit: ChatSearchHit) => boolean | ChatSearchJumpOutcome;
  onClose: () => void;
}

const LIMIT = 100;
const DEBOUNCE_MS = 120;
const F_DELETED = 1 << 15;

/** Clickable syntax hints, appended to the query. */
const HINTS: Array<{ label: string; insert: string; titleKey: string }> = [
  { label: 'from:', insert: 'from:', titleKey: 'chat-search-bar-hint-from' },
  { label: 'is:sub', insert: 'is:sub ', titleKey: 'chat-search-bar-hint-is' },
  { label: 'badge:', insert: 'badge:', titleKey: 'chat-search-bar-hint-badge' },
  { label: 'has:link', insert: 'has:link ', titleKey: 'chat-search-bar-hint-link' },
  { label: 'regex:', insert: 'regex:', titleKey: 'chat-search-bar-hint-regex' },
  { label: '!', insert: '!', titleKey: 'chat-search-bar-hint-not' },
];

const IN_HINT = {
  label: 'in:',
  insert: 'in:',
  titleKey: 'chat-search-bar-hint-in',
};

const Kbd = ({ children }: { children: string }) => (
  <kbd className="rounded border border-borderSubtle bg-textPrimary/[0.08] px-1.5 py-0.5 font-mono text-[9px] leading-none tracking-widest text-textSecondary shadow-sm">
    {children}
  </kbd>
);

function formatTime(ts: number): string {
  if (!ts) return '';
  return formatWhen(new Date(ts), [], { hour: 'numeric', minute: '2-digit' });
}

export default function ChatSearchBar({ channelKey, channels, onJumpTo, onClose }: ChatSearchBarProps) {
  const t = useT();
  const adjustNameColor = useNameColorAdjust();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<ChatSearchHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [missNote, setMissNote] = useState<{ id: string; label: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const mySeq = ++seq.current;
    const timer = setTimeout(async () => {
      try {
        const res = await invoke<ChatSearchHit[]>('search_chat', {
          channel: channelKey,
          query: q,
          limit: LIMIT,
          channels,
        });
        if (seq.current !== mySeq) return;
        setHits(res);
        setError(null);
        setActive(0);
        setMissNote(null);
      } catch (e) {
        if (seq.current !== mySeq) return;
        setHits([]);
        setError(typeof e === 'string' ? e : translate('chat-search-bar-failed'));
        Logger.warn('[ChatSearch] search_chat failed:', e);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, channelKey, channels]);

  // Keep the active row in view while arrowing through results.
  useEffect(() => {
    const el = listRef.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const hasQuery = query.trim().length > 0;
  const visibleHits = hasQuery ? hits : [];
  const visibleError = hasQuery ? error : null;

  const jump = useCallback(
    (hit: ChatSearchHit) => {
      const res = onJumpTo(hit.id, hit);
      const ok = res === true || res === 'landed';
      if (ok) {
        setMissNote(null);
      } else if (res === 'hidden_by_filter') {
        setMissNote({ id: hit.id, label: 'chat-search-bar-miss-filtered' });
      } else if (res === 'collapsed_or_hidden') {
        setMissNote({ id: hit.id, label: 'chat-search-bar-miss-hidden' });
      } else {
        setMissNote({ id: hit.id, label: 'chat-search-bar-miss-not-in-view' });
      }
    },
    [onJumpTo],
  );

  const insertHint = (text: string) => {
    setQuery((q) => (q.endsWith(' ') || q.length === 0 ? q + text : `${q} ${text}`));
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(e)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(visibleHits.length - 1, i + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const hit = visibleHits[active];
      if (hit) jump(hit);
    }
  };

  const scopeLabel = channelKey
    ? t('chat-search-bar-scope-channel', { channel: channelKey.replace(/^[a-z]+:/, '') })
    : t('chat-search-bar-scope-all');
  const countLabel = !hasQuery
    ? ''
    : visibleHits.length >= LIMIT
      ? t('chat-search-bar-count-capped', { count: LIMIT })
      : t('chat-search-bar-count', { count: visibleHits.length });

  const hints = channelKey === null ? [HINTS[0], IN_HINT, ...HINTS.slice(1)] : HINTS;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className="glass-flyout rounded-xl !p-0 absolute left-2 right-2 top-2 z-30 flex max-h-[60%] origin-top flex-col overflow-hidden"
      role="search"
    >
      <div className="relative z-10 flex items-center justify-between border-b border-borderSubtle px-3 py-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-textSecondary">{t('chat-search-bar-title')}</span>
          <span className="truncate text-[10px] text-textMuted">{scopeLabel}</span>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1 opacity-75 sm:flex">
            <Kbd>↑↓</Kbd>
            <Kbd>ENTER</Kbd>
            <span className="text-[10px] text-textSecondary">{t('chat-search-bar-jump')}</span>
            <Kbd>ESC</Kbd>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`${GLAZE_PILL} grid h-5 w-5 place-items-center text-textSecondary hover:text-textPrimary`}
            aria-label={t('chat-search-bar-close')}
          >
            <X size={12} weight="bold" aria-hidden />
          </button>
        </div>
      </div>

      <div className="px-3 pb-2 pt-2.5">
        <label className="glass-input flex items-center gap-2 px-3 py-1.5 focus-within:border-accent/50">
          <MagnifyingGlass size={13} weight="bold" className="flex-shrink-0 text-textSecondary" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('chat-search-bar-placeholder')}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-textPrimary outline-none placeholder:text-textMuted"
            spellCheck={false}
            aria-label={t('chat-search-bar-input-label')}
          />
          {countLabel && (
            <span className="flex-shrink-0 text-[10px] tabular-nums text-textSecondary">{countLabel}</span>
          )}
        </label>
        {!hasQuery && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {hints.map((h) => (
              <Tooltip key={h.label} content={t(h.titleKey)} describe>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertHint(h.insert)}
                  className={`${GLAZE_PILL} h-5 px-2 font-mono text-[10px] text-textSecondary hover:text-textPrimary`}
                >
                  {h.label}
                </button>
              </Tooltip>
            ))}
          </div>
        )}
      </div>

      {visibleError && <div className="px-4 pb-3 text-xs text-error">{visibleError}</div>}
      {!visibleError && hasQuery && visibleHits.length === 0 && (
        <div className="px-4 pb-3 text-xs text-textSecondary">{t('chat-search-bar-empty')}</div>
      )}

      {visibleHits.length > 0 && (
        <ul ref={listRef} className="custom-scrollbar min-h-0 flex-1 overflow-y-auto border-t border-borderSubtle p-1" role="listbox">
          {visibleHits.map((h, i) => (
            <li
              key={`${h.channel}:${h.id}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => jump(h)}
              className={`my-0.5 flex cursor-pointer items-baseline gap-2 rounded-lg border border-transparent px-3 py-1.5 transition-colors duration-150 ${
                i === active
                  ? 'bg-textPrimary/[0.10]'
                  : 'hover:bg-textPrimary/[0.06]'
              } ${h.flags & F_DELETED ? 'opacity-50' : ''}`}
            >
              <span className="min-w-[52px] flex-shrink-0 whitespace-nowrap font-mono text-[10px] tabular-nums text-textMuted">
                {formatTime(h.ts_ms)}
              </span>
              {channelKey === null && (
                <span className="flex-shrink-0 text-[10px] text-textMuted">#{h.channel.replace(/^[a-z]+:/, '')}</span>
              )}
              <span
                className="flex-shrink-0 text-[12px] font-semibold text-textPrimary"
                style={h.color ? { color: adjustNameColor(h.color) } : undefined}
              >
                {h.display_name || h.login}
              </span>
              <span className={`min-w-0 flex-1 truncate text-[12px] text-textPrimary ${h.flags & F_DELETED ? 'line-through' : ''}`}>
                {h.content}
              </span>
              {missNote?.id === h.id && (
                <span className="flex-shrink-0 rounded bg-textPrimary/[0.08] px-1.5 py-[1px] text-[9px] uppercase tracking-wide text-textSecondary">
                  {t(missNote.label)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}
