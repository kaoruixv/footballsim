// Production build, disposable local profile. Keep the two 1959 Copas distinct.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright-core')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
const url='http://127.0.0.1:'+server.httpServer.address().port+'/'
let browser
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
  const page=await browser.newPage({viewport:{width:1280,height:940}})
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('dialog',dialog=>dialog.accept())
  page.setDefaultTimeout(15000)
  const calendar=page.getByRole('region',{name:'National calendar'})
  const date=calendar.getByLabel('Calendar date',{exact:true})
  const click=async(name,root=page)=>{
    await root.getByRole('button',{name,exact:typeof name==='string'}).first().click()
    await page.locator('dialog.simulation-progress').waitFor({state:'hidden'})
  }
  const cursor=value=>calendar.locator('time[datetime="'+value+'"]').first().waitFor()
  const save=async()=>{
    await page.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).click()
    const download=page.waitForEvent('download')
    await click('Download timeline JSON')
    const data=JSON.parse(readFileSync(await (await download).path(),'utf8'))
    await click('Close save menu')
    return data
  }
  const day=(date,delta)=>new Date(Date.parse(date)+86400000*delta).toISOString().slice(0,10)
  const matches=state=>[state.activeTournament,...state.ongoingTournaments,...state.tournaments]
    .find(t=>t?.editionId==='COPA_AMERICA-1959').groups[0].matches

  await page.goto(url)
  await page.getByLabel('Launch Year',{exact:true}).fill('1959')
  await click('Launch 1959 Simulation')
  await page.getByRole('button',{name:'Start Argentina finals'}).waitFor()
  await page.keyboard.press('Escape')
  await click('Start Argentina finals')
  await cursor('1959-01-01')
  await click('Open schedule',calendar)
  await calendar.getByRole('button',{name:'Open schedule'}).waitFor({state:'hidden'})
  await click('Next month',calendar)
  assert.match(await date.inputValue(),/^1959-02-/)
  const currentDay=calendar.locator('.national-calendar__month button[tabindex="0"]')
  assert.equal(await currentDay.count(),1)
  await currentDay.press('ArrowLeft')
  assert.equal(await date.inputValue(),'1959-01-31')
  assert(await currentDay.evaluate(el=>el===document.activeElement))
  await page.keyboard.press('ArrowDown')
  assert.equal(await date.inputValue(),'1959-02-07')
  await date.fill('1959-12-01')
  await calendar.locator('.national-calendar__fixture').filter({hasText:'December (Ecuador)'}).first().waitFor()
  await click('Today',calendar)
  assert.equal(await date.inputValue(),'1959-01-01')
  await click('Sim Matchday')
  const before=await save()
  assert.equal(before.nationalDate,'1959-01-01')
  const slot=matches(before).filter(m=>m.predetermined).sort((a,b)=>a.fixtureDate.localeCompare(b.fixtureDate))[0]
  assert.ok(slot&&!slot.played&&slot.homeScore===null)
  const fixture=state=>matches(state).find(m=>m.id===slot.id)
  assert.match(slot.fixtureDate,/^1959-03-/,'the Argentina edition opens in March')
  await date.fill(day(slot.fixtureDate,-1))
  await click('Advance through date',calendar)
  await cursor(slot.fixtureDate)
  const pending=fixture(await save())
  assert.ok(!pending.played&&pending.predetermined,'cursor day must still be pending')

  await page.setViewportSize({width:320,height:780})
  await page.reload()
  await click(/Continue Saved Timeline/)
  await page.keyboard.press('Escape')
  await cursor(slot.fixtureDate)
  await calendar.getByLabel('Filter by team').selectOption(slot.homeId)
  const row=calendar.locator('.national-calendar__fixture').filter({hasText:'Argentina)'})
  await row.getByText('· Predetermined',{exact:true}).waitFor()
  assert.ok(await calendar.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1),'mobile calendar overflows')
  if(process.env.QA_DIR)await calendar.screenshot({path:process.env.QA_DIR+'/national-calendar-mobile.png'})
  await click('Advance 1 day',calendar)
  await cursor(day(slot.fixtureDate,1))
  const after=await save()
  assert.equal(after.nationalDate,day(slot.fixtureDate,1))
  const played=fixture(after)
  assert.ok(played.played&&!played.predetermined)
  assert.deepEqual([played.homeScore,played.awayScore],[slot.predetermined.homeScore,slot.predetermined.awayScore])
  await date.fill(slot.fixtureDate)
  await row.getByText('· Played',{exact:true}).waitFor()
  assert.equal(await calendar.getByRole('button',{name:'Advance through date'}).isDisabled(),true)
  assert.deepEqual(errors,[])
  console.log('National calendar passed at 1280 and 320 px: historical launch, navigation, reservation, reload and dated activation')
} finally {
  await browser?.close()
  await server.close()
}
