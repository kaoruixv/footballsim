import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {createCustomYearState}=await server.ssrLoadModule('/src/engine/worldBuilder.ts');
 const {getActiveStadiumsForNation}=await server.ssrLoadModule('/src/data/stadiums.ts');
 const {getSquadForNation}=await server.ssrLoadModule('/src/engine/squads.ts');
 for(const year of [1974,2014,2026]){
  const {nations}=createCustomYearState(year);
  const rows=Object.values(nations).filter(n=>n.active).map(n=>({id:n.id,elo:n.elo,stadiums:getActiveStadiumsForNation(n,year,nations).filter(s=>!s.id.startsWith('nat_ground_')&&!s.id.startsWith('city_')).length,players:getSquadForNation(n,year).filter(p=>p.isReal).length}));
  console.log(year,'active',rows.length,'named venue coverage',rows.filter(n=>n.stadiums>0).length,'5+',rows.filter(n=>n.stadiums>=5).length,'10+ real players',rows.filter(n=>n.players>=10).length);
  if(year===2026) console.log(rows.sort((a,b)=>b.elo-a.elo).slice(0,80).filter(n=>n.stadiums<5));
 }
}finally{await server.close()}
