import { useState, useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Feed, Note, ParsedLinkMetadata, Stream, extractFirstYouTubeUrl } from '@lenta/shared';
import { CreateNotePayload, feedApi } from '../api/client';
import { useStreams } from '../api/queries';
import { markLocallyCreatedNote } from './useFeedLiveEvents';
import {
  IncomingSharePayload,
  PendingShareQueueItem,
  ShareTargetConfig,
  buildShareFallbackTitle,
  loadPendingShareQueue,
  loadShareTargetConfig,
  normalizeIncomingShare,
  savePendingShareQueue,
  saveShareTargetConfig,
  subscribeIncomingShares,
} from '../platform/shareIntent';

export interface ResolvedShareDestination {
  streamSlug: string;
  streamTitle: string;
  feedId: string | null;
  feedSlug: string | null;
  feedTitle: string | null;
  folderPath?: string;
  privacy: 'public' | 'private';
}

export type ShareIntakeState =
  | { status: 'idle' }
  | {
      status: 'confirming';
      payload: IncomingSharePayload;
      destination: ResolvedShareDestination;
    }
  | {
      status: 'saving';
      stage: 'parsing' | 'creating' | 'cover';
      payload: IncomingSharePayload;
      destination: ResolvedShareDestination;
    }
  | {
      status: 'success';
      payload: IncomingSharePayload;
      destination: ResolvedShareDestination;
      note: Note;
      parsed?: ParsedLinkMetadata | null;
      coverAttached: boolean;
    }
  | {
      status: 'error';
      payload: IncomingSharePayload;
      destination: ResolvedShareDestination;
      message: string;
    };

export function getFeedsForStream(stream: Stream | undefined, allFeeds: Feed[]): Feed[] {
  if (!stream) return allFeeds;
  const byId = new Map(allFeeds.map((f) => [f.id, f]));
  const result: Feed[] = [];
  const seen = new Set<string>();

  const pushFeed = (feed: Feed | undefined | null) => {
    if (!feed || seen.has(feed.id)) return;
    seen.add(feed.id);
    result.push(feed);
  };

  const streamAny = stream as Stream & { tabs?: Array<{ feedId?: string | null; feed?: Feed | null }>; feeds?: Feed[] };
  if (Array.isArray(streamAny.feeds)) {
    streamAny.feeds.forEach(pushFeed);
  }
  if (Array.isArray(streamAny.tabs)) {
    streamAny.tabs.forEach((tab) => {
      if (tab.feed) pushFeed(tab.feed);
      else if (tab.feedId) pushFeed(byId.get(tab.feedId));
    });
  }
  if (Array.isArray(stream.feedIds)) {
    stream.feedIds.forEach((id) => pushFeed(byId.get(id)));
  }

  return result;
}

export function resolveShareDestination(
  config: ShareTargetConfig,
  streams: Stream[],
  allFeeds: Feed[],
  override?: { streamSlug?: string; feedId?: string | null },
): ResolvedShareDestination {
  const targetStreamSlug = override?.streamSlug ?? config.streamSlug;
  const targetFeedId = override && 'feedId' in override ? override.feedId : config.feedId;

  const matchedStream =
    streams.find((s) => s.slug === targetStreamSlug) ||
    streams.find((s) => s.slug !== 'all' && s.slug !== 'telegram' && s.slug !== 'watchers') ||
    streams[0];

  const streamFeeds = getFeedsForStream(matchedStream, allFeeds);

  let matchedFeed: Feed | undefined;
  if (targetFeedId) {
    matchedFeed = allFeeds.find((f) => f.id === targetFeedId);
  }
  if (!matchedFeed && streamFeeds.length > 0) {
    matchedFeed = streamFeeds[0];
  }
  if (!matchedFeed && allFeeds.length > 0 && matchedStream?.slug !== 'all') {
    matchedFeed = allFeeds[0];
  }

  const folderPath =
    matchedFeed?.folderPaths?.[0] ||
    matchedStream?.folderPaths?.[0] ||
    undefined;

  const privacy: 'public' | 'private' =
    matchedFeed?.privacy === 'private' || matchedStream?.privacy === 'private'
      ? 'private'
      : 'public';

  return {
    streamSlug: matchedStream?.slug || config.streamSlug || 'all',
    streamTitle: matchedStream?.title || config.streamTitle || config.streamSlug || 'Общая лента',
    feedId: matchedFeed?.id || null,
    feedSlug: matchedFeed?.slug || null,
    feedTitle: matchedFeed?.title || null,
    folderPath,
    privacy,
  };
}

