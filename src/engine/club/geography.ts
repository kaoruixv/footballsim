import {warning,type Calendar} from './calendar'
import {regionalliga} from './federations'
import {reserveTeam} from './reserveRules'
import type {Edition} from './types'
import areas from './areaByClub.json'
import points from './groundPoints.json'
import eastern from './eastGeographyData.json'

type Point=[number,number]
type Area=[string,number,number]
// Approximate travel anchors, never stadium coordinates or proof of a licence.
// German indices match the dated pools in R3-OBERLIGA.md.
export const areasByCode:Record<string,Area>={
  0:['Niedersachsen',52.5,9.5],1:['Bremen',53.1,8.8],2:['Hamburg FA',53.6,10],
  3:['Schleswig-Holstein',54.2,10],4:['Westfalen',51.7,7.8],5:['Niederrhein',51.3,6.8],
  6:['Mittelrhein',50.9,6.9],7:['Hessen',50.5,9],8:['Baden-Württemberg',48.7,9],
  9:['Rheinland-Pfalz/Saar',49.6,7.3],10:['NOFV Nord',52.6,13.3],11:['NOFV Süd',51.2,12.3],
  12:['Bayern Nord',49.6,11],13:['Bayern Süd',48.3,11.5],
  lo:['Lombardia',45.5,9.6],ve:['Veneto',45.5,11.8],pi:['Piemonte',45,8],
  tr:['Trentino-Alto Adige',46.3,11.2],li:['Liguria',44.3,8.9],fr:['Friuli Venezia Giulia',45.9,13.2],
  er:['Emilia-Romagna',44.5,11.3],to:['Toscana',43.6,11],la:['Lazio',41.9,12.6],
  ma:['Marche',43.4,13.4],ab:['Abruzzo',42.3,14],um:['Umbria',43,12.5],
  ca:['Campania',40.9,14.5],cl:['Calabria',39,16.3],ba:['Basilicata',40.6,16],
  pu:['Puglia',41,16.8],mo:['Molise',41.6,14.7],sa:['Sardegna',40,9],si:['Sicilia',37.6,14.3],
  sm:['San Marino',43.9,12.5],l:['London',51.5,-.1],nw:['North West',53.6,-2.6],
  ne:['North East',54.8,-1.6],wm:['West Midlands',52.5,-2],em:['East Midlands',52.8,-1],
  y:['Yorkshire and the Humber',53.8,-1.2],ea:['East of England',52.1,.1],ex:['Essex',51.8,.5],
  sw:['South West',51.2,-2.6],co:['Devon/Cornwall',50.6,-4],wa:['Wales',52.4,-3.5],
  ha:['Hampshire',51,-1.3],sx:['Sussex',50.9,-.2],se:['South East',51.6,-1],
  ke:['Kent',51.3,.7],su:['Surrey',51.3,-.4],je:['Jersey',49.2,-2.1]
}
const byClub:Record<string,string>=areas
const grounds:Record<string,number[]>=points
export function germanPool(cal:Calendar,id:string){
  const index=cal.feederOrigin.get(id)??Number(byClub[id])
  return Number.isInteger(index)&&index>=0&&index<14?index:undefined
}
export function germanRegion(cal:Calendar,id:string){
  const i=germanPool(cal,id)
  return i===undefined?undefined:regionalliga[i<4?0:i<7?1:i<10?2:i<12?3:4]
}
const eastPoints:Record<string,number[]>=eastern.points
const serbiaRegions:Record<string,string>=eastern.serbiaRegions
const fixedRegions:Record<string,Record<string,Record<string,string>>>=eastern.fixedRegions
function point(cal:Calendar,id:string):Point|undefined{
  const east=cal.input.options.geographyPolicy==='geography-v2'?eastPoints[id]:undefined
  if(east)return [east[0],east[1]]
  const p=grounds[id]
  if(p)return [p[0],p[1]]
  const area=areasByCode[byClub[id]??String(cal.feederOrigin.get(id))]
  if(area)return [area[1],area[2]]
}

