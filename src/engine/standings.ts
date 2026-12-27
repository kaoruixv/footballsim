import type {CompetitionType, CustomTiebreakerMode, GroupStanding as Row, TournamentGroup as Group} from '../types';

// No floating-point rounding, including the scoreless and undefeated cases.
export function compareRatios(a: Row,b: Row) {
  const infinity = (r:Row) => Number(!r.ga && r.gf > 0);
  return infinity(b)-infinity(a) || (infinity(a) ? 0 : b.gf*(a.ga||1)-a.gf*(b.ga||1));
}

// Repeatable lots for reconstructed games. New draws store a shuffled lot order.
export function stableLot(id:string) {
  let h=2166136261;
  for(const ch of id) h=Math.imul(h^ch.charCodeAt(0),16777619);
  return h>>>0;
}

function conduct(group:Group,id:string,euro:boolean) {
  let total=0;
  for(const m of group.matches) {
    if(!m.played) continue;
    const players=new Map<string,number>();
    for(const c of m.cards??[]) if(c.teamId===id) {
      const prior=players.get(c.playerName)??0;
      players.set(c.playerName,c.secondYellow?3:c.type==='RED'?(euro?3:4)+prior:prior+1);
    }
    for(const cost of players.values()) total+=cost;
  }
  return total;
}

export function comparePlaces(a:Row,b:Row,average=false) {
  return b.points-a.points || (average?compareRatios(a,b):b.gd-a.gd) || b.gf-a.gf ||
    (b.comparisonWins??0)-(a.comparisonWins??0) ||
    (a.penaltyPoints??0)-(b.penaltyPoints??0) ||
    (a.rankSeed??Infinity)-(b.rankSeed??Infinity) ||
    (a.drawLot??stableLot(a.nationId))-(b.drawLot??stableLot(b.nationId)) ||
    a.nationId.localeCompare(b.nationId);
}

type Criterion=[string,(a:Row,b:Row)=>number];
function split(rows:Row[],criteria:Criterion[],next:(part:Row[])=>Row[]):Row[] {
  const compare=(a:Row,b:Row)=>{
    for(const [,cmp] of criteria) {
      const diff=cmp(a,b);
      if(diff) return diff;
    }
    return 0;
  };
  rows.sort(compare);
  const parts:Row[][]=[];
  for(const row of rows){
    const prior=parts[parts.length-1]?.[0];
    if(!prior||compare(prior,row)) parts.push([]);
    parts[parts.length-1].push(row);
  }
  return parts.flatMap((part,i)=>{
    const other=parts[i-1]?.[0]??parts[i+1]?.[0];
    if(other) {
      const note=criteria.find(([,cmp])=>cmp(part[0],other))?.[0];
      if(note) for(const r of part) r.tiebreakNote=note;
    }
    return part.length===1?part:next(part);
  });
}

