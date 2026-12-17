import { useState, type MouseEvent, type ReactNode } from 'react';
import { IMG_DECODING } from '../../utils/platform';
import {
  Bug,
  CircleArrowUp,
  Flag,
  Heart,
  Info,
  Palette,
  Puzzle,
  Sparkles,
  Trash2,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { parseInlineMarkdown } from '../../services/markdownService';
import { appLinkTarget } from '../../utils/appLinks';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import type {
  AppLink,
  ChangelogCredit,
  ChangelogItem as Item,
  ChangelogNode as Node,
  ChangelogSectionKind,
} from '../../types';

// Drawing only: Rust (`services::changelog`) fetched, parsed and grouped these
// nodes, kept only this device's changes and chose each section's kind.

type SectionNode = Extract<Node, { t: 'section' }>;

// Each kind's glyph in its own color, on the glyph itself (no chip behind it),
// so Features and Bug Fixes read apart at a glance.
const SECTION_LOOK: Record<ChangelogSectionKind, { Icon: LucideIcon; color: string }> = {
  features: { Icon: Sparkles, color: 'text-accent' },
  fixes: { Icon: Bug, color: 'text-emerald-400' },
  performance: { Icon: Zap, color: 'text-amber-400' },
  maintenance: { Icon: Wrench, color: 'text-sky-400' },
  removed: { Icon: Trash2, color: 'text-rose-400' },
  plugins: { Icon: Puzzle, color: 'text-violet-400' },
  interface: { Icon: Palette, color: 'text-pink-400' },
  changes: { Icon: CircleArrowUp, color: 'text-sky-400' },
  other: { Icon: Info, color: 'text-textSecondary' },
};

const sectionIcon = (kind: ChangelogSectionKind): ReactNode => {
  const { Icon, color } = SECTION_LOOK[kind] ?? SECTION_LOOK.other;
  return <Icon size={15} className={`${color} shrink-0`} />;
};

const SectionLabel = ({ label, kind, count }: { label: string; kind: ChangelogSectionKind; count: number }) => (
  <div className="mb-2.5 flex items-center gap-2 px-1">
    {sectionIcon(kind)}
    <span className="text-[14px] font-semibold text-textPrimary">{parseInlineMarkdown(label)}</span>
    {count > 1 && <span className="text-[12px] tabular-nums text-textMuted">{count}</span>}
  </div>
);

// Who asked for a change or reported it, credited on their own line instead of
// trailing the description: their names lead, the report ids stay quiet.
const CreditChip = ({ credit }: { credit: ChangelogCredit }) => {
  const t = useT();
  const fmt = useFormat();
  const requested = credit.kind === 'requested';
  const names = credit.people.map((p) => p.name);
  const nameParts = new Intl.ListFormat(fmt.locale, { style: 'long', type: 'conjunction' }).formatToParts(names);
  const credited: ReactNode[] = [];
  let nameIndex = 0;
  for (const [i, part] of nameParts.entries()) {
    credited.push(
      part.type === 'element' ? (
        <span key={i} className="font-medium text-textPrimary">
          {names[nameIndex++]}
        </span>
      ) : (
        <span key={i}>{part.value}</span>
      ),
    );
  }
  const ids = credit.people.map((p) => p.id).filter(Boolean).join(', ');
  return (
    <div className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-textPrimary/[0.06] py-[3px] pl-2 pr-2.5 text-[11.5px] leading-4 text-textSecondary">
      {requested ? (
        <Heart size={11} className="shrink-0 text-rose-400" fill="currentColor" />
      ) : (
        <Flag size={11} className="shrink-0 text-amber-400" fill="currentColor" />
      )}
      <span className="truncate">
        {requested ? t('release-notes-requested-by') : t('release-notes-reported-by')}{' '}
        {credited}
      </span>
      {ids && <span className="shrink-0 tabular-nums text-textMuted">{ids}</span>}
    </div>
  );
};

// A change: its headline in the primary ink, what it means under it a step
// quieter, then who it is for.
const Row = ({ item }: { item: Item }) => (
  <div className="px-4 py-3.5">
    <div className="text-[14px] font-medium leading-snug text-textPrimary">{parseInlineMarkdown(item.title)}</div>
    {item.desc && (
      <div className="mt-1 text-[13px] leading-relaxed text-textSecondary">{parseInlineMarkdown(item.desc)}</div>
    )}
    {item.credit && item.credit.people.length > 0 && <CreditChip credit={item.credit} />}
  </div>
);

const Section = ({ node }: { node: SectionNode }) => (
  <section>
    {node.label && <SectionLabel label={node.label} kind={node.kind} count={node.items.length} />}
    {node.intro.map((p, i) => (
      <p key={i} className="px-1 mb-2.5 text-[13.5px] leading-relaxed text-textSecondary">
        {parseInlineMarkdown(p)}
      </p>
    ))}
    {node.items.length > 0 && (
      // Glass inside glass: the box rests IN the surface it sits on, so it
      // takes the glaze-inset lighting and no frost of its own. Rows sit
      // directly in it, split by hairlines, with no edge or fill of their own.
      <div className="glaze-inset hairline-y rounded-xl bg-white/[0.03]">
        {node.items.map((item, i) => (
          <Row key={i} item={item} />
        ))}
      </div>
    )}
  </section>
);

// A release image, often an animated WebP leading the notes. The picture runs
// edge to edge, which would bury a glaze rim drawn behind the content, so the
// rim is laid OVER the image instead: top light and a faint outline, with the
// contact shadow on the frame outside. A file that fails to load collapses
// rather than leaving a broken-image box at the top of the notes.
const ReleaseImage = ({ url, alt, eager }: { url: string; alt: string; eager: boolean }) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (failed) return null;
  return (
    <div
      className="relative rounded-xl overflow-hidden bg-black/20"
      style={{
        boxShadow: 'var(--hairline-contour), 0 1px 0 0 rgba(0, 0, 0, 0.05), var(--elev-1)',
        // Release art is 16:9. Holding that slot until the file arrives keeps
        // the notes below from jumping down when a large WebP finishes loading.
        aspectRatio: loaded ? undefined : '16 / 9',
      }}
    >
      <img
        src={url}
        alt={alt}
        className="block w-full h-auto"
        // The lead image is the first thing on screen; lazy loading it only
        // delays the one picture everyone sees.
        loading={eager ? 'eager' : 'lazy'}
        decoding={IMG_DECODING}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          boxShadow:
            'inset 0 1px 0 0 rgba(255, 255, 255, 0.12), inset 0 0 0 1px rgba(255, 255, 255, 0.06)',
        }}
      />
    </div>
  );
};

