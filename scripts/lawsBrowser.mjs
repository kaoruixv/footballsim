import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright-core')
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
const errors=[]
try{
 for(const year of [2026,2027]){
  const p=await browser.newPage({viewport:{width:1440,height:940}})
  await p.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
  p.setDefaultTimeout(15000)
  p.on('pageerror',e=>errors.push(e.message))
  const button=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first()
  await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`)
  await p.getByLabel('Launch Year',{exact:true}).fill(String(year))
  const select=p.getByLabel('Match model',{exact:true})
  const model=year===2026?'neutral':'calibrated'
  assert.equal(await select.inputValue(),'classic')
  await select.selectOption(model)
  await button('Launch '+year+' Simulation').click()
  await button(/World Rankings/).waitFor()
  const notice=p.locator('dialog[open][aria-label$=" format"]')
  await notice.first().waitFor({timeout:800}).catch(()=>{})
  while(await notice.count())await notice.last().getByRole('button',{name:'Close',exact:true}).click()
  await p.getByTitle('Save and recovery').click()
  const download=p.waitForEvent('download')
  await button('Download timeline JSON').click()
  const snap=JSON.parse(readFileSync(await (await download).path(),'utf8'))
  assert.equal(snap.settings.matchModel,model)
  await p.keyboard.press('Escape')
  await button(/World Rankings/).click()
  await p.getByPlaceholder('Search nation or code...').fill('Portugal')
  await button('View profile for Portugal').click()
  const info=p.getByText('How squad records are classified')
  await info.click()
  assert.equal(await p.getByText('Cristiano Ronaldo',{exact:true}).count(),Number(year===2026))
  await info.evaluate(el=>el.scrollIntoView({block:'start'}))
  await p.screenshot({path:(process.env.QA_DIR||'/private/tmp')+'/portugal-'+year+'.png'})
  await p.setViewportSize({width:390,height:850})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.close()
  console.log('Portugal',year,'roster, provenance and',model,'export passed')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.httpServer.close()}
