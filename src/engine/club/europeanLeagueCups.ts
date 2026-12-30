import {day, editionKey, warning, type Calendar} from './calendar'
import {roundRobin, standings} from './formats'
import {shuffle} from './match'
import type {Edition, Row, Pack, Start, Options} from './types'
import {knownRegistryField,type RegistryField} from './registryRules'

type Editions = Map<string, Edition>

export const europeanLeagueCups = {
  'SCO.ChallengeCup': {title:'Scottish Challenge Cup', from:['SCO.1','SCO.2','SCO.3','SCO.4'], calendar:'winter' as const, category:'league-cup' as const},
  'ISL.LeagueCupA': {title:'Lengjubikar karla A', from:['ISL.1','ISL.2'], calendar:'summer' as const, category:'league-cup' as const}
}

// KSÍ's original 2026 draw, including Völsungur at the January cutoff.
const icelandDraw = [
  'd6fa30ff5e309a3e912b 683a2abee289bca594e0 e1a40980f6fd85c50c80 9da8a8be16ff77886d7a 6e0b9f99dd222d025354 b2c15606c8010a4786ad',
  '9c12bb048441af45dda4 fb1652371b6bfa502129 2b40ac41eb171c786676 9d6c43004528007dc521 d5dde084399201c366ae 4036df4c74ff36066763',
  '6ec31578e151e2c18be2 6c67dc630ebafdc4800d 2f255bf91875be885fe0 719b3c3384f2a13a5c69 c772ab0068ce7fa1d3f6 740828790f32250e8b90',
  'cf65215d953936027f0c f465d023a5ccbe97193a ac465b500073334b3979 6e9a88e63ec44f1ebcdf 2634995e5700c14867dc 20f9fbe937b12b30c4e7'
].map(row=>row.split(' '))

function projectedGroups(cal:Calendar,e:Edition,field:string[],prior:Editions) {
  const ranks = new Map<string,number>()
  for(const code of ['ISL.1','ISL.2']) {
    const league = prior.get(code)
    if(league?.complete)for(const row of league.table??[])ranks.set(row.club,(code==='ISL.1'?0:12)+row.rank)
  }
  const order = field.slice().sort((a,b)=>(ranks.get(a)??99)-(ranks.get(b)??99)||a.localeCompare(b))
  const groups:string[][] = [[],[],[],[]]
  for(let i=0;i<6;i++) {
    const pot = shuffle(order.slice(i*4,i*4+4),cal.input.seed,editionKey(e)+'/pot/'+i)
    pot.forEach((id,j)=>groups[j].push(id))
  }
  return groups
}

// SPFL, 17 December 2025, last identity resolved by the 22 December tie.
const lastSixteen = [
  {home:'d54c49b96dbc55fdb67b',away:'6a567d5f4c5879633a5d'}, // Airdrie v Montrose
  {home:'9efa29f878f6c4b647d6',away:'a565bd20e1ac7f184b89'}, // Arbroath v East Fife
  {home:'369510e44a2ee306687d',away:'cbec259634dcf83525b0'}, // Ayr v Stranraer
  {home:'ed55ce96af9404ac42ea',away:'c2134e5837f93e2e4144'}, // Partick v Inverness
  {home:'b98edb9f8d3abe331982',away:'b637b55e7d761f4ee2df'}, // Queen's Park v Forfar
  {home:'50e685bb3301ef160574',away:'46a750f1451ef524cf11'}, // Raith v Queen of
  {home:'f8109886840fd62280f8',away:'53d6796ca1b1379f91a0'}, // St Johnstone v Ross County
  {home:'5704011d8cf96f60aa8d',away:'dcc395a640b28dd209de'}, // Stirling v Stenhousemuir
]

export function scottishReservations(start:Start,packs:Pack[]) {
  if(start!=='2026-01-01'||!packs.some(p=>p.competition==='SCO.ChallengeCup'))return []
  return lastSixteen.map(pair=>({...pair,date:'2026-01-06'}))
}

