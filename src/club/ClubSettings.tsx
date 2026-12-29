import {useMemo,useState} from 'react'
import {GitBranch,Search} from 'lucide-react'
import {CompetitionLink} from './profiles/context'
import {CompetitionLogo} from '../components/CompetitionLogo'
import {ThemeToggle} from '../components/ThemeToggle'
import {DetailLevel,label} from './Selection'
import {DeveloperElo} from './DeveloperElo'
import type {ClubView} from './calendarView'
import type {Level} from './contract'

export function ClubSettings({timeline:t,fork,change}:{timeline:ClubView;fork:(name:string)=>void;change:(competition:string,level:Level)=>void}){
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState<'all'|Level>('all')
  const [limit,setLimit]=useState(50)
  const [branchName,setBranchName]=useState('')
  const {packs,simulation}=t.snapshot
  const detailed=packs.filter(p=>t.settings[p.competition]==='detailed').length
  const pools=packs.filter(p=>t.settings[p.competition]==='database-only').length
  const filtered=useMemo(()=>packs.filter(p=>{
    const q=query.trim().toLowerCase()
    return (filter==='all'||t.settings[p.competition]===filter)&&
      (p.title.toLowerCase().includes(q)||p.competition.toLowerCase().includes(q))
  }),[packs,t.settings,query,filter])
  return <div className="grid min-w-0 gap-3">
    <section className="fm-panel">
      <div className="fm-header-bar px-4"><h2 className="font-bold">Appearance</h2></div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div><h3 className="font-semibold">Theme and colors</h3><p className="text-xs text-muted">Preferences apply to this browser, not the save.</p></div>
        <div className="flex flex-wrap gap-2"><ThemeToggle/></div>
      </div>
    </section>
    <section className="fm-panel">
      <div className="fm-header-bar px-4"><h2 className="font-bold">Simulation settings</h2></div>
      <div className="grid gap-3 p-3">
        <p className="text-xs text-muted">Lightweight keeps scores, available goalscorers and standings; tactics still affect results. Detailed keeps match reports until the next eligible January archive cleanup (at least one full calendar year old). Switching to Lightweight permanently removes existing reports. Changes save automatically.</p>
        <div className="flex flex-wrap gap-2"><span className="rounded-md bg-inset px-2 py-1 text-xs">{packs.length} competitions</span><span className="rounded-md bg-inset px-2 py-1 text-xs">{detailed} detailed</span><span className="rounded-md bg-inset px-2 py-1 text-xs">{packs.length-detailed-pools} lightweight</span><span className="text-xs">{pools} database-only</span></div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <label className="flex min-w-0 flex-1 basis-44 items-center gap-2"><Search size={16}/><input className="fm-control min-w-0 w-full" type="search" aria-label="Search simulation settings" placeholder="Search competitions" value={query} onChange={e=>{setQuery(e.target.value);setLimit(50)}}/></label>
          <select className="fm-control" aria-label="Filter simulation settings" value={filter} onChange={e=>{setFilter(e.target.value as 'all'|Level);setLimit(50)}}><option value="all">All levels</option><option value="database-only">Database only</option><option value="background">Lightweight</option><option value="detailed">Detailed</option></select>
        </div>
      </div>
      {filtered.slice(0,limit).map(p=><div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-line p-3" key={p.competition} role="group" aria-label={p.title+' · '+p.competition}>
        <span className="flex min-w-0 items-center gap-2"><CompetitionLogo code={p.competition} size={24}/><span className="break-words"><CompetitionLink code={p.competition} label={p.title}/><span className="ml-2 text-xs text-muted">{p.competition}</span></span></span>
        {t.settings[p.competition]==='database-only'?<span className="text-xs text-muted">Database only · fixed at creation</span>:<DetailLevel entry={p} value={t.settings[p.competition]} change={level=>change(p.competition,level)}/> }
      </div>)}
      {!filtered.length&&<p className="p-3 text-sm text-muted" role="status">No competitions match.</p>}
      {filtered.length>limit&&<button className="fm-btn m-3" onClick={()=>setLimit(n=>n+50)}>Show more competitions ({filtered.length-limit})</button>}
    </section>
    <section className="fm-panel">
      <div className="fm-header-bar px-4"><h2 className="font-bold">Timeline</h2></div>
      <div className="grid gap-3 p-3">
        <dl className="grid gap-2 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Mode</dt><dd>{t.calendar?'Club + National':'Clubs'}</dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Start date</dt><dd>{t.combinedStart??simulation?.state.options.historicalCutoff??label(t.start)}</dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Current date</dt><dd>{t.date}</dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted">Save revision</dt><dd>{t.revision}</dd></div>
        </dl>
        <form className="grid gap-2 border-t border-line pt-3" onSubmit={e=>{e.preventDefault();if(branchName.trim())fork(branchName.trim())}}>
          <h3 className="font-semibold">Branch timeline</h3>
          <p className="text-xs text-muted">Create a separate copy without modifying this save.</p>
          <div className="flex flex-wrap gap-2"><input className="fm-control min-w-0 grow" required maxLength={64} aria-label="Branch name" placeholder="Branch name" value={branchName} onChange={e=>setBranchName(e.target.value)}/><button className="fm-btn" disabled={!branchName.trim()}><GitBranch size={16}/>Save as new timeline</button></div>
        </form>
      </div>
    </section>
    {import.meta.env.DEV&&<DeveloperElo packs={packs} state={simulation?.state} eloPolicy={t.eloPolicy}/>}
  </div>
}
