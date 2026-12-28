import type {Edition} from './types'
import {southTop} from './southData'

// Live I3 nominations. I5 applies titleholder priority, pass-down, licence
// filters and the exclusion of already admitted Libertadores participants.
export function southOrder(league:Edition,editions:Edition[],competition:string):string[]|undefined{
  if(!southTop(league.competition)||!league.complete||!league.table||!league.champion)return
  const h=league.competition.split('.')[0]
  const find=(suffix:string)=>editions.find(e=>e.competition===h+'.'+suffix&&e.season===league.season)
  const cup=find('Cup'),lc=find('LeagueCup')
  if(!cup?.complete||!cup.champion||h==='CHI'&&!lc?.complete)return
  const order=league.table.map(r=>r.club)
  const {opening:a,closing:b}=league.periodChampions??{}
  const {runner,intermediate,middle,periodRunners}=league.south??{}
  const winner=league.champion,c=cup.champion,r=cup.south?.runner
  const priority:(string|undefined)[]=[]
  const unique=(ids:(string|undefined)[])=>[...new Set(ids.filter((id):id is string=>!!id))]
  const take=(n:number)=>priority.push(...order.filter(id=>!priority.includes(id)).slice(0,n))
  if(competition==='CONM.lib'){
    switch(h){
      case 'ARG':priority.push(a,b,c);break
      case 'COL':priority.push(a,b);break
      case 'PAR':
        priority.push(a,b);take(1)
        priority.push([c,r].find(id=>id&&order.includes(id)&&!priority.includes(id)))
        break
      case 'URU':priority.push(winner,runner);take(1);priority.push(c);break
      case 'ECU':take(3);priority.push(priority.includes(c)?r:c);break
      case 'CHI':take(2);priority.push(lc?.champion,cup.south?.playoff);break
      case 'BOL':take(2);priority.push(c);break
      case 'VEN':priority.push(winner);take(1);priority.push(runner);break
      case 'PER':priority.push(winner,runner,...league.south?.order??[]);break
    }
  }else if(competition==='CONM.sud'){
    if(h==='COL')priority.push(c)
    if(h==='URU')priority.push(intermediate,league.south?.alternate)
    if(h==='ECU')priority.push(middle)
    if(h==='CHI')priority.push(cup.south?.alternate)
    if(h==='BOL')priority.push(r)
    if(h==='VEN')priority.push(...periodRunners??[])
  }else return
  return unique([...priority,...order])
}
