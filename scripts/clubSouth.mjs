import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection,hasFormat,opensLater}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,defaultDomesticVersion,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {tableMarks}=await server.ssrLoadModule('/src/club/tableInsights.ts')
  const {southRelegationCandidates}=await server.ssrLoadModule('/src/engine/club/southLeague.ts')
  const {southCups}=await server.ssrLoadModule('/src/engine/club/southData.ts')
  const options={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1',eloPolicy:'half-year-v8'}
  const sizes={ARG:30,COL:20,CHI:16,URU:16,ECU:16,PAR:12,PER:18,BOL:16,VEN:14}
  const games={ARG:32,CHI:30,URU:37,PAR:44,PER:34,BOL:30,VEN:26}
  for(const start of ['2026-01-01','2026-07-01']){
    const settings=resolveSelection(Object.fromEntries(Object.keys(sizes).map(h=>[h+'.1','detailed'])),start)
    for(const h in sizes){
      assert(hasFormat(h+'.1',start),h)
      assert(!opensLater(start,'2026',0,h+'.1'))
      assert.equal(settings[h+'.2'],'database-only')
      assert.equal(resolveSelection({[h+'.2']:'detailed'},start)[h+'.2'],['PAR','BOL','VEN'].includes(h)?'database-only':'detailed')
    }
    const packs=await new ClubDatabase().load(start,settings)
    for(const p of packs.filter(p=>p.tier===1))assert.equal(Object.keys(p.estimates).length,sizes[p.competition.split('.')[0]])
    assert.equal(packs.flatMap(p=>p.results).length,start==='2026-01-01'?0:337)
    assert.equal(packs.reduce((s,p)=>s+Object.keys(p.estimates).length,0),start==='2026-01-01'?284:353)
    assert.throws(()=>create(packs,1234,{...settings,'PAR.2':'detailed'},options),/feeder pools/)
    const initial=create(packs,1234,settings,options)
    const opening=initial.editions.filter(e=>e.season==='2026')
    if(start==='2026-07-01'){
      for(const code of ['ARG','COL','PAR','URU','VEN','PER']){
        const e=opening.find(e=>e.competition===code+'.1')
        assert(e.periodChampions.opening&&!e.periodChampions.closing)
        assert(!e.fixtures.some(f=>f.stage==='Apertura'))
        assert(e.table.every(r=>r.played>0))
      }
      assert.equal(opening.filter(e=>e.competition.endsWith('.SuperCup')&&e.complete).length,4)
    }
    const middle=apply(initial,{type:'advance',through:'2026-10-01'})
    const restored=JSON.parse(JSON.stringify(middle))
    clubEngine.validate(restored,start,settings)
    const end=apply(restored,{type:'advance',through:'2028-12-31'})
    const replay=apply(middle,{type:'advance',through:'2028-12-31'})
    assert.equal(JSON.stringify(replay.editions)===JSON.stringify(end.editions),true,'Save replay diverged')
    for(const e of end.editions)for(const f of e.fixtures){
      assert.equal(f.source==='historical',f.date<start)
      if(+e.season<=2028)assert(f.score,e.competition+'/'+f.date)
    }
    for(const year of ['2026','2027','2028']){
      const get=c=>end.editions.find(e=>e.competition===c&&e.season===year)
      for(const h in sizes){
        const e=get(h+'.1'),pool=get(h+'.2')
        assert(e.complete&&e.champion,h+year)
        assert.equal(e.table.length,sizes[h])
        assert(!pool.table&&!pool.fixtures.length)
        if(h==='COL')assert(e.phaseTables['Regular season'].every(r=>r.played===38))
        else if(h==='ECU')assert.deepEqual(e.table.map(r=>r.played),[...Array(6).fill(40),...Array(4).fill(36),...Array(6).fill(40)])
        else assert(e.table.every(r=>r.played===games[h]),h+year)
        assert.equal(pool.movements.length,e.movements.length)
        assert(pool.movements.length>0)
        const pack=packs.find(p=>p.competition===e.competition)
        const markers=tableMarks(e,pack,packs,[],end)
        for(const m of e.movements.filter(m=>m.kind==='relegation'))assert(markers.get(m.club).some(mark=>mark.kind==='down'&&!mark.provisional),h+year+' settled relegation')
        if(h!=='BOL'){
          const projected=tableMarks({...e,movements:[]},pack,packs,[],end)
          const ids=[...projected].filter(([,ms])=>ms.some(m=>m.kind==='down')).map(([id])=>id).sort()
          assert.deepEqual(ids,southRelegationCandidates(e.competition,e.table.map(r=>r.club),end.editions,+year).sort(),h+year+' projected relegation')
        }
        if(year!=='2028'){
          const next=end.editions.find(x=>x.competition===h+'.1'&&x.season===String(+year+1))
          assert.deepEqual(new Set(next.table.map(r=>r.club)),new Set([...e.table.map(r=>r.club).filter(id=>!e.movements.some(m=>m.club===id)),...pool.movements.map(m=>m.club)]))
        }
      }
      assert.equal(get('ARG.1').phaseTables['Apertura A'].length,15)
      assert.equal(get('ARG.1').phaseTables['Clausura B'].length,15)
      assert.equal(get('COL.1').phaseTables['Finalización A'].length,4)
      assert.equal(!!get('VEN.1').phaseTables['Clausura A'],year==='2026')
      assert.equal(get('URU.1').phaseTables['Intermedio A'].length,8)
      assert.equal(Object.keys(get('URU.Cup').phaseTables).length,6)
      for(const {competition:c} of southCups){
        const cup=get(c)
        assert(cup?.complete&&cup.champion||year==='2026'&&cup?.deferred&&c==='PER.SuperCup',c+year)
      }
      console.log(start,year,'settled')
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    if(process.argv.includes('--i5'))await (await import('./clubSouthI5.mjs')).checkAccess(server,end)
  }
}finally{await server.close()}
