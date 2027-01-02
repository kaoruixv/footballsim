import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {profileRuntimeIds,profileShard} from './profileRuntimeIds.mjs';
import {checkReputationAssets} from './checkReputationAssets.mjs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const base=new URL('../club-data/profiles/',import.meta.url);
const json=async path=>JSON.parse(await readFile(new URL(path,base),'utf8'));
checkReputationAssets('club-data/profiles/reputation');
const coverage=await json('coverage.json'),verified=await json('verified-grounds.json');
const input=JSON.parse(await readFile(new URL('./clubProfileObservations.json',import.meta.url)));
const reviewed=new Map();
for(const batch of input.batches)for(const [id,row] of Object.entries(batch.clubs)){
 const list=reviewed.get(id)??[];list.push({batch,row});reviewed.set(id,list);
}
const records={};
for(const f of await readdir(new URL('records/',base))){
 const shard=await json('records/'+f);
 for(const [id,c] of Object.entries(shard)){
  assert.equal(id,c.id);assert.equal(profileShard(id)+'.json',f);assert(!records[id]);records[id]=c;
  assert(!('elo' in c));assert(!('rating' in c));
  for(const g of c.providerGrounds??[]){
   assert(g.name);
   if(g.capacity)assert(Number.isInteger(g.capacity)&&g.capacity>0&&g.capacity<=150000);
   if(g.referenceSection){
    const evidence=reviewed.get(id)?.find(({batch,row})=>batch.source===g.source&&batch.section===g.referenceSection&&row.ground?.name===g.name&&row.ground.capacity===g.capacity&&row.ground.city===g.city);
    assert(evidence,'unmatched reviewed ground '+id);
   }else assert(g.source.startsWith('https://www.transfermarkt.com/'));
  }
  for(const e of c.identityEvidence??[]){
   assert(['founded','city'].includes(e.field));
   assert(reviewed.get(id)?.some(({batch,row})=>batch.source===e.url&&batch.section===e.path&&row[e.field]===c[e.field]),'unmatched identity evidence '+id);
  }
  for(const g of c.grounds??[])assert(verified.venues[g.venue]);
  for(const g of [...(c.regionalGrounds??[]),...(c.reportedGrounds??[])]){
   assert(g.name&&g.source.startsWith('https://')&&g.referenceLocator);
   if(g.capacity)assert(Number.isInteger(g.capacity)&&g.capacity>0&&g.capacity<=150000);
   if(g.coordinates)assert(Math.abs(g.coordinates[0])<=90&&Math.abs(g.coordinates[1])<=180&&g.coordinateSource===g.source);
  }
  for(const location of c.locationObservations??[])assert(location.location&&location.referenceLocator&&location.source.startsWith('https://'));
 }
}
assert.deepEqual(Object.keys(records).sort(),[...profileRuntimeIds()].sort());
assert.equal(coverage.clubs,Object.keys(records).length);
execFileSync('python3',['scripts/importRegionalProfiles.py','--check']);
// Agent 4 observations are reproducible, scoped references only. In particular
// a shared fixture site cannot become a verified historical home interval.
const enrichment161=JSON.parse(await readFile(new URL('../research/enrichment161/agent4-observations.json',import.meta.url)));
for(const row of enrichment161.observations){
 const profile=records[row.id];
 assert.equal(profile.name,row.clubName);
 assert.equal(profile.association,row.association);
 assert(profile[row.target].some(g=>JSON.stringify(g)===JSON.stringify(row.ground)));
 if(row.clubLocation)assert(profile.locationObservations.some(g=>JSON.stringify(g)===JSON.stringify(row.clubLocation)));
 assert(!profile.grounds?.some(g=>verified.venues[g.venue]?.name===row.ground.name));
 if(row.target==='reportedGrounds'){
  assert(!row.ground.capacity);
  assert(!profile.regionalGrounds?.some(g=>g.referenceLocator===row.ground.referenceLocator));
 }
}
for(const row of enrichment161.heldObservations){
 assert(!records[row.id].regionalGrounds?.some(g=>g.referenceLocator.startsWith('research/enrichment161/')));
}
assert.equal(coverage.providerGroundClubs,Object.values(records).filter(c=>c.providerGrounds?.length).length);
assert.equal(coverage.providerCapacityClubs,Object.values(records).filter(c=>c.providerGrounds?.some(g=>g.capacity)).length);
const pack=async(start,code)=>JSON.parse(await readFile(new URL('../club-data/c0-18/'+start+'/core/'+code+'.json',import.meta.url)));
const ids=new Set(),topFlight=new Set(),topByCode=new Map();
for(const start of ['2026-01-01','2026-07-01']){
 const core=new URL('../club-data/c0-18/'+start+'/core/',import.meta.url);
 for(const f of await readdir(core)){const p=await pack(start,f.replace('.json',''));for(const id of Object.keys(p.clubs)){ids.add(id);if(p.tier===1&&p.competition.endsWith('.1')){topFlight.add(id);const members=topByCode.get(p.competition)??new Set();members.add(id);topByCode.set(p.competition,members);}}}
}
assert.equal(ids.size,coverage.coreClubs);assert([...ids].every(id=>records[id]));
for(const [id,evidence] of reviewed){
 for(const {batch,row} of evidence){
  if(batch.snapshot)assert((await pack(batch.snapshot,batch.competition)).clubs[id]);
  else assert(topByCode.get(batch.competition)?.has(id));
  const profile=records[id];
  if(row.ground?.coordinates){
    const ground=profile.providerGrounds.find(g=>g.source===batch.source&&g.name===row.ground.name);
    assert.deepEqual(ground.coordinates,row.ground.coordinates);
    assert.equal(ground.coordinateSource,row.ground.coordinateSource);
    assert(ground.coordinateSource.startsWith('https://en.wikipedia.org/wiki/'));
    assert(Math.abs(ground.coordinates[0])<=90&&Math.abs(ground.coordinates[1])<=180);
  }
  if(row.matchVenues)assert.deepEqual(profile.matchVenues,{competition:batch.competition,source:batch.source,matches:row.matchVenues});
  if(row.history){
    assert.deepEqual(profile.history,{source:batch.source,seasons:row.history});
    assert(row.history.every(r=>r.league&&r.place>0&&r.season<'2025'));
  }
  if(row.honours)assert.deepEqual(profile.honours,{source:batch.source,titles:row.honours});
  if(row.referenceSquad)assert.deepEqual(profile.referenceSquad,{source:batch.source,...row.referenceSquad});
  assert.equal(records[id].name,row.name);assert.equal(records[id].association,row.association);
 }
}
const allGrounds=c=>[...(c.providerGrounds??[]),...(c.regionalGrounds??[]),...(c.grounds??[]).map(g=>verified.venues[g.venue])];
const hasCapacity=c=>allGrounds(c).some(g=>g.capacity);
const counts=ids=>{
 const cs=[...ids].map(id=>records[id]);
 return {clubs:cs.length,foundingYear:cs.filter(c=>c.founded).length,city:cs.filter(c=>c.city).length,anyStadiumEvidence:cs.filter(c=>c.groundObservation||allGrounds(c).length).length,anyCapacity:cs.filter(hasCapacity).length};
};
assert.deepEqual(coverage.topFlight,counts(topFlight));
assert.equal(coverage.anyCapacity,counts(profileRuntimeIds()).anyCapacity);
assert.equal(coverage.anyStadiumEvidence,counts(profileRuntimeIds()).anyStadiumEvidence);
assert.deepEqual(coverage.coreCoverage,counts(ids));
assert.equal(coverage.locationClubs,Object.values(records).filter(c=>c.city||c.locationObservations?.length||allGrounds(c).some(g=>g.city||g.listedLocation||g.coordinates)).length);
assert.equal(coverage.reviewedObservationClubs,Object.values(records).filter(c=>c.providerGrounds?.some(g=>g.referenceSection)).length);
assert.equal(coverage.reviewedIdentityClubs,Object.values(records).filter(c=>c.identityEvidence?.length).length);
const barcelona=records['46d7d20b77a55571276f'];
assert.equal(barcelona.founded,1899);
assert(barcelona.providerGrounds.some(g=>g.name==='Spotify Camp Nou'&&g.capacity===62652));
assert(barcelona.providerGrounds.some(g=>g.name==='Estadi Olímpic Lluís Companys'&&g.capacity===55926));
assert(!barcelona.grounds?.length,'season observations cannot become confirmed intervals');
assert.equal(records['7c2ddd92cacee22f728a'].city,'Bournemouth');

