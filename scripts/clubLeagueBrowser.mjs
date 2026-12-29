import {checkSplitPoints} from './clubStandingsChecks.mjs'
import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const personal=process.argv.includes('--private')
const server=await preview({mode:personal?'private':'production',preview:{host:'127.0.0.1',port:0,strictPort:true}})
let browser
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
  for(const width of [320,1280]){
    const context=await browser.newContext({viewport:{width,height:860},isMobile:width<600,hasTouch:width<600})
    try{
      const p=await context.newPage()
      p.setDefaultTimeout(20000)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
      const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
      const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow')
      await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
      await p.getByRole('navigation',{name:'Game mode'}).getByRole('button',{name:'Clubs',exact:true}).click()
      await p.getByLabel('Start date').fill('2026-07-01')
      const search=p.getByLabel('Search competitions')
      await search.fill('UEL')
      await click(/^Add UEFA bundle /)
      await p.getByText('Selected competitions · 3').waitFor()
      await click('Deselect UEFA bundle')
      await p.getByText('Selected competitions · 0').waitFor()
      await p.getByLabel('Start date').fill('2026-12-25')
      await search.fill('ENG.1')
      await click(/^Add ENG\.1 /)
      const file=personal?'startResults':'publicLeagueScores'
      const {default:ledger}=await import('../src/engine/club/'+file+'.json',{with:{type:'json'}})
      const imported=ledger['ENG.1/2026-27'].filter(g=>g[0]<'2026-12-25').length
      await p.getByText(imported+' new results since 1 July 2026',{exact:true}).waitFor()
      await fits()
      await click('Clear all')
      await p.getByLabel('Start date').fill('2026-07-01')
      await search.fill('ROU.2')
      await click(/^Add ROU\.2 /)
      await p.getByText(/Included above your selection · ROU.1/).waitFor()
      await p.locator('.selection-row select').selectOption('database-only')
      await fits()
      await click('Create club timeline')
      await p.getByText('Saved · Revision 1',{exact:true}).waitFor()
      await click('Start simulation')
      await p.getByText('Saved · Revision 2',{exact:true}).waitFor()
      const picker=p.getByLabel('Competition',{exact:true})
      await picker.selectOption('ROU.2')
      await p.getByText('Database only',{exact:true}).first().waitFor()
      await picker.selectOption('ROU.1')
      await click('Matches')
      await click('Play competition')
      await p.getByText('Saved · Revision 3',{exact:true}).waitFor()
      await click('Table')
      await p.getByText('R1 · Regular season',{exact:true}).click()
      await p.getByText('R2 · Split',{exact:true}).click()
      const tables=p.locator('table.club-standings:visible')
      assert.equal(await tables.count(),4)
      assert.equal(await tables.nth(0).locator('tbody tr').count(),16)
      assert.equal(await tables.nth(1).locator('tbody tr').count(),6)
      assert.equal(await tables.nth(2).locator('tbody tr').count(),10)
      await checkSplitPoints(tables)
      await fits()
      assert.deepEqual(errors,[])
      console.log(width+'px UEFA bundle, automatic higher tier, database pool, R1/R2 tables and effective points passed')
    }finally{await context.close()}
  }
}finally{await browser?.close();server.httpServer.close()}
