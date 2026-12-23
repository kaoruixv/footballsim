// Positive claims require a scoped source. A successful simulation never
// changes a grade. Each list is restricted to the codes named in that row.
const checks=[
 ['ENG.1','38 games, mutual points and away goals, two-team title and relegation deciders','European boundaries, multi-club ties'],
 ['ENG.2 ENG.3 ENG.4','EFL automatic places and playoffs, Championship expansion','Late disciplinary criteria, exceptional admissions'],
 ['ENG.5 ENG.6.* ENG.7.* ENG.8.*','NLS exchange and playoff places','Geographical pooling, licence exceptions and unopened tiers'],
 ['ENG.FA','112 first qualifying ties with full field, qualifying replays, R3 entry','Lower steps, exemptions and district boundaries'],
 ['ENG.EFL','2026 preliminary draw, regional R1/R2, European byes','Projected section boundaries and R3 restrictions'],
 ['ENG.Shield GER.Supercup','Two-team field, double fallback, shootout','Exceptional invitations and venue'],
 ['ESP.1 ESP.2','Mutual comparisons and second-tier higher-seed play-off','Fair play, intertwined multi-team ties'],
 ['ESP.3.*','Group champions and two cross-group paths','Equal-rank comparisons and filial registry'],
 ['ESP.Cup ESP.Supercup','Four delayed Copa entrants and four-team Supercopa','Preliminary field, hosting and pairings'],
 ['ITA.1','Title and relegation ties','Multiple tied clubs and calendar'],
 ['ITA.2','14-point promotion and four-point survival thresholds','Administrative reprieves and seeding exceptions'],
 ['ITA.3.*','Local and national rounds, reserve ceiling','Third-tier cup berth and playouts'],
 ['ITA.Cup','44 places, 8 byes, fixed paths, return hosts and shootout phases','Initial ranking, slot distribution and lower invitations'],
 ['GER.1 GER.2 GER.3','Automatic exchanges, survival ties, reserve eligibility','Licensing, unrepresented Oberliga drops'],
 ['GER.4.*','Regional champions and rotation through 2026/27','Reform, allocation and fifth-tier drops'],
 ['GER.Cup','Two early pots, amateur hosts','24 regional places and summer bracket'],
 ['FRA.1 FRA.2','Tie criteria and promotion ladder','Card evidence and special deciders'],
 ['FRA.Cup','Tier reversal, last-64 entry where feasible','Overseas paths, districts and entry gaps'],
 ['POR.1 POR.2','Third versus 16th over two legs','Hosting draw and current ranking text'],
 ['NED.1 NED.2','Period places and European playoff','Substitutions and licence decisions'],
 ['BEL.1 BEL.2','Split, rounding and two-tier expansion','Youth quotas and closed boundaries'],
 ['AUT.1','Dated carry rules and European decider','Cup exceptions and licensing'],
 ['DEN.3 DEN.4','Two six-club pools','Eligibility and regional drops'],
 ['SCO.1 SCO.2 SCO.3 SCO.4','SPFL playoff shapes and Premiership split','Third meetings and pyramid boundary'],
 ['SCO.LeagueCup','Published groups, bonus shootouts and five byes','Future invitations and TV dates'],
 ['FIN.1 FIN.3 FIN.4.*','Pool sizes and split game counts','Invitation, reserve and inter-group priority'],
 ['SWE.2','Two-stage two-leg promotion route','Forfeits and licence checks'],
 ['IRL.1 IRL.2','Season windows and promotion playoff','Fixture list and extraordinary replacements'],
 ['NOR.2','Promotion ladder','Venue and replacement exceptions'],
 ['NIR.2','2026/27 split','Earlier field carryover and eligibility'],
 ['WAL.1 WAL.2.*','July split and runners-up route','Expansion without feeders and licensing'],
 ['TUR.2','Third enters final after eliminators','Eligibility and hosting'],
 ['ROU.2','Lower pool seeding','Promotion licensing and cross-pool ties'],
 ['CZE.1 CZE.2','2026/27 seeded split and survival ties, vacancy order','Fair play, cup bye and legacy season'],
 ['CYP.4','16 entrants, double round and three promoted','Unloaded amateur feeder and four drops'],
 ['LTU.4','Double rounds, mutual results, title tiebreak and top-six replacements','15 in upper pack versus 16 announced, reserve links and card totals'],
 ['CYP.2 CYP.3','Single round, two pools, three places from 2026/27','Third-tier link and licences'],
 ['SVN.2 SVN.3.*','Two regional champions and top-tier challenge','Variable regional relegation and licences'],
 ['GIB.1','July 20 plus 5/4 and conditional European playoff','Rock Cup absent, January field differs'],
 ['AZE.2 MNE.2 BIH.2.fbih','July participation and field size','Earlier field, licensing and exchanges'],
 ['LVA.3.*','Two zones, retained mutual results and final pool','Promotion eligibility and withdrawals'],
 ['LVA.4.*','Top two, protected quarters, two-leg semis and placement ties','Zone meeting counts, rotation and promotion'],
 ['MDA.3.*','Two ten-club zones, 18 rounds in 2025/26','Projected membership and joint second tier'],
 ['MLT.3 MLT.4','2025/26 double rounds and two promotion places','Membership retained across missing transition'],
 ['LTU.1','Withdrawal and excluded matches','Replacement field and future size'],
 ['EST.2 EST.3','Esiliiga exchanges, U21 eligibility and fourth/sixth replacement limits','EJL rulings, licences, overlapping reserve drops and Teine liiga'],
 ['EST.4 EST.5.se','2026 division and zone fields','Regional exchanges and eligibility'],
 ['ALB.1','Final Four title route','Seed rights, European order and dates'],
 ['FRO.2 GEO.1','Published regular game counts','Reserve, playoff and ranking exceptions'],
 ['POL.2 POL.3','Playoff field and higher hosting','Licences, reserve priority and vacancies'],
 ['RUS.1 RUS.2','Two direct and two contested places','Licences and continuation of suspension'],
 ['SUI.1','33 rounds and five post-split games','Venue parity and administrative cases'],
 ['LUX.2','Survival match with shootout','Full exchange order and exceptions'],
 ['CRO.2','2026/27 expanded field','January transition and youth eligibility'],
 ['SRB.1','2026/27 fourteen-club field','January contraction and split rules'],
 ['ISR.2','Second phase from round 31','Administrative changes and discipline']
]
const blocked={
  'ALB.4':'District rules and licence path missing',
  'AND.2':'July seven-club field differs from January',
  'ARM.2':'July field and reserve status unresolved',
  'EST.5':'13 recorded versus 14 announced',
  'GRE.2':'Two-group transition to a single division unresolved',
  'KAZ.3':'Unequal regional fields and reserve eligibility',
  'KOS.2':'July format and exchange not confirmed',
  'MDA.2':'Interdivision phase requires both tiers and complete groups'
}
export function review(code,status,start) {
  const host=code.split('.')[0]
  if(status==='Historical') return ['Historical only','Membership retained',blocked[code.split('.').slice(0,2).join('.')]??'No confirmed full field']
  const item=checks.find(([codes])=>codes.split(' ').some(c=>c.endsWith('*')?code.startsWith(c.slice(0,-1)):c===code))
  if(item && !(start==='2026-01-01' && ['GIB.1','CRO.2','SRB.1','NIR.2','WAL.1','WAL.2.cymru-north','WAL.2.cymru-south'].includes(code)))
    return ['Partially verified',item[1],item[2]]
  const cup=code.endsWith('.Cup')
  return ['Provisional',cup?'Generated field':host+' pack and model only',cup?'Entry, draw and deciders need season rules':
    code.split('.').length>2?'Regional exchanges, ties and eligibility':'Format, exchanges and tie order need season checks']
}
