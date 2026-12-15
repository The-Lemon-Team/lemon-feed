import { describe, it, expect, beforeEach } from 'vitest';
import {
  extractSharedUrl,
  buildShareFallbackTitle,
  normalizeIncomingShare,
  loadShareTargetConfig,
  saveShareTargetConfig,
  DEFAULT_SHARE_TARGET_CONFIG,
} from '../shareIntent';
import { resolveShareDestination } from '../../hooks/useIncomingShareTarget';
import type { Feed, Stream } from '@lenta/shared';

describe('shareIntent helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('extracts clean URL from plain URL, Chrome share text, Telegram share text, and punctuation', () => {
    expect(extractSharedUrl('https://habr.com/ru/news/123456/')).toBe('https://habr.com/ru/news/123456/');
    expect(
      extractSharedUrl('Интересная статья про Tauri v2: https://v2.tauri.app/start/!'),
    ).toBe('https://v2.tauri.app/start/');
    expect(
      extractSharedUrl('Look at (https://en.wikipedia.org/wiki/Rust_(programming_language)).'),
    ).toBe('https://en.wikipedia.org/wiki/Rust_(programming_language)');
    expect(extractSharedUrl('Просто текст без ссылки')).toBeNull();
    expect(extractSharedUrl('javascript:alert(1)')).toBeNull();
  });

  it('builds readable fallback titles from subject, surrounding text, or URL path', () => {
    expect(
      buildShareFallbackTitle({
        subject: 'Новый релиз Gemini',
        rawText: 'https://blog.google/ai/gemini-release/',
        url: 'https://blog.google/ai/gemini-release/',
      }),
    ).toBe('Новый релиз Gemini');

    expect(
      buildShareFallbackTitle({
        subject: '',
        rawText: 'Крутой разбор архитектуры — https://habr.com/ru/articles/999/',
        url: 'https://habr.com/ru/articles/999/',
      }),
    ).toBe('Крутой разбор архитектуры');

    expect(
      buildShareFallbackTitle({
        subject: undefined,
        rawText: 'https://www.example.com/news/tauri-android-share-target.html',
        url: 'https://www.example.com/news/tauri-android-share-target.html',
      }),
    ).toBe('example.com: tauri android share target');
  });

  it('normalizes incoming Android share payloads and persists share target config', () => {
    const payload = normalizeIncomingShare(
      { text: 'Смотри видео https://youtu.be/dQw4w9WgXcQ', subject: 'Видео дня', receivedAt: 1700000000000 },
      'android',
    );
    expect(payload).not.toBeNull();
    expect(payload?.url).toBe('https://youtu.be/dQw4w9WgXcQ');
    expect(payload?.subject).toBe('Видео дня');
    expect(payload?.source).toBe('android');

    expect(loadShareTargetConfig()).toEqual(DEFAULT_SHARE_TARGET_CONFIG);
    saveShareTargetConfig({
      ...DEFAULT_SHARE_TARGET_CONFIG,
      streamSlug: 'lemon_space',
      feedId: 'feed-1',
      autoSave: false,
    });
    const loaded = loadShareTargetConfig();
    expect(loaded.streamSlug).toBe('lemon_space');
    expect(loaded.feedId).toBe('feed-1');
    expect(loaded.autoSave).toBe(false);
  });

  it('resolves destination feed from configured stream when feedId is not pinned', () => {
    const feeds: Feed[] = [
      {
        id: 'feed-ai',
        title: 'AI News',
        description: null,
        slug: 'spark-ai',
        privacy: 'public',
        folderPaths: ['spark/ai'],
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 'feed-priv',
        title: 'Личный сейф',
        description: null,
        slug: 'private-vault',
        privacy: 'private',
        folderPaths: ['vault/'],
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const streams: Stream[] = [
      {
        id: 'st-1',
        slug: 'it_dev',
        title: 'IT & Dev',
        description: null,
        privacy: 'public',
        order: 1,
        isBuiltin: false,
        feedIds: ['feed-ai'],
        tags: [],
        folderPaths: ['spark/'],
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 'st-2',
        slug: 'private_feeds',
        title: 'Приватные',
        description: null,
        privacy: 'private',
        order: 2,
        isBuiltin: true,
        feedIds: ['feed-priv'],
        tags: [],
        folderPaths: [],
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const dest1 = resolveShareDestination(
      { ...DEFAULT_SHARE_TARGET_CONFIG, streamSlug: 'it_dev', feedId: null },
      streams,
      feeds,
    );
    expect(dest1.streamSlug).toBe('it_dev');
    expect(dest1.feedId).toBe('feed-ai');
    expect(dest1.privacy).toBe('public');

    const dest2 = resolveShareDestination(
      { ...DEFAULT_SHARE_TARGET_CONFIG, streamSlug: 'private_feeds', feedId: null },
      streams,
      feeds,
    );
    expect(dest2.feedId).toBe('feed-priv');
    expect(dest2.privacy).toBe('private');
  });
});
