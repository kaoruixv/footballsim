import {clubBulkData} from './clubBulkData.mjs';
import {checkProfileAssets} from './checkProfileAssets.mjs'
// Run after the public build, including on a checkout with private data present.
import assert from 'node:assert/strict';
import release from '../src/club/release.json' with {type:'json'};
import {readdirSync,readFileSync,statSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadPrivateArtwork,markerName} from './privateCompetitionArtwork.mjs';
import {gzipSync} from 'node:zlib';
import baseLogos from '../src/data/competitionLogos.json' with {type:'json'};
import previewArtwork from '../research/artwork152/local-preview-manifest.json' with {type:'json'};
import supersededQuarantine from '../research/artwork152/superseded-club-crest-quarantine.json' with {type:'json'};

const args=process.argv.slice(2);
const localPreview=args.includes('--local-artwork-preview');
assert(!localPreview||!process.env.CI,'Local artwork preview is not allowed in CI');
const privateArgs=args.filter(arg=>arg.startsWith('--private-competition-manifest='));
assert(privateArgs.length<=1,'Duplicate private manifest argument');
assert(!privateArgs.length||localPreview,'Private competition artwork requires explicit local preview mode');
const privateArt=privateArgs.length?loadPrivateArtwork(process.cwd(),privateArgs[0].slice('--private-competition-manifest='.length)):null;
const logos=privateArt?.logos??baseLogos;
const positional=args.filter(arg=>arg!=='--local-artwork-preview'&&!arg.startsWith('--private-competition-manifest='));
assert(positional.length<=1&&!positional.some(arg=>arg.startsWith('--')),'Unexpected release check arguments');
const dir=positional[0]??'dist';
const top=['THIRD-PARTY-NOTICES.txt','assets','boundaries','club-profiles','clubs','competition-logos','flags','index.html','national-rosters.txt'];
if(privateArt){
  assert.equal(resolve(dir),resolve('dist-private'),'Private preview must not use the normal public dist');
  top.push(markerName);top.sort();
  assert.equal(readFileSync(join(dir,markerName),'utf8'),privateArt.marker,'Private preview marker mismatch');
}
assert.deepEqual(readdirSync(dir).sort(),top,'Unexpected public package contents');
// A withheld image must not leak into a public build under a different filename.
const heldHashes=new Set(previewArtwork.filter(row=>row.publicationCleared!==true&&row.reviewAdvisory!==true).map(row=>row.sha256).concat(supersededQuarantine.map(row=>row.old.sha256)));
let files=0,bytes=0;
function walk(path){
  for(const item of readdirSync(path,{withFileTypes:true})){
    const name=join(path,item.name);
    if(item.isDirectory()) walk(name);
    else {
      assert(item.isFile(),'Unexpected package entry '+name);
      assert(name.startsWith(join(dir,'club-profiles')+'/') || name.startsWith(join(dir,'clubs')+'/') || name.startsWith(join(dir,'competition-logos')+'/') ? /\.(json|svg|png)$/.test(name) : item.name==='LICENSE' || /\.(css|html|js|md|svg|txt)$/.test(name),'Unexpected package file '+name);
      if(!localPreview && /\.(png|svg|jpe?g|webp|gif|ico)$/i.test(name)){
        const digest=createHash('sha256').update(readFileSync(name)).digest('hex');
        assert(!heldHashes.has(digest),'Held artwork bytes in public package: '+name);
      }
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
assert.deepEqual(readdirSync(root).sort(),['2026-01-01','2026-07-01','bulk','catalogue','crests','real-rosters','slices']);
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
assert.deepEqual(readdirSync(join(root,'bulk')).sort(),['2026-01-01','2026-07-01']);
for(const start of ['2026-01-01','2026-07-01']){
  assert.deepEqual(readdirSync(join(root,'bulk',start)).sort(),['core.json','slices.json']);
  for(const kind of ['core','slices'])assert.equal(readFileSync(join(root,'bulk',start,kind+'.json'),'utf8'),clubBulkData(join('club-data',release.version),start,kind),'Bulk data differs from canonical source');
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
    for(const {id,name,crest,identityReview} of members){
      assert.equal(pack.clubs[id].name,name);
      assert.equal(identityReview,pack.clubs[id].profile?.identityReview,competition+' catalogue identity review '+id);
      if(crest)assert(statSync(join(root,'crests',id+'.'+crest)).size>0);
    }
  }
}
// Profile-only assets are intentionally independent of versioned simulation packs.
checkProfileAssets(dir);
const assets=readdirSync(join(dir,'assets'));
const privateLeagueRows=['startResults','extraLeagueScores','extraLeagueScoresV3','extraLeagueScoresV4','extraLeagueScoresV5','extraLeagueScoresV6','extraLeagueScoresV7','splitLeagueScoresV3'].flatMap(name=>
  Object.values(JSON.parse(readFileSync('src/engine/club/'+name+'.json','utf8'))).flat())
const leagueMarker=([day,home,away,hg,ag])=>[day,home,away,hg,ag].join(',')
const openLeagueRows=new Set(['publicLeagueScores','publicLeagueScoresV4','publicLeagueScoresV5','calendarResults'].flatMap(name=>
  Object.values(JSON.parse(readFileSync('src/engine/club/'+name+'.json','utf8'))).flat().map(leagueMarker)))
// Look for private-only results in main and worker chunks. Rollup can quote
// JSON keys differently or use single-quoted strings.
// Match the complete score row, not just the pairing: a private correction
// may share a date and clubs with a different public result.
const privateMarkers=new Set(privateLeagueRows.map(leagueMarker).filter(key=>!openLeagueRows.has(key)))
const chunks=assets.filter(f=>f.endsWith('.js')).map(f=>{
  const contents=readFileSync(join(dir,'assets',f));
  assert(!contents.includes('Developer mode: Club Elo inspector')&&!contents.includes('Search developer club Elo'),'Developer UI leaked in '+f);
  const bundle=contents.toString().replace(/['"\s]/g,'')
  for(const [key] of bundle.matchAll(/\d{4}-\d{2}-\d{2},[^,\[\]]+,[^,\[\]]+,\d+,\d+(?=[,\]])/g)){
    assert(!privateMarkers.has(key),'Private result in '+f)
  }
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
const built=await import(pathToFileURL(resolve(dir,'assets',selections[0])).href);
assert(built.default===source,'Deferred selection evidence differs from source');
const initialGzip=chunks.filter(c=>entry.includes(c.file)).reduce((sum,c)=>sum+c.gzip,0);
assert(initialGzip>0 && initialGzip<=1873284*.75,'Initial JS exceeds the browser budget');
assert(entry.every(f=>!(/ClubApp-|ClubProfile-|Competition-|projection\.worker-/.test(f))));
const css=entry.filter(f=>f.endsWith('.css')).map(f=>readFileSync(join(dir,'assets',f)));
assert(css.reduce((n,f)=>n+gzipSync(f).length,0)<25000,'Initial CSS exceeded 25 kB gzip');
// Artwork review findings are advisory for standard packages, including CI.
// Integrity checks and the separate private-build isolation are still mandatory.
const pendingReview=[];
for(const row of previewArtwork){
  const file=row.target.startsWith('public/')?join(dir,row.target.slice('public/'.length)):
    join(dir,'clubs',release.version,'crests',row.target.split('/').at(-1));
  if(!existsSync(file))continue;
  assert.equal(sha256(readFileSync(file)).toString('hex'),row.sha256,'Preview artwork hash '+row.id);
  if(row.publicationCleared!==true||!row.reviewedBy||!row.reviewedAt||!row.reviewNotes)pendingReview.push(row.id);
}
if(privateArt){
  const bundledNames=new Set(chunks.flatMap(chunk=>readFileSync(join(dir,'assets',chunk.file),'utf8').match(/private-[a-z0-9-]+\.png/g)??[]));
  for(const row of privateArt.activeRows){
    assert.equal(sha256(readFileSync(join(logoDir,row.file))).toString('hex'),row.sha256,'Private competition artwork '+row.code);
    pendingReview.push(row.code);
    assert(bundledNames.has(row.file),'Private mapping missing from built JS '+row.code);
  }
  assert(html.includes('noindex,nofollow'),'Private preview must be marked noindex');
  assert(!html.includes('googletagmanager.com/gtm.js'),'Private preview should not load analytics');
}
console.log({files,bytes,entry,largeChunks:chunks.filter(x=>x.bytes>=500000)});
if(pendingReview.length){
  const prefix=localPreview?'LOCAL PREVIEW ONLY — ':'';
  console.warn(`${prefix}Artwork review advisory: ${pendingReview.length} bundled marks have unresolved publication review/documentation; this does not establish redistribution permission.`);
}
