import {useEffect,useMemo,useState,type ReactNode} from 'react';
import type {Match,TimelineState,Tournament} from '../types';
import type {NationalSummary} from '../save/nationalLibrary';
import {readSession} from '../save/nationalSession';
import {editions,fieldDifference,historical,pairedMatches,playerRecords,result,teamRecords} from '../engine/alternateHistory';
import {qualifyingReplayReport} from '../engine/replayReport';
import {withWorld} from '../engine/simulationContext';
import {COMPETITION_META} from '../engine/simulator';

type Props={state:TimelineState;current:NationalSummary;others:NationalSummary[];initial:string;back:()=>void};
type Pair={state:TimelineState;other?:TimelineState;names:string[]};
const views=['Tournaments','Teams & trophies','Player careers'] as const;
const teamName=(state:TimelineState,id:string)=>state.nations[id]?.name??id;
function Grid({names,label,children}:{names:string[];label:string;children:ReactNode}){
  return <table className="tl-grid"><thead><tr><th scope="col">{label}</th>
    {names.map((name,i)=><th key={i} scope="col">{name}</th>)}</tr></thead><tbody>{children}</tbody></table>;
}
function matchScore(m?:Match){
  if(!m)return '—';
  if(m.resolution)return m.resolution==='BYE'?'Bye':'Walkover';
  if(!m.played)return 'Pending';
  return m.homeScore+'–'+m.awayScore+(m.homePen!=null?' ('+m.homePen+'–'+m.awayPen+' pens)':
    m.wentToExtraTime?' AET':m.awardedScore?' awarded':'');
}

function FixtureResults({left,right,state,names}:{left:Tournament;right:Tournament;state:TimelineState;names:string[]}){
  const pairs=useMemo(()=>pairedMatches(left,right),[left,right]);
  const [different,setDifferent]=useState(true);
  const [limit,setLimit]=useState(30);
  const rows=different?pairs.filter(r=>matchScore(r.a)!==matchScore(r.b)||r.a?.tieWinnerId!==r.b?.tieWinnerId||
    r.a?.winnerId!==r.b?.winnerId):pairs;
  if(!pairs.length)return null;
  return <details className="tl-row">
    <summary>Fixture scores ({pairs.length})</summary>
    <button className="fm-btn" onClick={()=>setDifferent(!different)}>{different?'Show all scores':'Show differences only'}</button>
    {rows.length?<Grid names={names} label="Fixture">
      {rows.slice(0,limit).map(({key,a,b})=>{
        const m=(a??b)!;
        return <tr key={key}><th>{teamName(state,m.homeId!)} – {teamName(state,m.awayId!)}
          <small>{m.stage}{m.replayOf?' · Replay':''}</small></th>
          {[a,b].map((x,i)=><td key={i}>{matchScore(x)}
            {(x?.tieWinnerId||x?.lotWinnerId)&&<small>{teamName(state,(x.tieWinnerId??x.lotWinnerId)!)} advance</small>}
          </td>)}</tr>;
      })}
    </Grid>:<p>All recorded scores agree.</p>}
    {rows.length>limit&&<button className="fm-btn" onClick={()=>setLimit(limit+30)}>Show more matches</button>}
    <p className="tl-note">Matched by stage, home and away teams, leg and occurrence. A dash indicates no corresponding fixture.</p>
  </details>;
}

function HistoricalQualifiers({t,state}:{t:Tournament;state:TimelineState}){
  const reports=useMemo(()=>withWorld(state,()=>t.qualificationZones?.map(zone=>({
    zone,report:qualifyingReplayReport(t.type,t.year,zone,state.nations)
  })).filter(x=>x.report.covered)),[t,state]);
  if(!reports?.length)return null;
  return <details className="tl-row"><summary>Recorded qualifying comparisons ({reports.length})</summary>
    {reports.map(({zone,report:{finding,checked,pending}})=><section key={zone.id}>
      <strong>{zone.name}</strong>
      {finding?<><p>First difference · {finding.location}</p>
        <p>Recorded · {finding.historical}</p><p>Simulated · {finding.replay}</p></>:
        <p>{checked} checks agree{pending?' · More results pending':''}</p>}
    </section>)}
    <p className="tl-note">Only zones with historical samples are listed. Draws are checked before scores and standings.</p>
  </details>;
}

