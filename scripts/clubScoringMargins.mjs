// Test the draw and margin correction independently of the seven v3 seasons.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {scoringArchive} from './clubScoringArchive.mjs'
import {summary,mean} from './clubScoreMetrics.mjs'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
const development=[2015,2016,2017,2018,2021,2022,2023]
const confirmation=[2011,2012,2013,2014]
const recent=2024
try{
  const {competitionRates,playMatch}=await server.ssrLoadModule('/src/engine/club/match.ts')
  const rows=[]
  for(const g of scoringArchive(process.argv[2],[...development,...confirmation,recent])){
    if(!g.results.length||!g.later.length||g.annual||g.tier>2)continue
    // The first half of 2024–25 was not previously used. Test it without
    // any earlier league results. Other years use the January split.
    const cold=g.year===recent
    const history=cold?{...g,results:[]}:g
    const rate=scoringPolicy=>competitionRates({chaos:55,scoringPolicy},[history]).get(g.competition)
    const baseline=rate('club-goals-v3'),candidate=rate('club-goals-v4')
    const seed=development.includes(g.year)?3400:4400
    for(const {h,a,hg,ag,...pairing} of cold?g.results:g.later){
      if(!(h>0&&a>0))continue
      const f={...pairing,stage:'league',source:'scheduled'}
      const clubs={[f.home]:{id:f.home,elo:h},[f.away]:{id:f.away,elo:a}}
      const run=options=>Array.from({length:24},(_,i)=>playMatch(f,clubs,seed+i,f.id,options).score)
      const close=Math.abs(h-a)<=100
      const v3=run(baseline),v4=run(candidate)
      if(!close)assert.deepEqual(v4,v3)
      rows.push({hg,ag,tier:g.tier,year:g.year,close,competition:g.competition,v3,v4})
    }
  }
  const out={}
  function detail(games){
    const {n,goals,home,draw,away,wide,nil,fourPlus}=summary(games)
    const share=fn=>mean(games,g=>Number(fn(g)))
    return {n,goals,home,draw,away,wide,nil,fourPlus,oneOne:share(g=>g.hg===1&&g.ag===1),
      margin3:share(g=>Math.abs(g.hg-g.ag)===3),margin4plus:share(g=>Math.abs(g.hg-g.ag)>=4),
      wideAway:share(g=>g.ag-g.hg>=3)}
  }
  function report(label,subset){
    const stats={real:detail(subset),v3:detail(subset.flatMap(r=>r.v3)),v4:detail(subset.flatMap(r=>r.v4))}
    for(const [model,row] of Object.entries(stats))
      out[label+' '+model]=Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(4)]))
    return stats
  }
  const close=rows.filter(r=>r.close)
  const fit=close.filter(r=>development.includes(r.year))
  const test=close.filter(r=>confirmation.includes(r.year))
  report('v3 winter',rows.filter(r=>development.includes(r.year)))
  report('v3 seasons',fit)
  report('v3 other',rows.filter(r=>!r.close&&development.includes(r.year)))
  for(const y of confirmation)report(y,test.filter(r=>r.year===y))
  for(const t of [1,2])report('tier'+t,test.filter(r=>r.tier===t))
  const early=report('confirmation',test)
  const late=report('2024',close.filter(r=>r.year===recent))
  const independent=close.filter(r=>!development.includes(r.year))
  const pooled=report('independent',independent)
  console.table(out)
  // The sampling unit is a real fixture, not each simulation. Aggregate
  // residuals by league-season to allow correlation within a competition.
  function residuals(model,metric){
    const residual=independent.map(r=>Number(metric(r))-mean(r[model],g=>Number(metric(g))))
    const bias=mean(residual,x=>x)
    const clusters=new Map()
    independent.forEach((r,i)=>{
      const key=r.competition+'/'+r.year
      clusters.set(key,(clusters.get(key)??0)+residual[i]-bias)
    })
    const m=clusters.size
    const se=Math.sqrt(m/(m-1)*[...clusters.values()].reduce((s,x)=>s+x*x,0))/residual.length
    return {bias,se,clusters:m}
  }
  for(const [k,metric] of Object.entries({draw:g=>g.hg===g.ag,wide:g=>Math.abs(g.hg-g.ag)>=3}))
    console.log(k,'observed minus model',residuals('v3',metric),residuals('v4',metric))
  assert.equal(fit.length,11737)
  assert.equal(test.length,7007)
  assert.equal(late.real.n,1434)
  for(const {real,v3,v4} of [early,late,pooled]){
    for(const metric of ['draw','wide'])
      assert(Math.abs(v4[metric]-real[metric])<Math.abs(v3[metric]-real[metric]),metric)
    assert(Math.abs(v4.goals-v3.goals)<.01)
  }
  console.log('PASS · held-out draws and margins, goal stability and identical out-of-scope results')
}finally{await server.close()}
