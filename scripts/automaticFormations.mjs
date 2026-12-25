import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
const originalRandom=Math.random
const json=x=>JSON.parse(JSON.stringify(x))
try {
 const [mg,lu,sq,world,sim]=await Promise.all(['management','lineups','squads','worldBuilder','simulator'].map(load))
 const roster=(d,m,f)=>['GK','GK',...Array(d).fill('DF'),...Array(m).fill('MF'),...Array(f).fill('FW')].map((position,i)=>({id:'p'+i,name:'Player '+i,position,rating:75,isReal:true}))
 const count=(f,p)=>mg.roles(f).filter(r=>mg.position(r)===p).length
 for(const formation of Object.keys(mg.shapes)){
   assert.equal(mg.roles(formation).length,11)
   assert.equal(count(formation,'GK'),1)
   const numbers=formation.split('-').map(Number)
   assert.equal(numbers.reduce((a,b)=>a+b),10)
   assert.equal(mg.selectTeam('t',[],{formation},0,{},undefined,2030).pool.length,0)
   const pick=mg.selectTeam('t',[],{formation},0,{},undefined,2031)
   assert.equal(pick.starters.length,11)
   assert.equal(new Set(pick.starters.map(p=>p.id)).size,11)
 }
 assert.equal(mg.automaticFormation('t',1920,roster(2,3,5)),'2-3-5')
 assert.equal(mg.automaticFormation('t',1940,roster(3,4,3)),'3-2-2-3')
 assert.equal(mg.automaticFormation('t',1960,roster(4,2,4)),'4-2-4')
 assert.equal(mg.automaticFormation('t',2026,roster(4,5,1)),'4-2-3-1')
 assert.equal(mg.automaticFormation('t',2026,roster(4,3,3)),'4-3-3')
 assert.equal(mg.automaticFormation('t',2026,roster(3,4,3)),'3-4-3')
 assert.equal(mg.automaticFormation('t',2026,roster(5,3,2)),'5-3-2')
 // A low-rated defender must start when only one shape fits.
 const uneven=roster(4,6,1)
 uneven.find(p=>p.position==='DF').rating=1
 for(let i=0;i<100;i++)assert.equal(mg.automaticFormation('team'+i,2026,uneven),'4-2-3-1')
 const forced=mg.arrangeTeam('t',uneven,{formation:'4-2-3-1',starters:['p0',uneven.at(-1).id]},0,{},undefined,2026,false,false)
 assert(forced.starters.every((p,i)=>p.position===mg.position(forced.slots[i])))
 const depth=roster(4,5,3)
 for(const p of depth.filter(p=>p.position==='FW'))p.rating=95
 assert.equal(mg.automaticFormation('t',2026,depth),'4-3-3')
 const strong=depth.filter(p=>p.position==='FW')
 const banned=new Set(strong.slice(1).map(p=>'t::'+p.name))
 const reshaped=mg.arrangeTeam('t',depth,{},0,{},banned,2026)
 assert.equal(reshaped.sheet.formation,'4-2-3-1')
 const form=Object.fromEntries(strong.slice(1).map(p=>[p.id,{day:0,fitness:100,sharpness:85,until:12,ban:0,yellows:0}]))
 assert.equal(mg.arrangeTeam('t',depth,{},0,form,undefined,2026).sheet.formation,'4-2-3-1')
 assert.equal(mg.arrangeTeam('t',depth,{formation:'4-4-2'},0,{},banned,2026).sheet.formation,'4-4-2')
 assert.equal(mg.arrangeTeam('t',depth,{starters:[depth[0].id]},0,{},undefined,2026).sheet.formation,'4-4-2')
 assert.equal(mg.arrangeTeam('t',depth,{},0,{},undefined,2026,true).sheet.formation,'4-4-2')

 let seed=17
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
 let selections=0
 const distributions={}
 for(const year of [1910,1930,1950,1960,1974,1994,2014,2026]){
   const {nations}=world.createCustomYearState(year)
   const dist={}
   for(const n of Object.values(nations).filter(n=>n.active)){
     const players=sq.getSquadForNation(n,year)
     const before=JSON.stringify(players)
     const shape=mg.automaticFormation(n.id,year,players)
     assert(mg.eraFormations(year).includes(shape))
     const line=lu.buildLineup(n.id,year,undefined,0,players,Math.random)
     if(!mg.hasStartingXI(players)){
       assert.deepEqual(line.appearances,[])
       continue
     }
     if(mg.supportsFormation(players,shape))assert.equal(line.formation,shape)
     assert(mg.supportsFormation(players,line.formation))
     assert.equal(JSON.stringify(players),before)
     const xi=line.appearances.filter(a=>a.on===0)
     assert.equal(xi.length,11,`${year} ${n.id}`)
     assert.equal(new Set(xi.map(a=>a.playerId)).size,11)
     const template=mg.roles(line.formation)
     const shortage=f=>['DF','MF','FW'].reduce((sum,pos)=>sum+
       Math.max(0,count(f,pos)-players.filter(p=>p.position===pos).length),0)
     const unavoidable=Math.min(...Object.keys(mg.shapes).map(shortage))
     assert.equal(xi.filter((a,i)=>a.role!==template[i]).length,unavoidable)
     for(const a of line.appearances){
       const natural=players.find(p=>p.id===a.playerId).position
       assert.equal(mg.position(a.role),natural)
       if(a.on===0)assert.equal(a.role,mg.position(template[xi.indexOf(a)])===natural?template[xi.indexOf(a)]:natural)
     }
     assert.equal(lu.onPitch(line,0).filter(p=>p.position==='GK').length,1)
     dist[line.formation]=(dist[line.formation]??0)+1
     selections++
   }
   distributions[year]=dist
 }
 assert(Object.keys(distributions[2026]).length>=4)
 assert((distributions[1930]['2-3-5']??0)>0)
 console.log('National selections:',selections,JSON.stringify(distributions))

 const national=world.createCustomYearState(2026)
 for(let i=0;i<150;i++){
   const m=sim.simulateMatch({id:'shape',stage:'GROUP',homeId:'estonia',awayId:'italy'},national.nations,[],2026,national.settings,false,'WORLD_CUP').updatedMatch
   assert(!m.sheets,'automatic shape must not enable managed workload processing')
   for(const id of [m.homeId,m.awayId]){
     const xi=m.stats.lineups[id].filter(a=>!a.on)
     assert.deepEqual(xi.map(a=>a.role),mg.roles(m.formations[id]))
   }
 }
 // Actual managed national matches must use the fixture's era, not a
 // modern UI default. Manual overrides must still take precedence.
 for(const year of [1938,1958,1974,2026]){
   const state=world.createCustomYearState(year)
   for(let i=0;i<20;i++){
     const explicit=i%2===1
     const settings={...state.settings,management:{enabled:true,teams:{italy:explicit?{formation:'4-4-2'}:{}}}}
     const m=sim.simulateMatch({id:'managed-shape',stage:'GROUP',homeId:'italy',awayId:'france'},state.nations,[],year,settings,false,'WORLD_CUP').updatedMatch
     const covered=['italy','france'].every(id=>mg.hasStartingXI(sq.getSquadForNation(state.nations[id],year,'WORLD_CUP')))
     if(!covered){
       assert(m.stats.teamOnly&&!m.sheets&&!m.stats.lineups)
       continue
     }
     assert(m.sheets)
     for(const id of ['italy','france']){
       const available=sq.getSquadForNation(state.nations[id],year,'WORLD_CUP')
       const fits=f=>mg.supportsFormation(available,f)
       assert(fits(m.sheets[id].formation))
       if(id==='italy'&&explicit&&fits('4-4-2'))assert.equal(m.sheets[id].formation,'4-4-2')
       else if(mg.eraFormations(year).some(fits))assert(mg.eraFormations(year).includes(m.sheets[id].formation))
     }
     for(const id of [m.homeId,m.awayId]){
       assert.equal(m.formations[id],m.sheets[id].formation)
       assert.deepEqual(m.stats.lineups[id].filter(a=>!a.on).map(a=>a.role),mg.roles(m.formations[id]))
     }
   }
 }
}finally{Math.random=originalRandom;await server.close()}
