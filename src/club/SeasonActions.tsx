import {clubResultPhase} from '../engine/temporal'
import {useMemo,useState} from 'react'
import {competitionProgress,type Command,type Edition} from '../engine/club'

export function SeasonActions({edition,act,firstUnplayed}:{firstUnplayed?:string;edition:Edition;act:(command:Command)=>void}){
  const {competition,season,rounds,status}=useMemo(()=>competitionProgress(edition),[edition])
  const [selection,select]=useState('')
  const group=rounds.find(r=>JSON.stringify(r)===selection)??rounds[0]
  const european=competition.startsWith('UEFA.')
  const pending=firstUnplayed&&edition.fixtures.some(f=>clubResultPhase(f,firstUnplayed)==='predetermined')
  return <div className="club-season-actions">
    <div className="club-season-action-row">
    {competition.startsWith('UEFA.') && edition.entries && !edition.field &&
      <button className="fm-btn" onClick={()=>act({type:'simulateQualifying',competition,season})}>Play all UEFA qualifying</button>}
    {european&&<button className="fm-btn" onClick={()=>act({type:'simulateUefa',competition,season})}>Play all UEFA competitions</button>}
    {group?<><select aria-label="Competition round" className="fm-control min-w-0 max-w-full"
      value={JSON.stringify(group)} onChange={event=>select(event.target.value)}>
      {rounds.map(r=><option key={JSON.stringify(r)} value={JSON.stringify(r)}>
        {r.stage}{r.round!=null?' · Round '+r.round:r.publishedDayGroup?' · '+r.publishedDayGroup:''}{r.leg?' · Leg '+r.leg:''}
      </option>)}
    </select>
    <button className="fm-btn fm-btn-primary" onClick={()=>act({type:'simulateRound',competition,season,group})}>Play round</button>
    {!european&&<button className="fm-btn" onClick={()=>act({type:'simulateCompetition',competition,season})}>Play competition</button>}
</>:
    <span className="text-xs text-muted">{status==='complete'?'Competition complete':'No playable fixtures. Check missing results or qualification.'}</span>}
    </div>
    {pending&&<p className="text-xs text-muted">Predetermined results count in the projected view until their match dates pass.</p>}
    {group&&<p className="text-xs text-muted">{european?'UEFA competitions share qualification and drop-down routes.':'Plays this competition only, until it finishes or needs another result.'} The calendar stays on the current date.</p>}
  </div>
}
