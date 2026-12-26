import {useState} from 'react'
import {ClubLink} from '../club/profiles/context'
import {Button,Choice,Num,Tick,type Editor} from './controls'
import {pools} from './plan'
import {resizeGuided} from './presets'
import {criteria,entry} from './schema'
import type {catalog} from './sources'

type Catalog=ReturnType<typeof catalog>
export function Teams({t,edit,advanced,teams,managed,packs}:Editor&Catalog){
  const [q,query]=useState('')
  const [filter,choose]=useState(t.teams[0]?.id.startsWith('c:')?'clubs':'nations')
  const [size,count]=useState(t.teams.length)
  const [stageId,target]=useState(t.stages[0].id)
  const destination=advanced&&t.stages.some(s=>s.id===stageId)?stageId:t.stages[0].id
  function field(update:Parameters<Editor['edit']>[0]){
    edit(d=>{
      update(d)
      const selected=new Set(d.teams.map(e=>e.id))
      for(const s of d.stages){
        if(s.avoid)s.avoid=s.avoid.filter(pair=>pair.every(id=>selected.has(id)))
        if(s.positions)s.positions=s.positions.filter(id=>selected.has(id))
      }
      d.hosts=d.hosts.filter(id=>selected.has(id))
      if(!advanced)resizeGuided(t,d)
    })
  }
  const [region,area]=useState('')
  const labels=Object.fromEntries(t.stages.map(s=>[s.id,s.name]))
  const available=Object.values(teams).filter(team=>filter==='all'||(filter==='clubs'?team.id.startsWith('c:'):
    filter==='nations'?team.id.startsWith('n:'):packs.find(p=>p.code===filter)?.ids.includes(team.id)))
  const filtered=available.filter(team=>(!region||team.association===region)&&team.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a,b)=>a.id.startsWith('c:')||b.id.startsWith('c:')?
      Number(a.id.startsWith('c:'))-Number(b.id.startsWith('c:'))||a.name.localeCompare(b.name)||a.id.localeCompare(b.id):b.elo-a.elo)
  const selected=new Set(t.teams.map(e=>e.id))
  const remove=(id:string)=>field(d=>{
    d.teams=d.teams.filter(x=>x.id!==id)
    d.hosts=d.hosts.filter(h=>h!==id)
  })
  function move(i:number,to:number){
    if(to>=0&&to<t.teams.length&&to!==i)edit(d=>d.teams.splice(to,0,...d.teams.splice(i,1)))
  }
  return <>
    <div className="cw-section">
      <h3>Find teams</h3>
      <p>Create a timeline in club mode, then select it here to include clubs. Add from both lists for a mixed field. ★ marks an active squad plan.</p>
      <div className="cw-grid">
        <Choice label="Team pool" options={{nations:'National teams',...(packs.length?{clubs:'Clubs',all:'All teams',...Object.fromEntries(packs.map(p=>[p.code,p.title]))}:{})}}
          value={filter} set={v=>{choose(v);area('')}}/>
        <Choice label="Association" value={region} set={area} options={{'':'All associations',...Object.fromEntries(available.map(x=>[x.association,x.association]))}}/>
        <label>Search teams<input className="fm-control" type="search" value={q} onChange={e=>query(e.target.value)}/></label>
        {advanced&&<Choice label="Enter at" options={labels} value={destination} set={target}/>}
      </div>
      <div className="cw-row">
        <Num label="Field size" min={2} value={size} set={count}/>
        <Button disabled={size<2||size>128||size>filtered.length||!Number.isInteger(size)}
          onClick={()=>field(d=>{
            d.teams=filtered.slice(0,size).map(x=>entry(x.id,destination))
            d.hosts=d.hosts.filter(id=>d.teams.some(x=>x.id===id))
          })}>Replace with {filtered.some(x=>x.id.startsWith('c:'))?'first':'top'} {size}</Button>
        <span>{filtered.length} available</span>
      </div>
      {!filtered.length&&<p role="status">{filter==='clubs'&&!packs.length?'Select a saved club timeline to add clubs.':'No teams match these filters.'}</p>}
      <div className="cw-picker" aria-label="Available teams">
        {filtered.map(x=><span key={x.id} className="inline-flex items-center gap-1"><button className="fm-btn" aria-pressed={selected.has(x.id)}
          disabled={!selected.has(x.id)&&selected.size>=128}
          onClick={()=>selected.has(x.id)?remove(x.id):field(d=>d.teams.push(entry(x.id,destination)))}>
          {selected.has(x.id)?'✓':'+'} {x.name}{managed.has(x.id)?' ★':''}{!x.id.startsWith('c:')&&' · '+Math.round(x.elo)}</button>{x.id.startsWith('c:')&&<ClubLink club={{id:x.id.slice(2),name:x.name}} iconOnly/>}</span>)}
      </div>
    </div>
    <div className="cw-section">
      <h3>Participants · {selected.size} / 128</h3>
      <p>Manual draws use this list from top to bottom. Choose a position to move a team. A blank region uses its association.</p>
      <div className="cw-row">
        {!t.teams.some(e=>e.id.startsWith('c:'))&&t.stages.filter(s=>s.draw==='pots'&&!s.paths.length).map(s=>{
          const field=t.teams.filter(e=>e.entry===s.id)
          const n=field.length
          const size=pools(s,n)
          return <Button key={s.id} disabled={!size} onClick={()=>edit(d=>{
            const ranked=d.teams.filter(e=>e.entry===s.id).sort((a,b)=>(teams[b.id]?.elo??0)-(teams[a.id]?.elo??0))
            ranked.forEach((e,j)=>e.pot=1+Math.floor(j/size))
          })}>Fill pots by Elo · {s.name}</Button>
        })}
        {!t.teams.some(e=>e.id.startsWith('c:'))&&<Button onClick={()=>edit(d=>d.teams.sort((a,b)=>(teams[b.id]?.elo??0)-(teams[a.id]?.elo??0)))}>Sort by Elo</Button>}
        <Button onClick={()=>field(d=>{d.teams=[];d.hosts=[]})}>Clear field</Button>
      </div>
      {t.teams.map((e,i)=>{
        const team=teams[e.id],name=team?.name??e.id+' (missing)'
        return <div className="cw-entry" key={e.id} role="group" aria-label={name}>
          <div><strong>{e.id.startsWith('c:')&&team?<ClubLink club={{id:e.id.slice(2),name}}/>:name}{managed.has(e.id)?' ★':''}</strong><p>{team?.association}{!e.id.startsWith('c:')&&' · '+(team?Math.round(team.elo):'Unavailable')}</p></div>
          <label>Position<select className="fm-control" aria-label={'Position of '+name} value={i} onChange={ev=>move(i,Number(ev.target.value))}>
            {t.teams.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
          {advanced&&<Choice label="Entry stage" options={labels} value={e.entry} set={v=>edit(d=>d.teams[i].entry=v)}/>}
          {(advanced||t.stages.some(s=>s.draw==='pots'))&&<Num label="Pot" min={1} value={e.pot} set={v=>edit(d=>d.teams[i].pot=v)}/>}
          {advanced&&<label>Region<input className="fm-control" value={e.region} placeholder={team?.association} maxLength={32}
            onChange={ev=>edit(d=>d.teams[i].region=ev.target.value)}/></label>}
          <Button title={'Remove '+name} onClick={()=>remove(e.id)}>Remove</Button>
        </div>
      })}
    </div>
  </>
}

