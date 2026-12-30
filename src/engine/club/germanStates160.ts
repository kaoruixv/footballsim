import type {Club,Edition,Start} from './types'
import {shuffle} from './match'
import {cupEntrants,cupPairings} from './europeanCupHistory'
import {warning,editionKey,type Calendar} from './calendar'

// One edition per Landesverband. Never draw teams across association
// boundaries or combine the trophies into a single German championship.
type StateFinal={region:string;home:string;away:string;hg:number;ag:number;kicks?:[number,number]}
const finals:Record<string,StateFinal>={
  'GER.StateCups.HH':{region:'Hamburg',home:'r3-GER.5-Vorw.%20Wacker',away:'r3-GER.5-HEBC',hg:1,ag:5},
  'GER.StateCups.HB':{region:'Bremen',home:'r3-GER.5-SV%20Hemelingen',away:'r3-GER.5-Leher%20TS',hg:2,ag:1},
  'GER.StateCups.BER':{region:'Berlin',home:'89be136b9db97fd9678b',away:'82df7b112851aae81d52',hg:2,ag:1},
  'GER.StateCups.BB':{region:'Brandenburg',home:'bd44f2950b456ce32cd4',away:'r3-GER.5-VfB%201921%20Krieschow',hg:1,ag:2},
  'GER.StateCups.TH':{region:'Thüringen',home:'17e6a43d166f3c60e046',away:'r3-GER.5-ZFC%20Meuselwitz',hg:1,ag:0},
  'GER.StateCups.SH':{region:'Schleswig-Holstein',home:'f2fd9a1136349ab6d59a',away:'d2746c71827880fc76ef',hg:1,ag:4},
  'GER.StateCups.BAD':{region:'Baden',home:'e5e5add991d261001bba',away:'f610727f0002bd83a4ba',hg:0,ag:3},
  'GER.StateCups.NDS':{region:'Niedersachsen',home:'r3-GER.5-L%C3%BCneburger%20Sport-Klub%20Hansa',away:'r3-GER.5-TUS%20Bersenbr%C3%BCck',hg:3,ag:3,kicks:[7,6]},
  'GER.StateCups.MV':{region:'Mecklenburg-Vorpommern',home:'6e7386cb06996ecfc50e',away:'668ba81eeb3f7885482f',hg:0,ag:3},
  'GER.StateCups.SBD':{region:'Südbaden',home:'r3-GER.5-Bahlinger%20SC',away:'r3-GER.5-FC%2008%20Villingen',hg:1,ag:0},
  'GER.StateCups.SW':{region:'Südwest',home:'r3-GER.5-TSV%20Schott%20Mainz',away:'r3-GER.5-FK%2003%20Pirmasens',hg:2,ag:1},
  'GER.StateCups.RHL':{region:'Rheinland',home:'r3-GER.5-TuS%20Koblenz',away:'cccfa396739686387ee2',hg:0,ag:1},
  'GER.StateCups.ST':{region:'Sachsen-Anhalt',home:'r3-GER.5-VfB%20Germania%20Halberstadt',away:'2214fbd88261c2de854c',hg:0,ag:4},
  'GER.StateCups.WUE':{region:'Württemberg',home:'8fabf81da6b4cceb1204',away:'07f1f64e90ffe1edd918',hg:1,ag:4},
  'GER.StateCups.NR':{region:'Niederrhein',home:'82889f0477680c1d06d0',away:'r3-GER.5-SC%20St.%20T%C3%B6nis%2011%2F20',hg:4,ag:1},
  'GER.StateCups.MR':{region:'Mittelrhein',home:'81f0b797a36da9d7179d',away:'3221c52afa2cfb08b158',hg:0,ag:0,kicks:[5,6]},
  'GER.StateCups.SN':{region:'Sachsen',home:'5c943801156621eab0ca',away:'63a3c46a8e69e8fccfdf',hg:0,ag:2},
  'GER.StateCups.HE':{region:'Hessen',home:'6615615b39543edc0823',away:'4ceaf6b8aad813775a18',hg:2,ag:1},
  'GER.StateCups.BY':{region:'Bayern',home:'b04bd2722adae0384805',away:'8f2b05acf5a18a0cc8d3',hg:1,ag:1,kicks:[4,2]},
  'GER.StateCups.SL':{region:'Saarland',home:'53134ab2d3c8864d91dd',away:'fd7aa612bf4e4835072e',hg:4,ag:2},
  'GER.StateCups.WF':{region:'Westfalen',home:'be27a075af6fb704d4ef',away:'6a9f38a4976e262818f6',hg:3,ag:0},
}

