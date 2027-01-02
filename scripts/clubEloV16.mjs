import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
 const {create,apply}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {calibratedRating,calibratedClub,snapshotRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
 const {settleRatings}=await server.ssrLoadModule('/src/engine/club/seasonalElo.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const read=p=>JSON.parse(readFileSync(p)),path='src/engine/club/eloSnapshotsV16.json',rows=read(path),audit=read('research/elo161/v16-audit.json'),base=read('src/engine/club/eloSnapshotsV10.json')
 const old='half-year-v15',next='half-year-v16',dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01'],counts=[0,0,0,0]
 const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
 assert.equal(saves.currentEloPolicy,'half-year-v16');assert(saves.playableClubSave({eloPolicy:old}));assert(saves.playableClubSave({eloPolicy:next}))
 assert.equal(hash(path),audit.overlay_sha256)
 assert.equal(hash('research/elo161/v15-owner.csv.gz'),audit.source_sha256)
 assert.equal(hash('research/elo161/v14-phase3.csv.gz'),audit.evidence_sha256)
 assert.equal(hash('src/engine/club/eloSnapshotsV15.json'),audit.baseline_sha256)
 assert.equal(Object.keys(base).length,16049);assert.equal(Object.keys(rows).length,audit.changed_ids)
 assert.equal(audit.unrated_cells,8120)
 const owner=read('src/engine/club/eloSnapshotsV15.json')
 assert.equal(Object.keys(audit.changed_by_association).length,26)
 let nulls=0
 for(const id of Object.keys(rows)) {assert(id in base);assert(!(id in owner))}
 for(const id of Object.keys(base)){
   const deltas=[]
   for(const [j,date] of dates.entries()){
     const get=p=>j===0||j===3?snapshotRating(id,date,p):calibratedRating(id,date,p)
     const prior=get(old),proposed=get(next),revision=rows[id]?.[j]
     assert.equal(proposed,revision??prior,id+' '+date)
     assert.equal(prior===undefined,proposed===undefined)
     if(prior===undefined)nulls++
     if(prior!==proposed){counts[j]++;deltas.push(proposed-prior)}
   }
   if(deltas.length)assert(deltas.every(v=>Math.abs(v-deltas[0])<0.00001),'unstable time shift '+id)
 }
 assert.equal(nulls,audit.unrated_cells)
 assert.deepEqual(counts,audit.changed_per_date)
 for(const cohort of audit.cohorts)if(cohort.tier===1)
  assert((cohort.after-cohort.before)*audit.offsets[cohort.association]>0)
 const probe=Object.keys(rows).find(i=>rows[i][2]!=null)
 const observed={id:probe,name:'Probe',association:'USA',elo:1550,eloDate:dates[2],expansionPrior:'peer-v1'}
 assert.equal(calibratedClub(observed,dates[2],next).simulationElo,rows[probe][2])
 const unchanged=Object.keys(base).find(id=>!(id in rows))
 const untouched={...observed,id:unchanged}
 assert.deepEqual(calibratedClub(untouched,dates[2],next),calibratedClub(untouched,dates[2],old))
 for(const [id,r] of Object.entries(rows))for(const j of [0,1,2])if(r[j]!=null){
   const prior={id,name:'Prior',association:'USA',elo:null,expansionPrior:'peer-v1'}
   assert.equal(calibratedClub(prior,j===0?dates[1]:dates[j],next,dates[j]).simulationElo,r[j])
 }
 globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1].replace(/catalogue\/(20\d\d-\d\d-\d\d)\.json$/,'$1/index.json')),{headers:{'Content-Type':'application/json'}})
 const db=new ClubDatabase(),code='SRB.1',settings={[code]:'background'},options={eloPolicy:next,domesticPolicy:'selective-v9'}
 const pack=(await db.load(dates[2],settings)).find(p=>p.competition===code)
 assert(pack)
 const legacy=create([pack],42,settings,{...options,eloPolicy:old})
 const fresh=create([pack],42,settings,options)
 const ids=Object.keys(pack.clubs).filter(id=>rows[id]?.[2]!=null&&fresh.ratingHistory[0].changes[id]?.before!==legacy.ratingHistory[0].changes[id]?.before)
 assert(ids.length>0)
 for(const id of ids)assert.equal(fresh.ratingHistory[0].changes[id].before,rows[id][2])
 assert.deepEqual(settleRatings(fresh),fresh.ratingHistory)
 assert.deepEqual(settleRatings(legacy),legacy.ratingHistory)
 const draft=saves.create('V16',dates[2],[pack],settings,42,next),oldDraft=saves.create('V15',dates[2],[pack],settings,42,old)
 for(const name of ['domesticPolicy','geographyPolicy','rivalryPolicy','survivalPolicy','reservePolicy','movementPolicy','scoringPolicy','schedulePolicy','openingFallbackPolicy'])assert.equal(draft[name],oldDraft[name],name)
 saves.validate(draft);saves.validate(oldDraft)
 const opening=create([pack],42,settings,{...options,historicalCutoff:dates[3],resultPolicy:'europe-v7'})
 const end=apply(opening,{type:'advance',through:dates[3]})
 assert.equal(end.ratingHistory.at(-1).date,dates[3])
 for(const [id,c] of Object.entries(end.ratingHistory.at(-1).changes)){
  const rating=snapshotRating(id,dates[3],next)
  if(rating!==undefined)assert.equal(c.after,rating)
 }
 assert.deepEqual(settleRatings(end),end.ratingHistory)
 const jan2=apply(create([pack],42,settings,{...options,historicalCutoff:'2027-01-02',resultPolicy:'europe-v8',schedulePolicy:'published-2027-v1'}),{type:'advance',through:'2027-01-01'})
 assert.equal(jan2.date,'2027-01-02')
 for(const [id,c] of Object.entries(jan2.ratingHistory.at(-1).changes)){
  const rating=snapshotRating(id,dates[3],next)
  if(rating!==undefined)assert.equal(c.after,rating)
 }
 assert.deepEqual(settleRatings(jan2),jan2.ratingHistory)
 const normal=apply(fresh,{type:'advance',through:dates[3]})
 assert.deepEqual(settleRatings(normal),normal.ratingHistory)
 console.log('PASS all 64,196 snapshot cells, audit hashes, V15/16 save pins and pyramid adjustment priority, real opening and historical settlement, deterministic replay')
}finally{globalThis.fetch=original;await server.close()}