// Integral min-cost flow. Reverse arcs let a later arrival displace an earlier
// assignment. Stable club/group order and integer costs settle equal optima.
export function allocate(ids:string[],sizes:number[],cost:(id:string,i:number)=>number,
  reserve:(id:string)=>boolean,limit:number){
  type Edge={to:number,left:number,cost:number,back:number}
  const n=ids.length,k=sizes.length,start=n+2*k,end=start+1
  const graph:Edge[][]=Array.from({length:end+1},()=>[])
  function edge(a:number,b:number,left:number,cost:number){
    graph[a].push({to:b,left,cost,back:graph[b].length})
    graph[b].push({to:a,left:0,cost:-cost,back:graph[a].length-1})
  }
  if(sizes.reduce((a,b)=>a+b,0)!==n)return
  const sorted=ids.slice().sort()
  sorted.forEach((id,j)=>{
    edge(start,j,1,0)
    const offset=reserve(id)?n+k:n
    sizes.forEach((_,i)=>{
      const c=cost(id,i)
      if(Number.isFinite(c))edge(j,offset+i,1,c)
    })
  })
  sizes.forEach((size,i)=>{edge(n+k+i,n+i,limit,0);edge(n+i,end,size,0)})
  for(let flow=0;flow<n;flow++){
    const dist=graph.map(()=>Infinity),prev:number[]=[],via:number[]=[]
    const queue=[start],pending=new Set(queue)
    dist[start]=0
    for(let q=0;q<queue.length;q++){
      const a=queue[q]
      pending.delete(a)
      if(a===end)continue
      for(const [i,e] of graph[a].entries()){
        if(!e.left||dist[e.to]<=dist[a]+e.cost)continue
        dist[e.to]=dist[a]+e.cost
        prev[e.to]=a
        via[e.to]=i
        if(!pending.has(e.to)){queue.push(e.to);pending.add(e.to)}
      }
    }
    if(!Number.isFinite(dist[end]))return
    for(let b=end;b!==start;b=prev[b]){
      const e=graph[prev[b]][via[b]]
      e.left--
      graph[b][e.back].left++
    }
  }
  return new Map(sorted.map((id,j)=>[id,(graph[j].find(e=>e.to!==start&&!e.left)!.to-n)%k]))
}

