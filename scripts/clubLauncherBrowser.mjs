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
        date:timeline.date, start:timeline.start, settings:timeline.settings, combined:timeline.combinedStart,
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
  for(const [width,shared,date,kickoff=date] of [
    [320,false,'2026-01-01'],[390,true,'2026-07-01'],
    [390,false,'2026-01-01','2025-07-01'],[1280,true,'2026-01-01','2025-08-15'],
    [1280,false,'2026-01-01'],[1280,true,'2026-07-01'],
    [1280,false,'2026-01-01','2026-06-11'],[1280,true,'2026-07-01','2026-12-25'],
  ]){
    const context=await browser.newContext({viewport:{width,height:860},isMobile:width<600,hasTouch:width<600})
    try{
      const p=await context.newPage()
      p.setDefaultTimeout(15000)
      const errors=[]
      p.on('pageerror',e=>{errors.push(e.message);console.error(width,kickoff,e.message)})
      await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
      const hit=locator=>width<600?locator.tap():locator.click()
      const click=name=>hit(p.getByRole('button',{name,exact:typeof name==='string'}).first())
      const fits=async()=>{
        const layout=await p.evaluate(()=>{
          const viewport=document.documentElement.clientWidth;
          const bounds=selector=>{
            const node=document.querySelector(selector);
            if(!node)throw new Error("Missing launcher region: "+selector);
            const {left,right,top,bottom}=node.getBoundingClientRect();
            return {left,right,top,bottom};
          };
          return {viewport,desktop:matchMedia('(min-width: 951px)').matches,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,
            frame:bounds('.club-launch-frame'),grid:bounds('.setup-layout'),picker:bounds('.competition-picker'),summary:bounds('.setup-summary')};
        });
        const message=JSON.stringify(layout);
        assert(layout.scrollWidth<=layout.viewport+1&&layout.bodyWidth<=layout.viewport+1,'Horizontal overflow: '+message);
        assert(Math.abs(layout.frame.left+layout.frame.right-layout.viewport)<=2,'Launcher not centred: '+message);
        for(const region of [layout.frame,layout.grid,layout.picker,layout.summary])
          assert(region.left>=-1&&region.right<=layout.viewport+1,'Region outside viewport: '+message);
        if(layout.desktop) assert(layout.picker.right<=layout.summary.left+1,'Desktop columns overlap: '+message);
        else assert(layout.picker.bottom<=layout.summary.top+1,'Mobile columns overlap: '+message);
      }
      await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
      const mode=p.getByRole('navigation',{name:'Game mode'})
      await mode.getByRole('button',{name:shared?'Club + National':'Clubs',exact:true}).click()
      await click('Tutorial')
      const guide=p.getByRole('dialog',{name:'Tutorial'})
      await guide.getByRole('heading',{name:'Choose your leagues',exact:true}).waitFor()
      await click('Next')
      await guide.getByRole('heading',{name:'Find a competition',exact:true}).waitFor()
      await guide.getByLabel('Jump to topic').selectOption({label:shared?'7. Try another outcome':'6. Try another outcome'})
      await guide.getByRole('heading',{name:'Try another outcome'}).waitFor()
      await click('Finish')
      await guide.waitFor({state:'hidden'})
      await click('Tutorial')
      await guide.getByRole('heading',{name:'Choose your leagues',exact:true}).waitFor()
      await p.keyboard.press('Escape')
      await guide.waitFor({state:'hidden'})
      const start=p.getByLabel('Start date')
      const pickDate=value=>start.fill(value)
      assert.equal(await start.getAttribute('min'),'2025-07-01')
      assert.equal(await start.getAttribute('max'),'2027-01-02')
      for(const d of ['2027-01-01','2027-01-02']){
        await pickDate(d)
        assert(await start.evaluate(el=>el.checkValidity()),d+' valid start date')
      }
      await pickDate('2027-01-03')
      await p.getByRole('alert').filter({hasText:'2027-01-02'}).waitFor()
      await pickDate(date)
      const search=p.getByLabel('Search competitions')
      const count=n=>p.getByText('Selected competitions · '+n,{exact:true}).waitFor()
      const england=p.locator('#competitions-ENG')
      await hit(p.locator('[aria-controls="competitions-ENG"]'))
      await england.locator('[data-competition="ENG.1"]').waitFor()
      // Check the initial launcher and expanded controls at phone, tablet,
      // breakpoint and wide desktop sizes in both club modes.
      for(const layoutWidth of [320,390,768,950,951,1280,1920]){
        await p.setViewportSize({width:layoutWidth,height:860})
        await fits()
      }
      await p.setViewportSize({width,height:860})
      await fits()
      const regions=p.getByRole('group',{name:'Confederation'})
      const browse=label=>hit(regions.getByRole('button',{name:label,exact:true}))
      const associations=()=>p.locator('.country-group').evaluateAll(nodes=>nodes.map(el=>el.dataset.association))
      const allCodes=await associations()
      const grouped=[]
      for(const [label,code] of [['UEFA','ENG'],['AFC','KOR'],['CAF','ALG'],['CONCACAF','USA'],['CONMEBOL','BRA'],['OFC','NZL'],['FIFA','FIFA']]){
        await browse(label)
        await p.locator('[aria-controls="competitions-'+code+'"]').waitFor()
        assert.deepEqual(await p.locator('.competition-region h2').allTextContents(),[label])
        grouped.push(...await associations())
        await fits()
      }
      assert.deepEqual(grouped,allCodes,'Each association belongs to exactly one region')
      await browse('All')
      assert.equal(await p.locator('.competition-region').count(),7)
      const flags=p.locator('.country-heading img')
      assert.equal(await flags.count(),await p.locator('.country-heading').count()-7)
      await flags.evaluateAll(images=>Promise.all(images.map(img=>img.decode())))
      await hit(p.locator('[aria-controls="competitions-ENG"]'))
      const order=await england.locator('[data-competition]').evaluateAll(rows=>rows.map(row=>row.dataset.competition))
      assert.equal(order[0],'ENG.1')
      assert.equal(await p.locator('[aria-controls="competitions-ENG"] [title="England"]').count(),1)
      assert(await england.locator('.club-crest img').count()>0)
      assert.equal(await england.locator('.competition-pick .club-crest').count(),0)
      // FA Vase is now playable in January and archived in July; both catalogues expose it.
      const englishCups=['ENG.EFL','ENG.EFLTrophy','ENG.FA','ENG.FATrophy','ENG.FAVase','ENG.Shield']
      if(date==='2026-01-01')englishCups.push('ENG.NationalLeagueCup')
      englishCups.sort()
      assert.deepEqual(order.slice(1,1+englishCups.length).sort(),englishCups)
      assert.equal(order[1+englishCups.length],'ENG.2')
      await p.locator('[aria-controls="competitions-ENG"]').click()
      assert(await england.isHidden())
      await p.locator('[aria-controls="competitions-ENG"]').click()
      await click(/^Add ENG\.1 /)
      await count(1)
      await browse('AFC')
      await search.fill('KOR.1')
      await p.locator('[data-competition="KOR.1"]').waitFor()
      assert.equal(await p.locator('#competitions-ENG').count(),0)
      await count(1)
      await click('Clear filters')
      if(width<600)await click('Review (1)')
      await p.locator('.selection-row select').selectOption('detailed')
      assert.equal(await p.locator('[aria-controls="competitions-ENG"]').getAttribute('aria-expanded'),'true',
        'Clearing filters must reopen the selected association')
      await england.locator('[data-competition="ENG.2"]').getByText(/Lightweight/).waitFor()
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
      async function checkGroupArt(group,expected){
        const groupArt=group.locator('summary .division-artwork')
        await groupArt.locator('img.competition-logo').first().waitFor({state:'visible'})
        await groupArt.scrollIntoViewIfNeeded()
        const art=await groupArt.locator('img').evaluateAll(async images=>Promise.all(images.map(async img=>{
          await img.decode(); return {src:img.getAttribute('src'),width:img.naturalWidth}
        })))
        assert(art.length>=1&&art.length<=4&&art.every(img=>img.width>0),'Group header artwork must load')
        if(expected!==undefined)assert.equal(art.length,expected,'Unexpected number of group marks')
        assert.equal(new Set(art.map(img=>img.src)).size,art.length,'Group artwork must not duplicate shared assets')
      }
      await search.fill('Landespokale')
      const landespokale=p.locator('#competitions-GER').getByRole('group',{name:'Landespokale',exact:true})
      const stateRows=landespokale.locator('[data-competition]')
      await stateRows.first().waitFor()
      const stateIds=await stateRows.evaluateAll(rows=>rows.map(el=>el.dataset.competition))
      assert(stateIds.length>1&&stateIds.every(id=>id.startsWith('GER.StateCups.')))
      assert(stateIds.includes('GER.StateCups.NDS'),'Niedersachsen amateur cup belongs in the bundle')
      if(date==='2026-07-01')assert.equal(stateIds.length,21)
      await checkGroupArt(landespokale,1)
      await hit(landespokale.getByRole('button',{name:'Add all Landespokale cups'}))
      await count(stateIds.length)
      await hit(landespokale.getByRole('button',{name:'Remove all Landespokale cups'}))
      await count(0)
      await search.fill('CZE.3')
      const third=p.locator('#competitions-CZE').getByRole('group',{name:'3. liga (ČFL / MSFL)',exact:true})
      await third.waitFor()
      assert.equal(await third.locator('[data-competition]').count(),3)
      if(date==='2026-07-01'){
        await search.fill('CZE.4')
        const fourth=p.locator('#competitions-CZE').getByRole('group',{name:'4. liga (Divize)',exact:true})
        await fourth.waitFor()
        assert.equal(await fourth.locator('[data-competition]').count(),6)
      }
      await search.fill('Regionalliga')
      await checkGroupArt(p.locator('#competitions-GER').getByRole('group',{name:'Regionalliga',exact:true}),4)
      if(date==='2026-01-01'){
        await search.fill('Serie D')
        await checkGroupArt(p.locator('#competitions-ITA').getByRole('group',{name:'Serie D',exact:true}),1)
      }
      await search.fill('Serie C')
      const serieC=p.getByRole('group',{name:'Serie C',exact:true})
      const divisions=['ITA.3.a','ITA.3.b','ITA.3.c']
      assert.deepEqual(await serieC.locator('[data-competition]').evaluateAll(rows=>rows.map(el=>el.dataset.competition)),divisions)
      await checkGroupArt(serieC)
      await hit(serieC.locator('summary'))
      await hit(serieC.getByRole('button',{name:'Add all Serie C divisions'}))
      await count(3)
      await hit(serieC.locator('summary'))
      await click(/^Remove ITA\.3\.b /)
      await count(2)
      await p.locator('.selection-row select').first().selectOption('detailed')
      await hit(serieC.getByRole('button',{name:'Add all Serie C divisions'}))
      await count(3)
      assert.equal(await p.locator('.selection-row select').first().inputValue(),'detailed')
      await fits()
      await hit(serieC.getByRole('button',{name:'Remove all Serie C divisions'}))
      await count(0)
      await search.fill('')
      await hit(p.locator('.quick-add summary'))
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
      assert.deepEqual(await p.locator('.selection-row select').evaluateAll(list=>list.map(el=>el.value)),Array(5).fill('detailed'))
      await click('All lightweight')
      assert.deepEqual(await p.locator('.selection-row select').evaluateAll(list=>list.map(el=>el.value)),Array(5).fill('background'))
      await click('All detailed')
      await p.getByLabel('Preset name').fill('Test five')
      if(width<600)await p.getByLabel('Preset name').press('Enter')
      else await click('Save preset')
      await p.getByText('League presets (1)',{exact:true}).waitFor()
      await p.reload()
      const other=date==='2026-07-01'?'2026-01-01':'2026-07-01'
      const loaded=anchor=>p.getByText(anchor==='2026-01-01'?'684 of 684 competitions':'622 of 622 competitions',{exact:true}).waitFor()
      await pickDate(other)
      await loaded(other)
      await p.getByText('League presets (0)',{exact:true}).waitFor()
      await pickDate(date)
      await loaded(date)
      await count(0)
      if(width<600)await click('Saved presets')
      else await p.getByText('League presets (1)',{exact:true}).click()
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
      assert.deepEqual(await england.locator('[data-competition]').evaluateAll(rows=>rows.map(row=>row.dataset.competition).sort()),englishCups)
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
      await pickDate(kickoff)
      if(kickoff==='2025-07-01'){
        await search.fill('ITA.4.a')
        const projected=p.locator('[data-competition="ITA.4.a"]')
        await projected.waitFor()
        assert.match(await projected.getAttribute('title'),/Projected fixtures/)
        await hit(projected.locator('xpath=ancestor::button'))
        await count(1)
        await pickDate('2025-12-25')
        await projected.waitFor({state:'hidden'})
        await count(0)
        await pickDate(kickoff)
        await count(1)
        await click('Clear all')
        await count(0)
      }
      const requests=[]
      p.on('request',req=>{if(req.url().includes('/club-profiles/reputation/'))requests.push(req.url())})
      await search.fill('Arsenal')
      await hit(england.getByRole('button',{name:/^View profile for Arsenal\b/}).first())
      const profile=p.getByRole('dialog',{name:/^Club profile:/})
      const reference=profile.getByRole('region',{name:'Opening reputation estimate'})
      if(kickoff<'2026-01-01'){
        await reference.getByText('No dated estimate for this opening.').waitFor()
        assert.equal(requests.length,0)
      }else{
        await reference.getByText('Research snapshot · '+date).waitFor()
        assert.equal(requests.length,1)
      }
      await p.keyboard.press('Escape')
      await profile.waitFor({state:'hidden'})
      await search.fill('UECL')
      if(kickoff<'2026-01-01'){
        await p.locator('.setup-dates').getByText(/2025.26 .* January 2026 squads and ratings/).waitFor()
        await count(0)
        await search.fill('UECL')
        await click(/^Add UEFA bundle /)
        await count(3)
      }
      await createButton.click()
      await p.getByText('Saved · Revision 1',{exact:true}).waitFor({timeout:90000})
      if(!shared&&kickoff===date){
        const preview=await readSave(p,name)
        assert.deepEqual(preview.packs.sort(),bundle)
        await click('Start simulation')
        await p.getByText('Saved · Revision 2',{exact:true}).waitFor({timeout:90000})
      }
      const save=await readSave(p,name)
      assert.equal(save.start,date)
      assert.equal(save.date,kickoff)
      assert.equal(save.combined,shared?kickoff:undefined)
      assert.deepEqual([...new Set(save.europe.map(e=>e.code))].sort(),bundle)
      assert.equal(save.settings['ENG.1'],'background')
      assert(Object.values(save.settings).includes('database-only'))
      assert(!Object.values(save.settings).includes('detailed'))
      if(shared&&date==='2026-07-01')assert(save.europe.some(e=>e.qualifying),JSON.stringify(save.europe))
      if(kickoff<'2026-01-01')assert(save.europe.every(e=>e.season==='2025-26'&&e.qualifying),JSON.stringify(save.europe))
      await p.reload()
      await p.getByLabel('Search competitions').waitFor()
      await fits() // The launcher is visible before opening the saved timeline.
      await hit(p.getByText(/^Continue a timeline/))
      await click(new RegExp('^UEFA only '+date))
      await p.getByText('Saved · Revision '+(shared||kickoff!==date?1:2),{exact:true}).waitFor({timeout:90000})
      assert.equal((await readSave(p,name)).start,date)
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1&&document.body.scrollWidth<=document.documentElement.clientWidth+1),'Reopened timeline exceeds the viewport')
      assert.deepEqual(errors,[])
      console.log(width+'px '+kickoff+' · country order, filters, dependencies, cup, UEFA-only save and domestic levels passed')
    }finally{await context.close()}
  }
}finally{await browser?.close();server.httpServer.close()}
