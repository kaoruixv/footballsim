import type data from './database.json'
import {check,randomFor,shuffle,strength} from '../match'
import {futureAccess,type FutureAccessPlan} from './access'
import type {Club,Start} from '../types'

import {continental} from './catalogue'
export const globalCodes=['FIFA.ic','FIFA.cwc'] as const
export const isGlobal=(code:string)=>continental(code)||globalCodes.some(c=>c===code)
export const confederations=['AFC','CAF','CONCACAF','CONMEBOL','OFC'] as const
export type Confederation=typeof confederations[number]
export type Qualification=typeof data.qualifications[number]
export type GlobalSnapshot={
  version:'global-v1'; start:Start;
  qualifications:Qualification[];
  confederations:Record<string,Confederation>;
  uefa:typeof data.uefa;
  futureAccess?:FutureAccessPlan[];
  cwcScenarios?:{year:number;rule:'provisional-2025-access';host:Award;rankings:RankingAward[];cycleComplete:boolean;champions:Award[]}[];
}
export type Award={club:string;confederation:Confederation|'UEFA';route:string;source:string;status:'confirmed'|'simulated';knownBy:string}
export function confirmed(s:GlobalSnapshot,target:string,edition:number):Award[]{
  return s.qualifications.filter(q=>q.target_competition_id===target&&q.target_edition===String(edition)&&q.status==='confirmed'&&q.entry_stage==='final_tournament')
    .map(q=>({club:q.club_id,confederation:s.confederations[q.club_id],route:q.qualification_route,source:q.source_ids,status:'confirmed',knownBy:q.known_by}))
}
export type CompactResult={
  confederation:Confederation;year:number;champion:string;representative:string;source:string[];
  stages:{stage:string;entrants:string[];advanced:string[]}[];
  status:'simulated'; provisional:boolean;
}
type Entry={club:string;stage:string;group?:string;source:string}
type CompactInput={confederation:Confederation;year:number;entries:Entry[];clubs:Record<string,Club>;affiliation:Record<string,Confederation>;seed:number;provisional?:boolean}
const east=new Set(['AUS','CHN','JPN','KOR','MAS','THA','VIE','HKG','PHI','SGP','IDN'])
/** Compact continental outcomes, NOT historic matches and never domestic fixtures.
 * Each field must come from an edition-specific qualifying ledger. For 2026
 * the published entrants are pinned at the anchor; no later actual winners
 * are used. Unknown in-progress stages are modeled as outcome summaries. */
