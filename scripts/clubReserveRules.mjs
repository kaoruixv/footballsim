import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const {dutchReserveRoute}=await server.ssrLoadModule('/src/engine/club/dutchReserves.ts')
  const {promotion,exchange}=await server.ssrLoadModule('/src/engine/club/progression.ts')
  const {promotable}=await server.ssrLoadModule('/src/engine/club/eligibility.ts')
  const {reserveTeam,reserveOwner,reserveTierAllowed,minimumReserveTier,reserveLevel,reserveMinimumTier}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const {calibratedRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  const {create,validate,currentEloPolicy,playableClubSave}=await server.ssrLoadModule('/src/club/saves.ts')
  const start='2026-07-01', policy='half-year-v6'
  assert.equal(currentEloPolicy,'half-year-v16')
  assert(playableClubSave({eloPolicy:'half-year-v8'}))
  const club=(id,name,association)=>({id,name,association,elo:1500})
  const calFor=clubs=>new Calendar({start,seed:2,settings:{},packs:[],options:{domesticVersion:7,eloPolicy:policy,reserve:clubs},date:'2027-06-30',played:[],edits:{}})
  const edition=(code,clubs)=>({competition:code,title:code,season:'2026-27',table:clubs.map((c,i)=>({club:c.id,rank:i+1,points:90-i*5})),clubs:Object.fromEntries(clubs.map(c=>[c.id,c])),complete:true,fixtures:[],movements:[],warnings:[],champion:clubs[0].id})
  const league=(to)=>({calendar:'winter',...(to?{promotion:{to,automatic:1}}:{})})
  const bayern=club('bayern','Bayern München','GER'), bayernII=club('bayernII','Bayern Munich II','GER')
  const a=club('a','Senior A','GER'),b=club('b','Senior B side name not suffix','GER'), c=club('c','Senior Three','GER'),d=club('d','Senior Four','GER'), f=club('f','Senior F','GER')
  const cal=calFor([bayern,bayernII,a,b,c,d,f])
  assert.equal(reserveOwner(cal,bayernII.id),bayern.id)
  const top=edition('GER.1',[bayern]),upper=edition('GER.2',[a,b]),lower=edition('GER.3',[bayernII,c,d])
  const rules={'GER.1':league(),'GER.2':league(),'GER.3':league('GER.2')}
  assert(promotion(cal,lower,rules['GER.3'],'2027-05-20'))
  assert.deepEqual(lower.promoted,[c.id]);assert.equal(lower.champion,bayernII.id)
  const result=exchange(cal,new Map([[top.competition,top],[upper.competition,upper],[lower.competition,lower]]),rules,2026)
  assert(result.get('GER.2').includes(c.id));assert(result.get('GER.3').includes(bayernII.id));assert(!result.get('GER.2').includes(bayernII.id))
  console.log('German reserve champion retains title; promotion passes to next senior club')
  // Parent relegation into 3. Liga forces its reserve below Regionalliga
  // regardless of its own finishing position.
  const c2=calFor([bayern,bayernII,a,b,c,d,f])
  const g2=edition('GER.2',[a,bayern]),g3=edition('GER.3',[bayernII,b,c]),g4=edition('GER.4.bayern',[d,f])
  const rr={'GER.2':league(),'GER.3':league('GER.2'),'GER.4.bayern':league('GER.3')}
  for(const g of [g2,g3,g4])assert(promotion(c2,g,rr[g.competition],'2027-05-20'))
  const moved=exchange(c2,new Map([['GER.2',g2],['GER.3',g3],['GER.4.bayern',g4]]),rr,2026)
  assert(moved.get('GER.3').includes(bayern.id))
  assert(![...moved.values()].flat().includes(bayernII.id))
  assert(g3.movements.some(m=>m.club===bayernII.id&&m.target==='GER.5'))
  assert.equal(moved.get('GER.4.bayern').length,1)
  console.log('Parent relegation to 3. Liga forces reserve to Oberliga, not Regionalliga')
  // The same legal consequence applies if Regionalliga was not loaded.
  const c3=calFor([bayern,bayernII,a,b,c])
  const u=edition('GER.2',[a,bayern]),l=edition('GER.3',[bayernII,b,c])
  assert(promotion(c3,l,rr['GER.3'],'2027-05-20'))
  const without=exchange(c3,new Map([['GER.2',u],['GER.3',l]]),rr,2026)
  assert(!without.get('GER.3').includes(bayernII.id));assert(l.movements.some(m=>m.club===bayernII.id&&m.target==='GER.5'))
  for(const [association,ownerName,reserveName,cap] of [
    ['ESP','Real Madrid','Real Madrid Castilla',2],['ITA','Juventus','Juventus NG',2],
    ['POR','FC Porto','FC do Porto B',2],['AUT','SK Sturm Graz','SK Sturm Graz II',2],
    ['CZE','SK Slavia Praha','SK Slavia Praha B',2],['BEL','Club Brugge','Club NXT (Brugge)',2],
    ['NED','Ajax Amsterdam','Jong Ajax',2],['SUI','FC Basel','FC Basel 1893 U-21',3],
  ]){
    const owner=club('first',ownerName,association),reserve=club('reserve',reserveName,association), cal=calFor([owner,reserve])
    const e=edition(association+'.'+(cap+1),[reserve])
    assert.equal(reserveOwner(cal,reserve.id),owner.id,association)
    assert(!promotable(cal,e,reserve.id,association+'.1',new Map([[association+'.1',[owner.id]]])))
    assert(reserveTierAllowed(reserve,association+'.'+cap,cal.input.options))
    assert(promotable(cal,e,reserve.id,association+'.'+cap,new Map([[association+'.1',[owner.id]]])),association)
    assert(!promotable(cal,e,reserve.id,association+'.'+cap,new Map([[association+'.'+cap,[owner.id]]])),association)
  }
  assert(!reserveTeam(club('w','Willem II Tilburg','NED')))
  const madrid=club('madrid','Real Madrid','ESP'),castilla=club('castilla','Real Madrid Castilla','ESP'),third=club('third','Real Madrid C','ESP')
  const hierarchy=calFor([madrid,castilla,third])
  const hFields=new Map([['ESP.1',[madrid.id]],['ESP.3',[castilla.id]],['ESP.5',[third.id]]])
  assert.equal(reserveOwner(hierarchy,third.id),madrid.id)
  assert.equal(reserveLevel(third),3)
  assert.equal(reserveMinimumTier(hierarchy,third.id,hFields),4)
  assert(!promotable(hierarchy,edition('ESP.5',[third]),third.id,'ESP.3',hFields))
  assert(promotable(hierarchy,edition('ESP.5',[third]),third.id,'ESP.4',hFields))
  assert(!reserveTeam(club('ustrem','Ustrem D (Donchevo)','BUL')))
  console.log('Third teams must play below both first and second teams; senior names excluded')
  assert.equal(dutchReserveRoute(10,1),undefined)
  assert.equal(dutchReserveRoute(11,1),'playoff')
  assert.equal(dutchReserveRoute(18,2),undefined)
  assert.equal(dutchReserveRoute(19,2),'direct')
  assert.equal(dutchReserveRoute(20,3),undefined)
  const ajax=club('ajax','Ajax Amsterdam','NED'),jongAjax=club('jongAjax','Jong Ajax','NED')
  const sparta=club('sparta','Sparta Rotterdam','NED'),jongSparta=club('jongSparta','Jong Sparta Rotterdam','NED')
  const others=Array.from({length:18},(_,i)=>club('ned'+i,'Senior '+i,'NED'))
  const dutch=calFor([ajax,jongAjax,sparta,jongSparta,...others])
  const n1=edition('NED.1',[ajax,sparta]),n2=edition('NED.2',[...others,jongAjax]),n3=edition('NED.3',[jongSparta])
  const ne=exchange(dutch,new Map([['NED.1',n1],['NED.2',n2],['NED.3',n3]]),{'NED.1':league(),'NED.2':league(),'NED.3':league()},2026)
  assert(ne.get('NED.2').includes(jongSparta.id))
  assert(ne.get('NED.3').includes(jongAjax.id))
  console.log('Dutch reserve-only exchange respects national table thresholds')
  assert.equal(minimumReserveTier('GER',3),5)
  assert.equal(minimumReserveTier('GER',2),3)
  assert.equal(minimumReserveTier('ESP',2),3)
  console.log('Association ceilings and same-division restrictions pass for Spain, Italy, Portugal, Austria, Czechia, Belgium, Netherlands, Switzerland; Willem II remains senior')
  const ratings=JSON.parse(await readFile(new URL('../src/engine/club/eloRatingsV6.json',import.meta.url)))
  assert.equal(Object.keys(ratings).length,4152)
  for(const [id,values] of Object.entries(ratings))for(const [i,date] of ['2026-01-01','2026-07-01'].entries())assert.equal(calibratedRating(id,date,policy),values[i])
  for(const date of ['2026-01-01','2026-07-01']){
    const read=async name=>JSON.parse(await readFile(new URL('../club-data/c0-18/'+date+'/'+name+'.json',import.meta.url)))
    const packs=await Promise.all(['GER.1','GER.2','GER.3','GER.4.bayern'].map(c=>read('core/'+c)))
    const real=new Calendar({start:date,seed:1,packs,settings:{},options:{domesticVersion:7,eloPolicy:policy,reserve:(await read('reserve')).clubs},date,played:[],edits:{}})
    for(const c of Object.values(packs[2].clubs).filter(c=>reserveTeam(c))){
      assert(reserveOwner(real,c.id),c.name)
      const e=edition('GER.3',[c]);assert(!promotable(real,e,c.id,'GER.2'))
    }
    const settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
    const save=create('v6 QA',date,packs,settings,1,policy)
    validate(save);assert(playableClubSave(save))
    const old=create('v5 backup',date,packs,settings,1,'half-year-v5')
    validate(old);assert(!playableClubSave(old))
  }
  console.log('8,304 CSV values matched the calibrated engine; both real snapshots and v5 archive validated')
}finally{await server.close()}
