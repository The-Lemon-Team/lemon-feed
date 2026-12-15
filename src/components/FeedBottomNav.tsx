import React from 'react';
import {
  Compass,
  Layers,
  Search,
  Calendar,
  Plus,
} from 'lucide-react';
import { LemonLogo } from './LemonLogo';
import { getCalendarAppBaseUrl } from '../utils/hostNavigation';

export interface FeedBottomNavProps {
  activeTab: 'stream' | 'categories' | 'search';
  onSelectTab: (tab: 'stream' | 'categories' | 'search') => void;
  onOpenCalendar?: () => void;
  onOpenLemonSeasons?: () => void;
  onCreateNote?: () => void;
  isPublicMode?: boolean;
  activeChannelsBadgeCount?: number;
}

export const FeedBottomNav: React.FC<FeedBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCalendar,
  onOpenLemonSeasons,
  onCreateNote,
  isPublicMode = false,
  activeChannelsBadgeCount = 0,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 sm:hidden bg-white/95 dark:bg-[#18222d]/95 backdrop-blur-lg border-t border-slate-300/90 dark:border-white/[0.08] transition-colors pb-[max(0.5rem,var(--sab))]">
      <div className="flex items-center justify-around px-2 pt-1.5">
        {/* 1. Stream */}
        <button
          type="button"
          onClick={() => onSelectTab('stream')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'stream'
              ? 'text-[#2481cc] dark:text-[#64b5f6]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-medium leading-none">Поток</span>
        </button>

        {/* 2. Categories & Presets */}
        <button
          type="button"
          onClick={() => onSelectTab('categories')}
          className={`relative flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'categories'
              ? 'text-[#2481cc] dark:text-[#64b5f6]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <div className="relative">
            <Layers className="w-5 h-5" />
            {activeChannelsBadgeCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-indigo-600 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none">
                {activeChannelsBadgeCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium leading-none">Каналы</span>
        </button>

        {/* 3. Create Note (Mobile Quick Add) */}
        {!isPublicMode && onCreateNote && (
          <button
            type="button"
            onClick={onCreateNote}
            className="flex flex-col items-center gap-0.5 py-0.5 px-2.5 rounded-xl text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer"
            title="Создать новую заметку"
          >
            <div className="w-6 h-6 rounded-lg bg-emerald-500/15 dark:bg-emerald-400/20 flex items-center justify-center">
              <Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-[10px] font-semibold leading-none">Заметка</span>
          </button>
        )}

        {/* 4. Search */}
        <button
          type="button"
          onClick={() => onSelectTab('search')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-colors ${
            activeTab === 'search'
              ? 'text-[#2481cc] dark:text-[#64b5f6]'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Search className="w-5 h-5" />
          <span className="text-[10px] font-medium leading-none">Поиск</span>
        </button>

        {/* 4. Link to Calendar (Временно закомментировано: старая кнопка календаря, пока в разработке) */}
        {/*
        <button
          type="button"
          onClick={onOpenCalendar}
          className="flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
        >
          <Calendar className="w-5 h-5" />
          <span className="text-[10px] font-medium leading-none">Календарь</span>
        </button>
        */}

        {/* 4. Lemon Seasons (Кнопка в фирменном стиле с логотипом) */}
        <a
          href={`${getCalendarAppBaseUrl()}/`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
              if (onOpenLemonSeasons || onOpenCalendar) {
                e.preventDefault();
                (onOpenLemonSeasons || onOpenCalendar)?.();
              }
            }
          }}
          className="flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-amber-700 dark:text-yellow-400 hover:text-amber-800 dark:hover:text-yellow-300 transition-colors group cursor-pointer no-underline"
          title="Lemon Seasons — Календарь (в разработке)"
          aria-label="Lemon Seasons — Календарь (в разработке)"
        >
          <LemonLogo size={20} glow={false} className="group-hover:scale-110 transition-transform" />
          <span className="text-[10px] font-semibold leading-none">Seasons</span>
        </a>
      </div>
    </nav>
  );
};
