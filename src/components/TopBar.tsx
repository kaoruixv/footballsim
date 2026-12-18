import React, { useState } from 'react';
import {
  FastForward,
  Download,
  Save,
  RotateCcw,
  Edit3,
  Check,
  ChevronRight,
  Home,
} from 'lucide-react';
import { TimelineState } from '../types';
import { NavScreen } from './Sidebar';

const SCREEN_TITLES: Record<NavScreen, string> = {
  TOURNAMENT: 'Tournament Hub',
  HOST_VOTE: 'FIFA Congress Host Bidding',
  ARCHIVE: 'Archive Games & Fixtures',
  TIMELINE: 'Chronicle & Trophy Cabinet',
  RANKINGS: 'World Elo Rankings',
  EDITOR: 'World & What-If Editor',
  WORLD_MAP: 'Interactive Historical World Map',
  METRICS: 'Simulation Metrics & Formulas',
};

interface TopBarProps {
  state: TimelineState;
  activeScreen: NavScreen;
  onOpenStartPage?: () => void;
  onOpenScenarios: () => void;
  onChangeYear: (newYear: number) => void;
  onJumpToNextEvent?: () => void;
  onSimDecade: () => void;
  onContinueAction?: () => void;
  continueLabel?: string;
  onExportMarkdown: () => void;
  onExportJson: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  activeScreen,
  onOpenStartPage,
  onOpenScenarios,
  onChangeYear,
  onJumpToNextEvent,
  onSimDecade,
  onContinueAction,
  continueLabel,
  onExportMarkdown,
  onExportJson,
}) => {
  const [editingYear, setEditingYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(state.currentYear));
  const activeNationsCount = Object.values(state.nations).filter((n) => n.active).length;

  const commitYear = () => {
    const parsed = parseInt(yearInput, 10);
    if (!isNaN(parsed) && parsed >= 1904 && parsed <= 2100) {
      onChangeYear(parsed);
    }
    setEditingYear(false);
  };

  return (
    <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-3 border-b border-[#2a3147] bg-[#141724] px-4">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="shrink-0 whitespace-nowrap text-sm font-bold text-white">
          {SCREEN_TITLES[activeScreen]}
        </h1>
        <span className="hidden h-4 w-px shrink-0 bg-[#2a3147] sm:inline-block" />
        <span className="hidden truncate text-xs text-[#8c95b2] sm:inline-block">
          {state.scenarioName}
        </span>
        <span className="hidden shrink-0 whitespace-nowrap rounded bg-[#20263a] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#a8b2d1] md:inline-block">
          {activeNationsCount} Nations
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {editingYear ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitYear();
            }}
            className="flex items-center gap-1"
          >
            <input
              type="number"
              min={1904}
              max={2100}
              autoFocus
              value={yearInput}
              onChange={(e) => setYearInput(e.target.value)}
              className="w-16 rounded border border-[#7c5cff] bg-[#0f1119] px-1.5 py-1 font-mono-num text-xs font-bold text-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-[#7c5cff] p-1 text-white"
              title="Apply Year (1904-2100)"
            >
              <Check className="h-3 w-3" />
            </button>
          </form>
        ) : (
          <button
            onClick={() => {
              setYearInput(String(state.currentYear));
              setEditingYear(true);
            }}
            title="Click to jump to any FIFA-era year (1904-2100)"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2a3147] bg-[#181c2b] px-2.5 py-1.5 font-mono-num text-xs font-bold text-amber-300 transition hover:border-[#7c5cff]"
          >
            <span>{state.currentYear}</span>
            <Edit3 className="h-3 w-3 opacity-70" />
          </button>
        )}

        {onOpenStartPage && (
          <button
            onClick={onOpenStartPage}
            title="Return to Starting Page"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2a3147] bg-[#181c2b] px-2.5 py-1.5 text-xs font-semibold text-[#e6e9f2] transition hover:border-[#7c5cff] hover:bg-[#20263a]"
          >
            <Home className="h-3.5 w-3.5 text-[#9b82ff]" />
            <span className="hidden sm:inline">Start Page</span>
          </button>
        )}

        <button
          onClick={onOpenScenarios}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2a3147] bg-[#181c2b] px-2.5 py-1.5 text-xs font-semibold text-[#e6e9f2] transition hover:bg-[#20263a]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#8c95b2]" />
          <span className="hidden sm:inline">Scenarios</span>
        </button>

        <button
          onClick={onExportMarkdown}
          title="Export Markdown Chronicle"
          className="hidden items-center gap-1 whitespace-nowrap rounded-md border border-[#2a3147] bg-[#181c2b] px-2.5 py-1.5 text-xs font-medium text-[#a8b2d1] transition hover:bg-[#20263a] md:flex"
        >
          <Download className="h-3.5 w-3.5" />
          Script
        </button>

        <button
          onClick={onExportJson}
          title="Save Timeline JSON"
          className="hidden items-center gap-1 whitespace-nowrap rounded-md border border-[#2a3147] bg-[#181c2b] px-2.5 py-1.5 text-xs font-medium text-[#a8b2d1] transition hover:bg-[#20263a] md:flex"
        >
          <Save className="h-3.5 w-3.5" />
          Save
        </button>

        {onJumpToNextEvent && (
          <button
            onClick={onJumpToNextEvent}
            title="Jump to the next year with an enabled competition or qualifier"
            className="flex items-center gap-1 whitespace-nowrap rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
          >
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Next Event</span>
          </button>
        )}

        <button
          onClick={onSimDecade}
          title="Simulate next 12 years automatically"
          className="flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
        >
          <FastForward className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">+12Y</span>
        </button>

        {onContinueAction && continueLabel && (
          <button
            onClick={onContinueAction}
            className="flex items-center gap-1 whitespace-nowrap rounded-md bg-[#7c5cff] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#8d70ff]"
          >
            <span>{continueLabel}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </header>
  );
};
