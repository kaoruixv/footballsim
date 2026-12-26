// Run after the public build, including on a checkout with private data present.
import assert from 'node:assert/strict';
import release from '../src/club/release.json' with {type:'json'};
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import logos from '../src/data/competitionLogos.json' with {type:'json'};

const dir=process.argv[2]??'dist';
const top=['THIRD-PARTY-NOTICES.txt','assets','boundaries','club-profiles','clubs','competition-logos','flags','index.html','national-rosters.txt'];
assert.deepEqual(readdirSync(dir).sort(),top,'Unexpected public package contents');
let files=0,bytes=0;
function walk(path){
  for(const item of readdirSync(path,{withFileTypes:true})){
    const name=join(path,item.name);
    if(item.isDirectory()) walk(name);
    else {
      assert(item.isFile(),'Unexpected package entry '+name);
      assert(name.startsWith(join(dir,'club-profiles')+'/') || name.startsWith(join(dir,'clubs')+'/') || name.startsWith(join(dir,'competition-logos')+'/') ? /\.(json|svg|png)$/.test(name) : item.name==='LICENSE' || /\.(css|html|js|md|svg|txt)$/.test(name),'Unexpected package file '+name);
      files++;
      bytes+=statSync(name).size;
    }
  }
}
walk(dir);
const logoDir=join(dir,'competition-logos');
const logoFiles=[...new Set(Object.values(logos))].sort();
assert.deepEqual(readdirSync(logoDir).sort(),logoFiles,'Competition logo manifest and public files differ');
for(const name of logoFiles){
  const data=readFileSync(join(logoDir,name));
  assert(name.endsWith('.svg') ? data.toString().includes('<svg') :
    data.subarray(0,8).toString('hex')==='89504e470d0a1a0a','Invalid competition logo '+name);
}
assert.deepEqual(readdirSync(join(dir,'clubs')),[release.version]);
const root=join(dir,'clubs',release.version);
assert.deepEqual(readdirSync(root).sort(),['2026-01-01','2026-07-01','catalogue','crests','real-rosters','slices']);
const sha256=data=>createHash('sha256').update(data).digest();
for(const [folder,expected] of Object.entries(release.sha256)){
  const path=join(root,folder);
  const digest=createHash('sha256');
  for(const name of readdirSync(path,{recursive:true}).sort()){
    const file=join(path,name);
    if(statSync(file).isFile())digest.update(name).update('\0').update(sha256(readFileSync(file)));
  }
  assert.equal(digest.digest('hex'),expected,folder+' release checksum');
}
for(const start of ['2026-01-01','2026-07-01']){
  const roster=readFileSync(join(root,'real-rosters',start+'.json'));
  assert.equal(sha256(roster).toString('hex'),release.rosters[release.version][start]);
  const index=JSON.parse(readFileSync(join(root,'catalogue',start+'.json')));
  const original=JSON.parse(readFileSync(join(root,start,'index.json')));
  assert.deepEqual(index.competitions.map(c=>c.competition),original.competitions.map(c=>c.competition));
  assert.equal(index.start,start);
  for(const {competition,members} of index.competitions){
    assert(Object.hasOwn(logos,competition),competition+' missing its logo');
    const pack=JSON.parse(readFileSync(join(root,start,'core',competition+'.json')));
    assert.equal(members.length,Object.keys(pack.clubs).length);
    for(const {id,name,crest} of members){
      assert.equal(pack.clubs[id].name,name);
      if(crest)assert(statSync(join(root,'crests',id+'.'+crest)).size>0);
    }
  }
}
// Profile-only assets are intentionally independent of versioned simulation packs.
const profileRoot=join(dir,'club-profiles'),profileSource='club-data/profiles';
assert.deepEqual(readdirSync(profileRoot).sort(),['coverage.json','records','verified-grounds.json']);
assert.deepEqual(readdirSync(join(profileRoot,'records')).sort(),readdirSync(join(profileSource,'records')).sort());
let profileCount=0;
for(const file of ['coverage.json','verified-grounds.json',...readdirSync(join(profileRoot,'records')).map(f=>'records/'+f)]){
  const data=readFileSync(join(profileRoot,file));
  assert(data.equals(readFileSync(join(profileSource,file))), 'Profile asset differs: '+file);
  if(file.startsWith('records/')){
    assert(/^records\/[a-f0-9]{2}\.json$/.test(file));
    for(const [id,record] of Object.entries(JSON.parse(data))) {
      assert.equal(id,record.id);
      assert(!('elo' in record)&&!('rating' in record),'Unexpected club strength in profile assets');
      profileCount++;
    }
  }
}
assert.equal(profileCount,4152);
const assets=readdirSync(join(dir,'assets'));
const chunks=assets.filter(f=>f.endsWith('.js')).map(f=>{
  const contents=readFileSync(join(dir,'assets',f));
  assert(!contents.includes('Developer mode: Club Elo inspector')&&!contents.includes('Search developer club Elo'),'Developer UI leaked in '+f);
  return {file:f,bytes:contents.length,gzip:gzipSync(contents).length};
}).sort((a,b)=>b.bytes-a.bytes);
assert(chunks.some(x=>x.file.startsWith('national-reference-')));
assert(chunks.some(x=>x.file.startsWith('ClubApp-')));
assert(chunks.some(x=>x.file.startsWith('ClubProfile-')));
assert.deepEqual(chunks.filter(x=>x.file.includes('.worker-')).map(x=>x.file.split('.worker-')[0]).sort(),['combined','projection','timeline']);
const html=readFileSync(join(dir,'index.html'),'utf8');
const entry=[...html.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)].map(m=>m[1]);
assert(entry.length>1 && entry.every(f=>assets.includes(f)));
const selections=assets.filter(f=>/^national-selections-.*\.js$/.test(f));
assert.equal(selections.length,1);
assert(!entry.includes(selections[0]),'Squad evidence must load on demand');
const source=readFileSync('src/data/historical/nationalSelections.csv','utf8');
const built=await import(new URL('../dist/assets/'+selections[0],import.meta.url));
assert(built.default===source,'Deferred selection evidence differs from source');
const initialGzip=chunks.filter(c=>entry.includes(c.file)).reduce((sum,c)=>sum+c.gzip,0);
assert(initialGzip>0 && initialGzip<=1873284*.75,'Initial JS exceeds the browser budget');
assert(entry.every(f=>!(/ClubApp-|ClubProfile-|Competition-|projection\.worker-/.test(f))));
const css=entry.filter(f=>f.endsWith('.css')).map(f=>readFileSync(join(dir,'assets',f)));
assert(css.reduce((n,f)=>n+gzipSync(f).length,0)<25000,'Initial CSS exceeded 25 kB gzip');
console.log({files,bytes,entry,largeChunks:chunks.filter(x=>x.bytes>=500000)});
