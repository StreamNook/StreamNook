// One automation rule, opened in place of the Automations page. The draft is the
// editor's own until Save; Rust checks it, merges it over the stored rule and
// refuses a save made from an older copy.
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, CircleAlert, Copy, Plus, Trash2, X } from 'lucide-react';
import type {
  AutomationAction,
  AutomationChannelScope,
  AutomationConditions,
  AutomationFieldError,
  AutomationLimits,
  AutomationMatchMode,
  AutomationPlatform,
  AutomationRule,
  AutomationSenderRole,
  AutomationTrigger,
  AutomationWeekday,
} from '../../../types';
import { SegmentedSelect, SwitchList } from '../_primitives';
import { useT } from '../../../i18n';
import { useFormat } from '../../../i18n/format';
import { ChannelPicker } from '../ChannelPicker';
import { IS_MOBILE } from '../../../utils/platform';
import { ProviderMark } from '../../ProviderLogo';
import { makeKey } from '../../../utils/providerKey';
import { refreshAutomationStatus } from '../../../hooks/useAutomationStatus';
import {
  accountRef,
  actionOf,
  automationsApi,
  canPost,
  errorAt,
  errorText,
  eventsOn,
  isOutward,
  loadAutomationVariables,
  newElementId,
  offeredP2Actions,
  platformAccountRef,
  previewSample,
  providerOfKey,
  saveRuleChecked,
  rulePlatform,
  sameRuleBody,
  secondsText,
  isEdgeKind,
  isOwnEventKind,
  withPlatforms,
  withTrigger,
  type AutomationAccount,
  type AutomationPlatformAccount,
  type AutomationTestRule,
  type AutomationVariable,
  type TriggerKind,
} from '../../../utils/automations';
import { ActionEditor } from './ActionEditor';
import { EdgeIf, LiveChangeFields, OwnEventFields } from './OwnEventFields';
import { BadgeDropFields } from './BadgeDropFields';
import { WhatChanges } from './WhatChanges';
import {
  ACTION_ICONS,
  ACTION_MENU,
  ACTION_MENU_SECTIONS,
  ACTION_NAME_KEYS,
  ACTION_SECTION_KEYS,
  EVENT_ITEMS,
  P2_TRIGGERS,
  PLATFORM_ITEMS,
  ROLE_ITEMS,
} from './labels';
import { ExpressionField, P2TriggerFields, isP2Trigger } from './P2Fields';
import {
  AccountFace,
  Block,
  CountChip,
  DANGER_BUTTON,
  Disclosure,
  ErrorLine,
  Field,
  GHOST_BUTTON,
  HINT,
  INPUT,
  MenuButton,
  NamesInput,
  NumberField,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
  RowField,
  RuleTag,
  SELECT,
  SwitchLine,
  type MenuItem,
} from './parts';

const MAX_ACTIONS = 5;
const MAX_CHATS = 25;
const PREVIEW_DELAY_MS = 400;

const TRIGGERS: { value: TriggerKind; labelKey: string }[] = [
  { value: 'mention', labelKey: 'rule-editor-trigger-mention' },
  { value: 'message', labelKey: 'rule-editor-trigger-message' },
  { value: 'first_message', labelKey: 'rule-editor-trigger-first-message' },
  { value: 'channel_event', labelKey: 'rule-editor-trigger-channel-event' },
  { value: 'badge_drop', labelKey: 'rule-editor-trigger-badge-drop' },
  { value: 'follow', labelKey: 'rule-editor-trigger-follow' },
  { value: 'reward_redeemed', labelKey: 'rule-editor-trigger-reward' },
  { value: 'poll_started', labelKey: 'rule-editor-trigger-poll' },
  { value: 'prediction_started', labelKey: 'rule-editor-trigger-prediction' },
  { value: 'live_change', labelKey: 'rule-editor-trigger-live-change' },
  ...P2_TRIGGERS,
];

const MODES: { value: AutomationMatchMode; labelKey: string }[] = [
  { value: 'contains', labelKey: 'rule-editor-mode-contains' },
  { value: 'any_word', labelKey: 'rule-editor-mode-any-word' },
  { value: 'all_words', labelKey: 'rule-editor-mode-all-words' },
  { value: 'phrase', labelKey: 'rule-editor-mode-phrase' },
  { value: 'starts_with', labelKey: 'rule-editor-mode-starts-with' },
  { value: 'exact', labelKey: 'rule-editor-mode-exact' },
  { value: 'regex', labelKey: 'rule-editor-mode-regex' },
];

