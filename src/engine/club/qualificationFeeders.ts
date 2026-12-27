// R5 transitional feeders. Prefer a complete R3 edition or an explicit
// qualificationNomination ruling. Published opening pairs are never
// replaced by a draw from a later historical outcome.
import {Calendar, season, warning} from './calendar'
import {shuffle} from './match'
import {annexPlan, openingDomesticResult,type CupOutcome} from './qualification'
import type {Edition,Pairing} from './types'

// https://www.fotball.no/turneringer/nm-menn/2026/nm-menn-slik-spilles-4.-runde
const norPairs:Pairing[]=[
  {home:'86d2e8e07a994860f9c6',away:'3708f32bb85adbaedb82'},
  {home:'5838c868601cf07c287b',away:'192ed3d2435341b1da03'},
  {home:'6469ca8bb0bc06b773a6',away:'e17950bdaba731a0866e'},
  {home:'da00341249a5e0f02b21',away:'6a6e12d71e5db5559133'},
  {home:'9020c68489dbd32ef36b',away:'b142c965968fd215d987'},
  {home:'717cdcc7ab32446a16e9',away:'4e42c0b269dbe61e88b4'},
  {home:'36d20cd3fdbd623d76c2',away:'ed9f413cb1379cccfea1'},
  {home:'864710cee5cba8fd5b69',away:'6a84c428a4e9d42331ef'},
]
// https://www.nifootballleague.com/news/2025/december/fixture-update-19-december-2025/
const nirSemis=[
  {home:'e113a3040f8a13d5592a',away:'b6f032c17305c7de0197',date:'2026-01-27'},
  {home:'b92ee2db6c7005c02c18',away:'842b1526b3cf1e9cbd6c',date:'2026-01-28'},
]
const pairs=(field:string[]):Pairing[]=>field.filter((_,i)=>i%2===0).map((home,i)=>({home,away:field[i*2+1]}))
function projectedRound(cal:Calendar,e:Edition,stage:string,field:string[],date:string,neutral=false){
  return cal.round(e,stage,pairs(shuffle(field.slice().sort(),cal.input.seed,e.competition+'/'+e.season+'/'+stage)),date,1,neutral)
}
export function norwayTransitionOutcome(first:string,second:string,higher:ReadonlySet<string>):CupOutcome|undefined{
  const eligible=[...new Set([first,second])].filter(id=>!higher.has(id))
  return eligible.length===0?{passDown:true}:eligible.length===1?{winner:eligible[0]}:undefined
}
export function norwayOpeningCup(cal:Calendar,year:number,order:string[]):Edition|undefined{
  const opening=openingDomesticResult(cal,'NOR',year+1)
  if(!opening?.transitionCupWinner||norPairs.some(p=>!cal.clubs[p.home]||!cal.clubs[p.away]))return
  const p=cal.input.packs.find(p=>p.competition==='NOR.Cup')
  if(p?.opening||p?.ties?.length)return // defer to the R3 pack
  const e=cal.open('NOR.Cup','NM menn',season(year),norPairs.flatMap(p=>[p.home,p.away]))
  warning(e,'NFF draw published 25 September 2025; 7–8 March window. Individual dates and later draws projected; earlier fixtures not imported.')
  // The pairing was published, not the exact day. Preserve pairing and
  // projected match dates by using the normal scheduling constraints.
  const round=norPairs.map((pair,i)=>cal.game(e,{...pair,date:'2026-03-07',stage:'R16',tie:'R16.'+(i+1),leg:1,deciding:true,publishedPairing:true}))
  if(round.some(f=>!f.winner))return e
  let field=projectedRound(cal,e,'QF',round.map(f=>f.winner!),'2026-03-18');if(!field)return e
  field=projectedRound(cal,e,'SF',field,'2026-04-22');if(!field)return e
  const final=projectedRound(cal,e,'final',field,'2026-05-09',true);if(!final)return e
  e.champion=final[0]
  e.complete=true
  return e
}

// Separate qualification dependency from the national-cup championship.
// Accept any upstream R3 complete Cup edition under the stable NOR.Cup ID.
export function settleNorwayTransition(cal:Calendar,e:Edition|undefined,year:number,order:string[]){
  const opening=openingDomesticResult(cal,'NOR',year+1)
  if(!opening?.transitionCupWinner||!e?.complete||!e.champion)return
  if(cal.regulation('NOR.1',season(year))?.qualificationNomination?.cup)return
  if(e.qualificationCup&& !('pending' in e.qualificationCup))return
  const plan=annexPlan('NOR',order,year+1,cal.input.options)
  if(!plan)return
  const higher=new Set(opening.ranked.slice(0,plan.slots.length))
  e.qualificationCup=norwayTransitionOutcome(opening.transitionCupWinner,e.champion,higher)
  if(!e.qualificationCup){
    e.qualificationCup={pending:true}
    warning(e,'Norwegian transition: an eligible 2025 cup winner and a different eligible 2026 winner contest a projected European decider.')
    const tie=cal.tie(e,'transition-europe-final',opening.transitionCupWinner,e.champion,'2026-05-23',1,true)
    if(tie)e.qualificationCup={winner:tie.winner}
  }

}

/** NIFL 2025/26: cup winner enters European playoff final. January
 * cutoff preserves the two published semis. From 2026/27 the 28
 * Premiership/Championship members participate: four European byes. */
export function northernIrelandLeagueCup(cal:Calendar,leagues:Map<string,Edition>,year:number,european:ReadonlySet<string>){
  if(leagues.has('NIR.LeagueCup')||!leagues.has('NIR.1'))return
  if(cal.regulation('NIR.1',season(year))?.leagueCupWinner)return
  const opening=year===2025&&cal.input.start==='2026-01-01'
  const ids=opening?nirSemis.flatMap(m=>[m.home,m.away]):['NIR.1','NIR.2'].flatMap(code=>Object.keys(leagues.get(code)?.clubs??{}))
  if(ids.length<4||ids.some(id=>!cal.clubs[id]))return
  const e=cal.open('NIR.LeagueCup','BetMcLean Cup',season(year),ids)
  leagues.set(e.competition,e)
  let field:string[]|undefined
  if(opening){
    warning(e,'NIFL semi-final schedule published 19 December 2025. Earlier rounds not imported.')
    const games=nirSemis.map((m,i)=>cal.game(e,{...m,stage:'SF',tie:'SF.'+(i+1),leg:1,deciding:true,publishedPairing:true,publishedDate:true},undefined,true))
    if(games.some(g=>!g.winner))return
    field=games.map(g=>g.winner!)
  }else{
    warning(e,'NIFL 2026/27 format: European entrants receive byes. Draws and match dates projected; exceptional membership requires an R3 ruling.')
    const byes=ids.filter(id=>european.has(id))
    if(ids.length!==28||byes.length!==4)return
    field=projectedRound(cal,e,'R1',ids.filter(id=>!byes.includes(id)),year+'-10-06');if(!field)return
    field=projectedRound(cal,e,'R16',[...field,...byes],year+'-11-03');if(!field)return
    field=projectedRound(cal,e,'QF',field,year+'-12-01');if(!field)return
    field=projectedRound(cal,e,'SF',field,(year+1)+'-01-26');if(!field)return
  }
  const final=projectedRound(cal,e,'final',field,(year+1)+'-03-15',true)
  if(final){e.champion=final[0];e.complete=true}
}
