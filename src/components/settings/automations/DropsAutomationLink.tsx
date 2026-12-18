import { useInstalledPlugins } from '../../../stores/installedPluginsStore';
import { OpenHomeButton } from '../../plugins/pluginParts';
import { installedDropsAutomation } from '../../../utils/pluginSearch';
import { useT } from '../../../i18n';

export const DropsAutomationLink = () => {
  const t = useT();
  const plugin = useInstalledPlugins((s) => installedDropsAutomation(s.plugins));
  if (!plugin) return null;
  return (
    <div className="settings-card flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-textPrimary">{t('drops-automation-link-title', { name: plugin.name })}</div>
        <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary">{plugin.description}</p>
      </div>
      <OpenHomeButton plugin={plugin} />
    </div>
  );
};
