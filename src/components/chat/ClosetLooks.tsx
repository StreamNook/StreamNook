// The Closet: save what you wear now, and press a saved look to put it on. Shared by the
// desktop popover and the phone sheet.
import { useState } from 'react';
import { Check, CircleNotch, FloppyDisk, Trash, WarningCircle } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import {
  buildLookFromPickerState,
  diagnoseLookIssues,
  MAX_CLOSET_LOOKS,
  suggestLookName,
  twitchChatColorHex,
  useCosmeticsClosetStore,
  wornLookId,
  type CosmeticLook,
} from '../../stores/cosmeticsClosetStore';
import { usePicksStore } from '../../mobile/profile/picksStore';
import { computePaintStyle } from '../../services/seventvService';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { deleteLookWithUndo, wearLook } from '../../utils/closetActions';
import { t as translate, useT } from '../../i18n';

const LIGHT_WARN =
  '[html[data-theme-tone=light]_&]:text-[color-mix(in_srgb,var(--color-warning)_52%,black)]';

/** Paints are made for a dark chat, so a light theme gives the name a dark plate. */
const PAINT_ON_LIGHT =
  '[html[data-theme-tone=light]_&]:rounded-md [html[data-theme-tone=light]_&]:bg-[#141418] [html[data-theme-tone=light]_&]:px-1.5 [html[data-theme-tone=light]_&]:py-0.5';

const SIZES = {
  compact: {
    stack: 'space-y-2',
    form: 'gap-1.5',
    input: 'h-8 rounded-lg px-2.5 text-xs',
    save: 'h-8 gap-1 rounded-lg px-2.5 text-xs',
    list: 'custom-scrollbar max-h-64 space-y-0.5 overflow-y-auto',
    empty: 'px-3 py-3 text-xs leading-[17px]',
    row: 'min-h-[36px] rounded-lg',
    press: 'rounded-lg px-2 py-1.5',
    badge: 'h-4 w-4',
    name: 'text-[12.5px]',
    note: 'text-[11px]',
    icon: 13,
    bin: 'h-7 w-7 rounded-md',
  },
  touch: {
    stack: 'space-y-3',
    form: 'gap-2',
    input: 'h-11 rounded-xl px-3 text-sm',
    save: 'h-11 gap-1.5 rounded-xl px-3.5 text-sm',
    list: 'space-y-1',
    empty: 'px-4 py-5 text-sm',
    row: 'min-h-[52px] rounded-xl',
    press: 'min-h-[52px] rounded-xl px-3 py-2',
    badge: 'h-[18px] w-[18px]',
    name: 'text-[15px]',
    note: 'text-xs',
    icon: 17,
    bin: 'h-11 w-11 rounded-xl',
  },
} as const;

type Size = keyof typeof SIZES;

