import {useState} from 'react';

export type EditionRecord = {key:string;name:string;played:number;won:number;drawn:number;lost:number;gf:number;ga:number};

export function EditionRecords({rows}:{rows:EditionRecord[]}) {
  const [limit,setLimit]=useState(10);
  const played=rows.filter(row=>row.played);
  if(!played.length)return <p className="py-3 text-xs text-muted">No recorded matches yet.</p>;
  return <div className="mt-2">
    <div className="overflow-auto" role="region" aria-label="Results by competition" tabIndex={0}>
      <table className="fm-data w-full text-right text-xs">
        <thead><tr><th className="text-left">Competition</th><th>Played</th><th>W–D–L</th><th>Goals</th></tr></thead>
        <tbody>{played.slice(0,limit).map(r=><tr key={r.key}>
          <th scope="row" className="text-left"><span className="text-xs normal-case text-heading">{r.name}</span></th>
          <td>{r.played}</td><td className="whitespace-nowrap">{r.won}–{r.drawn}–{r.lost}</td>
          <td className="whitespace-nowrap">{r.gf}–{r.ga}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {played.length>limit&&<button className="fm-btn mt-2" onClick={()=>setLimit(limit+20)}>More records</button>}
  </div>;
}
