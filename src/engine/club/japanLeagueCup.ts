import {Calendar,editionKey,season,warning} from './calendar'
import {shuffle} from './match'
import type {Edition,Pack,Pairing} from './types'

// J.League 22 June 2026 tournament diagram, matches 1–52.
// Each branch of a group has six or seven clubs and explicit round-one byes.
const branches=[
 ['9901ce18faed945428ee','ab683df9e7466a46bc9c','4943cc7186b6739ed9e1','71ef6ad30aaffeecdfa8','b30c2f4a0fbf284e539a','5a6af7cf92e9eb0a6b7a','a7582fc8401ae66aa2b9'],
 ['d4f22d08d396af737300','9258abf250d26a7140c9','a5b5d6d99bf4cae697ba','a484b589acaedb75b58a','aaa9bd6e250a283b1fb5','ca13d3187eb123b08094'],
 ['eedf2ba4e885f04b2448','4ff5deda440b7008cb0d','5f73573dcb88f70c3553','43c92e82bc9a363c5926','3339bb2c94c80dc9bb7b','6c53fd0af774caeb9bfe','94f6598afcaca48c6a67'],
 ['4b427fbd52954b7879c7','f5aaab4c4ff1a6af2a70','9c9bdef6d3eb4ac85133','23ccb746c512e93c0b9f','670f1146872b6050f269','c3e87c51a338953524c5'],
 ['de8380559a15fb1b0b99','c404776bf8b40cde0a15','651da5d9dd090d655306','2dd4a0f5b78c57e53ddf','bbff8bbe7483678827fb','0d4e7469b2252c79395b','a5f2c9b38fd1d6b0e037'],
 ['c311df8340d51fb881c3','53d6166cd52986edcdd3','b01355ebfa9b5bebca96','b29b7db610f82c51571b','d310dd51ab0fcab64e8b','33f8dfbc7fdaba7d29a5','7d86ffea8b4224c8b3d5'],
 ['42091bb420fd321ff4a0','8b37e7367799e8929588','0f90e4c9c7cdd5842ec8','c94ea927bebca8443783','73bb5691f2373a4b5a35','7348181754c07e98c264','1ab2e65988fbbbfa3475'],
 ['aedd627dd4559579acbd','cf2402dea5f9addbc859','8c1d73e3908af86aefdb','76847b40902b4813389f','7bb4cf6b7e6e532080a9','9d9324b5e26b31d1f1a8','e8fb2660e34a2437953c']
]
const openingSeeds=['f43733a9f6b1c17f8243','859d33b3f1311c55154f','1e3e2e72adb7761500de','9015629d4ad34671b990','249cdb1c2c90ab9e28fc','6bf30c5a712fc0ed833c']
const sep9=new Set([2,5,12,15,18,21,22])
export function japanLeagueCup(cal:Calendar,p:Pack,year:number,leagues:Map<string,Edition>,previous:Map<string,Edition>){
 const opening=year===2026&&cal.input.start==='2026-07-01'
 const tiers=[1,2,3].map(n=>{const e=leagues.get('JPN.'+n);return e?.table?.map(r=>r.club)??Object.keys(e?.clubs??{})})
 const ids=tiers.flat()
 const e=cal.open(p.competition,p.title,season(year),[...new Set(ids)])
 if(tiers.some(t=>t.length!==20)||new Set(ids).size!==60){
   e.deferred=true;warning(e,'Complete J1–J3 professional field required.');return e
 }
 const prior=previous.get('JPN.1')?.table?.map(r=>r.club)??[]
 const rank=(id:string)=>prior.includes(id)?prior.indexOf(id):100
 const seed=opening?openingSeeds:shuffle(tiers[0],cal.input.seed,editionKey(e)+'/continental-seeds').sort((a,b)=>rank(a)-rank(b)).slice(0,6)
 const rest=shuffle(ids.filter(id=>!seed.includes(id)),cal.input.seed,editionKey(e)+'/groups')
 let offset=0
 const groups=opening?branches:branches.map(g=>rest.slice(offset,offset+=g.length))
 if(new Set([...groups.flat(),...seed]).size!==60||[...groups.flat(),...seed].some(id=>!ids.includes(id))){
   e.deferred=true;warning(e,'Published draw inconsistent with loaded professional field.');return e
 }
 warning(e,opening?'J.League June 22 published first-round bracket and seed exemptions; future host designation and Prime draw projected.':
   '2026/27 Levain Cup structure carried forward. Future continental exemptions projected from prior J1 ranking unless confirmed; group draws and dates projected.')
 const tier=(id:string)=>tiers.findIndex(t=>t.includes(id))
 const host=(a:string,b:string):Pairing=>tier(a)>tier(b)||tier(a)===tier(b)&&rank(a)>rank(b)?{home:a,away:b}:{home:b,away:a}
 function fixed(stage:string,pairs:Pairing[],date:string,dates?:string[]){
   if(!opening&&!dates)return cal.round(e,stage,pairs,date)
   const w=pairs.map((g,i)=>cal.game(e,{...g,stage,date:dates?.[i]??date,tie:stage+'.'+(i+1),leg:1,deciding:true,...(opening?{publishedPairing:true as const}:{})}).winner)
   return w.every(Boolean)?w as string[]:undefined
 }
 const afc=fixed('R4-continental',[{home:seed[2],away:seed[5]},{home:seed[3],away:seed[4]}],year+'-10-03')
 const pairs1=groups.flatMap(g=>[...[[g[1],g[2]],[g[g.length===7?3:4],g[g.length===7?4:5]]],...(g.length===7?[[g[5],g[6]]]:[])].map(([a,b])=>opening?{home:b,away:a}:host(a,b)))
 const first=fixed('R1',pairs1,year+'-09-02',pairs1.map((_,i)=>year+(sep9.has(i+1)?'-09-09':'-09-02')));if(!first)return e
 offset=0
 const pairs2=groups.flatMap(g=>{
   const x=first.slice(offset,offset+=(g.length===7?3:2))
   return [host(g[0],x[0]),host(g.length===7?x[1]:g[3],g.length===7?x[2]:x[1])]
 })
 const second=fixed('R2',pairs2,year+'-09-29');if(!second)return e
 const pairs3=second.filter((_,i)=>i%2===0).map((a,i)=>host(a,second[2*i+1]))
 const third=fixed('R3',pairs3,year+'-10-14');if(!third)return e
 const pairs4=third.filter((_,i)=>i%2===0).map((a,i)=>host(a,third[2*i+1]))
 const fourth=fixed('R4',pairs4,year+'-10-28');if(!fourth||!afc)return e
 const prime=(field:string[],stage:string)=>{const a=shuffle(field,cal.input.seed,editionKey(e)+'/'+stage);return a.filter((_,i)=>i%2===0).map((home,i)=>({home,away:a[2*i+1]}))}
 const q=cal.round(e,'QF',prime([...fourth,...afc,...seed.slice(0,2)],'QF'),year+'-11-11',2,false,false,year+'-11-15');if(!q)return e
 const sf=cal.round(e,'SF',prime(q,'SF'),(year+1)+'-03-24',2,false,false,(year+1)+'-03-28');if(!sf)return e
 const f=cal.tie(e,'final',sf[0],sf[1],(year+1)+'-05-20',1,true)
 if(f){e.complete=true;e.champion=f.winner}
 return e
}
