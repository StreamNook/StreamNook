// The customizable hotkey editor. Reads and writes through src/keybindings so the
// command palette and the global dispatcher reflect changes instantly.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, RotateCcw, Plus, X as XIcon, Lock } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { useAppStore } from '../../stores/AppStore';
import {
  getBindableCommands,
  getEffectiveBindings,
  canonicalToDisplay,
  addBinding,
  removeBinding,
  resetBinding,
  resetAllBindings,
  findConflicts,
  isCustomized,
  setRecordingKeybind,
  eventToChord,
  chordToCanonical,
  isModifierEvent,
  isCompleteChord,
} from '../../keybindings';
import type { BindableCommand, KeybindCategory, BindingConflict } from '../../keybindings';
import { commandDescription, commandLabel } from '../../keybindings/commands';
import { SettingsSection } from './_primitives';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { Rich } from '../../i18n/Rich';

// Keys the WebView / OS may intercept before the app sees them, so binding
// them is unreliable. We still allow it (the user may know their setup) but warn.
const DISCOURAGED_BINDINGS = new Set(['F12', 'F5', 'Ctrl+R', 'Ctrl+Shift+R', 'Ctrl+Shift+I']);

const CATEGORY_ORDER: { id: KeybindCategory; labelKey: string; descriptionKey: string }[] = [
  { id: 'Application', labelKey: 'keybindings-settings-category-application', descriptionKey: 'settings-desc-shortcuts-that-work-anywhere-in-d3ff' },
  { id: 'Navigation', labelKey: 'keybindings-settings-category-navigation', descriptionKey: 'settings-desc-jump-between-the-main-screens-8a4c' },
  { id: 'Player', labelKey: 'keybindings-settings-category-player', descriptionKey: 'settings-desc-control-playback-while-a-stream-f419' },
  { id: 'Moderation', labelKey: 'keybindings-settings-category-moderation', descriptionKey: 'settings-desc-act-on-chat-in-channels-aa9f' },
  { id: 'Chat', labelKey: 'keybindings-settings-category-chat', descriptionKey: 'settings-desc-shortcuts-inside-the-chat-box-da10' },
  { id: 'Multi-view', labelKey: 'keybindings-settings-category-multi-view', descriptionKey: 'settings-desc-shortcuts-inside-multichat-windows-these-02d4' },
];

export default function KeybindingsSettings() {
  const t = useT();
  // Subscribe to the override map so every row re-renders the instant a bind
  // changes (also picks up changes made from other windows via the broadcast).
  const overridesRaw = useAppStore((s) => s.settings.keybindings);
  const overrides = useMemo(() => overridesRaw ?? {}, [overridesRaw]);
  const [query, setQuery] = useState('');
  const [recordingFor, setRecordingFor] = useState<string | null>(null);

  const commands = useMemo(() => getBindableCommands(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => {
      const binds = getEffectiveBindings(cmd, overrides).map(canonicalToDisplay).join(' ').toLowerCase();
      return (
        commandLabel(cmd, t).toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        (commandDescription(cmd, t) ?? '').toLowerCase().includes(q) ||
        (cmd.keywords ?? '').toLowerCase().includes(q) ||
        binds.includes(q)
      );
    });
  }, [commands, query, overrides, t]);

  const byCategory = useMemo(() => {
    const map = new Map<KeybindCategory, BindableCommand[]>();
    for (const cmd of filtered) {
      const list = map.get(cmd.category) ?? [];
      list.push(cmd);
      map.set(cmd.category, list);
    }
    return map;
  }, [filtered]);

  const customizedCount = commands.filter((c) => isCustomized(c, overrides)).length;

  return (
    <div className="space-y-8">
      <Hero customizedCount={customizedCount} />

      <div className="relative">
        <Keyboard
          size={14}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('keybindings-settings-search-placeholder')}
          aria-label={t('keybindings-settings-search')}
          className="w-full rounded-lg border border-white/10 bg-black/30 py-2 pl-9 pr-9 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-textMuted hover:text-textPrimary"
            aria-label={t('common-clear-search')}
          >
            <XIcon size={13} />
          </button>
        )}
      </div>

      {CATEGORY_ORDER.map(({ id, labelKey, descriptionKey }) => {
        const list = byCategory.get(id);
        if (!list || list.length === 0) return null;
        return (
          <SettingsSection key={id} label={id} shownLabel={t(labelKey)} description={t(descriptionKey)} bare>
            <div className="settings-card hairline-y px-0">
              {list.map((cmd) => (
                <CommandRow
                  key={cmd.id}
                  cmd={cmd}
                  bindings={getEffectiveBindings(cmd, overrides)}
                  customized={isCustomized(cmd, overrides)}
                  recording={recordingFor === cmd.id}
                  onStartRecord={() => setRecordingFor(cmd.id)}
                  onStopRecord={() => setRecordingFor(null)}
                />
              ))}
            </div>
          </SettingsSection>
        );
      })}

      {filtered.length === 0 && (
        <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-10 text-center text-sm text-textMuted">
          {t('keybindings-settings-no-match', { query: query.trim() })}
        </div>
      )}
    </div>
  );
}

