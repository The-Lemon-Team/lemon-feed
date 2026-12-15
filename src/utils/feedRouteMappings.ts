import { FeedSourceMode } from '../adapters/feeds/types';

export type FeedLayoutMode = 'split' | 'stream';

export interface FeedRouteState {
  streamSource: FeedSourceMode;
  selectedFeedSlug?: string;
  selectedFeedSlugs?: string[];
  subtopicSlug?: string;
  noteId?: string;
  layoutMode: FeedLayoutMode;
  isEmbed: boolean;
  searchQuery?: string;
}

export interface BuildFeedPathOptions {
  feedSlug?: string;
  feedSlugs?: string[];
  subtopic?: string;
  noteId?: string;
  layoutMode?: FeedLayoutMode;
  isEmbed?: boolean;
  searchQuery?: string;
}

export interface MicrofrontendFeedNavigatePayload {
  url: string;
  pathname: string;
  streamSource: FeedSourceMode;
  selectedFeedSlug?: string;
  subtopicSlug?: string;
  noteId?: string;
}

// 1. Declarative Route Mappings (High-order tabs & Clean aliases)
export const SOURCE_TO_PATH: Record<string, string> = {
  all: '/all',
  it_dev: '/it-dev',
  seasons: '/seasons',
  entertainment: '/entertainment',
  holidays: '/holidays',
  telegram: '/tg',
  watchers: '/watchers',
  private_feeds: '/private',
  spark: '/all',
  dev: '/it-dev',
  classic: '/holidays',
  general: '/all',
  code_learning: '/code-learning',
};

export const PATH_TO_SOURCE: Record<string, FeedSourceMode> = {
  all: 'all',
  'it-dev': 'it_dev',
  it_dev: 'it_dev',
  it: 'it_dev',
  tech: 'it_dev',
  spark: 'all',
  dev: 'it_dev',
  devhub: 'it_dev',
  seasons: 'seasons',
  entertainment: 'entertainment',
  marvel: 'entertainment',
  cinema: 'entertainment',
  'js-interview': 'js_interview',
  js_interview: 'js_interview',
  js: 'js_interview',
  interview: 'js_interview',
  'code-learning': 'code_learning',
  code_learning: 'code_learning',
  holidays: 'holidays',
  classic: 'holidays',
  general: 'all',
  tg: 'telegram',
  telegram: 'telegram',
  watchers: 'watchers',
  watcher: 'watchers',
  private: 'private_feeds',
  'private-feeds': 'private_feeds',
  private_feeds: 'private_feeds',
};

export const FEED_SLUG_TO_ALIAS: Record<string, string> = {
  'spark-changelogsfeed': 'changelogs',
  'spark-ai': 'ai',
  'spark-habr': 'habr',
  'spark-cyber-security': 'cybersec',
  'spark-xakep': 'xakep',
  'spark-notebooklmai': 'notebooklm',
  'spark-youtube-oneday': 'youtube',
  'spark-youtube': 'youtube',
  'spark-crypto': 'crypto',
  'spark-economy': 'economy',
  'spark-science': 'science',
  'tg-vibes': 'vibes',
  'tg-rf': 'rf',
  'tg-it': 'it',
};

export const ALIAS_TO_FEED_SLUG: Record<string, string> = {
  changelogs: 'spark-changelogsfeed',
  changelog: 'spark-changelogsfeed',
  ai: 'spark-ai',
  ml: 'spark-ai',
  habr: 'spark-habr',
  cybersec: 'spark-cyber-security',
  'cyber-security': 'spark-cyber-security',
  cybersecurity: 'spark-cyber-security',
  xakep: 'spark-xakep',
  hacker: 'spark-xakep',
  notebooklm: 'spark-notebooklmai',
  notebooklmai: 'spark-notebooklmai',
  youtube: 'spark-youtube-oneday',
  oneday: 'spark-youtube-oneday',
  crypto: 'spark-crypto',
  economy: 'spark-economy',
  science: 'spark-science',
  vibes: 'tg-vibes',
  rf: 'tg-rf',
  it: 'tg-it',
};

export const COMPOUND_PREFIXES: Array<{ prefix: string; feedSlug: string; alias: string }> = [
  { prefix: 'spark-changelogsfeed-', feedSlug: 'spark-changelogsfeed', alias: 'changelogs' },
  { prefix: 'spark-notebooklmai-', feedSlug: 'spark-notebooklmai', alias: 'notebooklm' },
];

/**
 * Decomposes compound slugs (e.g. 'spark-changelogsfeed-google') into parent feed & subtopic.
 */
