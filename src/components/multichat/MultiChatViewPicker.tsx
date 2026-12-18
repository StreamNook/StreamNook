// The MultiChat title bar's View menu: how the chats are shown, in one place.
//
// It replaces a row of seven unlabeled toggles (@, two circles, four column
// glyphs, a split glyph) that a new window's 402 px could not hold: the row
// pushed the window's own minimize / maximize / close buttons out of the
// window. One button with a named, described menu fits every width and says
// what each choice does, the same way MultiNook's Layout menu does.
//
// The choices are one radio group: a layout (Tabs, Columns, Custom splits) or
// a single merged feed (Blended, Mentions). Picking the one already shown
// keeps it; leaving a feed is picking a layout.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Check, Lock, ShieldCheck } from 'lucide-react';
import { ArrowLineLeft, ArrowsDownUp, Broadcast, Browsers, ChatText, House } from 'phosphor-react';
import { Tooltip } from '../ui/Tooltip';
import { Toggle } from '../ui/Toggle';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import type { MultiChatView } from './multiChatView';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

export type { MultiChatView };
type ColumnCount = 2 | 3 | 4;

/** A rectangle split into `cols` equal columns, sized to sit beside 17 px
 *  lucide glyphs. The stroke is a shade under lucide's effective weight,
 *  because a pure rectangle reads heavier than an open-path glyph. */
export function ColumnsIcon({ cols }: { cols: number }) {
  const width = 17;
  const height = 13;
  const colWidth = width / cols;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden>
      <rect x="0.5" y="0.5" width={width - 1} height={height - 1} rx="1.5" stroke="currentColor" strokeWidth="1.25" />
      {Array.from({ length: cols - 1 }, (_, i) => (
        <line
          key={i}
          x1={(i + 1) * colWidth}
          y1="0.5"
          x2={(i + 1) * colWidth}
          y2={height - 0.5}
          stroke="currentColor"
          strokeWidth="1.25"
        />
      ))}
    </svg>
  );
}

function SplitsIcon() {
  return (
    <svg className="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M11 3v18M11 13h10" />
    </svg>
  );
}

function BlendIcon() {
  return (
    <svg className="h-[17px] w-[17px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
      <circle cx="9" cy="12" r="6" />
      <circle cx="15" cy="12" r="6" />
    </svg>
  );
}

function MentionsIcon() {
  return (
    <span className="flex h-[17px] w-[17px] items-center justify-center text-[15px] font-bold leading-none" aria-hidden>
      @
    </span>
  );
}

function ViewIcon({ view, columns }: { view: MultiChatView; columns: ColumnCount }) {
  if (view === 'columns') return <ColumnsIcon cols={columns} />;
  if (view === 'splits') return <SplitsIcon />;
  if (view === 'blend') return <BlendIcon />;
  if (view === 'mentions') return <MentionsIcon />;
  if (view === 'modroom') return <Lock size={15} aria-hidden />;
  return <ColumnsIcon cols={1} />;
}

const MENU_WIDTH = 320;
const MENU_MARGIN = 8;

const VIEW_NAME_KEY: Record<MultiChatView, string> = {
  tabs: 'multi-chat-view-picker-tabs',
  columns: 'multi-chat-view-picker-columns',
  splits: 'multi-chat-view-picker-splits',
  blend: 'multi-chat-view-picker-blend',
  mentions: 'multi-chat-view-picker-inbox',
  modroom: 'multi-chat-view-picker-mod-room',
};

interface ViewRowProps {
  icon: ReactNode;
  label: string;
  detail: string;
  on: boolean;
  onPick: () => void;
  /** Extra controls on the row's right (the column counts). */
  accessory?: ReactNode;
}

