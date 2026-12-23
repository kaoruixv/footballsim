import {type ReactNode} from 'react'
import type {Template} from './schema'

export type Editor={t:Template; edit:(update:(draft:Template)=>void)=>void; advanced:boolean}
export function Num({label,value,set,min=0,max=128}:{label:string;value:number;set:(n:number)=>void;min?:number;max?:number}){
  return <label>{label}<input className="fm-control" type="number" value={value} min={min} max={max}
    onFocus={e=>e.target.select()} onChange={e=>set(Number(e.target.value))}/></label>
}
export function Choice<T extends string>({label,value,set,options}:{label:string;value:T;set:(v:T)=>void;options:Record<T,string>}){
  return <label>{label}<select className="fm-control" value={value} onChange={e=>set(e.target.value as T)}>
    {Object.keys(options).map(k=><option key={k} value={k}>{options[k as T]}</option>)}</select></label>
}
export function Tick({label,value,set}:{label:string;value:boolean;set:(v:boolean)=>void}){
  return <label className="cw-check"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>
}
export function Button({children,onClick,primary=false,disabled=false,title}:{children:ReactNode;onClick:()=>void;primary?:boolean;disabled?:boolean;title?:string}){
  return <button type="button" aria-label={title} className={'fm-btn'+(primary?' fm-btn-primary':'')} onClick={onClick} disabled={disabled} title={title}>{children}</button>
}
