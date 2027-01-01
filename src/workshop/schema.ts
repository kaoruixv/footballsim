import {check} from '../engine/club/match'
import {validDate} from '../engine/club/calendar'

export const kinds = {groups:'Group stage', league:'Round robin', phase:'League phase', cup:'Knockout', playoff:'Playoff round'}
export const draws = {seeded:'Seed by Elo', ranked:'Seed by list position', qualified:'Seed by entry path', random:'Random', manual:'Manual order', pots:'Custom pots', regional:'Regional'}
export const criteria = {gd:'Goal difference', gf:'Goals scored', won:'Wins', headPoints:'Head-to-head points',
  headAwayGoals:'Head-to-head away goals',awayWins:'Away wins',headGd:'Head-to-head difference', headGoals:'Head-to-head goals', awayGoals:'Away goals', oppPoints:'Opponent points'}
export const limits = {teams:128, stages:12, fixtures:4096, bytes:65536, copyVersion:256}
export type Kind = keyof typeof kinds
export type Entry = {id:string; entry:string; pot:number; region:string}
export type Path = {from:string; group?:number; rank:number; through:number; skip:number; take:number}
export type Swap = {upper:string; lower:string; count:number}
export type Stage = {
  reseed?:boolean
  avoid?:[string,string][]
  positions?:string[]
  id:string; name:string; kind:Kind; paths:Path[]; groups:number; games:number
  legs:1|2; draw:keyof typeof draws; separate:boolean; awayGoals:boolean
  trophy:boolean; neutral:boolean; third:boolean; replay:boolean; extra:boolean; penalties:boolean
  carry:'reset'|'half'|'full'; offset:number
}
export const omissions = {
  calendar:'official calendar and venue restrictions',
  access:'official qualification and protected draws',
  gibraltar:'European qualification playoffs and Rock Cup dependencies',
  cup:'special cup rounds and entry rules',
  records:'official progression (records only, using a generic league)',
  split:'the original split format',
  carry:'special rounding and points carry rules',
  totals:'regular-season match statistics in split tables (points carry over)',
  meetings:'additional round-robin meetings',
  headWins:'head-to-head wins', discipline:'disciplinary tiebreakers',
  rankings:'special ranking criteria', title:'title deciders', movement:'promotion and relegation rules',
  regional:'cross-group matches and playoffs'
}
const baseCopyVersions = {
  'club-c45.5-real1-selective-v1-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3 Linked seasons with real rosters',
  'club-c45.5-selective-v1-linked-v1-final-parent-v1-played-fixture-v1':'R3 Linked seasons',
  'club-c45.5-real1-selective-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3 Domestic seasons with real rosters',
  'club-c45.5-selective-v1-final-parent-v1-played-fixture-v1':'R3 Domestic seasons',
  'club-c45.5-real1-selective-v2-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.2 Linked seasons with real rosters',
  'club-c45.5-selective-v2-linked-v1-final-parent-v1-played-fixture-v1':'R3.2 Linked seasons',
  'club-c45.5-real1-selective-v2-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.2 Domestic seasons with real rosters',
  'club-c45.5-selective-v2-final-parent-v1-played-fixture-v1':'R3.2 Domestic seasons',
  'club-c45.5-real1-selective-v3-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.3 Linked seasons with real rosters',
  'club-c45.5-selective-v3-linked-v1-final-parent-v1-played-fixture-v1':'R3.3 Linked seasons',
  'club-c45.5-real1-selective-v3-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.3 Domestic seasons with real rosters',
  'club-c45.5-selective-v3-final-parent-v1-played-fixture-v1':'R3.3 Domestic seasons',
  'club-c45.5-real1-selective-v4-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.4 Linked seasons with real rosters',
  'club-c45.5-real1-selective-v5-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.5 Linked seasons with real rosters',
  'club-c45.5-real1-selective-v6-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.6 Linked seasons with real rosters',
  'club-c45.5-real1-selective-v7-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.7 Linked seasons with real rosters',
  'club-c45.5-real1-selective-v8-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.8 Linked seasons with real rosters',
  'club-c45.5-real1-selective-v9-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.9 Linked seasons with real rosters',
  'club-c45.5-selective-v4-linked-v1-final-parent-v1-played-fixture-v1':'R3.4 Linked seasons',
  'club-c45.5-selective-v5-linked-v1-final-parent-v1-played-fixture-v1':'R3.5 Linked seasons',
  'club-c45.5-selective-v6-linked-v1-final-parent-v1-played-fixture-v1':'R3.6 Linked seasons',
  'club-c45.5-selective-v7-linked-v1-final-parent-v1-played-fixture-v1':'R3.7 Linked seasons',
  'club-c45.5-selective-v8-linked-v1-final-parent-v1-played-fixture-v1':'R3.8 Linked seasons',
  'club-c45.5-selective-v9-linked-v1-final-parent-v1-played-fixture-v1':'R3.9 Linked seasons',
  'club-c45.5-real1-selective-v4-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.4 Domestic seasons with real rosters',
  'club-c45.5-real1-selective-v5-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.5 Domestic seasons with real rosters',
  'club-c45.5-real1-selective-v6-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.6 Domestic seasons with real rosters',
  'club-c45.5-real1-selective-v7-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.7 Domestic seasons with real rosters',
  'club-c45.5-real1-selective-v8-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.8 Domestic seasons with real rosters',
  'club-c45.5-real1-selective-v9-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'R3.9 Domestic seasons with real rosters',
  'club-c45.5-selective-v4-final-parent-v1-played-fixture-v1':'R3.4 Domestic seasons',
  'club-c45.5-selective-v5-final-parent-v1-played-fixture-v1':'R3.5 Domestic seasons',
  'club-c45.5-selective-v6-final-parent-v1-played-fixture-v1':'R3.6 Domestic seasons',
  'club-c45.5-selective-v7-final-parent-v1-played-fixture-v1':'R3.7 Domestic seasons',
  'club-c45.5-selective-v8-final-parent-v1-played-fixture-v1':'R3.8 Domestic seasons',
  'club-c45.5-selective-v9-final-parent-v1-played-fixture-v1':'R3.9 Domestic seasons',
  'club-c45.5-real1-background-v1-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'C6.6 Linked seasons with real rosters',
  'club-c45.5-background-v1-linked-v1-final-parent-v1-played-fixture-v1':'C6.6 Linked seasons',
  'club-c45.5-real1-linked-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'C6.4 UEFA with real rosters',
  'club-c45.5-linked-v1-final-parent-v1-played-fixture-v1':'C6.4 UEFA',
  'club-c45.5-real1-background-v1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'C6.3 Domestic seasons with real rosters',
  'club-c45.5-background-v1-final-parent-v1-played-fixture-v1':'C6.3 Domestic seasons',
  'club-c2.1':'C2', 'club-c3b.1':'C3B', 'club-c4.1':'C4',
  'club-c45.1':'C4.5.1', 'club-c45.2':'C4.5.2', 'club-c45.3':'C4.5.3', 'club-c45.4':'C4.5.4', 'club-c45.5':'C4.5.5','club-c45.5-real1':'C4.5.5 Real rosters','club-c45.5-real1-starter-first-v1':'C4.5.5 Real rosters (starter-first)','club-c45.5-final-parent-v1':'C4.5.5 Final parent eligibility','club-c45.5-real1-final-parent-v1':'C4.5.5 Real rosters (final eligibility)','club-c45.5-real1-starter-first-v1-final-parent-v1':'C4.5.5 Real rosters (starter-first, final eligibility)',
  'club-c45.5-real1-starter-first-v1-final-parent-v1-extended-shapes-v1':'C4.5.5 Real rosters (starter-first, final eligibility, recovery shapes)',
  'club-c45.5-real1-extended-shapes-v1':'C4.5.5 Real rosters (recovery shapes)', 'club-c45.5-real1-starter-first-v1-extended-shapes-v1':'C4.5.5 Real rosters (starter-first, recovery shapes)', 'club-c45.5-real1-final-parent-v1-extended-shapes-v1':'C4.5.5 Real rosters (final eligibility, recovery shapes)',
  'club-c45.5-played-fixture-v1':'C4.5.5; played-fixture suspensions',
  'club-c45.5-real1-played-fixture-v1':'C4.5.5 Real rosters; played-fixture suspensions',
  'club-c45.5-real1-starter-first-v1-played-fixture-v1':'C4.5.5 Real rosters (starter-first); played-fixture suspensions',
  'club-c45.5-final-parent-v1-played-fixture-v1':'C4.5.5 Final parent eligibility; played-fixture suspensions',
  'club-c45.5-real1-final-parent-v1-played-fixture-v1':'C4.5.5 Real rosters (final eligibility); played-fixture suspensions',
  'club-c45.5-real1-starter-first-v1-final-parent-v1-played-fixture-v1':'C4.5.5 Real rosters (starter-first, final eligibility); played-fixture suspensions',
  'club-c45.5-real1-starter-first-v1-final-parent-v1-extended-shapes-v1-played-fixture-v1':'C4.5.5 Real rosters (starter-first, final eligibility, recovery shapes); played-fixture suspensions',
  'club-c45.5-real1-extended-shapes-v1-played-fixture-v1':'C4.5.5 Real rosters (recovery shapes); played-fixture suspensions',
  'club-c45.5-real1-starter-first-v1-extended-shapes-v1-played-fixture-v1':'C4.5.5 Real rosters (starter-first, recovery shapes); played-fixture suspensions',
  'club-c45.5-real1-final-parent-v1-extended-shapes-v1-played-fixture-v1':'C4.5.5 Real rosters (final eligibility, recovery shapes); played-fixture suspensions',
  'club-c45.5-real1-starter-first-v1-final-parent-v1-adaptive-v1-played-fixture-v1':'C4.5.5 Adaptive played bans',
  'club-c45.5-real1-starter-first-v1-final-parent-v1-adaptive-v1':'C4.5.5 Real adaptive grid',
}
// Scoring changes the source version, not the format being copied. Keep the
// full identifier for archive comparisons and allow only known rulesets.
const scoredVersions:Record<string,string>={}
for(const [version,label] of Object.entries(baseCopyVersions)){
  const recentSelective=/-selective-v[4-9]-/.test(version)
  if(!version.includes('-background-v1-')&&!version.includes('-selective-v3-')&&!recentSelective)continue
  for(const policy of ['club-goals-v1','club-goals-v2','club-goals-v3','club-goals-v4','club-goals-v5','club-goals-v6'] as const){
    if(version.includes('-selective-v3-')&&policy!=='club-goals-v4'&&policy!=='club-goals-v5')continue
    if(recentSelective&&policy!=='club-goals-v5'&&policy!=='club-goals-v6')continue
    const key=version.replace(/^club-c45\.5(?:-real1)?/,prefix=>prefix+'-'+policy)
    scoredVersions[key]=label+' · '+policy
  }
}
const reinstatedVersions=Object.fromEntries(Object.entries({...baseCopyVersions,...scoredVersions}).filter(([version])=>version.includes('-selective-v9-linked-v1')).map(([version,label])=>[version.replace(/^club-c45\.5(?:-real1)?/,prefix=>prefix+'-from-2027-v1'),label+' · Russian UEFA reinstatement']))
const annexVersions=Object.fromEntries(Object.entries({...baseCopyVersions,...scoredVersions,...reinstatedVersions}).filter(([version])=>version.includes('-linked-v1')).map(([version,label])=>[version.replace('-linked-v1','-linked-v1-annex-v1'),label+' · R5 access review']))
const reviewedAnnexVersions=Object.fromEntries(Object.entries(annexVersions).map(([version,label])=>[version.replace('-annex-v1','-annex-v2'),label+' v2']))
const preRegistryVersions={...baseCopyVersions,...scoredVersions,...reinstatedVersions,...annexVersions,...reviewedAnnexVersions,...Object.fromEntries(Object.entries(reviewedAnnexVersions).map(([version,label])=>[version.replace('-annex-v2','-annex-v3'),label.replace('v2','v3')]))}
const reserveVersions=Object.fromEntries(Object.entries(preRegistryVersions)
  .filter(([version])=>(version.includes('-club-goals-v5-selective-v9-')||version.includes('-club-goals-v6-selective-v9-')))
  .flatMap(([version,label])=>['reserves-v1','reserves-v2'].map(policy=>
    [version.replace('-selective-v9-', '-selective-v9-'+policy+'-'),label+' · '+policy])))
