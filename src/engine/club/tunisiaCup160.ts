import {season,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {expansionPack} from './domesticExpansion'
import type {Club,Edition,Pack,Pairing,Score,Start} from './types'
import data from './tunisiaCup160.json'

const leagueCodes=['TUN.1','TUN.2.a','TUN.2.b','TUN.3.1','TUN.3.2','TUN.3.3','TUN.3.4']
type ArchiveGame={stage:string,date:string,home:string,away:string,score:Score}
const openingIds=[...data.openingProfessional.flat(),...data.openingAmateur.flat(),data.openingBye,...data.openingTop]
const archiveIds=[...new Set(data.archive.flatMap(g=>[g.home,g.away]))]
const valid=(cal:Calendar,ids:string[])=>new Set(ids).size===ids.length&&ids.every(id=>cal.clubs[id]?.association==='TUN'&&!cal.clubs[id].placeholder)
const declaredDate=(value:string)=>/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
const equalField=(a:string[],b:string[])=>a.length===b.length&&new Set(a).size===a.length&&a.every(id=>b.includes(id))
const currentIds=(current:Map<string,Edition>,code:string)=>Object.keys(current.get(code)?.clubs??{})
function pairs(ids:string[]):Pairing[]{
 return Array.from({length:Math.floor(ids.length/2)},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
}
function defer(e:Edition,reason:string){e.deferred=true;warning(e,reason);return e}
function finish(e:Edition,champion?:string){if(champion){e.champion=champion;e.complete=true}return e}

// Include the exact opening cup-only clubs and active-pyramid exceptions, not
// inferred registrations. The archived July pack never carries January-only
// preliminary entrants, and the January pack carries no July results.
export function tunisiaCup160Clubs(start:Start):Record<string,Club>{
 const active=new Set(leagueCodes.flatMap(code=>Object.keys(expansionPack(start,code)?.clubs??{})))
 const ids=new Set(start==='2026-01-01'?openingIds:archiveIds)
 return Object.fromEntries(Object.values(data.clubs).filter(c=>ids.has(c.id)&&!active.has(c.id)).map(c=>[c.id,c]))
}

function project(cal:Calendar,e:Edition,firstPro:Pairing[],firstAm:Pairing[],firstProBye:string[],firstAmBye:string[],top:string[],year:number,published:boolean){
 // The published December field has 27+70. The professional bye was explicit;
 // later amateur odd-survivor bye is a projection, not a historical draw.
 const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,e.competition+'/'+e.season+'/'+stage)
 const date=(monthDay:string)=>String(year+1)+'-'+monthDay
 function round(stage:string,drawn:Pairing[],on:string,known=false,neutral=false){
  if(!known)return cal.round(e,stage,drawn,date(on),1,neutral)
  const winners=drawn.map(({home,away},i)=>cal.game(e,{home,away,stage,date:date(on),leg:1,tie:stage+'.'+(i+1),deciding:true,publishedPairing:true}).winner)
  return winners.every(Boolean)?winners as string[]:undefined
 }
 const pro=round('Preliminary 1 – Ligue II',firstPro,'01-10',published)
 const amateur=round('Preliminary 1 – amateur',firstAm,'01-10',published)
 if(!pro||!amateur)return e
 const amateurSurvivors=draw([...amateur,...firstAmBye],'Preliminary 2 – amateur')
 const next=round('Preliminary 2 – amateur',pairs(amateurSurvivors),'01-24')
 if(!next)return e
 const amateurQualifiers=[...next,...(amateurSurvivors.length%2?[amateurSurvivors.at(-1)!]:[])]
 const qualifiers=[...pro,...firstProBye,...amateurQualifiers]
 if(qualifiers.length!==32)return defer(e,'Preliminary qualifier count does not match the federal national field.')
 const last=round('Final preliminary',pairs(draw(qualifiers,'Final preliminary')),'02-07')
 if(!last)return e
 let field=[...last,...top]
 for(const [stage,on] of [['R32','03-21'],['R16','04-18'],['QF','05-02'],['SF','05-16'],['final','05-30']]){
  const winners=round(stage,pairs(draw(field,stage)),on,false,stage==='final')
  if(!winners)return e
  field=winners
 }
 return finish(e,field[0])
}

export function tunisiaCup160(cal:Calendar,p:Pack,year:number,current:Map<string,Edition>){
 const code=p.competition,label=season(year)
 if(year===2026&&cal.input.start==='2026-07-01'){
  const past=cal.open(code,p.title,'2025-26',[])
  if(valid(cal,archiveIds)&&archiveIds.length===32){
   for(const [i,g] of (data.archive as ArchiveGame[]).entries()){
    const margin=g.score.hg-g.score.ag||(g.score.kicks?g.score.kicks[0]-g.score.kicks[1]:0)
    cal.game(past,{...g,source:'historical',winner:margin>0?g.home:g.away,leg:1,tie:g.stage+'.'+i,deciding:true,neutral:g.stage==='final'},undefined,true)
   }
   finish(past,past.fixtures.at(-1)?.winner)
   warning(past,'Complete published 32-club national knockout bracket. Earlier preliminary rounds not reconstructed.')
  }else defer(past,'Published round-of-32 archive identities unavailable.')
 }
 const e=cal.open(code,p.title,label,[])
 if(year===2025&&cal.input.start==='2026-01-01'){
  if(!valid(cal,openingIds)||!equalField(currentIds(current,'TUN.1'),data.openingTop))
   return defer(e,'Published December preliminary field or current Ligue I identities unavailable.')
  for(const id of openingIds)cal.add(e,id)
  warning(e,'Published 25 December 2025 preliminary pairings and Ligue II bye; 10–11 January window. Individual kickoff dates, later draws, and grounds projected. Actual 27 professional and 70 amateur/regional entries differ from the regulations; a projected amateur bye in the second round supplies 18 survivors.')
  return project(cal,e,data.openingProfessional.map(([home,away])=>({home,away})),data.openingAmateur.map(([home,away])=>({home,away})),[data.openingBye],[],data.openingTop,year,true)
 }
 // Future FTF article 52 bis gives 28 Ligue II + 71 amateur nominees; the
 // published 2025/26 field is not a permanent registration source.
 const packet=cal.regulation(code,label)?.registryField
 const groups=packet?.groups??[]
 const top=currentIds(current,'TUN.1')
 const second=[...currentIds(current,'TUN.2.a'),...currentIds(current,'TUN.2.b')]
 if(!packet?.source?.trim()||!declaredDate(packet.knownBy)||packet.knownBy>cal.input.start||groups.length!==2||groups[0].length!==28||groups[1].length!==71||top.length!==16||!valid(cal,[...top,...groups.flat()])||!equalField(second,groups[0]))
  return defer(e,'Future Tunisian cup requires dated 28 Ligue II entrants, 71 amateur/regional nominees and current 16 Ligue I clubs.')
 const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,code+'/'+label+'/'+stage)
 const pro=draw(groups[0],'Preliminary 1 – Ligue II'),amateur=draw(groups[1],'Preliminary 1 – amateur')
 for(const id of [...top,...groups.flat()])cal.add(e,id)
 warning(e,'Declared qualifier field under FTF Article 52 bis; draws and dates projected. No inferred amateur registrations.')
 return project(cal,e,pairs(pro),pairs(amateur),[],[amateur.at(-1)!],top,year,false)
}
