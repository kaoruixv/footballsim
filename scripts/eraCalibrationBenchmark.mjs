import {createServer} from 'vite';
const server=await createServer({root:process.env.BENCH_ROOT,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
 const {createCustomYearState}=await server.ssrLoadModule('/src/engine/worldBuilder.ts');
 const {advanceSeason}=await server.ssrLoadModule('/src/engine/calendarAdvance.ts');
 const ids=['chile','ecuador','mexico','estonia','latvia','lithuania'];
 const trials=Number(process.argv[2]??30), aggregate=Object.fromEntries(ids.map(id=>[id,{2016:[],2018:[]}]));
 let ChileAboveEcuador=0;
 for(let i=1;i<=trials;i++){
    let seed=i; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    let state=createCustomYearState(2014);
    state.forward={start:2014,end:2018,seed:i};
    while(state.currentYear<2018){
        state=advanceSeason(state);
        if([2016,2018].includes(state.currentYear)) for(const id of ids) aggregate[id][state.currentYear].push(state.nations[id].elo);
    }
    if(state.nations.chile.elo>state.nations.ecuador.elo)ChileAboveEcuador++;
 }
 console.log(JSON.stringify({trials,ChileAboveEcuador,mean:Object.fromEntries(ids.map(id=>[id,Object.fromEntries([2016,2018].map(yr=>[yr,Math.round(aggregate[id][yr].reduce((a,b)=>a+b,0)/trials)]))]))},null,2));
} finally {await server.close()}
