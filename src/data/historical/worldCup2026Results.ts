// FIFA's published 2026 match schedule and results (dates in local tournament calendar).
// https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/match-schedule-fixtures-results-teams-stadiums
// Scores are used ONLY before the selected start date, never to force future results.
import type {Match,Tournament} from '../../types';
import type {FixedResult,Pair} from '../../engine/resultRules';

type RecordRow={date:string;home:string;away:string;score:Pair;kicks?:Pair;regulation?:Pair};
const groups=`
06-11 mexico south_africa 2 0; south_korea czechia 2 1
06-12 canada bosnia 1 1; usa paraguay 4 1
06-13 haiti scotland 0 1; australia turkey 2 0; brazil morocco 1 1; qatar switzerland 1 1
06-14 ivory_coast ecuador 1 0; germany curacao 7 1; netherlands japan 2 2; sweden tunisia 5 1
06-15 saudi_arabia uruguay 1 1; spain cape_verde 0 0; iran new_zealand 2 2; belgium egypt 1 1
06-16 france senegal 3 1; iraq norway 1 4; argentina algeria 3 0; austria jordan 3 1
06-17 ghana panama 1 0; england croatia 4 2; portugal dr_congo 1 1; uzbekistan colombia 1 3
06-18 czechia south_africa 1 1; switzerland bosnia 4 1; canada qatar 6 0; mexico south_korea 1 0
06-19 brazil haiti 3 0; scotland morocco 0 1; turkey paraguay 0 1; usa australia 2 0
06-20 germany ivory_coast 2 1; ecuador curacao 0 0; netherlands sweden 5 1; tunisia japan 0 4
06-21 uruguay cape_verde 2 2; spain saudi_arabia 4 0; belgium iran 0 0; new_zealand egypt 1 3
06-22 norway senegal 3 2; france iraq 3 0; argentina austria 2 0; jordan algeria 1 2
06-23 england ghana 0 0; panama croatia 0 1; portugal uzbekistan 5 0; colombia dr_congo 1 0
06-24 scotland brazil 0 3; morocco haiti 4 2; switzerland canada 2 1; bosnia qatar 3 1; czechia mexico 0 3; south_africa south_korea 1 0
06-25 curacao ivory_coast 0 2; ecuador germany 2 1; japan sweden 1 1; tunisia netherlands 1 3; turkey usa 3 2; paraguay australia 0 0
06-26 norway france 1 4; senegal iraq 5 0; egypt iran 1 1; new_zealand belgium 1 5; cape_verde saudi_arabia 0 0; uruguay spain 0 1
06-27 panama england 0 2; croatia ghana 2 1; algeria austria 3 3; jordan argentina 1 3; colombia portugal 0 0; dr_congo uzbekistan 3 1
`.trim().split('\n').flatMap(line=>{
  const [date,...rest]=line.split(' ');
  return rest.join(' ').split('; ').map(game=>{
    const [home,away,h,a]=game.split(' ');
    return {date:'2026-'+date,home,away,score:[+h,+a] as Pair};
  });
});
const knockout=`
73 06-28 south_africa canada 0 1
74 06-29 germany paraguay 1 1 p 3 4
75 06-29 netherlands morocco 1 1 p 2 3
76 06-29 brazil japan 2 1
77 06-30 france sweden 3 0
78 06-30 ivory_coast norway 1 2
79 06-30 mexico ecuador 2 0
80 07-01 england dr_congo 2 1
81 07-01 usa bosnia 2 0
82 07-01 belgium senegal 3 2 e 2 2
83 07-02 portugal croatia 2 1
84 07-02 spain austria 3 0
85 07-02 switzerland algeria 2 0
86 07-03 argentina cape_verde 3 2 e 1 1
87 07-03 colombia ghana 1 0
88 07-03 australia egypt 1 1 p 2 4
89 07-04 paraguay france 0 1
90 07-04 canada morocco 0 3
91 07-05 brazil norway 1 2
92 07-05 mexico england 2 3
93 07-06 portugal spain 0 1
94 07-06 usa belgium 1 4
95 07-07 argentina egypt 3 2
96 07-07 switzerland colombia 0 0 p 4 3
97 07-09 france morocco 2 0
98 07-10 spain belgium 2 1
99 07-11 norway england 1 2 e 1 1
100 07-11 argentina switzerland 3 1 e 1 1
101 07-14 france spain 0 2
102 07-15 england argentina 1 2
103 07-18 france england 4 6
104 07-19 spain argentina 1 0 e 0 0
`.trim().split('\n').map(line=>{
  const [number,date,home,away,h,a,kind,x,y]=line.split(' ');
  const score:Pair=[+h,+a];
  const row:RecordRow={date:'2026-'+date,home,away,score};
  if(kind==='p')row.kicks=[+x,+y];
  if(kind==='e')row.regulation=[+x,+y];
  return [+number,row] as const;
});
const byNumber=new Map(knockout);
// The simulator's slot order follows the official bracket tree, not match-number order.
const slots:Partial<Record<Match['stage'],number[]>>={
  R32:[74,77,73,75,83,84,81,82,76,78,79,80,86,88,85,87],
  R16:[89,90,93,94,91,92,95,96],QF:[97,98,99,100],SF:[101,102],THIRD:[103],FINAL:[104],
};
function applies(t:Tournament){return t.type==='WORLD_CUP'&&t.year===2026&&t.teamCount===48;}
function sameTeams(r:RecordRow,m:Match){return r.home===m.homeId&&r.away===m.awayId||r.home===m.awayId&&r.away===m.homeId;}
function find(t:Tournament,m:Match):RecordRow|undefined{
  if(!applies(t))return;
  if(m.stage==='GROUP')return groups.find(r=>sameTeams(r,m));
  return byNumber.get(slots[m.stage]?.[m.slotIndex??-1]??0);
}
export function worldCup2026Date(t:Tournament,m:Match){return find(t,m)?.date;}
export function worldCup2026Pairing(t:Tournament,m:Match){const row=find(t,m);return !!row&&sameTeams(row,m);}
export function worldCup2026Recorded(t:Tournament,m:Match,cutoff:string):FixedResult|undefined{
  if(!applies(t))return;
  const row=find(t,m);
  if(!row){
    if(m.stage==='GROUP'&&cutoff>'2026-06-11')throw Error('Missing FIFA World Cup group fixture: '+m.id);
    return;
  }
  if(row.date>=cutoff)return;
  // Never silently substitute a result for another match or an alternate pairing.
  if(!sameTeams(row,m))throw Error('Historical World Cup fixture does not match FIFA record: '+m.id+' '+m.homeId+' v '+m.awayId);
  const orient=(pair:Pair):Pair=>row.home===m.homeId?[...pair]:[pair[1],pair[0]];
  return {score:orient(row.score),kicks:row.kicks&&orient(row.kicks),regulation:row.regulation&&orient(row.regulation)};
}
