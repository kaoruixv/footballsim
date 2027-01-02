import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {create,apply}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {calibratedRating,calibratedClub,snapshotRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
 const {settleRatings}=await server.ssrLoadModule('/src/engine/club/seasonalElo.ts')
 const {currentEloPolicy,playableClubSave}=await server.ssrLoadModule('/src/club/saves.ts')
 const read=p=>JSON.parse(readFileSync(p)),path='src/engine/club/eloSnapshotsV11.json',rows=read(path),audit=read('research/elo161/v11-audit.json'),input=read('research/elo161/v11-input.json'),base=read('src/engine/club/eloSnapshotsV10.json')
 const old='half-year-v10',next='half-year-v11'
 assert.equal(currentEloPolicy,'half-year-v15');assert(playableClubSave({eloPolicy:old}));assert(playableClubSave({eloPolicy:next}))
 assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),audit.overlay_sha256)
 assert.equal(Object.keys(rows).length,410);assert.equal(Object.keys(base).length,16049)
 assert.equal(Object.keys(input.manual).length,41)
 assert.equal(Object.values(input.manual).filter(x=>x.hold_resolved).length,7)
 for(const [id,x] of Object.entries(input.manual))assert.deepEqual(rows[id],x.ratings)
 assert.deepEqual(rows.a42268b417d201efc7b7,[1280,1320,1380,1380])
 const dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01'],counts=[0,0,0,0]
 for(const id of Object.keys(rows))assert(id in base)
 for(const id of Object.keys(base)){
   for(const [j,date] of dates.entries()){
     const get=p=>j===0||j===3?snapshotRating(id,date,p):calibratedRating(id,date,p)
     const previous=get(old),current=get(next)
     assert.equal(current,rows[id]?.[j]??previous,id+' '+date)
     assert.equal(previous===undefined,current===undefined)
     if(current!==previous)counts[j]++
   }
 }
 assert.deepEqual(counts,audit.changed_per_date)
 // Scope: recompute distribution medians independently and verify tier ordering.
 const median=xs=>{xs.sort((a,b)=>a-b);const i=Math.floor(xs.length/2);return xs.length%2?xs[i]:(xs[i-1]+xs[i])/2}
 const medians={}
 for(const r of audit.cohorts){
   const j=dates.indexOf(r.anchor)-1
   const ids=Object.keys(input.cohorts).filter(id=>input.cohorts[id].groups[j]===r.group&&calibratedRating(id,r.anchor,old)!==undefined)
   assert.equal(ids.length,r.rated)
   const revised=ids.map(id=>calibratedRating(id,r.anchor,next))
   assert.equal(median(revised),r.median_after)
   medians[r.group+'/'+r.anchor]=r.median_after
 }
 for(const date of dates.slice(1,3))for(const [upper,lower] of [['CRO.2','CRO.3'],['BIH.3','BIH.4'],['NED.4','NED.5'],['NED.5','NED.6']])
   assert(medians[upper+'/'+date]>medians[lower+'/'+date])
 for(const [id,v] of Object.entries(rows))for(const [j,date] of [[1,dates[1]],[2,dates[2]]]){
   if(v[j]!==calibratedRating(id,date,old))continue
   const c={id,name:'Dated observation probe',association:'ENG',elo:1550,eloDate:date,expansionPrior:'peer-v1'}
   assert.deepEqual(calibratedClub(c,date,next),calibratedClub(c,date,old))
 }
 const code='ENG.1',settings={[code]:'background'},load=start=>validatePack(read(`club-data/c0-18/${start}/core/${code}.json`),start,code)
 const jan=load(dates[1]),jul=load(dates[2]),id='86a9ae95ecb537448aa5'
 const options={eloPolicy:next,domesticPolicy:'selective-v9'}
 for(const [i,p] of [[1,jan],[2,jul]]){
   const s=create([p],42,settings,options)
   assert.equal(s.ratingHistory[0].changes[id].before,rows[id][i])
   assert.equal(s.options.chaos,25)
 }
 const early=create([jan],42,settings,{...options,historicalCutoff:dates[0],resultPolicy:'europe-v7'})
 assert.equal(early.date,dates[0]);assert.equal(early.ratingHistory[0].changes[id].after,rows[id][0])
 const earlyEnd=apply(early,{type:'advance',through:dates[1]});assert.deepEqual(settleRatings(earlyEnd),earlyEnd.ratingHistory)
 const opening=create([jul],42,settings,{...options,historicalCutoff:dates[3],resultPolicy:'europe-v7'})
 const end=apply(opening,{type:'advance',through:dates[3]})
 assert.equal(end.ratingHistory.at(-1).date,dates[3])
 for(const [i,c] of Object.entries(end.ratingHistory.at(-1).changes)){
   const rating=snapshotRating(i,dates[3],next)
   if(rating!==undefined)assert.equal(c.after,rating)
 }
 assert.equal(end.ratingHistory.at(-1).changes[id].after,rows[id][3])
 assert.deepEqual(settleRatings(end),end.ratingHistory)
 const normal=apply(create([jul],42,settings,options),{type:'advance',through:dates[3]})
 assert.notEqual(normal.ratingHistory.at(-1).changes[id].after,rows[id][3])
 assert.deepEqual(settleRatings(normal),normal.ratingHistory)
 console.log('PASS 16,049 registry IDs, 410 four-date overlays, 41 manual/7 source holds, no new nulls or IDs, revised openings, historical settlement and ordinary deterministic simulation')
}finally{await server.close()}
