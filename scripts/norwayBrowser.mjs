import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const server=await createServer({server:{host:'127.0.0.1',port:Number(process.env.NORWAY_QA_PORT??39875),strictPort:false,watch:null,hmr:false},cacheDir:'node_modules/.vite-norway-'+process.pid})
await server.listen()
const port=server.httpServer.address().port
let browser,p
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
 for(const qualifier of [false,true]){
 p=await browser.newPage({viewport:{width:1360,height:1100}})
 p.setDefaultTimeout(45000)
 p.on('pageerror',e=>console.log(e.message))
 const editor=p.locator('.team-editor')
 const click=(name,root=p)=>root.getByRole('button',{name,exact:typeof name==='string'}).first().click()
 await p.goto('http://127.0.0.1:'+port+'/')
 await p.getByRole('spinbutton',{name:'Launch Year',exact:true}).fill('2026')
 await click('Launch 2026 Simulation')
 await p.getByRole('dialog',{name:'FIFA World Cup format'}).waitFor()
 for(const d of await p.locator('dialog[open]').all())await p.keyboard.press('Escape')
 if(qualifier)await click(/^Start 2026 (Historical )?Qualifiers$/)
 await click(/World Rankings/)
 await click(/View profile for Norway/)
 await click('Squad & tactics')
 await editor.getByLabel('Formation').selectOption('4-3-3')
 const picker=editor.getByLabel(/Assign /).first()
 const inspect=async()=>{
   const options=await picker.locator('option').evaluateAll(os=>os.map(o=>[o.value,o.text]))
   console.log(options)
   assert(options.length>=11)
   assert(!/Magnus Olsen|Sander Solberg|Oskar Nilsson|Generated|gen_norway|db_norway|\/cover\//.test(JSON.stringify(options)))
   assert.equal(options.filter(([,text])=>text.endsWith(' · XI')).length,11)
   assert(options.some(([id])=>id==='nor_haaland'))
 }
 assert.match(await editor.innerText(),qualifier?/2026 FIFA World Cup.*2025 selection/:/2026 selection/)
 await inspect()
 if(process.argv[2])await editor.screenshot({path:qualifier?process.argv[2]:process.argv[2].replace(/\.png$/,'-preview.png')})
 await click('Auto pick XI & bench',editor)
 await inspect()
 await click('Bench',editor)
 const bench=await editor.locator('select').evaluateAll(ns=>ns.map(n=>n.value))
 assert(bench.length>0&&bench.every(id=>!/^gen_|^db_|\/cover\//.test(id)))
 console.log('Bench',bench)
 await click('Lineup',editor)
 const target=await picker.locator('option:enabled').last().getAttribute('value')
 await picker.selectOption(target)
 await click('Save team plan',editor)
 await editor.getByText('Norway · Managed').waitFor()
 await click('Squad & tactics')
 await click('Squad & tactics')
 assert.equal(await picker.inputValue(),target)
 await inspect()
 console.log('Norway',qualifier?'World Cup qualifier':'2026 preview','automatic and saved manual 4-3-3 passed',target)
 if(qualifier){
   await p.keyboard.press('Escape')
   await click(/Tournament Hub/)
   await click('Sim All Qualifiers')
   await p.getByRole('button',{name:/Draw Qualification Playoffs/}).first().waitFor({timeout:90000})
   const download=async()=>{
     await p.getByTitle('Save and recovery').first().click()
     const file=p.waitForEvent('download')
     await click('Download timeline JSON')
     const state=JSON.parse(await readFile(await (await file).path(),'utf8'))
     await click('Close save menu')
     return state
   }
   const exported=await download()
   assert(exported.settings.management.teams.norway.starters.includes(target))
   const games=exported.activeTournament.qualificationZones.flatMap(z=>
      [...z.groups,...(z.completedRounds??[]).flatMap(r=>r.groups)].flatMap(g=>g.matches))
      .filter(m=>m.played&&[m.homeId,m.awayId].includes('norway'))
   assert(games.length)
   const detailed=games.filter(m=>m.stats?.lineups?.norway)
   assert(detailed.some(m=>m.stats.lineups.norway.some(a=>a.on===0&&a.playerId===target)))
   for(const game of games){
     assert(game.stats.teamOnly||game.stats.lineups.norway.filter(a=>a.on===0).length===11)
     assert(!/Magnus Olsen|Sander Solberg|Oskar Nilsson|gen_norway|db_norway|\/cover\//.test(JSON.stringify(game)))
     for(const a of Object.values(game.stats.lineups??{}).flat())assert(a.playerId&&!a.generated)
   }
   console.log('Norway browser fixture export',games.length,'games',games.length-detailed.length,'team-only',
     detailed.map(m=>[m.fixtureDate,m.homeId,m.awayId,m.homeScore,m.awayScore,m.stats.lineups.norway.map(a=>a.playerId)]))
   const played=detailed.find(m=>m.stats.lineups.norway.some(a=>a.on===0&&a.playerId===target))
   await p.close()
   p=await browser.newPage({viewport:{width:1360,height:1100}})
   p.setDefaultTimeout(30000)
   await p.goto('http://127.0.0.1:'+port+'/')
   await p.locator('input[type=file]').first().setInputFiles({name:'Norway.json',mimeType:'application/json',
     buffer:Buffer.from(JSON.stringify(exported))})
   await click('Open timeline')
   await p.locator('dialog[aria-label="Save and recovery"]').waitFor({state:'hidden'})
   await p.keyboard.press('Escape')
   await click(/Tournament Hub/)
   await click(/All Fixtures \(/)
   await p.getByLabel('Search nation or scorer').fill('Norway')
   const tile=p.locator('.fixture-tile').filter({hasText:exported.nations[played.homeId].name})
     .filter({hasText:exported.nations[played.awayId].name}).filter({hasText:'MD '+played.matchday})
   await tile.first().waitFor()
   assert.equal(await tile.count(),1)
   await tile.getByRole('button',{name:/^Open match:/}).click()
   await click('Replay fixture')
   await click('Skip to result')
   const room=p.locator('.match-room')
   assert.doesNotMatch(await room.innerText(),/Magnus Olsen|Sander Solberg|Oskar Nilsson|Generated|Reserve (DF|FW|MF|GK)/)
   if(process.argv[2])await room.screenshot({path:process.argv[2].replace(/\.png$/,'-replay.png')})
   await click('Match report')
   await p.keyboard.press('Escape')
   const replayed=await download()
   assert.deepEqual(replayed.activeTournament,exported.activeTournament)
   assert.deepEqual(replayed.settings.management,exported.settings.management)
   console.log('Norway JSON import, replay, report and re-export passed',played.id,played.fixtureDate??played.matchYear)

 }
 await p.close()
 }
} catch(e){if(p)console.log((await p.locator('body').innerText()).slice(0,1600));throw e}
finally{await browser?.close();await server.close()}
