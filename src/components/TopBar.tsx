import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import {ThemeToggle} from './ThemeToggle';
import React, { useState } from 'react';
import {
  FastForward,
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
  HOST_VOTE: 'Host Bidding',
  ARCHIVE: 'Archive Games & Fixtures',
  TIMELINE: 'Chronicle & Trophy Cabinet',
  RANKINGS: 'World Rankings',
  EDITOR: 'World & What-If Editor',
  WORLD_MAP: 'World Map',
  METRICS: 'Metrics & Formulas',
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
  saveButton: React.ReactNode;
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
  saveButton,
}) => {
  const [editingYear, setEditingYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(state.currentYear));
  const activeNationsCount = Object.values(state.nations).filter((n) => n.active).length;

  const commitYear = () => {
    const parsed = Number(yearInput);
    if (Number.isInteger(parsed) && parsed >= 1904 && parsed <= MAX_TIMELINE_YEAR) {
      onChangeYear(parsed);
    }
    setEditingYear(false);
  };

  return <header className="command-bar">
    <div className="page-name">
      <p>{state.scenarioName} · {activeNationsCount} nations</p>
      <h1>{SCREEN_TITLES[activeScreen]}</h1>
    </div>
    <div className="session-actions">
      <ThemeToggle compact/>
      {onOpenStartPage&&<button className="fm-btn" onClick={onOpenStartPage} title="Return to Starting Page"><Home size={16}/></button>}
      <button className="fm-btn" onClick={onOpenScenarios} title="Scenarios"><RotateCcw size={15}/><span>Scenarios</span></button>
      {saveButton}
    </div>
    <div className="time-actions">
      {editingYear?<form onSubmit={e=>{e.preventDefault();commitYear()}}>
        <input aria-label="Timeline year" type="number" min={1904} max={MAX_TIMELINE_YEAR} autoFocus value={yearInput}
          onKeyDown={e=>{if(e.key==='Escape') setEditingYear(false)}} onChange={e=>setYearInput(e.target.value)}/>
        <button className="fm-btn" title="Apply year"><Check size={16}/></button>
      </form>:<button className="fm-btn year-btn" title="Jump to year" onClick={()=>{setYearInput(String(state.currentYear));setEditingYear(true)}}>
        {state.currentYear} <Edit3 size={13}/>
      </button>}
      {onJumpToNextEvent&&<button className="fm-btn" title="Jump to next event" onClick={onJumpToNextEvent}>Next event</button>}
      <button className="fm-btn" title="Simulate next 12 years automatically" aria-label="Fast-forward 12 years" disabled={state.currentYear>=MAX_TIMELINE_YEAR} onClick={onSimDecade}>
        <FastForward size={15}/> +12Y
      </button>
      {onContinueAction&&continueLabel&&<button className="fm-btn fm-btn-primary" onClick={onContinueAction}>
        {continueLabel}<ChevronRight size={16}/>
      </button>}
    </div>
  </header>;
};