function ViewRow({ icon, label, detail, on, onPick, accessory }: ViewRowProps) {
  return (
    <div
      className={`flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors ${
        on ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]'
      }`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={onPick}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <span
          className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.05] ${
            on ? 'text-accent' : 'text-textSecondary'
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[13px] font-medium leading-5 ${on ? 'text-textPrimary' : 'text-textSecondary'}`}>
            {label}
          </span>
          <span className="block text-[12px] leading-4 text-textMuted">{detail}</span>
        </span>
      </button>
      {accessory}
      {/* The check keeps its slot when off, so a row never shifts as the pick moves. */}
      <Check size={15} strokeWidth={2.5} className={`flex-shrink-0 text-accent ${on ? '' : 'invisible'}`} aria-hidden />
    </div>
  );
}

interface PanelRowProps {
  icon: ReactNode;
  label: string;
  detail: string;
  on: boolean;
  onToggle: () => void;
}

function PanelRow({ icon, label, detail, on, onToggle }: PanelRowProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg px-2.5 py-2">
      <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.05] ${on ? 'text-accent' : 'text-textSecondary'}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium leading-5 text-textSecondary">{label}</span>
        <span className="block text-[12px] leading-4 text-textMuted">{detail}</span>
      </span>
      <Toggle enabled={on} onChange={onToggle} ariaLabel={label} />
    </div>
  );
}

/** The panel switches a narrow window moves out of the title bar. */
export interface ViewPanels {
  modLogs: boolean;
  activity: boolean;
  onToggleModLogs: () => void;
  onToggleActivity: () => void;
}

/** One thing to do with the window, for a title bar too narrow for its button. */
export interface ViewAction {
  id: 'main' | 'restore' | 'window' | 'live';
  label: string;
  detail: string;
  onPick: () => void;
}

const ACTION_ICON: Record<ViewAction['id'], ReactNode> = {
  main: <House size={17} aria-hidden />,
  restore: <ArrowLineLeft size={17} aria-hidden />,
  window: <Browsers size={17} aria-hidden />,
  live: <Broadcast size={17} aria-hidden />,
};

function ActionButton({ action, onPick }: { action: ViewAction; onPick: () => void }) {
  return (
    <Tooltip content={action.detail} side="top" delay={400} describe>
      <button
        type="button"
        onClick={onPick}
        className="flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
      >
        <span className="flex-shrink-0">{ACTION_ICON[action.id]}</span>
        <span className="min-w-0 truncate">{action.label}</span>
      </button>
    </Tooltip>
  );
}

export interface ViewModRoom {
  unread: number;
  mentions: number;
  channelCount: number;
  onPick: () => void;
}

export interface ViewSplitTools {
  sharedInput: boolean;
  syncScroll: boolean;
  onToggleSharedInput: () => void;
  onToggleSyncScroll: () => void;
}

interface MultiChatViewPickerProps {
  view: MultiChatView;
  /** The column count Columns uses (the last one picked when not in Columns). */
  columns: ColumnCount;
  chatCount: number;
  onTabs: () => void;
  onColumns: (count: ColumnCount) => void;
  onSplits: () => void;
  onBlend: () => void;
  onMentions: () => void;
  modRoom?: ViewModRoom;
  splitTools?: ViewSplitTools;
  /** Set on a narrow window, whose title bar has no room for the panel buttons. */
  panels?: ViewPanels;
  /** Total live viewers, shown in the header when the title bar's own viewer
   *  count has no room (a narrow window); null hides it. */
  watching?: number | null;
  /** Window actions the title bar has no room for. */
  actions?: ViewAction[];
}

export default function MultiChatViewPicker({
  view,
  columns,
  chatCount,
  onTabs,
  onColumns,
  onSplits,
  onBlend,
  onMentions,
  modRoom,
  splitTools,
  panels,
  watching = null,
  actions,
}: MultiChatViewPickerProps) {
  const t = useT();
  const fmt = useFormat();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  // The menu is portaled out but stays inside the wrapper in React.
  const markInside = useOutsidePress(open, [wrapRef], () => setOpen(false));

  // Hang the menu under the button, right edges lined up, and slide it back
  // inside the window when that would run past its left edge (on a narrow
  // window the button sits near the left).
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(MENU_WIDTH, window.innerWidth - 2 * MENU_MARGIN);
      const left = Math.min(Math.max(MENU_MARGIN, r.right - width), window.innerWidth - width - MENU_MARGIN);
      setPos({ top: r.bottom + 8, left, width });
    };
    place();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    window.addEventListener('resize', place);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  const showModUnread = !!modRoom && view !== 'modroom' && modRoom.unread > 0;
  const unreadSummary = showModUnread
    ? modRoom.mentions > 0
      ? t('multi-chat-view-picker-unread-mentions', { unread: modRoom.unread, mentions: modRoom.mentions })
      : t('multi-chat-view-picker-unread', { unread: modRoom.unread })
    : null;
  const triggerLabel = unreadSummary
    ? t('multi-chat-view-picker-trigger-unread', { name: t(VIEW_NAME_KEY[view]), summary: unreadSummary })
    : t('multi-chat-view-picker-trigger', { name: t(VIEW_NAME_KEY[view]) });

  return (
    <div ref={wrapRef} onPointerDownCapture={markInside} className="chrome-glaze chrome-glaze--flat titlebar-icon-group" data-tauri-drag-region="false">
      <Tooltip content={triggerLabel} delay={200} disabled={open}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={triggerLabel}
          data-tauri-drag-region="false"
          className={`titlebar-icon-btn relative gap-1 ${open ? 'is-active' : ''}`}
        >
          <ViewIcon view={view} columns={columns} />
          <svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" className="opacity-60" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
          {showModUnread && (
            <span
              className={`pointer-events-none absolute -right-0.5 -top-0.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none tabular-nums ${
                modRoom.mentions > 0 ? 'bg-red-500 text-white' : 'bg-accent-on-surface text-background'
              }`}
              aria-hidden
            >
              {modRoom.unread > 9 ? '9+' : modRoom.unread}
            </span>
          )}
        </button>
      </Tooltip>

      {open && pos && createPortal(
        <div
          role="dialog"
          aria-label={t('multi-chat-view-picker-view')}
          className="glass-flyout fixed z-[1001] overflow-y-auto scrollbar-thin !p-2"
          style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: `calc(100vh - ${pos.top + MENU_MARGIN}px)` }}
        >
          <div className="flex items-baseline justify-between px-2.5 pb-1 pt-1">
            <p className="text-[13px] font-semibold text-textPrimary">{t('multi-chat-view-picker-view')}</p>
            <span className="flex items-center gap-1.5 text-[12px] tabular-nums text-textMuted">
              {t('multi-chat-view-picker-chat-count', { count: chatCount })}
              {watching != null && (
                <>
                  <span aria-hidden>·</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />
                  {t('multi-chat-view-picker-watching', { shown: fmt.number(watching) })}
                </>
              )}
            </span>
          </div>

          <div role="radiogroup" aria-label={t('multi-chat-view-picker-view')}>
            <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-textMuted">{t('multi-chat-view-picker-layout')}</p>
            <ViewRow
              icon={<ColumnsIcon cols={1} />}
              label={t('multi-chat-view-picker-tabs')}
              detail={t('multi-chat-view-picker-tabs-detail')}
              on={view === 'tabs'}
              onPick={pick(onTabs)}
            />
            <ViewRow
              icon={<ColumnsIcon cols={columns} />}
              label={t('multi-chat-view-picker-columns')}
              detail={t('multi-chat-view-picker-columns-detail')}
              on={view === 'columns'}
              onPick={pick(() => onColumns(columns))}
              accessory={
                <span className="flex flex-shrink-0 items-center gap-1" role="group" aria-label={t('multi-chat-view-picker-column-count')}>
                  {([2, 3, 4] as const).map((n) => {
                    const chosen = view === 'columns' && columns === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={pick(() => onColumns(n))}
                        aria-pressed={chosen}
                        aria-label={t('multi-chat-view-picker-n-columns', { count: n })}
                        className={`h-7 w-7 rounded-md text-[12px] font-semibold tabular-nums transition-colors ${
                          chosen
                            ? 'bg-accent/20 text-accent'
                            : 'bg-white/[0.05] text-textSecondary hover:bg-white/[0.1] hover:text-textPrimary'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </span>
              }
            />
            <ViewRow
              icon={<SplitsIcon />}
              label={t('multi-chat-view-picker-splits')}
              detail={t('multi-chat-view-picker-splits-detail')}
              on={view === 'splits'}
              onPick={pick(onSplits)}
            />

            <div className="mx-2.5 my-2 h-px bg-white/[0.06]" />

            <p className="px-2.5 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-textMuted">{t('multi-chat-view-picker-one-feed')}</p>
            <ViewRow
              icon={<BlendIcon />}
              label={t('multi-chat-view-picker-blend')}
              detail={t('multi-chat-view-picker-blend-detail')}
              on={view === 'blend'}
              onPick={pick(onBlend)}
            />
            <ViewRow
              icon={<MentionsIcon />}
              label={t('multi-chat-view-picker-inbox')}
              detail={t('multi-chat-view-picker-inbox-detail')}
              on={view === 'mentions'}
              onPick={pick(onMentions)}
            />
            {modRoom && (
              <ViewRow
                icon={<Lock size={15} aria-hidden />}
                label={t('multi-chat-view-picker-mod-room')}
                detail={
                  modRoom.channelCount > 1
                    ? t('multi-chat-view-picker-mod-room-detail-many', { count: modRoom.channelCount })
                    : t('multi-chat-view-picker-mod-room-detail')
                }
                on={view === 'modroom'}
                onPick={pick(modRoom.onPick)}
                accessory={
                  showModUnread ? (
                    <span
                      className={`inline-flex min-w-[18px] flex-shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                        modRoom.mentions > 0
                          ? 'bg-red-500 text-white'
                          : 'bg-accent-on-surface/15 text-accent-on-surface'
                      }`}
                      aria-hidden
                    >
                      {modRoom.unread > 9 ? '9+' : modRoom.unread}
                    </span>
                  ) : undefined
                }
              />
            )}
          </div>

          {splitTools && (
            <>
              <div className="mx-2.5 my-2 h-px bg-white/[0.06]" />
              <p className="px-2.5 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-textMuted">{t('multi-chat-view-picker-split-tools')}</p>
              <PanelRow
                icon={<ChatText size={17} aria-hidden />}
                label={t('multi-chat-view-picker-shared-composer')}
                detail={t('multi-chat-view-picker-shared-composer-detail')}
                on={splitTools.sharedInput}
                onToggle={splitTools.onToggleSharedInput}
              />
              <PanelRow
                icon={<ArrowsDownUp size={17} aria-hidden />}
                label={t('multi-chat-view-picker-sync-scroll')}
                detail={t('multi-chat-view-picker-sync-scroll-detail')}
                on={splitTools.syncScroll}
                onToggle={splitTools.onToggleSyncScroll}
              />
            </>
          )}

          {panels && (
            <>
              <div className="mx-2.5 my-2 h-px bg-white/[0.06]" />
              <p className="px-2.5 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-textMuted">{t('multi-chat-view-picker-panels')}</p>
              <PanelRow
                icon={<ShieldCheck size={17} />}
                label={t('multi-chat-view-picker-mod-logs')}
                detail={t('multi-chat-view-picker-mod-logs-detail')}
                on={panels.modLogs}
                onToggle={panels.onToggleModLogs}
              />
              <PanelRow
                icon={<Activity size={17} />}
                label={t('multi-chat-view-picker-activity')}
                detail={t('multi-chat-view-picker-activity-detail')}
                on={panels.activity}
                onToggle={panels.onToggleActivity}
              />
            </>
          )}

          {actions && actions.length > 0 && (
            <>
              <div className="mx-2.5 my-2 h-px bg-white/[0.06]" />
              <p className="px-2.5 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-textMuted">{t('multi-chat-view-picker-window')}</p>
              <div className="grid grid-cols-2 gap-0.5">
                {actions.map((a) => (
                  <ActionButton key={a.id} action={a} onPick={pick(a.onPick)} />
                ))}
              </div>
            </>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
