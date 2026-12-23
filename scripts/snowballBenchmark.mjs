import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const {createCustomYearState}=await server.ssrLoadModule('/src/engine/worldBuilder.ts');
  const {advanceSeason}=await server.ssrLoadModule('/src/engine/calendarAdvance.ts');
  const {getCalibratedEloForYear}=await server.ssrLoadModule('/src/data/historicalStrengths.ts');
  const start=Number(process.env.START_YEAR??1960), end=Number(process.env.END_YEAR??1988);
  const seedList=process.argv.slice(2).map(Number);
  for (const startSeed of seedList.length?seedList:[3,17,101]) {
    let seed=startSeed; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    let s=createCustomYearState(start);
    if(process.env.MATCH_MODEL)s.settings.matchModel=process.env.MATCH_MODEL;
    s.forward={start,end,seed:startSeed};
    let peak=s.nations.tunisia.elo, extremeYears=0;
    while(s.currentYear<end){
      s=advanceSeason(s);peak=Math.max(peak,s.nations.tunisia.elo);
      extremeYears+=Object.values(s.nations).filter(n=>n.active && n.elo-getCalibratedEloForYear(n,s.currentYear)>250).length;
    }
    const active=Object.values(s.nations).filter(n=>n.active);
    const afcon=s.tournaments.filter(t=>t.type==='AFCON');
    console.log(JSON.stringify({seed:startSeed,start,end,tunisia:s.nations.tunisia.elo,tunisiaPeak:peak,tunisiaAfcon:afcon.filter(t=>t.championId==='tunisia').length,extremeYears,over2000:active.filter(n=>n.elo>2000).length,top:active.sort((a,b)=>b.elo-a.elo).slice(0,5).map(n=>[n.id,n.elo]),tournaments:s.tournaments.length}));
  }
}finally{await server.close()}
