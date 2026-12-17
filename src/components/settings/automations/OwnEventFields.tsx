// The P3 triggers' fields: a reward picker for "Someone redeems a reward",
// the live or offline choice for "A channel goes live or offline", and the If
// block of every P3 rule (their channel is yours, or the ones a live change names).
import { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { AutomationConditions, AutomationFieldError, AutomationRule, AutomationTrigger } from '../../../types';
import { ChannelPicker } from '../ChannelPicker';
import { automationsApi, errorAt, errorText, rewardLabel, type OwnReward } from '../../../utils/automations';
import { Disclosure, Field, HINT, NamesInput, QUIET_BUTTON, SELECT, SwitchLine } from './parts';
import { useT } from '../../../i18n';
import { useFormat } from '../../../i18n/format';

const MAX_CHATS = 25;

type RewardTrigger = Extract<AutomationTrigger, { kind: 'reward_redeemed' }>;
type LiveTrigger = Extract<AutomationTrigger, { kind: 'live_change' }>;

const OWN_HINT_KEYS: Partial<Record<AutomationTrigger['kind'], string>> = {
  follow: 'own-event-fields-hint-follow',
  poll_started: 'own-event-fields-hint-poll-started',
  prediction_started: 'own-event-fields-hint-prediction-started',
};

type RewardState =
  | { status: 'loading' }
  | { status: 'ready'; rewards: OwnReward[] }
  | { status: 'error'; message: string };

function RewardPicker({
  trigger,
  ownerId,
  errors,
  onChange,
}: {
  trigger: RewardTrigger;
  ownerId: string;
  errors: readonly AutomationFieldError[];
  onChange: (next: AutomationTrigger) => void;
}) {
  const t = useT();
  const fmt = useFormat();
  const [state, setState] = useState<RewardState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    automationsApi
      .ownRewards(ownerId || null)
      .then((rewards) => {
        if (live) setState({ status: 'ready', rewards });
      })
      .catch((e: unknown) => {
        if (live) setState({ status: 'error', message: errorText(e) });
      });
    return () => {
      live = false;
    };
  }, [ownerId, attempt]);

  const chosen = trigger.reward_id ?? '';
  const rewards = state.status === 'ready' ? state.rewards : [];
  const missing = chosen !== '' && !rewards.some((r) => r.id === chosen);
  return (
    <Field
      label={t('own-event-fields-reward')}
      hint={
        state.status === 'error'
          ? undefined
          : state.status === 'ready' && rewards.length === 0
            ? t('own-event-fields-reward-hint-none')
            : t('own-event-fields-reward-hint')
      }
      error={errorAt(errors, 'when.reward_id')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={chosen}
          aria-label={t('own-event-fields-reward')}
          disabled={state.status === 'loading'}
          onChange={(e) => onChange({ ...trigger, reward_id: e.target.value === '' ? null : e.target.value })}
          className={SELECT}
        >
          <option value="">{state.status === 'loading' ? t('own-event-fields-reward-loading') : t('own-event-fields-reward-any')}</option>
          {missing && (
            <option value={chosen}>
              {state.status === 'ready' ? t('own-event-fields-reward-missing') : t('own-event-fields-reward-chosen')}
            </option>
          )}
          {rewards.map((r) => (
            <option key={r.id} value={r.id}>
              {rewardLabel(r, t, fmt)}
            </option>
          ))}
        </select>
        {state.status === 'error' && (
          <button
            type="button"
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
            className={QUIET_BUTTON}
          >
            {t('common-try-again')}
          </button>
        )}
      </div>
      {state.status === 'error' && (
        <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-error">
          <AlertCircle size={13} className="mt-0.5 shrink-0" />
          <span>{state.message}</span>
        </p>
      )}
    </Field>
  );
}

