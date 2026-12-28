import type {ReactNode} from 'react'
import type {Nation} from '../types'

// A nation link is separate from fixture/squad actions. Unresolved historical
// identifiers do not silently resolve to a modern nation with a similar name.
export function NationEntityLink({nation,inspect,children,className=''}:{
  nation?:Nation|null;inspect?:(id:string)=>void;children?:ReactNode;className?:string
}){
  const body=children??nation?.name??'Unknown'
  return nation&&inspect?<button type="button" data-entity-kind="nation" data-entity-id={nation.id}
    className={'text-accent-ink hover:underline [overflow-wrap:anywhere] '+className}
    onClick={event=>{event.stopPropagation();inspect(nation.id)}}>{body}</button>:<span className={className}>{body}</span>
}
