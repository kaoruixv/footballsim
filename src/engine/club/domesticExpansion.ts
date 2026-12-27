import data from './domesticExpansion.json'
import type {LeagueRule,Start} from './types'
import type {Pack, Catalogue} from '../../club/contract'

type Field={code:string;title:string;associationName:string;season:string;tier:number;rule:LeagueRule;clubs:{id:string;name:string;association:string}[];sources:string[];note:string;results?:Pack['results']}
const fields=data as unknown as Record<Start,Record<string,Field>>
export function expansionRules(start:Start):Record<string,LeagueRule>{
  return Object.fromEntries(Object.entries(fields[start]).map(([code,f])=>[code,structuredClone(f.rule)]))
}
export function expansionEntries(start:Start):Catalogue['competitions']{
  return Object.values(fields[start]).map(f=>({competition:f.code,title:f.title,season:f.season,tier:f.tier,
    status:f.results?.length?'provisional_results':'retrospective_membership_only',teams:f.clubs.length,results:f.results?.length??0,elo:0,ties:0,members:f.clubs.map(({id,name})=>({id,name}))}))
}
export function expansionAssociations(start:Start){
  return Object.fromEntries(Object.values(fields[start]).map(f=>[f.code.split('.')[0],f.associationName]))
}
export function expansionPack(start:Start,code:string):Pack|undefined{
  const f=fields[start][code]
  if(!f)return
  return {competition:code,title:f.title,season:f.season,tier:f.tier,start,status:f.results?.length?'provisional_results':'retrospective_membership_only',
    releaseReady:false,source:'reviewed research membership',rules:{sources:f.sources,note:f.note},
    clubs:Object.fromEntries(f.clubs.map(c=>[c.id,{...c,elo:null}])),estimates:{},results:structuredClone(f.results??[]),details:[]}
}
export function isExpansionLeague(code:string,start:Start){return Object.hasOwn(fields[start],code)}
export function expansionNote(code:string,start:Start){return fields[start][code]?.note}

// Only stable non-legacy IDs actually present in reviewed fields are admitted.
const reviewedIds=new Set(Object.values(fields).flatMap(anchor=>Object.values(anchor).flatMap(f=>f.clubs.map(c=>c.id))))
export function isExpansionClubId(id:string){return reviewedIds.has(id)}
