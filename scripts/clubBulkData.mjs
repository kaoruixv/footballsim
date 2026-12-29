import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'

// A transport-only aggregate of existing release files. No alternate source,
// no generated results, and no new data enters the public artifact.
export function clubBulkData(root,start,kind){
  if(!['2026-01-01','2026-07-01'].includes(start)||!['core','slices'].includes(kind))throw Error('Invalid bulk data request')
  const dir=kind==='core'?join(root,start,'core'):join(root,'slices',start)
  const entries=readdirSync(dir).filter(name=>name.endsWith('.json')).sort().map(name=>{
    const key=name.slice(0,-5),raw=readFileSync(join(dir,name),'utf8')
    const data=JSON.parse(raw)
    if(data.start!==start||(kind==='core'?data.competition:data.key)!==key)throw Error('Bulk member identity mismatch: '+name)
    return [key,data]
  })
  if(kind==='slices'){
    const rosterById=new Map(),serialized=new Map(),members=[]
    let conflict=false
    for(const [key,data] of entries){
      const ids=Object.keys(data.rosters)
      for(const id of ids){
        const signature=JSON.stringify(data.rosters[id])
        if(serialized.has(id)&&serialized.get(id)!==signature)conflict=true
        serialized.set(id,signature);rosterById.set(id,data.rosters[id])
      }
      members.push([key,ids])
    }
    // Cup and league slices normally share identical dated rosters. If a
    // later release legitimately differs, retain its exact per-slice values.
    if(!conflict)return JSON.stringify({start,kind,format:'rosters-v1',entries:Object.fromEntries(members),rosters:Object.fromEntries(rosterById)})
  }
  return JSON.stringify({start,kind,entries:Object.fromEntries(entries)})
}