export function compactPremier(input:CompactInput):CompactResult{
  const {confederation:c,year,clubs,seed,affiliation}=input
  const entries=input.entries.slice().sort((a,b)=>a.club.localeCompare(b.club))
  check(entries.length===new Set(entries.map(e=>e.club)).size&&entries.every(e=>clubs[e.club]&&e.source&&(affiliation[e.club]===c||c==='OFC'&&affiliation[e.club]==='AFC'&&clubs[e.club].association==='AUS')),'Invalid continental field')
  const stages:CompactResult['stages']=[]
  const ids=(stage:string)=>entries.filter(e=>e.stage===stage).map(e=>e.club)
  // Weighted ranking outcome model; no fictional scorelines or match dates.
  const rank=(field:string[],key:string)=>field.map(id=>{
    const u=Math.max(1e-9,randomFor(seed,`global-v1/${c}/${year}/${key}/${id}`)())
    return {id,value:strength(clubs[id])/220-Math.log(-Math.log(u))}
  }).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id)).map(r=>r.id)
  const take=(field:string[],n:number,key:string)=>{
    check(field.length>=n,'Incomplete continental stage '+key)
    const selected=rank(field,key).slice(0,n);stages.push({stage:key,entrants:field,advanced:selected});return selected
  }
  const knockout=(field:string[],key:string,fixed=false)=>{
    check(field.length>=2&&field.length%2===0,'Invalid knockout field '+key)
    const draw=fixed?field:shuffle(field.slice().sort(),seed,`global-v1/${c}/${year}/${key}`)
    const advanced:string[]=[]
    for(let i=0;i<draw.length;i+=2){
      const [a,b]=draw.slice(i,i+2)
      const p=1/(1+10**((strength(clubs[b])-strength(clubs[a]))/400))
      advanced.push(randomFor(seed,`global-v1/${c}/${year}/${key}/${a}/${b}`)()<p?a:b)
    }
    stages.push({stage:key,entrants:draw,advanced});return advanced
  }
  const groups=(field:string[],number:number,key:string)=>{
    check(field.length===number*4,'Incomplete group field')
    const draw=shuffle(field.slice().sort(),seed,`global-v1/${c}/${year}/${key}`)
    return Array.from({length:number},(_,i)=>take(draw.slice(i*4,i*4+4),2,key+'-'+i)).flat()
  }
  let field:string[],representative:string|undefined
  switch(c){
    case 'AFC':{
      // 2025/26 had 12 per region; 2026/27 has 16. Later editions require a sourced access plan.
      const f=ids('league_stage_direct');const size=year===2026?12:16;check(f.length===size*2,'Missing verified AFC league field/rules')
      const e=f.filter(id=>east.has(clubs[id].association)),w=f.filter(id=>!east.has(clubs[id].association))
      check(e.length===size&&w.length===size,'Invalid AFC east/west allocation')
      field=[...take(e,8,'east-league'),...take(w,8,'west-league')]
      // Round of 16 remains regional; final eight are centralized.
      const paired=(a:string[])=>a.slice(0,4).flatMap((id,i)=>[id,a[7-i]])
      field=[...knockout(paired(field.slice(0,8)),'east-R16',true),...knockout(paired(field.slice(8)),'west-R16',true)];break
    }
    case 'CAF':{
      const f=ids('group_stage');check(f.length===16,'Missing CAF group field')
      field=['A','B','C','D'].flatMap(g=>{
        const members=entries.filter(e=>e.stage==='group_stage'&&e.group===g).map(e=>e.club)
        check(members.length===4,'Missing CAF group '+g);return take(members,2,'group-'+g)
      });break
    }
    case 'CONCACAF':{
      const initial=ids('round_one'),byes=ids('round_of_16')
      check(initial.length===22&&byes.length===5,'Missing Concacaf entry/byes ledger')
      field=[...knockout(initial,'R1'),...byes];break
    }
    case 'CONMEBOL':{
      const group=ids('group_stage_confirmed')
      if(group.length===32){
        const grouped=entries.every(e=>e.stage==='group_stage_confirmed'&&e.group)
        if(grouped){
          const g=[...new Set(entries.map(e=>e.group!))].sort()
          check(g.length===8,'Missing Libertadores groups')
          field=g.flatMap(x=>take(entries.filter(e=>e.group===x).map(e=>e.club),2,'group-'+x))
        }else field=groups(group,8,'group-draw')
      }else{
        const p1=ids('phase_1'),p2=ids('phase_2'),direct=ids('group_stage_direct')
        check(p1.length===6&&p2.length===13&&direct.length===28,'Missing Libertadores access ledger')
        const x=knockout(p1,'P1')
        const y=knockout([...p2,...x],'P2')
        field=groups([...direct,...knockout(y,'P3')],8,'group-draw')
      }
      break
    }
    case 'OFC':{
      // All eight licensed entrants participate, including Australian club.
      const list=ids('league_stage');check(list.length===8,'Missing OFC licensed field')
      const circuit=take(list,8,'circuit')
      // December 2025 rules: top three leaders advance, fourth leader
      // contests the best challenger for the last semifinal slot.
      if(year===2026){
        const leaders=take(circuit.slice(0,4),4,'leaders')
        const challenger=take(circuit.slice(4),1,'challengers')
        const playoff=knockout([leaders[3],challenger[0]],'SF-playoff',true)
        field=[leaders[0],playoff[0],leaders[1],leaders[2]]
      }else{
        // 2027 rules: all eight participate in finals; first two start
        // at the semifinals, third/fourth at the quarterfinals.
        const playoff=knockout([circuit[4],circuit[7],circuit[5],circuit[6]],'playoffs',true)
        const qf=knockout([circuit[3],playoff[0],circuit[2],playoff[1]],'QF',true)
        field=[circuit[0],qf[0],circuit[1],qf[1]]
      }
      const finalists=knockout(field,'SF',true)
      const champion=knockout(finalists,'final')[0]
      // Article 7: Australian clubs cannot represent OFC. Use highest
      // eligible finishing club (finalist, then semifinal/circuit order).
      representative=[champion,...finalists.filter(x=>x!==champion),...field,...circuit].find(id=>affiliation[id]==='OFC')
      check(representative,'No OFC eligible representative')
      return {confederation:c,year,champion,representative,source:[...new Set(entries.map(e=>e.source))],stages,status:'simulated',provisional:!!input.provisional}
    }
  }
  while(field.length>1)field=knockout(field,'KO-'+field.length)
  return {confederation:c,year,champion:field[0],representative:field[0],source:[...new Set(entries.map(e=>e.source))],stages,status:'simulated',provisional:!!input.provisional}
}

