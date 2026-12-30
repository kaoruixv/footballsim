import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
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
const quarantinedHashes=new Set(preview.filter(row=>row.publicationCleared!==true&&row.reviewAdvisory!==true).map(row=>row.sha256));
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
 for(const [start,count] of [['2026-01-01',440],['2026-07-01',366]]){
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