// Pot pairs form three perfect matchings. A second cyclic shift gives
// each club a different opponent on its return visit to the same pot.
// SPFL 17 July 2025 roster. These are squad identities, never a new
// season's waiver decisions. Only a dated, explicit field can select them.
const challengeB:Record<string,{name:string;parent:string}>={
  'a19352550e9ab43fe2b9':{name:'Aberdeen B',parent:'67f1d6f46b210053b196'},
  '89d0081b57c1434adb00':{name:'Celtic B',parent:'954ba60632d0430aabb2'},
  'fd2b5d0b1eac7335571f':{name:'Dundee B',parent:'824d4e4112a883ac1829'},
  '159c7a46951288c41c77':{name:'Dundee United B',parent:'17a0b545941b004a675d'},
  '1f6a6f4746151d65ce68':{name:'Heart of Midlothian B',parent:'b9706637d41b951bf990'},
  'a22085f9df26dfad8199':{name:'Hibernian B',parent:'d3261f35fb89d48f20f9'},
  '8d4ab90f096075efbd7b':{name:'Kilmarnock B',parent:'d6f0f5a3848600f6ef45'},
  'd4d687663d1e175a6c86':{name:'Motherwell B',parent:'1e7f00f47b9068be7ab7'},
  '877e2602e24f19590b1f':{name:'Rangers B',parent:'82e42107d39bc29bed9c'},
  'c93a0ba909a18e360d3f':{name:'St Mirren B',parent:'97574ced5a60d3756c4b'},
}
const invited2026=new Set([
  'bac98346179b2c488f19',
  '801d5ab57e53753330ff',
  'e4b3aefa2a432330ccf7',
  'd92c8732aaf076152cc8',
  'cdcf902418d7d2e209b1',
  '3468ac637587d202aafd',
  '3d35f29efbf6ac315c5d',
  '415c4f70fdb3efe26ad8',
  '38ffdf6319dce6441a0e',
  '0dd1935dc17fe9661486',
])

export function registerScottishB(packs:Pack[],options:Options):Options{
  if(!packs.some(p=>p.competition==='SCO.ChallengeCup'))return options
  const requested=new Set<string>()
  for(const [key,rules] of Object.entries(options.regulations??{})){
    if(!key.startsWith('SCO.ChallengeCup/'))continue
    const packet=rules.registryField
    if(!knownRegistryField(packet,packs[0].start)||packet.groups.length!==2||
      packet.groups.some(g=>g.length!==10)||new Set(packet.groups.flat()).size!==20)continue
    const [guests,colts]=packet.groups
    if(key==='SCO.ChallengeCup/2026-27'&&packs[0].start==='2026-07-01'&&guests.some(id=>!invited2026.has(id)))continue
    for(const id of colts)if(Object.hasOwn(challengeB,id))requested.add(id)
  }
  if(!requested.size)return options
  const reserve=[...options.reserve??[]],parents={...options.reserveParents}
  const known=new Set([...packs.flatMap(p=>Object.keys(p.clubs)),...reserve.map(c=>c.id)])
  for(const id of requested){
    const {name,parent}=challengeB[id]
    if(parents[id]&&parents[id]!==parent)continue
    if(!known.has(id))reserve.push({id,name,association:'SCO',elo:null,estimate:1476})
    parents[id]=parent
  }
  return {...options,reserve,reserveParents:parents}
}

