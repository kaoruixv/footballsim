import sanctions from './openingDeductions.json'
import sourcesByStart from './openingSources.json'
import type {Pack} from './contract'

// Only supplement the dated opening. Saved simulations replay their embedded packs.
// Keep previews and the engine's dated ledger in sync, including multi-ruling clubs.
export function withOpeningDeductions(p:Pack):Pack {
  const decisions=sanctions.filter(d=>d.start===p.start&&d.competition===p.competition&&d.season===p.season)
  if(!decisions.length)return p
  const additions=decisions.filter(d=>{
    if(!p.clubs[d.club]||d.knownBy>=p.start)throw Error('Invalid opening deduction for '+p.competition)
    return !p.deductions?.some(r=>r.club===d.club&&r.knownBy===d.knownBy&&r.delta===d.delta)
  })
  if(!additions.length)return p
  const standings=p.standings&&{...p.standings}
  const deductions=[...p.deductions??[]]
  for(const {club,knownBy,delta} of additions){
    const prior=deductions.filter(d=>d.club===club).reduce((n,d)=>n+d.delta,0)
    const row=standings?.[club]
    if(row&&standings){
      if(row.adjustment!==prior)throw Error('Unreconciled points adjustment for '+club)
      standings[club]={...row,points:row.points+delta,adjustment:prior+delta}
    }
    deductions.push({club,knownBy,delta})
  }
  return {...p,...(standings?{standings}:{}),deductions}
}

// Frozen releases, never the subsequently revised results feed. Tuples are
// [calendar day, round (or leg for EFL), home, away, individual date confirmed].
// Round-only days are simulation slots, not assertions of exact kick-off dates.
export async function openingPacks(packs:Pack[],fixtureRevision:NonNullable<Pack['fixtureRevision']>='r2-v2'):Promise<Pack[]> {
  if(!packs.length)return []
  const start=packs[0].start
  const sources:Record<string,string[]>=sourcesByStart[start]
  if(packs.some(p=>p.start!==start))throw Error('Mixed opening dates')
  if(fixtureRevision==='r2-v2')packs=packs.map(withOpeningDeductions)
  if(!packs.some(p=>Object.hasOwn(sources,p.competition)))return packs.map(p=>({...p,fixtureRevision}))
  const data:Record<string,(string|number)[][]>=start==='2026-01-01'
    ?(await import('./opening01.json')).default:(await import('./opening07.json')).default
  return packs.map(p=>{
    const rows=data[p.competition]
    const legacy=fixtureRevision==='r2-v1'
    if(!rows||(legacy&&start==='2026-01-01'&&p.competition==='POR.1'))return {...p,fixtureRevision}
    if(p.scheduled?.length)throw Error('Conflicting opening schedules')
    const provisional:string[]=[]
    const scheduled=rows.map(([date,round,home,away,fixed])=>{
      if(typeof date!=='string'||typeof round!=='number'||typeof home!=='string'||typeof away!=='string'||
        (fixed!==0&&fixed!==1))throw Error('Invalid published pairing')
      if(!fixed||(legacy&&p.competition==='ENG.1'&&round===38))provisional.push(home+'/'+away)
      return {date,round,home,away}
    })
    const postponed=start==='2026-01-01'&&p.competition==='ESP.1'?
      {home:'ad5ef26411b3c5b8978d',away:'b3ae10641b35f876253c',round:16}:undefined
    if(start==='2026-01-01'&&p.competition==='FRA.2')p=bastiaAward(p)
    const provenance=legacy&&p.competition==='ENG.1'?sources[p.competition].slice(0,3):sources[p.competition]
    return {...p,fixtureRevision,scheduled,opening:{sources:provenance,provisional,...(postponed?{postponed}:{})}}
  })
}

