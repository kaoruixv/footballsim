import {issuedFor,supportsFormation,shapes,hasStartingXI} from './management'
import type {ActivePlayer,Appearance,CardEvent,CompetitionType,MatchIncident} from '../types'
import {intensity,automaticFormation,roles,position,type Formation,type Selection} from './management'
import {fitsRole} from './roleAssignment'
type Random=()=>number

// Keep the active goalkeeper (including an emergency replacement) out of
// automatic scoring and regular penalty pools. Shootouts use their own rules.
export function outfieldPlayers<T extends Pick<ActivePlayer,'position'>>(players:readonly T[]):T[] {
  return players.filter(p=>p.position!=='GK')
}

export interface MatchLineup {
  starterFirst?:boolean;
  naturalOnly?:boolean;
  selection?:Selection;
  formation?:Formation;
  squad:ActivePlayer[];
  appearances:Appearance[];
  incidents:MatchIncident[];
  cards:CardEvent[];
}

export function onPitch(lineup:MatchLineup, minute:number) {
  const names=new Set<string>();
  for(const p of lineup.appearances){
    if(p.on<=minute&&(p.off===undefined||minute<p.off))names.add(p.name);
  }
  const keeper=lineup.appearances.find(a=>names.has(a.name)&&a.keeperFrom!==undefined&&a.keeperFrom<=minute);
  const players:ActivePlayer[]=[];
  for(const p of lineup.squad){
    if(names.has(p.name))players.push(p.name===keeper?.name&&p.position!=='GK'?{...p,position:'GK'}:p);
  }
  return players;
}

export function changeRules(year:number, competition?:CompetitionType) {
  const modern=year>=2020;
  const extra=modern || (competition==='WORLD_CUP' && year===2018);
  return {limit:year<1970?0:year<1995?2:modern?5:3, windows:modern?3:Infinity,extra,
    reserveKeeper:year===1994 && competition==='WORLD_CUP'};
}


function canReplace(plan:MatchLineup,out:ActivePlayer,incoming:ActivePlayer){
  if(plan.naturalOnly===false||!incoming.recordedRoles||out.position==='GK')return incoming.position===out.position
  const role=plan.appearances.find(a=>a.playerId===out.id)?.role
  return !!role&&fitsRole(incoming,role)
}

function substitute(plan:MatchLineup,teamId:string,minute:number,out:ActivePlayer,incoming:ActivePlayer,opportunity:MatchIncident['opportunity']){
  const previous=plan.appearances.find(a=>a.playerId===out.id)!
  previous.off=minute
  const role=incoming.position==='GK'?'GK':previous.role
  if(previous.role && incoming.position!=='GK')incoming.position=out.position
  plan.appearances.push({...(previous.role?{role,generated:!incoming.isReal}:{}),name:incoming.name,playerId:incoming.id,on:minute,keeperFrom:incoming.position==='GK'?minute:undefined});
  plan.incidents.push({minute,teamId,kind:'substitution',player:out.name,playerId:out.id,replacement:incoming.name,replacementId:incoming.id,opportunity});
}

// The change belongs to the interval after the ninetieth minute. Never schedule
// a late change before knowing whether a golden or silver goal ends play.
export function addExtra(plan:MatchLineup,teamId:string,year:number,type:CompetitionType|undefined,random:Random) {
  const pick=<T,>(list:T[])=>list[Math.floor(random()*list.length)]
  const rule=changeRules(year,type);
  const used=plan.incidents.filter(e=>e.kind==='substitution').length;
  if(used>=rule.limit+Number(rule.extra)||random()>.60)return;
  const bench=plan.squad.filter(p=>p.position!=='GK'&&!plan.appearances.some(a=>a.playerId===p.id));
  const outgoing=pick(onPitch(plan,91).filter(p=>p.position!=='GK'&&
    (!plan.starterFirst||plan.appearances.some(a=>a.playerId===p.id&&a.on===0)&&bench.some(q=>canReplace(plan,p,q)))));
  const incoming=bench.find(p=>outgoing&&canReplace(plan,outgoing,p))??(plan.naturalOnly?undefined:bench[0])
  if(outgoing && incoming)substitute(plan,teamId,91,outgoing,incoming,used===rule.limit?'extra':'interval');
}

