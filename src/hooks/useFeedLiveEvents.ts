import { useState, useEffect, useMemo, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient, getFeedAppMode, getFeedAuthToken } from '../api/client';
import { subscribeEndpointChange } from '../platform/mobileEndpoint';

export interface LiveNoteEvent {
  id: string;
  type: 'NOTE_CREATED' | 'NOTE_UPDATED' | 'NOTE_DELETED' | 'STREAM_UPDATED';
  noteId?: string;
  title?: string;
  streamSlug?: string;
  feedId?: string | null;
  feedSlug?: string | null;
  feedTitle?: string | null;
  feedIcon?: string | null;
  feedColor?: string | null;
  privacy?: 'public' | 'private';
  status?: string;
  publishedAt?: string | null;
  timestamp: number;
  noteType?: string;
  isPromoted?: boolean;
}

export interface ChannelUpdateGroup {
  feedSlug: string;
  streamSlug?: string;
  feedTitle: string;
  feedIcon: string;
  feedColor: string;
  count: number;
  notes: Array<{ noteId: string; title: string }>;
}

const recentLocalNoteIds = new Set<string>();

export function markLocallyCreatedNote(noteId: string): void {
  if (!noteId) return;
  recentLocalNoteIds.add(noteId);
  setTimeout(() => {
    recentLocalNoteIds.delete(noteId);
  }, 15000);
}

export function useFeedLiveEvents() {
  const queryClient = useQueryClient();
  const [events, setEvents] = useState<LiveNoteEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [endpointVersion, setEndpointVersion] = useState(0);

  useEffect(() => {
    return subscribeEndpointChange(() => {
      setEndpointVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if EventSource is supported
    if (typeof EventSource === 'undefined') {
      return;
    }

    const appMode = getFeedAppMode();
    const token = getFeedAuthToken();
    const query = new URLSearchParams();
    if (appMode !== 'public' && token) {
      query.set('token', token);
    }

    const base = apiClient.defaults.baseURL ? apiClient.defaults.baseURL.replace(/\/$/, '') : '';
    const sseUrl = `${base}/events/stream${query.toString() ? `?${query.toString()}` : ''}`;
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(sseUrl);

      eventSource.onopen = () => {
        setIsConnected(true);
      };

      eventSource.addEventListener('note', (e: MessageEvent) => {
        try {
          const parsed: LiveNoteEvent = JSON.parse(e.data);
          if (parsed?.type === 'STREAM_UPDATED') {
            queryClient.invalidateQueries({ queryKey: ['streams'] });
            queryClient.invalidateQueries({ queryKey: ['feed', 'stream'] });
            return;
          }
          if (parsed && parsed.noteId) {
            if (recentLocalNoteIds.has(parsed.noteId)) {
              return;
            }
            setEvents((prev) => {
              if (prev.some((item) => item.id === parsed.id || item.noteId === parsed.noteId)) {
                return prev;
              }
              return [parsed, ...prev];
            });
          }
        } catch {
          // ignore malformed data
        }
      });

      eventSource.onerror = () => {
        setIsConnected(false);
      };
    } catch {
      setIsConnected(false);
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [endpointVersion]);

  // Group events by channel / feed
  const groupedChannels: ChannelUpdateGroup[] = useMemo(() => {
    const groups = new Map<string, ChannelUpdateGroup>();

    for (const evt of events) {
      if (!evt.noteId) continue;
      const rawFeed = evt.feedSlug?.trim();
      const isGeneral = !rawFeed || rawFeed === 'general' || rawFeed === 'all';
      const slug = isGeneral ? 'general' : rawFeed;
      const streamSlug = evt.streamSlug || ((evt as any).streamSlugs ? (evt as any).streamSlugs[0] : undefined);
      const title = evt.feedTitle || (isGeneral ? 'Общая лента' : slug);
      const icon = evt.feedIcon || (isGeneral ? '📁' : '📰');
      const color = evt.feedColor || '#6366f1';

      const groupKey = isGeneral ? `general_${streamSlug || 'all'}` : slug;
      const existing = groups.get(groupKey);
      if (existing) {
        existing.count += 1;
        existing.notes.push({ noteId: evt.noteId, title: evt.title || '' });
      } else {
        groups.set(groupKey, {
          feedSlug: slug,
          streamSlug,
          feedTitle: title,
          feedIcon: icon,
          feedColor: color,
          count: 1,
          notes: [{ noteId: evt.noteId, title: evt.title || '' }],
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) => b.count - a.count);
  }, [events]);

  const applyUpdates = useCallback(() => {
    setEvents([]);
    queryClient.invalidateQueries({ queryKey: ['feed', 'stream'] });
    queryClient.invalidateQueries({ queryKey: ['feed', 'sources'] });
    queryClient.invalidateQueries({ queryKey: ['feed', 'periods'] });
  }, [queryClient]);

  const dismissUpdates = useCallback(() => {
    setEvents([]);
  }, []);

  return {
    events,
    newEventsCount: events.length,
    groupedChannels,
    applyUpdates,
    dismissUpdates,
    isConnected,
  };
}
