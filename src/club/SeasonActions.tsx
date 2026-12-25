import {useMemo,useState} from 'react'
import {competitionProgress,type Command,type Edition} from '../engine/club'

export function SeasonActions({edition,act}:{edition:Edition;act:(command:Command)=>void}){
  const {competition,season,rounds,status}=useMemo(()=>competitionProgress(edition),[edition])
  const [selection,select]=useState('')
  const group=rounds.find(r=>JSON.stringify(r)===selection)??rounds[0]
  return <div className="flex flex-wrap items-center gap-2 p-3">
    {competition.startsWith('UEFA.') && edition.entries && !edition.field &&
      <button className="fm-btn" onClick={()=>act({type:'simulateQualifying',competition,season})}>Play all UEFA qualifying</button>}
    {group?<><select aria-label="Competition round" className="fm-control min-w-0 max-w-full"
      value={JSON.stringify(group)} onChange={event=>select(event.target.value)}>
      {rounds.map(r=><option key={JSON.stringify(r)} value={JSON.stringify(r)}>
        {r.stage}{r.round!=null?' · Round '+r.round:''}{r.leg?' · Leg '+r.leg:''}
      </option>)}
    </select>
    <button className="fm-btn" onClick={()=>act({type:'simulateRound',competition,season,group})}>Play round</button>
    <button className="fm-btn" onClick={()=>act({type:'simulateCompetition',competition,season})}>Play competition</button>
    <span className="text-xs text-muted">Plays this competition only, until it finishes or needs another result.</span></>:
    <span className="text-xs text-muted">{status==='complete'?'Competition complete':'No playable fixtures. Check missing results or qualification.'}</span>}
  </div>
}
