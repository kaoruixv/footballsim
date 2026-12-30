import assert from 'node:assert/strict';
import {existsSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const batch=process.argv[2];
assert(['caf','caf2','afc-ofc','afc-ofc2','americas','americas2','americas3','americas4','mexico'].includes(batch));
const plan=json('research/artwork160-world-'+batch+'/import-plan.json');
const aliases=json('src/data/clubCrestAliases.json');
const preview=json('research/artwork152/local-preview-manifest.json');
const qp='research/artwork152/superseded-club-crest-quarantine.json';
const superseded=existsSync(qp)?json(qp):[];
const held=new Set(preview.filter(r=>!r.publicationCleared&&!r.reviewAdvisory).map(r=>r.sha256).concat(superseded.map(r=>r.old.sha256)));
const cache=mkdtempSync(join(tmpdir(),'art160-check-'));
const server=await createServer({cacheDir:cache,logLevel:'silent',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {Crest,CrestVersion,crestCandidates}=await server.ssrLoadModule('/src/club/Crest.tsx');
 const {databaseVersion,validClub}=await server.ssrLoadModule('/src/club/database.ts');
 for(const row of plan){
  assert(validClub(row.id));assert(!held.has(row.sha256));
  const file=readFileSync(row.target),source=readFileSync(row.path);
  assert.deepEqual(file,source);assert.equal(createHash('sha256').update(file).digest('hex'),row.sha256);
  const rec=preview.filter(r=>r.kind==='club'&&r.id===row.id);
  assert.equal(rec.length,1);assert.equal(rec[0].sha256,row.sha256);assert(rec[0].reviewAdvisory&&!rec[0].publicationCleared);
  const filename=row.mappingOnly?row.parentFilename:row.id+'.png';
  assert.equal(aliases[row.id],filename);
  const club={id:row.id,name:row.name};
  for(const version of [databaseVersion,'c0-17','c0-16']){
   const candidate='clubs/'+databaseVersion+'/crests/'+filename;
   const html=renderToStaticMarkup(React.createElement(CrestVersion.Provider,{value:version},React.createElement(Crest,{club})));
   if(row.mappingOnly&&version!==databaseVersion){
    assert.deepEqual(crestCandidates(club,version),[],row.id);
    assert(html.includes('data-crest-status="unavailable"'),row.id);
   }else{
    assert(crestCandidates(club,version)[0].endsWith(candidate),row.id);
    assert(html.includes(candidate)&&!html.includes('data-crest-status="unavailable"'),row.id);
   }
   assert.deepEqual(crestCandidates({...club,identityReview:true},version),[]);
  }
 }
 for(const r of preview.filter(r=>!r.publicationCleared&&!r.reviewAdvisory)){
  if(r.kind==='club')assert(!Object.hasOwn(aliases,r.id));
  assert(!existsSync(r.target));
 }
 console.log(plan.length+' exact source/target hashes, advisory manifests, current/legacy SSR and quarantine exclusions PASS');
}finally{await server.close();rmSync(cache,{recursive:true,force:true});}
