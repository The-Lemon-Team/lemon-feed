import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Wifi,
  Share2,
  Check,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import { Feed, Stream } from '@lenta/shared';
import {
  FEED_NETWORK_PRESETS,
  FeedCustomUrlsMap,
  FeedEndpointProbeResult,
  FeedNetworkMode,
  autoSelectReachableMode,
  loadFeedCustomUrls,
  loadFeedNetworkMode,
  probeFeedEndpoint,
  resolveMobileApiBaseUrl,
} from '../../platform/mobileEndpoint';
import { applyMobileNetworkConfig, getApiBaseUrl } from '../../api/client';
import {
  PendingShareQueueItem,
  ShareTargetConfig,
} from '../../platform/shareIntent';
import { getFeedsForStream } from '../../hooks/useIncomingShareTarget';

export interface MobileSettingsSheetProps {
  isOpen: boolean;
  initialTab?: 'network' | 'share';
  onClose: () => void;
  streams: Stream[];
  allFeeds: Feed[];
  shareConfig: ShareTargetConfig;
  onUpdateShareConfig: (patch: Partial<ShareTargetConfig>) => void;
  pendingQueue: PendingShareQueueItem[];
  onRetryQueue: () => void;
  onRemoveQueueItem: (url: string) => void;
  onTestShareUrl: (rawText: string, subject?: string) => boolean;
  onNetworkChanged?: () => void;
}

