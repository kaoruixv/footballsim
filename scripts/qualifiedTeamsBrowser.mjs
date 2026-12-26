// Adapted from the passed public 0.8.1/0.8.2 qualification browser QA.
import {preview} from 'vite'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
let browser;
try {
browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
const p=await browser.newPage({viewport:{width:1360,height:1000}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(15000)
await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
const click=async name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`,{waitUntil:'domcontentloaded'})
await p.getByLabel('Launch Year',{exact:true}).fill('2026')
await click('Launch 2026 Simulation')
await p.getByRole('dialog',{name:'FIFA World Cup format'}).getByRole('button',{name:'Close',exact:true}).click()
await p.getByRole('checkbox',{name:/Use historical draws for qualifying/}).first().check()
await click('Start 2026 Historical Qualifiers')
const summary=p.locator('summary').filter({hasText:'Qualified teams'})
const list=summary.locator('..')
await summary.click()
const check=async n=>{
await summary.filter({hasText:n+' / 48'}).waitFor()
assert.equal(await list.locator('li').count(),n)
console.log(await summary.innerText())
}
await check(3)
await click(/UEFA .*direct/)
await click('Sim Group A')
await check(4)
await click('Sim All Qualifiers')
await check(46)
for(const width of [320,390,768,1360]){
await p.setViewportSize({width,height:920})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
}
await click(/Draw Qualification Playoffs/)
await click('Sim All Playoffs')
await check(48)
await click('Draw 48-Team Finals')
await check(48)
await summary.click()
await click('Redraw Groups')
assert.deepEqual(errors,[])
console.log('Draw and redraw passed')
}finally{await browser?.close();await server.close()}