const SCOPES: { value: AutomationChannelScope['kind']; labelKey: string }[] = [
  { value: 'own', labelKey: 'rule-editor-scope-own' },
  { value: 'these', labelKey: 'rule-editor-scope-these' },
  { value: 'any_open', labelKey: 'rule-editor-scope-any-open' },
  { value: 'watching', labelKey: 'rule-editor-scope-watching' },
];

const DAYS: { id: AutomationWeekday; labelKey: string }[] = [
  { id: 'mon', labelKey: 'settings-opt-monday' },
  { id: 'tue', labelKey: 'settings-opt-tuesday' },
  { id: 'wed', labelKey: 'settings-opt-wednesday' },
  { id: 'thu', labelKey: 'settings-opt-thursday' },
  { id: 'fri', labelKey: 'settings-opt-friday' },
  { id: 'sat', labelKey: 'settings-opt-saturday' },
  { id: 'sun', labelKey: 'settings-opt-sunday' },
];

type EventTrigger = Extract<AutomationTrigger, { kind: 'channel_event' }>;
type MinimumField = 'min_months' | 'min_gifts' | 'min_viewers' | 'min_bits';

function withMinimum(when: EventTrigger, field: MinimumField, value: number): EventTrigger {
  return {
    ...when,
    min_months: field === 'min_months' ? value : when.min_months,
    min_gifts: field === 'min_gifts' ? value : when.min_gifts,
    min_viewers: field === 'min_viewers' ? value : when.min_viewers,
    min_bits: field === 'min_bits' ? value : when.min_bits,
  };
}

const MINIMUMS: { event: 'resub' | 'gift_bomb' | 'raid' | 'cheer'; field: MinimumField; labelKey: string; suffixKey: string }[] = [
  { event: 'resub', field: 'min_months', labelKey: 'rule-editor-min-resub-label', suffixKey: 'rule-editor-min-resub-suffix' },
  { event: 'gift_bomb', field: 'min_gifts', labelKey: 'rule-editor-min-gift-bomb-label', suffixKey: 'rule-editor-min-gift-bomb-suffix' },
  { event: 'raid', field: 'min_viewers', labelKey: 'rule-editor-min-raid-label', suffixKey: 'rule-editor-min-raid-suffix' },
  { event: 'cheer', field: 'min_bits', labelKey: 'rule-editor-min-cheer-label', suffixKey: 'rule-editor-min-cheer-suffix' },
];

function scopeOf(kind: AutomationChannelScope['kind'], current: AutomationChannelScope): AutomationChannelScope {
  switch (kind) {
    case 'these':
      return { kind, list: current.kind === 'these' ? current.list : [] };
    case 'own':
      return { kind };
    case 'any_open':
      return { kind };
    case 'watching':
      return { kind };
  }
}

function useVariables(): AutomationVariable[] {
  const [vars, setVars] = useState<AutomationVariable[]>([]);
  useEffect(() => {
    let live = true;
    void loadAutomationVariables().then((v) => {
      if (live) setVars(v);
    });
    return () => {
      live = false;
    };
  }, []);
  return vars;
}

