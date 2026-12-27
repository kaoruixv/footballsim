import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {Calendar}=await load('calendar')
  const {reserveTeam,reserveOwner,reserveLevel,reservePromotion,reserveTierAllowed}=await load('reserveRules')
  const {promotion,exchange}=await load('progression')
  const {eligibleForEurope,domesticAwards}=await load('pathways')
  const {specialCup}=await load('specialCups')
  const {versionFor,current,qualifiedClubs}=await load('index')
  const {Crest,CrestVersion}=await server.ssrLoadModule('/src/club/Crest.tsx')
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {copyVersions}=await server.ssrLoadModule('/src/workshop/schema.ts')
  const read=path=>JSON.parse(readFileSync(path,'utf8'))
  const registry=read('src/engine/club/reserveIdentities.json')
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',reservePolicy:'reserves-v2'}
  const calendar=(clubs,extra={})=>new Calendar({start:'2026-07-01',date:'2027-06-30',packs:[],seed:2,
    settings:{},played:[],edits:{},options:{...options,reserve:clubs,...extra}})
  const club=(id,name=id,association='ESP')=>({id,name,association,elo:1500})
  const edition=(competition,list,season='2026-27')=>({competition,title:competition,season,
    table:list.map((c,i)=>({club:c.id,rank:i+1,points:90-i})),clubs:Object.fromEntries(list.map(c=>[c.id,c])),
    complete:true,fixtures:[],movements:[],warnings:[],champion:list[0].id})
  const run=(cal,editions,routes={})=>{
    const rules={}
    for(const e of editions){
      const to=routes[e.competition]
      rules[e.competition]={calendar:'winter',...(to?{promotion:{to,automatic:1}}:{})}
      if(to)assert(promotion(cal,e,rules[e.competition],'2027-05-20'))
    }
    return exchange(cal,new Map(editions.map(e=>[e.competition,e])),rules,parseInt(editions[0].season))
  }
  const team=name=>club(Object.keys(registry).find(id=>registry[id].name===name),name)
  const b=team('Barcelona Atlètic'),owner=club(registry[b.id].parent,'FC Barcelona')
  const renamed={...b,name:'Changed display label'}
  const third=club('third','FC Barcelona C'),other=club('other'),senior=club('senior')
  const incumbent=club('incumbent')
  const cal=calendar([renamed,owner,third,other,senior,incumbent])
  assert(!reserveTeam(b,{...options,reservePolicy:undefined}))
  assert.equal(reserveOwner(cal,b.id),owner.id)
  assert(!eligibleForEurope(renamed,b.id,'ESP',options,new Set(),true))
  assert.equal(reserveLevel(team('Basconia'),options),3)
  assert(!reserveTeam(club('w','Willem II Tilburg','NED'),options))
  const groups=new Map([['ESP.1',[owner.id]],['ESP.2',[b.id]]])
  const c=edition('ESP.4.1',[third])
  assert(reservePromotion(cal,c,third.id,'ESP.3.1',groups))
  assert(!reservePromotion(cal,c,third.id,'ESP.2',groups))
  groups.delete('ESP.2')
  assert(!reservePromotion(cal,c,third.id,'ESP.3.1',groups))
  groups.set('ESP.3.2',[b.id])
  assert(!reservePromotion(cal,c,third.id,'ESP.3.1',groups))
  assert(!reserveTierAllowed(club('lv','Test III','LVA'),'LVA.3.a',options,'2026'))
  assert(!reserveTierAllowed(club('lv','Test B','LVA'),'LVA.2',options,'2025'))
  assert(!reserveTierAllowed(club('u','Unknown U21','ALB'),'ALB.2',options,'2026-27'))
  assert(!reserveOwner(calendar([b,club(owner.id,'Wrong association','ITA')]),b.id))
  assert(!reserveOwner(calendar([b,owner],{reserveParents:{[b.id]:b.id}}),b.id))
  // The parent drops from La Liga. Neither the reserve champion nor
  // another regional group gets an exemption from the tier restriction.
  const first=edition('ESP.1',[owner]),second=edition('ESP.2',[other,incumbent]),lower=edition('ESP.3.1',[renamed,senior])
  const field=run(cal,[lower,second,first],{'ESP.2':'ESP.1','ESP.3.1':'ESP.2'})
  assert.equal(lower.champion,b.id)
  assert.deepEqual(lower.promoted,[senior.id])
  assert.deepEqual(field.get('ESP.2'),[owner.id,senior.id])
  assert(field.get('ESP.3.1').includes(b.id))
  for(const [host,season,exit] of [['AUT','2025-26',false],['AUT','2026-27',true],['ITA','2025-26',true],['LVA','2026',true],['BUL','2025-26',true]]){
    const a=club('parent','Parent',host),side=club('child','Parent II',host),winner=club('winner','Winner',host)
    const top=edition(host+'.1',[a],season),lower=edition(host+'.2',[side,winner],season)
    const result=run(calendar([a,side,winner]),[top,lower],{[host+'.2']:host+'.1'})
    assert(!result.get(host+'.2').includes(side.id),host)
    assert.deepEqual(lower.pendingReserveAdmissions,exit?undefined:[side.id],host)
    assert.equal(lower.movements.some(m=>m.club===side.id&&m.target===host+'.3'),exit)
    assert.equal(lower.champion,side.id)
  }
  // Three incumbents survive in Austria. Admission of a fourth would
  // exceed §4 even though its parent plays in the Bundesliga.
  const parents=[1,2,3,4].map(i=>club('p'+i,'Parent '+i,'AUT'))
  const seconds=parents.map(c=>club(c.id+'b',c.name+' II','AUT'))
  const tail=club('tail','Tail','AUT'),next=club('next','Next','AUT')
  const upper=edition('AUT.2',[...seconds.slice(0,3),tail]),regional=edition('AUT.3.ost',[seconds[3],next])
  const austria=calendar([...parents,...seconds,tail,next])
  const final=run(austria,[edition('AUT.1',parents),upper,regional],{'AUT.3.ost':'AUT.2'})
  assert.deepEqual(regional.promoted,[next.id])
  assert.equal(final.get('AUT.2').filter(id=>reserveTeam(austria.clubs[id],options)).length,3)
  assert(regional.warnings.some(w=>w.includes('ÖFB')))
  // A forced exit with no lower league must wait for the parent.
  const incomplete=edition('ESP.3.1',[owner,other])
  incomplete.complete=false
  const waiting=edition('ESP.3.2',[b,senior])
  const provisional=run(cal,[incomplete,waiting])
  assert(provisional.get('ESP.3.2').includes(b.id))
  assert.deepEqual(waiting.movements,[])
  // Pending admissions must not manufacture a lower competition ID or
  // disturb a completed season. Check B/C simultaneously in parallel groups.
  const family=[club('parent','Family','BUL'),club('second','Family II','BUL'),club('third','Family III','BUL')]
  const parallel=family.map((c,i)=>edition('BUL.3.'+['ne','nw','sw'][i],[c]))
  const nextFields=run(calendar(family),parallel)
  assert.deepEqual(nextFields.get('BUL.3.ne'),['parent'])
  for(const e of parallel.slice(1)){
    assert.deepEqual(e.pendingReserveAdmissions,[e.champion])
    assert.equal(e.table[0].club,e.champion)
    assert.deepEqual(e.movements,[])
    assert.deepEqual(nextFields.get(e.competition),[])
  }
  const legacyFields=run(calendar(family,{reservePolicy:'reserves-v1'}),family.map((c,i)=>edition('BUL.3.'+i,[c])))
  assert.deepEqual(legacyFields.get('BUL.3.1'),['second'])
  // Keep the FSGC academy independent at home and ineligible in Europe
  // even after a rename. A blocked cup winner passes down to the league.
  const academy=club('4fb8514f1eaaf3f88b32','Changed academy label','SMR')
  assert(!reserveTeam(academy,options))
  assert(!eligibleForEurope(academy,academy.id,'SMR',options,new Set(),true))
  const seniors=Array.from({length:12},(_,i)=>club('s'+i))
  const league=edition('ESP.1',[renamed,...seniors])
  const cup=edition('ESP.Cup',[renamed])
  league.continentalWinner=renamed.id
  const {awards}=domesticAwards(calendar([renamed,owner,...seniors]),new Map([['ESP.1',league],['ESP.Cup',cup]]),['ESP'],2027,true)
  assert(awards.length>4&&awards.every(a=>a.id!==renamed.id))
  assert(awards.find(a=>a.cup).source===league)
  // A guest leading the pyramid cannot use the special League Cup path.
  const spfl=Array.from({length:42},(_,i)=>club('spfl'+i,'Senior '+i,'SCO'))
  const guest=club('guest','Celtic B','SCO')
  const invited=[guest,...Array.from({length:3},(_,i)=>club('low'+i,'Lowland '+i,'SCO'))]
  const scotland=new Map([['SCO.1',edition('SCO.1',spfl)],['SCO.5.lowland',edition('SCO.5.lowland',invited)]])
  const draw=specialCup(calendar([...spfl,...invited]),{competition:'SCO.LeagueCup',title:'League Cup'},2027,scotland,scotland,new Set())
  assert.equal(Object.keys(draw.clubs).length,45)
  assert(!draw.clubs[guest.id]&&draw.clubs.low2)
  const id=Object.keys(registry).find(key=>registry[key].name==='SK Slavia Praha C')
  const identity=registry[id],preview={id,name:identity.name}
  const crest=(c,version='c0-18')=>renderToStaticMarkup(React.createElement(CrestVersion.Provider,{value:version},React.createElement(Crest,{club:c})))
  assert(crest(preview).includes('/'+identity.parent+'.'+identity.crest))
  assert(crest({...preview,crest:'png'}).includes('/'+id+'.png'))
  assert(!crest(preview,'c0-17').includes('<img'))
  assert(!crest({...preview,profile:{identityReview:true}}).includes('<img'))
  for(const start of ['2026-01-01','2026-07-01']){
    const packs=['ENG.1','ESP.1'].map(code=>read('club-data/c0-18/'+start+'/core/'+code+'.json'))
    const settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
    const preview=saves.create('R4',start,packs,settings,12,saves.currentEloPolicy)
    assert.equal(preview.reservePolicy,options.reservePolicy)
    const begin={type:'begin',realRosters:{}}
    const legacy=structuredClone(preview)
    delete legacy.reservePolicy
    const old=saves.change(saves.branch(legacy,'Original'),begin)
    const prior=saves.change(saves.branch({...preview,reservePolicy:'reserves-v1'},'R4 v1'),begin)
    const fresh=saves.change(saves.branch(preview,'New'),begin)
    const state=t=>t.snapshot.simulation.state
    assert.equal(state(old).options.reservePolicy,undefined)
    assert.equal(state(prior).options.reservePolicy,'reserves-v1')
    assert(copyVersions[state(prior).version])
    assert.notEqual(state(prior).version,state(fresh).version)
    assert.equal(state(fresh).options.reservePolicy,options.reservePolicy)
    assert.equal(state(fresh).version,versionFor(state(fresh).options))
    assert(copyVersions[state(fresh).version])
    assert.notEqual(state(old).version,state(fresh).version)
    assert.throws(()=>saves.validate({...fresh,reservePolicy:undefined}),/reserve policy/)
    assert.throws(()=>saves.validate({...preview,reservePolicy:'unknown'}),/reserve policy/)
    const cutoff=start==='2026-01-01'?'2026-02-15':'2026-09-15'
    const late=state(saves.change(preview,{...begin,historicalCutoff:cutoff}))
    const blocked=current(late,'ESP.1').fixtures.filter(f=>f.historicalUnknown)
    assert(blocked.length&&blocked.every(f=>!f.score))
    const play=t=>saves.change(t,{type:'simulateCompetition',competition:'ESP.1',season:packs[1].season})
    const result=play(fresh)
    assert.equal(result.date,start)
    assert.deepEqual(current(state(result),'ENG.1').fixtures,current(state(fresh),'ENG.1').fixtures)
    assert.deepEqual(current(state(result),'ESP.1').fixtures,current(state(play(old)),'ESP.1').fixtures)
    assert(current(state(result),'ESP.1').fixtures.every(f=>f.source!=='historical'||f.date<start))
    for(const t of [old,prior,result])saves.validate(JSON.parse(JSON.stringify(saves.storageCopy(t))))
  }
  // Load full regional fields, including R3 feeder pools. Check rollover
  // against the actual new memberships instead of inferring from ranks.
  const {create,apply}=await load('index')
  for(const start of ['2026-01-01','2026-07-01']){
    const root='club-data/c0-18/'+start+'/'
    const index=read(root+'index.json')
    const hosts=[...new Set(Object.values(registry).map(r=>r.association))].sort()
    const focus=['AUT','BUL','ESP','EST','GER','ITA','LVA','NED']
    for(const host of hosts){
      const packs=index.competitions.filter(e=>e.tier&&e.competition.startsWith(host+'.')).map(e=>read(root+'core/'+e.competition+'.json'))
      const settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
      if(!packs.some(p=>Object.keys(p.clubs).some(id=>registry[id])))continue
      for(const seed of focus.includes(host)?[19,731]:[731]){
        const initial=create(packs,seed,settings,{...options,eligibilityPolicy:'final-parent-v1'})
        const cal=new Calendar(initial)
        const result=apply(initial,{type:'advance',through:'2029-07-01'})
        let checked=0
        for(const year of [2027,2028,2029]){
          const editions=result.editions.filter(e=>parseInt(e.season)===year&&e.table)
          assert(editions.length,host+' '+year)
          const tier=new Map(),pairs=new Set()
          for(const a of qualifiedClubs(result,year+1))assert(!registry[a.club],a.club)
          for(const e of editions){
            const level=Number(e.competition.split('.')[1])
            for(const {club} of e.table){
              assert(!tier.has(club),host+' '+year+' duplicate '+club)
              tier.set(club,level)
            }
            if(e.competition==='AUT.2')assert(e.table.filter(r=>reserveTeam(cal.clubs[r.club],options)).length<=3)
          }
          for(const [id,level] of tier){
            const owner=reserveOwner(cal,id)
            if(!owner)continue
            const key=owner+'/'+reserveLevel(cal.clubs[id],options)
            assert(!pairs.has(key),host+' '+year+' duplicate side '+key)
            pairs.add(key)
            for(const [sibling,position] of tier)if(reserveLevel(cal.clubs[sibling],options)<reserveLevel(cal.clubs[id],options)&&
              reserveOwner(cal,sibling)===owner)assert(position<level,host+' '+year+' sibling collision '+id)
            if(tier.has(owner))
              assert(tier.get(owner)<level,host+' '+year+' '+cal.clubs[id].name+' shares or exceeds first team')
            checked++
          }
        }
        if(focus.includes(host))assert(checked>0,host)
        console.log(start,host,seed,checked,'reserve memberships')
      }
    }
  }
  console.log('PASS R4 aliases, hierarchy, pass-down, dated demotions, capacity, crests, independent play and legacy saves')
}finally{await server.close()}
