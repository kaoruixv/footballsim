import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {profileShard} from './profileRuntimeIds.mjs';

export function checkReputationAssets(root,source=root){
  const read=(file)=>{
    const data=readFileSync(join(root,file));
    assert(data.equals(readFileSync(join(source,file))), 'Reputation asset differs: '+file);
    return data;
  };
  const manifest=JSON.parse(read('manifest.json'));
  assert.deepEqual(Object.keys(manifest).sort(),['anchors','files','rowFields','scale','schema','sourceCommit','sourceSha256']);
  assert.equal(manifest.schema,1);
  assert.equal(manifest.scale,10000);
  assert.equal(manifest.sourceCommit,'c12cb4f982f1bacedc21d50ed3820faed50f1214');
  assert.equal(manifest.sourceSha256,'c48fa32b62ed0372c93061a08a45fa5c138553e01ecb5dfa69213e7fd09b531c');
  assert.deepEqual(manifest.rowFields,['domestic','worldwide','confidence','membershipStatus','priorOnly']);
  assert.deepEqual(manifest.anchors,{'2026-01-01':20351,'2026-07-01':20351});
  const anchors=Object.keys(manifest.anchors),ids=anchors.map(()=>new Set());
  assert.equal(Object.keys(manifest.files).length,257);
  assert.deepEqual(readdirSync(root).sort(),['manifest.json',...Object.keys(manifest.files)].sort());
  for(const [file,hash] of Object.entries(manifest.files)){
    assert(/^(?:[a-f0-9]{2}|other)\.json$/.test(file));
    const data=read(file);
    assert.equal(createHash('sha256').update(data).digest('hex'),hash);
    const shard=JSON.parse(data);
    assert.deepEqual(Object.keys(shard),anchors);
    for(const [i,anchor] of anchors.entries())for(const [id,row] of Object.entries(shard[anchor])){
      assert.equal(profileShard(id)+'.json',file);
      assert(!ids[i].has(id));
      ids[i].add(id);
      assert(Array.isArray(row)&&row.length===5&&row.slice(0,2).every(n=>Number.isInteger(n)&&n>=0&&n<=10000));
      assert(['high','medium','low'].includes(row[2]));
      assert(['current','carry','historical','unknown'].includes(row[3]));
      assert(typeof row[4]==='boolean');
      if(row[3]==='unknown')assert.equal(row[2],'low');
    }
  }
  for(const [i,anchor] of anchors.entries())assert.equal(ids[i].size,manifest.anchors[anchor]);
  assert.deepEqual([...ids[0]].sort(),[...ids[1]].sort());
}
