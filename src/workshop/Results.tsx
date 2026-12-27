import {ColumnSorting} from '../components/ColumnSort'
import {ClubLink} from '../club/profiles/context'
import {useMemo,useState} from 'react'
import {playerTotals} from '../engine/management'
import {Trophy} from 'lucide-react'
import {MatchSheets} from '../components/TeamEditor'
import {Button,Choice} from './controls'
import type {Archive} from './library'
import {copyDetails,copyVersions,type Template} from './schema'

export function CopyNotice({template,selected}:{template?:Template;selected?:string}){
  const copy=template&&copyDetails(template)
  const version=copy&&Object.hasOwn(copyVersions,copy.version)
    ?copyVersions[copy.version as keyof typeof copyVersions]:copy?.version
  return <div role="status" aria-atomic="true" aria-label="Copied format details" className="cw-copy">
    {copy&&<>
      <strong>Copied from {copy.name} · {version}</strong>
      {copy.version!==version&&<small> ({copy.version})</small>}
      <p>This copy omits {copy.omissions.join(', ')}.</p>
      {selected&&selected!==copy.version&&<p>The selected timeline uses different rules. Copy again from Library to use its format.</p>}
    </>}
  </div>
}

export function Results({record,next,replay,load}:{record:Archive;next?:()=>void;replay?:()=>void;load?:()=>void}){
  const {template:t,initial,final,results,movements}=record.season
  const teams=final.teams
  const teamName=(id:string)=>id.startsWith('c:')?<ClubLink club={{id:id.slice(2),name:teams[id]?.name??id}}/>:teams[id]?.name??id
  const showElo=Object.keys(teams).some(id=>!id.startsWith('c:'))
  const [id,select]=useState(results.find(x=>x.champion)?.id??results.at(-1)!.id)
  const [team,watch]=useState('')
  const [limit,show]=useState(50)
  const r=results.find(x=>x.id===id)!
  const names=Object.fromEntries(t.stages.map(s=>[s.id,s.name]))
  const games=useMemo(()=>results.flatMap(x=>x.games),[results])
  const reports=useMemo(()=>games.flatMap(g=>g.players?[g.players]:[]),[games])
  const participants=[...new Set(reports.flatMap(report=>Object.keys(report.lineups)))]
  const [playerTeam,pick]=useState(participants[0]??'')
  const players=useMemo(()=>playerTotals(playerTeam,reports),[playerTeam,reports])
  const fixtures=team?r.games.filter(g=>g.home===team||g.away===team):r.games
  const outgoing=results.flatMap(other=>other.qualifiers.filter(q=>q.from===id).map(q=>({to:other.id,ids:q.ids})))
  const stats=Object.values(teams).sort((a,b)=>a.id.startsWith('c:')||b.id.startsWith('c:')?
    Number(a.id.startsWith('c:'))-Number(b.id.startsWith('c:'))||a.name.localeCompare(b.name)||a.id.localeCompare(b.id):b.elo-a.elo).map(team=>{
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
      <CopyNotice template={t}/>
      {results.map(x=>x.champion&&<h3 key={x.id}><Trophy size={18}/>{names[x.id]} · {teamName(x.champion)}</h3>)}
      <p>{games.length} matches · {stats.reduce((a,b)=>a+b.goals,0)} goals · {games.filter(g=>g.score?.kicks).length} shootouts</p>
      {movements.map(m=><p key={m.id}>{m.up?'↑ Promoted':'↓ Relegated'} · {teamName(m.id)} → {names[m.to]}</p>)}
      {next&&replay&&load&&<div className="cw-row">
        {!!t.frequency&&<Button primary onClick={next}>Simulate next edition</Button>}
        <Button onClick={replay}>Replay seed</Button>
        <Button onClick={load}>Copy to editor</Button>
      </div>}
      {reports.length>0&&<details><summary>Player statistics · {reports.length} tracked matches</summary>
        <p>Player totals cover matches with an active plan on at least one side.</p>
        <Choice label="Player statistics team" options={Object.fromEntries(participants.map(id=>[id,teams[id].name]))} value={playerTeam} set={pick}/>
        <div className="cw-scroll" tabIndex={0} role="region" aria-label="Player totals"><ColumnSorting rows={players} keys={[r=>r.name,r=>r.apps,r=>r.starts,r=>r.minutes,r=>r.goals,r=>r.assists,r=>r.yellow,r=>r.red,r=>r.awards]}>{sort=><table>
          <thead><tr>{['Player','Apps','Starts','Min','Goals','Assists','YC','RC','Awards'].map((key,i)=>sort.header(key,i))}</tr></thead>
          <tbody>{sort.ordered.map(({row,index:i})=><tr key={i}><td>{row.name}</td><td>{row.apps}</td><td>{row.starts}</td><td>{row.minutes}</td>
            <td>{row.goals}</td><td>{row.assists}</td><td>{row.yellow}</td><td>{row.red}</td><td>{row.awards}</td></tr>)}</tbody>
        </table>}</ColumnSorting></div>
      </details>}
      <details><summary>Team statistics{showElo?' & Elo':''}</summary>
        <p>Match scores before penalties.{showElo?' Elo is local to this series.':''}</p>
        <div className="cw-scroll" tabIndex={0} role="region" aria-label="Team totals"><ColumnSorting rows={stats} keys={[r=>r.name,r=>r.wins,r=>r.draws,r=>r.losses,r=>r.goals,r=>r.against,r=>r.id.startsWith('c:')?undefined:r.elo,r=>r.id.startsWith('c:')?undefined:r.elo-initial.teams[r.id].elo]}>{sort=><table><thead><tr>{['Team','W','D','L','GF','GA',...(showElo?['Elo','±']:[])].map((h,i)=>sort.header(h,i))}</tr></thead>
          <tbody>{sort.ordered.map(({row:x})=><tr key={x.id}><td>{teamName(x.id)}</td><td>{x.wins}</td><td>{x.draws}</td><td>{x.losses}</td>
            <td>{x.goals}</td><td>{x.against}</td>{showElo&&<><td>{x.id.startsWith('c:')?'—':Math.round(x.elo)}</td><td>{x.id.startsWith('c:')?'—':Math.round(x.elo-initial.teams[x.id].elo)}</td></>}</tr>)}</tbody></table>}</ColumnSorting></div>
      </details>
    </section>
    <section className="cw-section">
      <Choice label="Stage results" value={id} options={names} set={v=>{select(v);show(50);watch('')}}/>
      {r.qualifiers.map((q,i)=><p key={i}>From {names[q.from]} · {q.ids.map((id,i)=><span key={id}>{i?', ':''}{teamName(id)}</span>)}</p>)}
      {outgoing.map((q,i)=><p key={i}>Advance to {names[q.to]} · {q.ids.map((id,i)=><span key={id}>{i?', ':''}{teamName(id)}</span>)}</p>)}
      {r.tables.map((table,i)=><div key={i}>
        {r.tables.length>1&&<h3>Group {i+1}</h3>}
        <div className="cw-scroll" tabIndex={0} role="region" aria-label={names[id]+' table '+(i+1)}><ColumnSorting rows={table} keys={[r=>teams[r.club]?.name,r=>r.played,r=>r.won,r=>r.drawn,r=>r.lost,r=>r.gf,r=>r.ga,r=>r.gd,r=>r.adjustment,r=>r.points]}>{sort=><table><thead><tr>{['Team','P','W','D','L','GF','GA','GD','Carry','Pts'].map((h,i)=>sort.header(h,i))}</tr></thead>
          <tbody>{sort.ordered.map(({row:x})=><tr key={x.club}><td>{x.rank}. {teamName(x.club)}</td><td>{x.played}</td><td>{x.won}</td><td>{x.drawn}</td>
            <td>{x.lost}</td><td>{x.gf}</td><td>{x.ga}</td><td>{x.gd}</td><td>{x.adjustment}</td><td><strong>{x.points}</strong></td></tr>)}</tbody></table>}</ColumnSorting></div>
      </div>)}
      {r.tables.length!==1&&<details><summary>{r.tables.length?'Cross-group order':'Finishing order'}</summary>
        {r.places.map((ids,j)=><p key={j}>#{j+1} · {ids.map((id,i)=><span key={id}>{i?' · ':''}{teamName(id)}</span>)}</p>)}</details>}
      <h3>Fixtures · {fixtures.length}</h3>
      <Choice label="Show fixtures for" value={team} set={v=>{watch(v);show(50)}}
        options={{'':'All teams',...Object.fromEntries(r.field.map(id=>[id,teams[id].name]))}}/>
      {fixtures.slice(0,limit).map(g=>{
        const score=g.score!,first=g.firstLeg?r.games.find(x=>x.id===g.firstLeg)?.score:undefined
        return <div key={g.id} className="cw-game">
          <p>{g.date} · {g.label}{g.tie&&t.stages.find(s=>s.id===r.id)?.legs===2?' · Leg '+g.leg:''} · {g.ground}</p>
          <div><span>{teamName(g.home)}</span><strong>{score.hg} – {score.ag}</strong><span>{teamName(g.away)}</span></div>
          <p>{score.regulation&&'AET · '}{first&&'Aggregate '+(first.ag+score.hg)+'–'+(first.hg+score.ag)+' · '}
            {score.kicks&&'Pens '+score.kicks.join('–')+' · '}{g.decision&&g.decision+' · '}{g.winner&&teams[g.winner].name+' win'}</p>
          {!g.players&&<p>Team score only{g.legacyDetailsUnavailable?' · Legacy player details unavailable':''}</p>}
          {g.players&&<MatchSheets report={g.players} names={teams}/>}
        </div>
      })}
      {fixtures.length>limit&&<Button onClick={()=>show(limit+50)}>More fixtures</Button>}
    </section>
  </>
}
