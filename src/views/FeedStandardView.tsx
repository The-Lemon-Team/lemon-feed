import React, { useState, useCallback, useMemo, useEffect } from 'react';
import dayjs from 'dayjs';
import { useQueryClient } from '@tanstack/react-query';
import { dismissKeyboard, registerBackHandler, syncStatusBar } from '@lemon/mobile-shell';
import { FeedAccountInfo, applyMobileNetworkConfig, feedApi, setFeedAuthToken } from '../api/client';
import { AccountAccessModal } from '../components/AccountAccessModal';
import { MobileSettingsSheet } from '../components/mobile/MobileSettingsSheet';
import { ShareIntakeOverlay } from '../components/mobile/ShareIntakeOverlay';
import { useIncomingShareTarget } from '../hooks/useIncomingShareTarget';
import {
  FEED_NETWORK_PRESETS,
  FeedNetworkMode,
  autoSelectReachableMode,
  isMobileShellRuntime,
  loadFeedCustomUrls,
  loadFeedNetworkMode,
  subscribeEndpointChange,
} from '../platform/mobileEndpoint';
import { useFeedRouter } from '../utils/feedRouter';
import { useFeedAuthSync } from '../hooks/useFeedAuthSync';
import { useFeedAppModeSync } from '../hooks/useFeedAppModeSync';
import { useFeedData } from '../hooks/useFeedData';
import { useFeedPeriods } from '../api/queries';
import { useFeedSourceTabs } from '../hooks/useFeedSourceTabs';
import { useFeedFilters } from '../hooks/useFeedFilters';
import { useFeedItemsPipeline } from '../hooks/useFeedItemsPipeline';
import { useFeedModalsState } from '../hooks/useFeedModalsState';
import { FeedToolbar } from '../components/FeedToolbar';
import { FeedBannersCluster } from '../components/FeedBannersCluster';
import { FeedStreamView } from '../components/FeedStreamView';
import { FeedDesktopRail } from '../components/FeedDesktopRail';
import { FeedModals } from '../components/FeedModals';
import { FeedOverlaysCluster } from '../components/FeedOverlaysCluster';
import { FeedChannelPresetsSheet } from '../components/presets/FeedChannelPresetsSheet';
import { useFeedChannelPresets } from '../hooks/useFeedChannelPresets';
import { useFeedLiveEvents } from '../hooks/useFeedLiveEvents';
import { navigateToHostCalendar, navigateToHostTimeline } from '../utils/hostNavigation';
import { FeedSourceMode } from '../adapters/feeds/types';
import { CoreCubesBackground } from '../core';
import { slugsMatch } from '@lenta/shared';

export interface FeedStandardViewProps {
  isDarkMode: boolean;
  toggleTheme: () => void;
  onOpenFeedBus: () => void;
  onOpenWatchers?: () => void;
}

