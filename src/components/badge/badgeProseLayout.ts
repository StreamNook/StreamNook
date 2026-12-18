export type GuideSectionIcon = 'channels' | 'counter' | 'earn' | 'schedule' | 'info';

export type GuideProseBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] };

export interface GuideSection {
  title: string;
  icon: GuideSectionIcon;
  blocks: GuideProseBlock[];
}

export interface GuideCallout {
  label: string;
  tone: 'warning' | 'info';
  text: string;
}

export interface BadgeGuideLayout {
  /** First intro paragraph when prose begins with an overview sentence. */
  lead: string | null;
  /** Additional overview paragraphs/bullets before any named section heading. */
  overviewBlocks: GuideProseBlock[];
  /** Named guide sections (`Participating Channels`, `Gift Sub Level Counter`, ...). */
  sections: GuideSection[];
  /** Highlighted callouts (`Important:`, `Note:`, `Tip:`, `Warning:`). */
  callouts: GuideCallout[];
}

const LEAD_LABEL_RE = /^(Important|Note|Tip|Warning):\s+([\s\S]+)$/i;
const BULLET_LINE_RE = /^(?:[•\-*])\s+(.+)$/;

export function isSectionHeading(block: string, hasNextBlock: boolean): boolean {
  if (!hasNextBlock) return false;
  if (block.includes('\n')) return false;
  if (block.length > 64 || block.length < 3) return false;
  if (/[.!?:]$/.test(block)) return false;
  if (/https?:\/\/|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(block)) return false;
  if (BULLET_LINE_RE.test(block)) return false;
  return true;
}

export function pickSectionIcon(title: string): GuideSectionIcon {
  const lower = title.toLowerCase();
  if (/\b(channel|stream|participat|watch|live|creator|broadcaster)/.test(lower)) return 'channels';
  if (/\b(counter|level|tier|milestone|progress|track|leaderboard|point)/.test(lower)) return 'counter';
  if (/\b(how to|earn|unlock|gift|reward|drop|claim|sub|badge|emote)/.test(lower)) return 'earn';
  if (/\b(when|date|time|window|duration|schedule|event)/.test(lower)) return 'schedule';
  return 'info';
}

function toProseBlock(block: string): GuideProseBlock {
  const lines = block
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 0 && lines.every((l) => BULLET_LINE_RE.test(l))) {
    return {
      kind: 'bullets',
      items: lines.map((line) => line.replace(BULLET_LINE_RE, '$1')),
    };
  }
  return { kind: 'paragraph', text: block };
}

/**
 * Splits BadgeBase / enrichment prose into structured layout parts so the badge
 * detail page renders a crisp hero lead, stepped Bento section cards, and
 * highlighted callout banners instead of an undifferentiated wall of text.
 */
export function parseBadgeGuideLayout(text: string): BadgeGuideLayout {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  let lead: string | null = null;
  const overviewBlocks: GuideProseBlock[] = [];
  const sections: GuideSection[] = [];
  const callouts: GuideCallout[] = [];

  let currentSection: GuideSection | null = null;

  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx];
    const hasNext = idx < blocks.length - 1;

    const calloutMatch = LEAD_LABEL_RE.exec(block);
    if (calloutMatch) {
      const label = calloutMatch[1];
      const lower = label.toLowerCase();
      callouts.push({
        label,
        tone: lower === 'important' || lower === 'warning' ? 'warning' : 'info',
        text: calloutMatch[2].trim(),
      });
      continue;
    }

    if (isSectionHeading(block, hasNext)) {
      currentSection = {
        title: block,
        icon: pickSectionIcon(block),
        blocks: [],
      };
      sections.push(currentSection);
      continue;
    }

    const parsed = toProseBlock(block);
    if (currentSection) {
      currentSection.blocks.push(parsed);
    } else if (lead === null && parsed.kind === 'paragraph') {
      lead = parsed.text;
    } else {
      overviewBlocks.push(parsed);
    }
  }

  // Drop empty headings (e.g. a heading followed directly by a callout).
  const nonEmptySections = sections.filter((s) => s.blocks.length > 0);

  return {
    lead,
    overviewBlocks,
    sections: nonEmptySections,
    callouts,
  };
}
