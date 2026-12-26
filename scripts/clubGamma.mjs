import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {apply,create,leaguePhases,clubEngine,finalStandings}=await load('index')
  const {feederCatalogue}=await load('feederCatalogue')
  const {reserveTeam}=await load('reserveRules')
  const options={domesticPolicy:'selective-v9',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  const clubs=e=>e.table.map(r=>r.club)
  const get=(s,code,y)=>s.editions.find(e=>e.competition===code&&parseInt(e.season)===y)
  for(const start of ['2026-01-01','2026-07-01']){
    const jan=start==='2026-01-01'
    const sl2=jan?'GRE.2.a':'GRE.2'
    const codes=jan?['GRE.1',sl2,'GRE.2.b']:['GRE.1',sl2]
    const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
    const bundle=resolveSelection({'UEFA.el':'background'},start)
    assert(codes.every(c=>bundle[c]==='background'))
    const packs=codes.map(c=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/'+c+'.json')))
    const settings=Object.fromEntries(codes.map(c=>[c,'background']))
    const initial=create(packs,19,settings,options)
    const catalogue=feederCatalogue(initial)
    assert.deepEqual(catalogue['GRE.3'].map(g=>g.length),jan?[12,12,12,12,11,12]:[10,11,11,11,11,12,12,12,11,12])
    if(!jan){
      assert(catalogue['GRE.3'][7].some(c=>c.name==='Π.Α.Ο. Δόξα Βύρωνα'))
      assert(catalogue['GRE.3'][8].some(c=>c.name==='Αστέρας Μαγούλας'))
    }
    assert(!feederCatalogue({...initial,options:{...options,domesticPolicy:'selective-v8'}})['GRE.3'])
    assert(!feederCatalogue({...initial,settings:{...settings,[sl2]:'database-only'}})['GRE.3'])
    const all=Object.values(catalogue).flat(2)
    assert.equal(new Set(all.map(c=>c.name)).size,all.length)
    const legacy=create(packs,19,settings,{...options,domesticPolicy:'selective-v8'})
    const old=apply(legacy,{type:'advance',through:'2027-06-30'})
    assert.deepEqual(get(old,sl2,2026).feederDecision.admitted,[])
    const first=apply(initial,{type:'completeDomesticSeason',year:jan?2025:2026,backgroundOnly:true})
    assert(first.editions.every(e=>e.complete))
    for(const seed of [19,731]){
      const s=apply(create(packs,seed,settings,options),{type:'advance',through:'2036-07-01'})
      for(let y=jan?2025:2026;y<=2035;y++){
        const opening=y===2025
        const hosts=opening?[get(s,sl2,y),get(s,'GRE.2.b',y)]:[get(s,sl2,y)]
        const promoted=hosts.flatMap(e=>e.feederDecision.admitted)
        const dropped=hosts.flatMap(e=>e.feederDecision.relegated)
        const next=clubs(get(s,sl2,y+1))
        assert.equal(next.length,16)
        assert.equal(new Set(promoted).size,4)
        assert.equal(new Set(dropped).size,opening?8:4)
        assert(promoted.every(id=>next.includes(id)&&!reserveTeam(get(s,sl2,y+1).clubs[id],s.options)))
        assert(dropped.every(id=>!next.includes(id)))
        const regions=s.editions.filter(e=>parseInt(e.season)===y&&e.competition.startsWith('GRE.3.'))
        assert.equal(regions.length,opening?0:10)
        const active=[get(s,'GRE.1',y),...hosts,...regions].flatMap(clubs)
        assert.equal(new Set(active).size,active.length)
        for(const e of regions){
          const n=e.table.length
          assert(n>=10&&n<=12)
          assert.equal(finalStandings(s,e.competition,y),e.table)
          const regular=e.phaseTables.league
          assert(regular.every(r=>r.played===2*(n-1)))
          for(const r of e.table.slice(0,6)){
            const prior=regular.find(p=>p.club===r.club)
            assert(r.points>=prior.points&&r.gf>=prior.gf&&r.ga>=prior.ga&&r.played===prior.played+5)
            assert.equal(e.fixtures.filter(f=>f.stage==='split-1'&&f.home===r.club).length,prior.rank<=3?3:2)
          }
        }
        for(let i=0;i<2;i++){
          const e=hosts[i]??hosts[0],stage='gamma-promotion-'+(i+1)
          const table=e.phaseTables[stage],games=e.fixtures.filter(f=>f.stage===stage)
          assert.equal(games.length,opening?12:20)
          assert.equal(new Set(games.map(f=>f.home+'/'+f.away)).size,games.length)
          assert(games.every(f=>f.source==='simulated'&&f.date>=start))
          assert(table.every(r=>r.played===(opening?6:8)&&r.points===3*r.won+r.drawn))
          if(!opening)assert.deepEqual(new Set(table.map(r=>r.club)),new Set(regions.slice(i*5,i*5+5).map(e=>e.champion)))
          assert.deepEqual(table.slice(0,2).map(r=>r.club),promoted.slice(2*i,2*i+2))
          assert(leaguePhases(e).current.groups.some(g=>g.table===table))
        }
      }
      console.log(start,seed,'Gamma Ethniki promotion and SL2 replacement through 2035/36 passed')
    }
    let edited=apply(initial,{type:'advance',through:'2027-07-01'})
    const host=get(edited,sl2,2026)
    const stage='gamma-promotion-1'
    const loser=host.phaseTables[stage][4].club
    for(const f of host.fixtures.filter(f=>f.stage===stage&&(f.home===loser||f.away===loser))){
      edited=apply(edited,{type:'edit',competition:sl2,season:host.season,match:f.id,
        score:f.home===loser?{hg:4,ag:0}:{hg:0,ag:4}})
    }
    assert(!host.feederDecision.admitted.includes(loser))
    assert(get(edited,sl2,2026).feederDecision.admitted.includes(loser))
    assert(clubs(get(edited,sl2,2027)).includes(loser))
    clubEngine.validate(JSON.parse(JSON.stringify(edited)),start,settings)
  }
}finally{await server.close()}
