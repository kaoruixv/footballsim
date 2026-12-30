import {brazilAccess} from './south'
import {southTop} from '../southData'
import {southOrder} from '../southQualification'
import {mlsContinentalOrder} from '../mls'
import type {Edition} from '../types'
import type {Calendar} from '../calendar'
import type {Cup} from './catalogue'
import {season} from './catalogue'
import type {Access} from './continental'
import type {EligiblePool} from './access'
import type {Confederation} from './qualification'
import {shuffle} from '../match'
import {coefficientAccess} from './coefficients'

type Quotas=Record<string,Record<string,number>>
export type Regional={
  pools:Record<string,string[]>;nominationPools:string[]
  coefficientPolicy?:'rolling-v1'
  caf?:Quotas;rank?:Record<string,number>
  shape?:Record<string,Record<string,string[]>>
  admissions?:Record<string,string>
  licences?:Record<string,Record<string,string>>
  allocation?:Record<string,Record<string,number[]>>
}
export type DomesticResult='table'|'champion'|'pool'|'apertura'|'clausura'|'shield'|'conference-winner'|'mls-qualifiers'|'cup-qualifiers'
export type DomesticLink={competition:string;season:string;result:DomesticResult;membership?:'rolling-edition'}
export function domesticChampion(source:Edition,result:DomesticResult){
  if(result==='apertura'||result==='clausura')return source.competition==='MEX.1'?source.periodChampions?.[result==='apertura'?'opening':'closing']:undefined
  return result==='champion'&&source.competition!=='MEX.1'?source.champion:undefined
}
// The reviewed national knockout cups are single-elimination. Every
// entrant except the winner must have lost exactly once before access closes.
export function settledCup(cup:Edition,cutoff:string,size:number){
  const remaining=new Set(Object.keys(cup.clubs))
  if(!cup.complete||cup.deferred||!cup.champion||remaining.size!==size||cup.fixtures.length!==size-1)return false
  for(const f of cup.fixtures){
    if(!f.score||!f.counts||!f.date||f.date>=cutoff||!remaining.has(f.home)||!remaining.has(f.away)||
       f.home===f.away||!f.winner||![f.home,f.away].includes(f.winner))return false
    const {hg,ag,kicks}=f.score
    const margin=hg-ag||(kicks?kicks[0]-kicks[1]:0)
    if(!margin||f.winner!==(margin>0?f.home:f.away))return false
    remaining.delete(f.winner===f.home?f.away:f.home)
  }
  return remaining.has(cup.champion)&&cup.fixtures.at(-1)?.stage==='final'
}

// Gimcheon Sangmu is ineligible even when the national table is unloaded.
const militaryId='a2a85e52b67c678a5d84'
const cafCupRoute='national cup champion (CAF CC IV.1)'

const regions:Record<string,Confederation>={
  CHN:'AFC',JPN:'AFC',KOR:'AFC',SGP:'AFC',HKG:'AFC',JOR:'AFC',MAS:'AFC',VIE:'AFC',IDN:'AFC',IRQ:'AFC',IRN:'AFC',KSA:'AFC',QAT:'AFC',THA:'AFC',UAE:'AFC',
  BRA:'CONMEBOL',ALG:'CAF',GHA:'CAF',NGA:'CAF',RSA:'CAF',MAR:'CAF',TUN:'CAF',EGY:'CAF',CAN:'CONCACAF',JAM:'CONCACAF',MEX:'CONCACAF',USA:'CONCACAF',ANG:'CAF',TAN:'CAF',FIJ:'OFC',NCL:'OFC',PNG:'OFC',SOL:'OFC'
}

