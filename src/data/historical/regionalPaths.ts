import type { CompetitionType, QualificationZone } from '../../types';
import type { HistoricalQualifyingSpec, HistoricalQualZoneSpec, HistoricalQualGroupSpec } from './types';

// The route codes refer to positions in the preceding stage, never to the
// country that happened to win it. w/r/l = winner, runner-up, loser; b = bye.
// Source match lists and special cases are indexed in docs/matchday-and-draws.md.
export interface RegionalStep {
  label: string;
  rows: string[];
  carry?: string;
  names?: string[];
  single?: boolean;
  draw?: boolean;
  singleRows?: number[];
  doubleRows?: number[];
  archiveRound?: number;
  drawRegions?: number[][];
  slots?: HistoricalQualGroupSpec[];
}
export interface RegionalPath {
  steps: RegionalStep[];
  byes: string[];
}
const paths=new Map<string,RegionalPath>();
const key=(type:CompetitionType,year:number,conf:string)=>type+'_'+year+'_'+conf;
export function regionalPath(type:CompetitionType,year:number,z:QualificationZone){
  if (z.zoneStageType==='REGIONAL_PATH') return paths.get(key(type,year,z.confederation??''));
}
const rows=(lines:string[])=>lines.map(l=>l.split(' '));
const ties=(label:string,lines:string[],carry?:string):RegionalStep=>({label,rows:lines,carry});
const league=(label:string,lines:string[],single=false):RegionalStep=>({label,rows:lines,single,draw:lines.length>1});
const numbered=(prefix:string,n:number)=>Array.from({length:n},(_,i)=>prefix+(i+1)).join(' ');
const prelim=(lines:string[])=>ties('Preliminary ties',lines);
const afcon:Record<number,string[]> = {
  2019:['sao_tome madagascar','comoros mauritius','djibouti south_sudan'],
  2021:['liberia chad','south_sudan seychelles','mauritius sao_tome','djibouti gambia'],
  2023:['eritrea botswana','sao_tome mauritius','djibouti south_sudan','seychelles lesotho','somalia eswatini','chad gambia'],
  2025:['somalia eswatini','sao_tome south_sudan','chad mauritius','djibouti liberia'],
};
const asia2018=['timor_leste mongolia','cambodia macau','sri_lanka bhutan','chinese_taipei brunei','india nepal','yemen pakistan'];
const asia2022=['mongolia brunei','macau sri_lanka','laos bangladesh','cambodia pakistan','bhutan guam','malaysia timor_leste'];
const asia2014=[
  'malaysia chinese_taipei','bangladesh pakistan','cambodia laos','sri_lanka philippines',
  'afghanistan palestine','vietnam macau','nepal timor_leste','mongolia myanmar',
];
const asia2010=[
  'bangladesh tajikistan','thailand macau','lebanon india','vietnam uae','syria afghanistan',
  'palestine singapore','oman nepal','yemen maldives','cambodia turkmenistan','uzbekistan chinese_taipei',
  'kyrgyzstan jordan','mongolia north_korea','timor_leste hong_kong','sri_lanka qatar','bahrain malaysia',
  'china myanmar','pakistan iraq','kuwait bhutan','indonesia guam',
];
const leadingAsia2010='australia japan south_korea saudi_arabia iran';
const seededAsia2010='kuwait bahrain uzbekistan iraq china uae jordan qatar north_korea oman lebanon';
export const asianSeeds2010=(seededAsia2010+' syria thailand turkmenistan tajikistan indonesia hong_kong yemen singapore vietnam india malaysia bangladesh maldives kyrgyzstan myanmar sri_lanka palestine nepal pakistan afghanistan mongolia chinese_taipei cambodia macau guam bhutan timor_leste').split(' ');
export const asianByes2010=leadingAsia2010.split(' ');

