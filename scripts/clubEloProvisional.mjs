import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {calibratedRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
  const {currentEloPolicy,playableClubSave,validate,create:createSave}=await server.ssrLoadModule('/src/club/saves.ts')
  const kalamata='73ff7f9a1f288e8aea1d'
  const start='2026-01-01'
  const fs=async (name,date=start)=>JSON.parse(await readFile(new URL('../club-data/c0-18/'+date+'/'+name+'.json',import.meta.url)))
  const settings=Object.fromEntries(['GRE.1','GRE.2.a','GRE.2.b','UEFA.cl','UEFA.el','UEFA.co'].map(c=>[c,'background']))
  const packs=await Promise.all(Object.keys(settings).map(c=>fs('core/'+c)))
  const reserve=(await fs('reserve')).clubs
  assert.equal(calibratedRating(kalamata,start,'half-year-v4'),1920)
  assert.equal(calibratedRating(kalamata,'2026-07-01','half-year-v4'),1957)
  assert.equal(calibratedRating(kalamata,start,'half-year-v7'),1354)
  assert.equal(calibratedRating(kalamata,'2026-07-01','half-year-v7'),1484)
  for(const date of [start,'2026-07-01']){
    const r=(await fs('reserve',date)).clubs
    const clubs=new Map(r.map(c=>[c.id,c]))
    for(const c of Object.values((await fs('core/GRE.1',date)).clubs))clubs.set(c.id,c)
    for(const c of clubs.values())if(c.eloMarker==='p'){
      const v4=calibratedRating(c.id,date,'half-year-v4')
      const v5=calibratedRating(c.id,date,'half-year-v7')
      assert(Number.isFinite(v5),c.name)
      if(c.name==='FC Zbrojovka Brno')assert.equal(v4,v5)
    }
  }
  for(const policy of ['half-year-v7','half-year-v8',currentEloPolicy])for(const seed of [402,1701,2026]){
    const initial=create(packs,seed,settings,{eloPolicy:policy,reserve})
    assert(Object.values(initial.ratingHistory[0].changes).every(c=>Math.abs(c.before-c.after)<=20))
    const advanced=apply(initial,{type:'advance',through:'2026-07-02'})
    const checkpoint=advanced.ratingHistory.at(-1)
    assert.equal(checkpoint.date,'2026-07-01')
    const elo=checkpoint.changes[kalamata].after
    const rank=1+Object.values(checkpoint.changes).filter(c=>c.after>elo).length
    assert(elo<1550&&rank>100,'Kalamata rating runaway')
    clubEngine.validate(JSON.parse(JSON.stringify(advanced)),start,settings)
    console.log('January start, Greek leagues + UEFA, July 2:',seed,'Kalamata',elo,'rank',rank)
  }
  for(const policy of [undefined,'half-year-v1','half-year-v2','half-year-v3','half-year-v4','half-year-v5','half-year-v6','half-year-v7','half-year-v8',currentEloPolicy]){
    const save=createSave('Backup QA',start,packs,settings,1,policy)
    validate(save)
    assert.equal(playableClubSave(save),policy===currentEloPolicy||policy==='half-year-v6'||policy==='half-year-v7'||policy==='half-year-v8')
  }
  console.log('Old snapshots valid for backup; v6, v7, v8 and v9 playable')
}finally{await server.close()}
