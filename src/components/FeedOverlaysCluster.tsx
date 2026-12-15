import React from 'react';
import { FeedCategoriesSheet } from './navigation/FeedCategoriesSheet';
import { FeedBottomNav } from './FeedBottomNav';
import { FeedPeriodEndingSoonToast } from './notifications/FeedPeriodEndingSoonToast';
import { ChannelPreset } from '../utils/channelPresets';
// Workspaces UI temporarily disabled on UI — kept intact for upcoming redesign
// import { PinnedNotesDock } from './workspace/PinnedNotesDock';

export interface FeedOverlaysClusterProps {
  activeMobileNav: 'stream' | 'categories' | 'search';
  onSelectMobileNav: (tab: 'stream' | 'categories' | 'search') => void;
  activeTabs: any[];
  selectedFeedSlug?: string;
  selectedFeedSlugs?: string[];
  onSelectFeed: (slug?: string) => void;
  totalCount: number;
  onAddFeed?: () => void;
  isPublicMode: boolean;
  onOpenCalendar: () => void;
  onOpenLemonSeasons: () => void;
  onCreateNote?: () => void;
  periods: any[];
  selectedPeriodId?: string;
  onSelectPeriod: (id?: string) => void;
  onOpenNoteById: (id: string) => void;
  disableEscClose: boolean;
  channelPresets?: ChannelPreset[];
  activeChannelPreset?: ChannelPreset | null;
  isChannelPresetDirty?: boolean;
  onSelectChannelPreset?: (presetId: string) => void;
  onResaveActivePreset?: () => void;
  onOpenPresetsSheet?: (mode?: 'browse' | 'save') => void;
}

export const FeedOverlaysCluster: React.FC<FeedOverlaysClusterProps> = ({
  activeMobileNav,
  onSelectMobileNav,
  activeTabs,
  selectedFeedSlug,
  selectedFeedSlugs = [],
  onSelectFeed,
  totalCount,
  onAddFeed,
  isPublicMode,
  onOpenCalendar,
  onOpenLemonSeasons,
  onCreateNote,
  periods,
  selectedPeriodId,
  onSelectPeriod,
  onOpenNoteById,
  disableEscClose,
  channelPresets = [],
  activeChannelPreset = null,
  isChannelPresetDirty = false,
  onSelectChannelPreset,
  onResaveActivePreset,
  onOpenPresetsSheet,
}) => {
  return (
    <>
      {/* Mobile Categories & Presets Bottom Sheet */}
      <FeedCategoriesSheet
        isOpen={activeMobileNav === 'categories'}
        onClose={() => onSelectMobileNav('stream')}
        activeTabs={activeTabs}
        selectedFeedSlug={selectedFeedSlug}
        selectedFeedSlugs={selectedFeedSlugs}
        onSelectFeed={onSelectFeed}
        totalCount={totalCount}
        onAddFeed={onAddFeed}
        isPublicMode={isPublicMode}
        channelPresets={channelPresets}
        activeChannelPreset={activeChannelPreset}
        isChannelPresetDirty={isChannelPresetDirty}
        onSelectChannelPreset={onSelectChannelPreset}
        onResaveActivePreset={onResaveActivePreset}
        onOpenPresetsSheet={onOpenPresetsSheet}
      />

      {/* Mobile Bottom Navigation Bar */}
      <FeedBottomNav
        activeTab={activeMobileNav}
        onSelectTab={onSelectMobileNav}
        onOpenCalendar={onOpenCalendar}
        onOpenLemonSeasons={onOpenLemonSeasons}
        onCreateNote={onCreateNote}
        isPublicMode={isPublicMode}
        activeChannelsBadgeCount={selectedFeedSlugs.length}
      />

      {/* Floating Period Ending Soon Notification */}
      <FeedPeriodEndingSoonToast
        periods={periods}
        selectedPeriodId={selectedPeriodId}
        onSelectPeriod={onSelectPeriod}
      />

      {/* Workspaces UI temporarily disabled on UI — kept intact for upcoming redesign
      <PinnedNotesDock
        onOpenNoteDetail={onOpenNoteById}
        onSelectPeriod={onSelectPeriod}
        disableEscClose={disableEscClose}
      />
      */}
    </>
  );
};
