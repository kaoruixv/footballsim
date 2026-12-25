// Run after the public build, including on a checkout with private data present.
import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';

const dir=process.argv[2]??'dist';
const top=['THIRD-PARTY-NOTICES.txt','assets','boundaries','flags','index.html','national-rosters.txt'];
assert.deepEqual(readdirSync(dir).sort(),top,'Unexpected public package contents');
let files=0,bytes=0;
function walk(path){
  for(const item of readdirSync(path,{withFileTypes:true})){
    const name=join(path,item.name);
    if(item.isDirectory()) walk(name);
    else {
      assert(item.isFile(),'Unexpected package entry '+name);
      assert(item.name==='LICENSE' || /\.(css|html|js|md|svg|txt)$/.test(name),'Unexpected package file '+name);
      files++;
      bytes+=statSync(name).size;
    }
  }
}
walk(dir);
assert(!existsSync(join(dir,'clubs')));
const assets=readdirSync(join(dir,'assets'));
const chunks=assets.filter(f=>f.endsWith('.js')).map(f=>{
  const contents=readFileSync(join(dir,'assets',f));
  return {file:f,bytes:contents.length,gzip:gzipSync(contents).length};
}).sort((a,b)=>b.bytes-a.bytes);
assert(chunks.some(x=>x.file.startsWith('national-reference-')));
assert(!chunks.some(x=>/^(ClubApp|Competition)-/.test(x.file)), 'Public build includes club UI chunks');
assert.deepEqual(chunks.filter(x=>x.file.includes('.worker-')).map(x=>x.file.split('.worker-')[0]),['timeline']);
for(const source of ['src/club','src/engine/club','src/engine/combinedNational.ts']){
  assert(!existsSync(source),'Private source in release: '+source);
}
for(const {file} of chunks){
  const js=readFileSync(join(dir,'assets',file),'utf8');
  assert(!/projection\.worker|combined\.worker|chronicle_pitch_clubs_enabled|Enable club mode|Club \+ National|\/clubs\/|club-c45|Club timeline/i.test(js),file+' contains a private mode');
}
const html=readFileSync(join(dir,'index.html'),'utf8');
const entry=[...html.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)].map(m=>m[1]);
assert(entry.length>1 && entry.every(f=>assets.includes(f)));
assert(entry.every(f=>!(/ClubApp-|Competition-|projection\.worker-/.test(f))));
const css=entry.filter(f=>f.endsWith('.css')).map(f=>readFileSync(join(dir,'assets',f)));
assert(css.reduce((n,f)=>n+gzipSync(f).length,0)<25000,'Initial CSS exceeded 25 kB gzip');
console.log({files,bytes,entry,largeChunks:chunks.filter(x=>x.bytes>=500000)});
