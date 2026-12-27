import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

// Conservative allowlist: shared/national engine, player data, dependencies,
// build configuration and any unclassified path require the full history audit.
const clubPrefixes=['club-data/','src/club/','src/engine/club/','public/clubs/','public/competition-logos/','research/global-clubs/','research/west/','research/uefa-east/','research/afc-east/','research/afc-west/','research/caf/','research/concacaf/','research/conmebol/','research/club-expansion/','research/db150/'];
const safeFiles=new Set(['STATUS.md','TESTING.md','README.md','src/data/changelog.ts','.github/workflows/deploy.yml','.github/workflows/editions.yml','scripts/nationalBatches.mjs','scripts/releaseSeasonScope.mjs','scripts/releaseSeasonScopeTest.mjs']);
export function classifyPaths(paths){
  return paths.every(p=>safeFiles.has(p)||clubPrefixes.some(prefix=>p.startsWith(prefix))||/^scripts\/(?:club[A-Z]|globalClub|combined[A-Z]|importClub|importGlobalClub)[\w.-]*\.(?:mjs|py)$/.test(p))?'designated':'full';
}
export function scopeForCommits(base,head,cwd=process.cwd()){
  if(!/^[a-f0-9]{40}$/.test(base??'')||!/^[a-f0-9]{40}$/.test(head??''))return 'full';
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']});
  try{
    git('merge-base','--is-ancestor',base,head);
    // Do not hide a national-file deletion or move behind a club-only rename.
    return classifyPaths(git('diff','--no-renames','--name-only','-z',base,head).split('\0').filter(Boolean));
  }catch{return 'full'}
}
export function seasonMatrix(scope){
  assert(['designated','full'].includes(scope),'Invalid national audit scope');
  const shards=scope==='designated'?5:16;
  return {include:Array.from({length:shards},(_,shard)=>({shard,shards,scope}))};
}
export function selectNationalCases(cases,scope,shard,shards){
  assert(['designated','full'].includes(scope),'Invalid national audit scope');
  assert(Number.isInteger(shards)&&Number.isInteger(shard)&&shard>=0&&shard<shards);
  const eligible=scope==='designated'?cases.filter(([,start])=>start>=2026):cases;
  const selected=eligible.filter((_,i)=>i%shards===shard);
  assert(selected.length>0,'Empty national audit shard');
  return selected;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const scope=scopeForCommits(process.argv[2],process.argv[3]);
  console.error('National season audit scope:',scope);
  console.log(JSON.stringify(seasonMatrix(scope)));
}
