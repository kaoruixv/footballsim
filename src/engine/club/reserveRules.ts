import {revisedFederations,federationPolicy} from './federations'
import type { Club, Options, Edition } from './types'
import {reserveIdentity} from './reserveIdentity'
import type { Calendar } from './calendar'

// The 2026 association rules are separate from the rank/points system.
// A missing entry means no newly inferred reserve promotion (legacy
// federation-specific exchanges remain authoritative).
const ceilings:Record<string,number> = {
  GER:3, ESP:2, ITA:2, POR:2, AUT:2, BEL:2, NED:2, CZE:2,
  FRA:4, BUL:2, CRO:2, GRE:2, SUI:3, POL:2, GEO:2, EST:2, FIN:2, LTU:2, FRO:2, UKR:2,
}
// Season is the source edition, not the save date. The German, Dutch,
// Greek and Kazakh exchanges have dedicated handlers. See R4-RESERVES.md.
export function reserveSeason(association:string,season:string) {
  const year=Number(season.slice(0,4))
  const ceiling=association==='KAZ'||association==='LVA'?2:ceilings[association]
  const dated=year>=(season.length===4?2026:2025)
  return {
    ceiling:dated?ceiling:undefined,
    // Bundesliga §4 (2026/27). The limit applies to the receiving field.
    maxSeconds:association==='AUT'&&year>=2025?3:undefined,
    // Exact destinations are recorded only where a mandatory exit is
    // documented. Regional assignment is left to the ordinary exchange.
    compulsory:dated&&(['ESP','ITA','LVA','BUL'].includes(association)||association==='AUT'&&year>=2026),
  }
}
export const reserveRulesEnabled=(options:Options)=>options.eloPolicy==='half-year-v6'||options.eloPolicy==='half-year-v7'||(options.eloPolicy==='half-year-v8'||(options.eloPolicy==='half-year-v9'||options.eloPolicy==='half-year-v10'||options.eloPolicy==='half-year-v11'||options.eloPolicy==='half-year-v12'||(options.eloPolicy==='half-year-v13'||(options.eloPolicy==='half-year-v14'||(options.eloPolicy==='half-year-v15'||options.eloPolicy==='half-year-v16')))))
const brand:Record<string,string> = {
  'KF Vllaznia Shkodër B':'KF Vllaznia','FC Dinamo City Tiranë B':'FC Dinamo City',
  'Ararat-2 (Yerevan)':'FC Ararat Yerevan','Pyunik Academy (Yerevan)':'FC Pyunik',
  'BATE-2 (Barýsaŭ)':'FC BATE Borisov','Dynáma-2 (Minsk)':'FC Dinamo Minsk',
  'Spartak 1918 II (Varna)':'FC Spartak Varna','Cherno more II (Varna)':'PFC Cherno More Varna',
  'Lokomotiv 1926 II (Plovdiv)':'PFC Lokomotiv Plovdiv','Levski II (Sofija)':'PFC Levski Sofia',
  'Slavija 1913 II (Sofija)':'PFC Slavia Sofia','Septemvri II (Sofija)':'Septemvri Sofia',
  'CSKA Sofia B':'PFC CSKA Sofia','B36 II':'B36 Tórshavn','HB II':'HB Tórshavn','ÍF II':'ÍF Fuglafjørdur',
  'B68 II':'B68 Toftir','B71 II':'B71 Sandoy','AB II':'AB Argir','KÍ II':'KÍ Klaksvík','Skála II':'Skála ÍF',
  'Debreceni Vasutas SC II':'Debreceni VSC','Budapest Honvéd-MFA II':'Budapesti Honvéd',
  'Békéscsabai Előre 1912 II':'Békéscsabai Előre 1912 SE','Szeged-Cs. Grosics Ak. II':'Szeged-Csanád Grosics Ak.',
  'Paksi FC II':'Paksi SE','Qayrat-2 (Almatı)':'FC Kairat Almaty','Tobıl-2 (Qostanay)':'FC Tobol',
  'Elimay-2 (Semey)':'FC Elimai Semei','Kaspiy-2 (Aqtaw)':'Kaspii','Ertıs-2 (Pavlodar)':'Ertis',
  'Jeñıs-2 (Astana)':'Jenis','Jetısu-2 (Taldyqorğan)':'Jetisu','Ordabasy-2 (Şymkent)':'FC Ordabasy Shymkent',
  'FK Tukums-2/TSS':'Tukums','FS Jelgava-2':'FK Jelgava','FK Liepāja-2/LFS':'FK Liepāja',
  'JDFS Alberts-2 (Rīga)':'JDFS Alberts (Rīga)','SC Mārupes-2 / MNSS':'SC Mārupe','Ogre United-2':'Ogre Utd',
  'FK Cēsis/CPSS-2':'FK Cēsis','Sheriff-2 (Tiraspol)':'FC Sheriff Tiraspol','Zimbru-2 (Chișinău)':'FC Zimbru Chișinău',
  'UE Santa Coloma B':'UE Santa Coloma','Dinamo Zagreb B':'GNK Dinamo Zagreb','Žilina B':'MŠK Žilina',
  'Polissya-2 Zhytomyr':'Polissya Zhytomyr','Kolos-2 Kovalivka':'Kolos Kovalivka',
  'Real Madrid C':'Real Madrid','Atletico Madrid C':'Atlético Madrid','SK Slavia Praha C':'SK Slavia Praha',
  'CSKA-Sofia III (Sofija)':'PFC CSKA Sofia','CSKA-Sofia II (Sofija)':'PFC CSKA Sofia',
  'Ludogorets 1945 III (Razgrad)':'PFC Ludogorets Razgrad','Ludogorets 1945 II (Razgrad)':'PFC Ludogorets Razgrad',
  'Ludogorets B':'PFC Ludogorets Razgrad','NSÍ III':'NSÍ Runavík','NSÍ II':'NSÍ Runavík',
  'Víkingur III':'Víkingur Gøta','Víkingur II':'Víkingur Gøta',
  'Nõmme Kalju III (Tallinn)':'JK Nõmme Kalju',
  'Real Madrid Castilla':'Real Madrid','RC Celta Fortuna':'RC Celta Vigo',
  'Bilbao Athletic':'Athletic Club Bilbao','Betis Deportivo (Sevilla)':'Real Betis',
  'Betis Deportivo':'Real Betis','Deportivo Fabril':'RCD La Coruña',
  'Atlético de Madrid B':'Atlético Madrid','CA Osasuna B (Pamplona)':'CA Osasuna',
  'Osasuna B':'CA Osasuna','Racing B':'Real Racing Santander','Espanyol B':'RCD Espanyol',
  'Alavés B':'Deportivo Alavés','Girona B':'Girona FC','Elche B':'Elche CF',
  'Getafe B':'Getafe CF','Las Palmas B':'UD Las Palmas',
  'Bayern Munich II':'Bayern München','Bayern Munchen B':'Bayern München',
  'TSG Hoffenheim II':'TSG 1899 Hoffenheim','B. MGladbach B':'Bor. Mönchengladbach',
  'Borussia Mönchengladbach II':'Bor. Mönchengladbach','E. Frankfurt B':'Eintracht Frankfurt',
  'HSV B':'Hamburger SV','Koln B':'1. FC Köln','Freiburg B':'SC Freiburg',
  'Dortmund B':'Borussia Dortmund','Kaiserslautern B':'1. FC Kaiserslautern',
  'Paderborn B':'SC Paderborn 07','SC Paderborn II':'SC Paderborn 07',
  'Mainz 05 B':'1. FSV Mainz 05','Magdeburg B':'1. FC Magdeburg',
  'Juventus NG':'Juventus','Atalanta B':'Atalanta Bergamo','Inter U23':'FC Internazionale Milano',
  'Jong Ajax':'Ajax Amsterdam','Jong PSV':'PSV Eindhoven','Jong FC Utrecht':'FC Utrecht',
  'Jong Sparta':'Sparta Rotterdam','Jong Sparta Rotterdam':'Sparta Rotterdam',
  'Jong Almere City FC':'Almere City FC','Almere City B':'Almere City FC',
  'Club Brugge NXT':'Club Brugge','Club NXT (Brugge)':'Club Brugge',
  'RSCA Futures (Brussel)':'RSC Anderlecht','Anderlecht U23':'RSC Anderlecht',
  'Jong Gent':'KAA Gent','Jong KAA Gent':'KAA Gent','Jong Genk':'KRC Genk','Jong KRC Genk':'KRC Genk',
  'Young Violets Austria Wien':'FK Austria Wien','Sturm Graz B':'SK Sturm Graz',
  'Austria Wien B':'FK Austria Wien','Rapid Wien B':'SK Rapid Wien',
  'FC do Porto B':'FC Porto','Sporting de Braga B':'SC Braga',
  'Vitória SC (Guimarães) B':'Vitória de Guimarães','Vitória S.C. B':'Vitória de Guimarães',
  'Slavia Prague B':'SK Slavia Praha','Banik Ostrava B':'FC Baník Ostrava',
  'FC Viktoria Plzeň B':'Viktoria Plzeň','Bohemians Praha 1905 B':'FC Bohemians 1905 Praha',
  'Klubi 04':'HJK Helsinki','SJK Akatemia':'SJK Seinäjoki','SJK Akatemia/2':'SJK Seinäjoki',
  'KuPS Akatemia':'KuPS Kuopio','VPS Akatemia':'Vaasan Palloseura','FC Inter/2':'FC Inter Turku','Ilves/2':'FC Ilves',
  'Slask Wroclaw II':'WKS Śląsk Wrocław','Śląsk II Wrocław':'WKS Śląsk Wrocław',
  'Legia II':'Legia Warszawa','Legia Warsaw II':'Legia Warszawa','ŁKS II Łódź':'ŁKS Łódź',
  'Lech Poznań II':'KKS Lech Poznań','Cracovia II':'KS Cracovia',
  'Olympiakos B':'Olympiacos Piraeus FC','PAOK B':'PAOK FC','Asteras Tripolis B':'Asteras Tripolis FC',
  'FC Basel 1893 U-21':'FC Basel','FC St. Gallen 1879 U-21':'FC St. Gallen',
  'Grasshopper Club ZH U-21':'Grasshoppers Zürich','FK DAC 1904 Dunajská Streda B':'FC DAC 1904',
  'MFK Dukla Banská Bystrica B':'Dukla Banská Bystrica',
  'Eibar B':'SD Eibar','Castellon B':'CD Castellón','Almería B':'UD Almería',
  'Tenerife B':'CD Tenerife','Albacete B':'Albacete Balompié',
  'SK Dynamo Č. Budějovice B':'SK Dynamo České Budějovice',
  'Levadia U19 (Tallinn)':'FC Levadia Tallinn','Flora U19 (Tallinn)':'FC Flora Tallinn',
  'Flora U18 (Tallinn)':'FC Flora Tallinn','Welco II (Tartu)':'Welco (Tartu)',
  'Paide LM U21':'Paide Linnameeskond','Paide LM III':'Paide Linnameeskond',
  'Tulevik U21 (Viljandi)':'JK Tulevik Viljandi','Kalev U21 (Tartu)':'Kalev (Tartu)',
  'Kalev III (Tallinn)':'Kalev Tallinn','Vaprus U19 (Pärnu)':'Pärnu JK Vaprus',
  'WIT Georgia-2 (Tbilisi)':'WIT Georgia (Tbilisi)','Lokomotivi-2 (Tbilisi)':'Lokomotivi (Tbilisi)',
  'Aragvi-2 (Dusheti)':'Aragvi (Dusheti)','Merani-2 (Martvili)':'Merani (Martvili)',
  'Žalgiris B (Vilnius)':'VMFD Žalgiris','Žalgiris B (Kaunas)':'FK Kauno Žalgiris',
  'Dainava B (Alytus)':'Dainava (Alytus)','Neptūnas B (Klaipėda)':'Neptūnas (Klaipėda)',
  'Minija B (Kretinga)':'Minija (Kretinga)','Babrungas B (Plungė)':'Babrungas (Plungė)',
  'Atmosfera B (Mažeikiai)':'Atmosfera (Mažeikiai)',
  'Iberia 1999-2 (Tbilisi)':'FC Iberia 1999 Tbilisi','Dinamo-2 (Tbilisi)':'FC Dinamo Tbilisi',
  'Gagra GU-2 (Tbilisi)':'Gagra GU','Samgurali-2 (Cqaltubo)':'FC Samgurali',
  'Torpedo-2 (Kutaisi)':'FC Torpedo Kutaisi','Kolxeti-2 (Photi)':'Kolxeti 1913 (Photi)',
  'Flora U21 (Tallinn)':'FC Flora Tallinn','Levadia U21 (Tallinn)':'FC Levadia Tallinn',
  'Nõmme United U21 (Tallinn)':'FC Nõmme United','Nõmme Kalju U21 (Tallinn)':'JK Nõmme Kalju',
  'Kalev U21 (Tallinn)':'Kalev Tallinn','Trans U21 (Narva)':'JK Trans Narva',
  'Tammeka U21 (Tartu)':'JK Tammeka Tartu','Vaprus U21 (Pärnu)':'Pärnu JK Vaprus',

}
const verified:Record<string,string>={
  'Han Täñırı-2 (Almaty)':'Han Täñiri (Almatı)',
  'PAOK B Thessaloniki':'PAOK FC','Olympiakos B Piraeus':'Olympiacos Piraeus FC'
}
export function knownParentName(c:Club,options:Options) {
  return brand[c.name]??(federationPolicy(options.domesticPolicy)?verified[c.name]:undefined)
}
export function reserveTeam(c:Club|undefined, options?:Options) {
  if(!c)return false
  if(options?.reservePolicy){
    const identity=reserveIdentity(c.id)
    if(identity?.association===c.association)return identity.level>1
  }
  if(federationPolicy(options?.domesticPolicy)&&Object.hasOwn(verified,c.name))return true
  if(options?.reserveParents?.[c.id])return true
  // Willem II and similar founding names are not reserve suffixes.
  if(c.association==='NED'&&/^Willem II(?: Tilburg)?$/i.test(c.name))return false
  if(c.association==='BUL'&&c.name==='Ustrem D (Donchevo)')return false
  return Object.hasOwn(brand,c.name)||/^Jong /i.test(c.name)||
    /(?:(?:^|\s)(?:B|C|D|II|III|IV|U-?2[013]|U-?19|U-?18|NXT|Futures|Akatemia|NG)|\/[234])(?: \([^)]*\))?$/i.test(c.name)||
    (['BLR','ARM','GEO','KAZ','UKR','LVA','MDA'].includes(c.association)&&/-[234](?: |$|\/)/.test(c.name))||
    (c.association==='ARM'&&c.name==='Pyunik Academy (Yerevan)')
}
// The FSGC academy has its own domestic league identity, but cannot
// supply a senior European entrant. Keep this independent of display names.
export function seniorEntrant(c:Club,options:Options){
  return !reserveTeam(c,options)&&reserveIdentity(c.id)?.kind!=='youth'
}

