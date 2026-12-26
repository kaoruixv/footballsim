import {preview} from 'vite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright-core')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
const p=await browser.newPage({viewport:{width:1440,height:940}})
await p.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const errors=[]
p.setDefaultTimeout(9000)
p.on('pageerror',e=>errors.push(e.message))
const button=name=>p.getByRole('button',{name,exact:true}).first()
const closeNotice=async()=>{
  const notice=p.locator('dialog[open][aria-label$=" format"]')
  await notice.first().waitFor({timeout:500}).catch(()=>{})
  while(await notice.count()) await notice.last().getByRole('button',{name:'Close',exact:true}).click()
}
try{
  await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`)
  await p.getByLabel('Launch Year',{exact:true}).fill('1959')
  await button('Launch 1959 Simulation').click()
  await button('Start Argentina finals').waitFor()
  await closeNotice()
  await button('Start Argentina finals').click()
  await p.getByRole('heading',{name:/March.*Argentina/}).waitFor()
  await button('Pause and return to timeline').click()
  await button('Start Ecuador finals').waitFor()
  await closeNotice()
  assert.equal(await button('Start Argentina finals').count(),0)
  await button('Start Ecuador finals').click()
  await p.getByRole('heading',{name:/December.*Ecuador/}).waitFor()
  await button('Sim Matchday').click()
  await p.getByTitle('Save and recovery').click()
  const download=p.waitForEvent('download')
  await button('Download timeline JSON').click()
  const snap=JSON.parse(readFileSync(await (await download).path(),'utf8'))
  assert.equal(snap.activeTournament.editionId,'COPA_AMERICA-1959-ECU')
  assert.equal(snap.ongoingTournaments[0].editionId,'COPA_AMERICA-1959')
  assert(snap.activeTournament.groups[0].matches.some(m=>m.played))
  assert(!snap.ongoingTournaments[0].groups[0].matches.some(m=>m.played))
  assert.deepEqual(errors,[])
  console.log('1959 Argentina parked, Ecuador started and simulated independently, both editions exported')
} catch(error){
  console.log((await p.locator('body').innerText()).slice(0,950))
  throw error
} finally{
  await browser.close()
  await server.close()
}