function Hero({ customizedCount }: { customizedCount: number }) {
  const t = useT();
  return (
    <div className="rounded-xl border border-white/5 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-5">
      <p className="text-sm leading-relaxed text-textSecondary">
        <Rich
          id="keybindings-settings-intro"
          tags={{
            kbd: (c) => <Kbd>{c}</Kbd>,
            b: (c) => <span className="font-medium text-textPrimary">{c}</span>,
          }}
        />
      </p>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (customizedCount === 0) return;
            if (confirm(t('keybindings-settings-reset-confirm'))) {
              void resetAllBindings();
            }
          }}
          disabled={customizedCount === 0}
          className="glass-button-secondary inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-textSecondary transition-colors enabled:hover:text-textPrimary disabled:opacity-40"
        >
          <RotateCcw size={14} /> {t('keybindings-settings-reset-all')}
        </button>
        {customizedCount > 0 && (
          <span className="text-[12px] text-textMuted">
            {t('keybindings-settings-customized', { count: customizedCount })}
          </span>
        )}
      </div>
    </div>
  );
}

interface CommandRowProps {
  cmd: BindableCommand;
  bindings: string[];
  customized: boolean;
  recording: boolean;
  onStartRecord: () => void;
  onStopRecord: () => void;
}

function CommandRow({
  cmd,
  bindings,
  customized,
  recording,
  onStartRecord,
  onStopRecord,
}: CommandRowProps) {
  const t = useT();
  const description = commandDescription(cmd, t);
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-textPrimary">{commandLabel(cmd, t)}</span>
          {cmd.reserved && (
            <span className="inline-flex items-center gap-1 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-textMuted">
              <Lock size={9} /> {t('keybindings-settings-reserved')}
            </span>
          )}
        </div>
        {description && (
          <div className="mt-0.5 text-[12px] leading-relaxed text-textMuted">{description}</div>
        )}
      </div>

      <div className="flex flex-shrink-0 flex-col items-end gap-2">
        {recording ? (
          <Recorder cmd={cmd} onDone={onStopRecord} />
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {bindings.length === 0 ? (
              <span className="text-[11px] italic text-textMuted">{t('keybindings-settings-not-bound')}</span>
            ) : (
              bindings.map((b) => (
                <span key={b} className="inline-flex items-center gap-1">
                  <KeyCombo chord={b} />
                  {!cmd.reserved && (
                    <button
                      type="button"
                      onClick={() => void removeBinding(cmd.id, b)}
                      className="rounded p-0.5 text-textMuted hover:text-rose-300"
                      aria-label={t('keybindings-settings-remove-aria', { key: canonicalToDisplay(b) })}
                    >
                      <XIcon size={11} />
                    </button>
                  )}
                </span>
              ))
            )}
            {!cmd.reserved && (
              <>
                <button
                  type="button"
                  onClick={onStartRecord}
                  className="inline-flex items-center gap-1 rounded-md border border-transparent bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-textSecondary shadow-[inset_1px_1px_0_0_rgba(255,255,255,0.10),inset_-1px_-1px_0_0_rgba(0,0,0,0.18)] transition-colors hover:bg-white/[0.07] hover:text-textPrimary"
                >
                  <Plus size={11} /> {t('common-add')}
                </button>
                {customized && (
                  <Tooltip content={t('keybindings-settings-reset-to-default')}>
                    <button
                      type="button"
                      onClick={() => void resetBinding(cmd.id)}
                      className="rounded p-1 text-textMuted hover:text-textPrimary"
                    >
                      <RotateCcw size={12} />
                    </button>
                  </Tooltip>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Recorder({ cmd, onDone }: { cmd: BindableCommand; onDone: () => void }) {
  const t = useT();
  const fmt = useFormat();
  const [pending, setPending] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<BindingConflict[]>([]);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  // While recording, take over the keyboard: tell the global dispatcher to
  // stand down and capture keys here. Esc cancels; the first complete chord
  // (modifiers + a real key) is captured for confirmation.
  useEffect(() => {
    setRecordingKeybind(true);
    (document.activeElement as HTMLElement | null)?.blur();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return; // let IME composition through
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        doneRef.current();
        return;
      }
      if (isModifierEvent(e)) return;
      const chord = eventToChord(e);
      if (!isCompleteChord(chord)) return;
      const canonical = chordToCanonical(chord);
      setPending(canonical);
      setConflicts(findConflicts(canonical, cmd.context, cmd.id));
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      setRecordingKeybind(false);
    };
  }, [cmd.id, cmd.context]);

  const save = () => {
    if (pending) void addBinding(cmd.id, pending);
    onDone();
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-2">
        <div className="flex min-w-[120px] items-center justify-center gap-1 rounded-md border border-accent/40 bg-accent/[0.06] px-3 py-1.5">
          {pending ? (
            <KeyCombo chord={pending} />
          ) : (
            <span className="text-[12px] font-medium text-textSecondary">{t('keybindings-settings-press-keys')}</span>
          )}
        </div>
        {pending && (
          <button
            type="button"
            onClick={save}
            className="rounded-md bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-background hover:bg-accent-hover"
          >
            {t('common-save')}
          </button>
        )}
        <button
          type="button"
          onClick={onDone}
          className="glass-button-secondary px-2.5 py-1.5 text-[11px] font-medium text-textSecondary hover:text-textPrimary"
        >
          {t('common-cancel')}
        </button>
      </div>
      {pending && conflicts.length > 0 && (
        <div className="max-w-[260px] text-right text-[11px] leading-snug text-amber-300/90">
          {t('keybindings-settings-conflict', { names: fmt.list(conflicts.map((c) => t.or(c.label, c.label))) })}
        </div>
      )}
      {pending && DISCOURAGED_BINDINGS.has(pending) && (
        <div className="max-w-[260px] text-right text-[11px] leading-snug text-amber-300/90">
          {t('keybindings-settings-discouraged')}
        </div>
      )}
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="sn-keycap">{children}</kbd>;
}

function KeyCombo({ chord }: { chord: string }) {
  const parts = chord.split('+');
  return (
    <span className="inline-flex items-center gap-1">
      {parts.map((p, i) => (
        <span key={`${p}-${i}`} className="inline-flex items-center gap-1">
          {i > 0 && <span className="text-[10px] text-textMuted">+</span>}
          <kbd className="sn-keycap">{p === 'Meta' ? '⌘' : p}</kbd>
        </span>
      ))}
    </span>
  );
}
