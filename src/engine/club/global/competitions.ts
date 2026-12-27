import {continentalEvents,premier} from './continental'
import {continental} from './catalogue'
import {Calendar,warning} from '../calendar'
import {check,shuffle} from '../match'
import {roundRobin,standings} from '../formats'
import type {Edition,Pack} from '../types'
import {annualQualifiers, confirmed, isGlobal, confederations, cwcAccess, type Award, type GlobalSnapshot} from './qualification'

const icTitle='FIFA Intercontinental Cup', cwcTitle='FIFA Club World Cup'
function archive(cal:Calendar,s:GlobalSnapshot,code:string,year:number,awards:Award[],champion:string){
  const ids=awards.map(a=>a.club)
  check(ids.every(id=>cal.clubs[id]),'Historical FIFA club absent from registry')
  const e=cal.open(code,code==='FIFA.ic'?icTitle:cwcTitle,String(year),ids)
  e.complete=true;e.champion=champion;e.globalQualification=awards
  warning(e,'Confirmed historical participants and winner; historical fixtures not yet imported.')
}
const uefaAward=(club:string,date:string,source:string,status:Award['status']='confirmed'):Award=>({club,confederation:'UEFA',route:'UEFA Champions League winner',source,status,knownBy:date})
/** Intercontinental Cup: five matches, regional first round rotates AFC/CAF.
 * Dates for simulated editions are provisional; actual historical fixtures
 * are never reconstructed. The downstream matches depend on scored ties. */
