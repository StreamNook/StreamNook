import { Check } from 'phosphor-react';

/** A confirmation that a plugin is installed: the theme's success tint and
 *  check, with the word in the text color so it reads on light themes too. */
const InstalledBadge = () => (
  <span className="inline-flex items-center gap-1 rounded bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-textPrimary">
    <Check size={11} weight="bold" className="text-success" />
    Installed
  </span>
);

export default InstalledBadge;
