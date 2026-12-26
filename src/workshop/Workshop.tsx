import {useEffect,useMemo,useRef,useState} from 'react'
import {ClubProfileProvider,ClubLink} from '../club/profiles/context'
import {ClubDatabase} from '../club/database'
import {Download,Play,Save,Undo2,Upload,Workflow} from 'lucide-react'
import type {TimelineState} from '../types'
import type {Timeline,Summary} from '../club/saves'
import {createCustomYearState} from '../engine/worldBuilder'
import {startTimeline} from '../engine/simulationContext'
import {STARTER_CUSTOM_TEMPLATES} from '../components/CustomTournamentModal'
import {build,copyFinals,nationalField} from './presets'
import {archivedFinals,clubFormat} from './copies'
import {CalendarPreview} from './CalendarPreview'
import {catalog,snapshot,sourceDates} from './sources'
import {plan,importTemplate,type Step} from './plan'
import {limits,sharedTemplate,type Template} from './schema'
import {simulate,nextEdition,type Season} from './simulate'
import {archive,library,restore,deleteEdition,deleteTemplate,saveTemplate,type Archive,type Saved} from './library'
import {Button,Choice,Tick} from './controls'
import {Format} from './Format'
import {Rules,Teams} from './Settings'
import {CopyNotice,Results} from './Results'
import './workshop.css'

