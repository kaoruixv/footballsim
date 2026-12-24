// Run against dist after a production build. Set BASELINE_DIST to create the
// initial journal in an earlier release. All continuations use the candidate.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
const current=resolve('dist');
const baseline=resolve(process.env.BASELINE_DIST??'dist');
const origin='http://localhost/';
const errors=[];

async function play(mode){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  let root=baseline;
  const url=new URL(origin);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const resource=new URL(route.request().url());
    const file=resolve(root,'.'+(resource.pathname==='/'?'/index.html':resource.pathname));
    if(resource.origin!==url.origin||!file.startsWith(root+sep)||!existsSync(file)) return route.abort();
    return route.fulfill({path:file});
  });
  await page.addInitScript(()=>{
    const original=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=value=>value instanceof Uint32Array&&value.length===1?value.fill(729):original(value);
    window.tasks=[];
    new PerformanceObserver(list=>window.tasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask'});
    const transaction=IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction=function(...args){
      const tx=transaction.apply(this,args);
      if(args[1]==='readwrite') tx.addEventListener('complete',()=>{window.committed=performance.now()});
      return tx;
    };
    document.addEventListener('click',()=>{
      window.started=performance.now();
      window.committed=0;
      window.tasks=[];
    },true);
  });
  const click=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first().click();
  const saved=()=>page.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).waitFor();
  const digest=async()=>{
    const json=await page.evaluate(async()=>{
      const get=r=>new Promise((resolve,reject)=>{
        r.onsuccess=()=>resolve(r.result);
        r.onerror=()=>reject(r.error);
      });
      const db=await get(indexedDB.open('chronicle_pitch_timelines'));
      try{
        const journal=await get(db.transaction('records').objectStore('records').get('journal'));
        return journal.current.body;
      }finally{db.close()}
    });
    return createHash('sha256').update(json).digest('hex');
  };

  await page.goto(origin);
  await page.getByLabel('Launch Year',{exact:true}).fill('2026');
  await click('Launch 2026 Simulation');
  await page.getByRole('dialog',{name:/ format$/}).first().waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('checkbox',{name:/Use historical draws for qualifying/}).first().check()
  await click('Start 2026 Historical Qualifiers');
  await saved();
  await click(/UEFA .*direct/);
  await click('Sim Zone');
  await saved();
  const initial=await digest();
  root=current;
  if(mode==='stalled') await page.addInitScript(()=>{
    // Simulate a worker which accepts its first job but never replies.
    const schedule=window.setTimeout.bind(window);
    window.setTimeout=(fn,ms,...args)=>schedule(fn,ms===120000 && typeof fn==='function' && !fn.name?250:ms,...args);
    window.Worker=class {
      postMessage(){window.workerStalled=true}
      terminate(){}
    };
  });
  if(mode==='control') await page.addInitScript(()=>{window.Worker=undefined});
  if(mode==='fallback') await page.addInitScript(()=>{
    window.Worker=class {constructor(){throw new Error('Worker blocked')}};
  });
  await page.reload();
  await click(/Continue Saved Timeline/);
  await page.keyboard.press('Escape');
  assert.equal(await digest(),initial,'Opening an existing save rewrote the journal');
  if(mode!=='fallback'){
    await click('Qualification map');
    await page.locator('#qualification-map [data-territory]').first().waitFor();
  }
  const results=[initial];
  for(const name of ['Sim All Qualifiers',/Draw Qualification Playoffs/,'Sim Playoff Round','Sim All Playoffs','Draw 48-Team Finals','Sim All Groups']){
    await click(name);
    await saved();
    const timing=await page.evaluate(()=>({ms:Math.round(window.committed-window.started),longestTask:Math.max(0,...window.tasks)}));
    assert(timing.ms>0,'Expected a committed revision for '+name);
    console.log(mode,String(name),timing);
    results.push(await digest());
  }
  if(mode==='stalled') assert(await page.evaluate(()=>window.workerStalled));
  if(mode==='worker') assert(page.workers().some(worker=>worker.url().includes('timeline.worker-')));
  await page.context().close();
  return results;
}
try{
  const control=await play('control');
  assert.equal(new Set(control).size,control.length);
  for(const mode of ['worker','fallback','stalled']) assert.deepEqual(await play(mode),control,mode+' journal diverged');
  assert.deepEqual(errors,[]);
  console.log('Existing qualifying save, playoffs, finals and group results matched in all four runs.');
}finally{await browser.close()}