const combinedVersions={...preRegistryVersions,...reserveVersions}
const registryVersions=Object.fromEntries(Object.entries(combinedVersions).flatMap(([version,label])=>[
  [version+'-registry-v1',label+' · R3 competition registry'],
  [version+'-registry-v2',label+' · 1.6 domestic cups']
]))
// Global competitions pin a distinct, current linked UEFA engine version.
const globalVersions=Object.fromEntries(Object.entries({...combinedVersions,...registryVersions})
  .filter(([version])=>/^club-c45\.5(?:-real1)?-/.test(version)&&version.includes('-linked-v1'))
  .map(([version,label])=>[version.replace(/^club-c45\.5(?:-real1)?/,prefix=>prefix+'-global-v1'),label+' · Global club competitions']))
const previousVersions={...combinedVersions,...registryVersions,...globalVersions}
const geographyVersions=Object.fromEntries(Object.entries(previousVersions)
  .filter(([version])=>version.includes('-selective-v9'))
  .flatMap(([version,label])=>['geography-v1','geography-v2'].map(policy=>
    [version.replace(/^club-c45\.5(?:-real1)?/,prefix=>prefix+'-'+policy),label+' · Geographic groups'])))
// These combinations were pinned by 1.6.1 save creation. Keep the exact
// engine suffix order and retain the earlier two derby policies for replay.
const dynamicsVersions=Object.fromEntries(Object.entries(geographyVersions)
  .filter(([version])=>version.includes('-geography-v2-')&&/-club-goals-v[56]-/.test(version))
  .flatMap(([version,label])=>[
    [version.replace('-geography-v2-','-geography-v2-city-derby-v1-'),label+' · City derbies v1'],
    [version.replace('-geography-v2-','-geography-v2-city-derby-v2-'),label+' · City derbies v2'],
    [version.replace('-geography-v2-','-survival-race-v1-geography-v2-city-derby-v2-'),label+' · City derbies v2 and survival races']
  ]))
