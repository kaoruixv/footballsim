import {createContext,useContext,type Dispatch,type SetStateAction} from 'react';
import App,{type NationalSession} from '../App';
import type {TimelineState} from '../types';
import type {Timeline} from './saves';

const Session=createContext<NationalSession|null>(null);
function useSharedSession(){
  const session=useContext(Session);
  if(!session)throw new Error('Shared national session missing');
  return session;
}
type Props={source:Timeline;busy:boolean;error:string;back:()=>void;advance:(year:number)=>void;
  update:(world:TimelineState)=>void};
export function FullNationalMode({source,busy,error,back,advance,update}:Props){
  const state=source.national!.world;
  const setState:Dispatch<SetStateAction<TimelineState>>=action=>{
    if(busy)return;
    const next=typeof action==='function'?action(state):action;
    if(next!==state)update(next);
  };
  const session:NationalSession={state,setState,summary:{name:source.name},ready:true,hasSession:true,
    saving:busy,error,launch:async()=>false,restore:async()=>{},checkpoint:async()=>false,
    trigger:<></>,
    controls:<span className="block text-xs text-muted">Shared save · {source.date} · Revision {source.revision}</span>};
  return <Session.Provider value={session}><div className="club-embedded-national min-w-0" inert={busy||undefined}>
    <App useSession={useSharedSession} shared={{back,advance,club:source}}/>
  </div></Session.Provider>;
}
