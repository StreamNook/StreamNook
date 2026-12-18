// "Make it a rule" and "Turn back on": the two buttons a reminder gets, on the
// Reminders section and in the Automations group. Rust does the work; these call
// it and say what came back. A refusal ("Already a rule") shows under the button.
import { useState } from 'react';
import { Check } from 'lucide-react';
import { useAppStore } from '../../../stores/AppStore';
import { useAutomationStatusStore } from '../../../hooks/useAutomationStatus';
import { errorText } from '../../../utils/automations';
import { convertReminder, restoreReminder, ruleMadeFrom } from '../../../utils/reminderRules';
import { Tooltip } from '../../ui/Tooltip';
import { QUIET_BUTTON } from './parts';
import { useT } from '../../../i18n';

const PROBLEM = 'max-w-xs text-right text-[11.5px] leading-snug text-error';

export function MakeRuleButton({ reminderId }: { reminderId: string }) {
  const t = useT();
  const openSettings = useAppStore((s) => s.openSettings);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = () => {
    setBusy(true);
    setProblem(null);
    convertReminder(reminderId)
      .then((answer) => openSettings('Automations', undefined, `rule:${answer.rule_id}`))
      .catch((e: unknown) => setProblem(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Tooltip
        content={
          <span className="block max-w-[32ch] text-left leading-relaxed">
            {t('reminder-rule-actions-make-rule-tip')}
          </span>
        }
      >
        <button type="button" onClick={run} disabled={busy} className={QUIET_BUTTON}>
          {t('automations-reminder-make-rule')}
        </button>
      </Tooltip>
      {problem && (
        <p role="alert" className={PROBLEM}>
          {problem}
        </p>
      )}
    </div>
  );
}

export function ConvertedNote({ reminderId, compact = false }: { reminderId: string; compact?: boolean }) {
  const t = useT();
  const openSettings = useAppStore((s) => s.openSettings);
  const ruleId = useAutomationStatusStore((s) => ruleMadeFrom(s.status, reminderId));
  const [problem, setProblem] = useState<string | null>(null);

  const back = () => {
    setProblem(null);
    restoreReminder(reminderId).catch((e: unknown) => setProblem(errorText(e)));
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div
        className={
          compact
            ? 'flex items-center gap-2'
            : 'flex w-full flex-wrap items-center justify-between gap-2 rounded-md bg-background/40 px-2.5 py-1.5'
        }
      >
        <span className="inline-flex items-center gap-1 text-[12px] text-textMuted">
          <Check size={12} className="text-accent" />
          {t('automations-reminder-now-a-rule')}
        </span>
        <span className="flex items-center gap-2">
          {ruleId && (
            <button
              type="button"
              onClick={() => openSettings('Automations', undefined, `rule:${ruleId}`)}
              className={QUIET_BUTTON}
            >
              {t('automations-reminder-open-rule')}
            </button>
          )}
          <button type="button" onClick={back} className={QUIET_BUTTON}>
            {t('automations-reminder-turn-back-on')}
          </button>
        </span>
      </div>
      {problem && (
        <p role="alert" className={PROBLEM}>
          {problem}
        </p>
      )}
    </div>
  );
}