const geographicalVersions={...previousVersions,...geographyVersions,...dynamicsVersions}
const movementVersions=Object.fromEntries(Object.entries(geographicalVersions).filter(([version])=>version.includes('-selective-v9')).map(([version,label])=>[version+'-verified-movement-v1',label+' · Reviewed movement rules']))
const knownVersions={...geographicalVersions,...movementVersions}
const russianDrawVersions=Object.fromEntries(Object.entries(knownVersions).filter(([version])=>version.includes('-selective-v9')).map(([version,label])=>[
  version.replace(/^club-c45\.5(?:-real1)?(?:-survival-race-v1)?/,prefix=>prefix+'-opening-field-v1'),label+' · Russian Cup opening draw']))
export const copyVersions={...knownVersions,...russianDrawVersions}
export type ClubCopy = {
  code:string; season:string; version:keyof typeof copyVersions; omitted:(keyof typeof omissions)[]
}
// The two v1 producers used different, mutually exclusive descriptions.
// C0.7 text is display-only and can describe rules with no local identifier.
export type CopiedFrom = {name:string; version:string; omissions:string[]}
export type Template = {
  clubCopy?:ClubCopy
  copiedFrom?:CopiedFrom
  version:1; name:string; seed:number; start:string; interval:number; frequency:number
  teams:Entry[]; hosts:string[]; venues:string[]; neutral:boolean
  points:[number,number,number]; order:(keyof typeof criteria)[]; rated:boolean
  stages:Stage[]; swaps:Swap[]
}

