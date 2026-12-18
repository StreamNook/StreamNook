import { createContext, createElement, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CircleHelp, RotateCcw, type LucideIcon } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { Toggle } from '../ui/Toggle';
import { IS_MOBILE } from '../../utils/platform';
import { sectionIdFromLabel, SETTINGS_REVEAL_EVENT } from './sectionId';
import {
  GROUP_ICON,
  GROUP_ICON_STROKE,
  GroupCard,
  GroupFooter,
  GroupIcon,
  GroupLabel,
} from '../../mobile/ui/GroupedList';
import { useGroupRowFrame } from '../../mobile/ui/groupSurface';
import { phoneSettingGlyph } from './phoneGlyphs';

export type PrimitiveTranslateFn = (
  id: string,
  fallback: string,
  args?: Record<string, string | number>,
) => string;
type PrimitiveTranslatorBridge = {
  subscribe: (listener: () => void) => () => void;
  getTranslate: () => PrimitiveTranslateFn;
  getLocale?: () => string;
};
const DEFAULT_TRANSLATE: PrimitiveTranslateFn = (_id, fallback) => fallback;
const DEFAULT_LOCALE = () => 'en-US';
const NOOP_SUBSCRIBE = () => () => {};
// Persist the registered bridge across Vite HMR reloads of `_primitives.tsx`
// without importing app-only modules (kept verbatim for `streamnook.app` sync).
const PRIMITIVE_I18N_BRIDGE_KEY = Symbol.for('streamnook.settingsPrimitivesI18n');
const globalBridgeHost = globalThis as unknown as Record<symbol, PrimitiveTranslatorBridge | undefined>;
function getPrimitiveBridge(): PrimitiveTranslatorBridge {
  let bridge = globalBridgeHost[PRIMITIVE_I18N_BRIDGE_KEY];
  if (!bridge) {
    bridge = {
      subscribe: NOOP_SUBSCRIBE,
      getTranslate: () => DEFAULT_TRANSLATE,
      getLocale: DEFAULT_LOCALE,
    };
    globalBridgeHost[PRIMITIVE_I18N_BRIDGE_KEY] = bridge;
  }
  return bridge;
}

/** Registers the app's live localization store without importing app-only
 *  modules into `_primitives.tsx`, which is synced verbatim to `streamnook.app`. */
export function setPrimitiveTranslator(
  subscribe: (listener: () => void) => () => void,
  getTranslate: () => PrimitiveTranslateFn,
  getLocale?: () => string,
): void {
  const bridge = getPrimitiveBridge();
  bridge.subscribe = subscribe;
  bridge.getTranslate = getTranslate;
  bridge.getLocale = getLocale ?? DEFAULT_LOCALE;
}

export function usePrimitiveT(): PrimitiveTranslateFn {
  return useSyncExternalStore(
    (listener) => getPrimitiveBridge().subscribe(listener),
    () => getPrimitiveBridge().getTranslate(),
    () => getPrimitiveBridge().getTranslate(),
  );
}

export function usePrimitiveLocale(): string {
  return useSyncExternalStore(
    (listener) => getPrimitiveBridge().subscribe(listener),
    () => (getPrimitiveBridge().getLocale ?? DEFAULT_LOCALE)(),
    () => (getPrimitiveBridge().getLocale ?? DEFAULT_LOCALE)(),
  );
}

export function getPrimitiveTranslate(): PrimitiveTranslateFn {
  return getPrimitiveBridge().getTranslate();
}

export function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const UTF8_ENCODER = new TextEncoder();

/** Stable content-addressed Fluent key for dynamic/conditional English Settings
 *  descriptions and help tooltips (mirrors `extract_phase2b.py`). */
export function descKey(raw: string): string {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  const words = slugifyKey(normalized).split('-').filter(Boolean).slice(0, 5);
  const prefix = words.join('-') || 'text';
  const bytes = UTF8_ENCODER.encode(normalized);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `settings-desc-${prefix}-${(h & 0xffff).toString(16).padStart(4, '0')}`;
}

/** Split slider/value row titles like `"Start volume: 80%"` into their base
 *  translatable label (`"Start volume"`) and live value suffix (`": 80%"`). */
