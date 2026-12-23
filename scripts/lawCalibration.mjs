// Fixed edition holdouts. Run once with the 0.7.29 source tree and once per model.
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [variant='classic',reps='64',root=process.cwd()]=process.argv.slice(2)
const trials=+reps
assert(trials>=16 && Number.isInteger(trials))
const v=await createServer({root,server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=file=>v.ssrLoadModule('/src/'+file+'.ts')
const rnd=Math.random
try {
const s=await load('engine/simulator'), w=await load('engine/worldBuilder'), st=await load('data/stadiums')
const {HISTORICAL_ERA_ANCHORS:anchors,EPOCH_YEARS:epochs}=await load('data/historicalStrengths')
const world=readFileSync('scripts/fixtures/calibration-world.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l))
const con=readFileSync('scripts/fixtures/calibration-conmebol.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>{
 const [edition,date,h,a,city,hg,ag]=l.split(',')
 return [date,h,a,h,city,'CONMEBOL','WORLD_CUP','QUAL',+hg,+ag,0,+edition]
})
const states=new Map(), norm=x=>x.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const result=(h,a)=>h>a?0:h===a?1:2
for(const [i,[date,h,a,host,city,kind,type,stage,hg,ag,et,edition]] of [...world,...con].entries()){
 if(process.env.QUAL_ONLY&&!edition)continue
 const year=+date.slice(0,4)
 const wc=kind.startsWith('World Cup ')
 if(edition?edition<2018:year<1920||!(wc||year>=2015))continue
 const epoch=edition?epochs.indexOf(edition-4):epochs.findLastIndex(y=>y<year)
 const base=edition?edition-4:year
 if(!states.has(base))states.set(base,w.createCustomYearState(base))
 const {nations,settings}=states.get(base)
 for(const id of [h,a])nations[id].elo=anchors[id][epoch]
 const gap=nations[h].elo-nations[a].elo,region=s.getEffectiveConfederation(nations[h],year)
 const pool=edition?st.HISTORICAL_STADIUMS.filter(x=>x.nationId===h&&x.openedYear<=year&&year<(x.demolishedYear??Infinity)):st.getActiveStadiumsForNation(nations[host],year,nations,[])
 const exact=pool.find(x=>norm(x.city)===norm(city)), ground=exact??(edition?null:pool[0])
 const stadium=ground&&ground.nationId!==host?{...ground,id:'cal_'+ground.id,nationId:host}:ground
 st.setActiveCustomStadiums(stadium?[stadium]:[])
 const m={id:'cal_'+i,stage,matchYear:year,homeId:h,awayId:a,venueId:stadium?.id,played:false,homeScore:null,awayScore:null}
 const preset=type==='FRIENDLY'?'WORLD_CUP':type
 const ko=kind==='World Cup knockout', tally=[0,0,0]
 let goals=0,nil=0,one=0,tail=0,drift=0
 const opt={...settings,matchModel:variant}
 let seed=Math.imul(i+7,2654435761)
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let j=0;j<trials;j++){
  const {updatedMatch:r}=s.simulateMatch(m,nations,edition?[]:[host],year,opt,ko,preset)
  const [x,y]=r.regulation
  tally[result(x,y)]++
  goals+=x+y;nil+=+(x+y===0);one+=+(x===1&&y===1);tail+=+(x+y>=5)
  drift+=r.eloDeltaHome+r.eloDeltaAway
 }
 const y=et?1:result(hg,ag),p=tally.map(n=>(n+.5)/(trials+1.5))
 const brier=tally.reduce((sum,n,k)=>sum+(n/trials-+(y===k))**2-n/trials*(1-n/trials)/(trials-1),0)
 console.log(JSON.stringify({i,year,edition,kind,type,preset,region,gap,hostSide:h===host?0:a===host?2:1,city:!!exact&&!exact.id.startsWith('nat_ground_'),
  scores:!et&&!ko&&!(wc&&year===1954),hg,ag,y,p,brier,loss:-Math.log(p[y]),goals:goals/trials,nil:nil/trials,one:one/trials,tail:tail/trials,drift:drift/trials}))
}
}finally{Math.random=rnd;await v.close()}
