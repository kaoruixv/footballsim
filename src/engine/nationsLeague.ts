import type { Tournament, TournamentGroup, Match } from '../types';

export type Tier = NonNullable<TournamentGroup['leagueTier']>;
export type Route = 'finals'|'quarter'|'up'|'upTie'|'downTie'|'down'|'stay';

// Final year, one-based group place and one-based position among equal finishers.
// Use the field actually drawn for saves made before the three-league reform.
export function leagueYear(t:Tournament) {
  const year=t.leagueFormatYear??t.year;
  // Smaller alternative worlds can have four League A groups but no League D.
  // Only the expanded draw of three groups of six qualifies two best thirds.
  if(year<2029)return year;
  const top=t.groups.filter(g=>g.leagueTier==='A');
  return top.length===3 && top.every(g=>g.nationIds.length===6) ? year : 2025;
}

export function route(year:number,tier:Tier,place:number,rank:number,size:number):Route {
  if(tier==='A' && place===1 && year<2025) return 'finals';
  if(tier==='A' && year>=2025 && (place<=2 || year>=2029 && place===3 && rank<=2)) return 'quarter';
  if(tier!=='A' && place===1) return 'up';
  // Actual access list after expansion, including the best League D third.
  if(year<=2019) return (tier==='C'||tier==='D') && (place===2 || tier==='D'&&place===3&&rank===1) ? 'up':'stay';
  if(year<2025){
    if(tier==='A'||tier==='B') return place===4?'down':'stay';
    if(tier==='C'&&place===4 && (year<=2021||rank>2)) return 'downTie';
    return 'stay';
  }
  if(year===2027 && tier==='D') return 'up';
  if(tier!=='A' && (place===2 || year>=2029 && place===3)) return 'upTie';
  if(year>=2029){
    if(tier==='C') return 'stay';
    return place===size?'down':place>=4?'downTie':'stay';
  }
  if(year===2027){
    if(tier==='A' && place===3 && rank>2) return 'downTie';
    if(tier==='A' && place===4) return rank<=2?'downTie':'down';
    return tier==='B'&&place===4?'downTie':'stay';
  }
  if(tier==='C'&&place===4) return rank<=2?'downTie':'down';
  if(tier==='A'||tier==='B') return place===3?'downTie':place===4?'down':'stay';
  return 'stay';
}

// Each pair in pot order meets twice. Across pots, alternate venues so
// every team has one home and one away fixture against each other pot.
export function sixTeamFixtures(ids:string[],prefix:string,groupName:string):Match[]{
  const matches:Match[]=[];
  function add(day:number,h:number,a:number){
    matches.push({id:prefix+'_md'+day+'_'+matches.length,stage:'GROUP',groupName,matchday:day,
      homeId:ids[h],awayId:ids[a],played:false,homeScore:null,awayScore:null});
  }
  for(let p=0;p<3;p++){
    const i=p*2,j=(i+2)%6;
    add(1,i,i+1);
    add(6,i+1,i);
    for(let day=0;day<4;day++){
      const bits=[day&1,day>>1,(day&1)^(day>>1)];
      const a=i+bits[p], b=j+1-bits[(p+1)%3];
      if(a%2===b%2) add(day+2,a,b);
      else add(day+2,b,a);
    }
  }
  return matches;
}
