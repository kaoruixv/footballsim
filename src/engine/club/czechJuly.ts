// Only the new July Czech third tier uses this projected regional boundary.
// Original I1 memberships remain the evidence for the opening draw.
import type {Inputs,Edition} from './types'
import {warning,type Calendar} from './calendar'

export const czechGroups=['CZE.3.a','CZE.3.b','CZE.3.msfl'] as const
type Group=typeof czechGroups[number]
type Region='bohemia'|'moravia'
export function czechJulyPyramid(input:Pick<Inputs,'start'|'packs'|'settings'>){
  return input.start==='2026-07-01'&&czechGroups.every(code=>input.packs.some(p=>p.competition===code)&&input.settings[code]!=='database-only')
}
// The 32 I1 July professional clubs, grouped by federation area. Named
// cities/grounds and the I1 membership IDs were checked in the handoff.
// Future ČFL A/B assignments are not official draws.
const moravian=new Set([
  '1c1f1ffa3a95fe047fd5','f5235df5da3ce4f90d0a','2ef5ede7a6c31435f287','33dafd2c6fbd122ab901',
  '81b9ab3060e6e89a53bb','38c7b48d9f270e55972a','1088a18f9078537daed6','36633700a871ebf3377b',
  'a1f4158fcefdcef2380a','e2cd289aa27435a81eef','54b252529232c5a3e87e','a2697bb5e585a6753149',
  '17504fa1b983fc9705ed'
])
const bohemian=new Set([
  'b96420272ec47d8c9c05','b78b9102e1ee5ea104e9','c0133166a9243a591820','5df35e1ecd9ed25e3ffa',
  'a348ddef00292e36b811','38fee7824c38d1691f30','97a2ac44ea53617d972f','018fc0a2e472b5a65237',
  '282dc6ec81178d5207b6','4cc01f46cfabcc7aa53d','529aa0b58dbe27686ae0','98f96de1768dd796834f',
  'd0c0c45be2f4df871d50','f218b398f674b1436acf','24c6afcff9fba2d2ba61','75af8b8e84729cad6ccf',
  'bc66633b35bd072545f3','ae8c3044916454d70016','86de08a558b95d2bc4b1'
])
export function czechRegion(input:Pick<Inputs,'packs'>,id:string):Region|undefined{
  const origin=input.packs.find(p=>czechGroups.some(code=>p.competition===code)&&Object.hasOwn(p.clubs,id))?.competition
  if(origin)return origin==='CZE.3.msfl'?'moravia':'bohemia'
  if(moravian.has(id))return 'moravia'
  if(bohemian.has(id))return 'bohemia'
}
// Do not balance the third tier by assigning a Moravian club to ČFL or a
// Bohemian club to MSFL. Without verified Tier 4 replenishment a regional
// size can vary provisionally. Preserve the total field and sporting moves.
export function czechJulyRedraw(cal:Calendar,leagues:Map<string,Edition>,fields:Map<string,string[]>,sizes:Map<string,number>){
  if(!czechJulyPyramid(cal.input)||czechGroups.some(code=>!leagues.get(code)?.complete||!fields.get(code))||!leagues.get('CZE.2')?.complete)return
  const groups=new Map(czechGroups.map(code=>[code,fields.get(code)!]))
  for(const code of czechGroups){
    const ids=groups.get(code)!
    for(const id of ids.slice()){
      const region=czechRegion(cal.input,id)
      if(!region){warning(leagues.get(code)!,'Czech regional assignment not verified for an entrant.');continue}
      if((code==='CZE.3.msfl')===(region==='moravia'))continue
      const dest:Group=region==='moravia'?'CZE.3.msfl':
        groups.get('CZE.3.a')!.length<=groups.get('CZE.3.b')!.length?'CZE.3.a':'CZE.3.b'
      ids.splice(ids.indexOf(id),1);groups.get(dest)!.push(id)
      for(const e of leagues.values())for(const m of e.movements)
        if(m.club===id&&m.kind==='relegation'&&m.target===code)m.target=dest
    }
  }
  for(const [code,ids] of groups){
    fields.set(code,ids);sizes.set(code,ids.length)
    warning(leagues.get(code)!,'Future regional membership projected; group size may vary until Tier 4 feeder admissions are verified.')
  }
}