const tabs=['Format','Teams','Rules','Library','Results'] as const
const message=(e:unknown)=>e instanceof Error?e.message:'Could not complete this action.'
type Props={national?:TimelineState;timelineId?:string;club?:Timeline;close?:()=>void}
export function Workshop({national:originalWorld,timelineId:originalId,club:original,close}:Props){
  const [club,setClub]=useState(original)
  const [profileDb,setProfileDb]=useState<ClubDatabase>();
  useEffect(()=>{const db=new ClubDatabase();setProfileDb(db);return ()=>db.close()},[]);
  // A shared calendar owns both sides of a mixed field, including when
  // selected here after opening the Workshop from the start screen.
  const national=club?.national?.world??originalWorld
  const timelineId=club?.national?undefined:originalId
  const world=useMemo(()=>national??startTimeline(()=>createCustomYearState(2026),2026),[national])
  const [saves,setSaves]=useState<Summary[]>([])
  const pool=useMemo(()=>catalog(world,club),[world,club])
  const {teams}=pool
  const start=club?.date??world.currentYear+'-06-01'
  function starter(){
    const ids=Object.keys(teams).filter(id=>id.startsWith(club?'c:':'n:')).sort((a,b)=>teams[b].elo-teams[a].elo).slice(0,16)
    if(club)ids.sort((a,b)=>teams[a].name.localeCompare(teams[b].name)||a.localeCompare(b))
    return build(ids.length>=4?'groups':'cup',ids,start,'My championship')
  }
  const [t,set]=useState(starter)
  const occupied=useMemo(()=>sourceDates(world,club),[world,club])
  const [editing,link]=useState<Saved>()
  const [selected,select]=useState('s1')
  const [tab,open]=useState<typeof tabs[number]>('Format')
  const [tools,expand]=useState(false)
  const [advanced,mode]=useState(false)
  const [undo,remember]=useState<{t:Template;editing?:Saved}[]>([])
  const [files,list]=useState<Awaited<ReturnType<typeof library>>>({templates:[],history:[]})
  const [record,view]=useState<Archive>()
  const [error,fail]=useState('')
  const [note,status]=useState('')
  const [local,filter]=useState(false)
  const [busy,lock]=useState(false)
  const input=useRef<HTMLInputElement>(null)
  const heading=useRef<HTMLHeadingElement>(null)
  const source=[national?world.scenarioName+' · '+world.currentYear:'National teams · 2026',club&&club.name+' · '+club.date].filter(Boolean).join(' / ')
  const history=files.history.filter(h=>!local||(!timelineId&&!club)||!!timelineId&&h.source.national===timelineId||!!club&&h.source.club===club.id)
  const trophies=new Map<string,{name:string;count:number}>()
  for(const h of history)for(const title of h.trophies){
    const team=trophies.get(title.id)??{name:title.name,count:0}
    team.count++
    trophies.set(title.id,team)
  }
  const nationalFormats=[...new Map([...STARTER_CUSTOM_TEMPLATES,...world.customTemplates??[]].map(f=>[f.id,f])).values()]
  const finals=useMemo(()=>tab!=='Library'?[]:world.tournaments.flatMap(x=>{
    const template=archivedFinals(x,teams)
    return template?[template]:[]
  }),[world,teams,tab])
  function validateDraft(draft:Template){
    const steps=plan(draft,teams)
    // Capacity alone cannot prove that the actual seeded qualifiers will
    // satisfy protected draws. Check those editions on a detached snapshot.
    const needsCheck=draft.stages.some(s=>s.paths.length&&(s.separate||s.avoid?.length||s.draw==='pots'))
    const verified=needsCheck?simulate(draft,snapshot(draft,world,club)):undefined
    return {steps,error:'',verified}
  }
  const preview=useMemo(()=>{
    try{return validateDraft(t)}
    catch(e){return {steps:[] as Step[],error:message(e),verified:undefined}}
  },[t,teams,world,club])
  const {steps}=preview
  const matches=steps.reduce((sum,x)=>sum+x.matches,0)
  const max=steps.reduce((sum,x)=>sum+x.maximum,0)
  useEffect(()=>{
    let active=true
    library().then(data=>{if(active)list(data)},e=>{if(active)fail(message(e))})
    import('../club/saves').then(async m=>(await m.list()).filter(m.playableClubSave)).then(data=>{if(active)setSaves(data)},e=>{if(active)fail(message(e))})
    return ()=>{active=false}
  },[])
  async function run(task:()=>Promise<void>){
    if(busy)return
    lock(true);fail('');status('')
    try{await task()}catch(e){fail(message(e))}finally{lock(false)}
  }
  function edit(change:(draft:Template)=>void){
    const draft=structuredClone(t)
    change(draft)
    remember([...undo.slice(-29),{t,editing}])
    set(draft);fail('');status('')
  }
  function load(template:Template,id?:Saved){
    set(structuredClone(template));select(template.stages[0].id);link(id)
    open('Format');remember([...undo.slice(-29),{t,editing}]);fail('');status(id?'Editing a saved template.':'New draft. Save to keep this template.')
    heading.current?.scrollIntoView({block:'start'})
  }
  function save(copy=false){
    run(async()=>{
      plan(t,teams)
      const draft=copy?{...t,name:t.name.slice(0,72)+' · Copy'}:t
      if(copy) plan(draft,teams)
      const saved=await saveTemplate(draft,copy?undefined:editing)
      link(saved)
      remember(copy?[...undo.slice(-29),{t,editing}]:undo.map(step=>editing&&step.editing===editing?{...step,editing:saved}:step))
      set(saved.template);list(await library());status(copy?'Duplicate saved.':'Template saved.')
    })
  }
  async function download(){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(sharedTemplate(t))],{type:'application/json'}))
    a.download='competition-v1.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  async function finish(season:Season,origin:Archive['source']){
    try{
      const saved=await archive(season,origin)
      view(saved)
      status('Edition saved in Library.')
    }catch(e){
      view({id:'temporary-'+Date.now(),source:origin,season,name:season.template.name,start:season.template.start,updated:Date.now(),trophies:[]})
      fail('Edition played but could not be saved. Keep this page open. '+message(e))
      open('Results')
      heading.current?.scrollIntoView({block:'start'})
      return
    }
    open('Results')
    heading.current?.scrollIntoView({block:'start'})
    list(await library())
  }
  const settings={t,edit,advanced,...pool}
  const editor=tab!=='Library'&&tab!=='Results'
  return <ClubProfileProvider db={profileDb} timeline={club}><fieldset disabled={busy} className="cw" aria-label="Competition Workshop">
    <div className="cw-head">
      <div className="cw-row">
        <h2 ref={heading}><Workflow size={21}/>Competition Workshop</h2>
        {close&&<Button onClick={close}>Back to simulator</Button>}
      </div>
      <p>{source} · Workshop history and Elo stay separate from your source saves.</p>
      <div className="cw-row">
        <nav aria-label="Workshop sections" className="cw-row">
          {tabs.filter(x=>x!=='Results'||record).map(x=><button key={x} aria-pressed={tab===x} className="fm-btn" disabled={x==='Results'&&!record}
            onClick={()=>{
              open(x);fail('');status('')
              if(x==='Library')run(async()=>list(await library()))
            }}>{x}</button>)}
        </nav>
        {editor&&<div className="cw-row" role="group" aria-label="Editing mode">
          <button className="fm-btn" aria-pressed={!advanced} onClick={()=>mode(false)}>Guided</button>
          <button className="fm-btn" aria-pressed={advanced} onClick={()=>mode(true)}>Advanced</button>
        </div>}
      </div>
      <CopyNotice template={editor?t:undefined} selected={club?.snapshot.simulation?.version}/>
      {busy&&<p role="status">Working…</p>}
      {note&&<p role="status">{note}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
    {editor&&<div className="cw-layout">
      <aside className="cw-section">
        {editing&&<p>Editing {editing.template.name} · Duplicate to keep the original.</p>}
        <label>Competition name<input className="fm-control" maxLength={80} value={t.name} onChange={e=>edit(d=>d.name=e.target.value)}/></label>
        {saves.length>0&&<Choice label="Club timeline" options={{'':'National teams only',...Object.fromEntries(saves.map(s=>[s.id,s.name+' · '+s.date]))}}
          value={club?.id??''} set={id=>run(async()=>{
            const selected=id?await (await import('../club/saves')).resume(id):undefined
            if(selected?.national){
              const {validateTimeline}=await import('../save/validate')
              validateTimeline(selected.national.world)
            }
            setClub(selected)
          })}/>}
        <div aria-live="polite" className="cw-preview">
          <strong>{t.teams.length} teams · {t.stages.length} stages</strong>
          {preview.error?<p role="alert">{preview.error}</p>:<>
            <h3>{matches}{max>matches?'–'+max:''} fixtures</h3>
            <p className="cw-dates">{steps.map(x=>x.start).sort()[0]} → {steps.map(x=>x.end).sort().at(-1)}</p>
            {steps.map(x=><p className="cw-breakdown" key={x.stage.id}>{x.stage.name} · {x.stage.kind==='groups'?x.sizes.join(' / '):x.size} teams</p>)}
          </>}
        </div>
        {steps.length>0&&<CalendarPreview t={t} steps={steps} teams={teams} occupied={occupied}/>}
        <div className="cw-row cw-actions">
          <Button primary disabled={!!preview.error} onClick={()=>run(async()=>{
            const hasNations=t.teams.some(e=>e.id.startsWith('n:'))
            const hasClubs=t.teams.some(e=>e.id.startsWith('c:'))
            const label=hasNations&&(hasClubs||club?.national)?source:hasClubs?club!.name+' · '+club!.date:world.scenarioName+' · '+world.currentYear
            const origin={label,national:hasNations?timelineId:undefined,club:hasClubs||club?.national?club?.id:undefined}
            await finish(preview.verified??simulate(t,snapshot(t,world,club)),origin)
          })}><Play size={14}/>Simulate</Button>
          <Button disabled={!!preview.error} onClick={()=>save()}><Save size={14}/>{editing?'Save changes':'Save template'}</Button>
          <Button disabled={!undo.length} onClick={()=>{const last=undo.at(-1)!;set(last.t);link(last.editing);remember(undo.slice(0,-1));fail('');status('')}}><Undo2 size={14}/>Undo</Button>
        </div>
        <button className="cw-more fm-btn" aria-expanded={tools} onClick={()=>expand(!tools)}>Template tools</button>
        <div className={'cw-row cw-tools'+(tools?' cw-open':'')}>
          <Button onClick={()=>load(starter())}>New template</Button>
          <Button disabled={!!preview.error} onClick={()=>save(true)}>Duplicate</Button>
          <Button disabled={!!preview.error} onClick={()=>run(download)}><Download size={14}/>Export JSON</Button>
          <Button onClick={()=>input.current?.click()}><Upload size={14}/>Import JSON</Button>
          <input type="file" accept=".json,application/json" hidden ref={input} aria-label="Import template file"
            onChange={e=>{
              const f=e.target.files?.[0];e.target.value=''
              if(f)run(async()=>{
                if(f.size>limits.bytes)throw new Error('Use a template no larger than 64 KiB.')
                const bytes=await f.arrayBuffer()
                let raw:string
                try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
                catch{throw new Error('Choose a UTF-8 JSON template.')}
                const draft=importTemplate(raw,teams)
                validateDraft(draft)
                load(draft)
              })
            }}/>
        </div>
        <p className="cw-help">{advanced?'Use Teams for pots, regions and direct entries. Use Format to link stages.':'Choose a format, then select teams and rules. Open Library for more starting formats.'}</p>
      </aside>
      <div className="cw-stack">
        {tab==='Format'&&<Format {...settings} steps={steps} selected={selected} select={select}/>}
        {tab==='Teams'&&<Teams key={club?.id} {...settings}/>}
        {tab==='Rules'&&<Rules {...settings}/>}
        {!advanced&&<div className="cw-row">
          <Button onClick={()=>{
            open(tab==='Format'?'Teams':tab==='Teams'?'Rules':'Format')
            heading.current?.scrollIntoView({block:'start'})
          }}>{tab==='Format'?'Next · Choose teams':tab==='Teams'?'Next · Set rules':'Review format'}</Button>
          {preview.error&&<p>{preview.error}</p>}
        </div>}
      </div>
    </div>}
    {tab==='Library'&&<>
      <div className="cw-section">
        <h3>Copy a format</h3>
        <p>National copies reserve manual hosts, then fill places by eligible team rating. They use Workshop draws and dates. Qualifiers, regional quotas, host votes and official pairing restrictions are omitted. Club copies use supported ranking rules, splits and standard brackets.</p>
        <div className="cw-row">
          {([24,32,48] as const).map(n=><Button key={n} onClick={()=>run(async()=>{
            load(build('groups',nationalField(world,Number(start.slice(0,4)),n),start,n+'-team finals'))
          })}>{n}-team finals</Button>)}
          {nationalFormats.map(f=><Button key={f.id} onClick={()=>run(async()=>load(copyFinals(f,world)))}>{f.name}</Button>)}
          {pool.packs.map(p=><Button key={p.code} disabled={p.ids.length>128||p.ids.length<2} onClick={()=>run(async()=>load(await clubFormat(p,club!)))}>{p.code} · {p.title} ({p.ids.length})</Button>)}
        </div>
        {finals.length>0&&<label>Copy archived finals<select className="fm-control" value="" onChange={e=>{if(e.target.value)load(finals[Number(e.target.value)])}}>
          <option value="">Select a supported edition</option>
          {finals.map((x,i)=><option key={i} value={i}>{x.start.slice(0,4)} · {x.name}</option>)}
        </select></label>}
      </div>
      <div className="cw-section">
        <h3>My templates</h3>
        {!files.templates.length&&<p>Save a template in Format to reuse it here.</p>}
        {files.templates.map(f=><div className="cw-row cw-file" key={f.id}>
          <strong>{f.template.name} · {f.template.teams.length} teams</strong>
          <Button onClick={()=>load(f.template,f)}>Edit</Button>
          <Button onClick={()=>load({...f.template,name:f.template.name.slice(0,72)+' · Copy'})}>Copy</Button>
          <Button onClick={()=>{if(confirm('Delete this saved template?'))run(async()=>{
            await deleteTemplate(f);if(editing?.id===f.id)link(undefined);list(await library())
          })}}>Delete</Button>
        </div>)}
      </div>
      <div className="cw-section">
        <h3>Edition history & trophies</h3>
        {(timelineId||club)&&<Tick label="Only editions linked to the current timelines" value={local} set={filter}/>}
        {!history.length&&<p>No matching editions. Simulations are saved here automatically.</p>}
        {trophies.size>0&&<details><summary>Workshop trophy totals</summary>
          {[...trophies].sort((a,b)=>b[1].count-a[1].count).map(([key,team])=>
            <p key={key}><ClubLink club={key.startsWith('c:')?{id:key.slice(2),name:team.name}:undefined} name={team.name}/> · {team.count}</p>)}
        </details>}
        {history.map(h=><div className="cw-row cw-file" key={h.id}>
          <div><strong>{h.start} · {h.name}</strong><p>{h.source.label}</p>
            <p>{h.trophies.map(x=>x.stage+' — '+x.name).join(' · ')}</p></div>
          <Button onClick={()=>run(async()=>{const item=await restore(h.id);if(!item)throw new Error('Edition unavailable.');view(item);open('Results')})}>Open edition</Button>
          <Button onClick={()=>{if(confirm('Delete this edition and its results?'))run(async()=>{
            await deleteEdition(h.id);if(record?.id===h.id)view(undefined);list(await library())
          })}}>Delete</Button>
        </div>)}
      </div>
    </>}
    {tab==='Results'&&record&&<Results key={record.id} record={record} load={()=>load(record.season.template)}
      next={()=>run(()=>finish(nextEdition(record.season),record.source))}
      replay={()=>run(async()=>{
        if(record.season.results.some(r=>r.games.some(g=>g.legacyDetailsUnavailable))){
          status('Legacy player details unavailable. Saved scores are preserved. Start a new edition to use current squads.')
          return
        }
        const rerun=simulate(record.season.template,record.season.initial)
        if(JSON.stringify(rerun)!==JSON.stringify(record.season))throw new Error('Replay differs from the saved edition. The original is preserved.')
        view({...record,season:rerun});status('Replay matches the saved edition.')
      })}/>}
  </fieldset></ClubProfileProvider>
}
