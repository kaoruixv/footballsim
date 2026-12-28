import type {CompetitionType,Match,Tournament} from '../types';
import {annexC} from '../data/thirdPlaces2026';

// Slots are in tree order. Consecutive pairs feed the same match in the next round.
// An asterisk means the third-place opponent assigned to the preceding winner.
const routes = {
  world26:'1E * 1I * 2A 2B 1F 2C 2K 2L 1H 2J 1D * 1G * 1C 2F 2E 2I 1A * 1L * 1J 2H 2D 2G 1B * 1K *',
  euro20:'1B * 1A 2C 1F * 2D 2E 1E * 1D 2F 1C * 2A 2B',
  euro16:'2A 2C 1D * 1B * 1F 2E 1C * 1E 2D 1A * 2B 2F',
  asia:'2A 2C 1D * 1B * 1F 2E 1C * 1E 2D 1A * 2B 2F',
  africa:'2A 2C 1D * 1B * 1F 2E 1E 2D 1C * 2B 2F 1A *',
  africa25:'2A 2C 1D * 1B * 1F 2E 2B 2F 1A * 1E 2D 1C *',
  world94:'1A * 2F 2B 1F 2E 1B * 1E 2D 1C * 1D * 2A 2C',
  world90:'1C * 1E 2D 2F 2B 1A * 2A 2C 1D * 1B * 1F 2E',
  world86:'1A * 2F 2B 2D 1E 1C * 1D * 2C 2A 1B * 1F 2E',
};
const lookup=(entries:string[])=>new Map(entries.map(row=>[[...row].sort().join(''),row]));
const world=lookup(annexC);
const euro=lookup('ADBC AEBC AFBC DEAB DFAB EFBA EDCA FDCA EFCA EFDA EDBC FDCB FECB FEDB FEDC'.split(' '));
const classic=lookup('CDAB CABE CABF DABE DABF EABF CDAE CDAF CAFE DAFE CDBE CDBF ECBF EDBF CDFE'.split(' '));

export function thirdPlaceSlots(type:CompetitionType,year:number,count:number,thirds:number[]){
  const route=count===12&&type==='WORLD_CUP'&&year>=2026?'world26':count!==6?null:
    type==='EUROS'&&year>=2016?year===2016?'euro16':'euro20':
    type==='AFCON'&&year>=2019?year===2025?'africa25':'africa':type==='ASIAN_CUP'&&year>=2019?'asia':
    type==='WORLD_CUP'&&year===1994?'world94':type==='WORLD_CUP'&&year===1990?'world90':
    type==='WORLD_CUP'&&year===1986?'world86':null;
  if(!route) return;
  const [opponents,table]=route==='world26'?['ABDEGIKL',world] as const:
    route==='euro20'?['BCEF',euro] as const:['ABCD',classic] as const;
  const key=thirds.map(i=>String.fromCharCode(65+i)).sort().join('');
  const row=table.get(key);
  if(!row) throw Error('Cannot place qualifying third-place teams for '+key);
  const slots=routes[route].split(' ');
  return slots.map((slot,i)=>slot==='*'?'3'+row[opponents.indexOf(slots[i-1][1])]:slot);
}

export function bronze(type:CompetitionType,year:number){
  if(type==='EUROS') return year<=1980;
  if(type==='ASIAN_CUP') return year<=2015;
  if(type==='GOLD_CUP') return year===2015||year<2005&&year!==2000;
  if(type==='AFF_CUP') return year<=2004;
  if(type==='GULF_CUP') return year===2004;
  return !(type==='AFCON'&&year===1957 || type==='WORLD_CUP'&&year===1930);
}

export function ofcSeries(t:Tournament){
  return t.type==='OFC_CUP'&&t.year===2004&&t.groups.length===1&&t.groups[0].nationIds.length===6;
}

// The edition label is stable even if the finals were played a year later.
export function finalsYear(type:CompetitionType,year:number){
  if((type==='AFCON'&&(year===2021||year===2023))||
     (type==='ASIAN_CUP'&&year===2023)||((type==='EUROS'||type==='AFF_CUP')&&year===2020)) return year+1;
  return year;
}