export function rankGroup(rows:Row[],group:Group,year:number,type:CompetitionType,mode:CustomTiebreakerMode,win:number,average:boolean) {
  const qual=group.matches.some(m=>m.stage==='QUAL');
  const euro=type==='EUROS', world=type==='WORLD_CUP';
  const auto=mode==='ERA_AUTO';
  const first=mode==='H2H_FIRST'||auto&&(
    euro&&year>=1996 || world&&(qual?year===2006:year>=2026) || type==='NATIONS_LEAGUE');
  const second=auto&&world&&!qual&&year>=1994&&year<2026;
  const unl=type==='NATIONS_LEAGUE';
  const useConduct=auto&&(unl||(euro&&year>=2016)||(world&&year>=2018&&!qual));
  for(const r of rows){
    r.drawLot=group.drawLots?.[r.nationId]??stableLot(r.nationId);
    if(useConduct) r.penaltyPoints=conduct(group,r.nationId,euro||unl);
    if(auto&&euro&&year>=2016) r.comparisonWins=r.won;
    if(useConduct&&!(world&&year<2026)||auto&&world&&qual&&year===2030&&group.rankLabel==='Simulated FIFA ranking') r.rankSeed=group.ranking?.[r.nationId];
  }
  const overall:Criterion[]=[
    average?['Goal average',compareRatios]:['Goal difference',(a,b)=>b.gd-a.gd],
    ['Goals scored',(a,b)=>b.gf-a.gf]
  ];
  function mini(part:Row[],done:(tied:Row[])=>Row[]):Row[]{
    const stats=new Map(part.map(r=>[r.nationId,[0,0,0,0]]));
    for(const m of group.matches){
      if(!m.played||m.stage==='PLAYOFF'||m.homeScore==null||m.awayScore==null) continue;
      const h=stats.get(m.homeId!),a=stats.get(m.awayId!);
      if(!h||!a) continue;
      const diff=m.homeScore-m.awayScore;
      h[0]+=diff>0?win:Number(diff===0);
      a[0]+=diff<0?win:Number(diff===0);
      h[1]+=diff; a[1]-=diff;
      h[2]+=m.homeScore; a[2]+=m.awayScore;
      if(unl&&year<=2021||qual&&euro&&year>=2004&&year<=2012) a[3]+=m.awayScore;
    }
    return split(part,['points','goal difference','goals','away goals'].map((key,i)=>
      ['Head-to-head '+key,(a,b)=>stats.get(b.nationId)![i]-stats.get(a.nationId)![i]]),
      rest=>first&&rest.length<part.length?mini(rest,done):done(rest));
  }
  function finish(part:Row[]):Row[]{
    const criteria:Criterion[]=[];
    if(auto&&(unl||euro&&qual&&year>=2016)){
      criteria.push(['Away goals',(a,b)=>(b.awayGoals??0)-(a.awayGoals??0)],['Wins',(a,b)=>b.won-a.won],
        ['Away wins',(a,b)=>(b.awayWins??0)-(a.awayWins??0)]);
    }
    if(useConduct) criteria.push(['Team conduct',(a,b)=>a.penaltyPoints!-b.penaltyPoints!]);
    if(part.every(r=>r.rankSeed!=null)) criteria.push([group.rankLabel??'Pre-draw ranking',(a,b)=>a.rankSeed!-b.rankSeed!]);
    criteria.push(['Drawing of lots',(a,b)=>a.drawLot!-b.drawLot!||a.nationId.localeCompare(b.nationId)]);
    return split(part,criteria,r=>r);
  }
  return split(rows,[['',(a,b)=>b.points-a.points]],part=>{
    if(group.lotOrder){
      const order=[...group.lotOrder];
      const po=group.matches.find(m=>m.stage==='PLAYOFF'&&m.winnerId);
      if(po){
        const x=order.indexOf(po.homeId!),y=order.indexOf(po.awayId!);
        if(x>=0&&y>=0&&order[Math.min(x,y)]!==po.winnerId) [order[x],order[y]]=[order[y],order[x]];
      }
      return part.sort((a,b)=>order.indexOf(a.nationId)-order.indexOf(b.nationId));
    }
    if(part.length===2){
      const shoot=auto&&euro&&!qual?group.rankingShootout:undefined;
      const winner=shoot?.winnerId??(mode==='PLAYOFF_MATCH'?group.matches.find(m=>m.played&&m.id.startsWith('tb_')&&m.winnerId)?.winnerId:undefined);
      if(winner&&part.some(r=>r.nationId===winner)){
        for(const r of part) r.tiebreakNote=shoot?'Group penalties '+shoot.home+'–'+shoot.away:'Playoff';
        return part.sort((a,b)=>Number(b.nationId===winner)-Number(a.nationId===winner));
      }
    }
    if(first) return mini(part,tied=>split(tied,overall,finish));
    return split(part,overall,tied=>second?mini(tied,finish):finish(tied));
  });
}
