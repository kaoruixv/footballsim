import {playableAmericas161,projectedOpeningCode161} from '../engine/club/americas161Codes'
import {cafNational160Entries,cafNational160Clubs,isCafNational160} from '../engine/club/cafNational160'
import {koreanCupAmateurs} from '../engine/club/koreaCup'
import {algeriaCupCode,algeriaCupClubs} from '../engine/club/algeriaCup'
import {ghanaCupCode,ghanaCupAmateurs} from '../engine/club/ghanaCup'
import russianJanuary from '../engine/club/russianCup-2026-01-01.json'
import russianJuly from '../engine/club/russianCup-2026-07-01.json'
import {reconcileRussianCup,russianRegions} from './russianPyramidCup'
import {validRoles} from '../engine/roleAssignment'
import {starts, type Squad, type Catalogue, type Club, type Evidence, type Pack, type Settings, type Start, type Score} from './contract';

import {openingPacks,cupRelease,publishedCup} from './opening'
import release from './release.json';

import {cupEntries} from '../engine/club'
import {afcCupEntries} from '../engine/club/cups'
import {cafCupEntries} from '../engine/club/specialCups'
import {malaysiaEntrants} from '../engine/club/malaysiaCup'
import {federationGuests} from '../engine/club/spanishFederation160'
import {stateEntries,stateGuests} from '../engine/club/germanStates160'
import {finnishGuests} from '../engine/club/finnish160'
import {juniorGuests} from '../engine/club/irishJunior160'
import {australiaGuests} from '../engine/club/australia160'
import {vaseGuests} from '../engine/club/faVase160'
import {intermediateGuests} from '../engine/club/irishIntermediate160'
import {smallCupGuests} from '../engine/club/estoniaSmallCup'
import {amateurArchiveClubs} from '../engine/club/amateurFinals160'
import {thaiCupEntrants} from '../engine/club/southeast160'
import {registryEntries} from '../engine/club/registryRules'
import {cups,season,continental} from '../engine/club/global/catalogue'
import {isGlobal} from '../engine/club/global/qualification'
import {southCups} from '../engine/club/southData'
import {expansionEntries,expansionAssociations,expansionPack,isExpansionLeague,isExpansionClubId} from '../engine/club/domesticExpansion'

import {northAmericanCupEntries,northAmericanCupPack,northAmericanCupRule} from '../engine/club/northAmericanCupData'

export const databaseVersion = release.version;
export const previousDatabase = (version:string) => Object.hasOwn(release.previous,version);
export const rosterDatabase = (version:string) => version===databaseVersion || previousDatabase(version);
export const supportsDatabase = (version:string) => rosterDatabase(version) || Object.hasOwn(release.legacy,version);