function scottishLeague(cal:Calendar,e:Edition,year:number,current:Editions,declared?:RegistryField) {
  const members=(code:string)=>Object.keys(current.get(code)?.clubs??{})
  const [guests=[],colts=[]]=declared?.groups??[]
  const parents=cal.input.options.reserveParents??{}
  const championship=members('SCO.2')
  const pots=[members('SCO.3'),members('SCO.4'),guests,colts]
  const ids=pots.flat()
  const top=new Set(members('SCO.1'))
  const july=year===2026&&cal.input.start==='2026-07-01'
  if((july&&guests.some(id=>!invited2026.has(id)))||declared?.groups.length!==2||
    pots.some(g=>g.length!==10)||championship.length!==10||
    new Set([...championship,...ids]).size!==50||new Set(colts.map(id=>parents[id])).size!==10||
    colts.some(id=>!top.has(parents[id])||cal.clubs[id].association!=='SCO')||
    guests.some(id=>top.has(id)||parents[id]||cal.clubs[id].association!=='SCO')) {
    e.deferred=true
    warning(e,'Requires dated confirmation of ten distinct Premiership B teams and ten wildcard invitations.')
    return
  }
  for(const id of [...championship,...ids])cal.add(e,id)
  warning(e,'Dated invitations plus current divisions. Projected schedule and draw using the 2026/27 rules. Disciplinary tiebreak projected by lot if cards are missing.')
  const draw=(ids:string[],key:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+key)
  const pools=pots.map((ids,i)=>draw(ids,'pot'+i))
  e.splits=pools
  const days=['08-11','08-25','09-08','09-22','09-26','10-13']
  const rounds=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]]
  days.forEach((when,i)=>{
    const reverse=i>=3
    for(const [a,b] of rounds[i%3])pools[a].forEach((left,j)=>{
      const right=pools[b][(j+Number(reverse))%10]
      const pair=reverse&&b!==3?{home:right,away:left}:{home:left,away:right}
      cal.game(e,{...pair,stage:'league',round:i+1,date:year+'-'+when})
    })
  })
  const discipline=cal.regulation(e.competition,e.season)?.ranking?.discipline
  e.table=standings(ids,e.fixtures,{},{order:['gd','gf','won','discipline'],discipline},cal.input.seed,editionKey(e))
  if(e.fixtures.some(f=>!f.score))return
  const qualified=e.table.slice(0,22).map(r=>r.club)
  const seeds=draw([...championship,...qualified.slice(0,6)],'seeds')
  const others=draw(qualified.slice(6),'others')
  const pairs=seeds.map((id,i)=>i%2?{home:others[i],away:id}:{home:id,away:others[i]})
  return cal.round(e,'R32',pairs,year+'-11-03',1,false,true)
}

