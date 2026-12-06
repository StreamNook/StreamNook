import { useCallback, useSyncExternalStore } from 'react';
import type { Atmosphere } from '../../services/atmospheres';
import { AtmosphereBackground } from '../../components/AtmosphereBackground';
import { AtmosphereChatWash } from '../../components/overlay/AtmosphereChatWash';
import { getNookStill, requestStill, subscribeNookStill, type NookStillKind } from './client';

export function NookStillAtmosphere({
  atm,
  variant,
}: {
  atm: Atmosphere;
  variant: 'profile' | 'chat';
  blur?: boolean;
}) {
  // When the catalog carries the transparent animated Snowfall WebP (`atm.image`),
  // render it directly anchored `right bottom` over a transparent backdrop so the
  // viewer's chat/card theme shows through while the glowing candy cane + wrapped
  // gift stay grounded on every row height. Only fall back to the Worker-rendered
  // still when `atm.image` is absent.
  const needStill = !atm.image;
  const kind: NookStillKind = variant === 'chat' ? 'chat' : 'atmosphere';
  const subscribe = useCallback(
    (cb: () => void) => {
      if (needStill) requestStill(kind);
      return subscribeNookStill(cb);
    },
    [needStill, kind],
  );
  const getSnapshot = useCallback(() => (needStill ? getNookStill(kind) : null), [needStill, kind]);
  const still = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (atm.image) {
    if (variant === 'chat') {
      return (
        <AtmosphereChatWash
          atm={{
            baseColor: 'transparent',
            image: atm.image,
            imagePosition: 'right bottom',
            chatEdge: atm.chatEdge,
            chatBlur: 0,
            chatRim: atm.chatRim,
          }}
        />
      );
    }
    return (
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ backgroundColor: 'transparent' }}
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${atm.image})`,
            backgroundSize: 'cover',
            backgroundPosition: 'right bottom',
          }}
        />
      </div>
    );
  }

  return (
    <AtmosphereBackground
      atm={{ ...atm, kind: undefined, image: still ?? undefined }}
      variant={variant}
      blur={false}
    />
  );
}
