import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const load=name=>server.ssrLoadModule('/src/engine/club/'+name+'.ts')
  const {settleRatings,ratingLookup,nextRatingBoundary}=await load('seasonalElo')
  const {calibratedClub,calibratedRating}=await load('eloCalibration')
  const {globalClubs,globalDatabase}=await load('global/registry')
  const {create,apply,clubEngine}=await load('index')
  const {playMatch}=await load('match')
  const data=JSON.parse(readFileSync('src/engine/club/eloGlobalV9.json'))
  const options={eloPolicy:'half-year-v9',chaos:25,scoringPolicy:'club-goals-v5'}
  const cents=n=>Math.round(100*n)
  let maxMovement=0, min=Infinity, max=-Infinity, games=0
  for(const [col,start] of ['2026-01-01','2026-07-01'].entries()){
    const registry=globalClubs(start)
    for(const [id,row] of Object.entries(data)){
      assert.equal(calibratedRating(id,start,'half-year-v8'),undefined)
      if(row[col]!==null)assert.equal(calibratedRating(id,start,options.eloPolicy),row[col])
    }
    for(const c of Object.values(registry)){
      assert(Number.isFinite(data[c.id][col]))
      assert.deepEqual(calibratedClub(c,start,'half-year-v8'),c)
      assert.equal(calibratedClub({...c,elo:1372.5,eloDate:'2025-12-31'},start,options.eloPolicy).simulationElo,1372.5)
    }
    const selected=['AFC','CAF','CONCACAF','CONMEBOL','OFC'].map(region=>
      globalDatabase.clubs.find(c=>c.confederation_id===region).club_id)
    // Independent test identities. No synthetic records in the source catalogue.
    const clubs=Object.fromEntries(selected.map(id=>[id,registry[id]]))
    for(const [id,estimate] of [['feeder',1372.5],['reserve',1250],['parent',1600]])
      clubs[id]={id,association:'GER',elo:null,estimate,expansionPrior:'peer-v1'}
    const ids=Object.keys(clubs)
    const competition='TEST.1'
    const packs=[{clubs,competition,tier:1}]
    const base={start,packs,options,settings:{[competition]:'background'}}
    // A demoted team leaves the table, spends a window idle, then returns.
    const first={date:start,counts:true,neutral:true,home:'feeder',away:'parent',score:{hg:1,ag:0}}
    const mid=nextRatingBoundary(start), back=nextRatingBoundary(mid)
    const state={...base,seed:19,date:nextRatingBoundary(back),editions:[
      {clubs,competition,fixtures:[first,{...first,date:back}]}]}
    const history=settleRatings(state)
    assert(history[1].changes.feeder.after>1372.5)
    assert.equal(history[2].changes.feeder.played,0)
    assert.equal(history[2].changes.feeder.after,history[1].changes.feeder.after)
    assert.equal(history[3].changes.feeder.before,history[1].changes.feeder.after)
    assert.equal(ratingLookup(JSON.parse(JSON.stringify(history)))({...clubs.feeder,estimate:800},back),history[1].changes.feeder.after)
    assert.equal(history.at(-1).changes.reserve.after,1250)
    // Legacy V9 mean pull would move this idle, table-listed side despite zero games.
    const idle={...clubs.feeder,id:'idle',estimate:1000,expansionPrior:undefined}
    const tableClubs={...clubs,idle}
    const inactive=settleRatings({...base,seed:3,date:mid,packs:[{competition,tier:1,clubs:tableClubs}],
      editions:[{clubs:tableClubs,competition,season:start.slice(5)==='01-01'?'2026':'2026/27',table:[{club:'idle'},{club:'parent'}],fixtures:[]}]})
    assert.equal(inactive[1].changes.idle.before,inactive[1].changes.idle.after)

    // Exercise the actual Liga 2/Liga 3 pool exchange and JSON restore.
    const romania=JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/ROU.2.json'))
    const settings={'ROU.2':'background'}
    const initial=create([romania],19,settings,{...options,domesticPolicy:'selective-v9',eligibilityPolicy:'final-parent-v1'})
    const checkpoint=apply(initial,{type:'advance',through:'2028-06-30'})
    const restored=JSON.parse(JSON.stringify(checkpoint))
    clubEngine.validate(restored,start,settings)
    const end=apply(restored,{type:'advance',through:'2033-06-30'})
    const lookup=ratingLookup(end.ratingHistory)
    const drops=new Map()
    let returns=0
    for(const e of end.editions.filter(e=>e.feederDecision).sort((a,b)=>a.season.localeCompare(b.season))){
      const boundary=(parseInt(e.season)+1)+'-07-01'
      const {admitted,relegated}=e.feederDecision
      assert.equal(admitted.length,5)
      for(const id of admitted)if(drops.has(id)){
        const closing=drops.get(id)
        assert.equal(lookup({id},boundary),closing)
        const firstGame=end.ratingHistory.find(p=>p.date>boundary&&p.changes[id]?.played)
        if(firstGame){
          assert.equal(firstGame.changes[id].before,closing)
          returns++
        }
      }
      for(const id of relegated)drops.set(id,lookup({id},boundary))
    }
    assert(returns>0)
    console.log(start,'Liga 3 returns with exact closing ratings',returns)

    // Same exogenous schedule and scores across paired density and presentation runs.
    for(let seed=1;seed<=100;seed++){
      let date=start
      const schedule=[]
      const opening=Object.fromEntries(ids.map(id=>[id,calibratedClub(clubs[id],start,options.eloPolicy)]))
      for(let window=0;window<40;window++){
        const active=ids.filter((id,i)=>i!==window%ids.length)
        for(const home of active)for(const away of active){
          if(home===away)continue
          const key=[date,home,away].join('/')
          const f={date,home,away,counts:true,neutral:true,id:key,stage:'league',source:'scheduled'}
          const result=playMatch(f,opening,seed,key,options)
          if(seed===1)assert.deepEqual(result.score,playMatch(f,opening,seed,key,options,true).score)
          schedule.push({...f,score:result.score})
        }
        date=nextRatingBoundary(date)
      }
      for(const density of [1,4,0]){
        const fixtures=density?schedule.filter((_,i)=>i%density===0):[]
        const input={...base,seed,date,editions:[{competition,clubs,fixtures}]}
        const periods=settleRatings(input)
        assert.deepEqual(periods,settleRatings({...input,settings:{[competition]:'detailed'}}))
        assert.equal(periods.length,41)
        assert.equal(periods.reduce((s,p)=>s+p.matches,0),fixtures.length)
        games+=fixtures.length
        for(const [n,p] of periods.entries()){
          let net=0
          for(const id of ids){
            const {before,after,played}=p.changes[id]
            if(n)assert.equal(before,periods[n-1].changes[id].after)
            if(!played)assert.equal(after,before)
            net+=cents(after)-cents(before)
            assert(Math.abs(after-before)<=played*10+.001)
            maxMovement=Math.max(maxMovement,Math.abs(after-periods[0].changes[id].before))
            min=Math.min(min,after)
            max=Math.max(max,after)
          }
          assert.equal(net,0)
        }
      }
    }
  }
  assert(min>350&&max<2400&&maxMovement<300)
  console.log('PASS two starts, 100 paired seeds each, 20 seasons, full/quarter/idle, exact cents', {games,min,max,maxMovement})
}finally{await server.close()}