export function editionKnockouts(t:Tournament,fixtures:Match[]):Match[]{
  const {type,year}=t;
  const paired=type==='CONCACAF_NATIONS_LEAGUE'||type==='NATIONS_LEAGUE'&&(t.leagueFormatYear??year)>=2025?['QF']:
    type==='AFF_CUP'&&year>=2004?['SF','FINAL']:ofcSeries(t)?['FINAL']:[];
  // The 2004 Tiger Cup hosted the first leg at the group winner.
  // Reorder the two paths so the final also follows the recorded home order.
  if(type==='AFF_CUP'&&year===2004&&fixtures.filter(m=>m.stage==='SF').length===2){
    fixtures=fixtures.map(m=>m.stage!=='SF'?m:{...m,id:'SF_'+(1-m.slotIndex!),slotIndex:1-m.slotIndex!,
      homeId:m.awayId,awayId:m.homeId});
  }
  return fixtures.filter(m=>m.stage!=='THIRD'||bronze(type,year)).flatMap((m):Match[]=>{
    if(!paired.includes(m.stage)) return [m];
    const firstId=m.id.replace('_','_first_');
    const legs:Match[]=[
      {...m,id:firstId,matchday:1,homeId:m.awayId,awayId:m.homeId,leg:1},
      {...m,matchday:2,leg:2,firstLegId:firstId},
    ];
    return legs.map(x=>({...x,centralVenue:type==='AFF_CUP'&&year===2020,groupName:x.stage+' · Leg '+x.leg}));
  }).map(m=>{
    const second=m.leg===2;
    let date:string|undefined;
    if(type==='AFCON'&&year===2025){
      const day=m.stage==='R16'?[3,3,5,6,4,4,6,5][m.slotIndex!]:
        m.stage==='QF'?[9,10,9,10][m.slotIndex!]:m.stage==='SF'?14:m.stage==='THIRD'?17:m.stage==='FINAL'?18:0;
      if(day) date='2026-01-'+String(day).padStart(2,'0');
    }
    if(type==='AFCON'&&year===2023&&m.stage==='FINAL') date='2024-02-11';
    if(type==='ASIAN_CUP'&&year===2023&&m.stage==='FINAL') date='2024-02-10';
    if(type==='AFF_CUP'&&year===2020&&m.stage==='FINAL') date=second?'2022-01-01':'2021-12-29';
    if(type==='OFC_CUP'&&year===2004&&m.stage==='FINAL') date=second?'2004-10-12':'2004-10-09';
    if(type==='NATIONS_LEAGUE'&&m.stage==='PLAYOFF'&&year===2021) date=m.matchday===1?'2022-03-24':'2022-03-29';
    if(type==='NATIONS_LEAGUE'&&m.stage==='PLAYOFF'&&year===2023) date=m.matchday===1?'2024-03-21':'2024-03-26';
    if(type==='NATIONS_LEAGUE'&&year===2025){
      if(m.stage==='PLAYOFF'&&m.id.startsWith('UNL_C_')) date=m.matchday===1?'2026-03-26':'2026-03-31';
      else if(m.stage==='QF'||m.stage==='PLAYOFF') date=m.matchday===1?'2025-03-20':'2025-03-23';
      else if(m.stage==='SF') date=m.id==='SF_0'?'2025-06-04':'2025-06-05';
      else date='2025-06-08';
    }
    if(type==='AFF_CUP'&&year===2004){
      if(m.stage==='SF') date=m.slotIndex===0?(second?'2005-01-02':'2004-12-29'):(second?'2005-01-03':'2004-12-28');
      if(m.stage==='FINAL') date=second?'2005-01-16':'2005-01-08';
      if(m.stage==='THIRD') date='2005-01-15';
    }
    if(type==='AFF_CUP'&&year===2016){
      if(m.stage==='FINAL') date=second?'2016-12-17':'2016-12-14';
      if(m.stage==='SF') date='2016-12-0'+((m.slotIndex===0?4:3)+(second?4:0));
    }
    if(type==='GULF_CUP'&&year===2024) date=m.stage==='FINAL'?'2025-01-04':'2024-12-31';
    if(type==='AFF_CUP'&&year===2022&&m.stage==='SF')
      date=m.slotIndex===0?(second?'2023-01-10':'2023-01-07'):(second?'2023-01-09':'2023-01-06');
    if(type==='AFF_CUP'&&year===2024&&m.stage==='SF')
      date=m.slotIndex===0?(second?'2024-12-30':'2024-12-27'):(second?'2024-12-29':'2024-12-26');
    if(type==='AFF_CUP'&&year===2024&&m.stage==='FINAL') date=second?'2025-01-05':'2025-01-02';
    if(type==='AFF_CUP'&&year===2022&&m.stage==='FINAL') date=second?'2023-01-16':'2023-01-13';
    if(date) return {...m,fixtureDate:date,matchYear:Number(date.slice(0,4))};
    const playedYear=finalsYear(type,year);
    return playedYear===year?m:{...m,matchYear:playedYear};
  });
}
