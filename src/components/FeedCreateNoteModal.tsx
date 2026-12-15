import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Note,
  PendingPosterItem,
  getDefaultDateTimeLocal,
  fromDateTimeLocalInput,
  slugsMatch,
} from '@lenta/shared';
import { useCreateNote, useFeedSources, queryKeys } from '../api/queries';
import { feedApi } from '../api/client';
import { FeedAppRuntimeMode } from '../utils/appMode';
import { FeedModeOption, resolveStreamPrivacy } from './toolbar/types';
import { useModalBackdrop } from '../hooks/useModalBackdrop';
import { useNotePresetAndLinkParser } from '../hooks/useNotePresetAndLinkParser';
import { markLocallyCreatedNote } from '../hooks/useFeedLiveEvents';
import { FeedAiDescriptionAssistant } from './FeedAiDescriptionAssistant';
import { NotePosterPicker } from './notes/NotePosterPicker';
import { FeedNotePresetBar } from './notes/FeedNotePresetBar';
import { YouTubeQuickImportBar } from './notes/YouTubeQuickImportBar';
import { TimelineActorSelector } from './timeline/TimelineActorSelector';
import {
  isTimelineFeed,
  extractTimelineBoardSlug,
  TimelineActor,
  TIMELINE_ACTORS,
} from '../utils/timelineFeeds';
import {
  X,
  PlusCircle,
  Check,
  Calendar,
  Hash,
  Link as LinkIcon,
  User,
  Radio,
  FileText,
  Lock,
  Globe,
  Pin,
  CalendarRange,
  Film,
  AtSign,
  CheckCircle2,
} from 'lucide-react';

export interface FeedCreateNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultFeedId?: string;
  defaultFeedSlug?: string;
  activeStreamSource?: string;
  activeStreamMode?: FeedModeOption | null;
  defaultDate?: string;
  appMode?: FeedAppRuntimeMode;
  notesPrivacy?: 'all' | 'public' | 'private';
  initialSourceLink?: string | null;
  onCreated?: (newNote: Note) => void;
}

const NOTE_TYPES = [
  { value: 'SINGLE', label: 'Точечная заметка (SINGLE)', icon: Pin },
  { value: 'EVENT', label: 'Событие календаря (EVENT)', icon: Calendar },
  { value: 'PERIOD', label: 'Временной отрезок (PERIOD)', icon: CalendarRange },
  { value: 'FILM_RELEASE', label: 'Релиз / Премьера (FILM_RELEASE)', icon: Film },
  { value: 'MENTION', label: 'Упоминание (MENTION)', icon: AtSign },
  { value: 'DONE', label: 'Выполненная цель (DONE)', icon: CheckCircle2 },
] as const;

const EMPTY_FEEDS: any[] = [];