function intercontinental(cal:Calendar,e:Edition,awards:Award[],year:number){
  const club=(conf:string)=>awards.find(a=>a.confederation===conf)?.club
  const ofc=club('OFC'),africa=club('CAF'),asia=club('AFC'),north=club('CONCACAF'),south=club('CONMEBOL'),europe=club('UEFA')
  const first=year%2===0?asia:africa,second=year%2===0?africa:asia
  const cutoff=cal.input.options.historicalCutoff??cal.input.start
  const play=(stage:string,a:string|undefined,b:string|undefined,date:string,neutral=false)=>{
    if(!a||!b)return
    if(date<cutoff){e.deferred=true;warning(e,'Historical fixture missing. No inferred result.');return}
    return cal.tie(e,stage,a,b,date,1,neutral,stage)?.winner
  }
  const r1=play('African-Asian-Pacific play-off',first,ofc,year+'-09-15')
  const africanAsianPacific=play('African-Asian-Pacific Cup',second,r1,year+'-10-20')
  const americas=play('Derby of the Americas',south,north,year+'-12-09',true)
  const challenger=play('Challenger Cup',africanAsianPacific,americas,year+'-12-13',true)
  const winner=play('final',europe,challenger,year+'-12-17',true)
  if(winner){e.champion=winner;e.complete=true}
}
export function cwcTournament(cal:Calendar,e:Edition,awards:Award[],year:number){
  check(awards.length===32&&new Set(awards.map(a=>a.club)).size===32,'Incomplete CWC field')
  // Use constrained seeded draw: max two UEFA, otherwise one per
  // confederation, and no same-association group. No fallback arbitrary draw.
  const group:string[][]=Array.from({length:8},()=>[])
  const byId=new Map(awards.map(a=>[a.club,a.confederation]))
  const field=shuffle(awards.map(a=>a.club).sort(),cal.input.seed,'global-v1/cwc/'+year)
  // Place UEFA first, then others. Backtrack on constraints.
  field.sort((a,b)=>Number(byId.get(b)==='UEFA')-Number(byId.get(a)==='UEFA'))
  function draw(index:number):boolean{
    if(index===field.length)return true
    const id=field[index],c=byId.get(id),seenEmpty=new Set<number>()
    for(let i=0;i<8;i++){
      const g=group[i]
      if(g.length===4||g.filter(x=>byId.get(x)===c).length>=(c==='UEFA'?2:1)||
        g.some(x=>cal.clubs[x].association===cal.clubs[id].association))continue
      if(!g.length&&seenEmpty.has(0))continue
      if(!g.length)seenEmpty.add(0)
      g.push(id);if(draw(index+1))return true;g.pop()
    }
    return false
  }
  check(draw(0),'CWC draw constraints cannot be satisfied')
  e.splits=group;e.phaseTables={}
  for(let i=0;i<8;i++){
    const stage='Group '+String.fromCharCode(65+i)
    roundRobin(group[i],1).forEach((round,r)=>round.forEach(({home,away})=>cal.game(e,{home,away,stage,round:r+1,date:year+'-06-'+String(15+r*5).padStart(2,'0'),neutral:true})))
    e.phaseTables[stage]=standings(group[i],e.fixtures.filter(f=>f.stage===stage),{},{order:['headPoints','headGd','headGoals','gd','gf','discipline']},cal.input.seed,'global-v1/cwc/'+year+'/'+stage)
  }
  if(e.fixtures.some(f=>!f.score))return
  const pairs=(i:number,j:number)=>({home:e.phaseTables!['Group '+String.fromCharCode(65+i)][0].club,away:e.phaseTables!['Group '+String.fromCharCode(65+j)][1].club})
  let field16=cal.round(e,'R16',[pairs(0,1),pairs(2,3),pairs(1,0),pairs(3,2),pairs(4,5),pairs(6,7),pairs(5,4),pairs(7,6)],year+'-06-29',1,true)
  for(const [stage,date] of [['QF','07-04'],['SF','07-08'],['final','07-13']]){
    if(!field16)return
    const next=field16;field16=cal.round(e,stage,next.filter((_,i)=>i%2===0).map((home,i)=>({home,away:next[i*2+1]})),year+'-'+date,1,true)
  }
  if(field16){e.complete=true;e.champion=field16[0]}
}
export function globalCompetitions(cal:Calendar,packs:Pack[]){
  const selected=packs.filter(p=>isGlobal(p.competition))
  if(!selected.length)return
  const s=selected[0].global
  check(s&&s.version==='global-v1'&&s.start===cal.input.start,'Missing global club snapshot')
  for(const p of selected)check(JSON.stringify(p.global)===JSON.stringify(s),'Conflicting global qualification snapshots')
  const ic=selected.some(p=>p.competition==='FIFA.ic'),cwc=selected.some(p=>p.competition==='FIFA.cwc')
  const played=selected.flatMap(p=>continental(p.competition)&&premier[p.competition]?[premier[p.competition]!]:[])
  const outcomes=selected.some(p=>continental(p.competition))?continentalEvents(cal,selected):undefined
  if(!ic&&!cwc)return
  const yearNow=Number(cal.input.date.slice(0,4))
  const u=s.uefa
  if(ic){
    for(const y of [2024,2025]){
      const id=y===2024?u['Real Madrid']:u['Paris Saint-Germain']
      archive(cal,s,'FIFA.ic',y,[...confirmed(s,'fifa_ic',y),uefaAward(id,y+'-06-02',y===2024?'fifa_ic24':'fifa_ic25')],id)
    }
  }
  if(cwc){
    const awards=confirmed(s,'fifa_cwc',2025)
    const european=Object.values(u).map(club=>({club,confederation:'UEFA' as const,route:'confirmed 2025 field',source:'fifa_groups25',status:'confirmed' as const,knownBy:'2025-06-02'}))
    archive(cal,s,'FIFA.cwc',2025,[...awards,...european],u['Chelsea FC'])
  }
  const cycle:Award[]=[...confirmed(s,'fifa_cwc',2029),uefaAward(u['Paris Saint-Germain'],'2025-05-31','fifa_psg29')]
  for(let year=2026;year<=yearNow;year++){
    const {awards,summaries}=annualQualifiers(s,year,cal.input.date,cal.clubs,cal.input.seed,played)
    for(const a of outcomes?.get(year)??[])if(a.knownBy<cal.input.date&&!awards.some(b=>b.confederation===a.confederation))awards.push(a)
    const prior=cal.editions.find(e=>e.competition==='UEFA.cl'&&e.season===String(year-1)+'-'+String(year).slice(2))
    if(year===2026&&s.start==='2026-07-01')awards.push(uefaAward(u['Paris Saint-Germain'],'2026-05-30','uefa_final26'))
    else if(prior?.complete&&prior.champion)awards.push(uefaAward(prior.champion,prior.fixtures.at(-1)?.date??year+'-06-01','UEFA.cl/'+prior.season,'simulated'))
    if(ic){
      const e=cal.open('FIFA.ic',icTitle,String(year),awards.map(a=>a.club))
      e.globalQualification=awards;e.globalOutcomes=summaries
      warning(e,'Projected continental outcomes use sourced entry fields and provisional dates; no unloaded domestic fixtures.')
      const missing=[...confederations,'UEFA'].filter(c=>!awards.some(a=>a.confederation===c))
      if(missing.length){e.deferred=true;warning(e,'Awaiting valid continental champion: '+missing.join(', '))}
      intercontinental(cal,e,awards,year)
    }
    // Only provisional title pathways for future CWC cycles, not announced
    // participant facts. OFC ranking route and 2029 host/ranking unresolved.
    if(year<=2028)for(const a of awards)if(a.confederation!=='OFC'&&!cycle.some(x=>x.club===a.club)){
      cycle.push({...a,status:'simulated',route:'provisional CWC champion pathway'})
    }
  }
  if(cwc){
    for(let year=2029;year<=Math.max(2029,yearNow+((2029-yearNow)%4+4)%4);year+=4){
      // The 2029 access list and host are not verified. Do not make a
      // 32-team draw or fabricate ranking totals to fill missing slots.
      const scenario=s.cwcScenarios?.find(x=>x.year===year)
      const awards=year===2029?cycle:[]
      const allocation=scenario?.rule==='provisional-2025-access'?cwcAccess([...awards,...scenario.champions],scenario.rankings,scenario.host,
        Object.fromEntries(Object.values(cal.clubs).map(c=>[c.id,c.association])),scenario.cycleComplete):undefined
      const field=allocation?.ready?allocation.awards:awards
      const e=cal.open('FIFA.cwc',cwcTitle,String(year),field.map(a=>a.club))
      e.globalQualification=field
      if(allocation?.ready&&year<=yearNow){
        warning(e,'Provisional 2025-style access and draw scenario; not confirmed FIFA regulations for this edition.')
        cwcTournament(cal,e,field,year)
      }else{
        e.deferred=true
        warning(e,'Qualification tracker only: future FIFA access list, ranking records and sporting host slot unresolved. No filler teams or fictional draw.')
      }
    }
  }
}
