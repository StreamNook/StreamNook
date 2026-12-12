// What a chat translation is waiting for: the words beside a message, and the pill beside a
// chat's auto-translate chip.
import { useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowClockwise, DownloadSimple } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import {
  followLanguages,
  useChatTranslationStore,
  type MessageTranslationEntry,
} from '../../stores/chatTranslationStore';
import { IS_MOBILE } from '../../utils/platform';
import { languageForRooms, languageProblem, translationProblem } from '../../utils/translationCopy';
import { Tooltip } from '../ui/Tooltip';

/** "Translating...", or the language this message's translation is waiting for. */
export function TranslationWait({ id }: { id: string }) {
  const label = useChatTranslationStore((s) => {
    const language = s.languages.find((l) => l.state === 'downloading' && l.waiting_ids.includes(id));
    return language ? `Getting ${language.name} ${language.percent}%` : 'Translating...';
  });
  return <span className="tabular-nums">{label}</span>;
}

/** Why a message a person asked for has no translation. Pressing it tries again when that
 *  can help, and puts it away when it can't. A phone has no tooltip, so it says the whole
 *  reason on the way out. */
export function TranslationProblemPill({
  entry,
  onRetry,
  onDismiss,
}: {
  entry: MessageTranslationEntry;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const problem = translationProblem(entry);
  return (
    <Tooltip content={problem.full} side="top">
      <button
        type="button"
        data-translation-error=""
        data-no-drag="true"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (problem.retry) {
            onRetry();
            return;
          }
          if (IS_MOBILE) useAppStore.getState().addToast(problem.full, 'info');
          onDismiss();
        }}
        aria-label={`${problem.full}${problem.retry ? '' : ' Dismiss'}`}
        className="ml-1.5 inline-flex items-center gap-0.5 rounded-full border border-borderSubtle bg-surface/70 px-1.5 py-[1px] align-middle text-[10px] font-medium leading-tight text-textSecondary transition-colors hover:text-textPrimary"
      >
        {problem.retry && <ArrowClockwise size={9} weight="bold" aria-hidden />}
        {problem.short}
      </button>
    </Tooltip>
  );
}

/** Shown only while auto-translate can't read one of `rooms` yet. */
export function TranslationLanguagePill({ rooms, phone = false }: { rooms: readonly string[]; phone?: boolean }) {
  const language = useChatTranslationStore((s) => languageForRooms(s.languages, rooms));
  useEffect(followLanguages, []);
  if (!language) return null;

  const shape = phone ? 'shrink-0 px-2.5 py-1 text-[11.5px]' : 'px-2 py-0.5 text-[11px]';
  const quiet = `inline-flex items-center gap-1 rounded-full border border-borderSubtle bg-surface/80 font-medium text-textSecondary ${shape}`;
  if (language.state === 'downloading') {
    return (
      <span data-translation-language-pill="downloading" className={`${quiet} tabular-nums`}>
        <DownloadSimple size={11} weight="bold" aria-hidden />
        {`Getting ${language.name} ${language.percent}%`}
      </span>
    );
  }

  const removed = language.state === 'removed';
  const why = removed
    ? `You removed ${language.name} from this device, so this chat isn't translated.`
    : languageProblem(language);
  const fetchAgain = () => {
    void invoke('get_translation_language', { code: language.code }).catch(() => {
      useAppStore.getState().addToast(`Couldn't get ${language.name}`, 'error');
    });
  };
  const button = (
    <button
      type="button"
      data-translation-language-pill={language.state}
      onClick={fetchAgain}
      aria-label={removed ? `${why} Download it again` : why}
      className={`${quiet} transition-colors ${phone ? 'active:opacity-75' : 'hover:text-textPrimary'}`}
    >
      {removed ? <DownloadSimple size={11} weight="bold" aria-hidden /> : <ArrowClockwise size={11} weight="bold" aria-hidden />}
      {removed ? `Get ${language.name} again` : `Couldn't get ${language.name}`}
    </button>
  );
  return phone ? (
    button
  ) : (
    <Tooltip content={why} side="bottom">
      {button}
    </Tooltip>
  );
}
