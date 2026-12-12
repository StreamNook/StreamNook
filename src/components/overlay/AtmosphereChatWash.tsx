import { useEffect, useRef, useState } from 'react';

// The member's Atmosphere wash behind a chat row, the single implementation used by
// both the in-app chat (AtmosphereBackground) and the overlay renderer. Inline styles
// only, so it runs on the hosted overlay page (no Tailwind). The `sn-aurora-1/2`
// classes come from globals.css in-app and from OverlayChat's own <style> on the overlay page.

export interface AtmosphereWashData {
  kind?: string;
  baseColor: string;
  baseLayers?: string;
  image?: string;
  /** Defaults to 'center'. */
  imagePosition?: string;
  layers?: string;
  layers2?: string;
  /** 'none' = no edge drawn. */
  chatEdge: string;
  /** Defocus (px) for the image wash; absent or 0 = sharp. */
  chatBlur?: number;
  /** 1px gradient rim around the row; absent = none. */
  chatRim?: string;
}

const NOOKMAS_CANDY_CANE_ROWS = [
  ' ,--. ',
  '/ ,. \\',
  '\\_| ||',
  '    ||',
  '    ||',
] as const;

const NOOKMAS_ASCII_FONT = 'Consolas, "Cascadia Mono", ui-monospace, monospace';

// Wide enough left/right to cover the translate without revealing an edge, but only
// a little top/bottom so the per-message layer texture stays small.
const LAYER_BOX = { top: -28, bottom: -28, left: -360, right: -360 } as const;