const premier:Record<Confederation,string>={AFC:'afc_acle',CAF:'caf_cl',CONCACAF:'concacaf_cc',CONMEBOL:'conmebol_lib',OFC:'ofc_pro'}
const dateFor:Record<Confederation,string>={AFC:'05-31',CAF:'06-15',CONCACAF:'06-15',CONMEBOL:'11-30',OFC:'06-15'}
export function annualQualifiers(s:GlobalSnapshot,year:number,date:string,clubs:Record<string,Club>,seed:number,played:Confederation[]=[]){
  const awards=confirmed(s,'fifa_ic',year),summaries:CompactResult[]=[]
  for(const c of confederations){
    if(played.includes(c)||awards.some(a=>a.confederation===c)||date<year+'-'+dateFor[c])continue
    // No guessed annual domestic access lists. Future editions need supplied
    // edition-specific qualifying entries. The initial 2026 list is sourced.
    const edition=['AFC','CAF'].includes(c)?(year-1)+'/'+String(year).slice(2):String(year)
    let q=s.qualifications.filter(r=>r.target_competition_id===premier[c]&&r.target_edition===edition&&r.known_by<=s.start&&
      (r.status==='confirmed'||(year===2026&&c==='CONMEBOL'&&r.status==='source_reported')))
    if(c==='AFC')q=q.filter(r=>r.entry_stage==='league_stage_direct')
    if(c==='CONMEBOL'&&q.some(r=>r.entry_stage==='group_stage_confirmed'))q=q.filter(r=>r.entry_stage==='group_stage_confirmed')
    const plan=s.futureAccess?.find(p=>p.confederation===c&&p.year===year)
    const earned=plan?futureAccess(plan,clubs,s.confederations,seed):undefined
    if(earned&&!earned.complete)continue
    if(!q.length&&!earned)continue
    let result:CompactResult
    try{result=compactPremier({confederation:c,year,entries:earned?.entries??q.map(r=>({club:r.club_id,stage:r.entry_stage,group:r.group,source:r.source_ids})),
      clubs,affiliation:s.confederations,seed,provisional:earned?.policy==='explicit-frozen-scenario'||q.some(r=>r.status!=='confirmed')||c==='AFC'||c==='CAF'||c==='CONMEBOL'&&s.start==='2026-07-01'})}
    catch(e){if(year===2026)throw e;continue}
    summaries.push(result)
    awards.push({club:result.representative,confederation:c,route:'compact_premier_champion',source:result.source.join(';'),status:'simulated',knownBy:year+'-'+dateFor[c]})
  }
  return {awards,summaries}
}

/** Provisional 2025-style CWC access: only sporting champion/ranking evidence
 * can fill places. The calling scenario must provide approved host selection,
 * eligible ranking totals and the complete cycle; no Elo-based replacements. */
export type RankingAward={club:string;confederation:Confederation|'UEFA';association:string;points:number;tieBreak:number;source:string}
export function cwcAccess(champions:Award[],rankings:RankingAward[],host:Award|undefined,associations:Record<string,string>,cycleComplete:boolean){
  const slots={AFC:4,CAF:4,CONCACAF:4,CONMEBOL:6,OFC:1,UEFA:12}
  const selected:Award[]=[]
  const missing:string[]=[]
  for(const [conf,slotsCount] of Object.entries(slots)){
    const cs=champions.filter(a=>a.confederation===conf)
    const rank=rankings.filter(r=>r.confederation===conf).sort((a,b)=>b.points-a.points||b.tieBreak-a.tieBreak)
    const tied=rank.some((r,i)=>i>0&&r.points===rank[i-1].points&&r.tieBreak===rank[i-1].tieBreak)
    if(tied)missing.push(conf+': unresolved ranking tie')
    const count=(assoc:string)=>selected.filter(x=>x.confederation===conf&&associations[x.club]===assoc).length
    const add=(a:Award)=>{if(!selected.some(s=>s.club===a.club)&&associations[a.club]&&a.source)selected.push(a)}
    if(conf==='OFC'){
      // OFC slot: highest ranked eligible champion, never automatic latest winner.
      const best=rank.find(r=>cs.some(a=>a.club===r.club))
      if(best&&cycleComplete)add({...cs.find(a=>a.club===best.club)!,route:'highest_ranked_eligible_champion',source:best.source})
    }else{
      for(const a of cs)add(a)
      if(cycleComplete)for(const r of rank){
        if(selected.filter(x=>x.confederation===conf).length>=slotsCount)break
        if(!r.source||r.association!==associations[r.club]||count(r.association)>=2)continue
        if(!Number.isFinite(r.points)||!Number.isFinite(r.tieBreak))continue
        add({club:r.club,confederation:r.confederation,route:'continental_ranking',source:r.source,status:'simulated',knownBy:''})
      }
    }
    const n=selected.filter(a=>a.confederation===conf).length
    if(n!==slotsCount)missing.push(conf+': '+n+'/'+slotsCount)
  }
  if(!host||!associations[host.club]||!host.source||!['host_sporting_route','confirmed_host_sporting_route'].includes(host.route)||selected.some(a=>a.club===host.club))missing.push('host')
  else selected.push(host)
  if(!cycleComplete)missing.push('qualification cycle incomplete')
  return {awards:selected,missing,ready:missing.length===0&&selected.length===32}
}
