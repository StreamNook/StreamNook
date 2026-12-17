// The browsable command list: the Commands section of the chat box's insert
// menu (EmotePickerPanel). Where the slash autocomplete is a
// one-line-per-command completer for people who already know what they want,
// this is the comfortable version for finding out what exists. Every command
// shows its full description, the selected one unfolds with a longer
// explanation, who can run it, and ready-made examples you can click straight
// into the box.
//
// Two sizes, one state. Inline: it fills the insert menu below its section
// row, with an icon rail and a grouped list; the selected row unfolds in
// place. Expanded: the same search, rail and list in a large centered dialog
// with a full detail pane on the right, for when the chat column is too
// narrow to read comfortably. "More room" in the header switches; the choice
// is remembered.
//
// Keyboard, from the search box in either size: arrows move, Enter inserts,
// Left/Right change category, Escape closes.
//
// Presenter only. The command list arrives already filtered by role from
// ChatWidget, which is where the roles are known.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clapperboard,
  CornerDownLeft,
  LayoutGrid,
  Lock,
  Maximize2,
  Megaphone,
  Minimize2,
  Radio,
  Search,
  Shield,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { commandDescription, commandDetails, type CommandDefinition } from '../../utils/chatCommands';
import { renderCommandUsage } from './CommandAutocomplete';
import { Tooltip } from '../ui/Tooltip';
import { isImeComposing } from '../../utils/imeComposing';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { useT, type TranslateFn } from '../../i18n';

type Category = CommandDefinition['category'];
type RailKey = 'all' | Category;

export const CATEGORY_ORDER: Category[] = ['Everyone', 'Moderator', 'Chat Flow', 'Engagement', 'Channel', 'Broadcaster', '7TV editor', 'Custom'];

export const RAIL: { key: RailKey; labelKey: string; icon: LucideIcon; blurbKey: string }[] = [
  { key: 'all', labelKey: 'command-menu-rail-all', icon: LayoutGrid, blurbKey: 'command-menu-blurb-all' },
  { key: 'Everyone', labelKey: 'command-menu-rail-everyone', icon: Users, blurbKey: 'command-menu-blurb-everyone' },
  { key: 'Moderator', labelKey: 'command-menu-rail-moderator', icon: Shield, blurbKey: 'command-menu-blurb-moderator' },
  { key: 'Chat Flow', labelKey: 'command-menu-rail-chat-modes', icon: SlidersHorizontal, blurbKey: 'command-menu-blurb-chat-modes' },
  { key: 'Engagement', labelKey: 'command-menu-rail-engagement', icon: Megaphone, blurbKey: 'command-menu-blurb-engagement' },
  { key: 'Channel', labelKey: 'command-menu-rail-channel', icon: Clapperboard, blurbKey: 'command-menu-blurb-channel' },
  { key: 'Broadcaster', labelKey: 'command-menu-rail-broadcaster', icon: Radio, blurbKey: 'command-menu-blurb-broadcaster' },
  { key: '7TV editor', labelKey: 'command-menu-rail-7tv-editor', icon: Smile, blurbKey: 'command-menu-blurb-7tv-editor' },
  { key: 'Custom', labelKey: 'command-menu-rail-custom', icon: Sparkles, blurbKey: 'command-menu-blurb-custom' },
];

const WHO: Record<Category, string> = {
  Everyone: 'command-menu-who-everyone',
  Moderator: 'command-menu-who-mods',
  'Chat Flow': 'command-menu-who-mods',
  Engagement: 'command-menu-who-mods',
  Channel: 'command-menu-who-channel',
  Broadcaster: 'command-menu-who-broadcaster',
  '7TV editor': 'command-menu-who-7tv-editor',
  Custom: 'command-menu-who-custom',
};

const EXPANDED_KEY = 'sn-command-menu-expanded';

const KBD = 'rounded border border-borderSubtle bg-textPrimary/10 px-1.5 py-0.5 font-mono text-[9px] leading-none tracking-widest text-textPrimary shadow-sm';

export interface CommandBrowserProps {
  /** Close the menu it sits in (Escape, or the dialog's close button). */
  onClose: () => void;
  /** Already filtered to what this person can run here, custom commands included. */
  commands: CommandDefinition[];
  /** Insert the command name (`/name `) the same way the autocomplete does. */
  onPick: (command: CommandDefinition) => void;
  /** Insert a full example invocation as the message text. */
  onInsertText: (text: string) => void;
  /** Roles in this channel. Commands beyond them still show, dimmed and locked. */
  isModerator: boolean;
  isBroadcaster: boolean;
}