export const FeedStandardView: React.FC<FeedStandardViewProps> = ({
  isDarkMode,
  toggleTheme,
  onOpenFeedBus,
  onOpenWatchers,
}) => {
  const {
    streamSource,
    selectedFeedSlug,
    selectedFeedSlugs,
    layoutMode,
    isEmbed,
    noteId,
    setStreamSource,
    setSelectedFeedSlug,
    setSelectedFeedSlugs,
    toggleLayoutMode,
    openNote,
    closeNote,
    navigateTo,
    navigateWithFeeds,
  } = useFeedRouter();

  // Synchronize authentication token and session from parent host via postMessage
  useFeedAuthSync(isEmbed);

  // App Runtime Mode ('dev' | 'staging' | 'public') & Edit Mode
  const {
    appMode,
    isPublicMode,
    isEditMode,
    handleSetAppMode,
    handleToggleEditMode,
  } = useFeedAppModeSync(isEmbed);

  // Dedicated Lightweight Periods / Channels Rail Data (Fast Boot)
  const { data: allPeriods = [] } = useFeedPeriods(appMode);

  // Filters (Search, Month, Period, Horizon, Unassigned)
  const {
    searchQuery,
    setSearchQuery,
    deferredSearchQuery,
    selectedMonth,
    isMonthFilterActive,
    filterUnassignedOnly,
    setFilterUnassignedOnly,
    feedHorizon,
    handleSetHorizon,
    selectedPeriodId,
    periodFilterMode,
    setPeriodFilterMode,
    handleSelectPeriod,
    handleSelectTag,
    handleSelectFeed,
    handlePrevMonth,
    handleNextMonth,
    handleSelectMonth,
    handleResetMonthFilter,
    handleToday,
    notesPrivacy,
    handleSetNotesPrivacy,
  } = useFeedFilters({
    allPeriods,
    setSelectedFeedSlug,
    onAfterSelectFeed: () => setActiveMobileNav('stream'),
  });

  const startDateFrom = useMemo(
    () => (isMonthFilterActive ? selectedMonth.startOf('month').toISOString() : undefined),
    [isMonthFilterActive, selectedMonth]
  );
  const startDateTo = useMemo(
    () => (isMonthFilterActive ? selectedMonth.endOf('month').toISOString() : undefined),
    [isMonthFilterActive, selectedMonth]
  );

  // Base Data Fetching & Normalization (Server-Filtered Stream)
  const {
    rawNotes,
    allMappedNotes,
    notes,
    allFeeds,
    isLoading,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    totalNotesCount,
  } = useFeedData({
    appMode,
    notesPrivacy,
    streamSource,
    selectedFeedSlug,
    selectedFeedSlugs,
    search: deferredSearchQuery,
    startDateFrom,
    startDateTo,
  });

  const handleNoteDeleted = useCallback(() => {
    refetch();
  }, [refetch]);

  // Live SSE stream & channel-grouped real-time updates
  const {
    newEventsCount,
    groupedChannels,
    applyUpdates: handleApplyLiveUpdates,
    dismissUpdates: handleDismissLiveUpdates,
  } = useFeedLiveEvents();

  // Source Modes & Tabs Management
  const {
    visibleSourceModes,
    activeAdapter,
    activeTabs,
    activeTabObj,
    editingSourceTab,
    isSourceTabModalOpen,
    handleOpenEditSourceTab,
    handleOpenAddSourceTab,
    handleCloseSourceTabModal,
    handleSaveSourceTab,
    handleDeleteSourceTab,
    handleReorderSourceModes,
    editingFeedTab,
    editingDbFeed,
    isFeedEntityModalOpen,
    handleOpenEditFeed,
    handleOpenAddFeed,
    handleCloseFeedEntityModal,
    handleReorderCategoryTabs,
  } = useFeedSourceTabs({
    streamSource,
    setStreamSource,
    selectedFeedSlug,
    selectedFeedSlugs,
    setSelectedFeedSlug,
    isPublicMode,
    appMode,
    notesPrivacy,
    allFeeds,
    notes,
    isLoading,
    isEditMode,
  });

  const handleContourPrivacyChange = useCallback(
    (newPrivacy: 'all' | 'public' | 'private') => {
      handleSetNotesPrivacy(newPrivacy);
      if (newPrivacy === 'private') {
        setStreamSource('private_feeds');
      } else if (newPrivacy === 'public' || newPrivacy === 'all') {
        setStreamSource('all');
      }
    },
    [handleSetNotesPrivacy, setStreamSource]
  );

  // Mobile navigation active tab & collapsible search/filter bar
  const [activeMobileNav, setActiveMobileNav] = useState<'stream' | 'categories' | 'search'>('stream');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [presetsSheetMode, setPresetsSheetMode] = useState<'browse' | 'save' | null>(null);

  // Channel Presets (Saved Feed Filter Folders + Multi-Select + Re-Save)
  const {
    presets: channelPresets,
    activePreset: activeChannelPreset,
    isPresetDirty: isChannelPresetDirty,
    lastSavedPresetId,
    isMultiSelectMode,
    toggleMultiSelectMode,
    handleSelectPreset,
    handleToggleFeedSlug,
    handleApplyFeedSlugs,
    handleCreatePreset,
    handleResavePreset,
    handleDeletePreset,
    handleRevertActivePreset,
    handleClearSelection,
  } = useFeedChannelPresets({
    streamSource,
    selectedFeedSlugs,
    setSelectedFeedSlugs,
    setStreamSource,
    onNavigateWithFeeds: navigateWithFeeds,
    onAfterApply: () => setActiveMobileNav('stream'),
  });

  const handleSelectFeedWithPresets = useCallback(
    (slug?: string) => {
      if (!slug || slug === 'all' || slug === 'general') {
        handleClearSelection();
        setActiveMobileNav('stream');
        if (searchQuery) setSearchQuery('');
        return;
      }
      handleSelectFeed(slug);
    },
    [handleClearSelection, handleSelectFeed, searchQuery, setSearchQuery]
  );

  const handleResaveActiveChannelPreset = useCallback(() => {
    if (!activeChannelPreset) return;
    handleResavePreset(activeChannelPreset.id, selectedFeedSlugs);
  }, [activeChannelPreset, handleResavePreset, selectedFeedSlugs]);

  // Mobile Shell (Tauri Android) network mode & incoming Share Intent intake
  const isMobileShell = useMemo(() => isMobileShellRuntime(), []);
  const [mobileNetworkMode, setMobileNetworkMode] = useState<FeedNetworkMode>(() =>
    loadFeedNetworkMode(),
  );
  const [mobileSettingsTab, setMobileSettingsTab] = useState<'network' | 'share' | null>(null);

  const {
    streams: shareStreams,
    shareConfig,
    updateShareConfig,
    intake: shareIntake,
    dismissIntake: dismissShareIntake,
    saveShareNow,
    moveSavedNoteToTarget,
    isMovingNote,
    pendingQueue: sharePendingQueue,
    retryPendingQueue,
    removeFromPendingQueue,
    triggerManualShareTest,
  } = useIncomingShareTarget({
    allFeeds,
    onNoteCreated: () => {
      refetch();
    },
  });

  // Multi-account & agent private contour state
  const queryClient = useQueryClient();
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<FeedAccountInfo | undefined>(undefined);

  const refreshAccountInfo = useCallback(async () => {
    try {
      const me = await feedApi.getWhoAmI();
      setCurrentAccount(me);
    } catch {
      setCurrentAccount(undefined);
    }
  }, []);

  useEffect(() => {
    void refreshAccountInfo();
  }, [refreshAccountInfo]);

  // Keep mobile network badge in sync & auto-select reachable LAN/Tailscale on mobile shell start
  useEffect(() => {
    const unsub = subscribeEndpointChange((_url, mode) => {
      setMobileNetworkMode(mode);
    });
    if (isMobileShell) {
      const initialMode = loadFeedNetworkMode();
      const customUrls = loadFeedCustomUrls();
      void autoSelectReachableMode(initialMode, customUrls).then((res) => {
        if (res.mode !== initialMode && res.probe.ok) {
          applyMobileNetworkConfig(res.mode, customUrls);
          void refreshAccountInfo();
          void queryClient.invalidateQueries();
          refetch();
        }
      });
    }
    return unsub;
  }, [isMobileShell, queryClient, refetch, refreshAccountInfo]);

  // Sync Capacitor StatusBar color with theme
  useEffect(() => {
    void syncStatusBar({
      theme: isDarkMode ? 'dark' : 'light',
      backgroundColor: isDarkMode ? '#0e1621' : '#f4f6f9',
    });
  }, [isDarkMode]);

  // Native Android hardware back button handling via @lemon/mobile-shell
  useEffect(() => {
    if (!isMobileShell) return;
    return registerBackHandler(() => {
      if (shareIntake) {
        dismissShareIntake();
        return true;
      }
      if (mobileSettingsTab) {
        setMobileSettingsTab(null);
        return true;
      }
      if (presetsSheetMode !== null) {
        setPresetsSheetMode(null);
        return true;
      }
      if (isAccountModalOpen) {
        setIsAccountModalOpen(false);
        return true;
      }
      if (noteId) {
        closeNote();
        return true;
      }
      if (isMobileFiltersOpen) {
        setIsMobileFiltersOpen(false);
        void dismissKeyboard();
        return true;
      }
      if (activeMobileNav !== 'stream') {
        setActiveMobileNav('stream');
        return true;
      }
      return false;
    }, 50);
  }, [
    isMobileShell,
    shareIntake,
    dismissShareIntake,
    mobileSettingsTab,
    presetsSheetMode,
    isAccountModalOpen,
    noteId,
    closeNote,
    isMobileFiltersOpen,
    activeMobileNav,
  ]);

  const handleApplyAccountToken = useCallback(
    async (token: string) => {
      setFeedAuthToken(token);
      if (!token.trim()) {
        handleSetNotesPrivacy('all');
      }
      await refreshAccountInfo();
      await queryClient.invalidateQueries();
      refetch();
    },
    [handleSetNotesPrivacy, queryClient, refetch, refreshAccountInfo]
  );

  // Feed Items Pipeline (Adaptation, Filtering, Pagination, Tag & Feed Aggregation)
  const {
    allAvailableFeeds,
    allAvailableHashtags,
    selectedPeriod,
    activeChannelPeriods,
    promotedPeriods,
    feedItems,
    visibleFeedItems,
    totalCount: pipelineTotalCount,
    upcomingCount,
    availableTags,
    visibleCount,
    loadMoreRef,
  } = useFeedItemsPipeline({
    notes,
    rawNotes,
    allFeeds,
    allPeriods,
    refetch,
    streamSource,
    selectedFeedSlug,
    selectedFeedSlugs,
    deferredSearchQuery,
    isMonthFilterActive,
    selectedMonth,
    filterUnassignedOnly,
    selectedPeriodId,
    periodFilterMode,
    feedHorizon,
    activeAdapter,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    totalNotesCount,
  });

  const totalCount = useMemo(() => {
    const tabsSum = activeTabs.reduce((sum, t) => sum + (t.count || 0), 0);
    if (selectedFeedSlugs.length === 0) {
      return Math.max(tabsSum, totalNotesCount, pipelineTotalCount);
    }
    return Math.max(tabsSum, pipelineTotalCount);
  }, [selectedFeedSlugs.length, activeTabs, totalNotesCount, pipelineTotalCount]);

  // Modals & Moderation State
  const {
    selectedDetailItem,
    editingItem,
    isCreateNoteOpen,
    initialCreateSourceLink,
    aiCoverItem,
    aiCoverTemplateId,
    isLemonSeasonsModalOpen,
    isAnyModalOpen,
    isMutating,
    handleOpenDetail,
    handleOpenNoteById,
    handleCloseDetail,
    handleOpenEdit,
    handleCloseEdit,
    handleOpenCreateNote,
    handleCloseCreateNote,
    handleOpenAiCover,
    handleCloseAiCover,
    handleOpenLemonSeasons,
    handleCloseLemonSeasons,
    handleAiCoverApplied,
    handleApprovePublish,
    handleUnpublishToStaging,
    handleReturnToPrivate,
  } = useFeedModalsState({
    noteId,
    openNote,
    closeNote,
    allMappedNotes,
    activeAdapter,
    isPublicMode,
    appMode,
    refetch,
    isSourceTabModalOpen,
    isFeedEntityModalOpen,
  });

  const handleSelectSource = useCallback(
    (mode: any) => {
      setStreamSource(mode);
    },
    [setStreamSource]
  );

  const handleFeedSaved = useCallback(
    (savedFeed?: any, targetModeId?: string) => {
      if (savedFeed) {
        const targetId = (targetModeId || streamSource || 'all') as FeedSourceMode;
        if (targetId && targetId !== 'all') {
          const targetMode = visibleSourceModes.find((m) => m.id === targetId);
          if (targetMode) {
            const currentSlugs = targetMode.filterConfig?.feedSlugs || [];
            if (!currentSlugs.includes(savedFeed.slug)) {
              const updatedMode = {
                ...targetMode,
                filterConfig: {
                  ...targetMode.filterConfig,
                  feedSlugs: [...currentSlugs, savedFeed.slug],
                },
              };
              handleSaveSourceTab(updatedMode, savedFeed);
            }
          }
        }
        if (savedFeed.slug) {
          navigateTo(targetId, savedFeed.slug);
        } else {
          setStreamSource(targetId);
        }
      }
      refetch();
    },
    [streamSource, visibleSourceModes, handleSaveSourceTab, navigateTo, setStreamSource, refetch]
  );

  const handleSelectLiveChannel = useCallback(
    (feedSlug?: string, streamSlug?: string) => {
      const isGeneral = !feedSlug || feedSlug === 'general' || feedSlug === 'all';
      const targetFeedSlug = isGeneral ? undefined : feedSlug;

      // Determine target stream source
      let targetSource: FeedSourceMode = (streamSlug as FeedSourceMode) || streamSource || 'all';

      if (targetFeedSlug) {
        // If the feed belongs to a specific stream mode, switch to that stream mode
        const containingMode = visibleSourceModes.find((m) =>
          m.filterConfig?.feedSlugs?.some((s) => slugsMatch(s, targetFeedSlug))
        );
        if (containingMode) {
          targetSource = containingMode.id as FeedSourceMode;
        } else if (targetSource === 'telegram' || targetSource === 'watchers') {
          targetSource = 'all';
        }
      } else if (streamSlug && streamSlug !== 'all') {
        targetSource = streamSlug as FeedSourceMode;
      }

      // Reset any active search or period or month filters that might hide the new notes
      if (searchQuery) setSearchQuery('');
      if (isMonthFilterActive) handleResetMonthFilter();
      if (selectedPeriodId) handleSelectPeriod(undefined);

      // Navigate to target stream and feed
      navigateTo(targetSource, targetFeedSlug);

      // Apply live updates: invalidate queries and clear banner
      handleApplyLiveUpdates();

      // Scroll to top to see newly arrived publications
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          // ignore
        }
      }
    },
    [
      streamSource,
      visibleSourceModes,
      searchQuery,
      setSearchQuery,
      isMonthFilterActive,
      handleResetMonthFilter,
      selectedPeriodId,
      handleSelectPeriod,
      navigateTo,
      handleApplyLiveUpdates,
    ]
  );

  const handleApplyLiveUpdatesWithScroll = useCallback(() => {
    // If only one group exists and user is currently filtered into a different feed, navigate to that group
    if (groupedChannels.length === 1) {
      const singleGroup = groupedChannels[0];
      const isGeneral = !singleGroup.feedSlug || singleGroup.feedSlug === 'general' || singleGroup.feedSlug === 'all';
      if (isGeneral && selectedFeedSlug) {
        setSelectedFeedSlug(undefined);
      } else if (!isGeneral && selectedFeedSlug !== singleGroup.feedSlug) {
        handleSelectLiveChannel(singleGroup.feedSlug, singleGroup.streamSlug);
        return;
      }
    }

    if (searchQuery) setSearchQuery('');
    if (isMonthFilterActive) handleResetMonthFilter();
    if (selectedPeriodId) handleSelectPeriod(undefined);

    handleApplyLiveUpdates();

    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // ignore
      }
    }
  }, [
    groupedChannels,
    selectedFeedSlug,
    setSelectedFeedSlug,
    handleSelectLiveChannel,
    searchQuery,
    setSearchQuery,
    isMonthFilterActive,
    handleResetMonthFilter,
    selectedPeriodId,
    handleSelectPeriod,
    handleApplyLiveUpdates,
  ]);

  const isPublicOnly = isPublicMode || appMode === 'public';

  return (
    <div
      className={`relative min-h-screen bg-[#f1f5f9] dark:bg-[#0e1621] text-slate-800 dark:text-[#e2e2e2] flex flex-col transition-colors w-full max-w-full overflow-x-hidden ${
        isEmbed ? 'pb-4' : 'pb-28 sm:pb-8'
      }`}
    >
      <CoreCubesBackground variant="feed" />
      <main className="relative z-10 flex-1 max-w-5xl xl:max-w-6xl mx-auto w-full min-w-0 px-0 pt-[var(--sat)] pb-2 sm:px-5 sm:py-5 space-y-0 sm:space-y-4">
        {/* Unified Top Toolbar */}
        <FeedToolbar
          streamSource={streamSource}
          onSetStreamSource={handleSelectSource}
          tabs={activeTabs}
          activeFeedSlug={selectedFeedSlug}
          selectedFeedSlugs={selectedFeedSlugs}
          isAllSelected={selectedFeedSlugs.length === 0}
          onSelectFeed={handleSelectFeedWithPresets}
          onToggleFeedSlug={handleToggleFeedSlug}
          totalCount={totalCount}
          channelPresets={channelPresets}
          activeChannelPreset={activeChannelPreset}
          isChannelPresetDirty={isChannelPresetDirty}
          lastSavedPresetId={lastSavedPresetId}
          isMultiSelectMode={isMultiSelectMode}
          onToggleMultiSelectMode={toggleMultiSelectMode}
          onSelectChannelPreset={handleSelectPreset}
          onResaveActivePreset={handleResaveActiveChannelPreset}
          onRevertActivePreset={handleRevertActivePreset}
          onOpenPresetsSheet={(mode = 'browse') => setPresetsSheetMode(mode)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedMonth={selectedMonth}
          isMonthFilterActive={isMonthFilterActive}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onSelectMonth={handleSelectMonth}
          onResetMonthFilter={handleResetMonthFilter}
          onToday={handleToday}
          horizon={feedHorizon}
          onChangeHorizon={handleSetHorizon}
          upcomingCount={upcomingCount}
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
          onRefresh={() => refetch()}
          isRefreshing={isRefetching}
          onOpenLemonSeasons={handleOpenLemonSeasons}
          onNavigateToCalendar={() => navigateToHostCalendar(isEmbed)}
          onNavigateToTimeline={() => navigateToHostTimeline(isEmbed)}
          onOpenFeedBus={onOpenFeedBus}
          onOpenWatchers={onOpenWatchers || (() => handleSelectSource('watchers'))}
          onOpenMobileSettings={(tab = 'share') => setMobileSettingsTab(tab)}
          mobileNetworkLabel={isMobileShell ? FEED_NETWORK_PRESETS[mobileNetworkMode].shortLabel : undefined}
          sharePendingCount={sharePendingQueue.length}
          isMobileFiltersOpen={isMobileFiltersOpen}
          onToggleMobileFilters={() => setIsMobileFiltersOpen((prev) => !prev)}
          onCreateNote={!isPublicOnly ? handleOpenCreateNote : undefined}
          layoutMode={layoutMode}
          onToggleLayoutMode={toggleLayoutMode}
          appMode={appMode}
          onSetAppMode={handleSetAppMode}
          notesPrivacy={notesPrivacy}
          onSetNotesPrivacy={handleContourPrivacyChange}
          currentAccount={currentAccount}
          onOpenAccountModal={() => setIsAccountModalOpen(true)}
          isPublicMode={isPublicMode}
          filterUnassigned={filterUnassignedOnly}
          onToggleFilterUnassigned={() => setFilterUnassignedOnly((prev) => !prev)}
          isEditMode={isEditMode}
          onToggleEditMode={handleToggleEditMode}
          sourceModes={visibleSourceModes}
          onEditSourceTab={handleOpenEditSourceTab}
          onAddSourceTab={handleOpenAddSourceTab}
          onReorderSourceModes={handleReorderSourceModes}
          onEditFeed={handleOpenEditFeed}
          onAddFeed={handleOpenAddFeed}
          onReorderTabs={handleReorderCategoryTabs}
        />

        {/* Banners Cluster */}
        <FeedBannersCluster
          selectedPeriod={selectedPeriod}
          periodFilterMode={periodFilterMode}
          onChangePeriodMode={setPeriodFilterMode}
          onClearPeriod={() => handleSelectPeriod(undefined)}
          totalPeriodNotesCount={feedItems.length}
          onOpenNoteById={handleOpenNoteById}
          activeChannelPeriods={activeChannelPeriods}
          selectedPeriodId={selectedPeriodId}
          onSelectPeriod={handleSelectPeriod}
          selectedFeedSlug={selectedFeedSlug}
          streamSource={streamSource}
          promotedPeriods={promotedPeriods}
          onSelectFeed={handleSelectFeed}
          onSelectChannel={handleSelectLiveChannel}
          newEventsCount={newEventsCount}
          groupedChannels={groupedChannels}
          onApplyLiveUpdates={handleApplyLiveUpdatesWithScroll}
          onDismissLiveUpdates={handleDismissLiveUpdates}
        />

        {/* Responsive Body: Stream-only or Split layout with desktop rail */}
        <div
          className={`flex flex-col ${
            layoutMode === 'split' && streamSource !== 'watchers'
              ? 'md:flex-row gap-5 items-start'
              : 'gap-4 items-center'
          } w-full`}
        >
          {/* Feed Stream Component */}
          <FeedStreamView
            streamSource={streamSource}
            onSetStreamSource={handleSelectSource}
            activeMode={visibleSourceModes.find((m) => m.id === streamSource)}
            onEditSourceTab={handleOpenEditSourceTab}
            feedItems={feedItems}
            visibleFeedItems={visibleFeedItems}
            selectedFeedSlug={selectedFeedSlug}
            onSelectFeed={handleSelectFeed}
            isLoading={isLoading}
            searchQuery={searchQuery}
            isMonthFilterActive={isMonthFilterActive}
            selectedMonth={selectedMonth}
            onResetMonthFilter={handleResetMonthFilter}
            onOpenDetail={handleOpenDetail}
            onSelectTag={handleSelectTag}
            onCreateNote={!isPublicOnly ? handleOpenCreateNote : undefined}
            onEditNote={!isPublicOnly ? handleOpenEdit : undefined}
            onDeleteNote={!isPublicOnly ? handleNoteDeleted : undefined}
            onAiCover={!isPublicOnly ? handleOpenAiCover : undefined}
            visibleCount={visibleCount}
            loadMoreRef={loadMoreRef}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            layoutMode={streamSource === 'watchers' ? 'stream' : layoutMode}
            appMode={appMode}
            onApprovePublish={!isPublicOnly ? handleApprovePublish : undefined}
            onUnpublishToStaging={!isPublicOnly ? handleUnpublishToStaging : undefined}
            onReturnToPrivate={!isPublicOnly ? handleReturnToPrivate : undefined}
            isMutating={isMutating}
            allPeriods={allPeriods}
            selectedPeriodId={selectedPeriodId}
            onSelectPeriod={handleSelectPeriod}
            isDarkMode={isDarkMode}
            onToggleTheme={toggleTheme}
          />

          {/* Right Desktop Rail */}
          {layoutMode === 'split' && streamSource !== 'watchers' && (
            <FeedDesktopRail
              sourceType={streamSource}
              activeMode={visibleSourceModes.find((m) => m.id === streamSource)}
              activeFeed={activeTabObj}
              tabs={activeTabs}
              selectedFeedSlug={selectedFeedSlug}
              selectedFeedSlugs={selectedFeedSlugs}
              onSelectFeed={handleSelectFeedWithPresets}
              totalCount={totalCount}
              channelPresets={channelPresets}
              activeChannelPreset={activeChannelPreset}
              isChannelPresetDirty={isChannelPresetDirty}
              onSelectChannelPreset={handleSelectPreset}
              onResaveActivePreset={handleResaveActiveChannelPreset}
              onOpenPresetsSheet={(mode = 'browse') => setPresetsSheetMode(mode)}
              availableTags={availableTags}
              onSelectTag={handleSelectTag}
              onOpenLemonSeasons={handleOpenLemonSeasons}
              onNavigateToCalendar={() => navigateToHostCalendar(isEmbed)}
              currentMonthName={selectedMonth.format('MMMM YYYY')}
              isPublicMode={isPublicMode}
              onCreateNote={!isPublicOnly ? handleOpenCreateNote : undefined}
              onAddFeed={!isPublicOnly ? handleOpenAddFeed : undefined}
              periods={activeChannelPeriods}
              selectedPeriodId={selectedPeriodId}
              onSelectPeriod={handleSelectPeriod}
            />
          )}
        </div>
      </main>

      {/* Modals & Dialogs */}
      <FeedModals
        selectedDetailItem={selectedDetailItem}
        onCloseDetail={handleCloseDetail}
        onSelectTag={handleSelectTag}
        onOpenNoteById={handleOpenNoteById}
        editingItem={editingItem}
        onOpenEdit={handleOpenEdit}
        onCloseEdit={handleCloseEdit}
        isCreateNoteOpen={isCreateNoteOpen}
        initialCreateSourceLink={initialCreateSourceLink}
        onCloseCreateNote={handleCloseCreateNote}
        selectedFeedId={activeTabObj?.id}
        selectedFeedSlug={selectedFeedSlug}
        activeStreamSource={streamSource}
        defaultDate={isMonthFilterActive ? selectedMonth.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD')}
        appMode={appMode}
        notesPrivacy={notesPrivacy}
        isPublicMode={isPublicMode}
        aiCoverItem={aiCoverItem}
        aiCoverTemplateId={aiCoverTemplateId}
        onOpenAiCover={handleOpenAiCover}
        onCloseAiCover={handleCloseAiCover}
        onAiCoverApplied={handleAiCoverApplied}
        isLemonSeasonsModalOpen={isLemonSeasonsModalOpen}
        onCloseLemonSeasons={handleCloseLemonSeasons}
        onSelectFeed={handleSelectFeed}
        onSelectStreamSource={handleSelectSource}
        editingFeedTab={editingFeedTab}
        editingDbFeed={editingDbFeed}
        isFeedEntityModalOpen={isFeedEntityModalOpen}
        onCloseFeedEntityModal={handleCloseFeedEntityModal}
        onFeedSaved={handleFeedSaved}
        currentSourceMode={visibleSourceModes.find((m) => m.id === streamSource) || null}
        availableSourceModes={visibleSourceModes}
        editingSourceTab={editingSourceTab}
        isSourceTabModalOpen={isSourceTabModalOpen}
        onCloseSourceTabModal={handleCloseSourceTabModal}
        onSaveSourceTab={handleSaveSourceTab}
        onDeleteSourceTab={handleDeleteSourceTab}
        allAvailableFeeds={allAvailableFeeds}
        allAvailableHashtags={allAvailableHashtags}
        onRefetch={refetch}
      />

      {/* Floating & Mobile Overlays Cluster */}
      <FeedOverlaysCluster
        activeMobileNav={activeMobileNav}
        onSelectMobileNav={(tab) => {
          if (tab === 'search') {
            setActiveMobileNav('stream');
            setIsMobileFiltersOpen(true);
            if (streamSource === 'watchers') {
              handleSelectSource('all');
            }
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setTimeout(() => {
                const input = document.getElementById('feed-search-input');
                if (input instanceof HTMLInputElement) {
                  input.focus();
                }
              }, 120);
            }
          } else if (tab === 'stream') {
            setActiveMobileNav('stream');
            if (streamSource === 'watchers') {
              handleSelectSource('all');
            }
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          } else {
            setActiveMobileNav(tab);
          }
        }}
        activeTabs={activeTabs}
        selectedFeedSlug={selectedFeedSlug}
        selectedFeedSlugs={selectedFeedSlugs}
        onSelectFeed={handleSelectFeedWithPresets}
        totalCount={totalCount}
        onAddFeed={!isPublicOnly ? handleOpenAddFeed : undefined}
        isPublicMode={isPublicMode}
        onOpenCalendar={() => navigateToHostCalendar(isEmbed)}
        onOpenLemonSeasons={handleOpenLemonSeasons}
        onCreateNote={!isPublicOnly ? handleOpenCreateNote : undefined}
        periods={allPeriods}
        selectedPeriodId={selectedPeriodId}
        onSelectPeriod={handleSelectPeriod}
        onOpenNoteById={handleOpenNoteById}
        disableEscClose={isAnyModalOpen || isAccountModalOpen || presetsSheetMode !== null}
        channelPresets={channelPresets}
        activeChannelPreset={activeChannelPreset}
        isChannelPresetDirty={isChannelPresetDirty}
        onSelectChannelPreset={handleSelectPreset}
        onResaveActivePreset={handleResaveActiveChannelPreset}
        onOpenPresetsSheet={(mode = 'browse') => setPresetsSheetMode(mode)}
      />

      <FeedChannelPresetsSheet
        isOpen={presetsSheetMode !== null}
        initialMode={presetsSheetMode || 'browse'}
        onClose={() => setPresetsSheetMode(null)}
        presets={channelPresets}
        activePreset={activeChannelPreset}
        selectedFeedSlugs={selectedFeedSlugs}
        activeTabs={activeTabs}
        allAvailableFeeds={allAvailableFeeds}
        isPublicMode={isPublicMode}
        onApplySlugs={handleApplyFeedSlugs}
        onCreatePreset={(input) => handleCreatePreset(input)}
        onResavePreset={(presetId, newSlugs, patch) => handleResavePreset(presetId, newSlugs, patch)}
        onDeletePreset={handleDeletePreset}
      />

      <AccountAccessModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        currentAccount={currentAccount}
        onApplyToken={handleApplyAccountToken}
      />

      <ShareIntakeOverlay
        intake={shareIntake}
        streams={shareStreams}
        allFeeds={allFeeds}
        isMovingNote={isMovingNote}
        onDismiss={dismissShareIntake}
        onConfirmSave={(opts) => {
          if (shareIntake.status === 'confirming') {
            void saveShareNow(shareIntake.payload, opts);
          }
        }}
        onRetry={() => {
          if (shareIntake.status === 'error') {
            void saveShareNow(shareIntake.payload);
          }
        }}
        onMoveNote={(id, slug, fId) => {
          void moveSavedNoteToTarget(id, slug, fId);
        }}
        onOpenNote={handleOpenNoteById}
        onOpenSettings={(tab = 'share') => setMobileSettingsTab(tab)}
      />

      <MobileSettingsSheet
        isOpen={mobileSettingsTab !== null}
        initialTab={mobileSettingsTab || 'share'}
        onClose={() => setMobileSettingsTab(null)}
        streams={shareStreams}
        allFeeds={allFeeds}
        shareConfig={shareConfig}
        onUpdateShareConfig={updateShareConfig}
        pendingQueue={sharePendingQueue}
        onRetryQueue={() => void retryPendingQueue()}
        onRemoveQueueItem={removeFromPendingQueue}
        onTestShareUrl={triggerManualShareTest}
        onNetworkChanged={() => {
          void refreshAccountInfo();
          void queryClient.invalidateQueries();
          refetch();
        }}
      />
    </div>
  );
};