export const MobileSettingsSheet: React.FC<MobileSettingsSheetProps> = ({
  isOpen,
  initialTab = 'share',
  onClose,
  streams,
  allFeeds,
  shareConfig,
  onUpdateShareConfig,
  pendingQueue,
  onRetryQueue,
  onRemoveQueueItem,
  onTestShareUrl,
  onNetworkChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'network' | 'share'>(initialTab);
  const [networkMode, setNetworkMode] = useState<FeedNetworkMode>(() => loadFeedNetworkMode());
  const [customUrls, setCustomUrls] = useState<FeedCustomUrlsMap>(() => loadFeedCustomUrls());
  const [probes, setProbes] = useState<Partial<Record<FeedNetworkMode, FeedEndpointProbeResult>>>({});
  const [isProbing, setIsProbing] = useState(false);

  const [hashtagsInput, setHashtagsInput] = useState(shareConfig.defaultHashtags.join(' '));
  const [testUrlInput, setTestUrlInput] = useState('');
  const [testError, setTestError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setNetworkMode(loadFeedNetworkMode());
      setCustomUrls(loadFeedCustomUrls());
      setHashtagsInput(shareConfig.defaultHashtags.join(' '));
      setTestError(null);
    }
  }, [isOpen, initialTab, shareConfig.defaultHashtags]);

  const selectableStreams = useMemo(
    () => streams.filter((s) => s.slug !== 'telegram' && s.slug !== 'watchers'),
    [streams],
  );

  const currentStream = useMemo(
    () => selectableStreams.find((s) => s.slug === shareConfig.streamSlug),
    [selectableStreams, shareConfig.streamSlug],
  );

  const streamFeeds = useMemo(
    () => getFeedsForStream(currentStream, allFeeds),
    [currentStream, allFeeds],
  );

  if (!isOpen) return null;

  const runProbes = async (urls: FeedCustomUrlsMap = customUrls) => {
    setIsProbing(true);
    try {
      const [lanProbe, tsProbe] = await Promise.all([
        probeFeedEndpoint('lan', resolveMobileApiBaseUrl('lan', urls)),
        probeFeedEndpoint('tailscale', resolveMobileApiBaseUrl('tailscale', urls)),
      ]);
      setProbes({ lan: lanProbe, tailscale: tsProbe });
    } finally {
      setIsProbing(false);
    }
  };

  const handleSelectNetwork = (mode: FeedNetworkMode) => {
    setNetworkMode(mode);
    applyMobileNetworkConfig(mode, customUrls);
    onNetworkChanged?.();
  };

  const handleAutoDetect = async () => {
    setIsProbing(true);
    try {
      const res = await autoSelectReachableMode(networkMode, customUrls);
      setNetworkMode(res.mode);
      setProbes((prev) => ({ ...prev, [res.mode]: res.probe }));
      applyMobileNetworkConfig(res.mode, customUrls);
      onNetworkChanged?.();
    } finally {
      setIsProbing(false);
    }
  };

  const handleCustomUrlChange = (mode: FeedNetworkMode, value: string) => {
    const next = { ...customUrls, [mode]: value };
    setCustomUrls(next);
    if (mode === networkMode) {
      applyMobileNetworkConfig(mode, next);
      onNetworkChanged?.();
    }
  };

  const handleSelectStream = (slug: string) => {
    const st = selectableStreams.find((s) => s.slug === slug);
    const feeds = getFeedsForStream(st, allFeeds);
    const firstFeed = feeds[0] || null;
    onUpdateShareConfig({
      streamSlug: slug,
      streamTitle: st?.title || slug,
      feedId: firstFeed?.id || null,
      feedSlug: firstFeed?.slug || null,
      feedTitle: firstFeed?.title || null,
    });
  };

  const handleSelectFeed = (feedId: string) => {
    const f = allFeeds.find((item) => item.id === feedId) || null;
    onUpdateShareConfig({
      feedId: f?.id || null,
      feedSlug: f?.slug || null,
      feedTitle: f?.title || null,
    });
  };

  const handleHashtagsBlur = () => {
    const parsed = hashtagsInput
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    onUpdateShareConfig({ defaultHashtags: parsed });
  };

  const handleRunTestShare = () => {
    const ok = onTestShareUrl(testUrlInput);
    if (!ok) {
      setTestError('Укажите корректную http/https ссылку');
      return;
    }
    setTestError(null);
    setTestUrlInput('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#172230] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#2481cc]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Мобильные настройки Lemon Feed
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 p-2 bg-slate-50 dark:bg-[#0e1621]/60 border-b border-slate-100 dark:border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'share'
                ? 'bg-white dark:bg-[#223244] text-[#2481cc] dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Приём ссылок</span>
            {pendingQueue.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 text-[10px]">
                {pendingQueue.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('network');
              void runProbes();
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'network'
                ? 'bg-white dark:bg-[#223244] text-[#2481cc] dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Сеть LAN / Tailscale</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab === 'share' ? (
            <>
              <div className="p-3 rounded-xl bg-[#2481cc]/8 border border-[#2481cc]/20 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                Когда вы нажимаете <strong>«Поделиться» → Lemon Feed</strong> в браузере, Telegram или YouTube, ссылка автоматически распарсится и попадёт в выбранный ниже стрим.
              </div>

              {/* Stream & Feed target */}
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Целевой стрим по умолчанию
                  </span>
                  <select
                    value={shareConfig.streamSlug}
                    onChange={(e) => handleSelectStream(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  >
                    {selectableStreams.map((s) => (
                      <option key={s.id} value={s.slug}>
                        {s.title} ({s.slug})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Канал / Фид внутри стрима
                  </span>
                  <select
                    value={shareConfig.feedId || streamFeeds[0]?.id || ''}
                    onChange={(e) => handleSelectFeed(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  >
                    {streamFeeds.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title}
                      </option>
                    ))}
                    {streamFeeds.length === 0 && (
                      <option value="">Общий поток стрима (без конкретного фида)</option>
                    )}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Хэштеги по умолчанию
                  </span>
                  <input
                    type="text"
                    value={hashtagsInput}
                    onChange={(e) => setHashtagsInput(e.target.value)}
                    onBlur={handleHashtagsBlur}
                    placeholder="#shared #новости"
                    className="mt-1.5 w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              {/* Toggles */}
              <div className="space-y-2">
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-white">
                      Автоматически регистрировать сразу
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Без диалога подтверждения — новость создаётся мгновенно
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={shareConfig.autoSave}
                    onChange={(e) => onUpdateShareConfig({ autoSave: e.target.checked })}
                    className="w-4 h-4 accent-[#2481cc]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-white">
                      Подтягивать обложку статьи / видео
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Автоматически прикрепляет og:image / превью YouTube
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={shareConfig.attachCover}
                    onChange={(e) => onUpdateShareConfig({ attachCover: e.target.checked })}
                    className="w-4 h-4 accent-[#2481cc]"
                  />
                </label>
              </div>

              {/* Pending Retry Queue */}
              {pendingQueue.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      Очередь повтора ({pendingQueue.length})
                    </span>
                    <button
                      type="button"
                      onClick={onRetryQueue}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-semibold"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Отправить всё</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {pendingQueue.map((item) => (
                      <div
                        key={item.payload.url}
                        className="flex items-center justify-between gap-2 text-[11px] bg-white/80 dark:bg-[#0e1621]/70 px-2.5 py-1.5 rounded-lg"
                      >
                        <span className="truncate text-slate-700 dark:text-slate-300">
                          {item.payload.url}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveQueueItem(item.payload.url)}
                          className="text-slate-400 hover:text-rose-500 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Manual Test */}
              <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Быстрая проверка ссылки
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={testUrlInput}
                    onChange={(e) => {
                      setTestUrlInput(e.target.value);
                      setTestError(null);
                    }}
                    placeholder="https://habr.com/ru/news/..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleRunTestShare}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2481cc] hover:bg-[#1e6cb0] text-white text-xs font-semibold shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Тест</span>
                  </button>
                </div>
                {testError && <p className="text-[11px] text-rose-500">{testError}</p>}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-2 text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Текущий API
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isProbing}
                      onClick={() => void handleAutoDetect()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Авто</span>
                    </button>
                    <button
                      type="button"
                      disabled={isProbing}
                      onClick={() => void runProbes()}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
                      title="Проверить доступность"
                    >
                      {isProbing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="font-mono text-xs text-slate-800 dark:text-white break-all">
                  {getApiBaseUrl()}
                </div>
              </div>

              {(['lan', 'tailscale'] as FeedNetworkMode[]).map((mode) => {
                const preset = FEED_NETWORK_PRESETS[mode];
                const isSelected = networkMode === mode;
                const probe = probes[mode];
                const urlValue = customUrls[mode] ?? preset.defaultUrl;

                return (
                  <div
                    key={mode}
                    className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                      isSelected
                        ? 'bg-[#2481cc]/8 border-[#2481cc]/45'
                        : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectNetwork(mode)}
                        className="flex items-center gap-2 text-left flex-1 min-w-0"
                      >
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                            isSelected
                              ? 'bg-[#2481cc] border-[#2481cc] text-white'
                              : 'border-slate-300 dark:border-white/25'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {preset.description}
                          </div>
                        </div>
                      </button>

                      {probe && (
                        <span
                          className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            probe.ok
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {probe.ok ? `OK · ${probe.latencyMs}ms` : probe.error || 'Offline'}
                        </span>
                      )}
                    </div>

                    <input
                      type="url"
                      value={urlValue}
                      onChange={(e) => handleCustomUrlChange(mode, e.target.value)}
                      placeholder={preset.defaultUrl}
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#0e1621] border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-800 dark:text-slate-200"
                    />
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