function splitValueTitle(title: string): { base: string; suffix: string } {
  const idx = title.indexOf(': ');
  if (idx <= 0) return { base: title, suffix: '' };
  return { base: title.slice(0, idx), suffix: title.slice(idx) };
}

const safeLookup = (pt: PrimitiveTranslateFn, id: string): string => {
  const hit = pt(id, '');
  // Never overwrite copy with an uninterpolated Fluent placeholder like `{$key}` (SN-816).
  return hit && !hit.includes('{$') ? hit : '';
};

function translateRowCopy(
  pt: PrimitiveTranslateFn,
  secSlug: string,
  rowSlug: string,
  suffix: 'desc' | 'help',
  raw: string,
): string {
  // Content-addressed `descKey(raw)` checks FIRST so rows with the same short
  // title across different sections (e.g. "Text size" vs Overlay "Text / Size")
  // can never overwrite each other's descriptions (SN-816).
  const byContent = safeLookup(pt, descKey(raw));
  if (byContent) return byContent;
  if (!rowSlug) return raw;
  if (secSlug) {
    const scoped = safeLookup(pt, `settings-row-${secSlug}-${rowSlug}-${suffix}`);
    if (scoped) return scoped;
  }
  const unscoped = safeLookup(pt, `settings-row-${rowSlug}-${suffix}`);
  return unscoped || raw;
}

function translateRowTitle(
  pt: PrimitiveTranslateFn,
  secSlug: string,
  titleStr: string,
): { rowSlug: string; displayTitle: string } {
  const { base, suffix } = splitValueTitle(titleStr);
  const baseSlug = slugifyKey(base);
  const fullSlug = suffix ? slugifyKey(titleStr) : baseSlug;
  const resolve = (slug: string, fallback: string) =>
    secSlug
      ? pt(`settings-row-${secSlug}-${slug}`, pt(`settings-row-${slug}`, fallback))
      : pt(`settings-row-${slug}`, fallback);
  if (suffix) {
    // Try full literal key first (in case a static title contains ": "), then prefix + live value.
    const fullHit = resolve(fullSlug, '');
    if (fullHit) return { rowSlug: fullSlug, displayTitle: fullHit };
    return { rowSlug: baseSlug, displayTitle: `${resolve(baseSlug, base)}${suffix}` };
  }
  return { rowSlug: baseSlug, displayTitle: resolve(baseSlug, titleStr) };
}

/** The section a row sits in, so a short row name that repeats across
 *  sections ("Style", "Spacing") finds its own glyph and scoped translation. */
const SectionNameContext = createContext<string | undefined>(undefined);
const RowNameContext = createContext<string | undefined>(undefined);

export function useSectionName(): string | undefined {
  return useContext(SectionNameContext);
}

export function useRowName(): string | undefined {
  return useContext(RowNameContext);
}

interface SettingsSectionProps {
  label: string;
  description?: string;
  children: ReactNode;
  id?: string;
  bare?: boolean;
  /** A brand mark leading the heading, for a section about one platform. */
  logo?: ReactNode;
  /** The words drawn when the logo already names the brand ("Chat" beside
   *  YouTube's mark). `label` stays the section's name for anchors and search. */
  shownLabel?: string;
  /** The phone's small action on the heading's line (Custom Commands' Show
   *  reference), as the iPhone places it. The desktop does not draw it. */
  accessory?: ReactNode;
  /** On the section element, for a host that shows one section at a time. */
  className?: string;
  /** How many items the section lists, as a chip after its name. */
  count?: number;
  /** Buttons on the heading's line, at its right edge, on every platform (the
   *  phone draws them where `accessory` goes). */
  actions?: ReactNode;
  /** Set the rows on the glaze (the chrome's lit glass) instead of the flat
   *  settings card. Desktop; the phone keeps its grouped card. */
  glaze?: boolean;
  /** A small icon before the heading, in the accent, for a page whose sections
   *  each carry one. */
  icon?: ReactNode;
}

const SectionCount = ({ count }: { count: number }) => (
  <span className="inline-flex items-center rounded-full bg-textPrimary/[0.07] px-2 py-px text-[11px] font-semibold normal-case tracking-normal tabular-nums text-textSecondary">
    {count}
  </span>
);

export { sectionIdFromLabel, SETTINGS_REVEAL_EVENT };

