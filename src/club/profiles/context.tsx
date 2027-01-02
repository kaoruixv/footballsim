import {createContext,useCallback,useContext,useState,type ReactNode} from 'react';
import {Crest,CrestVersion} from '../Crest';
import {databaseVersion} from '../database';
import {modernAssociationLabel} from '../../data/nations';
import {useProfileData} from './data';
import {Modal} from '../../components/Modal';
import {deferredView} from '../../components/deferredView';
import {ArrowLeft,X} from 'lucide-react';
import type {Ground} from './data';
import type {Club,ClubPreview,Start,Catalogue} from '../contract';
import type {ClubDatabase} from '../database';
import type {ClubView} from '../calendarView';

export type ProfileClub=Club|ClubPreview;
export type ProfileScope={busy?:boolean;act?:(command:Parameters<typeof import('../saves').change>[1])=>void;db?:ClubDatabase;timeline?:ClubView;start?:Start;openingDate?:string;competition?:string;competitionTitle?:string;association?:string;catalogue?:Catalogue};
export type EntityTarget=
  | {kind:'club';club:ProfileClub}
  | {kind:'competition';code:string;season?:string;label:string}
  | {kind:'association';code:string;label:string}
  | {kind:'ground';ground:Ground}
  | {kind:'player';id:string;label:string;club:ProfileClub;competition:string;season:string;stats:{apps:number;minutes:number;goals:number;assists:number;yellow:number;red:number}};
const Context=createContext<((target:EntityTarget)=>void)|undefined>(undefined);
const ProfileBody=deferredView(()=>import('./ClubProfile').then(m=>m.ClubProfile));
const EntityBody=deferredView(()=>import('./EntityDetails').then(m=>m.EntityDetails));
export function ClubProfileProvider({children,...scope}:ProfileScope&{children:ReactNode}){
  const [stack,setStack]=useState<EntityTarget[]>([]);
  const open=useCallback((target:EntityTarget)=>setStack(previous=>[...previous,target]),[]);
  return <Context.Provider value={open}>{children}{stack.map((target,index)=>
    <EntityDialog key={index} target={target} scope={scope} nested={index>0}
      close={()=>setStack(previous=>previous.slice(0,index))}/>)}</Context.Provider>;
}
function EntityDialog({target,scope,nested,close}:{target:EntityTarget;scope:ProfileScope;nested:boolean;close:()=>void}){
  const club=target.kind==='club'?target.club:undefined;
  const data=useProfileData(club?.id);
  const identity=club&&((scope.timeline?.snapshot.packs??[]).map(p=>p.clubs[club.id]).find(c=>c?.profile?.crest)??club);
  const crestVersion=scope.timeline?.database??databaseVersion;
  const verifiedCrest=crestVersion===databaseVersion&&data?.data?.profile?.crest;
  const label=target.kind==='club'?target.club.name:target.kind==='ground'?target.ground.name:target.label;
  const title=target.kind==='club'?'Club profile: '+label:target.kind==='competition'?'Competition: '+label:target.kind==='association'?'Association: '+label:target.kind==='player'?'Player: '+label:'Stadium: '+label;
  return <Modal title={title} onClose={close}>
    <div data-entity-panel={target.kind} className="club-profile min-w-0 max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-lg border border-line bg-surface p-5">
      <header className="flex items-start justify-between gap-3 border-b border-line pb-3">
        <div className="flex min-w-0 items-center gap-3">{club&&<CrestVersion.Provider value={crestVersion}><Crest club={verifiedCrest?{id:club.id,name:club.name,crest:verifiedCrest}:identity} size={48}/></CrestVersion.Provider>}<h2 className="min-w-0 break-words text-xl font-extrabold text-heading">{label}</h2></div>
        <div className="flex shrink-0 items-center gap-2">{nested&&<button type="button" aria-label="Back to previous profile" onClick={close}><ArrowLeft size={20}/></button>}<button data-initial-focus type="button" aria-label={club?'Close club profile':'Close '+target.kind+' details'} onClick={close}><X size={20}/></button></div>
      </header>
      {club?<ProfileBody club={club} scope={scope} data={data}/>:target.kind!=='club'&&<EntityBody target={target} scope={scope}/>}
    </div>
  </Modal>;
}
export function EntityLink({target,children,className='',title}:{target?:EntityTarget;children:ReactNode;className?:string;title?:string}){
  const open=useContext(Context);
  return open&&target?<button type="button" className={'club-profile-link text-left text-accent-ink hover:underline [overflow-wrap:anywhere] '+className}
    title={title} data-entity-kind={target.kind} data-entity-id={target.kind==='club'?target.club.id:target.kind==='ground'?undefined:target.kind==='player'?target.id:target.code} data-entity-season={target.kind==='competition'?target.season:undefined} onClick={e=>{e.stopPropagation();open(target)}}>{children}</button>:<span className={className}>{children}</span>;
}
export function CompetitionLink({code,season,label,children}:{code?:string;season?:string;label:string;children?:ReactNode}){
  return <EntityLink target={code?{kind:'competition',code,season,label}:undefined}>{children??label}</EntityLink>;
}
export function AssociationLink({code,label,children}:{code?:string;label:string;children?:ReactNode}){
  const display=modernAssociationLabel(code,label);
  return <EntityLink target={code?{kind:'association',code,label:display}:undefined}>{children??display}</EntityLink>;
}
export function GroundLink({ground,children}:{ground:Ground;children?:ReactNode}){
  return <EntityLink target={{kind:'ground',ground}}>{children??ground.name}</EntityLink>;
}
export function ClubLink({club,name,size=24,className='',crest=true,iconOnly=false}:{club?:ProfileClub;name?:string;size?:number;className?:string;crest?:boolean;iconOnly?:boolean}){
  const open=useContext(Context);
  const label=club?.name??name??'Unknown';
  const body=<>{crest&&<Crest club={club} size={size}/>}<span className={iconOnly?"sr-only":"min-w-0 [overflow-wrap:anywhere]"}>{label}</span></>;
  return open&&club?<button type="button" className={'club-profile-link inline-flex min-w-0 max-w-full items-center gap-1.5 text-left hover:underline '+className}
    data-entity-kind="club" data-entity-id={club.id} aria-label={'View profile for '+label} onClick={e=>{e.stopPropagation();open({kind:'club',club})}}>{body}</button>:
    <span className={'inline-flex min-w-0 max-w-full items-center gap-1.5 '+className}>{body}</span>;
}
