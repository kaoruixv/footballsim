// The full registry remains the source of truth. Only understood patch changes
// may narrow the release plan; unknown/shared changes fall back to all gates.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {plan} from './qaPlan.mjs';

export const coreChecks=[
  'build','qa-ports','public-package','fixture-replay','replay-dedup-161','club-150-integration','movement-coverage','club-table-insights',
  'club-scoring-saves','club-lightweight','clubMatchBrowser','clubCompetitionBrowser',
  'clubLauncherBrowser','clubUiBrowser','clubBrowser','combined-catalogue',
  'national-shared-session','combined-worker-protocol','historical-club','historical-national',
  'elo-v8-replay-hash','elo-v9-selective-v9','combinedCalendarBrowser','combined-full',
  'international-browser','mobile','performance','full-save-browser'
];
const clubCalendar=['combined-date-parity','temporal-club','temporal-club-effects','temporal-club-calendar','temporal-club-season','temporal-mixed-calendar'];
const impact={
  timeline:['temporal-readers','club-ui','clubLeagueBrowser','club-table-insights','entity-navigation','entity-navigation-browser','continental-views','playback-browser'],
  worker:['match-worker-protocol','match-worker-protocol-jan','temporal-engine','temporal-save',...clubCalendar,'temporal-readers','season-recovery','combined-feature-policies','national-replay','national-browser','timelines-browser','elo-save-archive','elo-v8-legacy-compat'],
  selection:['startup-bulk-jul','startup-bulk-jan','club-ui','club-profiles','club-artwork','opening-fixtures','league-audit','club-geography','global-clubs'],
  profile:['club-ui','club-profiles','profile-travel-browser','entity-navigation','entity-navigation-browser','venue-replay','club-table-insights'],
  match:['temporal-engine','temporal-save',...clubCalendar,'temporal-readers','club-ui','club-scoring','club-scoring-refined','club-match-dynamics','club-match-dynamics-experimental','shared-match-dynamics','playback-browser'],
  artwork:['club-ui','club-artwork','club-artwork-caf','club-artwork-asia-oceania','club-profiles','club-domestic-mexico-profile','entity-navigation-browser'],
  continental:['r5-qualification','r5-regulations','r5-rollover','r5-real-rollover','club-continental','global-club-integration','continental-fifa-integration','global-coefficients','continental-access','continental-views','club-domestic-continental','uefa-linked','global-clubs'],
  uefa:['club-italy-eccellenza-regions-161','club-italy-feeders-161','club-portugal-districts-161','club-spain-feeders-161','club-netherlands-feeders-161','club-austria-161','club-belgium-161','club-portugal-161','club-france-feeders-161','club-depth-west-161','club-domestic-uefa-july','club-uefa-feeder-pools','club-uefa-i5-opening','club-european-playoffs','club-federations','club-federation-followup','club-association-rules','club-oberliga','club-gamma','club-russian-cup','club-domestic-regional','club-geography','r3-registry','r4-reserve-framework','r4-reserve-seasons','club-reserve-rules','reserve-catalogue','club-phase-catalogue','league-engine','league-audit','opening-fixtures'],
  afc:['club-domestic-afc','club-domestic-afc-more','club-afc-i5-more','club-domestic-expansion','opening-fixtures','league-audit','league-engine'],
  caf:['club-domestic-caf','caf-national-160','caf-july-archives-160','caf-angola-cup-160','caf-morocco-cup-160','caf-nigeria-prior-160','caf-rsa-opening-160','caf-tanzania-cup-160','caf-tunisia-cup-160','club-domestic-expansion','opening-fixtures','league-audit','league-engine'],
  north:['club-americas-161','club-domestic-mls','club-domestic-mexico-profile','club-domestic-north-american-cups','club-north-american-cup-continental','club-domestic-expansion','opening-fixtures','league-audit','league-engine'],
  south:['club-americas-161','club-domestic-south','club-domestic-expansion','opening-fixtures','league-audit','league-engine'],
  ofc:['club-domestic-nz','club-domestic-nz-i5','club-domestic-expansion','opening-fixtures','league-audit','league-engine'],
};
const allIds=new Set(plan.map(([id])=>id));
const known=(ids)=>ids.every(id=>allIds.has(id));
const docs=new Set(['README.md','STATUS.md','TESTING.md','PERFORMANCE.md','ARCHITECTURE.md','AGENTS.md','src/data/changelog.ts']);
const policy=new Set(['scripts/qaImpact.mjs','scripts/qaImpactTest.mjs','scripts/qaReceipt.mjs','scripts/qaReceiptTest.mjs','scripts/qaRun.mjs','scripts/qaRunnerTest.mjs','scripts/qaParallelTest.mjs','scripts/qaNightly.mjs','scripts/clubIntegratedBrowserQa.sh','.github/workflows/editions.yml']);
const groupsFor=(path)=>{
  if(path==='scripts/clubStartupBench.mjs')return ['selection'];
  if(path==='scripts/matchActionTransferBench.mjs')return ['worker'];
  if(docs.has(path)||policy.has(path)||['package.json','package-lock.json','scripts/combinedTimelineTransferBench.mjs'].includes(path))return [];
  if(/^src\/club\/(CalendarControls|Competition|CompetitionPins|SeasonTimeline|SeasonActions|StandingsPresentation|ClubBracket|Coefficients|GlobalCoefficients|tableInsights|recentForm|clubShell)\.(tsx?|css)$/.test(path))return ['timeline'];
  if(/^src\/club\/(ClubApp|calendarView|combined\.worker|combinedClient|combinedTransfer|projection\.worker|projectionJob|fixtureSession|nationalUpdate|timelineProgress|editResume|CombinedNationalView)\.(tsx?)$/.test(path))return ['timeline','worker'];
  if(/^src\/club\/(Selection|ClubSettings|LeaguePresets|DeveloperElo|selection)\.(tsx?|css)$/.test(path))return ['selection','timeline'];
  if(/^src\/club\/profiles\//.test(path))return ['profile'];
  if(/^src\/club\/(ClubMatch|ScoreEditor|matchControls)\.(tsx?)$/.test(path))return ['match','timeline'];
  if(/^(?:club-data\/[^/]+\/crests\/|public\/competition-logos\/|research\/artwork152\/)/.test(path)||
    /^(?:src\/data\/(?:clubCrestAliases|competitionArtworkPending|competitionLogos|competitionOrganizerAliases)\.json|src\/club\/Crest\.tsx|src\/components\/CompetitionLogo\.tsx|public\/THIRD-PARTY-NOTICES\.txt|scripts\/(?:clubCrestRendering|releaseCheck)\.mjs)$/.test(path))return ['artwork'];
  // release.json binds catalogue and crest hashes; on its own it is NOT an
  // artwork-only change. The caller must establish that only crest hashes changed.
  if(path==='src/club/release.json')return ['artwork'];
  if(/^src\/engine\/club\/(?:afcDomestic|japanLeagueCup|koreaCup)\.ts$/.test(path))return ['afc','continental'];
  if(/^src\/engine\/club\/(?:algeriaCup(?:-2025)?|cafOpeningShields|cafPools|cafSuperCups|egyptCup|egyptLeagueCup(?:-2025)?|ghanaCup)\.(ts|json)$/.test(path))return ['caf','continental'];
  if(/^src\/engine\/club\/americas[^/]+\.(ts|json)$/.test(path)||/^research\/americas161\//.test(path))return ['north','south','continental'];
  if(/^src\/engine\/club\/(?:mls|northAmerican|northAmericanCupData|northAmericanCups)\.(ts|json)$/.test(path))return ['north','continental'];
  if(/^src\/engine\/club\/(?:south|southCup|southData)\.(ts|json)$/.test(path))return ['south','continental'];
  if(/^src\/engine\/club\/newZealand\.(ts|json)$/.test(path))return ['ofc','continental'];
  if(/^src\/engine\/club\/(?:czechJuly|dutchReserves|estonia|oberliga|oberligaMembers|regionalliga|russianCup(?:-2026-0[17]-01)?)\.(ts|json)$/.test(path))return ['uefa','continental'];
  return null;
};
function full(base,reason){return {mode:'full',base,reason};}
const version=(v)=>/^\d+\.\d+\.\d+$/.test(v??'')?v.split('.').map(Number):null;
export function classifyImpact({base,paths,beforeVersion,afterVersion,packagesUnchanged=true,releaseManifestArtworkOnly=true}){
  const before=version(beforeVersion),after=version(afterVersion);
  if(!base)return full(null,'No origin/main baseline');
  if(!before||!after||before[0]!==after[0]||before[1]!==after[1]||after[2]<before[2])return full(base,'Major/minor version change or unknown version');
  if(!packagesUnchanged)return full(base,'Dependency or package configuration change');
  if(!releaseManifestArtworkOnly)return full(base,'Non-artwork catalogue manifest change');
  if(!known(coreChecks)||!Object.values(impact).every(known))return full(base,'Unrecognised QA registry');
  const required=new Set(coreChecks),groups=new Set();
  for(const path of paths){
    const matched=groupsFor(path);
    if(matched!==null){for(const g of matched)groups.add(g);continue;}
    // Only the owning standalone command is added for a test-only edit.
    // Unknown helpers and package-script changes instead trigger full coverage.
    const direct=plan.filter(([,cmd,file])=>cmd==='node'&&file===path);
    if(direct.length){for(const [id] of direct)required.add(id);continue;}
    return full(base,'Unclassified/shared path: '+path);
  }
  for(const g of groups)for(const id of impact[g])required.add(id);
  return {mode:'impact',base,groups:[...groups].sort(),checks:plan.filter(([id])=>required.has(id)).map(([id])=>id)};
}
const jsonEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function normalizedPackage(value,lock=false){
  const copy=JSON.parse(value);
  delete copy.version;
  if(lock&&copy.packages?.[''])delete copy.packages[''].version;
  return copy;
}
function normalizedManifest(value){
  const copy=JSON.parse(value);
  if(copy.sha256)delete copy.sha256.crests;
  return copy;
}
export function checkoutImpact(cwd=process.cwd()){
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
  let base=null;
  try{
    base=git('rev-parse','--verify','refs/remotes/origin/main^{commit}');
    const head=git('rev-parse','HEAD');
    // Compare the exact two trees, not a merge-base diff: divergent local
    // previews still account for added, removed and reverted published files.
    // The deploy wrapper separately requires remote ancestry and successful baseline.
    const paths=git('diff','--no-renames','--name-only','-z',base,head).split('\0').filter(Boolean);
    const show=(sha,path)=>git('show',sha+':'+path);
    const before=show(base,'package.json'),after=show(head,'package.json');
    const packagesUnchanged=jsonEqual(normalizedPackage(before),normalizedPackage(after))&&
      (!paths.includes('package-lock.json')||jsonEqual(normalizedPackage(show(base,'package-lock.json'),true),normalizedPackage(show(head,'package-lock.json'),true)));
    const releaseManifestArtworkOnly=!paths.includes('src/club/release.json')||
      jsonEqual(normalizedManifest(show(base,'src/club/release.json')),normalizedManifest(show(head,'src/club/release.json')));
    return classifyImpact({base,paths,beforeVersion:JSON.parse(before).version,afterVersion:JSON.parse(after).version,packagesUnchanged,releaseManifestArtworkOnly});
  }catch{return full(base,'Missing or unreadable baseline/package evidence');}
}
export function releaseGates(identity,mode='impact'){
  if(mode==='full'||identity?.releaseScope?.mode!=='impact')return plan;
  const ids=identity.releaseScope.checks;
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length||!known(ids)||!coreChecks.every(id=>ids.includes(id)))
    throw Error('Invalid impact gate plan');
  return plan.filter(([id])=>ids.includes(id));
}
export function nightlyShardPlan(shard,shards){
  if(!Number.isInteger(shard)||!Number.isInteger(shards)||shards<1||shard<0||shard>=shards||shards>plan.length-1)
    throw Error('Invalid nightly shard');
  return [plan[0],...plan.slice(1).filter((_,i)=>i%shards===shard)];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const scope=checkoutImpact();
  console.log(JSON.stringify({...scope,total:scope.mode==='impact'?scope.checks.length:plan.length,fullTotal:plan.length},null,2));
}
