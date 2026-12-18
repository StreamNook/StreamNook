// One action of a rule: a Reply or a Post with its lines, or a Notify with its
// title, text and sound, plus the variables to insert and the live preview.
import { useRef, useState, type RefObject } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, Plus, Trash2, Volume2, X } from 'lucide-react';
import type { AutomationAction, AutomationFieldError, AutomationLine, AutomationPick, AutomationPlatform } from '../../../types';
import { errorAt, newElementId, newLine, type AutomationVariable } from '../../../utils/automations';
import { makeKey } from '../../../utils/providerKey';
import { useAppStore } from '../../../stores/AppStore';
import { BUILT_IN_SOUNDS, SOUND_LABELS, playSound } from '../../../utils/notificationSound';
import { openSystemNotifySettings, useSystemNotifyPermission } from '../../../utils/systemNotifyPermission';
import { IS_MAC, IS_MOBILE } from '../../../utils/platform';
import { Tooltip } from '../../ui/Tooltip';
import { InlineSlider } from '../../plugins/settingsPageKit';
import { ChannelPicker } from '../ChannelPicker';
import { isP2Action } from '../../../utils/automations';
import { ACTION_NAME_KEYS, ACTION_WORD_KEYS } from './labels';
import { P2ActionFields } from './P2Fields';
import { Disclosure, ErrorLine, Field, HINT, INPUT, MenuButton, QUIET_BUTTON, SELECT, SwitchLine, type MenuItem } from './parts';
import { useT } from '../../../i18n';

const MAX_LINES = 20;
const LINK_BUTTON =
  'inline-flex items-center gap-1.5 rounded-md px-0.5 text-[12.5px] font-medium text-accent-on-surface transition-opacity hover:opacity-80';

const PICKS: { value: AutomationPick; labelKey: string }[] = [
  { value: 'random', labelKey: 'action-editor-pick-random' },
  { value: 'shuffle', labelKey: 'action-editor-pick-shuffle' },
  { value: 'in_order', labelKey: 'action-editor-pick-in-order' },
];

type LinesAction = Extract<AutomationAction, { kind: 'reply' | 'send' }>;
type SendAction = Extract<AutomationAction, { kind: 'send' }>;
type NotifyAction = Extract<AutomationAction, { kind: 'notify' }>;