// What a locked command needs, in the words of the tag and the detail line. The rule matches
// the core's `command_catalog::lock_for`: Twitch takes the owner's commands only from the
// channel owner, so a moderator sees them locked too.
export function lockFor(cmd: CommandDefinition, isModerator: boolean, isBroadcaster: boolean): { tagKey: string; lineKey: string } | null {
  // Channel commands are never locked: who may use them depends on being an
  // editor, which chat never says, so Rust answers in words when it cannot.
  if (
    cmd.category === 'Everyone' ||
    cmd.category === 'Custom' ||
    cmd.category === 'Channel' ||
    cmd.category === '7TV editor'
  ) {
    return null;
  }
  if (cmd.category === 'Broadcaster' && !isBroadcaster) {
    return { tagKey: 'command-menu-tag-broadcaster', lineKey: 'command-menu-needs-broadcaster' };
  }
  if (!isModerator && !isBroadcaster) return { tagKey: 'command-menu-tag-mods', lineKey: 'command-menu-needs-moderator' };
  return null;
}

export function matches(cmd: CommandDefinition, q: string, t: TranslateFn): boolean {
  if (!q) return true;
  const hay = [
    cmd.name,
    cmd.usage,
    cmd.description,
    commandDescription(cmd, t),
    cmd.details ?? '',
    commandDetails(cmd, t) ?? '',
    ...(cmd.examples ?? []),
  ]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((tok) => hay.includes(tok));
}

