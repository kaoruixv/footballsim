import {preview} from 'vite';
import {readdirSync,statSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const bytes=dir=>readdirSync(dir,{recursive:true,withFileTypes:true}).reduce((sum,f)=>
  sum+(f.isFile()?statSync(f.parentPath+'/'+f.name).size:0),0);
console.log({dist:bytes('dist-private'),clubs:bytes('dist-private/clubs'),assets:bytes('dist-private/assets')});
const server=await preview({mode:'private',preview:{host:'127.0.0.1',port:8793,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  const runs=[];
  for(let i=0;i<5;i++){
    const p=await browser.newPage();
    const session=await p.context().newCDPSession(p);
    const measure=async t=>{
      const ms=Math.round(performance.now()-t);
      await session.send('HeapProfiler.collectGarbage');
      return [ms,(await session.send('Runtime.getHeapUsage')).usedSize];
    };
    const t=performance.now();
    await p.goto('http://127.0.0.1:8793/');
    const enable=p.getByRole('button',{name:'Enable club mode'});
    await enable.waitFor();
    const home=await measure(t);
    const start=performance.now();
    await enable.click();
    await p.getByText(/280 of 280/).waitFor();
    const index=await measure(start);
    await p.getByRole('button',{name:/^Add ENG\.1 /}).first().click();
    await p.getByLabel('Timeline name').fill('Benchmark');
    const open=performance.now();
    await p.getByRole('button',{name:'Create club timeline'}).click();
    await p.getByText('Saved · Revision 1').waitFor();
    runs.push([...home,...index,...await measure(open)]);
    await p.close();
  }
  console.log(runs,'medians (ms, live JS bytes per phase)',runs[0].map((_,i)=>runs.map(r=>r[i]).sort((a,b)=>a-b)[2]));
} finally {await browser?.close();server.httpServer.close()}
