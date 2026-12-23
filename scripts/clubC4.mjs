// Regulation examples and edge cases. Requires the same private input as test:clubs.
import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
const load=file=>server.ssrLoadModule('/src/engine/club/'+file+'.ts')
const {clubEngine:engine,domesticRules,standings}=await load('index')
const {pathways,baseline,associationOrder}=await load('pathways')
const {rolling,seasonScores,placeBonus}=await load('coefficients')
const {Calendar}=await load('calendar')
const {senior,promotable}=await load('eligibility')
const {phaseDraw,protectedDraw}=await load('draw')
const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
const {requiredBackground}=await server.ssrLoadModule('/src/club/bridge.ts')
await server.close()

const july='2026-07-01', january='2026-01-01'
const read=(start,path)=>JSON.parse(readFileSync('public/clubs/'+release.version+'/'+start+'/'+path+'.json'))
const settings=codes=>Object.fromEntries(codes.map(code=>[code,'background']))
const advance=(state,through)=>engine.apply(state,{type:'advance',through})
const club=(id,association)=>({id,name:id,association,elo:1500})
const codes=['UEFA.cl','UEFA.el','UEFA.co']

// Reproduce the English and Spanish fifth-place EPS, the Ukrainian
// champion and Portuguese runner-up upgrades and the extra EL holder.
function scenario(holders,eps=['ENG','ESP']) {
  const clubs={}, prior=new Map()
  for(const host of baseline) {
    const table=[]
    for(let i=1;i<=12;i++) {
      const id=host+i
      clubs[id]=club(id,host)
      table.push({club:id})
    }
    prior.set(host+'.1',{table,complete:true,movements:[]})
  }
  for(const [i,champion] of holders.entries()) prior.set(codes[i],{champion,movements:[],complete:true})
  prior.set('ENG.FA',{champion:'ENG1',movements:[],complete:true})
  prior.set('ENG.EFL',{champion:'ENG2',movements:[],complete:true})
  const points={UKR1:56.25,POR2:84,NOR2:64,GRE2:62.25,SVK1:30,SVN1:25}
  const history=[{year:2025,clubs:points,associations:{[eps[0]]:25,[eps[1]]:22}}]
  const {routes}=pathways({clubs,input:{packs:[],options:{}}},prior,history,2026)
  const all=Object.values(routes).flat()
  assert.equal(new Set(all).size,all.length)
  assert.equal(routes['cl.direct'].length,29)
  assert.equal(routes['el.direct'].length,13)
  assert.equal(routes['cl.Q1'].length/2+routes['cl.Q2C'].length,24)
  assert.equal(routes['cl.Q2L'].length/2+routes['cl.Q3L'].length,8)
  assert.equal((routes['el.Q1'].length/2+routes['el.Q2'].length)/2+routes['cl.Q2L'].length/2+routes['el.Q3M'].length,14)
  assert.equal((routes['co.Q1'].length/2+routes['co.Q2M'].length+routes['el.Q1'].length/2)/2+
    (routes['el.Q1'].length/2+routes['el.Q2'].length)/2,52)
  assert(!all.some(id=>id.startsWith('RUS')))
  return routes
}
const routes=scenario(['FRA1','ENG4','ENG12'])
for(const id of ['ENG5','ESP5','UKR1','POR2']) assert(routes['cl.direct'].includes(id))
assert(routes['cl.Q3L'].includes('NOR2')&&routes['cl.Q3L'].includes('GRE2'))
assert.deepEqual(routes['el.direct'].filter(id=>id.startsWith('ENG')),['ENG6','ENG7','ENG12'])
assert(routes['co.PM'].includes('ENG8'))
assert(routes['cl.Q2C'].includes('SVK1')&&routes['cl.Q2C'].includes('SVN1'))
for(const holders of [['ENG5','ESP6','ITA1'],['AUT1','SCO1','BEL3'],['ENG8','ENG9','ENG10'],
  ['BEL2','POR2','GER5'],['NED4','CZE3','AUT3'],['GIB1','EST1','ALB2'],['TUR2','POL2','FRA4']])
  scenario(holders)
assert.equal(new Set(baseline).size,53)
const seasons=Array.from({length:6},(_,i)=>({year:2025+i,associations:{POL:20},clubs:{x:i===0?120:1}}))
assert.equal(associationOrder(seasons,2031)[0],'ENG')
assert.equal(associationOrder(seasons,2032)[0],'POL')
assert.equal(rolling(seasons,2030,{x:club('x','POL')}).scores.x,20)

