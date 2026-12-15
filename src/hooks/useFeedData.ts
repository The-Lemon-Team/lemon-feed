import { useMemo, useCallback } from 'react';
import { Note } from '@lenta/shared';
import { useInfiniteFeedNotes, useFeedSources, useFeedPeriods } from '../api/queries';
import { FeedAppRuntimeMode, normalizeNotesForPublicFeeds } from '../utils/appMode';
import { PeriodItem } from '../utils/periods';

const EMPTY_FEEDS: any[] = [];
const EMPTY_PERIODS: PeriodItem[] = [];
const VIRTUAL_TAG_SLUG_PREFIX = 'tag-';

export interface UseFeedDataOptions {
  appMode: FeedAppRuntimeMode;
  notesPrivacy?: 'all' | 'public' | 'private';
  streamSource?: string;
  selectedFeedSlug?: string;
  selectedFeedSlugs?: string[];
  search?: string;
  startDateFrom?: string;
  startDateTo?: string;
}

export function useFeedData(options: FeedAppRuntimeMode | UseFeedDataOptions) {
  const appMode = typeof options === 'string' ? options : options.appMode;
  const notesPrivacy = typeof options === 'object' ? options.notesPrivacy : undefined;
  const streamSource = typeof options === 'object' ? options.streamSource : undefined;
  const selectedFeedSlug = typeof options === 'object' ? options.selectedFeedSlug : undefined;
  const selectedFeedSlugs = typeof options === 'object' ? options.selectedFeedSlugs : undefined;
  const search = typeof options === 'object' ? options.search : undefined;
  const startDateFrom = typeof options === 'object' ? options.startDateFrom : undefined;
  const startDateTo = typeof options === 'object' ? options.startDateTo : undefined;

  const effectiveSlugs = useMemo(() => {
    if (Array.isArray(selectedFeedSlugs) && selectedFeedSlugs.length > 0) {
      return selectedFeedSlugs;
    }
    return selectedFeedSlug ? [selectedFeedSlug] : [];
  }, [selectedFeedSlugs, selectedFeedSlug]);

  const realServerSlugs = useMemo(
    () => effectiveSlugs.filter((s) => s && !s.startsWith(VIRTUAL_TAG_SLUG_PREFIX)),
    [effectiveSlugs]
  );

  const serverFeedSlug =
    realServerSlugs.length === 1 && effectiveSlugs.length === 1 ? realServerSlugs[0] : undefined;
  const serverFeedSlugsParam =
    realServerSlugs.length > 1 && realServerSlugs.length === effectiveSlugs.length
      ? realServerSlugs.join(',')
      : undefined;

  const notesQueryParams = useMemo(
    () => ({
      ...(appMode === 'public'
        ? { appMode: 'public' as const, privacy: 'public' as const, status: 'PUBLISHED' as const }
        : appMode === 'staging'
        ? { appMode: 'staging' as const, privacy: 'public' as const }
        : {
            appMode: 'dev' as const,
            privacy: notesPrivacy && notesPrivacy !== 'all' ? notesPrivacy : ('all' as const),
          }),
      streamSource,
      // Virtual hashtag chips ('tag-react') are not real feeds: filtering the server query by them
      // returns zero notes, which empties the tab list and kicks the user out of the chip.
      // They are narrowed client-side by the stream adapter instead.
      feedSlug: serverFeedSlug,
      feedSlugs: serverFeedSlugsParam,
      selectedFeedSlug: serverFeedSlug,
      search: search && search.trim() ? search.trim() : undefined,
      startDateFrom,
      startDateTo,
    }),
    [
      appMode,
      notesPrivacy,
      streamSource,
      serverFeedSlug,
      serverFeedSlugsParam,
      search,
      startDateFrom,
      startDateTo,
    ]
  );

  const {
    data: infiniteData,
    isLoading: isStreamLoading,
    refetch: refetchStream,
    isRefetching: isStreamRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteFeedNotes(notesQueryParams);

  const { data: allFeeds = EMPTY_FEEDS, refetch: refetchFeeds } = useFeedSources();
  const { data: allPeriods = EMPTY_PERIODS, refetch: refetchPeriods } = useFeedPeriods(appMode);

  // Flatten and deduplicate loaded pages by Note ID
  const rawNotes = useMemo(() => {
    if (!infiniteData?.pages) return [];
    const map = new Map<string, Note>();
    for (const page of infiniteData.pages) {
      if (Array.isArray(page.items)) {
        for (const item of page.items) {
          if (item?.id) map.set(item.id, item);
        }
      }
    }
    return Array.from(map.values());
  }, [infiniteData]);

  const totalNotesCount = infiniteData?.pages?.[0]?.total ?? rawNotes.length;

  const refetch = useCallback(async () => {
    await Promise.all([refetchStream(), refetchFeeds(), refetchPeriods()]);
  }, [refetchStream, refetchFeeds, refetchPeriods]);

  const allMappedNotes = useMemo(
    () => normalizeNotesForPublicFeeds(rawNotes),
    [rawNotes]
  );

  const notes = useMemo(() => {
    if (appMode === 'public') {
      return allMappedNotes.filter((n) => n.privacy === 'public' && n.status === 'PUBLISHED');
    }
    if (appMode === 'staging') {
      return allMappedNotes.filter((n) => n.privacy === 'public' && n.status !== 'PUBLISHED');
    }
    if (notesPrivacy === 'private') {
      return allMappedNotes.filter((n) => n.privacy === 'private');
    }
    if (notesPrivacy === 'public') {
      return allMappedNotes.filter((n) => n.privacy === 'public');
    }
    return allMappedNotes;
  }, [allMappedNotes, appMode, notesPrivacy]);

  return {
    rawNotes,
    allMappedNotes,
    notes,
    allFeeds,
    isLoading: isStreamLoading,
    refetch,
    isRefetching: isStreamRefetching,
    allPeriods,
    fetchNextPage,
    hasNextPage: Boolean(hasNextPage),
    isFetchingNextPage,
    totalNotesCount,
  };
}
