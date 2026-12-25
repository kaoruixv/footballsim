import {simulate,type Season} from './simulate'
import {sharedTemplate,type Template} from './schema'

export type Saved = {id:string; updated:number; template:Template}
export type Origin = {label:string; national?:string}
type Title = {id:string; name:string; stage:string}
export type RecordLine = {id:string; updated:number; source:Origin; name:string; start:string; trophies:Title[]}
export type Archive = RecordLine & {season:Season}

// The workshop is independent of the timeline database. Read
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
  const history=await summaries()
  return {templates:templates.filter(row=>row.template.teams.every(e=>e.id.startsWith("n:"))).sort((a,b)=>b.updated-a.updated),history:history.sort((a,b)=>b.updated-a.updated)}
}
export async function summaries():Promise<RecordLine[]>{
  const rows:RecordLine[]=await transaction(['history'],false,tx=>tx.objectStore('history').getAll())
  return rows.filter(row=>!('club' in row.source && row.source.club))
}

// Check the version in the same write transaction. An old tab cannot
// replace someone else's edits or recreate a deleted template.
export async function saveTemplate(template:Template,previous?:Saved):Promise<Saved>{
  const next={id:previous?.id??crypto.randomUUID(),updated:Math.max(Date.now(),(previous?.updated??0)+1),template:sharedTemplate(template)}
  if(previous)await replace(previous,next)
  else await transaction(['templates'],true,tx=>tx.objectStore('templates').add(next))
  return next
}
async function replace(previous:Saved,next?:Saved){
  const db=await open()
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('templates','readwrite')
      const store=tx.objectStore('templates')
      const read=store.get(previous.id)
      tx.onabort=()=>reject(tx.error??new Error('This template changed in another tab. Duplicate your draft or reopen it from Library.'))
      tx.oncomplete=()=>resolve()
      read.onsuccess=()=>{
        if(read.result?.updated!==previous.updated){tx.abort();return}
        if(next)store.put(next)
        else store.delete(previous.id)
      }
    })
  }finally{db.close()}
}
export const deleteTemplate=(saved:Saved)=>replace(saved)
export function deleteEdition(id:string){
  return transaction(['history','seasons'],true,tx=>{
    tx.objectStore('seasons').delete(id)
    return tx.objectStore('history').delete(id)
  })
}
export async function archive(season:Season,source:Origin){
  const {name,start}=season.template
  const trophies=season.results.flatMap(r=>r.champion?[{
    id:r.champion,name:season.final.teams[r.champion].name,stage:season.template.stages.find(s=>s.id===r.id)!.name
  }]:[])
  const summary={id:crypto.randomUUID(),updated:Date.now(),source,name,start,trophies}
  const payload={...summary,season:{...season,template:sharedTemplate(season.template)}}
  await transaction(['history','seasons'],true,tx=>{
    tx.objectStore('history').add(summary)
    return tx.objectStore('seasons').add(payload)
  })
  return payload
}
export async function restore(id:string):Promise<Archive>{
  const record=await transaction<Archive>(['seasons'],false,tx=>tx.objectStore('seasons').get(id))
  if(!record)return record
  return reviewArchive(record)
}
export function reviewArchive(record:Archive){
  if(!record.season.template.teams.some(team=>team.id.startsWith('n:')))return record
  record=structuredClone(record)
  const season=record.season
  for(const context of [season.initial,season.final]){
    for(const [id,input] of Object.entries(context.plans)){
      if(id.startsWith('n:'))input.roster=[]
    }
  }
  // Re-run the versioned inputs to verify full reports, including awards,
  // substitutions and cards. Never replace a recorded score or a saved row.
  let reports:Map<string,string>|undefined
  if(season.initial.national){
    try{
      const replay=simulate(season.template,season.initial)
      reports=new Map(replay.results.flatMap(r=>r.games.map(g=>[g.id,JSON.stringify(g.players)] as const)))
    }catch{ /* The archived rule set may no longer be reproducible. */ }
  }
  for(const result of season.results)for(const game of result.games){
    if(!game.players||Number(game.date.slice(0,4))>=2031)continue
    if(![game.home,game.away].some(id=>id.startsWith('n:')))continue
    if(reports?.get(game.id)!==JSON.stringify(game.players)){
      delete game.players
      game.legacyDetailsUnavailable=true
    }
  }
  return record
}
