import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Plus, X } from 'lucide-react';

import { t as translate, useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';

/** One edit to the stored dictionary. Rust keeps the first word typed,
 *  lowercased, once: the checker works a word at a time, so a phrase would
 *  never match anything. */
function editWords(edit: Record<string, unknown>) {
  void invoke('edit_settings_list', { path: 'chat_input.spellcheck_custom_words', edit }).catch((err) =>
    useAppStore.getState().addToast(typeof err === 'string' ? err : translate('spellcheck-dictionary-update-failed'), 'error'),
  );
}

export const SpellcheckDictionary: React.FC = () => {
  const t = useT();
  const words = useAppStore((s) => s.settings.chat_input?.spellcheck_custom_words) ?? [];
  const [draft, setDraft] = useState('');

  const add = () => {
    if (!draft.trim()) return;
    editWords({ op: 'add', item: draft });
    setDraft('');
  };

  return (
    <div className="px-1 pb-3">
      <div className="mb-2 text-xs text-textSecondary">
        {t('spellcheck-dictionary-intro')}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={t('spellcheck-dictionary-add-placeholder')}
          className="flex-1 glass-input text-textPrimary text-sm px-2.5 py-1.5"
          spellCheck={false}
        />
        <button
          onClick={add}
          disabled={!draft.trim()}
          className="glass-button flex h-8 w-8 items-center justify-center rounded disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={t('spellcheck-dictionary-add-word')}
        >
          <Plus size={16} />
        </button>
      </div>

      {words.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {words.map((word) => (
            <span
              key={word}
              className="flex items-center gap-1 rounded-lg bg-glass px-2 py-1 text-sm text-textSecondary"
            >
              {word}
              <button
                onClick={() => editWords({ op: 'remove', value: word })}
                className="text-textMuted transition-colors hover:text-textPrimary"
                aria-label={t('spellcheck-dictionary-remove-word', { word })}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default SpellcheckDictionary;
