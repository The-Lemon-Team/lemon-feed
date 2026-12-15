import React from 'react';
import {
  Check,
  Folder,
  FolderPlus,
  ListChecks,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { ChannelPreset } from '../../utils/channelPresets';
import { SymbolIcon } from '../common/SymbolIcon';

export interface FeedChannelPresetsBarProps {
  presets: ChannelPreset[];
  activePreset: ChannelPreset | null;
  selectedFeedSlugs: string[];
  isPresetDirty: boolean;
  lastSavedPresetId?: string | null;
  isMultiSelectMode: boolean;
  onToggleMultiSelectMode: () => void;
  onSelectPreset: (presetId: string) => void;
  onResaveActivePreset: () => void;
  onRevertActivePreset: () => void;
  onOpenPresetsSheet: (mode?: 'browse' | 'save') => void;
}

export const FeedChannelPresetsBar: React.FC<FeedChannelPresetsBarProps> = ({
  presets,
  activePreset,
  selectedFeedSlugs,
  isPresetDirty,
  lastSavedPresetId,
  isMultiSelectMode,
  onToggleMultiSelectMode,
  onSelectPreset,
  onResaveActivePreset,
  onRevertActivePreset,
  onOpenPresetsSheet,
}) => {
  const hasSelection = selectedFeedSlugs.length > 0;
  const showSaveNewButton =
    hasSelection && (!activePreset || isPresetDirty);

  return (
    <div
      className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto overflow-y-hidden py-0.5 px-0 sm:px-1 no-scrollbar touch-scroll"
      aria-label="Пресеты каналов"
    >
      {/* Presets Picker / Manager Trigger */}
      <button
        type="button"
        onClick={() => onOpenPresetsSheet('browse')}
        className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer select-none ${
          selectedFeedSlugs.length > 1 || activePreset
            ? 'bg-indigo-500/12 dark:bg-indigo-500/20 border-indigo-500/40 text-indigo-700 dark:text-indigo-200'
            : 'bg-slate-100/90 dark:bg-[#131b24] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-[#2481cc]/40 hover:text-[#2481cc] dark:hover:text-[#64b5f6]'
        }`}
        title="Открыть список пресетов и мультивыбор каналов"
      >
        <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
        <span>Пресеты</span>
        {selectedFeedSlugs.length > 1 && (
          <span className="font-mono text-[9px] sm:text-[10px] px-1 py-0 rounded-full bg-indigo-500/20 text-indigo-700 dark:text-indigo-200">
            {selectedFeedSlugs.length}
          </span>
        )}
      </button>

      {/* Multi-select quick toggle for direct chip tapping */}
      <button
        type="button"
        onClick={onToggleMultiSelectMode}
        className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-medium border transition-colors cursor-pointer select-none ${
          isMultiSelectMode
            ? 'bg-[#2481cc] text-white border-[#2481cc] shadow-xs font-semibold'
            : 'bg-white/80 dark:bg-[#18222d]/80 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#2481cc]/40'
        }`}
        title={
          isMultiSelectMode
            ? 'Режим мультивыбора каналов включён (нажимайте на каналы ниже)'
            : 'Выбрать несколько каналов сразу'
        }
        aria-pressed={isMultiSelectMode}
      >
        <ListChecks className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
        <span className="hidden xs:inline sm:inline">Выбор</span>
      </button>

      {/* Divider when presets exist */}
      {presets.length > 0 && (
        <span className="h-3.5 w-px bg-slate-200 dark:bg-white/10 shrink-0 mx-0.5" />
      )}

      {/* Saved Preset Folders Strip */}
      {presets.map((preset) => {
        const isActive = activePreset?.id === preset.id;
        const isJustSaved = lastSavedPresetId === preset.id;
        const isThisDirty = isActive && isPresetDirty;

        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            title={
              isThisDirty
                ? `Пресет «${preset.name}» изменён — нажмите, чтобы вернуть сохранённый список (${preset.feedSlugs.length})`
                : `Папка-пресет «${preset.name}» (${preset.feedSlugs.length} кан.)`
            }
            className={`relative shrink-0 inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-medium border transition-colors cursor-pointer select-none ${
              isActive
                ? isThisDirty
                  ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/50 text-amber-800 dark:text-amber-200 font-semibold'
                  : 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-semibold'
                : 'bg-white/90 dark:bg-[#18222d]/90 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-indigo-400/50 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20'
            }`}
          >
            {preset.emoji ? (
              <SymbolIcon icon={preset.emoji} fallback="📁" className="text-[11px] sm:text-xs" />
            ) : (
              <Folder className="w-3 h-3 shrink-0" />
            )}
            <span className="max-w-[120px] sm:max-w-[160px] truncate">{preset.name}</span>
            <span
              className={`font-mono text-[9px] sm:text-[10px] px-1 py-0 rounded-full leading-tight ${
                isActive && !isThisDirty
                  ? 'bg-white/20 text-white'
                  : isThisDirty
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                  : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
              }`}
            >
              {preset.feedSlugs.length}
            </span>
            {isThisDirty && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                aria-label="Изменено"
              />
            )}
            {isJustSaved && !isThisDirty && (
              <Check className="w-3 h-3 text-emerald-300 shrink-0" />
            )}
          </button>
        );
      })}

      {/* Re-save Active Preset CTA when user picked different channels */}
      {activePreset && isPresetDirty && (
        <div className="shrink-0 inline-flex items-center gap-1">
          <button
            type="button"
            onClick={onResaveActivePreset}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 shadow-xs transition-all cursor-pointer select-none"
            title={`Пересохранить папку «${activePreset.name}» с текущими каналами (${selectedFeedSlugs.length})`}
          >
            <Save className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Пересохранить «{activePreset.name}»</span>
          </button>
          <button
            type="button"
            onClick={onRevertActivePreset}
            className="p-1 rounded-lg border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Вернуть сохранённые каналы пресета"
            aria-label="Вернуть сохранённые каналы пресета"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Save Current Selection as New Preset */}
      {showSaveNewButton && (
        <button
          type="button"
          onClick={() => onOpenPresetsSheet('save')}
          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 transition-colors cursor-pointer select-none"
          title="Сохранить выбранные каналы как новую папку-пресет"
        >
          <FolderPlus className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>{isPresetDirty ? 'Как новый' : 'Сохранить список'}</span>
        </button>
      )}
    </div>
  );
};