function plan(type:CompetitionType,y:number,z:HistoricalQualZoneSpec):RegionalPath|undefined{
  const original=z.groups.map(g=>g.nationIds.join(' '));
  const held=z.byeTeamIds??[];
  const stage=(label:string,lines=original):RegionalStep=>({
    label,rows:lines,single:!z.isDoubleLeg,slots:z.groups,names:z.groups.map(g=>g.name),draw:lines.length>1,
  });
  const sequence=(steps:RegionalStep[],byes:string[]=[])=>({steps,byes});
  function prefix(first:string[],slots:string[],dest:RegionalStep,rest:RegionalStep[]=[]){
    const waiting=dest.rows.flatMap(row=>row.split(' ')).filter(id=>!slots.includes(id));
    const groups=dest.rows.map(row=>row.split(' ').map(id=>slots.includes(id)?'w'+(slots.indexOf(id)+1):id).join(' '));
    return sequence([prelim(first),{...dest,rows:groups},...rest],waiting);
  }
  if(type==='AFCON' && y===1986){
    return prefix([
      'gambia sierra_leone','liberia mauritania','mali benin','mauritius mozambique',
      'somalia kenya','tanzania uganda','zaire gabon','zimbabwe eswatini',
    ],['sierra_leone','mauritania','mali','mozambique','kenya','tanzania','zaire','zimbabwe'],
    stage('First round'),[
      {...ties('Second round · six finals places',['w3 w4','w2 w1','w10 w9','w5 w6','w11 w12','w8 w7']),draw:true,archiveRound:2},
    ]);
  }
  if (type==='AFCON' && afcon[y]){
    const winners:Record<number,string[]>={
      2019:['madagascar','comoros','south_sudan'],2021:['chad','south_sudan','sao_tome','gambia'],
      2023:['botswana','sao_tome','south_sudan','lesotho','eswatini','gambia'],
      2025:['eswatini','south_sudan','chad','liberia'],
    };
    return prefix(afcon[y],winners[y],stage('Qualifying groups A–L'));
  }
  if(type==='EUROS' && y===1960) {
    return prefix(['ireland czechoslovakia'],['czechoslovakia'],{...stage('Round of 16'),draw:true,archiveRound:1},[
      {...ties('Quarterfinals',['w1 w7','w3 w8','w2 w4','w6 w5']),draw:true,archiveRound:2},
    ]);
  }
  if(type==='WORLD_CUP' && z.confederation==='UEFA'){
    // Unrelated European groups keep their recorded format and places.
    if(y===1938 || y===1950 || y===1962){
      const first=y===1938 ? ['mandatory_palestine greece','latvia lithuania'] :
        y===1950 ? ['yugoslavia israel','switzerland luxembourg','turkey syria'] : ['cyprus israel','italy romania'];
      const finals=original.slice();
      if(y===1938){finals[5]='hungary w1';finals[7]='austria w2'}
      if(y===1950){finals[1]='w3 austria';finals[2]='w1 france';finals[3]='w2 belgium'}
      if(y===1962)finals[6]='b1 w1';
      const last={...stage('European qualifying groups',finals),draw:false,singleRows:y===1938?[1,5,6,8,9]:[]};
      const field=finals.flatMap(row=>row.split(' ')).filter(id=>!routeId(id));
      return y===1962 ? sequence([prelim(first),ties('Group 7 · second tie',['w1 ethiopia'],'w2'),last],['ethiopia',...field]) :
        sequence([{...prelim(first),singleRows:y===1950?[3]:[]},last],field);
    }
  }
  if(type==='ASIAN_CUP' && (y===2019 || y===2023)){
    const early=y===2019;
    const opening=early?asia2018:asia2022;
    const winners=early?['timor_leste','cambodia','bhutan','chinese_taipei','india','yemen']:
      ['mongolia','sri_lanka','bangladesh','cambodia','guam','malaysia'];
    const joint=stage('Joint qualifying · eight groups');
    if (early) joint.rows[0]+=' uae';
    else {
      joint.rows[4]+=' qatar';
      joint.rows[7]+=' north_korea';
    }
    const finals={...league('Final qualifying groups',Array(6).fill('x x x x'),!early),archiveRound:2};
    return prefix(opening,winners,joint,early?[
      {...ties('First playoff · winners join final groups',['chinese_taipei cambodia','laos india','malaysia timor_leste','tajikistan bangladesh','maldives yemen']),draw:true},
      {...ties('Second playoff · last three places',['bangladesh bhutan','maldives laos','timor_leste chinese_taipei']),draw:true},finals,
    ]:[{...ties('Playoff · two places',['guam cambodia','indonesia chinese_taipei']),draw:true},finals]);
  }
  if(type!=='WORLD_CUP')return;
  if(z.confederation==='CAF' && y===1978){
    const r1=stage('First round');
    r1.rows[8]='kenya sudan';
    r1.rows[2]='nigeria w1';
    r1.rows[9]='w2 ivory_coast';
    r1.draw=true;
    const field=r1.rows.flatMap(row=>row.split(' ')).filter(id=>!routeId(id));
    return sequence([prelim(['sierra_leone niger','upper_volta mauritania']),{...r1,carry:held.join(' ')},
      {...ties('Second round',['w1 w2','w7 w6','w3 b1','w10 w8','w9 w4','b2 w5']),draw:true,archiveRound:2},
      {...ties('Third round',['w2 w1','w3 w4','w5 w6']),draw:true,archiveRound:3},
      league('Final group',['w1 w2 w3'])], [...field,...held]);
  }
  if(z.confederation==='OFC'){
    if(y===2022){
      const route=prefix(['tonga cook_islands'],['cook_islands'],{...stage('Qatar groups'),archiveRound:2},[
        {...ties('Oceania semifinals',['w1 r2','w2 r1']),single:true},
        {...ties('Oceania final',['w2 w1']),single:true},
      ]);
      route.steps[0].single=true;
      route.steps[0].label='Preliminary playoff · Tonga vs Cook Islands';
      return route;
    }
    if(y===1998)return sequence([stage('Melanesian and Polynesian groups'),
      ties('Island playoff · Polynesian winner vs Melanesian runner-up',['w2 r1'],'w1'),
      {...league('Two groups · winners advance',['australia w1 tahiti','new_zealand fiji b1']),archiveRound:2},
      ties('Oceania final',['w2 w1'])],held);
    if(y===2010)return sequence([stage('South Pacific Games · group stage'),
      {label:'South Pacific Games semifinals',rows:['w2 r1','w1 r2'],single:true},
      {label:'Gold and bronze medal matches · top three advance',rows:['w1 w2','l1 l2'],names:['Gold medal','Bronze medal'],single:true},
      league('OFC Nations Cup',['new_zealand w1 l1 w2'])],held);
  }
  if(z.confederation!=='AFC')return;
  if (y===2014 || y===2010) {
    const second=y===2014 ? [
      'oman w8','jordan w7','china w3','kuwait w4','syria tajikistan','lebanon w2','saudi_arabia hong_kong',
      'turkmenistan indonesia','uzbekistan kyrgyzstan','qatar w6','singapore w1','uae india','thailand w5','iran maldives','iraq yemen',
    ] : ['w8 w2','w6 w1','w19 w5','w13 w9'];
    const entrants=second.flatMap(row=>row.split(' ')).filter(id=>!routeId(id));
    const seeds=y===2014 ? 'japan australia south_korea bahrain north_korea'.split(' ') : asianByes2010;
    return sequence([prelim(y===2014?asia2014:asia2010),
      {...ties('Second round · two-leg ties',second),draw:true},
      {...league('Third round · top two advance',Array(5).fill('x x x x')),archiveRound:2},
      {...league('Final groups · top two qualify',Array(2).fill('x x x x x')),archiveRound:3},
      ties('Fifth-place playoff',['t1 t2'])], [...entrants,...seeds]);
  }

  if(y===1970)return sequence([league('Seoul qualifying group',['australia south_korea japan']),
    ties('Zonal ties',['w1 rhodesia','israel new_zealand north_korea']),ties('Asia–Oceania final',['w2 w1'])],['rhodesia','israel','new_zealand','north_korea']);
  if(y===1974)return sequence([
    {label:'Zone A allocation matches',rows:['south_vietnam thailand','israel japan','hong_kong malaysia'],single:true},
    {label:'Zonal groups',rows:['w3 l2 w1','w2 south_korea l3 l1','iran north_korea syria kuwait','australia iraq indonesia new_zealand'],singleRows:[1,2],
      drawRegions:[[1,2],[3,4]],names:['Zone A · Group 1','Zone A · Group 2','Zone B · Group 1','Zone B · Group 2'],draw:true},
    {label:'Zone A semifinals and Zone B final',rows:['r2 w1','w2 r1','w4 w3'],singleRows:[1,2]},
    {label:'Zone A final',rows:['w1 w2'],single:true,carry:'w3'},
    ties('Asia–Oceania final',['b1 w1'])],['south_korea','iran','north_korea','syria','kuwait','australia','iraq','indonesia','new_zealand']);
  if(y===1978){
    const regional=stage('Regional groups');
    // Hong Kong played a single league in Singapore, then a separate final.
    regional.slots=z.groups.map((g,i)=>i===0?{...g,fixtures:[
      [1,4],[0,3],[2,4],[1,0],[3,2],[4,0],[1,2],[4,3],[2,0],[1,3],
    ]}:g);
    return sequence([regional,{...ties('Group 1 playoff',['w1 r1'],'w2 w3 w4 w5'),single:true},
    league('Final group',['w1 b1 b2 b3 b4'])]);
  }
  if(y===1982)return sequence([
    {label:'Hong Kong allocation matches',rows:['hong_kong china','north_korea macau','singapore japan'],single:true},
    {label:'Regional groups',rows:[...original.slice(0,3),'w1 l2 w3','w2 l1 l3'],
      names:[...z.groups.slice(0,3).map(g=>g.name),'Hong Kong A','Hong Kong B'],single:true,doubleRows:[1]},
    {label:'Hong Kong semifinals',rows:['w4 r5','w5 r4'],single:true,carry:'w1 w2 w3'},
    {label:'Hong Kong final',rows:['w1 w2'],single:true,carry:'b1 b2 b3'},
    league('Asia–Oceania final group',['b1 b2 b3 w1'])],z.groups.slice(0,3).flatMap(g=>g.nationIds));
}