function norm(name:string) {
  return name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/\b(?:fc|fk|cf|sc|sv|sk|ks|jk|tsg|vfb|vfl|spvgg|1|1899)\b/g,'')
    .replace(/[^a-z0-9]/g,'')
}
const ownerCache=new WeakMap<Calendar,Map<string,string|undefined>>()
export function reserveOwner(cal:Calendar,id:string) {
  const explicit=cal.input.options.reserveParents?.[id]
  const club=cal.clubs[id]
  if(cal.input.options.reservePolicy){
    if(!club)return
    const record=reserveIdentity(id)
    if(record&&record.association!==club.association)return
    // The established Jan/July packs carry different source IDs for the
    // Oleksandriya senior. Choose the actual loaded senior, not a name
    // match or a replacement ID, when the newly activated II side appears.
    if(!explicit&&id==='7b3d6e33f193e1e02a6c'&&club.association==='UKR'){
      const aliases=['1b57248f50246b7cc502','6c0c2d5ea077135ef528']
      const available=aliases.filter(id=>cal.clubs[id]?.association==='UKR')
      const loaded=available.filter(id=>cal.input.packs.some(p=>p.tier!==null&&Object.hasOwn(p.clubs,id)))
      if(loaded.length===1)return loaded[0]
      if(available.length===1)return available[0]
      return undefined
    }
    const owner=explicit??record?.parent
    if(owner){
      const candidate=cal.clubs[owner]
      return candidate&&candidate.association===club.association&&owner!==id&&
        !reserveTeam(candidate,cal.input.options)?owner:undefined
    }
    if(record)return
  }
  if(explicit)return explicit
  if(!reserveTeam(club,cal.input.options))return
  let cache=ownerCache.get(cal)
  if(!cache){cache=new Map();ownerCache.set(cal,cache)}
  if(cache.has(id))return cache.get(id)
  const raw=knownParentName(club,cal.input.options)??club.name.replace(/ \([^)]*\)$/,'')
    .replace(/(?:\s+(?:II|III|IV|B|C|D|U-?2[013]|U-?19|U-?18|NG|Akatemia)|-2|\/[234])$/i,'').replace(/^Jong /i,'')
  const key=norm(raw)
  const matches=Object.values(cal.clubs).filter(c=>c.id!==id&&c.association===club.association&&
    !reserveTeam(c,cal.input.options)&&(norm(c.name)===key||norm(c.name.replace(/ \([^)]*\)$/,''))===key))
  // Prefer the actual competition ID if duplicate source aliases exist.
  const active=matches.filter(c=>cal.input.packs.some(p=>p.tier!==null&&Object.hasOwn(p.clubs,c.id)))
  const owner=active.length===1?active[0].id:matches.length===1?matches[0].id:undefined
  cache.set(id,owner)
  return owner
}
export const tierNumber=(code:string)=>Number(code.split('.')[1])
export function reserveTierAllowed(c:Club,to:string,options?:Options,season?:string) {
  if(!reserveTeam(c,options))return true
  const limit=options?.reservePolicy&&season?reserveSeason(c.association,season).ceiling:
    c.association==='KAZ'&&revisedFederations(options?.domesticPolicy)?2:
    c.association==='LVA'&&federationPolicy(options?.domesticPolicy)?2:ceilings[c.association]
  // LFF 2026 §1.4 limits third teams to the fourth national tier.
  if(options?.reservePolicy&&c.association==='LVA'&&reserveLevel(c,options)>=3&&tierNumber(to)<4)return false
  // Bulgarian tier-three reserve winners do not inherit the tier-two spot.
  // Greek B participation is separately licensed rather than a sporting promotion.
  if((c.association==='BUL'||c.association==='GRE')&&tierNumber(to)===2)return false
  return !!limit&&tierNumber(to)>=limit&&to.startsWith(c.association+'.')
}
export function minimumReserveTier(association:string,ownerTier:number,third=false) {
  const limit=ceilings[association]
  if(!limit)return undefined
  // German third-tier first teams cannot field a reserve in Regionalliga.
  const ceiling=association==='GER'&&ownerTier===3?5:limit
  return Math.max(ceiling,ownerTier+(third?2:1))
}
// The ordinal distinguishes tertiary and quaternary teams from second teams.
export function reserveLevel(c:Club,options?:Options) {
  if(!reserveTeam(c,options))return 1
  if(options?.reservePolicy){
    const identity=reserveIdentity(c.id)
    if(identity?.association===c.association)return identity.level
  }
  const name=c.name.replace(/ \([^)]*\)$/,'')
  if(/(?:(?:^|\s)(?:D|IV|U-?18)|[-/]4)$/i.test(name))return 4
  if(/(?:(?:^|\s)(?:C|III|U-?19)|-3|\/3|Akatemia\/2)$/i.test(name))return 3
  return 2
}

