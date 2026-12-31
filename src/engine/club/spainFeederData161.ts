import type {Club,Start} from './types'
import active from './depthWestSpainFeeders.json'
import directory from './spainFeederDirectory161.json'
import territory from './spainRegions161.json'

export const spanishFeederCodes=Array.from({length:18},(_,i)=>'ESP.5.'+(i+1))
export const spanishDirectory=directory as Record<Start,Record<string,Omit<Club,'elo'>[]>>
const opening=active as Record<Start,Record<string,{clubs:{id:string}[]}>>
export const spanishOpeningRegions=territory.opening as Record<Start,number[][]>
const regions=new Map<string,number>(Object.entries(territory.regions))
for(const anchor of Object.keys(active) as Start[])for(const [i,code] of spanishFeederCodes.entries()){
  for(const c of [...opening[anchor][code].clubs,...spanishDirectory[anchor][code]]){
    const existing=regions.get(c.id)
    if(existing!==undefined&&existing!==i+1)throw new Error('Conflicting Spanish territory '+c.id)
    regions.set(c.id,i+1)
  }
}
export const spanishFeederRegion=(id:string)=>regions.get(id)
export const isSpanishFeederDirectoryId=(id:string)=>Object.values(spanishDirectory).some(anchor=>Object.values(anchor).some(clubs=>clubs.some(c=>c.id===id)))
// Hidden candidates are registered with the same calibrated opening values as
// ordinary packs. They do not join an edition until their own pool needs them.
export const spanishFeederDirectory=(start:Start):Club[]=>Object.values(spanishDirectory[start]).flat().map(c=>({...c,elo:null}))

