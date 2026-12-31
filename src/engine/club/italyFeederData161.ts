import type {Club,Start} from './types'
import active from './depthWestItalyFeeders.json'
import directory from './italyFeederDirectory161.json'
import groups from './italyFeederGroups161.json'
import location from './italyEccellenzaRegions161.json'
import areaByClub from './areaByClub.json'
export const italianFeederCodes=Object.keys(active['2026-07-01']).sort()
export const italianCommittee=(code:string)=>code.replace(/^ITA\.5\./,'').replace(/-[abc]$/,'')
export const italianDirectory=directory as Record<Start,Record<string,Omit<Club,'elo'>[]>>
const opening=active as Record<Start,Record<string,{clubs:{id:string}[]}>> 
const history=groups as Record<Start,Record<string,string>>
const terr=location.regions as Record<string,string>
const preferred=location.preferred as Record<Start,Record<string,string>>
const byArea:Record<string,string>={ab:'abruzzo',ba:'basilicata',cl:'calabria',ca:'campania',er:'emilia-romagna',fr:'friuli-venezia-giulia',la:'lazio',li:'liguria',lo:'lombardia',ma:'marche',mo:'molise',pi:'piemonte-valle-d-aosta',pu:'puglia',sa:'sardegna',si:'sicilia',to:'toscana',tr:'trentino-alto-adige',um:'umbria',ve:'veneto',sm:'emilia-romagna'}
const areas=areaByClub as Record<string,string>
const region=new Map(Object.entries(terr))
for(const start of Object.keys(opening) as Start[])for(const code of italianFeederCodes){
  for(const c of [...opening[start][code].clubs,...italianDirectory[start][code]]){
    const committee=italianCommittee(code),existing=region.get(c.id)
    if(existing&&existing!==committee)throw new Error('Conflicting Italian territory '+c.id)
    region.set(c.id,committee)
  }
}
export function italianFeederRegion(id:string){return region.get(id)??byArea[areas[id]]}
export function italianPreferredGroup(start:Start,id:string){
  const committee=italianFeederRegion(id)
  return [history[start][id],preferred[start][id],(start==='2026-07-01'?history['2026-01-01'][id]:undefined)].find(code=>!!code&&italianFeederCodes.includes(code)&&italianCommittee(code)===committee)
}
export const italianArea=(id:string)=>Object.entries(byArea).find(([k,v])=>k!=='sm'&&v===italianFeederRegion(id))?.[0]
const hiddenIds=new Set(Object.values(italianDirectory).flatMap(v=>Object.values(v).flat().map(c=>c.id)))
export const isItalianFeederDirectoryId=(id:string)=>hiddenIds.has(id)
export const italianFeederDirectory=(start:Start):Club[]=>Object.values(italianDirectory[start]).flat().map(c=>({...c,elo:null}))
