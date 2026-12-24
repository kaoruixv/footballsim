import {entry,path,stage,type Template} from './schema'
import type {CustomTournamentTemplate,TimelineState} from '../types'
import {eligibleCustomNations} from '../engine/simulator'
import {leagueCutoff,leagueTarget} from '../engine/fixedLeague'
import {check} from '../engine/workshop/match'

export const recipes={
  groups:'Groups & knockout',cup:'Knockout cup',league:'Round robin',phase:'League phase & playoffs',
  split:'Split league',divisions:'Promotion & relegation',qualifying:'Qualifiers & finals'
}
export type Recipe=keyof typeof recipes

export function build(recipe:Recipe,ids:string[],start:string,name:string=recipes[recipe]):Template {
  const n=ids.length
  const t:Template={version:1,name,start,seed:2026,interval:4,frequency:0,neutral:true,venues:[],hosts:[],
    teams:ids.map(id=>entry(id)),points:[3,1,0],order:['gd','gf','won'],rated:true,stages:[],swaps:[]}
  const final=stage('s2','cup','Knockout',[path('s1',1,2)])
  switch(recipe){
    case 'groups': {
      const groups=stage('s1','groups','Group stage')
      groups.groups=Math.max(1,Math.floor(n/4))
      const automatic=groups.groups*2
      const wildcards=2**Math.ceil(Math.log2(automatic))-automatic
      if(wildcards>0&&wildcards<=groups.groups)final.paths.push(path('s1',3,3,wildcards))
      final.third=automatic>=4
      t.stages=[groups,final]
      break
    }
    case 'cup':t.stages=[stage('s1','cup','Cup')];break
    case 'league':
      t.neutral=false
      t.stages=[{...stage('s1','league'),legs:n>64?1:2}]
      break
    case 'phase':{
      const byes=n>=24?8:n>=12?4:n>=4?2:1
      const field=Math.min(n-byes,byes*2)
      const phase=stage('s1','phase')
      phase.draw='random'
      phase.games=Math.min(8,Math.max(1,2*Math.floor((n-1)/2)))
      t.neutral=false
      t.stages=[phase,{...stage('s2','playoff','Playoffs',[path('s1',byes+1,byes+field)]),draw:'qualified',legs:2},
        {...stage('s3','cup','Knockout',[path('s1',1,byes),path('s2',1,Math.ceil(field/2))]),draw:'qualified'}]
      break
    }
    case 'split':{
      const cut=Math.ceil(n/2)
      t.neutral=false
      t.stages=[stage('s1','league','Regular season'),
        {...stage('s2','league','Championship',[path('s1',1,cut)]),carry:'full'},
        {...stage('s3','league','Lower pool',[path('s1',cut+1,n)]),carry:'full',trophy:false}]
      break
    }
    case 'divisions':{
      t.neutral=false
      t.frequency=1
      t.teams.slice(Math.ceil(n/2)).forEach(e=>e.entry='s2')
      t.stages=[stage('s1','league','First division'),{...stage('s2','league','Second division'),offset:0}]
      t.swaps=[{upper:'s1',lower:'s2',count:n>=12?2:1}]
      break
    }
    case 'qualifying':{
      const g=Math.max(2,Math.floor(n/4))
      const qualifier=stage('s1','groups','Qualifying')
      qualifier.groups=g
      const play=stage('s2','playoff','Last chance',[path('s1',2,2,g-g%2)])
      t.stages=[qualifier,play,stage('s3','cup','Finals',[path('s1'),path('s2',1,Math.floor(g/2))])]
      break
    }
  }
  return t
}

