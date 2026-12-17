import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CaretDown, Check, Plus } from 'phosphor-react';
import { Tooltip } from '../ui/Tooltip';
import { Toggle } from '../ui/Toggle';
import { ProviderMark } from '../ProviderLogo';
import { PROVIDERS, type ProviderId } from '../../types/providers';
import type { BlendCompanion, LinkSuggestion } from '../../hooks/useBlendCompanions';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

// The combined chat's one control in the chat header. A mark per linked
// platform took about 22px each, and with three the header truncated its own
// title to "Combi...", so the platforms now overlap like an avatar group in one
// fixed-size capsule and the per-platform switches live in its menu. Everything
// here presents: show/hide, link and suggestions call back into ChatWidget,
// which writes the link records in Rust as before.

export interface BlendSourceRow {
  source: BlendCompanion;
  /** In this streamer's feed right now. */
  included: boolean;
  /** Turned off for every channel in Settings; the switch is inert here. */
  offInSettings: boolean;
  /** Why the source is not delivering, when it is not. */
  error?: string;
}

/** The channel this chat panel is pointed at: one of the platform choices in
 *  "Chat from", beside the linked ones in `rows`. */
export interface BlendHome {
  provider: ProviderId;
  channel: string;
  channelName: string;
  /** Turned off for every channel in Settings, so it cannot be chosen here. */
  offInSettings: boolean;
}

/** The one platform whose chat the panel shows, or null for Combined. Same
 *  channel means same room, whatever the case a platform spells it in. */
type ChatFromPick = { provider: ProviderId; channel: string };
const isPick = (a: ChatFromPick | null, b: ChatFromPick) =>
  !!a && a.provider === b.provider && a.channel.toLowerCase() === b.channel.toLowerCase();

