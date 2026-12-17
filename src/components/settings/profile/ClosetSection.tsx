// Settings -> Profile -> Customize Closet manager: save, edit per-slot choices, duplicate, reorder, delete, and apply looks.

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CircleNotch,
  Copy,
  FloppyDisk,
  Palette,
  PencilSimple,
  Trash,
  WarningCircle,
  X,
} from 'phosphor-react';
import { useAppStore } from '../../../stores/AppStore';
import {
  buildLookFromPickerState,
  createLookId,
  diagnoseLookIssues,
  ensureCosmeticsClosetStarted,
  formatClosetApplySummary,
  suggestLookName,
  wornLookId,
  MAX_CLOSET_LOOKS,
  NAMED_TWITCH_CHAT_COLORS,
  normalizeTwitchChatColor,
  twitchChatColorHex,
  twitchChatColorLabel,
  useCosmeticsClosetStore,
  type ClosetApplyResult,
  type ClosetChoice,
  type CosmeticLook,
} from '../../../stores/cosmeticsClosetStore';
import { computePaintStyle } from '../../../services/seventvService';
import { useNameColorAdjust } from '../../../hooks/useNameColor';
import { deleteLookWithUndo } from '../../../utils/closetActions';
import { Tooltip } from '../../ui/Tooltip';
import { useT, type TranslateFn } from '../../../i18n';
import type { ExternalPickerView, StreamNookPickerView } from '../../../types/profileView';

const LIGHT_WARN =
  '[html[data-theme-tone=light]_&]:text-[color-mix(in_srgb,var(--color-warning)_52%,black)]';

export interface ClosetSectionProps {
  userId: string;
  login: string;
  ext: ExternalPickerView | null;
  sn: StreamNookPickerView | null;
  isMember: boolean;
  onApplied?: (result: ClosetApplyResult) => void;
}

