// Run on each production build with BENCH_DIST pointing at its dist directory.
// Use the same seed and compare the saved content at every action boundary.
// Supply the baseline JSON lines via BENCH_REFERENCE for cross-build checks.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {preview} from 'vite'
import {performance} from 'node:perf_hooks'
const reference=new Map()
if(process.env.BENCH_REFERENCE){
  const rows=await readFile(process.env.BENCH_REFERENCE,'utf8')
  for(const line of rows.trim().split(/\r?\n/)){
    const {date,hash}=JSON.parse(line)
    if(reference.has(date))assert.deepEqual(hash,reference.get(date))
    reference.set(date,hash)
  }
}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await preview({build:{outDir:process.env.BENCH_DIST??'dist'},preview:{host:'127.0.0.1',port:0,strictPort:true}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
const url='http://127.0.0.1:'+server.httpServer.address().port+'/'
const prior=new Map()
try{
  for(let sample=1;sample<=Number(process.env.SAMPLES??3);sample++)for(const date of ['2026-01-01','2026-07-01']){
    const page=await browser.newPage({viewport:{width:1280,height:860}})
    const cdp=await page.context().newCDPSession(page)
    page.setDefaultTimeout(60000)
    const errors=[],cores=[],slices=[]
    let workers=0
    page.on('pageerror',e=>errors.push(e.message))
    page.on('worker',()=>workers++)
    page.on('request',req=>{
      const path=new URL(req.url()).pathname
      if(path.includes('/core/'))cores.push(path)
      if(path.includes('/slices/'))slices.push(path)
    })
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.addInitScript(()=>{
      const random=crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(19):random(a)
    })
    const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first()
    const click=name=>button(name).click()
    const ms={},heap={},hash={},workerCount={}
    async function time(key,fn){
      const start=performance.now()
      await fn()
      ms[key]=Math.round(performance.now()-start)
      workerCount[key]=workers
    }
    async function memory(key){
      await cdp.send('HeapProfiler.collectGarbage')
      heap[key]=Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize/1024)
    }
    async function snapshot(key){
      hash[key]=await page.evaluate(async()=>{
        const request=req=>new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})
        const db=await request(indexedDB.open('chronicle_pitch_clubs'))
        try{
          const [{id,saved,...timeline}]=await request(db.transaction('timelines').objectStore('timelines').getAll())
          if(timeline.seed!==19)throw Error('Unexpected seed')
          const bytes=new TextEncoder().encode(JSON.stringify(timeline))
          const digest=await crypto.subtle.digest('SHA-256',bytes)
          return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
        }finally{db.close()}
      })
    }
    async function action(key,name,revision){
      const el=button(name)
      await el.waitFor()
      ms[key]=await el.evaluate((element,revision)=>new Promise((resolve,reject)=>{
        const observer=new MutationObserver(()=>{
          const alert=document.querySelector('main > [role=alert]')
          if(alert)reject(Error(alert.textContent))
          else if(!document.querySelector('.club-shell:enabled')||document.querySelector('.timeline-tools [role=status]')?.textContent!=='Saved · Revision '+revision)return
          observer.disconnect()
          clearTimeout(timer)
          resolve(Math.round(performance.now()-start))
        })
        const timer=setTimeout(()=>reject(Error('No revision '+revision)),120000)
        observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled']})
        const start=performance.now()
        element.click()
      }),revision)
      workerCount[key]=workers
    }
    await time('startup',async()=>{
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.getByRole('navigation',{name:'Game mode'}).waitFor()
    })
    await time('clubs',async()=>{
      await click('Clubs')
      await page.getByText(/303 of 303/).waitFor()
    })
    assert.equal(cores.length,0)
    await page.getByLabel('Start date').selectOption(date)
    await page.getByLabel('Search competitions').fill('ENG.1')
    await click(/^Add ENG\.1 /)
    await page.getByLabel('Timeline name').fill('Lifecycle')
    await action('preview','Create club timeline',1)
    await action('begin','Start simulation',2)
    await snapshot('initial')
    await memory('initial')
    await click('Club timelines')
    await page.getByText(/^Continue a timeline/).click()
    await action('open',/^Lifecycle/,2)
    await memory('open')
    await page.getByLabel('Competition',{exact:true}).selectOption('ENG.1')
    await click('Matches')
    await page.getByLabel('Match filter').selectOption('upcoming')
    await action('single','Play match',3)
    await click('Overview')
    await action('round','Play next round',4)
    await snapshot('explicit')
    await action('matchday',/^Play next matchday/,5)
    await snapshot('day')
    await action('season','+1 Season',6)
    await snapshot('season')
    await memory('season')
    await click('Club timelines')
    await page.getByText(/^Continue a timeline/).click()
    await action('reopen',/^Lifecycle/,6)
    await memory('reopen')
    assert.deepEqual(errors,[])
    if(process.env.BENCH_REFERENCE)assert.deepEqual(hash,reference.get(date),'Save mismatch for '+date)
    if(prior.has(date))assert.deepEqual(hash,prior.get(date))
    prior.set(date,hash)
    console.log(JSON.stringify({date,sample,ms,heap,hash,workerCount,cores:cores.length,unique:new Set(cores).size,slices:slices.length}))
    await page.close()
  }
}finally{await browser.close();server.httpServer.close()}
