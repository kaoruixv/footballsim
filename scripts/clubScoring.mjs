// Reproduce the offline fit and evaluate fixed parameters on disjoint competitions.
// Read-only counterfactuals. No score from a source pack enters playMatch.
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
  const {playMatch,strength,matchRates,competitionRates,currentScoringPolicy}=await load('club/match')
  const {calibratedClub}=await load('club/eloCalibration')
  const {scoringShare}=await load('metrics')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const legacyOptions={chaos:55},options={...legacyOptions,scoringPolicy:currentScoringPolicy}
  const original=new Set(['ENG.1','ESP.1','GER.1','ITA.1','FRA.1','SWE.1','NOR.1'])
  const sample=[],seen=new Set(),splits=[]
  for(const start of ['2026-01-01','2026-07-01']){
    const root='club-data/c0-18/'+start+'/core/'
    for(const file of readdirSync(root).sort()){
      if(!file.endsWith('.json'))continue
      const p=validatePack(JSON.parse(readFileSync(root+file)),start,file.slice(0,-5))
      const {competition,season,tier,clubs,estimates}=p
      const results=p.results.filter(r=>r.counts&&!r.regulation&&!r.kicks).sort((a,b)=>a.date.localeCompare(b.date))
      if(!results.length)continue
      const group=tier==null?'UEFA':original.has(competition)?'R4':start==='2026-07-01'?'July':'fit'
      if(tier==null)assert(competition.startsWith('UEFA.'))
      // Hold out whole leagues for the tier fallback. Separately evaluate
      // partial-season saves with only dates strictly before the median day.
      const cutoff=results[Math.floor(results.length/2)].date
      const rates=rows=>competitionRates(options,[{...p,results:rows}]).get(competition)??options
      const cold=rates([]),early=results.filter(r=>r.date<cutoff),warm=rates(early)
      if(tier&&group==='fit')splits.push({early,prior:cold.leagueMean,later:results.filter(r=>r.date>=cutoff)})
      for(const c of Object.values(clubs)){
        if(c.elo==null)c.estimate=estimates[c.id]
        clubs[c.id]=calibratedClub(c,start,'half-year-v6')
      }
      for(const {id,date,home,away,hg,ag,counts} of results){
        const identity=[date,home,away].join('/')
        assert(!seen.has(identity));seen.add(identity)
        const key=[competition,season,id].join('/')
        const f={id,date,home,away,counts,source:'scheduled',stage:'league'}
        sample.push({group,tier,key,clubs,f,hg,ag,cold,warm:date>=cutoff&&tier?warm:undefined,gap:strength(clubs[home])-strength(clubs[away])})
      }
    }
  }
  const training=sample.filter(r=>r.group==='fit')
  const mean=(rows,fn)=>rows.reduce((s,r)=>s+fn(r),0)/rows.length
  const target=rows=>mean(rows,r=>r.hg+r.ag)
  const fit=rows=>{
    let min=-100,max=150
    const observed=mean(rows,r=>r.hg)/target(rows)
    for(let i=0;i<24;i++){
      const trial=(min+max)/2
      if(mean(rows,r=>scoringShare(r.gap+trial,55,1))<observed)min=trial
      else max=trial
    }
    const advantage=Math.round((min+max)/2)
    const extra=mean(rows,r=>Math.min(1.15,Math.max(0,Math.abs(r.gap+advantage)-380)/360))
    const total=target(rows)-extra
    let independent=0,weight=0,actual=0
    for(const row of rows){
      const {base:[h,a],gap}=matchRates(row.f,row.gap,0,1404,row.key,{chaos:55,homeAdvantage:advantage,goalRate:total/(2.52*.95)})
      // P(draw) = P(independent draw) - 2*rho*P(1,1), with the existing gap taper.
      let p=Math.exp(-h-a)
      weight+=2*p*h*a*Math.max(0,Math.min(1,(360-Math.abs(gap))/180))
      for(let i=1;i<=13;i++){independent+=p;p*=h*a/(i*i)}
      actual+=Number(row.hg===row.ag)
    }
    return {n:rows.length,mean:target(rows),total,advantage,rho:(independent-actual)/weight}
  }
  console.table({pooled:fit(training),first:fit(training.filter(r=>r.tier===1)),
    second:fit(training.filter(r=>r.tier===2)),lower:fit(training.filter(r=>r.tier>=3))})
  // Minimize the match-weighted absolute error in later league averages
  // using only the fit leagues. The comparison cohorts remain untouched.
  const loss=[0,10,25,40,60,90,150,Infinity].map(weight=>{
    let n=0,err=0
    for(const {early,prior,later} of splits){
      const goals=early.reduce((s,r)=>s+r.hg+r.ag,0)
      const mu=!early.length||!Number.isFinite(weight)?prior:(prior*weight+goals)/(weight+early.length)
      err+=Math.abs(mu*later.length-later.reduce((s,r)=>s+r.hg+r.ag,0))
      n+=later.length
    }
    return {weight,error:err/n}
  })
  console.table(loss)
  assert.equal(loss.sort((a,b)=>a.error-b.error)[0].weight,10)
  // Replay each pairing with the same six streams used in R4. Static v6
  // ratings isolate match generation from mid-season rating settlement.
  for(const r of sample){
    const run=option=>Array.from({length:6},(_,i)=>playMatch(r.f,r.clubs,1404+i,r.key,option).score)
    r.runs=[run(legacyOptions),run(r.cold),r.warm&&run(r.warm)]
  }
  function summary(games){
    const metrics={n:games.length,goals:mean(games,g=>g.hg+g.ag)}
    for(const [label,fn] of Object.entries({
      home:g=>g.hg>g.ag,draw:g=>g.hg===g.ag,away:g=>g.hg<g.ag,
      nil:g=>g.hg+g.ag===0,one:g=>g.hg+g.ag===1,two:g=>g.hg+g.ag===2,
      three:g=>g.hg+g.ag===3,fourPlus:g=>g.hg+g.ag>=4
    }))metrics[label]=mean(games,g=>Number(fn(g)))
    return metrics
  }
  const results={}
  function compare(label,rows,partial=false){
    const real=summary(rows),legacy=summary(rows.flatMap(r=>r.runs[0])),v1=summary(rows.flatMap(r=>r.runs[1]))
    const local=partial?summary(rows.flatMap(r=>r.runs[2])):undefined
    for(const [name,row] of Object.entries({real,legacy,tier:v1,...(local?{local}:{})}))
      results[label+' '+name]=Object.fromEntries(Object.entries(row).map(([k,v])=>[k,Number(v.toFixed(4))]))
    return {real,legacy,v1,local}
  }
  compare('fit',training)
  compare('R4',sample.filter(r=>r.group==='R4'))
  compare('other July',sample.filter(r=>r.group==='July'))
  compare('UEFA',sample.filter(r=>r.group==='UEFA'))
  const holdout=compare('holdout',sample.filter(r=>r.group!=='fit'))
  compare('all',sample)
  const later=compare('later holdout',sample.filter(r=>r.group!=='fit'&&r.warm),true)
  console.table(results)
  const distance=(a,b,metrics)=>metrics.reduce((s,k)=>s+Math.abs(a[k]-b[k]),0)
  const {real,legacy,v1}=holdout
  for(const metrics of [['goals'],['home','draw','away'],['nil','one','two','three','fourPlus']]){
    assert(distance(v1,real,metrics)<distance(legacy,real,metrics),'No held-out improvement in '+metrics)
  }
  assert.equal(results['R4 legacy'].goals,2.3347)
  assert.equal(sample.length,15600) // All counted results, including preview-only leagues.
  assert.equal(training.length,10945)
  for(const metrics of [['goals'],['nil','one','two','three','fourPlus']])
    assert(distance(later.local,later.real,metrics)<distance(later.v1,later.real,metrics))

  console.log('PASS · held-out mean, result shares and total-goal histogram improved')
}finally{await server.close()}