export function OwnEventFields({
  trigger,
  ownerId,
  errors,
  onChange,
}: {
  trigger: AutomationTrigger;
  ownerId: string;
  errors: readonly AutomationFieldError[];
  onChange: (next: AutomationTrigger) => void;
}) {
  const t = useT();
  if (trigger.kind === 'reward_redeemed') {
    // Keyed by the owner, so another account's rewards load from a fresh "loading" (no setState in an effect).
    return <RewardPicker key={ownerId} trigger={trigger} ownerId={ownerId} errors={errors} onChange={onChange} />;
  }
  const hintKey = OWN_HINT_KEYS[trigger.kind];
  return hintKey ? <p className={HINT}>{t(hintKey)}</p> : null;
}

export function LiveChangeFields({ trigger, onChange }: { trigger: LiveTrigger; onChange: (next: AutomationTrigger) => void }) {
  const t = useT();
  return (
    <Field label={t('own-event-fields-when-it')}>
      <select
        value={trigger.online ? 'online' : 'offline'}
        aria-label={t('own-event-fields-when-it')}
        onChange={(e) => onChange({ ...trigger, online: e.target.value === 'online' })}
        className={SELECT}
      >
        <option value="online">{t('own-event-fields-goes-live')}</option>
        <option value="offline">{t('own-event-fields-goes-offline')}</option>
      </select>
    </Field>
  );
}

/** The If block of a P3 rule: your own channel (with a live switch and who to skip), or the channels a live change watches. */
export function EdgeIf({
  ownEvent,
  draft,
  errors,
  addChannel,
  setIf,
}: {
  ownEvent: boolean;
  draft: AutomationRule;
  errors: readonly AutomationFieldError[];
  addChannel: (login: string, roomId: string) => void;
  setIf: (patch: Partial<AutomationConditions>) => void;
}) {
  const t = useT();
  const scope = draft.only_if.channels;
  if (ownEvent) {
    return (
      <>
        <p className={HINT}>{t('own-event-fields-own-channel')}</p>
        <SwitchLine
          label={t('own-event-fields-only-live')}
          description={t('own-event-fields-only-live-desc')}
          on={draft.only_if.only_live}
          onChange={() => setIf({ only_live: !draft.only_if.only_live })}
        />
        <Disclosure label={t('own-event-fields-more-conditions')}>
          <Field label={t('own-event-fields-skip-people')} hint={t('own-event-fields-names-hint')}>
            <NamesInput
              values={draft.only_if.skip_users}
              label={t('own-event-fields-skip-people')}
              placeholder="nightbot, streamelements"
              onCommit={(skip_users) => setIf({ skip_users })}
            />
          </Field>
          <Field label={t('own-event-fields-only-people')} hint={t('own-event-fields-only-people-hint')}>
            <NamesInput
              values={draft.only_if.only_users}
              label={t('own-event-fields-only-people')}
              onCommit={(only_users) => setIf({ only_users })}
            />
          </Field>
        </Disclosure>
      </>
    );
  }
  const list = scope.kind === 'these' ? scope.list : [];
  return (
    <Field label={t('own-event-fields-channels')} hint={t('own-event-fields-channels-hint')} error={errorAt(errors, 'only_if.channels')}>
      <div className="space-y-1.5">
        {list.map((c, i) => {
          const chatError = errorAt(errors, `only_if.channels.list[${i}]`);
          return (
            <div key={c.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 rounded-md bg-background/40 px-2.5 py-1.5">
                <span className="truncate text-[13px] text-textPrimary">#{c.name || c.key}</span>
                <button
                  type="button"
                  onClick={() => setIf({ channels: { kind: 'these', list: list.filter((x) => x.id !== c.id) } })}
                  className="rounded p-0.5 text-textMuted transition-colors hover:text-textPrimary"
                  aria-label={t('own-event-fields-remove-channel', { name: c.name || c.key })}
                >
                  <X size={13} />
                </button>
              </div>
              {chatError && <p className="text-[12px] text-error">{chatError}</p>}
            </div>
          );
        })}
        {list.length < MAX_CHATS && <ChannelPicker label={t('own-event-fields-add-channel')} onPick={addChannel} />}
      </div>
    </Field>
  );
}
