import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
  for(const width of [360,1280]){
    const context=await browser.newContext({viewport:{width,height:820},hasTouch:width<500,isMobile:width<500})
    const p=await context.newPage(),errors=[]
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())
    const button=(name,root=p)=>root.getByRole('button',{name,exact:typeof name==='string'}).first()
    const click=(name,root)=>button(name,root).click()
    const saved=n=>p.getByText('Saved · Revision '+n,{exact:true}).waitFor({timeout:45000})
    const checkPolicy=async started=>{
      const policies=await p.evaluate(async()=>{
        const request=req=>new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})
        const db=await request(indexedDB.open('chronicle_pitch_clubs'))
        try{
          const [timeline]=await request(db.transaction('timelines').objectStore('timelines').getAll())
          return [timeline.scoringPolicy,timeline.snapshot.simulation?.state.options.scoringPolicy]
        }finally{db.close()}
      })
      assert.deepEqual(policies,['club-goals-v5',started?'club-goals-v5':undefined])
    }
    const centre=p.getByRole('dialog',{name:'Club match centre'})
    const watch=p.getByRole('dialog',{name:'Fixture playback'})
    const fits=async root=>{
      assert(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow')
    }
    const matches=async code=>{
      await p.getByLabel('Competition',{exact:true}).selectOption(code)
      await click('Matches',p.getByRole('navigation',{name:'Competition views'}))
    }
    const filter=value=>p.getByLabel('Match filter').selectOption(value)
    const open=async()=>{await p.locator('.club-fixture-tile').first().click();await centre.waitFor()}
    const stats=async root=>{
      if(await button('Stats',root).isVisible())await click('Stats',root)
      const rows=root.locator('.comparison')
      await rows.nth(6).waitFor()
      await fits(root)
      return rows.allTextContents()
    }
    try{
      await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
      await click('Clubs',p.getByRole('navigation',{name:'Game mode'}))
      for(const [query,code] of [['Arsenal','ENG.1'],['FA Cup','ENG.FA']]){
        await p.getByLabel('Search competitions').fill(query)
        await click(new RegExp('^Add '+code+' '))
      }
      await p.locator('.selection-row').filter({hasText:'ENG.1'}).locator('select').selectOption('background')
      await p.locator('.selection-row').filter({hasText:'ENG.FA'}).locator('select').selectOption('detailed')
      await p.getByLabel('Timeline name').fill('Match QA')
      await click('Create club timeline');await saved(1);await checkPolicy(false)
      await matches('ENG.1')
      await p.getByLabel('Premier League simulation level').selectOption('detailed');await saved(2)
      await click('Start simulation');await saved(3)
      await matches('ENG.1');await filter('upcoming');await open()
      await centre.getByText('Squad & tactics',{exact:true}).click()
      await click('Tactics',centre)
      await fits(centre)
      await centre.getByText('Squad & tactics',{exact:true}).click()
      await click('Watch Match',centre);await watch.waitFor();await saved(4)
      await click('Pause',watch)
      await click('1×',watch);await button('2×',watch).waitFor()
      if(await button('Stats',watch).isVisible())await click('Stats',watch)
      await watch.locator('.comparison').first().waitFor()
      await click('Highlights',watch);await click('Next highlight',watch);await click('Resume',watch)
      await click('Skip to result',watch)
      const league=await stats(watch)
      await click('Match report',watch)
      assert.deepEqual(await stats(centre),league)
      await click('Overview',centre)
      await centre.getByText(/Kickoff tactics and morale/).waitFor()
      assert.equal(await centre.getByText(/Morale [−+0-9-]/).count(),2)
      const tabs=centre.getByRole('navigation',{name:'Match centre views'})
      assert(await tabs.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      if(width<600)await button('Lineups',centre).tap()
      else await click('Lineups',centre)
      await centre.getByText('Lineups & player events').waitFor()
      await click('All events',centre);assert(await centre.locator('[data-event]').count()>0)
      await click('Edit result',centre)
      const homeGoals=p.getByLabel('Home goals',{exact:true}),awayGoals=p.getByLabel('Away goals',{exact:true})
      // A simulated 5–1 is possible; edit to a distinct score so the test
      // always tests a committed correction, not the intentional no-op path.
      const editedHome=await homeGoals.inputValue()==='5'&&await awayGoals.inputValue()==='1'?'6':'5'
      await homeGoals.fill(editedHome)
      await awayGoals.fill('1')
      await click('Save score');await saved(5)
      assert.equal(await centre.locator('.scores strong').innerText(),`${editedHome} – 1`)
      await centre.getByRole('button',{name:'Regen Full Result'}).waitFor()
      await click('Close',centre)
      await click('Stats',p.getByRole('navigation',{name:'Competition views'}))
      const totals=p.getByRole('table',{name:'Simulated team statistics'})
      await totals.waitFor();assert.equal(await totals.locator('tbody tr').count(),2)
      const edited=await totals.innerText()
      await matches('ENG.FA');await filter('upcoming')
      await click('Watch Match');await watch.waitFor();await saved(6)
      await click('Skip to result',watch);await stats(watch);await click('Match report',watch)
      await click('Edit result',centre)
      for(const side of ['Home','Away'])await p.getByLabel(side+' goals',{exact:true}).fill('2')
      await p.getByRole('checkbox',{name:/After extra time/}).check()
      for(const side of ['Home','Away'])await p.getByLabel(side+' goals at 90 minutes').fill('1')
      await p.getByLabel('Home goals at 90 minutes').fill('3')
      await click('Save score');await p.getByText(/The tie must be level/).waitFor()
      await p.getByLabel('Home goals at 90 minutes').fill('1')
      await p.getByLabel('Home shootout goals').fill('4')
      await p.getByLabel('Away shootout goals').fill('3')
      const editScroll=await p.evaluate(()=>{window.scrollTo(0,200);return window.scrollY})
      await click('Save score');await saved(7)
      await centre.getByText('Pen. 4–3').waitFor()
      assert(Math.abs(await p.evaluate(()=>window.scrollY)-editScroll)<=2,'Editing must preserve the viewport')
      // Safari can discard a memory-heavy page during an edit. A fresh
      // document must reopen the committed save in the same list and report.
      await p.reload();await saved(7);await checkPolicy(true)
      await centre.getByText('Pen. 4–3').waitFor()
      assert.equal(await p.getByLabel('Competition',{exact:true}).inputValue(),'ENG.FA')
      assert.equal(await p.getByLabel('Match filter').inputValue(),'upcoming')
      assert(Math.abs(await p.evaluate(()=>window.scrollY)-editScroll)<=2,'Reload must restore the viewport')
      await click('Close',centre)
      await p.reload();await saved(7)
      assert.equal(await p.getByLabel('Competition',{exact:true}).inputValue(),'ENG.FA')
      assert.equal(await p.getByLabel('Match filter').inputValue(),'upcoming')
      assert.equal(await centre.count(),0,'A deliberately closed report must stay closed')
      await matches('ENG.1');await filter('edits');await open()
      assert.equal(await centre.locator('.scores strong').innerText(),`${editedHome} – 1`)
      await stats(centre);await click('Close',centre)
      await click('Stats',p.getByRole('navigation',{name:'Competition views'}))
      assert.equal(await totals.innerText(),edited)
      await matches('ENG.FA');await filter('edits');await open()
      await centre.getByText('Pen. 4–3').waitFor()
      const cup=await stats(centre)
      await click('Watch replay',centre);await click('Skip to result',watch)
      await watch.getByText('After extra time',{exact:true}).waitFor()
      await watch.getByText('Pen. 4–3').waitFor()
      assert(await watch.locator('[data-event=shootout]').count()>=7)
      assert.deepEqual(await stats(watch),cup)
      await click('Match report',watch)
      await click('Overview',centre)
      await centre.getByText('Goals & Assists',{exact:true}).waitFor()
      await click('Regen Stats for Score',centre);await saved(8)
      await centre.getByText('Pen. 4–3').waitFor()
      assert.equal(await centre.locator('.scores strong').innerText(),'2 – 2')
      await click('Regen Full Result',centre);await saved(9)
      const regenerated=await centre.locator('.scores strong').innerText()
      await stats(centre);await click('Close',centre)
      await p.reload();await click('Clubs',p.getByRole('navigation',{name:'Game mode'}))
      await p.getByText(/^Continue a timeline/).click();await click(/^Match QA/);await saved(9)
      const persisted=await p.evaluate(async()=>{
        const req=indexedDB.open('chronicle_pitch_clubs')
        const db=await new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=fail})
        try{
          const read=db.transaction('timelines').objectStore('timelines').getAll()
          const [save]=await new Promise((ok,fail)=>{read.onsuccess=()=>ok(read.result);read.onerror=fail})
          const state=save.snapshot.simulation.state
          const fixture=state.editions.filter(e=>e.competition==='ENG.FA').flatMap(e=>e.fixtures).find(f=>f.regeneration===2)
          return fixture?.score.hg+' – '+fixture?.score.ag
        }finally{db.close()}
      })
      assert.equal(persisted,regenerated)
      await matches('ENG.1')
      await filter('upcoming');await open()
      await centre.getByText('Squad & tactics',{exact:true}).click()
      await click('Tactics',centre)
      const style=centre.getByLabel('Playing style')
      const choice=await style.inputValue()===await style.locator('option').first().getAttribute('value')?1:0
      await style.selectOption({index:choice})
      const expected=await style.inputValue()
      await click('Save team plan',centre);await saved(10)
      await click('Close',centre);await open()
      await centre.getByText('Squad & tactics',{exact:true}).click()
      await click('Tactics',centre)
      assert.equal(await style.inputValue(),expected)
      // Switching levels must remove report details, not the edited result.
      await click('Close',centre)
      await p.getByLabel('Premier League simulation level').selectOption('background');await saved(11)
      await matches('ENG.1');await filter('edits');await open()
      assert.equal(await centre.locator('.scores strong').innerText(),`${editedHome} – 1`)
      await centre.getByText('Goalscorers',{exact:true}).waitFor()
      assert.equal(await centre.getByRole('button',{name:'Watch replay'}).count(),0)
      assert.equal(await centre.getByRole('button',{name:'Lineups',exact:true}).count(),0)
      await click('Close',centre)
      await p.getByLabel('Premier League simulation level').selectOption('detailed');await saved(12)
      await matches('ENG.1');await filter('edits');await open()
      assert.equal(await centre.locator('.scores strong').innerText(),`${editedHome} – 1`)
      await centre.getByText('Goalscorers',{exact:true}).waitFor()
      assert.equal(await centre.getByRole('button',{name:'Watch replay'}).count(),0)
      await click('Close',centre)

      assert.deepEqual(errors,[])
      console.log(width,'PASS · live controls, league, cup, AET, penalties, edit, reload and stats parity')
    }catch(error){
      console.error(width,errors,(await p.locator('body').innerText()).slice(-550))
      throw error
    }finally{await context.close()}
  }
}finally{await browser?.close();await server.close()}
