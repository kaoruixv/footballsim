import {useState} from 'react';
import {PlayerProfile,PlayerSearch,matchesPlayer} from '../../components/PlayerProfile';
import type {Profile} from './data';
import type {ActivePlayer} from '../../types';
import type {Evidence,Squad} from '../contract';

export function ClubSquad({roster,squad,start,published}:{published?:Profile["referenceSquad"];roster?:ActivePlayer[];squad?:Squad|Evidence;start?:string}){
  const [query,setQuery]=useState('');
  const matches=(name:string)=>matchesPlayer(name,query);
  const lists:{source:string;date:string;players:{player:string;positions?:string;position?:string;birthDate?:string;nationality?:string}[]}[]=
    published?[{...published,source:'Published list'}]:squad&&'evidence' in squad?[]:squad?[squad.seniorRegistrations,squad.gameDatabase].flatMap(list=>list?[list]:[]):[];
  const groups=roster?.length?[{
    label:'Opening snapshot · '+start+' · Current registration unverified',
    rows:roster.filter(p=>matches(p.name)).map(p=>
      <PlayerProfile key={p.id} name={p.name} position={p.position} birthDate={p.birthDate}>
        <p>Opening squad · {start}</p>
        {p.recordedRoles?.length&&<p>Recorded roles · {p.recordedRoles.join(', ')}</p>}
      </PlayerProfile>)
  }]:squad&&'evidence' in squad?[{
    label:'Dated observations · Registration unverified',
    rows:squad.evidence.filter(p=>matches(p.player)).map((p,i)=>
      <PlayerProfile key={p.player+i} name={p.player} position={p.position} birthDate={p.birthDate}>
        <p>Last seen {p.lastSeen} · {p.source}</p>
        {p.c18Sample&&<p>Sample of {p.c18Sample.listings} match sheets · {p.c18Sample.appearances} appearances
          {' '}({p.c18Sample.starts} starts, {p.c18Sample.sub_ins} as substitute)</p>}
        {p.sourceReference?.startsWith('https://')&&<a className="text-accent-ink underline"
          href={p.sourceReference} target="_blank" rel="noreferrer">Player evidence ↗</a>}
        {p.laterMove&&<p>Later move reported</p>}
      </PlayerProfile>)
  }]:lists.map(list=>({
    label:list.source+' · '+list.date+' · Registration unverified',
    rows:list.players.filter(p=>matches(p.player)).map((p,i)=>
      <PlayerProfile key={p.player+i} name={p.player} position={p.positions??p.position}
        birthDate={p.birthDate}>
        {p.nationality&&<p>Nationality · {p.nationality}</p>}
        <p>{list.source} · {list.date}</p>
      </PlayerProfile>)
  }));
  return <>
    <PlayerSearch value={query} onChange={setQuery}/>
    {!groups.some(g=>g.rows.length)&&<p role="status">No matching players</p>}
    {groups.map(({label,rows},i)=><div key={i}>
      <p className="mb-2 text-xs text-muted">{label} · {rows.length} players</p>
      <ul className="grid items-start gap-1.5 sm:grid-cols-2">{rows.map(row=>
        <li key={row.key} className="min-w-0 rounded-md border border-line bg-inset px-2.5 py-2 text-xs">{row}</li>)}</ul>
    </div>)}
  </>;
}
