import {realisedScore} from './realised'
import type {Fixture,Score} from './contract';
export type FormResult={result:'W'|'D'|'L';match:Fixture;opponent:string};

// A shootout decides the badge only for a level individual match. A second
// leg may have an aggregate shootout even though the leg itself was won/lost.
export function matchFormResult(score:Score,home:boolean):FormResult['result']{
  const difference=(score.hg-score.ag)||(score.kicks?score.kicks[0]-score.kicks[1]:0);
  return difference===0?'D':(difference>0)===home?'W':'L';
}
export function recentForm(fixtures:ReadonlyArray<Fixture>,firstUnplayed?:string){
  const form=new Map<string,FormResult[]>();
  for(const f of [...fixtures].filter(f=>f.counts&&realisedScore(f,firstUnplayed)&&f.date&&!f.historicalUnknown)
    .sort((a,b)=>a.date!.localeCompare(b.date!)||a.id.localeCompare(b.id))){
    for(const [club,opponent] of [[f.home,f.away],[f.away,f.home]] as const){
      const list=form.get(club)??[];
      list.push({result:matchFormResult(f.score!,club===f.home),match:f,opponent});
      if(list.length>5)list.shift();
      form.set(club,list);
    }
  }
  return form;
}
