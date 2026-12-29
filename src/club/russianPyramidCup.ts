import reviewed from '../engine/club/russianCupIdentities.json'
import {check} from '../engine/club/match'
import type {Club,Pack} from './contract'

import {russianProfessionalRegions as russianRegions} from '../engine/club/russianCup'
export {russianRegions}
const aliases:Record<string,{id:string;name:string}>=reviewed
// New pyramid saves use reviewed stable identities. Existing packs and
// fixture IDs remain untouched, including the two published Cup editions.
export function reconcileRussianCup(pack:Pack,leagues:Pack[]):Pack {
  check(pack.competition==='RUS.Cup','Expected Russian Cup pack')
  const canonical=(id:string)=>aliases[id]?.id??id
  const members:Record<string,Club>=Object.assign({},...leagues.map(p=>p.clubs))
  const clubs:Record<string,Club>={},estimates:Record<string,number>={}
  for(const [old,c] of Object.entries(pack.clubs)){
    const id=canonical(old),member=members[id]
    check(!Object.hasOwn(clubs,id),'Conflicting Russian Cup identity '+id)
    if(id===old)clubs[id]=member??{...c}
    else {
      const {profile:_,...original}=c
      clubs[id]=member??{...original,id,name:aliases[old].name}
    }
    const estimate=member?leagues.find(p=>Object.hasOwn(p.clubs,id))?.estimates[id]??member.estimate:pack.estimates[old]
    if(estimate!==undefined)estimates[id]=estimate
  }
  const rules={...pack.rules}
  for(const key of ['pool','groups','r1','r2','historicalGroups']){
    const values=rules[key]
    if(!Array.isArray(values))continue
    rules[key]=values.map(v=>Array.isArray(v)?v.map(canonical):canonical(v))
  }
  if(typeof rules.alternative==='string')rules.alternative=canonical(rules.alternative)
  // The partial Division B handoff is not a full pyramid. Enable the
  // future dynamic policy only after the remaining two Division A fields join.
  if(russianRegions.every(code=>leagues.some(p=>p.competition===code))){
    const invited=['f96bf46e0a9da922aaa0','67d616ace9ab45e0f82f','f82a152fe7c7b075ab2b','fcfa127937353386afd2','85fc1488005bdfb9ce11','1aaa3c92d13e6a527369','b2a513d08cd4cdb37d0f','2e0d6df88531989d73d5','7847b4c07c7d8fe4f472','9ed1c6e163396e89354e','d76a9e5b43b4367a1467','15e984954e36d8342fb3','43a841c6741409c66522','375e73ffeb4ec87c8b6d','6a4f2a45fdd258982772','53b9a0aa7c8a08183371','535b6c778d4d410e54e6']
    check(invited.every(id=>Object.hasOwn(clubs,id)),'Missing reviewed amateur invitation')
    rules.pyramid={version:'regional-membership-v1',invited}
  }
  return {...pack,clubs,estimates,rules,
    results:pack.results.map(g=>({...g,home:canonical(g.home),away:canonical(g.away)})),
    // Legacy detail files remain addressed by their original club ID; never
    // claim a canonical-ID detail file exists until it has been imported.
    details:pack.details.filter(id=>canonical(id)===id)}
}