export const FeedCreateNoteModal: React.FC<FeedCreateNoteModalProps> = ({
  isOpen,
  onClose,
  defaultFeedId,
  defaultFeedSlug,
  activeStreamSource,
  activeStreamMode,
  defaultDate,
  appMode = 'dev',
  notesPrivacy,
  initialSourceLink,
  onCreated,
}) => {
  const queryClient = useQueryClient();
  const { data: feeds = EMPTY_FEEDS } = useFeedSources();
  const createNoteMutation = useCreateNote();
  const { backdropProps } = useModalBackdrop(onClose);

  const findTargetFeed = React.useCallback(() => {
    if (feeds.length === 0) return undefined;

    // 1. Direct Feed ID match
    if (defaultFeedId) {
      const byId = feeds.find((f) => f.id === defaultFeedId);
      if (byId) return byId;
    }

    const normalizeSlug = (s: string) => s.toLowerCase().trim().replace(/-/g, '_');

    // 2. Default Feed Slug: exact match first, normalized fallback second
    if (defaultFeedSlug) {
      const exact = feeds.find((f) => f.slug === defaultFeedSlug);
      if (exact) return exact;
      const normalized = feeds.find((f) => normalizeSlug(f.slug) === normalizeSlug(defaultFeedSlug));
      if (normalized) return normalized;
    }

    // 3. Active Stream Source: exact match first, normalized fallback second
    if (
      activeStreamSource &&
      activeStreamSource !== 'all' &&
      activeStreamSource !== 'private_feeds' &&
      activeStreamSource !== 'telegram'
    ) {
      const exact = feeds.find((f) => f.slug === activeStreamSource);
      if (exact) return exact;
      const normalized = feeds.find((f) => normalizeSlug(f.slug) === normalizeSlug(activeStreamSource));
      if (normalized) return normalized;
    }

    // 4. Single Feed Slug in active stream mode
    if (activeStreamMode?.filterConfig?.feedSlugs && activeStreamMode.filterConfig.feedSlugs.length === 1) {
      const singleSlug = activeStreamMode.filterConfig.feedSlugs[0];
      const exact = feeds.find((f) => f.slug === singleSlug);
      if (exact) return exact;
      const normalized = feeds.find((f) => normalizeSlug(f.slug) === normalizeSlug(singleSlug));
      if (normalized) return normalized;
    }

    return undefined;
  }, [feeds, defaultFeedId, defaultFeedSlug, activeStreamSource, activeStreamMode]);

  const resolveDefaultPrivacy = (): 'private' | 'public' => {
    if (appMode === 'staging' || appMode === 'public') return 'public';
    const matched = findTargetFeed();
    if (matched?.privacy === 'public') return 'public';
    if (matched?.privacy === 'private') return 'private';
    if (activeStreamMode) {
      const streamPriv = resolveStreamPrivacy(activeStreamMode);
      if (streamPriv === 'public' && activeStreamMode.id !== 'all') return 'public';
      if (streamPriv === 'private') return 'private';
    }
    if (notesPrivacy === 'public') return 'public';
    return 'private';
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [summary, setSummary] = useState('');
  const [author, setAuthor] = useState('Admin');
  const [selectedActor, setSelectedActor] = useState<TimelineActor | null>(null);
  const [sourceLink, setSourceLink] = useState('');
  const [hashtagsStr, setHashtagsStr] = useState('');
  const [type, setType] = useState<'SINGLE' | 'PERIOD' | 'EVENT' | 'FILM_RELEASE' | 'MENTION' | 'DONE'>('SINGLE');
  const [feedId, setFeedId] = useState<string>('');
  const [startDate, setStartDate] = useState(() => getDefaultDateTimeLocal(defaultDate));
  const [endDate, setEndDate] = useState('');
  const [targetPrivacy, setTargetPrivacy] = useState<'private' | 'public'>(resolveDefaultPrivacy);
  const [targetStatus, setTargetStatus] = useState<'DRAFT' | 'PUBLISHED'>(() =>
    appMode === 'staging' ? 'DRAFT' : 'PUBLISHED'
  );
  const [pendingPosters, setPendingPosters] = useState<PendingPosterItem[]>([]);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Initialize or reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setDescription('');
      setSummary('');
      setAuthor('Admin');
      setSelectedActor(null);
      setSourceLink(initialSourceLink || '');
      setHashtagsStr('');
      setType('SINGLE');
      setStartDate(getDefaultDateTimeLocal(defaultDate));
      setEndDate('');
      setTargetStatus(appMode === 'staging' ? 'DRAFT' : 'PUBLISHED');
      setPendingPosters([]);
      setFeedback(null);
      const matched = findTargetFeed();
      setFeedId(matched ? matched.id : '');
      if (matched && appMode !== 'staging' && appMode !== 'public' && matched.privacy) {
        setTargetPrivacy(matched.privacy === 'public' ? 'public' : 'private');
      } else {
        setTargetPrivacy(resolveDefaultPrivacy());
      }
    }
  }, [isOpen, defaultDate, appMode, notesPrivacy, initialSourceLink, findTargetFeed]);

  const {
    macros,
    activeTemplateId,
    activeMacroId,
    presetFolderPath,
    youtubeUrlInput,
    setYoutubeUrlInput,
    parsedPreview,
    isParsingLink,
    linkParseError,
    applyTemplate,
    applyMacro,
    parseAndApplyLink,
    handleTitlePaste,
    handleSourceLinkPaste,
    isYouTubeMode,
  } = useNotePresetAndLinkParser({
    isOpen,
    initialSourceLink,
    title,
    setTitle,
    description,
    setDescription,
    summary,
    setSummary,
    author,
    setAuthor,
    sourceLink,
    setSourceLink,
    setHashtagsStr,
    setType,
    setFeedId,
    setPendingPosters,
  });

  // Pre-select feed once feeds load asynchronously if not already set
  useEffect(() => {
    if (!isOpen || feeds.length === 0) return;

    setFeedId((prev) => {
      if (prev) return prev;
      const matched = findTargetFeed();
      if (matched) {
        if (appMode !== 'staging' && appMode !== 'public' && matched.privacy) {
          setTargetPrivacy(matched.privacy === 'public' ? 'public' : 'private');
        }
        return matched.id;
      }
      return prev;
    });
  }, [isOpen, feeds, findTargetFeed, appMode]);

  const selectedFeed = feeds.find((f) => f.id === feedId);
  const isTimeline = Boolean(
    isTimelineFeed(selectedFeed) ||
      (!feedId &&
        defaultFeedSlug &&
        (slugsMatch(defaultFeedSlug, 'the_lemon_team') || slugsMatch(defaultFeedSlug, 'the-lemon-team'))) ||
      (!feedId &&
        activeStreamSource &&
        (slugsMatch(activeStreamSource, 'the_lemon_team') || slugsMatch(activeStreamSource, 'the-lemon-team')))
  );
  const timelineBoardSlug = extractTimelineBoardSlug(selectedFeed);

  useEffect(() => {
    if (isTimeline && selectedActor === null && (author === 'Admin' || author === '')) {
      setSelectedActor(TIMELINE_ACTORS[0]);
      setAuthor(TIMELINE_ACTORS[0].name);
    }
  }, [isTimeline, feedId]);

  const handleSelectActor = (actor: TimelineActor | null) => {
    setSelectedActor(actor);
    if (actor) {
      setAuthor(actor.name);
    } else {
      setAuthor('Admin');
    }
  };

  // Escape key handler complying with AGENTS.md rule 7
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFeedback({ text: 'Укажите заголовок записи', type: 'error' });
      return;
    }

    try {
      const hashtags = hashtagsStr
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);

      // If creating a note inside a custom workspace stream without a dedicated feedId selected,
      // automatically attach the stream's primary tag or slug so the note appears in the stream immediately
      if (!feedId && activeStreamMode && !activeStreamMode.isBuiltin) {
        const cfgTags = activeStreamMode.filterConfig?.tags;
        const autoTag =
          cfgTags && cfgTags.length > 0
            ? cfgTags[0].replace(/^#/, '').trim().toLowerCase()
            : activeStreamMode.id.toLowerCase().trim();
        if (autoTag && !hashtags.some((h) => h.toLowerCase() === autoTag)) {
          hashtags.push(autoTag);
        }
      }

      const resolvedFolderPath =
        presetFolderPath ||
        (!feedId && activeStreamMode?.filterConfig?.folderPaths && activeStreamMode.filterConfig.folderPaths.length > 0
          ? activeStreamMode.filterConfig.folderPaths[0]
          : undefined);

      const resolvedStartDate = fromDateTimeLocalInput(startDate, true)!;

      const resolvedMetadata = selectedActor
        ? {
            actorId: selectedActor.id,
            actorName: selectedActor.name,
            actorAvatar: selectedActor.avatar,
            actorAccent: selectedActor.accent,
            actorTitle: selectedActor.title,
            boardMode: 'TIMELINE',
            boardSlug: timelineBoardSlug,
            lemonUniverseKind: 'TimelineNote',
            origin: 'NEURON_PARTY',
          }
        : undefined;

      const newNote = await createNoteMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        summary: summary.trim() || undefined,
        type,
        feedId: feedId || undefined,
        folderPath: resolvedFolderPath,
        startDate: resolvedStartDate,
        endDate: type === 'PERIOD' && endDate ? fromDateTimeLocalInput(endDate) : undefined,
        privacy: targetPrivacy,
        status: targetStatus,
        author: author.trim() || undefined,
        curator: author.trim() || undefined,
        sourceLink: sourceLink.trim() || undefined,
        hashtags: hashtags.length > 0 ? hashtags : undefined,
        publishAt: targetStatus === 'PUBLISHED' ? resolvedStartDate : null,
        metadata: resolvedMetadata,
      });

      if (newNote?.id) {
        markLocallyCreatedNote(newNote.id);
      }

      // Attach pending posters if selected during creation
      let finalNote = newNote;
      if (pendingPosters.length > 0) {
        try {
          const webItems = pendingPosters
            .filter((p) => !p.file && p.url.startsWith('http'))
            .map((p) => ({
              url: p.url,
              caption: p.title,
              alt: p.title,
              isMain: p.isMain,
            }));

          let attachedImages = finalNote.images || [];

          if (webItems.length > 0) {
            attachedImages = await feedApi.attachImagesFromUrls(newNote.id, webItems);
          }

          const localFiles = pendingPosters
            .filter((p) => Boolean(p.file))
            .map((p) => p.file as File);

          if (localFiles.length > 0) {
            attachedImages = await feedApi.uploadImages(newNote.id, localFiles);
          }

          finalNote = { ...finalNote, images: attachedImages };

          // Immediately update active stream cache in-place and invalidate queries after images are persisted
          queryClient.setQueriesData<any>({ queryKey: ['feed', 'stream'] }, (oldData: any) => {
            if (!oldData || !Array.isArray(oldData.pages)) return oldData;
            return {
              ...oldData,
              pages: oldData.pages.map((page: any) => ({
                ...page,
                items: (page.items || []).map((item: any) =>
                  item.id === newNote.id ? { ...item, ...finalNote, images: attachedImages } : item
                ),
              })),
            };
          });
          void Promise.all([
            queryClient.invalidateQueries({ queryKey: ['feed', 'stream'] }),
            queryClient.invalidateQueries({ queryKey: ['feed', 'notes'] }),
            queryClient.invalidateQueries({ queryKey: queryKeys.noteDetail(newNote.id) }),
          ]);
        } catch (e) {
          console.warn('[FeedCreateNoteModal] Could not attach posters:', e);
        }
      }

      setFeedback({ text: 'Запись успешно создана!', type: 'success' });
      if (onCreated) onCreated(finalNote);

      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Ошибка создания записи';
      setFeedback({ text: String(msg), type: 'error' });
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      style={{ zIndex: 10000 }}
      {...backdropProps}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[96dvh] sm:max-h-[92vh] bg-white dark:bg-[#17212b] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <PlusCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-none">
                Новая запись в ленту
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Добавление хронологической записи или новости
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 touch-scroll">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
              }`}
            >
              {feedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <X className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Note Presets & Quick-Add Macros */}
          <FeedNotePresetBar
            activeTemplateId={activeTemplateId}
            activeMacroId={activeMacroId}
            macros={macros}
            onSelectTemplate={applyTemplate}
            onSelectMacro={applyMacro}
          />

          {/* YouTube Quick Import & Link Metadata Parser */}
          {isYouTubeMode && (
            <YouTubeQuickImportBar
              urlValue={youtubeUrlInput}
              onUrlChange={setYoutubeUrlInput}
              onParseUrl={parseAndApplyLink}
              isParsing={isParsingLink}
              parseError={linkParseError}
              parsedPreview={parsedPreview}
            />
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Заголовок <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onPaste={handleTitlePaste}
              placeholder="Введите заголовок события или статьи..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Posters & Media */}
          <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-[#121923]">
            <NotePosterPicker
              noteTitle={title}
              pendingPosters={pendingPosters}
              onPendingPostersChange={setPendingPosters}
            />
          </div>

          {/* Type & Feed Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Тип записи
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                {NOTE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#2481cc]" />
                <span>Лента / Поток</span>
              </label>
              <select
                value={feedId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setFeedId(nextId);
                  if (nextId && appMode !== 'staging' && appMode !== 'public') {
                    const selectedFeed = feeds.find((f) => f.id === nextId);
                    if (selectedFeed?.privacy) {
                      setTargetPrivacy(selectedFeed.privacy === 'public' ? 'public' : 'private');
                    }
                  }
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="">Без ленты (общий поток)</option>
                {feeds.map((f) => {
                  const isLigature = f.icon && /^[a-z0-9_-]+$/i.test(f.icon.trim());
                  const displayIcon = !f.icon || isLigature ? (f.privacy === 'private' ? '🔒' : '📁') : f.icon;
                  return (
                    <option key={f.id} value={f.id}>
                      {displayIcon} {f.title} ({f.slug})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Date & Privacy Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-[1.25fr_1fr_1fr] gap-3">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-500" />
                  <span>Дата и время события</span>
                </label>
                <button
                  type="button"
                  onClick={() => setStartDate(getDefaultDateTimeLocal())}
                  className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  title="Установить текущую дату и время"
                >
                  Сейчас
                </button>
              </div>
              <input
                type="datetime-local"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-w-0 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 [color-scheme:light] dark:[color-scheme:dark]"
              />
            </div>

            {/* Binary Privacy Toggle */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Контур приватности
              </label>
              <div className="flex rounded-xl bg-slate-100 dark:bg-[#121922] p-0.5 border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setTargetPrivacy('private')}
                  className={`flex-1 flex items-center justify-center gap-1 py-1 rounded-lg text-xs font-medium transition-colors ${
                    targetPrivacy === 'private'
                      ? 'bg-white dark:bg-[#202b38] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Lock className="w-3 h-3 text-amber-500" />
                  <span>Private</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetPrivacy('public')}
                  className={`flex-1 flex items-center justify-center gap-1 py-1 rounded-lg text-xs font-medium transition-colors ${
                    targetPrivacy === 'public'
                      ? 'bg-white dark:bg-[#202b38] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Globe className="w-3 h-3 text-emerald-500" />
                  <span>Public</span>
                </button>
              </div>
            </div>

            {/* Status Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Статус
              </label>
              <select
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value as any)}
                className="w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="PUBLISHED">Опубликовано (PUBLISHED)</option>
                <option value="DRAFT">Черновик (DRAFT)</option>
              </select>
            </div>
          </div>

          {/* Author & Source Link */}
          {isTimeline ? (
            <div className="space-y-3">
              <TimelineActorSelector
                selectedActorId={selectedActor ? selectedActor.id : 'custom'}
                onSelectActor={handleSelectActor}
                customAuthor={author}
                onCustomAuthorChange={setAuthor}
                boardSlug={timelineBoardSlug}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-500" />
                  <span>Ссылка на первоисточник</span>
                </label>
                <input
                  type="url"
                  value={sourceLink}
                  onChange={(e) => setSourceLink(e.target.value)}
                  onPaste={handleSourceLinkPaste}
                  placeholder="https://..."
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Автор / Куратор</span>
                </label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Имя автора..."
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-500" />
                  <span>Ссылка на первоисточник</span>
                </label>
                <input
                  type="url"
                  value={sourceLink}
                  onChange={(e) => setSourceLink(e.target.value)}
                  onPaste={handleSourceLinkPaste}
                  placeholder="https://..."
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}

          {/* Hashtags */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-indigo-400" />
              <span>Теги / Хэштеги</span>
            </label>
            <input
              type="text"
              value={hashtagsStr}
              onChange={(e) => setHashtagsStr(e.target.value)}
              placeholder="#технологии #ai #новости"
              className="w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Summary / Lead */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-amber-500" />
              <span>Краткий анонс / Лид (Summary)</span>
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Короткая выжимка или анонс события для карточки ленты..."
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          {/* Full Content / Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Основной текст заметки (Markdown)
            </label>

            <FeedAiDescriptionAssistant
              title={title}
              eventDate={startDate}
              noteType={type}
              category={feeds.find((f) => f.id === feedId)?.title || undefined}
              currentDescription={description}
              onDescriptionGenerated={setDescription}
              onSummaryGenerated={(newSum) => {
                setSummary((prev) => (prev.trim() ? prev : newSum));
              }}
              onHashtagsSuggested={(newTags) => {
                setHashtagsStr((prev) => {
                  const existing = prev
                    .split(/[,\s]+/)
                    .map((h) => h.trim().replace(/^#/, ''))
                    .filter(Boolean);
                  const combined = Array.from(new Set([...existing, ...newTags.map((t) => t.replace(/^#/, ''))]));
                  return combined.map((h) => `#${h}`).join(' ');
                });
              }}
            />

            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Подробный текст записи, разметка Markdown, списки или цитаты..."
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#121922] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 resize-y"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200/80 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={createNoteMutation.isPending}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={createNoteMutation.isPending}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{createNoteMutation.isPending ? 'Создание...' : 'Создать запись'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
