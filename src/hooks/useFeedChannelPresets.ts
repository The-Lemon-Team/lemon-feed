import { useState, useCallback, useMemo, useEffect } from 'react';
import { slugsMatch } from '@lenta/shared';
import { notifyHaptic, tapHaptic } from '@lemon/mobile-shell';
import { FeedSourceMode } from '../adapters/feeds/types';
import {
  ChannelPreset,
  createChannelPresetItem,
  findMatchingChannelPreset,
  hydrateChannelPresetsFromNative,
  loadActivePresetId,
  loadChannelPresets,
  normalizeFeedSlugList,
  sameFeedSlugSet,
  saveActivePresetId,
  saveChannelPresets,
  updateChannelPresetItem,
} from '../utils/channelPresets';

export interface UseFeedChannelPresetsOptions {
  streamSource: FeedSourceMode;
  selectedFeedSlugs: string[];
  setSelectedFeedSlugs: (slugs: string[] | ((prev: string[]) => string[])) => void;
  setStreamSource: (source: FeedSourceMode) => void;
  onNavigateWithFeeds?: (source: FeedSourceMode, slugs: string[]) => void;
  onAfterApply?: () => void;
}

export function useFeedChannelPresets({
  streamSource,
  selectedFeedSlugs,
  setSelectedFeedSlugs,
  setStreamSource,
  onNavigateWithFeeds,
  onAfterApply,
}: UseFeedChannelPresetsOptions) {
  const [presets, setPresets] = useState<ChannelPreset[]>(() => loadChannelPresets());
  const [activePresetId, setActivePresetIdState] = useState<string | null>(() => {
    const savedId = loadActivePresetId();
    if (!savedId) return null;
    const initialPresets = loadChannelPresets();
    return initialPresets.some((p) => p.id === savedId) ? savedId : null;
  });
  const [isMultiSelectMode, setIsMultiSelectMode] = useState<boolean>(false);
  const [lastSavedPresetId, setLastSavedPresetId] = useState<string | null>(null);

  // Hydrate presets from Capacitor Preferences on Android native runtime if localStorage was empty
  useEffect(() => {
    if (presets.length > 0) return;
    let cancelled = false;
    void hydrateChannelPresetsFromNative().then((nativePresets) => {
      if (!cancelled && nativePresets && nativePresets.length > 0) {
        setPresets(nativePresets);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Briefly clear "just saved" confirmation state
  useEffect(() => {
    if (!lastSavedPresetId) return;
    const timer = window.setTimeout(() => setLastSavedPresetId(null), 2200);
    return () => window.clearTimeout(timer);
  }, [lastSavedPresetId]);

  const setActivePresetId = useCallback((nextId: string | null) => {
    setActivePresetIdState(nextId);
    saveActivePresetId(nextId);
  }, []);

  // Clear stale activePresetId if selection was cleared to All
  useEffect(() => {
    if (selectedFeedSlugs.length === 0 && activePresetId !== null) {
      setActivePresetId(null);
    }
  }, [selectedFeedSlugs.length, activePresetId, setActivePresetId]);

  // Anchored active preset (either explicitly activated or exact match of selected slugs)
  const activePreset: ChannelPreset | null = useMemo(() => {
    if (activePresetId) {
      const found = presets.find((p) => p.id === activePresetId);
      if (found) return found;
    }
    if (selectedFeedSlugs.length > 0) {
      return findMatchingChannelPreset(selectedFeedSlugs, presets) || null;
    }
    return null;
  }, [activePresetId, presets, selectedFeedSlugs]);

  // True when an active preset folder is open and the user selected a different set of channels
  const isPresetDirty = useMemo(() => {
    if (!activePreset || selectedFeedSlugs.length === 0) return false;
    return !sameFeedSlugSet(selectedFeedSlugs, activePreset.feedSlugs);
  }, [activePreset, selectedFeedSlugs]);

  const matchingPreset = useMemo(
    () => findMatchingChannelPreset(selectedFeedSlugs, presets) || null,
    [selectedFeedSlugs, presets]
  );

  const persistPresets = useCallback((next: ChannelPreset[]) => {
    setPresets(next);
    saveChannelPresets(next);
  }, []);

  const applySelectionToRouter = useCallback(
    (nextSlugs: string[], targetStream?: FeedSourceMode) => {
      const normalized = normalizeFeedSlugList(nextSlugs);
      const needsStreamSwitch =
        targetStream &&
        targetStream !== streamSource &&
        (streamSource === 'telegram' || streamSource === 'watchers' || targetStream === 'all');

      if (onNavigateWithFeeds && (needsStreamSwitch || (targetStream && targetStream !== streamSource))) {
        onNavigateWithFeeds(targetStream || streamSource, normalized);
      } else {
        if (needsStreamSwitch && targetStream) {
          setStreamSource(targetStream);
        }
        setSelectedFeedSlugs(normalized);
      }
    },
    [streamSource, onNavigateWithFeeds, setStreamSource, setSelectedFeedSlugs]
  );

  const handleToggleFeedSlug = useCallback(
    (slug: string) => {
      const clean = slug.trim();
      if (!clean || clean === 'all' || clean === 'general') {
        setActivePresetId(null);
        setSelectedFeedSlugs([]);
        return;
      }
      void tapHaptic();
      setSelectedFeedSlugs((prev) => {
        const exists = prev.some((s) => s === clean || slugsMatch(s, clean));
        if (exists) {
          return prev.filter((s) => !(s === clean || slugsMatch(s, clean)));
        }
        return normalizeFeedSlugList([...prev, clean]);
      });
    },
    [setActivePresetId, setSelectedFeedSlugs]
  );

  const handleApplyFeedSlugs = useCallback(
    (
      slugs: string[],
      options?: {
        presetId?: string | null;
        keepActivePreset?: boolean;
        targetStreamSource?: FeedSourceMode;
      }
    ) => {
      const normalized = normalizeFeedSlugList(slugs);
      void tapHaptic();

      if (normalized.length === 0) {
        setActivePresetId(null);
      } else if (options?.presetId !== undefined) {
        setActivePresetId(options.presetId);
      } else if (!options?.keepActivePreset) {
        const matched = findMatchingChannelPreset(normalized, presets);
        setActivePresetId(matched ? matched.id : null);
      }

      const nextStream =
        options?.targetStreamSource ||
        (streamSource === 'telegram' || streamSource === 'watchers' ? 'all' : undefined);
      applySelectionToRouter(normalized, nextStream);
      onAfterApply?.();
    },
    [presets, streamSource, setActivePresetId, applySelectionToRouter, onAfterApply]
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = presets.find((p) => p.id === presetId);
      if (!preset) return;

      // Clicking the already-active unmodified preset toggles back to "All"
      if (activePreset?.id === preset.id && !isPresetDirty) {
        void tapHaptic();
        setActivePresetId(null);
        setSelectedFeedSlugs([]);
        onAfterApply?.();
        return;
      }

      void tapHaptic();
      setActivePresetId(preset.id);
      const targetStream: FeedSourceMode =
        streamSource === 'telegram' || streamSource === 'watchers'
          ? ((preset.streamSource as FeedSourceMode) || 'all')
          : streamSource !== 'all' && preset.streamSource === 'all'
          ? 'all'
          : ((preset.streamSource as FeedSourceMode) || streamSource);

      applySelectionToRouter(preset.feedSlugs, targetStream);
      onAfterApply?.();
    },
    [
      presets,
      activePreset,
      isPresetDirty,
      streamSource,
      setActivePresetId,
      setSelectedFeedSlugs,
      applySelectionToRouter,
      onAfterApply,
    ]
  );

  const handleCreatePreset = useCallback(
    (input: {
      name: string;
      emoji?: string;
      feedSlugs?: string[];
      streamSource?: string;
      activate?: boolean;
    }): ChannelPreset | null => {
      const slugsToSave = input.feedSlugs ?? selectedFeedSlugs;
      const created = createChannelPresetItem({
        name: input.name,
        emoji: input.emoji,
        feedSlugs: slugsToSave,
        streamSource:
          input.streamSource ||
          (streamSource !== 'telegram' && streamSource !== 'watchers' ? streamSource : 'all'),
      });
      if (!created) return null;

      const next = [created, ...presets];
      persistPresets(next);
      setLastSavedPresetId(created.id);
      void notifyHaptic('success');

      if (input.activate !== false) {
        setActivePresetId(created.id);
        applySelectionToRouter(created.feedSlugs);
      }
      return created;
    },
    [selectedFeedSlugs, streamSource, presets, persistPresets, setActivePresetId, applySelectionToRouter]
  );

  const handleResavePreset = useCallback(
    (
      presetId: string,
      newSlugs?: string[],
      patch?: { name?: string; emoji?: string; streamSource?: string }
    ): ChannelPreset | null => {
      const existing = presets.find((p) => p.id === presetId);
      if (!existing) return null;
      const slugsToSave = normalizeFeedSlugList(newSlugs ?? selectedFeedSlugs);
      if (slugsToSave.length === 0) return null;

      const updated = updateChannelPresetItem(existing, {
        ...patch,
        feedSlugs: slugsToSave,
      });

      const next = presets.map((p) => (p.id === presetId ? updated : p));
      persistPresets(next);
      setActivePresetId(updated.id);
      setLastSavedPresetId(updated.id);
      void notifyHaptic('success');

      if (newSlugs !== undefined) {
        applySelectionToRouter(updated.feedSlugs);
      }
      return updated;
    },
    [presets, selectedFeedSlugs, persistPresets, setActivePresetId, applySelectionToRouter]
  );

  const handleDeletePreset = useCallback(
    (presetId: string) => {
      const next = presets.filter((p) => p.id !== presetId);
      persistPresets(next);
      if (activePresetId === presetId) {
        setActivePresetId(null);
      }
      void tapHaptic();
    },
    [presets, activePresetId, persistPresets, setActivePresetId]
  );

  const handleRevertActivePreset = useCallback(() => {
    if (!activePreset) return;
    void tapHaptic();
    applySelectionToRouter(activePreset.feedSlugs);
  }, [activePreset, applySelectionToRouter]);

  const handleClearSelection = useCallback(() => {
    void tapHaptic();
    setActivePresetId(null);
    setSelectedFeedSlugs([]);
    setIsMultiSelectMode(false);
  }, [setActivePresetId, setSelectedFeedSlugs]);

  const toggleMultiSelectMode = useCallback(() => {
    void tapHaptic();
    setIsMultiSelectMode((prev) => !prev);
  }, []);

  return {
    presets,
    activePresetId,
    activePreset,
    matchingPreset,
    isPresetDirty,
    lastSavedPresetId,
    isMultiSelectMode,
    setIsMultiSelectMode,
    toggleMultiSelectMode,
    handleSelectPreset,
    handleToggleFeedSlug,
    handleApplyFeedSlugs,
    handleCreatePreset,
    handleResavePreset,
    handleDeletePreset,
    handleRevertActivePreset,
    handleClearSelection,
  };
}
