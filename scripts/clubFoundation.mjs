// Run after npm run clubs:prepare.
import {checkStore} from './clubStorageCheck.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';

const vite=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
const original=globalThis.fetch;
const requests=[];
globalThis.fetch=async (url,{signal})=>{
  signal.throwIfAborted();
  const path=new URL(url,'https://local.invalid/').pathname;
  requests.push(path);
  return new Response(readFileSync('public'+path),{headers:{'content-type':'application/json'}});
};
try {
  const load=name=>vite.ssrLoadModule('/src/club/'+name);
  const {ClubDatabase,databaseVersion,validatePack}=await load('database.ts');
  const {starts,seasonId,matchId}=await load('contract.ts');
  const saves=await load('saves.ts');
  const {create,branch,validate,change}=saves;
  const {preview,engine,view}=await load('bridge.ts');
  const {Competition,rating}=await load('Competition.tsx');
  const {Selection}=await load('Selection.tsx');
  assert(engine);
  const db=new ClubDatabase();
  assert.equal(requests.length,0);
  assert.deepEqual(starts,['2026-01-01','2026-07-01']);
  await assert.rejects(db.index('2026-02-01'));
  await assert.rejects(db.load(starts[0],{'../other':'background'}));
  assert.equal(requests.length,0);
  const [jan,jul]=starts;
  const context=await vite.ssrLoadModule('/src/engine/simulationContext.ts');
  const {createCustomYearState}=await vite.ssrLoadModule('/src/engine/worldBuilder.ts');
  const national=context.startTimeline(()=>createCustomYearState(2026),405);
  const originalNational=JSON.stringify(national);
  const settingsFor=codes=>Object.fromEntries(codes.map(k=>[k,'background']));
  const render=t=>renderToStaticMarkup(createElement(Competition,{timeline:t,db,busy:false}));
  assert.match(renderToStaticMarkup(createElement(Selection,{db,saves:[],busy:false})),/1 July 2026/);
  const pool={};
  for(const start of starts) {
    const index=await db.index(start);
    assert.equal(Object.keys(index.associations).length,55);
    assert.equal(index.competitions.length,start===jan?245:188);
    const packs=await db.load(start,settingsFor(index.competitions.map(p=>p.competition)));
    pool[start]=Object.fromEntries(packs.map(p=>[p.competition,p]));
    let matches=0;
    const ids=new Set();
    for(const p of packs) {
      const edition=preview(p,{});
      if(!p.results.length) assert.equal(edition.table,undefined);
      for(const f of edition.fixtures){
        assert(!ids.has(f.id),f.id);
        ids.add(f.id);
        if(f.score) {
          matches++;
          assert(f.date<start);
        }
      }
      if(edition.table) assert.equal(edition.table.reduce((n,r)=>n+r.played,0),2*p.results.filter(r=>r.counts).length);
    }
    assert.equal(matches,start===jan?11319:3546);
    console.log(start,packs.length,'packs,',matches,'cutoff-safe results');
  }
  assert(!requests.some(r=>r.includes('/detail/')));
  const p=pool[jan]['ENG.1'];
  const settings=settingsFor(['ENG.1','ENG.2','ENG.FA']);
  const before=requests.length;
  await assert.rejects(db.evidence(p,p.details[0],settings));
  assert.equal(requests.length,before);
  const evidence=await db.evidence(p,p.details[0],{...settings,'ENG.1':'detailed'});
  assert(evidence.evidence.every(x=>x.lastSeen<jan));
  assert.match(rating(Object.values(p.clubs)[0],p),/ClubElo/);
  const alb=pool[jan]['ALB.1'];
  const ratings=Object.values(pool[jan]).flatMap(pack=>Object.values(pack.clubs).map(c=>rating(c,pack)));
  assert(ratings.some(r=>r.includes('estimate')) && ratings.some(r=>r.includes('low confidence')));
  assert.equal(rating({id:'missing',elo:null},alb),'Missing rating');
  assert(!requests.some(path=>path.includes('/squad/')));
  const {validateSquad}=await load('database.ts');
  for(const start of starts) {
    const ids=new Set(), clubs=new Map();
    for(const pack of Object.values(pool[start])) {
      for(const club of Object.values(pack.clubs)) if(club.profile.squad) clubs.set(club.id,club);
    }
    assert.equal(clubs.size,start===jan?473:474);
    const providers=new Set();
    for(const id of new Set(Object.values(pool[start]).flatMap(pack=>pack.details))) {
      const raw=JSON.parse(readFileSync('public/clubs/'+databaseVersion+'/'+start+'/detail/'+id+'.json','utf8'));
      assert.equal(raw.club,id);
      assert.equal(raw.asOf,start);
      for(const row of raw.evidence) {
        assert(row.lastSeen<start);
        if(row.source!=='Transfermarkt') continue;
        if(row.sourceRecord){ assert(row.sourcePlayerId && row.evidenceKind); continue; }
        assert(row.providerId && row.matchId && !providers.has(row.providerId));
        providers.add(row.providerId);
      }
    }
    assert.equal(providers.size,start===jan?16044:9709);
    let senior=0;
    for(const [id,club] of clubs) {
      const raw=JSON.parse(readFileSync('public/clubs/'+databaseVersion+'/'+start+'/squad/'+id+'.json','utf8'));
      const squad=validateSquad(raw,start,id);
      assert.equal(!!squad.seniorRegistrations,club.profile.squad==='senior');
      senior+=squad.seniorRegistrations?.players.length??0;
      for(const player of squad.gameDatabase.players) {
        assert(!ids.has(player.id),'Duplicate historical player assignment');
        ids.add(player.id);
      }
    }
    assert.equal(ids.size,start===jan?13146:13174);
    assert.equal(senior,start===jan?455:443);
  }
  const team=Object.values(p.clubs).find(c=>pool[jul]['ENG.1'].clubs[c.id]);
  await assert.rejects(db.squad(jan,team,'ENG.1',settings));
  const detail={'ENG.1':'detailed'};
  const [winter,again,summer]=await Promise.all([jan,jan,jul].map(start=>
    db.squad(start,pool[start]['ENG.1'].clubs[team.id],'ENG.1',detail)));
  assert.equal(winter,again);
  assert.equal(requests.filter(path=>path.includes('/squad/')).length,2);
  assert.equal(winter.seniorRegistrations.date,'2025-09-12');
  assert.equal(summer.seniorRegistrations.date,'2026-02-05');
  assert(!('undatedFM26' in winter));
  assert.throws(()=>validateSquad(summer,jan,team.id));
  assert.throws(()=>validateSquad({...summer,start:jan},jan,team.id));
  assert.throws(()=>validateSquad(winter,jan,'other'));
  const duplicate=structuredClone(winter);
  duplicate.gameDatabase.players.push(duplicate.gameDatabase.players[0]);
  assert.throws(()=>validateSquad(duplicate,jan,team.id));
  assert.throws(()=>validatePack(p,jul,p.competition));
  for (const date of [jan,jul,'2025-02-29']) {
    const bad=structuredClone(p);
    bad.results[0].date=date;
    assert.throws(()=>validatePack(bad,jan,p.competition));
  }
  const inflated=structuredClone(p);
  inflated.standings[Object.keys(p.clubs)[0]].gf++;
  assert.throws(()=>validatePack(inflated,jan,p.competition));
  const bad=structuredClone(pool[jan]['UEFA.cl']);
  bad.scheduled[0].hg=0;
  assert.throws(()=>validatePack(bad,jan,bad.competition));
  const run=(start,settings)=>create('Test',start,Object.keys(settings).sort().map(k=>pool[start][k]),settings,405);
  const a=run(jan,settings);
  const b=run(jul,settingsFor(['SWE.1','SWE.2']));
  assert.equal(a.database,databaseVersion);
  const legacy=structuredClone(run(jan,settingsFor(['ENG.EFL'])));
  legacy.database='c0-2';
  for(const c of Object.values(legacy.snapshot.packs[0].clubs)) delete c.profile;
  const resumed=await saves.startSimulation(legacy,db);
  validate(JSON.parse(JSON.stringify(resumed)));
  assert.equal(resumed.database,'c0-2');
  assert.deepEqual(resumed.snapshot.packs[0],legacy.snapshot.packs[0]);
  assert(Object.values(resumed.snapshot.packs[1].clubs).every(c=>!c.profile));
  assert.throws(()=>validate({...legacy,database:'unknown'}));
  assert.notEqual(a.id,b.id);
  assert.match(render(a),/Premier League/);
  assert.match(render(b),/Allsvenskan/);
  const first=p.results[0];
  const id=matchId(seasonId('ENG.1',p.season),first.id);
  const edit={type:'edit',competition:'ENG.1',match:id,score:{hg:0,ag:1}};
  const edited=change(a,edit);
  const copy=branch(edited,'Fork');
  const switched=change(copy,{type:'level',level:'detailed',competition:'ENG.1'});
  assert.equal(edited.settings['ENG.1'],'background');
  assert.equal(switched.settings['ENG.2'],'background');
  assert.deepEqual(copy.parent,{id:a.id,revision:a.revision});
  assert.deepEqual(a.snapshot.edits,{});
  assert.deepEqual(b.snapshot.edits,{});
  assert.deepEqual(switched.snapshot,edited.snapshot);
  validate(JSON.parse(JSON.stringify(switched)));
  const points=s=>view(s.snapshot,p).table.find(r=>r.club===first.home).points;
  assert.equal(points(edited),points(a)-3);
  assert.throws(()=>change(a,{...edit,score:{hg:-1,ag:1}}));
  assert.throws(()=>validate({...a,start:jul}));
  const lt=pool[jul]['LTU.1'];
  const annulled=lt.results.find(r=>!r.counts);
  assert.throws(()=>change(run(jul,{'LTU.1':'background'}),{...edit,competition:'LTU.1',match:matchId(seasonId('LTU.1',lt.season),annulled.id)}));
  console.log('Selection, ratings, missing tables, historical edits, branches and SSR passed');
  await checkStore(saves,edited,b);
  {
    const withEngine=t=>change(t,{type:'begin'});
    const advance=(t,competition)=>change(t,{type:'rollover',competition});
    const resume=t=>{const parsed=JSON.parse(JSON.stringify(t));validate(parsed);return parsed};
    const original=withEngine(edited);
    const game=view(original.snapshot,p).fixtures.find(f=>!f.score);
    const play={type:'simulate',competition:'ENG.1',match:game.id};
    const one=change(original,play);
    const two=change(withEngine(switched),play);
    const result=t=>view(t.snapshot,p).fixtures.find(f=>f.id===game.id);
    assert.deepEqual(result(one).score,result(two).score);
    assert(result(two).detail && !result(one).detail);
    assert.equal(points(original),points(edited));
    const off=change(two,{type:'level',competition:'ENG.1',level:'background'});
    assert.deepEqual(resume(off).snapshot,JSON.parse(JSON.stringify(two.snapshot)));
    const moved=advance(resume(one),'ENG.1');
    const history=engine.history(moved.snapshot.simulation.state);
    for(const kind of ['promotion','relegation','qualification']) assert(history.some(e=>e.movements.some(m=>m.kind===kind)),kind);
    assert.equal(moved.date,jul);
    assert.equal(moved.start,jan);
    assert.equal(view(moved.snapshot,p).season,'2026-27');
    assert.match(render(resume(moved)),/2026-27/);
    await checkStore(saves,moved,withEngine(b));
    const previous=history.find(e=>e.competition==='ENG.1');
    const changed=change(branch(moved,'Revise archive'),{type:'edit',competition:'ENG.1',
      season:previous.season,match:first.id,score:{hg:5,ag:2}});
    const oldScore=t=>engine.history(t.snapshot.simulation.state).find(e=>e.competition==='ENG.1')
      .fixtures.find(f=>f.id===first.id).score;
    assert.deepEqual(oldScore(resume(changed)),{hg:5,ag:2});
    assert.deepEqual(oldScore(moved),edit.score);
    const replay=advance(resume(one),'ENG.1');
    assert.deepEqual(replay.snapshot,moved.snapshot);
    const summer=advance(withEngine(b),'SWE.1');
    assert.equal(resume(summer).date,'2027-01-01');
    const european=settingsFor(['UEFA.cl','UEFA.el','UEFA.co']);
    const reserve=await db.reserve(jul,european);
    const linked=change(run(jul,european),{type:'begin',reserve});
    const end=change(linked,{type:'advance',through:'2027-06-10'});
    for(const code in european) assert(engine.current(resume(end).snapshot.simulation.state,code).champion);
    console.log(engine.version,'determinism, replay, English & Swedish rollover, UEFA progression and save validation passed');
  }
  assert.equal(JSON.stringify(national),originalNational);
  assert.throws(()=>validate(national));
  const {validateTimeline}=await vite.ssrLoadModule('/src/save/validate.ts');
  assert.throws(()=>validateTimeline(a));
  validateTimeline(national);
  db.close();
  await assert.rejects(db.index(jan));
} finally {
  globalThis.fetch=original;
  await vite.close();
}