type Rule = (v:unknown, path:string)=>void
const integer=(min:number,max:number):Rule=>(v,p)=>check(typeof v==='number' && Number.isSafeInteger(v) && v>=min && v<=max,
  p+' must be a whole number from '+min+' to '+max+'.')
const flag:Rule=(v,p)=>check(typeof v==='boolean',p+' must be true or false.')
const label=(length:number,empty=false):Rule=>(v,p)=>check(typeof v==='string' && v.length<=length &&
  (empty || v.trim()) && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v),p+' needs plain text up to '+length+' characters.')
const key:Rule=(v,p)=>check(typeof v==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,79}$/.test(v)
  && !Object.hasOwn(Object.prototype,v),p+' is not a valid ID.')
const oneOf=(values:unknown[]):Rule=>(v,p)=>check(values.includes(v),p+' must be one of '+values.join(', ')+'.')
const list=(rule:Rule,min:number,max:number):Rule=>(v,p)=>{
  check(Array.isArray(v) && v.length>=min && v.length<=max,p+' requires '+min+'–'+max+' entries.')
  v.forEach((item,i)=>rule(item,p+'['+(i+1)+']'))
}
function record<T>(fields:Record<keyof T,Rule>,optional:(keyof T)[]=[]):Rule {
  return (v,p)=>{
    check(v && typeof v==='object' && Object.getPrototypeOf(v)===Object.prototype,p+' must be an object.')
    for(const k of Object.keys(v))check(Object.hasOwn(fields,k),p+' contains an unsupported field.')
    for(const k in fields){
      if(optional.includes(k)&&!Object.hasOwn(v,k))continue
      check(Object.hasOwn(v,k),p+' is missing '+k+'.')
      fields[k]((v as T)[k],p+'.'+k)
    }
  }
}
const size=integer(1,limits.teams)
const shape=record<Template>({
  copiedFrom:record<CopiedFrom>({
    name:label(120),version:label(limits.copyVersion),omissions:list(label(400),1,16)
  }),
  clubCopy:record<ClubCopy>({code:key,season:label(16),version:(v,p)=>check(typeof v==='string'&&Object.hasOwn(copyVersions,v),p+' is not a supported club rules version.'),
    omitted:list(oneOf(Object.keys(omissions)),1,Object.keys(omissions).length)}),
  version:oneOf([1]),name:label(80),seed:integer(0,0xffffffff),start:label(10),interval:integer(1,30),frequency:integer(0,10),
  teams:list(record<Entry>({id:key,entry:key,pot:size,region:label(32,true)}),2,limits.teams),
  hosts:list(key,0,limits.teams),venues:list(label(60),0,64),neutral:flag,rated:flag,
  points:list(integer(-10,20),3,3),order:list(oneOf(Object.keys(criteria)),0,10),
  stages:list(record<Stage>({
    id:key,name:label(48),kind:oneOf(Object.keys(kinds)),groups:integer(1,64),games:size,legs:oneOf([1,2]),
    draw:oneOf(Object.keys(draws)),separate:flag,awayGoals:flag,trophy:flag,neutral:flag,third:flag,replay:flag,extra:flag,penalties:flag,
    offset:integer(-1,5000),carry:oneOf(['reset','half','full']),
    reseed:flag,avoid:list(list(key,2,2),0,128),positions:list(key,0,limits.teams),
    paths:list(record<Path>({from:key,group:integer(1,64),rank:size,through:size,skip:integer(0,127),take:integer(0,128)},['group']),0,24)
  },['avoid','positions','reseed']),1,limits.stages),
  swaps:list(record<Swap>({upper:key,lower:key,count:size}),0,11)
},['clubCopy','copiedFrom'])
export function distinct(values:string[],label:string){
  check(new Set(values).size===values.length,'Duplicate '+label+'.')
}
export function assertShape(value:unknown):asserts value is Template {
  shape(value,'Competition')
  const t=value as Template
  validDate(t.start)
  check(t.start>='1800-01-01' && t.start<'9900-01-01','Choose a date from 1800 through 9899.')
  distinct(t.teams.map(e=>e.id),'team')
  distinct(t.stages.map(s=>s.id),'stage ID')
  distinct(t.venues.map(v=>v.trim().toLowerCase()),'venue')
  distinct(t.hosts,'host')
  distinct(t.order,'tiebreaker')
  check(!(t.clubCopy && t.copiedFrom),'Use only one copy description, clubCopy or copiedFrom.')
  if(t.clubCopy)distinct(t.clubCopy.omitted,'omission')
  const members=new Set(t.teams.map(e=>e.id))
  for(const s of t.stages){
    if(s.positions){
      distinct(s.positions,'draw position')
      check(s.positions.every(id=>members.has(id)),s.name+' has a draw position for a missing participant.')
    }
    if(s.avoid?.length){
      distinct(s.avoid.map(pair=>pair.slice().sort().join('/')),'protected pairing')
      check(s.avoid.every(([a,b])=>a!==b&&members.has(a)&&members.has(b)),s.name+' requires two different participants in each protected pair.')
    }
  }
  check(t.hosts.every(id=>t.teams.some(e=>e.id===id)),'Each host must be a participant.')
  check(t.neutral || (!t.hosts.length && !t.venues.length),'Choose central grounds to use hosts or named venues.')
  check(t.points[0]>t.points[1] && t.points[1]>=t.points[2],'Win points must exceed draw points. Draws cannot earn less than losses.')
}
function describe(copy:ClubCopy):CopiedFrom {
  return {name:copy.code+' · '+copy.season,version:copy.version,omissions:copy.omitted.map(key=>omissions[key])}
}
export function copyDetails(t:Template):CopiedFrom|undefined {
  return t.clubCopy?describe(t.clubCopy):t.copiedFrom
}

