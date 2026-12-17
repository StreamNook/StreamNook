// Try it: a sample message, chat, sender, roles, event or recent badge drop,
// run against every rule. Nothing is sent, counted or claimed.
import { useEffect, useState } from 'react';
import { Check, FlaskConical } from 'lucide-react';
import type { AutomationEventKind, AutomationSenderRole } from '../../../types';
import { SwitchList } from '../_primitives';
import { useT } from '../../../i18n';
import {
  automationsApi,
  errorText,
  eventSample,
  type AutomationBadgeSample,
  type AutomationStatus,
  type AutomationTestResult,
} from '../../../utils/automations';
import { ACTION_WORD_KEYS, ROLE_ITEMS } from './labels';
import { ErrorLine, Field, HINT, INPUT, LIGHT_OK, Note, NumberField, PRIMARY_BUTTON, SELECT, SwitchLine } from './parts';

const EVENT_CHOICES: { value: AutomationEventKind; labelKey: string; amount: number }[] = [
  { value: 'sub', labelKey: 'try-it-event-sub', amount: 0 },
  { value: 'resub', labelKey: 'try-it-event-resub', amount: 12 },
  { value: 'gift', labelKey: 'try-it-event-gift', amount: 1 },
  { value: 'gift_bomb', labelKey: 'try-it-event-gift-bomb', amount: 5 },
  { value: 'raid', labelKey: 'try-it-event-raid', amount: 50 },
  { value: 'cheer', labelKey: 'try-it-event-cheer', amount: 100 },
  { value: 'announcement', labelKey: 'try-it-event-announcement', amount: 0 },
];

const AMOUNT_KEYS: Partial<Record<AutomationEventKind, string>> = {
  resub: 'try-it-amount-months',
  gift: 'try-it-amount-gifts',
  gift_bomb: 'try-it-amount-gifts',
  raid: 'try-it-amount-viewers',
  cheer: 'try-it-amount-bits',
};

