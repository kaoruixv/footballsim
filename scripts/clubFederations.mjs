import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {apply,create,leaguePhases,leagueRulesFor,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const {reserveOwner,reservePromotion,knownParentName,reserveTeam}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v2',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  for(const start of ['2026-01-01','2026-07-01']){
    const jan=start==='2026-01-01'
    const read=code=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+code+'.json'))
    const packs=read('index').competitions.filter(p=>p.tier).map(p=>read('core/'+p.competition))
    const open=(hosts,seed=19,opts=options)=>{
      const selected=packs.filter(p=>hosts.split(' ').includes(p.competition.split('.')[0]))
      return create(selected,seed,Object.fromEntries(selected.map(p=>[p.competition,'background'])),opts)
    }
    const cal=new Calendar({packs,start,seed:19,settings:{},date:start,options,edits:{},played:[]})
    assert.equal(reserveOwner(cal,'68c65f695df0f488095f'),'78fd411cc412f9fb8e27')
    if(!jan){
      const id='453a016e479c85b8776b'
      assert.equal(knownParentName(cal.clubs[id],options),'UE Santa Coloma')
      assert.equal(reserveOwner(cal,id),undefined)
      assert(!reservePromotion(cal,{clubs:cal.clubs},id,'AND.1'))
    }
    const old=leagueRulesFor(start,jan?2025:2026,{...options,domesticPolicy:'selective-v1'})
    assert(!old['MDA.2.a']&&!old['EST.5.nw']&&!old['POL.4.1'].promotion)
    const s=apply(open('ALB AND AUT BIH CYP CZE ESP EST FRA FRO GRE HUN ITA KAZ LTU LVA MDA NED POL POR SCO SUI SVK SVN'),
      {type:'advance',through:'2028-06-30'})
    const get=(code,season='2026-27')=>s.editions.find(e=>e.competition===code&&e.season===season)
    if(!jan){
      assert.equal(get('AND.2').table.length,7)
      assert(get('AND.2').movements.some(m=>m.kind==='promotion'))
      assert(!get('AND.2').movements.some(m=>m.club==='453a016e479c85b8776b'))
    }
    const stages=(code,stage,season)=>get(code,season).fixtures.filter(f=>f.stage===stage)
    const up=(prefix,season='2026-27')=>s.editions.filter(e=>e.season===season&&e.competition.startsWith(prefix))
      .flatMap(e=>e.movements.filter(m=>m.kind==='promotion').map(m=>m.club))
    for(const e of s.editions.filter(e=>parseInt(e.season)===2026&&e.table)){
      assert(e.complete,e.competition)
      const moves=e.movements.filter(m=>m.kind!=='qualification')
      assert.equal(moves.length,new Set(moves.map(m=>m.club)).size)
      for(const m of moves)assert(get(m.target,e.season.length===4?'2027':'2027-28').table.some(r=>r.club===m.club),m.target)
    }
    assert.equal(get('EST.5.nw','2026').table.length,13)
    assert.equal(up('EST.4','2026').length>=2,true)
    assert.equal(stages('EST.5.nw','regional-final','2026').length,2)
    assert.equal(stages('KAZ.3.ne','national-final','2026').length,1)
    assert.equal(stages('KAZ.3.sw','league','2026').length,108)
    assert.equal(up('LTU.3','2026').length,3)
    assert.equal(up('LVA.3','2026').length,2)
    const md=get('MDA.2.a')
    assert.equal(md.finalPool.length,6)
    assert.equal(md.phaseTables.retention.length,jan?8:7)
    assert(md.finalPool.every(r=>r.played===10&&r.adjustment===0&&!reserveTeam(md.clubs[r.club],options)))
    assert.equal(stages('MDA.2.a','promotion-final').length,1)
    assert.equal(leaguePhases(md).currentRound,3)
    if(jan){
      assert.equal(get('ALB.3.a','2025-26').deferred,true)
      assert.deepEqual(['ALB.1','ALB.2','ALB.3.a','ALB.3.b','ALB.4.a','ALB.4.b'].map(c=>get(c,'2027-28').table.length),[12,12,12,11,7,8])
      assert.deepEqual(get('GRE.2.a','2025-26').splits.map(g=>g.length),[4,6])
      for(const [prefix,n] of Object.entries({'ESP.4.':10,'ITA.4.':9,'SUI.4.':2,'HUN.3.':2,'SVK.3.':3,
        'SVN.3.':2,'CYP.2':3,'CYP.3':3,'CZE.3.':2,'BIH.3.':6,'FRA.4.':3,'AUT.3.':3,'MDA.3.':2})){
        assert.equal(up(prefix).length,n,prefix)
      }
      assert.equal(stages('ESP.4.1','regional-SF').length,20)
      assert.equal(stages('ESP.4.1','regional-final').length,10)
      assert.equal(stages('NED.4.a','regional-QF').length,8)
      assert.equal(stages('SCO.5.highland','regional-final').length,2)
      const p=get('POR.3.a')
      assert.equal(p.finalPool.length,8)
      assert(p.finalPool.every(r=>r.played===14&&r.adjustment===0))
      for(const r of p.phaseTables.retention){
        const prev=p.table.find(t=>t.club===r.club)
        const bonus=prev.points<10?0:11-prev.rank+Math.min(4,Math.floor(prev.points/5)-2)
        assert.equal(r.points,r.won*3+r.drawn+bonus)
      }
    }
    // Changing the regular season must discard the obsolete joint field.
    let t=apply(open('MDA'),{type:'completeDomesticSeason',year:jan?2025:2026})
    const group=()=>t.editions.find(e=>e.competition==='MDA.2.a')
    const prior=group().finalPool.map(r=>r.club)
    const outsider=group().table.map(r=>r.club).find(id=>!prior.includes(id)&&!reserveTeam(group().clubs[id],options))
    for(const f of group().fixtures.filter(f=>f.stage==='league'&&[f.home,f.away].includes(outsider))){
      t=apply(t,{type:'edit',competition:'MDA.2.a',match:f.id,score:f.home===outsider?{hg:8,ag:0}:{hg:0,ag:8}})
      if(group().finalPool.some(r=>r.club===outsider))break
    }
    assert(group().finalPool.some(r=>r.club===outsider))
    assert(!group().fixtures.some(f=>f.stage==='promotion-final'))
    t=apply(t,{type:'completeDomesticSeason',year:jan?2025:2026})
    assert(group().complete)
    clubEngine.validate(JSON.parse(JSON.stringify(t)),start,t.settings)
    console.log(start,'field sizes, seasonal transitions, playoffs, parent IDs, edited joint draw and replay passed')
  }
}finally{await server.close()}
