import {createContext,useContext,useState,type ReactNode} from 'react';
import {Crest,CrestVersion} from '../Crest';
import {databaseVersion} from '../database';
import {useProfileData} from './data';
import {Modal} from '../../components/Modal';
import {deferredView} from '../../components/deferredView';
import {X} from 'lucide-react';
import type {Command,Club,ClubPreview,Start,Catalogue} from '../contract';
import type {ClubDatabase} from '../database';
import type {ClubView} from '../calendarView';

export type ProfileClub=Club|ClubPreview;
export type ProfileScope={busy?:boolean;act?:(command:Command)=>void;db?:ClubDatabase;timeline?:ClubView;start?:Start;competition?:string;competitionTitle?:string;association?:string;catalogue?:Catalogue};
const Context=createContext<((club:ProfileClub)=>void)|undefined>(undefined);
const ProfileBody=deferredView(()=>import('./ClubProfile').then(m=>m.ClubProfile));
export function ClubProfileProvider({children,...scope}:ProfileScope&{children:ReactNode}){
  const [club,setClub]=useState<ProfileClub>();
  const data=useProfileData(club?.id);
  const close=()=>setClub(undefined);
  const identity=club&&((scope.timeline?.snapshot.packs??[]).map(p=>p.clubs[club.id]).find(c=>c?.profile?.crest)??club);
  const crestVersion=scope.timeline?.database??databaseVersion;
  const verifiedCrest=crestVersion===databaseVersion&&data?.data?.profile?.crest;
  return <Context.Provider value={setClub}>{children}{club&&<Modal title={'Club profile: '+club.name} onClose={close}>
    <div className="club-profile max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-lg border border-line bg-surface p-5">
      <header className="flex items-start justify-between gap-3 border-b border-line pb-3">
        <div className="flex min-w-0 items-center gap-3"><CrestVersion.Provider value={crestVersion}><Crest club={verifiedCrest&&club?{id:club.id,name:club.name,crest:verifiedCrest}:identity} size={48}/></CrestVersion.Provider><h2 className="min-w-0 break-words text-xl font-extrabold text-heading">{club.name}</h2></div>
        <button data-initial-focus aria-label="Close club profile" onClick={close}><X size={20}/></button>
      </header>
      {/* Keep a match opened from a profile from replacing its parent profile. */}
      <Context.Provider value={undefined}>
        <ProfileBody key={club.id} club={club} scope={scope} data={data}/>
      </Context.Provider>
    </div>
  </Modal>}</Context.Provider>;
}
export function ClubLink({club,name,size=24,className='',crest=true,iconOnly=false}:{club?:ProfileClub;name?:string;size?:number;className?:string;crest?:boolean;iconOnly?:boolean}){
  const open=useContext(Context);
  const label=club?.name??name??'Unknown';
  const body=<>{crest&&<Crest club={club} size={size}/>}<span className={iconOnly?"sr-only":"min-w-0 [overflow-wrap:anywhere]"}>{label}</span></>;
  return open&&club?<button type="button" className={'club-profile-link inline-flex min-w-0 max-w-full items-center gap-1.5 text-left hover:underline '+className}
    aria-label={'View profile for '+label} onClick={e=>{e.stopPropagation();open(club)}}>{body}</button>:
    <span className={'inline-flex min-w-0 max-w-full items-center gap-1.5 '+className}>{body}</span>;
}
