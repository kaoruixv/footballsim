import {type Calendar,season,warning} from './calendar'
import type {Club,CupRule,Edition,Pack,Score,Start} from './types'
import {shuffle} from './match'
import {expansionPack} from './domesticExpansion'
import data from './moroccoCup160.json'

const code='MAR.Cup',title='Coupe du Trône'
export function moroccoCup160Rule():CupRule{return {generated:true,special:true,calendar:'winter',from:['MAR.1','MAR.2'],rounds:[]}}
export function moroccoCup160Entries(_start:Start){return [{competition:code,title,season:'2024-25',tier:null,status:'generated' as const,teams:0,results:0,elo:0,ties:0}]}
export function moroccoCup160Clubs(start:Start):Record<string,Club>{
 const active=new Set(['MAR.1','MAR.2'].flatMap(c=>Object.keys(expansionPack(start,c)?.clubs??{})))
 const ids=new Set(start==='2026-01-01'?data.janIds:Object.keys(data.clubs))
 return Object.fromEntries(Object.values(data.clubs).filter(c=>ids.has(c.id)&&!active.has(c.id)).map(c=>[c.id,c]))
}
// There is no cutoff-known future date: the outstanding R32 was postponed
// without a replacement date by July 1. Its pairing is known, not its date.
const finish=(e:Edition,winner?:string)=>{if(winner){e.complete=true;e.champion=winner}return e}
const defer=(e:Edition,message:string)=>{e.deferred=true;warning(e,message);return e}
const valid=(cal:Calendar,ids:string[])=>new Set(ids).size===ids.length&&ids.every(id=>cal.clubs[id]?.association==='MAR'&&!cal.clubs[id].placeholder)
const dateValid=(date:string)=>/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date
function historical(cal:Calendar,e:Edition,stage:string,home:string,away:string,date:string,score:Score,tie:string){
 const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
 if(!margin)throw new Error('Unresolved recorded Throne Cup tie '+tie)
 return cal.game(e,{stage,home,away,date,score,tie,leg:1,deciding:true,neutral:stage==='final',source:'historical',winner:margin>0?home:away},undefined,true)
}
function stageFor(n:number){return n<=16?'R32':n<=24?'R16':n<=28?'QF':n<=30?'SF':'final'}
function opening(cal:Calendar,e:Edition){
 const ids=data.opening.flatMap(g=>[g.home,g.away])
 if(!valid(cal,ids))return defer(e,'Published last-32 entry identities unavailable.')
 warning(e,'2024–25 edition was still unfinished on July 1, 2026. Recorded May scores and April bracket preserved. The outstanding R32 and later dates are provisional projections, not announced dates. Earlier regional qualification rounds are not reconstructed.')
 const winners:Record<number,string|undefined>={}
 for(const row of data.opening){
  const {number,home,away}=row,tie='R32.'+number
  if(row.score&&row.date)winners[number]=historical(cal,e,'R32',home,away,row.date,row.score as Score,tie).winner
  else winners[number]=cal.game(e,{stage:'R32',home,away,date:'2026-08-12',tie,leg:1,deciding:true,publishedPairing:true}).winner
 }
 // The complete April 28 draw determined winner-paths through the semis.
 // Seven R16 pairings (all except the postponed match's path) are known
 // already, so project those fixtures without waiting for the final R32.
 for(const [i,[a,b]] of data.pendingBracket.entries()){
  const number=i+17,home=winners[a],away=winners[b],stage=stageFor(number)
  if(!home||!away)continue
  const date=number<=24?'2026-09-02':number<=28?'2026-10-07':number<=30?'2026-11-04':'2026-12-02'
  const known=number<=24&&a!==7&&b!==7
  winners[number]=cal.game(e,{stage,home,away,date,tie:stage+'.'+number,leg:1,deciding:true,neutral:number===31,...(known?{publishedPairing:true as const}:{})}).winner
 }
 return finish(e,winners[31])
}
// Both anchors begin with the actual prior 2023–24 archive. At January the
// next delayed edition is unknown. July has a dated draw and 15 of 16 R32
// results. Later seasons remain conditional on a complete declared field.
export function moroccoCup160(cal:Calendar,p:Pack,year:number,_current:Map<string,Edition>){
 const january=cal.input.start==='2026-01-01',first=january?2025:2026
 const label=season(year-(january?1:2))
 if(year===first){
  const archive=cal.open(code,p.title,'2023-24',[])
  if(valid(cal,data.janIds)){
   for(const [i,row] of data.archive.entries())historical(cal,archive,row.stage,row.home,row.away,row.date,row.score as Score,row.stage+'.'+(i+1))
   finish(archive,archive.fixtures.at(-1)?.winner)
   warning(archive,'Recorded 2023–24 edition played in March–June 2025. Archive starts at the last 32; preceding regional qualification not reconstructed.')
  }else defer(archive,'Published 2023–24 archive identities unavailable.')
 }
 const e=cal.open(code,p.title,label,[])
 cal.extendEditionWindow(e,(year+1)+'-07-01')
 if(!january&&year===first)return opening(cal,e)
 // The latest confirmed format has 16 clubs in each geographical draw.
 // Require the actual declared field and its source: no strength-ranked
 // substitute from leagues or unconfirmed promotion/licensing candidates.
 const packet=cal.regulation(code,label)?.registryField
 const groups=packet?.groups??[]
 if(!packet?.source?.trim()||!dateValid(packet.knownBy)||packet.knownBy>cal.input.start||groups.length!==2||groups.some(g=>g.length!==16)||!valid(cal,groups.flat()))
  return defer(e,'Requires a complete dated 32-club entry field divided into two 16-club regional groups for this edition.')
 warning(e,'Declared qualifier field; geographically grouped initial draw and subsequent bracket/dates projected using the latest confirmed edition. No new league membership or continental licence inferred.')
 const field=groups.flatMap((g,i)=>shuffle(g.slice().sort(),cal.input.seed,code+'/'+label+'/regional-'+i))
 const dates=['02-10','03-10','04-07','05-05','06-02'].map(d=>(year+1)+'-'+d)
 if(dates[0]<cal.input.start)return defer(e,'Cannot generate an elapsed knockout round.')
 const winners:Record<number,string|undefined>={}
 for(let i=0;i<16;i++)winners[i+1]=cal.game(e,{stage:'R32',home:field[2*i],away:field[2*i+1],date:dates[0],tie:'R32.'+(i+1),leg:1,deciding:true}).winner
 for(const [i,[a,b]] of data.pendingBracket.entries()){
  const number=i+17,home=winners[a],away=winners[b],stage=stageFor(number)
  if(!home||!away)continue
  const date=dates[number<=24?1:number<=28?2:number<=30?3:4]
  winners[number]=cal.game(e,{stage,home,away,date,tie:stage+'.'+number,leg:1,deciding:true,neutral:number===31}).winner
 }
 return finish(e,winners[31])
}