/** The phone's section, in the chat menu's grouped style: the name as a quiet
 *  label over the icon column, the rows on a solid card, and the one-line
 *  description as the quiet footer under it. */
const PhoneSettingsSection = ({
  label,
  description,
  children,
  id,
  bare = false,
  logo,
  shownLabel,
  accessory: accessoryProp,
  className,
  count,
  actions,
}: SettingsSectionProps) => {
  const pt = usePrimitiveT();
  const secSlug = slugifyKey(label);
  const displayLabel = shownLabel ?? pt(`settings-section-${secSlug}`, label);
  const displayDescription = description
    ? (safeLookup(pt, descKey(description)) || safeLookup(pt, `settings-section-${secSlug}-desc`) || description)
    : undefined;
  const accessory = accessoryProp ?? actions;
  return (
  <section
    id={id ?? sectionIdFromLabel(label)}
    data-settings-section={label}
    data-settings-nav-label={displayLabel}
    className={className}
  >
    <div className={accessory ? 'flex items-center justify-between gap-3 pr-2' : undefined}>
      <GroupLabel
        as="h3"
        className={`px-4 ${accessory ? '' : 'pb-2'} ${logo || count !== undefined ? 'flex items-center gap-1.5' : ''}`}
        aria-label={logo && displayLabel ? label : undefined}
      >
        {logo}
        {displayLabel}
        {count !== undefined && <SectionCount count={count} />}
      </GroupLabel>
      {accessory}
    </div>
    {accessory && <div className="h-2" />}
    <SectionNameContext.Provider value={label}>
      {bare ? <div className="space-y-3">{children}</div> : <GroupCard>{children}</GroupCard>}
    </SectionNameContext.Provider>
    {displayDescription && <GroupFooter className="px-4 pt-2">{displayDescription}</GroupFooter>}
  </section>
  );
};

export const SettingsSection = (props: SettingsSectionProps) =>
  IS_MOBILE ? <PhoneSettingsSection {...props} /> : <DesktopSettingsSection {...props} />;

const DesktopSettingsSection = ({
  label,
  description,
  children,
  id,
  bare = false,
  logo,
  shownLabel,
  className,
  count,
  actions,
  glaze = false,
  icon,
}: SettingsSectionProps) => {
  const pt = usePrimitiveT();
  const secSlug = slugifyKey(label);
  const displayLabel = shownLabel ?? pt(`settings-section-${secSlug}`, label);
  const displayDescription = description
    ? (safeLookup(pt, descKey(description)) || safeLookup(pt, `settings-section-${secSlug}-desc`) || description)
    : undefined;
  return (
  <section
    id={id ?? sectionIdFromLabel(label)}
    data-settings-section={label}
    data-settings-nav-label={displayLabel}
    className={className}
  >
    <div className="px-1 pb-2.5">
      <div className={actions ? 'flex min-h-8 items-center justify-between gap-3' : undefined}>
        <h3
          className={`text-[12px] font-semibold uppercase tracking-[0.14em] text-textPrimary ${logo || icon || count !== undefined ? 'flex items-center gap-1.5' : ''}`}
          aria-label={logo && displayLabel ? label : undefined}
        >
          {icon && (
            <span className="-ml-px mr-0.5 inline-flex text-accent-on-surface" aria-hidden>
              {icon}
            </span>
          )}
          {logo}
          {displayLabel}
          {count !== undefined && <SectionCount count={count} />}
        </h3>
        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </div>
      {displayDescription && (
        <p className="mt-1 text-[12px] leading-relaxed text-textMuted">
          {displayDescription}
        </p>
      )}
    </div>
    <SectionNameContext.Provider value={label}>
      {bare ? (
        <div className="space-y-3">{children}</div>
      ) : (
        <div className={glaze ? 'chrome-glaze settings-glaze px-4' : 'settings-card px-4'}>{children}</div>
      )}
    </SectionNameContext.Provider>
  </section>
  );
};

/** The arrow beside a changed setting's title that puts its default back.
 *  Shared by SettingsRow and the nested SubControl lines. */