export const AtmosphereChatWash = ({
  atm,
  observe = true,
}: {
  atm: AtmosphereWashData;
  // In-app chat mounts the heavy composited curtains only while the row is near the
  // viewport. The overlay unmounts off-screen rows, so it passes observe={false}.
  observe?: boolean;
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  // On by default so a freshly-arrived message paints its full wash immediately.
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!observe) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setActive(entries[entries.length - 1].isIntersecting),
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [observe]);

  const rimNode = atm.chatRim ? (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        borderRadius: 'inherit',
        padding: 1,
        background: atm.chatRim,
        WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
        WebkitMaskComposite: 'xor',
        mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
        maskComposite: 'exclude',
      }}
    />
  ) : null;

  const edgeNode =
    atm.chatEdge && atm.chatEdge !== 'none' ? (
      <div style={{ pointerEvents: 'none', position: 'absolute', top: 0, bottom: 0, left: 0, width: '1px', background: atm.chatEdge }} />
    ) : null;

  // Snowfall (SN-789): the `.sn-nook-chat-snow` keyframes come from theme-nookmas.css
  // in-app and from OverlayChat's <style> on overlays, so overlays match in-app chat 1:1.
  if (atm.kind === 'nookmas-scene' && !atm.image) {
    return (
      <>
        <div
          ref={hostRef}
          aria-hidden
          style={{
            pointerEvents: 'none',
            position: 'absolute',
            inset: 0,
            zIndex: -10,
            overflow: 'hidden',
            borderRadius: 'inherit',
          }}
        >
          {active && (
            <>
              <div className="sn-nook-chat-snow sn-nook-chat-snow--far" />
              <div className="sn-nook-chat-snow sn-nook-chat-snow--near" />
            </>
          )}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 10,
              background:
                'linear-gradient(to top, rgba(226, 238, 255, 0.065) 0%, rgba(226, 238, 255, 0.02) 50%, rgba(226, 238, 255, 0) 100%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: -6,
              bottom: -10,
              width: 82,
              height: 58,
              background:
                'radial-gradient(ellipse at 72% 62%, rgba(255, 77, 94, 0.28) 0%, rgba(255, 77, 94, 0.08) 45%, rgba(255, 77, 94, 0) 72%), radial-gradient(circle at 26% 74%, rgba(60, 245, 180, 0.18) 0%, rgba(60, 245, 180, 0) 58%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: 8,
              bottom: 2,
              display: 'flex',
              alignItems: 'flex-end',
              gap: 3,
              fontFamily: NOOKMAS_ASCII_FONT,
              fontSize: 9,
              lineHeight: '8px',
              fontWeight: 700,
              whiteSpace: 'pre',
            }}
          >
            <div style={{ lineHeight: '8px', opacity: 0.96 }}>
              <div
                style={{
                  textAlign: 'center',
                  color: '#ffd166',
                  textShadow: '0 0 3px rgba(4, 7, 20, 0.95), 0 0 6px rgba(255, 209, 102, 0.85), 0 0 11px rgba(255, 209, 102, 0.45)',
                }}
              >
                v
              </div>
              <div>
                <span
                  style={{
                    color: '#3cf5b4',
                    textShadow: '0 0 3px rgba(4, 7, 20, 0.95), 0 0 6px rgba(60, 245, 180, 0.8), 0 0 10px rgba(60, 245, 180, 0.4)',
                  }}
                >
                  [
                </span>
                <span
                  style={{
                    color: '#ff4d5e',
                    textShadow: '0 0 3px rgba(4, 7, 20, 0.95), 0 0 6px rgba(255, 77, 94, 0.9), 0 0 11px rgba(255, 77, 94, 0.45)',
                  }}
                >
                  |
                </span>
                <span
                  style={{
                    color: '#3cf5b4',
                    textShadow: '0 0 3px rgba(4, 7, 20, 0.95), 0 0 6px rgba(60, 245, 180, 0.8), 0 0 10px rgba(60, 245, 180, 0.4)',
                  }}
                >
                  ]
                </span>
              </div>
            </div>
            <div style={{ lineHeight: '8px' }}>
              {NOOKMAS_CANDY_CANE_ROWS.map((row, i) => (
                <div key={i}>
                  {row.split('').map((ch, j) => {
                    if (ch === ' ') return ' ';
                    const isRed = (i + Math.floor(j / 2)) % 2 === 0;
                    return (
                      <span
                        key={j}
                        style={{
                          color: isRed ? '#ff4d5e' : '#f8fafc',
                          textShadow: isRed
                            ? '0 0 3px rgba(4, 7, 20, 0.95), 0 0 6px rgba(255, 77, 94, 0.88), 0 0 12px rgba(255, 77, 94, 0.45)'
                            : '0 0 3px rgba(4, 7, 20, 0.95), 0 0 6px rgba(248, 250, 252, 0.72), 0 0 11px rgba(226, 238, 255, 0.35)',
                        }}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          {rimNode}
        </div>
        {edgeNode}
      </>
    );
  }

  return (
    <>
      {/* Animated faster than the profile so the drift is legible at this small size. */}
      <div ref={hostRef} style={{ pointerEvents: 'none', position: 'absolute', inset: 0, zIndex: -10, overflow: 'hidden', borderRadius: 'inherit' }}>
        {/* Kept mounted always so the row's tint never flickers as the curtains come and go. */}
        <div style={{ position: 'absolute', inset: 0, backgroundColor: atm.baseColor, backgroundImage: atm.baseLayers, opacity: 0.85 }} />
        {active &&
          (atm.image ? (
            // Overhung by twice the blur radius so the soft edge falls outside the clipped row.
            <div
              style={{
                position: 'absolute',
                inset: atm.chatBlur ? -atm.chatBlur * 2 : 0,
                backgroundImage: `url(${atm.image})`,
                backgroundSize: 'cover',
                backgroundPosition: atm.imagePosition ?? 'center',
                filter: atm.chatBlur ? `blur(${atm.chatBlur}px)` : undefined,
              }}
            />
          ) : (
            <>
              <div className="sn-aurora-1" style={{ position: 'absolute', ...LAYER_BOX, backgroundImage: atm.layers, backgroundRepeat: 'repeat', animationDuration: '9s' }} />
              {atm.layers2 && (
                <div className="sn-aurora-2" style={{ position: 'absolute', ...LAYER_BOX, backgroundImage: atm.layers2, backgroundRepeat: 'repeat', animationDuration: '12s' }} />
              )}
            </>
          ))}
        {/* The rim masks everything but the outer 1px away (padding-box XOR content-box),
            the only way a gradient border keeps a border-radius. */}
        {rimNode}
      </div>
      {edgeNode}
    </>
  );
};
