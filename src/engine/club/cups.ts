import {cafNational160Rule} from './cafNational160'
import {northAmericanCupRule} from './northAmericanCupData'
import {southCups} from './southData'
import { specialEntries, specialRule } from './specialCups'
import {registryRule} from './registryRules'
import type { CupRule, Start } from './types'
import { season } from './calendar'

// Generated brackets are deliberately distinct from sourced draws. Each
// association contributes one senior cup. Legacy seasons defer a missing opening draw.
type Template = Pick<CupRule, 'from' | 'previousTop' | 'byesToLast16'> & {
  title: string; summer?: boolean; semi?: boolean; quarter?: boolean; penaltiesBefore?: number
  neutralSemi?: boolean; dates?: Record<number, string>; start?: Start
}
const templates: Record<string, Template> = {
  LIE: { title: 'Liechtensteiner Cup', from: ['SUI.1', 'SUI.2', 'SUI.3', 'SUI.4.3'] },
  // Qualification cups with no sourced bracket use the common knockout
  // model. A winter cup can draw its field from a calendar-year league.
  ALB: { title:'Albanian Cup' }, AND: { title:'Andorran Cup' },
  ARM: { title:'Armenian Cup' }, AZE: { title:'Azerbaijan Cup' },
  BIH: { title:'Bosnia and Herzegovina Cup' }, BLR: { title:'Belarusian Cup' },
  CYP: { title:'Cypriot Cup' }, EST: { title:'Estonian Cup' },
  GIB: { title:'Rock Cup' }, GRE: { title:'Greek Cup' },
  ISR: { title:'State Cup' }, KAZ: { title:'Kazakhstan Cup', summer:true },
  KOS: { title:'Kosovo Cup' }, LUX: { title:'Luxembourg Cup' },
  MDA: { title:'Moldovan Cup' }, MKD: { title:'Macedonian Cup' },
  MLT: { title:'FA Trophy' }, MNE: { title:'Montenegrin Cup' },
  ROU: { title:'Romanian Cup' }, SMR: { title:'Coppa Titano' },
  SWE: { title:'Svenska Cupen' }, TUR: { title:'Turkish Cup' },
  GER: { title: 'DFB-Pokal', previousTop: [18, 18, 4], dates: { 2: '08-21', 7: '05-29' } },
  FRA: { title: 'Coupe de France', penaltiesBefore: 7 },
  ESP: { title: 'Copa del Rey', semi: true },
  ITA: { title: 'Coppa Italia', semi: true, previousTop: [20, 20, 4], byesToLast16: 8, penaltiesBefore: 6 },
  POR: { title: 'Taça de Portugal', semi: true },
  NED: { title: 'KNVB Beker' },
  BEL: { title: 'Croky Cup', semi: true },
  SCO: { title: 'Scottish Cup', neutralSemi: true },
  SUI: { title: 'Schweizer Cup' },
  AUT: { title: 'ÖFB-Cup', dates: { 7: '05-01' } },
  DEN: { title: 'DBU Pokalen', semi: true, quarter: true },
  CZE: { title: 'MOL Cup' },
  POL: { title: 'Puchar Polski' },
  CRO: { title: 'Hrvatski nogometni kup' },
  HUN: { title: 'Magyar Kupa' },
  NOR: { title: 'NM menn' },
  IRL: { title: 'FAI Cup', summer: true, dates: { 7: '11-08' } },
  FIN: { title: 'Suomen Cup', summer: true, penaltiesBefore: 7 },
  ISL: { title: 'Bikarkeppni', summer: true },
  WAL: { title: 'Welsh Cup' },
  NIR: { title: 'Irish Cup' },
  SVK: { title: 'Slovnaft Cup' },
  SVN: { title: 'Pokal Slovenije' },
  SRB: { title: 'Kup Srbije' },
  UKR: { title: 'Ukrainian Cup' },
  BUL: { title: 'Bulgarian Cup', semi: true },
  GEO: { title: 'Georgian Cup', summer: true },
  LVA: { title: 'Latvijas kauss', summer: true },
  LTU: { title: 'LFF taurė', summer: true },
  FRO: { title: 'Løgmanssteypið', summer: true, semi: true }
}

