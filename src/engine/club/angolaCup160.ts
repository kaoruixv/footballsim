import {season,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {expansionPack} from './domesticExpansion'
import type {Club,Edition,Pack,Score,Start} from './types'
import data from './angolaCup160.json'

type ArchiveGame={stage:string,date:string,home:string,away:string,score:Score,counts?:boolean}
const idsOf=(rows:ArchiveGame[])=>[...new Set(rows.flatMap(r=>[r.home,r.away]))]
const oldRows=data.archive25 as ArchiveGame[],newRows=data.archive26 as ArchiveGame[]
const valid=(cal:Calendar,ids:string[])=>new Set(ids).size===ids.length&&ids.every(id=>cal.clubs[id]?.association==='ANG'&&!cal.clubs[id].placeholder)
const dated=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
function defer(e:Edition,reason:string){e.deferred=true;warning(e,reason);return e}
export function angolaCup160Clubs(start:Start):Record<string,Club>{
 const active=new Set(Object.keys(expansionPack(start,'ANG.1')?.clubs??{}))
 const ids=new Set(idsOf(start==='2026-01-01'?oldRows:[...oldRows,...newRows]))
 return Object.fromEntries(Object.values(data.clubs).filter(c=>ids.has(c.id)&&!active.has(c.id)).map(c=>[c.id,c]))
}
function archive(cal:Calendar,p:Pack,label:string,rows:ArchiveGame[],size:number){
 const e=cal.open(p.competition,p.title,label,[]),ids=idsOf(rows)
 if(ids.length!==size||!valid(cal,ids))return defer(e,'Published Angolan cup national-stage identities unavailable.')
 for(const id of ids)cal.add(e,id)
 for(const [i,row] of rows.entries()){
  const margin=row.score.hg-row.score.ag||(row.score.kicks?row.score.kicks[0]-row.score.kicks[1]:0)
  if(!margin)throw new Error('Unresolved recorded Angolan cup tie')
  cal.game(e,{...row,source:'historical',winner:margin>0?row.home:row.away,leg:1,tie:row.stage+'.'+i,deciding:true,neutral:row.stage==='final'},undefined,true)
 }
 e.champion=e.fixtures.at(-1)?.winner;e.complete=!!e.champion
 warning(e,'Complete dated national stage; the provincial qualifying cups are not reconstructed.')
 if(rows.some(r=>r.counts===false))warning(e,'Explicit federation administrative awards retained as non-counting historical scores; not played matches.')
 return e
}
export function angolaCup160(cal:Calendar,p:Pack,year:number,_current:Map<string,Edition>){
 const start=cal.input.start,label=season(year)
 if(year===(start==='2026-01-01'?2025:2026)){
  archive(cal,p,'2024-25',oldRows,33)
  if(start==='2026-07-01')archive(cal,p,'2025-26',newRows,29)
 }
 const e=cal.open(p.competition,p.title,label,[])
 // Two consecutive national stages used 16 first-round entrants and eight
 // explicit first-round byes. Never infer the provincial field or exclusions
 // from strength, from last season's cup, or from the current league alone.
 const packet=cal.regulation(p.competition,label)?.registryField,groups=packet?.groups??[]
 if(!packet?.source?.trim()||!dated(packet.knownBy)||packet.knownBy>start||groups.length!==2||groups[0].length!==16||groups[1].length!==8||!valid(cal,groups.flat()))
  return defer(e,'Future national stage requires a dated verified field of 16 round-one entrants and eight bye clubs; provincial representatives and exclusions are not inferred.')
 for(const id of groups.flat())cal.add(e,id)
 warning(e,'Declared 24-club national main draw with eight byes, consistent with the two recorded national stages. Pairings and dates projected; earlier provincial and preliminary qualification not reconstructed.')
 const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,p.competition+'/'+label+'/'+stage)
 let field=groups[0]
 for(const [stage,on] of [['R1','04-15'],['R16','04-22'],['QF','04-29'],['SF','05-13'],['final','05-31']]){
  const ordered=draw(field,stage),pairs=Array.from({length:ordered.length/2},(_,i)=>({home:ordered[2*i],away:ordered[2*i+1]}))
  const winners=cal.round(e,stage,pairs,(year+1)+'-'+on,1,stage==='final')
  if(!winners)return e
  field=stage==='R1'?[...winners,...groups[1]]:winners
 }
 e.champion=field[0];e.complete=!!e.champion
 return e
}
