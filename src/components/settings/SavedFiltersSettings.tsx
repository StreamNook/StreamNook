// Saved message filters, in Chatterino's expression syntax, evaluated in
// Rust for every message (src-tauri/src/services/chat_rules.rs). A chat pane
// bound to a filter shows only the rows the engine stamped with its id, so
// toggling a filter never drops history. Presets cover the common asks;
// the expression editor accepts anything Chatterino's filter page does.

import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import type { SavedChatFilter } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { Rich } from '../../i18n/Rich';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

interface FilterPreset {
  nameKey: string;
  expr: string;
}

const PRESETS: FilterPreset[] = [
  { nameKey: 'saved-filters-preset-mods-only', expr: 'author.badges contains "moderator" || author.badges contains "broadcaster"' },
  { nameKey: 'saved-filters-preset-subs-only', expr: 'author.subbed' },
  { nameKey: 'saved-filters-preset-vips-and-mods', expr: 'author.badges contains "vip" || author.badges contains "moderator"' },
  { nameKey: 'saved-filters-preset-mentions-and-highlights', expr: 'flags.mention || flags.highlight_rule' },
  { nameKey: 'saved-filters-preset-redemptions', expr: 'flags.points_redeemed || flags.highlighted' },
  { nameKey: 'saved-filters-preset-links', expr: 'message.content contains "http"' },
  { nameKey: 'saved-filters-preset-events-only', expr: 'flags.sub_message || flags.cheer_message || flags.system_message' },
  { nameKey: 'saved-filters-preset-no-commands', expr: '!(message.content startswith "!")' },
];

interface Validation {
  ok: boolean;
  error?: string;
  unsupported: string[];
}

const SavedFiltersSettings = () => {
  const t = useT();
  const fmt = useFormat();
  const settings = useAppStore((s) => s.settings);
  const { updateSettings } = useAppStore.getState();
  const filters = settings.chat_query?.filters ?? [];

  const write = (next: SavedChatFilter[]) => {
    updateSettings({
      ...settings,
      chat_query: { ...settings.chat_query, filters: next },
    });
  };
  const update = (id: string, patch: Partial<SavedChatFilter>) =>
    write(filters.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const remove = (id: string) => write(filters.filter((f) => f.id !== id));
  const add = (preset?: FilterPreset) =>
    write([...filters, { id: newId(), name: preset ? t(preset.nameKey) : '', expr: preset?.expr ?? '', enabled: true }]);

  const [checks, setChecks] = useState<Record<string, Validation>>({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, Validation> = {};
      for (const f of filters) {
        if (!f.expr.trim()) continue;
        try {
          next[f.id] = await invoke<Validation>('validate_chat_filter', { expr: f.expr });
        } catch {
          /* advisory */
        }
      }
      if (!cancelled) setChecks(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  return (
    <div className="flex w-full flex-col gap-3">
      {filters.length === 0 && (
        <p className="text-sm text-textSecondary">
          <Rich
            id="saved-filters-empty"
            args={{
              example1: 'author.badges contains "moderator"',
              example2: 'message.length > 200',
              example3: 'flags.reply && !author.subbed',
            }}
            tags={{ code: (c) => <code className="text-xs">{c}</code> }}
          />
        </p>
      )}
      {filters.map((f) => {
        const v = checks[f.id];
        return (
          <div key={f.id} className="flex flex-col gap-1.5 rounded-lg bg-glass/30 p-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => update(f.id, { enabled: !f.enabled })}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${
                  f.enabled ? 'bg-accent' : 'bg-gray-600'
                }`}
                aria-label={f.enabled ? t('saved-filters-disable') : t('saved-filters-enable')}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    f.enabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
              <input
                type="text"
                value={f.name}
                onChange={(e) => update(f.id, { name: e.target.value })}
                placeholder={t('saved-filters-name-placeholder')}
                className="glass-input w-40 flex-shrink-0 px-2.5 py-1.5 text-sm text-textPrimary"
                spellCheck={false}
              />
              <input
                type="text"
                value={f.expr}
                onChange={(e) => update(f.id, { expr: e.target.value })}
                placeholder='author.badges contains "moderator"'
                className="glass-input min-w-0 flex-1 px-2.5 py-1.5 font-mono text-xs text-textPrimary"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => remove(f.id)}
                className="p-1 text-textSecondary transition-colors hover:text-error"
                aria-label={t('saved-filters-remove')}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {v && !v.ok && <p className="pl-11 text-xs text-error">{v.error}</p>}
            {v && v.ok && v.unsupported.length > 0 && (
              <p className="pl-11 text-xs text-textSecondary">
                {t('saved-filters-unsupported', { fields: fmt.list(v.unsupported) })}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => add()}
          className="glass-button inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-textPrimary"
        >
          <Plus size={14} />
          {t('saved-filters-new')}
        </button>
        <span className="mx-1 text-xs text-textSecondary">{t('saved-filters-presets')}</span>
        {PRESETS.map((p) => (
          <Tooltip key={p.nameKey} content={p.expr} describe>
            <button
              type="button"
              onClick={() => add(p)}
              className="rounded-full bg-surface px-2.5 py-1 text-xs text-textSecondary transition-colors hover:text-textPrimary"
            >
              {t(p.nameKey)}
            </button>
          </Tooltip>
        ))}
      </div>
    </div>
  );
};

export default SavedFiltersSettings;
