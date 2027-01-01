import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection,preview}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {tableMarks}=await server.ssrLoadModule('/src/club/tableInsights.ts')
  const {sportingRelegation,missingRelegationNotice}=await server.ssrLoadModule('/src/club/relegationZones.ts')
  const {leagueRulesFor}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v9'}
  assert.match(missingRelegationNotice('USA.1'),/No fixed/)
  assert.match(missingRelegationNotice('CHN.3'),/retention groups/)
  assert.match(missingRelegationNotice('ARG.1'),/average points/)
  assert.match(missingRelegationNotice('ALB.4.a'),/not verified/)
  let verified=0
  for(const start of ['2026-01-01','2026-07-01']){
    const entries=[...JSON.parse(readFileSync('club-data/c0-18/'+start+'/index.json')).competitions,...generatedEntries(start,true)].filter(e=>e.tier!==null)
    let checked=0,covered=0
    const missing=[]
    for(const {competition:code,season} of entries){
      const settings=resolveSelection({[code]:'detailed'},start)
      if(settings[code]==='database-only')continue
      const path='club-data/c0-18/'+start+'/core/'+code+'.json'
      const p=existsSync(path)?JSON.parse(readFileSync(path)):expansionPack(start,code)
      assert(p,code+' missing pack')
      const e=preview(p,{})
      if(!e.table?.length)e.table=Object.keys(p.clubs).map((club,i)=>({club,rank:i+1,played:0,won:0,drawn:0,lost:0,points:0,gf:0,ga:0,gd:0,adjustment:0}))
      assert(e.table.length,code+' missing table')
      const s={start,options,settings,packs:[p],editions:[]}
      const marks=tableMarks(e,p,[p],[],s)
      const zone=kind=>e.table.flatMap((r,i)=>marks.get(r.club)?.some(m=>m.kind===kind)?[i]:[])
      const direct=zone('down'),playoff=zone('survival')
      checked++
      if(direct.length||playoff.length)covered++
      else missing.push(code)
      assert(!(direct.some(i=>playoff.includes(i))),code+' overlapping relegation zones')
      const y=Number(season.slice(0,4)),rules=leagueRulesFor(start,y,options)
      const known=sportingRelegation(code,y,e.table.length)
      if(known&&!Object.values(rules).some(r=>r.promotion?.to===code&&!r.promotion.combined)&&!rules[code]?.playout){
        const d=known.direct,n=(known.playoff??0)+(known.conditional??0)
        assert.deepEqual(direct,Array.from({length:d},(_,i)=>e.table.length-d+i),start+' '+code+' direct')
        assert.deepEqual(playoff,Array.from({length:n},(_,i)=>e.table.length-d-n+i),start+' '+code+' playoff')
        assert([...marks.values()].flat().filter(m=>m.kind==='down'||m.kind==='survival').every(m=>m.provisional),code+' speculative confirmed movement')
        verified++
      }
      if(/^(USA\.|CAN\.1$|MEX\.1$|SMR\.1$)/.test(code))assert.equal(direct.length+playoff.length,0,code+' closed')
    }
    console.log(start,covered+'/'+checked+' opening tables with sporting relegation highlights; '+missing.length+' without (including closed/phase-dependent/unverified)')
    if(process.argv.includes('--list'))console.log(missing.join(' '))
  }
  assert(verified>40,'Expected substantial cross-region lowest-tier rule coverage')
  console.log('PASS relegation-zone catalogue scan and '+verified+' exact source/engine-backed opening cases')
}finally{await server.close()}