// The July research catalogue has no published FA Cup draw. A selectable
// definition keeps generated fixtures separate from historical evidence.
export const julyCup = {
  competition:'ENG.FA',season:'2026-27',title:'FA Cup',tier:null,status:'generated',
  teams:0,results:0,elo:0,ties:0
} as const;
const russianPack=(start:Start)=>(start===starts[0]?russianJanuary:russianJuly) as unknown as Pack;
export function generatedEntries(start:Start,expanded=false) {
  return [...cupTemplates(start,expanded).map(e=>{
    if(e.competition==='RUS.Cup'){const p=russianPack(start);return {...e,status:p.status,teams:start===starts[0]?20:102,results:p.results.length}}
    const draw=cupRelease(start,e.competition);
    return draw?{...e,status:'published_draw' as const,teams:draw.games.length*2,ties:draw.games.length}:e;
  }),...globalEntries(start),...(expanded?[...expansionEntries(start),...northAmericanCupEntries(start)]:[])];
}
function globalEntries(_start:Start){return [
  ...Object.entries(cups).map(([competition,[title,teams]])=>({competition,season:season(competition,2026),title,tier:null,status:'retrospective_membership_only' as const,teams,results:0,elo:0,ties:0})),
  {competition:'FIFA.ic',season:'2026',title:'FIFA Intercontinental Cup',tier:null,status:'retrospective_membership_only' as const,teams:6,results:0,elo:0,ties:0},
  {competition:'FIFA.cwc',season:'2029',title:'FIFA Club World Cup',tier:null,status:'retrospective_membership_only' as const,teams:32,results:0,elo:0,ties:0}
]}
async function globalPack(start:Start,code:string):Promise<Pack>{
  const {competition,season,title,tier,status}=globalEntries(start).find(e=>e.competition===code)!;
  const {globalClubs,globalSnapshot}=await import('../engine/club/global/registry');
  const clubs=globalClubs(start);
  const anchor=continental(code)?(await import('../engine/club/global/opening')).opening(code,start,clubs):undefined;
  return {competition,season,title,tier,status,start,releaseReady:false,source:'simulation',rules:{},clubs,results:[],details:[],estimates:Object.fromEntries(Object.values(clubs).map(c=>[c.id,c.estimate!])),global:globalSnapshot(start),...(anchor?{continental:anchor}:{})};
}
function cupTemplates(start:Start,expanded=false) {
  return [...cupEntries(start,expanded), ...(expanded?[...registryEntries(start),...cafNational160Entries(start),...afcCupEntries(start),...cafCupEntries(start),...southCups]:[]), ...(start==='2026-07-01'?[julyCup]:[])];
}
function generatedCup(start:Start, code:string):Pack | undefined {
  if(code==='RUS.Cup')return structuredClone(russianPack(start));
  const entry=cupTemplates(start,true).find(e=>e.competition===code);
  if (!entry) return;
  const {competition,season,title,tier,status}=entry;
  const clubs:Record<string,Club>=isCafNational160(code,start)?cafNational160Clubs(code,start):
    Object.hasOwn(stateEntries,code)?stateGuests(code,start):
    code==='FIN.RegionsCup'||code==='FIN.RootsCup'?finnishGuests(code,start):
    code==='NIR.JuniorCup'?juniorGuests(start):
    code==='AUS.Cup'?australiaGuests(start):
    code==='ENG.FAVase'?vaseGuests(start):
    code==='NIR.IntermediateCup'?intermediateGuests():
    code==='EST.SmallCup'?smallCupGuests():
    code==='ESP.FederacionCup'?federationGuests(start):
    code===ghanaCupCode?structuredClone(ghanaCupAmateurs):
    code===algeriaCupCode?structuredClone(algeriaCupClubs):
    code==='KOR.Cup'?koreanCupAmateurs():
    code==='MAS.Cup'?malaysiaEntrants():
    code==='THA.Cup'||code==='THA.LeagueCup'?thaiCupEntrants(code==='THA.LeagueCup'):amateurArchiveClubs(code,start);
  return {competition,season,title,tier,status,start,releaseReady:false,
    source:'simulation',rules:start==='2026-07-01'&&code==='ITA.Supercup'?{singleFinal2026:true}:
      start==='2026-07-01'&&code==='GER.Cup'?{dfbJuneDraw:true}:{},clubs,results:[],estimates:Object.fromEntries(Object.values(clubs).filter(c=>c.estimate!==undefined).map(c=>[c.id,c.estimate!])),details:[]};
}

// Only the selected, same-start packs may supply observations for clubs
// that moved divisions or entered a cup after the opening draw.
export function evidenceIndex(pack:Pack, packs:Pack[]):Pick<Pack,'competition'|'start'|'details'> {
  const details = new Set(packs.filter(p=>p.start===pack.start).flatMap(p=>p.details));
  return {competition:pack.competition,start:pack.start,details:[...details]};
}

export const validCode = (code:string) => /^[A-Z]{3,4}(?:\.[\w-]+)+$/.test(code);
export const validClub = (id:string) => /^[a-f0-9]{20}$/.test(id) || isExpansionClubId(id);
export const validDate = (d:string) => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d))
  && new Date(d).toISOString().slice(0,10) === d;
export const validScore = (s:Score) => [s.hg,s.ag].every(n=>Number.isSafeInteger(n) && n>=0 && n<=99);

