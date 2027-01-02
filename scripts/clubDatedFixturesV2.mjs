import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import schedule from '../src/engine/club/datedLeagueScheduleV2.json' with {type:'json'}
import scores from '../src/engine/club/datedLeagueScoresV2.json' with {type:'json'}
import previous from '../src/engine/club/datedLeagueScheduleV1.json' with {type:'json'}

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
  globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1]),{headers:{'Content-Type':'application/json'}})
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {competitionProgress}=await server.ssrLoadModule('/src/engine/club/season.ts')
  const {datedLeagueFixtures}=await server.ssrLoadModule('/src/engine/club/datedLeagueFixtures.ts')
  const db=new ClubDatabase()
  const start='2026-07-01'
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',fixturePolicy:'future-template-v1',schedulePolicy:'published-2027-v2'}
  for(const [key,rows] of Object.entries(schedule)){
    const [code,season]=key.split('/')
    const settings={[code]:'background'}
    const packs=await db.load(start,settings)
    const scoreRows=scores[key]??[]
    assert.equal(new Set(rows.map(r=>r.slice(0,4).join('/'))).size,rows.length,key)
    assert(scoreRows.every(r=>rows.some(f=>r.slice(0,4).join('/')===f.slice(0,4).join('/'))))
    const rowsV1=previous[key]??[]
    assert.deepEqual(datedLeagueFixtures(start,code,season,{...options,schedulePolicy:'published-2027-v1',historicalCutoff:'2027-01-02'}).map(f=>[f.date,f.round,f.home,f.away]),rowsV1)
    for(const resultPolicy of ['europe-open-v8','europe-v8']){
      for(const cutoff of ['2027-01-01','2027-01-02']){
        const state=apply(create(packs,42,settings,{...options,resultPolicy,historicalCutoff:cutoff}),{type:'advance',through:cutoff==='2027-01-01'?'2026-12-31':'2027-01-01'})
        const e=state.editions.find(e=>e.competition===code&&e.season===season)
        assert(e,key)
        const matches=e.fixtures.filter(f=>f.stage==='league'&&f.counts)
        for(const [date,round,home,away,exact] of rows){
          const f=matches.find(f=>f.home===home&&f.away===away&&(f.date===date||f.originalDate===date)&&(round===null||f.round===round))
          assert(f,key+' missing source '+[date,round,home,away])
          if(date>=cutoff){
            assert(!f.score&&!f.historicalUnknown,key+' leaked future result')
            assert(f.publishedPairing,key+' missing published pairing flag')
            if(f.date===date)assert.equal(!!f.publishedDate,!!exact,key+' exact date flag '+date)
          }
        }
        for(const [date,round,home,away,hg,ag] of scoreRows){
          const f=matches.find(f=>f.date===date&&f.home===home&&f.away===away)
          assert(f,key+' score pairing absent')
          if(date<cutoff){assert.equal(f.source,'historical');assert.deepEqual(f.score,{hg,ag})}
          else assert(!f.score)
        }
        const seen=new Set()
        for(const f of matches.filter(f=>f.date>=cutoff)){
          assert(!f.score,key+' future score')
          for(const id of [f.home,f.away]){
            const slot=f.date+'/'+id
            assert(!seen.has(slot),key+' double booking '+slot);seen.add(slot)
          }
        }
        const groups=competitionProgress(e).rounds
        for(const f of matches.filter(f=>f.publishedDayGroup&&f.date>=cutoff)){
          assert(groups.some(r=>r.publishedDayGroup===f.publishedDayGroup),key+' missing dated group')
        }
        if(code==='KSA.1'){
          assert(e.deferred&&!e.complete,'Incomplete Saudi history must not award a title or movement')
          assert.equal(matches.length,rows.length,'Do not invent missing Saudi historical pairings')
        }
        if(code==='ENG.3'&&cutoff==='2027-01-01'&&resultPolicy==='europe-open-v8'){
          const group=groups.find(r=>r.publishedDayGroup==='2027-01-01')
          assert(group,'Source with no verified round needs a date group')
          const advanced=apply(state,{type:'simulateRound',competition:code,season,group})
          const after=advanced.editions.find(e=>e.competition===code&&e.season===season)
          assert(after.fixtures.filter(f=>f.publishedDayGroup===group.publishedDayGroup&&!f.historicalUnknown).every(f=>f.score))
          assert(after.fixtures.filter(f=>f.date>=cutoff&&f.publishedDayGroup!==group.publishedDayGroup).every(f=>!f.score))
        }
        if(code==='ENG.2'){
          assert.equal(matches.length,552)
          assert.equal(matches.filter(f=>f.date==='2027-01-01'&&f.round===25).length,12)
          assert.equal(matches.filter(f=>f.date>='2027-01-01').length,264)
          assert(matches.filter(f=>f.date>='2027-01-01').every(f=>f.publishedPairing||f.source==='historical'))
          clubEngine.validate(JSON.parse(JSON.stringify(state)),start,settings)
        }
      }
    }
    console.log('PASS',key,rows.length,'source fixtures, both cutoff dates and result policies')
  }
}finally{globalThis.fetch=original;await server.close()}
