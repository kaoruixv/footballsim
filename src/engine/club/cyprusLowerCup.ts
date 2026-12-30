import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Edition,Score} from './types'
import type {RegistryField} from './registryRules'

// CFA 24 November bracket, ties 1–9 in federation order. The December
// archive is complete before kickoff. The third tie went to extra time.
const openingTies:[string,string,string,Score][]=[
  ['6cd08ccfddcfcbb9373b','f8218eba7884a5053600','2025-12-03',{hg:0,ag:1}], // Anagennisi Deryneias v Kouris Erimis
  ['bdb6288c26b34bde97d6','42ba3b145247727bb37c','2025-12-03',{hg:2,ag:3}], // APONA Anayias v Akamas-Mandria FC 2025
  ['c612f7a27c4cb663f8ef','88c38a0370a26c51dd8f','2025-12-03',{hg:0,ag:2,regulation:[0,0]}], // Alki 1948 Larnakas v Ermis Aradippou FC
  ['83eecf5a60a766ab7a50','6f3e82d69e27f3944a4e','2025-12-10',{hg:1,ag:2}], // Ethnikos Assias v PO Ormideias
  ['5f5adcd77774e9b2caf1','0834eeb842b678fc8744','2025-12-03',{hg:1,ag:3}], // Geroskipou FC v Othellos Athienou
  ['17722d084b42d8384631','9b916c3f6efce86cb2b3','2025-12-03',{hg:3,ag:0}], // Kedros Ay. Marina Skyllouras v APOP Polis
  ['0e31f151fe8477545cee','5dfe65f02f0d64608dea','2025-12-03',{hg:4,ag:0}], // FC Leivadia 2022 v ASPIS Pylas
  ['3fc81e7c9a27c25e7b3e','e2985b7b0e7a5c9cf0d5','2025-12-10',{hg:2,ag:4}], // Thiella Agios Theodoros v Atlas Aglantzias
  ['0aa37d0d4e16c7c3fed0','dc1f8b29e399afdae8aa','2025-12-03',{hg:3,ag:1}], // AE Kouklion FC v Doxa Paloiometochou
]
const byes=[
  '61ca2da6d74829593ed7', // Omonia Pseuda
  'f5921072f2c79f8ac0cd', // Xylofagou FC
  '7897daa5daf3674f2e1f', // Anorthosi Mouttagiakas
  '6bce205810fe1ae16135', // E.N. TH.O.I. Lakatamias
  '1ef37136241cb449c8c6', // AEK Kellion
  '3373b014153d671f3167', // A.O. Avgorou
  '24db7af4eab97172e8cf', // AEP Pano Polemidion
]

export function cyprusLowerCup(cal:Calendar,e:Edition,year:number,current:Map<string,Edition>,packet?:RegistryField){
  const first=year===2025
  const allowed=new Set(['CYP.3','CYP.4'].flatMap(code=>Object.keys(current.get(code)?.clubs??{})))
  const field=first?[...openingTies.flatMap(([home,away])=>[home,away]),...byes]:packet?.groups.flat()??[]
  if((!first&&packet?.groups.length!==1)||field.length<16||field.length>32||new Set(field).size!==field.length||
    field.some(id=>!allowed.has(id)||cal.clubs[id]?.association!=='CYP'||cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options))){
    e.deferred=true
    warning(e,'Requires 16–32 dated acceptances from the current Third Division and STOK Select rosters.')
    return e
  }
  for(const id of field)cal.add(e,id)
  const draw=(ids:string[],stage:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+stage)
  const pairs=(ids:string[])=>Array.from({length:ids.length/2},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
  const next=year+1
  let last16:string[]
  if(first){
    warning(e,'CFA November draw through the quarterfinals and nine December results. Dates after the start, semifinal draw and final venue projected.')
    const w=openingTies.map(([home,away,date,score],i)=>cal.game(e,{
      home,away,date,stage:'R1',tie:'R1.'+(i+1),leg:1,deciding:true,score,winner:score.hg>score.ag?home:away,
      source:'historical',publishedDate:true,publishedPairing:true
    },undefined,true).winner!)
    last16=[w[3],w[8],byes[0],byes[1],byes[2],w[0],w[1],byes[3],
      w[7],w[2],w[5],w[4],byes[4],byes[5],w[6],byes[6]]
  }else{
    warning(e,'Provisional continuation with the declared admissions, simulated draws, byes, calendar and final venue.')
    const seeded=draw(field,'R1')
    const preliminary=2*(field.length-16)
    const winners=preliminary?cal.round(e,'R1',pairs(seeded.slice(0,preliminary)),year+'-12-02'):[]
    if(!winners)return e
    last16=draw([...winners,...seeded.slice(preliminary)],'R16')
  }
  const play=(stage:string,ids:string[],date:string)=>{
    const games=pairs(ids).map((pair,i)=>cal.game(e,{...pair,stage,date,tie:stage+'.'+(i+1),leg:1,deciding:true,
      ...(first?{publishedPairing:true as const}:{})}))
    if(games.every(g=>g.winner))return games.map(g=>g.winner!)
  }
  const eight=play('R16',last16,next+'-01-21')
  if(!eight)return e
  const quarterPairings=first?[eight[6],eight[5],eight[0],eight[2],eight[4],eight[1],eight[3],eight[7]]:draw(eight,'QF')
  const four=play('QF',quarterPairings,next+'-02-18')
  if(!four)return e
  const finalists=cal.round(e,'SF',pairs(draw(four,'SF')),next+'-03-11',2,false,false,next+'-03-25')
  if(!finalists)return e
  const result=cal.round(e,'final',pairs(finalists),next+'-04-29',1,true)
  if(result){e.champion=result[0];e.complete=true}
  return e
}
