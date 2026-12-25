export async function records(seed){
  const request=req=>new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  const opening=indexedDB.open('chronicle_pitch_clubs',1)
  opening.onupgradeneeded=()=>{
    for(const name of ['list','timelines'])opening.result.createObjectStore(name,{keyPath:'id'})
  }
  const db=await request(opening)
  try{
    const tx=db.transaction(['list','timelines'],seed?'readwrite':'readonly')
    const list=tx.objectStore('list'),all=tx.objectStore('timelines')
    if(seed)for(const save of seed){
      const {kind,schema,database,snapshot,...summary}=save
      list.add(summary)
      all.add(save)
    }
    return await Promise.all([request(list.getAll()),request(all.getAll())])
  }finally{db.close()}
}