function scotland(cal:Calendar,e:Edition,year:number,current:Editions,declared?:RegistryField) {
  const knockout=(clubs:string[],stage:string,date:string)=>{
    const draw=shuffle(clubs.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    const pairs=Array.from({length:draw.length/2},(_,i)=>({home:draw[i*2],away:draw[i*2+1]}))
    return cal.round(e,stage,pairs,date,1,stage==='final',stage!=='final')
  }
  let clubs:string[]|undefined
  if(year===2025) {
    const eligible = new Set(['SCO.2','SCO.3','SCO.4'].flatMap(code=>Object.keys(current.get(code)?.clubs??{})))
    const ids = lastSixteen.flatMap(m=>[m.home,m.away])
    if(new Set(ids).size!==16||ids.some(id=>!eligible.has(id)||!cal.clubs[id]||cal.clubs[id].placeholder)) {
      e.deferred=true
      warning(e,'The declared last 16 require the 16 named senior participants.')
      return e
    }
    for(const id of ids)cal.add(e,id)
    warning(e,'SPFL last 16 as published in December 2025. No earlier ties replayed. Later draws and dates projected.')
    const matches = lastSixteen.map((pair,i)=>cal.game(e,{
      ...pair,stage:'R16',tie:'R16.'+(i+1),leg:1,date:'2026-01-06',deciding:true,directKicks:true,
      publishedPairing:true,publishedDate:true
    },undefined,true))
    if(matches.some(m=>!m.winner))return e
    clubs=matches.map(m=>m.winner!)
  }else{
    const last32=scottishLeague(cal,e,year,current,declared)
    if(!last32)return e
    clubs=knockout(last32,'R16',year+'-11-24')
  }
  if(!clubs)return e
  const dates=year===2025?['01-27','02-24','04-04']:['01-12','02-09','04-03']
  for(const [i,stage] of ['QF','SF','final'].entries()){
    clubs=knockout(clubs,stage,(year+1)+'-'+dates[i])
    if(!clubs)return e
  }
  e.complete=true
  e.champion=clubs[0]
  return e
}

export function europeanLeagueCup(cal:Calendar,e:Edition,year:number,current:Editions,prior:Editions,declared?:RegistryField):Edition {
  if(e.competition==='SCO.ChallengeCup')return scotland(cal,e,year,current,declared)
  const hold = (reason:string) => {
    e.deferred = true
    warning(e,reason)
    return e
  }
  if(year===2026&&cal.input.start==='2026-07-01')return hold('The 2026 Lengjubikar ended before the July start.')
  const divisions = ['ISL.1','ISL.2'].map(code=>Object.keys(current.get(code)?.clubs??{}))
  const clubs = new Set(divisions.flat())
  if(divisions.some(ids=>ids.length!==12)||clubs.size!==24)return hold('Requires both current twelve-club Icelandic divisions.')
  const groups = year===2026?icelandDraw.map(g=>g.slice()):projectedGroups(cal,e,[...clubs],prior)
  if(new Set(groups.flat()).size!==24||groups.flat().some(id=>!clubs.has(id)||!cal.clubs[id]||cal.clubs[id].placeholder))
    return hold('A declared entrant is unavailable in the active field.')
  warning(e,year===2026?'December 2025 KSÍ groups. Dates and venues projected from the preseason window.':
    'Provisional continuation of the 2026 format. Current first and second tiers drawn in six projected strength pots.')
  for(const id of groups.flat())cal.add(e,id)
  e.splits = groups
  e.phaseTables = {}
  const tables = groups.map((group,i)=>{
    const stage = 'group-'+(i+1)
    const fixtures = roundRobin(group,1).flatMap((pairs,j)=>pairs.map(pair=>cal.game(e,{
      ...pair,stage,round:j+1,date:day(year+'-01-30',7*j)
    })))
    const tied:string[][] = []
    const rows = standings(group,fixtures,{},{
      order:['gd','gf','headPoints','headGd','headGoals','headAwayGoals']
    },cal.input.seed,editionKey(e)+stage,[],[],tied)
    e.phaseTables![stage] = rows
    return {rows,tied}
  })
  e.table = tables.flatMap(t=>t.rows)
  if(e.fixtures.some(f=>!f.score))return e
  const winners = tables.map(({rows,tied},i)=>{
    const level = tied.find(ids=>ids.includes(rows[0].club))
    if(!level)return rows[0]
    // KSÍ art. 21.3 requires a deciding match when qualification is at stake.
    let holder = rows[0]
    for(let j=1;j<level.length;j++) {
      const result = cal.round(e,'playoff-'+(i+1)+'-'+j,[{home:holder.club,away:rows[j].club}],
        day(year+'-03-03',3*(j-1)),1,true,true)
      if(!result)return
      if(result[0]===rows[j].club)holder=rows[j]
    }
    return holder
  })
  if(winners.some(row=>!row))return e
  const semi = (a:Row,b:Row) => {
    const comparison = b.points-a.points||b.gd-a.gd||b.gf-a.gf
    const [home,away] = comparison>0?[b.club,a.club]:comparison<0?[a.club,b.club]:
      shuffle([a.club,b.club],cal.input.seed,editionKey(e)+'/hosts/'+a.club)
    return {home,away}
  }
  const finalists = cal.round(e,'SF',[semi(winners[0]!,winners[2]!),semi(winners[1]!,winners[3]!)],year+'-03-14',1,false,true)
  if(!finalists)return e
  const final = shuffle(finalists,cal.input.seed,editionKey(e)+'/final')
  const result = cal.round(e,'final',[{home:final[0],away:final[1]}],year+'-03-21',1,false,true)
  if(result){e.champion=result[0];e.complete=true}
  return e
}