export const ResetArrow = ({ onReset }: { onReset: () => void }) => {
  const pt = usePrimitiveT();
  const label = pt('settings-reset-default', 'Reset to default');
  return (
    <Tooltip content={label}>
      <button
        type="button"
        onClick={onReset}
        aria-label={label}
        // Touch has no hover tooltip and needs a bigger target than the glyph.
        className={`inline-flex align-middle text-textMuted hover:text-textPrimary transition-colors ${IS_MOBILE ? '-my-1.5 p-1.5' : 'ml-1.5'}`}
      >
        {/* A step up on the phone, beside its 15px row names. */}
        <RotateCcw size={IS_MOBILE ? 13 : 11} />
      </button>
    </Tooltip>
  );
};

interface SettingsRowProps {
  title: ReactNode;
  /** Localized display title when different from the canonical search key `title`. */
  shownTitle?: ReactNode;
  /** A brand mark leading the title, for a row about one service. Kept apart
   *  from `title` so the title stays the plain string search lands on. */
  logo?: ReactNode;
  /** Small inline element after the title (e.g. a source-scope indicator). */
  titleBadge?: ReactNode;
  description?: string;
  /** The longer explanation, behind a small help glyph beside the title. Keeps
   *  the row to one short line while the detail stays one hover away, so a
   *  tab full of rows reads as a list of settings rather than a wall of prose. */
  help?: ReactNode;
  control?: ReactNode;
  children?: ReactNode;
  disabled?: boolean;
  /** Restores this row's setting to its default. Pass it ONLY while the setting
   *  actually differs from the default — the affordance's presence is the signal
   *  that something was changed here, so an always-present one says nothing. */
  onReset?: () => void;
  /** The phone's leading glyph, for a row whose title the glyph table cannot
   *  name (a date, a value built at runtime). Other rows take theirs from the
   *  table by section and title. The desktop draws no glyph. */
  icon?: LucideIcon;
}

export const SettingsRow = (props: SettingsRowProps) =>
  IS_MOBILE ? <PhoneSettingsRow {...props} /> : <DesktopSettingsRow {...props} />;

/** The phone's row, in the chat menu's grouped style: a leading glyph, the
 *  name at 15px with its control on the same line, the description under the
 *  name, and the nested settings under that, all in the column after the
 *  glyph so the hairlines start where the text does. */
