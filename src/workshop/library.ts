import type {Season} from './simulate'
import type {Template} from './schema'

export type Saved = {id:string; updated:number; template:Template}
export type Origin = {label:string; national?:string; club?:string}
type Title = {id:string; name:string; stage:string}
export type RecordLine = {id:string; updated:number; source:Origin; name:string; start:string; trophies:Title[]}
export type Archive = RecordLine & {season:Season}

// The workshop is independent of the two existing save databases. Read
// summaries without deserializing every fixture in a long-running archive.
function open(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('chronicle-pitch-workshop',1)
    req.onupgradeneeded=()=>{
      for(const key of ['templates','history','seasons'])req.result.createObjectStore(key,{keyPath:'id'})
    }
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
async function transaction<T>(stores:string[],write:boolean,task:(tx:IDBTransaction)=>IDBRequest<T>){
  const db=await open()
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(stores,write?'readwrite':'readonly')
      tx.onabort=()=>reject(tx.error??new Error('Could not access the workshop library.'))
      try{
        const req=task(tx)
        tx.oncomplete=()=>resolve(req.result)
      }catch(error){tx.abort();reject(error)}
    })
  }finally{db.close()}
}
export async function library(){
  const templates:Saved[]=await transaction(['templates'],false,tx=>tx.objectStore('templates').getAll())
  const history:RecordLine[]=await transaction(['history'],false,tx=>tx.objectStore('history').getAll())
  return {templates:templates.sort((a,b)=>b.updated-a.updated),history:history.sort((a,b)=>b.updated-a.updated)}
}
export function saveTemplate(template:Template,id:string=crypto.randomUUID()){
  return transaction(['templates'],true,tx=>tx.objectStore('templates').put({id,updated:Date.now(),template}))
}
export function remove(id:string,season:boolean){
  return transaction(season?['history','seasons']:['templates'],true,tx=>{
    if(season)tx.objectStore('seasons').delete(id)
    return tx.objectStore(season?'history':'templates').delete(id)
  })
}
export async function archive(season:Season,source:Origin){
  const {name,start}=season.template
  const trophies=season.results.flatMap(r=>r.champion?[{
    id:r.champion,name:season.final.teams[r.champion].name,stage:season.template.stages.find(s=>s.id===r.id)!.name
  }]:[])
  const summary={id:crypto.randomUUID(),updated:Date.now(),source,name,start,trophies}
  const payload={...summary,season}
  await transaction(['history','seasons'],true,tx=>{
    tx.objectStore('history').add(summary)
    return tx.objectStore('seasons').add(payload)
  })
  return payload
}
export function restore(id:string):Promise<Archive>{
  return transaction(['seasons'],false,tx=>tx.objectStore('seasons').get(id))
}
