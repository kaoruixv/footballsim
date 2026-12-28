import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import marks from '../research/artwork151/asia-oceania.json' with {type:'json'};
import leagues from '../src/engine/club/domesticExpansion.json' with {type:'json'};
import nz from '../src/engine/club/newZealand.json' with {type:'json'};
import globalData from '../src/engine/club/global/database.json' with {type:'json'};

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const {Crest,bundledCrest}=await server.ssrLoadModule('/src/club/Crest.tsx');
  const ids=new Set();
  for(const {id,fields,sha256,source} of marks){
    assert(!ids.has(id));
    ids.add(id);
    assert.equal(new URL(source).hostname,'commons.wikimedia.org');
    const file=id+'.png';
    const bytes=readFileSync('club-data/c0-18/crests/'+file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256);
    for(const [date,[code,name]] of Object.entries(fields)){
      if(code==='OFC.pro'){
        assert(globalData.memberships.some(m=>m.club_id===id&&m.competition_id==='ofc_pro'&&m.edition==='2026'));
        assert(globalData.clubs.some(c=>c.club_id===id&&c.canonical_name===name));
      }else{
        const field=leagues[date][code]??nz.fields[date][code];
        assert(field.clubs.some(c=>c.id===id&&c.name===name),name);
      }
      const club={id,name};
      assert.equal(bundledCrest(club),file);
      assert(renderToStaticMarkup(React.createElement(Crest,{club})).includes('/crests/'+file));
      assert.equal(bundledCrest({...club,profile:{identityReview:true}}),undefined);
    }
  }
  console.log(ids.size,'verified AFC/OFC marks rendered against released club identities');
}finally{await server.close()}
