import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';

const trials = Number(process.argv[2] ?? 512);
assert.ok(Number.isSafeInteger(trials) && trials >= 16, 'Supply at least 16 trials per fixture.');
// Per-fixture seeds make the comparison repeatable regardless of processing order.
function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
const mean = values => values.reduce((a,b) => a+b,0)/values.length;
const sum = values => values.reduce((a,b) => a+b,0);
const outcome = (h,a) => h>a ? 0 : h===a ? 1 : 2;
const loss = (p,y) => -Math.log(p[y]);
const brier = (p,y) => sum(p.map((v,i) => (v-Number(i===y))**2));
const normalize = city => city.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const rows = readFileSync(new URL('./fixtures/calibration-conmebol.csv',import.meta.url),'utf8')
  .trim().split(/\r?\n/).slice(1).map((line,index) => {
    const [edition,date,home,away,city,h,a] = line.split(',');
    assert.ok(date && home!==away && city && [h,a].every(x => /^\d+$/.test(x)));
    return {edition:+edition,date,year:+date.slice(0,4),home,away,city,h:+h,a:+a,y:outcome(+h,+a),index};
  });
assert.equal(new Set(rows.map(m => [m.edition,m.home,m.away].join('/'))).size,rows.length);
const counts = [72,90,90,90,72,90,89,90];
counts.forEach((n,i) => assert.equal(rows.filter(m => m.edition===1998+i*4).length,n));
const train = rows.filter(m => m.edition<=2014);
const held = rows.filter(m => m.edition>2014);
assert.ok(train.at(-1).date < held[0].date);

