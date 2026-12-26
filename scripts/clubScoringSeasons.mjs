// Offline validation against the xgabora Matches.csv archive. No historical
// fixture is added to a save. A missing rating never becomes an invented one.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
import {mean,summary} from './clubScoreMetrics.mjs'

assert(process.argv[2],'Usage: node scripts/clubScoringSeasons.mjs /path/to/Matches.csv')
const csv=readFileSync(process.argv[2],'utf8')
assert.equal(createHash('sha256').update(csv).digest('hex'),'ef224cf2c252f07a842b3bcfd4ba5c718c25cedd8937ffa174a74b86b5ba4221',
  'Expected the documented snapshot of Matches.csv')
assert(!csv.includes('"')) // This snapshot has no escaped fields.
const summer=new Set(['SWE','NOR','FIN','IRL'])
const tiers=[
  'E0 SC0 D1 SP1 I1 F1 P1 T1 N1 B1 G1 AUT DEN SUI POL ROM RUS SWE NOR FIN IRL',
  'E1 SC1 D2 SP2 I2 F2','E2 SC2','E3 SC3','EC'
].map(codes=>codes.split(' '))
const years=[2015,2016,2017,2018,2021,2022,2023]
const groups=new Map(),seen=new Set()
for(const line of csv.trimEnd().split(/\r?\n/).slice(1)){
  const [competition,date,,home,away,h,a,,,,,x,y,result]=line.split(',')
  const tier=tiers.findIndex(codes=>codes.includes(competition))+1
  if(!tier)continue
  const annual=summer.has(competition)
  const year=Number(date.slice(0,4))-Number(!annual&&date.slice(5)<'07-01')
  if(!years.includes(year))continue
  const id=[competition,date,home,away].join('/')
  assert(!seen.has(id)&&home&&away&&home!==away)
  seen.add(id)
  if(!x&&!y){assert.equal(id,'G1/2019-03-17/Panathinaikos/Olympiakos');continue}
  const hg=Number(x),ag=Number(y)
  assert(x&&y&&Number.isInteger(hg)&&Number.isInteger(ag)&&hg>=0&&ag>=0)
  assert.equal(result,hg===ag?'D':hg>ag?'H':'A')
  const season=annual?String(year):year+'-'+String(year+1).slice(2)
  const start=annual?year+'-07-01':(year+1)+'-01-01'
  const key=competition+'/'+season
  if(!groups.has(key))groups.set(key,{competition,tier,season,start,results:[],later:[],year,annual})
  const group=groups.get(key)
  const f={id,date,home,away,counts:true}
  const row={...f,hg,ag,h:Number(h),a:Number(a)}
  if(date<start)group.results.push(row)
  else group.later.push(row)
}
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
  const {competitionRates,playMatch}=await server.ssrLoadModule('/src/engine/club/match.ts')
  const games=[],leagues=[],full=[]
  let fullCount=0
  for(const g of groups.values()){
    if(!g.results.length||!g.later.length)continue
    const rates=(scoringPolicy,pack=g)=>competitionRates({chaos:55,scoringPolicy},[pack]).get(g.competition)
    const {tier,annual,year}=g
    const empty={...g,results:[]}
    function replay(rows,pack,output){
      const v2=rates('club-goals-v2',pack),v3=rates('club-goals-v3',pack)
      const rated=rows.filter(r=>r.h>0&&r.a>0)
      for(const {hg,ag,h,a,...pairing} of rated){
        const f={...pairing,source:'scheduled',stage:'league'}
        const clubs={[f.home]:{id:f.home,elo:h},[f.away]:{id:f.away,elo:a}}
        const run=options=>Array.from({length:24},(_,i)=>playMatch(f,clubs,3400+i,f.id,options).score)
        const baseline=run(v2),candidate=run(v3)
        if(annual||tier>2||h-a<=100)assert.deepEqual(candidate,baseline)
        output.push({year,tier,annual,hg,ag,gap:h-a,complete:rated.length===rows.length,v2:baseline,v3:candidate})
      }
      return rated.length
    }
    leagues.push({year,tier,annual,n:g.later.length,rated:replay(g.later,g,games),
      goals:mean(g.later,r=>r.hg+r.ag),warm:rates('club-goals-v2').leagueMean,cold:rates('club-goals-v2',empty).leagueMean})
    if(year===2023){
      const season=g.results.concat(g.later)
      fullCount+=season.length
      replay(season,empty,full)
    }
  }
  const totals={},outcomes={}
  const rounded=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(4)]))
  function scoring(label,filter){
    const rows=leagues.filter(filter)
    const n=rows.reduce((sum,r)=>sum+r.n,0)
    const weighted=fn=>rows.reduce((sum,r)=>sum+r.n*fn(r),0)/n
    totals[label]=rounded({n,rated:rows.reduce((sum,r)=>sum+r.rated,0),leagues:rows.length,
      real:weighted(r=>r.goals),early:weighted(r=>r.warm),prior:weighted(r=>r.cold),
      earlyMAE:weighted(r=>Math.abs(r.goals-r.warm)),priorMAE:weighted(r=>Math.abs(r.goals-r.cold))})
  }
  function compare(label,filter,sample=games){
    const rows=sample.filter(filter)
    const stats={real:summary(rows),v2:summary(rows.flatMap(r=>r.v2)),v3:summary(rows.flatMap(r=>r.v3))}
    for(const [model,row] of Object.entries(stats))outcomes[label+' '+model]=rounded(row)
    return stats
  }
  const upper=r=>!r.annual&&r.tier<=2
  const affected=r=>upper(r)&&r.gap>100
  for(const year of years){
    scoring(year,r=>r.year===year)
    compare(year,r=>r.year===year)
    compare(year+' favourites',r=>r.year===year&&affected(r))
  }
  scoring('winter 1',r=>!r.annual&&r.tier===1)
  scoring('winter 2',r=>r.tier===2)
  scoring('winter 3+',r=>r.tier>=3)
  scoring('summer 1',r=>r.annual)
  scoring('all',()=>true)
  console.log('Full 2023 season with paired Elo',full.length,'of',fullCount)
  const whole=compare('full 2023',()=>true,full)
  compare('full 2023 favourites',affected,full)
  compare('all',()=>true)
  compare('complete',r=>r.complete)
  compare('2021–23',r=>r.year>=2021)
  compare('close',r=>upper(r)&&Math.abs(r.gap)<=100)
  compare('away favourites',r=>upper(r)&&r.gap< -100)
  compare('home favourites',affected)
  // Reserve 2015–16 and 2016–17 for the final, narrower rule.
  const test=compare('holdout',r=>r.year<2017&&upper(r))
  const favourites=compare('holdout favourites',r=>r.year<2017&&affected(r))
  console.table(totals)
  console.table(outcomes)
  assert.equal(fullCount,9789)
  assert.equal(whole.real.n,5565)
  for(const k of ['goals','home','fourPlus'])
    assert(Math.abs(whole.v3[k]-whole.real[k])<Math.abs(whole.v2[k]-whole.real[k]),k)
  assert.equal(totals.all.n,34981)
  assert.equal(games.length,20678)
  assert.equal(test.real.n,5730)
  assert.equal(favourites.real.n,1075)
  for(const {real,v2,v3} of [test,favourites]){
    for(const metric of ['goals','home','fourPlus','wide'])
      assert(Math.abs(v3[metric]-real[metric])<Math.abs(v2[metric]-real[metric]),metric)
  }
  console.log('PASS · independent seasons, paired seeds, exact unaffected scores and held-out comparison')
}finally{await server.close()}
