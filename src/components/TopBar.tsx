import { MAX_TIMELINE_YEAR } from '../data/timelineYears';
import {isCalendarDate,lastNationalDate} from '../engine/nationalCalendarDate';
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
  WORKSHOP: 'Competition Workshop',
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
  timelineName?:string;
  embedded?:boolean;
  embeddedStatus?:React.ReactNode;
  state: TimelineState;
  activeScreen: NavScreen;
  onOpenStartPage?: () => void;
  homeLabel?:string;
  onOpenScenarios?: () => void;
  onChangeYear: (newYear: number) => void;
  onChangeDate?: (date:string) => void;
  onJumpToNextEvent?: () => void;
  onSimDecade: () => void;
  onContinueAction?: () => void;
  continueLabel?: string;
  saveButton: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  activeScreen,
  onOpenStartPage, homeLabel="Return to Starting Page",
  onOpenScenarios,
  onChangeYear, onChangeDate,
  onJumpToNextEvent,
  onSimDecade,
  onContinueAction,
  continueLabel,
  saveButton, timelineName, embedded=false, embeddedStatus,
}) => {
  const date=onChangeDate&&state.nationalCalendar?.date;
  const [editingYear, setEditingYear] = useState(false);
  const [yearInput, setYearInput] = useState(String(state.currentYear));
  const bulk=continueLabel?.startsWith('Sim all');
  const activeNationsCount = Object.values(state.nations).filter((n) => n.active).length;

  const commitYear = () => {
    if(date){
      if(isCalendarDate(yearInput)&&yearInput>=date&&yearInput<=lastNationalDate)onChangeDate?.(yearInput);
      setEditingYear(false);return;
    }
    const parsed = Number(yearInput);
    if (Number.isInteger(parsed) && parsed >= 1904 && parsed <= MAX_TIMELINE_YEAR) {
      onChangeYear(parsed);
    }
    setEditingYear(false);
  };

  const timelineLabel = timelineName || state.scenarioName;
  const showScenario = timelineLabel.replace(/ \(\d+\)$/, '') !== state.scenarioName;
  const context = [timelineLabel, showScenario && state.scenarioName, activeNationsCount + ' nations'].filter(Boolean).join(' · ');

  return <header className={embedded?"command-bar club-command club-national-command":"command-bar"}>
    <div className="page-name">
      {!embedded&&<p title={context}>{context}</p>}
      <h1 tabIndex={-1}>{activeScreen==='TOURNAMENT'&&!state.activeTournament?'International timeline':SCREEN_TITLES[activeScreen]}</h1>
      {embedded&&embeddedStatus}
    </div>
    <div className="session-actions">
      {!embedded&&<ThemeToggle compact/>}
      {onOpenStartPage&&<button className="fm-btn" onClick={onOpenStartPage} aria-label={homeLabel} title={homeLabel}>{embedded?<>{homeLabel}</>:<Home size={16}/>}</button>}
      {onOpenScenarios&&<button className="fm-btn" onClick={onOpenScenarios} aria-label="Scenarios" title="Scenarios"><RotateCcw size={15}/><span>Scenarios</span></button>}
      {saveButton}
    </div>
    <div className="time-actions">
      {editingYear?<form onSubmit={e=>{e.preventDefault();commitYear()}}>
        <input aria-label={date?"Timeline date":"Timeline year"} type={date?"date":"number"} min={date||1904} max={date?lastNationalDate:MAX_TIMELINE_YEAR} autoFocus value={yearInput}
          onKeyDown={e=>{if(e.key==='Escape'){setEditingYear(false);requestAnimationFrame(()=>document.querySelector<HTMLElement>('.year-btn')?.focus())}}} onChange={e=>setYearInput(e.target.value)}/>
        <button className="fm-btn" aria-label={date?"Apply date":"Apply year"} title={date?"Apply date":"Apply year"}><Check size={16}/></button>
      </form>:<button className="fm-btn year-btn" aria-label={date?'Jump to date · '+date:'Jump to year · '+state.currentYear} title={date?'Advance to date':'Jump to year'} onClick={()=>{setYearInput(date||String(state.currentYear));setEditingYear(true)}}>
        {date||state.currentYear} <Edit3 size={13}/>
      </button>}
      {onJumpToNextEvent&&<button className="fm-btn" title="Advance to the next scheduled event" onClick={onJumpToNextEvent}>Next event</button>}
      <button className="fm-btn" title="Simulate next 12 years automatically" aria-label="Fast-forward 12 years" disabled={state.currentYear>=MAX_TIMELINE_YEAR} onClick={onSimDecade}>
        <FastForward size={15}/> 12 years
      </button>
      {onContinueAction&&continueLabel&&(!state.activeTournament||activeScreen!=='TOURNAMENT'||continueLabel==='Review eligibility'||continueLabel==='Next qualifying round')&&<button className={bulk?'fm-btn bulk-action':'fm-btn fm-btn-primary'} onClick={onContinueAction}>
        {bulk&&<FastForward size={15}/>}{continueLabel}{!bulk&&<ChevronRight size={16}/>}
      </button>}
    </div>
  </header>;
};
