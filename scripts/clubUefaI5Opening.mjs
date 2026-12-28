import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const read=p=>JSON.parse(readFileSync(p))
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {openingRatingSettlement}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  const start='2026-07-01'
  const codes=['CZE.3.a','CZE.3.b','CZE.3.msfl','CRO.3','NIR.3','CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f','MDA.3','SVK.3.zapad','SVK.3.stred','SVK.3.vychod']
  const packs=codes.map(code=>expansionPack(start,code))
  const v8=read('src/engine/club/eloRatingsV8.json'),v9=read('src/engine/club/eloGlobalV9.json'),prior=read('src/engine/club/uefaOpeningPriors.json')
  const settings=Object.fromEntries(codes.map(c=>[c,c.includes('.4.')||c==='MDA.3'?'database-only':'background']))
  const opening=openingRatingSettlement({start,packs,settings,seed:42,options:{eloPolicy:'half-year-v9'}}).changes
  const seen=new Set()
  let projected=0,locked=0
  for(const p of packs)for(const [id,c] of Object.entries(p.clubs)){
    assert(!seen.has(id),id);seen.add(id)
    const value=v8[id]?.[1]??v9[id]?.[1]??prior[p.competition]?.[id]
    assert(Number.isFinite(value),id)
    assert.equal(opening[id].before,value,id)
    if(v8[id]?.[1]!==undefined&&v8[id][1]!==null)locked++
    else{
      assert.equal(opening[id].after,value,id)
      if(prior[p.competition]?.[id]!==undefined){assert.equal(c.expansionPrior,'peer-v1');projected++}
    }
  }
  assert.equal(seen.size,234)
  assert.equal(projected,63)
  console.log('PASS all 234 restored UEFA club openings with V9: '+locked+' locked, '+projected+' independently dated peer-only estimates')
}finally{await server.close()}
