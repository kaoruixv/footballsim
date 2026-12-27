import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
async function readSave(page,name){
  return page.evaluate(async name=>{
    const read=request=>new Promise((resolve,reject)=>{
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    const db=await read(indexedDB.open('chronicle_pitch_clubs'));
    try {
      const saves=await read(db.transaction('timelines').objectStore('timelines').getAll());
      const timeline=saves.find(save=>save.name===name);
      if(!timeline)throw new Error('Missing save '+name)
      return {
        start:timeline.start, settings:timeline.settings, combined:timeline.combinedStart,
        packs:timeline.snapshot.packs.map(pack=>pack.competition),
        europe:timeline.snapshot.simulation?.state.editions.filter(e=>e.competition.startsWith('UEFA.'))
          .map(e=>({code:e.competition,season:e.season,qualifying:e.fixtures.some(f=>f.stage.startsWith('Q'))}))
      }
    }finally{db.close()}
  },name)
}
let browser
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
  const bundle=['UEFA.cl','UEFA.el','UEFA.co'].sort()
  for(const [width,shared,date] of [[320,false,'2026-01-01'],[1280,true,'2026-07-01']]){
    const context=await browser.newContext({viewport:{width,height:860},isMobile:width<600,hasTouch:width<600})
    try{
      const p=await context.newPage()
      p.setDefaultTimeout(15000)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
      const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
      const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow')
      await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
      const mode=p.getByRole('navigation',{name:'Game mode'})
      await mode.getByRole('button',{name:shared?'Club + National':'Clubs',exact:true}).click()
      await click('Tutorial')
      const guide=p.getByRole('dialog',{name:'Tutorial'})
      await guide.getByText('Choose your leagues').waitFor()
      await click('Next')
      await guide.getByText('Find a competition').waitFor()
      await p.keyboard.press('Escape')
      await guide.waitFor({state:'hidden'})
      const start=p.getByLabel('Start date')
      if(shared)await start.fill(date)
      else await start.selectOption(date)
      const search=p.getByLabel('Search competitions')
      const count=n=>p.getByText('Selected competitions · '+n,{exact:true}).waitFor()
      const england=p.locator('#competitions-ENG')
      await england.locator('[data-competition="ENG.1"]').waitFor()
      const order=await england.locator('[data-competition]').evaluateAll(rows=>rows.map(row=>row.dataset.competition))
      assert.equal(order[0],'ENG.1')
      assert.equal(await p.locator('[aria-controls="competitions-ENG"] [title="England"]').count(),1)
      assert(await england.locator('.club-crest img').count()>0)
      assert.equal(await england.locator('.competition-pick .club-crest').count(),0)
      assert.deepEqual(order.slice(1,4).sort(),['ENG.EFL','ENG.FA','ENG.Shield'])
      assert.equal(order[4],'ENG.2')
      await p.locator('[aria-controls="competitions-ENG"]').click()
      assert(await england.isHidden())
      await p.locator('[aria-controls="competitions-ENG"]').click()
      await click(/^Add ENG\.1 /)
      await count(1)
      if(!shared)await click('Review (1)')
      await p.locator('.selection-row select').selectOption('detailed')
      await england.locator('[data-competition="ENG.2"]').getByText(/Background/).waitFor()
      assert.equal(await p.locator('.selection-row').count(),1)
      await click(/^Add ENG\.2 /)
      await click('Deselect ENG.1')
      await p.locator('.automatic-selection').getByText(/ENG\.1/).waitFor()
      await click('Deselect ENG.2')
      await count(0)
      await click(/^Add ENG\.EFL /)
      await count(1)
      await p.locator('.simulation-list').getByText('ENG.1',{exact:true}).waitFor({state:'attached'})
      await click('Clear all')
      await click('Big five pyramids')
      assert(await p.locator('.selection-row').count()>5)
      await p.getByLabel('Deselect ENG.2',{exact:true}).waitFor()
      assert.equal(await p.getByLabel('Deselect ENG.FA',{exact:true}).count(),0)
      await click('Clear all')
      await click('All playable')
      assert(await p.locator('.selection-row').count()>100)
      await click('Clear all')
      await click(/Big five leagues/)
      await count(5)
      await p.getByText(/^League presets/).click()
      await click('All detailed')
      await p.getByLabel('Preset name').fill('Test five')
      await click('Save preset')
      await click('Clear all')
      await click('Load Test five (5)')
      await count(5)
      assert.deepEqual(await p.locator('.selection-row select').evaluateAll(list=>list.map(el=>el.value)),Array(5).fill('detailed'))
      await fits()
      await click('Delete preset Test five')
      await p.getByText(/^League presets/).click()
      await click('Clear all')
      await fits()
      await click('Filters')
      await p.getByLabel('Association',{exact:true}).selectOption('ENG')
      await p.getByLabel('Coverage').selectOption('cups')
      assert.deepEqual(await england.locator('[data-competition]').evaluateAll(rows=>rows.map(row=>row.dataset.competition).sort()),['ENG.EFL','ENG.FA','ENG.Shield'])
      await click('Clear filters')
      await search.fill('Arsenal')
      await england.getByRole('button',{name:/Arsenal/}).first().waitFor()
      await fits()
      await search.fill('qualifying')
      const europe=p.locator('#competitions-UEFA')
      assert.equal(await europe.locator('.competition-pick').count(),1)
      await click(/^Add UEFA bundle /)
      await count(3)
      await p.locator('.selection-row select').first().selectOption('detailed')
      await click(/^Remove UEFA bundle /)
      await count(0)
      await search.fill('UECL')
      await click(/^Add UEFA bundle /)
      await count(3)
      await fits()
      await click('Deselect UEFA bundle')
      await count(0)
      await click(/^Add UEFA bundle /)
      await count(3)
      const name='UEFA only '+date
      await p.getByLabel('Timeline name').fill(name)
      const createButton=p.getByRole('button',{name:shared?'Create Club + National timeline':'Create club timeline',exact:true})
      assert.equal(await createButton.count(),1,'One accessible launch action')
      assert(await createButton.evaluate(button=>button.form?.classList.contains('setup-summary')&&button.form.contains(button)),'Launch must be inside the selection form')
      if(width<600)assert(await createButton.evaluate(button=>{
        for(let node=button;node;node=node.parentElement)if(getComputedStyle(node).position==='fixed')return false
        return true
      }),'Mobile launch must not use a fixed overlay')
      const russiaOption=p.getByRole('checkbox',{name:/reinstate Russian clubs in UEFA/})
      assert.equal(await russiaOption.isChecked(),false,'Russia opt-in defaults off')
      await russiaOption.click()
      assert(await russiaOption.isChecked(),'Russia opt-in can be selected normally')
      await russiaOption.click()
      assert.equal(await russiaOption.isChecked(),false,'Restore default before save checks')
      assert(await createButton.evaluate(button=>{
        const option=button.form.querySelector('.setup-opt-in');
        return option && option.getBoundingClientRect().bottom<=button.getBoundingClientRect().top;
      }),'Long Russia opt-in label must not overlap the launch button')
      await createButton.click()
      await p.getByText('Saved · Revision 1',{exact:true}).waitFor({timeout:90000})
      if(!shared){
        const preview=await readSave(p,name)
        assert.deepEqual(preview.packs.sort(),bundle)
        await click('Start simulation')
        await p.getByText('Saved · Revision 2',{exact:true}).waitFor({timeout:90000})
      }
      const save=await readSave(p,name)
      assert.equal(save.start,date)
      assert.equal(save.combined,shared?date:undefined)
      assert.deepEqual([...new Set(save.europe.map(e=>e.code))].sort(),bundle)
      assert.equal(save.settings['ENG.1'],'background')
      assert(Object.values(save.settings).includes('database-only'))
      assert(!Object.values(save.settings).includes('detailed'))
      if(shared)assert(save.europe.some(e=>e.qualifying),JSON.stringify(save.europe))
      assert.deepEqual(errors,[])
      console.log(width+'px '+date+' · country order, filters, dependencies, cup, UEFA-only save and domestic levels passed')
    }finally{await context.close()}
  }
}finally{await browser?.close();server.httpServer.close()}
