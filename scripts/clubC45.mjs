// Run against private C0.6. Optional second checkout provides an independent
// engine for replay of pre-C4.5 snapshots. No database fixtures are written.
import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createServer} from 'vite'

const server=root=>createServer({root,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
const vite=await server(process.cwd())
const load=name=>vite.ssrLoadModule('/src/engine/club/'+name+'.ts')
const {clubEngine:engine,standings,europeanOrder,playMatch}=await load('index')
const {clubRanks}=await load('coefficients')
const {pathways,baseline,associationOrder}=await load('pathways')
const {Calendar,day}=await load('calendar')
const {protectedDraw,barredPairs}=await load('draw')
const {cardPoints}=await load('discipline')
const {regionalPairs,italianRound}=await load('cupDraw')
const {finishOrder,exchange,czechPlaces,promotion}=await load('progression')
const {estonianExchange}=await load('estonia')
const {clubHistory}=await load('coaching')
const {promotable,senior}=await load('eligibility')
await vite.close()
const january='2026-01-01', july='2026-07-01'
const read=(start,code)=>JSON.parse(readFileSync('public/clubs/'+release.version+'/'+start+'/'+code+'.json'))
const levels=(codes,level='background')=>Object.fromEntries(codes.map(c=>[c,level]))

// Gibraltar recorded the same host in both legs. Keep both without a third game.
const gib=read(january,'core/GIB.1')
const gibraltarSettings=levels(['GIB.1'])
const pairing=({home,away})=>[home,away].sort().join('/')
const magpiesManchester='58347d2eec2dd5190a73/ed21ce8e7d0c86f7d61f'
const recorded=gib.results.filter(f=>pairing(f)===magpiesManchester).sort((a,b)=>a.date.localeCompare(b.date))
assert.equal(recorded.length,2)
assert(recorded.every(f=>f.home==='ed21ce8e7d0c86f7d61f'))
for(const domesticVersion of [2,3]) {
  const state=engine.create([gib],19,gibraltarSettings,{domesticVersion})
  const league=engine.current(state,'GIB.1').fixtures.filter(f=>f.stage==='league')
  const pair=league.filter(f=>pairing(f)===magpiesManchester)
  assert.deepEqual(pair.map(({id,date,home,away,source,score})=>({id,date,home,away,source,score})),
    recorded.map(({id,date,home,away,hg,ag})=>({id,date,home,away,source:'historical',score:{hg,ag}})))
  const counts=new Map()
  for(const match of league) counts.set(pairing(match),(counts.get(pairing(match))??0)+1)
  assert.equal(counts.size,66)
  assert([...counts.values()].every(count=>count===2))
  engine.validate(JSON.parse(JSON.stringify(state)),january,gibraltarSettings)
}
const thirdMeeting={...recorded[0],id:'third-gibraltar-meeting',date:'2025-08-24'}
assert.throws(()=>engine.create([{...gib,results:[...gib.results,thirdMeeting]}],19,gibraltarSettings,{domesticVersion:2}),
  /Historical pairing outside format GIB\.1\/2025-26/)
const advance=(s,through)=>engine.apply(s,{type:'advance',through})
const copy=s=>JSON.parse(JSON.stringify(s))
const club=(id,association='TST')=>({id,name:id,association,elo:1500})
const clubs=Object.fromEntries(['a','b','c','d'].map(id=>[id,club(id)]))
const pack={competition:'TST.1',clubs,start:july,season:'2026-27',tier:1,title:'Test',results:[],status:'test'}
const input={packs:[pack],start:july,date:july,played:[],edits:{},seed:729,settings:levels(['TST.1']),options:{domesticVersion:3}}
const regulations={'TST.1/2026-27':{breaks:[['2026-08-01','2026-08-10']]},'TST.1/2027-28':{league:{legs:3}}}
const options={regulations,leagues:{'TST.1':{calendar:'winter'}}}
const fixed={home:'a',away:'b',round:4,date:'2026-10-04'}
const tiny=engine.create([{...pack,scheduled:[fixed]}],45,input.settings,options)
const full=advance(tiny,'2028-06-29')
const [first,second]=full.editions
assert.deepEqual([first.fixtures.length,second.fixtures.length],[12,18])
assert.equal(first.fixtures.filter(f=>f.home==='a'&&f.away==='b').length,1)
assert(first.fixtures.some(f=>f.home==='a'&&f.away==='b'&&f.date===fixed.date))
assert(first.fixtures.every(f=>f.date>'2026-08-10'))
assert.throws(()=>engine.create([{...pack,scheduled:[fixed,fixed]}],45,input.settings,options),/Duplicate/)
engine.validate(copy(full),july,input.settings)
assert.deepEqual(advance(advance(tiny,'2027-01-01'),'2028-06-29'),full)

const cal=new Calendar({...input,options:{...input.options,venues:{a:'shared',c:'shared'}}})
const e=cal.open('TST.1','Stadium','2026-27',Object.keys(clubs))
const book=(id,home,away)=>cal.game(e,{home,away,stage:'league',date:'2026-08-14',id})
assert.equal(book('one','a','b').date,'2026-08-14')
assert.equal(book('two','c','d').date,'2026-08-16')
const blocked=new Calendar({...input,packs:[{...pack,scheduled:Array.from({length:22},(_,i)=>({...fixed,date:day(july,3*i)}))}]})
const co=blocked.open('UEFA.co','Conference','2026-27',['a','b'])
assert.throws(()=>blocked.game(co,{home:'a',away:'b',date:'2026-07-09',stage:'Q1'}),/qualifying window/)

// Reuse C0.6 annual league schedules and force the original 729 pairing.
// A changed draw must not silently turn the regression into a no-op.
const annual=['FIN.1','GEO.1'].map(code=>read(january,'core/'+code))
const fixtureCal=new Calendar({...input,start:january,date:'2026-12-01',packs:[...annual,read(january,'core/UEFA.co')]})
const source=advance(engine.create(annual,729,levels(['FIN.1','GEO.1'])),'2026-12-01')
const sides=[]
for(const g of source.editions) {
  const league=fixtureCal.open(g.competition,g.title,g.season,Object.keys(g.clubs))
  for(const f of g.fixtures.filter(f=>f.stage==='league').sort((a,b)=>a.round-b.round))
    fixtureCal.game(league,{home:f.home,away:f.away,date:f.originalDate??f.date,stage:f.stage,round:f.round})
  sides.push(Object.values(g.clubs).find(c=>['HJK Helsinki','FC Torpedo Kutaisi'].includes(c.name)).id)
}
const tie=fixtureCal.open('UEFA.co','Conference League','2026-27',sides)
fixtureCal.tie(tie,'Q1',sides[0],sides[1],'2026-07-09',2)
assert.deepEqual(tie.fixtures.map(g=>g.date),['2026-07-09','2026-07-16'])

// Independent outcomes from UEFA Annex D.8, Art. 18 and 2026/27 Q1 procedure.
const history=[{year:2024,clubs:{a:2,b:1},associations:{}},{year:2025,clubs:{a:1,b:2},associations:{}}]
assert(clubRanks(history,2025,clubs,new Map()).b>clubRanks(history,2025,clubs,new Map()).a)
const years=Array.from({length:5},(_,i)=>({year:2021+i,clubs:{},associations:{POL:21}}))
assert.equal(associationOrder(years,2027,0)[0],'POL')
assert.equal(associationOrder(years,2026,0)[0],'ENG')
const cards=[{type:'YELLOW'},{type:'RED',secondYellow:true},{type:'RED'}].map(c=>({...c,teamId:'a'}))
assert.equal(cardPoints(cards,'a'),6)
assert.equal(standings(['a','b'],[],{},{order:europeanOrder,discipline:{a:6,b:5},coefficient:{a:20,b:0}})[0].club,'b')
const hosts={a:club('a','KOS'),b:club('b','UKR'),c:club('c','SRB'),d:club('d','BLR')}
for(let seed=0;seed<30;seed++) {
  const draw=protectedDraw(Object.keys(hosts),hosts,{a:4,b:3,c:2,d:1},seed,'test',barredPairs)
  assert.deepEqual(draw.map(g=>[g.home,g.away].sort().join('')).sort(),['ad','bc'])
}
assert.throws(()=>protectedDraw(['a','c'],hosts,{},1,'impossible',barredPairs),/compatible/)

// No demotion through a closed boundary. Replace an ineligible promotion
// and reprieve the last safe entrant at a loaded administrative boundary.
const admin=new Calendar({...input,options:{...input.options,regulations:{
  'TST.1/2026-27':{forceDown:['a']},'TST.2/2026-27':{excluded:['c']}
}}})
const upper=admin.open('TST.1','Upper','2026-27',['a','b'])
const lower=admin.open('TST.2','Lower','2026-27',['c','d'])
for(const g of [upper,lower]) {
  g.table=Object.keys(g.clubs).map((club,i)=>({club,rank:i+1}))
  g.complete=true
}
assert(!promotable(admin,lower,'c','TST.1'))
lower.promoted=['d']
const rules={'TST.1':{},'TST.2':{promotion:{to:'TST.1',automatic:1}}}
assert.deepEqual(exchange(admin,new Map([['TST.1',upper]]),rules,2026).get('TST.1'),['a','b'])
const next=exchange(admin,new Map([['TST.1',upper],['TST.2',lower]]),rules,2026)
assert.deepEqual(next.get('TST.1'),['b','d'])
assert.deepEqual(next.get('TST.2'),['c','a'])
const reserve=new Calendar({...input,options:{...input.options,reserveParents:{c:'a'}}})
const owner=reserve.open('GER.2','Owner','2026-27',['a','b'])
owner.table=upper.table
assert(promotable(reserve,lower,'c','GER.3'))
owner.movements.push({kind:'relegation',club:'a',target:'GER.3'})
assert(!promotable(reserve,lower,'c','GER.3'))

// EJL 2027 arts. 12 and 17. Exercise the actual 2039 eligibility
// pattern independently of random standings in the full catalogue.
function estonianRanks({blocked=[],quota=false,eligibleParent=true,forced=false,version=5}={}) {
  const first=['parent','narva',...Array.from({length:8},(_,i)=>'p'+i)]
  const second=['kalev','s1','s2','s3','s4','s5','s6','incumbent','s8','s9']
  const third=['champion U21','independent','kalev U21','narva U21','third U19','sixth','seventh','b7','b8','b9']
  if(quota) for(const i of [2,3,4,5,7]) second[i]+=' U21'
  if(!eligibleParent) [first[0],second[1]]=[second[1],first[0]]
  const reserveParents={'champion U21':'parent','kalev U21':'kalev','narva U21':'narva'}
  for(const [i,id] of second.entries()) if(id.endsWith(' U21')) reserveParents[id]='p'+i
  if(forced) reserveParents[second[7]]='s1'
  const options={domesticVersion:version,reserveParents,reserve:[...first,...second,...third].map(id=>club(id,'EST')),
    regulations:{'EST.3/2039':{excluded:blocked}}}
  const cal=new Calendar({...input,settings:levels(['EST.1','EST.2','EST.3']),date:'2039-12-31',options})
  const divisions=new Map([first,second,third].map((ids,i)=>{
    const code='EST.'+(i+1),e=cal.open(code,code,'2039',ids)
    e.complete=true
    e.table=ids.map((club,i)=>({club,rank:i+1}))
    return [code,e]
  }))
  const rules={'EST.1':{},'EST.2':{},'EST.3':{calendar:'summer',provisional:true,promotion:{to:'EST.2',automatic:2,challenge:true}}}
  const e=divisions.get('EST.3')
  assert(promotion(cal,e,rules['EST.3'],'2039-11-09'))
  const fields=exchange(cal,divisions,rules,2039)
  assert.equal(new Set([...fields.values()].flat()).size,30)
  assert.deepEqual([...fields.values()].map(ids=>ids.length),[10,10,10])
  return e
}
const normal=estonianRanks()
assert.deepEqual(normal.promoted,['champion U21','independent'])
assert.deepEqual(normal.fixtures.map(f=>[f.home,f.away]),[['narva U21','incumbent'],['incumbent','narva U21']])
const fourth=estonianRanks({eligibleParent:false})
assert.deepEqual(fourth.promoted,['independent','narva U21'])
assert.equal(fourth.fixtures[0].home,'sixth')
const exhausted=estonianRanks({blocked:['narva U21','sixth']})
assert(!exhausted.fixtures.length && exhausted.warnings.some(w=>w.includes('12.12')))
assert(!exhausted.movements.some(m=>m.club==='seventh'))
const none=estonianRanks({blocked:['champion U21','independent','narva U21','sixth']})
assert.equal(none.movements.length,0)
assert(!none.fixtures.length && none.warnings.some(w=>w.includes('12.12')))
const capped=estonianRanks({quota:true})
assert.deepEqual(capped.fixtures.filter(f=>f.leg===1).map(f=>[f.home,f.away]),
  [['champion U21','incumbent U21'],['narva U21','s5 U21']])

// A U21 with its parent in the destination tier must leave even
// when the reserve ceiling would normally turn direct places into ties.
const mandatory=estonianRanks({quota:true,forced:true})
assert(!mandatory.fixtures.some(f=>[f.home,f.away].includes('incumbent U21')))
assert(mandatory.promoted.includes('champion U21'))
assert.equal(mandatory.fixtures.length,2)

for(const [name,association] of [
  ['FK Astana-2','KAZ'],['Polissya-2 Zhytomyr','UKR'],['BATE-2 (Barýsaŭ)','BLR'],
  ['BKMA-2 (Yerevan)','ARM'],['Pyunik Academy (Yerevan)','ARM'],['ŁKS II Łódź','POL']
]) {
  const side=club(name,association)
  assert(senior(side,true))
  assert(!senior(side,true,true))
}
for(const [name,association] of [['FC Sluck-2024','BLR'],['Willem II Tilburg','NED']])
  assert(senior(club(name,association),true,true))
const polis=new Calendar({...input,options:{domesticVersion:5,reserve:[club('ŁKS II Łódź','POL'),club('ŁKS Łódź','POL')]}})
const feeder=polis.open('POL.3','II liga','2026-27',['ŁKS II Łódź'])
for(const tier of ['POL.1','POL.2']) {
  const fields=new Map([[tier,['ŁKS Łódź']]])
  assert.equal(promotable(polis,feeder,'ŁKS II Łódź','POL.2',fields),tier==='POL.1')
  assert(!promotable(polis,feeder,'ŁKS II Łódź','POL.1',fields))
}

// Reported 2026 sporting outcome (C45-SOURCES.md). Supply only the
// necessary ranks and scores. Unrelated positions and licensing are outside this case.
const estCodes=['EST.1','EST.2','EST.3']
{
  const packs=estCodes.map(c=>read(january,'core/'+c))
  const cal=new Calendar({...input,start:january,date:'2026-12-31',packs,settings:levels(estCodes),
    options:{domesticVersion:5}},(f,clubs,seed,key,options,detailed,first)=>
    playMatch(f,clubs,seed,key,options,detailed,first,f.leg===1?{hg:2,ag:1}:{hg:5,ag:0}))
  const id=name=>Object.values(cal.clubs).find(c=>c.name===name).id
  const field=(i,leaders=[],bottom=[])=>{
    const rest=Object.keys(packs[i].clubs).filter(c=>![...leaders,...bottom].includes(cal.clubs[c].name))
    return [...leaders.map(id),...rest,...bottom.map(id)]
  }
  const fields=new Map([
    ['EST.1',field(0)],['EST.2',field(1,['Welco (Tartu)'],['FC Tallinn','Nõmme Kalju U21 (Tallinn)','Maardu LM'])],
    ['EST.3',field(2,['Trans U21 (Narva)','Levadia U19 (Tallinn)','Tammeka U21 (Tartu)','Phoenix (Jõhvi)','JK Tulevik Viljandi'])]
  ])
  const [upper,lower]=estCodes.slice(1).map(code=>{
    const ids=fields.get(code)
    const e=cal.open(code,code,'2026',ids)
    e.complete=true
    e.table=ids.map((club,i)=>({club,rank:i+1}))
    return e
  })
  fields.set('EST.1',fields.get('EST.1').map(c=>c===id('JK Trans Narva')?id('Welco (Tartu)'):c))
  fields.get('EST.2')[0]=id('JK Trans Narva')
  estonianExchange(cal,lower,upper,fields)
  assert.deepEqual(lower.promoted,['Tammeka U21 (Tartu)','Phoenix (Jõhvi)'].map(id))
  assert.deepEqual(lower.fixtures.map(f=>[cal.clubs[f.home].name,cal.clubs[f.away].name]),
    [['JK Tulevik Viljandi','FC Tallinn'],['FC Tallinn','JK Tulevik Viljandi']])
  assert.equal(lower.fixtures[1].winner,id('FC Tallinn'))
  assert(fields.get('EST.2').includes(id('FC Tallinn')))
  assert.deepEqual(new Set(upper.movements.map(m=>m.club)),new Set(['Nõmme Kalju U21 (Tallinn)','Maardu LM'].map(id)))
  assert(!lower.warnings.some(w=>w.includes('12.12')))
}

// Projected partial vacancies. These check the provisional fallback.
for(const [start,seed,year] of [[january,19,2032],[july,19,2038],[july,42,2043]]){
  const state=advance(engine.create(estCodes.map(c=>JSON.parse(readFileSync('public/clubs/'+release.version+'/legacy/c0-5/'+start+'/core/'+c+'.json'))),seed,levels(estCodes)),Math.max(2040,year+1)+'-06-30')
  const edition=(code,season=year)=>state.editions.find(e=>e.competition===code && e.season===String(season))
  const names=e=>e.table.map(r=>e.clubs[r.club].name)
  const next=names(edition('EST.2',year+1))
  const below=names(edition('EST.3',year+1))
  assert.equal(next.length,10)
  assert.equal(below.length,10)
  assert.equal(new Set([...next,...below]).size,20)
  if(start===january) {
    assert(next.includes('JK Trans Narva'))
    assert(below.includes('Trans U21 (Narva)'))
    continue
  }
  const lower=edition('EST.3')
  const name=id=>lower.clubs[id].name
  assert(lower.warnings.some(w=>w.includes('12.12')))
  const direct=lower.promoted.map(name)
  const ties=lower.fixtures.filter(f=>f.stage.startsWith('survival') && f.leg===2)
  const results=ties.map(f=>[name(f.away),name(f.home),name(f.winner)])
  if(seed===19){
    assert.deepEqual(names(lower).slice(0,5),['Phoenix (Jõhvi)','Levadia U19 (Tallinn)','Trans U21 (Narva)',
      'Kalev U21 (Tallinn)','Tammeka U21 (Tartu)'])
    assert.deepEqual(direct,['Phoenix (Jõhvi)'])
    assert.deepEqual(results,[['Tammeka U21 (Tartu)','Nõmme Kalju U21 (Tallinn)','Tammeka U21 (Tartu)']])
    assert(next.includes('Nõmme United U21 (Tallinn)'))
    assert(below.includes('FC Tallinn'))
  } else {
    assert.deepEqual(names(lower).slice(0,5),['Nõmme United U21 (Tallinn)','Nõmme Kalju U21 (Tallinn)',
      'Levadia U19 (Tallinn)','Trans U21 (Narva)','JK Tabasalu'])
    assert.deepEqual(direct,[])
    assert.deepEqual(results,[
      ['Nõmme United U21 (Tallinn)','Levadia U21 (Tallinn)','Nõmme United U21 (Tallinn)'],
      ['JK Tabasalu','Phoenix (Jõhvi)','JK Tabasalu']
    ])
    assert(next.includes('JK Tulevik Viljandi'))
    assert(below.includes('Nõmme Kalju U21 (Tallinn)'))
  }
  for(const [challenger,incumbent] of results) {
    assert(next.includes(challenger))
    assert(below.includes(incumbent))
  }
}

// The EFL semifinal return week must leave January to UEFA.
const eflCodes=['ENG.1','ENG.2','ENG.3','ENG.4','ENG.EFL']
const eflPacks=eflCodes.map(code=>read(july,'core/'+code))
for(const [domesticVersion,target] of [[3,'2027-01-20'],[4,'2027-02-03']]) {
  const s=engine.create(eflPacks,19,levels(eflCodes),{domesticVersion})
  const cup=engine.current(advance(s,'2027-04-01'),'ENG.EFL')
  const returns=cup.fixtures.filter(f=>f.stage==='SF' && f.leg===2)
  assert.equal(returns.length,2)
  assert(returns.every(f=>(f.originalDate??f.date)===target))
}

// LFF II B §§9–10. A two-way tie goes straight to a neutral
// decider, three leaders need three pool games. Replacements stop at sixth.
for(const count of [2,3]) {
  const league=new Calendar({...input,date:'2026-12-31'})
  const e=league.open('LTU.4','B','2026',Object.keys(clubs))
  e.table=Object.keys(clubs).map((club,i)=>({club,rank:i+1,points:i<count?10:4}))
  assert(finishOrder(league,e,{championship:'titlePool'},'2026-11-10'))
  if(count===2) assert(e.fixtures.length===1 && e.fixtures[0].neutral && e.fixtures[0].winner===e.table[0].club)
  else assert.equal(e.fixtures.filter(f=>f.stage==='title-pool').length,3)
}
const ltIds=['a','b','c','d','e','f','g','h']
const ltCal=new Calendar({...input,options:{...input.options,reserve:ltIds.map(id=>club(id)),
  regulations:{'LTU.4/2026':{excluded:['a','b','c','d']}},reserveParents:{f:'h'}}})
ltCal.open('LTU.3','A','2026',['h'])
const lt=ltCal.open('LTU.4','B','2026',ltIds.slice(0,7))
lt.table=ltIds.slice(0,7).map((club,i)=>({club,rank:i+1}))
assert(promotion(ltCal,lt,{promotion:{to:'LTU.3',automatic:3}},'2026-11-13'))
assert.deepEqual(lt.promoted,['e'])

const pl=cal.open('ENG.1','Premier League','2026-27',['a','b','c','d'])
pl.table=['a','b','c','d'].map((club,i)=>({club,rank:i+1,points:i<2?20:10-i,gf:6,gd:1}))
assert(!finishOrder(cal,pl,{},'2027-05-31'))
assert(pl.fixtures[0].neutral && pl.fixtures[0].deciding)
const regional=new Calendar({...input,options:{...input.options,cupRegions:{a:'N',c:'N',b:'S',d:'S'}}})
assert.deepEqual(regionalPairs(regional,['a','b','c','d'],true),[{home:'a',away:'c'},{home:'b',away:'d'}])
const ids=Array.from({length:44},(_,i)=>String(i+1))
const slots=new Map(ids.map((id,i)=>[id,i]))
assert.deepEqual(italianRound(ids,ids.slice(8),slots,8).games.map(g=>g.home),['37','38','39','40'])
slots.set('44',0)
assert.deepEqual(italianRound(ids,['2','3','4','44'],slots,4).games[0],{home:'44',away:'4'})

const europe=['UEFA.cl','UEFA.el','UEFA.co']
for(const start of [january,july]) {
  const packs=europe.map(code=>read(start,'core/'+code))
  const reserve=read(start,'reserve').clubs
  if(start===january) {
    // Hide a published pairing, compare the recovered venue and opponents
    // to the held-out January record. Hiding two must withhold progression.
    const cl=packs[0], expected=cl.scheduled.pop()
    const partial=advance(engine.create(packs,19,levels(europe),{reserve}),'2026-06-29').editions[0]
    assert(partial.complete && partial.fixtures.some(g=>g.round===expected.round&&g.home===expected.home&&g.away===expected.away))
    cl.scheduled.pop()
    assert(!advance(engine.create(packs,19,levels(europe),{reserve}),'2026-06-29').editions[0].complete)
  } else {
    let state=engine.create(packs,729,levels(europe,'detailed'),{reserve})
    const id=Object.keys(packs[0].clubs)[0]
    state=engine.apply(state,{type:'manage',club:id,enabled:true,selection:{plan:{formation:'4-3-3'},roster:[]}})
    const played=advance(state,'2026-07-31')
    const history=clubHistory(played,id)
    assert(history.reports.length>=2 && Object.keys(history.form).length)
    engine.validate(copy(played),start,played.settings)
    assert.deepEqual(advance(copy(played),'2026-08-31').editions,advance(state,'2026-08-31').editions)
  }
}

// Simulated surprise champions, EPS, administrative exclusion and a cup
// winner outside the top division. Verify the seven independent CL places.
for(const holders of [['GIB1','EST1','ALB2'],['ENG9','ENG8','ENG7'],['ITA1','GER2','ENG1']]) {
  const teams={},prior=new Map()
  for(const host of baseline) {
    const table=Array.from({length:12},(_,i)=>{
      const id=host+(i+1)
      teams[id]=club(id,host)
      return {club:id,rank:i+1}
    })
    prior.set(host+'.1',{competition:host+'.1',table,complete:true,movements:[]})
  }
  teams.SMR1.name='San Marino Academy U-22'
  teams.KAZ1.name='FK Astana-2'
  teams.wild=club('wild','ENG')
  prior.set('ENG.FA',{competition:'ENG.FA',champion:'wild',movements:[],complete:true})
  holders.forEach((champion,i)=>prior.set(europe[i],{competition:europe[i],champion,movements:[],complete:true}))
  const entryCal=new Calendar({...input,options:{...input.options,domesticVersion:5,reserve:Object.values(teams),regulations:{'UEFA/2027-28':{excluded:['ESP1']}}}})
  const {routes}=pathways(entryCal,prior,[{year:2026,associations:{ENG:22,ESP:19},clubs:{}}],2027)
  const all=Object.values(routes).flat()
  assert(!all.includes('ESP1'))
  for(const host of ['SMR','KAZ']){
    assert(!all.includes(host+'1'))
    assert(all.includes(host+'2'))
  }
  assert(routes['el.direct'].includes('wild'))
  assert.equal(new Set(all).size,all.length)
  assert.equal(routes['cl.direct'].length,29)
  assert.equal(routes['cl.Q2L'].length/2+routes['cl.Q3L'].length,8)
  assert.equal(routes['cl.Q1'].length/2+routes['cl.Q2C'].length,24)
  assert(holders.slice(0,2).every(id=>routes['cl.direct'].includes(id)))
}

for(const directory of process.argv.slice(2)) {
  const old=await server(resolve(directory))
  const {clubEngine:base}=await old.ssrLoadModule('/src/engine/club/index.ts')
  await old.close()
  const versions={'club-c4.1':[undefined,1,2],'club-c45.1':[3],'club-c45.2':[4]}[base.version]
  assert(versions,'Unexpected baseline '+base.version)
  for(const start of [january,july]) for(const domesticVersion of versions) {
    const codes=['ENG.1','ENG.2','ENG.EFL','SWE.1','SWE.2','GER.1','LVA.4.central','EST.1','EST.2','EST.3','POL.1','POL.2','POL.3','KAZ.1','KAZ.2','SMR.1',...europe]
    const settings=levels(codes)
    const initial=base.create(codes.map(code=>read(start,'core/'+code)),45,settings,{domesticVersion,reserve:read(start,'reserve').clubs})
    const snapshot=copy(base.apply(initial,{type:'advance',through:'2028-06-29'}))
    engine.validate(snapshot,start,settings)
    const command={type:'advance',through:'2029-06-29'}
    assert.equal(JSON.stringify(engine.apply(snapshot,command).editions),JSON.stringify(base.apply(snapshot,command).editions))
    console.log(start,snapshot.version,'restored, validated and matched through June 2029')
  }
}

const playoffs=[{winner:'15th',loser:'2nd'},{winner:'3rd',loser:'14th'}]
assert.deepEqual(czechPlaces(['14th','15th'],['2nd','3rd'],playoffs,['15th']),['3rd','14th'])
assert.deepEqual(czechPlaces(['14th','15th'],['2nd','3rd'],playoffs,['15th','3rd']),['14th','2nd'])
console.log('C4.5 reconstruction, schedules, managed replay, discipline, access, playoff and cup checks passed')
