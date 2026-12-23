import {records} from './stage5cCopyBrowser.mjs';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import release from '../src/club/release.json' with {type:'json'};

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const fullScope=process.argv.includes('--full-scope');
const port=8812;
const server=await preview({mode:'private',preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;

async function savedUefaFixtures(page,name) {
  return page.evaluate(async name=>{
    const read=request=>new Promise((resolve,reject)=>{
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    const db=await read(indexedDB.open('chronicle_pitch_clubs'));
    try {
      const saves=await read(db.transaction('timelines').objectStore('timelines').getAll());
      const timeline=saves.find(save=>save.name===name);
      const editions=timeline.snapshot.simulation.state.editions.filter(edition=>
        edition.competition.startsWith('UEFA.')&&edition.season==='2026-27');
      return {
        date:timeline.date,
        database:timeline.database,
        start:timeline.start,
        nationalYear:timeline.national.world.currentYear,
        competitions:timeline.snapshot.packs.length,
        uefa:Object.fromEntries(editions.map(edition=>[edition.competition,{
          played:edition.fixtures.filter(fixture=>fixture.stage==='league'&&fixture.score).length,
          remaining:edition.fixtures.filter(fixture=>fixture.stage==='league'&&!fixture.score).length,
          roundOf16:edition.fixtures.filter(fixture=>fixture.stage==='R16'&&fixture.score).length,
        }])),
      };
    }finally{db.close()}
  },name);
}

try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  for(const width of [320,1280]){
    const mobile=width<500;
    const context=await browser.newContext({viewport:{width,height:860},isMobile:mobile,hasTouch:mobile});
    try {
      const page=await context.newPage();
      const errors=[];
      const clubPacks=new Set();
      page.on('pageerror',error=>errors.push(error.message));
      page.on('response',response=>{
        const path=new URL(response.url()).pathname;
        if(response.ok()&&path.startsWith('/clubs/')&&path.includes('/core/'))clubPacks.add(path);
      });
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
      if(fullScope){
        await page.getByText(/^70 of 70 competitions/).waitFor();
        const candidates=/^Add [A-Z]{3,4}\./;
        assert.equal(await page.getByRole('button',{name:candidates}).count(),70);
        for(let i=0;i<70;i++)await click(candidates);
        await page.getByRole('heading',{name:'Selected competitions · 70',exact:true}).waitFor();
      }else{
        await page.getByLabel('Search competitions').fill('ENG.1');
        await click(/^Add ENG.1 /);
      }
      await page.getByLabel('Timeline name').fill(name);
      await page.getByLabel('Simulation seed').fill('19');
      await click('Create Club + National timeline');
      await page.getByText('Saved · Revision 1',{exact:true}).waitFor();
      await page.getByText('2027-01-01 · Club + National',{exact:true}).waitFor();
      await page.getByText('Club data snapshot · 1 July 2026 · Simulated lead-in',{exact:true}).waitFor();
      if(fullScope){
        assert.deepEqual(await savedUefaFixtures(page,name),{
          date:'2027-01-01',database:release.version,start:'2026-07-01',nationalYear:2027,competitions:70,uefa:{
            'UEFA.cl':{played:108,remaining:36,roundOf16:0},
            'UEFA.el':{played:108,remaining:36,roundOf16:0},
            'UEFA.co':{played:108,remaining:0,roundOf16:0},
          },
        });
        const competition=page.getByLabel('Competition',{exact:true});
        const core='/clubs/'+release.version+'/2026-07-01/core/';
        for(const code of ['UEFA.cl','UEFA.el','UEFA.co']){
          assert(clubPacks.has(core+code+'.json'));
          await competition.selectOption(code);
          await click('Matches');
          await page.getByLabel('Match filter').waitFor();
        }
        for(const code of ['POR.2','CZE.2'])assert(clubPacks.delete(core+code+'.json'));
        assert.equal(clubPacks.size,70);
        assert([...clubPacks].every(path=>path.startsWith(core)));
      }
      if(!fullScope){
        // The national field and draft date follow the live shared timeline.
        // A Workshop run must not advance either side of the source save.
        const before=await page.evaluate(records);
        await page.locator('fieldset').getByRole('button',{name:'Competition Workshop'}).first().click();
        await page.locator('.cw-head').getByText(/2027 .* January combined test · 2027-01-01/).waitFor();
        await click('Library');
        await click(/^ENG\.1 ·/);
        await page.getByRole('heading',{name:'380 fixtures',exact:true}).waitFor();
        assert((await page.locator('.cw-dates').textContent()).startsWith('2027-01-01'));
        await click('Teams');
        await page.getByLabel('Team pool').selectOption('nations');
        await page.getByLabel('Search teams').fill('France');
        await page.locator('.cw-picker button').first().click();
        await click('Format');
        await click('Knockout cup');
        await click('Simulate');
        await click('Replay seed');
        await page.getByText('Replay matches the saved edition.').waitFor();
        assert.deepEqual(await page.evaluate(records),before);
        await click('Back to simulator');
        console.log(width+'px · Shared league copy, mixed knockout and replay left both club stores unchanged.');
      }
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
      if(!fullScope){
        // Selecting a combined save from the home screen must also switch
        // its national year. Returning to the default must not change the save.
        const stored=await page.evaluate(records);
        await click('Competition Workshop');
        const source=page.getByRole('combobox',{name:'Club timeline',exact:true});
        await source.selectOption(stored[1][0].id);
        await page.locator('.cw-head').getByText(/2027 .* January combined test · 2027-04-01/).waitFor();
        await source.selectOption('');
        await page.locator('.cw-head').getByText(/^National teams · 2026/).waitFor();
        assert.deepEqual(await page.evaluate(records),stored);
        await click('Back to simulator');
      }
      await shared.click();
      await click(/^January combined test/);
      await page.getByText('2027-04-01 · Club + National',{exact:true}).waitFor();
      if(fullScope){
        const resumed=await savedUefaFixtures(page,name);
        assert.equal(resumed.date,'2027-04-01');
        assert.equal(resumed.database,release.version);
        assert.equal(resumed.nationalYear,2027);
        assert.equal(resumed.competitions,70);
        assert.equal(Object.keys(resumed.uefa).length,3);
        assert(Object.values(resumed.uefa).every(edition=>edition.remaining===0&&edition.roundOf16===16));
      }
      await click('National competitions');
      await page.getByLabel('National competition',{exact:true}).waitFor();
      await mode.getByRole('button',{name:'Clubs',exact:true}).click();
      await page.getByRole('heading',{name:'Club timelines',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:/^January combined test/}).count(),0);
      assert.deepEqual(errors,[]);
      console.log(width+'px · Created, advanced and reopened the shared calendar'+(fullScope?' with 70 competitions and all three UEFA paths.':'.')+' Standalone clubs stayed separate.');
    } finally {await context.close();}
  }
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
