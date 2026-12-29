import {type Calendar,season,warning} from './calendar'
import type {Club,CupRule,Edition,Pack,Score,Start} from './types'
import {shuffle} from './match'
import {expansionPack} from './domesticExpansion'
import raw from './cafNational160.json'
import {moroccoCup160,moroccoCup160Rule,moroccoCup160Entries,moroccoCup160Clubs} from './moroccoCup160'
import {tunisiaCup160,tunisiaCup160Clubs} from './tunisiaCup160'
import {nigeriaPrior160,nigeriaPrior160Clubs} from './nigeriaPrior160'
import {rsaCupOpening160,rsaCupOpening160Clubs} from './rsaCupOpening160'
import {angolaCup160,angolaCup160Clubs} from './angolaCup160'
import {tanzaniaCup160,tanzaniaCup160Clubs,tanzaniaCup160Reservations} from './tanzaniaCup160'

import {cafJulyArchive,cafJulyArchiveRule,cafJulyArchiveEntries,cafJulyArchiveClubs} from './cafJulyArchives160'

const codes={'RSA.Cup':'Nedbank Cup','NGA.Cup':'President Federation Cup','TUN.Cup':'Coupe de Tunisie','MAR.Cup':'Coupe du Trône','ANG.Cup':'Taça de Angola','TAN.Cup':'CRDB Bank Federation Cup'} as const
export const isCafNational160=(code:string,start?:Start)=>Object.hasOwn(codes,code)||(start==='2026-07-01'&&!!cafJulyArchiveRule(code))
const hostOf=(code:string)=>code.split('.')[0]
export function cafNational160Rule(code:string,start?:Start):CupRule|undefined{
 if(start==='2026-07-01'&&cafJulyArchiveRule(code))return cafJulyArchiveRule(code)
 if(!isCafNational160(code))return
 if(code==='MAR.Cup')return moroccoCup160Rule()
 if(code==='TAN.Cup')return {generated:true,special:true,calendar:'winter',from:['TAN.1'],rounds:[]}
 if(code==='ANG.Cup')return {generated:true,special:true,calendar:'winter',from:['ANG.1'],rounds:[]}
 if(code==='TUN.Cup')return {generated:true,special:true,calendar:'winter',from:['TUN.1','TUN.2.a','TUN.2.b'],rounds:[]}
 return {generated:true,special:true,calendar:code==='NGA.Cup'?'summer':'winter',from:code==='RSA.Cup'?['RSA.1','RSA.2']:['NGA.1'],rounds:[]}
}
export function cafNational160Entries(start:Start){
 return [...Object.entries(codes).filter(([code])=>code!=='MAR.Cup').map(([competition,title])=>({competition,title,season:competition==='NGA.Cup'?'2026':season(start==='2026-01-01'?2025:2026),tier:null,status:'generated' as const,teams:0,results:0,elo:0,ties:0})),...moroccoCup160Entries(start),...cafJulyArchiveEntries(start)]
}
// Only the July anchor can know this archive. Respect existing runtime club
// records; supply relegated clubs and verified cup-only identities separately.
export function cafNational160Clubs(code:string,start:Start):Record<string,Club>{
 if(start==='2026-07-01'&&cafJulyArchiveRule(code))return cafJulyArchiveClubs(code,start)
 if(code==='MAR.Cup')return moroccoCup160Clubs(start)
 if(code==='TUN.Cup')return tunisiaCup160Clubs(start)
 if(code==='ANG.Cup')return angolaCup160Clubs(start)
 if(code==='TAN.Cup')return tanzaniaCup160Clubs(start)
 if(code==='RSA.Cup'&&start==='2026-01-01')return rsaCupOpening160Clubs(start)
 if(code==='NGA.Cup'&&start==='2026-01-01')return nigeriaPrior160Clubs(start)
 if(!isCafNational160(code)||start!=='2026-07-01')return {}
 const host=hostOf(code), active=new Set(cafNational160Rule(code)!.from!.flatMap(c=>Object.keys(expansionPack(start,c)?.clubs??{})))
 return {...(code==='NGA.Cup'?nigeriaPrior160Clubs(start):{}),...Object.fromEntries(Object.values(raw.clubs).filter(c=>c.association===host&&!active.has(c.id)).map(c=>[c.id,c]))}
}
export function cafNational160Reservations(start:Start,packs:Pack[]){
 return [...(start==='2026-07-01'&&packs.some(p=>p.competition==='NGA.Cup')?[raw.nigeriaFinal]:[]),...tanzaniaCup160Reservations(start,packs)]
}
type Game={stage:string;date:string;home:string;away:string;score:Score;counts?:boolean}
const finish=(e:Edition,winner?:string)=>{if(winner){e.complete=true;e.champion=winner}return e}
const defer=(e:Edition,reason:string)=>{e.deferred=true;warning(e,reason);return e}
const dateValid=(value:string)=>/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
const valid=(cal:Calendar,ids:string[],host:string)=>new Set(ids).size===ids.length&&ids.every(id=>cal.clubs[id]?.association===host&&!cal.clubs[id].placeholder)
function archive(cal:Calendar,e:Edition,rows:Game[]){
 for(const [i,g] of rows.entries()){
  const margin=g.score.hg-g.score.ag||(g.score.kicks?g.score.kicks[0]-g.score.kicks[1]:0)
  cal.game(e,{...g,source:'historical',winner:margin>0?g.home:g.away,leg:1,tie:g.stage+'.'+i,deciding:true,neutral:g.stage==='final'||e.competition==='NGA.Cup'},undefined,true)
 }
}
export function cafNational160(cal:Calendar,p:Pack,year:number,current:Map<string,Edition>){
 const code=p.competition,host=hostOf(code),isNigeria=host==='NGA',label=isNigeria?String(year):season(year)
 if(cal.input.start==='2026-07-01'&&cafJulyArchiveRule(code))return cafJulyArchive(cal,p,year)
 if(code==='MAR.Cup')return moroccoCup160(cal,p,year,current)
 if(code==='TUN.Cup')return tunisiaCup160(cal,p,year,current)
 if(code==='ANG.Cup')return angolaCup160(cal,p,year,current)
 if(code==='TAN.Cup')return tanzaniaCup160(cal,p,year,current)
 if(code==='RSA.Cup'&&year===2025&&cal.input.start==='2026-01-01')return rsaCupOpening160(cal,p,year)
 if(isNigeria&&year===2026)nigeriaPrior160(cal,p)
 if(!isNigeria&&year===2026&&cal.input.start==='2026-07-01'){
  const past=cal.open(code,p.title,'2025-26',[])
  if(valid(cal,[...new Set(raw.RSA.flatMap(g=>[g.home,g.away]))],host)){
   archive(cal,past,raw.RSA as Game[])
   finish(past,past.fixtures.at(-1)?.winner)
   warning(past,'Complete published main knockout bracket; preliminary qualification not reconstructed.')
  }else defer(past,'Published archive identities missing.')
 }
 const e=cal.open(code,p.title,label,[])
 if(isNigeria&&year===2026&&cal.input.start==='2026-07-01'){
  const ids=[...new Set(raw.NGA.flatMap(g=>[g.home,g.away]))]
  if(!valid(cal,ids,host))return defer(e,'Published last-32 identities unavailable.')
  archive(cal,e,raw.NGA as Game[])
  warning(e,'Verified last 32 through semifinals. Ejigbo City–Nasarawa United was a 0–3 administrative walkover, not a played match. Earlier rounds have conflicting results. Final pairing and date announced June 18; result simulated; tie procedure projected from previous final.')
  const g=cal.game(e,{...raw.nigeriaFinal,stage:'final',leg:1,tie:'final.1',deciding:true,neutral:true,publishedPairing:true,publishedDate:true},undefined,true)
  return finish(e,g.winner)
 }
 // Future and January main draw only when the complete eligible field is
 // supplied under the existing dated registryField contract. Never choose
 // unidentified state or provincial qualifiers by strength.
 const packet=cal.regulation(code,label)?.registryField
 const groups=packet?.groups??[]
 if(!packet?.source?.trim()||!dateValid(packet.knownBy)||packet.knownBy>cal.input.start||
  groups.length!==(isNigeria?1:3)||groups.some((g,i)=>g.length!==(isNigeria?64:[16,8,8][i]))||!valid(cal,groups.flat(),host))
  return defer(e,isNigeria?'A complete dated 64-club state qualifier field is required.':'Requires dated 16 Premiership, eight Championship qualifiers and eight SAFA provincial qualifiers.')
 if(!isNigeria){
  const first=new Set(Object.keys(current.get('RSA.1')?.clubs??{}))
  const second=new Set(Object.keys(current.get('RSA.2')?.clubs??{}))
  if(first.size!==16||groups[0].some(id=>!first.has(id))||second.size!==16||groups[1].some(id=>!second.has(id))||groups[2].some(id=>first.has(id)||second.has(id)))
   return defer(e,'Nedbank Cup qualifier packet conflicts with the current league memberships.')
 }
 let field=groups.flat()
 warning(e,'Declared qualifier field; future draws and match days projected. Single-leg knockout.')
 const stages=isNigeria?['R64','R32','R16','QF','SF','final']:['R32','R16','QF','SF','final']
 const dates=isNigeria?['05-16','05-27','06-06','06-11','06-17','07-11']:['02-04','02-20','03-07','04-04','05-02']
 for(const [i,stage] of stages.entries()){
  const order=shuffle(field.slice().sort(),cal.input.seed,code+'/'+label+'/'+stage)
  const date=(year+(isNigeria?0:1))+'-'+dates[i]
  if(date<cal.input.start)return defer(e,'Cannot generate elapsed knockout rounds.')
  const next=cal.round(e,stage,Array.from({length:order.length/2},(_,j)=>({home:order[2*j],away:order[2*j+1]})),date,1,stage==='final')
  if(!next)return e
  field=next
 }
 return finish(e,field[0])
}
