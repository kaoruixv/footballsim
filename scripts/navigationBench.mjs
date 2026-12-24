// Alternate fresh, local browser contexts. Time DOM readiness rather than network speed.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {resolve,sep} from 'node:path'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
const roots={before:resolve(process.env.BASELINE_DIST??'dist'),after:resolve('dist')}
const samples={before:[],after:[]}
try{
  for(const key of ['before','after','after','before','before','after','after','before','before','after']){
    const root=roots[key]
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    await page.route('**/*',r=>{
      const u=new URL(r.request().url())
      const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname))
      return u.origin==='http://localhost'&&file.startsWith(root+sep)&&existsSync(file)?r.fulfill({path:file}):r.abort()
    })
    await page.addInitScript(()=>{
      document.addEventListener('click',()=>window.started=performance.now(),true)
      const observer=new MutationObserver(()=>{
        if(!window.startup && document.querySelector('[title="Save and recovery"]'))window.startup=performance.now()
        if(window.started && document.querySelector('[data-territory]')){
          window.elapsed=performance.now()-window.started
          window.started=0
        }
      })
      observer.observe(document,{subtree:true,childList:true})
    })
    await page.goto('http://localhost/')
    const click=name=>page.getByRole('button',{name,exact:true}).first().click()
    await page.getByLabel('Launch Year',{exact:true}).fill('2026')
    await click('Launch 2026 Simulation')
    await page.getByRole('dialog',{name:/ format$/}).first().waitFor()
    await page.keyboard.press('Escape')
    await page.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).waitFor()
    await click('World Map')
    await page.locator('[data-territory]').first().waitFor()
    await click('Archive Games')
    await page.getByText(/All-Time Scorers/).first().waitFor()
    await click('World Map')
    await page.locator('[data-territory]').first().waitFor()
    const sample=await page.evaluate(()=>[window.startup,window.elapsed].map(Math.round))
    assert(sample.every(t=>t>0))
    samples[key].push(sample)
    await page.context().close()
  }
  for(const [key,root] of Object.entries(roots)){
    const assets=resolve(root,'assets')
    const bytes=readdirSync(assets).filter(s=>s.endsWith('.js')).reduce((n,s)=>n+statSync(resolve(assets,s)).size,0)
    const median=i=>samples[key].map(a=>a[i]).sort((a,b)=>a-b)[2]
    console.log(key,{bytes,samples:samples[key],startupMs:median(0),reopenMapMs:median(1)})
  }
}finally{await browser.close()}
