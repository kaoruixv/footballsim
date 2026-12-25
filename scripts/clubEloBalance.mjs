import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try {
  const {create,apply,current}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
  const start='2026-07-01',code='ENG.1',settings={[code]:'background'}
  const pack=validatePack(JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/core/'+code+'.json',import.meta.url))),start,code)
  const count=Number(process.argv[2]??48)
  const policy=process.argv[3]??'half-year-v3'
  const firstSeed=Number(process.argv[4]??1)
  const chaos=process.argv[5]===undefined?undefined:Number(process.argv[5])
  const summaries={}
  for(const mode of ['wholeCompetition','calendar']){
    const champions={},points=[]
    for(let seed=firstSeed;seed<firstSeed+count;seed++){
      const initial=create([pack],seed,settings,{eloPolicy:policy,...(chaos===undefined?{}:{chaos})})
      const season=current(initial,code).season
      let finished
      if(mode==='wholeCompetition') finished=apply(initial,{type:'simulateCompetition',competition:code,season})
      else {
        const mid=apply(initial,{type:'advance',through:'2026-12-31'})
        assert.equal(mid.ratingHistory.at(-1).date,'2027-01-01')
        finished=apply(mid,{type:'advance',through:'2027-06-30'})
        assert.equal(finished.ratingHistory.at(-1).date,'2027-07-01')
      }
      const edition=finished.editions.find(e=>e.competition===code&&e.season===season)
      assert(edition.complete)
      const name=edition.clubs[edition.champion].name
      champions[name]=(champions[name]??0)+1
      points.push(edition.table[0].points)
    }
    summaries[mode]={champions,unique:Object.keys(champions).length,topTwoShare:((champions['Arsenal FC']??0)+(champions['Manchester City FC']??0))/count,avgChampionPoints:points.reduce((a,b)=>a+b,0)/count}
  }
  console.log(JSON.stringify({seeds:count,firstSeed,policy,chaos,...summaries},null,2))
} finally {await server.close()}