const berlin='GER.StateCups.BER'
// The Niedersachsen entry follows the amateur bracket. The separate
// 3. Liga and Regionalliga draw awards an independent national slot.
type StateDraw={pairs:[string,string][];days:[string,string];fixed:boolean}
const january:Record<string,StateDraw>={
  [berlin]:{
    pairs:[
      ['r3-GER.5-SV%20Sparta%20Lichtenberg%201911','82df7b112851aae81d52'],
      ['3d5b6cd073fa20faa891','a442179aca2ab52ef280']
    ],
    days:['2026-03-28','2026-03-29'],fixed:false
  },
  'GER.StateCups.BAD':{
    pairs:[
      ['ba71b7f5d086f4fc94de','r3-GER.5-VfR%20Mannheim'],
      ['d435b57cc02689304858',finals['GER.StateCups.BAD'].away]
    ],
    days:['2026-03-18','2026-03-18'],fixed:false
  },
  'GER.StateCups.NDS':{
    pairs:[
      ['r3-GER.5-SV%20Wilhelmshaven',finals['GER.StateCups.NDS'].away],
      [finals['GER.StateCups.NDS'].home,'r3-GER.5-1.FC%20Germania%20Egestorf-Langreder']
    ],
    days:['2026-04-06','2026-04-06'],fixed:true
  }
}

export function stateAvailable(code:string,start?:Start){
  return start==='2026-07-01'||Object.hasOwn(january,code)
}

export function stateDates(start:Start,codes:string[]){
  if(start!=='2026-01-01')return []
  return codes.flatMap(code=>{
    const draw=january[code]
    if(!draw?.fixed)return []
    return draw.pairs.map(([home,away],i)=>({home,away,date:draw.days[i]}))
  })
}

const guests:Record<string,string>={
  '6e7386cb06996ecfc50e':'SV Pastow',
}

export const stateEntries=Object.fromEntries(Object.entries(finals).map(([code,f])=>[code,{
  title:code==='GER.StateCups.NDS'?'Niedersachsenpokal · Amateure':'Landespokal · '+f.region,calendar:'winter' as const,category:'specialist' as const,
  from:code==='GER.StateCups.NDS'?['GER.4.nord']:
    code==='GER.StateCups.BAD'?['GER.3','GER.4.nord','GER.4.sudwest']:
    code===berlin?['GER.4.nord','GER.4.nordost']:['GER.3','GER.4.bayern','GER.4.nord','GER.4.nordost','GER.4.sudwest','GER.4.west']
}]))

export function stateGuests(code:string,start:Start):Record<string,Club>{
  if(start==='2026-01-01'){
    if(code!=='GER.StateCups.BAD')return {}
    // Standalone guest prior, drawn from the January southwest field floor.
    const id='d435b57cc02689304858'
    return {[id]:{id,name:'1. FC Bruchsal',association:'GER',elo:null,estimate:1154}}
  }
  return Object.fromEntries([finals[code].home,finals[code].away].filter(id=>guests[id]).map(id=>
    [id,{id,name:guests[id],association:'GER',elo:null,estimate:1168}]))
}

export function stateFallback(code:string,start:Start):Club[]{
  const ids=code==='GER.Cup'?nationalDraw.map(t=>t.home):
    start==='2026-01-01'?january[code]?.pairs.flat()??[]:[finals[code].home,finals[code].away]
  const prefix='r3-GER.5-'
  const estimate=start==='2026-07-01'?1168:code==='GER.StateCups.BAD'?1154:1129
  return ids.filter(id=>id.startsWith(prefix)).map(id=>({
    id,name:decodeURIComponent(id.slice(prefix.length)),association:'GER',elo:null,estimate
  }))
}