export function check(value:unknown, message='Invalid club data.'): asserts value {
  if (!value) throw new Error(message);
}

function validateProfile(c:Club,start:Start) {
  const info=c.profile;
  if(!info) return;
  check(typeof info==='object' && (!info.identityReview || !info.crest));
  if(info.simulationSeed!==undefined) check(info.seedMethod==='tier_prior_only' || info.seedMethod==='results_adjusted_prior');
  check(!info.crest || info.crest==='png' || info.crest==='svg');
  check(!info.squad || info.squad==='senior' || info.squad==='reference');
  for(const value of [info.datedScaleEstimate,info.seasonScaleEstimate,info.simulationSeed]) {
    if(value!==undefined) check(c.elo===null && Number.isFinite(value));
  }
  if(info.elofootballNative!==undefined || info.datedScaleEstimate!==undefined || info.elofootballDate) {
    check(Number.isFinite(info.elofootballNative) && info.elofootballDate &&
      validDate(info.elofootballDate) && info.elofootballDate<start);
  }
}

export function validateSquad(data:Squad,start:Start,club:string) {
  check(starts.includes(start) && validClub(club) && data.start===start && data.club===club &&
    (data.seniorRegistrations || data.gameDatabase));
  if(data.seniorRegistrations) check(data.seniorRegistrations.date===
    (start==='2026-01-01'?'2025-09-12':'2026-02-05'));
  if(data.gameDatabase) check(data.gameDatabase.date==='2025-09-19');
  for(const list of [data.seniorRegistrations,data.gameDatabase]) {
    if(list) check(validDate(list.date) && list.date<start && list.source && list.players.length &&
      list.players.every(p=>p.player.trim()), 'Invalid or out-of-period squad list.');
  }
  const ids=new Set<string>();
  for(const p of data.gameDatabase?.players??[]) {
    check(typeof p.id==='string' && /^\d+$/.test(p.id) && !ids.has(p.id) &&
      validDate(p.birthDate) && p.birthDate<data.gameDatabase!.date);
    ids.add(p.id);
  }
  for(const p of data.seniorRegistrations?.players??[]) check(typeof p.homegrown==='boolean');
  return data;
}

