import { type CSSProperties, type ReactNode, type MouseEventHandler } from 'react';
import { Tooltip } from '../ui/Tooltip';

export type NameSeparator = 'none' | 'colon' | 'dot' | 'arrow' | 'pipe' | 'dash';
export type NameStyle = 'plain' | 'bar' | 'chip' | 'brackets' | 'dot';

// Glyph drawn between the username and the message body. 'none' renders nothing.
// Dash is an en dash, never an em dash.
const SEPARATOR_GLYPHS: Record<NameSeparator, string> = {
  none: '',
  colon: ':',
  dot: '·',
  arrow: '›',
  pipe: '|',
  dash: '–',
};

interface StyledChatNameProps {
  name: string;
  /** Style applied to the name text: a plain { color } or a computed 7TV paint. */
  nameTextStyle: CSSProperties;
  nameStyle: NameStyle;
  separator: NameSeparator;
  /** Color for the separator glyph, accent bar, dot, brackets, and chip tint. */
  accentColor: string;
  /** Extra node rendered inside the name span (e.g. the partner verified badge). */
  badge?: ReactNode;
  /** A StreamNook member's decode card (MemberReveal), with its chassis class,
   *  shown on hover. Other names have no hover card. */
  tooltip?: ReactNode;
  tooltipClassName?: string;
  /** Chat mode wraps the name in the reply tooltip + makes it clickable. The
   *  settings preview passes this falsey so the name is inert. */
  interactive?: boolean;
  onClick?: MouseEventHandler<HTMLSpanElement>;
  onContextMenu?: MouseEventHandler<HTMLSpanElement>;
}

/**
 * The styled chat username: an optional accent bar / color dot before the name,
 * the name itself (optionally a frosted chip or bracketed), and an optional
 * trailing separator glyph. Shared by the live chat row (ChatMessage) and the
 * Chat-settings preview so the two never drift. Applies to normal messages only;
 * action ("/me") messages render their name plain elsewhere.
 */
export function StyledChatName({
  name,
  nameTextStyle,
  nameStyle,
  separator,
  accentColor,
  badge,
  tooltip,
  tooltipClassName,
  interactive = false,
  onClick,
  onContextMenu,
}: StyledChatNameProps) {
  const glyph = SEPARATOR_GLYPHS[separator];
  const isChip = nameStyle === 'chip';

  const nameSpan = (
    <span
      style={
        isChip
          ? {
              padding: '0.05em 0.45em',
              borderRadius: '0.5em',
              backgroundColor: `color-mix(in srgb, ${accentColor} 16%, transparent)`,
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accentColor} 34%, transparent)`,
            }
          : undefined
      }
      // inline-flex (items-baseline, overflow: visible on the outer box) with
      // overflow: clip on the inner text span: WebKit treats inline-block with
      // any non-visible overflow (including `overflow: clip`) as bottom-edge
      // baseline, floating every macOS username ~6 px above the colon, badges,
      // and message text. Keeping overflow visible on the outer inline-flex
      // anchors it to the text's real baseline in both WebKit and Chromium
      // while the inner flex child still prevents mid-word breaks and shows an
      // ellipsis in narrow chats (such as the phones' 140 px side chat).
      className={`group/chatname inline-flex items-baseline max-w-full align-baseline ${interactive ? 'cursor-pointer' : ''}`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      data-no-drag="true"
    >
      {nameStyle === 'brackets' && (
        <span className="shrink-0" style={{ color: accentColor, fontWeight: 700 }}>[</span>
      )}
      <span
        style={{
          ...nameTextStyle,
          fontWeight: 700,
        }}
        className={`min-w-0 whitespace-nowrap [overflow:clip] text-ellipsis ${interactive && !isChip ? 'group-hover/chatname:underline' : ''}`}
      >
        {/* A bidi island: right-to-left letters or an RLO in a name stay inside it. */}
        <bdi>{name}</bdi>
      </span>
      {badge && <span className="inline-flex shrink-0 self-center">{badge}</span>}
      {nameStyle === 'brackets' && (
        <span className="shrink-0" style={{ color: accentColor, fontWeight: 700 }}>]</span>
      )}
    </span>
  );

  return (
    <>
      {nameStyle === 'bar' && (
        <span
          aria-hidden="true"
          className="inline-block flex-shrink-0"
          style={{ width: '2px', height: '0.95em', borderRadius: '1px', backgroundColor: accentColor, marginRight: '0.4em', verticalAlign: '-0.12em' }}
        />
      )}
      {nameStyle === 'dot' && (
        <span
          aria-hidden="true"
          className="inline-block flex-shrink-0"
          style={{ width: '0.45em', height: '0.45em', borderRadius: '9999px', backgroundColor: accentColor, marginRight: '0.4em', verticalAlign: '0.05em' }}
        />
      )}
      {/* No "Right-click to reply" over every name: a right click anywhere on
          the message replies, and the row's Reply button says so (SN-264). A
          member's own card still shows here. */}
      {interactive && tooltip ? (
        <Tooltip content={tooltip} side="top" delay={120} requirePointerMove containerClassName={tooltipClassName}>
          {nameSpan}
        </Tooltip>
      ) : (
        nameSpan
      )}
      {glyph && (
        <span
          aria-hidden="true"
          style={{ color: accentColor, fontWeight: 700, marginLeft: separator === 'colon' ? 0 : '0.35em' }}
        >
          {glyph}
        </span>
      )}
    </>
  );
}
