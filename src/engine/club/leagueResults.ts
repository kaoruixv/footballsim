import {datedResultCount} from './datedLeagueFixtures'
import additional from './extraLeagueScoresV3.json'
import additionalV4 from './extraLeagueScoresV4.json'
import additionalV5 from './extraLeagueScoresV5.json'
import additionalV6 from './extraLeagueScoresV6.json'
import additionalV7 from './extraLeagueScoresV7.json'
import splitScores from './splitLeagueScoresV3.json'
import {europeanCupResultCount} from './europeanCupHistory'
import otherScores from './extraLeagueScores.json'
import {europeanResultCount} from './europeResults'
import openScores from './publicLeagueScores.json'
import openScoresV4 from './publicLeagueScoresV4.json'
import openScoresV5 from './publicLeagueScoresV5.json'
import seasonScores from './startResults.json'
import summerScores from './calendarResults.json'

// Each version is immutable. New imports need a new policy for saved replays.
// The normal production build is shareable. Development and explicit local
// builds use the wider private ledger. The save pins its choice at creation.
export const privateCoverage=!import.meta.env.PROD||import.meta.env.MODE==='private'
export const newResultPolicy=privateCoverage?'europe-v8':'europe-open-v8'
export const resultPolicyForDate=(_date:string)=>newResultPolicy
type ScoreRow = (string|number)[]
const results:Record<string,ScoreRow[]>={...seasonScores,...summerScores}

const open:Record<string,ScoreRow[]>={...openScores,...summerScores}
const openV4:Record<string,ScoreRow[]>={...open}
for(const [key,rows] of Object.entries(openScoresV4)){
  const prior=openV4[key]??[]
  const seen=new Set(prior.map(row=>row[1]+'/'+row[2]))
  openV4[key]=[...prior,...rows.filter(row=>!seen.has(row[1]+'/'+row[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}
const openV5:Record<string,ScoreRow[]>={...openV4}
for(const [key,rows] of Object.entries(openScoresV5)){
  const prior=openV5[key]??[]
  const seen=new Set(prior.map(row=>row[1]+'/'+row[2]))
  openV5[key]=[...prior,...rows.filter(row=>!seen.has(row[1]+'/'+row[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}
const extended:Record<string,ScoreRow[]>={...open,...results}
for(const [key,rows] of Object.entries(otherScores)){
  // Calendar-year archives and the later season feed can share a season.
  const prior=extended[key]??[]
  const seen=new Set(prior.map(row=>row[1]+'/'+row[2]))
  extended[key]=[...prior,...rows.filter(row=>!seen.has(row[1]+'/'+row[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}
const current:Record<string,ScoreRow[]>={...extended}
for(const [key,rows] of Object.entries(additional)){
  // The audited Spanish and Russian feeds correct prior pairings.
  // Keep the older editions immutable for replays.
  // A match abandoned in November was listed with the interim score.
  // The replacement Ukrainian season includes completed games only.
  let previous=key==='UKR.1/2026-27'?[]:current[key]??[]
  if(key==='RUS.1/2026-27'||key==='ESP.1/2026-27'){
    const replacements=new Set(rows.map(row=>row[1]+'/'+row[2]))
    previous=previous.filter(row=>!replacements.has(row[1]+'/'+row[2]))
  }
  const all=[...previous,...rows]
  current[key]=all.sort(([a],[b])=>a<b?-1:a>b?1:0)
}
const currentV4:Record<string,ScoreRow[]>={...current}
for(const [key,rows] of Object.entries(additionalV4)){
  const prior=currentV4[key]??[]
  const seen=new Set(prior.map(row=>row[1]+'/'+row[2]))
  currentV4[key]=[...prior,...rows.filter(row=>!seen.has(row[1]+'/'+row[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}
const currentV5:Record<string,ScoreRow[]>={...currentV4}
for(const [key,rows] of Object.entries(additionalV5)){
  const prior=currentV5[key]??[]
  const seen=new Set(prior.map(row=>row[1]+'/'+row[2]))
  currentV5[key]=[...prior,...rows.filter(row=>!seen.has(row[1]+'/'+row[2]))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}

// V6 is additive by occurrence, not by home/away pair: some leagues play
// three or four legs. Existing archives remain immutable.
const currentV6:Record<string,ScoreRow[]>={...current}
for(const [key,rows] of Object.entries(additionalV6)){
  const prior=currentV6[key]??[]
  const seen=new Set(prior.map(row=>row.slice(0,3).join('/')))
  currentV6[key]=[...prior,...rows.filter(row=>!seen.has(row.slice(0,3).join('/')))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}


// V7 retains V6 and adds independently checked H2 2026 results. Argentina's
// regular Clausura rows also carry the actual matchday in column six.
const currentV7:Record<string,ScoreRow[]>={...currentV6}
for(const [key,rows] of Object.entries(additionalV7)){
  const prior=currentV7[key]??[]
  const seen=new Set(prior.map(row=>row.slice(0,3).join('/')))
  currentV7[key]=[...prior,...rows.filter(row=>!seen.has(row.slice(0,3).join('/')))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}

// V8 consolidates the two independently versioned ledgers. V6/V7 still
// descend from V3 for exact replay, and V8 adds their audited occurrences to
// V5 without replacing any retained V5 score. V6/V7 are private-only.
const currentV8:Record<string,ScoreRow[]>={...currentV5}
for(const ledger of [additionalV6,additionalV7])for(const [key,rows] of Object.entries(ledger)){
  const prior=currentV8[key]??[]
  const seen=new Set(prior.map(row=>row.slice(0,3).join('/')))
  currentV8[key]=[...prior,...rows.filter(row=>!seen.has(row.slice(0,3).join('/')))].sort(([a],[b])=>a<b?-1:a>b?1:0)
}

export function splitResults(code:string,season:string,policy?:string){
  const archive:Record<string,ScoreRow[]>=splitScores
  return policy==='europe-v3'||policy==='europe-v4'||policy==='europe-v5'||policy==='europe-v6'||policy==='europe-v7'||policy==='europe-v8'?archive[code+'/'+season]??[]:[]
}

export function leagueResults(code:string,season:string,policy:string=newResultPolicy){
  const key=code+'/'+season
  const archive=
    policy==='results-2026-v1'?results:
    (policy==='europe-open-v5'||policy==='europe-open-v8')?openV5:
    policy==='europe-open-v4'?openV4:
    policy.startsWith('europe-open-')?open:
    policy==='europe-v8'?currentV8:
    policy==='europe-v7'?currentV7:
    policy==='europe-v6'?currentV6:
    policy==='europe-v5'?currentV5:
    policy==='europe-v4'?currentV4:
    policy==='europe-v3'?current:
    extended
  return archive[key]??[]
}

export function resultCount(code:string,season:string,start:string,date:string){
  if(code.startsWith('UEFA.'))return europeanResultCount(code,season,start,date)
  const games=[...leagueResults(code,season),...splitResults(code,season,newResultPolicy)]
  if(!games.length)return europeanCupResultCount(code,season,start,date)+datedResultCount(code,season,start,date)
  return games.filter(([day])=>typeof day==='string'&&day>=start&&day<date).length+datedResultCount(code,season,start,date)
}
