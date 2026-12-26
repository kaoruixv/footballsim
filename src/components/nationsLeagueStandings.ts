import type {GroupRowOutcome,LegendAnnotation} from './GroupStandingsCard';
import type {Nation,Tournament,TournamentGroup} from '../types';
import {leagueYear,route,type Route,type Tier} from '../engine/nationsLeague';
import {computeGroupStandings,leagueProjection} from '../engine/simulator';

function outcome(path:Route,tier:Tier,year:number):GroupRowOutcome {
  const above={A:'',B:'A',C:'B',D:'C'}[tier];
  const below={A:'B',B:'C',C:'D',D:''}[tier];
  switch(path){
    case 'finals':return {kind:'DIRECT',label:'Nations League finals'};
    case 'quarter':return {kind:'DIRECT',label:'Quarter-finals'};
    case 'up':return {kind:'DIRECT',label:year===2027&&tier==='D'?'Moves to C · restructure':'Promoted to '+above};
    case 'upTie':return {kind:'PLAYOFF',label:'Promotion play-off'};
    case 'downTie':return {kind:'BUBBLE',label:year<2025?'Relegation play-out':'Relegation play-off'};
    case 'down':return {kind:'RELEGATED',label:'Relegated to '+below};
    case 'stay':return {kind:'NONE',label:'Stays in '+tier};
  }
}

export function leaguePresentation(t:Tournament,nations:Record<string,Nation>){
  const year=leagueYear(t);
  const {routes,standings}=leagueProjection(t,nations);
  const summary=t.nationsLeagueStandings??standings;
  const rows=new Map<string,GroupRowOutcome>();
  const legends=new Map<TournamentGroup,LegendAnnotation[]>();
  const hints=new Map<TournamentGroup,string>();
  for(const g of t.groups){
    const tier=g.leagueTier;
    if(!tier) continue;
    const peers=t.groups.filter(x=>x.leagueTier===tier);
    const settled=peers.every(x=>x.matches.every(m=>m.played));
    const size=g.nationIds.length;
    const paths=(place:number)=>peers.map((_,i)=>route(year,tier,place,i+1,size));
    const table=computeGroupStandings(g,nations,t.year,t.type,'UEFA');
    const done=g.matches.every(m=>m.played);
    const max=table.map(r=>r.points+3*g.matches.filter(m=>!m.played&&(m.homeId===r.nationId||m.awayId===r.nationId)).length);
    table.forEach(({nationId:id,points},i)=>{
      const leg=t.knockoutMatches.find(m=>m.stage==='PLAYOFF'&&m.matchday===2&&(m.homeId===id||m.awayId===id));
      let path=routes.get(id)!;
      if(leg){
        if(leg.played&&leg.tieWinnerId){
          path=summary.promotedIds.includes(id)?'up':summary.relegatedIds.includes(id)?'down':'stay';
        }else path=year<2025||leg.homeId===id?'downTie':'upTie';
      }
      // Include equality at both bounds. A future score can change any tie-break.
      const best=done?i:table.filter(r=>r.points>max[i]).length;
      const worst=done?i:max.filter(n=>n>=points).length-1;
      const certain=settled||!!leg||table.slice(best,worst+1).every((_,j)=>paths(best+j+1).every(x=>x===path));
      const row=outcome(path,tier,year);
      if(!certain) row.label=path==='stay'?'Pending':'Provisional · '+row.label;
      else if(!done) row.label='Confirmed · '+row.label;
      rows.set(id,row);
    });
    const legend:LegendAnnotation[]=[];
    const description:string[]=[];
    table.forEach((_,i)=>{
      const options=[...new Set(paths(i+1))];
      const labels=options.map(path=>{
        const {kind,label}=outcome(path,tier,year);
        if(kind!=='NONE'&&!legend.some(a=>a.kind===kind)) legend.push({kind,text:label});
        return label;
      });
      if(options.length>1){
        const count=paths(i+1).filter(x=>x===options[0]).length;
        description.push(`Place ${i+1} across groups · best ${count} → ${labels[0]}, rest → ${labels[1]}`);
      }else if(options[0]!=='stay') description.push((i+1)+' → '+labels[0]);
    });
    legends.set(g,legend);
    if(year===2027&&tier==='C') description.push('3–4 stay in C');
    if(year<=2019&&tier==='A') description.push('No relegation during expansion');
    hints.set(g,tier==='D'&&year===2027?'All teams move to League C as League D closes':description.join(' · '));
  }
  return {rows,hints,legends,summary};
}
