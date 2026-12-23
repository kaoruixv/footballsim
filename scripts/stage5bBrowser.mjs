import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await preview({mode:'private',preview:{host:'127.0.0.1',port:8796,strictPort:true}})
let browser
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN})
  for(const width of [360,1280]){
    const phone=width<500
    for(const club of [false,true]){
      const p=await browser.newPage({viewport:{width,height:840},isMobile:phone,hasTouch:phone})
      p.setDefaultTimeout(8000)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
      const btn=(name,root=p)=>root.getByRole('button',{name,exact:typeof name==='string'}).first()
      const hit=locator=>phone?locator.tap():locator.click()
      const click=(name,root)=>hit(btn(name,root))
      const editor=p.locator('.team-editor')
      const fits=async()=>{
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
        assert(await editor.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1))
      }
      await p.goto('http://127.0.0.1:8796/')
      await p.getByTitle('Save and recovery').waitFor()
      if(club){
        await click('Enable club mode')
        await click(/^Add ENG\.1 /)
        await p.getByLabel('Timeline name').fill('Lineup')
        await click('Create club timeline')
        await click('Start simulation')
        await p.getByText('Saved · Revision 2').waitFor()
        await p.getByLabel('Premier League simulation level').selectOption('detailed')
        await p.getByText('Saved · Revision 3').waitFor()
        await click('Clubs',p.getByRole('navigation',{name:'Competition views'}))
      }else{
        await p.getByRole('spinbutton',{name:'Launch Year',exact:true}).fill('2024')
        await click('Launch 2024 Simulation')
        await p.getByRole("dialog",{name:/ format$/}).first().waitFor()
        for(const dialog of await p.locator("dialog[open]").all())await p.keyboard.press("Escape")
        if(phone)await click('Menu')
        await click(/World Rankings/)
        await click(/View profile for France/)
      }
      await click('Squad & tactics')
      await editor.getByLabel('Formation').selectOption('5-3-2')
      await fits()
      const left=btn(/^LB /,editor)
      if(phone)await left.tap()
      else {await left.focus();await p.keyboard.press('Enter')}
      const assignment=editor.getByLabel(/Assign LB/)
      const target=await assignment.locator('option:enabled').last().getAttribute('value')
      await assignment.selectOption(target)
      assert.equal(await assignment.inputValue(),target)
      await editor.getByRole('combobox',{name:'Captain'}).selectOption(target)
      await click('Bench',editor)
      await editor.getByLabel('Plan a substitution').check()
      await fits()
      await click('Tactics',editor)
      await editor.getByLabel('Mentality').selectOption('1')
      await editor.getByLabel('Change tactics during play').selectOption('65')
      await editor.getByLabel('Mentality').last().selectOption('-1')
      await fits()
      await click('Save team plan',editor)
      await editor.getByText(/· Managed/).waitFor()
      await click('Players',editor)
      await click(/^Rest /,editor)
      await click('Recall all rested players',editor)
      await fits()
      await click('Squad & tactics')
      await click('Squad & tactics')
      assert.equal(await editor.getByLabel('Formation').inputValue(),'5-3-2')
      assert.equal(await editor.getByRole('combobox',{name:'Captain'}).inputValue(),target)
      if(club){
        await p.reload()
        await click('Clubs')
        await click(/^Lineup/)
        await click('Clubs',p.getByRole('navigation',{name:'Competition views'}))
        await click('Squad & tactics')
        assert.equal(await editor.getByLabel('Formation').inputValue(),'5-3-2')
        await click('Next season')
        await p.getByText('Saved · Revision 5').waitFor()
        await click('History')
        await click(/^2025-26/)
        await p.getByText('Lineups & player events').first().click()
        await p.getByText(/Tactical change · 65/).first().waitFor()
      }
      assert.deepEqual(errors,[])
      console.log(width,club?'club':'national','selection, tactics, bench and layout passed')
      await p.close()
    }
  }
}finally{await browser?.close();server.httpServer.close()}
