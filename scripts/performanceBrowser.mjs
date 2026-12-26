// Run against the production build. Use a fresh browser profile for each cold start.
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
const baseline=process.argv.includes('--baseline');
try {
  const starts=[];
  for(let i=0;i<3;i++){
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    const scripts=new Set();
    await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    p.on('response',r=>{if(r.request().resourceType()==='script'&&r.url().startsWith('http://127.0.0.1:')) scripts.add(new URL(r.url()).pathname)});
    await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await p.getByTitle('Save and recovery').waitFor();
    starts.push(Math.round(await p.evaluate(()=>performance.now())));
    const bytes=[...scripts].reduce((n,f)=>n+gzipSync(readFileSync('dist'+f)).length,0);
    console.log({scripts:[...scripts],bytes});
    if(!baseline) assert(bytes>0 && bytes<=1873284*.75);
    if(i<2){await p.close();continue}
    const click=name=>p.getByRole('button',{name,exact:true}).first().click();
    await p.getByRole('spinbutton',{name:'Launch Year',exact:true}).fill('2022');
    await click('Launch 2022 Simulation');
    await p.getByRole('button',{name:'World Map',exact:true}).first().waitFor();
    // The map button can render before the 2022 competition picker.
    const notice=p.getByRole('dialog',{name:'UEFA Nations League format',exact:true});
    if(!baseline) await notice.waitFor();
    await p.keyboard.press('Escape');
    await notice.waitFor({state:'hidden'});
    const session=await p.context().newCDPSession(p);
    const heap=[];
    for(let n=0;n<6;n++){
      await click('World Map');
      await p.getByPlaceholder(/Find nation/).waitFor();
      await click('Archive Games');
      await p.getByText(/All-Time Scorers/).first().waitFor();
      await click('World Map');
      await p.getByPlaceholder(/Find nation/).waitFor();
      await session.send('HeapProfiler.collectGarbage');
      heap.push(Math.round((await session.send('Runtime.getHeapUsage')).usedSize/1024));
    }
    console.log({starts,heapKiB:heap});
    if(!baseline){
      await click('Archive Games');
      await p.getByText(/All-Time Scorers/).first().waitFor();
      await p.route('**/MetricsGuideView-*.js',route=>route.abort(),{times:1});
      await click('Metrics & Formulas');
      await p.getByRole('button',{name:'Retry loading'}).waitFor();
      await p.getByTitle('Save and recovery').click();
      await p.getByRole('button',{name:'Download timeline JSON'}).waitFor();
      await click('Close save menu');
      await click('Retry loading');
      await p.getByRole('button',{name:'Retry loading'}).waitFor({state:'hidden'});
      await p.waitForFunction(()=>document.querySelector('main')?.innerText.length>250);
      console.log('Lazy view failure, offline backup access and retry passed');
    }
  }
} finally {await browser.close();server.httpServer.close()}
