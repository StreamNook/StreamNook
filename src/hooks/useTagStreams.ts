// One Tag page list for one set of tags (SN-298), shared by the desktop Tag
// page and the phone Tag screen so both page, fail and retry alike. Mount its
// owner under `key={tagLineKey(tags)}`: a new set of tags is a new list (its
// own retry, no answer from the old set can land on it), while the header and
// its field above stay mounted.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { TwitchStream } from '../types';
import { Logger } from '../utils/logger';
import { applyPage, beginMore, failPage, newTagList, type TagList } from '../utils/tagFilter';
import {
  firstPageFailed,
  NO_TAG_PAGE_RETRY,
  TAG_LIST_CAP,
  TAG_PAGE_SIZE,
  TAG_RETRY_MS,
  tagLineKey,
  type TagPageRetry,
} from '../utils/streamTags';

type Page = [TwitchStream[], string | null];

export interface TagStreams {
  list: TagList;
  /** A later page failed: the rows stay and "Couldn't load more" shows. */
  moreFailed: boolean;
  /** The list's sentinel came into view. */
  loadMore: () => void;
  /** "Try again": re-asks the failed first page (no automatic retry after it), or the failed later page. */
  retry: () => void;
}

export function useTagStreams(tags: readonly string[]): TagStreams {
  const [list, setList] = useState<TagList>(() => newTagList(1, tags.length > 0));
  const [moreFailed, setMoreFailed] = useState(false);
  const [firstAsk, setFirstAsk] = useState(0);
  const tagsRef = useRef(tags);
  const listRef = useRef(list);
  const retryRef = useRef<TagPageRetry>(NO_TAG_PAGE_RETRY);
  const moreInFlight = useRef(false);
  const mounted = useRef(true);

  useLayoutEffect(() => {
    tagsRef.current = tags;
    listRef.current = list;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // The first page; `firstAsk` re-runs it after a "Try again" press.
  useEffect(() => {
    const picked = [...tagsRef.current];
    if (picked.length === 0) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = () => {
      invoke<Page>('get_streams_by_tags', { tags: picked, cursor: null, limit: TAG_PAGE_SIZE })
        .then(([streams, cursor]) => {
          if (!live) return;
          setList((l) => applyPage(l, l.gen, streams, cursor, false, TAG_LIST_CAP));
        })
        .catch((err: unknown) => {
          if (!live) return;
          Logger.warn('[TagPage] get_streams_by_tags failed:', err);
          const step = firstPageFailed(retryRef.current, tagLineKey(picked));
          retryRef.current = step.state;
          // The spinner stays through the one automatic retry.
          if (step.retry) {
            timer = setTimeout(ask, TAG_RETRY_MS);
            return;
          }
          setList((l) => failPage(l, l.gen, false));
        });
    };
    ask();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [firstAsk]);

  const askMore = useCallback((cursor: string) => {
    const gen = listRef.current.gen;
    moreInFlight.current = true;
    setMoreFailed(false);
    setList((l) => beginMore(l, gen));
    invoke<Page>('get_streams_by_tags', { tags: [...tagsRef.current], cursor, limit: TAG_PAGE_SIZE })
      .then(([streams, next]) => {
        moreInFlight.current = false;
        if (mounted.current) setList((l) => applyPage(l, gen, streams, next, true, TAG_LIST_CAP));
      })
      .catch((err: unknown) => {
        moreInFlight.current = false;
        Logger.warn('[TagPage] get_streams_by_tags (more) failed:', err);
        if (!mounted.current) return;
        setList((l) => failPage(l, gen, true));
        setMoreFailed(true);
      });
  }, []);

  const loadMore = useCallback(() => {
    const l = listRef.current;
    if (moreInFlight.current || !l.hasMore || l.loading || l.loadingMore || !l.cursor) return;
    askMore(l.cursor);
  }, [askMore]);

  const retry = useCallback(() => {
    const l = listRef.current;
    if (l.failed) {
      setList(newTagList(l.gen + 1, true));
      setFirstAsk((n) => n + 1);
      return;
    }
    if (moreFailed && l.cursor && !moreInFlight.current) askMore(l.cursor);
  }, [askMore, moreFailed]);

  return { list, moreFailed, loadMore, retry };
}
