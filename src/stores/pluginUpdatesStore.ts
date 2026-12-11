// App-level plugin update state. The title bar reads which installed plugins
// have a newer version (PluginUpdatesChecker fills it); the Marketplace starts
// installs and updates through `install`, so closing the Marketplace mid
// download cannot strand one; the consent dialog and the change notes sheet
// are mounted app-wide (PluginUpdatesHost) and read from here.

import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from './AppStore';
import { usePluginChanges } from './pluginChangesStore';
import type {
  ConsentSubject,
  IndexEntry,
  InstallPreview,
  PluginInfo,
  SourceInfo,
} from '../types/plugins';
import { Logger } from '../utils/logger';

export interface PluginUpdate {
  id: string;
  name: string;
  version: string;
}

interface PendingConsent {
  subject: ConsentSubject;
  token: string;
  commit: () => Promise<void>;
  cancel: () => Promise<void>;
}

interface PluginUpdatesState {
  /** Installed plugins with a newer version available. */
  updates: PluginUpdate[];
  setUpdates: (updates: PluginUpdate[]) => void;
  /** Ids being installed or updated right now. */
  updating: string[];
  /** Plugins updated this session: id to the version they were updated to. */
  updated: Record<string, string>;
  /** Bumped after every commit so lists and the checker re-read the registry. */
  revision: number;
  consent: PendingConsent | null;
  /** Consents that arrived while one was showing; each shows after the one before it resolves. */
  consentQueue: PendingConsent[];
  openChanges: (id: string, name?: string) => void;
  closeChanges: () => void;
  install: (source: SourceInfo, entry: IndexEntry) => Promise<void>;
  confirmConsent: () => Promise<void>;
  cancelConsent: () => Promise<void>;
}

/** The title bar tooltip: names and versions of what is ready. */
export function describePluginUpdatesReady(updates: PluginUpdate[]): string {
  const named = updates.map((u) => `${u.name} ${u.version}`);
  if (named.length === 0) return 'Marketplace';
  if (named.length === 1) return `${named[0]} is ready`;
  if (named.length === 2) return `${named[0]} and ${named[1]} are ready`;
  return `${named.slice(0, -1).join(', ')}, and ${named[named.length - 1]} are ready`;
}

const markUpdating = (ids: string[], id: string) => (ids.includes(id) ? ids : [...ids, id]);
const unmarkUpdating = (ids: string[], id: string) => ids.filter((x) => x !== id);

type ConsentSlots = Pick<PluginUpdatesState, 'consent' | 'consentQueue'>;

/** Shows the consent now when none is up, otherwise lines it up behind the one showing. */
export function queueConsent(state: ConsentSlots, next: PendingConsent): ConsentSlots {
  if (!state.consent) return { consent: next, consentQueue: state.consentQueue };
  return { consent: state.consent, consentQueue: [...state.consentQueue, next] };
}

/** Takes the showing consent away and brings up the next one in line. */
export function advanceConsent(state: ConsentSlots): ConsentSlots {
  const [next, ...rest] = state.consentQueue;
  return { consent: next ?? null, consentQueue: rest };
}

export const usePluginUpdates = create<PluginUpdatesState>((set, get) => ({
  updates: [],
  setUpdates: (updates) => set({ updates }),
  updating: [],
  updated: {},
  revision: 0,
  consent: null,
  consentQueue: [],

  openChanges: (id, name) => {
    const known = get().updates.find((u) => u.id === id)?.name;
    usePluginChanges.getState().open(id, name ?? known ?? id);
  },
  closeChanges: () => usePluginChanges.getState().close(),

  install: async (source, entry) => {
    const id = entry.id;
    if (get().updating.includes(id)) return;
    set((s) => ({ updating: markUpdating(s.updating, id) }));
    const settle = () => set((s) => ({ updating: unmarkUpdating(s.updating, id) }));
    const toast = useAppStore.getState().addToast;
    try {
      const installed = await invoke<PluginInfo[]>('plugins_list');
      const existing = installed.find((p) => p.id === id);
      const preview = await invoke<InstallPreview>('plugins_begin_install', {
        sourceUrl: source.url,
        pluginId: id,
      });

      const commit = async () => {
        try {
          const result = await invoke<PluginInfo>('plugins_commit_install', { token: preview.token });
          set((s) => ({
            revision: s.revision + 1,
            updates: s.updates.filter((u) => u.id !== id),
            updated: existing ? { ...s.updated, [id]: result.version } : s.updated,
          }));
          if (existing) {
            toast(`${result.name} updated to ${result.version}`, 'success', {
              label: "What's new",
              onClick: () => get().openChanges(id, result.name),
            });
          } else {
            toast(`Installed ${result.name} (off until you turn it on)`, 'success');
          }
        } catch (err) {
          Logger.error('[Plugins] commit failed:', err);
          toast(String(err), 'error');
        } finally {
          settle();
        }
      };

      if (existing && !preview.capabilities_changed) {
        await commit();
        return;
      }

      const record = preview.record;
      const pending: PendingConsent = {
          token: preview.token,
          subject: {
            name: record.name,
            author: record.author,
            version: record.version,
            tier: record.tier,
            caps: record.granted,
            sourceName: source.name,
            community: !source.official,
            action: existing ? 'Update' : 'Install',
            newCaps: existing ? preview.new_caps : undefined,
            sourceChanged: existing ? preview.source_changed : undefined,
          },
          commit,
          cancel: async () => {
            await invoke('plugins_cancel_install', { token: preview.token }).catch(() => {});
            set((s) => ({ revision: s.revision + 1 }));
            settle();
          },
      };
      set((s) => queueConsent(s, pending));
    } catch (err) {
      Logger.error('[Plugins] install failed:', err);
      toast(String(err), 'error');
      settle();
    }
  },

  confirmConsent: async () => {
    const pending = get().consent;
    set((s) => advanceConsent(s));
    if (pending) await pending.commit();
  },

  cancelConsent: async () => {
    const pending = get().consent;
    set((s) => advanceConsent(s));
    if (pending) await pending.cancel();
  },
}));
