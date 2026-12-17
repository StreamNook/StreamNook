// The P2 editor surfaces: the whisper, timer, clock, uptime and delay
// triggers, the expression and each P2 action's fields (the Add a step menu
// offers them, from `offeredP2Actions`). Rust checks every field; this only
// asks and shows its errors.
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Minus, Plus } from 'lucide-react';
import type {
  AutomationAction,
  AutomationFieldError,
  AutomationTrigger,
  AutomationWeekday,
  AutomationWhisperTarget,
} from '../../../types';
import { SwitchList } from '../_primitives';
import { IS_MOBILE } from '../../../utils/platform';
import {
  COMMAND_FORMS,
  errorAt,
  errorText,
  joinCommand,
  nextTimeout,
  shownArgument,
  splitCommand,
  timeoutWords,
  type P2Action,
} from '../../../utils/automations';
import { ChannelPicker } from '../ChannelPicker';
import { ANNOUNCE_COLORS } from './labels';
import { Field, HINT, INPUT, NumberField, QUIET_BUTTON, RowField, SELECT, SwitchLine } from './parts';
import { useT } from '../../../i18n';

/** A stepper end inside the joined timeout control. */
const STEP_BUTTON = `inline-flex items-center justify-center text-textSecondary transition-colors hover:text-textPrimary ${
  IS_MOBILE ? 'p-2.5' : 'h-8 w-8 p-0'
}`;

type P2Trigger = Extract<AutomationTrigger, { kind: 'whisper' | 'timer' | 'clock' | 'uptime' | 'delay' }>;

export const isP2Trigger = (t: AutomationTrigger): t is P2Trigger =>
  t.kind === 'whisper' || t.kind === 'timer' || t.kind === 'clock' || t.kind === 'uptime' || t.kind === 'delay';

/** The When fields of a whisper or timed trigger. */
export function P2TriggerFields({
  when,
  errors,
  onChange,
}: {
  when: P2Trigger;
  errors: readonly AutomationFieldError[];
  onChange: (next: AutomationTrigger) => void;
}) {
  const t = useT();
  switch (when.kind) {
    case 'whisper':
      return (
        <>
          <Field label={t('p2-fields-words')} hint={t('p2-fields-words-hint')} error={errorAt(errors, 'when.text.pattern')}>
            <input
              value={when.text?.pattern ?? ''}
              maxLength={200}
              aria-label={t('p2-fields-words')}
              spellCheck={false}
              onChange={(e) =>
                onChange({
                  ...when,
                  text: e.target.value === '' ? null : { mode: when.text?.mode ?? 'contains', pattern: e.target.value, case_sensitive: false },
                })
              }
              className={INPUT}
            />
          </Field>
          <p className={HINT}>{t('p2-fields-whisper-note')}</p>
        </>
      );
    case 'timer':
      return (
        <>
          <RowField label={t('p2-fields-every')} error={errorAt(errors, 'when.every_seconds')}>
            <NumberField
              value={Math.round(when.every_seconds / 60)}
              min={5}
              max={720}
              label={t('p2-fields-minutes')}
              suffix={t('p2-fields-minutes-unit')}
              onChange={(v) => onChange({ ...when, every_seconds: v * 60 })}
            />
          </RowField>
          <RowField label={t('p2-fields-only-after')} hint={t('p2-fields-only-after-hint')} error={errorAt(errors, 'when.min_messages')}>
            <NumberField
              value={when.min_messages}
              min={0}
              max={1000}
              label={t('p2-fields-messages')}
              suffix={t('p2-fields-messages-unit')}
              onChange={(v) => onChange({ ...when, min_messages: v })}
            />
          </RowField>
        </>
      );
    case 'clock':
      return (
        <>
          <RowField label={t('p2-fields-at')} error={errorAt(errors, 'when.at')}>
            <input type="time" value={when.at} aria-label={t('p2-fields-at')} onChange={(e) => onChange({ ...when, at: e.target.value })} className={SELECT} />
          </RowField>
          <Field label={t('p2-fields-days')} hint={t('p2-fields-days-hint')}>
            <SwitchList
              items={[
                { id: 'mon', label: 'Monday' },
                { id: 'tue', label: 'Tuesday' },
                { id: 'wed', label: 'Wednesday' },
                { id: 'thu', label: 'Thursday' },
                { id: 'fri', label: 'Friday' },
                { id: 'sat', label: 'Saturday' },
                { id: 'sun', label: 'Sunday' },
              ]}
              isOn={(id) => when.days.includes(id as AutomationWeekday)}
              onToggle={(id) => {
                const day = id as AutomationWeekday;
                onChange({ ...when, days: when.days.includes(day) ? when.days.filter((d) => d !== day) : [...when.days, day] });
              }}
            />
          </Field>
        </>
      );
    case 'uptime':
      return (
        <>
          <RowField label={t('p2-fields-stream-reaches')} error={errorAt(errors, 'when.seconds')}>
            <NumberField
              value={Math.round(when.seconds / 60)}
              min={1}
              max={2880}
              label={t('p2-fields-minutes')}
              suffix={t('p2-fields-minutes-unit')}
              onChange={(v) => onChange({ ...when, seconds: v * 60 })}
            />
          </RowField>
          <p className={HINT}>{t('p2-fields-uptime-note')}</p>
        </>
      );
    case 'delay':
      return (
        <RowField label={t('p2-fields-after-chat-opens')} error={errorAt(errors, 'when.seconds')}>
          <NumberField
            value={when.seconds}
            min={1}
            max={172800}
            label={t('p2-fields-seconds')}
            suffix={t('p2-fields-seconds-unit')}
            onChange={(v) => onChange({ ...when, seconds: v })}
          />
        </RowField>
      );
  }
}