// Draw records reference clubs in the same snapshot. Borrowing the validated
// league entries also preserves the profile and roster workstream's identifiers.
type CupRelease={roundOnly?:boolean;bracketSource?:string;knownBy:string;source:string;leagues:string[];games:[string,string,string][]}
export function cupRelease(start:Pack['start'],code:string,revision:Pack['fixtureRevision']='r2-v2'):CupRelease|undefined {
  if(revision==='r2-v1'&&code==='CZE.Cup')return undefined
  const january:Record<string,CupRelease>={
    'CZE.Cup':{knownBy:'2025-12-05',leagues:['CZE.1'],roundOnly:true,
      source:'https://www.molcup.cz/clanek/675-kompletni-los-ctvrtfinale-mol-cupu',
      games:[
        ['2026-03-04','FK Mladá Boleslav','AC Sparta Praha'],
        ['2026-03-04','MFK Karviná','Viktoria Plzeň'],
        ['2026-03-04','FK Jablonec','SK Slavia Praha'],
        ['2026-03-04','FC Hradec Králové','FC Baník Ostrava']
      ]},
    'POL.Cup':{knownBy:'2025-12-10',leagues:['POL.1','POL.3','POL.4.2','POL.4.4'],roundOnly:true,
      source:'https://www.rmf24.pl/pilka-nozna/news-puchar-polski-rozlosowano-pary-cwiercfinalowe%2CnId%2C8048370',
      games:[
        ['2026-03-04','KKS Lech Poznań','Górnik Zabrze'],
        ['2026-03-04','GKS Katowice','Widzew Łódź'],
        ['2026-03-04','Zawisza Bydgoszcz','Chojniczanka Chojnice'],
        ['2026-03-04','Avia Swidnik','Raków Częstochowa']
      ]},
    'AUT.Cup':{knownBy:'2025-11-20',leagues:['AUT.1'],
      source:'https://www.ligaportal.at/bundesliga/allgemein/19854-oefb-cup-viertelfinal-termine-fixiert-eroeffnung-mit-linzer-derby',
      games:[
        ['2026-01-30','LASK Linz','FC Blau-Weiß Linz'],
        ['2026-01-31','SV Ried','SK Rapid Wien'],
        ['2026-02-01','SCR Altach','SK Sturm Graz'],
        ['2026-02-01','Wolfsberger AC','FC RB Salzburg']
      ]},
    'SUI.Cup':{knownBy:'2025-12-12',leagues:['SUI.1','SUI.2'],
      source:'https://www.football.ch/desktopdefault.aspx/tabid-3813/11153_read-277617/',
      games:[
        ['2026-02-03','Xamax Neuchâtel','Yverdon-Sport FC'],
        ['2026-02-03','Grasshoppers Zürich','FC Sion'],
        ['2026-02-04','Stade Lausanne-Ouchy','FC Luzern'],
        ['2026-02-04','FC St. Gallen','FC Basel']
      ]},
    // Adjacent winners meet, first winner hosts the first leg.
    'BEL.Cup':{knownBy:'2025-12-12',leagues:['BEL.1'],
      source:'https://www.voetbalprimeur.be/nieuws/1721307/speeldata-voor-kwartfinales-in-croky-cup-bekend.html',
      bracketSource:'https://www.proleague.be/nieuws/loting-kwartfinales-rsc-anderlecht-neemt-het-op-tegen-kaa-gent',
      games:[
        ['2026-01-13','Sporting Charleroi','Club Brugge'],
        ['2026-01-14','FCV Dender EH','Saint-Gilloise'],
        ['2026-01-15','RSC Anderlecht','KAA Gent'],
        ['2026-01-13','Royal Antwerp FC','RAAL La Louvière']
      ]},
    'GER.Cup':{knownBy:'2025-12-31',leagues:['GER.1','GER.2'],
      source:'https://media.dfl.de/sites/2/2025/12/zuRQPmWY_BL_Spieltage-20-24.pdf',
      games:[
        ['2026-02-03','Bayer 04 Leverkusen','FC St. Pauli'],
        ['2026-02-04','Holstein Kiel','VfB Stuttgart'],
        ['2026-02-10','Hertha BSC','SC Freiburg'],
        ['2026-02-11','Bayern München','RB Leipzig']
      ]},
    'NED.Cup':{knownBy:'2025-12-23',leagues:['NED.1','NED.2','NED.3'],
      source:'https://www.eurojackpotknvbbeker.nl/node/1561',
      games:[
        ['2026-01-13','De Treffers (Groesbeek)','NEC Nijmegen'],
        ['2026-01-13','FC Utrecht','FC Twente'],
        ['2026-01-14','FC Den Bosch','PSV Eindhoven'],
        ['2026-01-14','Go Ahead Eagles','Heracles Almelo'],
        ['2026-01-14','Almere City FC','SC Telstar'],
        ['2026-01-14','AZ Alkmaar','Ajax Amsterdam'],
        ['2026-01-15','SC Heerenveen','RKC Waalwijk'],
        ['2026-01-15','Sparta Rotterdam','FC Volendam']
      ]},
    'ESP.Supercup':{knownBy:'2025-10-07',leagues:['ESP.1'],
      source:'https://rfef.es/es/noticias/confirmado-el-orden-de-juego-de-la-supercopa-de-espana',
      games:[['2026-01-07','FC Barcelona','Athletic Club Bilbao'],['2026-01-08','Atlético Madrid','Real Madrid']]}
  }
  const july:Record<string,CupRelease>={
    'RUS.Supercup':{knownBy:'2026-06-17',leagues:['RUS.1'],
      source:'https://www.rfs.ru/news/224543',
      games:[['2026-07-18','Zenit St. Petersburg','FC Spartak Moskva']]},
    'GER.Supercup':{knownBy:'2026-05-27',leagues:['GER.1'],
      source:'https://www.bundesliga.com/en/bundesliga/news/dfl-confirm-details-2026-franz-beckenbauer-supercup-bayern-munich-borussia-dortmund-37584',
      games:[['2026-08-22','Borussia Dortmund','Bayern München']]},
    'ENG.Shield':{knownBy:'2026-05-20',leagues:['ENG.1'],
      source:'https://www.thefa.com/news/2026/mar/23/fa-community-shield-2026-details-confirmed-20262303',
      games:[['2026-08-16','Arsenal FC','Manchester City FC']]}
  }
  return (start==='2026-01-01'?january:july)[code]
}

