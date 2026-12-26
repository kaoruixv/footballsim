import {membershipPolicy} from './federations'
import german from './oberligaMembers.json'
import members from './feederMembers.json'
import type {Club,Inputs} from './types'

// Frozen lists and eligibility filters documented in R3-ADMISSIONS.md.
// Keep these outside options.reserve, which also supplies UEFA fallback places.
export function feederCatalogue(input:Inputs) {
  const result:Record<string,Club[][]>={}
  if(!membershipPolicy(input.options.domesticPolicy))return result
  const january=input.start==='2026-01-01'
  function add(code:string,upper:string,groups:string[][]){
    const pack=input.packs.find(p=>p.competition===upper)
    if(!pack||input.settings[upper]==='database-only')return
    // No individual historical ratings are supplied. Use the lowest
    // available pack estimate, then let normal seasonal settlement apply.
    const values=Object.values(pack.clubs).map(c=>c.elo??pack.estimates?.[c.id]??c.estimate).filter((v):v is number=>v!==undefined)
    const estimate=values.length?Math.min(...values):1450
    result[code]=groups.map(names=>names.map(name=>({
      id:'r3-'+code+'-'+encodeURIComponent(name),name,association:code.slice(0,3),elo:null,estimate
    })))
  }
  if(input.options.domesticPolicy==='selective-v8')add('GER.5','GER.4.nord',german[january?0:1])
  add('ROU.3','ROU.2',members.romania[january?0:1])
  if(january){
    // Ten surviving PIL members depend on the simulated expansion draw.
    add('NIR.3','NIR.3',[members.conference.filter(n=>n==='Rosario YC'||n==='St James Swifts')])
    for(const [i,zone] of ['north','south'].entries())
      add('WAL.3.'+zone,'WAL.2.cymru-'+zone,[members.wales[i]])
  }else add('NIR.3','NIR.2',[members.conference])
  return result
}
