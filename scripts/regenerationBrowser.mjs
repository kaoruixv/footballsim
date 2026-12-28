import {openGroupAFirstFixture} from './fixtureNavigation.mjs'
import {preview,createServer} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
import assert from 'node:assert/strict'
const config={host:'127.0.0.1',port:0,strictPort:true}
const server=await preview({preview:config})
const fixtures=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const {createCustomYearState}=await fixtures.ssrLoadModule('/src/engine/worldBuilder.ts')
const {createTournament}=await fixtures.ssrLoadModule('/src/engine/simulator.ts')
const {startTimeline}=await fixtures.ssrLoadModule('/src/engine/simulationContext.ts')
const data=JSON.stringify(startTimeline(()=>{
 const state=createCustomYearState(2022)
 return {...state,activeTournament:createTournament(2022,'WORLD_CUP',state.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')}
},399))
await fixtures.close()
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
try{
 for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:920},isMobile:width<500,hasTouch:width<500})
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 p.setDefaultTimeout(20000)
 const button=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first()
 const click=async name=>button(name).click()
 const url=`http://127.0.0.1:${server.httpServer.address().port}/`
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
 await p.locator('input[type=file]').first().setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(data)})
 await click('Open timeline')
 await p.locator('dialog[aria-label="Save and recovery"]').waitFor({state:'hidden'})
 await p.keyboard.press('Escape')
 const open=async()=>{await click(/All Fixtures \(/);await openGroupAFirstFixture(p)}
 await open()
 await click('Simulate fixture')
 const stats=p.locator('.match-numbers .comparison')
 const goals=p.getByText('Goals & Assists',{exact:true}).locator('..')
 const read=async()=>({goals:await goals.innerText(),stats:await stats.allInnerTexts()})
 const score=async()=>Promise.all(['Home','Away'].map(s=>p.getByLabel(s+' Score',{exact:true}).inputValue()))
 const regen=async()=>{
   const prior=await p.getByText(/^Stats regenerated for /).allTextContents()
   await click('Regen Stats for Score')
   await p.waitForFunction(previous=>Array.from(document.querySelectorAll('[role=status]')).some(
     el=>el.textContent.startsWith('Stats regenerated for ')&&el.textContent!==previous),prior[0])
 }
 await stats.first().waitFor()
 const original=await score(),before=await read()
 await regen()
 assert.deepEqual(await score(),original)
 assert.notDeepEqual((await read()).stats,before.stats)
 for(const fixed of [['4','2'],['0','0'],['3','1']]){
   for(const [idx,side] of ['Home','Away'].entries())await p.getByLabel(side+' Score',{exact:true}).fill(fixed[idx])
   await regen()
   let prior=await read()
   for(let i=0;i<2;i++){
     await regen()
     const view=await read()
     assert.deepEqual(await score(),fixed)
     assert.notDeepEqual(view.stats,prior.stats)
     if(fixed[0]!=='0')assert.notEqual(view.goals,prior.goals)
     prior=view
   }
   const msg=p.getByRole('status').filter({hasText:'Stats regenerated for '+fixed.join('–')})
   console.log(width,await msg.innerText(),prior.stats.slice(0,3))
 }
 const counts=new Set()
 let penalty=false
 for(let i=0;i<45;i++){
   await regen()
   const summary=await p.getByRole('status').filter({hasText:'Stats regenerated for 3–1'}).innerText()
   const match=summary.match(/Cards (\d+) · Penalties (\d+)/)
   assert(match,summary)
   counts.add(match[1])
   assert.deepEqual(await score(),['3','1'])
   if(+match[2]>0){
     penalty=true
     await p.getByRole('heading',{name:'Penalties',exact:true}).waitFor()
     if(counts.size>1)break
   }
 }
 assert(penalty&&counts.size>1)
 console.log('Observed changing card totals and a penalty at 3–1',counts)
 const final=await read()
 await click('Save Score & Stats')
 await goals.waitFor({state:'hidden'})
 await p.getByText(/^Saved \d/).first().waitFor({state:"attached"})
 await p.reload({waitUntil:'domcontentloaded'})
 await click(/Continue Saved Timeline/)
 await p.keyboard.press('Escape')
 await open()
 await stats.first().waitFor()
 assert.deepEqual(await read(),final)
 assert.deepEqual(errors,[])
 console.log(width,'passed save, reload, full table and scoring details')
 await p.close()
 }
}finally{await browser.close();await server.close()}