// I3 43d6e16e, using the validated source pack in this save as the anchor.
// No dependency on the other branch's static registration module.
export function rollingOrder(cal:Calendar,plan:Access,pool:EligiblePool,link:DomesticLink,affiliations:Record<string,Confederation>){
  const pack=cal.input.packs.find(p=>p.competition===link.competition)
  const source=cal.editions.find(e=>e.competition===link.competition&&e.season===link.season)
  const host=link.competition.split('.')[0],mode=cal.input.settings[link.competition]
  // NZL.1 is a candidate pack in 2026, followed by a dynamically
  // qualified national field. A sporting title, not candidate-pool rank,
  // grants the amateur OFC place. The professional licence is separate.
  if(host==='NZL'&&plan.competition==='OFC.cl'&&link.competition==='NZL.1'){
    const champion=source?.champion
    const registered=new Set(cal.input.packs.filter(p=>/^NZL\.[123](?:\.|$)/.test(p.competition)).flatMap(p=>Object.keys(p.clubs)))
    const cutoff=plan.year+'-01-01'
    if(!source?.complete||source.deferred||!pack?.rules?.sources||!mode||mode==='database-only'||
      link.result!=='champion'||link.season!==String(plan.year-1)||pool.association!=='NZL'||pool.kind!=='league'||
      !champion||!registered.has(champion)||!source.table?.some(r=>r.club===champion)||!source.clubs[champion]||
      cal.clubs[champion]?.association!=='NZL'||/reserves|u-?20/i.test(cal.clubs[champion].name)||
      (affiliations[champion]&&affiliations[champion]!=='OFC')||source.fixtures.some(f=>!f.score||f.date>=cutoff)||
      !source.movements.some(m=>m.club===champion&&m.kind==='qualification'&&m.target==='OFC.cl'))return
    affiliations[champion]='OFC'
    return {...pool,members:[champion],expected:1,settledOrder:[champion]}
  }
  const apertura=link.result==='apertura'&&source?.competition==='MEX.1',mls=link.competition==='USA.1'
  if(!source||source.deferred||(!source.complete&&!(apertura&&source.periodChampions?.opening))||!pack||!pack.tier||!pack.rules?.sources||!mode||
    pool.kind!=='league'||(mls?pool.association!==undefined:pool.association!==host)||(southTop(link.competition)?'CONMEBOL':regions[host])!==plan.confederation||
    !pool.complete||!pool.source||pool.members.length!==pool.expected||new Set(pool.members).size!==pool.expected||
    Object.keys(pack.clubs).length!==pool.expected||pool.members.some(id=>!pack.clubs[id]))return
  const cutoff=season(plan.competition,plan.year).length===4?plan.year+'-01-01':(plan.year-1)+'-07-01'
  if(source.fixtures.some(f=>f.counts&&(!apertura||f.stage?.startsWith('opening'))&&f.date>=cutoff)||Number(link.season.slice(0,4))+(link.season.length===4||apertura?0:1)>=plan.year)return
  const database=mode==='database-only'
  if(database!==(link.result==='pool')||database&&source.fixtures.length)return
  const members=database?Object.keys(source.clubs):(apertura?source.phaseTables?.opening:source.table)?.map(r=>r.club)
  // Reviewed regional pathways can change their field size or membership.
  // Reconcile the complete settled movement ledger against the pinned pack.
  const variable=/^(EGY|GHA|NGA|MAR|TUN|RSA|ALG|TAN|KOR)\.[12]$/.test(link.competition)
  if(variable){
    const expected=new Set(pool.members)
    const previous=cal.editions.filter(e=>e.competition===link.competition&&e.season<link.season).sort((a,b)=>a.season.localeCompare(b.season))
    for(const prior of previous){
      if(prior.deferred)continue
      if(!prior.complete)return
      for(const move of prior.movements)if(move.kind!=='qualification'){
        if(!expected.delete(move.club))return
      }
      for(const edition of cal.editions.filter(e=>e.season===prior.season&&e.competition!==prior.competition))
        for(const move of edition.movements)if(move.kind!=='qualification'&&move.target===link.competition){
          if(expected.has(move.club))return
          expected.add(move.club)
        }
    }
    if(!members||members.length!==expected.size||!members.every(id=>expected.has(id)))return
  }
  if(!members||(!variable&&members.length!==pool.expected)||new Set(members).size!==members.length||
     members.some(id=>!source.clubs[id]||(mls?!['USA','CAN'].includes(cal.clubs[id]?.association):cal.clubs[id]?.association!==host&&!(host==='MAS'&&cal.clubs[id]?.association==='BRU'&&cal.clubs[id]?.name==='DPMM'))||affiliations[id]&&affiliations[id]!==plan.confederation))return
  if(mls&&(!members.every(id=>pool.members.includes(id)&&source.clubs[id].association===pack.clubs[id]?.association&&cal.clubs[id]?.association===pack.clubs[id]?.association)||source.movements.some(m=>m.kind!=='qualification')))return
  for(const id of members)affiliations[id]=plan.confederation
  if(host==='BRA'&&plan.competition==='CONM.lib'&&link.result==='table'&&cal.input.settings['BRA.Cup']){
    const cup=cal.editions.find(e=>e.competition==='BRA.Cup'&&e.season===link.season)
    if(cup&&!cup.deferred){
      const ids=brazilAccess(source,cup,cal.editions,cutoff)
      if(!ids||ids.some(id=>cal.clubs[id]?.association!=='BRA'||affiliations[id]&&affiliations[id]!=='CONMEBOL'))return
      for(const id of ids)affiliations[id]='CONMEBOL'
      return {...pool,members:ids,expected:ids.length,settledOrder:ids,source:pool.source+'; Copa do Brasil '+link.season+' article 4'}
    }
  }
  if(southTop(link.competition)){
    if(link.result!=='table')return
    const ids=southOrder(source,cal.editions,plan.competition)
    if(!ids||ids.some(id=>cal.clubs[id]?.association!==host||affiliations[id]&&affiliations[id]!=='CONMEBOL'))return
    for(const id of ids)affiliations[id]='CONMEBOL'
    return {...pool,members:ids,expected:ids.length,settledOrder:ids}
  }
  const champion=domesticChampion(source,link.result)
  let order=link.result==='table'||link.result==='pool'?members:champion&&members.includes(champion)?[champion]:undefined
  if(mls){
    if(link.result==='mls-qualifiers'){
      if(plan.competition!=='CCAF.cc'||!['2026','2027'].includes(source.season)||plan.year!==Number(source.season)+1)return
      const cup=mlsContinentalOrder(source,'champion'),shield=mlsContinentalOrder(source,'shield'),other=mlsContinentalOrder(source,'conference-winner'),table=mlsContinentalOrder(source,'table')
      if(!cup||!shield||!other||!table)return
      order=[...new Set([...cup,...shield,...other,...table])]
    }else if(link.result==='table'||link.result==='champion'||link.result==='shield'||link.result==='conference-winner')order=mlsContinentalOrder(source,link.result)
    else return
  }else if(['shield','conference-winner','mls-qualifiers','cup-qualifiers'].includes(link.result))return
  if(host==='MAS'&&order)order=order.filter(id=>cal.clubs[id].association===host)
  let provenance=pool.source
  // The regional plan already owns the edition's slot counts, licensing
  // exclusions and cross-tier deduplication. Reorder the sporting pool only.
  if(order&&link.result==='table'&&plan.ruleSource.startsWith('AFC ')){
    const opening=link.season==='2025-26'
    const knockoutSizes:Record<string,number>={
      QAT:20,UAE:opening?8:29,THA:16,CHN:16,HKG:opening?8:10,JOR:opening?6:16,SGP:2
    }
    const size=knockoutSizes[host]
    const cup=size&&cal.editions.find(e=>e.competition===host+'.Cup'&&e.season===link.season)
    if(cup&&!cup.deferred){
      const winner=cup.champion
      const settled=host==='SGP'&&!opening?
        cup.complete&&Object.keys(cup.clubs).length===7&&cup.fixtures.length===15&&
        cup.fixtures.every(f=>f.score&&f.counts&&f.date<cutoff)&&cup.fixtures.at(-1)?.winner===winner:
        settledCup(cup,cutoff,size)
      if(!settled||!winner||!cup.clubs[winner]||cal.clubs[winner]?.association!==host||affiliations[winner]&&affiliations[winner]!=='AFC')return
      // Earlier competitions are excluded by resolveContinentalAccess.
      // Keep second-tier nominations behind all Elite allocations.
      const elite=plan.competition==='AFC.elite'
      const two=plan.competition==='AFC.two'
      const priority=elite&&['QAT','UAE','CHN'].includes(host)||
        two&&['THA','HKG','JOR','SGP'].includes(host)
      if(priority){
        affiliations[winner]='AFC'
        order=[...new Set([...(elite||host==='HKG'?[order[0]]:[]),winner,...order])]
        provenance+='; '+cup.competition+'/'+link.season+' projected sporting priority with league pass-down'
      }
    }
  }
  if(order&&host==='KSA'&&plan.competition==='AFC.two'&&link.result==='table'){
    const cup=cal.editions.find(e=>e.competition==='KSA.Cup'&&e.season===link.season)
    if(cup?.champion&&order.includes(cup.champion)&&settledCup(cup,cutoff,link.season==='2025-26'?4:32)){
      order=[cup.champion,...order.filter(id=>id!==cup.champion)]
      provenance+='; KSA.Cup/'+link.season+' priority with league pass-down'
    }
  }
  if(order&&host==='KOR'&&link.result==='table'&&plan.ruleSource.startsWith('AFC ')){
    const cupSeason=link.season+'-'+String(Number(link.season)+1).slice(-2)
    const cup=cal.editions.find(e=>e.competition==='KOR.Cup'&&e.season===cupSeason)
    const leagueOrder=order.filter(id=>id!==militaryId)
    order=leagueOrder
    if(cup?.champion&&leagueOrder.includes(cup.champion)&&settledCup(cup,cutoff,63)){
      const winner=cup.champion
      if(plan.competition==='AFC.elite'&&members.slice(0,4).includes(winner)){
        order=[...new Set([leagueOrder[0],winner,...leagueOrder])]
        provenance+='; KOR.Cup/'+cupSeason+' top-four priority'
      }else if(plan.competition==='AFC.two'){
        order=[winner,...leagueOrder.filter(id=>id!==winner)]
        provenance+='; KOR.Cup/'+cupSeason+' priority with league pass-down'
      }
    }
  }
  if(order?.length)return {...pool,source:provenance,members:order,expected:order.length,settledOrder:database?undefined:order}
}

