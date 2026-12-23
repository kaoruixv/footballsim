import {useState} from 'react'
import {Trophy} from 'lucide-react'
import {MatchSheets} from '../components/TeamEditor'
import {Button,Choice} from './controls'
import type {Archive} from './library'

export function Results({record,next,replay,load}:{record:Archive;next:()=>void;replay:()=>void;load:()=>void}){
  const {template:t,initial,final,results,movements}=record.season
  const teams=final.teams
  const [id,select]=useState(results.at(-1)!.id)
  const [limit,show]=useState(50)
  const r=results.find(x=>x.id===id)!
  const names=Object.fromEntries(t.stages.map(s=>[s.id,s.name]))
  const games=results.flatMap(x=>x.games)
  const stats=Object.values(teams).sort((a,b)=>b.elo-a.elo).map(team=>{
    let wins=0,draws=0,losses=0,goals=0,against=0
    for(const g of games)if(g.home===team.id||g.away===team.id){
      const {ag,hg}=g.score!
      const [a,b]=g.home===team.id?[hg,ag]:[ag,hg]
      goals+=a
      against+=b
      if(a>b)wins++
      else if(a<b)losses++
      else draws++
    }
    return {...team,wins,draws,losses,goals,against}
  })
  return <>
    <section className="cw-section">
      <p>{record.source.label} · {record.start} · Seed {t.seed}</p>
      <h2>{record.name}</h2>
      {results.map(x=>x.champion&&<h3 key={x.id}><Trophy size={18}/>{names[x.id]} · {teams[x.champion].name}</h3>)}
      <p>{games.length} matches · {stats.reduce((a,b)=>a+b.goals,0)} goals · {games.filter(g=>g.score?.kicks).length} shootouts</p>
      {movements.map(m=><p key={m.id}>{m.up?'↑ Promoted':'↓ Relegated'} · {teams[m.id].name} → {names[m.to]}</p>)}
      <div className="cw-row">
        {!!t.frequency&&<Button primary onClick={next}>Simulate next edition</Button>}
        <Button onClick={replay}>Replay seed</Button>
        <Button onClick={load}>Copy to editor</Button>
      </div>
      <details><summary>Team statistics & Elo</summary>
        <p>Match scores before penalties. Elo is local to this series.</p>
        <div className="cw-scroll"><table><thead><tr>{['Team','W','D','L','GF','GA','Elo','±'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{stats.map(x=><tr key={x.id}><td>{x.name}</td><td>{x.wins}</td><td>{x.draws}</td><td>{x.losses}</td>
            <td>{x.goals}</td><td>{x.against}</td><td>{Math.round(x.elo)}</td><td>{Math.round(x.elo-initial.teams[x.id].elo)}</td></tr>)}</tbody></table></div>
      </details>
    </section>
    <section className="cw-section">
      <Choice label="Stage results" value={id} options={names} set={v=>{select(v);show(50)}}/>
      {r.qualifiers.map((q,i)=><p key={i}>From {names[q.from]} · {q.ids.map(id=>teams[id].name).join(', ')}</p>)}
      {r.tables.map((table,i)=><div key={i}>
        {r.tables.length>1&&<h3>Group {i+1}</h3>}
        <div className="cw-scroll"><table><thead><tr>{['Team','P','W','D','L','GF','GA','GD','Carry','Pts'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{table.map(x=><tr key={x.club}><td>{x.rank}. {teams[x.club].name}</td><td>{x.played}</td><td>{x.won}</td><td>{x.drawn}</td>
            <td>{x.lost}</td><td>{x.gf}</td><td>{x.ga}</td><td>{x.gd}</td><td>{x.adjustment}</td><td><strong>{x.points}</strong></td></tr>)}</tbody></table></div>
      </div>)}
      {r.tables.length!==1&&<details><summary>{r.tables.length?'Cross-group order':'Finishing order'}</summary>
        {r.places.map((ids,j)=><p key={j}>#{j+1} · {ids.map(id=>teams[id].name).join(' · ')}</p>)}</details>}
      <h3>Fixtures · {r.games.length}</h3>
      {r.games.slice(0,limit).map(g=>{
        const score=g.score!,first=g.firstLeg?r.games.find(x=>x.id===g.firstLeg)?.score:undefined
        return <div key={g.id} className="cw-game">
          <p>{g.date} · {g.label}{g.tie&&t.stages.find(s=>s.id===r.id)?.legs===2?' · Leg '+g.leg:''} · {g.ground}</p>
          <div><span>{teams[g.home].name}</span><strong>{score.hg} – {score.ag}</strong><span>{teams[g.away].name}</span></div>
          <p>{score.regulation&&'AET · '}{first&&'Aggregate '+(first.ag+score.hg)+'–'+(first.hg+score.ag)+' · '}
            {score.kicks&&'Pens '+score.kicks.join('–')+' · '}{g.decision&&g.decision+' · '}{g.winner&&teams[g.winner].name+' win'}</p>
          {g.players&&<MatchSheets report={g.players} names={teams}/>}
        </div>
      })}
      {r.games.length>limit&&<Button onClick={()=>show(limit+50)}>More fixtures</Button>}
    </section>
  </>
}
