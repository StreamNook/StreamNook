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
import { Tooltip } from '../../ui/Tooltip';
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

  const handleSaveCurrent = async () => {
    const trimmed = newName.trim();
    if (!trimmed || savingNew) return;
    setSavingNew(true);
    try {
      const draft = buildLookFromPickerState(trimmed, ext, sn, { isMember });
      await useCosmeticsClosetStore.getState().saveLook(draft);
      setNewName('');
      useAppStore.getState().addToast(`Saved "${draft.name}" to your Closet.`, 'success');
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
      const summary = formatClosetApplySummary(res);
      useAppStore
        .getState()
        .addToast(summary.message, summary.kind === 'error' ? 'error' : summary.kind === 'warning' ? 'warning' : 'success');
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

  const handleDuplicate = async (look: CosmeticLook) => {
    if (looks.length >= MAX_CLOSET_LOOKS) {
      useAppStore.getState().addToast(`You can save up to ${MAX_CLOSET_LOOKS} looks.`, 'error');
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
    try {
      await useCosmeticsClosetStore.getState().deleteLook(look.id);
      if (editing?.id === look.id) setEditing(null);
      useAppStore.getState().addToast(`Deleted '${look.name}'`, 'info', {
        label: 'Undo',
        onClick: () => {
          void useCosmeticsClosetStore.getState().saveLook(look).catch((err) => {
            useAppStore.getState().addToast(String(err), 'error');
          });
        },
      });
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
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
      useAppStore.getState().addToast('Look updated.', 'success');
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
          <h4 className="text-sm font-semibold uppercase tracking-wide text-textPrimary">Closet</h4>
          <span className="rounded-full border border-borderSubtle bg-textPrimary/[0.04] px-2 py-0.5 text-[10px] font-medium tabular-nums text-textMuted">
            {looks.length}/{MAX_CLOSET_LOOKS}
          </span>
        </div>
        <p className="text-xs text-textSecondary">
          Save badge, paint, and color presets to swap your chat look in one click.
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
          placeholder="Name your current look (e.g. Cozy, Raid Night)..."
          aria-label="Save current look name"
          disabled={looks.length >= MAX_CLOSET_LOOKS}
          className="min-w-0 flex-1 rounded-lg border border-borderSubtle bg-textPrimary/[0.04] px-3 py-1.5 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newName.trim() || savingNew || looks.length >= MAX_CLOSET_LOOKS}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/15 px-3 text-xs font-semibold text-accent-on-surface transition-colors hover:bg-accent/25 disabled:cursor-not-allowed disabled:border-borderSubtle disabled:bg-textPrimary/[0.05] disabled:text-textMuted disabled:opacity-75"
        >
          {savingNew ? (
            <CircleNotch size={13} className="animate-spin" aria-hidden />
          ) : (
            <FloppyDisk size={13} weight="bold" aria-hidden />
          )}
          Save current look
        </button>
      </form>

      {looks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-textMuted/30 px-4 py-5 text-center text-xs text-textMuted">
          No saved looks yet. Pick your favorite badges, paint, and color below, then save them here.
        </div>
      ) : (
        <div className="space-y-2">
          {looks.map((look, index) => {
            const issues = diagnoseLookIssues(look, ext, sn, { isMember });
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
                      <span>Twitch: {slotSummary(look.twitchBadge, (v) => v.title || v.setId)}</span>
                      <span>·</span>
                      <span>7TV paint: {slotSummary(look.seventvPaint, (v) => v.name || v.id)}</span>
                      <span>·</span>
                      <span>7TV badge: {slotSummary(look.seventvBadge, (v) => v.name || v.id)}</span>
                      {look.chatColor.mode === 'set' && (
                        <>
                          <span>·</span>
                          <span>Color: {twitchChatColorLabel(look.chatColor.value)}</span>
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
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-accent/40 bg-accent/15 px-2.5 text-xs font-semibold text-accent-on-surface transition-colors hover:bg-accent/25 disabled:opacity-50"
                    >
                      {busy ? (
                        <CircleNotch size={12} className="animate-spin" aria-hidden />
                      ) : (
                        <Check size={12} weight="bold" aria-hidden />
                      )}
                      Apply
                    </button>
                    <Tooltip content="Edit look" side="top">
                      <button
                        type="button"
                        aria-label={`Edit ${look.name}`}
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
                    <Tooltip content="Duplicate look" side="top">
                      <button
                        type="button"
                        aria-label={`Duplicate ${look.name}`}
                        disabled={looks.length >= MAX_CLOSET_LOOKS}
                        onClick={() => void handleDuplicate(look)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:opacity-40"
                      >
                        <Copy size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content="Move up" side="top">
                      <button
                        type="button"
                        aria-label={`Move ${look.name} up`}
                        disabled={index === 0}
                        onClick={() => void handleMove(index, -1)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:opacity-35"
                      >
                        <ArrowUp size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content="Move down" side="top">
                      <button
                        type="button"
                        aria-label={`Move ${look.name} down`}
                        disabled={index === looks.length - 1}
                        onClick={() => void handleMove(index, 1)}
                        className="grid h-7 w-7 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary disabled:opacity-35"
                      >
                        <ArrowDown size={13} aria-hidden />
                      </button>
                    </Tooltip>
                    <Tooltip content="Delete look" side="top">
                      <button
                        type="button"
                        aria-label={`Delete ${look.name}`}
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
                        <span className="mb-1 block font-medium text-textSecondary">Look name</span>
                        <input
                          type="text"
                          value={editing.name}
                          maxLength={40}
                          onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                          className="w-full rounded-lg border border-borderSubtle bg-surface px-2.5 py-1.5 text-xs text-textPrimary focus:border-accent/60 focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="mb-1 block font-medium text-textSecondary">Twitch badge</span>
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
                          <option value="keep">Keep current</option>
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
                                {`${editing.twitchBadge.value.title || editing.twitchBadge.value.setId} (unavailable)`}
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
                        <span className="mb-1 block font-medium text-textSecondary">7TV paint</span>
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
                          <option value="keep">Keep current</option>
                          <option value="clear">Clear (None)</option>
                          {editing.seventvPaint.mode === 'set' &&
                            !(ext?.paints ?? []).some(
                              (p) =>
                                p.id === (editing.seventvPaint.mode === 'set' ? editing.seventvPaint.value.id : ''),
                            ) && (
                              <option value={`set:${editing.seventvPaint.value.id}`}>
                                {`${editing.seventvPaint.value.name || editing.seventvPaint.value.id} (unavailable)`}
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
                        <span className="mb-1 block font-medium text-textSecondary">7TV badge</span>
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
                          <option value="keep">Keep current</option>
                          <option value="clear">Clear (None)</option>
                          {editing.seventvBadge.mode === 'set' &&
                            !(ext?.seventv_badges ?? []).some(
                              (b) =>
                                b.badge.id ===
                                (editing.seventvBadge.mode === 'set' ? editing.seventvBadge.value.id : ''),
                            ) && (
                              <option value={`set:${editing.seventvBadge.value.id}`}>
                                {`${editing.seventvBadge.value.name || editing.seventvBadge.value.id} (unavailable)`}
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
                        <span className="mb-1 block font-medium text-textSecondary">Twitch chat color</span>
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
                          <option value="keep">Keep current</option>
                          {editing.chatColor.mode === 'set' &&
                            !NAMED_TWITCH_CHAT_COLORS.some(
                              (c) => c.value === normalizeTwitchChatColor(editing.chatColor.mode === 'set' ? editing.chatColor.value : ''),
                            ) && (
                              <option value={`set:${normalizeTwitchChatColor(editing.chatColor.value)}`}>
                                Custom ({editing.chatColor.value})
                              </option>
                            )}
                          {NAMED_TWITCH_CHAT_COLORS.map((c) => (
                            <option key={c.value} value={`set:${c.value}`}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      {isMember && (
                        <label className="block text-xs">
                          <span className="mb-1 block font-medium text-textSecondary">StreamNook badge</span>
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
                            <option value="keep">Keep current</option>
                            <option value="clear">Clear (None)</option>
                            {editing.streamnookBadge.mode === 'set' &&
                              !(sn?.badges ?? []).some(
                                (b) =>
                                  b.slug ===
                                  (editing.streamnookBadge.mode === 'set' ? editing.streamnookBadge.value : ''),
                              ) && (
                                <option value={`set:${editing.streamnookBadge.value}`}>
                                  {`${editing.streamnookBadge.value} (unavailable)`}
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
                        Cancel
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
                        Save changes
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

function slotSummary<T>(choice: ClosetChoice<T>, format: (v: T) => string): string {
  if (choice.mode === 'keep') return 'Keep';
  if (choice.mode === 'clear') return 'None';
  return format(choice.value);
}
