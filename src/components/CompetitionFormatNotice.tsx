import {ecuador59} from '../engine/editionCalendar';
import {Modal} from './Modal';
import {useEffect, useId, useState} from 'react';
import {recordedField,competitionMode, describeField, fieldMode, historicalField, leagueEra, savedFormat, type Field} from '../engine/competitionFormats';
import {isCompetitionScheduledInYear} from '../engine/schedule';
import {COMPETITION_META,getEligibleNations} from '../engine/simulator';
import type {CompetitionType,DrawMode,FinalsFormatType,TimelineState} from '../types';

const structures:Record<FinalsFormatType,string> = {
  SEEDED_GROUPS_1954:'4 groups · two opponents each → quarterfinals',
  STANDARD_GROUPS:'Groups → knockout rounds', STRAIGHT_KNOCKOUT:'Straight knockout',
  WINNERS_ONLY_SF:'Group winners → semifinals', FINAL_GROUP_STAGE:'Round-robin title decider',
  SECOND_GROUP_STAGE_2X4:'Groups → 2 groups of 4 → final', SECOND_GROUP_STAGE_4X3:'Groups → 4 groups of 3 → semifinals',
  WINNERS_TO_FINAL:'Group winners → final', SWISS_LEAGUE:'Fixed league phase → knockout rounds'
};
const button = 'fm-btn min-h-11';
function FieldCard({label,field,note}:{label:string;field:Field;note?:string}) {
  const detail = field.format==='STANDARD_GROUPS' && field.size===32 ? '8 groups of 4 → round of 16' :
    field.format==='STANDARD_GROUPS' && field.size===48 ? '12 groups of 4 → round of 32' : structures[field.format];
  return <div className="rounded-md bg-inset p-3"><p className="text-xs text-ink">{label}</p>
    <strong>{field.size} teams</strong><div aria-hidden="true" className="my-2 grid max-w-32 grid-cols-8 gap-1">
      {Array.from({length:field.size},(_,i)=><i key={i} className="h-1.5 rounded bg-accent-ink"/>)}</div>
    <p className="text-xs">{note ?? detail}</p></div>;
}

