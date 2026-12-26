import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
const root=`http://127.0.0.1:${server.httpServer.address().port}/`
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--disable-background-networking']})
try{
 for (const mode of ['round','historical','seeded']){
 const year=mode==='round'?2018:2026
 const p=await browser.newPage({viewport:{width:1360,height:1000}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(12000)
 const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first()
 const click=async name=>{
   await btn(name).click()
   await p.locator('dialog.simulation-progress').waitFor({state:'hidden'})
 }
 const cb=name=>p.getByRole('checkbox',{name,exact:typeof name==='string'}).first()
 await p.route('**/*',route=>route.request().url().startsWith(root)&&route.request().method()==='GET'?route.continue():route.abort())
 const response=await p.goto(root,{waitUntil:'domcontentloaded'})
 assert.equal(response.status(),200)
 console.log(mode,response.url(),await p.locator('script[type=module]').first().getAttribute('src'))
 await p.getByLabel('Launch Year',{exact:true}).fill(String(year))
 await click('Launch '+year+' Simulation')


 const launch=cb(/Use historical draws for qualifying/)
 await launch.waitFor()
 await p.waitForTimeout(250)
 for(let i=0;i<10 && await p.locator('dialog[open]').count();i++){
    await p.keyboard.press('Escape')
    await p.waitForTimeout(90)
 }
 assert.equal(await launch.isChecked(),false)
 await launch.uncheck()
 await btn('Start '+year+' Qualifiers').waitFor()
 if(mode==='historical')await click('Start '+year+' Qualifiers')
 else{
   await launch.check()
   await click('Start '+year+' Historical Qualifiers')
 }
 console.log((await p.locator('.cup-header').innerText()).slice(0,480))
 const option=cb('Use historical finals draw')
 assert.equal(await option.count(),0)
 if(mode==='round'){
   await click(/AFC .*direct/)
   const two=cb('Use historical Round 2 draw')
   const three=cb('Use historical Round 3 draw')
   await two.waitFor()
   await click('Sim Matchday')
   await click('Sim Matchday')
   await btn(/Advance AFC .*Round 2/).waitFor()
   assert.equal(await two.isChecked(),false)
   await two.check()
   await two.uncheck()
   assert.equal(await three.isChecked(),false)
   await click(/Advance AFC .*Round 2/)
   await two.waitFor({state:'hidden'})
   assert.equal(await three.isChecked(),false)
   console.log((await p.locator('.cup-header').innerText()).slice(0,350))
 }else{
   if(mode==='seeded'){
     // Check the four regions with a new draw after their opening stage.
     for(const [code,round] of [['AFC',2],['CONCACAF',2],['UEFA',2],['OFC',3]]){
       await click(new RegExp(code+' .*direct'))
       if(code==='OFC')await click('Sim Zone')
       const control=cb('Use historical Round '+round+' draw')
       await control.waitFor()
       assert.equal(await control.isChecked(),false,code)
       await control.check()
       await control.uncheck()
     }
   }
   await click('Sim All Qualifiers')
   await btn(/Draw Qualification Playoffs/).waitFor()
   {
     const paths=cb(/Use historical intercontinental playoff draw/)
     await paths.waitFor()
     assert.equal(await paths.isChecked(),false)
     await paths.check()
     if(mode==='seeded')await paths.uncheck()
     await click(/Draw Qualification Playoffs/)
     assert.equal(await paths.count(),0)
     assert.equal(await p.getByText('Historical paths ·',{exact:true}).count(),mode==='historical'?1:0)
     assert.equal(await option.count(),0)
     await click('Sim All Playoffs')
   }
   console.log((await p.locator('.cup-header').innerText()).slice(0,500))
   await option.waitFor()
   assert.equal(await option.isChecked(),false)
   await option.check()
   if(mode==='seeded') await option.uncheck()
   else{
     await p.waitForTimeout(1200)
     await p.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).waitFor()
     await p.reload({waitUntil:'domcontentloaded'})
     await click(/Continue Saved Timeline/)
     await p.keyboard.press('Escape')
     assert(await option.isChecked())
   }
   for(const width of [320,1360]){
     await p.setViewportSize({width,height:1000})
     await p.waitForTimeout(150)
     await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(200)
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   }
   await click(/Draw (48-Team )?Finals/)
   await btn('Sim Matchday').waitFor()
   assert.equal(await option.count(),0)
   console.log((await p.locator('.cup-header').innerText()).slice(0,350))
   assert.equal(await p.locator('.cup-header').getByText('Historical finals draw',{exact:true}).count(),mode==='historical'?1:0)
   if(mode==='historical')await p.getByText(/^Historical finals groups/).first().waitFor()
 }
 assert.deepEqual(errors,[])
 await p.close()
 console.log(mode,'passed')
 }
}finally{await browser.close();await server?.close()}
