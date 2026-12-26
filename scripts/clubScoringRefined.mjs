// Real regulation scores stay in this offline harness. Optionally supply the
// local research archive to check independent winter results after January 1.
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync} from 'node:fs'
import {mean,summary} from './clubScoreMetrics.mjs'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
  const {playMatch,strength,matchRates,competitionRates}=await load('engine/club/match')
  const {calibratedClub}=await load('engine/club/eloCalibration')
  const {scoringShare}=await load('engine/metrics')
  const {validatePack}=await load('club/database')
  const jan='2026-01-01',jul='2026-07-01'
  const root=start=>'club-data/c0-18/'+start+'/core/'
  const pack=(start,code)=>validatePack(JSON.parse(readFileSync(root(start)+code+'.json')),start,code)
  const winter=new Map(),train=[],summer=[],cold=[],seen=new Set()
  const valid=r=>r.counts&&!r.regulation&&!r.kicks
  const rates=(p,scoringPolicy)=>competitionRates({chaos:55,scoringPolicy},[p]).get(p.competition)
  function cohort(p,history){
    const v1=rates(history,'club-goals-v1'),v2=rates(history,'club-goals-v2'),v3=rates(history,'club-goals-v3'),v4=rates(history,'club-goals-v4')
    return ({id,date,home,away,hg,ag})=>{
      const key=[p.competition,p.season,id].join('/')
      const identity=[date,home,away].join('/')
      assert(!seen.has(identity)&&home!==away);seen.add(identity)
      const gap=strength(p.clubs[home])-strength(p.clubs[away])
      const f={id,date,home,away,counts:true,stage:'league',source:'scheduled'}
      return {summer:p.season.length===4,tier:p.tier,key,f,clubs:p.clubs,hg,ag,gap,v1,v2,v3,v4}
    }
  }
  for(const file of readdirSync(root(jan)).sort()){
    if(!file.endsWith('.json'))continue
    const p=pack(jan,file.slice(0,-5))
    if(!p.tier)continue
    for(const c of Object.values(p.clubs)){
      if(c.elo==null)c.estimate=p.estimates[c.id]
      p.clubs[c.id]=calibratedClub(c,jan,'half-year-v6')
    }
    if(p.season.length!==4){
      winter.set(p.competition,p)
      train.push(...p.results.filter(valid).map(cohort(p,p)))
      continue
    }
    // Use the January teams and ratings even for later summer games.
    const july=pack(jul,p.competition)
    assert.equal(p.season,july.season)
    const results=july.results.filter(valid).sort((a,b)=>a.date.localeCompare(b.date))
    if(!results.length)continue
    const cutoff=results[Math.floor(results.length/2)].date
    const early=results.filter(r=>r.date<cutoff)
    const row=cohort(p,{...p,results:early,start:jul})
    train.push(...early.map(row))
    const v1=rates(p,'club-goals-v1'),v2=rates(p,'club-goals-v2'),v3=rates(p,'club-goals-v3'),v4=rates(p,'club-goals-v4')
    for(const r of results)if(r.date>=cutoff){
      const later=row(r)
      summer.push(later)
      if(p.tier>=2)cold.push({...later,v1,v2,v3,v4})
    }
  }
  const annual=r=>r.summer
  const fit=rows=>{
    const goals=mean(rows,r=>r.hg+r.ag)
    const share=mean(rows,r=>r.hg)/goals
    let edge=-100
    while(mean(rows,r=>scoringShare(r.gap+edge,55,1))<share)edge++
    // Independent Poisson E[margin²] = total + expected margin².
    // A centred uniform shift of ±s adds 4*total²*s²/3 at even strength.
    const excess=mean(rows,r=>(r.hg-r.ag)**2-goals-(goals*(2*scoringShare(r.gap+45,55,1)-1))**2)
    return {n:rows.length,goals,edge,spread:Math.sqrt(Math.max(0,3*excess))/(2*goals)}
  }
  const early=train.filter(annual)
  const fits={all:fit(train),winter:fit(train.filter(r=>!annual(r))),summer:fit(early),
    second:fit(early.filter(r=>r.tier===2)),third:fit(early.filter(r=>r.tier===3)),deep:fit(early.filter(r=>r.tier>=4))}
  console.table(fits)
  assert.equal(train.length,13437)
  assert.equal(summer.length,1835)
  assert.equal(fits.all.edge,44)
  for(const [group,tier] of [['second',2],['third',3],['deep',4]]){
    const p=pack(jan,early.find(r=>r.tier===tier).key.split('/')[0])
    const empty=rates(p,'club-goals-v2')
    assert.equal(empty.leagueMean,+fits[group].goals.toFixed(2))
    assert.equal(rates(p,'club-goals-v1').leagueMean,tier===2?2.68:3.07)
    assert.equal(empty.shareSpread,tier===2 ? 0 : tier===3 ? .33 : .45)
    const r=summer.find(r=>r.tier===tier)
    const neutral={...r.f,neutral:true}
    const run=(f,options)=>matchRates(f,r.gap,0,2400,r.key,options)
    assert.deepEqual(run(neutral,empty).base,run(r.f,{...empty,homeAdvantage:0}).base)
    const tie={...r.f,tie:r.key}
    assert.deepEqual(run(tie,empty).base,run(tie,{...empty,shareSpread:0}).base)
    const sample=playMatch(r.f,r.clubs,2400,r.key,empty)
    assert.deepEqual(sample.score,playMatch(r.f,r.clubs,2400,r.key,empty,true).score)
  }
  // Verify the v3 adjustment independently of full-season variance.
  const fixture=train.find(r=>!r.summer&&r.tier===1)
  const rate=(options,gap,patch={})=>matchRates({...fixture.f,...patch},gap,0,2400,fixture.key,options).base
  const {v2,v3}=fixture
  for(const patch of [{neutral:true},{tie:fixture.key},{stage:'playoff'}])
    assert.deepEqual(rate(v3,300,patch),rate(v2,300,patch))
  for(const gap of [-400,0,100,150,325,500]){
    assert.deepEqual(rate({...v3,homeAdvantage:0},gap),rate({...v2,homeAdvantage:0},gap))
    const extra=gap<=100 ? 0 : gap===150 ? .1 : .45
    assert.deepEqual(rate(v3,gap),rate({...v2,leagueMean:v2.leagueMean+extra},gap))
  }
  // The v4 change concerns joint score sampling only. Check both sides
  // of the eligibility boundary and bypasses with a real close pairing.
  for(const gap of [-101,-100,0,100,101]){
    assert.deepEqual(rate(fixture.v4,gap),rate(v3,gap))
    assert.equal(matchRates(fixture.f,gap,0,2400,fixture.key,fixture.v4).closeGame,Math.abs(gap)<=100)
  }
  const near=train.find(r=>!r.summer&&r.tier===1&&Math.abs(r.gap)<=100)
  function unchanged(patch,settings={}){
    for(let i=0;i<32;i++){
      const run=options=>playMatch({...near.f,...patch},near.clubs,4400+i,near.key,{...options,...settings},true)
      assert.deepEqual(run(near.v4),run(near.v3))
    }
  }
  for(const patch of [{neutral:true},{tie:near.key},{stage:'playoff'},{deciding:true}])unchanged(patch)
  unchanged({},{homeAdvantage:0})
  unchanged({},{goalRate:.01})
  const output={}
  function simulate(rows){
    for(const r of rows){
      for(const policy of ['v1','v2','v3','v4'])
        r[policy+'Scores']=Array.from({length:24},(_,i)=>playMatch(r.f,r.clubs,2400+i,r.key,r[policy]).score)
      if(r.summer||r.tier>2||r.gap<=100)assert.deepEqual(r.v3Scores,r.v2Scores)
      if(r.summer||r.tier>2||Math.abs(r.gap)>100)assert.deepEqual(r.v4Scores,r.v3Scores)
    }
  }
  simulate(summer)
  simulate(cold)
  function compare(label,rows){
    const real=summary(rows)
    const v1=summary(rows.flatMap(r=>r.v1Scores)),v2=summary(rows.flatMap(r=>r.v2Scores))
    const v3=summary(rows.flatMap(r=>r.v3Scores)),v4=summary(rows.flatMap(r=>r.v4Scores))
    for(const [tag,metrics] of Object.entries({real,v1,v2,v3,v4}))
      output[label+' '+tag]=Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,+v.toFixed(4)]))
    return {real,v1,v2,v3,v4}
  }
  function improves({real,v1,v2},...metrics){
    const error=s=>metrics.reduce((sum,k)=>sum+Math.abs(s[k]-real[k]),0)
    assert(error(v2)<error(v1),'Expected improvement in '+metrics)
  }
  const fallback=compare('cold 2+',cold)
  compare('summer 1',summer.filter(r=>r.tier===1))
  compare('summer 2',summer.filter(r=>r.tier===2))
  compare('summer 3',summer.filter(r=>r.tier===3))
  const deep=compare('summer 4+',summer.filter(r=>r.tier>=4))
  const lower=compare('summer 2+',summer.filter(r=>r.tier>=2))
  const all=compare('summer',summer)
  if(process.argv[2]){
    const archive=JSON.parse(execFileSync('sqlite3',['-readonly','-json',process.argv[2],`
      SELECT id, association||'.'||level AS code, match_date AS date,
             home_candidate AS home, away_candidate AS away, home_goals AS hg, away_goals AS ag
      FROM fixture_observation WHERE source_id='xgabora_matches' AND status='result'
      AND season='2025-26' AND match_date BETWEEN '2026-01-01' AND '2026-05-31' ORDER BY id`]))
    const independent=[]
    const byLeague=new Map([...winter].map(([code,p])=>[code,cohort(p,p)]))
    for(const r of archive){
      const clubs=winter.get(r.code)?.clubs
      if(clubs?.[r.home]&&clubs[r.away])independent.push(byLeague.get(r.code)(r))
    }
    console.log('Independent winter sample',independent.length,'of',archive.length)
    assert.equal(archive.length,3917)
    assert.equal(independent.length,3535)
    simulate(independent)
    const upper=independent.filter(r=>r.tier<=2)
    compare('upper',upper)
    compare('close',upper.filter(r=>Math.abs(r.gap)<=100))
    const favourites=compare('homeFav',upper.filter(r=>r.gap>100))
    for(const k of ['goals','home','fourPlus'])
      assert(Math.abs(favourites.v3[k]-favourites.real[k])<Math.abs(favourites.v2[k]-favourites.real[k]))
    compare('winter 1',independent.filter(r=>r.tier===1))
    compare('winter 2+',independent.filter(r=>r.tier>=2))
    improves(compare('winter',independent),'home')
    const both=compare('both',independent.concat(summer))
    improves(both,'home')
    improves(both,'home','draw','away')
    improves(both,'goals')
  }
  console.table(output)
  for(const sample of [all,lower,deep,fallback]){
    for(const metric of ['goals','home','wide','fourPlus'])improves(sample,metric)
    improves(sample,'home','draw','away')
    improves(sample,'nil','one','two','three','fourPlus')
  }
  console.log('PASS · later summer cohorts'+(process.argv[2]?' and independent winter archive':''))
}finally{await server.close()}
