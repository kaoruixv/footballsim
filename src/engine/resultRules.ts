import type {CompetitionType,Confederation,Match,Tournament,TournamentGroup} from '../types';
import {getEraCompetitionRules} from './rules';

export type Pair=[number,number];
export type FixedResult={score:Pair; regenerate?:boolean; kicks?:Pair; replay?:Pair; regulation?:Pair; lots?:string};
export type Tie={first?:Match; confederation?:Confederation};
export const scoreLimit=99;

export function fixtureTie(t:Tournament,m:Match){
  if(m.leg){
    const first=m.leg===2?t.knockoutMatches.find(x=>x.id===m.firstLegId):undefined;
    return {group:undefined,zone:undefined,knockout:m.leg===2,tie:{first,confederation:undefined}};
  }
  if(m.stage==='QF' && t.knockoutMatches.some(x=>x.id.startsWith('QF_first_'))){
    const first=m.matchday===2?t.knockoutMatches.find(x=>x.id===m.id.replace('QF_','QF_first_')):undefined;
    return {group:undefined,zone:undefined,knockout:m.matchday===2,tie:{first,confederation:'UEFA' as const}};
  }
  if(m.id.startsWith('UNL_') && m.stage==='PLAYOFF'){
    const first=m.matchday===2?t.knockoutMatches.find(x=>x.id===m.id.replace(/_2$/,'_1')):undefined;
    return {group:undefined,zone:undefined,knockout:m.matchday===2,tie:{first,confederation:'UEFA' as const}};
  }
  const zone=t.qualificationZones?.find(z=>z.groups.some(g=>g.matches.includes(m)));
  const group=zone?.groups.find(g=>g.matches.includes(m));
  return {group,zone,...tieFor(group,m,zone?.confederation)};
}

export function tieFor(group:TournamentGroup|undefined,m:Match,confederation?:Confederation){
  const pair=group?.nationIds.length===2;
  const first=pair&&group.matches.length===2&&group.matches[1].id===m.id?group.matches[0]:undefined;
  return {knockout:group?!!first||(pair&&group.matches.length===1):m.stage!=='GROUP'&&m.stage!=='QUAL',
    tie:{first,confederation}};
}

// Always orient aggregate and away goals to the current home side.
export function decision(m:Match,type:CompetitionType,year:number,knockout:boolean,tie:Tie={}){
  const {first}=tie;
  const rules=getEraCompetitionRules(type,m.matchYear??year,tie.confederation);
  const directLots=type==='EUROS'&&year===1968&&m.stage==='SF'&&!m.replayScore;
  const directKicks=type==='COPA_AMERICA'&&year===2024&&['QF','SF','THIRD'].includes(m.stage);
  if(m.leg && type==='OFC_CUP') rules.awayGoalsRule=false;
  if(m.leg && type==='AFF_CUP') rules.awayGoalsRule=year>=2012&&year<=2022&&year!==2020;
  const blocked=(m.leg===2&&!first)||!!first&&(!first.played||first.homeScore==null||first.awayScore==null);
  function margin(h:number,a:number){
    if(!first) return h-a;
    const reversed=first.awayId===m.homeId;
    const gap=h-a+(first.homeScore!-first.awayScore!)*(reversed?-1:1);
    return gap || (rules.awayGoalsRule?(reversed?first.awayScore!: -first.awayScore!)-a:0);
  }
  function required(h:number,a:number){
    if(!knockout||margin(h,a)!==0) return null;
    if(directLots) return 'Lots';
    return rules.knockoutDecider==='REPLAY'?'Replay':'Shootout';
  }
  const groupExtra=type==='WORLD_CUP'&&m.stage==='GROUP'&&(m.seeded1954??((m.matchYear??year)===1954&&!m.timelineGroup));
  function validate(result:FixedResult){
    if(m.awardedScore) throw new Error('Awarded results cannot be edited.');
    if(blocked) throw new Error('Play the first leg before the return fixture.');
    const {score,kicks,replay,regulation}=result;
    if(!score) throw new Error('Enter a score.');
    for(const pair of [score,kicks,replay,regulation]){
      if(pair!==undefined&&(!Array.isArray(pair)||pair.length!==2||!pair.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=scoreLimit)))
        throw new Error('Enter whole scores from 0 to '+scoreLimit+'.');
    }
    const need=required(...score);
    if(need==='Shootout'&&(!kicks||kicks[0]===kicks[1])) throw new Error('Enter two different shootout scores.');
    if(need==='Lots'&&(!result.lots||![m.homeId,m.awayId].includes(result.lots))) throw new Error('Choose the coin toss winner.');
    if(need==='Replay'&&(!replay||(replay[0]===replay[1]&&(!result.lots||![m.homeId,m.awayId].includes(result.lots)))))
      throw new Error('Enter a deciding replay score or select the winner by lots.');
    if((kicks&&need!=='Shootout')||(replay&&need!=='Replay')) throw new Error('This score does not require that decider.');
    if(regulation){
      if(directKicks||!(knockout||groupExtra)||margin(...regulation)!==0||regulation.some((v,i)=>v>score[i]))
        throw new Error('The tie must be level at 90 minutes and scores cannot decrease.');
      const extra=score[0]+score[1]-regulation[0]-regulation[1];
      if(rules.knockoutDecider==='GOLDEN_GOAL'&&extra>1) throw new Error('A golden goal ends play immediately.');
    }
  }
  return {directKicks,directLots,margin,blocked,required,validate,rules,groupExtra};
}
