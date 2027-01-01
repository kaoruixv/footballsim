import {januaryNames,projectedNames,cupIdentity} from './r5CupData'
import {regionalPolicy,membershipPolicy} from './federations'
import gamma from './gammaMembers.json'
import german from './oberligaMembers.json'
import members from './feederMembers.json'
import turkey from './turkeyFeederEvidence.json'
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
  if(regionalPolicy(input.options.domesticPolicy))add('GER.5','GER.4.nord',german[january?0:1])
  if(input.options.domesticPolicy==='selective-v9'){
    if(january&&input.packs.some(p=>p.competition==='GRE.2.b')){
      const known=new Set([...gamma.january.flat(),...Object.keys(gamma.aliases)])
      if(!input.packs.some(p=>p.competition==='GRE.3.1'))add('GRE.3','GRE.2.a',gamma.january)
      add('GRE.3.next','GRE.2.a',gamma.july.map(g=>g.filter(n=>!known.has(n))))
    }else if(!january)add('GRE.3','GRE.2',gamma.july)
  }
  add('ROU.3','ROU.2',members.romania[january?0:1])
  if(input.options.domesticPolicy==='selective-v9'&&['TUR.3.red','TUR.3.white'].every(code=>input.packs.some(p=>p.competition===code)&&input.settings[code]!=='database-only')){
    const occupied=new Set(input.packs.filter(p=>p.tier!==null).flatMap(p=>Object.keys(p.clubs)))
    const staged=turkey[input.start].groups as (Omit<Club,'elo'> & {estimate?:number})[][]
    result['TUR.4']=staged.map(group=>group.filter(c=>!occupied.has(c.id)).map(c=>({...c,elo:null})))
  }
  if(january){
    // Ten surviving PIL members depend on the simulated expansion draw.
    add('NIR.3','NIR.3',[members.conference.filter(n=>n==='Rosario YC'||n==='St James Swifts')])
    for(const [i,zone] of ['north','south'].entries())
      add('WAL.3.'+zone,'WAL.2.cymru-'+zone,[members.wales[i]])
  }else if(!input.packs.some(p=>p.competition==='NIR.3'))add('NIR.3','NIR.2',[members.conference])
  if(input.options.qualificationPolicy==='annex-v3'){
    for(const host of ['CRO','UKR','SWE','ROU','TUR']){
      if(!input.settings[host+'.Cup'])continue
      const known=new Set([...input.packs.flatMap(p=>Object.values(p.clubs)),...input.options.reserve??[],
        ...Object.values(result).flat(2)].filter(c=>c.association===host).map(c=>cupIdentity(c.name)))
      const names=[...new Set([...(january?januaryNames[host]??[]:[]),...projectedNames[host]??[]])].filter(n=>!known.has(n))
      if(names.length)add(host+'.R5Cup',host+'.1',[names])
    }
  }
  return result
}
