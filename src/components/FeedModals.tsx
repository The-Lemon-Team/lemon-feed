import React, { Suspense, lazy } from 'react';
import { UnifiedFeedItem, UnifiedFeedTab } from '../adapters/feeds';
import { FeedModeOption } from './FeedToolbar';
import { FeedAppRuntimeMode } from '../utils/appMode';

const FeedDetailModal = lazy(() => import('./FeedDetailModal').then((m) => ({ default: m.FeedDetailModal })));
const FeedCreateNoteModal = lazy(() => import('./FeedCreateNoteModal').then((m) => ({ default: m.FeedCreateNoteModal })));
const FeedEditNoteModal = lazy(() => import('./FeedEditNoteModal').then((m) => ({ default: m.FeedEditNoteModal })));
const FeedAiCoverModal = lazy(() => import('./FeedAiCoverModal').then((m) => ({ default: m.FeedAiCoverModal })));
const LemonSeasonsModal = lazy(() => import('./LemonSeasonsModal').then((m) => ({ default: m.LemonSeasonsModal })));
const FeedEntityModal = lazy(() => import('./FeedEntityModal').then((m) => ({ default: m.FeedEntityModal })));
const FeedSourceTabModal = lazy(() => import('./FeedSourceTabModal').then((m) => ({ default: m.FeedSourceTabModal })));

export interface FeedModalsProps {
  // Detail Modal
  selectedDetailItem: UnifiedFeedItem | null;
  onCloseDetail: () => void;
  onSelectTag: (tag: string) => void;
  onOpenNoteById?: (noteId: string) => void;
  // Edit Note Modal
  editingItem: UnifiedFeedItem | null;
  onOpenEdit: (item: UnifiedFeedItem) => void;
  onCloseEdit: () => void;
  // Create Note Modal
  isCreateNoteOpen: boolean;
  initialCreateSourceLink?: string | null;
  onCloseCreateNote: () => void;
  selectedFeedId?: string;
  selectedFeedSlug?: string;
  activeStreamSource?: string;
  defaultDate: string;
  appMode: FeedAppRuntimeMode;
  notesPrivacy?: 'all' | 'public' | 'private';
  isPublicMode: boolean;
  // AI Cover Modal
  aiCoverItem: UnifiedFeedItem | null;
  aiCoverTemplateId?: string;
  onOpenAiCover: (item: UnifiedFeedItem, templateId?: string) => void;
  onCloseAiCover: () => void;
  onAiCoverApplied: (newCoverUrl: string) => void;
  // Lemon Seasons Modal
  isLemonSeasonsModalOpen: boolean;
  onCloseLemonSeasons: () => void;
  onSelectFeed?: (slug?: string) => void;
  onSelectStreamSource?: (streamSource: any) => void;
  // Feed Entity Modal
  editingFeedTab: UnifiedFeedTab | null;
  editingDbFeed: any | null;
  isFeedEntityModalOpen: boolean;
  onCloseFeedEntityModal: () => void;
  onFeedSaved?: (savedFeed?: any, targetModeId?: string) => void;
  currentSourceMode?: FeedModeOption | null;
  availableSourceModes?: FeedModeOption[];
  // Source Tab Modal
  editingSourceTab: FeedModeOption | null;
  isSourceTabModalOpen: boolean;
  onCloseSourceTabModal: () => void;
  onSaveSourceTab: (tab: FeedModeOption) => void;
  onDeleteSourceTab: (tabId: string) => void;
  allAvailableFeeds: any[];
  allAvailableHashtags: { name: string; count: number }[];
  // Refetch
  onRefetch: () => void;
}