function LookRow({ look, wearing, fallbackColor, size }: { look: CosmeticLook; wearing: boolean; fallbackColor: string; size: Size }) {
  const t = useT();
  const shadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const applyingLookId = useCosmeticsClosetStore((s) => s.applyingLookId);
  const ext = usePicksStore((s) => s.ext);
  const sn = usePicksStore((s) => s.sn);
  const adjustNameColor = useNameColorAdjust();
  const s = SIZES[size];
  const warnings = [...new Set(diagnoseLookIssues(look, ext, sn, t).map((issue) => issue.label))];

  const paintId = look.seventvPaint.mode === 'set' ? look.seventvPaint.value.id : null;
  const paint = paintId ? ext?.paints.find((p) => p.id === paintId) : undefined;
  const picked = (look.chatColor.mode === 'set' && twitchChatColorHex(look.chatColor.value)) || fallbackColor;
  const color = adjustNameColor(picked) ?? picked;
  const twitch = look.twitchBadge.mode === 'set' ? look.twitchBadge.value : null;
  const seventv = look.seventvBadge.mode === 'set' ? look.seventvBadge.value : null;
  const member = look.streamnookBadge.mode === 'set' ? look.streamnookBadge.value : null;
  const badges = [
    twitch &&
      (twitch.imageUrl ||
        ext?.twitch_selectable.find((b) => b.id === twitch.setId && b.version === twitch.version)?.image_url),
    seventv && (seventv.imageUrl || ext?.seventv_badges.find((b) => b.badge.id === seventv.id)?.badge.url),
    member && sn?.badges.find((b) => b.slug === member)?.image_url,
  ].filter((url): url is string => Boolean(url));

  return (
    <li
      data-closet-look={look.id}
      data-wearing={wearing}
      className={`flex items-center gap-1 pr-1 transition-colors ${s.row} ${
        wearing ? 'bg-accent/[0.12]' : 'hover:bg-textPrimary/[0.06]'
      }`}
    >
      <button
        type="button"
        onClick={() => void wearLook(look)}
        disabled={applyingLookId !== null}
        aria-pressed={wearing}
        aria-label={t(wearing ? 'closet-looks-wearing-label' : 'closet-looks-wear-label', { name: look.name })}
        className={`flex min-w-0 flex-1 items-center gap-2 text-left ${s.press}`}
      >
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            {badges.map((url) => (
              <img key={url} src={url} alt="" className={`shrink-0 object-contain ${s.badge}`} />
            ))}
            <span className={`min-w-0 truncate font-semibold ${s.name} ${paint ? PAINT_ON_LIGHT : ''}`}>
              <span style={paint ? computePaintStyle(paint.def as never, color, shadowMode) : { color }}>{look.name}</span>
            </span>
          </span>
          {warnings.length > 0 && (
            <span className={`mt-0.5 flex items-center gap-1 text-warning ${s.note} ${LIGHT_WARN}`}>
              <WarningCircle size={s.icon - 2} weight="bold" className="shrink-0" aria-hidden />
              <span className="truncate">{warnings.join(', ')}</span>
            </span>
          )}
        </span>
        {applyingLookId === look.id ? (
          <CircleNotch size={s.icon} className="shrink-0 animate-spin text-textSecondary" aria-hidden />
        ) : wearing ? (
          <span className={`flex shrink-0 items-center gap-1 font-medium text-accent-on-surface ${s.note}`}>
            <Check size={s.icon} weight="bold" aria-hidden />
            {t('closet-looks-wearing')}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        aria-label={t('closet-looks-delete-label', { name: look.name })}
        onClick={() => void deleteLookWithUndo(look)}
        className={`grid shrink-0 place-items-center text-textSecondary transition-colors hover:bg-error/10 hover:text-error active:text-error ${s.bin}`}
      >
        <Trash size={s.icon} aria-hidden />
      </button>
    </li>
  );
}

export function ClosetLooks({
  userId,
  login,
  displayName,
  fallbackColor,
  size = 'compact',
}: {
  userId: string;
  login: string;
  displayName: string;
  /** The name color worn now, for a look that leaves the color alone. */
  fallbackColor: string;
  size?: Size;
}) {
  const t = useT();
  const looks = useCosmeticsClosetStore((s) => s.looks);
  const ext = usePicksStore((s) => s.ext);
  const sn = usePicksStore((s) => s.sn);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const s = SIZES[size];
  const full = looks.length >= MAX_CLOSET_LOOKS;
  const worn = wornLookId(looks, ext, sn);

  const save = async () => {
    if (saving || full) return;
    setSaving(true);
    try {
      if (!usePicksStore.getState().ext && userId) {
        await usePicksStore.getState().loadPicks({ userId, login, displayName });
      }
      const now = usePicksStore.getState();
      if (!now.ext && !now.sn) throw new Error(translate('closet-looks-read-failed'));
      const look = buildLookFromPickerState(name.trim() || suggestLookName(looks, now.ext, translate), now.ext, now.sn);
      await useCosmeticsClosetStore.getState().saveLook(look);
      setName('');
      useAppStore.getState().addToast(translate('closet-looks-saved', { name: look.name }), 'success');
    } catch (err) {
      useAppStore.getState().addToast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={s.stack}>
      {looks.length === 0 ? (
        <p className={`text-center text-textSecondary ${s.empty}`}>
          {t('closet-looks-intro')}
        </p>
      ) : (
        <ul aria-label={t('closet-looks-list-label')} className={`m-0 list-none p-0 ${s.list}`}>
          {looks.map((look) => (
            <LookRow key={look.id} look={look} wearing={look.id === worn} fallbackColor={fallbackColor} size={size} />
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className={`flex items-center ${s.form}`}
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder={full ? t('closet-looks-full', { max: MAX_CLOSET_LOOKS }) : suggestLookName(looks, ext, t)}
          aria-label={t('closet-looks-name-label')}
          disabled={full}
          className={`min-w-0 flex-1 border border-borderSubtle bg-textPrimary/[0.04] text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none ${s.input}`}
        />
        <button
          type="submit"
          disabled={saving || full}
          aria-label={t('closet-looks-save-label')}
          className={`inline-flex shrink-0 items-center border border-accent/40 bg-accent/15 font-semibold text-accent-on-surface transition-colors hover:bg-accent/25 disabled:cursor-not-allowed disabled:border-borderSubtle disabled:bg-textPrimary/[0.05] disabled:text-textMuted ${s.save}`}
        >
          {saving ? (
            <CircleNotch size={s.icon} className="animate-spin" aria-hidden />
          ) : (
            <FloppyDisk size={s.icon} weight="bold" aria-hidden />
          )}
          {t('closet-looks-save')}
        </button>
      </form>
    </div>
  );
}
