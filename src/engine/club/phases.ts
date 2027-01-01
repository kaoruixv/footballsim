import {southTop} from './southData'
import {playableAmericas161} from './americas161Codes'
import type {CompletedQualRound} from '../../types'
import type {Edition,Fixture,Row} from './types'

export type LeagueGroup={label:string;clubs:string[];table:Row[];fixtures:Fixture[]}
export type LeaguePhase=CompletedQualRound<LeagueGroup>

// Preserve only classifications that are about to be overwritten. Match
// records stay in the edition so edits, legs and invalidation have one ID.
export function rememberTable(e:Edition,key:string,rows:Row[]){
  (e.phaseTables??={})[key]=rows.map(r=>({...r}))
}

export function leaguePhases(e:Edition){
  const rounds:LeaguePhase[]=[]
  const stages=new Set(e.fixtures.map(f=>f.stage))
  function group(label:string,table:Row[],matches:(stage:string)=>boolean):LeagueGroup {
    const fixtures=e.fixtures.filter(f=>matches(f.stage))
    for(const f of fixtures)stages.delete(f.stage)
    const clubs=table.length?table.map(r=>r.club):[...new Set(fixtures.flatMap(f=>[f.home,f.away]))]
    return {label,clubs,table,fixtures}
  }
  function push(label:string,groups:LeagueGroup[]){
    rounds.push({round:rounds.length+1,label,groups})
  }
  const tables=e.phaseTables??{}
  if(southTop(e.competition)||playableAmericas161.has(e.competition)){
    for(const [key,rows] of Object.entries(tables))push(key,[group(key,rows,s=>s===key)])
  }else if(e.competition==='RUS.3.gold'||e.competition==='RUS.3.silver'){
    for(const phase of ['autumn','spring'])if(tables[phase])push(phase==='autumn'?'Autumn phase':'Spring phase',[group(phase,tables[phase],s=>s===phase)])
  }else if(e.competition==='AUT.3.sud'){
    push('Autumn phase',['autumn-karnten','autumn-steiermark'].map((stage,i)=>group(['Carinthia','Styria'][i],tables[stage]??[],s=>s===stage)))
    if(tables.championship)push('Spring phase',['championship','retention'].map((stage,i)=>group(['Championship','Retention'][i],tables[stage]??[],s=>s===stage)))
  }else if(e.competition==='CHN.3'){
    push('Regional phase',['north','south'].map(stage=>group(stage==='north'?'North':'South',tables[stage]??[],s=>s===stage)))
    if(tables.championship)push('Final phase',['championship','retention-a','retention-b'].map((stage,i)=>
      group(['Championship','Retention A','Retention B'][i],tables[stage],s=>s===stage)))
  }else if(e.competition==='MEX.1'&&e.periodChampions){
    for(const stage of ['opening','closing']){
      const label=stage==='opening'?'Apertura':'Clausura'
      if(tables[stage])push(label,[group(label,tables[stage],s=>s===stage)])
      for(const round of ['QF','SF','final'])if(stages.has(stage+'-'+round))
        push(label+' '+round,[group(round,[],s=>s===stage+'-'+round)])
    }
  }else if(e.competition==='USA.USLCup'&&Object.keys(tables).length){
    push('Group stage',Object.entries(tables).map(([name,rows])=>group(name,rows,s=>s==='group-'+name.split(' ')[1])))
  }else if(['USA.1','USA.2','USA.3','USA.3.nextpro'].includes(e.competition)&&e.table&&stages.has('league')){
    push('Regular season',[group(e.competition==='USA.1'?'Supporters’ Shield':'League table',e.table,s=>s==='league'),...Object.entries(tables).map(([name,rows])=>group(name,rows,()=>false))])
  }else if(e.table&&e.periods){
    for(const [i,name] of ['opening','closing'].entries()){
      if(!stages.has(name))break
      const label=i?'Closing':'Opening'
      push(label,[group(label,tables[name]??e.table,s=>s===name)])
      if(!stages.has(name+'-top'))break
      const rows=e.periods[i]??e.table
      push(label+' split',['top','bottom'].map((side,j)=>
        group(j?'Relegation':'Championship',rows.slice(j*6,j*6+6),s=>s===name+'-'+side)))
    }
  }else if(e.table&&stages.has('league')){
    push('Regular season',[group('League',tables.league??e.table,s=>s==='league')])
    if(e.splits)push('Split',e.splits.map((ids,i)=>{
      const key='split-'+(i+1)
      const rows=(tables.split??e.table!).filter(r=>ids.includes(r.club))
      if(tables[key+'-SF'])return group('Placement semifinals',tables[key+'-SF'],s=>s===key+'-SF')
      return group('Group '+(i+1),rows,s=>s===key||s.startsWith(key+'-'))
    }))
    if(tables['split-2-SF']&&stages.has('split-2-final')){
      const rows=e.table.filter(r=>e.splits![1].includes(r.club))
      push('Placement final',[group('Places 7–10',rows,s=>s==='split-2-final')])
    }
  }
  if(stages.has('retention')){
    const pools=[]
    if(stages.has('final-pool'))pools.push(group('Promotion',e.finalPool??[],s=>s==='final-pool'))
    pools.push(group('Relegation',tables.retention??[],s=>s==='retention'))
    push('Second phase',pools)
  }
  for(const stage of ['placement-preliminary','placement-QF','placement-SF']){
    if(stages.has(stage))push('Placement',[group(stage.slice(10),[],s=>s===stage)])
  }
  if(stages.has('placement-final'))
    push('Placement finals',[group('Places 2–5',e.table??[],s=>s==='placement-final'||s==='placement-fourth')])
  // Parallel deciders share a phase. Its identity must stay stable when
  // playing one side of a draw independently or changing a return leg.
  if(rounds.length&&stages.size){
    const groups=[...stages].map(stage=>group(stage.replaceAll('-',' '),
      stage==='final-pool'?e.finalPool??[]:tables[stage]??[],s=>s===stage))
    push(groups.length===1&&groups[0].label==='final pool'?'Final pool':'Playoffs',groups)
  }
  const current=rounds.at(-1)
  return {currentRound:current?.round??0,completedRounds:rounds.slice(0,-1),current}
}