const arsenal=records['86a9ae95ecb537448aa5'],spurs=records['7675657a08058bfbef22'];
assert.equal(arsenal.founded,1886);assert(spurs.grounds.some(g=>g.kind==='temporary'));
assert.equal(records['074db183ea3f352bdc58'].grounds[0].venue,records['bfbd1dde8e9b89dbe4e9'].grounds[0].venue);
assert(Object.values(records).some(c=>!c.identitySource&&!c.providerGrounds&&!c.grounds));
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 assert.equal(Object.values(records).reduce((n,c)=>n+(c.history?.seasons.length??0),0),coverage.historicalLeagueFinishes);
 const {matchesPlayer}=await server.ssrLoadModule('/src/components/PlayerProfile.tsx');
 assert(matchesPlayer('Bartosz Żelazowski',' zelazowski '));
 const {journeyProjection}=await server.ssrLoadModule('/src/components/MatchTravel.tsx');
 const regional=journeyProjection([[0,51],[2,49]],[4,51]);
 assert(regional.scale()>journeyProjection([[-74,41],[140,36]],[4,51]).scale());
 for(const [a,b,end] of [[[179,0],[-178,5],[-179,4]],[[0,0],[0,0],[0,0]],[[-74,41],[140,36],[4,51]]]){
   const projection=journeyProjection([a,b],end);
   for(const point of [a,b,end]){
     const [x,y]=projection(point);
     assert(x>=15&&x<=485&&y>=15&&y<=235);
   }
 }
 const {ClubSquad}=await server.ssrLoadModule('/src/club/profiles/ClubSquad.tsx');
 const {recordedVenue,squadAtStart,referenceGround,loadProfile}=await server.ssrLoadModule('/src/club/profiles/data.ts');
 let verifiedMatches=0;
 for(const profile of [arsenal,barcelona]){
   const {competition,matches}=profile.matchVenues;
   const league=await pack('2026-01-01',competition);
   for(const m of matches){
     const result=league.results.find(r=>r.home===profile.id&&r.away===m.away&&r.date===m.date);
     assert(result);
     const f={...result,source:'historical'};
     assert.equal(recordedVenue(profile,competition,f).name,m.name);
     for(const change of [{source:'simulated'},{neutral:true},{historicalUnknown:true},{date:'2025-01-01'},{away:'other'}])
       assert.equal(recordedVenue(profile,competition,{...f,...change}),undefined);
     verifiedMatches++;
   }
 }
 assert.equal(verifiedMatches,coverage.matchVenues);
 assert.equal(new Set(barcelona.matchVenues.matches.map(m=>m.name)).size,3);
 assert.equal(coverage.coordinateClubs,Object.values(records).filter(c=>allGrounds(c).some(g=>g.coordinates)).length);
 assert.equal(coverage.historicalHonoursClubs,Object.values(records).filter(c=>c.honours).length);
 const squads=Object.values(records).filter(c=>c.referenceSquad);
 assert.equal(squads.length,coverage.referenceSquads);
 assert.equal(squads.reduce((n,c)=>n+c.referenceSquad.players.length,0),coverage.referencePlayers);
 for(const profile of squads){
   assert.equal(squadAtStart(profile,'2026-01-01'),undefined);
   const published=squadAtStart(profile,'2026-07-01');
   const markup=renderToStaticMarkup(React.createElement(ClubSquad,{published}));
   assert.equal(markup.match(/<summary/g).length,published.players.length);
   assert(!/\bElo\b|rating estimate/.test(markup));
 }
 const {clubProfileRecord}=await server.ssrLoadModule('/src/club/profiles/model.ts');
 const {create}=await server.ssrLoadModule('/src/club/saves.ts');
 const {reputationAnchor,loadReputation}=await server.ssrLoadModule('/src/club/profiles/reputation.ts');
 const {ReputationReference}=await server.ssrLoadModule('/src/club/profiles/ClubReputation.tsx');
 assert.equal(reputationAnchor(undefined),undefined);
 assert.equal(reputationAnchor('2026-02-31'),undefined);
 assert.equal(reputationAnchor('2025-12-31'),undefined);
 assert.equal(reputationAnchor('2026-06-30'),'2026-01-01');
 assert.equal(reputationAnchor('2026-07-01'),'2026-07-01');
 const ref=props=>renderToStaticMarkup(React.createElement(ReputationReference,props));
 assert(ref({}).includes('No dated estimate'));
 assert(ref({anchor:'2026-01-01'}).includes('No estimate available'));
 assert(ref({anchor:'2026-01-01',error:true}).includes('Could not load'));
 const low=ref({anchor:'2026-01-01',estimate:[5235,1595,'low','unknown',true]});
 for(const value of ['5,235','1,595','low confidence','Unknown','Model prior only','Fixed opening reference'])assert(low.includes(value));
 const {ClubProfile}=await server.ssrLoadModule('/src/club/profiles/ClubProfile.tsx');
 const {ClubProfileProvider,CompetitionLink,AssociationLink}=await server.ssrLoadModule('/src/club/profiles/context.tsx');
 const {EntityDetails}=await server.ssrLoadModule('/src/club/profiles/EntityDetails.tsx');
 const {ALL_NATION_LIST,createBaseNations,modernAssociation,modernAssociationLabel}=await server.ssrLoadModule('/src/data/nations.ts');
 assert.equal(modernAssociation('RUS')?.id,'russia');
 assert.equal(createBaseNations().rus_emp.name,'Russian Empire');
 assert.equal(modernAssociationLabel('RUS','Russian Empire'),'Russia');
 assert.equal(modernAssociationLabel('RUS'),'Russia');
 assert.equal(modernAssociationLabel('BIH','Bosnia and Herzegovina'),'Bosnia and Herzegovina');
 assert.equal(modernAssociationLabel('UEFA','UEFA'),'UEFA');
 const associationLink=renderToStaticMarkup(React.createElement(ClubProfileProvider,null,React.createElement(AssociationLink,{code:'RUS',label:'Russian Empire'})));
 assert.match(associationLink,/data-entity-id="RUS">Russia</);
 assert(!associationLink.includes('Russian Empire'));
 for(const n of ALL_NATION_LIST.filter(n=>!n.isHistorical))assert.equal(modernAssociation(n.code)?.id,n.id,'modern association '+n.code);
 for(const start of ['2026-01-01','2026-07-01']){
   const russian=await pack(start,'RUS.1');
   const scope={start};
   const targets=[
     {kind:'competition',code:'RUS.Cup',label:'Russian Cup'},
     {kind:'competition',code:'RUS.1',label:russian.title},
     {kind:'association',code:'RUS',label:'Russia'},
   ];
   for(const target of targets){
     const html=renderToStaticMarkup(React.createElement(ClubProfileProvider,scope,React.createElement(EntityDetails,{target,scope})));
     assert.match(html,/>Russia(?:<| · )/);assert(!html.includes('Russian Empire'),target.code);
     if(target.kind==='competition')assert.match(html,/data-entity-id="RUS">Russia</);
   }
   const club=Object.values(russian.clubs).find(c=>c.association==='RUS');
   assert(club);
   const html=renderToStaticMarkup(React.createElement(ClubProfile,{club,scope}));
   assert(html.includes('Russia')&&!html.includes('Russian Empire'));
 }
 const names=renderToStaticMarkup(React.createElement(ClubProfileProvider,null,
   React.createElement(CompetitionLink,{code:'ENG.1',season:'2026-27',label:'Premier League'}),
   React.createElement(CompetitionLink,{code:'MLT.1',season:'2025-26',label:'Premier League'})));
 assert(names.includes('data-entity-id="ENG.1" data-entity-season="2026-27"'));
 assert(names.includes('data-entity-id="MLT.1" data-entity-season="2025-26"'));

 // The expanded observations still arrive in one ID-prefix shard; only
 // profiles with verified intervals request the additional venue catalogue.
 const originalFetch=globalThis.fetch,requests=[];
 try{
  globalThis.fetch=async url=>{
   requests.push(String(url));
   const path=String(url).split('/club-profiles/')[1];
   assert(path);
   return new Response(JSON.stringify(await json(path)),{headers:{'content-type':'application/json'}});
  };
  const signal=new AbortController().signal;
  assert.equal((await loadProfile(barcelona.id,signal)).profile.founded,1899);
  assert.deepEqual(requests.map(url=>url.split('/club-profiles/')[1]),['records/46.json']);
  requests.length=0;
  assert.equal((await loadProfile(arsenal.id,signal)).profile.id,arsenal.id);
  assert.deepEqual(requests.map(url=>url.split('/club-profiles/')[1]),['records/86.json','verified-grounds.json']);
  requests.length=0;
  const generated=Object.keys(records).find(id=>profileShard(id)==='other');
  assert.equal((await loadProfile(generated,signal)).profile.id,generated);
  assert.deepEqual(requests.map(url=>url.split('/club-profiles/')[1]),['records/other.json']);
  requests.length=0;
  assert.deepEqual(await loadProfile('../other',signal),{venues:{}});
  assert.equal(requests.length,0);
  for(const start of ['2026-01-01','2026-07-01']){
    const estimate=await loadReputation(arsenal.id,start,signal);
    assert.deepEqual(estimate,start==='2026-01-01'?[9681,8539,'high','current',false]:[9777,8670,'high','current',false]);
    assert.deepEqual(estimate,(await json('reputation/86.json'))[start][arsenal.id]);
    assert.deepEqual(requests.map(url=>url.split('/club-profiles/')[1]),['reputation/86.json']);
    requests.length=0;
  }
  assert.equal(await loadReputation('ffffffffffffffffffff','2026-01-01',signal),undefined);
  assert.deepEqual(requests.map(url=>url.split('/club-profiles/')[1]),['reputation/ff.json']);
 }finally{globalThis.fetch=originalFetch}
 assert.equal(referenceGround({profile:arsenal,venues:verified.venues},'2026-01-01').name,'Emirates Stadium');
 assert.equal(referenceGround({profile:barcelona,venues:verified.venues},'2026-07-01'),undefined);
 assert.equal(referenceGround({profile:spurs,venues:verified.venues},'2017-12-01'),undefined); // season precision only
 assert.equal(referenceGround({profile:{id:'x',name:'X',association:'ENG',providerGrounds:[{name:'Unknown date'}]},venues:{}},'2026-01-01'),undefined);
 for(const start of ['2026-01-01','2026-07-01']){
   const league=await pack(start,'ENG.1'),europe=await pack(start,'UEFA.cl');
   const id=arsenal.id;
   const t=create('R6 profile QA',start,[league,europe],{'ENG.1':'background','UEFA.cl':'background'},42,'half-year-v6');
   const before=JSON.stringify(t);
   const r=clubProfileRecord(t,id);
   const expected=[league,europe].flatMap(p=>p.results.filter(f=>f.counts&&(f.home===id||f.away===id)));
   assert.equal(r.played.length,expected.length);
   assert.equal(r.current[0]?.competition,'ENG.1');
   assert(r.rows.length>=1);
   assert.equal(JSON.stringify(t),before,'profile read mutated timeline');
   const html=renderToStaticMarkup(React.createElement(ClubProfile,{club:league.clubs[id],scope:{timeline:t,db:{}}}));
   const linked=renderToStaticMarkup(React.createElement(ClubProfileProvider,{timeline:t},
     React.createElement(ClubProfile,{club:league.clubs[id],scope:{timeline:t,db:{}}})));
   assert(linked.includes('data-entity-kind="association" data-entity-id="ENG"'));
   assert(linked.includes('data-entity-id="ENG.1" data-entity-season="'+league.season+'"'));
   const missing=renderToStaticMarkup(React.createElement(EntityDetails,{target:{kind:'competition',code:'ENG.1',season:'1900',label:league.title},scope:{timeline:t}}));
   assert(missing.includes('not loaded in the current timeline')&&!missing.includes('Club standings'));
   assert.equal(JSON.stringify(t),before,'linked navigation mutated timeline');

   const identityHtml=renderToStaticMarkup(React.createElement(ClubProfile,{club:barcelona,scope:{timeline:t,db:{}},data:{data:{profile:barcelona,venues:{}}}}));
   assert(identityHtml.includes('Founding year source')&&identityHtml.includes('1899')&&!/\bElo\b|rating estimate/.test(identityHtml));
   for(const text of ['Current competition','Recent form','Home ground reference','Stadium','UEFA','Squad','Fixtures','History'])assert(html.includes(text));
   assert(!/\bElo\b|rating estimate/.test(html));
   const earlier={...t,combinedStart:'2025-12-31'};
   const early=renderToStaticMarkup(React.createElement(ClubProfile,{club:league.clubs[id],scope:{timeline:earlier,db:{}}}));
   assert(early.includes('No dated estimate for this opening.'));

 }
 const blr=JSON.parse(await readFile(new URL('../research/artwork152/blr2-pass3/city-venue-research.json',import.meta.url)));
 for(const row of blr.rows){
  const p=records[row.id],data={profile:p,venues:{}};
  assert(p.locationObservations.some(x=>x.location===row.city&&x.source===row.citySource));
  assert(p.regionalGrounds.length>=row.seasonListedGrounds.length);
  assert.equal(p.reportedGrounds?.length??0,row.matchObservations.length);
  for(const start of blr.anchors)assert.equal(referenceGround(data,start),undefined,'Listed 2026 references cannot become dated venue tenure');
  const markup=renderToStaticMarkup(React.createElement(ClubProfile,{club:p,scope:{start:'2026-07-01'},data:{data}}));
  assert(markup.includes('Listed club location: '+row.city)&&markup.includes('not verified for the selected date')&&markup.includes(row.citySource));
 }
 console.log('PASS: '+coverage.clubs+' IDs, top-flight coverage, reviewed source mappings, lazy shard loading, provenance, shared/temporary venues, missing data, both cutoffs, cross-competition records, read-only SSR, identity rating privacy and opening reputation estimates');
}finally{await server.close()}
