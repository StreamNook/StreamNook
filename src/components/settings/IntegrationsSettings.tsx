import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Plug, SlidersHorizontal } from 'lucide-react';
import { features } from '../../features';
import {
  DISCORD_EDITOR_SECTION,
  requestDiscordEditor,
  subscribeDiscordEditorRequest,
  takeDiscordEditorRequest,
} from './discord/discordEditorRequest';
import { useAppStore } from '../../stores/AppStore';
import { PluginHomeSection, useSlotWithOffNotices } from '../plugins/PluginOffNotice';
import { DiscordGlyph } from '../ui/DiscordGlyph';
import { Toggle } from '../ui/Toggle';
import { ResetArrow } from './_primitives';
import { useSettingReset } from './settingReset';
import streamnookLogo from '../../assets/streamnook-logo-128.webp';
import { useT } from '../../i18n';

const DiscordStatusEditor = lazy(() => import('./discord/DiscordStatusEditor'));

const IntegrationsSettings = () => {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const resetFor = useSettingReset();
  const resetDiscord = resetFor('discord_rpc_enabled');
  // Plugins contribute their own integration panels here, the same way a drops
  // plugin contributes into the Drops center's settings slot. The tab renders
  // whatever is contributed and names none of it; with no such plugin installed
  // the slot is empty and only the built-in integrations show.
  const pluginHome = useSlotWithOffNotices('integrations.settings');
  // The Discord Status editor, open (with a row to show) or not.
  const [editor, setEditor] = useState<{ row?: string } | null>(null);
  // A settings search hit or the palette asks for the editor, maybe before
  // this tab mounted: the request waits until it is taken here.
  useEffect(() => {
    const take = () => {
      const request = takeDiscordEditorRequest();
      if (request) setEditor(request);
    };
    take();
    return subscribeDiscordEditorRequest(take);
  }, []);
  const initialSection = useAppStore((s) => s.settingsInitialSection);
  useEffect(() => {
    if (initialSection !== DISCORD_EDITOR_SECTION) return;
    useAppStore.setState({ settingsInitialSection: null });
    requestDiscordEditor();
  }, [initialSection]);

  return (
    <div className="flex min-h-full flex-col items-center py-6">
      {/* my-auto centers the group vertically when there's room and degrades to
          top-aligned + scrollable when the content outgrows the pane — unlike
          justify-center, which clips the top out of reach. */}
      <div className="my-auto flex w-full max-w-[640px] flex-col items-center">
        {/* Intro — anchors the tab so a single integration reads as a deliberate,
            centered screen rather than one stray row across a wide empty page. */}
        <div className="mb-5 flex max-w-[340px] flex-col items-center text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
          <Plug className="h-6 w-6" />
        </div>
        <h2 className="text-[17px] font-semibold text-textPrimary">{t('integrations-settings-title')}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-textSecondary">
          {t('integrations-settings-subtitle')}
        </p>
      </div>

        {/* Kick and YouTube used to be listed here, which made them read as
            integrations alongside Discord. They are accounts — they live in
            Settings → Profile → Accounts with the Twitch ones. Integrations is
            Discord RPC and plugins. */}

        {/* Integration cards (room to stack as more land here) */}
        <div className="w-full space-y-3">
        {features.discordRpc && (
        <div className="glass-panel rounded-lg p-4">
          <div className="flex items-start gap-3.5">
            {/* Just the two marks with a + between them, signalling StreamNook and
                Discord working together — no tiles, aligned on one line. */}
            <div className="flex flex-shrink-0 items-center gap-1.5">
              <img
                src={streamnookLogo}
                alt="StreamNook"
                className="h-7 w-7 object-contain"
              />
              <span className="text-[13px] font-medium text-textMuted">+</span>
              <DiscordGlyph size={26} className="text-[#5865F2]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold text-textPrimary">
                {t('integrations-settings-discord-title')}
                {resetDiscord && <ResetArrow onReset={resetDiscord} />}
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary">
                {t('integrations-settings-discord-desc')}
              </p>
            </div>
            <div className="-mt-0.5 flex flex-shrink-0 items-center gap-1">
              {settings.discord_presence && (
                <button
                  type="button"
                  onClick={() => setEditor({})}
                  className="flex flex-shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
                >
                  <SlidersHorizontal size={14} />
                  {t('integrations-settings-customize')}
                </button>
              )}
              <Toggle
                enabled={settings.discord_rpc_enabled}
                onChange={() =>
                  updateSettings({ ...settings, discord_rpc_enabled: !settings.discord_rpc_enabled })
                }
              />
            </div>
          </div>
        </div>
        )}
        {pluginHome.installed.map((plugin) => (
          <div key={plugin.id} id={`plugin-${plugin.id}`} className="glass-panel rounded-lg p-4">
            <PluginHomeSection plugin={plugin} live={pluginHome.live} />
          </div>
        ))}
        {pluginHome.installed.length === 0 &&
          pluginHome.live.map((c) => (
            <div key={`${c.pluginId}:${c.id}`} className="glass-panel rounded-lg p-4">
              <c.Component />
            </div>
          ))}
        </div>
      </div>
      <AnimatePresence>
        {features.discordRpc && editor && (
          <Suspense key="discord-status-editor" fallback={null}>
            <DiscordStatusEditor focusRow={editor.row} onClose={() => setEditor(null)} />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
};

export default IntegrationsSettings;
