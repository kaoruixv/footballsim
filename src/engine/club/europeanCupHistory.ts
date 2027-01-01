import ledger from './europeanCupResults.json'
import supplement from './europeanCupSupplement.json'
import type {Calendar} from './calendar'
import {day} from '../dateMath'
import type {CupRule, Edition, Pack, Pairing, Score, Options} from './types'
import {shuffle} from './match'

type Game = Pairing & {date:string;score?:Score}
type Round = {stage:string;games:Game[];opens:string;partial:boolean}
const draws = new Map<string,Round[]>()
const fixtures = new Map<string,Game>()
type Policy=Options['resultPolicy']
function expanded(policy:Policy){
  return policy==='europe-v3'||policy==='europe-open-v3'||policy==='europe-v4'||policy==='europe-open-v4'||policy==='europe-v5'||policy==='europe-open-v5'||policy==='europe-v6'||policy==='europe-v7'||policy==='europe-v8'||policy==='europe-open-v8'
}

// Source rows are an immutable factual ledger. Match lookup must include the
// round: a second leg swaps venues and a pairing can recur in other seasons.
for (const [edition,records] of Object.entries(ledger)) {
  const stages = new Map<string,Round>()
  for (const raw of records) {
    const [date,home,away,hg,ag,{stage,kicks,regulation,partial}] = raw as unknown as
      [string,string,string,number,number,{stage:string;partial?:boolean}&Pick<Score,'kicks'|'regulation'>]
    const score = {hg,ag,...(kicks?{kicks}:{}),...(regulation?{regulation}:{})}
    const game = {home,away,date,score}
    const round = stages.get(stage)??{stage,games:[],opens:date,partial:!!partial}
    if(date<round.opens)round.opens=date
    round.games.push(game)
    stages.set(stage,round)
    fixtures.set(edition+'/'+stage+'/'+home+'/'+away,game)
  }
  draws.set(edition,[...stages.values()])
}

// The three remaining 2026–27 Coppa Italia last-16 ties were listed without
// scores in https://en.wikipedia.org/wiki/2026%E2%80%9327_Coppa_Italia.
const januaryItaly = [
  ['2027-01-12','4ef7a4385cdd73a1d7b1','af920a726bd2881fc9cf'],
  ['2027-01-13','074db183ea3f352bdc58','849b243a7191bb5065e1'],
  ['2027-01-26','5f049e6890b06b64b982','994df4dd2e5ab7cc22b8'],
]
const italy = draws.get('ITA.Cup/2026-27')?.find(r=>r.stage==='R16')
if(italy){
  for(const [date,home,away] of januaryItaly){
    const game={date,home,away}
    italy.games.push(game)
    fixtures.set('ITA.Cup/2026-27/R16/'+home+'/'+away,game)
  }
  italy.partial=false
}

// Keep v2's iteration order, draw availability and replay hashes unchanged.
// Only editions touched by the factual supplement need a second stage map.
const size:Record<string,number>={PRE:8,R64:64,R32:32,R24:16,R16:16,QF:8,SF:4,final:2}
const currentDraws=new Map(draws)
const additions=new Map<string,Game>()
for(const [edition,rows] of Object.entries(supplement)){
  const stages=new Map((draws.get(edition)??[]).map(r=>[r.stage,{...r,games:[...r.games]}]))
  for(const raw of rows){
    const [date,home,away,hg,ag,{stage,kicks,regulation}] = raw as unknown as
      [string,string,string,number,number,{stage:string}&Pick<Score,'kicks'|'regulation'>]
    const score={hg,ag,...(kicks?{kicks}:{}),...(regulation?{regulation}:{})}
    const game={home,away,date,score}
    const round=stages.get(stage)??{stage,games:[],opens:date,partial:false}
    if(date<round.opens)round.opens=date
    round.games.push(game)
    stages.set(stage,round)
    additions.set(edition+'/'+stage+'/'+home+'/'+away,game)
  }
  const rounds=[...stages.values()].sort((a,b)=>a.opens.localeCompare(b.opens))
  for(const round of rounds)round.partial=!completeRound(round)
  currentDraws.set(edition,rounds)
}

