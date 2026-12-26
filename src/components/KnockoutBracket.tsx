import {Fragment,type ReactNode} from 'react'

export function BracketPanel({children}:{children:ReactNode}){
  return <div className="bracket-panel max-h-[78vh] overflow-auto rounded-lg border border-line bg-surface p-3">
    <div className="bracket-rounds">{children}</div>
  </div>
}

export function BracketRound({label,children}:{label:string;children:ReactNode}){
  return <div className="bracket-round min-w-0">
    <div className="mb-2.5 border-b border-line pb-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-muted">{label}</div>
    <div className="flex flex-1 flex-col justify-around gap-3">{children}</div>
  </div>
}

type Side={team:ReactNode;score?:number|null;penalty?:number|null;won?:boolean}
type Game={
  id:string;home:Side;away:Side;open?:()=>void;date?:string;decision?:ReactNode;goals?:ReactNode
}
export function BracketTieCard({legs,summary,final}:{legs:Game[];summary?:ReactNode;final?:boolean}){
  return <div className={`overflow-hidden rounded-md border bg-inset ${final?'border-amber-500/60':'border-line'}`}>
    {summary&&<div className="flex flex-wrap items-center gap-x-2 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-ink">{summary}</div>}
    {legs.map((leg,i)=><button key={leg.id} disabled={!leg.open} onClick={leg.open}
      className="block w-full border-line px-3 py-2 text-left text-xs not-first:border-t enabled:hover:bg-raised focus-visible:-outline-offset-2 disabled:cursor-default disabled:opacity-60">
      <span className="mb-1 flex justify-between text-[11px] text-muted"><span>Leg {i+1}</span>{leg.date}</span>
      <span className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-heading">
        {[leg.home,leg.away].map((side,index)=><Fragment key={index}>
          {index===1&&<strong className="min-w-12 text-center text-sm tabular-nums">
            {leg.home.score!=null?`${leg.home.score}–${leg.away.score}`:'vs'}
          </strong>}
          <span className={`flex items-center gap-1.5 wrap-anywhere ${index?'flex-row-reverse text-right':''}`}>{side.team}</span>
        </Fragment>)}
      </span>
      {leg.decision&&<span className="mt-1 block text-center text-[11px] text-amber-ink">{leg.decision}</span>}
      {leg.goals}
    </button>)}
  </div>
}

export function BracketCard({game,final,upset,heading}:{game:Game;final?:boolean;upset?:boolean;heading?:ReactNode}){
  return <button onClick={game.open} disabled={!game.open}
    className={`w-full overflow-hidden rounded-md border text-left transition ${final
      ?'border-amber-500/60 bg-surface hover:border-amber-400'
      :upset?'border-amber-500/40 bg-inset hover:border-amber-400'
      :'border-line bg-inset hover:border-accent'} disabled:cursor-default disabled:opacity-60`}>
    {heading&&<div className="px-2.5 py-1 text-[10px] text-muted">{heading}</div>}
    {[game.home,game.away].map((side,i)=><div key={i}
      className={`flex items-center justify-between border-line px-2.5 py-1.5 text-xs ${i?'':'border-b'} ${side.won?'bg-emerald-500/10 font-bold text-heading':'text-ink'}`}>
      <span className="flex items-center gap-1.5 truncate">{side.team}</span>
      <span className="ml-2 font-mono-num font-bold">{side.score??'–'}
        {side.penalty!=null&&<span className="ml-1 text-[10px] text-amber-ink">({side.penalty})</span>}
      </span>
    </div>)}
    {game.decision&&<div className="px-2.5 py-1 text-[10px] text-amber-ink">{game.decision}</div>}
    {game.goals}
  </button>
}