export function decomposeFeedSlug(slug?: string): {
  feedSlug?: string;
  subtopic?: string;
  cleanFeedAlias?: string;
} {
  if (!slug || slug === 'general' || slug === 'all') return {};

  for (const entry of COMPOUND_PREFIXES) {
    if (slug.startsWith(entry.prefix)) {
      return {
        feedSlug: entry.feedSlug,
        subtopic: slug.slice(entry.prefix.length),
        cleanFeedAlias: entry.alias,
      };
    }
  }

  const cleanFeedAlias = FEED_SLUG_TO_ALIAS[slug] || slug;
  return {
    feedSlug: slug,
    subtopic: undefined,
    cleanFeedAlias,
  };
}

/**
 * Composes feed and optional subtopic into canonical internal slug.
 */
export function composeFeedSlug(feedOrAlias: string, subtopic?: string): string {
  const normalized = ALIAS_TO_FEED_SLUG[feedOrAlias] || feedOrAlias;
  if (!subtopic) return normalized;

  if (normalized === 'spark-changelogsfeed' || feedOrAlias === 'changelogs') {
    return `spark-changelogsfeed-${subtopic}`;
  }
  if (normalized === 'spark-notebooklmai' || feedOrAlias === 'notebooklm') {
    return `spark-notebooklmai-${subtopic}`;
  }

  return `${normalized}-${subtopic}`;
}

/**
 * Maps stream source, feed, subtopic, note ID and options to canonical URL.
 * Supports 3 levels of nesting: /:source/:feed/:subtopic (e.g. /dev/changelogs/google?note=123).
 */
export function getPathForFeedSource(
  source: FeedSourceMode,
  optionsOrFeedSlug?: string | BuildFeedPathOptions,
  layoutMode?: FeedLayoutMode,
  isEmbed?: boolean
): string {
  let opts: BuildFeedPathOptions;
  if (typeof optionsOrFeedSlug === 'string' || optionsOrFeedSlug === undefined) {
    opts = {
      feedSlug: optionsOrFeedSlug,
      layoutMode,
      isEmbed,
    };
  } else {
    opts = optionsOrFeedSlug;
  }

  const basePath =
    SOURCE_TO_PATH[source] ||
    (source && source !== 'all' ? `/${encodeURIComponent(source.replace(/_/g, '-'))}` : '/all');

  const normalizedMultiSlugs = Array.isArray(opts.feedSlugs)
    ? Array.from(
        new Set(
          opts.feedSlugs
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .filter((s) => s && s !== 'all' && s !== 'general')
        )
      )
    : [];

  let feedSlug =
    normalizedMultiSlugs.length === 1
      ? normalizedMultiSlugs[0]
      : normalizedMultiSlugs.length > 1
      ? undefined
      : opts.feedSlug;
  let subtopic = normalizedMultiSlugs.length > 1 ? undefined : opts.subtopic;
  if (feedSlug) {
    const decomp = decomposeFeedSlug(feedSlug);
    if (decomp.feedSlug) {
      feedSlug = decomp.feedSlug;
    } else if (feedSlug === 'general' || feedSlug === 'all') {
      feedSlug = undefined;
    }
    if (decomp.subtopic && !subtopic) {
      subtopic = decomp.subtopic;
    }
  }
  if (feedSlug === 'general' || feedSlug === 'all') {
    feedSlug = undefined;
  }

  const pathSegments = [basePath];
  if (feedSlug && feedSlug.trim()) {
    const cleanAlias =
      source === 'watchers'
        ? feedSlug.trim()
        : FEED_SLUG_TO_ALIAS[feedSlug.trim()] || feedSlug.trim();
    pathSegments.push(encodeURIComponent(cleanAlias));
    if (subtopic && subtopic.trim()) {
      pathSegments.push(encodeURIComponent(subtopic.trim()));
    }
  }

  const fullPath = pathSegments.join('/').replace(/\/+/g, '/');

  const params = new URLSearchParams();
  if (normalizedMultiSlugs.length > 1) {
    const encodedMulti = normalizedMultiSlugs.map((slug) =>
      source === 'watchers' ? slug : FEED_SLUG_TO_ALIAS[slug] || slug
    );
    params.set('feeds', encodedMulti.join(','));
  }
  if (opts.noteId) {
    params.set('note', opts.noteId);
  }
  if (opts.searchQuery && opts.searchQuery.trim()) {
    params.set('q', opts.searchQuery.trim());
  }
  if (opts.layoutMode === 'stream') {
    params.set('layout', 'stream');
  }
  if (opts.isEmbed) {
    params.set('embed', 'true');
  }

  // Preserve active appMode and notesPrivacy across internal feed navigation
  const currentSearchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const activeAppMode =
    currentSearchParams?.get('appMode') ||
    (typeof window !== 'undefined' ? localStorage.getItem('lenta_app_mode') : null);
  if (activeAppMode) {
    params.set('appMode', activeAppMode);
  }
  const activeNotesPrivacy =
    currentSearchParams?.get('notesPrivacy') ||
    currentSearchParams?.get('privacy') ||
    (typeof window !== 'undefined' ? localStorage.getItem('lenta_notes_privacy') : null);
  if (activeNotesPrivacy && activeNotesPrivacy !== 'all') {
    params.set('notesPrivacy', activeNotesPrivacy);
  }

  const query = params.toString();
  return query ? `${fullPath}?${query}` : fullPath;
}

