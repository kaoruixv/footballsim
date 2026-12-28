import {createContext,useContext,useState} from 'react';
import {databaseVersion,previousDatabase,validClub} from './database';
import {reserveIdentity} from '../engine/club/reserveIdentity';
import type {Club,ClubPreview} from './contract';
import verified from '../data/clubCrestAliases.json';
const aliases:Readonly<Record<string,string>>=verified;
export function crestIdentityReview(club:Club|ClubPreview):boolean {
  return !!(('identityReview' in club&&club.identityReview)||('profile' in club&&club.profile?.identityReview));
}
export function bundledCrest(club:Club|ClubPreview){
  if(crestIdentityReview(club))return undefined;
  return Object.hasOwn(aliases,club.id)?aliases[club.id]:undefined;
}

export const CrestVersion=createContext(databaseVersion);

// Dated direct artwork takes precedence. A previous-version save may use a
// current verified exact-ID crest, but never inherit a newer parent identity.
export function crestCandidates(club:Club|ClubPreview,version=databaseVersion):string[]{
  if(crestIdentityReview(club))return [];
  const ext=('crest' in club?club.crest:undefined)??('profile' in club?club.profile?.crest:undefined);
  const root=previousDatabase(version)?version:databaseVersion;
  const record=version===databaseVersion?reserveIdentity(club.id):undefined;
  const [aliasId,aliasExt]=bundledCrest(club)?.split('.')??[];
  const useAlias=version===databaseVersion||(previousDatabase(version)&&aliasId===club.id);
  const candidates=[[root,club.id,ext],[databaseVersion,useAlias?aliasId:undefined,aliasExt],[databaseVersion,record?.parent,record?.crest]] as const;
  return [...new Set(candidates.flatMap(([assetVersion,id,type])=>id&&validClub(id)&&(type==='svg'||type==='png')
    ?[import.meta.env.BASE_URL+'clubs/'+assetVersion+'/crests/'+id+'.'+type]:[]))];
}

export function Crest({club,size=24}:{club?:Club|ClubPreview;size?:number}) {
  const version=useContext(CrestVersion);
  const [failed,setFailed]=useState<string[]>([]);
  if(!club)return null;
  const path=crestCandidates(club,version).find(url=>!failed.includes(url));
  const initials=club.name.slice(0,2).toUpperCase();
  return <span aria-hidden="true" title={path?club.name:club.name+' · Club crest unavailable'} data-crest-status={path?'artwork':'unavailable'} className="club-crest" style={{width:size,height:size}}>
    {path?
      <img alt="" loading="lazy" decoding="async" width={size} height={size} src={path} onError={()=>setFailed(previous=>[...previous,path])}/>:
      <span>{initials}</span>}
  </span>;
}
