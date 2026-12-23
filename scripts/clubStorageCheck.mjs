import assert from 'node:assert/strict';

// Minimal transaction double for the no-browser test runner. Real IndexedDB
// and page reloads are covered separately in clubBrowser.mjs.
export async function checkStore(api, first, second) {
  const stores=new Map();
  function request(value,after){
    const req={result:structuredClone(value)};
    queueMicrotask(()=>{req.onsuccess();after?.()});
    return req;
  }
  const db={
    close(){},
    createObjectStore(name){stores.set(name,new Map())},
    transaction(names){
      const pending=[];
      let aborted=false;
      const tx={
        objectStore(name){
          assert([names].flat().includes(name));
          const store=stores.get(name);
          return {
            put(value){pending.push(()=>store.set(value.id,structuredClone(value)))},
            getAll(){return request([...store.values()])},
            get(key){return request(store.get(key),()=>{
              if(aborted) return tx.onabort();
              pending.forEach(write=>write());
              tx.oncomplete?.();
            })},
          };
        },
        abort(){aborted=true},
      };
      return tx;
    },
  };
  const old=globalThis.indexedDB;
  globalThis.indexedDB={open(name,version){
    assert.equal(name,'chronicle_pitch_clubs');
    assert.equal(version,1);
    const req={result:db};
    queueMicrotask(()=>{if(!stores.size)req.onupgradeneeded();req.onsuccess()});
    return req;
  }};
  try {
    assert.deepEqual(await api.list(),[]);
    const a=await api.commit(first);
    const b=await api.commit(second);
    const changed=await api.commit(api.change(a,{type:'level',competition:'ENG.1',level:'detailed'}));
    await assert.rejects(api.commit(a),/another tab/);
    const fork=await api.commit(api.branch(changed,'Alternate'));
    assert.equal(fork.revision,1);
    assert.deepEqual(fork.parent,{id:a.id,revision:2});
    const rows=await api.list();
    assert.equal(rows.length,3);
    assert(rows.every(row=>!('snapshot' in row)));
    for(const t of [changed,b,fork]) assert.deepEqual(await api.resume(t.id),t);
    await assert.rejects(api.resume('absent'));
    console.log('Club storage contract, isolated branches, revision conflicts and resume passed');
  } finally {
    if(old) globalThis.indexedDB=old;
    else delete globalThis.indexedDB;
  }
}
