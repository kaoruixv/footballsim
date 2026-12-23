import {entry,path,stage,type Template} from './schema'
import type {CustomTournamentTemplate} from '../types'
import type {Pool} from './plan'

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

export function copyFinals(source:CustomTournamentTemplate,pool:Pool){
  const ids=Object.keys(pool).filter(id=>id.startsWith('n:')&&(
    source.eligibilityMode==='ALL_FIFA'||(source.eligibilityMode==='CUSTOM_NATIONS'?
    source.customNationIds?.includes(id.slice(2)):source.allowedConfederations?.some(c=>c===pool[id].association))))
    .sort((a,b)=>pool[b].elo-pool[a].elo).slice(0,source.teamCount)
  const recipe=source.finalsFormat==='SWISS_LEAGUE'?'phase':source.finalsFormat==='STRAIGHT_KNOCKOUT'?'cup':'groups'
  const t=build(recipe,ids,source.firstYear+'-06-01',source.name.slice(0,72)+' · Copy')
  if(recipe==='groups'&&source.groupSize&&source.groupSize!==4){
    t.stages[0].groups=Math.ceil(ids.length/source.groupSize)
    t.stages[1].paths=[path('s1',1,2)]
  }
  t.frequency=source.cycleYears??0
  t.rated=source.affectRatings!==false
  t.hosts=(source.manualHostIds??[]).map(id=>'n:'+id).filter(id=>ids.includes(id))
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
