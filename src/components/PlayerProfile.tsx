import type {ReactNode} from 'react';

const searchable=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export const matchesPlayer=(name:string,query:string)=>searchable(name).includes(searchable(query.trim()));

export function PlayerSearch({value,onChange}:{value:string;onChange:(value:string)=>void}){
  return <input className="fm-control min-w-0 grow" type="search" placeholder="Find a player"
    aria-label="Find a player" value={value} onChange={e=>onChange(e.target.value)}/>;
}

// Each entry represents one source snapshot. Names alone cannot join careers.
export function PlayerProfile({name,position,birthDate,origin,children}:{
  name:string;position?:string|null;birthDate?:string;origin?:ReactNode;children:ReactNode
}){
  return <details className="min-w-0 grow [overflow-wrap:anywhere]">
    <summary className="cursor-pointer font-semibold text-heading">
      {name} {origin} <span className="font-normal text-muted">· {position||'Position unknown'}</span>
    </summary>
    <div className="mt-2 space-y-1 border-t border-line pt-2 text-muted">
      {birthDate&&<p>Born {birthDate}</p>}
      {children}
    </div>
  </details>;
}
