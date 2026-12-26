import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {apply,create,leaguePhases,leagueRulesFor}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  for(const start of ['2026-01-01','2026-07-01']){
    const read=code=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+code+'.json'))
    const year=start==='2026-01-01'?2025:2026
    const rules=Array.from({length:2029-year},(_,i)=>leagueRulesFor(start,year+i,options))
    const packs=read('index').competitions.filter(p=>p.tier&&rules[0][p.competition]).map(p=>read('core/'+p.competition))
    const initial=create(packs,19,Object.fromEntries(packs.map(p=>[p.competition,'background'])),options)
    const s=apply(initial,{type:'advance',through:'2028-06-30'})
    const played=new Set()
    let seasons=0,stages=0,meetings=0
    for(const e of s.editions){
      const rule=rules[parseInt(e.season)-year]?.[e.competition]
      if(!rule||e.deferred||parseInt(e.season)>2027)continue
      const key=e.competition+'/'+e.season
      assert(e.complete&&e.table,key)
      const ids=e.table.map(r=>r.club)
      assert.equal(new Set(ids).size,ids.length,key)
      const history=leaguePhases(e)
      const fixtures=[...history.completedRounds,history.current].flatMap(r=>r.groups.flatMap(g=>g.fixtures))
      assert.equal(fixtures.length,e.fixtures.length,key)
      assert.equal(new Set(fixtures).size,e.fixtures.length,key)
      function checkGroup(stage,clubs,legs){
        const pairs=new Map()
        const identity=key+'/'+stage
        for(const f of fixtures){
          if(f.stage!==stage||!f.counts)continue
          assert(f.score&&f.home!==f.away&&clubs.includes(f.home)&&clubs.includes(f.away),identity)
          const pair=[f.home,f.away].sort().join('/')
          pairs.set(pair,(pairs.get(pair)??0)+1)
          meetings++
        }
        assert.equal(pairs.size,legs?clubs.length*(clubs.length-1)/2:0,identity)
        for(const n of pairs.values())assert.equal(n,legs,identity)
        stages++
      }
      if(rule.championship==='periods'){
        for(const stage of ['opening','closing']){
          checkGroup(stage,ids,1)
          const order=e.phaseTables[stage].map(r=>r.club)
          checkGroup(stage+'-top',order.slice(0,6),1)
          checkGroup(stage+'-bottom',order.slice(6),1)
        }
      }else{
        checkGroup('league',ids,rule.legs??2)
        if(rule.split){
          assert.deepEqual(e.splits.map(g=>g.length),rule.split.sizes,key)
          assert.deepEqual(e.splits.flat().sort(),ids.slice().sort(),key)
          const legs=rule.split.legs
          e.splits.forEach((clubs,i)=>checkGroup('split-'+(i+1),clubs,Array.isArray(legs)?legs[i]:legs))
        }
      }
      played.add(e.competition)
      seasons++
    }
    assert.deepEqual(packs.map(p=>p.competition).filter(code=>!played.has(code)),[])
    console.log(start,played.size,'playable leagues',seasons,'seasons',stages,'regular/split groups',meetings,'counted meetings')
  }
}finally{await server.close()}
