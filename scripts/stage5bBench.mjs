// node --expose-gc scripts/stage5bBench.mjs <clean 83a9371 checkout> [pairs per engine]
import {createServer} from 'vite'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const count=Number(process.argv[3]??100000)
const original=Math.random
const results={}
async function measure(root,revision){
  const server=await createServer({root:resolve(root),configFile:false,optimizeDeps:{noDiscovery:true},
    server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
  try{
    const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
    const {playMatch}=await load('club/match')
    const {simulateMatch}=await load('simulator')
    const {createCustomYearState}=await load('worldBuilder')
    const {startTimeline}=await load('simulationContext')
    const state=startTimeline(()=>createCustomYearState(2024),58123)
    const ids=['france','italy','germany','japan','mexico','argentina','england','portugal']
    const clubs={a:{id:'a',elo:1500},b:{id:'b',elo:1500}}
    const f={id:'bench',date:'2026-09-01',stage:'league',home:'a',away:'b',counts:true,source:'scheduled'}
    const shapes=['4-4-2','4-3-3','4-2-3-1','3-5-2','5-3-2']
    const plans=shapes.map((formation,i)=>({formation,tactics:{mentality:(i%3)-1,pressing:i%2,tempo:1-i%3,
      line:i%3-1,width:i%3-1,counter:1-i%3,possession:i%3-1},switchAt:66,late:{mentality:1-i%3}}))
    for(const engine of ['club','national'])for(const mode of revision?['default','managed']:['base']){
      const advanced=mode==='managed'
      let home=0,away=0,wins=0,draws=0,upsets=0,unequal=0,hash=0
      const totals=Array(7).fill(0),byShape=shapes.map(()=>[0,0,0])
      let seed=0
      Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
      global.gc?.()
      const start=performance.now()
      const sample=[]
      for(let i=0;i<count;i++){
        seed=Math.imul(i+1,2654435761)>>>0
        let h,a,gap,record
        const idx=Math.floor(i/64)%5
        const plan=plans[idx]
        if(engine==='club'){
          gap=(i%9-4)*65
          clubs.a.elo=1500+gap
          record=playMatch(f,clubs,seed,'fixture/'+i,{},true,undefined,undefined,
            advanced?{teams:{a:{plan,roster:[]}},forms:{},day:1}:undefined)
          h=record.score.hg;a=record.score.ag
        }else{
          const homeId=ids[i%8],awayId=ids[(i%8+1+Math.floor(i/8)%7)%8]
          gap=state.nations[homeId].elo-state.nations[awayId].elo
          const settings=advanced?{...state.settings,management:{enabled:true,teams:{[homeId]:plan}}}:state.settings
          record=simulateMatch({id:'test',stage:'GROUP',homeId,awayId,played:false},state.nations,[homeId],2024,settings,false,'EUROS').updatedMatch
          h=record.homeScore;a=record.awayScore
        }
        if(i<1000)sample.push(record)
        hash=(Math.imul(hash,31)+h*100+a)>>>0
        home+=h;away+=a;wins+=Number(h>a);draws+=Number(h===a)
        if(Math.abs(gap)>=100){unequal++;upsets+=Number((h-a)*gap<0)}
        totals[Math.min(6,h+a)]++
        const row=byShape[idx]
        row[0]+=h;row[1]+=a;row[2]++
      }
      const ms=performance.now()-start
      global.gc?.()
      const heap=process.memoryUsage().heapUsed
      const copy=JSON.parse(JSON.stringify(sample))
      global.gc?.()
      const retained=(process.memoryUsage().heapUsed-heap)/copy.length
      assert.equal(copy[0].id,sample[0].id)
      const result={count,hash,goals:(home+away)/count,home:home/count,away:away/count,
        win:wins/count,draw:draws/count,upsets:upsets/unequal,totals,
        us:Math.round(ms*1000/count),retained:Math.round(retained),bytes:Math.round(Buffer.byteLength(JSON.stringify(sample))/sample.length),
        byShape:byShape.map(([h,a,n])=>Number(((h-a)/n).toFixed(3)))}
      console.log(engine,mode,JSON.stringify(result))
      results[engine+mode]=result
    }
  }finally{Math.random=original;await server.close()}
}
await measure(process.argv[2],false)
await measure('.',true)
for(const engine of ['club','national']){
  const base=results[engine+'base'],advanced=results[engine+'managed']
  assert.equal(base.hash,results[engine+'default'].hash)
  if(count>=100000){
    assert(Math.abs(advanced.goals-base.goals)<.15)
    assert(Math.abs(advanced.upsets-base.upsets)<.03)
    assert(Math.abs(advanced.draw-base.draw)<.02)
    assert(advanced.home>advanced.away)
  }
}
