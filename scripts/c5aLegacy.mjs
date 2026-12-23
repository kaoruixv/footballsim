// Test states produced by the original engine code against the current loader.
import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'vite';

async function load(root,path){
  const server=await createServer({root:resolve(root),server:{middlewareMode:true,hmr:false,ws:false},
    appType:'custom',optimizeDeps:{noDiscovery:true}});
  try {return await server.ssrLoadModule(path)}
  finally {await server.close()}
}
const [c2='../club-c2',c3b='../club-c3b',c4='../club-c4',c05='../verified-c05',c06='../qa-cycle6']=process.argv.slice(2);
const current=await load('.','/src/club/saves.ts');
for(const [root,engineVersion,database] of [
  [c2,'club-c2.1','c0-2'],[c3b,'club-c3b.1','c0-3'],[c4,'club-c4.1','c0-4'],[c05,'club-c4.1','c0-5'],[c06,'club-c45.1','c0-6'],
]){
  const {clubEngine}=await load(root,'/src/engine/club/index.ts');
  assert.equal(clubEngine.version,engineVersion);
  for(const start of ['2026-01-01','2026-07-01']){
    const settings={'ENG.1':'background','ENG.2':'detailed'};
    const packs=Object.keys(settings).map(code=>JSON.parse(readFileSync(
      'public/clubs/'+release.version+'/legacy/'+database+'/'+start+'/core/'+code+'.json')));
    const seed=45;
    const state=clubEngine.apply(clubEngine.create(packs,seed,settings),{type:'advance',through:'2028-06-29'});
    const original=current.create('Legacy round trip',start,packs,settings,seed);
    const resumed=JSON.parse(JSON.stringify({...original,database,date:state.date,
      snapshot:{packs:state.packs,edits:{},simulation:{version:engineVersion,state}}}));
    current.validate(resumed);
    const action={type:'advance',through:'2029-06-29'};
    const expected=clubEngine.apply(state,action);
    const actual=current.change(resumed,action);
    assert.deepEqual(actual.snapshot.simulation.state,expected);
    current.validate(actual);
    console.log(start,database,engineVersion,'restored 2028 and matched the original engine through 2029');
  }
}