export function stateCup(cal:Calendar,e:Edition,year:number){
  const data=finals[e.competition]
  if(year!==2025){
    e.deferred=true
    warning(e,'Awaiting the association’s new draw, annual admissions and tie regulations. DFB-Pokal nominations are separate.')
    return e
  }
  if(cal.input.start==='2026-07-01'){
    const {home,away,hg,ag,kicks}=data
    for(const id of [home,away])cal.add(e,id)
    const winner=stateWinner(data)
    cal.game(e,{home,away,date:'2026-05-23',stage:'final',leg:1,tie:'final.1',deciding:true,winner,
      source:'historical',publishedDate:true,publishedPairing:true,score:{hg,ag,...(kicks?{kicks}:{}),
        ...(e.competition===berlin?{regulation:[1,1] as [number,number]}:{})}},undefined,true)
    e.complete=true
    e.champion=winner
    warning(e,'Final only. Association winner recorded for the following DFB-Pokal. Replacements and additional state nominations require separate admission decisions.')
    return e
  }
  const draw=january[e.competition]
  const ids=draw?.pairs.flat()??[]
  if(!draw||new Set(ids).size!==4||ids.some(id=>cal.clubs[id]?.association!=='GER'||cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'The association draw requires all four registered semifinalists.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  const timing=draw.fixed?'Announced Easter Monday ties.':'March dates projected inside the association window.'
  warning(e,'Published semifinal draw. '+timing+' Extra time then penalties. DFB-Pokal entry subject to annual eligibility.')
  const matches=draw.pairs.map(([home,away],i)=>cal.game(e,{home,away,stage:'SF',date:draw.days[i],leg:1,
    tie:'SF.'+(i+1),deciding:true,publishedPairing:true,...(draw.fixed?{publishedDate:true as const}:{})},undefined,draw.fixed))
  if(matches.some(g=>!g.winner))return e
  const winner=cal.round(e,'final',[{home:matches[0].winner!,away:matches[1].winner!}],'2026-05-23',1,true)?.[0]
  if(winner){e.complete=true;e.champion=winner}
  return e
}

// First-round order and local dates published by the DFB on June 24.
// Association slots reference the independently recorded state title.
const draw:[string,string,string][]=[
  ['08-21','4709feba99f3e0db6ebd','d19420591e2dcc7d386b'],
  ['08-21','GER.StateCups.BAD','07de8f9fd247697cfcc4'],
  // Duisburg also qualified through 3. Liga. The state final loser was admitted.
  ['08-21','r3-GER.5-SC%20St.%20T%C3%B6nis%2011%2F20','478a0ba720f1101da2d0'],
  ['08-21','GER.StateCups.MV','6029254832ad22dcaefd'],
  ['08-22','bd44f2950b456ce32cd4','9dc993f5eaa282e8d33f'],
  ['08-22','GER.StateCups.HE','fe9e4cbade7d78dec1ea'],
  ['08-22','GER.StateCups.SN','90bc32b9ef440f4ac84b'],
  ['08-22','GER.StateCups.MR','594ac87a270bf613de2a'],
  ['08-22','GER.StateCups.SL','682e1db5954105890edc'],
  ['08-22','GER.StateCups.NR','af4a37c4371effeceefe'],
  ['08-22','GER.StateCups.NDS','51b9a4912ab370462d1e'],
  ['08-22','GER.StateCups.HB','221ac6748323536ebeb0'],
  ['08-22','GER.StateCups.WUE','a95a3d47f02290780ba0'],
  ['08-22','8f2b05acf5a18a0cc8d3','d49ff629ec53063fcbd0'],
  ['08-22','GER.StateCups.RHL','bcccac9bcd84efb520a7'],
  ['08-23','767749b2b1a0d07b7bf6','113e0b3bbb1a494b8bb5'],
  ['08-23','d6e6b2d99803df2897bd','1591022a9d204f697aed'],
  ['08-23','2443cf06a6b74b25433a','59381504c77f11f4d5a9'],
  ['08-23','GER.StateCups.SW','dad44d4f652343a6c27a'],
  ['08-23','511586dc11a0dce0dc0e','cab2e7f401ffd83047b1'],
  ['08-23','GER.StateCups.SBD','4345e4932bf9e2d2a33c'],
  ['08-23','GER.StateCups.BB','c3f74915f5026b4ac007'],
  ['08-23','GER.StateCups.TH','932e888cf6f80abd9d30'],
  ['08-23','a9dbd9c42729813adacd','e12c35213950dcf6b6f1'],
  ['08-23','GER.StateCups.SH','696ee1fc15bb33081a91'],
  ['08-23','ff77dbc335b8c41d05db','ee19e71030305b3b57aa'],
  ['08-24','GER.StateCups.BER','006251c68f71c43fc192'],
  ['08-24','GER.StateCups.WF','b23b818032e4ca0e2d58'],
  ['08-24','GER.StateCups.BY','4ba15ccc1fb9f66f6de6'],
  ['08-24','GER.StateCups.ST','fe95931df8baa37c6ee1'],
  ['09-01','GER.StateCups.HH','8d0ca8006c9e726e1aa0'],
  ['09-02','4a22dc4e6375e134001f','0aed9b97f5d194016111'],
]
export const nationalDraw=draw.map(([day,host,away])=>{
  const data=finals[host]
  const home=data?stateWinner(data):host
  return {date:'2026-'+day,home,away}
})

function stateWinner(f:StateFinal){
  const margin=f.hg-f.ag||(f.kicks?f.kicks[0]-f.kicks[1]:0)
  if(!margin)throw Error('Missing deciding score for '+f.region)
  return margin>0?f.home:f.away
}

export function dfbCup(cal:Calendar,e:Edition,current:Map<string,Edition>){
  const field=nationalDraw.flatMap(m=>[m.home,m.away])
  if(new Set(field).size!==64||field.some(id=>cal.clubs[id]?.association!=='GER'||cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'Incomplete DFB-Pokal registration. All 64 published senior identities required.')
    return e
  }
  for(const id of field)cal.add(e,id)
  warning(e,'Official June 24 first round. Subsequent draws and dates projected. Association nominations and three extra places apply only to this edition.')
  const games=nationalDraw.map(({home,away,date},i)=>cal.game(e,{home,away,stage:'R64',date,tie:'R64.'+(i+1),leg:1,
    deciding:true,publishedPairing:true,publishedDate:true},undefined,true))
  let alive:string[]
  if(games.some(g=>!g.winner)){
    // The June draw identifies every first-round pairing, while the score
    // ledger is incomplete. A later, independently recorded complete R32
    // draw can identify its entrants without manufacturing missing scores
    // or filling in first-round winners. Only apply that evidence before a
    // retrospective historical cutoff and when it agrees with every tie.
    const cutoff=cal.cutoff
    const policy=cal.input.options.resultPolicy
    if(!cutoff||games.some(g=>g.date>=cutoff))return e
    const next=cupEntrants(e.competition,e.season,'R32',cutoff,field,policy)?.slice(0,32)
    if(!next||next.length!==32||!cupPairings(e.competition,e.season,'R32',cutoff,next,policy))return e
    const confirmed=new Set(next)
    if(confirmed.size!==32||games.some(g=>Number(confirmed.has(g.home))+Number(confirmed.has(g.away))!==1||
      (g.winner&&!confirmed.has(g.winner))))return e
    alive=next
    warning(e,'Recorded second-round field retained; unsourced first-round scores and winners remain unknown.')
  }else alive=games.map(g=>g.winner!)
  const pro=new Set(['GER.1','GER.2'].flatMap(c=>Object.keys(current.get(c)?.clubs??{})))
  // Only the July domestic field supplies professional status. The four
  // second-tier first-pot opponents are still licensed clubs in round two.
  for(const [stage,on] of [['R32','2026-10-27'],['R16','2026-12-01'],['QF','2027-02-03'],['SF','2027-04-14'],['final','2027-05-29']]){
    const draw=shuffle(alive.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
    const field=stage==='R32'?[...draw.filter(id=>!pro.has(id)),...draw.filter(id=>pro.has(id))]:draw
    const ties=Array.from({length:field.length/2},(_,i)=>{
      const home=field[i],away=field[field.length-i-1]
      return stage!=='final'&&pro.has(home)&&!pro.has(away)?{home:away,away:home}:{home,away}
    })
    const winners=cal.round(e,stage,ties,on,1,stage==='final')
    if(!winners)return e
    alive=winners
  }
  e.complete=true
  e.champion=alive[0]
  return e
}
