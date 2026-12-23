// Exclude every World Cup finals match and all years since 2015 before fitting.
// Fit crowd with travel, altitude and climate held fixed. No team offsets.
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const v=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
try {
 const {createCustomYearState}=await v.ssrLoadModule('/src/engine/worldBuilder.ts')
 const {matchVenue}=await v.ssrLoadModule('/src/engine/matchVenue.ts')
 const {HISTORICAL_ERA_ANCHORS:anchors,EPOCH_YEARS:epochs}=await v.ssrLoadModule('/src/data/historicalStrengths.ts')
 const states=new Map(),rows=[]
 for(const l of readFileSync('scripts/fixtures/calibration-world.jsonl','utf8').trim().split('\n')){
  const [date,h,a,host,city,kind,type,stage,x,y]=JSON.parse(l),year=+date.slice(0,4)
  if(year<1920||year>=2015||kind.startsWith('World Cup '))continue
  if(!states.has(year))states.set(year,createCustomYearState(year))
  const {nations}=states.get(year),i=epochs.findLastIndex(e=>e<year)
  const venue=matchVenue({id:date,homeId:h,awayId:a,stage},nations,[host],year,48)
  rows.push({year,gap:anchors[h][i]-anchors[a][i]-venue.home.totalPenalty+venue.away.totalPenalty,
    host:Number(host===h)-Number(host===a),score:x+y,y:x===y?1:x>y?0:2})
 }
 let best=Infinity,bonus
 for(let b=0;b<=150;b+=5)for(let k=.3;k<=1.2;k+=.05){
  let loss=0
  for(const r of rows){
   const odds=10**((r.gap+b*r.host)/400),draw=k*Math.sqrt(odds)
   loss-=Math.log([odds,draw,1][r.y]/(odds+draw+1))
  }
  if(loss<best){best=loss;bonus=b}
 }
 console.log(rows.length,'training fixtures, fitted host Elo',bonus)
 for(const [start,end] of [[1920,1960],[1960,1970],[1970,1980],[1980,1990],[1990,2015]]){
  const g=rows.filter(r=>r.year>=start&&r.year<end)
  const mean=f=>g.reduce((s,r)=>s+f(r),0)/g.length
  console.log(start,g.length,'goals',mean(r=>r.score),'multiplier excluding penalties',(mean(r=>r.score)-.218)/2.52,'draws',mean(r=>+(r.y===1)))
 }
}finally{await v.close()}