const renderNode = (node: Node, key: number): ReactNode => {
  switch (node.t) {
    case 'hero':
      return (
        <div key={key} className="px-1">
          <div className="text-[19px] font-bold text-textPrimary leading-snug">
            {parseInlineMarkdown(node.title)}
          </div>
          {node.desc && (
            <p className="mt-1.5 text-[14px] leading-relaxed text-textSecondary">
              {parseInlineMarkdown(node.desc)}
            </p>
          )}
        </div>
      );
    case 'image':
      return <ReleaseImage key={key} url={node.url} alt={node.alt} eager={key === 0} />;
    case 'note':
      return (
        <p key={key} className="px-1 text-[13.5px] leading-relaxed text-textSecondary">
          {parseInlineMarkdown(node.desc)}
        </p>
      );
    case 'section':
      return <Section key={key} node={node} />;
  }
};

// A `streamnook://` link in the notes opens a place in the app. Rust says where
// it goes; one it does not know does nothing rather than leave the app.
const onNotesClick = (onAppLink: ((link: AppLink) => void) | undefined) => (e: MouseEvent<HTMLDivElement>) => {
  const anchor = (e.target as HTMLElement).closest('a');
  const href = anchor?.getAttribute('href') ?? '';
  if (!href.toLowerCase().startsWith('streamnook:')) return;
  e.preventDefault();
  if (!onAppLink) return;
  void appLinkTarget(href).then((link) => {
    if (link) onAppLink(link);
  });
};

export const ReleaseNotes = ({ nodes, onAppLink }: { nodes: Node[]; onAppLink?: (link: AppLink) => void }) => {
  const t = useT();
  if (nodes.length === 0) {
    return <p className="px-1 text-[13px] italic text-textMuted">{t('release-notes-empty')}</p>;
  }
  return (
    <div className="flex flex-col gap-6 text-left" onClick={onNotesClick(onAppLink)}>
      {nodes.map(renderNode)}
    </div>
  );
};
