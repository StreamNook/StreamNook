// What stands at the end of a translated message, and the pill beside a phone chat's
// auto-translate chip.
import { useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowClockwise, DownloadSimple, Translate } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import {
  followLanguages,
  useChatTranslationStore,
  type MessageTranslationEntry,
} from '../../stores/chatTranslationStore';
import { languageName } from '../../utils/chatTranslation';
import { languageForRooms, languageProblem, translationProblem } from '../../utils/translationCopy';
import { Tooltip } from '../ui/Tooltip';
import { t as translate, useT } from '../../i18n';

/** How long a note that needs nothing from the reader stays. */
const NOTE_MS = 5_000;

const QUIET =
  'relative ml-1.5 inline-flex items-center gap-1 align-middle text-[0.82em] leading-none text-textSecondary transition-colors before:absolute before:-inset-x-1.5 before:-inset-y-2 before:content-[""]';

/** The end of a message that was translated or is about to be: one small mark once it is, a
 *  few quiet words while there is something to say, and nothing in between. `unmarked` is for
 *  a chat that translates itself, where the header says so once for every line. */
export function TranslationMark({
  id,
  entry,
  unmarked,
  onRetry,
}: {
  id: string;
  entry: MessageTranslationEntry;
  unmarked: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  const coming = useChatTranslationStore((s) =>
    entry.status === 'loading' ? s.languages.find((l) => l.state === 'downloading' && l.waiting_ids.includes(id)) ?? null : null,
  );
  const problem = entry.status === 'error' ? translationProblem(entry, t) : null;
  const leaves = (entry.status === 'same_language' && entry.manual) || problem?.retry === false;
  useEffect(() => {
    if (!leaves) return;
    const timer = setTimeout(() => useChatTranslationStore.getState().clearTranslation(id), NOTE_MS);
    return () => clearTimeout(timer);
  }, [leaves, id]);

  if (entry.status === 'translated') {
    if (unmarked && !entry.showOriginal) return null;
    const label = t(entry.showOriginal ? 'chat-dock-show-translation' : 'chat-dock-show-original');
    return (
      <Tooltip 
        side="top"
        content={
          entry.showOriginal ? (
            label
          ) : (
            <span className="block whitespace-nowrap text-center">
              {t('translation-status-translated-from', { language: languageName(entry.detectedLang, t) })}
              <span className="mt-0.5 block font-normal text-textSecondary">{label}</span>
            </span>
          )
        }
      >
        <button
          type="button"
          data-translation-badge={entry.showOriginal ? 'original' : 'translated'}
          data-no-drag="true"
          aria-label={label}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            useChatTranslationStore.getState().toggleShowOriginal(id);
          }}
          className={`${QUIET} ${entry.showOriginal ? '' : 'text-accent-on-surface'} hover:text-textPrimary`}
        >
          <Translate size="1.05em" weight="bold" aria-hidden />
        </button>
      </Tooltip>
    );
  }
  if (entry.status === 'loading') {
    return coming ? (
      <span data-translation-loading="" role="status" className={`${QUIET} tabular-nums`}>
        {t('translation-status-getting', { name: coming.name, percent: coming.percent })}
      </span>
    ) : (
      <span data-translation-loading="" role="status" className="sr-only">
        {t('translation-status-translating')}
      </span>
    );
  }
  if (problem?.retry) {
    return (
      <Tooltip content={problem.full} side="top">
        <button
          type="button"
          data-translation-error=""
          data-no-drag="true"
          aria-label={problem.full}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRetry();
          }}
          className={`${QUIET} hover:text-textPrimary`}
        >
          <ArrowClockwise size="1em" weight="bold" aria-hidden />
          {problem.short}
        </button>
      </Tooltip>
    );
  }
  if (problem) {
    return (
      <span data-translation-error="" role="status" className={QUIET}>
        {problem.short}
      </span>
    );
  }
  return entry.manual ? (
    <span data-translation-same-language="" role="status" className={QUIET}>
      {t('translation-status-already-in', { language: languageName(entry.targetLang, t) })}
    </span>
  ) : null;
}

/** Shown only while auto-translate can't read one of `rooms` yet. */
export function TranslationLanguagePill({ rooms }: { rooms: readonly string[] }) {
  const t = useT();
  const language = useChatTranslationStore((s) => languageForRooms(s.languages, rooms));
  useEffect(followLanguages, []);
  if (!language) return null;

  const quiet =
    'inline-flex shrink-0 items-center gap-1 rounded-full border border-borderSubtle bg-surface/80 px-2.5 py-1 text-[11.5px] font-medium text-textSecondary';
  if (language.state === 'downloading') {
    return (
      <span data-translation-language-pill="downloading" className={`${quiet} tabular-nums`}>
        <DownloadSimple size={11} weight="bold" aria-hidden />
        {t('translation-status-getting', { name: language.name, percent: language.percent })}
      </span>
    );
  }

  const removed = language.state === 'removed';
  const why = removed ? t('translation-status-removed', { name: language.name }) : languageProblem(language, t);
  const fetchAgain = () => {
    void invoke('get_translation_language', { code: language.code }).catch(() => {
      useAppStore.getState().addToast(translate('translation-status-couldnt-get', { name: language.name }), 'error');
    });
  };
  return (
    <button
      type="button"
      data-translation-language-pill={language.state}
      onClick={fetchAgain}
      aria-label={removed ? t('translation-status-download-again', { why }) : why}
      className={`${quiet} active:opacity-75`}
    >
      {removed ? <DownloadSimple size={11} weight="bold" aria-hidden /> : <ArrowClockwise size={11} weight="bold" aria-hidden />}
      {removed
        ? t('translation-status-get-again', { name: language.name })
        : t('translation-status-couldnt-get', { name: language.name })}
    </button>
  );
}
