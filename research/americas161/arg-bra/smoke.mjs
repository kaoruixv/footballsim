import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {ClubDatabase,validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const db=new ClubDatabase()
  for(const [start,strict] of [['2026-01-01',false],['2026-07-01',true],['2026-07-01',false]]) {
    for(const [top,lower,pools] of [['ARG.1','ARG.2',['ARG.3.metro','ARG.3.federal']],['BRA.2','BRA.3',['BRA.4']]]) {
      const settings=resolveSelection({[top]:'background',[lower]:'background'},start)
      for(const pool of pools)assert.equal(settings[pool],'database-only',pool+' dependency')
      assert.equal(settings[lower],'background')
      const loaded=await db.load(start,settings)
      const packs=strict?loaded.map(p=>({...p,rules:Object.fromEntries(Object.entries(p.rules??{}).filter(([k])=>k!=='openingProjection'))})):loaded
      assert(packs.every(p=>validatePack(p,start,p.competition)))
      const initial=create(packs,625,settings,opts)
      const end=apply(initial,{type:'advance',through:'2028-12-31'})
      const at=(code,y)=>end.editions.find(e=>e.competition===code&&e.season===String(y))
      for(const y of [2026,2027,2028]){
        const lowerEd=at(lower,y),upperEd=at(top,y),poolEd=pools.map(c=>at(c,y))
        assert(lowerEd);assert(upperEd);assert(poolEd.every(Boolean))
        console.log(start,lower,y,'field',Object.keys(lowerEd.clubs).length,'games',lowerEd.fixtures.length,'complete',lowerEd.complete,'deferred',lowerEd.deferred,'promoted',lowerEd.movements.filter(m=>m.kind==='promotion').length,'down',lowerEd.movements.filter(m=>m.kind==='relegation').length,'pool fields',poolEd.map(e=>Object.keys(e.clubs).length))
        if(y===2026&&start==='2026-07-01'&&strict){
          assert(lowerEd.deferred);assert(!lowerEd.champion);assert.equal(lowerEd.movements.length,0)
          continue
        }
        assert(lowerEd.complete);assert(lowerEd.champion)
        const up=lowerEd.movements.filter(m=>m.kind==='promotion'&&m.target===top)
        const down=lowerEd.movements.filter(m=>m.kind==='relegation'&&pools.includes(m.target))
        assert.equal(up.length,lower==='ARG.2'?2:4)
        assert.equal(down.length,lower==='ARG.2'?4:y<=2027?2:6)
        assert.equal(new Set(up.map(m=>m.club)).size,up.length)
        if(lower==='ARG.2'){
          const a=lowerEd.phaseTables['Zone A'],b=lowerEd.phaseTables['Zone B']
          assert.equal(a.length,18);assert.equal(b.length,18)
          if(y===2026&&start==='2026-07-01'){
            assert([...a,...b].every(row=>row.played===36))
            assert(lowerEd.warnings.some(w=>w.includes('not historical scores')))
            assert(lowerEd.fixtures.every(f=>f.date>=start))
          }else assert.equal(lowerEd.fixtures.filter(f=>f.stage==='league').length,648)
          assert.deepEqual(new Set(down.map(m=>m.club)),new Set([...a.slice(-2),...b.slice(-2)].map(r=>r.club)))
          assert.equal(up[0].club,lowerEd.champion)
          assert.equal(lowerEd.fixtures.filter(f=>f.stage==='reducido-final').length,2)
        }else{
          const b=lowerEd.phaseTables['promotion-group-B'],c=lowerEd.phaseTables['promotion-group-C']
          assert.equal(b.length,4);assert.equal(c.length,4)
          assert.deepEqual(new Set(up.map(m=>m.club)),new Set([...b.slice(0,2),...c.slice(0,2)].map(r=>r.club)))
          assert([b[0].club,c[0].club].includes(lowerEd.champion))
          assert.equal(lowerEd.fixtures.filter(f=>f.stage==='championship-final').length,2)
        }
        if(y<2028){
          for(const m of lowerEd.movements)if(m.kind!=='qualification'){
            assert(at(m.target,y+1).clubs[m.club])
            assert(!at(lower,y+1).clubs[m.club])
          }
        }
      }
      assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2028-12-31'}).editions,end.editions)
      clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
      console.log('PASS',start,lower)
    }
  }
} finally{await server.close()}
