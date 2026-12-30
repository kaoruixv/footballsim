import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import logos from '../src/data/competitionLogos.json' with {type:'json'};
import crests from '../src/data/clubCrestAliases.json' with {type:'json'};
import pending from '../src/data/competitionArtworkPending.json' with {type:'json'};
import organizers from '../src/data/competitionOrganizerAliases.json' with {type:'json'};
import aliases from '../research/artwork151/competition-aliases.json' with {type:'json'};
import preview from '../research/artwork152/local-preview-manifest.json' with {type:'json'};
import supersededQuarantine from '../research/artwork152/superseded-club-crest-quarantine.json' with {type:'json'};
const quarantinedHashes=new Set(preview.filter(row=>row.publicationCleared!==true&&row.reviewAdvisory!==true).map(row=>row.sha256).concat(supersededQuarantine.map(row=>row.old.sha256)));
// An independent official replacement may supersede only a source-specific
// noncommercial artifact, never its restriction or hash.
for(const {old,replacementSha256,replacementSource,replacementSourcePage} of supersededQuarantine){
 assert.equal(old.kind,'club');assert(!old.publicationCleared&&!old.reviewAdvisory);
 assert(old.rights.includes('football-logos.cc')&&old.rights.includes('Noncommercial research only'));
 assert(replacementSourcePage.startsWith('https://vpf.vn/')&&replacementSource.startsWith('https://drive.google.com/'));
 assert.notEqual(old.sha256,replacementSha256);
 const matches=preview.filter(row=>row.kind==='club'&&row.id===old.id);
 assert.equal(matches.length,1);assert.equal(matches[0].sha256,replacementSha256);
 assert.equal(matches[0].source,replacementSource);assert(matches[0].reviewAdvisory);
 assert(quarantinedHashes.has(old.sha256));
}
if(supersededQuarantine.length)for(const file of readdirSync('club-data/c0-18/crests')){
 const digest=createHash('sha256').update(readFileSync('club-data/c0-18/crests/'+file)).digest('hex');
 assert(!supersededQuarantine.some(r=>r.old.sha256===digest),'Superseded restricted crest bytes still bundled: '+file);
}
for(const row of preview){
 const file=row.target.split('/').at(-1);
 const map=row.kind==='club'?crests:logos;
 if(row.publicationCleared!==true&&row.reviewAdvisory!==true){
  assert(!Object.hasOwn(map,row.id),'Held artwork must not be mapped: '+row.id);
  assert(!existsSync(row.target),'Held artwork must not be present: '+row.id);
  if(row.kind==='competition')assert.equal(pending[row.id],'cup','Held cup requires explicit fallback: '+row.id);
  continue;
 }
 assert(!quarantinedHashes.has(row.sha256),'Artwork must not reuse quarantined hash: '+row.id);
 assert.equal(map[row.id],file);assert.equal(createHash('sha256').update(readFileSync(row.target)).digest('hex'),row.sha256);
 assert(row.source&&row.rights&&row.author);
}
for(const {runtime,source,file} of aliases){assert.equal(logos[runtime],file);assert.equal(logos[source],file);assert(existsSync('public/competition-logos/'+file));}
for(const file of Object.values(crests))assert(existsSync('club-data/c0-18/crests/'+file));
for(const id of Object.keys(pending))assert(!Object.hasOwn(logos,id));
for(const id of organizers)assert(Object.hasOwn(logos,id));
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts');
 const {CompetitionLogo}=await server.ssrLoadModule('/src/components/CompetitionLogo.tsx');
 const {Crest,bundledCrest}=await server.ssrLoadModule('/src/club/Crest.tsx');
 const {DivisionArtwork}=await server.ssrLoadModule('/src/club/Selection.tsx');
 const html=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
 for(const [start,count] of [['2026-01-01',447],['2026-07-01',392]]){
  const base=JSON.parse(readFileSync('club-data/c0-18/'+start+'/index.json'));
  const codes=[...base.competitions,...generatedEntries(start,true)].map(e=>e.competition);
  assert.equal(codes.filter(code=>Object.hasOwn(logos,code)).length,count);
  for(const code of codes)assert(Object.hasOwn(logos,code)||Object.hasOwn(pending,code),'No artwork or explicit fallback for '+code);
 }
 assert(html(CompetitionLogo,{code:'ARG.1'}).includes('arg_lpf.png'));
 for(const code of ['CAN.Cup','BRA.Cup'])assert(html(CompetitionLogo,{code}).includes(logos[code]),code);
 assert(html(CompetitionLogo,{code:'UAE.LeagueCup'}).includes('Organizer artwork'));
 for(const row of preview.filter(r=>r.kind==='competition'&&r.publicationCleared!==true&&r.reviewAdvisory!==true)){
  const markup=html(CompetitionLogo,{code:row.id});
  assert(markup.includes('Competition artwork unavailable'),row.id);
  assert(!markup.includes('<img'),row.id);
 }
 assert(html(CompetitionLogo,{code:'FIFA.ic'}).includes('Competition artwork unavailable'));
 assert(html(CompetitionLogo,{code:'CONCACAF_NATIONS_LEAGUE'}).includes('Competition artwork unavailable'));
 const group=(codes)=>html(DivisionArtwork,{items:codes.map(competition=>({competition}))});
 const shared=group(['ITA.4.a','ITA.4.b','ITA.4.c']);
 assert(shared.includes('Shared division artwork'));assert.equal((shared.match(/<img /g)||[]).length,1);
 const sample=group(['GER.4.bayern','GER.4.nord','GER.4.nordost','GER.4.sudwest','GER.4.west']);
 assert(sample.includes('Division artwork (sample)'));assert.equal((sample.match(/<img /g)||[]).length,4);
 assert(group(['ALG.3.ce','ALG.3.cw']).includes('Group artwork unavailable'));
 const direct=Object.entries(crests).find(([id,path])=>path.startsWith(id+'.'));
 const parent=Object.entries(crests).find(([id,path])=>!path.startsWith(id+'.'));
 for(const [id,path] of [direct,parent]){
  assert.equal(bundledCrest({id,name:'Club'}),path);
  assert(html(Crest,{club:{id,name:'Club'}}).includes(path));
  assert.equal(bundledCrest({id,name:'Club',profile:{identityReview:true}}),undefined);
 }
 console.log('Artwork aliases, both-anchor exact logo coverage, neutral placeholders and existing direct/parent crest assets passed.');
}finally{await server.close()}
