// Run in the I3 + I2 integration checkout with the frozen domestic manifest.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

const read = path => JSON.parse(readFileSync(path,'utf8'))
const integration=process.argv.includes('--integration')
const uefa=process.argv.includes('--uefa')
const manifest = read(uefa?'research/elo150/uefa-fields.json':'research/elo150/domestic.json')
const v8 = read('src/engine/club/eloRatingsV8.json')
const expansion = read('src/engine/club/eloGlobalV9.json')
const server = await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {expansionEntries,expansionPack,isFeederOnly} = await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts')
  const {openingRatingSettlement} = await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  for (const [col,start] of ['2026-01-01','2026-07-01'].entries()) {
    const codes = expansionEntries(start).map(e=>e.competition).filter(code=>!uefa||/^(CRO|CZE|MDA|NIR)\./.test(code)).sort()
    const frozen=Object.keys(manifest[start]).sort()
    if(integration)assert.deepEqual(codes.filter(c=>frozen.includes(c)),frozen)
    else assert.deepEqual(codes,frozen)
    if(uefa&&col===0)continue
    const packs = codes.map(code=>expansionPack(start,code))
    const inputs = {packs,seed:142,settings:Object.fromEntries(codes.map(c=>[c,isFeederOnly(c)?'database-only':'background'])),start}
    const opening = eloPolicy=>openingRatingSettlement({...inputs,options:{eloPolicy}}).changes
    const current = opening('half-year-v9'), legacy = opening('half-year-v8')
    const seen = new Map(), missing = []
    for (const [j,code] of codes.entries()) {
      const ids = Object.keys(packs[j].clubs).sort()
      if(manifest[start][code])assert.deepEqual(ids,manifest[start][code].ids)
      for (const id of ids) {
        if(seen.has(id)){
          // NZL championship candidate and cup pools intentionally reference the
          // same regional clubs; never count those identities twice.
          assert(integration&&code.startsWith('NZL.')&&seen.get(id).startsWith('NZL.')&&packs[j].clubs[id].association==='NZL',id)
          continue
        }
        seen.set(id,code)
        if (v8[id]) {
          assert.equal(current[id].before,v8[id][col])
          assert.deepEqual(current[id],legacy[id])
        } else {
          const value = expansion[id]?.[col]
          if(integration&&!Number.isFinite(value)){
            assert(!manifest[start][code],id+' missing from verified field')
            assert(Number.isFinite(current[id]?.before),id+' finite fallback')
            missing.push({code,id});continue
          }
          assert(Number.isFinite(value),id)
          assert.deepEqual(current[id],{before:value,after:value,played:0})
        }
      }
    }
    console.log('PASS',start,codes.length,'fields',seen.size-missing.length,'pinned openings;',missing.length,'unrated (fallback, not activated estimates)')
    if(missing.length)console.log('Unrated fields',Object.fromEntries([...new Set(missing.map(x=>x.code))].map(code=>[code,missing.filter(x=>x.code===code).length])))
  }
} finally {
  await server.close()
}
