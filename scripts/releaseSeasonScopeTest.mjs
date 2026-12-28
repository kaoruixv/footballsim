import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {classifyPaths,scopeForCommits,seasonMatrix,selectNationalCases,verifiedNightlyHistory} from './releaseSeasonScope.mjs';
const cases=JSON.parse(readFileSync(new URL('./nationalCalendars.json',import.meta.url)));
for(const scope of ['full','designated']){
  const matrix=seasonMatrix(scope).include;
  const rows=matrix.flatMap(({shard,shards})=>selectNationalCases(cases,scope,shard,shards));
  const expected=scope==='full'?cases:cases.filter(([,year])=>year>=2026);
  assert.deepEqual(rows.map(([id])=>id).sort(),expected.map(([id])=>id).sort());
  assert.equal(new Set(rows.map(([id])=>id)).size,expected.length);
  assert.equal(rows.reduce((n,[,year])=>n+2031-year,0),scope==='full'?9379:48);
  console.log(scope,rows.length,'cases',matrix.length,'shards');
}
assert.equal(classifyPaths(['src/engine/club/league.ts','src/club/Selection.tsx','club-data/foo.json','research/afc-east/coverage.json','research/db150/manifest.json']),'designated');
for(const file of ['src/engine/nationalRoster.ts','src/data/players.ts','src/save/validate.ts','src/components/StartPage.tsx','package-lock.json','vite.config.ts','unknown','scripts/nationalSeasons.mjs'])assert.equal(classifyPaths(['club-data/foo.json',file]),'full',file);
const dir=mkdtempSync(join(tmpdir(),'footballsim-season-scope-'));
try{
 const git=(...args)=>execFileSync('git',['-c','user.name=QA','-c','user.email=qa@example.invalid',...args],{cwd:dir,encoding:'utf8'}).trim();
 git('init','-q');for(const p of ['src/engine/club','club-data'])mkdirSync(join(dir,p),{recursive:true});
 writeFileSync(join(dir,'src/engine/national.ts'),'original');git('add','.');git('commit','-qm','base');const base=git('rev-parse','HEAD');
 writeFileSync(join(dir,'club-data/a.json'),'{}');git('add','.');git('commit','-qm','club only');const club=git('rev-parse','HEAD');
 assert.equal(scopeForCommits(base,club,dir),'designated');assert.equal(scopeForCommits('',club,dir),'full');assert.equal(scopeForCommits(club,base,dir),'full');
 git('mv','src/engine/national.ts','src/engine/club/national.ts');git('commit','-qm','move shared file');const moved=git('rev-parse','HEAD');assert.equal(scopeForCommits(club,moved,dir),'full');
 writeFileSync(join(dir,'club-data/b.json'),'{}');git('add','.');git('commit','-qm','another club update');const later=git('rev-parse','HEAD');assert.equal(scopeForCommits(moved,later,dir),'designated');assert.equal(scopeForCommits(club,later,dir),'full','a failed prior push must not hide national changes');
}finally{rmSync(dir,{force:true,recursive:true})}
console.log('PASS scope fail-closed, cumulative baseline, rename and exact shard coverage');

const exact='a'.repeat(40);
const nightly={id:123,head_sha:exact,head_branch:'main',event:'schedule',path:'.github/workflows/editions.yml',status:'completed',conclusion:'success'};
const history=Array.from({length:16},(_,i)=>({name:`national-history (${i})`,run_id:123,status:'completed',conclusion:'success',steps:[{name:'Run node scripts/nationalBatches.mjs "$RUNNER_TEMP/fixtures" --scope=full',status:'completed',conclusion:'success'}]}));
assert(verifiedNightlyHistory(nightly,history,exact));
for(const run of [{...nightly,head_sha:'b'.repeat(40)},{...nightly,event:'workflow_dispatch'},{...nightly,head_branch:'feature'},{...nightly,path:'.github/workflows/deploy.yml'},{...nightly,conclusion:'failure'}])assert(!verifiedNightlyHistory(run,history,exact));
for(const jobs of [history.slice(1),[...history.slice(1),history[1]],[...history.slice(1),{...history[0],run_id:124}],[...history.slice(1),{...history[0],conclusion:'skipped'}],[...history.slice(1),{...history[0],steps:[{...history[0].steps[0],conclusion:'skipped'}]}]])assert(!verifiedNightlyHistory(nightly,jobs,exact));
assert(!verifiedNightlyHistory(nightly,null,exact));
console.log('PASS exact nightly evidence, all 16 shards, and fail-closed rejection');