/** The saved-filter expression, a plain text field with Rust's errors. */
export function ExpressionField({
  value,
  errors,
  onChange,
}: {
  value: string | null;
  errors: readonly AutomationFieldError[];
  onChange: (next: string | null) => void;
}) {
  const t = useT();
  return (
    <Field
      label={t('p2-fields-expression')}
      hint={t('p2-fields-expression-hint', { example: 'author.subbed && message.length > 20' })}
      error={errorAt(errors, 'only_if.expression')}
    >
      <input
        value={value ?? ''}
        maxLength={500}
        aria-label={t('p2-fields-expression')}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
        className={INPUT}
      />
    </Field>
  );
}

interface Person {
  user_id: string;
  login: string;
  name: string;
}

/** People you have whispered with, from Rust (`knows`). */
function usePeople(): Person[] | null {
  const [people, setPeople] = useState<Person[] | null>(null);
  useEffect(() => {
    let live = true;
    invoke<Person[]>('automations_whisper_people')
      .then((rows) => live && setPeople(rows))
      .catch(() => live && setPeople([]));
    return () => {
      live = false;
    };
  }, []);
  return people;
}

function CommandFields({
  action,
  at,
  errors,
  timedOwn,
  onChange,
}: {
  action: Extract<P2Action, { kind: 'command' }>;
  at: string;
  errors: readonly AutomationFieldError[];
  timedOwn: boolean;
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  const [word, arg] = splitCommand(action.line);
  const form = COMMAND_FORMS.find((f) => f.word === word) ?? COMMAND_FORMS[0];
  const forms = COMMAND_FORMS.filter((f) => timedOwn || !f.own_timed_only);
  // The stored line is trimmed, so the field keeps what was typed for this command word itself.
  const [typed, setTyped] = useState<{ word: string; text: string } | null>(null);
  const set = (w: string, a: string) => onChange({ ...action, line: joinCommand(w, a) });

  // /setgame is looked up when the rule is saved (RuleEditor's `save` runs `resolveSetGames`), never on blur: a
  // late answer could put a name back over a newer edit. Its two failures arrive as this field's error.

  return (
    <div className="space-y-3">
      <Field label={t('p2-fields-command')} error={form.arg === 'none' ? errorAt(errors, `${at}.line`) : undefined}>
        <select value={form.word} aria-label={t('p2-fields-command')} onChange={(e) => {
            setTyped(null);
            set(e.target.value, '');
          }}
          className={SELECT}
        >
          {forms.map((f) => (
            <option key={f.word} value={f.word}>
              {t(f.labelKey)}
            </option>
          ))}
        </select>
      </Field>
      {form.arg !== 'none' && (
        <Field
          label={
            form.arg === 'seconds'
              ? t('p2-fields-seconds')
              : form.arg === 'duration'
                ? t('p2-fields-duration')
                : form.word === 'setgame'
                  ? t('p2-fields-category')
                  : form.word === 'settitle'
                    ? t('p2-fields-title')
                    : t('p2-fields-description')
          }
          hint={form.arg === 'duration' ? t('p2-fields-duration-hint') : form.arg === 'seconds' ? t('p2-fields-seconds-hint') : undefined}
          error={errorAt(errors, `${at}.line`)}
        >
          <input
            value={shownArgument(typed, form.word, arg)}
            aria-label={t('p2-fields-argument')}
            maxLength={form.word === 'settitle' || form.word === 'marker' ? 140 : 100}
            onChange={(e) => {
              setTyped({ word: form.word, text: e.target.value });
              set(form.word, e.target.value);
            }}
            className={INPUT}
          />
        </Field>
      )}
      {form.own_timed_only && <p className={HINT}>{t('p2-fields-own-timed-note')}</p>}
    </div>
  );
}

/** A P2 action's fields (the header, move and remove are the ActionEditor's). */
export function P2ActionFields({
  action,
  at,
  errors,
  timedOwn,
  onChange,
}: {
  action: P2Action;
  at: string;
  errors: readonly AutomationFieldError[];
  timedOwn: boolean;
  onChange: (next: AutomationAction) => void;
}) {
  const t = useT();
  const people = usePeople();
  switch (action.kind) {
    case 'command':
      return <CommandFields action={action} at={at} errors={errors} timedOwn={timedOwn} onChange={onChange} />;
    case 'whisper': {
      const to = action.to;
      return (
        <div className="space-y-3">
          <Field
            label={t('p2-fields-to')}
            hint={people !== null && people.length === 0 ? t('p2-fields-to-hint-empty') : t('p2-fields-to-hint')}
            error={errorAt(errors, `${at}.to`)}>
            <select
              value={to?.user_id ?? ''}
              aria-label={t('p2-fields-to')}
              onChange={(e) => {
                const p = people?.find((x) => x.user_id === e.target.value);
                const target: AutomationWhisperTarget | null = p ? { user_id: p.user_id, login: p.login, name: p.name } : null;
                onChange({ ...action, to: target });
              }}
              className={SELECT}
            >
              <option value="">{t('p2-fields-sender')}</option>
              {(people ?? []).map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.name || p.login}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('p2-fields-message')} error={errorAt(errors, `${at}.texts`) ?? errorAt(errors, `${at}.texts[0].text`)}>
            <textarea
              value={action.texts[0]?.text ?? ''}
              rows={2}
              maxLength={500}
              aria-label={t('p2-fields-message')}
              onChange={(e) =>
                onChange({ ...action, texts: [{ id: action.texts[0]?.id ?? '', text: e.target.value }, ...action.texts.slice(1)] })
              }
              className={`${INPUT} resize-y`}
            />
          </Field>
        </div>
      );
    }
    case 'timeout':
      return (
        <div className="space-y-3">
          <Field label={t('p2-fields-for')} hint={t('p2-fields-timeout-hint')} error={errorAt(errors, `${at}.seconds`)}>
            <div className="glass-input inline-flex h-8 items-center">
              <button
                type="button"
                aria-label={t('p2-fields-shorter')}
                className={STEP_BUTTON}
                onClick={() => onChange({ ...action, seconds: Math.max(1, nextTimeout(action.seconds, -1)) })}
              >
                <Minus size={13} />
              </button>
              <span className="min-w-[8ch] text-center text-[13px] tabular-nums text-textPrimary">{timeoutWords(action.seconds, t)}</span>
              <button
                type="button"
                aria-label={t('p2-fields-longer')}
                className={STEP_BUTTON}
                onClick={() => onChange({ ...action, seconds: Math.min(1_209_600, nextTimeout(action.seconds, 1)) })}
              >
                <Plus size={13} />
              </button>
            </div>
          </Field>
          <Field label={t('p2-fields-reason')} error={errorAt(errors, `${at}.reason`)}>
            <input
              value={action.reason}
              maxLength={500}
              aria-label={t('p2-fields-reason')}
              onChange={(e) => onChange({ ...action, reason: e.target.value })}
              className={INPUT}
            />
          </Field>
        </div>
      );
    case 'delete':
    case 'shoutout':
      return <p className={HINT}>{action.kind === 'delete' ? t('p2-fields-delete-note') : t('p2-fields-shoutout-note')}</p>;
    case 'pin':
      return (
        <Field label={t('p2-fields-for')} hint={t('p2-fields-pin-hint')} error={errorAt(errors, `${at}.seconds`)}>
          <div className="space-y-2">
            <SwitchLine
              label={t('p2-fields-unpin-after')}
              on={action.seconds !== null}
              onChange={() => onChange({ ...action, seconds: action.seconds === null ? 300 : null })}
            />
            {action.seconds !== null && (
              <NumberField
                value={Math.round(action.seconds / 30) * 30}
                min={30}
                max={1800}
                label={t('p2-fields-seconds')}
                suffix={t('p2-fields-seconds-unit')}
                onChange={(v) => onChange({ ...action, seconds: v })}
              />
            )}
          </div>
        </Field>
      );
    case 'announce':
      return (
        <div className="space-y-3">
          <Field label={t('p2-fields-announcement')} error={errorAt(errors, `${at}.text`)}>
            <textarea
              value={action.text}
              rows={2}
              maxLength={500}
              aria-label={t('p2-fields-announcement')}
              onChange={(e) => onChange({ ...action, text: e.target.value })}
              className={`${INPUT} resize-y`}
            />
          </Field>
          <Field label={t('p2-fields-color')} error={errorAt(errors, `${at}.color`)}>
            <select
              value={action.color}
              aria-label={t('p2-fields-color')}
              onChange={(e) => onChange({ ...action, color: e.target.value as typeof action.color })}
              className={SELECT}
            >
              {ANNOUNCE_COLORS.map((c) => (
                <option key={c.value} value={c.value}>
                  {t(c.labelKey)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      );
    case 'join_chat':
    case 'leave_chat':
      return (
        <Field label={t('p2-fields-chat')} error={errorAt(errors, `${at}.channel`)}>
          <ChannelPicker
            login={action.channel.name || undefined}
            label={t('p2-fields-choose-chat')}
            onPick={(login, id) => onChange({ ...action, channel: { ...action.channel, key: '', room_id: id, name: login } })}
          />
        </Field>
      );
    case 'wait':
      return (
        <Field label={t('p2-fields-wait')} error={errorAt(errors, `${at}.seconds`)}>
          <NumberField
            value={action.seconds}
            min={1}
            max={300}
            label={t('p2-fields-seconds')}
            suffix={t('p2-fields-seconds-unit')}
            onChange={(v) => onChange({ ...action, seconds: v })}
          />
        </Field>
      );
    case 'log':
      return (
        <div className="space-y-2">
          <SwitchLine
            label={t('p2-fields-log-to-file')}
            description={t('p2-fields-log-to-file-desc')}
            on={action.to_file}
            onChange={() => onChange({ ...action, to_file: !action.to_file })}
          />
          {action.to_file && <LogFolderButton />}
        </div>
      );
  }
}

/** Open folder on the desktop, Share on a phone. */
function LogFolderButton() {
  const t = useT();
  const [problem, setProblem] = useState<string | null>(null);
  const run = () => {
    const command = IS_MOBILE ? 'automations_share_log' : 'automations_open_log_folder';
    invoke(command).catch((e) => setProblem(errorText(e)));
  };
  return (
    <div className="space-y-1">
      <button type="button" onClick={run} className={QUIET_BUTTON}>
        {IS_MOBILE ? t('p2-fields-share-log') : t('p2-fields-open-folder')}
      </button>
      {problem && <p className="text-[12px] text-error">{problem}</p>}
    </div>
  );
}
