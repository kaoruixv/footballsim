import release from '../src/club/release.json' with {type:'json'}
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Runs inside an isolated Playwright context. Seed once, then take read-only
// snapshots of both complete club stores, including all revision metadata.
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

export async function checkCopies(base,timelines){
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN})
  try{
    for(const width of [320,390,1280]){
      const phone=width<500
      const page=await browser.newPage({viewport:{width,height:850},isMobile:phone,hasTouch:phone})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.setDefaultTimeout(9000)
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
      const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first()
      const hit=name=>phone?button(name).tap():button(name).click()
      await page.goto(base)
      const [index,pack]=await page.evaluate(async version=>Promise.all(['index','core/GIB.1'].map(async file=>{
        const response=await fetch('/clubs/'+version+'/2026-07-01/'+file+'.json')
        if(!response.ok)throw Error(file+' failed')
        return response.json()
      })),release.version)
      assert(index.competitions.some(x=>x.competition==='GIB.1'))
      assert.equal(Object.keys(pack.clubs).length,11)
      const before=await page.evaluate(records,timelines)
      assert.equal(before[1].length,timelines.length)
      await hit('Competition Workshop')
      const source=page.getByRole('combobox',{name:'Club timeline',exact:true})
      const notice=page.locator('.cw-head .cw-copy[role=status][aria-atomic=true]')
      for(const t of [...timelines,timelines[0]]){
        const v=t.snapshot.simulation.state.options.domesticVersion
        const modern=v>=3
        const family=modern?'C4.5.'+(v-2):'C4'
        await source.selectOption(t.id)
        await page.locator('.cw-head').getByText(new RegExp(t.name+' · 2026-07-01')).waitFor()
        if(timelines.length>1 && await notice.innerText()){
          await notice.getByText(/selected timeline uses different rules/).waitFor()
        }
        await hit('Library')
        const copy=button(/^GIB\.1 ·/)
        if(phone)await copy.tap()
        else {
          // Library refresh briefly disables the fieldset. Focusing a disabled
          // button would send Enter to whichever control previously had focus.
          await page.locator('fieldset.cw:enabled').waitFor()
          await copy.press('Enter')
        }
        await notice.getByText('Copied from GIB.1 · 2026-27 · '+family,{exact:true}).waitFor()
        assert.equal((await notice.innerText()).includes('European qualification playoffs and Rock Cup'),modern)
        const total=modern?135:125
        await page.locator('.cw-preview').getByText(total+' fixtures',{exact:true}).waitFor()
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
        await page.getByLabel('Competition name').fill('Gibraltar '+v)
        await hit('Save template')
        await page.getByText('Template saved.').waitFor()
        await hit('Library')
        await hit('Edit')
        await notice.getByText(/official calendar/).waitFor()
        if(phone && !(await button('Export JSON').isVisible()))await hit('Template tools')
        const downloading=page.waitForEvent('download')
        await hit('Export JSON')
        const path=await (await downloading).path()
        const json=JSON.parse(await readFile(path,'utf8'))
        assert.equal(json.copiedFrom.version,t.snapshot.simulation.version)
        assert.equal(json.stages.length,modern?3:2)
        await hit('New template')
        await page.getByText('New draft. Save to keep this template.').waitFor()
        assert.equal(await notice.innerText(),'')
        await page.getByLabel('Import template file').setInputFiles(path)
        await notice.getByText(/official calendar/).waitFor()
        assert.equal((await notice.innerText()).includes('Rock Cup'),modern)
        await hit('Simulate')
        await hit('Replay seed')
        await page.getByText('Replay matches the saved edition.').waitFor()
        assert.deepEqual(await page.evaluate(records),before)
        await hit('Format')
        await hit('Library')
        await hit(/^LTU\.4 ·/)
        await notice.getByText(modern?/head-to-head wins, disciplinary tiebreakers/:/records only/).waitFor()
      }
      await page.reload()
      await hit('Competition Workshop')
      await hit('Library')
      await hit('Edit')
      await notice.getByText('Copied from GIB.1 · 2026-27 · C4',{exact:true}).waitFor()
      await hit('Library')
      await hit('Open edition')
      await hit('Replay seed')
      await page.getByText('Replay matches the saved edition.').waitFor()
      await hit('Back to simulator')
      await hit('Enable club mode')
      for(const t of timelines){
        await hit(new RegExp('^'+t.name+'\\b'))
        const select=page.getByRole('combobox',{name:'Competition',exact:true})
        for(const code of ['GIB.1','LTU.4','LVA.4.central']){
          await select.selectOption(code)
          const legacy=t.snapshot.simulation.state.options.domesticVersion===2
          assert.equal(await button('Next season').isDisabled(),legacy&&code!=='GIB.1')
        }
        await hit('Club timelines')
      }
      assert.deepEqual(await page.evaluate(records),before)
      assert.deepEqual(errors,[])
      await page.context().close()
      console.log(width,'px ·',timelines.length,'source versions, private packs, copy, save, import, replay and unchanged club stores passed')
    }
  }finally{await browser.close()}
}
