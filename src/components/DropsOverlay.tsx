import { Gift } from 'phosphor-react';
import { useAppStore } from '../stores/AppStore';
import DropsCenter from './DropsCenter';
import { OverlayPage } from './ui/OverlayPage';
import { motion, AnimatePresence } from 'framer-motion';
import { useT } from '../i18n';

export default function DropsOverlay() {
  const t = useT();
  // Action without a subscription; only the visibility flag drives re-renders.
  const { setShowDropsOverlay } = useAppStore.getState();
  const showDropsOverlay = useAppStore((s) => s.showDropsOverlay);

  return (
    <AnimatePresence>
      {showDropsOverlay && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xl"
        >
          <div
            className="absolute inset-0 group-hover:pointer-events-none"
            onClick={() => setShowDropsOverlay(false)}
          />

          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            style={{ willChange: "transform, opacity" }}
            className="w-[95vw] max-w-[1800px] h-[90vh] liquid-glass-panel flex flex-col overflow-hidden relative z-10"
          >
            <OverlayPage
              icon={<Gift size={18} weight="bold" className="text-accent" aria-hidden />}
              title={t('drops-overlay-title')}
              closeLabel={t('common-close')}
              onClose={() => setShowDropsOverlay(false)}
            >
              <div className="min-h-0 flex-1">
                <DropsCenter />
              </div>
            </OverlayPage>
        </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