function normalizeHashtagList(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim().replace(/^#+/, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(`#${clean}`);
  }
  return out;
}

export interface UseIncomingShareTargetOptions {
  allFeeds: Feed[];
  onNoteCreated?: (note: Note, destination: ResolvedShareDestination) => void;
}

export function useIncomingShareTarget({
  allFeeds,
  onNoteCreated,
}: UseIncomingShareTargetOptions) {
  const queryClient = useQueryClient();
  const { data: streams = [] } = useStreams(true);

  const [shareConfig, setShareConfig] = useState<ShareTargetConfig>(() => loadShareTargetConfig());
  const [pendingQueue, setPendingQueue] = useState<PendingShareQueueItem[]>(() =>
    loadPendingShareQueue(),
  );
  const [intake, setIntake] = useState<ShareIntakeState>({ status: 'idle' });
  const [isMovingNote, setIsMovingNote] = useState(false);

  const streamsRef = useRef(streams);
  const feedsRef = useRef(allFeeds);
  const configRef = useRef(shareConfig);
  const recentUrlMapRef = useRef<Map<string, number>>(new Map());
  const waitingForMetadataShareRef = useRef<IncomingSharePayload | null>(null);

  streamsRef.current = streams;
  feedsRef.current = allFeeds;
  configRef.current = shareConfig;

  const updateShareConfig = useCallback((patch: Partial<ShareTargetConfig>) => {
    setShareConfig((prev) => {
      const next: ShareTargetConfig = { ...prev, ...patch };
      saveShareTargetConfig(next);
      return next;
    });
  }, []);

  const pushToPendingQueue = useCallback((payload: IncomingSharePayload, errorMsg: string) => {
    setPendingQueue((prev) => {
      const existing = prev.find((i) => i.payload.url === payload.url);
      const next = existing
        ? prev.map((i) =>
            i.payload.url === payload.url
              ? { ...i, attempts: i.attempts + 1, lastError: errorMsg }
              : i,
          )
        : [{ payload, attempts: 1, lastError: errorMsg }, ...prev];
      savePendingShareQueue(next);
      return next;
    });
  }, []);

  const removeFromPendingQueue = useCallback((url: string) => {
    setPendingQueue((prev) => {
      const next = prev.filter((i) => i.payload.url !== url);
      savePendingShareQueue(next);
      return next;
    });
  }, []);

  const saveShareNow = useCallback(
    async (
      payload: IncomingSharePayload,
      options?: {
        streamSlug?: string;
        feedId?: string | null;
        customTitle?: string;
        extraHashtags?: string[];
      },
    ): Promise<Note | null> => {
      const cfg = configRef.current;
      const destination = resolveShareDestination(
        cfg,
        streamsRef.current,
        feedsRef.current,
        options ? { streamSlug: options.streamSlug, feedId: options.feedId } : undefined,
      );

      setIntake({
        status: 'saving',
        stage: 'parsing',
        payload,
        destination,
      });

      let parsed: ParsedLinkMetadata | null = null;
      try {
        parsed = await feedApi.parseLinkMetadata(payload.url);
      } catch {
        // Graceful fallback if parse-link fails or target blocks scraping
        parsed = null;
      }

      // YouTube client-side noembed fallback when backend cannot fetch YouTube metadata
      const ytMatch = extractFirstYouTubeUrl(payload.url);
      if (ytMatch && !parsed?.title?.trim()) {
        try {
          const res = await fetch(
            `https://noembed.com/embed?url=${encodeURIComponent(ytMatch.canonicalUrl)}`,
            { signal: AbortSignal.timeout(4000) },
          );
          if (res.ok) {
            const ne = (await res.json()) as Record<string, unknown>;
            if (typeof ne.title === 'string' && ne.title.trim()) {
              parsed = {
                kind: 'youtube',
                url: payload.url,
                canonicalUrl: ytMatch.canonicalUrl,
                videoId: ytMatch.videoId,
                title: ne.title.trim(),
                author:
                  parsed?.author ||
                  (typeof ne.author_name === 'string' ? ne.author_name.trim() : undefined),
                thumbnailUrl:
                  parsed?.thumbnailUrl ||
                  (typeof ne.thumbnail_url === 'string' ? ne.thumbnail_url : undefined),
                suggestedHashtags: parsed?.suggestedHashtags || ['#youtube', '#video'],
              };
            }
          }
        } catch {
          // ignore fallback failure
        }
      }

      setIntake({
        status: 'saving',
        stage: 'creating',
        payload,
        destination,
      });

      const fallbackTitle = buildShareFallbackTitle({
        subject: payload.subject,
        rawText: payload.rawText,
        url: payload.url,
      });

      const finalTitle = (options?.customTitle?.trim() || parsed?.title?.trim() || fallbackTitle).slice(
        0,
        240,
      );
      const canonicalUrl = parsed?.canonicalUrl || payload.url;
      const summary = parsed?.shortDescription?.trim() || undefined;
      const descriptionBody = parsed?.description?.trim() || summary || '';
      const description = descriptionBody
        ? `${descriptionBody}\n\nИсточник: ${canonicalUrl}`
        : `Ссылка: ${canonicalUrl}`;

      const hashtags = normalizeHashtagList([
        ...(cfg.defaultHashtags || []),
        ...(parsed?.suggestedHashtags || []),
        ...(options?.extraHashtags || []),
      ]);

      const notePayload: CreateNotePayload = {
        title: finalTitle,
        summary,
        description,
        type: 'SINGLE',
        startDate: new Date().toISOString(),
        feedId: destination.feedId,
        folderPath: destination.folderPath,
        author: parsed?.author || 'Mobile Share',
        sourceLink: canonicalUrl,
        hashtags,
        status: 'PUBLISHED',
        privacy: destination.privacy,
        metadata: {
          sharedFrom: payload.source,
          sharedAt: new Date(payload.receivedAt).toISOString(),
          targetStreamSlug: destination.streamSlug,
          ...(parsed?.kind ? { linkKind: parsed.kind } : {}),
        },
      };

      try {
        const created = await feedApi.createNote(notePayload);
        markLocallyCreatedNote(created.id);

        let coverAttached = false;
        if (cfg.attachCover && parsed?.thumbnailUrl) {
          setIntake({
            status: 'saving',
            stage: 'cover',
            payload,
            destination,
          });
          try {
            await feedApi.attachImagesFromUrls(created.id, [
              {
                url: parsed.thumbnailUrl,
                caption: finalTitle,
                isMain: true,
              },
            ]);
            coverAttached = true;
          } catch {
            // Cover attachment is best-effort
          }
        }

        removeFromPendingQueue(payload.url);
        queryClient.invalidateQueries({ queryKey: ['feed', 'stream'] });
        queryClient.invalidateQueries({ queryKey: ['notes'] });
        queryClient.invalidateQueries({ queryKey: ['feed', 'sources'] });

        setIntake({
          status: 'success',
          payload,
          destination,
          note: created,
          parsed,
          coverAttached,
        });

        onNoteCreated?.(created, destination);
        return created;
      } catch (err: unknown) {
        const msg =
          (err as any)?.response?.data?.message ||
          (err instanceof Error ? err.message : 'Не удалось сохранить ссылку');
        const message = Array.isArray(msg) ? msg.join(', ') : String(msg);
        pushToPendingQueue(payload, message);
        setIntake({
          status: 'error',
          payload,
          destination,
          message,
        });
        return null;
      }
    },
    [onNoteCreated, pushToPendingQueue, queryClient, removeFromPendingQueue],
  );

  const handleIncomingShare = useCallback(
    (payload: IncomingSharePayload) => {
      const now = Date.now();
      const lastSeen = recentUrlMapRef.current.get(payload.url) || 0;
      if (now - lastSeen < 8000) {
        return;
      }
      recentUrlMapRef.current.set(payload.url, now);

      // On cold start, wait briefly if feeds/streams haven't loaded yet so we resolve the exact feedId
      if (streamsRef.current.length === 0 && feedsRef.current.length === 0) {
        waitingForMetadataShareRef.current = payload;
        setIntake({
          status: 'saving',
          stage: 'parsing',
          payload,
          destination: resolveShareDestination(configRef.current, [], []),
        });
        return;
      }

      const destination = resolveShareDestination(
        configRef.current,
        streamsRef.current,
        feedsRef.current,
      );

      if (configRef.current.autoSave) {
        void saveShareNow(payload);
      } else {
        setIntake({
          status: 'confirming',
          payload,
          destination,
        });
      }
    },
    [saveShareNow],
  );

  // Flush cold-start share as soon as streams or feeds arrive (or after short timeout)
  useEffect(() => {
    const waiting = waitingForMetadataShareRef.current;
    if (!waiting) return;

    const flush = () => {
      const pending = waitingForMetadataShareRef.current;
      if (!pending) return;
      waitingForMetadataShareRef.current = null;
      if (configRef.current.autoSave) {
        void saveShareNow(pending);
      } else {
        setIntake({
          status: 'confirming',
          payload: pending,
          destination: resolveShareDestination(
            configRef.current,
            streamsRef.current,
            feedsRef.current,
          ),
        });
      }
    };

    if (streams.length > 0 || allFeeds.length > 0) {
      flush();
      return;
    }

    const timer = setTimeout(flush, 2000);
    return () => clearTimeout(timer);
  }, [streams.length, allFeeds.length, saveShareNow]);

  // Subscribe to Android Share Intents & query-param shares
  useEffect(() => {
    return subscribeIncomingShares(handleIncomingShare);
  }, [handleIncomingShare]);

  const triggerManualShareTest = useCallback(
    (rawText: string, subject?: string) => {
      const payload = normalizeIncomingShare({ text: rawText, subject }, 'manual');
      if (!payload) return false;
      recentUrlMapRef.current.delete(payload.url);
      handleIncomingShare(payload);
      return true;
    },
    [handleIncomingShare],
  );

  const moveSavedNoteToTarget = useCallback(
    async (noteId: string, streamSlug: string, feedId: string | null) => {
      setIsMovingNote(true);
      try {
        const destination = resolveShareDestination(
          configRef.current,
          streamsRef.current,
          feedsRef.current,
          { streamSlug, feedId },
        );
        const updated = await feedApi.updateNote(noteId, {
          feedId: destination.feedId,
          privacy: destination.privacy,
        });
        queryClient.invalidateQueries({ queryKey: ['feed', 'stream'] });
        queryClient.invalidateQueries({ queryKey: ['notes'] });
        setIntake((prev) =>
          prev.status === 'success' && prev.note.id === noteId
            ? { ...prev, note: updated, destination }
            : prev,
        );
      } finally {
        setIsMovingNote(false);
      }
    },
    [queryClient],
  );

  const retryPendingQueue = useCallback(async () => {
    const snapshot = [...pendingQueue];
    for (const item of snapshot) {
      recentUrlMapRef.current.delete(item.payload.url);
      await saveShareNow(item.payload);
    }
  }, [pendingQueue, saveShareNow]);

  const dismissIntake = useCallback(() => {
    setIntake({ status: 'idle' });
  }, []);

  return {
    streams,
    shareConfig,
    updateShareConfig,
    intake,
    dismissIntake,
    saveShareNow,
    moveSavedNoteToTarget,
    isMovingNote,
    pendingQueue,
    retryPendingQueue,
    removeFromPendingQueue,
    triggerManualShareTest,
  };
}
