import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
execFileSync('python3',['research/domestic150/build_nz.py','--check'],{stdio:'inherit'})
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
 const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const option={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
 for(const start of ['2026-01-01','2026-07-01']){
   const settings=resolveSelection({'NZL.1':'detailed'},start)
   console.log(start,settings)
   const packs=await new ClubDatabase().load(start,settings)
   const initial=create(packs,428,settings,option)
   const end=apply(initial,{type:'advance',through:'2028-12-31'})
   for(const y of [2026,2027,2028]){
     const e=end.editions.find(e=>e.competition==='NZL.1'&&e.season===String(y))
     console.log(y,e?.complete,Object.keys(e?.clubs??{}).length,e?.fixtures.length,e?.champion)
     assert(e.complete);assert.equal(e.table.length,y===2026?11:12)
     assert.equal(e.fixtures.filter(x=>x.stage==='league').length,y===2026?55:132)
     assert(e.movements.some(m=>m.kind==='qualification'&&m.target==='OFC.cl'&&m.club===e.champion))
     assert(!e.clubs[e.champion].name.includes('Reserves'))
     assert(Object.values(e.clubs).filter(c=>c.name.includes('Reserves')).length===2)
     assert(!Object.values(e.clubs).some(c=>['Auckland FC','Wellington Phoenix'].includes(c.name)))
     if(y>=2027){
       const down=e.movements.filter(m=>m.kind==='relegation')
       assert.equal(down.length,1)
       const regional=end.editions.find(q=>q.competition===down[0].target&&q.season===String(y))
       const up=regional.movements.find(m=>m.target==='NZL.1'&&m.kind==='promotion')
       assert(up)
       if(y===2027){
         const next=end.editions.find(q=>q.competition==='NZL.1'&&q.season==='2028')
         assert(next.clubs[up.club]&&!next.clubs[down[0].club])
       }
       const south=end.editions.find(q=>q.competition==='NZL.SouthPromotion'&&q.season===String(y))
       assert(south.complete&&south.fixtures.length===4)
       for(const code of ['NZL.3.north','NZL.3.central']){
         const lower=end.editions.find(q=>q.competition===code&&q.season===String(y))
         assert(lower.movements.some(m=>m.kind==='promotion'))
       }
     }
     const cup=end.editions.find(e=>e.competition==='NZL.Cup'&&e.season===String(y));assert(cup.complete)
     if(y>2026)for(const r of end.editions.filter(q=>q.season===String(y)&&q.competition.startsWith('NZL.2.')))assert(Object.keys(r.clubs).every(id=>!e.clubs[id]))
   }
   const transition=end.editions.find(e=>e.competition==='NZL.Transition');assert(transition.complete&&transition.fixtures.length===3)
   if(start.endsWith('07-01')){assert.equal(initial.editions.filter(e=>e.competition.startsWith('NZL.2.')).flatMap(e=>e.fixtures).filter(f=>f.source==='historical').length,208)
     const cup=initial.editions.find(e=>e.competition==='NZL.Cup')
     assert.equal(cup.fixtures.length,8);assert(cup.fixtures.every(f=>f.date>=start&&!f.score))
     const data=await server.ssrLoadModule('/src/engine/club/newZealand.json')
     assert.deepEqual(cup.fixtures.map(f=>[f.home,f.away].join(':')).sort(),data.default.cupDraw.map(p=>p.join(':')).sort())
   }
   assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2028-12-31'}).editions,end.editions)
   clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
 }
 console.log('PASS NZ both anchors / 2026 qualification / transition / cup / save replay')
}finally{await server.close()}