/**
 * Parses arbitrary feed route string (e.g. '/dev/changelogs/google?note=xyz' or 'spark') into FeedRouteState.
 */
export function parseFeedRouteString(rawRoute: string): FeedRouteState {
  let clean = rawRoute.trim();
  clean = clean.replace(/^\/?feeds\/?/i, '').replace(/^\/+/, '');
  const [pathPart, queryPart] = clean.split('?');
  const params = new URLSearchParams(queryPart || '');
  const noteId = params.get('note') || params.get('noteId') || undefined;
  const searchQuery = params.get('q') || params.get('tag') || params.get('search') || undefined;
  const layoutParam = params.get('layout') || params.get('view');
  const isEmbed = params.get('embed') === 'true';
  const modeParam = params.get('mode') || params.get('stream') || params.get('streamSource');
  const feedParam = params.get('feed') || params.get('feedSlug');
  const feedsParam = params.get('feeds') || params.get('feedSlugs');
  const parsedMultiFeeds = feedsParam
    ? Array.from(
        new Set(
          feedsParam
            .split(',')
            .map((raw) => raw.trim())
            .filter((raw) => raw && raw !== 'all' && raw !== 'general')
            .map((raw) => ALIAS_TO_FEED_SLUG[raw] || raw)
        )
      )
    : [];

  const segments = pathPart.split('/').filter(Boolean);
  const primarySegment = segments[0] || 'all';
  const feedSegment = segments[1];
  const subtopicSegment = segments[2];

  const isKnownPreset = Boolean(
    PATH_TO_SOURCE[primarySegment] ||
      PATH_TO_SOURCE[primarySegment.replace(/-/g, '_')] ||
      primarySegment === 'all' ||
      primarySegment === 'stream'
  );

  // 1. Check custom source tabs persisted in localStorage
  if (typeof window !== 'undefined' && !modeParam && segments.length >= 1) {
    try {
      const saved = localStorage.getItem('lenta_custom_stream_modes');
      if (saved) {
        const parsedModes = JSON.parse(saved);
        if (Array.isArray(parsedModes)) {
          const normPrimary = primarySegment.toLowerCase().replace(/-/g, '_');
          const matchedCustom = parsedModes.find(
            (m: any) =>
              m?.id &&
              (m.id.toLowerCase() === primarySegment.toLowerCase() ||
                m.id.toLowerCase().replace(/-/g, '_') === normPrimary)
          );
          if (matchedCustom) {
            let customFeedSlug: string | undefined = feedParam || undefined;
            let customSubtopicSlug: string | undefined;
            if (feedSegment) {
              const rawFeed = ALIAS_TO_FEED_SLUG[feedSegment] || feedSegment;
              if (subtopicSegment) {
                customFeedSlug = composeFeedSlug(rawFeed, subtopicSegment);
                customSubtopicSlug = subtopicSegment;
              } else {
                customFeedSlug = rawFeed;
                const decomp = decomposeFeedSlug(customFeedSlug);
                if (decomp.subtopic) {
                  customSubtopicSlug = decomp.subtopic;
                }
              }
            }
            return {
              streamSource: matchedCustom.id as FeedSourceMode,
              selectedFeedSlug:
                parsedMultiFeeds.length > 1
                  ? undefined
                  : parsedMultiFeeds.length === 1
                  ? parsedMultiFeeds[0]
                  : customFeedSlug,
              selectedFeedSlugs:
                parsedMultiFeeds.length > 0
                  ? parsedMultiFeeds
                  : customFeedSlug
                  ? [customFeedSlug]
                  : [],
              subtopicSlug: parsedMultiFeeds.length > 1 ? undefined : customSubtopicSlug,
              noteId,
              layoutMode: layoutParam === 'stream' ? 'stream' : 'split',
              isEmbed,
              searchQuery,
            };
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  let streamSource: FeedSourceMode = 'all';
  if (modeParam) {
    const cleanMode = modeParam.toLowerCase().trim();
    streamSource = PATH_TO_SOURCE[cleanMode] || (cleanMode.replace(/-/g, '_') as FeedSourceMode);
  } else if (primarySegment && (PATH_TO_SOURCE[primarySegment] || PATH_TO_SOURCE[primarySegment.replace(/-/g, '_')])) {
    streamSource = PATH_TO_SOURCE[primarySegment] || PATH_TO_SOURCE[primarySegment.replace(/-/g, '_')];
  } else if (segments.length > 1 && primarySegment && primarySegment !== 'all') {
    streamSource = primarySegment.replace(/-/g, '_') as FeedSourceMode;
  }

  let selectedFeedSlug: string | undefined =
    feedParam === 'general' || feedParam === 'all' ? undefined : (feedParam || undefined);
  let subtopicSlug: string | undefined;

  if (feedSegment && feedSegment !== 'all' && feedSegment !== 'general') {
    const rawFeed =
      streamSource === 'watchers'
        ? feedSegment
        : ALIAS_TO_FEED_SLUG[feedSegment] || feedSegment;
    if (subtopicSegment) {
      selectedFeedSlug = composeFeedSlug(rawFeed, subtopicSegment);
      subtopicSlug = subtopicSegment;
    } else {
      selectedFeedSlug = rawFeed === 'general' || rawFeed === 'all' ? undefined : rawFeed;
      const decomp = decomposeFeedSlug(selectedFeedSlug);
      if (decomp.subtopic) {
        subtopicSlug = decomp.subtopic;
      }
    }
  }
  if (selectedFeedSlug === 'general' || selectedFeedSlug === 'all') {
    selectedFeedSlug = undefined;
  } else if (!modeParam && segments.length === 1 && primarySegment && !isKnownPreset) {
    // Single path segment not matching a known preset:
    // If known alias in ALIAS_TO_FEED_SLUG or compound prefix, treat as feed slug on 'all'.
    const isKnownFeedAlias =
      Boolean(ALIAS_TO_FEED_SLUG[primarySegment]) ||
      COMPOUND_PREFIXES.some((cp) => primarySegment.startsWith(cp.prefix));

    if (isKnownFeedAlias) {
      const rawFeed = ALIAS_TO_FEED_SLUG[primarySegment] || primarySegment;
      selectedFeedSlug = rawFeed;
      const decomp = decomposeFeedSlug(selectedFeedSlug);
      if (decomp.subtopic) {
        subtopicSlug = decomp.subtopic;
      }
    } else {
      // Treat single segment as a custom stream source slug (e.g. /jm-daily -> jm_daily, /code-learning -> code_learning)
      streamSource = primarySegment.replace(/-/g, '_') as FeedSourceMode;
    }
  }

  const resolvedSelectedFeedSlug =
    parsedMultiFeeds.length > 1
      ? undefined
      : parsedMultiFeeds.length === 1
      ? parsedMultiFeeds[0]
      : selectedFeedSlug;
  const resolvedSelectedFeedSlugs =
    parsedMultiFeeds.length > 0
      ? parsedMultiFeeds
      : resolvedSelectedFeedSlug
      ? [resolvedSelectedFeedSlug]
      : [];

  return {
    streamSource,
    selectedFeedSlug: resolvedSelectedFeedSlug,
    selectedFeedSlugs: resolvedSelectedFeedSlugs,
    subtopicSlug: parsedMultiFeeds.length > 1 ? undefined : subtopicSlug,
    noteId,
    layoutMode: layoutParam === 'stream' ? 'stream' : 'split',
    isEmbed,
    searchQuery,
  };
}

/**
 * Parses current window location into FeedRouteState (handles 3-level routes and ?note query).
 */
export function parseCurrentFeedRoute(): FeedRouteState {
  if (typeof window === 'undefined') {
    return { streamSource: 'all', layoutMode: 'split', isEmbed: false };
  }

  const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const searchParams = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase().replace(/^#\/?/, '');

  // Handle direct /notes/:id or /note/:id deep link
  if (pathname.startsWith('/notes/') || pathname.startsWith('/note/')) {
    const directNoteId = pathname.split('/')[2];
    const embedParam = searchParams.get('embed') === 'true';
    const isEmbed = embedParam || (typeof window !== 'undefined' && window.self !== window.top);
    return {
      streamSource: 'all',
      noteId: directNoteId || searchParams.get('note') || undefined,
      layoutMode: searchParams.get('layout') === 'stream' ? 'stream' : 'split',
      isEmbed,
      searchQuery: searchParams.get('q') || undefined,
    };
  }

  const pathWithSearch = `${pathname}${window.location.search}`;
  const parsed = parseFeedRouteString(hash || pathWithSearch);

  // Check if embedded in iframe
  const embedParam = searchParams.get('embed') === 'true';
  const isEmbed = embedParam || (typeof window !== 'undefined' && window.self !== window.top);

  return {
    ...parsed,
    isEmbed,
  };
}
