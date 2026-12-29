// Exact provenance, current field joins, artwork aliases and render checks.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const root='research/artwork152/uefa160';
const manifest=json(root+'/manifest.json'),excluded=json(root+'/explicit-private-holds.json');
const aliases=json('src/data/clubCrestAliases.json'),preview=json('research/artwork152/local-preview-manifest.json');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const held=new Set(preview.filter(r=>!r.publicationCleared&&!r.reviewAdvisory).map(r=>r.sha256));
assert.equal(manifest.length,23);assert.equal(excluded.length,3);
assert.equal(new Set([...manifest,...excluded].map(r=>r.id)).size,26);
assert.equal(new Set(manifest.map(r=>r.sha256)).size,22);
const cache=mkdtempSync(join(tmpdir(),'uefa-crest-check-'));
const server=await createServer({cacheDir:cache,logLevel:'silent',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {Crest,CrestVersion,crestCandidates}=await server.ssrLoadModule('/src/club/Crest.tsx');
 const {databaseVersion,validClub}=await server.ssrLoadModule('/src/club/database.ts');
 const {expansionPack}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts');
 let scopes=0;
 for(const row of manifest){
  assert(validClub(row.id));assert.equal(row.publicationCleared,false);assert.equal(row.reviewAdvisory,true);assert(!held.has(row.sha256));
  const matching=preview.filter(r=>r.kind==='club'&&r.id===row.id);assert.equal(matching.length,1);assert.equal(matching[0].sha256,row.sha256);assert(matching[0].reviewAdvisory);
  assert.equal(aliases[row.id],row.id+'.png');const bytes=readFileSync(row.target);
  assert.deepEqual(bytes,readFileSync(row.path));assert.equal(sha(bytes),row.sha256);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],row.dimensions);
  for(const scope of row.runtimeScopes.split(';')){
   const [start,code,kind]=scope.split(':');const file=`club-data/${databaseVersion}/${start}/core/${code}.json`;
   const pack=kind==='core'?json(file):expansionPack(start,code);const club=pack.clubs[row.id];
   assert.equal(club.name,row.name);assert(!club.identityReview&&!club.profile?.identityReview);scopes++;
   const candidate=`clubs/${databaseVersion}/crests/${row.id}.png`;
   for(const version of [databaseVersion,'c0-17','c0-16']){
    const candidates=crestCandidates(club,version);assert(candidates[0].endsWith(candidate),`${row.id} ${version}`);
    const html=renderToStaticMarkup(React.createElement(CrestVersion.Provider,{value:version},React.createElement(Crest,{club})));
    assert(html.includes(candidate)&&!html.includes('data-crest-status="unavailable"'));
    assert.deepEqual(crestCandidates({...club,identityReview:true},version),[]);
   }
  }
 }
 for(const r of excluded){assert(!Object.hasOwn(aliases,r.id));assert(!existsSync(r.target));}
 console.log(`${manifest.length} exact-ID club aliases, ${scopes} dated field joins, 22 image hashes, current/legacy SSR and identity-hold checks; 3 explicit private exclusions PASS`);
}finally{await server.close();rmSync(cache,{recursive:true,force:true});}
