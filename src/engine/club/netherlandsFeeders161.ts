import {day,warning,type Calendar} from './calendar'
import {poolOrder,type RatingAt} from './pools'
import {promotable} from './eligibility'
import {reserveTeam} from './reserveRules'
import {allocate} from './geography'
import type {Edition} from './types'

export const dutchFeederCodes=['NED.5.a','NED.5.b','NED.5.c','NED.5.d']
const upperCodes=['NED.4.a','NED.4.b']
const pairing=[[0,3],[1,2]]
// Verified KNVB 2025/26 district preferences, used only within the
// capacity-constrained geographical pathway. Future annual draws unknown.
const northEast=new Set(['ACV','DVS’33 Ermelo',"DVS'33 Ermelo",'Excelsior ’31',"Excelsior'31",'SC Genemuiden','Genemuiden SC','Harkemase Boys',"HSC '21",'Hoogeveen','ROHDA Raalte','Sparta Nijkerk','Staphorst','SV Urk','Urk','HHC Hardenberg'])
const westernSouth=new Set(['FC Lisse','Noordwijk','Rijnvogels','Scheveningen','TOGB','VVSB','Zwaluwen','Quick Boys','Katwijk','Rijnsburgse Boys','Excelsior Maassluis'])
const preference=(cal:Calendar,id:string)=>{
  const explicit=cal.input.options.regions?.[id]??cal.input.packs.find(p=>dutchFeederCodes.includes(p.competition)&&p.clubs[id])?.competition
  if(explicit)return explicit
  const name=cal.clubs[id].name
  return northEast.has(name)?'NED.5.d':westernSouth.has(name)?'NED.5.b':undefined
}

// KNVB national promotion/relegation, 2025-26 pp.6–7, 2026-27 pp.7–10:
// Derde A / Vierde A+D and Derde B / Vierde B+C are independent routes.
// Four direct places nationally plus up to four playoff challengers.
// A feeder shortlist has no real match ledger: the three projected distinct
// period candidates and champion are seeded, not treated as actual winners.
export function settleNetherlandsFeeders(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number,rating?:RatingAt){
  if(!dutchFeederCodes.every(code=>cal.input.packs.some(p=>p.competition===code)))return
  const lower=dutchFeederCodes.map(c=>leagues.get(c)),upper=upperCodes.map(c=>leagues.get(c))
  if(lower.some(g=>!g?.complete||g.deferred||cal.input.settings[g.competition]!=='database-only')||
    upper.some(g=>!g?.complete||g.deferred||g.table?.length!==18||cal.input.settings[g.competition]==='database-only'))return
  const pools=lower as Edition[],high=upper as Edition[]
  const next=year+1
  const start=year===2025?'2026-05-27':next+'-05-26'
  for(const [i,indices] of pairing.entries()){
    const target=high[i],code=target.competition
    const groups=indices.map(j=>pools[j]),ranked=target.table!.map(r=>r.club)
    const down=ranked.slice(-2),incumbents=ranked.slice(-4,-2)
    // Do not transfer clubs twice if the upper boundary moved an entrant,
    // or infer relief from missing administrative decisions.
    if([...down,...incumbents].some(id=>!fields.get(code)!.includes(id)))continue
    const candidates=groups.map(g=>{
      const eligible=fields.get(g.competition)!.filter(id=>!reserveTeam(cal.clubs[id],cal.input.options)&&
        promotable(cal,g,id,code,fields)&&!fields.get(code)!.includes(id))
      const overall=poolOrder(cal,g,eligible,rating)
      const champion=overall[0],periods:string[]=[]
      for(let j=0;j<3;j++){
        const winner=poolOrder(cal,g,eligible,rating,g.competition,g.competition+'/period/'+(j+1))
          .find(id=>id!==champion&&!periods.includes(id))
        if(winner)periods.push(winner)
      }
      periods.sort((a,b)=>overall.indexOf(a)-overall.indexOf(b))
      return {champion,periods}
    })
    if(candidates.some(c=>!c.champion||c.periods.length!==3)){
      warning(target,'Insufficient eligible feeder candidates for the two direct and six period places; district exchange withheld.')
      continue
    }
    const [a,b]=candidates.map(c=>c.periods)
    const [h1,h2]=incumbents
    const first=cal.round(target,'district-SF',[
      {home:a[2],away:b[0]},{home:b[2],away:a[0]},
      {home:a[1],away:h1},{home:b[1],away:h2}
    ],start,2,false,false,day(start,3))
    if(!first){target.complete=false;continue}
    const priority=[[a[0],b[0]],[h1],[h2],[a[1],b[1]],[a[2],b[2]]]
    const pos=(id:string)=>priority.findIndex(g=>g.includes(id))
    const order=(a:string,b:string)=>pos(a)<pos(b)?{home:b,away:a}:{home:a,away:b}
    const final=cal.round(target,'district-final',[order(first[2],first[0]),order(first[3],first[1])],day(start,7),2,false,false,day(start,10))
    if(!final){target.complete=false;continue}
    const up=[...candidates.map(c=>c.champion),...final.filter(id=>!incumbents.includes(id))]
    down.push(...incumbents.filter(id=>!final.includes(id)))
    const owner=(id:string)=>groups.find(g=>fields.get(g.competition)!.includes(id))!
    const slots=groups.map(g=>up.filter(id=>owner(id)===g).length)
    const destinations=allocate(down,slots,(id,j)=>{
      const preferred=preference(cal,id)
      return preferred===groups[j].competition?0:preferred&&groups.some(g=>g.competition===preferred)?10:1
    },()=>false,down.length)
    if(!destinations)continue
    target.feederDecision={from:'NED.5',relegated:down,admitted:up}
    fields.set(code,[...fields.get(code)!.filter(id=>!down.includes(id)),...up])
    for(const club of down)target.movements.push({club,kind:'relegation',target:groups[destinations.get(club)!].competition})
    for(const [j,g] of groups.entries()){
      const promoted=up.filter(id=>owner(id)===g)
      fields.set(g.competition,[...fields.get(g.competition)!.filter(id=>!promoted.includes(id)),...down.filter(id=>destinations.get(id)===j)])
      for(const club of promoted)g.movements.push({club,kind:'promotion',target:code})
    }
    warning(target,'Vierde Divisie champions and replacement period entrants projected from seeded eligible regional pools; future administrator decisions and geographical redraw are unconfirmed.')
  }
}
