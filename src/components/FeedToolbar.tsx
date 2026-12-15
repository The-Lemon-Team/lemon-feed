import React from 'react';
import { FeedToolbarProps } from './toolbar/types';
import { FeedToolbarHeader } from './toolbar/FeedToolbarHeader';
import { FeedStreamSourceRow } from './toolbar/FeedStreamSourceRow';
import { FeedCategoryTabsRow } from './toolbar/FeedCategoryTabsRow';
import { FeedSearchBar } from './toolbar/FeedSearchBar';
import { FeedChannelPresetsBar } from './presets/FeedChannelPresetsBar';

export * from './toolbar/types';
export * from './toolbar/FeedToolbarHeader';
export * from './toolbar/FeedStreamSourceRow';
export * from './toolbar/FeedCategoryTabsRow';
export * from './toolbar/FeedSearchBar';

export const FeedToolbar: React.FC<FeedToolbarProps> = ({
  streamSource,
  onSetStreamSource,
  tabs,
  activeFeedSlug,
  selectedFeedSlugs = [],
  isAllSelected,
  onSelectFeed,
  onToggleFeedSlug,
  totalCount,
  channelPresets,
  activeChannelPreset = null,
  isChannelPresetDirty = false,
  lastSavedPresetId = null,
  isMultiSelectMode = false,
  onToggleMultiSelectMode,
  onSelectChannelPreset,
  onResaveActivePreset,
  onRevertActivePreset,
  onOpenPresetsSheet,
  searchQuery,
  onSearchChange,
  selectedMonth,
  isMonthFilterActive,
  onPrevMonth,
  onNextMonth,
  onSelectMonth,
  onResetMonthFilter,
  onToday,
  horizon,
  onChangeHorizon,
  upcomingCount,
  isDarkMode,
  onToggleTheme,
  onCreateNote,
  onRefresh,
  isRefreshing,
  onOpenLemonSeasons,
  onNavigateToCalendar,
  onNavigateToTimeline,
  onOpenFeedBus,
  onOpenWatchers,
  onOpenMobileSettings,
  mobileNetworkLabel,
  sharePendingCount,
  isMobileFiltersOpen = false,
  onToggleMobileFilters,
  layoutMode = 'split',
  onToggleLayoutMode,
  appMode = 'dev',
  onSetAppMode,
  isPublicMode = false,
  notesPrivacy,
  onSetNotesPrivacy,
  currentAccount,
  onOpenAccountModal,
  filterUnassigned = false,
  onToggleFilterUnassigned,

  // Edit Mode Props
  isEditMode = false,
  onToggleEditMode,
  sourceModes,
  onEditSourceTab,
  onAddSourceTab,
  onReorderSourceModes,
  onEditFeed,
  onAddFeed,
  onReorderTabs,
}) => {
  const showSearchOnMobile =
    isMobileFiltersOpen ||
    Boolean(searchQuery.trim()) ||
    isMonthFilterActive ||
    filterUnassigned;

  return (
    <div className="relative z-20 shrink-0 w-full rounded-none sm:rounded-2xl bg-white/95 dark:bg-[#18222d]/95 backdrop-blur-md border-0 border-b sm:border border-slate-200/90 sm:border-slate-300/90 dark:border-white/[0.08] px-2.5 py-2 sm:p-4.5 shadow-none sm:shadow-[0_2px_12px_rgba(15,23,42,0.05)] space-y-1.5 sm:space-y-3 transition-colors select-none">
      {/* 1. Upper Header Row: Brand + Dev/Staging/Public + Edit Mode + Right Action Buttons */}
      <FeedToolbarHeader
        appMode={appMode}
        onSetAppMode={onSetAppMode}
        isPublicMode={isPublicMode}
        notesPrivacy={notesPrivacy}
        onSetNotesPrivacy={onSetNotesPrivacy}
        currentAccount={currentAccount}
        onOpenAccountModal={onOpenAccountModal}
        isEditMode={isEditMode}
        onToggleEditMode={onToggleEditMode}
        onCreateNote={onCreateNote}
        onRefresh={onRefresh}
        isRefreshing={isRefreshing}
        isDarkMode={isDarkMode}
        onToggleTheme={onToggleTheme}
        layoutMode={layoutMode}
        onToggleLayoutMode={onToggleLayoutMode}
        onNavigateToTimeline={onNavigateToTimeline}
        onNavigateToCalendar={onNavigateToCalendar}
        onOpenLemonSeasons={onOpenLemonSeasons}
        onOpenFeedBus={onOpenFeedBus}
        onOpenWatchers={onOpenWatchers}
        onOpenMobileSettings={onOpenMobileSettings}
        mobileNetworkLabel={mobileNetworkLabel}
        sharePendingCount={sharePendingCount}
        isMobileFiltersOpen={showSearchOnMobile}
        onToggleMobileFilters={onToggleMobileFilters}
      />

      {/* 2. Stream Mode Switcher Row (All, IT & Dev, Seasons, Entertainment, Holidays, TG Live) */}
      <FeedStreamSourceRow
        streamSource={streamSource}
        onSetStreamSource={onSetStreamSource}
        sourceModes={sourceModes}
        isEditMode={isEditMode}
        onEditSourceTab={onEditSourceTab}
        onAddSourceTab={onAddSourceTab}
        onReorderSourceModes={onReorderSourceModes}
      />

      {/* 2.5 Channel Presets Strip (Saved Feed Filter Folders + Re-Save CTA) */}
      {streamSource !== 'telegram' &&
        streamSource !== 'watchers' &&
        onOpenPresetsSheet &&
        onSelectChannelPreset &&
        onToggleMultiSelectMode &&
        onResaveActivePreset &&
        onRevertActivePreset && (
          <FeedChannelPresetsBar
            presets={channelPresets || []}
            activePreset={activeChannelPreset}
            selectedFeedSlugs={selectedFeedSlugs}
            isPresetDirty={isChannelPresetDirty}
            lastSavedPresetId={lastSavedPresetId}
            isMultiSelectMode={isMultiSelectMode}
            onToggleMultiSelectMode={onToggleMultiSelectMode}
            onSelectPreset={onSelectChannelPreset}
            onResaveActivePreset={onResaveActivePreset}
            onRevertActivePreset={onRevertActivePreset}
            onOpenPresetsSheet={onOpenPresetsSheet}
          />
        )}

      {/* 3. Thematic Tabs Row (Category & Folder chips) */}
      {streamSource !== 'telegram' && streamSource !== 'watchers' && (
        <FeedCategoryTabsRow
          streamSource={streamSource}
          activeMode={sourceModes?.find((m) => m.id === streamSource)}
          tabs={tabs}
          activeFeedSlug={activeFeedSlug}
          selectedFeedSlugs={selectedFeedSlugs}
          isAllSelected={isAllSelected}
          onSelectFeed={onSelectFeed}
          onToggleFeedSlug={onToggleFeedSlug}
          isMultiSelectMode={isMultiSelectMode}
          totalCount={totalCount}
          isEditMode={isEditMode}
          onEditFeed={onEditFeed}
          onAddFeed={onAddFeed}
          onReorderTabs={onReorderTabs}
        />
      )}

      {/* 4. Search & Period Navigation Controls Toolbar */}
      {streamSource !== 'watchers' && (
        <div className={showSearchOnMobile ? 'block' : 'hidden sm:block'}>
          <FeedSearchBar
            streamSource={streamSource}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            selectedMonth={selectedMonth}
            isMonthFilterActive={isMonthFilterActive}
            onPrevMonth={onPrevMonth}
            onNextMonth={onNextMonth}
            onSelectMonth={onSelectMonth}
            onResetMonthFilter={onResetMonthFilter}
            onToday={onToday}
            horizon={horizon}
            onChangeHorizon={onChangeHorizon}
            upcomingCount={upcomingCount}
            appMode={appMode}
            filterUnassigned={filterUnassigned}
            onToggleFilterUnassigned={onToggleFilterUnassigned}
          />
        </div>
      )}
    </div>
  );
};
