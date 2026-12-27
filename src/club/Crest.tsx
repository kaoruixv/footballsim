import {createContext,useContext,useState} from 'react';
import {databaseVersion,previousDatabase,validClub} from './database';
import {reserveIdentity} from '../engine/club/reserveIdentity';
import type {Club,ClubPreview} from './contract';

export const CrestVersion=createContext(databaseVersion);

export function Crest({club,size=24}:{club?:Club|ClubPreview;size?:number}) {
  const version=useContext(CrestVersion);
  const [failed,setFailed]=useState<string[]>([]);
  if(!club)return null;
  const ext='crest' in club?club.crest:('profile' in club?club.profile?.crest:undefined);
  const root=previousDatabase(version)?version:databaseVersion;
  const record=version===databaseVersion&& !('profile' in club&&club.profile?.identityReview)
    ?reserveIdentity(club.id):undefined;
  const candidates=[[club.id,ext],[record?.parent,record?.crest]] as const;
  const path=candidates.map(([id,type])=>id&&validClub(id)&&(type==='svg'||type==='png')
    ?import.meta.env.BASE_URL+'clubs/'+root+'/crests/'+id+'.'+type:undefined)
    .find(url=>url&&!failed.includes(url));
  const initials=club.name.slice(0,2).toUpperCase();
  return <span aria-hidden="true" title={club.name} className="club-crest" style={{width:size,height:size}}>
    {path?
      <img alt="" loading="lazy" decoding="async" width={size} height={size} src={path} onError={()=>setFailed(previous=>[...previous,path])}/>:
      <span>{initials}</span>}
  </span>;
}