export function validatePack(p:Pack, start:Start, code:string) {
  check(starts.includes(start) && p.start===start && p.competition===code && validCode(code) &&
    p.releaseReady===false && /^\d{4}(-\d\d)?$/.test(p.season) && !!p.title);
  if(p.status==='generated'){
    const expected=generatedCup(start,code);
    check(expected?.season===p.season && p.source==='simulation' && !p.results.length && !p.ties?.length && !p.standings &&
      Object.keys(p.clubs).length===Object.keys(expected.clubs).length &&
      (!isCafNational160(code,start)&&!Object.hasOwn(stateEntries,code)&&code!=='FIN.RegionsCup'&&code!=='FIN.RootsCup'&&code!=='NIR.JuniorCup'&&code!=='AUS.Cup'&&code!=='ENG.FAVase'&&code!=='NIR.IntermediateCup'&&code!=='EST.SmallCup'&&code!=='HUN.AmateurCup'&&code!=='MLT.NationalCup'&&code!=='ESP.FederacionCup'&&code!==ghanaCupCode&&code!==algeriaCupCode&&code!=='MAS.Cup'&&code!=='THA.Cup'&&code!=='THA.LeagueCup'||JSON.stringify(p.clubs)===JSON.stringify(expected.clubs)) &&
      Object.entries(p.clubs).every(([id,c])=>expected.clubs[id]?.name===c.name&&expected.clubs[id]?.association===c.association&&c.elo===null&&p.estimates[id]===expected.estimates[id]));
  }
  if(isGlobal(code)){
    check(p.global?.version==='global-v1'&&p.global.start===start&&p.source==='simulation'&&!p.results.length&&!p.scheduled?.length&&
      (continental(code)?!!p.continental&&Object.keys(p.global.confederations).every(id=>Object.hasOwn(p.clubs,id)):Object.keys(p.clubs).length===Object.keys(p.global.confederations).length)&&p.global.qualifications.every(q=>validDate(q.known_by)&&q.known_by<=start&&Object.hasOwn(p.clubs,q.club_id)),
      'Invalid global snapshot');
  }
  const ids = new Set<string>();
  const member = (id:string) => validClub(id) && Object.hasOwn(p.clubs,id);
  for (const [id,c] of Object.entries(p.clubs)) {
    check(validClub(id) && c.id===id && !!c.name);
    if(isGlobal(code))check(c.elo===null&&c.globalRating?.status==='estimated'&&c.globalRating.asOf===start&&c.globalRating.model==='participation-prior-v1'&&c.globalRating.confidence==='low'&&Array.isArray(c.globalRating.sourceIds),'Invalid global rating provenance');
    validateProfile(c,start);
    if(c.profile) check(p.estimates[id]===(c.profile.datedScaleEstimate ??
      c.profile.seasonScaleEstimate ?? c.profile.simulationSeed));
    if (c.elo!==null) {
      check(Number.isFinite(c.elo) && c.eloDate && validDate(c.eloDate) &&
        (c.eloSource==='clubelo_previous_close' && c.eloDate<start ||
         c.eloSource==='archive_snapshot' && c.eloDate===start));
    }
  }
  for (const [id,estimate] of Object.entries(p.estimates)) {
    check(member(id) && p.clubs[id].elo===null && Number.isFinite(estimate));
  }
  check(p.details.every(member) && new Set(p.details).size===p.details.length);
  const totals=new Map(Object.keys(p.clubs).map(id=>[id,{played:0,won:0,drawn:0,gf:0,ga:0}]));
  function count(id:string,gf:number,ga:number) {
    const row=totals.get(id)!;
    row.played++;
    row.won+=Number(gf>ga);
    row.drawn+=Number(gf===ga);
    row.gf+=gf;
    row.ga+=ga;
  }
  for (const r of p.results) {
    check(validDate(r.date) && r.date<start, 'Rejected historical result on or after the start date.');
    check(member(r.home) && member(r.away) && r.home!==r.away && validScore(r)
      && typeof r.counts==='boolean' && validClub(r.id) && !ids.has(r.id));
    ids.add(r.id);
    if (r.counts) {
      count(r.home,r.hg,r.ag);
      count(r.away,r.ag,r.hg);
    }
  }
  // Both Irish divisions play four legs. Each ordered pair must occur twice
  // across the frozen results and the outstanding schedule combined.
  const visits=code==='IRL.1'||code==='IRL.2'?2:1;
  const fixtures=new Map<string,number>();
  function countPair(home:string,away:string){
    const key=home+'/'+away;
    const count=(fixtures.get(key)??0)+1;
    check(count<=visits,'Duplicate opening fixture.');
    fixtures.set(key,count);
  }
  if(p.opening)for(const r of p.results)if(r.counts)countPair(r.home,r.away);
  const bookings=new Set<string>();
  const rounds=new Set<string>();
  for (const g of p.scheduled??[]) {
    if(p.opening){
      check(g.home!==g.away&&Number.isSafeInteger(g.round)&&g.round>0,'Duplicate or invalid opening fixture.');
      countPair(g.home,g.away);
      for(const id of [g.home,g.away]){
        check(!bookings.has(g.date+'/'+id),'Duplicate opening date.');
        bookings.add(g.date+'/'+id);
        if(p.tier){
          check(!rounds.has(g.round+'/'+id),'Duplicate opening round.');
          rounds.add(g.round+'/'+id);
        }
      }
    }
    check(validDate(g.date) && g.date>=start && member(g.home) && member(g.away) &&
      Object.keys(g).every(k=>['home','away','date','round'].includes(k)), 'Invalid future fixture.');
  }
  if(p.opening){
    const size=Object.keys(p.clubs).length;
    check(p.opening.sources?.length&&p.opening.sources.every(url=>typeof url==='string'&&url.startsWith('https://')));
    check((p.fixtureRevision==='r2-v1'||p.fixtureRevision==='r2-v2')&&Array.isArray(p.opening.provisional)&&p.opening.provisional.every(k=>fixtures.has(k)));
    if(p.opening.postponed){
      const {home,away,round}=p.opening.postponed;
      check(member(home)&&member(away)&&home!==away&&Number.isSafeInteger(round)&&round>0&&!fixtures.has(home+'/'+away));
      countPair(home,away);
    }
    if(p.tier)check(fixtures.size===size*(size-1)&&[...fixtures.values()].every(n=>n===visits),'Incomplete published season.');
    else {
      check(p.ties?.length&&p.scheduled?.length===p.ties.length*(code==='ENG.EFL'?2:1));
      for(const pair of p.ties){
        check(Array.isArray(pair)&&fixtures.has(pair[0]+'/'+pair[1]));
        if(code==='ENG.EFL')check(fixtures.has(pair[1]+'/'+pair[0]));
      }
    }
  }
  for (const pair of p.remainingPairs??[]) check(pair.length===2 && pair.every(member));
  if (p.drawn) check(validDate(p.drawn) && p.drawn<start);
  for (const d of p.deductions??[]) check(member(d.club) && validDate(d.knownBy) && d.knownBy<start && Number.isInteger(d.delta));
  for (const tie of p.ties??[]) {
    if (Array.isArray(tie)) {
      check(tie.length===2 && tie.every(member));
      continue;
    }
    const draw=tie as {drawn?:string; first:unknown; second:unknown; id:string};
    check(draw.id && (!draw.drawn || validDate(draw.drawn) && draw.drawn<start));
    check(Object.keys(draw).every(k=>['id','round','path','drawn','loserTo','first','second'].includes(k)));
    for (const slot of [draw.first,draw.second]) {
      const s=slot as {club?:string; tie?:string; take?:string};
      check(s.club?member(s.club):s.tie && (s.take==='winner'||s.take==='loser'));
    }
  }
  if (p.status==='retrospective_membership_only') check(!p.results.length && !p.standings);
  if (p.standings) {
    check(p.results.length && Object.keys(p.standings).length===Object.keys(p.clubs).length);
    for (const [id,row] of Object.entries(p.standings)) {
      const sum=totals.get(id);
      check(sum && row.played===sum.played && row.won===sum.won && row.drawn===sum.drawn &&
        row.lost===sum.played-sum.won-sum.drawn && row.gf===sum.gf && row.ga===sum.ga &&
        row.gd===sum.gf-sum.ga && Number.isInteger(row.adjustment) && row.points===3*sum.won+sum.drawn+row.adjustment,
        'Standings disagree with recorded results in '+code);
    }
  }
  return p;
}

