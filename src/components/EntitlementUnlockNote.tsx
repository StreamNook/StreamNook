import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useAppStore } from '../stores/AppStore';
import {
  subscribeCosmeticsVersion,
  getCosmeticsVersion,
  getUserCosmeticSlugs,
  getCosmeticBySlug,
  isCosmeticsRegistryLoaded,
} from '../services/supabaseService';
import { COSMETIC_ASSET_CHAT_BY_SLUG } from './cosmeticAssets';
import { useT } from '../i18n';

// Paid tiers worth celebrating, highest first (a subscriber payment also grants
// the supporter badge, so prefer announcing the higher tier). The free default
// "Member" badge is intentionally absent — everyone has it; it is not an unlock.
const PAID_SLUGS = ['streamnook-subscriber', 'streamnook-supporter'] as const;

const NOTE_DURATION_MS = 7000;

/**
 * A quiet auto-fading glass note confirming a tier unlock the moment a paid entitlement
 * lands live for the current user. Only a growth in entitlements triggers it; the first
 * observation after the registry loads is a silent baseline.
 */
export const EntitlementUnlockNote = () => {
  const t = useT();
  const userId = useAppStore((s) => s.currentUser?.user_id);

  const knownSlugsRef = useRef<Set<string> | null>(null);
  const baselineUserIdRef = useRef<string | undefined>(undefined);
  const [unlocked, setUnlocked] = useState<{ slug: string; name: string } | null>(null);

  useEffect(() => {
    if (!userId) {
      knownSlugsRef.current = null;
      baselineUserIdRef.current = undefined;
      return;
    }

    // No-op until Rust says the cosmetics have really loaded. A version above 0 is not enough:
    // after a reboot or an update the first snapshot arrives before Rust's
    // read finishes (`cosmeticsLoaded: false`, no grants), and a baseline taken
    // from it announced every supporter's tier again on each launch.
    const establishBaseline = (): boolean => {
      if (getCosmeticsVersion() === 0 || !isCosmeticsRegistryLoaded()) return false;
      baselineUserIdRef.current = userId;
      // getUserCosmeticSlugs returns ONLY explicit entitlements (it excludes the
      // is_default Member badge), which is exactly the paid-grant set we track.
      knownSlugsRef.current = new Set(getUserCosmeticSlugs(userId));
      return true;
    };

    const onChange = () => {
      if (knownSlugsRef.current === null || baselineUserIdRef.current !== userId) {
        establishBaseline();
        return;
      }
      const current = getUserCosmeticSlugs(userId);
      const known = knownSlugsRef.current;
      let fresh: string | null = null;
      for (const slug of PAID_SLUGS) {
        if (current.has(slug) && !known.has(slug)) { fresh = slug; break; }
      }
      // Fold everything currently owned into the baseline so a single grant only
      // ever fires once, even across multiple registry reloads.
      knownSlugsRef.current = new Set(current);
      if (fresh) {
        const name = getCosmeticBySlug(fresh)?.name ?? 'StreamNook';
        setUnlocked({ slug: fresh, name });
      }
    };

    establishBaseline();
    const unsub = subscribeCosmeticsVersion(onChange);
    return unsub;
  }, [userId]);

  useEffect(() => {
    if (!unlocked) return;
    const t = setTimeout(() => setUnlocked(null), NOTE_DURATION_MS);
    return () => clearTimeout(t);
  }, [unlocked]);

  const asset = unlocked ? COSMETIC_ASSET_CHAT_BY_SLUG[unlocked.slug] : null;

  return (
    <AnimatePresence>
      {unlocked && (
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="fixed bottom-4 left-4 z-[60] max-w-xs pointer-events-none"
        >
          <div className="glass-panel p-3 rounded-lg border border-accent/30 bg-background/80 backdrop-blur-md">
            <div className="flex items-start gap-2.5">
              {asset && (
                <img
                  src={asset}
                  alt=""
                  className="w-7 h-7 object-contain flex-shrink-0 mt-0.5"
                  draggable={false}
                />
              )}
              <div className="space-y-1">
                <p className="text-textPrimary text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                  {t('entitlement-unlock-note-title', { name: unlocked.name })}
                </p>
                <p className="text-textSecondary text-xs leading-relaxed">
                  {t('entitlement-unlock-note-body')}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default EntitlementUnlockNote;
