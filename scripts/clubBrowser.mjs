// Run after clubs:prepare and build, using the same browser variables as test:mobile.
import assert from 'node:assert/strict';
import {preview} from 'vite';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await preview({preview:{host:'127.0.0.1',port:8785,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  for(const width of [360,1280]){
    const context=await browser.newContext({viewport:{width,height:820},hasTouch:width<500,isMobile:width<500});
    await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    const p=await context.newPage();
    p.setDefaultTimeout(12000);
    const requests=[],errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('request',req=>{if(/ClubApp-|\/clubs\//.test(req.url())) requests.push(req.url())});
    const click=(name,page=p)=>page.getByRole('button',{name,exact:typeof name==='string'}).first().click();
    const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow at '+width);
    await p.goto('http://127.0.0.1:8785/');
    await p.getByTitle('Save and recovery').waitFor();
    assert.deepEqual(requests,[]);
    const journal=()=>p.evaluate(async()=>{
      const db=await new Promise((ok,fail)=>{
        const req=indexedDB.open('chronicle_pitch_timelines');
        req.onsuccess=()=>ok(req.result);
        req.onerror=()=>fail(req.error);
      });
      try {
        return await new Promise((ok,fail)=>{
          const req=db.transaction('records').objectStore('records').get('journal');
          req.onsuccess=()=>ok(req.result?.current.rev??0);
          req.onerror=()=>fail(req.error);
        });
      } finally {db.close()}
    });
    await p.waitForFunction(async()=> (await indexedDB.databases()).some(db=>db.name==='chronicle_pitch_timelines'));
    const national=await journal();
    await click('Enable club mode');
    await p.getByText(/270 of 270/).waitFor();
    await fits();
    assert(!requests.some(r=>r.includes('/core/')));
    await click(/^Add ENG\.1 /);
    await click(/^Add ENG\.2 /);
    await p.getByLabel('Timeline name').fill('Winter');
    await click('Create club timeline');
    await p.getByText('Saved · Revision 1').waitFor();
    await fits();
    assert.equal(requests.filter(r=>r.includes('/core/')).length,2);
    await click('Matches');
    await click('Edit result');
    await p.getByLabel('Home goals').fill('12');
    await click('Save score');
    await p.getByText('Saved · Revision 2').waitFor();
    await click('Clubs',p.getByRole('navigation',{name:'Competition views'}));
    assert(!requests.some(r=>r.includes('/detail/')));
    await p.getByLabel('Premier League simulation level').selectOption('detailed');
    await click('Player observations');
    await p.locator('main li').first().waitFor();
    assert.equal(requests.filter(r=>r.includes('/detail/')).length,1);
    await p.getByLabel('Premier League simulation level').selectOption('background');
    await p.getByText('Saved · Revision 4').waitFor();
    await p.reload();
    await click('Clubs');
    await click(/^Winter/);
    await click('Matches');
    await p.getByLabel('Match filter').selectOption('edits');
    await p.getByText(/^12 – /).first().waitFor();
    await p.getByText('Branch timeline',{exact:true}).click();
    await p.getByLabel('Branch name').fill('Alternative');
    await click('Save as new timeline');
    await p.getByRole('heading',{name:'Alternative'}).waitFor();
    await click('Start simulation');
    await click('Next season');
    await p.getByText('Saved · Revision 3').waitFor();
    await click('History');
    await click(/^2025-26/);
    await click('Club timelines');
    await p.getByLabel('Start date').selectOption('2026-07-01');
    await p.getByText(/204 of 204/).waitFor();
    await click(/^Add SWE\.1 /);
    await click('Create club timeline');
    await p.getByRole('heading',{name:/Allsvenskan/}).waitFor();
    await fits();
    await click('Club timelines');
    await p.getByLabel('Start date').selectOption('2026-07-01');
    await p.getByText(/204 of 204/).waitFor();
    await p.getByLabel('Association',{exact:true}).selectOption('GER');
    await click(/^Add GER\.Cup /);
    await p.getByText(/Starting simulation adds GER\.1/).waitFor();
    await click('Create club timeline');
    await click('Start simulation');
    await p.getByRole('heading',{name:/DFB-Pokal/}).waitFor();
    await click('Next season');
    await p.getByRole('heading',{name:/DFB-Pokal · 2027-28/}).waitFor();
    await click('History');
    await click(/^2026-27/);
    await fits();
    await click('Disable club mode');
    requests.length=0;
    await p.reload();
    await p.getByRole('button',{name:'Enable club mode'}).waitFor();
    assert.deepEqual(requests,[]);
    assert.equal(await journal(),national);
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(width,'px · lazy loading, club saves, isolation and navigation passed');
  }
} finally {await browser?.close();server.httpServer.close()}
