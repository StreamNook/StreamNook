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
      {/* Soft frosted snow haze hugging the bottom edge (no hard top line). */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 12,
          background:
            'linear-gradient(to top, rgba(226, 238, 255, 0.14) 0%, rgba(226, 238, 255, 0.04) 55%, rgba(226, 238, 255, 0) 100%)',
        }}
      />
      {/* Soft warm glow behind the candy cane. */}
      <div
        style={{
          position: 'absolute',
          right: -4,
          bottom: -10,
          width: 72,
          height: 54,
          background: 'radial-gradient(circle, rgba(255, 77, 94, 0.18) 0%, rgba(255, 77, 94, 0) 70%)',
        }}
      />
      {/* Mini wrapped gift + striped ASCII candy cane pinned to bottom-right. */}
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
          textShadow: '0 0 4px rgba(4, 7, 20, 0.9)',
        }}
      >
        <div style={{ lineHeight: '8px', opacity: 0.92 }}>
          <div style={{ textAlign: 'center', color: '#ffd166' }}>v</div>
          <div>
            <span style={{ color: '#3cf5b4' }}>[</span>
            <span style={{ color: '#ff4d5e' }}>|</span>
            <span style={{ color: '#3cf5b4' }}>]</span>
          </div>
        </div>
        <div style={{ lineHeight: '8px' }}>
          {CANDY_CANE_ROWS.map((row, i) => (
            <div key={i}>
              {row.split('').map((ch, j) =>
                ch === ' ' ? (
                  ' '
                ) : (
                  <span key={j} style={{ color: (i + Math.floor(j / 2)) % 2 === 0 ? '#ff4d5e' : '#f8fafc' }}>
                    {ch}
                  </span>
                ),
              )}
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
  // Chat rows stay transparent (just falling snow, bottom frost haze, warm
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
