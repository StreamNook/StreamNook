import { PuzzlePiece } from 'phosphor-react';
import { useAppStore } from '../stores/AppStore';
import PluginsSettings from './settings/PluginsSettings';
import { OverlayPage } from './ui/OverlayPage';
import { motion, AnimatePresence } from 'framer-motion';
import { useT } from '../i18n';

/** The plugin Marketplace, opened from the title bar; hosts the full plugin manager. */
export default function MarketplaceOverlay() {
  const t = useT();
  // Action without a subscription; only the visibility flag drives re-renders.
  const { setShowMarketplaceOverlay } = useAppStore.getState();
  const showMarketplaceOverlay = useAppStore((s) => s.showMarketplaceOverlay);

  return (
    <AnimatePresence>
      {showMarketplaceOverlay && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[var(--sn-z-marketplace)] flex items-center justify-center bg-black/40 backdrop-blur-2xl"
        >
          <div
            className="absolute inset-0"
            onClick={() => setShowMarketplaceOverlay(false)}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="w-[95vw] max-w-[1100px] h-[90vh] liquid-glass-panel flex flex-col overflow-hidden relative z-10"
          >
            <OverlayPage
              icon={<PuzzlePiece size={18} weight="bold" className="text-accent" aria-hidden />}
              title={t('marketplace-overlay-title')}
              onClose={() => setShowMarketplaceOverlay(false)}
            >
              <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-5">
                <PluginsSettings />
              </div>
            </OverlayPage>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
