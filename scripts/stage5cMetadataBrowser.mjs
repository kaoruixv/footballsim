import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {preview} from 'vite'
import {records} from './stage5cCopyBrowser.mjs'

// Called in a fresh browser context only. The real stored records predate
// the compatibility reader, so never route them through its write adapter.
async function workshop(seed){
  const stores=['templates','history','seasons']
  const request=r=>new Promise((ok,fail)=>{
    r.onsuccess=()=>ok(r.result)
    r.onerror=()=>fail(r.error)
  })
  const opening=indexedDB.open('chronicle-pitch-workshop',1)
  opening.onupgradeneeded=()=>{
    for(const store of stores)opening.result.createObjectStore(store,{keyPath:'id'})
  }
  const db=await request(opening)
  try{
    const tx=db.transaction(stores,seed?'readwrite':'readonly')
    if(seed)for(const {id,source,season} of seed){
      const {template}=season
      const summary={id,updated:1,source:{club:source.id,label:source.name},name:id,start:template.start,
        trophies:season.results.filter(r=>r.champion).map(r=>({
          id:r.champion,name:season.final.teams[r.champion].name,stage:template.stages.find(s=>s.id===r.id).name
        }))}
      tx.objectStore('templates').add({id,updated:1,template})
      tx.objectStore('history').add(summary)
      tx.objectStore('seasons').add({...summary,season})
    }
    return await Promise.all(stores.map(store=>request(tx.objectStore(store).getAll())))
  }finally{db.close()}
}

export async function checkMetadata(fixtures,integration,replay){
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
  const server=await preview({mode:'private',preview:{host:'127.0.0.1',port:8794,strictPort:true}})
  let browser
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN})
    for(const width of [320,1280]){
      const phone=width===320
      const page=await browser.newPage({viewport:{width,height:850},isMobile:phone,hasTouch:phone})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.setDefaultTimeout(9000)
      await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
      const hit=(name,root=page)=>root.getByRole('button',{name,exact:true}).first().click()
      const file=page.getByLabel('Import template file')
      const notice=page.locator('.cw-head .cw-copy')
      await page.goto('http://127.0.0.1:8794/')
      const sources=await page.evaluate(records,fixtures.map(x=>x.source))
      const original=await page.evaluate(workshop,fixtures)
      await page.reload()
      await hit('Competition Workshop')
      for(const {id,season} of fixtures){
        const old=!!season.template.clubCopy
        const expected=old?'GIB.1 · 2026-27 · C4':'National League · C4.5.3'
        const row=page.locator('.cw-file').filter({hasText:id})
        await hit('Library')
        await hit('Open edition',row)
        await page.getByText('Copied from '+expected,{exact:true}).waitFor()
        await hit('Replay seed')
        await page.getByText('Replay matches the saved edition.').waitFor()
        await hit('Library')
        await hit('Edit',row)
        await notice.getByText('Copied from '+expected,{exact:true}).waitFor()
        // Both editions have the same eleven participants. Use a locally
        // supported club save for new runs. Archive replay needs no club save.
        await page.getByRole('combobox',{name:'Club timeline',exact:true}).selectOption(fixtures[0].source.id)
        await page.locator('.cw-preview').getByText((old?125:135)+' fixtures',{exact:true}).waitFor()
        if(phone&&!await page.getByRole('button',{name:'Export JSON'}).isVisible())await hit('Template tools')
        const downloading=page.waitForEvent('download')
        await hit('Export JSON')
        const exported=await readFile(await (await downloading).path(),'utf8')
        const parsed=integration.importTemplate(exported,season.initial.teams)
        assert(parsed.copiedFrom && !parsed.clubCopy)
        if(!old)assert.deepEqual(parsed.copiedFrom,season.template.copiedFrom)
        await file.setInputFiles({name:'original.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(season.template))})
        await page.getByText('New draft. Save to keep this template.').waitFor()
        await notice.getByText('Copied from '+expected,{exact:true}).waitFor()
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
        await page.getByLabel('Competition name').fill('New '+(old?'A':'B'))
        await hit('Simulate')
        await hit('Replay seed')
        await page.getByText('Replay matches the saved edition.').waitFor()
        await hit('Format')
        await hit('Save template')
        await page.getByText('Template saved.').waitFor()
      }
      await page.reload()
      const after=await page.evaluate(workshop)
      for(const [i,rows] of original.entries()){
        assert.equal(after[i].length,4)
        for(const entry of rows)assert.deepEqual(after[i].find(r=>r.id===entry.id),entry)
      }
      for(const {template} of after[0].filter(x=>x.updated!==1)){
        integration.importTemplate(JSON.stringify(template),fixtures[0].season.initial.teams)
      }
      for(const row of after[2].filter(x=>x.updated!==1))replay(integration,row.season)
      assert.deepEqual(await page.evaluate(records),sources)
      assert.deepEqual(errors,[])
      await page.context().close()
      console.log(width,'px · original IndexedDB records and both club saves unchanged, new downloads, templates and archives accepted by C0.7')
    }
  }finally{await browser?.close();server.httpServer.close()}
}
