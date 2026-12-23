import release from '../src/club/release.json' with {type:'json'}
// Run against the default production build with private inputs present.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {preview} from 'vite'

const clubs='clubs/'+release.version+'/'
const pack=clubs+'2026-07-01/core/GIB.1.json'
assert(existsSync('public/'+pack),'Prepare the active private packs before testing exclusion')
assert.deepEqual(readdirSync('dist').sort(),['THIRD-PARTY-NOTICES.txt','assets','boundaries','flags','index.html'])
for(const path of readdirSync('dist',{recursive:true})){
  assert(!/(^|\/)(clubs|crests|squad|detail)(\/|$)|\.json$/i.test(path),'Unexpected private asset '+path)
}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
let browser
const server=await preview({preview:{host:'127.0.0.1',port:8798,strictPort:true}})
try {
  const base='http://127.0.0.1:8798/'
  const home=await (await fetch(base)).text()
  assert(home.includes('id="root"'))
  for(const path of [pack,clubs+'2026-07-01/index.json',clubs+'legacy/c0-5/2026-07-01/core/GIB.1.json']){
    const res=await fetch(base+path)
    // SPA previews may answer unknown routes with the public entry page.
    assert(res.status===404 || res.status===200 && await res.text()===home,'Public preview exposed '+path)
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN})
  const page=await browser.newPage({viewport:{width:390,height:850},isMobile:true,hasTouch:true})
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const url=route.request().url()
    if(url.includes('/clubs/'))requests.push(url)
    return url.startsWith(base)?route.continue():route.abort()
  })
  await page.goto(base)
  const tap=name=>page.getByRole('button',{name,exact:true}).first().tap()
  await tap('Competition Workshop')
  await tap('Simulate')
  await tap('Replay seed')
  await page.getByText('Replay matches the saved edition.').waitFor()
  assert.deepEqual(errors,[])
  assert.deepEqual(requests,[])
  console.log('Public build excludes club files, serves no private JSON and supports national Workshop replay.')
}finally{await browser?.close();server.httpServer.close()}
