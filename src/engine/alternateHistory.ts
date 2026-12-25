import {canonicalPlayerId} from './nationalRoster';
import type {TimelineState,Tournament} from '../types';
import {getHistoricalFinalsDraw} from '../data/historicalDraws';
import {computeNationPrestige,recordedPodium} from '../data/historicalTitles';
import {careerEditions} from './timelineStats';
import {getAllTournamentMatches} from './simulator';
import {ecuador59,editionKey} from './editionCalendar';
import {matchDuration} from './matchDuration';

export function editions(state:TimelineState){
  const rows=new Map<string,Tournament>();
  for(const t of careerEditions(state)){
    // Matching by generated tournament ID would miss independently drawn cups.
    const key=t.type==='CUSTOM'&&!t.customTemplateId?'custom/'+t.name+'/'+t.year:editionKey(t);
    let unique=key;
    for(let n=2;rows.has(unique);n++) unique=key+'#'+n;
    rows.set(unique,t);
  }
  return rows;
}

export function result(t?:Tournament){
  if(!t)return;
  const field=t.status==='QUALIFYING'?undefined:[...new Set(t.participantIds)];
  return {champion:t.championId,runner:t.runnerUpId,field};
}

export function historical(t:Tournament){
  const second=t.editionId===ecuador59;
  const spec=second?null:getHistoricalFinalsDraw(t.type,t.year);
  const field=spec?[...new Set([...spec.groups.flatMap(g=>g.nationIds),
    ...spec.initialKnockoutPairs?.flatMap(p=>[p.homeId,p.awayId])??[]].filter(Boolean))]:undefined;
  const podium=recordedPodium(t.type,t.year,second?1:0);
  if(!podium.champion&&!podium.runner&&!field?.length)return;
  return {...podium,field:field?.length?field:undefined};
}

export function fieldDifference(a?:string[],b?:string[]){
  if(!a||!b)return;
  const other=new Set(b);
  return a.filter(id=>!other.has(id));
}

// Fixture numbers can refer to different opponents after a redraw. Compare
// only the same sides in the same direction and phase, retaining repeats.
export function pairedMatches(left:Tournament,right:Tournament){
  const index=(cup:Tournament)=>{
    const seen=new Map<string,number>();
    return new Map(getAllTournamentMatches(cup).filter(m=>m.homeId&&m.awayId).map(m=>{
      const key=JSON.stringify([m.stage,m.homeId,m.awayId,m.leg,!!m.replayOf]);
      const n=seen.get(key)??0;
      seen.set(key,n+1);
      return [key+'/'+n,m] as const;
    }));
  };
  const a=index(left),b=index(right);
  return [...new Set([...a.keys(),...b.keys()])].map(key=>({key,a:a.get(key),b:b.get(key)}))
    .filter(r=>r.a?.played||r.b?.played);
}

export function teamRecords(state:TimelineState){
  const rows=new Map(Object.values(state.nations).map(n=>[n.id,{
    nation:n,rank:0,trophies:Object.values(n.titles??{}).reduce((sum,x)=>sum+x,0),
    played:0,wins:0,draws:0,losses:0,gf:0,ga:0,
  }]));
  const prestige=(n:typeof state.nations[string])=>computeNationPrestige(n,state.currentYear,state.tournaments);
  const ranked=[...rows.values()].filter(x=>x.nation.active).map(x=>({x,prestige:prestige(x.nation)}));
  ranked.sort((a,b)=>b.x.nation.elo-a.x.nation.elo||b.prestige-a.prestige)
    .forEach(({x},i)=>x.rank=i+1);
  for(const t of careerEditions(state))for(const m of getAllTournamentMatches(t)){
    if(!m.played||m.sharedFrom||m.resolution||m.homeScore==null||m.awayScore==null)continue;
    for(const home of [true,false]){
      const r=rows.get((home?m.homeId:m.awayId)!);
      if(!r)continue;
      const gf=home?m.homeScore:m.awayScore,ga=home?m.awayScore:m.homeScore;
      r.played++;
      r.gf+=gf;r.ga+=ga;
      if(gf>ga)r.wins++;
      else if(gf===ga)r.draws++;
      else r.losses++;
    }
  }
  return rows;
}

