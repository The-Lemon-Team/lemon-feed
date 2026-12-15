import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useState } from 'react';
import { useFeedChannelPresets } from '../useFeedChannelPresets';
import { FeedSourceMode } from '../../adapters/feeds/types';

function useTestHarness(initialSlugs: string[] = [], initialStream: FeedSourceMode = 'all') {
  const [streamSource, setStreamSource] = useState<FeedSourceMode>(initialStream);
  const [selectedFeedSlugs, setSelectedFeedSlugs] = useState<string[]>(initialSlugs);
  const presetsApi = useFeedChannelPresets({
    streamSource,
    selectedFeedSlugs,
    setSelectedFeedSlugs,
    setStreamSource,
    onNavigateWithFeeds: (src, slugs) => {
      setStreamSource(src);
      setSelectedFeedSlugs(slugs);
    },
  });
  return { streamSource, selectedFeedSlugs, ...presetsApi };
}

describe('useFeedChannelPresets', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('creates a preset folder, switches between presets, and toggles off on second click', () => {
    const { result } = renderHook(() => useTestHarness(['spark-ai', 'spark-habr']));

    let p1Id = '';
    let p2Id = '';

    act(() => {
      const p1 = result.current.handleCreatePreset({
        name: 'AI + Хабр',
        emoji: '🤖',
        feedSlugs: ['spark-ai', 'spark-habr'],
      });
      p1Id = p1!.id;
    });

    act(() => {
      const p2 = result.current.handleCreatePreset({
        name: 'Кино',
        emoji: '🍿',
        feedSlugs: ['marvel', 'cinema'],
      });
      p2Id = p2!.id;
    });

    expect(result.current.presets).toHaveLength(2);
    expect(result.current.activePreset?.id).toBe(p2Id);
    expect(result.current.selectedFeedSlugs).toEqual(['marvel', 'cinema']);

    // Switch to first preset
    act(() => {
      result.current.handleSelectPreset(p1Id);
    });
    expect(result.current.activePreset?.id).toBe(p1Id);
    expect(result.current.selectedFeedSlugs).toEqual(['spark-ai', 'spark-habr']);
    expect(result.current.isPresetDirty).toBe(false);

    // Click active unmodified preset again -> toggles back to All
    act(() => {
      result.current.handleSelectPreset(p1Id);
    });
    expect(result.current.selectedFeedSlugs).toEqual([]);
    expect(result.current.activePreset).toBeNull();
  });

  it('detects dirty preset when channels change and re-saves (overwrites) the preset', () => {
    const { result } = renderHook(() => useTestHarness(['spark-ai', 'spark-habr']));

    let presetId = '';
    act(() => {
      const created = result.current.handleCreatePreset({
        name: 'Утренний дайджест',
        emoji: '📁',
        feedSlugs: ['spark-ai', 'spark-habr'],
      });
      presetId = created!.id;
    });

    expect(result.current.isPresetDirty).toBe(false);

    // User toggles another channel -> preset becomes dirty
    act(() => {
      result.current.handleToggleFeedSlug('spark-changelogsfeed');
    });

    expect(result.current.selectedFeedSlugs).toEqual([
      'spark-ai',
      'spark-habr',
      'spark-changelogsfeed',
    ]);
    expect(result.current.activePreset?.id).toBe(presetId);
    expect(result.current.isPresetDirty).toBe(true);

    // User re-saves the preset with the new channels
    act(() => {
      result.current.handleResavePreset(presetId);
    });

    expect(result.current.isPresetDirty).toBe(false);
    expect(result.current.activePreset?.feedSlugs).toEqual([
      'spark-ai',
      'spark-habr',
      'spark-changelogsfeed',
    ]);
  });

  it('reverts modified selection back to preset saved channels and supports deletion', () => {
    const { result } = renderHook(() => useTestHarness(['spark-ai']));

    let presetId = '';
    act(() => {
      const created = result.current.handleCreatePreset({
        name: 'Dev Only',
        feedSlugs: ['spark-ai', 'spark-habr'],
      });
      presetId = created!.id;
    });

    act(() => {
      result.current.handleToggleFeedSlug('spark-habr');
    });
    expect(result.current.selectedFeedSlugs).toEqual(['spark-ai']);
    expect(result.current.isPresetDirty).toBe(true);

    act(() => {
      result.current.handleRevertActivePreset();
    });
    expect(result.current.selectedFeedSlugs).toEqual(['spark-ai', 'spark-habr']);
    expect(result.current.isPresetDirty).toBe(false);

    act(() => {
      result.current.handleDeletePreset(presetId);
    });
    expect(result.current.presets).toHaveLength(0);
    expect(result.current.activePreset).toBeNull();
  });
});
