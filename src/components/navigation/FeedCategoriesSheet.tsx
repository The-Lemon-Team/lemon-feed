import React, { useEffect } from 'react';
import { X, Plus, Folder, SlidersHorizontal, Save } from 'lucide-react';
import { slugsMatch } from '@lenta/shared';
import { UnifiedFeedTab } from '../../adapters/feeds';
import { ChannelPreset } from '../../utils/channelPresets';
import { SymbolIcon } from '../common/SymbolIcon';
import { useModalBackdrop } from '../../hooks/useModalBackdrop';

interface FeedCategoriesSheetProps {
  isOpen: boolean;
  onClose: () => void;
  activeTabs: UnifiedFeedTab[];
  selectedFeedSlug?: string;
  selectedFeedSlugs?: string[];
  onSelectFeed: (slug?: string) => void;
  totalCount: number;
  onAddFeed?: () => void;
  isPublicMode?: boolean;
  channelPresets?: ChannelPreset[];
  activeChannelPreset?: ChannelPreset | null;
  isChannelPresetDirty?: boolean;
  onSelectChannelPreset?: (presetId: string) => void;
  onResaveActivePreset?: () => void;
  onOpenPresetsSheet?: (mode?: 'browse' | 'save') => void;
}

export const FeedCategoriesSheet: React.FC<FeedCategoriesSheetProps> = ({
  isOpen,
  onClose,
  activeTabs,
  selectedFeedSlug,
  selectedFeedSlugs = [],
  onSelectFeed,
  totalCount,
  onAddFeed,
  isPublicMode = false,
  channelPresets = [],
  activeChannelPreset = null,
  isChannelPresetDirty = false,
  onSelectChannelPreset,
  onResaveActivePreset,
  onOpenPresetsSheet,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const { backdropProps } = useModalBackdrop(onClose);

  if (!isOpen) return null;

  const effectiveSlugs =
    selectedFeedSlugs.length > 0
      ? selectedFeedSlugs
      : selectedFeedSlug
      ? [selectedFeedSlug]
      : [];

  return (
    <div
      className="fixed inset-0 z-40 sm:hidden bg-black/50 backdrop-blur-xs flex items-end animate-fade-in"
      {...backdropProps}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full bg-white dark:bg-[#18222d] rounded-t-3xl max-h-[82vh] flex flex-col p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Категории и каналы
          </h3>
          <div className="flex items-center gap-1.5">
            {onOpenPresetsSheet && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPresetsSheet('browse');
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-500/12 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                title="Настроить списки и пресеты каналов"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Пресеты</span>
              </button>
            )}
            {!isPublicMode && onAddFeed && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddFeed();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-[#2481cc] dark:text-[#64b5f6] bg-[#2481cc]/10 hover:bg-[#2481cc]/20 transition-colors cursor-pointer"
                title="Создать новый фид"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Фид</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white"
              aria-label="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Saved Channel Preset Folders for 1-tap switching on Mobile & Android */}
        {onSelectChannelPreset && (channelPresets.length > 0 || onOpenPresetsSheet) && (
          <div className="py-2.5 border-b border-slate-100 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Folder className="w-3 h-3 text-indigo-500" />
                <span>Мои пресеты ({channelPresets.length})</span>
              </span>
              {activeChannelPreset && isChannelPresetDirty && onResaveActivePreset && (
                <button
                  type="button"
                  onClick={() => {
                    onResaveActivePreset();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-bold"
                >
                  <Save className="w-3 h-3" />
                  <span>Пересохранить</span>
                </button>
              )}
            </div>

            {channelPresets.length > 0 ? (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 touch-scroll">
                {channelPresets.map((preset) => {
                  const isActive = activeChannelPreset?.id === preset.id;
                  const isDirty = isActive && isChannelPresetDirty;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onSelectChannelPreset(preset.id);
                        onClose();
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        isActive
                          ? isDirty
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-800 dark:text-amber-200'
                            : 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-white/[0.06] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <SymbolIcon icon={preset.emoji} fallback="📁" className="text-xs" />
                      <span className="max-w-[130px] truncate">{preset.name}</span>
                      <span className="text-[10px] font-mono opacity-75">
                        {preset.feedSlugs.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : onOpenPresetsSheet ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPresetsSheet(effectiveSlugs.length > 0 ? 'save' : 'browse');
                }}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-indigo-400/40 text-indigo-600 dark:text-indigo-300 text-xs font-semibold text-center"
              >
                + Создать папку-пресет из нескольких каналов
              </button>
            ) : null}
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-2 space-y-1 touch-scroll">
          <button
            type="button"
            onClick={() => onSelectFeed(undefined)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-medium ${
              effectiveSlugs.length === 0
                ? 'bg-[#2481cc]/10 text-[#2481cc]'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <span>Все каналы</span>
            <span className="font-mono text-[10px]">{totalCount}</span>
          </button>

          {activeTabs.map((t) => {
            const isSelected = effectiveSlugs.some(
              (slug) => slug === t.slug || slugsMatch(slug, t.slug)
            );
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectFeed(t.slug)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-medium ${
                  isSelected
                    ? 'bg-[#2481cc]/10 text-[#2481cc]'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <SymbolIcon icon={t.emoji} fallback="📁" className="text-xs shrink-0" />
                  <span className="truncate">{t.title}</span>
                </div>
                <span className="font-mono text-[10px]">{t.count}</span>
              </button>
            );
          })}

          {!isPublicMode && onAddFeed && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onAddFeed();
              }}
              className="w-full mt-3 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-dashed border-[#2481cc]/40 text-[#2481cc] dark:text-[#64b5f6] hover:bg-[#2481cc]/10 text-xs font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Создать новый фид / проект</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
