import {preview} from 'vite'
import assert from 'node:assert/strict'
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
  for(const year of [2024,2026,2028]){
    await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`)
    // Custom-year starts stop at 2027. Use the format picker for the 2028/29 preview.
    const launch=Math.min(year,2026)
    await p.getByLabel('Launch Year',{exact:true}).fill(String(launch))
    await button('Launch '+launch+' Simulation').click()
    await closeNotice()
    if(year===2028){
      await p.getByRole('button',{name:/format.*2027.*54 teams/i}).first().click()
      await button('Other formats').click()
      await button('Three leagues of 18 · six matches each').click()
    }
    await button('Start League Phase').click()
    await closeNotice()
    await button('Sim All Groups').click()
    await button('Launch League A Finals').waitFor()
    const league=async tier=>p.getByRole('button',{name:new RegExp('^League '+tier+' \\(')}).first().click()
    const rows=p.locator('.standings tbody tr[data-nation-id]')
    const count=async color=>rows.evaluateAll((rs,c)=>rs.filter(r=>r.className.includes('bg-'+c+'-')&&getComputedStyle(r).backgroundColor!=='rgba(0, 0, 0, 0)').length,color)
    await league('C')
    for(const width of [1440,390]){
      await p.setViewportSize({width,height:940})
      assert.equal(await count('emerald'),year===2028?3:4)
      assert.equal(await count('sky'),year===2028?6:4)
      assert.equal(await count('amber'),year===2024?2:0)
      assert.equal(await count('rose'),year===2024?2:0)
      assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))
    }
    if(year!==2028){
      await league('D')
      assert.equal(await count('emerald'),year===2024?2:6)
      assert.equal(await count('sky'),year===2024?2:0)
    }
    await p.setViewportSize({width:1440,height:940})
    console.log(year,'UNL group highlights passed')
  }
  await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`)
  await p.getByRole('navigation',{name:'Game mode'}).getByRole('button',{name:'Club + National',exact:true}).click()
  await p.getByLabel('Start date',{exact:true}).fill('2027-01-01')
  await p.getByLabel('Search competitions').fill('ENG.1')
  await p.getByRole('button',{name:/^Add ENG.1 /}).first().click()
  await p.getByLabel('Timeline name').fill('UNL standings check')
  await button('Create Club + National timeline').click()
  await p.getByText('Saved · Revision 1',{exact:true}).waitFor({timeout:45000})
  await button('National calendar').click()
  const select=p.getByLabel('National competition',{exact:true})
  const key=await select.locator('option').filter({hasText:/2027 UEFA Nations League/}).first().getAttribute('value')
  await select.selectOption(key)
  await p.locator('summary').filter({hasText:'Group standings'}).click()
  const compact=p.locator('table').filter({hasText:'League C Group'})
  assert.equal(await compact.count(),4)
  assert.equal(await compact.locator('tr[class*="bg-sky-"]').count(),4)
  assert.equal(await compact.locator('tr[class*="bg-rose-"]').count(),0)
  assert.equal(await p.locator('table').filter({hasText:'League D Group'}).locator('tr[class*="bg-emerald-"]').count(),6)
  await button('Open competition controls').click()
  await button('Finals Groups (14)').click()
  await p.getByRole('button',{name:/^League C \(/}).first().click()
  assert.equal(await p.locator('.standings tr[class*="bg-sky-"]').count(),4)
  console.log('Club + National compact and embedded UNL standings passed')
  assert.deepEqual(errors,[])
}catch(e){
  console.error((await p.locator('body').innerText()).slice(0,650),errors.slice(0,1))
  throw e
}finally{await browser.close();await server.close()}
