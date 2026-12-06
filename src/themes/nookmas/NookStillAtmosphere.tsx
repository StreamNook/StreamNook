import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Atmosphere } from '../../services/atmospheres';
import { AtmosphereBackground } from '../../components/AtmosphereBackground';
import { getNookStill, requestStill, subscribeNookStill, type NookStillKind } from './client';

const CANDY_CANE_ROWS = [
  ' ,--. ',
  '/ ,. \\',
  '\\_| ||',
  '    ||',
  '    ||',
] as const;

const ASCII_FONT = 'Consolas, "Cascadia Mono", ui-monospace, monospace';

function ChatSnowCorner() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setActive(entries[entries.length - 1].isIntersecting),
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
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
      {/* Two seamless falling-snow layers, mounted only while the row is near the viewport. */}
      {active && (
        <>
          <div className="sn-nook-chat-snow sn-nook-chat-snow--far" />
          <div className="sn-nook-chat-snow sn-nook-chat-snow--near" />
        </>
      )}
      {/* Subtle whisper of frosted snow along the bottom edge. */}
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
      {/* Soft warm holly-red glow behind the candy cane + subtle mint glow behind the gift. */}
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
      {/* Mini wrapped gift + striped ASCII candy cane pinned to bottom-right with colored glow. */}
      <div
        style={{
          position: 'absolute',
          right: 8,
          bottom: 2,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 3,
          fontFamily: ASCII_FONT,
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
          {CANDY_CANE_ROWS.map((row, i) => (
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
    </div>
  );
}

export function NookStillAtmosphere({
  atm,
  variant,
}: {
  atm: Atmosphere;
  variant: 'profile' | 'chat';
  blur?: boolean;
}) {
  // Chat rows stay transparent (just falling snow, subtle bottom frost, warm
  // corner glow, grounded candy cane + present, and the candy-cane rim/edge)
  // so the viewer's chat theme shows through instead of a dark opaque slab.
  const needStill = variant === 'profile' && !atm.image;
  const kind: NookStillKind = 'atmosphere';
  const subscribe = useCallback(
    (cb: () => void) => {
      if (needStill) requestStill(kind);
      return subscribeNookStill(cb);
    },
    [needStill, kind],
  );
  const getSnapshot = useCallback(() => (needStill ? getNookStill(kind) : null), [needStill, kind]);
  const still = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (variant === 'chat') {
    return (
      <>
        <AtmosphereBackground
          atm={{ ...atm, kind: undefined, baseColor: 'transparent', baseLayers: undefined, image: undefined, layers: undefined, layers2: undefined }}
          variant="chat"
          blur={false}
        />
        <ChatSnowCorner />
      </>
    );
  }

  return (
    <AtmosphereBackground
      atm={{ ...atm, kind: undefined, image: atm.image ?? still ?? undefined }}
      variant={variant}
      blur={false}
    />
  );
}
