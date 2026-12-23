// Production browser measurements and independent C5A regression checks.
// Set PLAYWRIGHT_MODULE and CHROME_BIN as in test:clubs:browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {preview} from 'vite';

const args=process.argv.slice(2);
const root=resolve(args.find(a=>!a.startsWith('--'))??'.');
const baseline=args.includes('--baseline');
const {version:databaseVersion}=JSON.parse(readFileSync(join(root,'src/club/release.json'),'utf8'));
const measure=args.includes('--measure');
const mode=baseline?'production':'private';
const flavor=['chromium','firefox','webkit'].find(browser=>args.includes('--'+browser))??'chromium';
const types=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
assert(!measure||flavor==='chromium','Measurement uses Chromium CDP');
const port=Number(process.env.C5A_PORT??8799);
const server=await preview({root,mode,preview:{host:'127.0.0.1',port,strictPort:true}});
const origin='http://127.0.0.1:'+port;
const database='chronicle_pitch_clubs';
let browser;
const button=(page,name)=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
const click=(p,name)=>button(p,name).click();
const saved=(p,n)=>p.getByText('Saved · Revision '+n,{exact:true}).waitFor();
const fits=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page overflow at '+p.viewportSize().width);
const quiet=async p=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
const showClubs=async p=>{
  await click(p,/^(Enable club mode|Clubs)$/);
  await p.getByText(/280 of 280/).waitFor();
};
const open=async(p,name)=>{
  await click(p,new RegExp('^'+name+'(?: |$)'));
  await p.getByRole('heading',{name,exact:true}).waitFor();
};
async function records(p){
  return p.evaluate(async database=>{
    const request=req=>new Promise((ok,fail)=>{
      req.onsuccess=()=>ok(req.result);
      req.onerror=()=>fail(req.error);
    });
    const db=await request(indexedDB.open(database));
    try {
      const tx=db.transaction(['list','timelines']);
      const [list,saves]=await Promise.all(['list','timelines'].map(store=>request(tx.objectStore(store).getAll())));
      return {list,saves:saves.map(t=>({id:t.id,name:t.name,revision:t.revision,date:t.date,parent:t.parent}))};
    } finally {db.close()}
  },database);
}
const prefs=width=>({viewport:{width,height:820},hasTouch:width<600,isMobile:width<600&&flavor!=='firefox',
  screen:{width,height:820}});

async function localPage(context){
  const p=await context.newPage();
  p.setDefaultTimeout(15000);
  if(flavor!=='chromium'){
    await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    return {p};
  }
  const cdp=await context.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs',{urls:['https://*']});
  return {p,cdp};
}
async function start(p){
  await p.goto(origin);
  await p.getByTitle('Save and recovery').waitFor();
}

