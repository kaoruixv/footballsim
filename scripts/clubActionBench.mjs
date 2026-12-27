import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
// Point BENCH_DIST at the production build from 17104590 for the comparison.
const server=await preview({build:{outDir:process.env.BENCH_DIST??'dist'},preview:{host:'127.0.0.1',port:0,strictPort:true}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
try{
  for(const date of ['2026-01-01','2026-07-01'])for(const combined of [false,true]){
    if(process.env.BENCH_CASE&&process.env.BENCH_CASE!==date+(combined?'-combined':'-club'))continue
    const page=await browser.newPage({viewport:{width:1280,height:860}})
    page.setDefaultTimeout(45000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
    await page.addInitScript(()=>{
      const random=crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(19):random(a)
      window.marks=[]
      const mark=name=>window.marks.push([name,Math.round(performance.now()-window.start)])
      window.Worker=class extends Worker{
        constructor(...args){
          super(...args)
          mark('new')
          this.addEventListener('message',({data})=>{
            if(data.saving||data.committed||data.timeline||data.update||data.error)mark(Object.keys(data)[0])
          })
        }
        postMessage(...args){mark('send');super.postMessage(...args);mark('sent')}
      }
      const put=IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put=function(...args){
        if(this.name!=='timelines')return put.apply(this,args)
        mark('put')
        const result=put.apply(this,args)
        mark('queued')
        this.transaction.addEventListener('complete',()=>mark('saved'))
        return result
      }
    })
    const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first()
    const click=name=>button(name).click()
    const saved=n=>page.getByText('Saved · Revision '+n,{exact:true}).waitFor()
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
    await click(combined?'Club + National':'Clubs')
    const start=page.getByLabel('Start date')
    if(combined)await start.fill(date)
    else await start.selectOption(date)
    await page.getByLabel('Search competitions').fill('ENG.1')
    await click(/^Add ENG\.1 /)
    await page.getByLabel('Timeline name').fill('Performance')
    await click(combined?'Create Club + National timeline':'Create club timeline')
    let revision=1
    await saved(revision)
    if(!combined){await click('Start simulation');await saved(++revision)}
    if(combined)await click('Club competitions')
    await page.getByLabel('Competition',{exact:true}).selectOption('ENG.1')
    const nav=page.getByRole('navigation',{name:'Competition views'})
    let workers=0
    for(const action of ['Play next round','Play match']){
      const samples=[]
      await nav.getByRole('button',{name:action==='Play match'?'Matches':'Overview',exact:true}).click()
      if(action==='Play match')await page.getByLabel('Match filter').selectOption('upcoming')
      for(let i=0;i<4;i++){
        const result=await button(action).evaluate(async(el,revision)=>{
          await new Promise(requestAnimationFrame)
          window.marks=[]
          window.start=performance.now()
          el.click()
          const done=()=>document.body.textContent.includes('Saved · Revision '+revision)&&!document.body.textContent.includes('Updating timeline…')
          await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(new Error(document.querySelector('[role=alert]')?.textContent??'Save timeout')),30000)
            const observer=new MutationObserver(()=>{if(done()){observer.disconnect();clearTimeout(timer);resolve()}})
            observer.observe(document.body,{subtree:true,childList:true,characterData:true})
            if(done()){observer.disconnect();clearTimeout(timer);resolve()}
          })
          const ready=Math.round(performance.now()-window.start)
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
          return {ready,frames:Math.round(performance.now()-window.start),marks:window.marks}
        },++revision)
        workers+=result.marks.filter(([name])=>name==='new').length
        samples.push(result)
        console.log(date,combined,action,i,JSON.stringify(result))
      }
      // January opens in a partially recorded round. Exclude that action
      // from full-matchday timings and treat the first July round identically.
      const times=samples.slice(action==='Play match'?0:1).map(x=>x.ready).sort((a,b)=>a-b)
      const median=(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2
      console.log(date,combined,action,'ms',median,times)
    }
    assert.deepEqual(errors,[])
    const summary=await page.evaluate(async()=>{
      const read=req=>new Promise((resolve,reject)=>{
        req.onsuccess=()=>resolve(req.result)
        req.onerror=()=>reject(req.error)
      })
      const db=await read(indexedDB.open('chronicle_pitch_clubs'))
      try{
        const [t]=await read(db.transaction('timelines').objectStore('timelines').getAll())
        const {editions,played,ratingHistory,kickoffWindows}=t.snapshot.simulation.state
        const serialized=JSON.stringify({editions,played,ratingHistory,kickoffWindows})
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized))
        return {seed:t.seed,revision:t.revision,date:t.date,count:editions.length,played:played.length,
          outside:played.filter(k=>!k.startsWith('ENG.1/')),hash:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')}
      }finally{db.close()}
    })
    console.log(date,combined,'final',JSON.stringify(summary))
    assert.equal(summary.seed,19)
    assert.equal(summary.revision,revision)
    assert.equal(summary.date,date)
    assert.deepEqual(summary.outside,[])
    // Full saved editions, explicit IDs, Elo and kickoff history on 1.4.1.
    assert.equal(summary.played,date==='2026-01-01'?38:44)
    const january=combined?'31d4dd45ad0eea31047d9183d501f5844016290edc5734c72a06444ae80dd2fb':
      '7bc1b8e556daec8192cb3ec72e23e02def3dd7692f6794c8ecaee9ded633735e'
    assert.equal(summary.hash,date==='2026-01-01'?january:'232533ffd56191f1abdd5acc4e6fed1480a3dc8eded2a59da0abfef3305c539e')
    console.log(date,combined,'workers during play',workers)
    if(!process.env.BENCH_DIST){
      assert.equal(workers,0)
      // Simulate a second tab committing before the warm worker can write.
      await page.evaluate(async()=>{
        const db=await new Promise((resolve,reject)=>{
          const req=indexedDB.open('chronicle_pitch_clubs')
          req.onsuccess=()=>resolve(req.result)
          req.onerror=()=>reject(req.error)
        })
        try{
          await new Promise((resolve,reject)=>{
            const tx=db.transaction(['timelines','list'],'readwrite')
            for(const name of ['timelines','list']){
              const store=tx.objectStore(name)
              const request=store.getAll()
              request.onsuccess=()=>{
                const [row]=request.result
                store.put({...row,revision:row.revision+1})
              }
            }
            tx.oncomplete=resolve
            tx.onabort=()=>reject(tx.error)
          })
        }finally{db.close()}
      })
      await click('Play match')
      await page.getByRole('alert').filter({hasText:/changed in another tab/}).waitFor()
      await saved(revision)
    }
    await page.close()
  }
}finally{await browser.close();server.httpServer.close()}
