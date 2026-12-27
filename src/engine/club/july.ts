import type { Club } from './types'
import type { Access } from './access'

// Only the July 2026 timeline can use the later entrants already known
// at its cutoff. Keep selectors independent of private database IDs.
const late:Record<string,Record<string,string>> = {
  'cl.direct': {
    ENG:'Arsenal|Manchester City|Manchester United|Aston Villa|Liverpool',
    ITA:'Internazionale|Napoli|Roma|Como 1907', ESP:'Barcelona|Real Madrid|Villarreal|Atlético Madrid|Real Betis',
    GER:'Bayern München|Dortmund|Leipzig|Stuttgart', FRA:'Paris Saint-Germain|Lens|Lille',
    NED:'PSV Eindhoven|Feyenoord', POR:'FC Porto|Sporting CP', BEL:'Club Brugge',
    CZE:'Slavia Praha', TUR:'Galatasaray', UKR:'Shakhtar'
  },
  'cl.PC':{ NOR:'Viking FK', GRE:'AEK Athens', AUT:'LASK', SCO:'Celtic' },
  'cl.Q3L':{ FRA:'Lyonnais', NED:'NEC Nijmegen', BEL:'Saint-Gilloise', CZE:'Sparta Praha', NOR:'Bodø/Glimt', GRE:'Olympiacos' },
  'el.direct':{
    ENG:'Bournemouth|Sunderland|Crystal Palace', ITA:'AC Milan|Juventus', ESP:'Real Sociedad|Celta Vigo',
    GER:'Hoffenheim|Leverkusen', FRA:'Marseille|Rennais', NED:'AZ Alkmaar', POR:'Torreense'
  },
  'el.P':{ BEL:'Sint-Truiden', CZE:'MFK Karviná', TUR:'Trabzonspor', NOR:'Lillestrøm', GRE:'OFI Crete' },
  'el.Q3M':{ AUT:'Salzburg', SCO:'Rangers FC', POL:'Jagiellonia' },
  'co.PM':{ ENG:'Brighton', ITA:'Atalanta', ESP:'Getafe', GER:'Freiburg', FRA:'Monaco' }
}

export function julyEntries(clubs:Record<string,Club>, published:Set<string>) {
  const routes:Access={}
  const used=new Set(published)
  // All placeholders added below immediately enter used.
  const available=Object.values(clubs)
  for (const [slot,hosts] of Object.entries(late)) {
    routes[slot]=[]
    for (const [association,names] of Object.entries(hosts)) for (const name of names.split('|')) {
      const match=available.find(c=>c.association===association && !used.has(c.id) && c.name.includes(name))
      const id=match?.id ?? 'c4-july-'+association+'-'+name.replace(/[^a-z0-9]/gi,'')
      if (!match) clubs[id]={id,name,association,elo:null,estimate:1450,placeholder:true}
      routes[slot].push(id)
      used.add(id)
    }
  }
  return routes
}

// Relative seed bands, not coefficient points. Equal five-season scores
// share a band. Qualifying entries follow public tie number then side,
// skipping dependency slots. Later entries follow the selectors above.
const bands:Record<string,number[]>={
  'cl.Q1':[30,41,18,69,46,22,59,36,10,41,34,47,5,62,30,61,2,47,41,20,57,34,52,26,50,30,47,2],
  'cl.Q2':[29,99,39,84,76,33,99,62,93,79,111,42,86,51],
  'el.Q1':[66,23,96,15,46,27,32,18,73,21,27,103],
  'el.Q2':[30,90,38,102,60,64,101,82,91,33,133,101],
  'co.Q1':[20,36,16,22,10,56,17,46,27,20,32,17,32,9,27,18,6,27,9,56,9,22,2,22,1,53,4,36,8,46,9,36,22,11,30,15,27,18,22,13,14,49,7,43,9,22,9,40,10,30,32,12],
  'co.Q2':[68,71,76,12,62,3,83,20,78,8,43,26,29,39,29,42,28,45,35,21,54,18,20,58,20,48,30,33,31,34,32,37,34,32,26,88,24,119,112,25,106,25,95,89,27,87,66,40,47,19,21,74,27,77],
  'cl.direct':[139,140,129,131,142,141,118,134,72,138,144,113,136,127,145,135,115,85,143,65,123,125,124,130,132,128,97,104,108],
  'cl.PC':[38,81,75,97],
  'cl.Q3L':[121,60,100,94,120,116],
  'el.direct':[80,80,80,122,126,110,70,67,137,105,92,117,63],
  'el.P':[55,45,50,38,44],
  'el.Q3M':[98,114,77],
  'co.PM':[80,132,70,109,107]
}
export function julySeeding(routes:Access,packs:import('./types').Pack[]) {
  const result:Record<string,number>={}
  const fields={...routes}
  for (const p of packs) for (const tie of (p.ties as import('./types').Draw[]).slice().sort((a,b)=>a.id<b.id?-1:1)) {
    const slot=tie.id.slice(0,5)
    for (const side of [tie.first,tie.second]) if ('club' in side) (fields[slot]??=[]).push(side.club)
  }
  for (const [slot,ids] of Object.entries(fields)) {
    if (bands[slot]?.length===ids.length) ids.forEach((id,i)=>result[id]=bands[slot][i])
  }
  return result
}

// Opening draw seed positions belong to slots, never to a future winner.
// Published Q1/Q2 draw order, indexed by the numeric part of each C0.18
// tie ID. 1 = first slot, 2 = second. No side asserted for the six
// Conference champions-path loser ties. See R2-FIXTURES.md.
const seedSides:Record<string,string>={
  'cl.Q1':'22112222211111', 'cl.Q2':'22222211222211',
  'el.Q1':'111112', 'el.Q2':'212222222',
  'co.Q1':'22221111222222221111222221',
  'co.Q2':'------1111111222222222222222222222222222222111111'
}
export function openingSeed(id:string){
  const side=seedSides[id.slice(0,5)]?.[Number(id.slice(6))-1]
  return side==='1'?'first':side==='2'?'second':undefined
}
