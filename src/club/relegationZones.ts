// Display-only sporting zones. A published relegation position is not proof
// that a licensed feeder club exists or that rollover has completed.
// Source/effective-season notes: RELEGATION-ZONES.md.
export type SportingZone={direct:number;playoff?:number;conditional?:number;title?:string}
const groups=(prefix:string,ids:string[])=>ids.map(id=>prefix+'.'+id)
const stable:Record<string,SportingZone>={}
function register(codes:string[],direct:number,playoff=0,conditional=0){
  for(const code of codes)stable[code]={direct,playoff,conditional}
}
register(groups('ENG.8',['isthmian-north','isthmian-south-central','isthmian-south-east','northern-east','northern-midlands','northern-west','southern-central','southern-south']),4)
register(groups('ITA.4',['a','b','c','d','e','f','g','h','i']),2,4)
register(groups('NOR.3',['1','2']),3)
register(groups('SWE.3',['norra','sodra']),3,1)
register(groups('POL.4',['1','2','3','4']),4)
register(['TUR.2'],4)
register(['SUI.4.1','SUI.4.2','SUI.4.3'],2)
register(['UKR.2'],2,2)
register(['KSA.3.1','KSA.3.2'],2)
register(['ANG.1'],3)
register(['THA.2','IRN.2','DEN.4'],3)
register(['JAM.1'],2)
register(['FIJ.1'],1)
register(['IDN.2.1','IDN.2.2'],1,1)
// Specialized exchange implementations, not inferred counts from feeder sizes.
register(['GHA.1'],3)
register(['NGA.1'],4)
register(['TUN.2.a','TUN.2.b'],2)
register(['ALG.2.ce','ALG.2.cw'],3)
register(['RSA.2'],2)
register(['TAN.1'],2,2)
register(['CHN.2'],2,1)
register(['KOR.2'],0,1)
register(['RUS.3.gold'],4)
register(['RUS.2'],2,0,1)
register(['RUS.4.1','RUS.4.2','RUS.4.3','RUS.4.4'],2)
register(['THA.1','TUN.1','IDN.1'],3)
register(['UAE.1','IRN.1'],2)
register(['QAT.1'],1,1)

export function sportingRelegation(code:string,year:number,size:number,feederExpansion=false):SportingZone|undefined{
  if(code==='BEL.2'&&year>=2026)return {direct:2}
  if(/^WAL\.2\.cymru-(north|south)$/.test(code))return {direct:year===2025?1:3}
  if(code==='AUT.2')return {direct:year===2025?3:2}
  if(/^HUN\.3\.(ne|nw|se|sw)$/.test(code)&&year===2025)return {direct:3,conditional:1,title:'Conditional relegation · worst 13th across groups'}
  if(/^ESP\.4\.[1-5]$/.test(code))return {direct:5,conditional:1,title:'Conditional survival playoff · four worst 13th-placed clubs'}
  if(/^FRA\.4\.[abc]$/.test(code))return {direct:2,conditional:1,title:year===2025?'Conditional relegation · worst 14th across groups':'Conditional relegation · two worst 14th across groups'}
  if(code==='IRQ.2'&&year===2025)return {direct:2,playoff:1}
  if(code==='EGY.2')return {direct:year===2025?2:year===2026?4:3}
  if(code==='FRA.3'&&year>=2026)return {direct:3}
  if(code==='JPN.3')return {direct:0,conditional:2,title:'Relegation or survival playoff · subject to licensed JFL admissions'}
  if(code==='JPN.4')return {direct:feederExpansion?0:2}
  if(code==='KOR.3')return size>=16?{direct:0,conditional:1,title:'Conditional relegation · licensed K4 admission'}:{direct:0,playoff:1}
  if(code==='KOR.4')return {direct:0} // applicants fill vacancies; no fixed sporting drops in current model
  if(code==='NIR.3'&&year>=2026)return {direct:1}
  if(code==='NIR.2'&&year>=2026)return {direct:2,playoff:1}
  if(code==='BRA.3'&&year>=2026)return {direct:2}
  if(code==='VIE.2')return {direct:year===2025?1:2}
  if(code==='VIE.1')return year>=2026?{direct:2}:{direct:1,playoff:1}
  return stable[code]
}

// No coloured rows must not imply there is no sporting relegation.
export function missingRelegationNotice(code:string):string{
  if(/^(USA\.|CAN\.1$|MEX\.1$|SMR\.1$|KOR\.4$)/.test(code))return 'No fixed sporting relegation zone in this model.'
  if(/^(ARG|COL|CHI|URU|ECU|PAR|PER|BOL|VEN)\.1$/.test(code))return 'Relegation projections use aggregate or average points once results are available.'
  if(code==='NED.2')return 'Reserve relegation is conditional on standings and eligible challengers.'
  if(code==='CHN.3'||code==='ROU.2')return 'Relegation positions are determined in the retention groups.'
  return 'Relegation positions not verified for this edition.'
}
