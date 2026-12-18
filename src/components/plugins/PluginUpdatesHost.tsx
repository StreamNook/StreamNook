// App-level: the plugin consent dialog and the change notes sheet outlive the
// Marketplace, so an update that needs a question, or a toast's "What's new",
// works from any screen. It also keeps the catalog, the update badge and the
// install progress current.

import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'phosphor-react';
import { updatesFromCatalog, usePluginUpdates } from '../../stores/pluginUpdatesStore';
import { startPluginCatalogSync, usePluginCatalog } from '../../stores/pluginCatalogStore';
import { usePluginChanges } from '../../stores/pluginChangesStore';
import type { InstallProgress, PluginInfo } from '../../types/plugins';
import PluginConsentModal from './PluginConsentModal';
import PluginChanges from './PluginChanges';
import { useT } from '../../i18n';

const ChangesSheet = () => {
  const t = useT();
  const target = usePluginChanges((s) => s.target);
  const close = usePluginChanges((s) => s.close);
  const [versionFor, setVersionFor] = useState<{ id: string; version: string | null } | null>(null);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    const id = target.id;
    invoke<PluginInfo[]>('plugins_list')
      .then((list) => {
        if (!cancelled) setVersionFor({ id, version: list.find((p) => p.id === id)?.version ?? null });
      })
      .catch(() => {
        if (!cancelled) setVersionFor({ id, version: null });
      });
    return () => {
      cancelled = true;
    };
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, close]);

  const ready = target && versionFor?.id === target.id ? versionFor : null;

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          data-plugin-changes-sheet
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[var(--sn-z-plugin-sheet)] flex items-center justify-center bg-black/60 backdrop-blur-sm"
        >
          <div className="absolute inset-0" onClick={close} />
          <motion.div
            role="dialog"
            aria-label={t('plugin-updates-whats-new-in', { name: target.name })}
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="glass-panel relative z-10 flex max-h-[80vh] w-[520px] max-w-[92vw] flex-col overflow-hidden"
          >
            <div className="flex flex-shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-4">
              <h2 className="truncate text-[15px] font-bold text-textPrimary">
                {t('plugin-updates-whats-new-in', { name: target.name })}
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label={t('common-close')}
                className="rounded-md p-1.5 text-textSecondary transition-colors hover:bg-white/10 hover:text-textPrimary"
              >
                <X size={16} />
              </button>
            </div>
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
              {ready && (
                <PluginChanges
                  key={`${target.id}@${ready.version ?? ''}`}
                  pluginId={target.id}
                  installedVersion={ready.version}
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const PluginUpdatesHost = () => {
  useEffect(() => {
    const stopCatalog = startPluginCatalogSync();
    const publish = () =>
      usePluginUpdates.getState().setUpdates(updatesFromCatalog(usePluginCatalog.getState().catalog?.updates ?? []));
    const stopWatching = usePluginCatalog.subscribe(publish);
    publish();
    let stopProgress: (() => void) | null = null;
    let gone = false;
    void listen<InstallProgress>('plugin://install-progress', (e) =>
      usePluginUpdates.getState().setProgress(e.payload)
    ).then((un) => {
      if (gone) un();
      else stopProgress = un;
    });
    return () => {
      gone = true;
      stopCatalog();
      stopWatching();
      stopProgress?.();
    };
  }, []);
  const consent = usePluginUpdates((s) => s.consent);
  const confirmConsent = usePluginUpdates((s) => s.confirmConsent);
  const cancelConsent = usePluginUpdates((s) => s.cancelConsent);
  return (
    <>
      <ChangesSheet />
      <PluginConsentModal
        subject={consent?.subject ?? null}
        onConfirm={() => void confirmConsent()}
        onCancel={() => void cancelConsent()}
      />
    </>
  );
};

export default PluginUpdatesHost;
