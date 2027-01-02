// Production launcher and dated save reopen on isolated desktop and mobile profiles.
import assert from 'node:assert/strict';
import {preview} from 'vite';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const url=`http://127.0.0.1:${server.httpServer.address().port}/`;
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport});
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    const click=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first().click();
    const date=d=>page.getByRole('button',{name:'Jump to date · '+d,exact:true});
    await page.goto(url);
    await page.getByLabel('Launch Year',{exact:true}).waitFor();
    await click('Start Date');
    const input=page.locator('#national-start-date');
    assert.equal(await input.getAttribute('min'),'2025-07-01');
    assert.equal(await input.getAttribute('max'),'2027-01-02');
    for(const d of ['2027-01-01','2027-01-02']){
      await input.fill(d);
      assert(await input.evaluate(el=>el.checkValidity()),d+' valid start date');
      const launch=page.getByRole('button',{name:'Launch '+d+' Simulation',exact:true});
      assert.equal(await launch.count(),2,'Both hero and setup launch controls should use the selected date');
      for(const control of await launch.all())assert(await control.isEnabled());
    }
    await input.fill('2027-01-03');
    await page.getByRole('alert').filter({hasText:'2027-01-02'}).waitFor();
    await input.fill('2026-07-01');
    await click('Launch 2026-07-01 Simulation');
    await date('2026-07-01').waitFor({timeout:60000});
    const format=page.getByRole('dialog',{name:'FIFA World Cup format',exact:true});
    await format.getByRole('button',{name:'Close',exact:true}).click();
    await format.waitFor({state:'hidden'});
    const calendar=page.getByRole('region',{name:'National calendar',exact:true});
    const selected=calendar.getByLabel('Calendar date',{exact:true});
    assert.equal(await selected.inputValue(),'2026-07-01');
    assert.equal(await calendar.getByRole('button',{name:'Open schedule'}).count(),0);
    await date('2026-07-01').click();
    await page.getByLabel('Timeline date',{exact:true}).fill('2026-07-03');
    await click('Apply date');
    await date('2026-07-03').waitFor({timeout:60000});
    await page.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).waitFor({timeout:60000});
    await page.reload();
    await click(/Continue Saved Timeline/);
    await date('2026-07-03').waitFor();
    await format.getByRole('button',{name:'Close',exact:true}).click();
    await format.waitFor({state:'hidden'});
    assert.equal(await selected.inputValue(),'2026-07-03');
    await calendar.getByRole('button',{name:'Advance 1 day',exact:true}).click();
    await date('2026-07-04').waitFor({timeout:60000});
    assert.equal(await selected.inputValue(),'2026-07-04');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${viewport.width}px dated launcher, date advance, saved clock reopen`);
    await page.context().close();
  }
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
