// Pure data and server-render checks for the redesigned club UI; browser QA is separate.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {recentForm}=await server.ssrLoadModule('/src/club/recentForm.ts');
 const {replayMatch,ClubFixtureCard,ClubMatchCentre}=await server.ssrLoadModule('/src/club/ClubMatch.tsx');
 const {matchHighlights}=await server.ssrLoadModule('/src/engine/matchEvents.ts');
 const {create,change,validate}=await server.ssrLoadModule('/src/club/saves.ts');
 const {view}=await server.ssrLoadModule('/src/club/bridge.ts');
 const {Competition,Matches}=await server.ssrLoadModule('/src/club/Competition.tsx');
 const element=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
 const pack=JSON.parse(await readFile(new URL('../club-data/c0-18/2026-01-01/core/ENG.1.json',import.meta.url)));
 const timeline=create('UI QA','2026-01-01',[pack],{'ENG.1':'background'},42,'half-year-v1');
 validate(timeline);
 const edition=view(timeline.snapshot,pack);
 const form=recentForm(edition.fixtures);
 for(const c of Object.keys(edition.clubs)){
   const expected=pack.results.filter(r=>r.counts&&(r.home===c||r.away===c)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).slice(-5);
   assert.deepEqual(form.get(c)?.map(r=>r.result)??[],expected.map(r=>r.hg===r.ag?'D':(r.hg>r.ag)===(r.home===c)?'W':'L'));
 }
 const f=edition.fixtures.find(f=>f.score&&f.counts);
 const html=element(Competition,{timeline,db:{},modes:null,busy:false,back(){},fork(){},act(){},loadWorkshop(){}});
 for(const label of ['Club competitions','Club rankings','League settings','Form (5)','Recent results','club-crest','Competition Workshop'])assert(html.includes(label),label);
 const fixtureHtml=element(ClubFixtureCard,{fixture:f,clubs:edition.clubs,select(){}});
 assert(fixtureHtml.includes('club-crest')&&fixtureHtml.includes('Team score only'));
 const centre=element(ClubMatchCentre,{fixture:f,edition,close(){},blocked:false});
 for(const label of ['Club match centre','Overview','Lineups','Highlights','All events','Stats','No individual match report available'])assert(centre.includes(label),label);
 assert(!centre.includes('Watch replay'));
 const unknown={...f,id:'unknown',historicalUnknown:true,score:undefined,publishedDate:undefined};
 assert.equal(recentForm([unknown]).size,0);
 assert.equal(replayMatch(unknown),undefined);
 const unknownHtml=element(ClubFixtureCard,{fixture:unknown,clubs:edition.clubs,select(){}});
 assert(!unknownHtml.includes(edition.clubs[f.home].name)&&!unknownHtml.includes(f.date));
 const knownHtml=element(ClubFixtureCard,{fixture:{...unknown,publishedDate:true},clubs:edition.clubs,select(){}});
 assert(knownHtml.includes(edition.clubs[f.home].name)&&knownHtml.includes(f.date)&&knownHtml.includes('result unknown'));
 const hidden=element(Matches,{edition:{...edition,fixtures:[unknown]},detailed:false,playable:true,act(){}});
 assert(!hidden.includes('Play match')&&!hidden.includes('Edit result')&&hidden.includes('missing results remain unknown'));
 const edited=change(timeline,{type:'edit',competition:'ENG.1',match:f.id,score:{hg:12,ag:0}});validate(edited);
 const begun=change(edited,{type:'begin'});
 const playing=element(Competition,{timeline:begun,db:{},modes:null,busy:false,back(){},fork(){},act(){},loadWorkshop(){}});
 assert(playing.includes('+1 Season')&&playing.includes('Play next round'));
 assert.equal(playing.match(/Advance to date/g).length,1);
 const after=view(edited.snapshot,pack);assert.equal(after.fixtures.find(x=>x.id===f.id).score.hg,12);
 const fake={...f,source:'simulated',score:{hg:1,ag:0},players:{duration:90,lineups:{},goals:[{teamId:f.home,minute:24,scorerName:'Test'}],incidents:[{teamId:f.away,minute:40,kind:'substitution',player:'Off',replacement:'On'}]}};
 const match=replayMatch(fake);assert(match);assert.equal(match.stats,undefined);
 assert.deepEqual(matchHighlights(match,fake.players.incidents).map(e=>e.kind),['goal','substitution']);
 assert.equal(replayMatch({...fake,score:{hg:2,ag:0}}),undefined);
 console.log('Club UI: form for all 20 clubs, shell/crest rendering, real score edits, unknown-fixture suppression, match centre and replay adapter passed.');
}finally{await server.close()}
