import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import manifest from '../research/artwork151/caf.json' with {type:'json'};
import aliases from '../src/data/clubCrestAliases.json' with {type:'json'};
import fields from '../src/engine/club/domesticExpansion.json' with {type:'json'};
import release from '../src/club/release.json' with {type:'json'};

const root=join('club-data',release.version,'crests');
const sha=data=>createHash('sha256').update(data).digest();
const hash=createHash('sha256');
for(const file of readdirSync(root).sort()){
  hash.update(file).update('\0').update(sha(readFileSync(join(root,file))));
}
assert.equal(hash.digest('hex'),release.sha256.crests);
assert.equal(new Set(manifest.map(row=>row.id)).size,manifest.length);
assert.equal(new Set(manifest.map(row=>row.sha256)).size,manifest.length);
for(const row of manifest){
  const file=aliases[row.id];
  assert.equal(file,row.id+'.png');
  const bytes=readFileSync(join(root,file));
  assert.equal(sha(bytes).toString('hex'),row.sha256);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert(row.source.startsWith('https://commons.wikimedia.org/wiki/File:') && row.author && row.rights);
  const seen={};
  for(const [date,blocks] of Object.entries(fields)){
    for(const [code,field] of Object.entries(blocks)){
      if(field.rule.feederOnly)continue;
      for(const club of field.clubs.filter(c=>c.id===row.id)){
        assert(!seen[date]);
        seen[date]=[code,club.name];
      }
    }
  }
  assert(Object.keys(seen).length);
  assert.deepEqual(seen,row.fields);
}
console.log('CAF manifest, dated IDs, aliases, file hashes and release crest checksum passed:',manifest.length);