// Convert only for new writes. Decoding and replay must preserve the original
// template, including property order, for the complete archived-season check.
export function sharedTemplate(t:Template):Template {
  assertShape(t)
  if(!t.clubCopy)return t
  const {clubCopy,...rest}=t
  const shared={...rest,copiedFrom:describe(clubCopy)}
  assertShape(shared)
  check(new TextEncoder().encode(JSON.stringify(shared)).length<=limits.bytes,
    'The copy description makes this template exceed 64 KiB. Shorten the draft before sharing.')
  return shared
}

export function decode(raw:string):Template {
  check(new TextEncoder().encode(raw).length<=limits.bytes,'Use a template no larger than 64 KiB.')
  let value:unknown
  try { value=JSON.parse(raw) } catch {throw new Error('This file is not valid JSON.')}
  // JSON.parse keeps only the last occurrence. Inspect the original member
  // names too, including escaped spellings, before accepting the definition.
  const objects:Set<string>[]=[]
  for(const token of raw.matchAll(/"(?:\\.|[^"\\])*"(\s*:)?|[{}]/g)){
    if(token[0]==='{')objects.push(new Set())
    else if(token[0]==='}')objects.pop()
    else if(token[1]){
      const name=JSON.parse(token[0].slice(0,-token[1].length))
      const seen=objects.at(-1)!
      check(!seen.has(name),'Duplicate JSON field. Each property must occur only once.')
      seen.add(name)
    }
  }
  assertShape(value)
  return value
}
export const knockout=(s:Stage)=>s.kind==='cup'||s.kind==='playoff'
export const entry=(id:string,stage='s1'):Entry=>({id,entry:stage,pot:1,region:''})
export function stage(id:string,kind:Kind,name=kinds[kind],paths:Path[]=[]):Stage {
  return {id,name,kind,paths,groups:2,games:4,legs:1,draw:'seeded',reseed:true,separate:false,awayGoals:false,trophy:true,neutral:false,third:false,
    replay:false,extra:true,penalties:true,carry:'reset',offset:-1}
}
export const path=(from:string,rank=1,through=rank,take=0,skip=0):Path=>({from,rank,through,take,skip})
