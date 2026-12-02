import React, { useRef, useEffect } from 'react';
import { UnifiedFeedTab, FeedSourceMode } from '../adapters/feeds/types';
import { SymbolIcon } from './common/SymbolIcon';
import { X } from 'lucide-react';

export interface FeedTabsBarProps {
  streamSource: FeedSourceMode;
  tabs: UnifiedFeedTab[];
  activeFeedSlug?: string;
  isAllSelected: boolean;
  onSelectFeed: (slug?: string) => void;
  totalCount: number;
}

export const FeedTabsBar: React.FC<FeedTabsBarProps> = ({
  streamSource,
  tabs,
  activeFeedSlug,
  isAllSelected,
  onSelectFeed,
  totalCount,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement | null>(null);
  const activeSubtopicRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeFeedSlug && activeTabRef.current) {
      activeTabRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeFeedSlug, tabs]);

  useEffect(() => {
    if (activeFeedSlug && activeSubtopicRef.current) {
      activeSubtopicRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeFeedSlug]);
  const isAll = streamSource === 'all';
  const isItDev = streamSource === 'it_dev' || streamSource === 'spark' || streamSource === 'dev';
  const isSeasons = streamSource === 'seasons';
  const isEntertainment = streamSource === 'entertainment';
  const isHolidays = streamSource === 'holidays' || streamSource === 'classic';

  const allLabel = isAll
    ? 'Все публикации'
    : isItDev
    ? 'Все IT темы'
    : isSeasons
    ? 'Все хроники'
    : isEntertainment
    ? 'Все релизы'
    : isHolidays
    ? 'Все праздники'
    : 'Все каналы';

  const allEmoji = isAll
    ? '🌐'
    : isItDev
    ? '💻'
    : isSeasons
    ? '🍋'
    : isEntertainment
    ? '🍿'
    : isHolidays
    ? '🎉'
    : '📡';

  const activeTabWithSubtopics = tabs.find(
    (t) =>
      t.subtopics &&
      t.subtopics.length > 0 &&
      (activeFeedSlug === t.slug ||
        (t.slug === 'spark-changelogsfeed' && (activeFeedSlug === 'changelogs' || activeFeedSlug === 'changelog')) ||
        (t.slug === 'spark-notebooklmai' && (activeFeedSlug === 'notebooklm' || activeFeedSlug === 'notebooklmai')) ||
        t.subtopics.some(
          (s) =>
            s.slug === activeFeedSlug ||
            s.subfolder === activeFeedSlug ||
            (s.subfolder && activeFeedSlug?.endsWith(`-${s.subfolder}`))
        ))
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY !== 0 && scrollRef.current) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  };

  return (
    <div className="w-full min-w-0 select-none pb-1 space-y-1">
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        className="w-full overflow-x-auto no-scrollbar touch-scroll py-1 flex items-center gap-1.5 sm:gap-2"
      >
        {/* All Channels Tab */}
        <button
          type="button"
          onClick={() => onSelectFeed(undefined)}
          className={`group shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors duration-150 select-none ${
            isAllSelected
              ? 'bg-[#2481cc] text-white border-[#2481cc] shadow-xs font-semibold'
              : 'bg-white/90 dark:bg-[#18222d]/90 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#2481cc]/40 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-[#1f2b38]'
          }`}
        >
          <span>{allEmoji}</span>
          <span>{allLabel}</span>
          <span
            className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full leading-tight font-medium ${
              isAllSelected
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
            }`}
          >
            {totalCount}
          </span>
        </button>

        {/* Individual Thematic Tabs */}
        {tabs.map((tab) => {
          const isSelected =
            activeFeedSlug === tab.slug ||
            (tab.slug === 'spark-changelogsfeed' && (activeFeedSlug === 'changelogs' || activeFeedSlug === 'changelog')) ||
            (tab.slug === 'spark-notebooklmai' && (activeFeedSlug === 'notebooklm' || activeFeedSlug === 'notebooklmai')) ||
            Boolean(
              tab.subtopics &&
                tab.subtopics.some(
                  (s) =>
                    s.slug === activeFeedSlug ||
                    s.subfolder === activeFeedSlug ||
                    (s.subfolder && activeFeedSlug?.endsWith(`-${s.subfolder}`))
                )
            );
          return (
            <button
              key={tab.id}
              ref={isSelected ? activeTabRef : undefined}
              type="button"
              onClick={() => onSelectFeed(tab.slug)}
              title={tab.description || tab.title}
              className={`group shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors duration-150 select-none ${
                isSelected
                  ? 'bg-[#2481cc] text-white border-[#2481cc] shadow-xs font-semibold'
                  : 'bg-white/90 dark:bg-[#18222d]/90 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-[#2481cc]/40 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-[#1f2b38]'
              }`}
            >
              <SymbolIcon icon={tab.emoji} fallback="📁" className="text-xs shrink-0" />
              <span>{tab.shortTitle}</span>
              {tab.badgeLabel ? (
                <span
                  title={tab.badgeLabel === '(daily)' ? 'Лента из ежедневного каталога (daily sync)' : tab.badgeLabel}
                  className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full border leading-tight font-mono ${
                    isSelected
                      ? 'bg-orange-500 text-white border-orange-400'
                      : 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30'
                  }`}
                >
                  {tab.badgeLabel}
                </span>
              ) : tab.isHot ? (
                <span
                  title="Ежедневная синхронизация (горячая лента)"
                  className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full border leading-tight ${
                    isSelected
                      ? 'bg-orange-500 text-white border-orange-400'
                      : 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30'
                  }`}
                >
                  🔥 Daily
                </span>
              ) : null}
              <span
                className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full leading-tight font-medium ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}

        {!isAllSelected && (
          <button
            type="button"
            onClick={() => onSelectFeed(undefined)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 bg-slate-100/80 hover:bg-rose-50 dark:bg-white/5 dark:hover:bg-rose-950/30 border border-slate-200/60 dark:border-white/10 transition-colors shrink-0"
            title="Сбросить фильтр каналов"
          >
            <X className="w-3 h-3" />
            <span>Сбросить</span>
          </button>
        )}
      </div>

      {/* Subtopics Row (for tabs with subtopics, e.g. Changelogs) */}
      {activeTabWithSubtopics && activeTabWithSubtopics.subtopics && activeTabWithSubtopics.subtopics.length > 0 && (
        <div className="w-full overflow-x-auto no-scrollbar touch-scroll py-0.5 flex items-center gap-1 sm:gap-1.5 pl-2 border-l-2 border-[#2481cc]/40 dark:border-[#2481cc]/50">
          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider shrink-0 mr-1">
            Подтемы:
          </span>
          <button
            type="button"
            onClick={() => onSelectFeed(activeTabWithSubtopics.slug)}
            className={`shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors select-none ${
              activeFeedSlug === activeTabWithSubtopics.slug ||
              (activeTabWithSubtopics.slug === 'spark-changelogsfeed' && (activeFeedSlug === 'changelogs' || activeFeedSlug === 'changelog')) ||
              (activeTabWithSubtopics.slug === 'spark-notebooklmai' && (activeFeedSlug === 'notebooklm' || activeFeedSlug === 'notebooklmai'))
                ? 'bg-[#2481cc] text-white shadow-xs font-semibold'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>Все {activeTabWithSubtopics.shortTitle}</span>
            <span className="font-mono text-[9px] opacity-80">{activeTabWithSubtopics.count}</span>
          </button>
          {activeTabWithSubtopics.subtopics.map((sub) => {
            const isSubSelected =
              activeFeedSlug === sub.slug ||
              (sub.subfolder && activeFeedSlug?.endsWith(`-${sub.subfolder}`));
            return (
              <button
                key={sub.id}
                ref={isSubSelected ? activeSubtopicRef : undefined}
                type="button"
                onClick={() => onSelectFeed(sub.slug)}
                className={`shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors select-none ${
                  isSubSelected
                    ? 'bg-[#2481cc] text-white shadow-xs font-semibold'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                <SymbolIcon icon={sub.emoji} fallback="📁" className="text-xs shrink-0" />
                <span>{sub.title}</span>
                <span className="font-mono text-[9px] opacity-80">{sub.count}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
