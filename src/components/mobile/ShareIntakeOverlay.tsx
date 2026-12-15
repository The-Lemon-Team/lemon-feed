import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Share2,
  X,
  ExternalLink,
  RefreshCw,
  SlidersHorizontal,
  ArrowRightLeft,
  Wifi,
} from 'lucide-react';
import { Feed, Stream } from '@lenta/shared';
import {
  ShareIntakeState,
  getFeedsForStream,
} from '../../hooks/useIncomingShareTarget';
import { buildShareFallbackTitle } from '../../platform/shareIntent';

export interface ShareIntakeOverlayProps {
  intake: ShareIntakeState;
  streams: Stream[];
  allFeeds: Feed[];
  isMovingNote?: boolean;
  onDismiss: () => void;
  onConfirmSave: (options: {
    streamSlug: string;
    feedId: string | null;
    customTitle?: string;
    extraHashtags?: string[];
  }) => void;
  onRetry: () => void;
  onMoveNote: (noteId: string, streamSlug: string, feedId: string | null) => void;
  onOpenNote?: (noteId: string) => void;
  onOpenSettings?: (tab?: 'network' | 'share') => void;
}

export const ShareIntakeOverlay: React.FC<ShareIntakeOverlayProps> = ({
  intake,
  streams,
  allFeeds,
  isMovingNote = false,
  onDismiss,
  onConfirmSave,
  onRetry,
  onMoveNote,
  onOpenNote,
  onOpenSettings,
}) => {
  const [selectedStreamSlug, setSelectedStreamSlug] = useState<string>('');
  const [selectedFeedId, setSelectedFeedId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [extraTags, setExtraTags] = useState<string>('');
  const [showMovePicker, setShowMovePicker] = useState(false);

  const selectableStreams = useMemo(
    () => streams.filter((s) => s.slug !== 'telegram' && s.slug !== 'watchers'),
    [streams],
  );

  const activeStreamSlug =
    intake.status !== 'idle'
      ? selectedStreamSlug || intake.destination.streamSlug
      : '';

  const activeStream = useMemo(
    () => selectableStreams.find((s) => s.slug === activeStreamSlug),
    [selectableStreams, activeStreamSlug],
  );

  const availableFeeds = useMemo(
    () => getFeedsForStream(activeStream, allFeeds),
    [activeStream, allFeeds],
  );

  const activeFeedId =
    intake.status !== 'idle'
      ? selectedFeedId || intake.destination.feedId || availableFeeds[0]?.id || ''
      : '';

  if (intake.status === 'idle') return null;

  const hostname = (() => {
    try {
      return new URL(intake.payload.url).hostname.replace(/^www\./i, '');
    } catch {
      return intake.payload.url;
    }
  })();

  const handleStreamSelect = (slug: string) => {
    setSelectedStreamSlug(slug);
    const st = selectableStreams.find((s) => s.slug === slug);
    const feeds = getFeedsForStream(st, allFeeds);
    setSelectedFeedId(feeds[0]?.id || '');
  };

  return (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:bottom-5 sm:left-auto sm:right-5 sm:w-[420px] z-50 animate-fade-in">
      <div className="rounded-2xl bg-white/98 dark:bg-[#172230]/98 backdrop-blur-xl border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            {intake.status === 'saving' && (
              <Loader2 className="w-4 h-4 text-[#2481cc] animate-spin shrink-0" />
            )}
            {intake.status === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            )}
            {intake.status === 'error' && (
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            )}
            {intake.status === 'confirming' && (
              <Share2 className="w-4 h-4 text-[#2481cc] shrink-0" />
            )}
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {intake.status === 'saving'
                ? intake.stage === 'parsing'
                  ? 'Парсим ссылку...'
                  : intake.stage === 'cover'
                  ? 'Подтягиваем обложку...'
                  : 'Регистрируем новость...'
                : intake.status === 'success'
                ? 'Новость добавлена в стрим'
                : intake.status === 'error'
                ? 'Не удалось сохранить ссылку'
                : 'Сохранить ссылку в Lemon Feed'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowMovePicker(false);
              onDismiss();
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          {/* Saving Progress */}
          {intake.status === 'saving' && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                {hostname}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 break-all line-clamp-2">
                {intake.payload.url}
              </p>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#2481cc]/10 text-[#2481cc] dark:text-[#64b5f6]">
                <span>Стрим: {intake.destination.streamTitle}</span>
                {intake.destination.feedTitle && (
                  <span className="opacity-75">· {intake.destination.feedTitle}</span>
                )}
              </div>
            </div>
          )}

          {/* Confirming Mode (when autoSave is OFF) */}
          {intake.status === 'confirming' && (
            <div className="space-y-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 break-all line-clamp-2 bg-slate-50 dark:bg-white/5 px-2.5 py-1.5 rounded-lg">
                {intake.payload.url}
              </div>

              <div className="space-y-2">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Заголовок (необязательно — иначе распарсится автоматически)
                  </span>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder={buildShareFallbackTitle({
                      subject: intake.payload.subject,
                      rawText: intake.payload.rawText,
                      url: intake.payload.url,
                    })}
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Стрим
                    </span>
                    <select
                      value={activeStreamSlug}
                      onChange={(e) => handleStreamSelect(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    >
                      {selectableStreams.map((s) => (
                        <option key={s.id} value={s.slug}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Канал / Фид
                    </span>
                    <select
                      value={activeFeedId}
                      onChange={(e) => setSelectedFeedId(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    >
                      {availableFeeds.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.title}
                        </option>
                      ))}
                      {availableFeeds.length === 0 && <option value="">Без фида</option>}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Дополнительные хэштеги
                  </span>
                  <input
                    type="text"
                    value={extraTags}
                    onChange={(e) => setExtraTags(e.target.value)}
                    placeholder="#news #ai"
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onDismiss}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onConfirmSave({
                      streamSlug: activeStreamSlug,
                      feedId: activeFeedId || null,
                      customTitle: customTitle.trim() || undefined,
                      extraHashtags: extraTags
                        .split(/[,\s]+/)
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                  }
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  Сохранить в стрим
                </button>
              </div>
            </div>
          )}

          {/* Success State */}
          {intake.status === 'success' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                  {intake.note.title}
                </p>
                <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                    {intake.destination.streamTitle}
                  </span>
                  {intake.destination.feedTitle && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                      {intake.destination.feedTitle}
                    </span>
                  )}
                  {intake.coverAttached && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-[#2481cc] dark:text-[#64b5f6]">
                      + обложка
                    </span>
                  )}
                </div>
              </div>

              {showMovePicker && (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={activeStreamSlug}
                      onChange={(e) => handleStreamSelect(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#172230] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    >
                      {selectableStreams.map((s) => (
                        <option key={s.id} value={s.slug}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activeFeedId}
                      onChange={(e) => setSelectedFeedId(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#172230] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                    >
                      {availableFeeds.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={isMovingNote}
                    onClick={() => {
                      onMoveNote(intake.note.id, activeStreamSlug, activeFeedId || null);
                      setShowMovePicker(false);
                    }}
                    className="w-full py-1.5 rounded-lg bg-[#2481cc] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {isMovingNote ? 'Переносим...' : 'Перенести новость'}
                  </button>
                </div>
              )}

              <div className="flex items-center flex-wrap gap-2">
                {onOpenNote && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNote(intake.note.id);
                      onDismiss();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2481cc] hover:bg-[#1d6fb3] text-white text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Открыть</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStreamSlug(intake.destination.streamSlug);
                    setSelectedFeedId(intake.destination.feedId || '');
                    setShowMovePicker((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-medium"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Сменить стрим</span>
                </button>

                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSettings('share');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 text-xs"
                    title="Настроить стрим по умолчанию"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Error State */}
          {intake.status === 'error' && (
            <div className="space-y-3">
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                {intake.message}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 break-all line-clamp-2">
                Ссылка сохранена в очередь повтора: {intake.payload.url}
              </p>
              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2481cc] text-white text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Повторить</span>
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => onOpenSettings('network')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-medium"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    <span>Сеть LAN / Tailscale</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