export function buildLineup(teamId:string,year:number,competition:CompetitionType|undefined,red:number,
  roster:readonly ActivePlayer[],random:Random,selection?:Selection,naturalOnly=true,starterFirst=false):MatchLineup {
  if(selection&&selection.squad.some(p=>!issuedFor(p,teamId,year)))return {squad:[],appearances:[],cards:[],incidents:[]}
  const players=roster.filter(p=>issuedFor(p,teamId,year))
  if(!selection&&!hasStartingXI(players))return {squad:[],appearances:[],cards:[],incidents:[]}
  return buildPreparedLineup(teamId,year,competition,red,players,random,selection,naturalOnly,starterFirst)
}

export function buildPreparedLineup(teamId:string,year:number,competition:CompetitionType|undefined,red:number,
  roster:readonly ActivePlayer[],random:Random,selection?:Selection,naturalOnly=true,starterFirst=false):MatchLineup {
  const pick=<T,>(list:T[])=>list[Math.floor(random()*list.length)]
  const squad=selection?.squad.map(p=>({...p}))??roster.map(p=>({...p,natural:p.position})).sort((a,b)=>b.rating-a.rating);
  let formation=selection?.sheet.formation??automaticFormation(teamId,year,roster,undefined,naturalOnly);
  if(!selection&&!supportsFormation(roster,formation))
    formation=(Object.keys(shapes) as Formation[]).find(f=>supportsFormation(roster,f))??formation
  if(squad.length<11||!squad.some(p=>p.position==='GK')||squad.filter(p=>p.position!=='GK').length<10)return {squad:[],appearances:[],cards:[],incidents:[]}
  const shape=selection?.slots??roles(formation);
  const starters:ActivePlayer[]=selection?squad.slice(0,11):[];
  if(!selection){
    const used=new Set<string>();
    // Reserve natural fits across every unit before filling missing slots.
    shape.forEach((role,i)=>{
      const unit=position(role);
      const p=squad.find(p=>p.position===unit&&!used.has(p.id));
      if(p){starters[i]=p;used.add(p.id)}
    });
    shape.forEach((role,i)=>{
      if(starters[i])return;
      const p=squad.find(p=>!used.has(p.id)&&(p.position==='GK')===(role==='GK'));
      if(p){starters[i]=p;used.add(p.id)}
    });
    // Sparse historical squads may not fit any era template. Keep the
    // intended shape but report the actual unit instead of relabelling players.
    if(naturalOnly)starters.forEach((p,i)=>{if(p.position!==position(shape[i]))shape[i]=p.position});
    else starters.forEach((p,i)=>{p.position=position(shape[i])});
  }
  const bench=squad.filter(p=>!starters.includes(p));
  const plan:MatchLineup={starterFirst,naturalOnly,squad,formation,appearances:starters.flatMap((p,i)=>p?[{name:p.name,playerId:p.id,on:0,
    keeperFrom:p.position==='GK'?0:undefined,role:shape[i],generated:!p.isReal}]:[]),incidents:[],cards:[]};
  if(selection)plan.selection=selection;
  const booked=new Set<string>();
  const second=year>=1970 && red && random()<0.55;
  const dismissal=red?30+Math.floor(random()*59):0;
  const first=second?5+Math.floor(random()*(dismissal-5)):0;
  let protectedId:string|undefined;
  const rule=changeRules(year,competition);
  const count=Math.min(rule.limit,2+Math.floor(random()*4));
  const fatigue=selection?selection.starters.reduce((s,p)=>s+100-p.condition.fitness,0)/11:0
  const risk=selection?.sheet?.tactics ? intensity(selection.sheet,1):1
  const injury=random()<(.12+fatigue*.002)*risk?12+Math.floor(random()*78):0;
  const forced=!!injury&&random()<.55;
  const windows=new Set<number>();
  while(windows.size<Math.min(count,rule.windows)){
    const minute=50+Math.floor(random()*38);
    // Linear probing keeps deterministic test streams from stalling.
    let slot=minute;
    while(windows.has(slot))slot=50+(slot-49)%38;
    windows.add(slot);
  }
  const slots=[...windows];
  const subs=Array.from({length:count},(_,i)=>slots[i%slots.length]);
  if(count && random()<.12)subs[0]=46;
  const request=rule.limit?selection?.substitution:undefined
  if(request && subs.length){
    // Keep a window for the manual change, including when an automatic
    // double change would otherwise leave three earlier windows in use.
    const replace=subs[0]
    for(let i=0;i<subs.length;i++)if(subs[i]===replace)subs[i]=request.minute
    if(starterFirst&&new Set(subs.filter(m=>m!==46)).size>rule.windows){
      const move=Math.max(...subs.filter(m=>m!==46&&m!==request.minute))
      for(let i=0;i<subs.length;i++)if(subs[i]===move)subs[i]=request.minute
    }
  }
  const used=new Set<number>();
  let changes=0,keeperException=false;
  const bookings=year<1970?[]:Array.from({length:Math.floor(random()*4)},()=>8+Math.floor(random()*80));
  for(const minute of [...new Set([first,dismissal,injury,...subs,...bookings])].filter(Boolean).sort((a,b)=>a-b)){
    const available=()=>onPitch(plan,minute).filter(p=>plan.appearances.some(a=>a.playerId===p.id && a.on<minute));
    const change=(out:ActivePlayer,keeper=false,requested?:string)=>{
      if(!out)return false
      const reserve=keeper&&rule.reserveKeeper&&!keeperException;
      if((changes>=rule.limit&&!reserve)||(minute!==46&&!used.has(minute)&&used.size>=rule.windows))return false;
      const incoming=requested?bench.find(p=>p.id===requested && (naturalOnly?canReplace(plan,out,p):(p.position==='GK')===keeper)):
        bench.find(p=>(keeper?p.position==='GK':canReplace(plan,out,p))&&(!request||minute>=request.minute||p.id!==request.in))??(!naturalOnly&&!keeper?bench.find(p=>p.position!=='GK'):undefined);
      if(!incoming)return false;
      bench.splice(bench.indexOf(incoming),1);
      substitute(plan,teamId,minute,out,incoming,minute===46?'interval':'window');
      if(minute!==46)used.add(minute);
      if(reserve)keeperException=true;else changes++;
      return true;
    };
    const ensureKeeper=(incident:MatchIncident|CardEvent)=>{
      const field=onPitch(plan,minute);
      if(field.some(p=>p.position==='GK'))return;
      const replacement=field.find(p=>p.id!==protectedId)!;
      plan.appearances.find(a=>a.playerId===replacement.id)!.keeperFrom=minute;
      incident.emergencyKeeper=replacement.name;
    };
    const caution=()=>{
      const p=pick(available().filter(p=>!booked.has(p.id)));
      if(p){booked.add(p.id);plan.cards.push({minute,teamId,playerName:p.name,playerId:p.id,type:'YELLOW'});}
      return p?.id;
    };
    if(first===minute)protectedId=caution();
    if(dismissal===minute){
      const p=available().find(p=>p.id===protectedId)??pick(available());
      const card:CardEvent={minute,teamId,playerName:p.name,playerId:p.id,type:'RED',secondYellow:!!protectedId};
      plan.cards.push(card);
      plan.appearances.find(a=>a.playerId===p.id)!.off=minute;
      if(p.position==='GK'){
        change(pick(available()),true);
        ensureKeeper(card);
      }
    }
    if(!selection)for(const _ of bookings.filter(m=>m===minute))caution();
    const injured=minute===injury?pick(available().filter(p=>p.id!==protectedId)):undefined;
    if(injured){
      const event:MatchIncident={minute,teamId,kind:'injury',player:injured.name,playerId:injured.id,forcedExit:forced};
      plan.incidents.push(event);
      if(forced&&!change(injured,injured.position==='GK')){
        plan.appearances.find(a=>a.playerId===injured.id)!.off=minute;
        ensureKeeper(event);
      }
    }
    if(request?.minute===minute){
      const out=available().find(p=>p.id===request.out&&p.id!==protectedId)
      if(out)change(out,out.position==='GK',request.in)
    }
    for(const _ of subs.filter(m=>m===minute).slice(request?.minute===minute?1:0)){
      const options=available().filter(p=>p.position!=='GK'&&p.id!==protectedId&&
        (!naturalOnly||bench.some(b=>canReplace(plan,p,b)&&(!request||minute>=request.minute||b.id!==request.in)))&&
        (!request||minute>=request.minute||p.id!==request.out))
      // Routine changes prefer original starters and reserve the pending
      // manual player. Alpha.7's recorded-role eligibility still applies.
      if(starterFirst){
        const reserves=bench.filter(p=>p.position!=='GK'&&(!request||minute>=request.minute||p.id!==request.in))
        const original=options.filter(p=>starters.includes(p)).sort((a,b)=>a.rating-b.rating)
        const outgoing=original.find(p=>reserves.some(q=>canReplace(plan,p,q)))
        const incoming=outgoing&&reserves.find(q=>canReplace(plan,outgoing,q))
        if(outgoing&&incoming)change(outgoing,false,incoming.id)
      }else{
        const outgoing=selection?options.sort((a,b)=>a.rating-b.rating)[0]:pick(options);
        if(outgoing)change(outgoing);
      }
    }
    if(selection)for(const _ of bookings.filter(m=>m===minute))caution();
  }
  return plan;
}
