import type { HistoricalQualZoneSpec } from './types';

// RSSSF World Cup qualifying records, 98q, 2002q, 2006q, 2010q, 2014q and 2018q.
// wN and lN are the winner and runner-up of the previous round's Nth tie
// or group. bN is a reserved berth in the incoming bye list, all one-based.
// Slot references let a different winner follow the same route.
interface Step {
  label: string;
  rows: string[];
  carry?: string;
  singles?: number[];
  names?: string[];
}
const semis = (...rows: string[]): Step => ({label:'Semifinal groups · top two advance',rows});
const paths: Record<number,Step[]> = {
  1998: [
    {label:'Caribbean preliminaries',rows:[
      'dominican_rep aruba','st_kitts bahamas','guyana grenada','dominica antigua_barbuda',
    ]},
    {label:'Caribbean and Central American ties',rows:[
      'bermuda trinidad_tobago','puerto_rico st_vincent','cayman_islands cuba','w2 st_lucia',
      'haiti w3','suriname jamaica','w4 barbados','w1 netherlands_antilles',
      'nicaragua guatemala','belize panama',
    ]},
    {label:'Caribbean finals',rows:['w8 w1','w7 w6','w3 w5','w4 w2'],carry:'w9 w10'},
    semis('usa costa_rica b1 w1','canada el_salvador b2 w3','w2 mexico honduras w4'),
  ],
  2002: [
    {label:'Central American groups and Caribbean ties',names:['Central America A','Central America B'],rows:[
      'el_salvador guatemala belize','panama honduras nicaragua',
      'cuba cayman_islands','st_lucia suriname','aruba puerto_rico','barbados grenada',
      'st_vincent us_virgin','st_kitts turks_caicos','guyana antigua_barbuda','british_virgin bermuda',
      'trinidad_tobago netherlands_antilles','dominican_rep montserrat','haiti dominica','anguilla bahamas',
    ]},
    {label:'Caribbean semifinals',rows:['w5 w6','w3 w4','w9 w10','w7 w8','w13 w14','w11 w12'],carry:'w1 w2 l1 l2'},
    {label:'Caribbean finals',rows:['w2 w1','w3 w4','w6 w5'],carry:'b1 b2 b3 b4'},
    {label:'Interzonal playoffs',rows:['l1 canada','l2 b3','b4 l3'],carry:'b1 b2 w1 w2 w3'},
    {...semis('b5 mexico w1 b2','w3 jamaica b1 b4','usa costa_rica w2 b3'),names:['Group C','Group D','Group E']},
  ],
  2006: [
    {label:'Preliminary ties',rows:[
      'grenada guyana','bermuda montserrat','haiti turks_caicos','british_virgin st_lucia',
      'cayman_islands cuba','aruba suriname','antigua_barbuda netherlands_antilles','dominica bahamas',
      'us_virgin st_kitts','dominican_rep anguilla',
    ]},
    {label:'Second-round ties',rows:[
      'usa w1','el_salvador w2','w3 jamaica','panama w4',
      'w5 costa_rica','w6 guatemala','w7 honduras','canada belize',
      'w8 mexico','barbados w9','w10 trinidad_tobago','nicaragua st_vincent',
    ]},
    semis('w1 w4 w3 w2','w5 w6 w7 w8','w9 w11 w12 w10'),
  ],
  2010: [
    {label:'Preliminary ties · ties 9–11 are single matches',singles:[9,10,11],rows:[
      'bermuda cayman_islands','aruba antigua_barbuda','belize st_kitts','dominica barbados',
      'el_salvador anguilla','nicaragua netherlands_antilles','turks_caicos st_lucia','bahamas british_virgin',
      'grenada us_virgin','montserrat suriname','puerto_rico dominican_rep',
    ]},
    {label:'Second-round ties',rows:[
      'honduras w11','w10 guyana','w9 costa_rica','guatemala w7','usa w4','st_vincent canada',
      'haiti w6','w3 mexico','trinidad_tobago w1','panama w5','jamaica w8','w2 cuba',
    ]},
    semis('w5 w9 w4 w12','w1 w8 w11 w6','w3 w10 w7 w2'),
  ],
  2014: [
    {label:'Preliminary ties',rows:['montserrat belize','turks_caicos bahamas','us_virgin british_virgin','anguilla dominican_rep','aruba st_lucia']},
    {label:'Six groups · winners advance',rows:[
      'el_salvador w4 suriname cayman_islands','guyana trinidad_tobago bermuda barbados',
      'panama nicaragua dominica w2','canada puerto_rico st_kitts w5',
      'guatemala w1 st_vincent grenada','antigua_barbuda haiti curacao w3',
    ]},
    semis('usa jamaica w5 w6','mexico costa_rica w1 w2','honduras w3 w4 cuba'),
  ],
  2018: [
    {label:'Preliminary ties',rows:[
      'nicaragua anguilla','st_kitts turks_caicos','barbados us_virgin','bahamas bermuda',
      'belize cayman_islands','british_virgin dominica','curacao montserrat',
    ]},
    {label:'Second-round ties',rows:[
      'w1 suriname','st_vincent guyana','antigua_barbuda st_lucia','aruba w3','w7 cuba',
      'dominican_rep w5','w6 canada','w2 el_salvador','guatemala w4','puerto_rico grenada',
    ]},
    {label:'Third-round ties',rows:['w2 w4','w10 haiti','w5 w8','w7 w6','w3 w9','jamaica w1']},
    semis('mexico honduras w4 w3','costa_rica panama w2 w6','usa trinidad_tobago w5 w1'),
  ],
};

// Reserve unplayed entrants, in the order they enter the competition.
export function hexSteps(year:number) {
  return paths[year];
}

export function hexOpening(year:number): HistoricalQualZoneSpec {
  const steps=paths[year];
  const initial=steps[0];
  const byeTeamIds=steps.slice(1).flatMap(step=>step.rows.flatMap(row=>row.split(' '))).filter(id=>!isRoute(id));
  return {
    id:'zone_CONCACAF',key:'CONCACAF',name:'CONCACAF Qualifiers',confederation:'CONCACAF',
    directSlots:3,playoffBerths:year>=2006?1:0,zoneStageType:'CONCACAF_HEX',
    currentRound:1,totalRounds:steps.length+1,roundLabel:'Round 1 · '+initial.label,
    formatLabel:'Regional qualifying → three groups of four → Hexagonal',
    isDoubleLeg:true,isKnockoutTies:year!==2002,byeTeamIds,
    groups:initial.rows.map((row,i)=>({
      name:initial.names?.[i] ?? 'R1 Tie '+(i+1-(initial.names?.length??0)),
      nationIds:row.split(' '),
      fixtures:initial.singles?.includes(i+1) ? [[0,1]] : undefined,
    })),
  };
}

export function isRoute(id:string) {
  return /^[wlb]\d+$/.test(id);
}
