import {useId,useLayoutEffect,useRef,useState} from 'react'
import type {Step} from './plan'
import {kinds,type Stage,type Template} from './schema'

type Props={t:Template;steps:Step[];current:Stage;select:(id:string)=>void;labels:Record<string,string>}

// Keep the buttons in document order for keyboard navigation. Connect their
// measured bounds so the paths follow wrapping, zoom and narrow viewports.
export function Flow({t,steps,current,select,labels}:Props){
  const ref=useRef<HTMLDivElement>(null)
  const marker=useId().replaceAll(':','')
  const [lines,setLines]=useState<{d:string;active:boolean}[]>([])
  useLayoutEffect(()=>{
    const root=ref.current!
    const buttons=[...root.querySelectorAll('button')]
    function layout(){
      const base=root.getBoundingClientRect()
      const boxes=new Map(buttons.map(b=>[b.dataset.stage!,b.getBoundingClientRect()]))
      const paths=[]
      for(const s of t.stages){
        const to=boxes.get(s.id)!
        for(const from of new Set(s.paths.map(p=>p.from))){
          const start=boxes.get(from)
          if(!start||start.bottom>=to.top)continue
          const x=start.left+start.width/2-base.left,y=start.bottom-base.top
          const a=to.left+to.width/2-base.left,b=to.top-base.top-4
          // Long edges use the outer margin, clear of intermediate stages.
          const d=b-y>42?'M '+x+' '+y+' v 10 H 6 V '+(b-10)+' H '+a+' V '+b:
            'M '+x+' '+y+' C '+x+' '+b+' '+a+' '+y+' '+a+' '+b
          paths.push({d,active:current.id===s.id||current.id===from})
        }
      }
      setLines(paths)
    }
    const observer=new ResizeObserver(layout)
    observer.observe(root)
    buttons.forEach(b=>observer.observe(b))
    layout()
    return ()=>observer.disconnect()
  },[t,current,steps])
  const depth=new Map<string,number>()
  const levels:Stage[][]=[]
  for(const x of steps.length?steps.map(info=>info.stage):t.stages){
    const level=steps.length?Math.max(0,...x.paths.map(p=>(depth.get(p.from)??0)+1)):0
    depth.set(x.id,level)
    ;(levels[level]??=[]).push(x)
  }
  return <div ref={ref} className="cw-diagram">
    <svg aria-hidden="true">
      <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0 0L10 5L0 10Z" fill="var(--color-accent-ink)"/>
      </marker></defs>
      {lines.map(({d,active},i)=><path key={i} d={d} fill="none" stroke="var(--color-accent-ink)" opacity={active?1:.45}
        strokeWidth={1.6} markerEnd={'url(#'+marker+')'}/>)}
    </svg>
    {levels.map((row,i)=><div key={i} className="cw-flow">
      {row.map(x=>{
        const info=steps.find(y=>y.stage===x)
        const count=t.teams.filter(e=>e.entry===x.id).length
        return <button key={x.id} type="button" data-stage={x.id} aria-pressed={x===current} onClick={()=>select(x.id)}>
          <span>{count>0&&<small>{count} direct entries</small>}
            {x.paths.map((p,j)=><small key={j}>↳ {labels[p.from]}{p.group?' · Group '+p.group:''} · #{p.rank}{p.rank!==p.through?'–'+p.through:''}{p.skip?' · skip '+p.skip:''}{p.take?' · take '+p.take:''}</small>)}</span>
          <strong>{x.name}</strong>
          <span>{kinds[x.kind]}{info?' · '+info.size+' teams · '+info.matches+' games':''}</span>
          {info&&<span>{info.start} → {info.end}</span>}
        </button>
      })}
    </div>)}
  </div>
}