export function ClosetSection({ userId, login, ext, sn, isMember, onApplied }: ClosetSectionProps) {
  const t = useT();
  const looks = useCosmeticsClosetStore((s) => s.looks);
  const applyingLookId = useCosmeticsClosetStore((s) => s.applyingLookId);
  const shadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';

  const [newName, setNewName] = useState('');
  const [savingNew, setSavingNew] = useState(false);
  const [editing, setEditing] = useState<CosmeticLook | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    ensureCosmeticsClosetStarted();
  }, []);

  const adjustNameColor = useNameColorAdjust();
  const activeColorHex = useMemo(
    () => adjustNameColor(twitchChatColorHex(ext?.chat_color) ?? '#9146ff') ?? '#9146ff',
    [ext, adjustNameColor],
  );

  const wornId = wornLookId(looks, ext, sn);
  const suggestedName = suggestLookName(looks, ext, t);

  const handleSaveCurrent = async () => {
    if (savingNew) return;
    setSavingNew(true);
    try {
      const draft = buildLookFromPickerState(newName.trim() || suggestedName, ext, sn, { isMember });
      await useCosmeticsClosetStore.getState().saveLook(draft);
      setNewName('');
      useAppStore.getState().addToast(t('closet-looks-saved', { name: draft.name }), 'success');
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    } finally {
      setSavingNew(false);
    }
  };

  const handleApply = async (look: CosmeticLook) => {
    if (!userId || applyingLookId) return;
    try {
      const res = await useCosmeticsClosetStore.getState().applyLook(look.id, userId, login);
      onApplied?.(res);
      const summary = formatClosetApplySummary(res, t);
      useAppStore
        .getState()
        .addToast(summary.message, summary.kind === 'error' ? 'error' : summary.kind === 'warning' ? 'warning' : 'success');
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

  const handleDuplicate = async (look: CosmeticLook) => {
    if (looks.length >= MAX_CLOSET_LOOKS) {
      useAppStore.getState().addToast(t('closet-section-limit', { count: MAX_CLOSET_LOOKS }), 'error');
      return;
    }
    const copyName = `${look.name} Copy`.slice(0, 40);
    const now = Date.now();
    try {
      await useCosmeticsClosetStore.getState().saveLook({
        ...look,
        id: createLookId(),
        name: copyName,
        createdAtMs: now,
        updatedAtMs: now,
      });
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= looks.length) return;
    const ids = looks.map((l) => l.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    try {
      await useCosmeticsClosetStore.getState().reorderLooks(ids);
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

  const handleDelete = async (look: CosmeticLook) => {
    if (editing?.id === look.id) setEditing(null);
    await deleteLookWithUndo(look);
  };

  const handleSaveEdit = async () => {
    if (!editing || !editing.name.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      await useCosmeticsClosetStore.getState().saveLook({
        ...editing,
        name: editing.name.trim().slice(0, 40),
        updatedAtMs: Date.now(),
      });
      setEditing(null);
      useAppStore.getState().addToast(t('closet-section-updated'), 'success');
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <section id="customize-closet" data-settings-section="Closet" className="settings-card scroll-mt-4 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette size={16} weight="bold" className="text-accent-on-surface" aria-hidden />
          <h4 className="text-sm font-semibold uppercase tracking-wide text-textPrimary">{t('closet-section-title')}</h4>
          <span className="rounded-full border border-borderSubtle bg-textPrimary/[0.04] px-2 py-0.5 text-[10px] font-medium tabular-nums text-textMuted">
            {looks.length}/{MAX_CLOSET_LOOKS}
          </span>
        </div>
        <p className="text-xs text-textSecondary">
          {t('closet-section-intro')}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSaveCurrent();
        }}
        className="mb-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={40}
          placeholder={suggestedName}
          aria-label={t('closet-section-name-aria')}
          disabled={looks.length >= MAX_CLOSET_LOOKS}
          className="min-w-0 flex-1 rounded-lg border border-borderSubtle bg-textPrimary/[0.04] px-3 py-1.5 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={savingNew || looks.length >= MAX_CLOSET_LOOKS}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/15 px-3 text-xs font-semibold text-accent-on-surface transition-colors hover:bg-accent/25 disabled:cursor-not-allowed disabled:border-borderSubtle disabled:bg-textPrimary/[0.05] disabled:text-textMuted disabled:opacity-75"
        >
          {savingNew ? (
            <CircleNotch size={13} className="animate-spin" aria-hidden />
          ) : (
            <FloppyDisk size={13} weight="bold" aria-hidden />
          )}
          {t('closet-looks-save')}
        </button>
      </form>

      {looks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-textMuted/30 px-4 py-5 text-center text-xs text-textMuted">
          {t('closet-section-empty')}
        </div>
      ) : (
        <div className="space-y-2">
          {looks.map((look, index) => {
            const issues = diagnoseLookIssues(look, ext, sn, t, { isMember });
            const uniqueWarnings = [...new Set(issues.map((i) => i.label))];
            const isEditing = editing?.id === look.id;
            const busy = applyingLookId === look.id;
            const paintVal = look.seventvPaint.mode === 'set' ? look.seventvPaint.value : null;
            const lookPaint = paintVal
              ? ext?.paints.find((p) => p.id === paintVal.id) ?? null
              : null;
            const rawLookColorHex =
              look.chatColor.mode === 'set'
                ? twitchChatColorHex(look.chatColor.value) ?? activeColorHex
                : activeColorHex;
            const lookColorHex = adjustNameColor(rawLookColorHex) ?? rawLookColorHex;
            const twVal = look.twitchBadge.mode === 'set' ? look.twitchBadge.value : null;
            const twUrl = twVal
              ? twVal.imageUrl ||
                ext?.twitch_selectable.find(
                  (b) => b.id === twVal.setId && b.version === twVal.version,
                )?.image_url
              : undefined;
            const stvVal = look.seventvBadge.mode === 'set' ? look.seventvBadge.value : null;
            const stvBadgeUrl = stvVal
              ? stvVal.imageUrl ||
                ext?.seventv_badges.find((b) => b.badge.id === stvVal.id)?.badge.url
              : undefined;
            const snSlug = look.streamnookBadge.mode === 'set' ? look.streamnookBadge.value : null;
            const snBadgeUrl = snSlug
              ? sn?.badges.find((b) => b.slug === snSlug)?.image_url
              : undefined;

            return (
              <div
                key={look.id}
                className="rounded-lg border border-borderSubtle bg-textPrimary/[0.03] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {twUrl && <img src={twUrl} alt="" className="h-4 w-4 shrink-0 object-contain" />}
                      {stvBadgeUrl && (
                        <img src={stvBadgeUrl} alt="" className="h-4 w-4 shrink-0 object-contain" />
                      )}
                      {snBadgeUrl && (
                        <img src={snBadgeUrl} alt="" className="h-4 w-4 shrink-0 object-contain" />
                      )}
                      <span
                        className="truncate text-sm font-semibold"
                        style={
                          lookPaint
                            ? computePaintStyle(lookPaint.def as never, lookColorHex, shadowMode)
                            : { color: lookColorHex }
                        }
                      >
                        {look.name}
                      </span>
                      {look.chatColor.mode === 'set' && (
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-borderSubtle"
                          style={{ backgroundColor: lookColorHex }}
                        />
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-textMuted">
                      <span>{t('closet-section-slot-twitch', { value: slotSummary(look.twitchBadge, (v) => v.title || v.setId, t) })}</span>
                      <span>·</span>
                      <span>{t('closet-section-slot-paint', { value: slotSummary(look.seventvPaint, (v) => v.name || v.id, t) })}</span>
                      <span>·</span>
                      <span>{t('closet-section-slot-badge', { value: slotSummary(look.seventvBadge, (v) => v.name || v.id, t) })}</span>
                      {look.chatColor.mode === 'set' && (
                        <>
                          <span>·</span>
                          <span>{t('closet-section-slot-color', { value: twitchChatColorLabel(look.chatColor.value, t) ?? '' })}</span>
                        </>
                      )}
                    </div>
                    {uniqueWarnings.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {uniqueWarnings.map((warn) => (
                          <span
                            key={warn}
                            className={`inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning/15 px-2 py-0.5 text-[10px] font-medium text-warning ${LIGHT_WARN}`}
                          >
                            <WarningCircle size={10} weight="bold" aria-hidden />
                            {warn}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={Boolean(applyingLookId)}
                      onClick={() => void handleApply(look)}
                      aria-pressed={look.id === wornId}
                      className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold text-accent-on-surface transition-colors disabled:opacity-50 ${
                        look.id === wornId ? 'border-transparent' : 'border-accent/40 bg-accent/15 hover:bg-accent/25'
                      }`}
                    >
                      {busy ? (
                        <CircleNotch size={12} className="animate-spin" aria-hidden />
                      ) : (
                        look.id === wornId && <Check size={12} weight="bold" aria-hidden />
                      )}
                      {look.id === wornId ? t('closet-looks-wearing') : t('closet-section-wear')}
                    </button>
                    <Tooltip content={t('closet-section-edit-look')} side="top">
                      <button
                        type="button"
                        aria-label={t('closet-section-edit-aria', { name: look.name })}
                        onClick={() => setEditing(isEditing ? null : { ...look })}
                        className={`grid h-7 w-7 place-items-center rounded-md transition-colors ${
                          isEditing
                            ? 'bg-accent/15 text-accent-on-surface'
                            : 'text-textSecondary hover:bg-textPrimary/[0.06] hover:text-textPrimary'
                        }`}
                      >
                        <PencilSimple size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content={t('closet-section-duplicate-look')} side="top">
                      <button
                        type="button"
                        aria-label={t('closet-section-duplicate-aria', { name: look.name })}
                        disabled={looks.length >= MAX_CLOSET_LOOKS}
                        onClick={() => void handleDuplicate(look)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:opacity-40"
                      >
                        <Copy size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content={t('common-move-up')} side="top">
                      <button
                        type="button"
                        aria-label={t('closet-section-move-up-aria', { name: look.name })}
                        disabled={index === 0}
                        onClick={() => void handleMove(index, -1)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:opacity-35"
                      >
                        <ArrowUp size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content={t('common-move-down')} side="top">
                      <button
                        type="button"
                        aria-label={t('closet-section-move-down-aria', { name: look.name })}
                        disabled={index === looks.length - 1}
                        onClick={() => void handleMove(index, 1)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:opacity-35"
                      >
                        <ArrowDown size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content={t('closet-section-delete-look')} side="top">
                      <button
                        type="button"
                        aria-label={t('closet-looks-delete-label', { name: look.name })}
                        onClick={() => void handleDelete(look)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textMuted transition-colors hover:bg-error/10 hover:text-error"
                      >
                        <Trash size={13} aria-hidden />
                      </button>
                    </Tooltip>
                  </div>
                </div>

                {isEditing && editing && (
                  <div className="mt-3 space-y-2.5 border-t border-borderSubtle pt-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block text-xs">
                        <span className="mb-1 block font-medium text-textSecondary">{t('closet-section-look-name')}</span>
                        <input
                          type="text"
                          value={editing.name}
                          maxLength={40}
                          onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                          className="w-full rounded-lg border border-borderSubtle bg-surface px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-medium text-textSecondary">{t('closet-section-field-twitch-badge')}</span>
                        <select
                          value={
                            editing.twitchBadge.mode === 'set'
                              ? `set:${editing.twitchBadge.value.setId}/${editing.twitchBadge.value.version}`
                              : 'keep'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'keep') {
                              setEditing({ ...editing, twitchBadge: { mode: 'keep' } });
                              return;
                            }
                            const [, pair] = val.split('set:');
                            const [setId, version] = pair.split('/');
                            const found = ext?.twitch_selectable.find(
                              (b) => b.id === setId && b.version === version,
                            );
                            setEditing({
                              ...editing,
                              twitchBadge: {
                                mode: 'set',
                                value: {
                                  setId,
                                  version,
                                  title: found?.title,
                                  imageUrl: found?.image_url,
                                },
                              },
                            });
                          }}
                          className="glass-input w-full rounded-lg border border-borderSubtle px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                        >
                          <option value="keep">{t('closet-section-keep-current')}</option>
                          {editing.twitchBadge.mode === 'set' &&
                            !(ext?.twitch_selectable ?? []).some(
                              (b) =>
                                b.id ===
                                  (editing.twitchBadge.mode === 'set' ? editing.twitchBadge.value.setId : '') &&
                                b.version ===
                                  (editing.twitchBadge.mode === 'set' ? editing.twitchBadge.value.version : ''),
                            ) && (
                              <option
                                value={`set:${editing.twitchBadge.value.setId}/${editing.twitchBadge.value.version}`}
                              >
                                {t('closet-section-unavailable', { name: editing.twitchBadge.value.title || editing.twitchBadge.value.setId })}
                              </option>
                            )}
                          {(ext?.twitch_selectable ?? []).map((b) => (
                            <option key={`${b.id}/${b.version}`} value={`set:${b.id}/${b.version}`}>
                              {b.title}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-medium text-textSecondary">{t('closet-section-field-paint')}</span>
                        <select
                          value={
                            editing.seventvPaint.mode === 'set'
                              ? `set:${editing.seventvPaint.value.id}`
                              : editing.seventvPaint.mode
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'keep' || val === 'clear') {
                              setEditing({ ...editing, seventvPaint: { mode: val } });
                              return;
                            }
                            const id = val.slice(4);
                            const found = ext?.paints.find((p) => p.id === id);
                            setEditing({
                              ...editing,
                              seventvPaint: { mode: 'set', value: { id, name: found?.name } },
                            });
                          }}
                          className="glass-input w-full rounded-lg border border-borderSubtle px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                        >
                          <option value="keep">{t('closet-section-keep-current')}</option>
                          <option value="clear">{t('closet-section-clear-none')}</option>
                          {editing.seventvPaint.mode === 'set' &&
                            !(ext?.paints ?? []).some(
                              (p) =>
                                p.id === (editing.seventvPaint.mode === 'set' ? editing.seventvPaint.value.id : ''),
                            ) && (
                              <option value={`set:${editing.seventvPaint.value.id}`}>
                                {t('closet-section-unavailable', { name: editing.seventvPaint.value.name || editing.seventvPaint.value.id })}
                              </option>
                            )}
                          {(ext?.paints ?? []).map((p) => (
                            <option key={p.id} value={`set:${p.id}`}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-medium text-textSecondary">{t('closet-section-field-badge')}</span>
                        <select
                          value={
                            editing.seventvBadge.mode === 'set'
                              ? `set:${editing.seventvBadge.value.id}`
                              : editing.seventvBadge.mode
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'keep' || val === 'clear') {
                              setEditing({ ...editing, seventvBadge: { mode: val } });
                              return;
                            }
                            const id = val.slice(4);
                            const found = ext?.seventv_badges.find((b) => b.badge.id === id);
                            setEditing({
                              ...editing,
                              seventvBadge: {
                                mode: 'set',
                                value: {
                                  id,
                                  name: found?.badge.title || found?.badge.name,
                                  imageUrl: found?.badge.url,
                                },
                              },
                            });
                          }}
                          className="glass-input w-full rounded-lg border border-borderSubtle px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                        >
                          <option value="keep">{t('closet-section-keep-current')}</option>
                          <option value="clear">{t('closet-section-clear-none')}</option>
                          {editing.seventvBadge.mode === 'set' &&
                            !(ext?.seventv_badges ?? []).some(
                              (b) =>
                                b.badge.id ===
                                (editing.seventvBadge.mode === 'set' ? editing.seventvBadge.value.id : ''),
                            ) && (
                              <option value={`set:${editing.seventvBadge.value.id}`}>
                                {t('closet-section-unavailable', { name: editing.seventvBadge.value.name || editing.seventvBadge.value.id })}
                              </option>
                            )}
                          {(ext?.seventv_badges ?? []).map((b) => (
                            <option key={b.badge.id} value={`set:${b.badge.id}`}>
                              {b.badge.title || b.badge.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-medium text-textSecondary">{t('closet-section-field-chat-color')}</span>
                        <select
                          value={
                            editing.chatColor.mode === 'set'
                              ? `set:${normalizeTwitchChatColor(editing.chatColor.value)}`
                              : 'keep'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'keep') {
                              setEditing({ ...editing, chatColor: { mode: 'keep' } });
                              return;
                            }
                            setEditing({
                              ...editing,
                              chatColor: { mode: 'set', value: val.slice(4) },
                            });
                          }}
                          className="glass-input w-full rounded-lg border border-borderSubtle px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                        >
                          <option value="keep">{t('closet-section-keep-current')}</option>
                          {editing.chatColor.mode === 'set' &&
                            !NAMED_TWITCH_CHAT_COLORS.some(
                              (c) => c.value === normalizeTwitchChatColor(editing.chatColor.mode === 'set' ? editing.chatColor.value : ''),
                            ) && (
                              <option value={`set:${normalizeTwitchChatColor(editing.chatColor.value)}`}>
                                {t('closet-section-custom-color', { color: editing.chatColor.value })}
                              </option>
                            )}
                          {NAMED_TWITCH_CHAT_COLORS.map((c) => (
                            <option key={c.value} value={`set:${c.value}`}>
                              {t(c.labelKey)}
                            </option>
                          ))}
                        </select>
                      </label>

                      {isMember && (
                        <label className="block text-xs">
                          <span className="mb-1 block font-medium text-textSecondary">{t('closet-section-field-streamnook-badge')}</span>
                          <select
                            value={
                              editing.streamnookBadge.mode === 'set'
                                ? `set:${editing.streamnookBadge.value}`
                                : editing.streamnookBadge.mode
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'keep' || val === 'clear') {
                                setEditing({ ...editing, streamnookBadge: { mode: val } });
                                return;
                              }
                              setEditing({
                                ...editing,
                                streamnookBadge: { mode: 'set', value: val.slice(4) },
                              });
                            }}
                            className="glass-input w-full rounded-lg border border-borderSubtle px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                          >
                            <option value="keep">{t('closet-section-keep-current')}</option>
                            <option value="clear">{t('closet-section-clear-none')}</option>
                            {editing.streamnookBadge.mode === 'set' &&
                              !(sn?.badges ?? []).some(
                                (b) =>
                                  b.slug ===
                                  (editing.streamnookBadge.mode === 'set' ? editing.streamnookBadge.value : ''),
                              ) && (
                                <option value={`set:${editing.streamnookBadge.value}`}>
                                  {t('closet-section-unavailable', { name: editing.streamnookBadge.value })}
                                </option>
                              )}
                            {(sn?.badges ?? []).map((b) => (
                              <option key={b.slug} value={`set:${b.slug}`}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-borderSubtle px-2.5 text-xs font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
                      >
                        <X size={12} aria-hidden />
                        {t('common-cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={!editing.name.trim() || savingEdit}
                        onClick={() => void handleSaveEdit()}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-accent/40 bg-accent/15 px-2.5 text-xs font-semibold text-accent-on-surface transition-colors hover:bg-accent/25 disabled:opacity-45"
                      >
                        {savingEdit ? (
                          <CircleNotch size={12} className="animate-spin" aria-hidden />
                        ) : (
                          <FloppyDisk size={12} weight="bold" aria-hidden />
                        )}
                        {t('closet-section-save-changes')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function slotSummary<T>(choice: ClosetChoice<T>, format: (v: T) => string, t: TranslateFn): string {
  if (choice.mode === 'keep') return t('closet-section-slot-keep');
  if (choice.mode === 'clear') return t('common-none');
  return format(choice.value);
}
