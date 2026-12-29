import {season,warning,type Calendar} from './calendar'
import {expansionEntries,expansionPack} from './domesticExpansion'
import {shuffle} from './match'
import type {Club,Edition,Pack,Pairing,Score,Start} from './types'
import data from './tanzaniaCup160.json'

type ArchiveGame={stage:string,date:string,home:string,away:string,score:Score}
const field=(rows:ArchiveGame[])=>[...new Set(rows.flatMap(g=>[g.home,g.away]))]
const priorIds=field(data.prior as ArchiveGame[]), openingIds=field(data.opening as ArchiveGame[])
const valid=(cal:Calendar,ids:string[])=>new Set(ids).size===ids.length&&ids.every(id=>cal.clubs[id]?.association==='TAN'&&!cal.clubs[id].placeholder)
const dateValid=(value:string)=>/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
function defer(e:Edition,reason:string){e.deferred=true;warning(e,reason);return e}
function finish(e:Edition,champion?:string){if(champion){e.champion=champion;e.complete=true}return e}
function record(cal:Calendar,e:Edition,rows:ArchiveGame[]){
 for(const [i,g] of rows.entries()){
  const margin=g.score.hg-g.score.ag||(g.score.kicks?g.score.kicks[0]-g.score.kicks[1]:0)
  cal.game(e,{...g,source:'historical',winner:margin>0?g.home:g.away,leg:1,tie:g.stage+'.'+i,deciding:true,neutral:g.stage==='final'},undefined,true)
 }
}

// Both archive windows use exact identities; historical-only clubs are not
// installed into any league and receive neither fabricated ratings nor rosters.
export function tanzaniaCup160Clubs(start:Start):Record<string,Club>{
 const active=new Set(expansionEntries(start).filter(e=>e.competition.startsWith('TAN.')&&e.tier!==null).flatMap(e=>Object.keys(expansionPack(start,e.competition)?.clubs??{})))
 return Object.fromEntries((start==='2026-01-01'?priorIds:openingIds).filter(id=>!active.has(id)).map(id=>[id,data.clubs[id as keyof typeof data.clubs]]))
}
export function tanzaniaCup160Reservations(start:Start,packs:Pack[]){
 return start==='2026-07-01'&&packs.some(p=>p.competition==='TAN.Cup')?[data.final]:[]
}
export function tanzaniaCup160(cal:Calendar,p:Pack,year:number,_current:Map<string,Edition>){
 const code=p.competition,label=season(year)
 if(year===2025&&cal.input.start==='2026-01-01'){
  const past=cal.open(code,p.title,'2024-25',[])
  if(priorIds.length===32&&valid(cal,priorIds)){
   record(cal,past,data.prior as ArchiveGame[])
   finish(past,past.fixtures.at(-1)?.winner)
   warning(past,'Complete published round-of-32 through final historical results. Earlier qualification not reconstructed.')
  }else defer(past,'Published 2024-25 main-round historical identities unavailable.')
 }
 if(year===2026&&cal.input.start==='2026-07-01'){
  const past=cal.open(code,p.title,'2025-26',[])
  if(openingIds.length===16&&valid(cal,openingIds)){
   cal.extendEditionWindow(past,'2026-07-05')
   record(cal,past,data.opening as ArchiveGame[])
   // Published 24 June 2026: the final remains unplayed at the July cut-off.
   // Preserve announced date/ground neutrality and never load actual July result.
   finish(past,cal.game(past,{...data.final,stage:'final',leg:1,tie:'final.1',deciding:true,publishedPairing:true,publishedDate:true,neutral:true},undefined,true).winner)
   warning(past,'Published round-of-16 through semifinal historical results; earlier qualifiers and R32 results not reconstructed. Final scheduled 4 July at neutral Pemba as announced 24 June; result projected.')
  }else defer(past,'Published 2025-26 round-of-16 identities unavailable.')
 }
 const e=cal.open(code,p.title,label,[])
 const packet=cal.regulation(code,label)?.registryField
 const groups=packet?.groups??[]
 if(!packet?.source?.trim()||!dateValid(packet.knownBy)||packet.knownBy>cal.input.start||groups.length!==1||groups[0].length!==32||!valid(cal,groups[0]))
  return defer(e,'Future Federation Cup requires dated national round-of-32 entrants. No incomplete preliminary results, inferred league memberships or later published field used.')
 let drawField=groups[0]
 for(const id of drawField)cal.add(e,id)
 warning(e,'Declared national round-of-32 field; earlier qualification not reconstructed, later draws and calendar projected.')
 for(const [stage,on] of [['R32','03-01'],['R16','04-10'],['QF','05-16'],['SF','05-31'],['final','06-29']]){
  const drawn=shuffle(drawField.slice().sort(),cal.input.seed,code+'/'+label+'/'+stage)
  const pairs:Pairing[]=Array.from({length:drawn.length/2},(_,i)=>({home:drawn[2*i],away:drawn[2*i+1]}))
  const winners=cal.round(e,stage,pairs,String(year+1)+'-'+on,1,stage==='final',stage==='R32'||stage==='R16'||stage==='QF')
  if(!winners)return e
  drawField=winners
 }
 return finish(e,drawField[0])
}
