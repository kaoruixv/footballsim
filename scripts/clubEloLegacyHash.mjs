import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {create,apply}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  for(const start of ['2026-01-01','2026-07-01']){
    const pack=validatePack(JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/ITA.1.json')),start,'ITA.1')
    const state=create([pack],402,{'ITA.1':'background'},{eloPolicy:'half-year-v8',scoringPolicy:'club-goals-v5',domesticPolicy:'selective-v9'})
    const end=apply(state,{type:'advance',through:'2027-06-30'})
    const hash=createHash('sha256').update(JSON.stringify(end)).digest('hex')
    // Frozen on published 513ad2a2 using the same seed, dates and options.
    assert.equal(hash,start==='2026-01-01'?
      'c84c247922eef5a002bb132d3ba94ef0e3303e1b244a1e0dc7441d493bdd9afd':
      'c1dc52ca2ec32c84cf1a8c2127987177941540595282d7b45d259ea22d97a03d')
    console.log(start,'V8 full state matches 513ad2a2')
  }
}finally{await server.close()}
