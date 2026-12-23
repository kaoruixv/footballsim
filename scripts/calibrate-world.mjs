import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,fork} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

const trials=Number(process.argv[2] ?? 96);
assert.ok(Number.isSafeInteger(trials) && trials>=16,'Use at least 16 trials per setting.');
const input=readFileSync(new URL('./fixtures/calibration-world.jsonl',import.meta.url));
const records=input.toString().trim().split('\n').map(JSON.parse);
const hash=data=>createHash('sha256').update(data).digest('hex');
const digest=path=>hash(readFileSync(new URL('../'+path,import.meta.url)));
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const outcome=(h,a)=>h>a ? 0 : h===a ? 1 : 2;
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function random(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function elo(gap,adv,bonus,k) {
  const odds=10**((gap+adv*bonus)/400);
  const draw=k*Math.sqrt(odds);
  return [odds,draw,1].map(v=>v/(odds+draw+1));
}
function fit(train) {
  let best={loss:Infinity};
  for(let bonus=0;bonus<=240;bonus+=10) for(let k=0.2;k<=1.81;k+=0.1) {
    const loss=mean(train.map(m=>-Math.log(elo(m.gap,m.adv,bonus,k)[m.y])));
    if(loss<best.loss) best={loss,bonus,k};
  }
  return best;
}
async function simulateSlice(shard) {
  const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'});
  const originalRandom=Math.random;
  try {
    const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
    const {simulateMatch,getEffectiveConfederation}=await load('engine/simulator');
    const {createCustomYearState}=await load('engine/worldBuilder');
    const {HISTORICAL_ERA_ANCHORS,EPOCH_YEARS}=await load('data/historicalStrengths');
    const {withWorld}=await load('engine/simulationContext');
    const {getActiveStadiumsForNation}=await load('data/stadiums');
    const stateCache=new Map(), rows=[];
    for (const [index,record] of records.entries()) {
      if(index%4!==shard) continue;
      const [date,h,a,host,city,kind,competition,stage,hg,ag,et]=record;
      assert.equal(competition==='FRIENDLY',kind==='Friendly');
      const preset=competition==='FRIENDLY'?'WORLD_CUP':competition;
      const finals=kind.startsWith('World Cup ');
      const regulation=finals?(et?'Draw inferred, goals unavailable':'Score available'):'Recorded score, regulation unverified';
      const year=Number(date.slice(0,4)),decade=year-year%10;
      const epoch=EPOCH_YEARS.findLastIndex(e=>e<year);
      assert.ok(epoch>=0 && h!==a);
      if(!stateCache.has(year)) stateCache.set(year,createCustomYearState(year));
      const {nations,settings}=stateCache.get(year);
      assert.ok(nations[host] && nations[a] && nations[h],record.join(' '));
      for (const id of [h,a]) {
        nations[id].elo=HISTORICAL_ERA_ANCHORS[id][epoch];
        assert.ok(Number.isFinite(nations[id].elo));
      }
      const conf=getEffectiveConfederation(nations[h],year);
      const row={year,decade,kind,competition,preset,stage,regulation,h,a,region:conf,other:getEffectiveConfederation(nations[a],year),
        adv:Number(host===h)-Number(host===a),gap:nations[h].elo-nations[a].elo,y:et ? 1 : outcome(hg,ag),goals:hg+ag};
      rows.push(row);
      if(year<1920) continue;
      const pool=getActiveStadiumsForNation(nations[host],year,nations,[]);
      const exact=pool.find(s=>norm(s.city)===norm(city));
      const catalog=exact ?? pool[0];
      // Historical associations can share a modern successor's venue; crowd
      // advantage belongs to the association hosting this particular match.
      const stadium=catalog.nationId===host ? catalog : {...catalog,id:'cal_'+catalog.id,nationId:host};
      const world={settings,customStadiums:[stadium]};
      row.city=Boolean(exact && !stadium.id.startsWith('nat_ground_'));
      const fixture={id:'cal_'+index,stage,matchYear:year,homeId:h,awayId:a,venueId:stadium.id,
        played:false,homeScore:null,awayScore:null};
      const ko=kind==='World Cup knockout';
      // ET flags reveal the regulation outcome, but not the regulation goal total.
      row.legacyGoals=!ko && !(year===1954 && kind==='World Cup group');
      row.compareGoals=row.legacyGoals && !et;
      for(const model of ['engine','stronger']) {
        Math.random=random(Math.imul(index+7,2654435761));
        const options={...settings,matchModel:'classic',hostAdvantage:model==='engine'?settings.hostAdvantage:96};
        const tally=[0,0,0];let goals=0,finalGoals=0;
        for(let n=0;n<trials;n++) {
          const {updatedMatch:m}=withWorld(world,()=>simulateMatch(fixture,nations,[host],year,options,ko,preset));
          assert.ok(m.played && Number.isInteger(m.homeScore) && Number.isInteger(m.awayScore));
          const [regHome,regAway]=m.regulation;
          assert.equal(outcome(regHome,regAway),m.wentToExtraTime?1:outcome(m.homeScore,m.awayScore));
          tally[outcome(regHome,regAway)]++;
          goals+=regHome+regAway;
          finalGoals+=m.homeScore+m.awayScore;
        }
        row[model]=tally.map(t=>(t+0.5)/(trials+1.5));
        row[model+'Goals']=goals/trials;
        if(model==='engine') row.legacyEngineGoals=finalGoals/trials;
        // Unbiased estimate of the underlying simulation's Brier score.
        row[model+'Brier']=tally.reduce((total,t,i)=>{
          const p=t/trials;
          return total+(p-Number(i===row.y))**2-p*(1-p)/(trials-1);
        },0);
      }
    }
    return rows;
  } finally {Math.random=originalRandom;await server.close();}
}
function runWorker(shard) {
  return new Promise((resolve,reject)=>{
    const child=fork(fileURLToPath(import.meta.url),[String(trials),String(shard)],{stdio:['ignore','inherit','inherit','ipc']});
    let result;
    child.once('message',rows=>{result=rows;});
    child.once('error',reject);
    child.once('exit',code=>code===0 && result ? resolve(result) : reject(new Error('Calibration worker failed: '+shard)));
  });
}
if(process.send) {
  process.send(await simulateSlice(Number(process.argv[3])));
} else {
  const all=(await Promise.all([0,1,2,3].map(runWorker))).flat().sort((a,b)=>a.year-b.year);
  const held=all.filter(m=>m.year>=1920);
  assert(held.every(m=>!m.compareGoals||m.regulation!=='Draw inferred, goals unavailable'));
  assert.equal(held.filter(m=>m.kind==='Friendly').length,2844);
  assert.equal(held.filter(m=>m.competition==='WORLD_CUP').length,2180);
  for(const decade of new Set(held.map(m=>m.decade))) {
    const train=all.filter(m=>m.year<decade);
    const {bonus,k}=fit(train);
    for(const m of held.filter(m=>m.decade===decade)) {
      m.elo=elo(m.gap,m.adv,bonus,k);
      m.eloBrier=m.elo.reduce((s,p,i)=>s+(p-Number(m.y===i))**2,0);
    }
  }
  const n=x=>x.toFixed(3);
  console.log('# Worldwide calibration results\n');
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  let version='unversioned source',dirty='';
  try {
    version=git('rev-parse','HEAD');
    dirty=git('status','--porcelain','--','src','scripts','package-lock.json');
  }catch{ /* The standalone source archive still reports input checksums. */ }
  console.log('Game revision `'+version+'`'+(dirty?' with local changes':'')+' · benchmark 2.\n');
  console.log('The forecast covers 90 minutes. World Cup extra-time flags establish a regulation draw. Other ledgers supply recorded scores that may include extra time. Goal comparisons exclude known extra-time scores, knockouts and 1954 World Cup groups.\n');
  console.log('Each decade uses earlier training dates only. Repeated runs on these same test decades are regression checks. Reserve new dates or competitions for independent tuning decisions.\n');
  console.log('Classic · records through '+records.at(-1)[0]+' · Node '+process.version+' · '+process.platform+' '+process.arch+' · LCG v1, seed (row index + 7) × 2654435761.\n');
  console.log('SHA-256 checksums for reproducibility\n');
  for(const file of ['scripts/fixtures/calibration-world.jsonl','src/data/elo_history.csv','src/data/player_database.csv',
    'src/data/historical/worldCupSquadPlayers.csv','src/data/historical/extraSquadPlayers.csv','src/data/historical/playerEvidence.json',
    'src/data/modernGrounds.json','src/data/stadiums.ts','src/engine/simulator.ts','src/engine/squads.ts',
    'scripts/prepare-world-calibration.py','package-lock.json','scripts/calibrate-world.mjs'])
    console.log('- '+file+' `'+digest(file)+'`');
  console.log('');
  console.log(held.length+' test fixtures, '+new Set(held.flatMap(m=>[m.h,m.a])).size+' teams, '+trials+
    ' runs per fixture and setting ('+(held.length*trials*2).toLocaleString('en-US')+' simulations). '+held.filter(m=>m.city).length+' fixtures have a host-city stadium match.\n');
  function table(entries,legacy=false) {
    console.log('| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |');
    console.log('|---|---:|---:|---:|---:|---:|---:|');
    for(const [label,group] of entries) {
      if(!group.length) continue;
      const g=group.filter(m=>legacy?m.legacyGoals:m.compareGoals);
      console.log('| '+[label,group.length,...['engine','stronger','elo'].map(model=>n(mean(group.map(m=>m[model+'Brier'])))),
        n(mean(group.map(m=>Number(m.y===1))))+' / '+n(mean(group.map(m=>m.engine[1]))),
        g.length ? n(mean(g.map(m=>m.goals)))+' / '+n(mean(g.map(m=>legacy?m.legacyEngineGoals:m.engineGoals))) : '—'].join(' | ')+' |');
    }
    console.log('');
  }
  const split=fn=>{
    const groups=new Map();
    for(const m of held) {
      const key=fn(m);
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(m);
    }
    return [...groups].sort(([a],[b])=>a.localeCompare(b));
  };
  table([['All',held],...split(m=>m.decade+'s')]);
  table(split(m=>m.region));
  console.log('## Match category\n');
  table(split(m=>m.kind));
  console.log('## Competition identity\n');
  table(split(m=>m.competition));
  console.log('## Regulation evidence\n');
  table(split(m=>m.regulation));
  console.log('## Model preset by match category and stage\n');
  table(split(m=>m.kind+' · '+m.preset+' / '+m.stage));
  console.log('## Legacy model presets\n');
  console.log('The WORLD_CUP preset includes friendlies, qualifiers and finals. Friendlies use the group match model. Only this table uses simulated final goal totals and includes the 1958 Northern Ireland–Czechoslovakia extra-time score, preserving the original comparison.\n');
  table(split(m=>m.preset),true);
  console.log('## Venue and strength\n');
  table([...split(m=>m.adv===0 ? 'Neutral' : 'Host is a participant'),...split(m=>m.region===m.other ? 'Same region' : 'Cross-region'),
    ...split(m=>Math.abs(m.gap)<100 ? 'Elo gap under 100' : Math.abs(m.gap)<300 ? 'Elo gap 100–299' : 'Elo gap 300+')]);
  const hosts=held.filter(m=>m.adv);
  console.log('Host win rates (actual / engine / stronger / Elo) · '+[mean(hosts.map(m=>Number(m.y===(m.adv===1?0:2)))),
    ...['engine','stronger','elo'].map(model=>mean(hosts.map(m=>m[model][m.adv===1?0:2])))].map(n).join(' / ')+'.\n');
  const blocks=split(m=>String(m.year)).map(([,group])=>group);
  for(const model of ['stronger','elo']) {
    const rng=random(64),ds=[];
    const sums=blocks.map(b=>[b.reduce((s,m)=>s+m[model+'Brier']-m.engineBrier,0),b.length]);
    for(let i=0;i<2000;i++) {
      let d=0,count=0;
      for(let j=0;j<sums.length;j++) {const [v,k]=sums[Math.floor(rng()*sums.length)];d+=v;count+=k;}
      ds.push(d/count);
    }
    ds.sort((a,b)=>a-b);
    console.log(model+' minus engine Brier, paired calendar-year bootstrap 95% interval of '+n(ds[50])+' to '+n(ds[1949])+'.\n');
  }
}