function LinesField({
  action,
  at,
  errors,
  lineRefs,
  onFocusLine,
  onChange,
}: {
  action: LinesAction;
  at: string;
  errors: readonly AutomationFieldError[];
  lineRefs: RefObject<Map<string, HTMLTextAreaElement>>;
  onFocusLine: (id: string) => void;
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  const setLines = (texts: AutomationLine[]) => onChange({ ...action, texts });
  const many = action.texts.length > 1;
  return (
    <Field
      label={many ? t('action-editor-messages') : t('action-editor-message')}
      hint={many ? t('action-editor-messages-hint') : undefined}
      error={errorAt(errors, `${at}.texts`)}
    >
      <div className="space-y-2">
        {action.texts.map((line, j) => {
          const lineError = errorAt(errors, `${at}.texts[${j}].text`);
          return (
            <div key={line.id} className="space-y-1">
              <div className="flex items-start gap-2">
                <textarea
                  ref={(el) => {
                    if (el) lineRefs.current.set(line.id, el);
                    else lineRefs.current.delete(line.id);
                  }}
                  value={line.text}
                  rows={2}
                  maxLength={500}
                  aria-label={many ? t('action-editor-message-n', { number: j + 1 }) : t('action-editor-message')}
                  onFocus={() => onFocusLine(line.id)}
                  onChange={(e) =>
                    setLines(action.texts.map((l) => (l.id === line.id ? { ...l, text: e.target.value } : l)))
                  }
                  placeholder={
                    action.kind === 'reply'
                      ? t('action-editor-line-placeholder-reply', { user: '{user}' })
                      : t('action-editor-line-placeholder-send')
                  }
                  className={`${INPUT} resize-y`}
                />
                {many && (
                  <button
                    type="button"
                    onClick={() => setLines(action.texts.filter((l) => l.id !== line.id))}
                    className="mt-1.5 rounded p-1 text-textMuted transition-colors hover:text-textPrimary"
                    aria-label={t('action-editor-remove-line')}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              {lineError && <p className="text-[12px] text-error">{lineError}</p>}
            </div>
          );
        })}
        {action.texts.length < MAX_LINES && (
          <button type="button" onClick={() => setLines([...action.texts, newLine()])} className={LINK_BUTTON}>
            <Plus size={14} />
            {t('action-editor-add-line')}
          </button>
        )}
      </div>
    </Field>
  );
}

function SendWhere({
  action,
  platform,
  onChange,
}: {
  action: SendAction;
  /** The platform the rule posts on: the other chat is on it. */
  platform: AutomationPlatform;
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  const to = action.to;
  return (
    <Field label={t('action-editor-where')}>
      <select
        value={to ? 'other' : 'here'}
        aria-label={t('action-editor-where')}
        onChange={(e) =>
          onChange({
            ...action,
            to: e.target.value === 'other' ? (to ?? { id: newElementId('c'), key: '', room_id: '', name: '' }) : null,
          })
        }
        className={SELECT}
      >
        <option value="here">{t('action-editor-where-here')}</option>
        <option value="other">{t('action-editor-where-other')}</option>
      </select>
      {to && (
        <div className="pt-1">
          <ChannelPicker
            login={to.name || undefined}
            label={t('action-editor-choose-chat')}
            providers={[platform]}
            onPick={(login, id, provider) =>
              onChange({
                ...action,
                to: {
                  id: to.id || newElementId('c'),
                  // Twitch's key is built in Rust; another platform's names it here.
                  key: provider === 'twitch' ? '' : makeKey(provider, login),
                  room_id: id,
                  name: login,
                },
              })
            }
          />
        </div>
      )}
    </Field>
  );
}

function NotifyFields({
  action,
  at,
  errors,
  onChange,
}: {
  action: NotifyAction;
  at: string;
  errors: readonly AutomationFieldError[];
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  const { permission, ask } = useSystemNotifyPermission();
  const customSounds = useAppStore((s) => s.settings.chat_highlights?.custom_sounds);
  const toggleSystem = () => {
    const next = !action.system;
    onChange({ ...action, system: next });
    // A Mac asks once, the first time a system notification is wanted.
    if (next && IS_MAC && permission === 'default') void ask();
  };
  return (
    <div className="space-y-3">
      <Field label={t('action-editor-title')} error={errorAt(errors, `${at}.title`)}>
        <input
          value={action.title}
          maxLength={100}
          aria-label={t('action-editor-title')}
          onChange={(e) => onChange({ ...action, title: e.target.value })}
          placeholder={t('action-editor-title-placeholder', { user: '{user}' })}
          className={INPUT}
        />
      </Field>
      <Field label={t('action-editor-text')} error={errorAt(errors, `${at}.body`)}>
        <textarea
          value={action.body}
          rows={2}
          maxLength={500}
          aria-label={t('action-editor-text')}
          onChange={(e) => onChange({ ...action, body: e.target.value })}
          placeholder="{message}"
          className={`${INPUT} resize-y`}
        />
      </Field>
      <SwitchLine
        label={t('action-editor-in-app')}
        description={t('action-editor-in-app-desc')}
        on={action.toast}
        onChange={() => onChange({ ...action, toast: !action.toast })}
      />
      {!IS_MOBILE && (
        <SwitchLine
          label={t('action-editor-system-notification')}
          description={t('action-editor-system-notification-desc')}
          on={action.system}
          onChange={toggleSystem}
        />
      )}
      {!IS_MOBILE && action.system && IS_MAC && permission === 'denied' && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-warning/30 bg-warning/5 py-2.5 pl-4 pr-3">
          <p className="text-[12px] leading-relaxed text-textSecondary">
            {t('action-editor-mac-notifications-off')}
          </p>
          <button
            type="button"
            onClick={openSystemNotifySettings}
            className="glass-button flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-textPrimary"
          >
            {t('action-editor-open-mac-settings')}
            <ExternalLink size={12} />
          </button>
        </div>
      )}
      <Field label={t('action-editor-sound')}>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={action.sound ?? ''}
            aria-label={t('action-editor-sound')}
            onChange={(e) => onChange({ ...action, sound: e.target.value === '' ? null : e.target.value })}
            className={SELECT}
          >
            <option value="">{t('common-none')}</option>
            {BUILT_IN_SOUNDS.map((id) => (
              <option key={id} value={id}>
                {SOUND_LABELS[id]}
              </option>
            ))}
            {(customSounds ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name || t('action-editor-custom-sound')}
              </option>
            ))}
          </select>
          {action.sound && (
            <button
              type="button"
              onClick={() => playSound(action.sound, Math.round(action.volume * 100))}
              className={QUIET_BUTTON}
            >
              <Volume2 size={13} />
              {t('action-editor-play')}
            </button>
          )}
        </div>
      </Field>
      {action.sound && (
        <Field label={t('action-editor-volume')}>
          <InlineSlider
            value={Math.round(action.volume * 100)}
            min={0}
            max={100}
            step={5}
            label={t('action-editor-volume')}
            format={(v) => `${v}%`}
            onChange={(v) => onChange({ ...action, volume: v / 100 })}
          />
        </Field>
      )}
    </div>
  );
}

type SpeakAction = Extract<AutomationAction, { kind: 'speak' }>;
type HighlightAction = Extract<AutomationAction, { kind: 'highlight' }>;

const MAX_SPEAK = 300;

const HIGHLIGHT_SWATCHES = ['#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#ef4444'];

function SpeakFields({
  action,
  at,
  errors,
  onChange,
}: {
  action: SpeakAction;
  at: string;
  errors: readonly AutomationFieldError[];
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  return (
    <>
      <Field label={t('action-editor-say')} hint={t('action-editor-say-hint')} error={errorAt(errors, `${at}.text`)}>
        <textarea
          value={action.text}
          rows={2}
          maxLength={MAX_SPEAK}
          aria-label={t('action-editor-say')}
          onChange={(e) => onChange({ ...action, text: e.target.value })}
          placeholder={t('action-editor-say-placeholder', { user: '{user}' })}
          className={`${INPUT} resize-y`}
        />
      </Field>
      <SwitchLine
        label={t('action-editor-speak-in-streamer-mode')}
        description={t('action-editor-speak-in-streamer-mode-desc')}
        on={action.on_stream}
        onChange={() => onChange({ ...action, on_stream: !action.on_stream })}
      />
    </>
  );
}

function HighlightFields({
  action,
  at,
  errors,
  onChange,
}: {
  action: HighlightAction;
  at: string;
  errors: readonly AutomationFieldError[];
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  const color = action.color.toLowerCase();
  const valid = /^#[0-9a-f]{6}$/.test(color);
  return (
    <Field label={t('action-editor-color')} hint={t('action-editor-color-hint')} error={errorAt(errors, `${at}.color`)}>
      <div className="flex flex-wrap items-center gap-2">
        {HIGHLIGHT_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={t('action-editor-color-swatch', { color: swatch })}
            aria-pressed={color === swatch}
            onClick={() => onChange({ ...action, color: swatch })}
            className={`h-6 w-6 rounded-full border transition-shadow ${
              color === swatch ? 'border-textPrimary ring-2 ring-inset ring-background' : 'border-borderSubtle'
            }`}
            style={{ backgroundColor: swatch }}
          />
        ))}
        <input
          type="color"
          value={valid ? color : '#f97316'}
          aria-label={t('action-editor-custom-color')}
          onChange={(e) => onChange({ ...action, color: e.target.value.toLowerCase() })}
          className="h-6 w-6 cursor-pointer overflow-hidden rounded-full border border-borderSubtle bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
        />
      </div>
    </Field>
  );
}

interface ActionEditorProps {
  action: AutomationAction;
  index: number;
  count: number;
  /** Badge rules post in your channel and never reply. */
  badgeRule: boolean;
  platform: AutomationPlatform;
  /** A Timer or Clock rule in your own channel: the command forms that need it are offered. */
  timedOwn: boolean;
  /** Every error of the rule; this picks its own by path. */
  errors: readonly AutomationFieldError[];
  variables: readonly AutomationVariable[];
  preview: string | null;
  onChange: (next: AutomationAction) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}

export function ActionEditor({
  action,
  index,
  count,
  badgeRule,
  timedOwn,
  platform,
  errors,
  variables,
  preview,
  onChange,
  onRemove,
  onMove,
}: ActionEditorProps) {
  const t = useT();
  const lineRefs = useRef(new Map<string, HTMLTextAreaElement>());
  const [focusLine, setFocusLine] = useState<string | null>(null);
  const at = `actions[${index}]`;
  const ownError = errorAt(errors, at);
  const shown = variables.filter((v) => badgeRule || v.scope !== 'badge');

  // A variable goes where the caret was in the line last typed in (the first
  // line before any), or at the end of a Notify's text.
  const insert = (name: string) => {
    const token = `{${name}}`;
    if (isP2Action(action)) return;
    if (action.kind === 'notify') {
      onChange({ ...action, body: `${action.body}${token}` });
      return;
    }
    if (action.kind === 'speak') {
      onChange({ ...action, text: `${action.text}${token}` });
      return;
    }
    if (action.kind === 'highlight') return;
    const lineId = focusLine && action.texts.some((l) => l.id === focusLine) ? focusLine : action.texts[0]?.id;
    const line = action.texts.find((l) => l.id === lineId);
    if (!line) return;
    const el = lineRefs.current.get(line.id);
    const start = el?.selectionStart ?? line.text.length;
    const end = el?.selectionEnd ?? start;
    const text = `${line.text.slice(0, start)}${token}${line.text.slice(end)}`;
    onChange({ ...action, texts: action.texts.map((l) => (l.id === line.id ? { ...l, text } : l)) });
  };

  const menu: MenuItem[] = [
    { id: 'up', label: t('common-move-up'), icon: ArrowUp, disabled: index === 0, onSelect: () => onMove(-1) },
    { id: 'down', label: t('common-move-down'), icon: ArrowDown, disabled: index === count - 1, onSelect: () => onMove(1) },
    { id: 'remove', label: t('action-editor-remove-step'), icon: Trash2, danger: true, disabled: count === 1, onSelect: onRemove },
  ];

  return (
    <div className="space-y-3.5 rounded-lg bg-textPrimary/[0.045] p-3.5 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-text-primary)_6%,transparent)]">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-textPrimary/[0.08] text-[11.5px] font-semibold tabular-nums text-textSecondary">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-textPrimary">{t(ACTION_NAME_KEYS[action.kind])}</span>
        <MenuButton label={t('action-editor-step-options', { number: index + 1 })} items={menu} />
      </div>
      {ownError && <ErrorLine>{ownError}</ErrorLine>}

      {action.kind === 'notify' ? (
        <NotifyFields action={action} at={at} errors={errors} onChange={onChange} />
      ) : action.kind === 'speak' ? (
        <SpeakFields action={action} at={at} errors={errors} onChange={onChange} />
      ) : action.kind === 'highlight' ? (
        <HighlightFields action={action} at={at} errors={errors} onChange={onChange} />
      ) : isP2Action(action) ? (
        <P2ActionFields
          action={action}
          at={at}
          errors={errors}
          timedOwn={timedOwn}
          onChange={onChange}
        />
      ) : (
        <>
          {action.kind === 'send' && !badgeRule && <SendWhere action={action} platform={platform} onChange={onChange} />}
          <LinesField
            action={action}
            at={at}
            errors={errors}
            lineRefs={lineRefs}
            onFocusLine={setFocusLine}
            onChange={onChange}
          />
          {action.texts.length > 1 && (
            <Field label={t('action-editor-pick')}>
              <select
                value={action.pick}
                aria-label={t('action-editor-pick')}
                onChange={(e) => onChange({ ...action, pick: e.target.value as AutomationPick })}
                className={SELECT}
              >
                {PICKS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {t(p.labelKey)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {action.kind === 'reply' && (
            <SwitchLine
              label={t('action-editor-reply-in-thread')}
              description={t('action-editor-reply-in-thread-desc')}
              on={action.thread}
              onChange={() => onChange({ ...action, thread: !action.thread })}
            />
          )}
        </>
      )}

      {shown.length > 0 && !isP2Action(action) && action.kind !== 'highlight' && (
        <Disclosure label={t('action-editor-insert-variable')}>
          <div className="flex flex-wrap gap-1.5">
            {shown.map((v) => (
              <Tooltip
                key={v.names[0]}
                content={
                  <span className="block max-w-[32ch] text-left leading-relaxed">
                    <span className="block">{v.value}</span>
                    <span className="block text-textMuted">{v.allowed}</span>
                  </span>
                }
              >
                <button
                  type="button"
                  // Keeps the line's caret where it was.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insert(v.names[0])}
                  className="rounded-md border border-borderSubtle bg-background/40 px-1.5 py-0.5 font-mono text-[11.5px] text-textSecondary transition-colors hover:text-textPrimary"
                >
                  {`{${v.names[0]}}`}
                </button>
              </Tooltip>
            ))}
          </div>
          <p className={HINT}>{t('action-editor-variable-hint')}</p>
        </Disclosure>
      )}

      {preview && (
        <p className="flex items-start gap-2 border-t border-textPrimary/[0.07] pt-3 text-[12.5px] leading-relaxed text-textSecondary">
          <Eye size={14} className="mt-[3px] shrink-0 text-textMuted" aria-hidden />
          <span className="min-w-0">
            <span className="mr-1.5">{t(ACTION_WORD_KEYS[action.kind])}</span>
            <span className="text-textPrimary">{preview}</span>
          </span>
        </p>
      )}
    </div>
  );
}
