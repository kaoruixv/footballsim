import data from './newZealand.json'
import {Calendar,day,warning} from './calendar'
import {league} from './domestic'
import {promotable} from './eligibility'
import {standings} from './formats'
import {check,shuffle} from './match'
import type {Edition,LeagueRule,Pack} from './types'

export const nzRegions=['NZL.2.north','NZL.2.central','NZL.2.south']
const slots=[4,3,2]
const reserves=new Set(data.reserve)
const reserve=(id:string)=>reserves.has(id)
const coefficients:Record<string,number>=data.history
const leagueRule:LeagueRule={calendar:'summer',legs:1,opens:'09-26',closes:'12-05',provisional:true}
export function nzRules(rules:Record<string,LeagueRule>,fields:Map<string,string[]>,year:number){
  if(year>=2027)for(const code of nzRegions)if(fields.has(code)&&rules[code])rules[code].size=fields.get(code)!.length
}
function groupTable(groups:Edition[],weighted=false){
  return groups.map(e=>e.table!.filter(r=>!reserve(r.club)).sort((a,b)=>{
    if(!weighted)return a.rank-b.rank
    const coeff=(r:typeof a)=>(coefficients[r.club]??0)+30*(e.table!.length+1-r.rank)
    return coeff(b)-coeff(a)||a.rank-b.rank||a.club.localeCompare(b.club)
  }).map(r=>r.club))
}
export function nzChampionship(cal:Calendar,p:Pack,year:number,leagues:Map<string,Edition>,fields:Map<string,string[]>){
  const groups=nzRegions.map(code=>leagues.get(code))
  const label=String(year)
  if(year===2026 && !groups.every(e=>e?.complete&&e.table)){
    const e=cal.open(p.competition,p.title,label,[])
    warning(e,'Championship field awaits all three regional final tables.')
    if(groups.some(e=>e?.deferred))e.deferred=true
    leagues.set(p.competition,e)
    return
  }
  const selections=year===2026?groupTable(groups as Edition[]):undefined
  const ids=selections?[...selections.flatMap((ids,i)=>ids.slice(0,slots[i])),...data.reserve]:fields.get(p.competition)!
  if(ids.length!==(year===2026?11:12)){
    const e=cal.open(p.competition,year===2026?p.title:'National League',label,[])
    warning(e,'National field awaits the 2026 transition playoff.')
    leagues.set(p.competition,e)
    return
  }
  if(year===2026){
    const ranked=groupTable(groups as Edition[],true)
    const candidates=ranked.map((r,i)=>r[slots[i]])
    check(candidates.every(Boolean),'Missing New Zealand transition candidates')
    const playoff=cal.open('NZL.Transition','2027 National League Qualification Playoff',label,candidates)
    warning(playoff,'Weighted 2022–2025 positions plus simulated 2026 finishing positions. Three-team mini-league; no actual September outcome imported.')
    for(const [i,[h,a]] of [[2,1],[1,0],[0,2]].entries())cal.game(playoff,{home:candidates[h],away:candidates[a],date:year+'-09-'+['06','13','19'][i],stage:'league',round:i+1})
    playoff.table=standings(candidates,playoff.fixtures,{},leagueRule,cal.input.seed,'NZL.Transition/2026')
    playoff.complete=playoff.fixtures.every(f=>f.score)
    if(playoff.complete){
      playoff.champion=playoff.table[0].club
      const next=[...ranked.flatMap((r,i)=>r.slice(0,slots[i])),...data.reserve,playoff.champion]
      fields.set(p.competition,next)
      for(const group of groups as Edition[]){
        const qualified=next.filter(id=>group.clubs[id])
        for(const club of qualified)group.movements.push({club,kind:'promotion',target:p.competition})
        fields.set(group.competition,fields.get(group.competition)!.filter(id=>!next.includes(id)))
      }
    }
  }
  // The league table stays regular-season only. Reserves have protected
  // championship entry but cannot take the amateur national title.
  const rule:LeagueRule=year===2026?{...leagueRule,size:11}:{...leagueRule,size:12,legs:2,opens:'03-27',closes:'09-25'}
  const e=league(cal,p.competition,year===2026?p.title:'National League',ids,year,rule)
  leagues.set(p.competition,e)
  if(year>=2027)warning(e,'2027 full-season format. Finals detail and same-region exchange are provisional; professional licences are not awarded.')
  if(!e.complete||!e.table)return
  delete e.champion;e.complete=false
  const eligible=e.table.filter(r=>!reserve(r.club))
  const last=e.fixtures.reduce((d,f)=>f.date>d?f.date:d,year+(year===2026?'-12-05':'-09-25'))
  const final=cal.tie(e,'championship-final',eligible[0].club,eligible[1].club,day(last,7),1)
  if(!final)return
  e.champion=final.winner;e.complete=true
  e.movements.push({club:e.champion,kind:'qualification',target:'OFC.cl',entry:'group'})
  if(year>=2027)nzExchange(cal,e,leagues,fields)
}
function nzExchange(cal:Calendar,national:Edition,leagues:Map<string,Edition>,fields:Map<string,string[]>){
  // Pending NZF's final regulations, preserve each region's national places,
  // protected reserves and league sizes with a single geographical exchange.
  const initial=data.fields[cal.input.start]
  const zones=new Map<string,string>()
  for(const code of nzRegions)for(const c of initial[code as keyof typeof initial].clubs)zones.set(c.id,code)
  for(const [lower,region] of [['NZL.3.north',nzRegions[0]],['NZL.3.central',nzRegions[1]],['NZL.3.canterbury',nzRegions[2]],['NZL.3.otago',nzRegions[2]],['NZL.3.nelson',nzRegions[2]]])
    for(const c of initial[lower as keyof typeof initial].clubs)zones.set(c.id,region)
  const pair=(upper:Edition,lower:Edition,down:string,up:string)=>{
    for(const [a,b,old,next] of [[upper,lower,down,up],[lower,upper,up,down]] as const){
      fields.set(a.competition,fields.get(a.competition)!.map(id=>id===old?next:id))
      a.movements.push({club:old,kind:a===upper?'relegation':'promotion',target:b.competition})
    }
  }
  const eligible=(e:Edition,id:string,to:string)=>!reserve(id)&&promotable(cal,e,id,to,fields)
  for(const row of national.table!.slice().reverse()){
    if(reserve(row.club)||row.club===national.champion)continue
    const region=zones.get(row.club),lower=region&&leagues.get(region)
    if(!lower||!lower.complete||!lower.table)continue
    const up=lower.table.find(r=>eligible(lower,r.club,national.competition))
    if(!up)continue
    pair(national,lower,row.club,up.club)
    warning(lower,'Provisional same-region national promotion/relegation; final NZF licensing rules unavailable.')
    break
  }
  // Previously established Northern and Central feeder boundaries. Use
  // a conservative one-place exchange until post-reform instructions appear.
  for(const [lowerCode,upperCode] of [['NZL.3.north',nzRegions[0]],['NZL.3.central',nzRegions[1]]]){
    const lower=leagues.get(lowerCode),upper=leagues.get(upperCode)
    if(!lower?.complete||!upper?.complete||!lower.table||!upper.table)continue
    const up=lower.table.find(r=>eligible(lower,r.club,upperCode))
    const down=upper.table.slice().reverse().find(r=>!reserve(r.club)&&!upper.movements.some(m=>m.club===r.club))
    if(up&&down){pair(upper,lower,down.club,up.club);warning(upper,'Provisional one-place feeder exchange; final post-reform licensing unavailable.')}
  }
  // 2025's verified southern promotion pathway: Mainland vs Nelson,
  // then the winner faces the Southern Premiership representative.
  // Retain this as a projected mechanism after the national restructure.
  const south=leagues.get(nzRegions[2])
  const codes=['NZL.3.canterbury','NZL.3.nelson','NZL.3.otago']
  const lowers=codes.map(code=>leagues.get(code))
  if(!south?.complete||!south.table||!lowers.every(l=>l?.complete&&l.table))return
  const contenders=lowers.map(l=>l!.table!.find(r=>eligible(l!,r.club,south.competition))?.club)
  if(!contenders.every(Boolean))return
  const ids=contenders as string[]
  const playoff=cal.open('NZL.SouthPromotion','Southern League Promotion Playoff',national.season,ids)
  warning(playoff,'Projected from the 2025 Mainland–Nelson and Southern Premiership route; licences and post-reform regulation unverified.')
  const first=cal.tie(playoff,'mainland-playoff',ids[0],ids[1],national.season+'-09-12',2)
  if(!first)return
  const final=cal.tie(playoff,'promotion-final',first.winner,ids[2],national.season+'-10-03',2)
  if(!final)return
  playoff.complete=true;playoff.champion=final.winner
  const index=ids.indexOf(final.winner)
  // Hold the boundary unless a geographic replacement is available.
  const area=(id:string)=>{
    for(const code of codes)if(initial[code as keyof typeof initial].clubs.some(c=>c.id===id))return code
    const name=cal.clubs[id].name
    return name==='Nelson Suburbs'?codes[1]:['Dunedin City Royals','Northern','Wānaka'].includes(name)?codes[2]:codes[0]
  }
  const down=south.table.slice().reverse().find(r=>!reserve(r.club)&&area(r.club)===codes[index]&&!south.movements.some(m=>m.club===r.club))
  if(down)pair(south,lowers[index]!,down.club,final.winner)
  else warning(playoff,'No same-area relegation candidate; retain current fields pending feeder allocation rules.')
}
export function nzCup(cal:Calendar,p:Pack,year:number){
  const opening=year===2026&&cal.input.start==='2026-07-01'
  const ids=opening?data.cupDraw.flat():Object.keys(p.clubs)
  const e=cal.open(p.competition,p.title,String(year),ids)
  warning(e,opening?'Published June 17 fourth-round draw; earlier rounds omitted. Dates within published windows projected.':'Projected Chatham Cup draw using available senior league and feeder clubs. Missing local preliminary entrants and regional draw restrictions.')
  let field=ids.slice().sort()
  const depth=Math.ceil(Math.log2(field.length))
  const dates=['04-25','05-09','05-30','06-13','07-04','07-25','08-15','09-05'].slice(-depth)
  for(let i=0;i<depth;i++){
    let pairs:{home:string;away:string}[], byes:string[]=[]
    if(opening&&i===0)pairs=data.cupDraw.map(([home,away])=>({home,away}))
    else {
      const draw=shuffle(field,cal.input.seed,'NZL.Cup/'+year+'/'+i)
      const n=2*(field.length-2**(depth-i-1))
      pairs=Array.from({length:n/2},(_,j)=>({home:draw[2*j],away:draw[2*j+1]}))
      byes=draw.slice(n)
    }
    const winners=cal.round(e,field.length===2?'final':'round-'+(opening?i+4:i+1),pairs,year+'-'+dates[i],1,field.length===2)
    if(!winners)return e
    field=[...byes,...winners]
  }
  e.champion=field[0];e.complete=true
  return e
}
