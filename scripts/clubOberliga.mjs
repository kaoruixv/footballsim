import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {apply,create}=await load('index')
  const {Calendar}=await load('calendar')
  const {reserveOwner,reserveTeam}=await load('reserveRules')
  const options={domesticVersion:7,domesticPolicy:'selective-v8',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  for(const start of ['2026-01-01','2026-07-01']){
    const read=name=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+name+'.json'))
    const packs=read('index').competitions.filter(p=>p.tier&&p.competition.startsWith('GER.')).map(p=>read('core/'+p.competition))
    const settings=Object.fromEntries(packs.map(p=>[p.competition,'background']))
    const draws=new Set()
    for(const seed of [19,731]){
      const initial=create(packs,seed,settings,options)
      const cal=new Calendar(initial)
      const pools=cal.feeders['GER.5']
      const s=apply(initial,{type:'advance',through:'2036-06-30'})
      const season=y=>s.editions.filter(e=>parseInt(e.season)===y&&e.table)
      const regions=y=>season(y).filter(e=>e.competition.startsWith('GER.4.'))
      let reserves=0
      for(let y=start==='2026-01-01'?2025:2026;y<=2035;y++){
        const all=season(y).flatMap(e=>e.table.map(r=>r.club))
        assert.equal(new Set(all).size,all.length)
        const groups=regions(y)
        assert.equal(groups.length,y<2028?5:4)
        if(y>=2028)assert(groups.every(e=>e.table.length===20))
        const senior=season(y).filter(e=>['GER.1','GER.2'].includes(e.competition)).flatMap(e=>e.table.map(r=>r.club))
        for(const id of groups.flatMap(e=>e.table.map(r=>r.club)))if(reserveTeam(cal.clubs[id],options)){
          assert(senior.includes(reserveOwner(cal,id)),y+' '+cal.clubs[id].name)
          reserves++
        }
        if(y===2027)continue
        const up=groups.flatMap(e=>e.feederDecision.admitted)
        assert.equal(new Set(up).size,up.length)
        if(y>=2028)assert.equal(up.length,16)
        if(y<2035){
          const next=regions(y+1).flatMap(e=>e.table.map(r=>r.club))
          assert(up.every(id=>next.includes(id)&&!all.includes(id)))
        }
        if(y===parseInt(start)-(start.endsWith('01-01')?1:0)){
          draws.add(up.join('/'))
          const counts=pools.map(g=>g.filter(id=>up.includes(id)).length)
          assert.deepEqual(counts.slice(4,7),[2,1,1])
          assert.equal(counts.slice(0,4).reduce((a,b)=>a+b),3)
          assert.equal(counts.slice(7,10).reduce((a,b)=>a+b),4)
          assert.deepEqual(counts.slice(10,12),[1,1])
          assert(counts.slice(12).every(n=>n===1||n===2))
        }
      }
      console.log(start,seed,'through 2035/36',reserves,'reserve appearances checked')
    }
    assert.equal(draws.size,2)
  }
}finally{await server.close()}