function Results({state,other,names}:Pair){
  const a=useMemo(()=>editions(state),[state]);
  const b=useMemo(()=>other?editions(other):new Map<string,Tournament>(),[other]);
  const keys=useMemo(()=>[...new Set([...a.keys(),...b.keys()])].sort((x,y)=>
    (a.get(y)??b.get(y))!.year-(a.get(x)??b.get(x))!.year),[a,b]);
  const [key,setKey]=useState(keys[0]);
  const left=a.get(key),right=b.get(key);
  const t=left??right;
  if(!t)return <p>Start a tournament to compare results and qualification.</p>;
  const first=result(left),second=other?result(right):historical(t);
  const columns=[first,second];
  const name=(i:number,id?:string|null)=>id?teamName(i&&other?other:state,id):'—';
  const list=(i:number,ids?:string[])=>ids?ids.map(id=>name(i,id)).join(', ')||'None':'—';
  const stage=(cup?:Tournament)=>cup?cup.status==='FINISHED'?'Complete':
    cup.status==='QUALIFYING'?'Qualifying':cup.status==='GROUPS'?'Groups':'Knockouts':'No edition';
  const score=(cup?:Tournament)=>{
    const final=cup?.knockoutMatches.filter(m=>m.stage==='FINAL'&&m.played);
    return final?.length?final.map(matchScore).join(' · '):'—';
  };
  return <>
    <label>Edition<select value={key} onChange={e=>setKey(e.target.value)}>
      {keys.map(k=><option key={k} value={k}>{(a.get(k)??b.get(k))!.name}</option>)}
    </select></label>
    <Grid label="Result" names={names}>
      <tr><th>Status</th><td>{stage(left)}</td><td>{other?stage(right):second?'Recorded':'No record'}</td></tr>
      <tr><th>Champion</th>{columns.map((c,i)=><td key={i}>{name(i,c?.champion)}</td>)}</tr>
      <tr><th>Runner-up</th>{columns.map((c,i)=><td key={i}>{name(i,c?.runner)}</td>)}</tr>
      {other&&<tr><th>Final score<br/>(home first)</th><td>{score(left)}</td><td>{score(right)}</td></tr>}
      <tr><th>Finals field</th>{columns.map((c,i)=><td key={i}>{c?.field?.length??'—'}</td>)}</tr>
      <tr><th>Only here</th>{columns.map((c,i)=><td key={i}>{list(i,fieldDifference(c?.field,columns[1-i]?.field))}</td>)}</tr>
    </Grid>
    <details className="tl-row"><summary>Qualification and finals places</summary>
      <Grid label="Association" names={names}>
        {[...new Set(columns.flatMap(c=>c?.field??[]))].sort().map(id=><tr key={id}>
          <th>{state.nations[id]?.name??other?.nations[id]?.name??id}</th>
          {columns.map((c,i)=><td key={i}>{!c?.field?'—':!c.field.includes(id)?'Outside field':
            (i?right:left)?.qualificationRoutes?.find(x=>!x.vacated&&x.nationId===id)?.kind??'In field'}</td>)}
        </tr>)}
      </Grid>
      <p className="tl-note">Places appear after qualification ends. Hosts and automatic places are included. Historical fields use the recorded draw, including any later withdrawals.</p>
    </details>
    {left&&right&&<FixtureResults key={key} left={left} right={right} state={state} names={names}/>}
    {left&&!other&&<HistoricalQualifiers t={left} state={state}/>}
    {!other&&<p className="tl-note">Historical results use the game’s title records and recorded draws. A dash means no record or a pending result. No missing results are simulated here.</p>}
  </>;
}