const pair={home:'x',away:'y',counts:true,score:{hg:1,ag:1,kicks:[4,3]},winner:'x'}
const clubs={x:club('x','A'),y:club('y','B')}
const co={competition:'UEFA.co',clubs,fixtures:[{...pair,stage:'Q1'}]}
const el={competition:'UEFA.el',clubs,fixtures:[{...pair,stage:'league'},{...pair,stage:'knockout-playoff'}]}
const scores=seasonScores(2026,[co,el])
assert.equal(scores.associations.A,2.5)
assert.equal(scores.clubs.x,3)
assert.equal(scores.clubs.y,4)
assert.deepEqual([1,8,9,24,25].map(rank=>placeBonus('UEFA.co',rank)),[4,2.25,2,.125,0])
assert.equal(placeBonus('UEFA.cl',36),6)
const entrants=Array.from({length:36},(_,i)=>'id'+i)
const countries=Object.fromEntries(entrants.map((id,i)=>[id,club(id,i<6?'A':'N'+i)]))
for(const conference of [true,false]) {
  const draw=phaseDraw(entrants,countries,conference,419,'stress')
  assert(draw.adjusted)
  assert.equal(draw.penalty,0)
}
const seeded=Object.fromEntries(entrants.map((id,i)=>[id,36-i]))
for(const g of protectedDraw(entrants,countries,seeded,59,'seed')) {
  assert.notEqual(countries[g.home].association,countries[g.away].association)
  assert.notEqual(seeded[g.home]>18,seeded[g.away]>18)
}
for(const name of ['Club NXT (Brugge)','Jong Ajax','Real Madrid Castilla','Juventus NG','RSCA Futures (Brussel)','SL Benfica B'])
  assert(!senior({name},true))
assert(senior({name:'Manchester United FC'},true))
// An explicit parent overrides naming heuristics. Losing a top-flight place
// closes second-tier access for its reserve, including partial selections.
const parentLeague={competition:'ESP.1',season:'2026-27',table:[{club:'parent'}],movements:[]}
const feeder={season:'2026-27',clubs:{youth:club('youth','ESP')}}
const pyramid={editions:[parentLeague],input:{options:{domesticVersion:2,reserveParents:{youth:'parent'}}}}
assert(promotable(pyramid,feeder,'youth','ESP.2'))
assert(!promotable(pyramid,feeder,'youth','ESP.1'))
parentLeague.movements.push({kind:'relegation',club:'parent',target:'ESP.2'})
assert(!promotable(pyramid,feeder,'youth','ESP.2'))
assert(!promotable({...pyramid,editions:[]},feeder,'youth','ESP.2'))
const ids=['a','b','c']
const matches=[['a','b',1,0],['b','a',4,0],['a','c',7,0],['b','c',1,0]].map(([home,away,hg,ag])=>({home,away,score:{hg,ag},counts:true}))
assert.equal(standings(ids,matches,{},domesticRules(july,2026)['ESP.1'])[0].club,'b')
const cal=new Calendar({options:{domesticVersion:2,reserve:Object.values(clubs),postponements:{'TST.1/2026-27/one':'2026-09-07'}},
  packs:[],played:[],edits:{},date:july,start:july})
const league=cal.open('TST.1','Rest','2026-27',['x','y'])
for (const [id,date] of [['one','2026-09-01'],['two','2026-09-08'],['three','2026-09-21']])
  cal.game(league,{home:'x',away:'y',date,id,stage:'league'})
assert.deepEqual(league.fixtures.map(f=>f.date),['2026-09-07','2026-09-10','2026-10-07'])

// Two summer schedules can block all common rest days beyond the former 60-day cutoff.
const congested=new Calendar({options:{domesticVersion:2},packs:[{start:july,clubs,results:[],
  scheduled:Array.from({length:22},(_,i)=>({home:'x',away:'y',
    date:new Date(Date.UTC(2026,6,1+3*i)).toISOString().slice(0,10)}))}],
  played:[],edits:{},date:july,start:july})
