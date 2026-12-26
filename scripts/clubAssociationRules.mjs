import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v8',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  const {feederCatalogue}=await server.ssrLoadModule('/src/engine/club/feederCatalogue.ts')
  const stage=(e,name)=>e.fixtures.filter(f=>f.stage===name)
  const at=(e,n)=>e.table[n-1].club
  const moves=(e,kind)=>e.movements.filter(m=>m.kind===kind)
  for(const start of ['2026-01-01','2026-07-01']){
    const read=code=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+code+'.json'))
    const packs=read('index').competitions.filter(p=>p.tier&&/^(GRE|ARM|BLR|GER|CRO|WAL|NOR|LTU|BIH|NIR|ROU)\./.test(p.competition)).map(p=>read('core/'+p.competition))
    function run(field,overrides={}){
      const settings=Object.fromEntries(field.map(p=>[p.competition,'background']))
      const s=create(field,19,settings,{...options,...overrides})
      return apply(s,{type:'advance',through:'2029-06-30'})
    }
    const s=run(packs)
    const catalogue=feederCatalogue(s)
    const pools=catalogue['ROU.3']
    assert.equal(pools.length,8)
    const jan=start==='2026-01-01'
    assert.equal(new Set(pools.flat().map(c=>c.id)).size,jan?86:88)
    assert(pools.flat().every(c=>!c.name.endsWith(' 2')&&!/Șugag|FCU 1948/.test(c.name)))
    assert.equal(catalogue['NIR.3'][0].length,jan?2:12)
    assert.deepEqual(feederCatalogue({...s,options:{...s.options,domesticPolicy:'selective-v6'}}),{})
    if(jan)assert.deepEqual(['north','south'].map(z=>catalogue['WAL.3.'+z][0].length),[9,17])
    const get=(code,y=2026)=>s.editions.find(e=>e.competition===code&&parseInt(e.season)===y)
    const bel=stage(get('BLR.2'),'survival')
    assert.deepEqual(bel.map(f=>f.date),['2026-12-02','2026-12-05'])
    assert.equal(bel[0].home,at(get('BLR.1'),14))
    assert.equal(bel[1].home,bel[0].away)
    const arm=get('ARM.2')
    assert.equal(arm.table.length,14)
    assert.equal(get('ARM.1').table.length,12)
    assert(arm.table.every(r=>r.played===26))
    assert.equal(stage(arm,'survival').length,1)
    assert(stage(arm,'survival')[0].neutral)
    assert([1,2].includes(moves(arm,'promotion').length))
    assert(!moves(get('ARM.1'),'relegation').some(m=>get('ARM.1').clubs[m.club].name==='BKMA'))
    const greek=get(jan?'GRE.2.a':'GRE.2')
    assert.equal(greek.table.length,16)
    assert(greek.table.every(r=>r.played===30))
    assert.equal(moves(greek,'promotion').length,2)
    assert.equal(greek.feederDecision.relegated.length,4)
    const german=catalogue['GER.5']
    assert.equal(german.length,14)
    assert.equal(new Set(german.flat().map(c=>c.id)).size,jan?237:239)
    const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
    const {reserveOwner,reserveTeam}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
    const cal=new Calendar(s)
    for(const club of german.flat().filter(c=>c.name.endsWith(' II'))){
      assert(reserveTeam(club,s.options))
      assert(reserveOwner(cal,club.id),club.name)
    }
    for(const e of [arm,greek]){
      const eligible=e.table.filter(r=>!reserveTeam(e.clubs[r.club],s.options))
      assert.deepEqual(moves(e,'promotion').map(m=>m.club),eligible.slice(0,moves(e,'promotion').length).map(r=>r.club))
    }
    const legacy=run(packs.filter(p=>/^(GER|ARM|GRE)\./.test(p.competition)),{domesticPolicy:'selective-v7'})
    assert(!feederCatalogue(legacy)['GER.5'])
    if(!jan)assert.equal(moves(legacy.editions.find(e=>e.competition==='ARM.2'),'promotion').length,0)
    const groups=['nord','west','sudwest','nordost','bayern'].map(z=>'GER.4.'+z)
    const old=groups.map(code=>get(code,2027))
    const next=groups.slice(0,4).map(code=>get(code,2028))
    assert.equal(old.flatMap(e=>stage(e,'regional-final')).length,2)
    assert.equal(get('GER.4.bayern',2028).fixtures.length,0)
    assert(next.every(e=>e.table.length===20&&e.table.every(r=>r.played===38)))
    const kept=new Set(next.flatMap(e=>e.table.map(r=>r.club)))
    assert.equal(kept.size,80)
    assert.deepEqual(old.map(e=>e.table.filter(r=>kept.has(r.club)).length),[15,16,17,14,14])
    assert.equal(next.flatMap(e=>moves(e,'promotion')).length,4)
    const firstGroups=groups.map(code=>get(code))
    assert.deepEqual(firstGroups.slice(0,4).map(e=>e.feederDecision.admitted.length),[3,4,4,2])
    assert.equal(stage(firstGroups[4],'oberliga-bayern-1').length,2)
    for(const editions of [firstGroups,next]){
      assert.equal(stage(editions[0],'oberliga-nord').length,6)
      assert.equal(stage(editions[2],'oberliga-sudwest').length,3)
      const entrants=editions.flatMap(e=>e.feederDecision.admitted)
      assert.equal(new Set(entrants).size,entrants.length)
      assert(!editions.some(e=>e.table.some(r=>entrants.includes(r.club))))
    }
    const tie=stage(next[3],'oberliga-nordost-bayern')
    assert.equal(tie.length,2)
    assert.equal(tie[0].home,tie[1].away)
    assert(next.some(e=>e.feederDecision.admitted.includes(tie[1].winner)))
    for(const e of next){
      assert.equal(e.feederDecision.from,'GER.5')
      assert.equal(e.feederDecision.admitted.length,4)
      assert.equal(moves(e,'relegation').filter(m=>m.target==='GER.5').length,4)
    }
    const edited=apply(s,{type:'edit',competition:next[3].competition,season:next[3].season,
      match:tie[1].id,score:tie[1].winner===tie[1].home?{hg:0,ag:12}:{hg:12,ag:0}})
    const revised=edited.editions.filter(e=>e.season===next[3].season&&groups.includes(e.competition))
    const admitted=revised.flatMap(e=>e.feederDecision?.admitted??[])
    assert.equal(new Set(admitted).size,16)
    assert(!admitted.includes(tie[1].winner))
    assert(admitted.includes(tie[1].winner===tie[1].home?tie[1].away:tie[1].home))
    for(const e of firstGroups){
      const following=get(e.competition,2027).table.map(r=>r.club)
      for(const id of e.feederDecision.admitted){
        assert(following.includes(id))
        if(reserveTeam(cal.clubs[id],s.options))
          assert(['GER.1','GER.2'].some(code=>get(code,2027).table.some(r=>r.club===reserveOwner(cal,id))))
      }
    }
    const wales=['WAL.2.cymru-north','WAL.2.cymru-south']
    if(start==='2026-01-01'){
      for(const [target,sources,count] of [['WAL.1',wales,3],['NIR.2',['NIR.3'],4],
        ['BIH.2.fbih',['centar','jug','sjever','zapad'].map(k=>'BIH.3.fbih-'+k),1]]){
        assert.equal(get(target).table.length,16)
        for(const code of sources){
          const e=get(code,2025)
          assert(e.deferred&&!e.champion&&!e.table)
          const promoted=moves(e,'promotion')
          assert.equal(promoted.length,count)
          for(const m of promoted)assert(get(target).table.some(r=>r.club===m.club))
        }
      }
      const wal=packs.filter(p=>p.competition.startsWith('WAL.'))
      const first=run(wal).editions.filter(e=>e.season==='2025-26')
      const excluded=moves(first.find(e=>e.competition===wales[0]),'promotion')[0].club
      const last=at(first.find(e=>e.competition==='WAL.1'),12)
      const reprieve=run(wal,{regions:{[last]:wales[1]},regulations:{[wales[0]+'/2025-26']:{excluded:[excluded]}}})
      const startField=reprieve.editions.filter(e=>e.season==='2025-26')
      assert.equal(moves(startField.find(e=>e.competition===wales[0]),'promotion').length,2)
      assert.deepEqual(moves(startField.find(e=>e.competition==='WAL.1'),'relegation'),
        [{club:last,kind:'relegation',target:wales[1]}])
      for(const code of wales){
        assert.equal(get(code).table.length,16)
        const {admitted,relegated}=get(code,2025).feederDecision
        assert.equal(admitted.length,3)
        assert.equal(relegated.length,1)
        assert(admitted.every(id=>get(code).clubs[id]))
        assert(!get(code).clubs[relegated[0]])
      }
      assert.equal(moves(get('CRO.3',2025),'promotion').length,5)
      assert.equal(moves(get('CRO.2',2025),'relegation').length,1)
      assert.equal(stage(get('CRO.3',2027),'survival').length,2)
    }
    assert(get('CRO.2').table.every(r=>r.played===30))
    assert.equal(stage(get('CRO.2'),'survival').length,0)
    assert.equal(stage(get('CRO.2',2027),'survival').length,2)
    assert(get('NIR.2').table.every(r=>r.played===37))
    assert.deepEqual(get('WAL.1').splits.map(g=>g.length),[6,4,6])
    for(const [groups,upper,legs] of [[wales,'WAL.1',1],[['NOR.3.1','NOR.3.2'],'NOR.2',2]]){
      const entrants=groups.map(code=>get(code))
      const tie=entrants.flatMap(e=>stage(e,'regional-challenge'))
      assert.equal(tie.length,2)
      assert(!tie.some(f=>f.neutral))
      assert.deepEqual(tie.map(f=>f.home),entrants.map(e=>at(e,2)))
      const survival=entrants.flatMap(e=>stage(e,'survival'))
      assert.equal(survival.length,legs)
      assert.deepEqual(new Set([survival[0].home,survival[0].away]),new Set([tie[1].winner,at(get(upper),14)]))
      assert(survival[0].date>tie[1].date)
      if(legs===2)assert.equal(survival[0].home,at(get(upper),14))
    }
    const rom=get('ROU.2'),retention=stage(rom,'retention-final')
    assert.equal(retention.length,2)
    assert.deepEqual(retention.map(f=>f.home),[at(rom,12),at(rom,20)])
    const loser=retention[1].winner===at(rom,12)?at(rom,20):at(rom,12)
    assert.equal(rom.feederDecision.from,'ROU.3')
    assert.deepEqual(rom.feederDecision.relegated,[13,14,21,22].map(n=>at(rom,n)).concat(loser))
    if(start==='2026-01-01')assert(get('ROU.2',2025).deferred&&!get('ROU.2',2025).feederDecision)
    for(const y of [2026,2027]){
      const {admitted,relegated}=get('ROU.2',y).feederDecision
      const next=get('ROU.2',y+1)
      assert.equal(new Set(admitted).size,5)
      assert.equal(next.table.length,22)
      assert(admitted.every(id=>next.clubs[id]&&!next.clubs[id].name.endsWith(' 2')))
      assert(relegated.every(id=>!next.clubs[id]))
    }
    const firstFive=rom.feederDecision.admitted
    for(const [i,id] of firstFive.slice(0,4).entries())
      assert(pools.slice(i*2,i*2+2).flat().some(c=>c.id===id))
    assert(pools.flat().some(c=>c.id===firstFive[4]))
    const closed=run([read('core/ROU.2')],{regulations:{'ROU.3/2026-27':{excluded:pools.slice(0,2).flat().map(c=>c.id)}}})
    assert.deepEqual(closed.editions.find(e=>e.season==='2026-27').feederDecision.admitted,[])
    const prior=run(packs.filter(p=>/^(NIR|ROU)\./.test(p.competition)),{domesticPolicy:'selective-v6'})
    const oldEdition=code=>prior.editions.find(e=>e.season==='2026-27'&&e.competition===code)
    assert.deepEqual(oldEdition('ROU.2').feederDecision.admitted,[])
    assert.equal(oldEdition('NIR.2').feederDecision.playoffClub,at(oldEdition('NIR.2'),14))
    if(jan)assert.equal(moves(oldEdition('NIR.3'),'promotion').length,0)
    else assert(!oldEdition('NIR.3'))
    const nir=get('NIR.2'),conference=get('NIR.3')
    assert.deepEqual(conference.splits.map(g=>g.length),[6,6])
    assert(conference.table.every(r=>r.played===32))
    const playoff=stage(conference,'survival')
    assert.equal(playoff.length,2)
    assert.deepEqual(playoff.map(f=>f.home),[at(conference,2),at(nir,15)])
    assert(moves(conference,'promotion').some(m=>m.club===at(conference,1)))
    assert(moves(nir,'relegation').some(m=>m.club===at(nir,16)))
    assert.deepEqual(conference.feederDecision.relegated,[at(conference,12)])
    for(const name of ['St James Swifts','Rosario YC'])assert(Object.values(conference.clubs).some(c=>c.name===name))
    // Exercise the declaration API in isolation using real registered clubs
    // outside the selected pack. This is not a historical promotion list.
    const reserve=Object.values(read('core/ROU.1').clubs).slice(0,5)
    const ids=reserve.map(c=>c.id)
    const feed=feederEntrants=>run([read('core/ROU.2')],{reserve,regulations:{'ROU.2/2026-27':{feederEntrants}}})
    const settled=feed(ids)
    const decision=settled.editions.find(e=>e.season==='2026-27').feederDecision
    assert.deepEqual(decision.admitted,ids)
    const following=settled.editions.find(e=>e.season==='2027-28').table.map(r=>r.club)
    assert.equal(following.length,22)
    assert(ids.every(id=>following.includes(id))&&decision.relegated.every(id=>!following.includes(id)))
    for(const invalid of [ids.slice(1),[ids[1],...ids.slice(1)],['missing',...ids.slice(1)]]){
      assert.deepEqual(feed(invalid).editions.find(e=>e.season==='2026-27').feederDecision.admitted,[])
    }
    const lt=stage(get('LTU.3'),'survival')
    assert.equal(lt.length,2)
    assert.equal(lt[1].home,at(get('LTU.2'),14))
    // Without a licensed champion, the highest eligible 2–6 challenger
    // plays last instead of inheriting automatic promotion.
    const ni=packs.filter(p=>/^NIR\.[12]$/.test(p.competition))
    const exclude=run(ni).editions.find(e=>e.competition==='NIR.2'&&e.season==='2026-27').table.slice(0,6).map(r=>r.club)
    const limited=run(ni,{regulations:{'NIR.2/2026-27':{excluded:exclude.slice(0,2)}}})
    const lower=limited.editions.find(e=>e.competition==='NIR.2'&&e.season==='2026-27')
    const top=limited.editions.find(e=>e.competition==='NIR.1'&&e.season==='2026-27')
    const legs=stage(lower,'survival')
    assert.equal(legs.length,2)
    assert.deepEqual(legs.map(f=>f.home),[at(lower,3),at(top,12)])
    const barred=run(ni,{regulations:{'NIR.2/2026-27':{excluded:exclude}}})
    const e=barred.editions.find(e=>e.competition==='NIR.2'&&e.season==='2026-27')
    assert.equal(moves(e,'promotion').length,0)
    assert.equal(stage(e,'survival').length,0)
    clubEngine.validate(JSON.parse(JSON.stringify(s)),start,s.settings)
    console.log(start,'field transitions, regional winners, survival legs, licence exclusions and save replay passed')
  }
}finally{await server.close()}