function readExpanded(): boolean {
  try {
    return localStorage.getItem(EXPANDED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeExpanded(v: boolean) {
  try {
    localStorage.setItem(EXPANDED_KEY, v ? '1' : '0');
  } catch {
    /* private mode, nothing to remember with */
  }
}

// Mounted only while its section is showing, so every visit starts with a
// clean query, category and selection.
export const CommandBrowser = ({
  onClose,
  commands,
  onPick,
  onInsertText,
  isModerator,
  isBroadcaster,
}: CommandBrowserProps) => {
  const t = useT();
  const [query, setQuery] = useState('');
  const [rail, setRail] = useState<RailKey>('all');
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(readExpanded);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Only keyboard moves scroll the list; a hover never yanks it around.
  const scrollPendingRef = useRef(false);

  const counts = useMemo(() => {
    const c = new Map<Category, number>();
    for (const cmd of commands) c.set(cmd.category, (c.get(cmd.category) ?? 0) + 1);
    return c;
  }, [commands]);
  const railItems = useMemo(() => RAIL.filter((r) => r.key === 'all' || (counts.get(r.key) ?? 0) > 0), [counts]);
  const q = query.trim().toLowerCase();
  // A search looks across every category; the rail only narrows a browse.
  const visible = useMemo(() => {
    const pool = q || rail === 'all' ? commands : commands.filter((c) => c.category === rail);
    return CATEGORY_ORDER.flatMap((cat) => pool.filter((c) => c.category === cat && matches(c, q, t)));
  }, [commands, rail, q, t]);
  // Runs of one category, each row keeping its index in `visible` (selection
  // and the row refs are by that index).
  const sections = useMemo(() => {
    const out: { category: (typeof visible)[number]['category']; rows: { cmd: (typeof visible)[number]; index: number }[] }[] = [];
    visible.forEach((cmd, index) => {
      const last = out[out.length - 1];
      if (last && last.category === cmd.category) last.rows.push({ cmd, index });
      else out.push({ category: cmd.category, rows: [{ cmd, index }] });
    });
    return out;
  }, [visible]);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(timer);
  }, [expanded]);

  useEffect(() => {
    if (!scrollPendingRef.current) return;
    scrollPendingRef.current = false;
    const row = rowRefs.current[selected];
    const list = listRef.current;
    if (!row || !list) return;
    const r = row.getBoundingClientRect();
    const c = list.getBoundingClientRect();
    const stickyHeader = 28;
    if (r.top < c.top + stickyHeader) list.scrollTop -= c.top + stickyHeader - r.top;
    else if (r.bottom > c.bottom) list.scrollTop += r.bottom - c.bottom;
  }, [selected]);

  const current = visible[Math.min(selected, Math.max(0, visible.length - 1))];

  const pickRail = (key: RailKey) => {
    setQuery('');
    setRail(key);
    setSelected(0);
    listRef.current?.scrollTo({ top: 0 });
    inputRef.current?.focus({ preventScroll: true });
  };

  const toggleExpanded = () => {
    setExpanded((v) => {
      writeExpanded(!v);
      return !v;
    });
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(e)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      scrollPendingRef.current = true;
      setSelected((i) => Math.min(i + 1, visible.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      scrollPendingRef.current = true;
      setSelected((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (current && !lockFor(current, isModerator, isBroadcaster)) onPick(current);
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !query) {
      e.preventDefault();
      const idx = railItems.findIndex((r) => r.key === rail);
      const next = railItems[(idx + (e.key === 'ArrowRight' ? 1 : railItems.length - 1)) % railItems.length];
      pickRail(next.key);
    }
  };

  const railLabel = (category: Category) => {
    const entry = RAIL.find((r) => r.key === category);
    return entry ? t(entry.labelKey) : category;
  };
  const railBlurbKey =RAIL.find((r) => r.key === rail)?.blurbKey;
  const railBlurb = railBlurbKey ? t(railBlurbKey) : '';
  const grouped = q || rail === 'all';

  const searchBar = (
    <div className="relative z-10 flex items-center gap-2 border-b border-borderSubtle px-3 py-2.5">
      <Search size={14} className="flex-shrink-0 text-textMuted" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(0);
        }}
        onKeyDown={onKey}
        placeholder={t('command-menu-search-placeholder')}
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-textPrimary placeholder:text-textMuted focus:outline-none"
      />
      <Tooltip content={expanded ? t('command-menu-back-to-chat') : t('command-menu-more-room')} side="bottom">
        <button
          type="button"
          onClick={toggleExpanded}
          aria-label={expanded ? t('command-menu-shrink') : t('command-menu-expand')}
          className={`${GLAZE_PILL} flex h-6 w-6 items-center justify-center`}
        >
          {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </Tooltip>
      {expanded ? (
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common-close')}
          className={`${GLAZE_PILL} flex h-6 w-6 items-center justify-center`}
        >
          <X size={14} />
        </button>
      ) : (
        <kbd className={KBD}>ESC</kbd>
      )}
    </div>
  );

  const railColumn = (
    <div
      className={`relative flex flex-shrink-0 flex-col border-r border-borderSubtle py-2 ${
        expanded ? 'w-44 gap-0.5 px-2' : 'w-11 items-center gap-1'
      }`}
    >
      {railItems.map((r) => {
        const active = !q && rail === r.key;
        const Icon = r.icon;
        const count = r.key === 'all' ? commands.length : (counts.get(r.key) ?? 0);
        const button = (
          <button
            key={r.key}
            type="button"
            aria-pressed={active}
            onClick={() => pickRail(r.key)}
            className={`relative flex items-center rounded-lg transition-colors ${
              expanded ? 'h-8 w-full gap-2.5 px-2.5 text-left' : 'h-8 w-8 justify-center'
            } ${active ? 'text-accent' : 'text-textSecondary hover:bg-textPrimary/[0.05] hover:text-textPrimary'}`}
          >
            {active && (
              <motion.span
                layoutId="sn-command-rail-indicator"
                aria-hidden
                className={`absolute top-[calc(50%-9px)] h-[18px] w-[2px] rounded-full bg-accent ${
                  expanded ? '-left-2' : '-left-[7px]'
                }`}
                style={{ boxShadow: '0 0 10px color-mix(in srgb, var(--color-accent) 55%, transparent)' }}
                transition={{ type: 'spring', stiffness: 460, damping: 36, mass: 0.6 }}
              />
            )}
            <Icon size={16} className="flex-shrink-0" />
            {expanded && (
              <>
                <span className={`min-w-0 flex-1 truncate text-[12.5px] ${active ? 'text-textPrimary' : ''}`}>
                  {t(r.labelKey)}
                </span>
                <span className="text-[10.5px] tabular-nums text-textMuted">{count}</span>
              </>
            )}
          </button>
        );
        return expanded ? (
          button
        ) : (
          <Tooltip key={r.key} content={r.key === 'all' ? t(r.labelKey) : `${t(r.labelKey)} · ${count}`} side="right">
            {button}
          </Tooltip>
        );
      })}
    </div>
  );

  const list = (
    <div
      ref={listRef}
      className={`custom-scrollbar min-w-0 overflow-y-auto px-2 pb-2 ${expanded ? 'w-[300px] flex-shrink-0 border-r border-borderSubtle' : 'flex-1'}`}
    >
      {!q && <div className="px-2 pb-1 pt-2.5 text-[11px] leading-snug text-textSecondary">{railBlurb}</div>}
      {visible.length === 0 && (
        <div className="px-2 py-8 text-center text-[12px] text-textSecondary">
          {t('command-menu-empty')}
        </div>
      )}
      {sections.map((section) => (
        // One block per category, so its heading stays pinned while any of the
        // category's rows are on screen and the next heading then takes over.
        <div key={section.category}>
          {grouped && (
            <div
              className="sticky top-0 z-[1] -mx-2 mb-0.5 mt-1.5 px-4 py-1 text-[11px] font-semibold uppercase tracking-wider text-textSecondary backdrop-blur-md"
              // Rides the Glassiness slider like the panel under it: rows
              // scroll beneath this header, and at Glassiness 0 the blur is
              // stripped globally, so a fixed 88% would ghost them through.
              // Inside a flyout it takes the flyout's own fill instead.
              style={{
                background:
                  'var(--flyout-heading-fill, color-mix(in srgb, var(--color-background) calc(88% + (1 - var(--glass-strength)) * 12%), transparent))',
              }}
            >
              {railLabel(section.category)}
            </div>
          )}
          {section.rows.map(({ cmd, index }) => {
            const isSel = index === selected;
            const lock = lockFor(cmd, isModerator, isBroadcaster);
            const details = commandDetails(cmd, t);
            return (
              <div
                key={`${cmd.category}:${cmd.name}`}
                ref={(el) => {
                  rowRefs.current[index] = el;
                }}
                role="option"
                aria-selected={isSel}
                tabIndex={-1}
                onMouseEnter={() => setSelected(index)}
                onClick={() => (lock ? setSelected(index) : onPick(cmd))}
                className={`my-0.5 rounded-lg border px-3 py-2 transition-colors ${lock ? 'cursor-default' : 'cursor-pointer'} ${
                  isSel
                    ? 'border-transparent bg-textPrimary/[0.08]'
                    : 'border-transparent hover:bg-textPrimary/[0.06]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`min-w-0 flex-1 whitespace-normal break-words text-[13px] font-semibold leading-5 ${
                      lock ? 'text-textSecondary' : 'text-textPrimary'
                    }`}
                  >
                    {renderCommandUsage(cmd.usage)}
                  </span>
                  {lock && (
                    <span className="mt-0.5 inline-flex flex-shrink-0 items-center gap-1 rounded-md border border-warning/35 bg-warning/[0.06] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-textPrimary">
                      <Lock size={9} />
                      {t(lock.tagKey)}
                    </span>
                  )}
                  {!lock && cmd.local && (
                    <span className="mt-0.5 flex-shrink-0 rounded-md bg-textPrimary/[0.06] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-textSecondary">
                      StreamNook
                    </span>
                  )}
                </div>
                <div
                  className={`mt-0.5 text-[11.5px] leading-snug text-textSecondary ${expanded ? 'line-clamp-2' : ''}`}
                >
                  {commandDescription(cmd, t)}
                </div>
                {!expanded && (
                  <AnimatePresence initial={false}>
                    {isSel && (
                      <motion.div
                        key="more"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 flex flex-col gap-2 border-t border-borderSubtle pt-2">
                          {details && <div className="text-[11.5px] leading-snug text-textSecondary">{details}</div>}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-textSecondary">
                            <span>{t(WHO[cmd.category])}</span>
                            <span>{cmd.local ? t('command-menu-runs-local-short') : t('command-menu-sent-to-twitch-short')}</span>
                          </div>
                          {cmd.examples && cmd.examples.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {cmd.examples.map((ex) =>
                                lock ? (
                                  <code
                                    key={ex}
                                    className="rounded-md border border-borderSubtle px-2 py-1 font-mono text-[11px] text-textSecondary"
                                  >
                                    {ex}
                                  </code>
                                ) : (
                                  <Tooltip key={ex} content={t('command-menu-put-in-chat-box')} describe>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onInsertText(ex);
                                      }}
                                      className={`${GLAZE_PILL} h-6 px-2.5 font-mono text-[11px]`}
                                    >
                                      {ex}
                                    </button>
                                  </Tooltip>
                                ),
                              )}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 text-[10.5px] text-textSecondary">
                            {lock ? <Lock size={11} className="text-textSecondary" /> : <CornerDownLeft size={11} />}
                            <span>{lock ? t(lock.lineKey) : t('command-menu-enter-puts', { name: cmd.name })}</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  const currentLock = current ? lockFor(current, isModerator, isBroadcaster) : null;
  const currentDetails = current ? commandDetails(current, t) : undefined;
  const detail = current ? (
    <div className="custom-scrollbar flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-textSecondary">
            {railLabel(current.category)}
          </div>
          <div className="mt-1 whitespace-normal break-words text-[19px] font-semibold leading-7 text-textPrimary">
            {renderCommandUsage(current.usage)}
          </div>
        </div>
        {currentLock ? (
          <span className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-warning/35 bg-warning/[0.06] px-3 py-1.5 text-[11.5px] text-textPrimary">
            <Lock size={12} />
            {t(currentLock.lineKey)}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onPick(current)}
            className={`${ACCENT_BUTTON} inline-flex h-8 flex-shrink-0 items-center gap-2 px-3.5 !text-[12.5px]`}
            style={ACCENT_FILL}
          >
            <CornerDownLeft size={13} />
            {t('command-menu-put-in-box', { name: current.name })}
          </button>
        )}
      </div>
      <p className="text-[13px] leading-relaxed text-textPrimary">{commandDescription(current, t)}</p>
      {currentDetails && <p className="text-[12.5px] leading-relaxed text-textSecondary">{currentDetails}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
        <dt className="text-textMuted">{t('command-menu-who-label')}</dt>
        <dd className="text-textSecondary">{t(WHO[current.category])}</dd>
        <dt className="text-textMuted">{t('command-menu-where-label')}</dt>
        <dd className="text-textSecondary">
          {current.local ? t('command-menu-runs-local-long') : t('command-menu-sent-to-twitch-long')}
        </dd>
      </dl>
      {current.examples && current.examples.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-textSecondary">
            {currentLock ? t('command-menu-examples') : t('command-menu-try-one')}
          </div>
          {current.examples.map((ex) =>
            currentLock ? (
              <div key={ex} className="flex items-center gap-3 rounded-lg border border-borderSubtle px-3 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-textSecondary">{ex}</code>
              </div>
            ) : (
              <button
                key={ex}
                type="button"
                onClick={() => onInsertText(ex)}
                className={`${GLAZE_PILL} flex items-center justify-between gap-3 px-4 py-2 text-left`}
              >
                <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-textPrimary">{ex}</code>
                <span className="flex-shrink-0 text-[10.5px] text-textSecondary">{t('command-menu-insert')}</span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  ) : (
    <div className="flex flex-1 items-center justify-center px-6 text-center text-[12.5px] text-textSecondary">
      {t('command-menu-pick-prompt')}
    </div>
  );

  const footer = (
    <div className="flex items-center justify-between gap-2 border-t border-borderSubtle px-3 py-2 text-[10.5px] text-textSecondary">
      <span className="tabular-nums">
        {t(q ? 'command-menu-count-match' : 'command-menu-count', { count: visible.length })}
      </span>
      <span className="flex flex-shrink-0 items-center gap-1">
        <kbd className={KBD}>↑↓</kbd>
        <kbd className={KBD}>←→</kbd>
        <kbd className={KBD}>ENTER</kbd>
        {expanded && <kbd className={KBD}>ESC</kbd>}
      </span>
    </div>
  );

  if (expanded) {
    // A click on the dimmed backdrop shrinks back into the menu.
    return createPortal(
      <motion.div
        onMouseDown={(e) => {
          if (!panelRef.current?.contains(e.target as Node)) toggleExpanded();
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-[calc(var(--sn-z-over-player-lift,0)_+_200)] flex items-center justify-center bg-black/45 p-6"
      >
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal
          aria-label={t('command-menu-label')}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.98 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="glass-flyout rounded-xl !p-0 flex h-[min(680px,90vh)] w-[min(960px,96vw)] flex-col overflow-hidden"
        >
          {searchBar}
          <div className="flex min-h-0 flex-1">
            {railColumn}
            {list}
            {detail}
          </div>
          {footer}
        </motion.div>
      </motion.div>,
      document.body,
    );
  }

  return (
    <div ref={panelRef} role="region" aria-label={t('command-menu-label')} className="flex min-h-0 flex-1 flex-col">
      {searchBar}
      <div className="flex min-h-0 flex-1">
        {railColumn}
        {list}
      </div>
      {footer}
    </div>
  );
};