export type PlayerRecord={
  team:string;name:string;apps:number;minutes:number;goals:number;assists:number;motm:number;
  starts:number;clean:number;injuries:number;yellow:number;red:number;achievements:string[];
};

// Share only identity evidence between comparisons. Older rows have names but
// no ID. Resolve them only if there is one unambiguous ID for that country.
export function playerRecords(worlds:TimelineState[]){
  const aliases=new Map<string,Set<string>>();
  const alias=(team:string,name:string)=>JSON.stringify([team,name.trim().toLowerCase()]);
  const datasets=worlds.map(s=>careerEditions(s).map(t=>({t,matches:getAllTournamentMatches(t)
    .filter(m=>m.played&&!m.resolution&&!m.awardedScore&&!m.sharedFrom)})));
  for(const data of datasets)for(const {matches} of data)for(const m of matches){
    const register=(team:string,name:string,id?:string)=>{
      if(!name||!id)return;
      const key=alias(team,name);
      if(!aliases.has(key))aliases.set(key,new Set());
      aliases.get(key)!.add(canonicalPlayerId(id));
    };
    for(const [team,list] of Object.entries(m.stats?.lineups??{}))for(const p of list)register(team,p.name,p.playerId);
    for(const g of m.goals??[]){
      if(g.teamOnly||g.isOwnGoal)continue;
      register(g.teamId,g.scorerName,g.scorerId);
      if(g.assistName)register(g.teamId,g.assistName,g.assistId);
    }
    const star=m.stats?.manOfTheMatch;
    if(star)register(star.teamId,star.name,star.playerId);
    for(const c of m.cards??[])register(c.teamId,c.playerName,c.playerId);
  }
  return datasets.map(data=>{
    const players=new Map<string,PlayerRecord>();
    let missing=0;
    const get=(team:string,name:string,id?:string)=>{
      const fallback=alias(team,name);
      const ids=aliases.get(fallback);
      const known=id||(ids?.size===1?[...ids][0]:undefined);
      const key=known?JSON.stringify([team,'id',canonicalPlayerId(known)]):fallback;
      if(!players.has(key))players.set(key,{team,name,apps:0,starts:0,clean:0,injuries:0,minutes:0,goals:0,assists:0,motm:0,yellow:0,red:0,achievements:[]});
      return players.get(key)!;
    };
    for(const {t,matches} of data){
      const champions=new Set<PlayerRecord>();
      for(const m of matches){
        if(!m.stats?.lineups)missing++;
        for(const [team,list] of Object.entries(m.stats?.lineups??{}))for(const a of list){
          const p=get(team,a.name,a.playerId);
          p.apps++;
          const minutes=Math.max(0,(a.off??matchDuration(m))-a.on)
          p.minutes+=minutes
          p.starts+=Number(a.on===0)
          if(minutes>=60 && m.goals && !m.goals.some(g=>g.teamId!==team&&g.minute>=a.on&&g.minute<(a.off??Infinity)))p.clean++
          if(m.stats?.incidents?.some(e=>e.kind==='injury'&&e.teamId===team&&(e.playerId??e.player)===(a.playerId??a.name)))p.injuries++
          if(team===t.championId&&m.stage!=='QUAL'&&m.stage!=='PLAYOFF') champions.add(p);
        }
        for(const g of m.goals??[]){
          if(g.teamOnly||g.isOwnGoal)continue;
          get(g.teamId,g.scorerName,g.scorerId).goals++;
          if(g.assistName)get(g.teamId,g.assistName,g.assistId).assists++;
        }
        const star=m.stats?.manOfTheMatch;
        if(star)get(star.teamId,star.name,star.playerId).motm++;
        for(const c of m.cards??[]){
          const p=get(c.teamId,c.playerName,c.playerId)
          p[c.type==='RED'?'red':'yellow']++
          if(c.secondYellow)p.yellow++
        }
      }
      if(t.status!=='FINISHED')continue;
      for(const p of champions)p.achievements.push(t.name+' · Winner');
      for(const b of t.sharedGoldenBoot?.length?t.sharedGoldenBoot:t.goldenBoot?[t.goldenBoot]:[])
        get(b.nationId,b.playerName).achievements.push(t.name+' · Golden Boot');
      if(t.goldenBall)get(t.goldenBall.nationId,t.goldenBall.playerName).achievements.push(t.name+' · Golden Ball');
    }
    return {players,missing};
  });
}