const qualifier=congested.open('UEFA.co','Qualifier','2026-27',['x','y'])
const delayed=congested.game(qualifier,{home:'x',away:'y',date:july,stage:'Q1'})
assert.equal(delayed.date,'2026-09-04')
assert.equal(delayed.originalDate,july)
assert.throws(()=>congested.game(qualifier,{home:'y',away:'x',date:'2027-07-01',stage:'Q2'}),/No date within season/)

function startState(start,requested,options={}) {
  const levels={...settings(requested),...requiredBackground(settings(requested),start)}
  const packs=Object.keys(levels).map(code=>{
    const generated=generatedEntries(start).find(g=>g.competition===code)
    return generated?{...generated,start,clubs:{},results:[],ties:[]}:read(start,'core/'+code)
  })
  const reserve=read(start,'reserve').clubs
  return engine.create(packs,42,levels,{reserve,...options})
}
const state=advance(startState(july,[...codes,'ENG.1','SWE.1','CZE.2','POR.2','SCO.LeagueCup',
  'ENG.Shield','GER.Supercup','ESP.Supercup','ESP.3.1','GER.4.bayern','ENG.EFL']),'2027-06-29')
const get=code=>engine.current(state,code)
const cl=get('UEFA.cl'), europa=get('UEFA.el')
assert.equal(Object.values(europa.clubs).find(c=>c.name==='Derry City FC').association,'IRL')
const julyField=codes.flatMap(code=>Object.values(get(code).entries).flat())
assert.equal(julyField.length,237)
assert.equal(new Set(julyField).size,237)
assert.equal(cl.entries['cl.Q1'].length,28)
assert.equal(cl.entries['cl.Q2L'].length,4)
assert.equal(cl.entries['cl.Q2C'].length,10)
assert.equal(get('UEFA.co').entries['co.Q2M'].length,54)
assert.deepEqual(cl.performanceSpots,['ENG','ESP'])
const direct=cl.entries['cl.direct'].map(id=>cl.clubs[id].name)
for(const name of ['Liverpool FC','Real Betis','Sporting CP','FC Shakhtar Donetsk']) assert(direct.includes(name))
assert.equal(cl.clubs[cl.pots[0][0]].name,'Paris Saint-Germain')
assert(europa.entries['el.P'].some(id=>europa.clubs[id].name==='MFK Karviná'))
assert(europa.entries['el.direct'].some(id=>europa.clubs[id].name==='SC União Torreense'))
for(const [i,code] of codes.entries()) {
  const e=get(code)
  assert(!Object.values(e.clubs).some(c=>c.placeholder))
  assert.equal(e.fixtures.find(g=>g.stage==='final').date,['2027-06-05','2027-05-26','2027-06-02'][i])
  const round=stage=>e.fixtures.filter(g=>g.stage===stage && g.leg===2)
  const high=round('R16').filter(g=>e.table.slice(0,4).some(r=>r.club===g.home))
  for(const g of high) {
    const q=round('QF').find(f=>f.home===g.winner)
    assert(q)
    if(e.table.slice(0,2).some(r=>r.club===g.home)) assert(round('SF').some(f=>f.home===q.winner))
  }
}
assert.equal(get('SCO.LeagueCup').fixtures.length,95)
assert.equal(get('ESP.Supercup').fixtures.length,3)
assert.deepEqual(get('SCO.LeagueCup').splits[0].map(id=>get('SCO.LeagueCup').clubs[id].name),
  ['Aberdeen FC',"Queen\'s Park",'Queen of the South','Kelty Hearts FC','Brora Rangers'])
for(const code of ['ENG.Shield','GER.Supercup']) assert(get(code).fixtures[0].directKicks)
assert.equal(get('ESP.3.1').movements.filter(m=>m.kind==='promotion').length,1)
assert.equal(get('GER.4.bayern').movements.filter(m=>m.kind==='promotion').length,0)
assert(get('GER.4.bayern').warnings.some(w=>w.includes('regional table')))
const closed=advance(startState(january,['BEL.1']),'2027-06-29')
assert.equal(engine.current(closed,'BEL.1').table.length,16)
const legacy=advance(startState(january,['DEN.4','ENG.1'],{domesticVersion:1}),'2027-06-29')
assert.equal(legacy.version,'club-c3b.1')
assert.equal(engine.current(legacy,'DEN.4').table,undefined)
engine.validate(JSON.parse(JSON.stringify(legacy)),january,legacy.settings)
console.log('C4 coefficient, access, knockout inheritance, draw, rest, vacancy, reserve, partial selection and historical examples passed.')