async function metrics(){
  const runs=[];
  for(const width of [320,1440])for(let i=0;i<5;i++){
    const context=await browser.newContext(prefs(width));
    try {
      const {p,cdp}=await localPage(context);
      await p.addInitScript(()=>{
        window.longTasks=[];
        new PerformanceObserver(list=>window.longTasks.push(...list.getEntries().map(e=>e.duration)))
          .observe({type:'longtask',buffered:true});
      });
      const requests=[];
      p.on('response',r=>{if(r.url().startsWith(origin+'/')&&r.ok())requests.push(new URL(r.url()).pathname)});
      const clear=()=>requests.splice(0);
      const heap=async()=>{
        await cdp.send('HeapProfiler.collectGarbage');
        return (await cdp.send('Runtime.getHeapUsage')).usedSize;
      };
      const assetBytes=paths=>[...new Set(paths)].reduce((n,path)=>n+gzipSync(
        readFileSync(join(root,baseline?'dist':'dist-private',path==='/'?'index.html':path))).length,0);
      await start(p);
      await quiet(p);
      const homeMs=Math.round(await p.evaluate(()=>performance.now()));
      const homeResources=clear();
      assert(!homeResources.some(f=>/\/clubs\/|ClubApp-|Competition-/.test(f)));
      const homeHeap=await heap();
      const t=performance.now();
      await showClubs(p);
      await quiet(p);
      const clubMs=Math.round(performance.now()-t);
      const clubResources=clear();
      assert.deepEqual(clubResources.filter(f=>f.includes('/clubs/')),['/clubs/'+databaseVersion+'/2026-01-01/index.json']);
      const clubHeap=await heap();
      const press=performance.now();
      await click(p,/^Add ENG\.1 /);
      await p.getByLabel('Timeline name').fill('Measured');
      await click(p,'Create club timeline');
      await saved(p,1);
      await quiet(p);
      const createMs=Math.round(performance.now()-press);
      const createResources=clear();
      assert.deepEqual(createResources.filter(f=>f.includes('/clubs/')),['/clubs/'+databaseVersion+'/2026-01-01/core/ENG.1.json']);
      const retained=[await heap()], renders=[];
      for(let n=0;n<5;n++){
        const before=performance.now();
        await click(p,'Matches');
        await p.getByLabel('Match filter').waitFor();
        await quiet(p);
        renders.push(Math.round(performance.now()-before));
        await click(p,'Table');
        await quiet(p);
        retained.push(await heap());
      }
      runs.push({width,homeMs,homeHeap,homeRequests:homeResources.length,homeGzip:assetBytes(homeResources),
        clubMs,clubHeap,clubGzip:assetBytes(clubResources),createMs,createGzip:assetBytes(createResources),
        renders,retained,longTasks:await p.evaluate(()=>window.longTasks)});
    } finally {await context.close()}
  }
  console.log(JSON.stringify(runs));
}

async function accessibility(){
  assert(process.env.AXE_SOURCE,'Set AXE_SOURCE to the path of axe.min.js');
  const context=await browser.newContext(prefs(320));
  try {
    const {p}=await localPage(context);
    await start(p);
    await p.addScriptTag({path:process.env.AXE_SOURCE});
    await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'});
    async function scan(view){
      for(const theme of ['dark','light']){
        await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
        await quiet(p);
        const violations=await p.evaluate(async()=>{
          const {violations}=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
          return violations.map(v=>({id:v.id,count:v.nodes.length,
            examples:v.nodes.slice(0,3).map(n=>({target:n.target,reason:n.failureSummary}))}));
        });
        console.log(JSON.stringify({view,theme,violations}));
      }
    }
    await scan('national start');
    await showClubs(p);
    await scan('club catalogue');
    await click(p,/^Add ENG\.1 /);
    await click(p,'Create club timeline');
    await saved(p,1);
    await scan('club standings');
    await p.getByRole('navigation',{name:'Competition views'}).getByRole('button',{name:'Clubs'}).click();
    await scan('club list');
  } finally {await context.close()}
}

function contrast(a,b){
  const luminance=rgb=>rgb.map(c=>{
    const t=c/255;
    return t<=.04045?t/12.92:((t+.055)/1.055)**2.4;
  }).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
  const [low,high]=[luminance(a),luminance(b)].sort((x,y)=>x-y);
  return (high+.05)/(low+.05);
}