// Davidson three-outcome Elo. For decisive outcomes the odds retain the Elo base-10 scale.
function forecast(gap,bonus,drawWeight) {
  const odds = 10**((gap+bonus)/400);
  const draw = drawWeight*Math.sqrt(odds);
  return [odds,draw,1].map(x => x/(odds+draw+1));
}
function fitBaseline() {
  let best = {error:Infinity};
  for (let bonus=0;bonus<=240;bonus+=5) {
    for (let k=1;k<=36;k++) {
      const drawWeight = k/20;
      const error = mean(train.map(m => loss(forecast(m.gap,bonus,drawWeight),m.y)));
      if (error<best.error) best={bonus,drawWeight,error};
    }
  }
  return best;
}
// Diagnostic for proposed database edits: estimate a persistent team offset from
// training only. An 80-Elo Gaussian prior shrinks sparse or noisy estimates.
function fitTeamOffsets(fit) {
  const offsets = new Map(train.flatMap(m => [[m.home,0],[m.away,0]]));
  for (let step=0;step<1000;step++) {
    const gradient = new Map([...offsets].map(([id,value]) => [id,-value/(80**2)]));
    for (const m of train) {
      const gap = m.gap+offsets.get(m.home)-offsets.get(m.away);
      const [home,draw] = forecast(gap,fit.bonus,fit.drawWeight);
      const delta = Math.log(10)/400*(1-m.y/2-home-draw/2);
      gradient.set(m.home,gradient.get(m.home)+delta);
      gradient.set(m.away,gradient.get(m.away)-delta);
    }
    if (Math.max(...[...gradient.values()].map(Math.abs)) < 1e-8) return offsets;
    for (const [id,value] of gradient) offsets.set(id,offsets.get(id)+250*value);
  }
  throw new Error('Team offset fit did not converge.');
}
const server = await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
const realRandom = Math.random;
try {
  const {simulateMatch} = await server.ssrLoadModule('/src/engine/simulator.ts');
  const {createCustomYearState} = await server.ssrLoadModule('/src/engine/worldBuilder.ts');
  const {HISTORICAL_ERA_ANCHORS,EPOCH_YEARS} = await server.ssrLoadModule('/src/data/historicalStrengths.ts');
  const {HISTORICAL_STADIUMS} = await server.ssrLoadModule('/src/data/stadiums.ts');
  const states = new Map();
  for (const m of rows) {
    const anchor = m.edition-4;
    assert.ok(anchor<m.year);
    if (!states.has(anchor)) states.set(anchor,createCustomYearState(anchor));
    const {nations} = states.get(anchor);
    for (const id of [m.home,m.away]) {
      const elo = HISTORICAL_ERA_ANCHORS[id][EPOCH_YEARS.indexOf(anchor)];
      assert.ok(Number.isFinite(elo));
      nations[id].elo = elo;
    }
    m.gap = nations[m.home].elo-nations[m.away].elo;
  }
  const fit = fitBaseline();
  console.log('Training fixtures:',train.length,' Held-out fixtures:',held.length,' Trials/fixture/variant:',trials);
  console.log('Fitted home Elo bonus:',fit.bonus,' Draw weight:',fit.drawWeight);
  const offsets = fitTeamOffsets(fit);
  console.log('Exploratory training-only offsets, Elo points:',Object.fromEntries([...offsets].map(([id,x]) => [id,Math.round(x)])));
  const models = ['elo','eloOffsets','engine','strongerHome'];
  for (const m of held) {
    const {nations,settings} = states.get(m.edition-4);
    const stadium = HISTORICAL_STADIUMS.find(s => s.nationId===m.home && normalize(s.city)===normalize(m.city) &&
      s.openedYear<=m.year && (s.demolishedYear===undefined || m.year<s.demolishedYear));
    const fixture = {id:[m.date,m.home,m.away].join('_'),stage:'QUAL',matchYear:m.year,
      homeId:m.home,awayId:m.away,venueId:stadium?.id,played:false,homeScore:null,awayScore:null};
    m.cityMatched = Boolean(stadium);
    m.elo = forecast(m.gap,fit.bonus,fit.drawWeight);
    m.eloOffsets = forecast(m.gap+offsets.get(m.home)-offsets.get(m.away),fit.bonus,fit.drawWeight);
    for (const model of ['engine','strongerHome']) {
      const options = model==='engine' ? settings : {...settings,hostAdvantage:96};
      const tally = [0,0,0];
      let goals = 0;
      Math.random = generator(Math.imul(m.index+1,2654435761));
      for (let run=0;run<trials;run++) {
        const {updatedMatch:result} = simulateMatch(fixture,nations,[],m.year,options,false,'WORLD_CUP');
        assert.ok(result.played && Number.isInteger(result.homeScore) && Number.isInteger(result.awayScore));
        tally[outcome(result.homeScore,result.awayScore)]++;
        goals += result.homeScore+result.awayScore;
      }
      // Half-count smoothing keeps finite Monte Carlo samples from assigning zero probability.
      m[model] = tally.map(n => (n+0.5)/(trials+1.5));
      m[model+'Goals'] = goals/trials;
    }
    assert.equal(nations[m.home].elo-nations[m.away].elo,m.gap);
  }
  const round = x => +x.toFixed(4);
  console.log('City matched:',held.filter(m => m.cityMatched).length,'of',held.length);
  for (const edition of [2018,2022,2026,'All']) {
    const group = held.filter(m => edition==='All' || m.edition===edition);
    for (const model of ['observed',...models]) {
      const obs = model==='observed';
      const probs = group.map(m => obs ? [0,1,2].map(i => Number(m.y===i)) : m[model]);
      console.log(edition,model,JSON.stringify({
        home:round(mean(probs.map(p => p[0]))),draw:round(mean(probs.map(p => p[1]))),
        goals:model.startsWith('elo') ? null : round(mean(group.map(m => obs ? m.h+m.a : m[model+'Goals']))),
        brier:obs ? null : round(mean(group.map(m => brier(m[model],m.y)))),
        logLoss:obs ? null : round(mean(group.map(m => loss(m[model],m.y))))
      }));
    }
  }
  // Resample contiguous international windows within each edition to compare predictions on the same fixtures.
  const windows = [2018,2022,2026].map(year => {
    const groups=[];
    for (const m of held.filter(m => m.edition===year)) {
      if (!groups.length || Date.parse(m.date)-Date.parse(groups.at(-1)[0].date)>15*86400000) groups.push([]);
      groups.at(-1).push(m);
    }
    return groups;
  });
  for (const [model,base] of [['elo','engine'],['strongerHome','engine'],['eloOffsets','elo']]) {
    const random=generator(42);
    const deltas=[];
    for (let i=0;i<2000;i++) {
      const sample=windows.flatMap(groups => groups.flatMap(() => groups[Math.floor(random()*groups.length)]));
      deltas.push(mean(sample.map(m => brier(m[model],m.y)-brier(m[base],m.y))));
    }
    deltas.sort((a,b) => a-b);
    console.log(model,'minus',base,'paired Brier, window bootstrap 95% interval',round(deltas[50]),round(deltas[1949]));
  }
  for (const model of models) {
    console.log(model,'home-win calibration: band, fixtures, forecast, observed');
    for (const [lo,hi] of [[0,0.4],[0.4,0.6],[0.6,1]]) {
      const band=held.filter(m => m[model][0]>=lo && m[model][0]<hi);
      if (band.length) console.log(lo+'–'+hi,band.length,round(mean(band.map(m => m[model][0]))),
        round(mean(band.map(m => Number(m.y===0)))));
    }
  }
  console.log('Team residuals: observed minus engine expected result (win=1, draw=0.5), by edition; engine home, engine away, pooled Elo benchmark');
  for (const id of [...new Set(held.map(m => m.home))].sort()) {
    const games=held.filter(m => m.home===id || m.away===id);
    const residual=(m,model) => (m.home===id ? 1 : -1)*((1-m.y/2)-(m[model][0]+m[model][1]/2));
    console.log(id,...[2018,2022,2026].map(year => round(mean(games.filter(m => m.edition===year).map(m => residual(m,'engine'))))),
      ...['home','away'].map(side => round(mean(games.filter(m => m[side]===id).map(m => residual(m,'engine'))))),
      round(mean(games.map(m => residual(m,'elo')))));
  }
} finally {
  Math.random=realRandom;
  await server.close();
}
