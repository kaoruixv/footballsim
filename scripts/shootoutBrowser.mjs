import {preview,createServer} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
import assert from 'node:assert/strict'
const config={host:'127.0.0.1',port:0,strictPort:true}
const server=await preview({preview:config})
const fixtures=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const {createCustomYearState}=await fixtures.ssrLoadModule('/src/engine/worldBuilder.ts')
const {createTournament,runFixtures,startFinalRounds}=await fixtures.ssrLoadModule('/src/engine/simulator.ts')
const {startTimeline}=await fixtures.ssrLoadModule('/src/engine/simulationContext.ts')
const {changeResult}=await fixtures.ssrLoadModule('/src/engine/matchChanges.ts')
const knockout=startTimeline(()=>{
 const state=createCustomYearState(2022)
 const cup=createTournament(2022,'WORLD_CUP',state.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')
 const {updatedTournament,updatedNations}=runFixtures(cup,state.nations,state.settings,{mode:'all'})
 return {...state,nations:updatedNations,activeTournament:startFinalRounds(updatedTournament,updatedNations)}
},399)
const first=knockout.activeTournament.knockoutMatches.find(m=>m.stage==='R16')
const data=JSON.stringify(changeResult(knockout,first.id,{score:[2,2],regulation:[1,1],kicks:[4,3]}))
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
 const open=async()=>{await click(/All Fixtures \(/);await p.locator('.fixture-tile').filter({hasText:/Round of 16/i}).first().getByRole('button',{name:/^Open match:/}).click()}
 await open()
 const read=async()=>p.getByRole('heading',{name:/^Shootout ·/i}).locator('..').innerText()
 const home=p.getByLabel('Shootout home',{exact:true}), away=p.getByLabel('Shootout away',{exact:true})
 const scores=async()=>Promise.all(['Home Score','Away Score','Shootout home','Shootout away'].map(s=>p.getByLabel(s,{exact:true}).inputValue()))
 const regen=()=>click('Regen Stats for Score')
 const initial=await scores()
 assert.deepEqual(initial,['2','2','4','3'])
 for(const [h,a] of [['4','3'],['3','0'],['3','5'],['8','7']]){
   await home.fill(h)
   await away.fill(a)
   const rolls=new Set()
   for(let i=0;i<3;i++){
     const prior=await p.getByRole('status').filter({hasText:'Stats regenerated'}).allInnerTexts()
     await regen()
     await p.waitForFunction(old=>Array.from(document.querySelectorAll('[role=status]')).some(el=>el.innerText.includes('Stats regenerated')&&!old.includes(el.innerText)),prior)
     const log=await read()
     assert.deepEqual(await scores(),['2','2',h,a])
     assert.equal((log.match(/scored/gi)??[]).length,Number(h)+Number(a))
     const rows=await p.getByRole('heading',{name:/^Shootout ·/i}).locator('..').getByRole('listitem').count()
     const summary=await p.getByRole('status').filter({hasText:'Stats regenerated'}).innerText()
     assert(summary.includes('Shootout '+h+'–'+a+' ('+rows+' kicks)'),summary)
     rolls.add(log)
   }
   assert.equal(rolls.size,3)
   console.log(width,'3 unique sequences for',h,a)
 }
 const final=await read()
 await click('Save Score & Stats')
 await home.waitFor({state:'hidden'})
 await p.getByText(/^Saved \d/).first().waitFor({state:"attached"})
 await p.reload({waitUntil:'domcontentloaded'})
 await click(/Continue Saved Timeline/)
 await p.keyboard.press('Escape')
 await open()
 await home.waitFor()
 assert.deepEqual(await read(),final)
 assert.deepEqual(errors,[])
 console.log(width,'passed save, reload, complete shootout log')
 await p.close()
 }
}finally{await browser.close();await server.close()}
