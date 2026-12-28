// Real production app: national match -> nation -> exact edition -> archived match.
import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
  for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:860},isMobile:width<600,hasTouch:width<600})
    try{
      const p=await context.newPage();p.setDefaultTimeout(45000)
      const errors=[];p.on('pageerror',e=>errors.push(e.message))
      await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
      const button=(name,root=p)=>root.getByRole('button',{name,exact:typeof name==='string'}).first()
      const click=(name,root=p)=>button(name,root).click()
      const modal=title=>p.getByRole('dialog',{name:title,exact:true})
      const close=async(dialog,trigger)=>{await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert(await trigger.evaluate(n=>n===document.activeElement))}
      const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
      await p.getByRole('spinbutton',{name:'Launch Year',exact:true}).fill('1906')
      await click('Launch 1906 Simulation');await click('Start 1906 WC')
      await click('Watch next fixture');await click('Skip to result');await click('Match report')
      const centre=modal('Match centre');await centre.waitFor()
      const home=centre.getByLabel('Home Score',{exact:true})
      const opener=home.locator('..').getByRole('button').first()
      await opener.click()
      const profile=modal('Nation profile');await profile.waitFor();await fits()
      const confederation=profile.getByRole('button',{name:/^(UEFA|CONMEBOL|CONCACAF|AFC|CAF|OFC)$/}).first()
      await confederation.click()
      const confed=p.getByRole('dialog',{name:/^Confederation:/});await confed.waitFor()
      await close(confed,confederation)
      const stadium=profile.locator('[data-entity-kind="stadium"]').first()
      await stadium.click();const ground=p.getByRole('dialog',{name:/^Stadium:/});await ground.waitFor()
      await close(ground,stadium)
      await profile.getByText('Results by competition',{exact:true}).click()
      const edition=profile.getByRole('region',{name:'Results by competition'}).locator('[data-entity-kind="tournament"]').first()
      await edition.click()
      const archive=modal('Tournament archive');await archive.waitFor()
      await click(/^All Matches \(/,archive)
      const filter=archive.getByLabel('Filter by team or scorer')
      const card=archive.locator('.fixture-tile').filter({has:p.getByRole('button',{name:/^Open match:/})}).first()
      const team=card.locator('[data-entity-kind="nation"]').first()
      const teamName=await team.innerText()
      await filter.fill(teamName)
      const details=archive.getByRole('button',{name:/^Open match:/}).first()
      await details.click()
      const report=modal('Archived match report');await report.waitFor();await fits()
      await close(report,details)
      assert.equal(await filter.inputValue(),teamName)
      await close(archive,edition);await close(profile,opener);await centre.waitFor()
      assert.equal(errors.length,0,errors.join('\n'));console.log(width+'px national nested navigation passed')
    }finally{await context.close()}
  }
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r))}