function phase(stage:string|undefined){
  if(stage==='R3')return 'last-64'
  return stage
}

export function europeanCupResultCount(code:string,season:string,start:string,date:string){
  const rounds=currentDraws.get(code+'/'+season)
  return rounds?.reduce((total,round)=>total+round.games.filter(g=>g.score&&g.date>=start&&g.date<date).length,0)??0
}

export function cupRecord(code:string,season:string,stage:string|undefined,home:string,away:string,policy:Policy='europe-v3'){
  // Both ledgers register every edition in currentDraws. Most projected
  // fixtures are league games with no corresponding cup edition.
  const edition=code+'/'+season
  if(!currentDraws.has(edition))return
  const key=edition+'/'+phase(stage)+'/'+home+'/'+away
  return fixtures.get(key)??(expanded(policy)?additions.get(key):undefined)
}

// Use only a round that has opened by the launch date. Future draws are
// independent of results in the real competition, even after a save advances.
function draw(code:string,season:string,stage:string,cutoff:string,policy:Policy){
  const round=(expanded(policy)?currentDraws:draws).get(code+'/'+season)?.find(r=>r.stage===phase(stage))
  if(!round||round.opens>cutoff||round.partial)return
  return drawFromRound(round)
}

export function cupPairings(code:string,season:string,stage:string,cutoff:string,eligible:string[],policy:Policy='europe-v3'){
  const games=draw(code,season,stage,cutoff,policy)
  if(!games||games.length*2!==eligible.length)return
  const field=new Set(eligible)
  if(!games.every(g=>field.has(g.home)&&field.has(g.away)))return
  // Return only the draw. The calendar applies the score cutoff per leg.
  return games.map(({home,away,date})=>({home,away,date}))
}

export function cupEntrants(code:string,season:string,stage:string,cutoff:string,pool:string[],policy:Policy='europe-v3'){
  const games=draw(code,season,stage,cutoff,policy)
  if(!games)return
  const ids=games.flatMap(g=>[g.home,g.away])
  const active=new Set(ids)
  if(!ids.every(id=>pool.includes(id)))return
  return [...ids,...pool.filter(id=>!active.has(id))]
}


function completeRound(round:Round){
  const firstLegs=drawFromRound(round)
  return !round.partial&&firstLegs.length*2===size[round.stage]
}
function drawFromRound(round:Round){
  return round.games.filter(game=>!round.games.some(g=>g.home===game.away&&g.away===game.home&&g.date<game.date))
}

