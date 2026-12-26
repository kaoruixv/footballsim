import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createServer,preview} from 'vite'
import {cases,checkDefinition,nationalWorld} from './stage5cNational.mjs'

import release from '../src/club/release.json' with {type:'json'}
const clubs='clubs/'+release.version+'/'
const pack=clubs+'2026-07-01/core/GIB.1.json'
assert.deepEqual(readdirSync('dist').sort(),['THIRD-PARTY-NOTICES.txt','assets','boundaries','club-profiles','clubs','competition-logos','flags','index.html','national-rosters.txt'])
// Only the audited public identity shards may accompany the versioned club packs.
const profiles=new Set(['coverage.json','verified-grounds.json',
  ...readdirSync('club-data/profiles/records').map(file=>'records/'+file)])
for(const path of readdirSync('dist',{recursive:true})){
  if(path.startsWith('club-profiles/')&&path!=='club-profiles/records'){
    const file=path.slice('club-profiles/'.length)
    assert(/^(coverage|verified-grounds|records\/[a-f0-9]{2})\.json$/.test(file)&&profiles.has(file),'Unexpected profile asset '+path)
    profiles.delete(file)
    assert(readFileSync('dist/'+path).equals(readFileSync('club-data/profiles/'+file)),path)
    continue
  }
  if(path==='clubs'||path==='clubs/'+release.version||path.startsWith(clubs))continue
  assert(!/(^|\/)(clubs|crests|squad|detail)(\/|$)|\.json$/i.test(path),'Unexpected private asset '+path)
}
assert.equal(profiles.size,0,'Missing public profile files')
async function nationalCopies(browser,base){
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false},
    optimizeDeps:{noDiscovery:true},appType:'custom'})
  let world
  try{world=await nationalWorld(name=>vite.ssrLoadModule('/src/'+name+'.ts'))}
  finally{await vite.close()}
  for(const width of [320,1280]){
    const mobile=width===320
    const page=await browser.newPage({viewport:{width,height:910},isMobile:mobile,hasTouch:mobile})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>{
      const url=r.request().url()
      if(/\/(clubs|club-profiles)\//.test(url))errors.push(url)
      return url.startsWith(base)?r.continue():r.abort()
    })
    const button=name=>page.getByRole('button',{name,exact:true}).first()
    const click=name=>mobile?button(name).tap():button(name).click()
    await page.goto(base)
    await page.getByTitle('Save and recovery').waitFor()
    await page.locator('input[type=file]').first().setInputFiles({
      name:'national.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(world))
    })
    await click('Open timeline')
    await page.locator('dialog[aria-label="Save and recovery"]').waitFor({state:'hidden'})
    const format=page.getByRole('dialog',{name:/ format$/}).first()
    await format.waitFor()
    await page.keyboard.press('Escape')
    await format.waitFor({state:'hidden'})
    if(mobile)await click('Menu')
    await click('Competition Workshop')
    for(const test of cases){
      const name='QA '+test.teamCount
      const total=test.matches.reduce((sum,n)=>sum+n,0)
      await click('Library')
      await click(name)
      await page.getByRole('heading',{name:total+' fixtures',exact:true}).waitFor()
      assert(await button('Simulate').isEnabled())
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      if(await button('Export JSON').isHidden())await click('Template tools')
      const download=page.waitForEvent('download')
      await click('Export JSON')
      const path=await (await download).path()
      checkDefinition(JSON.parse(readFileSync(path,'utf8')),test)
      // Clear the draft so a failed import cannot pass by simulating the copy.
      await click('New template')
      await page.getByLabel('Competition name').fill('Before import')
      await page.getByLabel('Import template file').setInputFiles(path)
      await page.getByRole('heading',{name:total+' fixtures',exact:true}).waitFor()
      assert.equal(await page.getByLabel('Competition name').inputValue(),name+' · Copy')
      await click('Simulate')
      await page.getByText(new RegExp('^'+total+' matches ·')).waitFor()
      await click('Replay seed')
      await page.getByText('Replay matches the saved edition.').waitFor()
    }
    assert.deepEqual(errors,[])
    await page.context().close()
    console.log(width,'px · three national copies, eligibility, hosts, export, import, simulation and replay passed')
  }
}

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright')
let browser
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
try {
  const base=`http://127.0.0.1:${server.httpServer.address().port}/`
  const home=await (await fetch(base)).text()
  assert(home.includes('id="root"'))
  assert.equal((await (await fetch(base+pack)).json()).competition,'GIB.1')
  for(const path of ['clubs/c0-9/2026-07-01/index.json',clubs+'legacy/c0-5/2026-07-01/core/GIB.1.json']){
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
    if(/\/(clubs|club-profiles)\//.test(url))requests.push(url)
    return url.startsWith(base)?route.continue():route.abort()
  })
  await page.goto(base)
  const tap=name=>page.getByRole('button',{name,exact:true}).first().tap()
  await page.getByRole('heading',{name:'Start an international timeline',exact:true}).waitFor()
  await page.getByRole('button',{name:'Clubs',exact:true}).waitFor()
  await page.getByRole('button',{name:'Club + National',exact:true}).waitFor()
  await tap('Competition Workshop')
  await tap('Teams')
  assert.equal(await page.getByLabel('Team pool').count(),1)
  await page.getByLabel('Search teams').waitFor()
  assert.equal(await page.getByLabel('Club timeline').count(),0)
  await tap('Format')
  await tap('Simulate')
  await tap('Replay seed')
  await page.getByText('Replay matches the saved edition.').waitFor()
  assert.deepEqual(errors,[])
  assert.deepEqual(requests,[])
  console.log('Club modes available. National Workshop replay passed without loading club data.')
  await nationalCopies(browser,base)
}finally{await browser?.close();server.httpServer.close()}
