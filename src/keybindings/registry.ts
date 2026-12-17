// Resolution + mutation helpers for keybindings.
//
// Effective bindings = user overrides layered over the code-defined defaults.
// Only the delta is stored, so default changes still reach users who never customized.

import { useAppStore } from '../stores/AppStore';
import type { KeybindingOverrides } from '../types';
import { getBindableCommands, getBindableCommand, commandLabel } from './commands';
import { t as translate } from '../i18n';
import { canonicalToDisplay } from './chord';
import type { BindableCommand, KeybindContext } from './types';

export function getOverrides(): KeybindingOverrides {
  return useAppStore.getState().settings.keybindings ?? {};
}

/** Effective chords for a command. Reserved commands always use their defaults.
 *  For others: an override (including an explicit empty array) wins; otherwise
 *  the defaults apply. */
export function getEffectiveBindings(
  cmd: BindableCommand,
  overrides: KeybindingOverrides = getOverrides(),
): string[] {
  if (cmd.reserved) return cmd.defaultBindings;
  const override = overrides[cmd.id];
  return override !== undefined ? override : cmd.defaultBindings;
}

export function getEffectiveBindingsById(
  id: string,
  overrides: KeybindingOverrides = getOverrides(),
): string[] {
  const cmd = getBindableCommand(id);
  return cmd ? getEffectiveBindings(cmd, overrides) : [];
}

export function isCustomized(cmd: BindableCommand, overrides = getOverrides()): boolean {
  if (cmd.reserved) return false;
  return overrides[cmd.id] !== undefined;
}

/** Map of command id -> first binding (display form), for palette hint
 *  enrichment. Command ids that match palette item ids attach automatically. */
export function getShortcutDisplayMap(): Record<string, string> {
  const overrides = getOverrides();
  const map: Record<string, string> = {};
  for (const cmd of getBindableCommands()) {
    const binds = getEffectiveBindings(cmd, overrides);
    if (binds.length > 0) map[cmd.id] = canonicalToDisplay(binds[0]);
  }
  return map;
}

export interface BindingConflict {
  id: string;
  label: string;
}

export function findConflicts(
  canonical: string,
  context: KeybindContext,
  exceptId: string,
): BindingConflict[] {
  const overrides = getOverrides();
  const out: BindingConflict[] = [];
  for (const cmd of getBindableCommands()) {
    if (cmd.id === exceptId || cmd.reserved) continue;
    if (cmd.context !== context) continue;
    if (getEffectiveBindings(cmd, overrides).includes(canonical)) {
      out.push({ id: cmd.id, label: commandLabel(cmd, translate) });
    }
  }
  return out;
}

async function writeOverrides(mutate: (o: KeybindingOverrides) => void): Promise<void> {
  const state = useAppStore.getState();
  const next: KeybindingOverrides = { ...(state.settings.keybindings ?? {}) };
  mutate(next);
  await state.updateSettings({ ...state.settings, keybindings: next });
}

export async function setBindings(id: string, bindings: string[]): Promise<void> {
  await writeOverrides((o) => {
    o[id] = bindings;
  });
}

export async function addBinding(id: string, canonical: string): Promise<void> {
  const current = getEffectiveBindingsById(id);
  if (current.includes(canonical)) return;
  await setBindings(id, [...current, canonical]);
}

export async function removeBinding(id: string, canonical: string): Promise<void> {
  const current = getEffectiveBindingsById(id);
  await setBindings(
    id,
    current.filter((b) => b !== canonical),
  );
}

export async function resetBinding(id: string): Promise<void> {
  await writeOverrides((o) => {
    delete o[id];
  });
}

export async function resetAllBindings(): Promise<void> {
  const state = useAppStore.getState();
  await state.updateSettings({ ...state.settings, keybindings: {} });
}