export function publishedCup(p:Pack,release:CupRelease,leagues:Pack[]):Pack {
  const clubs:Pack['clubs']={}, estimates:Pack['estimates']={}
  function resolve(name:string){
    const matches=leagues.flatMap(l=>Object.values(l.clubs).filter(c=>c.name===name).map(c=>({l,c})))
    if(matches.length!==1)throw Error('Unresolved cup entrant '+name)
    const {l,c}=matches[0]
    clubs[c.id]=c
    if(Object.hasOwn(l.estimates,c.id))estimates[c.id]=l.estimates[c.id]
    return c.id
  }
  if(release.knownBy>=p.start||leagues.some(l=>l.start!==p.start))throw Error('Invalid cup cutoff')
  const scheduled=release.games.map(([date,h,a])=>({date,home:resolve(h),away:resolve(a),round:1}))
  return {...p,source:release.source,status:'published_draw',clubs,estimates,scheduled,fixtureRevision:p.fixtureRevision,
    opening:{sources:release.bracketSource?[release.source,release.bracketSource]:[release.source],provisional:release.roundOnly?scheduled.map(g=>g.home+'/'+g.away):[]},ties:scheduled.map(g=>[g.home,g.away]),details:Object.keys(clubs)}
}

// LFP ruling of 22 December. This award was absent from the score feed.
// Keep the prior pack untouched for saves created before the supplement.
function bastiaAward(p:Pack):Pack {
  const home='dcf44178f02c35dea253',away='e76c45b2fb082cc594d8'
  if(p.clubs[home]?.name!=='SC Bastia'||p.clubs[away]?.name!=='Red Star FC'||!p.standings)
    throw Error('Invalid Ligue 2 award participants')
  const standings=structuredClone(p.standings)
  const h=standings[home],a=standings[away]
  h.played++;h.lost++;h.ga+=3;h.gd-=3
  a.played++;a.won++;a.gf+=3;a.gd+=3;a.points+=3
  if('awayWins' in a&&typeof a.awayWins==='number')a.awayWins++
  if('awayGoals' in a&&typeof a.awayGoals==='number')a.awayGoals+=3
  const award={id:'1f0a4fe3268ae1facdd5',date:'2025-12-05',round:16,home,away,hg:0,ag:3,counts:true}
  return {...p,standings,results:[...p.results,award].sort((x,y)=>x.date.localeCompare(y.date))}
}