export const FeedModals: React.FC<FeedModalsProps> = ({
  selectedDetailItem,
  onCloseDetail,
  onSelectTag,
  onOpenNoteById,
  editingItem,
  onOpenEdit,
  onCloseEdit,
  isCreateNoteOpen,
  initialCreateSourceLink,
  onCloseCreateNote,
  selectedFeedId,
  selectedFeedSlug,
  activeStreamSource,
  defaultDate,
  appMode,
  notesPrivacy,
  isPublicMode,
  aiCoverItem,
  aiCoverTemplateId,
  onOpenAiCover,
  onCloseAiCover,
  onAiCoverApplied,
  isLemonSeasonsModalOpen,
  onCloseLemonSeasons,
  onSelectFeed,
  onSelectStreamSource,
  editingFeedTab,
  editingDbFeed,
  isFeedEntityModalOpen,
  onCloseFeedEntityModal,
  onFeedSaved,
  currentSourceMode,
  availableSourceModes,
  editingSourceTab,
  isSourceTabModalOpen,
  onCloseSourceTabModal,
  onSaveSourceTab,
  onDeleteSourceTab,
  allAvailableFeeds,
  allAvailableHashtags,
  onRefetch,
}) => {
  const isPublicOnly = isPublicMode || appMode === 'public';

  return (
    <Suspense fallback={null}>
      {selectedDetailItem && (
        <FeedDetailModal
          item={selectedDetailItem}
          onClose={onCloseDetail}
          disableEscClose={Boolean(aiCoverItem || editingItem)}
          onSelectTag={onSelectTag}
          onOpenNoteById={onOpenNoteById}
          onEditNote={
            !isPublicOnly
              ? (item) => {
                  onCloseDetail();
                  onOpenEdit(item);
                }
              : undefined
          }
          onDeleteNote={
            !isPublicOnly
              ? () => {
                  onCloseDetail();
                  onRefetch?.();
                }
              : undefined
          }
          onAiCover={
            !isPublicOnly
              ? (item) => {
                  onOpenAiCover(item);
                }
              : undefined
          }
        />
      )}

      {editingItem && (
        <FeedEditNoteModal
          item={editingItem}
          onClose={onCloseEdit}
          disableEscClose={Boolean(aiCoverItem)}
          onOpenAiCover={(item, templateId) => onOpenAiCover(item, templateId)}
          onSaved={onRefetch}
          onDeleted={onRefetch}
        />
      )}

      {isCreateNoteOpen && (
        <FeedCreateNoteModal
          isOpen={isCreateNoteOpen}
          onClose={onCloseCreateNote}
          defaultFeedId={selectedFeedId}
          defaultFeedSlug={selectedFeedSlug}
          activeStreamSource={activeStreamSource}
          activeStreamMode={currentSourceMode}
          defaultDate={defaultDate}
          appMode={appMode}
          notesPrivacy={notesPrivacy}
          initialSourceLink={initialCreateSourceLink}
          onCreated={onRefetch}
        />
      )}

      {aiCoverItem && (
        <FeedAiCoverModal
          item={aiCoverItem}
          initialTemplateId={aiCoverTemplateId}
          onClose={onCloseAiCover}
          onCoverApplied={onAiCoverApplied}
        />
      )}

      {isLemonSeasonsModalOpen && (
        <LemonSeasonsModal
          isOpen={isLemonSeasonsModalOpen}
          onClose={onCloseLemonSeasons}
          onSelectFeed={onSelectFeed}
          onSelectStreamSource={onSelectStreamSource}
        />
      )}

      {isFeedEntityModalOpen && (
        <FeedEntityModal
          feedTab={editingFeedTab}
          feedData={editingDbFeed}
          isOpen={isFeedEntityModalOpen}
          onClose={onCloseFeedEntityModal}
          onSaved={onFeedSaved || onRefetch}
          currentSourceMode={currentSourceMode}
          availableSourceModes={availableSourceModes}
        />
      )}

      {isSourceTabModalOpen && (
        <FeedSourceTabModal
          tab={editingSourceTab}
          isOpen={isSourceTabModalOpen}
          onClose={onCloseSourceTabModal}
          onSave={onSaveSourceTab}
          onDelete={onDeleteSourceTab}
          allFeeds={allAvailableFeeds}
          availableStreams={availableSourceModes}
          availableHashtags={allAvailableHashtags}
        />
      )}
    </Suspense>
  );
};