function licensed(data:Regional,year:number,competition:Cup,association:string,club:string){
  const list=year===2027&&data.licences?.[association]
  if(!list)return true
  // The published Indonesian Challenge entrant holds the higher category.
  if(association==='IDN'&&competition==='AFC.challenge'&&list[club]==='ACLE_ACL2')return true
  return list[club]===(competition==='AFC.challenge'?'ACGL':'ACLE_ACL2')
}

export function regionalPlan(cal:Calendar,data:Regional,competition:Cup,year:number):Access|undefined{
  const access=data.coefficientPolicy?coefficientAccess(data,cal.input.start,cal.editions,year):undefined
  if(access?.dynamic)data={...data,caf:access.caf,allocation:access.allocation}
  const caf=!!data.caf,elite=competition==='AFC.elite',two=competition==='AFC.two'
  const plan:Access={competition,year,confederation:caf?'CAF':'AFC',policy:'explicit-frozen-scenario',
    ruleSource:caf?'CAF continental_entries 2026/27':year===2027?'AFC June 2026 allocation':'AFC 2027/28 allocation',
    expected:0,slots:[],pools:[],affiliations:{},domestic:{}}
  const add=(host:string,stage:string)=>{
    const id=host+'.1',members=data.pools[host]
    if(!members)return
    let pool=plan.pools.find(p=>p.id===id)
    if(!pool){
      const pack=cal.input.packs.find(p=>p.competition===id)
      const annual=pack?.season.length===4
      const label=annual?String(year-2):season(competition,year-1)
      const linked=pack&&pack.season<=label&&pack.tier===1&&!!pack.rules?.sources
      const field=linked?Object.keys(pack.clubs):members
      const source=linked?id+'/'+label:data.nominationPools.includes(host)?'CAF entry pool '+host:'db150 '+host+' projected'
      pool={id,kind:'league',association:host,members:field,expected:field.length,complete:true,source}
      if(linked)plan.domestic![id]={competition:id,season:label,result:cal.input.settings[id]==='database-only'?'pool':'table',membership:'rolling-edition'}
      plan.pools.push(pool)
      for(const club of field){
        plan.affiliations![club]=plan.confederation
        if(club===militaryId||!licensed(data,year,competition,host,club))(plan.excluded??=[]).push(club)
      }
    }
    plan.slots.push({pool:id,rank:1,stage,source:'Association slot '+host,passDown:true})
  }
  if(caf){
    for(const [host,count] of Object.entries(data.caf![competition])){
      let leagueSlots=count
      // CAF CC regulations IV.1–4: cup champion first, then third in the
      // league for two-entry associations. A rejected champion's replacement
      // requires committee approval; do not silently treat it as league pass-down.
      const id=host+'.Cup',label=season(competition,year-1)
      const source=competition==='CAF.cc'&&count>0&&['EGY','GHA','ALG','RSA','TUN'].includes(host)&&
        cal.editions.find(e=>e.competition===id&&e.season===label&&e.complete&&!e.deferred)
      if(source){
        const members=Object.keys(source.clubs)
        plan.pools.push({id,kind:'cup',association:host,members,expected:members.length,complete:true,source:id+'/'+label})
        plan.domestic![id]={competition:id,season:label,result:'champion'}
        for(const club of members){
          plan.affiliations![club]='CAF'
          if(!licensed(data,year,competition,host,club))(plan.excluded??=[]).push(club)
        }
        plan.slots.push({pool:id,rank:1,stage:'regional',source:host+' '+cafCupRoute,passDown:false})
        leagueSlots--
      }
      for(let i=0;i<leagueSlots;i++)add(host,'regional')
    }
  }else if(year===2027){
    for(const [stage,hosts] of Object.entries(data.shape![competition]))for(const host of hosts)add(host,stage)
  }else{
    const offset=elite?0:two?2:4
    for(const [zone,hosts] of Object.entries(data.allocation!))for(const [host,counts] of Object.entries(hosts)){
      for(let i=0;i<2;i++)for(let j=0;j<counts[offset+i];j++)add(host,zone+(i?' preliminary':''))
    }
  }
  // June 2026 Australian sporting route applies to 2027/28 only. Keep
  // the existing national quota, higher-tier exclusions and licence pool.
  // Never grant a federation side a licence based on its sporting result.
  if(two&&year===2028&&cal.input.start==='2026-07-01'&&
    cal.input.settings['AUS.Cup']&&cal.input.settings['AUS.Cup']!=='database-only'){
    const cup=cal.editions.find(e=>e.competition==='AUS.Cup'&&e.season==='2026')
    const winner=cup?.champion
    const slot=plan.slots.find(s=>s.pool==='AUS.1'&&!s.stage.includes('preliminary'))
    const pool=plan.pools.find(p=>p.id==='AUS.1')
    if(slot&&pool&&cup&&winner&&pool.members.includes(winner)&&
      !plan.excluded?.includes(winner)&&settledCup(cup,'2027-07-01',32)){
      const members=[winner,...pool.members.filter(id=>id!==winner)]
      pool.members=members
      pool.settledOrder=members
      slot.source='AUS.Cup/2026 sporting priority, subject to licensing and Elite exclusion'
    }
  }
  if(!caf&&year===2027&&!elite){
    // Promotion of a licensed titleholder can exhaust an association's
    // entire licence category. A vacancy then becomes a preliminary bye.
    const higher=cal.editions.filter(e=>e.season===season(competition,year)&&
      (e.competition==='AFC.elite'||!two&&e.competition==='AFC.two'))
    const blocked=new Set([...plan.excluded??[],...higher.flatMap(e=>Object.keys(e.clubs))])
    const remaining=new Map(plan.pools.map(p=>[p.id,p.members.filter(id=>!blocked.has(id)).length]))
    plan.slots=plan.slots.filter(slot=>{
      const n=remaining.get(slot.pool)??0
      remaining.set(slot.pool,n-1)
      return n>0
    })
  }
  if(access?.dynamic)plan.ruleSource+='; projected rolling '+access.region+' association coefficients through '+access.end
  plan.expected=plan.slots.length
  return plan
}

