import {createContext,useContext,useState} from 'react';
import {databaseVersion,previousDatabase,validClub} from './database';
import type {Club,ClubPreview} from './contract';

export const CrestVersion=createContext(databaseVersion);

export function Crest({club,size=24}:{club?:Club|ClubPreview;size?:number}) {
  const version=useContext(CrestVersion);
  const [failed,setFailed]=useState('');
  if(!club)return null;
  const ext='crest' in club?club.crest:('profile' in club?club.profile?.crest:undefined);
  const root=previousDatabase(version)?version:databaseVersion;
  const path=import.meta.env.BASE_URL+'clubs/'+root+'/crests/'+club.id+'.'+ext;
  const initials=club.name.slice(0,2).toUpperCase();
  return <span aria-hidden="true" title={club.name} className="club-crest" style={{width:size,height:size}}>
    {failed!==path && validClub(club.id) && (ext==='svg'||ext==='png')?
      <img alt="" loading="lazy" decoding="async" width={size} height={size} src={path} onError={()=>setFailed(path)}/>:
      <span>{initials}</span>}
  </span>;
}
