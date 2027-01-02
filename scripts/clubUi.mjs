// Pure data and server-render checks for the redesigned club UI; browser QA is separate.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {parallelDivisions,divisionTitle}=await server.ssrLoadModule('/src/club/Selection.tsx');
 const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts');
 for(const start of ['2026-01-01','2026-07-01']){
   const index=JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/index.json',import.meta.url)));
   const entries=[...index.competitions,...generatedEntries(start,true)];
   const state=entries.filter(e=>e.competition.startsWith('GER.StateCups.'));
   assert(state.length>1);
   const german=parallelDivisions(entries.filter(e=>e.competition.startsWith('GER.')));
   const grouped=german.find(g=>g[0].competition.startsWith('GER.StateCups.'));
   assert.deepEqual(grouped,state);
   assert.equal(divisionTitle(grouped),'Landespokale');
   assert(german.some(g=>g.length===1&&g[0].competition==='GER.Cup'));
   const czech=parallelDivisions(entries.filter(e=>e.competition.startsWith('CZE.')));
   assert.equal(divisionTitle(czech.find(g=>g[0].competition.startsWith('CZE.3.'))),'3. liga (ČFL / MSFL)');
   if(start==='2026-07-01'){
     const fourth=czech.find(g=>g[0].competition.startsWith('CZE.4.'));
     assert.equal(fourth.length,6);
     assert.equal(divisionTitle(fourth),'4. liga (Divize)');
     assert.equal(state.length,21);
   }
   assert(!entries.some(e=>e.competition==='CZE.Supercup'));
 }
 const {recentForm}=await server.ssrLoadModule('/src/club/recentForm.ts');
 const {replayMatch,ClubFixtureCard,ClubMatchCentre}=await server.ssrLoadModule('/src/club/ClubMatch.tsx');
 const {matchHighlights}=await server.ssrLoadModule('/src/engine/matchEvents.ts');
 const {create,change,validate}=await server.ssrLoadModule('/src/club/saves.ts');
 const {view}=await server.ssrLoadModule('/src/club/bridge.ts');
 const {Competition,Matches}=await server.ssrLoadModule('/src/club/Competition.tsx');
 const {decodePins,movePin,defaultPins,nationalPinKey}=await server.ssrLoadModule('/src/club/CompetitionPins.tsx')
 assert.deepEqual(decodePins(null,['ENG.1']),['ENG.1'])
 assert.deepEqual(decodePins('[]',['ENG.1']),[])
 assert.deepEqual(decodePins('["ENG.2","ENG.1","ENG.2"]',[]),['ENG.2','ENG.1'])
 assert.deepEqual(decodePins('invalid',['ENG.1']),['ENG.1'])
 assert.deepEqual(decodePins('[null]',['ENG.1']),['ENG.1'])
 const pins=['a','b','c','d','e','f','g','h']
 assert.deepEqual(movePin(pins,'g',-1),['a','b','c','d','e','g','f','h'])
 assert.deepEqual(movePin(pins,'a',-1),pins)
 assert.deepEqual(movePin(pins,'h',1),pins)

 const element=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
 const pack=JSON.parse(await readFile(new URL('../club-data/c0-18/2026-01-01/core/ENG.1.json',import.meta.url)));
 const fakePack=(competition,tier=1)=>({...pack,competition,tier})
 const defaults=defaultPins(['ALB.1','ENG.2','FRA.1','ITA.1','ESP.1','GER.1','ENG.1','UEFA.cl'].map(c=>fakePack(c,c==='ENG.2'?2:1)),{},undefined)
 assert.deepEqual(defaults,['ENG.1','UEFA.cl','ESP.1','GER.1','ITA.1','FRA.1'])
 assert.deepEqual(defaultPins([fakePack('ALB.1'),fakePack('ENG.1')],{'ENG.1':'database-only'}),['ALB.1'])
 assert.equal(nationalPinKey('WORLD_CUP','world-2026'),nationalPinKey('WORLD_CUP','world-2030'))
 assert.notEqual(nationalPinKey('CUSTOM','a'),nationalPinKey('CUSTOM','b'))
 const timeline=create('UI QA','2026-01-01',[pack],{'ENG.1':'background'},42,'half-year-v1');
 validate(timeline);
 const edition=view(timeline.snapshot,pack);
 const {ClubBracket}=await server.ssrLoadModule('/src/club/ClubBracket.tsx')
 const [home,away]=Object.keys(edition.clubs)
 const leg={id:'first',home,away,stage:'SF',leg:1,counts:true,score:{hg:2,ag:1}}
 const second={id:'return',home:away,away:home,stage:'SF',leg:2,firstLeg:leg.id,counts:true,
   score:{hg:2,ag:1,kicks:[5,4],regulation:[1,0]},winner:away}
 const bracket=fixtures=>element(ClubBracket,{edition,fixtures,open(){}})
 const {sortedRows}=await server.ssrLoadModule('/src/components/ColumnSort.tsx')
 const inputs=[{name:'Club 10',n:2},{name:'Club 2',n:10},{name:'Unknown',n:undefined},{name:'Equal',n:10}]
 const keys=[r=>r.name,r=>r.n]
 assert.deepEqual(sortedRows(inputs,keys,{column:1,direction:'descending'}).map(r=>r.index),[1,3,0,2])
 assert.deepEqual(sortedRows(inputs,keys,{column:1,direction:'ascending'}).map(r=>r.index),[0,1,3,2])
 assert.deepEqual(sortedRows(inputs,keys,{column:0,direction:'ascending'}).map(r=>r.index),[1,0,3,2])
 assert.deepEqual(sortedRows(inputs,keys).map(r=>r.index),[0,1,2,3])
 const stages=bracket([{...leg,stage:'Q1',id:'q1'},{...leg,stage:'Q2C',id:'q2'}, {...leg,stage:'R64',id:'cup'}])
 for(const stage of ['Q1','Q2C','R64'])assert(stages.includes('data-stage="'+stage+'"'))
 assert(stages.includes('Knockout stage')&&!stages.includes('bracket-rounds'))
 const tie=bracket([second,leg])
 assert.equal((tie.match(/<button/g)??[]).length,2)
 for(const text of ['Aggregate','3–3','AET','90 min 1–0','Penalties 5–4','Tie winner'])assert(tie.includes(text),text)
 assert(!bracket([leg,{...second,score:undefined,winner:undefined}]).includes('Aggregate'))
 assert.equal(bracket([{...leg,historicalUnknown:true}]),'')
 const draw=JSON.parse(await readFile(new URL('../club-data/c0-18/2026-07-01/core/ENG.EFL.json',import.meta.url)))
 const pending=element(ClubBracket,{edition:{...edition,competition:draw.competition,season:draw.season},pack:draw,fixtures:[],open(){}})
 assert.match(pending,/Winner of EFL.PRE/)
 assert.equal((pending.match(/<button disabled/g)??[]).length,draw.ties.length)
 const form=recentForm(edition.fixtures);
 for(const c of Object.keys(edition.clubs)){
   const expected=pack.results.filter(r=>r.counts&&(r.home===c||r.away===c)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).slice(-5);
   assert.deepEqual(form.get(c)?.map(r=>r.result)??[],expected.map(r=>r.hg===r.ag?'D':(r.hg>r.ag)===(r.home===c)?'W':'L'));
 }
 // Shootouts decide a drawn match's displayed form, not an unequal leg's score.
 const {matchSummary,Schedule,scheduleScorers,scheduleCompetitionTitle}=await server.ssrLoadModule('/src/club/profiles/Schedule.tsx');
 const firstLeg={...leg,date:'2026-06-01',score:{hg:1,ag:0},source:'simulated'};
 const secondLeg={...second,date:'2026-06-08',score:{hg:1,ag:0,kicks:[3,4]},winner:home,source:'simulated'};
 const drawOnPens={...leg,id:'penalty',leg:undefined,date:'2026-06-15',score:{hg:1,ag:1,kicks:[5,4]},winner:home,source:'historical'};
 const drawWithoutPens={...drawOnPens,id:'draw',date:'2026-06-22',score:{hg:1,ag:1},winner:undefined};
 const scorerFixture={...firstLeg,stage:'round-2',tie:'round-2.1',players:{goals:[
   {teamId:home,scorerName:'Test Player',scorerId:'p1',minute:20},
   {teamId:home,scorerName:'Test Player',scorerId:'p1',minute:81},
   {teamId:home,scorerName:'Opponent Player',isOwnGoal:true,minute:88},
   {teamId:away,scorerName:'Other Side',minute:33},
   {teamId:home,scorerName:'',teamOnly:true,minute:42}
 ]}};
 assert.equal(scheduleScorers(home,scorerFixture,'2026-07-01'),'Test Player 20′, 81′; Opponent Player (OG) 88′');
 assert.equal(scheduleScorers(away,scorerFixture),'Other Side 33′');
 assert.equal(scheduleScorers(home,scorerFixture,scorerFixture.date),'');
 assert.equal(scheduleScorers(home,{...scorerFixture,historicalUnknown:true}),'');
 assert.equal(scheduleScorers(home,{...scorerFixture,counts:false}),'');
 assert.equal(scheduleScorers(home,{...scorerFixture,players:undefined,compact:{scorers:[{teamId:home,name:'Archived Player'},{teamId:home,name:'Archived Player'}]}}),'Archived Player ×2');
 assert.equal(scheduleCompetitionTitle('League Cup',scorerFixture),'League Cup · Round 2');
 assert.equal(scheduleCompetitionTitle('Premier League',{...scorerFixture,stage:'league'}),'Premier League');
 const matchFixtures=[scorerFixture,secondLeg,drawOnPens,drawWithoutPens];
 const matchEdition={...edition,fixtures:matchFixtures};
 for(const [club,expected] of [[home,['W','L','W','D']],[away,['L','W','L','D']]]){
   assert.deepEqual(recentForm(matchFixtures).get(club).map(r=>r.result),expected);
   assert.deepEqual(matchFixtures.map(fixture=>matchSummary(club,{edition:matchEdition,fixture}).result),expected);
   assert.deepEqual(recentForm(matchFixtures,'2026-06-15').get(club).map(r=>r.result),expected.slice(0,2));
   assert.equal(matchSummary(club,{edition:matchEdition,fixture:drawOnPens},undefined,'2026-06-15').result,undefined);
 }
 const summary=matchSummary(home,{edition:matchEdition,fixture:secondLeg});
 assert.equal(summary.score,'0–1');assert.equal(summary.extras,'Pens 4–3 · Agg 1–1');
 const scheduleHtml=element(Schedule,{id:home,record:{packs:[pack],current:[matchEdition],editions:[matchEdition],state:{date:'2026-07-01'},title:()=>pack.title},open(){}});
 assert.match(scheduleHtml,/club-schedule-competition/);
 assert.match(scheduleHtml,/competition-logo/);
 assert.match(scheduleHtml,/Test Player 20′, 81′/);
 assert.match(scheduleHtml,/Goalscorers:/);
 assert.match(scheduleHtml,/Round 2/);
 assert(!scheduleHtml.includes('Other Side'));
 assert.match(scheduleHtml,/0–1<\/b><span class="L">L<\/span>/);
 assert.match(scheduleHtml,/1–1<\/b><span class="W">W<\/span>/);
 assert.match(scheduleHtml,/1–1<\/b><span class="D">D<\/span>/);
 const f=edition.fixtures.find(f=>f.score&&f.counts);
 const html=element(Competition,{timeline,db:{},modes:null,busy:false,back(){},fork(){},act(){},loadWorkshop(){}});
 for(const label of ['Club competitions','Coefficients','Settings','Form (5)','Recent results','club-crest','Competition Workshop','Pinned competitions','Manage pins','Unpin current competition','command-bar','side-rail'])assert(html.includes(label),label);
 // Restore only navigation coordinates; the report must come from the
 // saved edition, with no draft score or duplicate simulation stored.
 const {readEditResume,writeEditResume,clearEditResume}=await server.ssrLoadModule('/src/club/editResume.ts');
 const storage=new Map(),storageDescriptor=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
   getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)
 }});
 const checkpoint={id:timeline.id,competition:edition.competition,season:edition.season,selected:f.id,
   single:f.id,filter:'played',team:f.home,limit:80,scroll:300,pinsOpen:true};
 try{
   writeEditResume(false,checkpoint);
   assert.deepEqual(readEditResume(false),checkpoint);
   assert.equal(readEditResume(true),undefined);
   const restored=element(Competition,{timeline,db:{},modes:null,busy:false,back(){},fork(){},act(){},loadWorkshop(){},editResume:checkpoint});
   assert.match(restored,/aria-pressed="true">Matches<\/button>/);
   for(const label of ['Show all matches','Club match centre','Edit result'])assert(restored.includes(label),label);
   assert.match(restored,/class="fm-disclosure club-pin-manager" open=""/);
   clearEditResume(false);assert.equal(readEditResume(false),undefined);
   writeEditResume(false,{...checkpoint,filter:'invalid'});assert.equal(readEditResume(false),undefined);
 }finally{
   if(storageDescriptor)Object.defineProperty(globalThis,'sessionStorage',storageDescriptor);
   else delete globalThis.sessionStorage;
 }
 const {ClubSettings}=await server.ssrLoadModule('/src/club/ClubSettings.tsx');
 const settingsHtml=element(ClubSettings,{timeline,fork(){},change(){}});
 for(const label of ['Appearance','Simulation settings','Search simulation settings','Filter simulation settings','Timeline','Branch timeline','Premier League simulation level','Premier League · ENG.1','Developer mode: Club Elo inspector'])assert(settingsHtml.includes(label),label);
 assert(!html.includes('Developer mode: Club Elo inspector'));
 assert.equal((html.match(/<tr[^>]*data-zone=/g)??[]).length,20,'Overview renders every club');
 assert.equal((html.match(/data-zone="NONE"/g)??[]).length,17,'European positions are neutral');
 assert.equal((html.match(/data-zone="RELEGATED"/g)??[]).length,3);
 assert.match(html,/>#<.*>INF<.*>Club</);
 const {ROW_EDGE_STYLE,ROW_STYLE}=await server.ssrLoadModule('/src/components/GroupStandingsCard.tsx');
 for(const [zone,edge] of Object.entries(ROW_EDGE_STYLE)){
   if(zone==='NONE')continue;
   assert(edge.includes('border-l-2')&&!edge.includes('bg-'));
   assert(ROW_STYLE[zone].includes(edge)&&ROW_STYLE[zone].includes('bg-'),'National group appearance remains unchanged');
 }
 assert(!/class="club-mark [^"]*provisional/.test(html),'Unconfirmed marks are not rendered');
 assert(html.includes('INF shows only confirmed outcomes'));

 const secondTier=JSON.parse(await readFile(new URL('../club-data/c0-18/2026-01-01/core/ENG.2.json',import.meta.url)));
 const secondTimeline=create('Championship QA','2026-01-01',[secondTier],{'ENG.2':'background'},42,'half-year-v7');
 const secondHtml=element(Competition,{timeline:secondTimeline,db:{},modes:null,busy:false,back(){},fork(){},act(){},loadWorkshop(){}});
 assert.equal((secondHtml.match(/<tr[^>]*data-zone=/g)??[]).length,24,'Overview renders all 24 Championship clubs');
 const {DeveloperElo}=await server.ssrLoadModule('/src/club/DeveloperElo.tsx');
 assert(element(DeveloperElo,{packs:[pack]}).includes('Developer mode: Club Elo inspector'));
 const {ClubRankings,AssociationCoefficients}=await server.ssrLoadModule('/src/club/Coefficients.tsx');
 const coefficients=element(ClubRankings,{packs:[pack],open(){}});
 for(const label of ['UEFA coefficients','Club coefficients','Search club coefficients','UEFA coefficient','Association rankings &amp; access'])assert(coefficients.includes(label),label);
 assert(!/Club rankings|Club Elo|>Elo</.test(coefficients));
 const {coefficientView,accessView}=await server.ssrLoadModule('/src/club/tableInsights.ts');
 for(const start of ['2026-01-01','2026-07-01']){
   const data=coefficientView([{...pack,start}]);const entryYear=data.end+2;
   const html=element(AssociationCoefficients,{data,access:accessView(data.history,entryYear),entryYear});
   for(const label of ['Coefficient rank','Association','5-season total','Access rank','UCL','UEL','UECL',String(data.currentYear)+'/'+String(data.currentYear+1).slice(-2)+' gain'])assert(html.includes(label),label);
   for(let year=data.end-4;year<=data.end;year++)assert(html.includes(String(year)+'/'+String(year+1).slice(-2)));
   assert(html.includes('title="England"')&&html.includes('ENG'),'association flag and code');
 }

 const {Teams}=await server.ssrLoadModule('/src/workshop/Settings.tsx');
 const {build}=await server.ssrLoadModule('/src/workshop/presets.ts');
 const teams={'c:a':{id:'c:a',name:'Alpha Club',association:'ENG',elo:1437},'c:z':{id:'c:z',name:'Zulu Club',association:'ENG',elo:1987},'n:a':{id:'n:a',name:'National A',association:'UEFA',elo:1777},'n:z':{id:'n:z',name:'National Z',association:'UEFA',elo:1888}};
 const renderTeams=ids=>element(Teams,{t:build('groups',ids,'2026-01-01'),edit(){},advanced:false,teams,managed:new Set(),packs:[]});
 const clubTeams=renderTeams(['c:a','c:z']);
 assert(!/1437|1987|Sort by Elo|Sort by strength|Fill pots by Elo|Replace with top/.test(clubTeams));
 assert(clubTeams.indexOf('Alpha Club')<clubTeams.indexOf('Zulu Club'));
 const mixedTeams=renderTeams(['n:a','c:z']);
 assert(!/1987|Sort by Elo|Sort by strength|Fill pots by Elo/.test(mixedTeams));
 const nationalTeams=renderTeams(['n:a','n:z']);
 assert(nationalTeams.includes('Sort by Elo')&&nationalTeams.includes('1888')&&nationalTeams.includes('1777'));
 const fixtureHtml=element(ClubFixtureCard,{fixture:f,clubs:edition.clubs,select(){}});
 assert(fixtureHtml.includes('club-crest')&&fixtureHtml.includes('Team score only'));
 const centre=element(ClubMatchCentre,{fixture:f,edition,close(){},blocked:false});
 for(const label of ['Club match centre','Overview','Lineups','Highlights','All events','Stats','No individual match report available'])assert(centre.includes(label),label);
 assert(!centre.includes('Watch replay'));
 assert(fixtureHtml.includes('Match report →'));
 const directEdit=element(ClubMatchCentre,{fixture:f,edition,close(){},edit(){},regenerate(){},blocked:false,initialEditing:true});
 for(const label of ['Match actions','Regen Full Result','Regen Stats for Score','Home goals','Away goals','Save score'])assert(directEdit.includes(label),label);
 const upcoming=element(ClubMatchCentre,{fixture:{...f,score:undefined},edition,state:{},close(){},play(){},blocked:false});
 assert(upcoming.includes('Watch Match')&&upcoming.includes('Sim Match')&&!upcoming.includes('Play match'));
 const compact={...f,source:'simulated',compact:{scorers:[{teamId:f.home,name:'Sample scorer',id:'test'}]}};
 const compactCentre=element(ClubMatchCentre,{fixture:compact,edition,close(){},regenerate(){},blocked:false});
 assert(compactCentre.includes('Sample scorer')&&compactCentre.includes('Goalscorers')&&compactCentre.includes('detailed report not retained'));
 assert(!compactCentre.includes('Watch replay')&&!compactCentre.includes('All events')&&!compactCentre.includes('Regen Stats for Score'));
 assert.equal(replayMatch(compact),undefined);
 const lightweightUpcoming=element(ClubMatchCentre,{fixture:{...f,score:undefined},edition,state:{options:{compactReports:true},settings:{[edition.competition]:'background'}},close(){},play(){},blocked:false});
 assert(lightweightUpcoming.includes('Sim Match')&&!lightweightUpcoming.includes('Watch Match'));


 const unknown={...f,id:'unknown',historicalUnknown:true,score:undefined,publishedDate:undefined};
 assert.equal(recentForm([unknown]).size,0);
 assert.equal(replayMatch(unknown),undefined);
 const unknownHtml=element(ClubFixtureCard,{fixture:unknown,clubs:edition.clubs,select(){}});
 assert(!unknownHtml.includes(edition.clubs[f.home].name)&&!unknownHtml.includes(f.date));
 const knownHtml=element(ClubFixtureCard,{fixture:{...unknown,publishedDate:true},clubs:edition.clubs,select(){}});
 assert(knownHtml.includes(edition.clubs[f.home].name)&&knownHtml.includes(f.date)&&knownHtml.includes('result unknown'));
 const hidden=element(Matches,{edition:{...edition,fixtures:[unknown]},detailed:false,playable:true,act(){}});
 assert(!hidden.includes('Sim Match')&&!hidden.includes('Watch Match')&&!hidden.includes('Edit result')&&hidden.includes('missing results remain unknown'));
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
