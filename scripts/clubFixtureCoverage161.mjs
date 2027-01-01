import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
 const {earlyLeagueAvailable,hasFormat}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {isFeederOnly}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {leagueResults,splitResults,newResultPolicy}=await server.ssrLoadModule('/src/engine/club/leagueResults.ts')
 const [jan,jul]=await Promise.all(['2026-01-01','2026-07-01'].map(async a=>[...JSON.parse(await readFile('club-data/c0-18/'+a+'/index.json')).competitions,...generatedEntries(a,true)]))
 const eligible=(entries,a)=>entries.filter(e=>e.tier!==null&&hasFormat(e.competition,a)&&!isFeederOnly(e.competition))
 const winter=eligible(jan,'2026-01-01'), later=eligible(jul,'2026-07-01')
 const previous=winter.filter(e=>e.season==='2025-26'&&e.results)
 const added=winter.filter(e=>!e.results&&earlyLeagueAvailable(e.competition,e.season,e.teams,'2025-07-01'))
 const window=rows=>rows.filter(([d])=>d>='2026-07-01'&&d<'2027-01-01')
 const result=later.map(e=>{
   const [code,season]=[e.competition,e.season]
   const pub=window(leagueResults(code,season,'europe-open-v3')).length
   const priv=window([...leagueResults(code,season,newResultPolicy),...splitResults(code,season,newResultPolicy)]).length
   return [code,season,e.teams,e.results,pub,priv,priv?'coverage-not-certified-complete':'no-post-July-ledger-results']
 })
 assert.equal(new Set(result.map(r=>r[0])).size,result.length)
 console.error(JSON.stringify({januaryPlayableLeagueEntries:winter.length,julyPlayableLeagueEntries:later.length,earlyPreviouslyVisible:previous.length,earlyProjectedAdditions:added.length,earlyStillHeld:winter.length-previous.length-added.length,julyNoPublicRecordedResults:result.filter(r=>!r[4]).length,julyNoPrivateRecordedResults:result.filter(r=>!r[5]).length,julyWithPrivateResults:result.filter(r=>r[5]).length,publicRows:result.reduce((n,r)=>n+r[4],0),privateRows:result.reduce((n,r)=>n+r[5],0)},null,2))
 if(process.argv.includes('--early')){
   console.log('competition,january_snapshot_season,teams,core_results,july_2025_status')
   for(const e of winter)console.log([e.competition,e.season,e.teams,e.results,
      previous.includes(e)?'recorded-fixtures':added.includes(e)?'projected-preseason':e.season!=='2025-26'?'requires-2025-calendar-year-membership':'requires-format-or-opening-evidence'].join(','))
 }else{
   console.log('competition,season,teams,core_pre_anchor_results,public_jul_dec_results,private_jul_dec_results,coverage')
   for(const row of result)console.log(row.join(','))
 }
}finally{await server.close()}