type Entry={club:string;stage:string;source:string}
export function regionalDraw(cal:Calendar,data:Regional,code:Cup,year:number,entries:Entry[],drops:number[],updated=false){
  const key=code+'/'+year
  const prior=(c:Cup)=>cal.editions.find(e=>e.competition===c&&e.season===season(c,year-1)&&e.complete&&!e.deferred)
  const higher=cal.editions.filter(e=>e.season===season(code,year)&&
    (code==='CAF.cc'&&e.competition==='CAF.cl'||code==='AFC.two'&&e.competition==='AFC.elite'))
  const host=(id:string)=>cal.clubs[id].association
  function holder(c:Cup,indirect=false,second=false){
    const source=prior(c)
    const final=source?.fixtures.at(-1)
    const club=second&&final?(final.home===source?.champion?final.away:final.home):source?.champion
    if(!club||club===militaryId||!licensed(data,year,code,host(club),club)||higher.some(e=>e.clubs[club]))return
    const existing=entries.find(x=>x.club===club)
    const zone=data.caf?'regional':Object.keys(data.allocation!).find(z=>data.allocation![z][host(club)])
    if(!zone)return
    const stage=zone+(indirect?' preliminary':'')
    const route=c+(second?' runner-up':' titleholder')
    if(existing){
      if(!indirect)existing.stage=stage
      existing.source+=';'+route
      return
    }
    // A titleholder can consume a league nomination, never a protected cup berth.
    const replacement=entries.filter(x=>host(x.club)===host(club)&&!x.source.includes('titleholder')&&
      !x.source.includes(cafCupRoute)&&
      (!updated||!x.source.includes('runner-up')&&(!indirect||x.stage===stage))).at(-1)
    if(replacement)Object.assign(replacement,{club,stage,source:route})
    else if(!data.caf)entries.push({club,stage,source:route})
  }
  if(data.caf){
    holder(code)
    if(year===2027&&data.admissions&&cal.input.date>='2026-08-06'){
      for(const entry of entries)entry.source+=data.admissions[entry.club]===(code==='CAF.cl'?'caf_cl':'caf_cc')
        ?';CAF entry recorded 2026/27':';Provisional licence'
    }
    const rank=(id:string)=>data.rank?.[id]??999
    const field=shuffle(entries.slice(),cal.input.seed,key+'/CAF').sort((a,b)=>rank(a.club)-rank(b.club))
    const byes=64-field.length
    if(byes<0||byes>32)return
    const rest=field.slice(byes),half=rest.length/2
    for(let i=0;i<128;i++){
      const opponents=shuffle(rest.slice(half),cal.input.seed,key+'/CAF/'+i)
      if(opponents.some((x,j)=>host(x.club)===host(rest[j].club)))continue
      return [...field.slice(0,byes).map(x=>({...x,stage:'second'})),
        ...opponents.flatMap((x,j)=>[x,rest[j]].map(r=>({...r,stage:'preliminary'})))]
    }
    return
  }
  if(code==='AFC.elite'){holder(code);holder('AFC.two',true)}
  if(code==='AFC.two'){holder('AFC.challenge');holder('AFC.challenge',true,true)}
  const result:Entry[]=[]
  for(const [i,zone] of ['West','East'].entries()){
    const direct=entries.filter(x=>x.stage===zone)
    const pool=entries.filter(x=>x.stage===zone+' preliminary')
    const size=code==='AFC.challenge'?(i?8:12):16
    const ties=direct.length+pool.length+drops[i]-size
    if(ties<0)return
    // An extra Challenge qualifying round can be needed if the higher
    // competition sends more clubs down than there are group vacancies.
    const extra=2*ties-pool.length-direct.length
    if(extra>0){
      if(code!=='AFC.challenge'||extra*2>pool.length)return
      const first=shuffle(pool.splice(-extra*2),cal.input.seed,key+'/'+zone+'/first')
      result.push(...first.map(x=>({...x,stage:zone+' first qualifying'})),
        ...[...direct,...pool].map(x=>({...x,stage:zone+' preliminary'})))
      continue
    }
    // Promote the first indirect seeds for unfilled berths. If a region
    // produces additional transfers, its lowest direct seeds join the draw.
    while(pool.length<ties*2)pool.unshift(direct.pop()!)
    while(pool.length>ties*2)direct.push(pool.shift()!)
    result.push(...direct.map(x=>({...x,stage:zone})))
    for(let attempt=0;attempt<128;attempt++){
      const draw=shuffle(pool.slice(),cal.input.seed,key+'/'+zone+'/'+attempt)
      if(draw.some((x,j)=>!(j%2)&&host(x.club)===host(draw[j+1].club)))continue
      result.push(...draw.map(x=>({...x,stage:zone+' preliminary'})))
      break
    }
  }
  if(result.length===entries.length&&new Set(result.map(x=>x.club)).size===result.length)return result
}