// Recover only a fully identified elimination field. The first covered round
// may be much later than the tournament's first qualifying round.
export function startCupHistory(cal:Calendar,p:Pack,year:number,rule:CupRule):Edition|undefined {
  const cutoff=cal.cutoff
  if(!cutoff||!rule.generated||p.season!==String(year)+'-'+String(year+1).slice(-2))return
  const key=p.competition+'/'+p.season
  const policy=cal.input.options.resultPolicy
  const rounds=(expanded(policy)?currentDraws:draws).get(key)
  if(!rounds)return
  const start=rounds.findIndex(r=>r.opens<=cutoff&&completeRound(r)&&
    r.games.every(g=>cal.clubs[g.home]&&cal.clubs[g.away]))
  // A mapped tie from an incomplete field is still a dated fact. Retain
  // those games without inventing opponents or guessing a qualifier.
  const earlier=rounds.slice(0,start<0?rounds.length:start)
    .filter(r=>r.opens<=cutoff)
    .flatMap(round=>round.games.filter(g=>cal.clubs[g.home]&&cal.clubs[g.away]).map(game=>({stage:round.stage,game})))
  if(start<0&&!earlier.length)return
  const opening=rounds[start]
  let field=opening?drawFromRound(opening).flatMap(g=>[g.home,g.away]):[]
  const edition=cal.open(p.competition,p.title,p.season,field)
  for(const {stage,game} of earlier){
    cal.tie(edition,stage,game.home,game.away,game.date)
  }
  if(!opening){
    edition.deferred=true
    edition.warnings.push('Only verified cup ties with identified clubs are available. Progression withheld.')
    return edition
  }
  if(opening.stage!=='PRE'&&opening.stage!=='R64'){
    edition.warnings.push('Complete cup draw from '+opening.stage+'. Earlier rounds may be incomplete.')
  }

  // Draws after the cutoff stay seeded. Use the existing competition rules
  // and date windows for the still unknown part of the bracket.
  const stages=p.competition==='ITA.Cup'?['PRE','R32','R24','R16','QF','SF','final']:
    ['R64','R32','R16','QF','SF','final']
  const order=stages.slice(stages.indexOf(opening.stage))
  const rules=rule.rounds.slice(-order.length)
  for(const [index,stage] of order.entries()){
    const settings=rules[index]
    const published=draw(p.competition,p.season,stage,cutoff,policy)
    const fallback=(settings.on<'07-01'?year+1:year)+'-'+settings.on
    // The congestion resolver can move a projected game several days earlier.
    // Keep an unannounced next round outside the historical period.
    const earliest=day(cutoff,14)
    const date=published?.[0]?.date??(fallback<earliest?earliest:fallback)
    if(index>0&&p.competition==='ITA.Cup'&&(stage==='R32'||stage==='R16')){
      // Serie A seeds enter at separate rounds. Their entry does not depend
      // on which simulated teams survived an earlier tie.
      const prior=rounds.find(r=>r.stage===order[index-1])
      const current=rounds.find(r=>r.stage===stage)
      if(!prior||!current)return edition
      const previous=new Set(prior.games.flatMap(g=>[g.home,g.away]))
      const seeds=current.games.flatMap(g=>[g.home,g.away]).filter(id=>!previous.has(id))
      if(!seeds.every(id=>cal.clubs[id]))return edition
      for(const id of seeds)cal.add(edition,id)
      field.push(...seeds)
    }
    const entrants=shuffle(field.slice().sort(),cal.input.seed,key+'/'+stage)
    const projected=entrants.flatMap((home,i)=>i%2===0?[{home,away:entrants[i+1]}]:[])
    // A published home-and-away tie overrides a single-leg template
    // (notably the 2025–26 Greek Cup semifinals). The away leg has an
    // independent historical cutoff and may still be playable.
    const rows=rounds.find(r=>r.stage===stage)
    const legs=published&&rows&&rows.games.length===2*published.length?2:settings.legs
    const winners=cal.round(edition,stage,projected,date,legs,settings.neutral,settings.directKicks)
    if(!winners)return edition
    field=winners
  }
  edition.champion=field[0]
  edition.complete=true
  return edition
}

// Use the full proper English field only when every opening entrant and
// every club entering after a bye is loaded. January packs already have
// their own FA Cup third round and EFL semifinal draw.
export function englishOpening(cal:Calendar,code:string,label:string){
  const cutoff=cal.cutoff
  if(!cutoff||cal.origin>='2026-01-01'&&label==='2025-26')return
  const lower=(stage:string)=>draw(code,label,stage,cutoff,cal.input.options.resultPolicy)?.flatMap(g=>[g.home,g.away])??[]
  const division=(tier:number)=>Object.keys(cal.input.packs.find(p=>p.competition==='ENG.'+tier)?.clubs??{})
  if(code==='ENG.FA'){
    const first=draw(code,label,'R1',cutoff,cal.input.options.resultPolicy)
    const upper=[...division(1),...division(2)]
    const ids=lower('R1')
    if(!first||ids.length!==80||upper.length!==44||!ids.every(id=>cal.clubs[id])||upper.some(id=>ids.includes(id)))return
    return {fa:true as const,lower:ids,upper,first:first[0].date,second:draw(code,label,'R2',cutoff,cal.input.options.resultPolicy)?.[0]?.date}
  }
  if(code==='ENG.EFL'&&label==='2025-26'){
    const stage=lower('PRE').length?'PRE':'R1'
    const ids=lower(stage)
    const upper=division(1)
    if(ids.length!==(stage==='PRE'?4:70)||upper.length!==20||!ids.every(id=>cal.clubs[id]))return
    const others=[2,3,4].flatMap(division).filter(id=>!ids.includes(id))
    if(stage==='PRE'&&others.length!==68)return
    return {fa:false as const,lower:ids,upper,first:stage,others}
  }
}
