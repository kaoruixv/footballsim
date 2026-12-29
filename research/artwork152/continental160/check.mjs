// Run from the crest worktree root. Validate exact bytes, identity and legacy UI resolution.
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const manifest=json('research/artwork152/continental160/manifest.json'), aliases=json('src/data/clubCrestAliases.json');
const preview=new Map(json('research/artwork152/local-preview-manifest.json').filter(r=>r.kind==='club').map(r=>[r.id,r]));
const cache=mkdtempSync(join(tmpdir(),'crest-check-'));
const server=await createServer({cacheDir:cache,logLevel:'silent',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try{
 const {Crest,CrestVersion,crestCandidates}=await server.ssrLoadModule('/src/club/Crest.tsx');
 const {databaseVersion}=await server.ssrLoadModule('/src/club/database.ts');
 assert.equal(new Set(manifest.map(r=>r.id)).size,manifest.length);
 for(const r of manifest){
   assert.match(r.id,/^[a-f0-9]{20}$/);
   assert.equal(r.publicationCleared,false);
   assert.equal(preview.get(r.id).sha256,r.sha256);
   assert.equal(aliases[r.id],r.id+'.png');
   const bytes=readFileSync(r.target);
   assert.deepEqual(bytes,readFileSync(r.path));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);
   assert.deepEqual(bytes.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
   assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],r.dimensions);
   const club={id:r.id,name:r.name};
   for(const version of [databaseVersion,'c0-17','c0-16']){
      const candidates=crestCandidates(club,version);
      assert.equal(candidates.length,1);
      assert(candidates[0].endsWith('/'+databaseVersion+'/crests/'+r.id+'.png'));
      const html=renderToStaticMarkup(React.createElement(CrestVersion.Provider,{value:version},React.createElement(Crest,{club})));
      assert(html.includes(candidates[0]),r.id);
      assert(!html.includes('data-crest-status="unavailable"'),r.id);
      assert.deepEqual(crestCandidates({...club,identityReview:true},version),[]);
   }
 }
 console.log(`${manifest.length} exact-ID PNG bytes, hashes, direct aliases, review metadata and current/c0-17/c0-16 SSR render paths passed; identity holds preserved.`);
}finally{await server.close();rmSync(cache,{recursive:true,force:true});}
