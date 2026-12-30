import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {profileRuntimeIds,profileShard} from './profileRuntimeIds.mjs'
import {checkReputationAssets} from './checkReputationAssets.mjs'

// R6 identity records remain rating-free; dated research estimates have a separate audited dataset.
export function checkProfileAssets(dir){
  const profileRoot=join(dir,'club-profiles'),profileSource='club-data/profiles';
  assert.deepEqual(readdirSync(profileRoot).sort(),['coverage.json','records','reputation','verified-grounds.json']);
  assert.deepEqual(readdirSync(join(profileRoot,'records')).sort(),readdirSync(join(profileSource,'records')).sort());
  const profileIds=new Set();
  for(const file of ['coverage.json','verified-grounds.json',...readdirSync(join(profileRoot,'records')).map(f=>'records/'+f)]){
    const data=readFileSync(join(profileRoot,file));
    assert(data.equals(readFileSync(join(profileSource,file))), 'Profile asset differs: '+file);
    if(file.startsWith('records/')){
      assert(/^records\/(?:[a-f0-9]{2}|other)\.json$/.test(file));
      for(const [id,record] of Object.entries(JSON.parse(data))) {
        assert.equal(id,record.id);
        assert(!('elo' in record)&&!('rating' in record),'Unexpected club strength in profile assets');
        assert.equal(file,'records/'+profileShard(id)+'.json');
        assert(!profileIds.has(id),'Duplicate profile '+id);profileIds.add(id);
      }
    }
  }
  assert.deepEqual([...profileIds].sort(),[...profileRuntimeIds()].sort());
  checkReputationAssets(join(profileRoot,'reputation'),join(profileSource,'reputation'));
}
