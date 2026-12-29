import {realisedScore} from './realised'
import type {Fixture} from './contract';
export type FormResult={result:'W'|'D'|'L';match:Fixture;opponent:string};
export function recentForm(fixtures:ReadonlyArray<Fixture>,firstUnplayed?:string){
  const form=new Map<string,FormResult[]>();
  for(const f of [...fixtures].filter(f=>f.counts&&realisedScore(f,firstUnplayed)&&f.date&&!f.historicalUnknown)
    .sort((a,b)=>a.date!.localeCompare(b.date!)||a.id.localeCompare(b.id))){
    const {hg,ag}=f.score!;
    for(const [club,opponent,goals,against] of [[f.home,f.away,hg,ag],[f.away,f.home,ag,hg]] as const){
      const list=form.get(club)??[];
      list.push({result:goals>against?'W':goals<against?'L':'D',match:f,opponent});
      if(list.length>5)list.shift();
      form.set(club,list);
    }
  }
  return form;
}