function usePreview(draft: AutomationRule): AutomationTestRule | null {
  const t = useT();
  const [result, setResult] = useState<AutomationTestRule | null>(null);
  const key = JSON.stringify(draft);
  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      const rule = JSON.parse(key) as AutomationRule;
      automationsApi
        .test(previewSample(rule, t))
        .then((r) => {
          if (live) setResult(r.rules[0] ?? null);
        })
        .catch(() => {
          if (live) setResult(null);
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [key, t]);
  return result;
}

interface RuleEditorProps {
  /** The rule as stored, or a new rule's start. */
  initial: AutomationRule;
  isNew: boolean;
  /** Rust's one line about what the stored rule does. */
  summary: string;
  accounts: readonly AutomationAccount[];
  /** The connected Kick account, for a Kick rule's Send as. */
  platformAccounts: readonly AutomationPlatformAccount[];
  /** Whether rules may post in chats that aren't yours. */
  otherChannelsOn: boolean;
  onClose: () => void;
  onSaved: (rule: AutomationRule) => void;
  onDuplicate: (copy: AutomationRule) => void;
}

export function RuleEditor({
  initial,
  isNew,
  summary,
  accounts,
  platformAccounts,
  otherChannelsOn,
  onClose,
  onSaved,
  onDuplicate,
}: RuleEditorProps) {
  const t = useT();
  const fmt = useFormat();
  const [stored, setDraft] = useState<AutomationRule>(initial);
  const kickAccount = platformAccounts.find((a) => a.provider === 'kick');
  // A Kick rule that posts sends as the connected Kick account, so its sender follows a connect or a
  // switch; derived here and sent with the save, never set in an effect.
  const draft =
    kickAccount && rulePlatform(stored) === 'kick' && stored.actions.some(isOutward) && stored.send_as.id !== kickAccount.id
      ? { ...stored, send_as: platformAccountRef(kickAccount) }
      : stored;
  const [errors, setErrors] = useState<AutomationFieldError[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const variables = useVariables();
  const preview = usePreview(draft);

  const dirty = isNew || !sameRuleBody(draft, initial);
  const when = draft.when;
  const badge = when.kind === 'badge_drop';
  const chatTrigger = when.kind === 'message' || when.kind === 'mention';
  const ownEvent = isOwnEventKind(when.kind);
  const edge = isEdgeKind(when.kind);
  const scope = draft.only_if.channels;
  const hours = draft.only_if.hours;
  const hasOutward = draft.actions.some(isOutward);
  const platforms = draft.only_if.platforms;
  const platform = rulePlatform(draft);
  const twitchOnly = platforms.every((p) => p === 'twitch');
  const eventItems = EVENT_ITEMS.filter((item) => eventsOn(platforms).includes(item.id));
  const platformHint = platforms.some((p) => p === 'youtube' || p === 'tiktok')
    ? t('rule-editor-platforms-hint-social')
    : hasOutward
      ? t('rule-editor-platforms-hint-posts')
      : t('rule-editor-platforms-hint-many');

  const update = (fn: (r: AutomationRule) => AutomationRule) => {
    setDraft(fn);
    setMessage(null);
  };
  const setIf = (patch: Partial<AutomationConditions>) => update((r) => ({ ...r, only_if: { ...r.only_if, ...patch } }));
  const setLimits = (patch: Partial<AutomationLimits>) => update((r) => ({ ...r, limits: { ...r.limits, ...patch } }));
  const setAction = (index: number, next: AutomationAction) =>
    update((r) => ({ ...r, actions: r.actions.map((a, i) => (i === index ? next : a)) }));
  const moveAction = (index: number, dir: -1 | 1) =>
    update((r) => {
      const target = index + dir;
      if (target < 0 || target >= r.actions.length) return r;
      const actions = r.actions.slice();
      [actions[index], actions[target]] = [actions[target], actions[index]];
      return { ...r, actions };
    });
  const toggleRole = (role: AutomationSenderRole) =>
    setIf({
      roles: draft.only_if.roles.includes(role)
        ? draft.only_if.roles.filter((r) => r !== role)
        : [...draft.only_if.roles, role],
    });
  const addChannel = (login: string, roomId: string, provider: AutomationPlatform) => {
    // Twitch's key is built in Rust; another platform's names it here.
    const key = provider === 'twitch' ? '' : makeKey(provider, login);
    if (scope.kind !== 'these' || scope.list.some((c) => providerOfKey(c.key) === provider && c.name === login)) return;
    setIf({ channels: { kind: 'these', list: [...scope.list, { id: newElementId('c'), key, room_id: roomId, name: login }] } });
  };
  const togglePlatform = (id: AutomationPlatform) => {
    const has = platforms.includes(id);
    // A rule that posts runs on one platform, so a choice replaces; one that only notifies may watch several.
    const next = hasOutward ? [id] : has ? platforms.filter((p) => p !== id) : [...platforms, id];
    update((r) => withPlatforms(r, next, kickAccount));
  };
  const addAction = (kind: AutomationAction['kind']) =>
    kind === 'reply' || kind === 'send'
      ? update((r) => withPlatforms({ ...r, actions: [...r.actions, actionOf(kind)] }, [rulePlatform(r)], kickAccount))
      : update((r) => ({ ...r, actions: [...r.actions, actionOf(kind)] }));

  const addable: AutomationAction['kind'][] = [
    ...(!badge && !edge && platforms.every(canPost) ? (['reply'] as const) : []),
    ...(platforms.every(canPost) ? (['send'] as const) : []),
    'notify',
    'speak',
    ...(when.kind === 'message' ? (['highlight'] as const) : []),
    ...(!badge ? offeredP2Actions(draft.when, accounts.some((a) => a.id === draft.send_as.id && a.main)) : []),
  ];
  const addItems: MenuItem[] = ACTION_MENU_SECTIONS.flatMap((section) =>
    addable
      .filter((kind) => ACTION_MENU[kind].section === section)
      .map((kind) => ({
        id: kind,
        label: t(ACTION_NAME_KEYS[kind]),
        help: t(ACTION_MENU[kind].helpKey),
        icon: ACTION_ICONS[kind],
        section: t(ACTION_SECTION_KEYS[section]),
        onSelect: () => addAction(kind),
      })),
  );

  const save = () => {
    setSaving(true);
    setMessage(null);
    saveRuleChecked(draft, isNew ? 0 : draft.updated_ms)
      .then(({ rule: sent, answer: res, problems }) => {
        if (!res) {
          setErrors(problems);
          setMessage(t('rule-editor-fix-fields'));
          return;
        }
        if (sent !== draft) setDraft(sent);
        setErrors(res.errors);
        setStale(false);
        if (res.saved) {
          onSaved(res.rule);
          return;
        }
        setDraft(res.rule);
        // Rust writes nothing when there are errors, so a save with errors is never "Saved".
        setMessage(t('rule-editor-fix-fields'));
      })
      .catch((e: unknown) => {
        setMessage(errorText(e));
        setStale(!isNew);
      })
      .finally(() => setSaving(false));
  };

  const remove = () => {
    automationsApi
      .deleteRule(draft.id)
      .then(() => {
        void refreshAutomationStatus();
        onClose();
      })
      .catch((e: unknown) => setMessage(errorText(e)));
  };

  const setLive = (live: boolean) => {
    automationsApi
      .setRuleFlags(initial.id, { live })
      .then(() => void refreshAutomationStatus())
      .catch((e: unknown) => setMessage(errorText(e)));
  };

  const scopeHint =
    scope.kind !== 'own' && !otherChannelsOn
      ? t('rule-editor-scope-hint-other')
      : scope.kind === 'any_open'
        ? t('rule-editor-scope-hint-tray')
        : undefined;

  const signedIn = accounts.some((a) => a.id === draft.send_as.id);
  const ruleError = errorAt(errors, 'rules') ?? errorAt(errors, 'owner');
  const nameError = errorAt(errors, 'name');

  const moreParts = [
    draft.only_if.skip_users.length > 0 ? t('rule-editor-summary-skips', { count: draft.only_if.skip_users.length }) : null,
    draft.only_if.only_users.length > 0 ? t('rule-editor-summary-only', { count: draft.only_if.only_users.length }) : null,
    chatTrigger && draft.only_if.shared_chat ? t('rule-editor-shared-chat') : null,
    hours ? t('rule-editor-summary-hours', { from: hours.from, to: hours.to }) : null,
  ].filter((part): part is string => part !== null);
  const moreSummary =
    fmt.list(moreParts, 'unit') ||
    (chatTrigger ? t('rule-editor-summary-people-hours-chat') : t('rule-editor-summary-people-hours'));
  const limits = draft.limits;
  const paceSummary = fmt.list(
    [
      !badge ? t('rule-editor-pace-per-chat', { time: secondsText(limits.rule_cooldown_seconds, t) }) : null,
      !badge ? t('rule-editor-pace-per-person', { time: secondsText(limits.user_cooldown_seconds, t) }) : null,
      t('rule-editor-pace-per-hour', { count: limits.max_per_hour }),
    ].filter((part): part is string => part !== null),
    'unit',
  );
  const sendAs = accounts.find((a) => a.id === draft.send_as.id) ?? draft.send_as;

  return (
    <div className={IS_MOBILE ? 'space-y-6' : 'space-y-7'}>
      <div className={IS_MOBILE ? 'px-4' : ''}>
        <button
          type="button"
          onClick={onClose}
          className="-ml-1.5 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[13px] font-medium text-textSecondary transition-colors hover:text-textPrimary"
        >
          <ChevronLeft size={16} />
          {t('rule-editor-back')}
        </button>
        <div className="mt-3 flex flex-wrap items-start gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <input
              value={draft.name}
              maxLength={60}
              aria-label={t('rule-editor-name')}
              onChange={(e) => update((r) => ({ ...r, name: e.target.value }))}
              placeholder={isNew ? t('rule-editor-name-placeholder') : t('automations-rule-untitled')}
              className="-mx-2 w-[calc(100%+1rem)] rounded-md bg-transparent px-2 py-0.5 text-[18px] font-semibold text-textPrimary outline-none transition-colors placeholder:text-textMuted hover:bg-textPrimary/[0.05] focus:bg-textPrimary/[0.06] focus:ring-1 focus:ring-accent/40"
            />
            {nameError ? (
              <ErrorLine className="mt-1">{nameError}</ErrorLine>
            ) : (
              <p className={`mt-0.5 ${HINT}`}>{isNew ? t('rule-editor-new-rule-note') : summary}</p>
            )}
          </div>
          {isNew ? (
            <RuleTag live={false} />
          ) : (
            <SegmentedSelect
              value={initial.live ? 'live' : 'test'}
              options={[
                { value: 'test', label: 'Test' },
                { value: 'live', label: 'Live' },
              ]}
              onChange={(v) => setLive(v === 'live')}
            />
          )}
        </div>
      </div>

      {(message || ruleError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-error/30 bg-error/5 px-3.5 py-2.5">
          <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-textPrimary">
            <CircleAlert size={14} className="mt-[3px] shrink-0 text-error" aria-hidden />
            {message ?? ruleError}
          </p>
          {stale && (
            <button
              type="button"
              onClick={() => {
                setDraft(initial);
                setStale(false);
                setMessage(null);
                setErrors([]);
              }}
              className={QUIET_BUTTON}
            >
              {t('rule-editor-use-saved')}
            </button>
          )}
        </div>
      )}

      <WhatChanges ruleId={draft.id} />

      <Block title={t('rule-editor-block-when')}>
        <RowField label={t('rule-editor-trigger')}>
          <select
            value={when.kind}
            aria-label={t('rule-editor-trigger')}
            onChange={(e) => update((r) => withTrigger(r, e.target.value as TriggerKind))}
            className={SELECT}
          >
            {TRIGGERS.filter((option) => twitchOnly || option.value !== 'badge_drop').map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </select>
        </RowField>

        {when.kind === 'message' && (
          <>
            <RowField label={t('rule-editor-match')}>
              <select
                value={when.text.mode}
                aria-label={t('rule-editor-match')}
                onChange={(e) =>
                  update((r) => ({ ...r, when: { ...when, text: { ...when.text, mode: e.target.value as AutomationMatchMode } } }))
                }
                className={SELECT}
              >
                {MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {t(m.labelKey)}
                  </option>
                ))}
              </select>
            </RowField>
            <Field label={t('rule-editor-words')} error={errorAt(errors, 'when.text.pattern')}>
              <input
                value={when.text.pattern}
                maxLength={200}
                aria-label={t('rule-editor-words')}
                spellCheck={false}
                onChange={(e) => update((r) => ({ ...r, when: { ...when, text: { ...when.text, pattern: e.target.value } } }))}
                placeholder={when.text.mode === 'regex' ? '^!discord\\b' : 'discord'}
                className={INPUT}
              />
            </Field>
            <SwitchLine
              label={t('rule-editor-match-case')}
              description={t('rule-editor-match-case-desc')}
              on={when.text.case_sensitive}
              onChange={() =>
                update((r) => ({ ...r, when: { ...when, text: { ...when.text, case_sensitive: !when.text.case_sensitive } } }))
              }
            />
          </>
        )}

        {when.kind === 'mention' && (
          <SwitchLine
            label={t('rule-editor-replies-count')}
            description={t('rule-editor-replies-count-desc')}
            on={when.replies_too}
            onChange={() => update((r) => ({ ...r, when: { ...when, replies_too: !when.replies_too } }))}
          />
        )}

        {when.kind === 'first_message' && <p className={HINT}>{t('rule-editor-first-message-note')}</p>}

        {when.kind === 'channel_event' && (
          <>
            <Field label={t('rule-editor-events')} error={errorAt(errors, 'when.events')}>
              <SwitchList
                items={eventItems.map((item) => ({ id: item.id, label: t(item.labelKey) }))}
                isOn={(id) => when.events.some((e) => e === id)}
                onToggle={(id) =>
                  update((r) => ({
                    ...r,
                    when: {
                      ...when,
                      events: when.events.some((e) => e === id)
                        ? when.events.filter((e) => e !== id)
                        : [...when.events, ...EVENT_ITEMS.filter((item) => item.id === id).map((item) => item.id)],
                    },
                  }))
                }
              />
            </Field>
            {MINIMUMS.filter((m) => when.events.includes(m.event)).map((m) => (
              <RowField key={m.field} label={t(m.labelKey)}>
                <NumberField
                  value={when[m.field]}
                  min={0}
                  max={1_000_000}
                  label={t(m.labelKey)}
                  suffix={t(m.suffixKey)}
                  onChange={(v) => update((r) => ({ ...r, when: withMinimum(when, m.field, v) }))}
                />
              </RowField>
            ))}
          </>
        )}

        {isP2Trigger(when) && <P2TriggerFields when={when} errors={errors} onChange={(next) => update((r) => ({ ...r, when: next }))} />}

        {when.kind === 'badge_drop' && (
          <BadgeDropFields
            trigger={when}
            errors={errors}
            previewLink={preview?.link ?? null}
            onChange={(next) => update((r) => ({ ...r, when: next }))}
          />
        )}

        {ownEvent && (
          <OwnEventFields
            trigger={when}
            ownerId={draft.owner.id}
            errors={errors}
            onChange={(next) => update((r) => ({ ...r, when: next }))}
          />
        )}

        {when.kind === 'live_change' && (
          <LiveChangeFields trigger={when} onChange={(next) => update((r) => ({ ...r, when: next }))} />
        )}
      </Block>

      <Block title={t('rule-editor-block-only-if')}>
        {badge ? (
          <p className={HINT}>{t('rule-editor-badge-note')}</p>
        ) : edge ? (
          <EdgeIf ownEvent={ownEvent} draft={draft} errors={errors} addChannel={(login, roomId) => addChannel(login, roomId, 'twitch')} setIf={setIf} />
        ) : (
          <>
            <Field label={t('rule-editor-platforms')} hint={platformHint} error={errorAt(errors, 'only_if.platforms')}>
              <div role="group" aria-label={t('rule-editor-platforms')}>
                <SwitchList
                  items={PLATFORM_ITEMS.map((item) => ({ ...item, mark: <ProviderMark provider={item.id} size={16} /> }))}
                  isOn={(id) => platforms.some((p) => p === id)}
                  onToggle={(id) => {
                    const item = PLATFORM_ITEMS.find((p) => p.id === id);
                    if (item) togglePlatform(item.id);
                  }}
                />
              </div>
            </Field>
            <div className="space-y-2.5">
              <RowField label={t('rule-editor-where')} hint={scopeHint} error={errorAt(errors, 'only_if.channels')}>
                <select
                  value={scope.kind}
                  aria-label={t('rule-editor-where')}
                  onChange={(e) => setIf({ channels: scopeOf(e.target.value as AutomationChannelScope['kind'], scope) })}
                  className={SELECT}
                >
                  {SCOPES.filter((s) => s.value !== 'watching' || platforms.includes('twitch')).map((s) => (
                    <option key={s.value} value={s.value}>
                      {t(s.labelKey)}
                    </option>
                  ))}
                </select>
              </RowField>
              {scope.kind === 'these' && (
                <div className="space-y-1.5">
                  {scope.list.map((c, i) => {
                    const chatError = errorAt(errors, `only_if.channels.list[${i}]`);
                    return (
                      <div key={c.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-textPrimary/[0.045] px-2.5 py-1.5">
                          <span className="flex min-w-0 items-center gap-1.5">
                            {!twitchOnly && <ProviderMark provider={providerOfKey(c.key)} size={13} />}
                            <span className="truncate text-[13px] text-textPrimary">#{c.name || c.key}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setIf({ channels: { kind: 'these', list: scope.list.filter((x) => x.id !== c.id) } })}
                            className="rounded p-0.5 text-textMuted transition-colors hover:text-textPrimary"
                            aria-label={t('rule-editor-remove-chat', { name: c.name || c.key })}
                          >
                            <X size={13} />
                          </button>
                        </div>
                        {chatError && <ErrorLine>{chatError}</ErrorLine>}
                      </div>
                    );
                  })}
                  {scope.list.length < MAX_CHATS && (
                    <ChannelPicker
                      label={t('rule-editor-add-channel')}
                      providers={platforms}
                      // The picker searches only the platforms named here, so the pick is one of them.
                      onPick={(login, id, provider) => addChannel(login, id, provider as AutomationPlatform)}
                    />
                  )}
                </div>
              )}
            </div>
            <Field label={t('rule-editor-from-roles')} hint={t('rule-editor-from-roles-hint')}>
              <SwitchList
                items={ROLE_ITEMS.map((item) => ({ id: item.id, label: t(item.labelKey) }))}
                isOn={(id) => draft.only_if.roles.some((r) => r === id)}
                onToggle={(id) => {
                  const role = ROLE_ITEMS.find((item) => item.id === id)?.id;
                  if (role) toggleRole(role);
                }}
              />
            </Field>
            {twitchOnly && (
              <SwitchLine
                label={t('rule-editor-only-live')}
                description={t('rule-editor-only-live-desc')}
                on={draft.only_if.only_live}
                onChange={() => setIf({ only_live: !draft.only_if.only_live })}
              />
            )}
            <SwitchLine
              label={t('rule-editor-only-away')}
              description={IS_MOBILE ? t('rule-editor-only-away-desc-mobile') : t('rule-editor-only-away-desc')}
              on={draft.only_if.only_away}
              onChange={() => setIf({ only_away: !draft.only_if.only_away })}
            />
            <SwitchLine
              label={t('rule-editor-only-open')}
              description={t('rule-editor-only-open-desc')}
              on={draft.only_if.only_while_open ?? false}
              onChange={() => setIf({ only_while_open: !(draft.only_if.only_while_open ?? false) })}
            />
            <Disclosure label={t('rule-editor-more-conditions')} summary={moreSummary}>
              <Field label={t('rule-editor-skip-people')} hint={t('rule-editor-skip-people-hint')}>
                <NamesInput
                  values={draft.only_if.skip_users}
                  label={t('rule-editor-skip-people')}
                  placeholder="nightbot, streamelements"
                  onCommit={(skip_users) => setIf({ skip_users })}
                />
              </Field>
              <Field label={t('rule-editor-only-people')} hint={t('rule-editor-only-people-hint')}>
                <NamesInput
                  values={draft.only_if.only_users}
                  label={t('rule-editor-only-people')}
                  onCommit={(only_users) => setIf({ only_users })}
                />
              </Field>
              {chatTrigger && (
                <SwitchLine
                  label={t('rule-editor-shared-chat')}
                  description={t('rule-editor-shared-chat-desc')}
                  on={draft.only_if.shared_chat}
                  onChange={() => setIf({ shared_chat: !draft.only_if.shared_chat })}
                />
              )}
              <SwitchLine
                label={t('rule-editor-hours-toggle')}
                description={t('rule-editor-hours-toggle-desc')}
                on={hours !== null}
                onChange={() => setIf({ hours: hours ? null : { from: '09:00', to: '17:00', days: [] } })}
              />
              {hours && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start gap-3">
                    <Field label={t('rule-editor-hours-from')} error={errorAt(errors, 'only_if.hours.from')}>
                      <input
                        type="time"
                        value={hours.from}
                        aria-label={t('rule-editor-hours-from')}
                        onChange={(e) => setIf({ hours: { ...hours, from: e.target.value } })}
                        className={SELECT}
                      />
                    </Field>
                    <Field label={t('rule-editor-hours-to')} error={errorAt(errors, 'only_if.hours.to')}>
                      <input
                        type="time"
                        value={hours.to}
                        aria-label={t('rule-editor-hours-to')}
                        onChange={(e) => setIf({ hours: { ...hours, to: e.target.value } })}
                        className={SELECT}
                      />
                    </Field>
                  </div>
                  <Field label={t('rule-editor-days')} hint={t('rule-editor-days-hint')}>
                    <SwitchList
                      items={DAYS.map((day) => ({ id: day.id, label: t(day.labelKey) }))}
                      isOn={(id) => hours.days.some((d) => d === id)}
                      onToggle={(id) => {
                        const day = DAYS.find((d) => d.id === id)?.id;
                        if (!day) return;
                        setIf({
                          hours: {
                            ...hours,
                            days: hours.days.includes(day) ? hours.days.filter((d) => d !== day) : [...hours.days, day],
                          },
                        });
                      }}
                    />
                  </Field>
                </div>
              )}
            </Disclosure>
          </>
        )}
        <Disclosure label={t('rule-editor-pace')} summary={paceSummary}>
          {!badge && (
            <Field
              label={t('rule-editor-chat-cooldown')}
              hint={t('rule-editor-chat-cooldown-hint')}
              error={errorAt(errors, 'limits.rule_cooldown_seconds')}
            >
              <NumberField
                value={limits.rule_cooldown_seconds}
                min={0}
                max={2_592_000}
                label={t('rule-editor-chat-cooldown')}
                suffix={t('rule-editor-unit-seconds')}
                onChange={(v) => setLimits({ rule_cooldown_seconds: v })}
              />
            </Field>
          )}
          {!badge && (
            <Field
              label={t('rule-editor-person-cooldown')}
              hint={t('rule-editor-person-cooldown-hint')}
              error={errorAt(errors, 'limits.user_cooldown_seconds')}
            >
              <NumberField
                value={limits.user_cooldown_seconds}
                min={0}
                max={2_592_000}
                label={t('rule-editor-person-cooldown')}
                suffix={t('rule-editor-unit-seconds')}
                onChange={(v) => setLimits({ user_cooldown_seconds: v })}
              />
            </Field>
          )}
          <Field label={t('rule-editor-most-an-hour')} error={errorAt(errors, 'limits.max_per_hour')}>
            <NumberField
              value={limits.max_per_hour}
              min={1}
              max={120}
              label={t('rule-editor-most-an-hour')}
              suffix={t('rule-editor-unit-times')}
              onChange={(v) => setLimits({ max_per_hour: v })}
            />
          </Field>
          <Field
            label={t('rule-editor-longest-wait')}
            hint={t('rule-editor-longest-wait-hint')}
            error={errorAt(errors, 'limits.max_wait_seconds')}
          >
            <NumberField
              value={limits.max_wait_seconds}
              min={0}
              max={130}
              label={t('rule-editor-longest-wait')}
              suffix={t('rule-editor-unit-seconds')}
              onChange={(v) => setLimits({ max_wait_seconds: v })}
            />
          </Field>
          {hasOutward && (
            <SwitchLine
              label={t('rule-editor-vary')}
              description={t('rule-editor-vary-desc')}
              on={draft.vary}
              onChange={() => update((r) => ({ ...r, vary: !r.vary }))}
            />
          )}
        </Disclosure>
        {(when.kind === 'message' || when.kind === 'mention' || when.kind === 'first_message' || when.kind === 'channel_event') && (
          <Disclosure
            label={t('rule-editor-filter-expression')}
            summary={draft.only_if.expression || t('rule-editor-filter-expression-summary')}
            defaultOpen={!!draft.only_if.expression}
          >
            <ExpressionField value={draft.only_if.expression} errors={errors} onChange={(expression) => setIf({ expression })} />
          </Disclosure>
        )}
      </Block>

      <Block
        title={t('rule-editor-block-do')}
        rows={false}
        aside={<CountChip>{t('rule-editor-actions-count', { count: draft.actions.length, max: MAX_ACTIONS })}</CountChip>}
      >
        {errorAt(errors, 'actions') && <ErrorLine className="px-1.5">{errorAt(errors, 'actions')}</ErrorLine>}
        {draft.actions.map((a, i) => (
          <ActionEditor
            key={a.id}
            action={a}
            index={i}
            count={draft.actions.length}
            badgeRule={badge}
            timedOwn={(when.kind === 'timer' || when.kind === 'clock') && draft.only_if.channels.kind === 'own'}
            platform={platform}
            errors={errors}
            variables={variables}
            preview={preview?.texts.find((t) => t.action_id === a.id)?.text ?? null}
            onChange={(next) => setAction(i, next)}
            onRemove={() => update((r) => ({ ...r, actions: r.actions.filter((_, j) => j !== i) }))}
            onMove={(dir) => moveAction(i, dir)}
          />
        ))}
        {draft.actions.length < MAX_ACTIONS && (
          <div className="px-1 pb-0.5">
            <MenuButton label={t('rule-editor-add-step')} items={addItems} align="left" className={QUIET_BUTTON}>
              <Plus size={14} />
              {t('rule-editor-add-step')}
              <ChevronDown size={13} />
            </MenuButton>
          </div>
        )}
      </Block>

      {hasOutward && (
        <Block title={t('rule-editor-block-send-as')}>
          {platform === 'kick' ? (
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <ProviderMark provider="kick" size={18} />
                <span className="text-[13.5px] font-medium text-textPrimary">{kickAccount?.login || draft.send_as.login || 'Kick'}</span>
              </div>
              <p className={HINT}>
                {kickAccount ? t('rule-editor-kick-connected') : t('rule-editor-kick-connect')}
              </p>
            </div>
          ) : (
            <div className={IS_MOBILE ? 'space-y-2.5' : 'flex items-center justify-between gap-4'}>
              <div className="flex min-w-0 items-center gap-2.5">
                <AccountFace account={sendAs} size={26} />
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-medium text-textPrimary">{sendAs.login}</div>
                  <p className={HINT}>{t('rule-editor-send-as-note')}</p>
                </div>
              </div>
              <select
                value={draft.send_as.id}
                aria-label={t('rule-editor-block-send-as')}
                onChange={(e) => {
                  const account = accounts.find((a) => a.id === e.target.value);
                  if (account) update((r) => ({ ...r, send_as: accountRef(account) }));
                }}
                className={SELECT}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.main ? t('rule-editor-account-main', { login: a.login }) : a.login}
                  </option>
                ))}
                {!signedIn && (
                  <option value={draft.send_as.id}>
                    {t('rule-editor-account-signed-out', { name: draft.send_as.name || draft.send_as.login })}
                  </option>
                )}
              </select>
            </div>
          )}
        </Block>
      )}

      <div className={`flex flex-wrap items-center gap-2 ${IS_MOBILE ? 'px-4' : ''}`}>
        {!isNew &&
          (confirmDelete ? (
            <>
              <button type="button" onClick={remove} className={DANGER_BUTTON}>
                {t('rule-editor-delete-rule')}
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={QUIET_BUTTON}>
                {t('rule-editor-keep-it')}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] text-error transition-colors hover:bg-error/10"
            >
              <Trash2 size={14} />
              {t('automations-rule-delete')}
            </button>
          ))}
        {!isNew && !confirmDelete && (
          <button type="button" onClick={() => onDuplicate(draft)} className={GHOST_BUTTON}>
            <Copy size={14} />
            {t('automations-rule-duplicate')}
          </button>
        )}
        <span className="flex-1" />
        <button type="button" onClick={onClose} className={QUIET_BUTTON}>
          {dirty ? t('common-cancel') : t('common-close')}
        </button>
        <button type="button" onClick={save} disabled={saving || !dirty} className={PRIMARY_BUTTON}>
          {saving ? t('rule-editor-saving') : t('common-save')}
        </button>
      </div>
    </div>
  );
}
