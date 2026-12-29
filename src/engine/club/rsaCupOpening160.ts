import {season,warning,type Calendar} from './calendar'
import {expansionEntries,expansionPack} from './domesticExpansion'
import type {Club,Edition,Pack,Score,Start} from './types'
import data from './rsaCupOpening160.json'

type ArchiveGame={stage:string,date:string,home:string,away:string,score:Score}
const qualifierIds=[...new Set(data.qualifying.flatMap(g=>[g.home,g.away]))]
const valid=(cal:Calendar,ids:string[])=>new Set(ids).size===ids.length&&ids.every(id=>cal.clubs[id]?.association==='RSA'&&!cal.clubs[id].placeholder)

// January-only historical identities; league and feeder packs retain their
// own dated membership and ratings. The July main bracket has its own input.
export function rsaCupOpening160Clubs(start:Start):Record<string,Club>{
 if(start!=='2026-01-01')return {}
 const active=new Set(expansionEntries(start).filter(e=>e.competition.startsWith('RSA.')&&e.tier!==null).flatMap(e=>Object.keys(expansionPack(start,e.competition)?.clubs??{})))
 return Object.fromEntries(Object.values(data.clubs).filter(c=>!active.has(c.id)).map(c=>[c.id,c]))
}
function record(cal:Calendar,e:Edition,rows:ArchiveGame[]){
 for(const [i,g] of rows.entries()){
  const margin=g.score.hg-g.score.ag||(g.score.kicks?g.score.kicks[0]-g.score.kicks[1]:0)
  cal.game(e,{...g,source:'historical',winner:margin>0?g.home:g.away,leg:1,tie:g.stage+'.'+i,deciding:true,neutral:g.stage==='final'},undefined,true)
 }
}
export function rsaCupOpening160(cal:Calendar,p:Pack,year:number):Edition{
 if(year===2025&&cal.input.start==='2026-01-01'){
  const past=cal.open(p.competition,p.title,'2024-25',[])
  if(valid(cal,data.priorField)&&data.priorField.length===32){
   for(const id of data.priorField)cal.add(past,id)
   record(cal,past,data.archive as ArchiveGame[])
   past.champion=past.fixtures.at(-1)?.winner
   past.complete=!!past.champion
   // Royal AM's scheduled 27 Jan match never occurred. The NSL decision
   // on 25 Feb advanced Milford administratively. Keep Royal AM in the
   // original field but create no score, played fixture or synthetic win.
   warning(past,`Royal AM’s ${data.withdrawal.scheduled} R32 tie was suspended. On ${data.withdrawal.decision} the NSL advanced Milford without a match or score. 30 actually-played main-round results; preliminary qualification not reconstructed.`)
  }else{past.deferred=true;warning(past,'Verified 2024-25 main-round historical identities unavailable.')}
 }
 const e=cal.open(p.competition,p.title,season(year),[])
 if(year===2025&&cal.input.start==='2026-01-01'&&valid(cal,qualifierIds)&&qualifierIds.length===16){
  record(cal,e,data.qualifying as ArchiveGame[])
  warning(e,'Eight completed December Motsepe Foundation Championship qualifiers. The 2025-26 SAFA provincial qualifier field and main-round draw were incomplete at January 1; no further entrants, fixtures or winner inferred.')
 }else warning(e,'Opening qualification field unavailable at this starting date.')
 e.deferred=true
 return e
}
