import {useColumnSort} from './ColumnSort'
import {useState,type ReactNode} from 'react';

export type EditionRecord = {key:string;name:string;played:number;won:number;drawn:number;lost:number;gf:number;ga:number};

export function EditionRecords({rows,renderName}:{rows:EditionRecord[];renderName?:(row:EditionRecord)=>ReactNode}) {
  const [limit,setLimit]=useState(10);
  const played=rows.filter(row=>row.played);
  const sort=useColumnSort(played,[r=>r.name,r=>r.played,r=>r.won,r=>r.gf])
  if(!played.length)return <p className="py-3 text-xs text-muted">No recorded matches yet.</p>;
  return <div className="mt-2">
    <div className="overflow-auto" role="region" aria-label="Results by competition" tabIndex={0}>
      <table className="fm-data w-full text-right text-xs">
        <thead><tr>{sort.header('Competition',0,'text-left')}{sort.header('Played',1)}{sort.header('W–D–L',2)}{sort.header('Goals',3)}</tr></thead>
        <tbody>{sort.ordered.slice(0,limit).map(({row:r})=><tr key={r.key}>
          <th scope="row" className="text-left"><span className="text-xs normal-case text-heading">{renderName?renderName(r):r.name}</span></th>
          <td>{r.played}</td><td className="whitespace-nowrap">{r.won}–{r.drawn}–{r.lost}</td>
          <td className="whitespace-nowrap">{r.gf}–{r.ga}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {played.length>limit&&<button className="fm-btn mt-2" onClick={()=>setLimit(limit+20)}>More records</button>}
  </div>;
}