export function routeId(id:string){return /^[wrltb]\d+$/.test(id)}
export function expandRegionalDraw(spec:HistoricalQualifyingSpec){
  const zones=spec.zones.map(z=>{
    const route=plan(spec.competition,spec.year,z);
    if(!route)return z;
    paths.set(key(spec.competition,spec.year,z.confederation!),route);
    const first=route.steps[0];
    const teams=rows(first.rows);
    return {...z,pots:undefined,zoneStageType:'REGIONAL_PATH' as const,currentRound:1,totalRounds:route.steps.length,
      roundLabel:'Round 1 · '+first.label,formatLabel:route.steps.map(s=>s.label).join(' → '),
      byeTeamIds:route.byes,isDoubleLeg:!first.single,isKnockoutTies:teams.every(row=>row.length===2),
      groups:teams.map((nationIds,i)=>({fixtures:first.slots?.[i]?.fixtures ?? (first.singleRows?.includes(i+1)?[[0,1] as [number,number]]:undefined),name:first.names?.[i]??'Preliminary tie '+(i+1),nationIds}))};
  });
  const expanded=zones.filter(z=>z.zoneStageType==='REGIONAL_PATH');
  if(!expanded.length)return spec;
  return {...spec,zones,description:expanded.map(z=>z.name+' · '+z.formatLabel).join(' · ')};
}