// Limit eligibility to the initial selection. The Teams editor can still
// add any active nation to an alternate-history or mixed competition.
export function nationalField(world:TimelineState,year:number,size:number,source?:CustomTournamentTemplate){
  const eligible=eligibleCustomNations(year,source??{eligibilityMode:'ALL_FIFA'},world.nations,world.settings)
  const manual=source?.hostMode==='MANUAL'
  const hosts=manual?source.manualHostIds??[]:[]
  const reserved=new Set(hosts)
  check(!manual||hosts.length>0&&hosts.length<size&&hosts.length===reserved.size,
    'Choose distinct manual hosts and leave room for other teams.')
  for(const id of hosts)check(eligible.some(n=>n.id===id),
    (world.nations[id]?.name??id)+' is not an eligible host in '+year+'. Check the source timeline and host selection.')
  check(eligible.length>=size,'Only '+eligible.length+' teams are eligible in '+year+'. This format needs '+size+'.')
  const field=[...eligible.filter(n=>reserved.has(n.id)),...eligible.filter(n=>!reserved.has(n.id))]
  return field.slice(0,size).map(n=>'n:'+n.id)
}

export function copyFinals(source:CustomTournamentTemplate,world:TimelineState){
  const ids=nationalField(world,source.firstYear,source.teamCount,source)
  const t=build('cup',ids,source.firstYear+'-06-01',source.name.slice(0,72)+' · Copy')
  t.frequency=source.cycleYears??0
  t.rated=source.affectRatings===true
  if(source.hostMode==='MANUAL')t.hosts=source.manualHostIds!.map(id=>'n:'+id)
  const cup=t.stages[0]
  cup.third=true
  if(source.finalsFormat==='STRAIGHT_KNOCKOUT')return t

  cup.id='s2'
  cup.name='Knockout'
  cup.draw='qualified'
  if(source.finalsFormat==='SWISS_LEAGUE'){
    const phase=stage('s1','phase')
    phase.draw='random'
    phase.games=leagueTarget(ids.length)
    cup.paths=[path(phase.id,1,leagueCutoff(ids.length))]
    t.stages=[phase,cup]
    return t
  }

  const groupSize=source.groupSize??4
  const groups=stage('s1','groups','Group stage')
  groups.groups=ids.length/groupSize
  check(Number.isInteger(groups.groups),'Choose a group size that divides the field evenly.')
  if(groups.groups===1){
    // There are no semifinal losers. The table supplies both medal games.
    const bronze=stage('s2','cup','Third place',[path(groups.id,3,4)])
    bronze.trophy=false
    cup.id='s3'
    cup.name='Final'
    cup.third=false
    cup.paths=[path(groups.id,1,2)]
    t.stages=[groups,bronze,cup]
  }else{
    const perGroup=groups.groups===16&&groupSize>=6?4:2
    const automatic=groups.groups*perGroup
    const wildcards=2**Math.ceil(Math.log2(automatic))-automatic
    cup.paths=[path(groups.id,1,perGroup)]
    if(wildcards)cup.paths.push(path(groups.id,perGroup+1,perGroup+1,wildcards))
    t.stages=[groups,cup]
  }
  return t
}

// Resize only an unmodified guided structure. Never overwrite hand-wired
// paths, group counts, custom entries or advancement choices.
export function resizeGuided(previous:Template,draft:Template){
  const structure=(t:Template)=>JSON.stringify([
    t.stages.map(s=>[s.id,s.kind,s.groups,s.paths]),t.swaps
  ])
  for(const recipe of Object.keys(recipes) as Recipe[]){
    const before=build(recipe,previous.teams.map(e=>e.id),previous.start)
    if(structure(before)!==structure(previous))continue
    const original=new Map(before.teams.map(e=>[e.id,e.entry]))
    if(!previous.teams.every(e=>original.get(e.id)===e.entry))continue
    const next=build(recipe,draft.teams.map(e=>e.id),draft.start)
    draft.stages.forEach((s,i)=>{
      const old=before.stages[i],fresh=next.stages[i]
      s.paths=fresh.paths
      s.groups=fresh.groups
      if(s.games===old.games)s.games=fresh.games
      if(s.third===old.third)s.third=fresh.third
      if(s.legs===old.legs)s.legs=fresh.legs
    })
    draft.teams.forEach((e,i)=>e.entry=next.teams[i].entry)
    draft.swaps=next.swaps
    return true
  }
  return false
}
