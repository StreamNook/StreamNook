// Which plugin's change notes the app-level sheet is showing. Its own store so
// AppStore's closeLayersOverHome can close it without importing the updates
// store (which imports AppStore for toasts).

import { create } from 'zustand';

interface PluginChangesState {
  target: { id: string; name: string } | null;
  open: (id: string, name: string) => void;
  close: () => void;
}

export const usePluginChanges = create<PluginChangesState>((set) => ({
  target: null,
  open: (id, name) => set({ target: { id, name } }),
  close: () => set({ target: null }),
}));
