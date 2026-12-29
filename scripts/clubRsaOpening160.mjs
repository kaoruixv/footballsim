import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'
const cacheDir=await mkdtemp(join(tmpdir(),'rsa-cup-jan-vite-'))
const server=await createServer({cacheDir,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
 const {expansionPack,expansionEntries}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
 const {rsaCupOpening160,rsaCupOpening160Clubs}=await server.ssrLoadModule('/src/engine/club/rsaCupOpening160.ts')
 const {settledCup}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
 const code='RSA.Cup',start='2026-01-01'
 const leagues=expansionEntries(start).filter(e=>e.competition.startsWith('RSA.')&&e.tier!==null).map(e=>expansionPack(start,e.competition)).filter(Boolean)
 const p={start,competition:code,season:'2025-26',title:'Nedbank Cup',tier:null,clubs:rsaCupOpening160Clubs(start),results:[],status:'generated',releaseReady:false,source:'QA'}
 const packs=[p,...leagues],settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
 const run=date=>{
  const cal=new Calendar({start,date,seed:77,packs,settings,options:{domesticVersion:7},played:[],edits:{}})
  const e=rsaCupOpening160(cal,p,2025),archive=cal.editions.find(e=>e.season==='2024-25')
  return {e,archive}
 }
 const {e,archive}=run(start)
 assert(archive.complete&&!archive.deferred)
 assert.equal(archive.champion,'90a9baa43008756c96a2')
 assert.equal(Object.keys(archive.clubs).length,32)
 assert.equal(archive.fixtures.length,30)
 assert(!settledCup(archive,start,32),'Non-played administrative withdrawal must not count as a full settled 32-club bracket')
 const royal=Object.values(archive.clubs).find(c=>c.name==='Royal AM')
 assert(royal&&!archive.fixtures.some(f=>f.home===royal.id||f.away===royal.id))
 assert(archive.warnings.some(w=>w.includes('2025-02-25')&&w.includes('without a match or score')))
 assert.equal(archive.fixtures.filter(f=>f.stage==='R32').length,15)
 assert.equal(archive.fixtures.filter(f=>f.stage==='R16').length,8)
 assert.equal(archive.fixtures.filter(f=>f.stage==='QF').length,4)
 assert(archive.fixtures.every(f=>f.source==='historical'&&f.date<start&&f.counts))
 assert(e.deferred&&!e.complete&&!e.champion)
 assert.equal(Object.keys(e.clubs).length,16)
 assert.equal(e.fixtures.length,8)
 assert(e.fixtures.every(f=>f.source==='historical'&&f.date<start&&f.counts))
 const delayed=e.fixtures.find(f=>f.home==='af1dac03cb2eb815d6c3')
 assert(delayed.date==='2025-12-10'&&delayed.winner==='fe60adc02ccb223ba32f'&&delayed.score.hg===1&&delayed.score.ag===2)
 assert.equal(new Set(e.fixtures.map(f=>f.winner)).size,8)
 assert.deepEqual(run('2026-06-30'),{e,archive})
 assert.deepEqual(rsaCupOpening160Clubs('2026-07-01'),{})
 console.log('PASS January RSA.Cup exact 32-club opening archive, Royal AM draw-only withdrawal, eight historical MFC qualifiers, cutoff and replay')
} finally {await server.close();await rm(cacheDir,{recursive:true,force:true})}
