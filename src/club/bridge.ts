import {matchId, seasonId, type Club, type ClubEngine, type Edition, type Fixture, type Pack, type Score, type Settings} from './contract';
import {check, validScore} from './database';

// Optional on the isolated C1 branch. Eager only inside the lazy club chunk.
const modules = import.meta.glob<{clubEngine:ClubEngine<unknown>;pilotRules:(year:number)=>Record<string,unknown>}>('../engine/club/index.ts', {eager:true});
const integration = modules['../engine/club/index.ts'];
export const engine:ClubEngine<unknown>|undefined = integration?.clubEngine;
const definitions = new Set(Object.keys(integration?.pilotRules(2026)??{}));
export const hasFormat = (code:string)=>!!engine && (definitions.has(code) ||
  ['ENG.FA','ENG.EFL','UEFA.cl','UEFA.el','UEFA.co'].includes(code));

export type Snapshot = {packs:Pack[]; edits:Record<string,Score>; simulation?:{version:string; state:unknown}};

// A C0 table is provisional. For a pack without engine support show the source
// totals with only the user's changes applied. Never infer fixtures or awards.
export function preview(pack:Pack, edits:Record<string,Score>):Edition {
  const {competition,season,clubs} = pack;
  const key = seasonId(competition,season);
  const rows = pack.standings && structuredClone(pack.standings);
  const fixtures:Fixture[] = pack.results.map(r=>{
    const id = matchId(key,r.id);
    const score = edits[id];
    if (score && rows && r.counts) {
      function adjust(club:string, before:number, against:number, after:number, conceded:number) {
        const row = rows![club];
        row.gf+=after-before;
        row.ga+=conceded-against;
        row.gd=row.gf-row.ga;
        row[before>against?'won':before===against?'drawn':'lost']--;
        row[after>conceded?'won':after===conceded?'drawn':'lost']++;
        row.points=row.won*3+row.drawn+row.adjustment;
      }
      adjust(r.home,r.hg,r.ag,score.hg,score.ag);
      adjust(r.away,r.ag,r.hg,score.ag,score.hg);
    }
    return {id,home:r.home,away:r.away,date:r.date,counts:r.counts,
      source:score?'edited':'historical',score:score??{hg:r.hg,ag:r.ag}};
  });
  for (const f of pack.scheduled??[]) {
    fixtures.push({...f,counts:true,source:'scheduled',id:matchId(key,[f.round,f.home,f.away].join('-'))});
  }
  for (const tie of pack.ties??[]) {
    if (Array.isArray(tie)) {
      const [home,away]=tie;
      fixtures.push({home,away,id:matchId(key,home+'-'+away),source:'scheduled',counts:true});
    } else {
      const draw=tie as {id:string;first:{club?:string};second:{club?:string}};
      if (draw.first.club && draw.second.club) fixtures.push({id:matchId(key,draw.id),home:draw.first.club,
        away:draw.second.club,source:'scheduled',counts:true});
    }
  }
  const table = rows && Object.entries(rows).map(([club,row])=>({club,...row}))
    .sort((a,b)=>b.points-a.points || b.gd-a.gd || b.gf-a.gf || a.club.localeCompare(b.club));
  return {competition,season,clubs,fixtures,table,movements:[]};
}

export function editPreview(snapshot:Snapshot, pack:Pack, id:string, score:Score) {
  check(!snapshot.simulation && validScore(score),'Invalid score.');
  const result = pack.results.find(r=>id===matchId(seasonId(pack.competition,pack.season),r.id));
  check(result?.counts,'This result cannot be edited.');
  const edits = {...snapshot.edits};
  if (score.hg===result.hg && score.ag===result.ag) delete edits[id];
  else edits[id]=score;
  return {...snapshot,edits};
}

export function begin(snapshot:Snapshot, seed:number, settings:Settings, reserve:Club[]=[]):Snapshot {
  check(engine && !snapshot.simulation,'Club competition engine unavailable.');
  let state = engine.create(snapshot.packs,seed,settings,{reserve});
  for (const pack of snapshot.packs) {
    for (const original of pack.results) {
      const score = snapshot.edits[matchId(seasonId(pack.competition,pack.season),original.id)];
      if (!score) continue;
      const match = engine.current(state,pack.competition).fixtures.find(f=>
        f.id===original.id);
      check(match,'Cannot map a historical edit to the simulation.');
      state=engine.apply(state,{type:'edit',competition:pack.competition,match:match.id,score},settings);
    }
  }
  // Share the immutable source packs with C2 inside the saved object graph.
  // IndexedDB structured clone preserves shared references.
  return {packs:(state as {packs:Pack[]}).packs,edits:{},simulation:{version:engine.version,state}};
}

// C2 may include an edition without a verified format. Retain the C0 totals
// and overlay the engine's edited historical scores for these read-only formats.
export function view(snapshot:Snapshot, pack:Pack) {
  if(!snapshot.simulation) return preview(pack,snapshot.edits);
  const e=engine!.current(snapshot.simulation.state,pack.competition);
  if(e.table || !pack.standings || e.season!==pack.season) return e;
  const edits:Record<string,Score>={};
  for(const f of e.fixtures) if(f.source==='edited' && f.score) {
    edits[matchId(seasonId(e.competition,e.season),f.id)]=f.score;
  }
  return {...e,table:preview(pack,edits).table};
}
