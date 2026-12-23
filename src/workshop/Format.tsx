import {DrawOptions} from './DrawOptions'
import {Flow} from './Flow'
import {useState} from 'react'
import {ArrowDown,ArrowUp,Plus,Trash2,GitBranch} from 'lucide-react'
import {Button,Choice,Num,Tick,type Editor} from './controls'
import {draws,kinds,knockout,path,stage,type Kind,type Stage} from './schema'
import {build,recipes,type Recipe} from './presets'
import type {Pool,Step} from './plan'

type Props=Editor & {steps:Step[];teams:Pool;selected:string;select:(id:string)=>void}
export function Format({t,edit,advanced,steps,teams,selected,select}:Props){
  const [kind,setKind]=useState<Kind>('cup')
  const s=t.stages.find(s=>s.id===selected)??t.stages[0]
  const i=t.stages.indexOf(s)
  const step=steps.find(x=>x.stage.id===s.id)
  const change=(patch:Partial<Stage>)=>edit(d=>Object.assign(d.stages[i],patch))
  const labels=Object.fromEntries(t.stages.map((s,i)=>[s.id,(i+1)+' · '+s.name]))
  function recipe(key:Recipe){
    const preset=build(key,t.teams.map(e=>e.id),t.start)
    edit(d=>{
      d.stages=preset.stages
      d.swaps=preset.swaps
      d.frequency=preset.frequency||t.frequency
      d.teams.forEach((e,i)=>e.entry=preset.teams[i].entry)
      if(!d.hosts.length&&!d.venues.length)d.neutral=preset.neutral
    })
    select('s1')
  }
  function add(link:boolean){
    let index=t.stages.length+1
    while(t.stages.some(x=>x.id==='s'+index))index++
    const assigned=t.stages.flatMap(x=>x.paths.filter(p=>p.from===s.id))
    let first=1
    while(assigned.some(p=>p.rank<=first&&p.through>=first))first++
    const last=s.kind==='groups'&&s.groups>1?first:first+1
    const x=stage('s'+index,kind,kinds[kind]+' '+index,link?[path(s.id,first,last)]:[])
    if(kind==='phase')x.draw='random'
    edit(d=>d.stages.push(x))
    select(x.id)
  }
  function move(delta:number){
    edit(d=>d.stages.splice(i+delta,0,...d.stages.splice(i,1)))
  }
  function discard(){
    const fallback=t.stages.find(x=>x!==s)!.id
    edit(d=>{
      d.stages.splice(i,1)
      d.stages.forEach(x=>x.paths=x.paths.filter(p=>p.from!==s.id))
      d.swaps=d.swaps.filter(m=>m.upper!==s.id&&m.lower!==s.id)
      d.teams.forEach(e=>{if(e.entry===s.id)e.entry=fallback})
    })
    select(fallback)
  }
  const direct=t.teams.filter(e=>e.entry===s.id).length
  const ko=knockout(s)
  return <>
    <div className="cw-section">
      <h3>Choose a format</h3>
      <p>Apply a fresh stage layout to your {t.teams.length} teams. You can undo this change.</p>
      {!advanced&&<p>Guided layouts resize with your field. Custom paths stay as you set them. Split leagues, divisions and qualifiers need at least four teams.</p>}
      <div className="cw-row">{(Object.keys(recipes) as Recipe[]).map(k=>
        <Button key={k} disabled={t.teams.length<({cup:2,league:2,groups:2,phase:3,split:4,divisions:4,qualifying:4})[k]}
          onClick={()=>recipe(k)}>{recipes[k]}</Button>)}</div>
    </div>
    <div className="cw-section">
      <h3><GitBranch size={17}/> Stage flow</h3>
      <p>Select a stage to edit it. Arrows show where teams come from.</p>
      <Flow t={t} steps={steps} current={s} select={select} labels={labels}/>
      {advanced&&<div className="cw-row">
        <Choice label="New stage" value={kind} options={kinds} set={setKind}/>
        <Button disabled={t.stages.length>=12} onClick={()=>add(true)}><Plus size={14}/>Connect after selected</Button>
        <Button disabled={t.stages.length>=12} onClick={()=>add(false)}>Add independent stage</Button>
      </div>}
    </div>
    <section className="cw-section" key={s.id}>
      <div className="cw-row"><h3>{labels[s.id]}</h3>
        {advanced&&<>
          <Button title="Move stage earlier" disabled={!i} onClick={()=>move(-1)}><ArrowUp size={15}/>Earlier</Button>
          <Button title="Move stage later" disabled={i===t.stages.length-1} onClick={()=>move(1)}><ArrowDown size={15}/>Later</Button>
          <Button disabled={t.stages.length===1} onClick={discard}><Trash2 size={15}/>Remove stage</Button>
        </>}
      </div>
      <div className="cw-grid">
        <label>Stage name<input className="fm-control" maxLength={48} value={s.name} onChange={e=>change({name:e.target.value})}/></label>
        {advanced&&<Choice label="Stage type" value={s.kind} options={kinds} set={kind=>change({...stage(s.id,kind,s.name,s.paths),draw:kind==='phase'?'random':'seeded'})}/>}
        {s.kind==='groups'&&<Num label="Groups" min={1} max={64} value={s.groups} set={groups=>change({groups})}/>}
        {s.kind==='phase'?<Num label="Games per team" value={s.games} set={games=>change({games})}/>:
          <Choice label={ko?'Legs per tie':'Meetings per pair'} value={String(s.legs)} options={{1:'One',2:'Two'}} set={v=>change({legs:v==='1'?1:2,replay:false,awayGoals:false})}/>}
        {s.kind!=='phase'&&s.kind!=='league'&&<Choice label="Draw method" value={s.draw} options={draws} set={draw=>change({draw})}/>}
        {s.kind==='league'&&s.paths.length>0&&<Choice label="Carry points" value={s.carry} options={{reset:'Start from zero',full:'All points',half:'Half, rounded down'}} set={carry=>change({carry})}/>}
        {advanced&&<Num label="Start day (−1 auto, 0 opening)" min={-1} max={5000} value={s.offset} set={offset=>change({offset})}/>}
      </div>
      <div className="cw-row">
        {advanced&&<Tick label="Force neutral venue" value={s.neutral} set={neutral=>change({neutral})}/>}
        {advanced&&s.kind!=='playoff'&&(s.kind!=='groups'||s.groups===1)&&!t.stages.some(x=>x.paths.some(p=>p.from===s.id))&&
          <Tick label="Award trophy" value={s.trophy} set={trophy=>change({trophy})}/>}
        {ko&&<>
          {advanced&&s.kind==='cup'&&['ranked','qualified','seeded'].includes(s.draw)&&
            <Tick label="Reseed after each round" value={!!s.reseed} set={reseed=>change({reseed})}/>}
          <Tick label="Extra time"  value={s.extra} set={extra=>change({extra})}/>
          <Tick label="Penalties" value={s.penalties} set={penalties=>change({penalties})}/>
          {s.legs===2?<Tick label="Away goals after 90′" value={s.awayGoals} set={awayGoals=>change({awayGoals})}/>:
            <Tick label="Replay draws once" value={s.replay} set={replay=>change({replay})}/>}
          {s.kind==='cup'&&<Tick label="Third-place match" value={s.third} set={third=>change({third})}/>}
        </>}
        {advanced&&(ko||s.kind==='groups')&&<Tick label="Separate regions in opening draw" value={s.separate} set={separate=>change({separate})}/>}
      </div>
      {s.kind==='phase'&&<p>Each team plays different opponents. Odd fields need an even game count. Home and away totals differ by at most one.</p>}
      {s.kind==='playoff'&&<p>A single round advances the winners, including one bye for an odd field.</p>}
      {advanced&&(ko||s.kind==='groups')&&<DrawOptions t={t} s={s} teams={teams} change={change}/>}
      {ko&&!s.penalties&&<p>Remaining ties go to the higher pre-match Elo, then the home side.</p>}
      {s.draw==='qualified'&&<p>Direct entrants come first, then qualifiers in path order. Higher seeds face lower seeds.</p>}
      {s.draw==='ranked'&&<p>Set seeds by list position in Teams. The first teams receive any byes.</p>}
      {s.draw==='manual'&&<p>Set order in Teams or override it for this stage in Advanced mode. {ko?'Adjacent teams face each other. Byes come last.':'Teams go to groups 1, 2, 3 and back to 1 in turn.'}</p>}
      {s.draw==='pots'&&<p>Assign pots in Teams. At most one member of each pot per opening tie or group.</p>}
      {s.draw==='regional'&&<p>Teams from the same region are placed together where space allows.</p>}
      {step?.draw&&(ko||s.kind==='groups')&&<details><summary>Preview opening draw</summary>
        {step.draw.map((group,j)=><p key={j}>{ko?'Tie':'Group'} {j+1} · {group.map(id=>teams[id].name).join(ko?' vs ':' · ')}{group.length===1?' · Bye':''}</p>)}
      </details>}
      {(advanced||s.paths.length>0)&&<>
        <h3>Qualification paths</h3>
        <p>{direct} direct entries. Rank ranges apply to each group. Compare equal ranks by points per game, then tiebreakers per game. Skip the first results or take the best few. Take 0 for all remaining teams.</p>
        {s.paths.map((p,j)=>{
          const set=(patch:Partial<typeof p>)=>edit(d=>Object.assign(d.stages[i].paths[j],patch))
          const source=t.stages.find(x=>x.id===p.from)
          const count=source?.kind==='groups'?Math.min(64,Math.max(0,source.groups)):0
          return <div key={j} role="group" aria-label={'Path '+(j+1)+' into '+s.name} className="cw-path">
            <Choice label="From stage" value={p.from} options={labels} set={from=>edit(d=>{
              const route=d.stages[i].paths[j]
              route.from=from
              delete route.group
            })}/>
            {(count>1||p.group!==undefined)&&<Choice label="Source group" value={String(p.group??0)}
              options={{0:'All groups',...Object.fromEntries(Array.from({length:count},(_,k)=>[k+1,'Group '+(k+1)]))}}
              set={v=>edit(d=>{
                const route=d.stages[i].paths[j]
                if(Number(v))route.group=Number(v)
                else delete route.group
              })}/>}
            <Num label="First rank" min={1} value={p.rank} set={rank=>set({rank})}/>
            <Num label="Last rank" min={1} value={p.through} set={through=>set({through})}/>
            <Num label="Skip" value={p.skip} set={skip=>set({skip})}/>
            <Num label="Take" value={p.take} set={take=>set({take})}/>
            <Button onClick={()=>change({paths:s.paths.filter(x=>x!==p)})}>Unlink</Button>
          </div>
        })}
        {t.stages.length>1&&<Button onClick={()=>change({paths:[...s.paths,path(t.stages.find(x=>x!==s)!.id)]})}>Add qualification path</Button>}
        <p>Choose a source group for a fixed place, or all groups for wildcards. Example for four best thirds — first and last rank 3, skip 0, take 4. Playoff winners and byes come first in draw order.</p>
      </>}
    </section>
    {advanced&&<Movement t={t} edit={edit} advanced={advanced}/>}
  </>
}

function Movement({t,edit}:Editor){
  const leagues=t.stages.filter(s=>s.kind==='league'&&!s.paths.length)
  if(leagues.length<2&&!t.swaps.length)return null
  const labels=Object.fromEntries(t.stages.map(s=>[s.id,s.name]))
  return <div className="cw-section">
    <h3>Promotion & relegation</h3>
    <p>Swap the bottom of one division with the top of another at the next edition. Set a repeat interval in Rules.</p>
    {t.swaps.map((m,i)=><div className="cw-row" key={i}>
      <Choice label="Upper division" options={labels} value={m.upper} set={v=>edit(d=>d.swaps[i].upper=v)}/>
      <Choice label="Lower division" options={labels} value={m.lower} set={v=>edit(d=>d.swaps[i].lower=v)}/>
      <Num label="Places exchanged" min={1} value={m.count} set={v=>edit(d=>d.swaps[i].count=v)}/>
      <Button onClick={()=>edit(d=>d.swaps.splice(i,1))}>Remove link</Button>
    </div>)}
    <Button disabled={leagues.length<2} onClick={()=>edit(d=>d.swaps.push({upper:leagues[0].id,lower:leagues[1].id,count:1}))}>Link divisions</Button>
  </div>
}
