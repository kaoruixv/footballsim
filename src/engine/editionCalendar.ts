import type {CompetitionType, Tournament} from '../types';

export const exceptions:{type:CompetitionType;year:number;announcement?:string}[]=[
  {type:'OFC_CUP',year:2020,announcement:'2020-04-21'},
  {type:'FINALISSIMA',year:2026,announcement:'2026-03-15'},
  {type:'COSAFA_CUP',year:2011},
];
export function cancellation(type:CompetitionType,year:number){
  const skip=exceptions.find(x=>x.type===type&&x.year===year);
  if(skip) return skip.announcement?'Cancelled on '+skip.announcement:'No edition held';
}
export const ecuador59='COPA_AMERICA-1959-ECU';
export function editionKey(t:Pick<Tournament,'type'|'year'|'editionId'|'customTemplateId'>){
  return t.customTemplateId?'custom-'+t.customTemplateId+'-'+t.year:t.editionId??t.type+'-'+t.year;
}
export function registered(type:CompetitionType,year:number){
  if(type==='ASIAN_CUP'&&year===2015) return {id:'kuwait',until:2018,note:'Kuwait played in January before its suspension in October 2015.'};
  if(type==='AFF_CUP'&&year===2016) return {id:'indonesia',until:2017,note:'Indonesia returned in May 2016 before the November finals.'};
}