// Bound in-flight downloads and parsing for both packs and roster slices.
// Return results in selection order even if responses arrive out of order.
async function loadSelected<T>(codes:string[],load:(code:string)=>Promise<T>) {
  const items:T[]=[];
  let cursor=0;
  async function next(){
    while(cursor<codes.length){
      const i=cursor++;
      try { items[i]=await load(codes[i]); }
      catch(error){cursor=codes.length;throw error;}
    }
  }
  await Promise.all(Array.from({length:Math.min(8,codes.length)},next));
  return items;
}

// One instance per open club workspace. No eager glob, prefetch or global pack cache.
export class ClubDatabase {
  private abort = new AbortController();
  private cache=new Map<string,Promise<unknown>>();
  close() { this.abort.abort(); this.cache.clear() }

  // Keep only validated catalogue and detail responses. Timelines own their core packs.
  private async cached<T>(key:string, load:()=>Promise<T>, retain=true):Promise<T> {
    this.abort.signal.throwIfAborted();
    let entry=this.cache.get(key) as Promise<T>|undefined;
    if(!entry) {
      entry=load();
      this.cache.set(key,entry);
      if(this.cache.size>32) this.cache.delete(this.cache.keys().next().value!);
    }
    try { return await entry }
    catch(error) {
      if(this.cache.get(key)===entry) this.cache.delete(key);
      throw error;
    } finally {
      if(!retain&&this.cache.get(key)===entry)this.cache.delete(key);
    }
  }
  async squad(start:Start,club:Club,competition:string,settings:Settings,version=databaseVersion) {
    check(settings[competition]==='detailed' && validClub(club.id) && club.profile?.squad,
      'No dated squad for this club.');
    return this.profileSquad(start,club,version);
  }
  // Explicit on-demand profile read; does not change simulation detail levels.
  async profileSquad(start:Start,club:Pick<Club,'id'|'profile'>,version=databaseVersion) {
    check(validClub(club.id)&&club.profile?.squad,'No dated squad for this club.');
    const path='squad/'+club.id;
    return this.cached(version+'/'+start+'/'+path,async()=>{
      const data=validateSquad(await this.json<Squad>(start,path,version),start,club.id);
      check(!!data.seniorRegistrations===(club.profile?.squad==='senior'));
      return data;
    });
  }
  private async json<T>(start:Start, path:string, version=databaseVersion):Promise<T> {
    check(starts.includes(start), 'Unsupported club start date.');
    check(supportsDatabase(version));
    const prefix=rosterDatabase(version)?'':'legacy/'+version+'/';
    const root=previousDatabase(version)?version:databaseVersion;
    const file=path==='index'&&version===databaseVersion
      ?'catalogue/'+start:prefix+start+'/'+path;
    const res = await fetch(import.meta.env.BASE_URL+'clubs/'+root+'/'+file+'.json',
      {signal:this.abort.signal});
    check(res.ok && res.headers.get('content-type')?.includes('json'),
      'Club data unavailable. Reload the page and try again.');
    return res.json();
  }
  // Large selections otherwise require dozens of serial eight-request waves.
  // Fetch the immutable release aggregate once, still validating every selected
  // member using its original per-file validator. A missing aggregate (old
  // cached deployment/offline test transport) safely falls back to slices.
  private async bulk<T>(start:Start,kind:'core'|'slices',count:number,version:string):Promise<Record<string,T>|undefined> {
    if(version!==databaseVersion||count<48)return
    check(starts.includes(start),'Unsupported club start date')
    let response:Response
    try{response=await fetch(import.meta.env.BASE_URL+'clubs/'+version+'/bulk/'+start+'/'+kind+'.json',{signal:this.abort.signal})}
    catch{this.abort.signal.throwIfAborted();return}
    if(!response.ok||!response.headers.get('content-type')?.includes('json'))return
    const data=await response.json()
    check(data?.start===start&&data.kind===kind&&data.entries&&typeof data.entries==='object'&&!Array.isArray(data.entries),'Invalid bulk club data')
    if(data.format==='rosters-v1'){
      check(kind==='slices'&&data.rosters&&typeof data.rosters==='object'&&!Array.isArray(data.rosters),'Invalid bulk roster data')
      return Object.fromEntries(Object.entries(data.entries).map(([key,ids])=>{
        check(Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&Object.hasOwn(data.rosters,id)),'Invalid bulk roster membership')
        return [key,{start,key,rosters:Object.fromEntries(ids.map(id=>[id,data.rosters[id]]))}]
      })) as Record<string,T>
    }
    check(data.format===undefined,'Unknown bulk club data format')
    return data.entries
  }
  async realRosters(start:Start,version=databaseVersion,keys?:string[]):Promise<import('../engine/club/realRosters').RealRosters> {
    check(starts.includes(start)&&rosterDatabase(version),'Real roster index requires C0.16 or later.');
    if(keys?.length&&version===databaseVersion){
      check(keys.every(k=>validCode(k)||k==='combined'),'Invalid roster selection');
      // Generated fields have no published squad slice. Clubs shared with
      // selected league packs still receive their dated rosters from those packs.
      const published=keys.filter(key=>!isExpansionLeague(key,start)&&!northAmericanCupRule(key))
      const bulk=await this.bulk<{start:Start;key:string;rosters:import('../engine/club/realRosters').RealRosters}>(start,'slices',published.length,version);
      const slices=await loadSelected(published,key=>this.cached(version+'/'+start+'/slices/'+key,async()=>{
        let data=bulk&&Object.hasOwn(bulk,key)?bulk[key]:undefined;
        if(data===undefined){
          const res=await fetch(import.meta.env.BASE_URL+'clubs/'+version+'/slices/'+start+'/'+key+'.json',{signal:this.abort.signal});
          check(res.ok&&res.headers.get('content-type')?.includes('json'),'Selected roster unavailable. Reload the page and try again.');
          data=await res.json();
        }
        check(data,'Selected roster unavailable');
        check(data.start===start&&data.key===key,'Incorrect roster selection');
        return this.checkedRosters(data.rosters);
      },false));
      if(slices.length===1)return slices[0];
      // Match the canonical dated index order even if selections arrived in a different order.
      return Object.fromEntries(slices.flatMap(s=>Object.entries(s)).sort(([a],[b])=>a<b?-1:a>b?1:0));
    }
    return this.cached(version+'/'+start+'/real-rosters',async()=>{
      const res=await fetch(import.meta.env.BASE_URL+'clubs/'+version+'/real-rosters/'+start+'.json',{signal:this.abort.signal});
      check(res.ok && res.headers.get('content-type')?.includes('json'),'Real roster index unavailable. Reload the page and try again.');
      const data=await res.json();
      check(data.start===start);
      return this.checkedRosters(data.rosters);
    },false);
  }
  private checkedRosters(rosters:import('../engine/club/realRosters').RealRosters){
    check(rosters&&typeof rosters==='object'&&!Array.isArray(rosters));
    // Identical read-only role lists occur on thousands of players. Share
    // them within this validated slice so IndexedDB clones each list once.
    const roles=new Map<string,readonly string[]>();
    for(const [id,roster] of Object.entries(rosters)){
      check(validClub(id)&&Array.isArray(roster)&&roster.every(p=>p.isReal===true&&validRoles(p)&&typeof p.id==='string'&&p.id&&typeof p.name==='string'&&p.name&&
        ['GK','DF','MF','FW'].includes(p.position)&&Number.isFinite(p.rating)&&p.rating>0&&p.rating<=100),'Invalid real roster index');
      for(const player of roster)if(player.recordedRoles){
        const key=player.recordedRoles.join(',');
        const prior=roles.get(key);
        if(prior)player.recordedRoles=prior;
        else roles.set(key,player.recordedRoles);
      }
    }
    return rosters;
  }
  async index(start:Start,version=databaseVersion) {
    return this.cached(version+'/'+start+'/index',async()=>{
      const data = await this.json<Catalogue>(start,'index',version);
      check(data.start===start && data.competitions.every(e=>validCode(e.competition) && e.title && e.season)
        && new Set(data.competitions.map(e=>e.competition)).size===data.competitions.length);
      if(version!==databaseVersion)return data;
      // The July Throne Cup and Federation Cup have their own fields, even
      // though neither host has a league pack at the later opening.
      const cupHosts:Record<string,string>=start==='2026-07-01'?{AUS:'Australia',MAR:'Morocco',TAN:'Tanzania'}:{};
      return {...data,associations:{...cupHosts,...data.associations,...expansionAssociations(start)}};
    });
  }
  async load(start:Start, settings:Settings, version=databaseVersion, opening:boolean|NonNullable<Pack['fixtureRevision']>=true) {
    const codes = Object.keys(settings).sort();
    check(codes.length && codes.every(validCode), 'Select at least one competition.');
    const bulk=await this.bulk<Pack>(start,'core',codes.length,version);
    const loadCore=(code:string)=>bulk&&Object.hasOwn(bulk,code)?Promise.resolve(bulk[code]):this.json<Pack>(start,'core/'+code,version);
    const packs=await loadSelected(codes,async code=>
      validatePack(isGlobal(code)?await globalPack(start,code):generatedCup(start,code)??(version===databaseVersion?(northAmericanCupPack(start,code)??expansionPack(start,code)):undefined)??await loadCore(code),start,code));
    if(version===databaseVersion&&codes.some(code=>russianRegions.some(region=>region===code))){
      const i=packs.findIndex(p=>p.competition==='RUS.Cup');
      if(i!==-1)packs[i]=validatePack(reconcileRussianCup(packs[i],packs.filter(p=>p.competition!=='RUS.Cup'&&p.competition.startsWith('RUS.'))),start,'RUS.Cup');
    }
    if(version===databaseVersion&&start==='2026-07-01'&&opening===true){
      for(const [i,p] of packs.entries())if((projectedOpeningCode161.has(p.competition)||p.competition==='BRA.2'&&!!settings['BRA.3']&&settings['BRA.3']!=='database-only')&&!p.results.some(r=>r.counts)&&
        (!playableAmericas161.has(p.competition)||settings[p.competition]!=='database-only'))
        packs[i]={...p,rules:{...p.rules,openingProjection:'americas-v1'}};
    }
    if(!opening||version!==databaseVersion)return packs;
    const revision=opening===true?'r2-v2':opening;
    const loaded=await openingPacks(packs,revision);
    const index=new Map(loaded.map(p=>[p.competition,p]));
    for(const [i,p] of loaded.entries()){
      const release=cupRelease(start,p.competition,revision);
      if(release){
        for(const c of release.leagues)if(!index.has(c))
          index.set(c,validatePack(await loadCore(c),start,c));
        loaded[i]=publishedCup(p,release,release.leagues.map(c=>index.get(c)!));
      }
      if(loaded[i].opening)validatePack(loaded[i],start,p.competition);
    }
    return loaded;
  }
  async reserve(start:Start, settings:Settings, version=databaseVersion) {
    if (!['UEFA.cl','UEFA.el','UEFA.co'].every(code=>settings[code])) return [];
    const result=await this.json<{start:Start;clubs:Club[]}>(start,'reserve',version);
    check(result.start===start && result.clubs.every(c=>validClub(c.id) && c.name &&
      (c.elo===null || Number.isFinite(c.elo) && c.eloDate && validDate(c.eloDate) && c.eloDate<=start)));
    check(new Set(result.clubs.map(c=>c.id)).size===result.clubs.length);
    for(const c of result.clubs) validateProfile(c,start);
    if (!rosterDatabase(version) && !['c0-6','c0-7','c0-9'].includes(version)) return result.clubs
    // These leagues are excluded from reserve.json or supply a cross-border
    // or second-tier cup entrant. Only read the original release and date.
    const sources=['ENG.1','SWE.1',...(start==='2026-01-01'?['SUI.2']:['POR.2','CZE.2'])].filter(code=>!settings[code])
    if (!sources.length) return result.clubs
    const extras=await this.load(start,Object.fromEntries(sources.map(code=>[code,'background'])),version)
    const clubs=new Map(result.clubs.map(c=>[c.id,c]))
    for (const pack of extras) for (const c of Object.values(pack.clubs)) {
      if (pack.tier===1 || c.association==='LIE' || /Torreense|Karviná/.test(c.name))
        clubs.set(c.id,c.elo===null?{...c,estimate:pack.estimates?.[c.id]}:c)
    }
    return [...clubs.values()];
  }
  async evidence(pack:Pick<Pack,'competition'|'start'|'details'>, club:string, settings:Settings,version=databaseVersion) {
    check(settings[pack.competition]==='detailed' && validClub(club) && pack.details.includes(club),
      'No detailed evidence for this club.');
    return this.profileEvidence(pack.start,club,version);
  }
  async profileEvidence(start:Start,club:string,version=databaseVersion) {
    check(validClub(club),'Invalid club identifier');
    return this.cached(version+'/'+start+'/detail/'+club,async()=>{
      const data = await this.json<Evidence>(start,'detail/'+club,version);
      check(data.asOf===start && data.club===club && data.registrationVerified===false &&
        data.evidence.every(p=>p.player && validDate(p.lastSeen) && p.lastSeen<start));
      return data;
    });
  }
}