export function Rules({t,edit,advanced,teams}:Editor&Catalog){
  const [item,setItem]=useState<keyof typeof criteria>('headPoints')
  return <>
    <div className="cw-section">
      <h3>Calendar & grounds</h3>
      <div className="cw-grid">
        <label>Opening date<input className="fm-control" type="date" value={t.start} onChange={e=>edit(d=>d.start=e.target.value)}/></label>
        <Num label="Days per round" value={t.interval} min={1} max={30} set={n=>edit(d=>d.interval=n)}/>
        <Num label="Repeat years (0 once)" value={t.frequency} max={10} set={n=>edit(d=>d.frequency=n)}/>
        <Num label="Simulation seed" value={t.seed} max={4294967295} set={n=>edit(d=>d.seed=n)}/>
      </div>
      <div className="cw-row">
        <Tick label={t.teams.some(e=>e.id.startsWith('c:'))?'Update simulation strength':'Update workshop Elo'} value={t.rated} set={v=>edit(d=>d.rated=v)}/>
        <Tick label="Central grounds" value={t.neutral} set={v=>edit(d=>{d.neutral=v;if(!v){d.hosts=[];d.venues=[]}})}/>
      </div>
      {t.neutral?<><p>Central grounds are neutral unless one team is a host. Leave venues blank for automatic allocation. Named grounds can stage one match per day.</p>
        <label>Venues, one per line<textarea className="fm-control" rows={3} value={t.venues.join('\n')}
          onChange={e=>edit(d=>d.venues=e.target.value?e.target.value.split('\n'):[])} /></label>
        <details><summary>Hosts · {t.hosts.length}</summary><div className="cw-picker">
          {t.teams.map(({id})=><Tick key={id} label={teams[id]?.name??id} value={t.hosts.includes(id)}
            set={v=>edit(d=>{if(v)d.hosts.push(id);else d.hosts=d.hosts.filter(x=>x!==id)})}/>)}
        </div></details></>:<p>The first team plays at home. Return legs and replays reverse the venue.</p>}
    </div>
    <div className="cw-section">
      <h3>Points & tiebreakers</h3>
      <div className="cw-grid">{['Win','Draw','Loss'].map((label,i)=><Num key={label} label={label} value={t.points[i]}
        min={-10} max={20} set={n=>edit(d=>d.points[i]=n)}/>)}</div>
      <p>Points come first. Remaining ties use this order, then seeded lots. Head-to-head applies within a table.</p>
      {t.order.map((key,i)=><div className="cw-row" key={key} role="group" aria-label={criteria[key]}><strong>{i+1}. {criteria[key]}</strong>
        <Button disabled={i===0} onClick={()=>edit(d=>d.order.splice(i-1,0,...d.order.splice(i,1)))}>Move up</Button>
        <Button onClick={()=>edit(d=>d.order.splice(i,1))}>Remove</Button></div>)}
      <div className="cw-row"><Choice label="Next criterion" options={criteria} value={item} set={setItem}/>
        <Button disabled={t.order.includes(item)} onClick={()=>edit(d=>d.order.push(item))}>Add criterion</Button></div>
      {advanced&&<p>Automatic dates reserve possible replays and follow all earlier stages. Set a start day in Format to run independent stages together or leave a break.</p>}
    </div>
  </>
}
