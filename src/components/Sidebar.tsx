import React from 'react';
import {
  Trophy,
  Vote,
  History,
  BarChart3,
  Globe2,
  BookOpen,
  Shield,
  Archive,
  Sparkles,
  Map as MapIcon,
} from 'lucide-react';
import { formatVersionBadge } from '../data/changelog';

export type NavScreen =
  | 'TOURNAMENT'
  | 'HOST_VOTE'
  | 'ARCHIVE'
  | 'TIMELINE'
  | 'RANKINGS'
  | 'EDITOR'
  | 'WORLD_MAP'
  | 'METRICS';

interface SidebarProps {
  activeScreen: NavScreen;
  setActiveScreen: (screen: NavScreen) => void;
  hasActiveTournament: boolean;
  activeNationsCount: number;
  tournamentsCount: number;
  onOpenUpdateLogs?: () => void;
  hasUnreadUpdates?: boolean;
  currentVersion?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeScreen,
  setActiveScreen,
  hasActiveTournament,
  activeNationsCount,
  tournamentsCount,
  onOpenUpdateLogs,
  hasUnreadUpdates,
  currentVersion,
}) => {
  const navItems: {
    id: NavScreen;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    {
      id: 'TOURNAMENT',
      label: 'Tournament Hub',
      icon: <Trophy className="h-4 w-4" />,
      badge: hasActiveTournament ? 'LIVE' : undefined,
    },
    {
      id: 'HOST_VOTE',
      label: 'Host Bidding',
      icon: <Vote className="h-4 w-4" />,
    },
    {
      id: 'ARCHIVE',
      label: 'Archive Games',
      icon: <Archive className="h-4 w-4" />,
      badge: tournamentsCount > 0 ? String(tournamentsCount) : undefined,
    },
    {
      id: 'TIMELINE',
      label: 'Chronicle & Trophies',
      icon: <History className="h-4 w-4" />,
    },
    {
      id: 'RANKINGS',
      label: 'World Rankings',
      icon: <BarChart3 className="h-4 w-4" />,
      badge: String(activeNationsCount),
    },
    {
      id: 'EDITOR',
      label: 'World & What-If',
      icon: <Globe2 className="h-4 w-4" />,
    },
    {
      id: 'WORLD_MAP',
      label: 'World Map',
      icon: <MapIcon className="h-4 w-4" />,
    },
    {
      id: 'METRICS',
      label: 'Metrics & Formulas',
      icon: <BookOpen className="h-4 w-4" />,
    },
  ];

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-line bg-inset lg:w-56 lg:border-b-0 lg:border-r">
      {/* Brand Block */}
      <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-white shadow-sm">
          <Shield className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-extrabold uppercase tracking-wider text-heading">
            Chronicle Pitch
          </div>
          <div className="text-[10px] font-medium text-muted">
            Alt Football Manager
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex flex-1 flex-wrap gap-1 p-2 lg:flex-col lg:flex-nowrap">
        {navItems.map((item) => {
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveScreen(item.id)}
              className={`relative flex shrink-0 items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold transition lg:px-3 lg:py-2 ${
                active
                  ? 'bg-raised text-heading'
                  : 'text-muted hover:bg-surface hover:text-heading'
              }`}
            >
              {active && (
                <span className="absolute bottom-1 left-0 top-1 hidden w-0.5 rounded-r bg-accent lg:block" />
              )}
              <span className="flex items-center gap-2.5">
                <span className={active ? 'text-accent-ink' : ''}>{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {item.badge && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                    item.badge === 'LIVE'
                      ? 'bg-emerald-500/20 text-emerald-ink'
                      : 'bg-raised text-muted'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info & Update Logs */}
      <div className="border-t border-line p-2.5 lg:p-3">
        {onOpenUpdateLogs && (
          <button
            type="button"
            onClick={onOpenUpdateLogs}
            className="mb-2 flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-heading"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-accent-ink" />
              <span>Update Logs</span>
            </span>
            <span className="flex items-center gap-1">
              {hasUnreadUpdates && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-emerald-ink">
                  NEW
                </span>
              )}
              {currentVersion && (
                <span className="font-mono-num text-[10px] text-muted">
                  {formatVersionBadge(currentVersion)}
                </span>
              )}
            </span>
          </button>
        )}
        <div className="hidden text-[10px] text-muted lg:block">
          <div>211 FIFA Members · 29 Historical</div>
          <div className="mt-0.5">13 Official Competitions</div>
        </div>
      </div>
    </aside>
  );
};
