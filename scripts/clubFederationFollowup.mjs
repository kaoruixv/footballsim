import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {apply,create,leaguePhases,leagueRulesFor,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {reserveOwner,reserveTeam}=await server.ssrLoadModule('/src/engine/club/reserveRules.ts')
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const {finishOrder}=await server.ssrLoadModule('/src/engine/club/progression.ts')
  const {standings}=await server.ssrLoadModule('/src/engine/club/formats.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v3',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  const stage=(e,name)=>e.fixtures.filter(f=>f.stage===name)
  const moves=(e,kind)=>e.movements.filter(m=>m.kind===kind).map(m=>m.club)
  const rank=e=>e.table.map(r=>r.club)
  const season=y=>y+'-'+String(y+1).slice(-2)
  for(const start of ['2026-01-01','2026-07-01']){
    const jan=start==='2026-01-01'
    const read=code=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+code+'.json'))
    const packs=read('index').competitions.filter(p=>p.tier&&/^(GRE|KAZ|KOS|SCO)\./.test(p.competition)).map(p=>read('core/'+p.competition))
    function open(host,overrides={},seed=19){
      const field=packs.filter(p=>p.competition.startsWith(host))
      return create(field,seed,Object.fromEntries(field.map(p=>[p.competition,'background'])),{...options,...overrides})
    }
    const cal=new Calendar({packs,start,seed:19,settings:{},date:start,options,edits:{},played:[]})
    const old=leagueRulesFor(start,2026,{...options,domesticPolicy:'selective-v2'})
    assert(!old['KAZ.3.ne'].promotion)
    const resolved=resolveSelection({'KAZ.1':'detailed','SCO.4':'detailed'},start)
    for(const code of Object.keys(resolved).filter(c=>/^(KAZ\.3|SCO\.5)/.test(c)))assert.equal(resolved[code],'background')
    const s=apply(open(''),{type:'advance',through:'2034-06-30'})
    const get=(code,label='2026-27')=>s.editions.find(e=>e.competition===code&&e.season===label)
    const kos=get('KOS.2')
    assert(kos.table.every(r=>r.played===34))
    assert.deepEqual(kos.promoted,rank(kos).slice(0,2))
    const tie=stage(kos,'survival')
    assert.equal(tie.length,1)
    assert(tie[0].neutral)
    assert.deepEqual([tie[0].home,tie[0].away],[rank(kos)[2],rank(get('KOS.1'))[7]])
    assert.equal(get('KOS.2','2027-28').table.length,16)
    assert.deepEqual(moves(kos,'relegation').sort(),rank(kos).slice(jan?-4:-2).sort())
    if(jan){
      assert.deepEqual(get('KOS.3').promoted,rank(get('KOS.3')).slice(0,2))
      assert.equal(get('KOS.3','2027-28').table.length,18)
      assert.equal(get('KOS.3','2028-29').table.length,16)
      assert.equal(stage(get('SCO.5.highland'),'regional-final').length,2)
      const pool=apply(create(packs.filter(p=>p.competition.startsWith('KOS.')),731,
        {'KOS.1':'background','KOS.2':'background','KOS.3':'database-only'},options),{type:'advance',through:'2027-07-01'})
      assert.deepEqual(pool.editions.find(e=>e.competition==='KOS.3'&&e.season==='2027-28').movements,[])
      clubEngine.validate(JSON.parse(JSON.stringify(pool)),start,pool.settings)
    }else{
      assert(!old['KOS.2']&&!old['GRE.2'].promotion)
      assert(!leagueRulesFor(start,2026,options)['ARM.2'])
      const gre=get('GRE.2')
      assert.deepEqual(gre.promoted,[gre.champion])
      assert(!reserveTeam(gre.clubs[gre.champion],options))
      const groups=['SCO.5.highland','SCO.5.lowland-east','SCO.5.lowland-west']
      const allocation=[]
      for(let y=2026;y<=2032;y++){
        const field=groups.map(code=>get(code,season(y)))
        const [e]=field
        const league=id=>field.find(g=>g.champion===id).competition
        const games=stage(e,'final-pool')
        assert.equal(games.length,3)
        assert(games.every(f=>f.directKicks&&f.score))
        assert(e.finalPool.every(r=>r.played===2))
        assert.equal(e.finalPool.reduce((n,r)=>n+r.points,0),9)
        assert.equal(e.finalPool[0].club,e.poolWinner)
        assert(leaguePhases(e).current.groups.some(g=>g.table===e.finalPool))
        const survival=stage(get(league(e.poolWinner),season(y)),'survival')
        assert.equal(survival.length,2)
        assert.equal(survival[0].home,e.poolWinner)
        assert.equal(survival[1].home,rank(get('SCO.4',season(y))).at(-1))
        if(!allocation.length)allocation.push(...games.map(f=>league(f.home)))
        const order=games.map(f=>[f.home,f.away].map(id=>allocation.indexOf(league(id))).join('')).join(' ')
        assert.equal(order,['01 12 20','02 10 21','12 20 01','10 21 02','20 01 12','21 02 10'][(y-2026)%6])
      }
      const finish=state=>apply(state,{type:'completeDomesticSeason',year:2026})
      let t=finish(open('SCO'))
      const pool=()=>t.editions.find(e=>e.competition===groups[0])
      const original=pool().poolWinner
      const regular=structuredClone(pool().table)
      const outsider=pool().finalPool[2].club
      for(const f of stage(pool(),'final-pool').filter(f=>[f.home,f.away].includes(outsider)))
        t=apply(t,{type:'edit',competition:groups[0],match:f.id,score:f.home===outsider?{hg:2,ag:0}:{hg:0,ag:2}})
      assert.notEqual(pool().poolWinner,original)
      assert.equal(pool().poolWinner,outsider)
      assert.deepEqual(pool().table,regular)
      t=finish(t)
      clubEngine.validate(JSON.parse(JSON.stringify(t)),start,t.settings)
      // Exercise Club 42's declared destination when the winning
      // league and the approved relegation league differ.
      const loser=moves(get('SCO.4'),'relegation')[0]
      const route=get('SCO.4').movements.find(m=>m.club===loser)
      assert(route)
      const destination=groups.find(g=>g!==route.target)
      const assigned=apply(open('SCO',{regions:{[loser]:destination}}),{type:'advance',through:'2028-06-30'})
      const next=assigned.editions.filter(e=>e.season==='2027-28'&&groups.includes(e.competition))
      assert.equal(next.flatMap(rank).length,51)
      assert.deepEqual(next.filter(e=>rank(e).includes(loser)).map(e=>e.competition),[destination])
      for(const n of [1,2,3]){
        const regulations=Object.fromEntries(groups.slice(0,n).map(code=>[code+'/2026-27',{excluded:Object.keys(get(code).clubs)}]))
        const reduced=finish(open('SCO',{regulations})).editions
        const games=name=>reduced.flatMap(e=>stage(e,name))
        assert.equal(games('final-pool').length,0)
        assert.equal(games('regional-final').length,n===1?2:0)
        assert.equal(reduced.filter(e=>groups.includes(e.competition)).flatMap(e=>stage(e,'survival')).length,n===3?0:2)
      }
    }
    // Exercise the extra match only for exactly two tied leaders.
    for(const count of [2,3]){
      const league=structuredClone(get('KAZ.2','2026'))
      league.fixtures=[]
      for(const r of league.table.slice(0,count))r.points=100
      const rule=leagueRulesFor(start,2026,options)['KAZ.2']
      finishOrder(cal,league,rule,'2026-11-10')
      assert.equal(stage(league,'title').length,count===2?1:0)
      if(count===2)assert(!league.fixtures[0].directKicks)
    }
    let doubles=0
    for(let year=2026;year<=2032;year++){
      const [ne,sw]=['ne','sw'].map(zone=>get('KAZ.3.'+zone,String(year)))
      const final=stage(ne,'national-final')
      assert.equal(final.length,1)
      assert.equal(final[0].home,ne.table[0].points>=sw.table[0].points?ne.champion:sw.champion)
      const next=code=>rank(get(code,String(year+1)))
      const ids=['KAZ.1','KAZ.2','KAZ.3.ne','KAZ.3.sw'].flatMap(next)
      assert.equal(ids.length,49)
      assert.equal(new Set(ids).size,49)
      for(const id of next('KAZ.2'))if(reserveTeam(cal.clubs[id],options))assert(next('KAZ.1').includes(reserveOwner(cal,id)))
      for(const g of [ne,sw]){
        const id=g.champion
        const eligible=!reserveTeam(cal.clubs[id],options)||next('KAZ.1').includes(reserveOwner(cal,id))
        assert.deepEqual(g.promoted,eligible?[id]:[])
      }
      if(ne.promoted.length&&sw.promoted.length)doubles++
    }
    assert(doubles>0)
    console.log(start,'promotion, reserve eligibility, field sizes, title matches and playoff replay passed')
  }
  // Shootout points count in the head-to-head mini-table too.
  const games=[['a','b',0,0,[5,4]],['b','c',3,0],['c','a',0,0,[3,4]]]
    .map(([home,away,hg,ag,kicks])=>({home,away,score:{hg,ag,kicks},counts:true}))
  const table=standings(['a','b','c'],games,{},{shootoutBonus:true,order:['headPoints','gd','gf']})
  assert.deepEqual(table.map(r=>[r.club,r.points]),[['a',4],['b',4],['c',1]])
}finally{await server.close()}
