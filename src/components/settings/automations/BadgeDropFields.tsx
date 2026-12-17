// A badge rule's When: which moment posts, the link and its check, what to do
// when the link is not ready, and the one line for a batch.
import { useState } from 'react';
import type { AutomationBadgeLeg, AutomationBadgeLink, AutomationFieldError, AutomationTrigger } from '../../../types';
import { automationsApi, errorAt, errorText, LINK_NOT_READY_KEY, LINK_READY_KEY } from '../../../utils/automations';
import { IS_MOBILE } from '../../../utils/platform';
import { SegmentedSelect } from '../_primitives';
import { Field, HINT, INPUT, LIGHT_WARN, QUIET_BUTTON, SELECT } from './parts';
import { useT } from '../../../i18n';

type BadgeTrigger = Extract<AutomationTrigger, { kind: 'badge_drop' }>;

const LEG_WORD_KEYS: Record<AutomationBadgeLeg, string> = {
  announced: 'badge-drop-fields-leg-announced',
  earnable: 'badge-drop-fields-leg-earnable',
  both: 'badge-drop-fields-leg-both',
};

const PRESETS: { value: AutomationBadgeLink['preset']; labelKey: string }[] = [
  { value: 'streamnook', labelKey: 'badge-drop-fields-preset-streamnook' },
  { value: 'streamdatabase', labelKey: 'badge-drop-fields-preset-streamdatabase' },
  { value: 'custom', labelKey: 'badge-drop-fields-preset-custom' },
  { value: 'none', labelKey: 'badge-drop-fields-preset-none' },
];

export function BadgeDropFields({
  trigger,
  errors,
  previewLink,
  onChange,
}: {
  trigger: BadgeTrigger;
  errors: readonly AutomationFieldError[];
  previewLink: string | null;
  onChange: (next: BadgeTrigger) => void;
}) {
  const t = useT();
  const [check, setCheck] = useState<{ link: string; ready: boolean; message: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const setLink = (patch: Partial<AutomationBadgeLink>) => onChange({ ...trigger, link: { ...trigger.link, ...patch } });

  const runCheck = () => {
    if (!previewLink) return;
    const link = previewLink;
    setChecking(true);
    automationsApi
      .checkLink(link)
      .then((ready) => setCheck({ link, ready, message: t(ready ? LINK_READY_KEY : LINK_NOT_READY_KEY) }))
      .catch((e: unknown) => setCheck({ link, ready: false, message: errorText(e) }))
      .finally(() => setChecking(false));
  };
  // An answer about a link the preview no longer shows says nothing.
  const answer = check && check.link === previewLink ? check : null;

  return (
    <div className="space-y-3">
      <Field label={t('badge-drop-fields-posts-when')} hint={t(LEG_WORD_KEYS[trigger.on])}>
        <SegmentedSelect
          value={trigger.on}
          options={[
            { value: 'announced', label: 'Announced' },
            { value: 'earnable', label: 'Earnable' },
            { value: 'both', label: 'Both' },
          ]}
          onChange={(on) => onChange({ ...trigger, on })}
          fullWidth={IS_MOBILE}
        />
      </Field>
      <Field label={t('badge-drop-fields-link')} error={errorAt(errors, 'when.link.custom')}>
        <select
          value={trigger.link.preset}
          aria-label={t('badge-drop-fields-link')}
          onChange={(e) => setLink({ preset: e.target.value as AutomationBadgeLink['preset'] })}
          className={SELECT}
        >
          {PRESETS.map((p) => (
            <option key={p.value} value={p.value}>
              {t(p.labelKey)}
            </option>
          ))}
        </select>
        {trigger.link.preset === 'custom' && (
          <div className="space-y-1 pt-1">
            <input
              value={trigger.link.custom}
              aria-label={t('badge-drop-fields-your-link')}
              onChange={(e) => setLink({ custom: e.target.value })}
              placeholder="https://example.com/badges/{badge.id}"
              spellCheck={false}
              className={INPUT}
            />
            <p className={HINT}>{t('badge-drop-fields-custom-hint', { id: '{badge.id}', version: '{badge.version}' })}</p>
          </div>
        )}
      </Field>
      {trigger.link.preset !== 'none' && previewLink && (
        <div className="space-y-1.5 rounded-md bg-background/40 px-2.5 py-2">
          <span className="block text-[11px] text-textMuted">{t('badge-drop-fields-newest-badge')}</span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 break-all font-mono text-[11.5px] text-textSecondary">{previewLink}</span>
            <button type="button" onClick={runCheck} disabled={checking} className={QUIET_BUTTON}>
              {checking ? t('badge-drop-fields-checking') : t('badge-drop-fields-check-it')}
            </button>
          </div>
          {answer && (
            <p className={`text-[12px] leading-relaxed ${answer.ready ? 'text-textSecondary' : `text-warning ${LIGHT_WARN}`}`}>
              {answer.message}
            </p>
          )}
        </div>
      )}
      {trigger.link.preset !== 'none' && (
        <Field label={t('badge-drop-fields-not-ready')}>
          <select
            value={trigger.link.if_not_ready}
            aria-label={t('badge-drop-fields-not-ready')}
            onChange={(e) => setLink({ if_not_ready: e.target.value as AutomationBadgeLink['if_not_ready'] })}
            className={SELECT}
          >
            <option value="streamnook">{t('badge-drop-fields-not-ready-streamnook')}</option>
            <option value="no_link">{t('badge-drop-fields-not-ready-no-link')}</option>
          </select>
        </Field>
      )}
      <Field
        label={t('badge-drop-fields-batch')}
        hint={t('badge-drop-fields-batch-hint')}
        error={errorAt(errors, 'when.batch_text')}
      >
        <textarea
          value={trigger.batch_text}
          rows={2}
          maxLength={500}
          aria-label={t('badge-drop-fields-batch')}
          onChange={(e) => onChange({ ...trigger, batch_text: e.target.value })}
          placeholder={t('badge-drop-fields-batch-placeholder', { count: '{badge.count}', badges: '{badges}' })}
          className={`${INPUT} resize-y`}
        />
      </Field>
    </div>
  );
}
