import type {LeagueRule, Options} from './types'

// Verified dated rules; existing selective-v9 saves never call this.
export function verifiedMovementRules(rules:Record<string,LeagueRule>,year:number){
  // PFL 2025/26: neutral single-game retention ties on both boundaries.
  if(year===2025)for(const code of ['AZE.2','AZE.3']){
    const route=rules[code]?.promotion
    if(route)rules[code]={...rules[code],promotion:{...route,challenge:true,challengeLegs:1}}
  }
  // The 2025/26 II Liqa uses 22 regular rounds + five split rounds.
  if(year===2025&&rules['AZE.3'])rules['AZE.3']={...rules['AZE.3'],legs:2,split:{sizes:[6,6],legs:1,carry:'full'}}
  // HNS 2026/27 Art.31: Druga NL runner-up meets penultimate senior
  // Prva NL club. The HNL boundary has a separate later transition.
  if(year===2026&&rules['CRO.3']?.promotion)rules['CRO.3']={...rules['CRO.3'],promotion:{...rules['CRO.3'].promotion,challenge:true}}
}

// HNS 2026/27: Dinamo Zagreb B is exempt from sporting relegation.
// Administrative or parent-related demotions remain separate.
export function protectedMovementClub(options:Options|undefined,competition:string,year:number,id:string){
  return options?.movementPolicy==='verified-movement-v1'&&competition==='CRO.2'&&year===2026&&id==='4ced8d50c21079a87e37'
}

// Preserve the winners' original order in legacy fixed brackets.
export function reviewedSemifinalSeeds(options:Options,competition:string,year:number,ids:string[],winners:string[]){
  return options.movementPolicy==='verified-movement-v1'&&competition==='ENG.2'&&year>=2026
    ? winners.slice().sort((a,b)=>ids.indexOf(a)-ids.indexOf(b)) : winners
}