function Stats({state,other,names,players}:{players:boolean}&Pair){
  const [term,setTerm]=useState('');
  const [page,setPage]=useState(0);
  const worlds=useMemo(()=>other?[state,other]:[state],[state,other]);
  const teams=useMemo(()=>players?[]:worlds.map(teamRecords),[players,worlds]);
  const careers=useMemo(()=>players?playerRecords(worlds):[],[players,worlds]);
  const rows=useMemo(()=>{
    if(players){
      const ids=[...new Set(careers.flatMap(c=>[...c.players.keys()]))];
      return ids.map(id=>{
        const p=careers[0].players.get(id)??careers[1].players.get(id)!;
        const team=state.nations[p.team]??other?.nations[p.team];
        return {id,label:p.name,detail:team?.code??p.team,search:team?.name??'',
          order:-Math.max(...careers.map(c=>c.players.get(id)?.goals??0))};
      });
    }
    const ids=[...new Set(teams.flatMap(t=>[...t.keys()]))];
    return ids.filter(id=>teams.some(t=>{const r=t.get(id);return r&&(r.rank||r.played||r.trophies)})).map(id=>{
      const n=(teams[0].get(id)??teams[1].get(id)!).nation;
      return {id,label:n.name,detail:n.code,search:other?.nations[id]?.name??'',
        order:teams[0].get(id)?.rank||10000};
    });
  },[players,teams,careers,state,other]);
  const filtered=useMemo(()=>rows.filter(r=>(r.label+' '+r.detail+' '+r.search).toLowerCase().includes(term.trim().toLowerCase()))
    .sort((x,y)=>x.order-y.order||x.label.localeCompare(y.label)),[rows,term]);
  const pages=Math.max(1,Math.ceil(filtered.length/25));
  return <>
    <label>{players?'Find player or nation':'Find nation'}
      <input type="search" value={term} onChange={e=>{setTerm(e.target.value);setPage(0)}}/>
    </label>
    <p className="tl-note">{players?'Recorded appearances, minutes, goals, assists, cards and player of the match awards. Winners require a finals appearance.':
      'Active Elo rank and current trophy cabinet, including inherited titles. Match records show wins, draws, losses and goals for and against. A level score counts as a draw even after penalties.'}
      {' '}Includes parked and abandoned campaigns.</p>
    {careers.some(c=>c.missing>0)&&<p className="text-amber-ink">Some fixtures lack lineup data. Appearance and minute totals are partial.</p>}
    <div className="tl-actions"><strong>{filtered.length} records · {page+1} / {pages}</strong>
      <button className="fm-btn" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
      <button className="fm-btn" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>Next</button>
    </div>
    <Grid names={names} label={players?'Player':'Nation'}>
      {filtered.slice(page*25,page*25+25).map(({id,label,detail})=><tr key={id}>
        <th>{label}<small>{detail}</small></th>
        {players?careers.map(({players},i)=>{
          const p=players.get(id);
          return <td key={i}>{p?<><strong>{p.goals} goals · {p.assists} assists</strong>
            <small>{p.apps} apps · {p.starts} starts · {p.minutes} min · {p.motm} POTM</small>
            <small>{p.yellow} yellow · {p.red} red · {p.injuries} injuries · {p.clean} clean sheets</small>
            {p.achievements.length>0&&<details><summary>Awards ({p.achievements.length})</summary>
              {p.achievements.map((a,j)=><p key={j}>{a}</p>)}</details>}</>:'—'}</td>;
        }):teams.map((map,i)=>{
          const r=map.get(id);
          return <td key={i}>{r?<><strong>{r.rank?'#'+r.rank:'Inactive'} · {Math.round(r.nation.elo)} Elo</strong>
            <small>{r.played} played · {r.wins}W {r.draws}D {r.losses}L</small>
            <small>{r.gf} GF · {r.ga} GA</small>
            {r.trophies?<details><summary>{r.trophies} trophies</summary>
              {Object.entries(r.nation.titles).filter(([,n])=>n>0).map(([k,n])=>
                <p key={k}>{COMPETITION_META[k as Tournament['type']]?.shortLabel??k} · {n}</p>)}</details>:'0 trophies'}</>:'—'}</td>;
        })}
      </tr>)}
    </Grid>
  </>;
}

export function TimelineComparison({state,current,others,initial,back}:Props){
  const [id,setId]=useState(initial);
  const [tab,setTab]=useState<typeof views[number]>('Tournaments');
  const [loaded,setLoaded]=useState<{id:string;state:TimelineState}>();
  const [error,setError]=useState('');
  const row=others.find(x=>x.id===id);
  useEffect(()=>{
    let dismissed=false;
    setLoaded(undefined);setError('');
    if(row)readSession(row).then(session=>{
      if(!dismissed)setLoaded({id:row.id,state:session.state});
    }).catch(e=>{if(!dismissed)setError(String(e))});
    return ()=>{dismissed=true};
  },[row]);
  const other=loaded?.id===id?loaded.state:undefined;
  const names=[current.name+' · '+current.year];
  if(row)names.push(row.name+' · '+row.year);
  else if(tab==='Tournaments')names.push('Historical record');
  return <>
    <div className="tl-actions"><button className="fm-btn" onClick={back}>Back to timelines</button><strong>{current.name}</strong></div>
    <label>Compare with<select value={id} onChange={e=>setId(e.target.value)}>
      <option value="history">{tab==='Tournaments'?'Historical record':'Current timeline only'}</option>
      {others.map(r=><option key={r.id} value={r.id}>{r.name} · {r.year}</option>)}
    </select></label>
    <div className="tl-actions">{views.map(v=><button key={v} className="fm-btn" aria-pressed={v===tab} onClick={()=>setTab(v)}>{v}</button>)}</div>
    {error?<p role="alert">{error}</p>:row&&!other?<p role="status">Reading saved results…</p>:
      tab==='Tournaments'?<Results key={id} state={state} other={other} names={names}/>:
      <Stats key={tab+id} players={tab==='Player careers'} state={state} other={other} names={names}/>}
  </>;
}