async function audit(){
  for(const width of [320,390,768,1440]){
    const context=await browser.newContext(prefs(width));
    try {
      const {p}=await localPage(context);
      const requests=[],errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('request',r=>{if(r.url().startsWith(origin))requests.push(r.url().slice(origin.length))});
      await start(p);
      await fits(p);
      assert(!requests.some(path=>/ClubApp-|\/clubs\//.test(path)));
      await button(p,'Enable club mode').focus();
      await p.keyboard.press('Enter');
      await p.getByText(/280 of 280/).waitFor();
      assert.equal(await button(p,'Clubs').getAttribute('aria-pressed'),'true');
      assert(!requests.some(f=>/\/clubs\/(?!.*\/index\.json)|Competition-/.test(f)));
      await fits(p);
      await p.getByLabel('Association').selectOption('ENG');
      await click(p,/^Add ENG\.1 /);
      await p.getByLabel('Simulation seed').fill('19');
      const name='A'.repeat(64);
      await p.getByLabel('Timeline name').fill(name);
      const create=button(p,'Create club timeline');
      if(width<600) await create.tap(); else await create.click();
      await saved(p,1);
      await fits(p);
      assert.deepEqual(requests.filter(f=>f.includes('/core/')),['/clubs/'+databaseVersion+'/2026-01-01/core/ENG.1.json']);
      assert(!requests.some(f=>/\/(crests|squad|detail)\//.test(f)));
      await click(p,'Start simulation');
      await saved(p,2);
      await click(p,'Play 7 days');
      await saved(p,3);
      if(flavor==='chromium') assert(requests.some(f=>f.includes('/projection.worker-')));
      if(width<600){
        await p.getByText('Wolverhampton Wanderers FC',{exact:true}).waitFor();
        await click(p,'Full table');
      }
      await fits(p);
      await p.getByRole('navigation',{name:'Competition views'}).getByRole('button',{name:'Clubs'}).click();
      await p.getByText(/Background mode skips player data/).waitFor();
      await quiet(p);
      assert(requests.filter(f=>f.includes('/crests/')).length<=20);
      assert(!requests.some(f=>/\/(squad|detail)\//.test(f)));
      await fits(p);
      for(const theme of ['dark','light']){
        await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
        const target=button(p,'Play 7 days');
        assert((await target.boundingBox()).height>=24);
        const [ink,bg,focus]=await target.evaluate(e=>{
          const s=getComputedStyle(e);
          return [s.color,s.backgroundColor,s.outlineColor].map(v=>v.match(/[\d.]+/g)?.slice(0,3).map(Number));
        });
        assert(contrast(ink,bg)>=4.5,'Primary text contrast at '+width+' '+theme+': '+contrast(ink,bg));
        assert(focus);
      }

      if(width===320){
        await p.getByLabel('Premier League simulation level').selectOption('detailed');
        await saved(p,4);
        await p.route('**/squad/*.json',r=>r.abort(),{times:1});
        await click(p,'Squad');
        await button(p,'Retry player data').waitFor();
        await click(p,'Retry player data');
        await p.getByText(/Premier League senior list/).waitFor();
        await fits(p);
        assert.equal(requests.filter(f=>f.includes('/squad/')).length,2);
        await click(p,'Squad');
        await click(p,'Squad');
        await p.getByText(/Premier League senior list/).waitFor();
        assert.equal(requests.filter(f=>f.includes('/squad/')).length,2);
      }
      if(width===390){
        await p.getByLabel('Premier League simulation level').selectOption('detailed');
        await saved(p,4);
        await p.route('**/squad/*.json',r=>r.abort(),{times:1});
        await click(p,'Squad & tactics');
        await button(p,'Retry squad').waitFor();
        await click(p,'Use generated players');
        await p.getByText(/No usable squad data/).waitFor();
        await click(p,'Squad & tactics');
        await click(p,'Squad & tactics');
        await p.getByText(/Dated reference players/).waitFor();
        await fits(p);
      }
      const old=await records(p);
      await click(p,'National teams');
      await p.getByTitle('Save and recovery').waitFor();
      assert.deepEqual(await records(p),old);
      await showClubs(p);
      await open(p,name);
      const rev=width<600?4:3;
      await saved(p,rev);

      if(width===1440){
        const {p:other}=await localPage(context);
        await start(other);
        await showClubs(other);
        await open(other,name);
        const id=old.saves[0].id;
        await click(p,'Play 7 days');
        await saved(p,rev+1);
        await click(other,'Play 7 days');
        await other.getByRole('alert').getByText(/changed in another tab/).waitFor();
        await saved(other,rev);
        assert.equal((await records(other)).saves.find(r=>r.id===id).revision,rev+1);
        await click(other,'Club timelines');
        await open(other,name);
        await saved(other,rev+1);
        if(flavor==='chromium'){
          await p.route('**/projection.worker-*.js',r=>r.abort(),{times:1});
          await click(p,'Play 7 days');
          await p.getByRole('alert').getByText(/worker failed to start/).waitFor();
          assert.equal((await records(p)).saves.find(r=>r.id===id).revision,rev+1);
        }
        await click(p,'Play 7 days');
        await saved(p,rev+2);
        const seasons=6;
        for(let n=0;n<seasons;n++){
          await click(p,'Next season');
          await saved(p,rev+3+n);
        }
        await click(p,'History');
        assert.equal(await p.getByRole('button',{name:/^20\d{2}-\d{2} ·/}).count(),seasons);
        await click(p,/^2025-26 ·/);
        await p.getByLabel('Match filter').waitFor();
        const currentRev=rev+2+seasons;
        const branch=async branchName=>{
          const input=p.getByLabel('Branch name');
          if(!await input.isVisible()) await p.getByText('Branch timeline',{exact:true}).click();
          await input.fill(branchName);
          await click(p,'Save as new timeline');
        };
        const before=await records(p);
        // Fail the second put after the index write has been enqueued.
        // This checks quota handling and atomic rollback in real IndexedDB.
        await p.evaluate(()=>{
          const put=IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put=function(...args){
            if(this.name==='timelines'){
              IDBObjectStore.prototype.put=put;
              throw new DOMException('Injected storage quota','QuotaExceededError');
            }
            return put.apply(this,args);
          };
        });
        await branch('Quota failure');
        await p.getByRole('alert').getByText(/storage is full/i).waitFor();
        assert.deepEqual(await records(p),before);
        const estimate=await p.evaluate(()=>navigator.storage.estimate());
        assert(estimate.quota>estimate.usage && estimate.usage>0);
        console.log({indexedDBOriginUsage:estimate.usage,indexedDBOriginQuota:estimate.quota});
        for(let n=0;n<12;n++){
          await branch('Audit branch '+n);
          await saved(p,1);
          await click(p,'Club timelines');
          await open(p,name);
          await saved(p,currentRev);
        }
        const after=await records(p);
        assert.equal(after.list.length,13);
        assert.equal(after.saves.length,13);
        assert(after.saves.filter(row=>row.parent).every(row=>row.parent.id===id&&row.parent.revision===currentRev));
        await p.reload();
        await showClubs(p);
        await open(p,'Audit branch 11');
        await saved(p,1);
        assert.deepEqual(await records(p),after);
      }
      if(width===320){
        await click(p,'Club timelines');
        await p.getByText(/280 of 280/).waitFor();
        // C0.6 supplies results for WAL.1. Use a membership-only pack.
        await p.getByLabel('Search competitions').fill('WAL.2.cymru-north');
        await click(p,/^Add WAL\.2\.cymru-north /);
        await click(p,'Create club timeline');
        await saved(p,1);
        await p.getByText(/No league table is available for this edition/).waitFor();
        await fits(p);
        await p.getByRole('navigation',{name:'Competition views'}).getByRole('button',{name:'Clubs'}).click();
        await p.getByText('Llandudno FC',{exact:true}).waitFor();
        await fits(p);
      }
      assert.deepEqual(errors,[]);
      console.log(width+'px club lifecycle, request isolation, keyboard, contrast and overflow passed');
    } finally {await context.close()}
  }
}
try {
  browser=await types[flavor].launch({executablePath:flavor==='chromium'?process.env.CHROME_BIN:undefined,headless:true});
  console.log(flavor+' '+browser.version());
  if(measure) await metrics();
  else if(args.includes('--axe')) await accessibility();
  else await audit();
} finally {
  await browser?.close();
  server.httpServer.close();
}
