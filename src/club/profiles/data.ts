import type {Fixture} from '../contract';
import {useEffect,useState} from 'react';
import {validClub} from '../database';
export type GroundLink={venue:string;from?:string;until?:string;kind:'home'|'shared'|'temporary'|'former'};
type ReferenceEvidence={source:string;referenceLocator?:string;referenceEdition?:string;referenceDate?:string;referenceScope?:string};
export type Ground=ReferenceEvidence&{name:string;listedLocation?:string;city?:string;country?:string;capacity?:number;capacitySource?:string;coordinates?:[number,number];coordinateSource?:string};
export type Profile={id:string;name:string;association:string;crest?:'png'|'svg';founded?:number;city?:string;groundObservation?:string;
  matchVenues?:{competition:string;source:string;matches:{away:string;date:string;name:string}[]};
  history?:{source:string;seasons:{season:string;league:string;place:number}[]};
  honours?:{source:string;titles:string[]};
  referenceSquad?:{source:string;date:string;players:{player:string;position:string}[]};
  identitySource?:{url:string;path:string;kind:string};identityEvidence?:{field:'founded'|'city';url:string;path:string}[];providerGrounds?:Ground[];regionalGrounds?:Ground[];reportedGrounds?:Ground[];locationObservations?:({location:string}&ReferenceEvidence)[];grounds?:GroundLink[];squads?:Record<string,{list?:'senior'|'reference';observations?:boolean}>};
export type ProfileData={profile?:Profile;venues:Record<string,Ground>};
async function read<T>(path:string,signal:AbortSignal):Promise<T>{
  const res=await fetch(import.meta.env.BASE_URL+'club-profiles/'+path,{signal});
  if(!res.ok||!res.headers.get('content-type')?.includes('json'))throw new Error('Profile data unavailable');
  return res.json();
}
export async function loadProfile(id:string,signal:AbortSignal):Promise<ProfileData>{
  if(!validClub(id))return {venues:{}};
  const prefix=/^[a-f0-9]{20}$/.test(id)?id.slice(0,2):'other';
  const records=await read<Record<string,Profile>>('records/'+prefix+'.json',signal);
  const profile=records[id];
  if(profile?.id!==id)return {venues:{}};
  const venues=profile.grounds?.length?(await read<{venues:Record<string,Ground>}>('verified-grounds.json',signal)).venues:{};
  return {profile,venues};
}
export function useProfileData(id?:string){
  const [result,set]=useState<{id:string;data?:ProfileData;error?:boolean}>();
  useEffect(()=>{
    if(!id)return;
    const controller=new AbortController();
    loadProfile(id,controller.signal).then(data=>{if(!controller.signal.aborted)set({id,data})},
      ()=>{if(!controller.signal.aborted)set({id,error:true})});
    return ()=>controller.abort();
  },[id]);
  return result?.id===id?result:undefined;
}
// The club affiliation is not a match-specific venue assignment. Undated
// observations, uncertain intervals and historical matches must not be guessed.
export function referenceGround(data:ProfileData|undefined,date?:string){
  if(!date)return;
  const active=data?.profile?.grounds?.filter(g=>(g.kind==='home'||g.kind==='shared'||g.kind==='temporary')&&
    (!g.from||(/^\d{4}(-\d\d(-\d\d)?)?$/.test(g.from)&&date>=g.from))&&
    (!g.until||(/^\d{4}(-\d\d(-\d\d)?)?$/.test(g.until)&&date.slice(0,g.until.length)<=g.until)));
  return active?.length===1?data?.venues[active[0].venue]:undefined;
}

export function squadAtStart(profile?:Profile,start?:string){
  const squad=profile?.referenceSquad;
  return start&&squad&&squad.date<=start?squad:undefined;
}

export function recordedVenue(profile:Profile|undefined,competition:string,f:Fixture){
  const records=profile?.matchVenues;
  if(!records||profile.id!==f.home||records.competition!==competition||
    f.source!=='historical'||f.neutral||f.historicalUnknown)return;
  const match=records.matches.find(m=>m.date===f.date&&m.away===f.away);
  return match&&{name:match.name,source:records.source};
}