export function CompetitionFormatNotice({type,year,state,onChoose,fallback,activeNotice,setActiveNotice,autoOpen=false}:{
  activeNotice:string|null;setActiveNotice:(id:string|null)=>void;
  type:CompetitionType;year:number;state:TimelineState;onChoose:(mode:DrawMode)=>void;fallback:DrawMode;autoOpen?:boolean
}) {
  const noticeId=useId();
  const open=activeNotice===noticeId;
  const [options,setOptions]=useState(false);
  const eligible=getEligibleNations(state.nations,type,year,[],state.settings.ignoreHistoricalBans,state.settings.ignoreWw2Pause).length;
  const previous=state.tournaments.filter(t=>t.type===type && t.year<year).sort((a,b)=>b.year-a.year)[0];
  let priorYear=year-1;
  while(priorYear>=1904 && !isCompetitionScheduledInYear(type,priorYear,state.scenarioId,false,state.startYear)) priorYear--;
  const prior=competitionMode(state,type,Math.max(1904,priorYear),fallback);
  const saved=savedFormat(state,type,year);
  const effective=competitionMode(state,type,year,fallback);
  const current=saved ? describeField(effective,type,year,eligible) :
    previous ? {size:previous.drawMode==='HISTORICAL_DRAW'&&!previous.hasQualifications&&previous.editionId!==ecuador59?
      recordedField(type,previous.year)?.capacity??previous.teamCount:previous.teamCount,format:(previous.type==='WORLD_CUP' && previous.year===1954 && !previous.pinnedFinals && previous.drawMode!=='TIMELINE' ? 'SEEDED_GROUPS_1954' : previous.finalsFormat) ?? 'STANDARD_GROUPS' as const} :
    !saved && prior==='SEEDED_POTS' && state.settings.useHistoricalSize===false ?
      {size:state.settings.worldCupSize,format:'STANDARD_GROUPS' as const} :
    describeField(prior,type,Math.max(1904,priorYear),eligible);
  const proposed=historicalField(type,year,eligible);
  const invitations=type==='WORLD_CUP' && year<1930;
  const league=type==='NATIONS_LEAGUE';
  const currentEra=leagueEra(saved ? (effective.startsWith('LEAGUE_') ? Number(effective.slice(7)) : saved.from) : previous?.leagueFormatYear ?? priorYear);
  const leagueNote=(era:ReturnType<typeof leagueEra>)=>({
    2019:'Leagues A/B/C · 12/12/15 · A winners → semifinals',
    2021:'League C · two relegation play-outs',
    2023:'League C · one play-out tie',
    2025:'Four leagues · quarter-finals and three play-off paths',
    2027:'League D closes · transition to three leagues',
    2029:'Three leagues of 18 · six matches each',
  })[era];
  const changed=league ? currentEra!==leagueEra(year) : fieldMode(current)!==fieldMode(proposed);
  const fixed=['FINALISSIMA','BRITISH_HOME','EAFF_CUP'].includes(type);
  useEffect(()=>{
    if (autoOpen && priorYear>=1904 && changed && saved?.from!==year && (!saved || fieldMode(historicalField(type,priorYear,eligible))!==fieldMode(proposed) || (league && leagueEra(priorYear)!==leagueEra(year))) && !fixed && !document.querySelector('dialog[open]')) setActiveNotice(noticeId);
  },[autoOpen,year,type,noticeId,setActiveNotice]); // Present once on entering a changed edition.
  const choose=(mode:DrawMode)=>{onChoose(mode); setActiveNotice(null);};
  const selected=describeField(effective,type,year,eligible);
  const label=COMPETITION_META[type].label;
  const alternatives:{label:string;mode:DrawMode}[] = [];
  if (league) {
    for (const era of [2019,2021,2023,2025,2027,2029] as const) if(era!==2029||eligible===54) alternatives.push({label:leagueNote(era),mode:`LEAGUE_${era}`});
  } else if (type==='BALTIC_CUP') {
    alternatives.push({label:'Three-team table',mode:'FIELD_3/FINAL_GROUP_STAGE'});
    if (eligible>=4) alternatives.push({label:'Four-team knockout',mode:'FIELD_4/STRAIGHT_KNOCKOUT'});
  } else {
    if (type==='WORLD_CUP' && !invitations) alternatives.push({label:'16 teams · timeline qualifiers',mode:'TIMELINE'});
    const sizes=invitations ? [8,12] : type==='WORLD_CUP' ? [4,8,12,16,24,32,48,64] : [4,8,12,16,24,32];
    if (!invitations && current.size<=eligible) {
      if ([4,8,16,32,64].includes(current.size)) alternatives.push({
        label:current.size+' teams · straight knockout',mode:fieldMode({size:current.size,format:'STRAIGHT_KNOCKOUT'})
      });
      if (current.size>=8 && current.size%2===0) alternatives.push({
        label:current.size+' teams · Fixed league phase',mode:fieldMode({size:current.size,format:'SWISS_LEAGUE'})
      });
    }
    for (const size of sizes.filter(n=>n<=eligible)) {
      alternatives.push({label:size+(invitations?' invitations':' teams · groups'),mode:fieldMode({size,format:'STANDARD_GROUPS'})});
    }
  }
  let keep:DrawMode=fieldMode(current);
  if (league) keep=`LEAGUE_${currentEra}`;
  else if (!saved && prior==='TIMELINE' && current.size===16) keep='TIMELINE';
  return <section className="my-2" aria-label={year+' '+label+' format'}>
    <button type="button" className={button} onClick={()=>{setOptions(false);setActiveNotice(noticeId);}}>
      {changed?'Review format change':'Competition format'} · {year} · {selected.size} teams</button>
    {open&&<Modal onClose={()=>setActiveNotice(null)} title={label+' format'} className="fixed inset-0 m-auto max-h-[85dvh] w-[min(94vw,34rem)] overflow-auto rounded-xl border border-line bg-surface p-4 text-ink shadow-xl backdrop:bg-black/75">
      <div className="mb-4 flex items-center justify-between gap-2"><h3 className="font-bold">{year} {label} · Format</h3>
        <button type="button" className={button} onClick={()=>setActiveNotice(null)}>Close</button></div>
      <div className="grid grid-cols-2 gap-2"><FieldCard label="Current format" field={current} note={league?leagueNote(currentEra):invitations?'Invitations · open groups':undefined}/><FieldCard label="Edition proposal" field={proposed} note={league?leagueNote(leagueEra(year)):invitations?'Invitations · open groups':recordedField(type,year)?.note}/></div>
      {fixed ? <p className="mt-3 text-sm">This competition has a fixed field and structure.</p> :
      <><p className="my-3 text-sm">{invitations?'Your invitation format carries forward through 1926.':`Your selection carries forward for the ${label}.`} You can change it before a later edition starts.</p>
      <div className="flex flex-wrap gap-2">
        <button className={button+' fm-btn-primary'} onClick={()=>choose(invitations?fieldMode(proposed):'HISTORICAL_DRAW')}>Apply change</button>
        <button className={button} onClick={()=>choose(keep)}>{league?'Keep league structure':'Keep '+current.size+' teams'}</button>
        <button className={button} aria-expanded={options} onClick={()=>setOptions(!options)}>Other formats</button></div>
      {options && <div className="mt-3 flex flex-wrap gap-2">
        {alternatives.map(({mode,label})=><button className={button} key={mode} onClick={()=>choose(mode)}>{label}</button>)}
      </div>}</>}
    </Modal>}</section>;
}
