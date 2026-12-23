// Cross-release check against a prepared C0.2–C0.7 directory.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {createServer} from 'vite';

const legacy=process.argv[2];
const version=basename(legacy);
assert(['c0-2','c0-3','c0-4','c0-5','c0-6','c0-7'].includes(version));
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
    const catalogue=read('index');
    for(const {competition} of catalogue.competitions) {
      const [pack]=await db.load(start,{[competition]:'background'},version);
      assert.deepEqual(pack,read('core/'+competition));
    }
    const codes=['ENG.EFL','UEFA.cl'];
    const preview=saves.create('Legacy',start,codes.map(code=>read('core/'+code)),
      Object.fromEntries(codes.map(code=>[code,'background'])),405);
    preview.database=version;
    const baseline={
      load:async(_,settings)=>Object.keys(settings).sort().map(code=>read('core/'+code)),
      reserve:async(_,settings)=>{
        const original=read('reserve').clubs;
        if(version!=='c0-6' && version!=='c0-7') return original;
        const clubs=new Map(original.map(c=>[c.id,c]));
        const extras=['ENG.1','SWE.1',...(start==='2026-01-01'?['SUI.2']:['POR.2','CZE.2'])].filter(code=>!settings[code]).sort();
        for(const code of extras){
          const pack=read('core/'+code);
          for(const c of Object.values(pack.clubs)) if(pack.tier===1||c.association==='LIE'||/Torreense|Karviná/.test(c.name))
            clubs.set(c.id,c.elo===null?{...c,estimate:pack.estimates?.[c.id]}:c);
        }
        return [...clubs.values()];
      }
    };
    const expected=await saves.startSimulation(preview,baseline);
    const actual=await saves.startSimulation(preview,db);
    saves.validate(JSON.parse(JSON.stringify(actual)));
    assert.deepEqual(actual,expected);
    if(version==='c0-7'){
      assert.deepEqual(await db.index(start,version),catalogue);
      const pack=read('core/ENG.1');
      const club=Object.values(pack.clubs).find(club=>club.profile?.squad && pack.details.includes(club.id));
      const detailed={'ENG.1':'detailed'};
      assert.deepEqual(await db.squad(start,club,'ENG.1',detailed,version),read('squad/'+club.id));
      assert.deepEqual(await db.evidence(pack,club.id,detailed,version),read('detail/'+club.id));
    }
    console.log(start,'core identities, standings, results and legacy simulation inputs match',version);
  }
  db.close();
} finally {
  globalThis.fetch=original;
  await vite.close();
}
