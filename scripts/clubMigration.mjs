// Optional cross-release check against the prepared C0.2 directory.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createServer} from 'vite';

const legacy=process.argv[2];
assert(legacy,'Pass the directory of prepared C0.2 packs.');
const vite=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
const original=globalThis.fetch;
globalThis.fetch=async url=>new Response(readFileSync('public'+new URL(url,'https://local.invalid').pathname),
  {headers:{'content-type':'application/json'}});
try {
  const {ClubDatabase}=await vite.ssrLoadModule('/src/club/database.ts');
  const saves=await vite.ssrLoadModule('/src/club/saves.ts');
  const db=new ClubDatabase();
  for(const start of ['2026-01-01','2026-07-01']) {
    const read=path=>JSON.parse(readFileSync(join(legacy,start,path+'.json'),'utf8'));
    const catalogue=await db.index(start);
    assert.deepEqual(catalogue,read('index'));
    for(const {competition} of catalogue.competitions) {
      const [pack]=await db.load(start,{[competition]:'background'});
      for(const club of Object.values(pack.clubs)) delete club.profile;
      const old=read('core/'+competition);
      assert.deepEqual({...pack,estimates:old.estimates},old);
    }
    const codes=['ENG.EFL','UEFA.cl'];
    const preview=saves.create('Legacy',start,codes.map(code=>read('core/'+code)),
      Object.fromEntries(codes.map(code=>[code,'background'])),405);
    preview.database='c0-2';
    const baseline={
      load:async(_,settings)=>Object.keys(settings).sort().map(code=>read('core/'+code)),
      reserve:async()=>read('reserve').clubs
    };
    const expected=await saves.startSimulation(preview,baseline);
    const actual=await saves.startSimulation(preview,db);
    saves.validate(JSON.parse(JSON.stringify(actual)));
    assert.deepEqual(actual,expected);
    console.log(start,'core identities, standings, results and legacy simulation inputs match C0.2');
  }
  db.close();
} finally {
  globalThis.fetch=original;
  await vite.close();
}
