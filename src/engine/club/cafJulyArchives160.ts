import {type Calendar,season,warning} from './calendar'
import type {Club,CupRule,Edition,Pack,Score,Start} from './types'
import {expansionPack} from './domesticExpansion'
import previousAlgeria from './algeriaCup-2025.json'
import archives from './cafJulyArchives160.json'

export const cafJulyArchiveCodes=['EGY.Cup','GHA.Cup','ALG.Cup'] as const
type Code=typeof cafJulyArchiveCodes[number]
type Game={stage:string,date:string,home:string,away:string,score:Score}
const titles:Record<Code,string>={'EGY.Cup':'Egypt Cup','GHA.Cup':'MTN FA Cup','ALG.Cup':'Coupe d’Algérie'}
const sourceLeagues:Record<Code,string[]>={
 'EGY.Cup':['EGY.1','EGY.2','EGY.3.1b','EGY.3.2a','EGY.3.2b','EGY.3.3a'],
 'GHA.Cup':['GHA.1','GHA.2.1a','GHA.2.1b','GHA.2.2','GHA.2.3'],
 'ALG.Cup':['ALG.1','ALG.2.ce','ALG.2.cw','ALG.3.ce','ALG.3.cw','ALG.3.e','ALG.3.se','ALG.3.sw-a','ALG.3.sw-b','ALG.3.w']
}
const supported=(code:string):code is Code=>Object.hasOwn(titles,code)
export function cafJulyArchiveRule(code:string):CupRule|undefined{
 if(supported(code))return {generated:true,special:true,calendar:'winter',from:sourceLeagues[code].slice(),rounds:[]}
}
// Archive selectable at the later anchor only; the most recent verified
// edition remains labelled 2025-26, not the unverified 2026-27 field.
export function cafJulyArchiveEntries(start:Start){
 return start==='2026-07-01'?cafJulyArchiveCodes.map(competition=>({competition,title:titles[competition],season:'2025-26',tier:null,status:'generated' as const,teams:0,results:0,elo:0,ties:0})):[]
}
// Cup-only historical entrants use their existing stable identities and null
// ratings. Current league pack records take precedence; no new memberships.
export function cafJulyArchiveClubs(code:string,start:Start):Record<string,Club>{
 if(start!=='2026-07-01'||!supported(code))return {}
 const active=new Set(sourceLeagues[code].flatMap(c=>Object.keys(expansionPack(start,c)?.clubs??{})))
 return Object.fromEntries(Object.values(archives[code].clubs).filter(c=>!active.has(c.id)).map(c=>[c.id,c]))
}
function defer(e:Edition,message:string){e.deferred=true;warning(e,message);return e}
function allGames(code:Code):Game[]{
 const later=archives[code].archive as Game[]
 if(code!=='ALG.Cup')return later
 return [...(previousAlgeria.matches as unknown as [string,string,string,string,Score][]).map(([stage,date,home,away,score])=>({stage,date,home,away,score})),...later]
}
export function cafJulyArchive(cal:Calendar,p:Pack,year:number){
 const code=p.competition
 if(!supported(code))throw new Error('Unsupported CAF July archive '+code)
 if(cal.input.start==='2026-07-01'&&year===2026){
  const archive=cal.open(code,p.title,'2025-26',[])
  const data=archives[code],ids=Object.keys(data.clubs),rows=allGames(code),size=code==='ALG.Cup'?64:32
  // Validate whole field before writing even one historical fixture. Never
  // represent a partial/contradictory bracket as a settled qualification cup.
  const remaining=new Set(ids)
  let valid=ids.length===size&&rows.length===size-1&&ids.every(id=>cal.clubs[id]?.association===code.slice(0,3)&&!cal.clubs[id].placeholder)
  for(const g of rows){
   const margin=g.score.hg-g.score.ag||(g.score.kicks?g.score.kicks[0]-g.score.kicks[1]:0)
   if(!remaining.has(g.home)||!remaining.has(g.away)||g.home===g.away||!margin||g.date>='2026-07-01'){valid=false;break}
   remaining.delete(margin>0?g.away:g.home)
  }
  if(!valid||remaining.size!==1||!remaining.has(data.champion)||rows.at(-1)?.stage!=='final'){
   defer(archive,'Complete historical knockout evidence or verified club identities unavailable.')
  }else{
   for(const [i,g] of rows.entries()){
    const margin=g.score.hg-g.score.ag||(g.score.kicks?g.score.kicks[0]-g.score.kicks[1]:0)
    cal.game(archive,{...g,source:'historical',winner:margin>0?g.home:g.away,leg:1,tie:g.stage+'.'+i,
      deciding:true,neutral:g.stage==='final',...(code==='GHA.Cup'&&(g.stage==='R32'||g.stage==='R16')?{directKicks:true}:{})},undefined,true)
   }
   archive.complete=true;archive.champion=data.champion
   warning(archive,'Complete verified '+(size===64?'64':'32')+'-club national knockout archive. Earlier qualifying rounds outside scope; no invented fixtures, scores or entrants.')
  }
 }
 return defer(cal.open(code,p.title,season(year),[]),'A complete dated qualifier field for this edition is unavailable; no draw or title inferred.')
}