// All higher reserve sides must be above this team, including when the
// first team and the B team finish in non-adjacent divisions.
export function reserveMinimumTier(cal:Calendar,id:string,fields:ReadonlyMap<string,string[]>){
  const club=cal.clubs[id], owner=reserveOwner(cal,id)
  if(!club||!owner)return undefined
  const level=reserveLevel(club,cal.input.options)
  const locations=[...fields].filter(([code])=>code.startsWith(club.association+'.')&&Number.isInteger(tierNumber(code)))
  const parentLocation=locations.find(([,ids])=>ids.includes(owner))
  if(!parentLocation)return undefined
  const firstTier=tierNumber(parentLocation[0])
  let minimum=Math.max(minimumReserveTier(club.association,firstTier)??firstTier+1,firstTier+level-1)
  for(const [code,ids] of locations)for(const sibling of ids){
    if(sibling===id||sibling===owner)continue
    const other=cal.clubs[sibling]
    if(!other||!reserveTeam(other,cal.input.options))continue
    const nextLevel=reserveLevel(other,cal.input.options)
    if(nextLevel<level&&reserveOwner(cal,sibling)===owner) minimum=Math.max(minimum,tierNumber(code)+level-nextLevel)
  }
  return minimum
}
export function reservePromotion(cal:Calendar,e:Edition,id:string,to:string,fields?:Map<string,string[]>) {
  const club=e.clubs[id],options=cal.input.options
  if(!reserveTeam(club,options))return true
  if(!reserveTierAllowed(club,to,options,e.season))return false
  const locations=fields??new Map(cal.editions.filter(g=>g.season===e.season&&g.table).map(g=>[g.competition,g.table!.map(r=>r.club)]))
  const min=reserveMinimumTier(cal,id,locations)
  if(options.reservePolicy){
    const owner=reserveOwner(cal,id)
    if(!owner)return false
    // A C or youth side needs the intervening teams too. Never assume
    // their location from a missing league or an inactive alias.
    const level=reserveLevel(club,options)
    for(let rank=2;rank<level;rank++){
      const present=[...locations].some(([code,ids])=>code.startsWith(club.association+'.')&&
        tierNumber(code)<tierNumber(to)&&ids.some(other=>reserveLevel(cal.clubs[other],options)===rank&&reserveOwner(cal,other)===owner))
      if(!present)return false
    }
  }
  // French admission requires a separately verified training licence.
  if(club.association==='FRA')return false
  return min!==undefined&&tierNumber(to)>=min
}
