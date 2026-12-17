import { motion } from 'framer-motion';
import { ArrowCircleUp, CaretDown } from 'phosphor-react';
import { useT } from '../../i18n';

interface Props {
  offeredVersion: string;
  /** The index entry carries a changelog_url; without it there is nothing to disclose. */
  hasNotes: boolean;
  notesOpen: boolean;
  updating: boolean;
  onToggleNotes: () => void;
  onUpdate: () => void;
}

/** The quiet second line of an Installed row that has an update ready. */
const PluginUpdateLine = ({
  offeredVersion,
  hasNotes,
  notesOpen,
  updating,
  onToggleNotes,
  onUpdate,
}: Props) => {
  const t = useT();
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.06] pt-2.5">
      <span className="text-[12px] text-textSecondary">{t('plugin-update-ready', { version: offeredVersion })}</span>
      {hasNotes && (
        <button
          type="button"
          aria-expanded={notesOpen}
          onClick={onToggleNotes}
          className="flex items-center gap-1 text-[12px] font-medium text-textSecondary transition-colors hover:text-textPrimary"
        >
          {t('plugin-update-whats-new')}
          <motion.span animate={{ rotate: notesOpen ? 180 : 0 }} transition={{ duration: 0.15 }} className="block">
            <CaretDown size={12} />
          </motion.span>
        </button>
      )}
      <button
        type="button"
        onClick={onUpdate}
        disabled={updating}
        className="glass-button-static ml-auto flex flex-shrink-0 items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-accent disabled:opacity-60"
      >
        <ArrowCircleUp size={14} />
        {updating ? t('plugin-updating') : t('plugin-detail-update')}
      </button>
    </div>
  );
};

export default PluginUpdateLine;
