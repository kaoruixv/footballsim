import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
  for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:850},acceptDownloads:true})
    const p=await context.newPage()
    await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`)
    await p.getByRole('button',{name:'Clubs',exact:true}).click()
    await p.getByLabel('Search competitions').fill('Arsenal')
    await p.getByRole('button',{name:/^Add ENG\.1 /}).first().click()
    await p.getByLabel('Timeline name').fill('New Elo QA')
    await p.getByRole('button',{name:'Create club timeline'}).click()
    await p.getByText('Saved · Revision 1',{exact:true}).waitFor()
    // Install an authentic preview-shaped legacy backup alongside the new save.
    await p.evaluate(async()=>{
      const db=await new Promise((ok,fail)=>{const r=indexedDB.open('chronicle_pitch_clubs');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
      try{
        await new Promise((ok,fail)=>{
          const tx=db.transaction(['list','timelines'],'readwrite')
          const summaries=tx.objectStore('list'),timelines=tx.objectStore('timelines')
          const r=timelines.getAll()
          r.onsuccess=()=>{
            const t={...r.result[0],id:'legacy-qa',name:'Old Elo QA',eloPolicy:'half-year-v4'}
            timelines.put(t)
            const {kind,schema,database,snapshot,national,...summary}=t
            summaries.put(summary)
          }
          tx.oncomplete=ok;tx.onerror=()=>fail(tx.error)
        })
      }finally{db.close()}
    })
    await p.reload()
    await p.getByRole('button',{name:'Clubs',exact:true}).click()
    await p.getByText('Continue a timeline (1)',{exact:false}).click()
    await p.getByText('Archived (old Elo)',{exact:false}).waitFor()
    assert.equal(await p.getByRole('button',{name:/Old Elo QA/}).count(),0)
    const download=p.waitForEvent('download')
    await p.getByRole('button',{name:'Download backup'}).click()
    const file=await download
    assert.equal(file.suggestedFilename(),'footballsim-club-backup-legacy-qa.json')
    const archived=JSON.parse(await readFile(await file.path(),'utf8'))
    assert.equal(archived.id,'legacy-qa')
    assert.equal(archived.eloPolicy,'half-year-v4')
    assert.equal(archived.name,'Old Elo QA')
    await p.getByRole('button',{name:/New Elo QA/}).click()
    await p.getByText('Saved · Revision 1',{exact:true}).waitFor()
    await context.close()
    console.log(width,'archived backup download and current save reopen passed')
  }
}finally{await browser?.close();await new Promise(ok=>server.httpServer.close(ok))}