export function BlendSourcesButton({
  rows,
  home,
  chatFrom,
  onChooseChatFrom,
  suggestions,
  suggestionsUnseen,
  panelOpen,
  onToggle,
  onOpenSuggestions,
  onOpenEditor,
  onClosePanel,
}: {
  rows: BlendSourceRow[];
  home: BlendHome;
  /** The platform chosen in "Chat from"; null is Combined. */
  chatFrom: ChatFromPick | null;
  onChooseChatFrom: (source: ChatFromPick | null) => void;
  suggestions: LinkSuggestion[];
  suggestionsUnseen: boolean;
  /** The link editor or suggestions bar under the header is showing. */
  panelOpen: boolean;
  onToggle: (source: BlendCompanion) => void;
  onOpenSuggestions: () => void;
  onOpenEditor: () => void;
  onClosePanel: () => void;
}) {
  const t = useT();
  const fmt = useFormat();
  const [menuOpen, setMenuOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  // Under the button, kept inside the window. Measured as it opens.
  useLayoutEffect(() => {
    if (!menuOpen || !buttonRef.current) return;
    const r = buttonRef.current.getBoundingClientRect();
    const width = 248;
    setPlace({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), top: r.bottom + 6 });
  }, [menuOpen]);

  // Escape or a click outside the button and the menu closes it.
  const markInside = useOutsidePress(menuOpen, [menuRef, buttonRef], () => setMenuOpen(false));
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const found = suggestions.map((s) => s.candidate.provider);
  const label = chatFrom
    ? t('blend-sources-chat-from-platform', { platform: PROVIDERS[chatFrom.provider].label })
    : rows.length
    ? t('blend-sources-combined-list', { platforms: fmt.list(rows.map((r) => PROVIDERS[r.source.provider].label)) })
    : found.length
      ? t('blend-sources-take-a-look', { platforms: fmt.list(found.map((p) => PROVIDERS[p].label)) })
      : t('blend-sources-combine');

  const onClick = () => {
    // The bar under the header answers first: the same button puts it away.
    if (panelOpen) {
      onClosePanel();
      return;
    }
    // Nothing linked yet: straight to what there is to do.
    if (!rows.length) {
      if (found.length) onOpenSuggestions();
      else onOpenEditor();
      return;
    }
    setMenuOpen((o) => !o);
  };

  // One mark when the panel is a single platform's chat; otherwise every linked one.
  const marks: ProviderId[] = chatFrom ? [chatFrom.provider] : rows.length ? rows.map((r) => r.source.provider) : found;
  const dim = (p: ProviderId) => !chatFrom && rows.length > 0 && !rows.find((r) => r.source.provider === p)?.included;
  const choices = [
    { provider: home.provider, channel: home.channel, channelName: home.channelName, offInSettings: home.offInSettings },
    ...rows.map((r) => ({
      provider: r.source.provider,
      channel: r.source.channel,
      channelName: r.source.channelName,
      offInSettings: r.offInSettings,
    })),
  ];

  return (
    <>
      <Tooltip content={menuOpen || panelOpen ? t('common-close') : label} side="bottom">
        <button
          ref={buttonRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          aria-label={label}
          aria-haspopup={rows.length ? 'menu' : 'dialog'}
          aria-expanded={menuOpen || panelOpen}
          className={`chrome-glaze chrome-glaze--flat chat-header-capsule blend-sources pointer-events-auto shrink-0 ${
            menuOpen || panelOpen ? 'is-open' : ''
          }`}
        >
          <span className="blend-sources-marks">
            {marks.length === 0 && <Plus size={10} weight="bold" className="text-textSecondary" />}
            {marks.map((p) => (
              <span key={p} className={`blend-sources-mark ${dim(p) ? 'is-off' : ''}`}>
                <ProviderMark provider={p} size={10} />
              </span>
            ))}
          </span>
          {rows.length > 0 && <CaretDown size={9} weight="bold" className="mr-0.5 text-textMuted" aria-hidden />}
          {suggestionsUnseen && !panelOpen && <span className="blend-trigger-dot" aria-hidden />}
        </button>
      </Tooltip>
      {menuOpen &&
        place &&
        createPortal(
          // Out of the chat header, whose stacking would put it under the
          // pinned message and polls, and whose overflow would clip it.
          <div
            ref={menuRef}
            onPointerDownCapture={markInside}
            role="menu"
            aria-label={t('blend-sources-menu')}
            className="glass-flyout fixed z-[calc(var(--sn-z-over-player-lift,0)_+_70)] w-[248px] overflow-y-auto custom-scrollbar rounded-xl p-1.5"
            style={{
              left: place.left,
              top: place.top,
              maxHeight: Math.max(120, window.innerHeight - place.top - 8),
            }}
          >
            <div className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-textMuted">
              {t('blend-sources-chat-from')}
            </div>
            {/* One platform's own chat (read it, and send to it as your account
                there), or every linked chat together. Per streamer: it holds
                whichever of their platforms you watch. */}
            <button
              type="button"
              role="menuitemradio"
              aria-checked={!chatFrom}
              onClick={() => {
                onChooseChatFrom(null);
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06]"
            >
              <span className="flex shrink-0 items-center -space-x-[3px]">
                {choices.slice(0, 2).map((c) => (
                  <ProviderMark key={c.provider} provider={c.provider} size={10} />
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-textPrimary">{t('blend-sources-combined')}</span>
                <span className="block truncate text-[11px] text-textMuted">{t('blend-sources-combined-desc')}</span>
              </span>
              {!chatFrom && <Check size={13} weight="bold" className="shrink-0 text-accent" aria-hidden />}
            </button>
            {choices.map((c) => {
              const picked = isPick(chatFrom, c);
              return (
                <button
                  key={`${c.provider}:${c.channel}`}
                  type="button"
                  role="menuitemradio"
                  aria-checked={picked}
                  aria-disabled={c.offInSettings}
                  onClick={() => {
                    if (c.offInSettings) return;
                    onChooseChatFrom({ provider: c.provider, channel: c.channel });
                    setMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.06] ${
                    c.offInSettings ? 'opacity-60' : ''
                  }`}
                >
                  <ProviderMark provider={c.provider} size={14} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-textPrimary">{c.channelName}</span>
                    <span className="block truncate text-[11px] text-textMuted">
                      {c.offInSettings
                        ? t('blend-sources-off-in-settings', { platform: PROVIDERS[c.provider].label })
                        : t('blend-sources-chat-only', { platform: PROVIDERS[c.provider].label })}
                    </span>
                  </span>
                  {picked && <Check size={13} weight="bold" className="shrink-0 text-accent" aria-hidden />}
                </button>
              );
            })}
            {!chatFrom && (
              <div className="mt-1 border-t border-white/[0.06] px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-textMuted">
                {t('blend-sources-in-this-chat')}
              </div>
            )}
            {(chatFrom ? [] : rows).map((r) => {
              const meta = PROVIDERS[r.source.provider];
              return (
                <div
                  key={`${r.source.provider}:${r.source.channel}`}
                  role="menuitemcheckbox"
                  aria-checked={r.included}
                  aria-disabled={r.offInSettings}
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${r.offInSettings ? 'opacity-60' : ''}`}
                >
                  <ProviderMark provider={r.source.provider} size={14} className={r.included ? '' : 'opacity-40 grayscale'} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-textPrimary">{r.source.channelName}</span>
                    <span className={`block truncate text-[11px] ${r.error ? 'text-warning' : 'text-textMuted'}`}>
                      {r.offInSettings ? t('blend-sources-off-in-settings', { platform: meta.label }) : r.error ?? meta.label}
                    </span>
                  </span>
                  <Toggle enabled={r.included} onChange={() => !r.offInSettings && onToggle(r.source)} />
                </div>
              );
            })}
            {suggestions.length > 0 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSuggestions();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
              >
                {suggestions.map((s) => (
                  <ProviderMark key={s.candidate.provider} provider={s.candidate.provider} size={12} />
                ))}
                <span className="truncate">{t('blend-sources-also-streaming', { platforms: fmt.list(found.map((p) => PROVIDERS[p].label)) })}</span>
                {suggestionsUnseen && <span className="ml-auto h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent" aria-hidden />}
              </button>
            )}
            <div className="my-1 border-t border-white/[0.06]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenEditor();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
            >
              <Plus size={11} weight="bold" />
              {t('blend-sources-link-another')}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
