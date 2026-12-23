import assert from 'node:assert/strict';
import {preview} from 'vite';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const port=8812;
const server=await preview({mode:'private',preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  for(const width of [320,1280]){
    const mobile=width<500;
    const context=await browser.newContext({viewport:{width,height:860},isMobile:mobile,hasTouch:mobile});
    try {
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.setDefaultTimeout(45000);
      await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
      await page.goto('http://127.0.0.1:'+port);
      const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
      const click=name=>mobile?button(name).tap():button(name).click();
      const mode=page.getByRole('navigation',{name:'Game mode'});
      const shared=mode.getByRole('button',{name:'Club + National',exact:true});
      const name='January combined test';
      await click('Enable club mode');
      await shared.click();
      await page.getByLabel('Start date',{exact:true}).fill('2027-01-01');
      await page.getByLabel('Search competitions').fill('ENG.1');
      await click(/^Add ENG.1 /);
      await page.getByLabel('Timeline name').fill(name);
      await page.getByLabel('Simulation seed').fill('19');
      await click('Create Club + National timeline');
      await page.getByText('Saved · Revision 1',{exact:true}).waitFor();
      await page.getByText('2027-01-01 · Club + National',{exact:true}).waitFor();
      await click('National competitions');
      assert.equal(await button('National competitions').getAttribute('aria-pressed'),'true');
      await page.getByLabel('National competition',{exact:true}).waitFor();
      const national=page.getByLabel('National competition',{exact:true});
      await national.selectOption({label:'2026 FIFA World Cup · Complete'});
      await page.getByText(/^Champion ·/).waitFor();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.getByLabel('Advance to date',{exact:true}).fill('2027-04-01');
      await click('Advance calendar');
      await page.getByText('Saved · Revision 2',{exact:true}).waitFor();
      await page.getByText('2027-04-01 · Club + National',{exact:true}).waitFor();
      await page.reload();
      await shared.click();
      await click(/^January combined test/);
      await page.getByText('2027-04-01 · Club + National',{exact:true}).waitFor();
      await click('National competitions');
      await page.getByLabel('National competition',{exact:true}).waitFor();
      await mode.getByRole('button',{name:'Clubs',exact:true}).click();
      await page.getByRole('heading',{name:'Club timelines',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:/^January combined test/}).count(),0);
      assert.deepEqual(errors,[]);
      console.log(width+'px · Created, advanced and reopened the shared calendar. Standalone clubs stayed separate.');
    } finally {await context.close();}
  }
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