const PhoneSettingsRow = ({
  title,
  shownTitle,
  logo,
  titleBadge,
  description,
  help,
  control,
  children,
  disabled = false,
  onReset,
  icon,
}: SettingsRowProps) => {
  const pt = usePrimitiveT();
  const section = useContext(SectionNameContext);
  const frame = useGroupRowFrame();
  const titleStr = typeof title === 'string' ? title : null;
  const secSlug = section ? slugifyKey(section) : '';
  const resolvedTitle = titleStr ? translateRowTitle(pt, secSlug, titleStr) : null;
  const rowSlug = resolvedTitle?.rowSlug ?? '';
  const displayTitle = shownTitle ?? (resolvedTitle ? resolvedTitle.displayTitle : title);
  const displayDescription = description
    ? translateRowCopy(pt, secSlug, rowSlug, 'desc', description)
    : description;
  const displayHelp =
    typeof help === 'string'
      ? translateRowCopy(pt, secSlug, rowSlug, 'help', help)
      : help;
  // Touch has no hover, so a tap opens the explanation in place, under the
  // description, and a second tap closes it.
  const [helpOpen, setHelpOpen] = useState(false);
  const glyph = icon ?? phoneSettingGlyph(section, typeof title === 'string' ? title : '');
  // A control wider than about half the text column (a pair of buttons) would
  // crush the name and its description into a sliver, so it goes under them,
  // on the right. Measured before paint and again whenever the row resizes.
  const gridRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLSpanElement>(null);
  const [controlUnder, setControlUnder] = useState(false);
  const hasControl = control != null && control !== false;
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!hasControl || !grid) return;
    const fit = () => {
      const part = controlRef.current;
      if (part) setControlUnder(part.scrollWidth > (grid.clientWidth - 36) * 0.45);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(grid);
    if (controlRef.current) ro.observe(controlRef.current);
    return () => ro.disconnect();
  }, [hasControl, controlUnder, shownTitle]);
  const controlBeside = hasControl && !controlUnder;
  return (
    <div
      className={`settings-row ${frame} py-2.5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
      // What a search result scrolls to. A title that carries a live value
      // ("Text size: 14px") still starts with the name the search index uses.
      data-setting-row={typeof title === 'string' ? title : undefined}
    >
      {/* One grid so the glyph, the name and the control share the first
          line's midline even when the control is taller than the name, and
          the lines under the name keep to its column. */}
      <div
        ref={gridRef}
        className={`grid ${controlBeside ? 'grid-cols-[1.5rem_minmax(0,1fr)_auto]' : 'grid-cols-[1.5rem_minmax(0,1fr)]'} items-center gap-x-3`}
      >
        <GroupIcon className="col-start-1 row-start-1 text-textSecondary">
          {/* An element, not a JSX tag: the glyph is looked up per row, and a
              looked-up tag reads to the compiler as a component made in render. */}
          {createElement(glyph, { size: GROUP_ICON, strokeWidth: GROUP_ICON_STROKE })}
        </GroupIcon>
        <div className="col-start-2 row-start-1 min-w-0 text-[14px] leading-6 text-textPrimary">
          {/* Dropped 2px under the baseline so a 14px mark centers on the
              title's capitals rather than riding above them. */}
          {logo && (
            <span className="mr-1.5 inline-flex" style={{ verticalAlign: '-2px' }} aria-hidden>
              {logo}
            </span>
          )}
          {displayTitle}
          {titleBadge && <span className="ml-1.5 align-middle">{titleBadge}</span>}
          {displayHelp && (
            <button
              type="button"
              aria-expanded={helpOpen}
              aria-label={pt('settings-more-info', 'More about this setting')}
              onClick={() => setHelpOpen((v) => !v)}
              className={`ml-1.5 inline-flex align-middle transition-colors ${helpOpen ? 'text-accent' : 'text-textMuted'}`}
            >
              <CircleHelp size={14} />
            </button>
          )}
          {onReset && <ResetArrow onReset={onReset} />}
        </div>
        {controlBeside && (
          <div className="col-start-3 row-start-1 shrink-0">
            <span ref={controlRef} className="inline-flex">{control}</span>
          </div>
        )}
        {displayDescription && (
          <p className="col-start-2 mt-0.5 text-[12px] leading-4 text-textSecondary">{displayDescription}</p>
        )}
        {displayHelp && helpOpen && <p className="col-start-2 mt-1 text-[12px] leading-4 text-textMuted">{displayHelp}</p>}
        {hasControl && controlUnder && (
          <div className="col-start-2 mt-2 flex min-w-0 justify-end">
            <span ref={controlRef} className="inline-flex max-w-full flex-wrap justify-end gap-2">{control}</span>
          </div>
        )}
        {children && (
          <div className={`col-start-2 mt-3 ${controlBeside ? 'col-span-2' : ''}`}>
            <RowNameContext.Provider value={titleStr ?? undefined}>{children}</RowNameContext.Provider>
          </div>
        )}
      </div>
    </div>
  );
};

const DesktopSettingsRow = ({
  title,
  shownTitle,
  logo,
  titleBadge,
  description,
  help,
  control,
  children,
  disabled = false,
  onReset,
}: SettingsRowProps) => {
  const pt = usePrimitiveT();
  const section = useContext(SectionNameContext);
  const titleStr = typeof title === 'string' ? title : null;
  const secSlug = section ? slugifyKey(section) : '';
  const resolvedTitle = titleStr ? translateRowTitle(pt, secSlug, titleStr) : null;
  const rowSlug = resolvedTitle?.rowSlug ?? '';
  const displayTitle = shownTitle ?? (resolvedTitle ? resolvedTitle.displayTitle : title);
  const displayDescription = description
    ? translateRowCopy(pt, secSlug, rowSlug, 'desc', description)
    : description;
  const displayHelp =
    typeof help === 'string'
      ? translateRowCopy(pt, secSlug, rowSlug, 'help', help)
      : help;
  // Touch has no hover, so the shared Tooltip renders nothing on the phone
  // and the help glyph was decoration. A tap opens the explanation in place,
  // under the description, and a second tap closes it.
  const [helpOpen, setHelpOpen] = useState(false);
  return (
  <div
    className={`settings-row -mx-4 px-4 py-3 ${
      disabled ? 'opacity-50 pointer-events-none' : ''
    }`}
    // What a search result scrolls to. A title that carries a live value
    // ("Text size: 14px") still starts with the name the search index uses.
    data-setting-row={typeof title === 'string' ? title : undefined}
  >
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium leading-5 text-textPrimary">
          {/* Dropped 2px under the baseline so a 14px mark centers on the
              title's capitals rather than riding above them. */}
          {logo && (
            <span className="mr-1.5 inline-flex" style={{ verticalAlign: '-2px' }} aria-hidden>
              {logo}
            </span>
          )}
          {displayTitle}
          {titleBadge && <span className="ml-1.5 align-middle">{titleBadge}</span>}
          {displayHelp && IS_MOBILE ? (
            <button
              type="button"
              aria-expanded={helpOpen}
              aria-label={pt('settings-more-info', 'More about this setting')}
              onClick={() => setHelpOpen((v) => !v)}
              className={`ml-1.5 inline-flex align-middle transition-colors ${helpOpen ? 'text-accent' : 'text-textMuted'}`}
            >
              <CircleHelp size={12} />
            </button>
          ) : displayHelp ? (
            <Tooltip content={<span className="block max-w-[34ch] text-left leading-relaxed">{displayHelp}</span>}>
              <span
                tabIndex={0}
                aria-label={pt('settings-more-info', 'More about this setting')}
                className="ml-1.5 inline-flex align-middle text-textMuted hover:text-textSecondary transition-colors cursor-help"
              >
                <CircleHelp size={12} />
              </span>
            </Tooltip>
          ) : null}
          {onReset && <ResetArrow onReset={onReset} />}
        </div>
        {displayDescription && (
          <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary text-pretty">
            {displayDescription}
          </p>
        )}
      </div>
      {control && <div className="flex h-5 flex-shrink-0 items-center">{control}</div>}
    </div>
    {displayHelp && IS_MOBILE && helpOpen && (
      <p className="mt-1 text-[12px] leading-relaxed text-textMuted">{displayHelp}</p>
    )}
    {children && (
      <div className="mt-3">
        <RowNameContext.Provider value={titleStr ?? undefined}>{children}</RowNameContext.Provider>
      </div>
    )}
  </div>
  );
};

/** Visually nests the rows that exist only to configure the row above them
 *  (a toggle's color/animation/etc.): a thin left rule + inset, so they read as
 *  that setting's sub-settings instead of more top-level rows. The pl-4 exactly
 *  absorbs each row's -mx-4 bleed, so row separators start at the rule. */
export const SettingsSubGroup = ({ children }: { children: ReactNode }) => (
  // The marker lets a search result for a nested row find it: the group sits
  // after its parent row, not inside it.
  <div className="ml-1 border-l border-borderSubtle pl-4" data-setting-subgroup="">{children}</div>
);

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedSelectProps<T extends string> {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** Stretch to fill the row. Off by default so the control sizes to its labels
   *  instead of spanning the whole width as detached full-width buttons. */
  fullWidth?: boolean;
  /** Called with the option under the pointer (or keyboard focus), and null
   *  when it leaves, so a preview beside the control can show an option
   *  before it is picked. */
  onPreview?: (value: T | null) => void;
}

// A unified segmented control: one recessed track with the segments packed
// inside it and a single raised "thumb" that slides between them on change.
// The thumb is measured off the active segment, so it works with the
// variable-width labels of the default (content-sized) layout.
export const SegmentedSelect = <T extends string>({
  value,
  options,
  onChange,
  fullWidth = false,
  onPreview,
}: SegmentedSelectProps<T>) => {
  const pt = usePrimitiveT();
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const measuredOnce = useRef(false);
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean; animate: boolean }>({
    left: 0,
    width: 0,
    ready: false,
    animate: false,
  });

  // Position the thumb over the active segment; re-measure on selection change,
  // option change, locale switch, and any reflow (font load, container resize).
  useLayoutEffect(() => {
    const measure = () => {
      const el = btnRefs.current[value];
      if (!el) return;
      const animate = measuredOnce.current;
      measuredOnce.current = true;
      setThumb({ left: el.offsetLeft, width: el.offsetWidth, ready: true, animate });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [value, options, pt]);

  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return (
    <div
      ref={trackRef}
      onMouseLeave={onPreview ? () => onPreview(null) : undefined}
      onBlur={onPreview ? () => onPreview(null) : undefined}
      className={`${fullWidth ? 'flex w-full' : 'inline-flex max-w-full'} relative gap-0.5 p-0.5 rounded-lg overflow-hidden`}
      style={{
        background: 'rgba(151,177,185,0.06)',
        boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.32), inset 0 0 0 1px rgba(151,177,185,0.12)',
      }}
    >
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 2,
          bottom: 2,
          left: thumb.left,
          width: thumb.width,
          borderRadius: 6,
          background: 'rgba(151,177,185,0.15)',
          boxShadow: '0 1px 1px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(255,255,255,0.06)',
          opacity: thumb.ready ? 1 : 0,
          transition: thumb.animate && !reduceMotion
            ? 'left 280ms cubic-bezier(0.34,1.4,0.5,1), width 280ms cubic-bezier(0.34,1.4,0.5,1), opacity 140ms ease'
            : 'opacity 140ms ease',
          pointerEvents: 'none',
        }}
      />
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <button
            key={opt.value}
            ref={(el) => { btnRefs.current[opt.value] = el; }}
            onClick={() => onChange(opt.value)}
            onMouseEnter={onPreview ? () => onPreview(opt.value) : undefined}
            onFocus={onPreview ? () => onPreview(opt.value) : undefined}
            className={`${fullWidth ? 'flex-1 px-2' : 'px-3'} relative z-[1] min-w-0 truncate whitespace-nowrap py-1 text-[13px] font-medium rounded-md transition-colors ${
              isActive ? 'text-textPrimary' : 'text-textSecondary hover:text-textPrimary'
            }`}
          >
            {pt(`settings-opt-${slugifyKey(opt.label)}`, opt.label)}
          </button>
        );
      })}
    </div>
  );
};

/**
 * A set of independent on/off options, as plain switch lines: each line is the
 * option's mark and name with its switch at the end. Settings never use a
 * cluster of toggle chips for this (they read unclearly); this is the one way.
 */
const useDomLayoutEffect = typeof document !== 'undefined' ? useLayoutEffect : useEffect;

export function SwitchList({
  items,
  isOn,
  onToggle,
  disabled = false,
}: {
  /** `disabled` on an item grays out just that line (nothing to turn on yet). */
  items: readonly { id: string; label: string; mark?: ReactNode; disabled?: boolean }[];
  isOn: (id: string) => boolean;
  onToggle: (id: string) => void;
  disabled?: boolean;
}) {
  const pt = usePrimitiveT();
  const listRef = useRef<HTMLDivElement>(null);
  const isLong = items.length >= 6;
  useDomLayoutEffect(() => {
    const node = listRef.current;
    const row = node?.closest('.settings-row');
    if (!row) return;
    row.toggleAttribute('data-long-list', !!row.querySelector('[data-switch-list][data-long-list]'));
    return () => {
      const others = Array.from(row.querySelectorAll('[data-switch-list][data-long-list]')).filter(
        (el) => el !== node,
      );
      row.toggleAttribute('data-long-list', others.length > 0);
    };
  }, [isLong]);
  return (
    // data-switch-list + data-long-list let a host lay a long list across columns
    // line by line without an expensive `:has([data-switch-list] > :nth-child(6))`.
    <div
      ref={listRef}
      data-switch-list=""
      data-long-list={isLong ? '' : undefined}
      className={`flex w-full flex-col ${disabled ? 'pointer-events-none opacity-50' : ''}`}
    >
      {items.map((item) => {
        const displayLabel = pt(`settings-opt-${slugifyKey(item.label)}`, item.label);
        return (
        <div
          key={item.id}
          className={`flex items-center justify-between gap-3 ${IS_MOBILE ? 'min-h-[44px]' : 'min-h-[34px]'} ${item.disabled && !disabled ? 'opacity-50' : ''}`}
        >
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-textPrimary">
            {item.mark}
            <span className="truncate">{displayLabel}</span>
          </span>
          <Toggle
            enabled={isOn(item.id)}
            onChange={() => onToggle(item.id)}
            ariaLabel={displayLabel}
            disabled={disabled || item.disabled}
          />
        </div>
        );
      })}
    </div>
  );
}
