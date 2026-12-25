import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {coefficientView,accessView,positionSnapshots,tableMarks}=await server.ssrLoadModule('/src/club/tableInsights.ts')
 const {baseline}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
 const {preview}=await server.ssrLoadModule('/src/club/bridge.ts')
 const pack=JSON.parse(await readFile('club-data/c0-18/2026-01-01/core/ENG.1.json','utf8'))
 const data=coefficientView([pack])
 assert.equal(data.end,2024)
 assert.equal(accessView(data.history,2026).find(a=>a.host==='ENG').slots.filter(s=>s.startsWith('cl.')).length,4)
 const order=baseline.filter(x=>x!=='ENG');order.splice(9,0,'ENG')
 const history=Array.from({length:5},(_,i)=>({year:2026+i,clubs:{},associations:Object.fromEntries(order.map((host,j)=>[host,100-j]))}))
 const eng=accessView(history,2032).find(a=>a.host==='ENG')
 assert.equal(eng.rank,10)
 assert.equal(eng.slots.filter(s=>s.startsWith('cl.')).length,2)
 assert.equal(eng.slots.filter(s=>s==='cl.direct').length,1)
 const e=preview(pack,{})
 const snapshots=positionSnapshots(e,pack)
 assert(snapshots.length>2)
 assert.equal(snapshots.at(-1).positions[e.table[0].club],1)
 assert(positionSnapshots(e,pack,undefined,true).length===1)
 const marks=tableMarks({...e,season:'2031-32'},pack,[pack],history)
 assert.equal([...marks.values()].flat().filter(m=>m.label==='UCL').length,2)
 assert.equal([...marks.values()].flat().filter(m=>m.label==='R').length,3)
 assert(marks.get(e.table[0].club).some(m=>m.label==='UCL'&&m.provisional))
 // Finished league with no linked cup or feeder settlement still shows its zones.
 const pending=tableMarks({...e,season:'2031-32',complete:true,champion:e.table[0].club},pack,[pack],history)
 assert.equal([...pending.values()].flat().filter(m=>m.label==='UCL').length,2)
 assert.equal([...pending.values()].flat().filter(m=>m.label==='R').length,3)
 assert(pending.get(e.table[0].club).some(m=>m.label==='UCL'&&m.provisional))
 assert(pending.get(e.table.at(-1).club).some(m=>m.label==='R'&&m.provisional))
 // The actual entry list overrides an old nomination, including an upgraded EPS slot.
 const winner=e.table[0].club
 const accessState={start:'2026-01-01',options:{domesticPolicy:'season'},editions:[{competition:'UEFA.cl',season:'2032-33',entries:{'cl.direct':[winner]},clubs:e.clubs}]}
 const actual=tableMarks({...e,season:'2031-32',complete:true,movements:[{club:winner,kind:'qualification',target:'UEFA.el'}]},pack,[pack],history,accessState)
 assert.deepEqual(actual.get(winner).filter(m=>['UCL','UEL','UECL'].includes(m.label)).map(m=>[m.label,!!m.provisional]),[['UCL',false]])
 const c=e.table.at(-1).club
 const confirmed=tableMarks({...e,complete:true,movements:[{club:c,kind:'relegation',target:'ENG.2'}]},pack,[pack],history)
 assert.equal(confirmed.get(c)[0].label,'R')
 assert(!confirmed.get(c)[0].provisional)
 // A regular split with reset points must not rank teams across groups.
 const ids=e.table.slice(0,4).map(r=>r.club)
 const fakePack={...pack,season:'2031-32',clubs:Object.fromEntries(ids.map(id=>[id,e.clubs[id]])),standings:undefined,deductions:[]}
 const game=(id,stage,date,home,away,hg,ag)=>({id,stage,date,home,away,score:{hg,ag},counts:true,source:'simulated'})
 const games=[game('a','league','2031-08-01',ids[0],ids[1],4,0),game('b','league','2031-08-01',ids[2],ids[3],1,0),
   game('c','split-1','2032-01-01',ids[0],ids[1],0,1),game('d','split-2','2032-01-01',ids[2],ids[3],1,9),
   game('e','split-1','2032-01-08',ids[0],ids[1],0,1)]
 const split={...e,season:'2031-32',clubs:fakePack.clubs,table:[ids[1],ids[0],ids[3],ids[2]].map(id=>e.table.find(r=>r.club===id)),
   fixtures:games,splits:[ids.slice(0,2),ids.slice(2)],movements:[]}
 const state={start:'2026-01-01',seed:42,options:{leagues:{'ENG.1':{calendar:'winter',split:{sizes:[2,2],legs:2,carry:'reset'}}}}}
 const prior=positionSnapshots(split,fakePack,state,true).at(-1)
 assert.equal(prior.positions[ids[1]],1)
 assert.equal(prior.positions[ids[3]],3)
 assert.equal(positionSnapshots(split,fakePack,state).at(-1).positions[ids[3]],3)
 console.log('Club table insights: cutoff, dynamic rank 10 allocation, position snapshots, arrows, provisional and confirmed status passed')
}finally{await server.close()}
