// Which stream cards are actually in the viewport right now. Avatar resolution is
// expensive for YouTube category/offline rows (a channel lookup each), so it is
// driven by what is on screen. One shared IntersectionObserver watches every
// element tagged with `data-avatar-key`.

import { useEffect, useRef, useState } from 'react';

const ROOT_MARGIN = '300px';

/** `deps` change when the rendered cards change, so the observer re-attaches. */
export function useVisibleAvatarKeys(deps: unknown[]): Set<string> {
    const [visible, setVisible] = useState<Set<string>>(() => new Set());
    // Mirrors `visible` so the observer callback is not torn down and rebuilt on every addition.
    const seenRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return;
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-avatar-key]'));
        if (nodes.length === 0) return;

        // Keys only ever accumulate. A card scrolling back out does not make its
        // avatar wrong, and dropping it would just re-request on the next pass.
        const observer = new IntersectionObserver(
            (entries) => {
                let added = false;
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    const key = (entry.target as HTMLElement).dataset.avatarKey;
                    if (key && !seenRef.current.has(key)) {
                        seenRef.current.add(key);
                        added = true;
                    }
                }
                if (added) setVisible(new Set(seenRef.current));
            },
            { rootMargin: ROOT_MARGIN },
        );
        nodes.forEach((n) => observer.observe(n));
        return () => observer.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    return visible;
}

export default useVisibleAvatarKeys;
