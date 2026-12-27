import {QuickGuide} from './QuickGuide'
import {Brand} from './Brand';
import {Menu,X} from 'lucide-react';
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
  | 'WORKSHOP'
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
      label: hasActiveTournament ? 'Tournament Hub' : 'International timeline',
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
      id: 'WORKSHOP',
      label: 'Competition Workshop',
      icon: <Trophy className="h-4 w-4" />,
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

  const [expanded,setExpanded]=React.useState(false);
  return <aside className="side-rail" data-open={expanded}>
    <div className="rail-head"><Brand/>
      <button className="rail-toggle" aria-expanded={expanded} aria-controls="sections" onClick={()=>setExpanded(!expanded)}>
        {expanded?<X size={18}/>:<Menu size={18}/>} Menu
      </button>
    </div>
    <nav id="sections" aria-label="Simulator">
      {navItems.map((item,i)=><React.Fragment key={item.id}>
        {[0,2,5].includes(i)&&<small>{i===0?'Competition':i===2?'Records':'World & rules'}</small>}
        <button aria-current={activeScreen===item.id?'page':undefined} onClick={()=>{
          setActiveScreen(item.id);
          setExpanded(false);
          if(expanded) requestAnimationFrame(()=>document.querySelector<HTMLElement>('.command-bar h1')?.focus({preventScroll:true}));
          window.scrollTo(0,0);
        }}>{item.icon}{item.label}{item.badge&&<span>{item.badge}</span>}</button>
      </React.Fragment>)}
      <QuickGuide rail/>
      {onOpenUpdateLogs&&<button className="updates-link" onClick={onOpenUpdateLogs}>
        <Sparkles size={16}/>Update Logs{hasUnreadUpdates&&<span>New</span>}
      </button>}
      {currentVersion&&<small>{formatVersionBadge(currentVersion)}</small>}
    </nav>
  </aside>;
};
