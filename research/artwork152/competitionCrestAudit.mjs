// Run from the worktree root: node research/artwork152/competitionCrestAudit.mjs
// Inspect every 2026 opening competition membership via the real DB loader. No fetches
// leave the worktree; no simulation, catalogue, artwork or save data is modified.
import assert from 'node:assert/strict';
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const anchors=['2026-01-01','2026-07-01'];
const aliases=json('src/data/clubCrestAliases.json');
const held=new Set(json('research/artwork152/local-preview-manifest.json').filter(r=>r.kind==='club'&&!r.publicationCleared).map(r=>r.id));
const root='club-data/c0-18';
// Match vite.config.ts's catalogue projection exactly, rather than auditing the
// raw index (which has no member rows) or potentially stale dist output.
const catalogues=new Map(anchors.map(start=>{
  const index=json(`${root}/${start}/index.json`);
  for(const entry of index.competitions){
    entry.members=Object.values(json(`${root}/${start}/core/${entry.competition}.json`).clubs)
      .sort((a,b)=>(b.elo??0)-(a.elo??0)).map(({id,name,profile})=>({id,name,crest:profile?.crest,identityReview:profile?.identityReview}));
  }
  return [start,index];
}));
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1];
  assert(path&&!path.includes('..'),`Unexpected local asset fetch ${url}`);
  const start=path.match(/^c0-18\/catalogue\/(2026-\d\d-01)\.json$/)?.[1];
  const content=start?JSON.stringify(catalogues.get(start)):await readFile(`club-data/${path}`);
  return new Response(content,{headers:{'Content-Type':'application/json'}});
};
const server=await createServer({logLevel:'silent',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
const countTypes=['explicit','alias','reserveParent','noArt','brokenPath','identityReview'];
const artType=new Set(['explicit','alias','reserveParent']);
const statusOrder={playable:0,feederOnly:1,recordsOnly:2};
const fileCache=new Map();
function existsFile(path){
  if(!fileCache.has(path)){
    try{const s=statSync(path);fileCache.set(path,s.isFile()&&s.size>0)}catch{fileCache.set(path,false)}
  }
  return fileCache.get(path);
}
const report={schema:1,gitHead:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),anchors:{},competitions:[],missing:[],globalPoolIssues:new Map(),limitations:[
  'Opening packs and selectable catalogue membership only, not future simulated promotion, draw, or transfers.',
  'A global continental pack contains a broad candidate pool. Only published opening field and fixture IDs are genuine known participants; future pools are counted separately.',
  'Generated cups with unestablished entrants and loaded roster errors are never labelled complete.',
  'Present means the renderer can resolve a nonempty bundled path, not separate publication-right clearance.'
]};
try{
  const {ClubDatabase,generatedEntries,validClub,databaseVersion}=await server.ssrLoadModule('/src/club/database.ts');
  const {hasFormat,preview}=await server.ssrLoadModule('/src/club/bridge.ts');
  const {isFeederOnly}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts');
  const {reserveIdentity}=await server.ssrLoadModule('/src/engine/club/reserveIdentity.ts');
  const {bundledCrest,crestCandidates,crestIdentityReview}=await server.ssrLoadModule('/src/club/Crest.tsx');
  assert.equal(databaseVersion,'c0-18');
  const db=new ClubDatabase();
  function candidate(id,ext){
    if(!ext&&!id)return {state:'notSpecified'};
    if(!id||!ext)return {state:'notSpecified'};
    const file=`${id}.${ext}`;
    if(!validClub(id)||!['png','svg'].includes(ext))return {state:'invalidPath',file};
    return {state:existsFile(`${root}/crests/${file}`)?'present':'missingFile',file};
  }
  function classify(c){
    const review=crestIdentityReview(c);
    const ext=c.crest??c.profile?.crest;
    const explicit=review&&ext?{state:'identityReviewSuppressed',file:`${c.id}.${ext}`}:candidate(c.id,ext);
    const alt=bundledCrest(c),[aliasId,aliasExt]=alt?.split('.')??[];
    const alias=review&&Object.hasOwn(aliases,c.id)?{state:'identityReviewSuppressed',file:aliases[c.id]}:candidate(aliasId,aliasExt);
    const r=reserveIdentity(c.id);
    const reserve=review&&r?.crest?{state:'identityReviewSuppressed',file:`${r.parent}.${r.crest}`}:candidate(r?.parent,r?.crest);
    let type=explicit.state==='present'?'explicit':alias.state==='present'?'alias':reserve.state==='present'?'reserveParent':review?'identityReview':
      [explicit,alias,reserve].some(x=>['missingFile','invalidPath'].includes(x.state))?'brokenPath':'noArt';
    const chosen=type==='explicit'?explicit.file:type==='alias'?alias.file:type==='reserveParent'?reserve.file:undefined;
    const firstResolved=crestCandidates(c).map(path=>path.split('/').at(-1)).find(file=>existsFile(`${root}/crests/${file}`));
    assert.equal(chosen,firstResolved,`Audit and Crest disagree for ${c.id}`);
    const broken=[['explicit',explicit],['alias',alias],['reserveParent',reserve]].filter(([,v])=>['missingFile','invalidPath'].includes(v.state)).map(([key,v])=>({source:key,...v}));
    // The chosen file may belong to a held parent, not the current club.
    return {id:c.id,name:c.name,type,covered:artType.has(type),identityReview:review,previewOnly:held.has(c.id)||!!chosen&&held.has(chosen.split('.')[0]),chosen,explicit,alias,reserve,broken};
  }
  function summarize(clubs){
    const items=[...new Map(clubs.map(c=>[c.id,c])).values()].map(classify);
    const counts=Object.fromEntries(countTypes.map(t=>[t,items.filter(c=>c.type===t).length]));
    return {total:items.length,covered:items.filter(c=>c.covered).length,previewOnly:items.filter(c=>c.covered&&c.previewOnly).length,identityReviewFlags:items.filter(c=>c.identityReview).length,brokenExplicitPaths:items.filter(c=>['missingFile','invalidPath'].includes(c.explicit.state)).length,brokenAliases:items.filter(c=>['missingFile','invalidPath'].includes(c.alias.state)).length,brokenReservePaths:items.filter(c=>['missingFile','invalidPath'].includes(c.reserve.state)).length,counts,items};
  }
  const thin=({items,...summary})=>summary;
  for(const start of anchors){
    const catalogue=catalogues.get(start);
    const entries=[...new Map([...generatedEntries(start,true),...catalogue.competitions].map(e=>[e.competition,e])).values()];
    const uniqueByCat=new Map();
    const totals={};
    for(const entry of entries){
      const code=entry.competition,category=isFeederOnly(code)?'feederOnly':hasFormat(code,start)?'playable':'recordsOnly';
      const catSummary=summarize(entry.members??[]);
      let loaded,loadError,knownRosterScope='openingMembership',pool;
      try{[loaded]=await db.load(start,{[code]:'background'});}catch(e){loadError=String(e?.message??e);}
      let known=[],modal;
      if(loaded){
        // preview() is what the linked competition modal consumes prior to a
        // simulated edition. For continental pools it exposes all candidates.
        try{modal=summarize(Object.values(preview(loaded,{}).clubs));}
        catch(e){knownRosterScope='modalPreviewError';loadError=String(e?.message??e);}
        if(loaded.global){
          pool=summarize(Object.values(loaded.clubs));
          const ids=new Set([...(loaded.continental?.field??[]),...Object.values(loaded.continental?.games??{}).flatMap(rows=>rows.flatMap(row=>[row[1],row[2]])),...(loaded.continental?.qualifying??[]).flatMap(row=>[row[1],row[2]])]);
          known=[...ids].map(id=>loaded.clubs[id]).filter(Boolean);
          knownRosterScope=known.length?'globalKnownOpeningParticipants':'globalCandidatePoolOnly';
        }else{
          known=Object.values(loaded.clubs);
          if(loaded.status==='generated'||loaded.status==='published_draw'||entry.teams>known.length&&entry.tier===null)knownRosterScope=known.length?'knownEntrantsOnly':'entrantFieldUnestablished';
        }
      }else{
        known=entry.members??[];
        knownRosterScope=known.length?'catalogueMembershipOnly':'unavailable';
      }
      const knownSummary=summarize(known);
      // A loaded pack is the source of truth; an unloaded modal can still show
      // catalogue rows, so diagnose their missing and inconsistent identities.
      const modalItems=modal?.items??catSummary.items;
      const knownIds=new Set(knownSummary.items.map(c=>c.id));
      const scopeForPriority=knownSummary.total?knownSummary:catSummary;
      const complete=knownRosterScope==='openingMembership'&&knownSummary.total>0&&knownSummary.covered===knownSummary.total&&!loadError;
      const row={start,code,title:entry.title,season:entry.season,tier:entry.tier,category,declaredTeams:entry.teams,knownRosterScope,complete,known:thin(knownSummary),catalogue:thin(catSummary),modal:modal?thin(modal):thin(catSummary),...(pool?{globalCandidatePool:thin(pool)}:{}),...(loadError?{loadError}:{})};
      report.competitions.push(row);
      const total=totals[category]??={competitions:0,completeCompetitions:0,openingMembershipCompetitions:0,otherScope:0,clubAppearances:0,coveredAppearances:0,missingAppearances:0,previewOnlyAppearances:0,identityReviewFlags:0,brokenExplicitPaths:0,brokenAliases:0,brokenReservePaths:0,loadErrors:0};
      total.competitions++;if(complete)total.completeCompetitions++;if(knownRosterScope==='openingMembership')total.openingMembershipCompetitions++;else total.otherScope++;
      total.clubAppearances+=knownSummary.total;total.coveredAppearances+=knownSummary.covered;total.missingAppearances+=knownSummary.total-knownSummary.covered;total.previewOnlyAppearances+=knownSummary.previewOnly;total.identityReviewFlags+=knownSummary.identityReviewFlags;total.brokenExplicitPaths+=knownSummary.brokenExplicitPaths;total.brokenAliases+=knownSummary.brokenAliases;total.brokenReservePaths+=knownSummary.brokenReservePaths;if(loadError)total.loadErrors++;
      const unique=uniqueByCat.get(category)??new Map();uniqueByCat.set(category,unique);
      for(const c of knownSummary.items){const old=unique.get(c.id)??{covered:false,missing:false,previewOnly:false};unique.set(c.id,{covered:old.covered||c.covered,missing:old.missing||!c.covered,previewOnly:old.previewOnly||c.previewOnly});}
      const catalogueById=new Map(catSummary.items.map(c=>[c.id,c]));
      const modalById=new Map(modalItems.map(c=>[c.id,c]));
      const allRows=new Map([...catSummary.items,...modalItems,...knownSummary.items].map(c=>[c.id,c]));
      for(const c of allRows.values()){
        const catalogueItem=catalogueById.get(c.id),modalItem=modalById.get(c.id);
        const catalogueMissing=!!catalogueItem&&!catalogueItem.covered,modalMissing=!!modalItem&&!modalItem.covered;
        const issues=(c.broken.length>0||c.identityReview||catalogueMissing||modalMissing||!c.covered);
        if(!issues)continue;
        const issue={start,code,category,knownParticipant:knownIds.has(c.id),catalogueMember:!!catalogueItem,modalMember:!!modalItem,catalogueMissing,modalMissing,knownScope:knownRosterScope,competitionMissing:scopeForPriority.total-scopeForPriority.covered,...c};
        if(pool&&!issue.knownParticipant){
          // Continental candidate pools overlap across competitions. Report their
          // identities once per anchor, retaining the affected competition codes.
          const key=start+'|'+c.id,old=report.globalPoolIssues.get(key);
          if(old){old.codes.add(code);old.catalogueMissing ||= catalogueMissing;old.modalMissing ||= modalMissing;}
          else report.globalPoolIssues.set(key,{...issue,codes:new Set([code])});
        }else report.missing.push(issue);
      }
    }
    for(const [category,unique] of uniqueByCat){const values=[...unique.values()];totals[category].distinctClubIds=values.length;totals[category].distinctCovered=values.filter(x=>x.covered).length;totals[category].distinctMissing=values.filter(x=>!x.covered).length;totals[category].distinctInconsistent=values.filter(x=>x.covered&&x.missing).length;}
    report.anchors[start]=totals;
  }
  const sortPriority=(a,b)=>statusOrder[a.category]-statusOrder[b.category]||Number(!a.knownParticipant)-Number(!b.knownParticipant)||a.competitionMissing-b.competitionMissing||a.code.localeCompare(b.code)||a.start.localeCompare(b.start)||a.name.localeCompare(b.name);
  report.missing.sort(sortPriority);
  report.competitions.sort((a,b)=>statusOrder[a.category]-statusOrder[b.category]||Number(a.complete)-Number(b.complete)||(a.known.total-a.known.covered)-(b.known.total-b.known.covered)||a.code.localeCompare(b.code)||a.start.localeCompare(b.start));
  db.close();
} finally {globalThis.fetch=originalFetch;await server.close()}
const csvEscape=value=>{let s=String(value??'');return /[",\n\r]/.test(s)?`"${s.replaceAll('"','""')}"`:s};
const csv=(headers,rows)=>[headers.join(','),...rows.map(row=>row.map(csvEscape).join(','))].join('\n')+'\n';
const compHead=['start','code','category','title','season','tier','declaredTeams','knownRosterScope','complete','knownTotal','knownCovered','knownMissing','knownPreviewOnly','explicit','alias','reserveParent','noArt','brokenPath','identityReview','identityReviewFlags','brokenExplicitPaths','brokenAliases','brokenReservePaths','catalogueTotal','catalogueCovered','modalTotal','modalCovered','modalMissing','globalCandidatePoolTotal','loadError'];
writeFileSync('research/artwork152/competition-crest-coverage.csv',csv(compHead,report.competitions.map(r=>[r.start,r.code,r.category,r.title,r.season,r.tier,r.declaredTeams,r.knownRosterScope,r.complete,r.known.total,r.known.covered,r.known.total-r.known.covered,r.known.previewOnly,...countTypes.map(t=>r.known.counts[t]),r.known.identityReviewFlags,r.known.brokenExplicitPaths,r.known.brokenAliases,r.known.brokenReservePaths,r.catalogue.total,r.catalogue.covered,r.modal.total,r.modal.covered,r.modal.total-r.modal.covered,r.globalCandidatePool?.total,r.loadError])));
const missingHead=['start','code','category','knownParticipant','knownScope','competitionMissing','id','name','type','covered','identityReview','catalogueMember','modalMember','catalogueMissing','modalMissing','previewOnly','chosen','explicitState','explicitFile','aliasState','aliasFile','reserveState','reserveFile'];
writeFileSync('research/artwork152/competition-crest-missing.csv',csv(missingHead,report.missing.map(r=>[r.start,r.code,r.category,r.knownParticipant,r.knownScope,r.competitionMissing,r.id,r.name,r.type,r.covered,r.identityReview,r.catalogueMember,r.modalMember,r.catalogueMissing,r.modalMissing,r.previewOnly,r.chosen,r.explicit.state,r.explicit.file,r.alias.state,r.alias.file,r.reserve.state,r.reserve.file])));
const globalPoolHead=['start','candidateCompetitionCodes','id','name','type','covered','identityReview','catalogueMember','modalMember','catalogueMissing','modalMissing','previewOnly','chosen','explicitState','explicitFile','aliasState','aliasFile','reserveState','reserveFile'];
const globalPoolRows=[...report.globalPoolIssues.values()].sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name));
writeFileSync('research/artwork152/competition-crest-global-pool-missing.csv',csv(globalPoolHead,globalPoolRows.map(r=>[r.start,[...r.codes].sort().join(';'),r.id,r.name,r.type,r.covered,r.identityReview,r.catalogueMember,r.modalMember,r.catalogueMissing,r.modalMissing,r.previewOnly,r.chosen,r.explicit.state,r.explicit.file,r.alias.state,r.alias.file,r.reserve.state,r.reserve.file])));
console.log(JSON.stringify({gitHead:report.gitHead,anchors:report.anchors,reportedIssues:report.missing.length,globalCandidatePoolIssueIdsPerAnchor:globalPoolRows.length,limitations:report.limitations,BLR2:report.competitions.filter(r=>r.code==='BLR.2'),BLR2Missing:report.missing.filter(r=>r.code==='BLR.2'&&!r.covered).map(({start,id,name,type})=>({start,id,name,type}))},null,2));
