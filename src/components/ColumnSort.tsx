import {useState,type ReactNode} from 'react'
import {helpHint} from './FeatureHelp'

type Value=string|number|null|undefined
export type SortSelection={column:number;direction:'ascending'|'descending'}
type Key<T>=(row:T,index:number)=>Value
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})

// Sort a display copy, never the authoritative competition or ranking order.
// Unknown values stay last in either direction; ties retain the original rank.
export function sortedRows<T>(rows:readonly T[],keys:readonly Key<T>[],sort?:SortSelection){
  const indexed=rows.map((row,index)=>({row,index}))
  const key=sort&&keys[sort.column]
  if(!sort||!key)return indexed
  return indexed.map(entry=>({...entry,value:key(entry.row,entry.index)})).sort((a,b)=>{
    const av=a.value,bv=b.value
    const missing=(v:Value)=>v==null||typeof v==='number'&&Number.isNaN(v)
    if(missing(av)||missing(bv))return Number(missing(av))-Number(missing(bv))||a.index-b.index
    const cmp=typeof av==='number'&&typeof bv==='number'?(av===bv?0:av<bv?-1:1):collator.compare(String(av),String(bv))
    return (sort.direction==='ascending'?cmp:-cmp)||a.index-b.index
  })
}

export function useColumnSort<T>(rows:readonly T[],keys:readonly Key<T>[]){
  const [sort,setSort]=useState<SortSelection>()
  const active=sort&&keys[sort.column]?sort:undefined
  const header=(label:ReactNode,column:number,className?:string,first?:SortSelection['direction'])=>{
    const current=active?.column===column?active.direction:undefined
    const name=typeof label==='string'?label:undefined
    const toggle=()=>{
      let sample:Value
      for(let i=0;i<rows.length&&sample==null;i++)sample=keys[column]?.(rows[i],i)
      const initial=first??(typeof sample==='number'?'descending':'ascending')
      setSort(current===initial?{column,direction:initial==='ascending'?'descending':'ascending'}:current?undefined:{column,direction:initial})
    }
    return <th key={column} scope="col" className={className} aria-sort={current}>
      <button type="button" className="inline-flex max-w-full items-center gap-1 text-inherit hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        aria-label={name} data-hint={name?helpHint(name):undefined} title="Sort column; click again to reverse, again to restore default order" onClick={toggle}>
        {label}<span aria-hidden="true" className={current?'text-accent-ink':'opacity-40'}>{current==='ascending'?'↑':current==='descending'?'↓':'↕'}</span>
      </button>
    </th>
  }
  return {ordered:sortedRows(rows,keys,active),header,active,reset:()=>setSort(undefined)}
}

// Useful for independently sorted tables inside a list of groups or editions.
export function ColumnSorting<T>({rows,keys,children}:{rows:readonly T[];keys:readonly Key<T>[];children:(sort:ReturnType<typeof useColumnSort<T>>)=>ReactNode}){
  return <>{children(useColumnSort(rows,keys))}</>
}