const layouts:Record<string,Record<string,Point>>={
  'ENG.6':{'national-league-north':[53.4,-1.9],'national-league-south':[51.3,-.4]},
  'ENG.7':{'northern-premier-league':[53.6,-2],'southern-central':[52.3,-1],
    'southern-south':[51.2,-2],isthmian:[51.4,.3]},
  'ENG.8':{'northern-west':[53.4,-2.5],'northern-east':[54,-1.3],'northern-midlands':[52.7,-1.4],
    'southern-central':[51.9,-.6],'southern-south':[51.1,-2.7],'isthmian-north':[51.9,.6],
    'isthmian-south-central':[51.3,-.6],'isthmian-south-east':[51.1,.6]},
  'ITA.3':{a:[45.5,10.5],b:[43.5,12.2],c:[40,15.7]},
  'ITA.4':{a:[44.9,8.3],b:[45.5,9.6],c:[45.6,12],d:[44.7,10.9],e:[43.5,11.5],
    f:[42.9,13.6],g:[41.8,12],h:[41,16],i:[38,15]},
  'GER.4':{nord:[53,9.8],west:[51.3,7],sudwest:[49,9.7],nordost:[51.6,13]}
}
// Fixed federation jurisdictions cannot be treated as interchangeable
// vacancies. Dynamic group formats use travel costs instead of hard borders.
const serbianGroups=['beograd','istok','vojvodina','zapad'].map(z=>'SRB.3.srpska-liga-'+z)
export function territory(cal:Calendar,id:string,tier:string,year:number):string|undefined{
  if(tier==='GER.4'&&year<2028)return germanRegion(cal,id)
  if(tier==='SRB.3')return serbiaRegions[id]
  return fixedRegions[cal.input.start]?.[tier]?.[id]
}
export function territorialRedraw(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  if(cal.input.options.geographyPolicy!=='geography-v2')return
  const batches:[string,string[],string][]=[
    ['GER.4',regionalliga,'GER.3'],['SRB.3',serbianGroups,'SRB.2'],
    ['BIH.2',['BIH.2.fbih','BIH.2.rs'],'BIH.1'],
    ['BIH.3.fbih',['centar','jug','sjever','zapad'].map(z=>'BIH.3.fbih-'+z),'BIH.2.fbih'],
    ['BUL.3',['ne','nw','se','sw'].map(z=>'BUL.3.'+z),'BUL.2'],
    ['SVK.3',['stred','vychod','zapad'].map(z=>'SVK.3.'+z),'SVK.2'],
    ['SVN.3',['vzhod','zahod'].map(z=>'SVN.3.'+z),'SVN.2']
  ]
  for(const [tier,codes,upper] of batches){
    if(tier==='GER.4'&&year>=2027)continue // the 2027/28 DFB transition has its own rules
    if(!leagues.get(upper)?.complete||cal.input.settings[upper]==='database-only'||
      !codes.every(c=>leagues.get(c)?.complete&&!leagues.get(c)?.deferred&&fields.has(c)&&cal.input.settings[c]!=='database-only'))continue
    const prior=new Map(codes.flatMap(code=>{
      const e=leagues.get(code)!
      return (e.table?.map(r=>r.club)??Object.keys(e.clubs)).map(id=>[id,code] as const)
    }))
    const current=new Map(codes.flatMap(code=>fields.get(code)!.map(id=>[id,code] as const)))
    const ids=[...current.keys()]
    if(ids.length!==codes.reduce((n,c)=>n+fields.get(c)!.length,0)){
      warning(leagues.get(upper)!,'Duplicate regional membership: territorial allocation held for review.')
      continue
    }
    const assignment=new Map<string,string>()
    let unresolved=false
    for(const id of ids){
      const dest=territory(cal,id,tier,year)??prior.get(id)
      if(!dest||!codes.includes(dest))unresolved=true
      assignment.set(id,dest&&codes.includes(dest)?dest:current.get(id)!)
    }
    if(unresolved)warning(leagues.get(upper)!,'Unresolved territorial affiliations: provisional entrants require review.')
    const admitted=codes.flatMap(code=>leagues.get(code)!.feederDecision?.admitted??[])
    for(const code of codes){
      fields.set(code,ids.filter(id=>assignment.get(id)===code))
      const decision=leagues.get(code)!.feederDecision
      if(decision)decision.admitted=admitted.filter(id=>assignment.get(id)===code)
    }
    for(const e of leagues.values())for(const move of e.movements)
      if(codes.includes(move.target)&&assignment.has(move.club))move.target=assignment.get(move.club)!
  }
}
function centre(cal:Calendar,ids:string[]):Point|undefined{
  const known=ids.flatMap(id=>{const p=point(cal,id);return p?[p]:[]})
  if(!known.length)return
  return [known.reduce((n,p)=>n+p[0],0)/known.length,known.reduce((n,p)=>n+p[1],0)/known.length]
}
function km(p:Point,q:Point){
  return Math.round(Math.hypot(111*(p[0]-q[0]),111*Math.cos(q[0]*Math.PI/180)*(p[1]-q[1])))
}
// TFF 3. Lig feeder groups are geographically drawn, but the playable
// red/white TFF 2. Lig groups are not fixed geographical territories.
// Match the vacated feeder slots geographically; leave group sizes intact.
export function recycleTurkeyRegions(cal:Calendar,groups:string[][],admitted:string[],relegated:string[]){
  const slots=groups.map(g=>g.filter(id=>admitted.includes(id)).length)
  const original=new Map(relegated.map((id,i)=>[id,groups.findIndex(g=>g.includes(admitted[i]))]))
  const centres=groups.map(g=>centre(cal,g))
  const assigned=allocate(relegated,slots,(id,i)=>{
    const p=point(cal,id),q=centres[i]
    return p&&q?km(p,q):original.get(id)===i?0:100000
  },()=>false,relegated.length)
  if(!assigned)return false
  for(const [i,g] of groups.entries()){
    const next=[...g.filter(id=>!admitted.includes(id)),...relegated.filter(id=>assigned.get(id)===i)]
    g.splice(0,g.length,...next)
  }
  return true
}
export function redraw(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,year:number){
  if(!cal.input.options.geographyPolicy)return
  territorialRedraw(cal,leagues,fields,year)
  const projectedLayouts={...layouts}
  if(cal.input.options.geographyPolicy==='geography-v2'){
    // Ukrainian PFL groups are geographically arranged, but their precise
    // boundary shifts each edition. Use the actual prior field's centres.
    const a=leagues.get('UKR.3.a'),b=leagues.get('UKR.3.b')
    const first=a?.table&&centre(cal,a.table.map(r=>r.club)),second=b?.table&&centre(cal,b.table.map(r=>r.club))
    if(first&&second)projectedLayouts['UKR.3']={a:first,b:second}
  }
  for(const [tier,layout] of Object.entries(projectedLayouts)){
    if(tier==='GER.4'&&(year<2027||fields.get('GER.4.bayern')?.length!==0))continue
    const keys=Object.keys(layout),codes=keys.map(k=>tier+'.'+k)
    const groups=codes.map(code=>leagues.get(code)!)
    if(tier==='ITA.4'&&groups.some(e=>e?.feederDecision?.from==='ITA.5'))continue
    if(groups.some((e,i)=>!e?.complete||!e.table||e.deferred||!fields.get(codes[i])?.length||
      cal.input.settings[codes[i]]==='database-only'||cal.regulation(codes[i],e.season)?.feederEntrants))continue
    const before=codes.map(c=>fields.get(c)!),ids=before.flat()
    const prior=new Map(groups.flatMap((e,i)=>e.table!.map(r=>[r.club,i] as const)))
    const positions=new Map(ids.map(id=>[id,point(cal,id)]))
    const pins=cal.input.options.regions
    const limit=tier==='GER.4'?7:tier==='ITA.3'?1:ids.length
    const result=allocate(ids,before.map(a=>a.length),(id,i)=>{
      const pin=pins?.[id]
      if(pin&&codes.includes(pin)&&pin!==codes[i])return Infinity
      const p=positions.get(id),[lat,lon]=layout[keys[i]]
      if(!p)return before[i].includes(id)?0:100000
      const km=Math.round(Math.hypot(111*(p[0]-lat),111*Math.cos(lat*Math.PI/180)*(p[1]-lon)))
      return km+(prior.has(id)&&prior.get(id)!==i?65:0)+(before[i].includes(id)?0:1)
    },id=>reserveTeam(cal.clubs[id],cal.input.options),limit)
    if(!result){
      for(const e of groups)warning(e,'Geographic draw infeasible. Existing exchange retained for review.')
      continue
    }
    const target=(id:string)=>codes[result.get(id)!]
    const admitted=groups.flatMap(e=>e.feederDecision?.admitted??[])
    for(const [i,code] of codes.entries()){
      fields.set(code,ids.filter(id=>target(id)===code))
      const decision=groups[i].feederDecision
      if(decision)decision.admitted=admitted.filter(id=>target(id)===code)
    }
    for(const e of leagues.values())for(const move of e.movements)
      if(codes.includes(move.target)&&result.has(move.club))move.target=target(move.club)
  }
}

// Only the two split jurisdictions may move laterally in the feeder catalogue.
// No sixth-tier replacements are available. Share net gains/losses between
// the two pools without inventing admissions or changing historical origins.
export function splitOberliga(cal:Calendar,pools:string[][]){
  for(const north of [10,12]){
    const south=north+1
    const ids=[...pools[north],...pools[south]]
    const first=Math.floor(ids.length/2)+Number(ids.length%2===1&&pools[north].length>=pools[south].length)
    if(first===pools[north].length)continue
    const home=new Set(pools[north])
    const assignment=allocate(ids,[first,ids.length-first],(id,i)=>{
      const p=point(cal,id)
      const [,lat,lon]=areasByCode[north+i]
      const distance=p?Math.round(Math.hypot(111*(lat-p[0]),70*(lon-p[1]))):0
      return distance+(home.has(id)===(i===0)?0:65)
    },()=>false,ids.length)!
    for(const i of [0,1])pools[north+i]=ids.filter(id=>assignment.get(id)===i)
  }
}