export default function TryIt({ status }: { status: AutomationStatus | null }) {
  const t = useT();
  const mainLogin = status?.accounts.find((a) => a.main)?.login ?? '';
  const [text, setText] = useState('');
  const [channel, setChannel] = useState('');
  const [sender, setSender] = useState('');
  const [roles, setRoles] = useState<AutomationSenderRole[]>([]);
  const [first, setFirst] = useState(false);
  const [eventKind, setEventKind] = useState<AutomationEventKind | ''>('');
  const [amount, setAmount] = useState(0);
  const [badgeId, setBadgeId] = useState('');
  const [samples, setSamples] = useState<AutomationBadgeSample[]>([]);
  const [result, setResult] = useState<AutomationTestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    automationsApi
      .badgeSamples()
      .then((s) => {
        if (live) setSamples(s);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const run = () => {
    setBusy(true);
    setProblem(null);
    automationsApi
      .test({
        text,
        channel: channel.trim().replace(/^#/, '').toLowerCase() || mainLogin,
        sender: sender.trim().replace(/^@/, '').toLowerCase() || 'viewer',
        roles,
        first_message: first,
        event: eventKind ? eventSample(eventKind, amount) : null,
        badge_feed_id: badgeId || null,
        draft: null,
      })
      .then(setResult)
      .catch((e: unknown) => setProblem(errorText(e)))
      .finally(() => setBusy(false));
  };

  const amountKey = eventKind ? AMOUNT_KEYS[eventKind] : undefined;
  const label = amountKey ? t(amountKey) : null;

  return (
    <div className="space-y-4 p-4">
      <Field label={t('try-it-message')}>
        <textarea
          value={text}
          rows={2}
          aria-label={t('try-it-message')}
          onChange={(e) => setText(e.target.value)}
          placeholder={mainLogin ? t('try-it-message-placeholder-mention', { name: mainLogin }) : t('try-it-message-placeholder')}
          className={`${INPUT} resize-y`}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('try-it-chat')}>
          <input
            value={channel}
            aria-label={t('try-it-chat')}
            spellCheck={false}
            onChange={(e) => setChannel(e.target.value)}
            placeholder={mainLogin || t('try-it-chat-placeholder')}
            className={INPUT}
          />
        </Field>
        <Field label={t('try-it-sent-by')}>
          <input
            value={sender}
            aria-label={t('try-it-sent-by')}
            spellCheck={false}
            onChange={(e) => setSender(e.target.value)}
            placeholder={t('try-it-sender-placeholder')}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label={t('try-it-roles')} hint={t('try-it-roles-hint')}>
        <SwitchList
          items={ROLE_ITEMS.map((item) => ({ id: item.id, label: t(item.labelKey) }))}
          isOn={(id) => roles.some((r) => r === id)}
          onToggle={(id) => {
            const role = ROLE_ITEMS.find((item) => item.id === id)?.id;
            if (!role) return;
            setRoles((list) => (list.includes(role) ? list.filter((r) => r !== role) : [...list, role]));
          }}
        />
      </Field>
      <SwitchLine
        label={t('try-it-first-message')}
        description={t('try-it-first-message-desc')}
        on={first}
        onChange={() => setFirst((v) => !v)}
      />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('try-it-event')}>
          <select
            value={eventKind}
            aria-label={t('try-it-event')}
            onChange={(e) => {
              const choice = EVENT_CHOICES.find((c) => c.value === e.target.value);
              setEventKind(choice?.value ?? '');
              setAmount(choice?.amount ?? 0);
            }}
            className={SELECT}
          >
            <option value="">{t('common-none')}</option>
            {EVENT_CHOICES.map((c) => (
              <option key={c.value} value={c.value}>
                {t(c.labelKey)}
              </option>
            ))}
          </select>
        </Field>
        {label && (
          <Field label={label}>
            <NumberField value={amount} min={0} max={1_000_000} label={label} onChange={setAmount} />
          </Field>
        )}
      </div>
      {samples.length > 0 && (
        <Field label={t('try-it-try-with')} hint={t('try-it-try-with-hint')}>
          <select value={badgeId} aria-label={t('try-it-try-with')} onChange={(e) => setBadgeId(e.target.value)} className={SELECT}>
            <option value="">{t('try-it-no-badge')}</option>
            {samples.map((s) => (
              <option key={`${s.feed_id}-${s.phase}`} value={s.feed_id}>
                {t(s.phase === 'earnable' ? 'try-it-badge-earnable' : 'try-it-badge-announced', { name: s.name })}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="flex items-center gap-3">
        <button type="button" onClick={run} disabled={busy} className={PRIMARY_BUTTON}>
          <FlaskConical size={14} />
          {busy ? t('try-it-running') : t('try-it-run')}
        </button>
        <Note>{t('try-it-nothing-sent')}</Note>
      </div>
      {problem && <ErrorLine>{problem}</ErrorLine>}
      {result && (
        <div className="space-y-2 border-t border-borderSubtle/60 pt-3">
          {result.rules.length === 0 && <p className={HINT}>{t('try-it-no-rules')}</p>}
          {result.rules.map((r) => (
            <div key={r.rule_id} className="rounded-lg bg-textPrimary/[0.045] px-3 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-[13px] font-medium text-textPrimary">{r.name}</span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-[12px] ${r.fired ? 'font-medium text-textPrimary' : 'text-textMuted'}`}
                >
                  {r.fired && <Check size={13} className={`text-success ${LIGHT_OK}`} />}
                  {r.fired ? t('try-it-would-act') : t('try-it-wouldnt-act')}
                </span>
              </div>
              {r.fired &&
                r.texts.map((entry) => (
                  <p key={entry.action_id} className="mt-1 text-[12px] leading-relaxed text-textSecondary">
                    <span className="mr-1.5 text-textMuted">{t(ACTION_WORD_KEYS[entry.kind])}</span>
                    {entry.text}
                  </p>
                ))}
              {r.trace.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-[11.5px] leading-relaxed text-textMuted">
                  {r.trace.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
