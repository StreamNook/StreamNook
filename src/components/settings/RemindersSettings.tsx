import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Minus,
  BookOpen,
} from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { SettingsSection, SegmentedSelect } from './_primitives';
import { IS_MOBILE } from '../../utils/platform';
import { ChannelPicker } from './ChannelPicker';
import { ConvertedNote, MakeRuleButton } from './automations/ReminderRuleActions';
import { automationsApi, errorText, type ReminderOp } from '../../utils/automations';
import { useT } from '../../i18n';
import { Rich } from '../../i18n/Rich';
import type {
  Reminder,
  ReminderTriggerType,
  ReminderKeywordMatch,
  ReminderKeywordFrom,
  ReminderChannelScope,
} from '../../types';

const MAX_REPEAT = 10;

function makeDefaultReminder(): Reminder {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `rmd-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    enabled: true,
    label: '',
    message: '',
    trigger: 'interval',
    repeat_count: 1,
    channel_scope: 'current',
    interval_seconds: 20 * 60,
    delay_seconds: 30 * 60,
    clock_time: '20:00',
    uptime_seconds: 60 * 60,
    keyword: '',
    keyword_match: 'contains',
    keyword_from: 'anyone',
    keyword_cooldown_minutes: 5,
  };
}

const TRIGGER_OPTIONS: { value: ReminderTriggerType; label: string }[] = [
  { value: 'interval', label: 'Interval' },
  { value: 'delay', label: 'Delay' },
  { value: 'clock', label: 'Time' },
  { value: 'uptime', label: 'Uptime' },
  { value: 'keyword', label: 'Keyword' },
];

const Tag: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="px-1 py-0.5 bg-background/40 rounded text-textPrimary font-mono text-[11px]">{children}</code>
);

const MinutesField: React.FC<{
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  suffix: string;
}> = ({ label, value, onChange, suffix }) => (
  <label className="flex items-center gap-2 text-[13px] text-textSecondary">
    <span>{label}</span>
    <input
      type="number"
      min={1}
      value={value ?? ''}
      onChange={(e) => onChange(Math.max(1, parseInt(e.target.value, 10) || 1))}
      className="w-16 glass-input text-textPrimary text-sm px-2 py-1 text-center"
    />
    <span>{suffix}</span>
  </label>
);

// Stores the value in seconds so any amount can be set.
const UNIT_FACTOR: Record<'s' | 'm' | 'h', number> = { s: 1, m: 60, h: 3600 };
const DurationField: React.FC<{
  label: string;
  seconds: number;
  onChange: (seconds: number) => void;
  suffix?: string;
}> = ({ label, seconds, onChange, suffix }) => {
  const t = useT();
  const [state, setState] = useState<{ amount: number; unit: 's' | 'm' | 'h' }>(() => {
    const s = Math.max(0, Math.round(seconds || 0));
    if (s && s % 3600 === 0) return { amount: s / 3600, unit: 'h' };
    if (s && s % 60 === 0) return { amount: s / 60, unit: 'm' };
    return { amount: s || 1, unit: 's' };
  });
  const apply = (amount: number, unit: 's' | 'm' | 'h') => {
    setState({ amount, unit });
    onChange(Math.max(1, Math.round(amount * UNIT_FACTOR[unit])));
  };
  return (
    <label className="flex flex-wrap items-center gap-2 text-[13px] text-textSecondary">
      <span>{label}</span>
      <input
        type="number"
        min={1}
        value={state.amount}
        onChange={(e) => apply(Math.max(1, parseInt(e.target.value, 10) || 1), state.unit)}
        className="w-16 glass-input text-textPrimary text-sm px-2 py-1 text-center"
      />
      <select
        value={state.unit}
        onChange={(e) => apply(state.amount, e.target.value as 's' | 'm' | 'h')}
        className="glass-input text-textPrimary text-sm px-2 py-1"
      >
        <option value="s">{t('reminders-settings-unit-seconds')}</option>
        <option value="m">{t('reminders-settings-unit-minutes')}</option>
        <option value="h">{t('reminders-settings-unit-hours')}</option>
      </select>
      {suffix && <span>{suffix}</span>}
    </label>
  );
};

const RepeatStepper: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => {
  const t = useT();
  const v = Math.min(MAX_REPEAT, Math.max(1, value || 1));
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, v - 1))}
        disabled={v <= 1}
        className="p-1 rounded text-textSecondary hover:text-textPrimary hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        aria-label={t('reminders-settings-fewer-times')}
      >
        <Minus size={13} />
      </button>
      <span className="w-5 text-center text-[13px] font-medium text-textPrimary tabular-nums">{v}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(MAX_REPEAT, v + 1))}
        disabled={v >= MAX_REPEAT}
        className="p-1 rounded text-textSecondary hover:text-textPrimary hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        aria-label={t('reminders-settings-more-times')}
      >
        <Plus size={13} />
      </button>
    </div>
  );
};

const RemindersSettings = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { loadSettings, addToast } = useAppStore.getState();
  const currentStream = useAppStore((s) => s.currentStream);
  const openSettings = useAppStore((s) => s.openSettings);
  const [showDocs, setShowDocs] = useState(false);
  const convertedIds = useMemo(
    () => new Set(settings.automations?.converted_reminders ?? []),
    [settings.automations],
  );

  // What was typed, by reminder id, shown over the stored value until its write has landed.
  const [drafts, setDrafts] = useState<Record<string, Record<string, unknown>>>({});

  const reminders = useMemo(
    () =>
      (settings.reminders?.reminders ?? []).map((r) =>
        drafts[r.id] ? ({ ...r, ...drafts[r.id] } as Reminder) : r,
      ),
    [settings.reminders, drafts],
  );

  // The write landed (or failed): forget the typed values the store now holds or never will.
  const settleDraft = (id: string, written: Record<string, unknown>) => {
    setDrafts((prev) => {
      const held = prev[id];
      if (!held) return prev;
      const rest = { ...held };
      for (const key of Object.keys(written)) {
        if (rest[key] === written[key]) delete rest[key];
      }
      const others = { ...prev };
      delete others[id];
      return Object.keys(rest).length === 0 ? others : { ...others, [id]: rest };
    });
  };

  const saveReminder = (op: ReminderOp, id: string, written: Record<string, unknown> = {}) => {
    automationsApi
      .setReminders(op)
      .then(() => loadSettings())
      .catch((e: unknown) => addToast(errorText(e), 'error'))
      .finally(() => settleDraft(id, written));
  };

  const updateReminder = (id: string, patch: Partial<Reminder>) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
    // The writer merges key by key and a null removes the key, so a cleared field goes as null.
    const fields = Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, value ?? null]));
    saveReminder({ op: 'upsert', reminder: { id, ...fields } }, id, patch);
  };

  const removeReminder = (id: string) => {
    saveReminder({ op: 'remove', id }, id);
  };

  // The writer takes the new 0-based place and clamps it, so no copy of the list is sent.
  const moveReminder = (id: string, direction: -1 | 1) => {
    const index = reminders.findIndex((r) => r.id === id);
    if (index === -1) return;
    saveReminder({ op: 'move', id, to: index + direction }, id);
  };

  const addReminder = () => {
    const made = makeDefaultReminder();
    saveReminder({ op: 'upsert', reminder: { ...made } }, made.id);
  };

  const setScope = (reminder: Reminder, scope: ReminderChannelScope) => {
    if (scope === 'specific' && !reminder.channel_login && currentStream?.user_login) {
      // Pre-fill with the channel you're watching so "specific" is useful instantly.
      updateReminder(reminder.id, {
        channel_scope: scope,
        channel_login: currentStream.user_login.toLowerCase(),
        channel_id: currentStream.user_id,
      });
    } else {
      updateReminder(reminder.id, { channel_scope: scope });
    }
  };

  const referenceToggle = (
    <button
      onClick={() => setShowDocs((v) => !v)}
      className={`inline-flex items-center gap-1.5 px-2 text-xs text-textSecondary hover:text-textPrimary transition-colors flex-shrink-0 ${
        IS_MOBILE ? 'min-h-8' : 'py-1'
      }`}
    >
      <BookOpen size={12} />
      <span>{showDocs ? t('reminders-settings-hide-reference') : t('reminders-settings-show-reference')}</span>
    </button>
  );

  return (
    // The phone puts Show reference on the heading's line, as Custom Commands
    // does, and sets the words in from the card's edge like a footer.
    <SettingsSection label="Reminders" id="reminders" bare accessory={IS_MOBILE ? referenceToggle : undefined}>
      <div className={`flex items-start justify-between gap-3 ${IS_MOBILE ? 'px-4' : ''}`}>
        <p className="text-xs text-textSecondary flex-1">
          <Rich id="reminders-settings-intro" tags={{ tag: (c) => <Tag>{c}</Tag> }} />
        </p>
        {!IS_MOBILE && referenceToggle}
      </div>
      <div className={IS_MOBILE ? 'px-4' : ''}>
        <button
          type="button"
          onClick={() => openSettings('Automations', 'automation-reminders')}
          className={`inline-flex items-center px-2 text-xs text-textSecondary hover:text-textPrimary transition-colors ${
            IS_MOBILE ? 'min-h-8' : 'py-1'
          }`}
        >
          {t('reminders-settings-open-automations')}
        </button>
      </div>

      {showDocs && (
        <div className="mb-4 bg-glass/30 rounded-lg p-5 text-xs leading-relaxed space-y-6">
          <section>
            <h4 className="text-textPrimary font-medium mb-2">{t('reminders-settings-triggers-heading')}</h4>
            <dl className="space-y-1.5">
              <div className="flex gap-3">
                <dt className="min-w-[5.5rem] text-textPrimary">{t('settings-opt-interval')}</dt>
                <dd className="text-textSecondary">{t('reminders-settings-trigger-interval-desc')}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="min-w-[5.5rem] text-textPrimary">{t('settings-opt-delay')}</dt>
                <dd className="text-textSecondary">{t('reminders-settings-trigger-delay-desc')}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="min-w-[5.5rem] text-textPrimary">{t('settings-opt-time')}</dt>
                <dd className="text-textSecondary">{t('reminders-settings-trigger-time-desc')}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="min-w-[5.5rem] text-textPrimary">{t('settings-opt-uptime')}</dt>
                <dd className="text-textSecondary">{t('reminders-settings-trigger-uptime-desc')}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="min-w-[5.5rem] text-textPrimary">{t('settings-opt-keyword')}</dt>
                <dd className="text-textSecondary">{t('reminders-settings-trigger-keyword-desc')}</dd>
              </div>
            </dl>
          </section>

          <section className="pt-5 border-t border-borderSubtle/40">
            <h4 className="text-textPrimary font-medium mb-2">{t('reminders-settings-repeat-heading')}</h4>
            <p className="text-textSecondary">
              <Rich
                id="reminders-settings-repeat-body"
                tags={{ b: (c) => <span className="text-textPrimary">{c}</span> }}
              />
            </p>
          </section>

          <section className="pt-5 border-t border-borderSubtle/40">
            <h4 className="text-textPrimary font-medium mb-2">{t('reminders-settings-placeholders-heading')}</h4>
            <p className="text-textSecondary mb-2">{t('reminders-settings-placeholders-intro')}</p>
            <dl className="space-y-1.5">
              <div className="flex gap-3">
                <dt className="min-w-[7.5rem]"><Tag>{'{channel}'}</Tag></dt>
                <dd className="text-textSecondary">{t('reminders-settings-placeholder-channel')}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="min-w-[7.5rem]"><Tag>{'{stream.uptime}'}</Tag></dt>
                <dd className="text-textSecondary">
                  <Rich
                    id="reminders-settings-placeholder-uptime"
                    tags={{ b: (c) => <span className="text-textPrimary">{c}</span> }}
                  />
                </dd>
              </div>
              <div className="flex gap-3">
                <dt className="min-w-[7.5rem]"><Tag>{'{stream.title}'}</Tag></dt>
                <dd className="text-textSecondary">{t('reminders-settings-placeholder-title')}</dd>
              </div>
            </dl>
            <p className="text-textMuted mt-3">{t('reminders-settings-placeholders-note')}</p>
          </section>

          <section className="pt-5 border-t border-borderSubtle/40">
            <h4 className="text-textPrimary font-medium mb-2">{t('reminders-settings-chat-heading')}</h4>
            <p className="text-textSecondary">
              <Rich id="reminders-settings-chat-body" tags={{ tag: (c) => <Tag>{c}</Tag> }} />
            </p>
          </section>
        </div>
      )}

      <div className="space-y-3">
        {reminders.length === 0 && (
          <div className="bg-glass/30 rounded-lg px-4 py-6 text-center">
            <p className="text-sm text-textSecondary mb-3">{t('reminders-settings-empty')}</p>
            <button
              onClick={addReminder}
              className="glass-button inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-textPrimary text-sm font-medium"
            >
              <Plus size={14} />
              {t('reminders-settings-add-first')}
            </button>
          </div>
        )}

        {reminders.map((reminder, idx) => (
          <div
            key={reminder.id}
            className={`bg-glass/30 rounded-lg p-3 space-y-3 ${convertedIds.has(reminder.id) ? 'opacity-70' : ''}`}
          >
            {convertedIds.has(reminder.id) && <ConvertedNote reminderId={reminder.id} />}
            <div className="flex items-center gap-2">
              <button
                onClick={() => saveReminder({ op: 'set_enabled', id: reminder.id, enabled: !reminder.enabled }, reminder.id)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors flex-shrink-0 ${
                  reminder.enabled ? 'bg-accent' : 'bg-gray-600'
                }`}
                aria-label={reminder.enabled ? t('reminders-settings-disable') : t('reminders-settings-enable')}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    reminder.enabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>

              <input
                type="text"
                value={reminder.label ?? ''}
                onChange={(e) => updateReminder(reminder.id, { label: e.target.value })}
                placeholder={t('reminders-settings-name-placeholder')}
                aria-label={t('reminders-settings-name-label')}
                maxLength={60}
                className="flex-1 bg-background/40 rounded border border-borderSubtle text-textPrimary text-sm px-2.5 py-1.5 focus:outline-none focus:border-white/[0.16]"
                spellCheck={false}
              />

              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => moveReminder(reminder.id, -1)}
                  disabled={idx === 0}
                  className="p-1 text-textSecondary hover:text-textPrimary disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  aria-label={t('common-move-up')}
                >
                  <ChevronUp size={14} />
                </button>
                <button
                  onClick={() => moveReminder(reminder.id, 1)}
                  disabled={idx === reminders.length - 1}
                  className="p-1 text-textSecondary hover:text-textPrimary disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  aria-label={t('common-move-down')}
                >
                  <ChevronDown size={14} />
                </button>
                <button
                  onClick={() => removeReminder(reminder.id)}
                  className="p-1 text-textSecondary hover:text-red-400 transition-colors"
                  aria-label={t('reminders-settings-delete')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <label className="block">
              <span className="mb-1 block text-[11px] text-textMuted">{t('reminders-settings-message-label')}</span>
              <textarea
                value={reminder.message}
                onChange={(e) => updateReminder(reminder.id, { message: e.target.value })}
                placeholder={t('reminders-settings-message-placeholder', {
                  channel: '{channel}',
                  uptime: '{stream.uptime}',
                  title: '{stream.title}',
                })}
                rows={2}
                className="w-full glass-input text-textPrimary text-sm px-2.5 py-1.5 resize-y"
                spellCheck={false}
              />
            </label>

            <SegmentedSelect
              fullWidth={IS_MOBILE}
              value={reminder.trigger}
              options={TRIGGER_OPTIONS}
              onChange={(v) => updateReminder(reminder.id, { trigger: v })}
            />

            <div className="px-0.5">
              {reminder.trigger === 'interval' && (
                <DurationField
                  label={t('reminders-settings-post-every')}
                  seconds={reminder.interval_seconds ?? (reminder.interval_minutes ?? 0) * 60}
                  onChange={(s) => updateReminder(reminder.id, { interval_seconds: s, interval_minutes: undefined })}
                />
              )}
              {reminder.trigger === 'delay' && (
                <DurationField
                  label={t('reminders-settings-post-once')}
                  suffix={t('reminders-settings-after-join')}
                  seconds={reminder.delay_seconds ?? (reminder.delay_minutes ?? 0) * 60}
                  onChange={(s) => updateReminder(reminder.id, { delay_seconds: s, delay_minutes: undefined })}
                />
              )}
              {reminder.trigger === 'clock' && (
                <label className="flex items-center gap-2 text-[13px] text-textSecondary">
                  <span>{t('reminders-settings-post-at')}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={reminder.clock_time ?? ''}
                    onChange={(e) => updateReminder(reminder.id, { clock_time: e.target.value })}
                    placeholder="20:00"
                    maxLength={5}
                    className="w-20 glass-input text-textPrimary text-sm px-2 py-1 text-center"
                  />
                  <span>{t('reminders-settings-each-day')}</span>
                </label>
              )}
              {reminder.trigger === 'uptime' && (
                <DurationField
                  label={t('reminders-settings-post-when-live')}
                  seconds={reminder.uptime_seconds ?? (reminder.uptime_minutes ?? 0) * 60}
                  onChange={(s) => updateReminder(reminder.id, { uptime_seconds: s, uptime_minutes: undefined })}
                />
              )}
              {reminder.trigger === 'keyword' && (
                <div className="space-y-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-textMuted">{t('settings-opt-keyword')}</span>
                    <input
                      type="text"
                      value={reminder.keyword ?? ''}
                      onChange={(e) => updateReminder(reminder.id, { keyword: e.target.value })}
                      placeholder={t('reminders-settings-keyword-placeholder')}
                      className="w-full glass-input text-textPrimary text-sm px-2.5 py-1.5"
                      spellCheck={false}
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-textSecondary">
                    <span>{t('reminders-settings-match')}</span>
                    <select
                      value={reminder.keyword_match ?? 'contains'}
                      onChange={(e) => updateReminder(reminder.id, { keyword_match: e.target.value as ReminderKeywordMatch })}
                      className="glass-input text-textPrimary text-sm px-2 py-1"
                    >
                      <option value="contains">{t('reminders-settings-match-contains')}</option>
                      <option value="word">{t('reminders-settings-match-word')}</option>
                      <option value="exact">{t('reminders-settings-match-exact')}</option>
                    </select>
                    <span>{t('reminders-settings-from')}</span>
                    <select
                      value={reminder.keyword_from ?? 'anyone'}
                      onChange={(e) => updateReminder(reminder.id, { keyword_from: e.target.value as ReminderKeywordFrom })}
                      className="glass-input text-textPrimary text-sm px-2 py-1"
                    >
                      <option value="anyone">{t('reminders-settings-from-anyone')}</option>
                      <option value="broadcaster">{t('reminders-settings-from-streamer')}</option>
                      <option value="mods">{t('reminders-settings-from-mods')}</option>
                    </select>
                  </div>
                  <MinutesField
                    label={t('reminders-settings-at-most-once')}
                    suffix={t('reminders-settings-unit-minutes')}
                    value={reminder.keyword_cooldown_minutes ?? 5}
                    onChange={(v) => updateReminder(reminder.id, { keyword_cooldown_minutes: v })}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-borderSubtle/40">
              <div className="flex items-center gap-2 text-[13px] text-textSecondary">
                <span>{t('reminders-settings-repeat')}</span>
                <RepeatStepper
                  value={reminder.repeat_count ?? 1}
                  onChange={(v) => updateReminder(reminder.id, { repeat_count: v })}
                />
                <span>{t('reminders-settings-repeat-times', { count: reminder.repeat_count ?? 1 })}</span>
              </div>
              <div className="flex items-center gap-2">
                <SegmentedSelect
                  value={reminder.channel_scope ?? 'current'}
                  options={[
                    { value: 'current', label: 'Current channel' },
                    { value: 'specific', label: 'Specific channel' },
                  ]}
                  onChange={(v) => setScope(reminder, v)}
                />
              </div>
            </div>

            {reminder.channel_scope === 'specific' && (
              <ChannelPicker
                login={reminder.channel_login}
                onPick={(login, id) =>
                  updateReminder(reminder.id, { channel_login: login, channel_id: id || undefined })
                }
              />
            )}

            {!convertedIds.has(reminder.id) && (
              <div className="flex justify-end border-t border-borderSubtle/40 pt-2">
                <MakeRuleButton reminderId={reminder.id} />
              </div>
            )}
          </div>
        ))}

        {reminders.length > 0 && (
          <button
            onClick={addReminder}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-textSecondary hover:text-textPrimary text-sm transition-colors"
          >
            <Plus size={14} />
            {t('reminders-settings-add-another')}
          </button>
        )}
      </div>
    </SettingsSection>
  );
};

export default RemindersSettings;
