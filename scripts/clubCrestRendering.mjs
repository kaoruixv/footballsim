// Shared crest resolution and the linked competition table shown in club details.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import aliases from '../src/data/clubCrestAliases.json' with {type:'json'};
import reserves from '../src/engine/club/reserveIdentities.json' with {type:'json'};
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {Crest,CrestVersion,crestCandidates}=await server.ssrLoadModule('/src/club/Crest.tsx');
 const {ClubProfileProvider,ClubLink}=await server.ssrLoadModule('/src/club/profiles/context.tsx');
 const {LinkedCompetitionEdition}=await server.ssrLoadModule('/src/club/Competition.tsx');
 const {create}=await server.ssrLoadModule('/src/club/saves.ts');
 const {view}=await server.ssrLoadModule('/src/club/bridge.ts');
 const {databaseVersion}=await server.ssrLoadModule('/src/club/database.ts');
 const element=(C,props)=>React.createElement(C,props);
 const html=(club,version=databaseVersion)=>renderToStaticMarkup(element(CrestVersion.Provider,{value:version,children:element(Crest,{club})}));
 const paths=(club,version=databaseVersion)=>crestCandidates(club,version).map(path=>path.split('/clubs/').at(-1));
 const [id,file]=Object.entries(aliases).find(([id,file])=>file.startsWith(id+'.'));
 const [,ext]=file.split('.');
 const preview={id,name:'QA club'};
 const current=databaseVersion+'/crests/'+file;
 assert.deepEqual(paths(preview),[current]);
 const otherExt=ext==='png'?'svg':'png';
 assert.deepEqual(paths({...preview,crest:undefined,profile:{crest:otherExt}}),[databaseVersion+'/crests/'+id+'.'+otherExt,current]);
 for(const legacy of ['c0-16','c0-17']){
  assert.deepEqual(paths(preview,legacy),[current]);
  assert.deepEqual(paths({...preview,crest:ext},legacy),[legacy+'/crests/'+file,current]);
  assert(html(preview,legacy).includes(current));
  assert.deepEqual(paths({...preview,profile:{identityReview:true}},legacy),[]);
  assert.deepEqual(paths({...preview,identityReview:true},legacy),[],'Lightweight catalogues respect review holds');
 }
 const [crossId,crossFile]=Object.entries(aliases).find(([id,file])=>!file.startsWith(id+'.'));
 const cross={id:crossId,name:'QA linked club'};
 assert(paths(cross).includes(databaseVersion+'/crests/'+crossFile));
 assert.deepEqual(paths(cross,'c0-17'),[],'Do not apply current cross-ID artwork to a previous save');
 assert.deepEqual(paths({...cross,profile:{identityReview:true}}),[]);
 assert.deepEqual(paths({...cross,identityReview:true}),[]);
 const [reserveId,reserve]=Object.entries(reserves).find(([id,r])=>r.parent&&r.crest&&!Object.hasOwn(aliases,id));
 const feeder={id:reserveId,name:'QA feeder'};
 assert(paths(feeder).includes(databaseVersion+'/crests/'+reserve.parent+'.'+reserve.crest));
 assert.deepEqual(paths(feeder,'c0-17'),[]);
 assert.deepEqual(paths({...feeder,profile:{identityReview:true}}),[]);
 assert.deepEqual(paths({...feeder,identityReview:true}),[]);
 assert.deepEqual(paths({...preview,identityReview:true,crest:ext}),[],'Reviewed identity must not render dated artwork');
 assert.match(html({...preview,identityReview:true}),/data-crest-status="unavailable"/);
 const missing={id:'ffffffffffffffffffff',name:'QA missing'};
 assert.match(html(missing),/data-crest-status="unavailable"/);
 assert.match(html(missing),/Club crest unavailable/);
 assert(!html(missing).includes('<img'));
 assert.deepEqual(paths({id:'invalid/path',name:'QA invalid',crest:'png'}),[]);
 for(const start of ['2026-01-01','2026-07-01']){
  const pack=JSON.parse(readFileSync(`club-data/${databaseVersion}/${start}/core/BLR.2.json`));
  const timeline=create('Crest QA',start,[pack],{'BLR.2':'background'},42,'half-year-v1');
  const edition=view(timeline.snapshot,pack);
  const rendered=renderToStaticMarkup(element(ClubProfileProvider,{timeline,children:element(LinkedCompetitionEdition,{edition,pack,timeline,busy:false})}));
  const rows=rendered.match(/<tr[^>]*data-zone=[\s\S]*?<\/tr>/g)??[];
  assert.equal(rows.length,edition.table?.length??0);
  let covered=0;
  const missingIds=[];
  for(const club of Object.values(edition.clubs)){
   const row=edition.table?.some(entry=>entry.club===club.id)?rows.find(row=>row.includes(`data-entity-id="${club.id}"`)):
    renderToStaticMarkup(element(ClubProfileProvider,{children:element(ClubLink,{club})}));
   assert(row,'Missing club row: '+club.name);
   const candidates=paths(club);
   if(candidates.length){
    const [first]=candidates;
    assert(existsSync('club-data/'+first),'Broken first crest candidate: '+club.name+' '+first);
    assert(row.includes(first),'Missing rendered crest: '+club.name);
    covered++;
   }else {
    assert(row.includes('data-crest-status="unavailable"'),'Unmarked placeholder: '+club.name);
    missingIds.push(club.id);
   }
  }
  assert.equal(Object.keys(edition.clubs).length,18,'BLR.2 opening field size changed');
  assert.equal(covered,15,'BLR.2 public eligible crest count changed');
  assert.deepEqual(missingIds.sort(),['7266130f09c0fbdaf8f0','c84a83a185bb827d0d8d','c8c81a16ce51648bb0bd'],'Only explicitly held BLR.2 IDs may use placeholders');
  console.log(`Linked BLR.2 ${start}: ${covered}/${Object.keys(edition.clubs).length} genuine crest assets rendered`);
 }
 console.log('Shared current/legacy, profileless, reserve, identity-review, and linked table crest checks passed.');
}finally{await server.close()}