// Expanded AFC cups; excluded from legacy catalogues and UEFA-only
// automatic selection. Only the senior national cup is an AFC route.
export function afcCupEntries(start:Start) {
  return [{competition:'KSA.Supercup',title:'Saudi Super Cup',season:season(start==='2026-01-01'?2025:2026),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0},{competition:'KSA.Cup',title:"King's Cup",season:season(start==='2026-01-01'?2025:2026),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0},{competition:'UAE.LeagueCup',title:'ADIB Cup',season:season(start==='2026-01-01'?2025:2026),
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0},...(start==='2026-07-01'?[{
    competition:'JPN.LeagueCup',title:'Levain Cup',season:'2026-27',status:'generated' as const,tier:null,teams:60,results:0,elo:0,ties:0
  },{competition:'KOR.Cup',title:'Korea Cup',season:'2026-27',status:'generated' as const,tier:null,teams:63,results:4,elo:0,ties:0
  },{competition:'KOR.K34Championship',title:'K3–K4 Championship',season:'2026',
    status:'generated' as const,tier:null,teams:0,results:0,elo:0,ties:0
  }]:[])]
}

export function cupEntries(start: Start,expanded=false) {
  return [...specialEntries(start,expanded),...Object.entries(templates).filter(([, t]) => !t.start || t.start === start).map(([host, { title, summer }]) => ({
    competition: host + '.Cup', title, season: summer ? '2026' : season(start === '2026-01-01' ? 2025 : 2026),
    status: 'generated' as const, tier: null, teams: 0, results: 0, elo: 0, ties: 0
  }))]
}
const policies:Record<string,Pick<CupRule,'draw'|'late'|'minHostGap'>>={
  GER:{draw:'pots'}, ITA:{draw:'bracket'},
  ESP:{draw:'tier',late:{round:32,source:'super'}},
  FRA:{minHostGap:2,late:{round:64,source:'top'}},
  POR:{draw:'tier',late:{round:64,source:'top'}},
  SCO:{late:{round:32,source:'top'}}
}
export function cupDefinition(code: string, start?: Start, c4=true): CupRule | undefined {
  if(c4&&cafNational160Rule(code,start))return cafNational160Rule(code,start)
  if(c4&&code==='KSA.Supercup')return {generated:true,calendar:'winter',from:['KSA.1','KSA.2'],
    rounds:['08-12','08-16'].map(on=>({on,legs:1 as const,neutral:true,directKicks:true}))}
  if(c4&&code==='KSA.Cup')return {generated:true,calendar:'winter',from:['KSA.1','KSA.2'],
    rounds:['08-20','10-20','11-28','02-23','05-08'].map(on=>({on,legs:1 as const}))}
  if(c4&&code==='UAE.LeagueCup')return {generated:true,calendar:'winter',from:['UAE.1'],
    rounds:['02-20','03-20','05-02'].map(on=>({on,legs:1 as const,directKicks:true}))}
  if(c4&&code==='JPN.LeagueCup'&&start==='2026-07-01')return {generated:true,calendar:'winter',from:['JPN.1','JPN.2','JPN.3'],rounds:[]}
  if(c4&&code==='KOR.Cup'&&start==='2026-07-01')return {generated:true,calendar:'winter',from:['KOR.1','KOR.2','KOR.3','KOR.4'],rounds:[]}
  if(c4&&code==='KOR.K34Championship'&&start==='2026-07-01')return {
    generated:true,calendar:'summer',from:['KOR.3','KOR.4'],
    rounds:['05-05','05-27','06-13','08-15','09-19'].map(on=>({on,legs:1 as const}))
  }
  if(c4&&northAmericanCupRule(code))return northAmericanCupRule(code)
  if(c4&&southCups.some(c=>c.competition===code))return {calendar:'summer',generated:true,from:[code.split('.')[0]+'.1'],rounds:[]}
  if(c4&&registryRule(code,start))return registryRule(code,start)
  if (c4 && specialRule(code,start)) return specialRule(code,start)
  const [host, name] = code.split('.')
  const t = templates[host]
  if (!t || (start && t.start && t.start !== start) || name !== 'Cup' || code !== host + '.Cup') return
  const dates = t.summer ? ['03-16','04-10','05-06','06-04','07-14','08-06','09-02','10-17']
    : ['07-20','08-12','09-17','10-28','12-03','02-05','04-02','05-23']
  return {
    ...(c4?policies[host]:{}), generated: true, calendar: t.summer ? 'summer' : 'winter',
    from: host==='LIE' && start==='2026-07-01' ? ['SUI.1','SUI.2'] : t.from, byesToLast16: t.byesToLast16, previousTop: t.previousTop,
    rounds: dates.map((on, i) => ({
      on: t.dates?.[i] ?? on,
      legs: (i === 6 && t.semi) || (i === 5 && t.quarter) ? 2 : 1,
      neutral: i === 7 || !!t.neutralSemi && i === 6, directKicks: i < (t.penaltiesBefore ?? 0)
    }))
  }
}
