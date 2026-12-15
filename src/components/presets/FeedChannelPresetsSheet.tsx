import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { slugsMatch } from '@lenta/shared';
import {
  ArrowRight,
  Check,
  Folder,
  FolderPlus,
  Pencil,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { UnifiedFeedTab } from '../../adapters/feeds/types';
import {
  CHANNEL_PRESET_EMOJIS,
  ChannelPreset,
  normalizeFeedSlugList,
  sameFeedSlugSet,
} from '../../utils/channelPresets';
import { SymbolIcon } from '../common/SymbolIcon';
import { useModalBackdrop } from '../../hooks/useModalBackdrop';

export interface PresetChannelOption {
  slug: string;
  title: string;
  emoji?: string | null;
  count?: number;
  privacy?: string;
  inCurrentStream?: boolean;
}

export interface FeedChannelPresetsSheetProps {
  isOpen: boolean;
  initialMode?: 'browse' | 'save';
  onClose: () => void;
  presets: ChannelPreset[];
  activePreset: ChannelPreset | null;
  selectedFeedSlugs: string[];
  activeTabs: UnifiedFeedTab[];
  allAvailableFeeds: Array<{
    id: string;
    slug: string;
    title: string;
    privacy?: string;
    icon?: string | null;
    count?: number;
  }>;
  isPublicMode?: boolean;
  onApplySlugs: (slugs: string[], options?: { presetId?: string | null; keepActivePreset?: boolean }) => void;
  onCreatePreset: (input: { name: string; emoji?: string; feedSlugs: string[] }) => ChannelPreset | null;
  onResavePreset: (
    presetId: string,
    newSlugs: string[],
    patch?: { name?: string; emoji?: string }
  ) => ChannelPreset | null;
  onDeletePreset: (presetId: string) => void;
}

type FilterTab = 'all' | 'selected' | 'stream' | 'private';

export const FeedChannelPresetsSheet: React.FC<FeedChannelPresetsSheetProps> = ({
  isOpen,
  initialMode = 'browse',
  onClose,
  presets,
  activePreset,
  selectedFeedSlugs,
  activeTabs,
  allAvailableFeeds,
  isPublicMode = false,
  onApplySlugs,
  onCreatePreset,
  onResavePreset,
  onDeletePreset,
}) => {
  const { backdropProps } = useModalBackdrop(onClose);

  const [draftSlugs, setDraftSlugs] = useState<string[]>(() => normalizeFeedSlugList(selectedFeedSlugs));
  const [editingPresetId, setEditingPresetId] = useState<string | null>(activePreset?.id || null);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline save / rename form
  const [formMode, setFormMode] = useState<'none' | 'create' | 'edit'>('none');
  const [presetName, setPresetName] = useState('');
  const [presetEmoji, setPresetEmoji] = useState('📁');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const normalized = normalizeFeedSlugList(selectedFeedSlugs);
    setDraftSlugs(normalized);
    setEditingPresetId(activePreset?.id || null);
    setFilterTab('all');
    setSearchQuery('');
    setFeedbackMsg(null);
    if (initialMode === 'save' && normalized.length > 0) {
      setFormMode('create');
      setPresetName('');
      setPresetEmoji('📁');
    } else {
      setFormMode('none');
      setPresetName('');
      setPresetEmoji('📁');
    }
  }, [isOpen, initialMode, selectedFeedSlugs, activePreset?.id]);

  // AGENTS.md §7: Escape key listener with reliable cleanup
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const timer = window.setTimeout(() => setFeedbackMsg(null), 2200);
    return () => window.clearTimeout(timer);
  }, [feedbackMsg]);

  // Combine active stream tabs + all available DB feeds (deduplicated)
  const channelOptions = useMemo<PresetChannelOption[]>(() => {
    const list: PresetChannelOption[] = [];
    const seen = new Set<string>();

    const addOption = (opt: PresetChannelOption) => {
      const cleanSlug = opt.slug.trim();
      if (!cleanSlug || cleanSlug === 'all' || cleanSlug === 'general') return;
      if (isPublicMode && opt.privacy === 'private') return;
      const existing = list.find((item) => item.slug === cleanSlug || slugsMatch(item.slug, cleanSlug));
      if (existing) {
        if (opt.inCurrentStream) existing.inCurrentStream = true;
        if ((opt.count || 0) > (existing.count || 0)) existing.count = opt.count;
        return;
      }
      seen.add(cleanSlug.toLowerCase());
      list.push({ ...opt, slug: cleanSlug });
    };

    for (const tab of activeTabs) {
      addOption({
        slug: tab.slug,
        title: tab.title,
        emoji: tab.emoji,
        count: tab.count,
        inCurrentStream: true,
      });
    }
    for (const feed of allAvailableFeeds) {
      addOption({
        slug: feed.slug,
        title: feed.title,
        emoji: feed.icon || '📁',
        count: feed.count,
        privacy: feed.privacy,
        inCurrentStream: false,
      });
    }

    return list;
  }, [activeTabs, allAvailableFeeds, isPublicMode]);

  const hasStreamSubset = useMemo(
    () => channelOptions.some((c) => c.inCurrentStream) && channelOptions.some((c) => !c.inCurrentStream),
    [channelOptions]
  );

  const hasPrivateFeeds = useMemo(
    () => !isPublicMode && channelOptions.some((c) => c.privacy === 'private'),
    [channelOptions, isPublicMode]
  );

  const isSlugSelected = (slug: string) =>
    draftSlugs.some((s) => s === slug || slugsMatch(s, slug));

  const visibleChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return channelOptions.filter((ch) => {
      if (filterTab === 'selected' && !isSlugSelected(ch.slug)) return false;
      if (filterTab === 'stream' && !ch.inCurrentStream) return false;
      if (filterTab === 'private' && ch.privacy !== 'private') return false;
      if (q) {
        const matchTitle = ch.title.toLowerCase().includes(q);
        const matchSlug = ch.slug.toLowerCase().includes(q);
        if (!matchTitle && !matchSlug) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelOptions, filterTab, draftSlugs, searchQuery]);

  const editingPreset = useMemo(
    () => (editingPresetId ? presets.find((p) => p.id === editingPresetId) || null : null),
    [editingPresetId, presets]
  );

  const isEditingPresetDirty = useMemo(() => {
    if (!editingPreset || draftSlugs.length === 0) return false;
    return !sameFeedSlugSet(draftSlugs, editingPreset.feedSlugs);
  }, [editingPreset, draftSlugs]);

  const allVisibleSelected = useMemo(() => {
    if (visibleChannels.length === 0) return false;
    return visibleChannels.every((c) => isSlugSelected(c.slug));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleChannels, draftSlugs]);

  if (!isOpen) return null;

  const toggleDraftSlug = (slug: string) => {
    setDraftSlugs((prev) => {
      const exists = prev.some((s) => s === slug || slugsMatch(s, slug));
      if (exists) {
        return prev.filter((s) => !(s === slug || slugsMatch(s, slug)));
      }
      return normalizeFeedSlugList([...prev, slug]);
    });
  };

  const handleToggleVisibleGroup = () => {
    setDraftSlugs((prev) => {
      if (allVisibleSelected) {
        return prev.filter(
          (s) => !visibleChannels.some((c) => c.slug === s || slugsMatch(c.slug, s))
        );
      }
      return normalizeFeedSlugList([...prev, ...visibleChannels.map((c) => c.slug)]);
    });
  };

  const handlePickPresetIntoDraft = (preset: ChannelPreset) => {
    if (editingPresetId === preset.id && sameFeedSlugSet(draftSlugs, preset.feedSlugs)) {
      // Second tap on the already-loaded preset applies and closes immediately
      onApplySlugs(preset.feedSlugs, { presetId: preset.id });
      onClose();
      return;
    }
    setEditingPresetId(preset.id);
    setDraftSlugs([...preset.feedSlugs]);
    setFormMode('none');
  };

  const handleApplyPresetNow = (preset: ChannelPreset) => {
    onApplySlugs(preset.feedSlugs, { presetId: preset.id });
    onClose();
  };

  const handleStartEditPreset = (preset: ChannelPreset) => {
    setEditingPresetId(preset.id);
    setDraftSlugs([...preset.feedSlugs]);
    setPresetName(preset.name);
    setPresetEmoji(preset.emoji || '📁');
    setFormMode('edit');
  };

  const handleQuickResaveEditingPreset = () => {
    if (!editingPreset || draftSlugs.length === 0) return;
    const saved = onResavePreset(editingPreset.id, draftSlugs);
    if (saved) {
      setFeedbackMsg(`Папка «${saved.name}» обновлена (${saved.feedSlugs.length} кан.)`);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed || draftSlugs.length === 0) return;

    if (formMode === 'edit' && editingPreset) {
      const updated = onResavePreset(editingPreset.id, draftSlugs, {
        name: trimmed,
        emoji: presetEmoji,
      });
      if (updated) {
        setFormMode('none');
        setFeedbackMsg(`Папка «${updated.name}» сохранена`);
      }
      return;
    }

    const created = onCreatePreset({
      name: trimmed,
      emoji: presetEmoji,
      feedSlugs: draftSlugs,
    });
    if (created) {
      setEditingPresetId(created.id);
      setFormMode('none');
      setPresetName('');
      setFeedbackMsg(`Создана папка «${created.name}»`);
    }
  };

  const handleApplyDraft = () => {
    onApplySlugs(draftSlugs, {
      presetId: editingPreset && draftSlugs.length > 0 ? editingPreset.id : null,
      keepActivePreset: Boolean(editingPreset),
    });
    onClose();
  };

  const handleOpenSingleChannel = (slug: string) => {
    onApplySlugs([slug], { presetId: null });
    onClose();
  };

  const content = (
    <div
      className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      {...backdropProps}
      role="dialog"
      aria-modal="true"
      aria-label="Пресеты и выбор каналов"
    >
      <div
        className="w-full sm:max-w-xl h-[90vh] sm:h-auto sm:max-h-[86vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#17212b] border-t sm:border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/12 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
              <Folder className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Пресеты и выбор каналов
                </h2>
                {draftSlugs.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-semibold bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6]">
                    {draftSlugs.length}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Сохраняйте списки фидов как папки и переключайтесь в 1 клик
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Закрыть пресеты каналов"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Saved Preset Folders Section */}
        <div className="px-4 py-2.5 space-y-2 border-b border-slate-100 dark:border-white/[0.07] shrink-0 bg-slate-50/60 dark:bg-[#121a22]/60">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Мои папки-пресеты ({presets.length})
            </span>
            {feedbackMsg && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3 h-3" />
                <span>{feedbackMsg}</span>
              </span>
            )}
          </div>

          {presets.length === 0 ? (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 py-1">
              Выберите нужные каналы ниже и нажмите «Сохранить список», чтобы создать первую папку-пресет.
            </div>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 touch-scroll">
              {presets.map((preset) => {
                const isSelectedPreset = editingPresetId === preset.id;
                const matchesDraft = sameFeedSlugSet(preset.feedSlugs, draftSlugs);
                return (
                  <div
                    key={preset.id}
                    className={`inline-flex items-center rounded-xl border text-xs shrink-0 transition-colors ${
                      isSelectedPreset
                        ? 'bg-indigo-500/15 border-indigo-500/50 text-indigo-700 dark:text-indigo-200'
                        : matchesDraft
                        ? 'bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-200'
                        : 'bg-white dark:bg-[#18222d] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handlePickPresetIntoDraft(preset)}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 font-semibold cursor-pointer"
                      title="Загрузить каналы папки (повторный клик — сразу применить)"
                    >
                      <SymbolIcon icon={preset.emoji} fallback="📁" className="text-xs" />
                      <span className="max-w-[130px] truncate">{preset.name}</span>
                      <span className="text-[10px] font-mono opacity-75">
                        {preset.feedSlugs.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetNow(preset)}
                      className="p-1.5 text-[#2481cc] dark:text-[#64b5f6] hover:bg-[#2481cc]/10 rounded-lg cursor-pointer"
                      title={`Переключиться на «${preset.name}»`}
                      aria-label={`Переключиться на ${preset.name}`}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEditPreset(preset)}
                      className="p-1.5 opacity-60 hover:opacity-100 hover:text-amber-500 cursor-pointer"
                      title={`Переименовать или изменить «${preset.name}»`}
                      aria-label={`Редактировать ${preset.name}`}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePreset(preset.id);
                        if (editingPresetId === preset.id) {
                          setEditingPresetId(null);
                          if (formMode === 'edit') setFormMode('none');
                        }
                      }}
                      className="pr-2 pl-1 py-1.5 opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                      title={`Удалить папку «${preset.name}»`}
                      aria-label={`Удалить пресет ${preset.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Re-save Banner when editing preset's channels changed */}
          {editingPreset && isEditingPresetDirty && (
            <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-amber-900 dark:text-amber-200 font-medium">
                Каналы папки <strong>«{editingPreset.name}»</strong> изменены (
                {editingPreset.feedSlugs.length} → {draftSlugs.length})
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleQuickResaveEditingPreset}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>Пересохранить</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPresetName('');
                    setPresetEmoji('📁');
                    setFormMode('create');
                  }}
                  className="px-2 py-1 rounded-lg bg-white/80 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                >
                  Как новый
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Search & Filter Controls */}
        <div className="px-4 py-2.5 space-y-2 border-b border-slate-100 dark:border-white/[0.06] shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Поиск среди ${channelOptions.length} каналов...`}
              className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2481cc]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Очистить поиск каналов"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                  filterTab === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                }`}
              >
                Все ({channelOptions.length})
              </button>
              {draftSlugs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterTab('selected')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                    filterTab === 'selected'
                      ? 'bg-[#2481cc] text-white'
                      : 'bg-[#2481cc]/15 text-[#2481cc] dark:text-[#64b5f6]'
                  }`}
                >
                  Выбрано ({draftSlugs.length})
                </button>
              )}
              {hasStreamSubset && (
                <button
                  type="button"
                  onClick={() => setFilterTab('stream')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                    filterTab === 'stream'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Текущий поток
                </button>
              )}
              {hasPrivateFeeds && (
                <button
                  type="button"
                  onClick={() => setFilterTab('private')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                    filterTab === 'private'
                      ? 'bg-purple-600 text-white'
                      : 'bg-purple-500/12 text-purple-700 dark:text-purple-300'
                  }`}
                >
                  Приватные
                </button>
              )}
            </div>

            {visibleChannels.length > 0 && (
              <button
                type="button"
                onClick={handleToggleVisibleGroup}
                className="text-[11px] font-semibold text-[#2481cc] dark:text-[#64b5f6] shrink-0 cursor-pointer"
              >
                {allVisibleSelected ? 'Снять все' : 'Выбрать все'}
              </button>
            )}
          </div>
        </div>

        {/* Channels Multi-Select List */}
        <div className="flex-1 overflow-y-auto touch-scroll px-3 py-2 space-y-1.5 min-h-[180px]">
          {visibleChannels.map((ch) => {
            const checked = isSlugSelected(ch.slug);
            return (
              <div
                key={ch.slug}
                onClick={() => toggleDraftSlug(ch.slug)}
                role="checkbox"
                aria-checked={checked}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    toggleDraftSlug(ch.slug);
                  }
                }}
                className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors cursor-pointer select-none ${
                  checked
                    ? 'bg-[#2481cc]/10 border-[#2481cc]/45'
                    : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-[#2481cc] border-[#2481cc] text-white'
                        : 'border-slate-300 dark:border-white/25 bg-white dark:bg-[#0e1621]'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <SymbolIcon icon={ch.emoji} fallback="📁" className="text-xs shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {ch.title}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span className="truncate">{ch.slug}</span>
                      {typeof ch.count === 'number' && ch.count > 0 && (
                        <>
                          <span>·</span>
                          <span>{ch.count}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1-tap open ONLY this channel */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenSingleChannel(ch.slug);
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-[#2481cc] hover:bg-slate-200/70 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                  title={`Открыть только «${ch.title}»`}
                  aria-label={`Открыть только ${ch.title}`}
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}

          {visibleChannels.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Каналы не найдены
            </div>
          )}
        </div>

        {/* Inline Save / Edit Preset Folder Form */}
        {formMode !== 'none' && draftSlugs.length > 0 && (
          <form
            onSubmit={handleSubmitForm}
            className="px-4 py-2.5 border-t border-slate-200/80 dark:border-white/10 bg-indigo-500/8 dark:bg-indigo-500/12 space-y-2 shrink-0"
          >
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {CHANNEL_PRESET_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setPresetEmoji(em)}
                  className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    presetEmoji === em
                      ? 'bg-indigo-500/25 border border-indigo-500'
                      : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder={
                  formMode === 'edit'
                    ? 'Новое название папки...'
                    : 'Название папки-пресета (напр. AI + Хабр)'
                }
                autoFocus
                maxLength={36}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1621] border border-indigo-500/40 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!presetName.trim()}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40 shrink-0 cursor-pointer"
              >
                {formMode === 'edit' ? 'Обновить' : 'Сохранить'}
              </button>
              <button
                type="button"
                onClick={() => setFormMode('none')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Отменить сохранение"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Sticky Footer Actions */}
        <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-[#121a22] flex items-center gap-2 shrink-0">
          {draftSlugs.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftSlugs([]);
                  setEditingPresetId(null);
                  setFormMode('none');
                  if (filterTab === 'selected') setFilterTab('all');
                }}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                title="Сбросить выбор каналов"
                aria-label="Сбросить выбор каналов"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {editingPreset && isEditingPresetDirty ? (
                <button
                  type="button"
                  onClick={handleQuickResaveEditingPreset}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shrink-0 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Пересохранить</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (formMode === 'create') {
                      setFormMode('none');
                    } else {
                      setPresetName('');
                      setPresetEmoji('📁');
                      setFormMode('create');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border shrink-0 transition-colors cursor-pointer ${
                    formMode === 'create'
                      ? 'bg-indigo-500/15 border-indigo-500/50 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-indigo-500/40'
                  }`}
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Сохранить список</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleApplyDraft}
            className="flex-1 py-2.5 rounded-xl bg-[#2481cc] hover:bg-[#1c6bad] active:bg-[#195f9a] text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
          >
            {draftSlugs.length > 0
              ? `Применить (${draftSlugs.length})`
              : 'Показать все каналы'}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
