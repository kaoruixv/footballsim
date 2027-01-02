import {clubBulkData} from './clubBulkData.mjs';
import {records} from './stage5cCopyBrowser.mjs';
import assert from 'node:assert/strict';
import {preview,createServer} from 'vite';
import {readFileSync} from 'node:fs';
import release from '../src/club/release.json' with {type:'json'};

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const fullScope=process.argv.includes('--full-scope');
// Compare the browser against the checked-in catalogue and format registry,
// not a stale constant or a count read back from the same UI under test.
async function fullCatalogue(){
  const start='2026-07-01';
  const {competitions}=JSON.parse(readFileSync(new URL('../club-data/'+release.version+'/'+start+'/index.json',import.meta.url)));
  const ssr=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
  try{
    const {generatedEntries}=await ssr.ssrLoadModule('/src/club/database.ts');
    const {hasFormat,resolveSelection}=await ssr.ssrLoadModule('/src/club/bridge.ts');
    const all=[...competitions,...generatedEntries(start,true)];
    assert.equal(new Set(all.map(e=>e.competition)).size,all.length,'Duplicate catalogue IDs');
    const selected=all.filter(e=>hasFormat(e.competition,start)).map(e=>e.competition);
    const settings=resolveSelection(Object.fromEntries(selected.map(code=>[code,'background'])),start);
    const core='/clubs/'+release.version+'/'+start+'/core/';
    const bulkPath='/clubs/'+release.version+'/bulk/'+start+'/core.json';
    const bulk=clubBulkData('club-data/'+release.version,start,'core');
    return {start,core,bulkPath,bulk,count:all.length,selected:selected.length,packs:Object.keys(settings).sort(),corePaths:competitions.filter(e=>settings[e.competition]).map(e=>core+e.competition+'.json').sort()};
  }finally{await ssr.close()}
}
const expectedFull=fullScope?await fullCatalogue():null;
const server=await preview({preview:{host:'127.0.0.1',port:Number(process.env.COMBINED_QA_PORT??0),strictPort:false}});
const port=server.httpServer.address().port;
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
        competitions:timeline.snapshot.packs.map(pack=>pack.competition).sort(),
        fabricated:timeline.snapshot.simulation.state.editions.flatMap(e=>e.fixtures).filter(f=>f.date<timeline.combinedStart&&f.score&&f.source!=='historical'&&!f.gapFallback||f.historicalUnknown&&f.score).length,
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
      await page.addInitScript(()=>{
        window.mainTimelineWrites=0;
        window.combinedWorkers=0;
        window.nationalReceipts=0;
        window.nationalPrefixes=[];
        const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(...args){
          if(this.name==='timelines')window.mainTimelineWrites++;
          return put.apply(this,args);
        };
        window.Worker=class extends Worker{
          constructor(url,options){
            super(url,options);
            if(String(url).includes('combined.worker-')){
              window.combinedWorkerUrl=String(url);window.combinedWorkers++;
              this.addEventListener('message',({data})=>{if(data.nationalSaved)window.nationalReceipts++});
              const post=this.postMessage.bind(this);
              this.postMessage=(job,...rest)=>{if(job.kind==='nationalChange')window.nationalPrefixes.push(job.archivePrefix??0);return post(job,...rest)};
            }
          }
        };
      });
      const coreResponses=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('response',response=>{
        const path=new URL(response.url()).pathname;
        if(path.startsWith('/clubs/')&&(path.includes('/core/')||path.endsWith('/core.json')))coreResponses.push(response);
      });
      page.setDefaultTimeout(45000);
      await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
      await page.goto('http://127.0.0.1:'+port);
      const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
      const click=name=>mobile?button(name).tap():button(name).click();
      const mode=page.getByRole('navigation',{name:'Game mode'});
      const shared=mode.getByRole('button',{name:'Club + National',exact:true});
      const name='January combined test';

      await shared.click();
      await page.getByLabel('Start date',{exact:true}).fill('2027-01-01');
      if(fullScope){
        await page.getByText(`${expectedFull.count} of ${expectedFull.count} competitions`,{exact:true}).waitFor();
        await click('Filters');
        await click(`Add playable competitions (${expectedFull.selected})`);
        await page.getByRole('heading',{name:'Selected competitions · '+expectedFull.selected,exact:true}).waitFor();
      }else{
        await page.getByLabel('Search competitions').fill('ENG.1');
        await click(/^Add ENG.1 /);
      }
      await page.getByLabel('Timeline name').fill(name);
      assert.equal(await page.getByLabel('Simulation seed').count(),0);
      await click('Create Club + National timeline');
      await page.getByText('Saved · Revision 1',{exact:true}).waitFor();
      await page.getByText('2027-01-01 · Club + National',{exact:true}).waitFor();
      await page.getByText('Club data snapshot · 1 July 2026 · Verified history + simulated gaps',{exact:true}).waitFor();
      await page.locator('.schedule-row .club-crest img').first().waitFor();
      const pinned=page.getByRole('navigation',{name:'Pinned competitions'});
      assert.equal(await pinned.locator('[data-pin-code]').first().getAttribute('data-pin-code'),'ENG.1');
      assert.equal(await pinned.locator('[data-pin-code="national:WORLD_CUP"]').count(),1);
      await page.getByLabel('Timeline competition filter').selectOption('pinned');
      await page.getByRole('button',{name:/^(Next|Play) pinned matchday$/}).waitFor();
      await page.getByLabel('Timeline competition filter').selectOption('all');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'Calendar controls exceed the viewport')
      await click('Settings');
      await page.getByRole('heading',{name:'Simulation settings'}).waitFor();
      await page.getByLabel('Search simulation settings').fill('Premier League');
      await page.getByRole('group',{name:'Premier League · ENG.1',exact:true}).getByLabel('Premier League simulation level',{exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:/Developer mode/}).count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await click('Season timeline');
      await page.locator('.schedule-row .club-crest img').first().waitFor();
      if(fullScope){
        const initial=await savedUefaFixtures(page,name);
        assert.equal(initial.date,'2027-01-01');
        assert.equal(initial.database,release.version);
        assert.equal(initial.start,'2026-07-01');
        assert.equal(initial.nationalYear,2027);
        assert.deepEqual(initial.competitions,expectedFull.packs);
        assert.equal(initial.fabricated,0);
        assert.equal(Object.keys(initial.uefa).length,3);
        await click('Club competitions');
        const competition=page.getByLabel('Competition',{exact:true});
        // Wide startup transfers one aggregate. Verify the actual response
        // against the release files, then resolve its individual member paths.
        const {start,core,bulkPath,bulk,corePaths}=expectedFull;
        const paths=()=>coreResponses.map(response=>new URL(response.url()).pathname);
        assert.deepEqual(paths(),[bulkPath],'Expected one release core aggregate');
        const response=coreResponses[0];
        assert(response.ok()&&response.headers()['content-type']?.includes('json'));
        const body=await response.text();
        assert(body===bulk,'Browser core aggregate differs from the canonical release');
        const data=JSON.parse(body);
        assert.equal(data.start,start);
        assert.equal(data.kind,'core');
        const clubPacks=new Set(Object.keys(data.entries).map(code=>core+code+'.json'));
        assert.deepEqual([...clubPacks].sort(),corePaths,'Full scope core members must match the catalogue exactly');
        for(const code of ['UEFA.cl','UEFA.el','UEFA.co']){
          assert(clubPacks.has(core+code+'.json'));
          await competition.selectOption(code);
          await click('Matches');
          await page.getByLabel('Match filter').waitFor();
        }
        assert.deepEqual(paths(),[bulkPath],'UEFA navigation must reuse loaded core packs');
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
      await click('National calendar');
      const nav=page.getByRole('navigation',{name:'Club navigation'});
      await nav.getByRole('button',{name:'National calendar',exact:true}).and(page.locator('[aria-current="page"]')).waitFor();
      assert.equal(await nav.locator('[aria-current="page"]').count(),1);
      await page.getByLabel('National competition',{exact:true}).waitFor();
      const national=page.getByLabel('National competition',{exact:true});
      await national.selectOption({label:'2026 FIFA World Cup · Complete'});
      await page.getByText(/^Champion ·/).waitFor();
      assert.equal(await page.getByRole('button',{name:'Sim Match',exact:true}).count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.locator('.club-advance-options summary').click();
      await page.getByLabel('Advance to date',{exact:true}).fill('2027-04-01');
      await click('Advance calendar');
      await page.getByText('Saved · Revision 2',{exact:true}).waitFor();
      await page.getByText('2027-04-01 · Club + National',{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>window.mainTimelineWrites),0);
      await page.reload();
      await page.getByRole('heading',{name:'Club + National timelines',exact:true}).waitFor();
      if(!fullScope){
        await click('National teams');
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
      await page.getByText(/^Continue a timeline/).click();
      if(!fullScope)await page.evaluate(()=>{window.originalCombinedWorker=window.Worker;window.Worker=class extends window.Worker{constructor(url,options){if(String(url).includes('combined.worker-'))throw new Error('injected read-only worker startup failure');super(url,options)}}});
      await click(/^January combined test/);
      await page.getByText('2027-04-01 · Club + National',{exact:true}).waitFor();
      if(!fullScope)await page.evaluate(()=>{window.Worker=window.originalCombinedWorker});
      if(fullScope){
        const resumed=await savedUefaFixtures(page,name);
        assert.equal(resumed.date,'2027-04-01');
        assert.equal(resumed.database,release.version);
        assert.equal(resumed.nationalYear,2027);
        assert.deepEqual(resumed.competitions,expectedFull.packs);
        assert.equal(Object.keys(resumed.uefa).length,3);
        assert.equal(resumed.fabricated,0);
      }
      await click('National calendar');
      await page.getByLabel('National competition',{exact:true}).waitFor();
      if(!fullScope){
        const before=await page.evaluate(records);
        const standalone=()=>page.evaluate(async()=>{
          const request=indexedDB.open('chronicle_pitch_timelines');
          const db=await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
          try{return await Promise.all([...db.objectStoreNames].map(name=>new Promise((resolve,reject)=>{
            const r=db.transaction(name).objectStore(name).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
          })))}finally{db.close()}
        });
        const nationalBefore=await standalone();
        await click('National competitions');
        const sidebar=page.getByRole('navigation',{name:'Simulator'});
        await page.getByRole('navigation',{name:'Club navigation'}).waitFor();
        async function nationalNav(name){
          // Embedded mode hides the standalone menu, including during remount.
          await sidebar.waitFor();
          await sidebar.getByRole('button',{name}).click();
        }
        await nationalNav(/World Rankings/);
        await page.getByLabel('Search rankings by nation or code').fill('France');
        await page.getByRole('button',{name:'View profile for France'}).waitFor();
        await nationalNav(/World Map/);
        await page.getByLabel('World map',{exact:true}).waitFor();
        await nationalNav(/World & What-If/);
        await page.getByLabel('Search nation or code',{exact:true}).fill('France');
        const plus=page.getByLabel('+50 Elo for France',{exact:true});
        const workers=await page.evaluate(()=>window.combinedWorkers);
        await plus.click();
        await page.getByText('Shared save · 2027-04-01 · Revision 3',{exact:true}).waitFor();
        await plus.click();
        await page.getByText('Shared save · 2027-04-01 · Revision 4',{exact:true}).waitFor();
        assert.equal(await page.evaluate(()=>window.combinedWorkers),workers,'National edits reuse the validated workshop worker');
        assert.equal(await page.evaluate(()=>window.nationalReceipts),2,'Each national change receives only a commit receipt');
        assert((await page.evaluate(()=>window.nationalPrefixes)).every(prefix=>prefix>0),'Warm national changes omit unchanged archived editions');
        await click('Return to club competitions');
        await page.getByText('Saved · Revision 4',{exact:true}).waitFor();
        assert.equal(await page.evaluate(()=>window.combinedWorkers),workers,'Return must not start another save worker');
        const after=await page.evaluate(records);
        const previous=before[1].find(t=>t.name===name),next=after[1].find(t=>t.name===name);
        assert.equal(next.revision,previous.revision+2);
        assert.deepEqual(next.snapshot,previous.snapshot,'National edits must preserve the entire club snapshot');
        const france=world=>Object.values(world.nations).find(n=>n.name==='France');
        assert.equal(france(next.national.world).elo,france(previous.national.world).elo+100);
        assert.deepEqual(await standalone(),nationalBefore);
        await click('National competitions');
        await nationalNav(/World Rankings/);
        await page.getByLabel('Search rankings by nation or code').fill('France');
        await page.getByRole('button',{name:'View profile for France'}).waitFor();
        await click('Club competitions');
        await page.getByText('Saved · Revision 4',{exact:true}).waitFor();
        await page.getByRole('navigation',{name:'Simulator'}).waitFor({state:'detached'});
        // A pinned calendar action skips all intervening matches and stops
        // at the scheduled date (or plays the day if already on it).
        await click('Season timeline');
        await page.getByLabel('Timeline competition filter').selectOption('pinned');
        const skip=page.getByRole('button',{name:/^(Next|Play) pinned matchday$/});
        assert(await skip.isEnabled());
        const pinnedDate=await skip.getAttribute('data-matchday');
        assert.match(pinnedDate,/^\d{4}-\d{2}-\d{2}$/);
        await skip.click();
        await page.getByText('Saved · Revision 5',{exact:true}).waitFor();
        const expectedDate=pinnedDate==='2027-04-01'?'2027-04-02':pinnedDate;
        await page.getByText(expectedDate+' · Club + National',{exact:true}).waitFor();
        assert.equal(await page.evaluate(()=>window.mainTimelineWrites),0);

      }
      await page.getByText('Switch mode',{exact:true}).click();
      await mode.getByRole('button',{name:'Clubs',exact:true}).click();
      await page.getByRole('heading',{name:'Club timelines',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:/^January combined test/}).count(),0);
      if(!fullScope)await checkCombinedWorker(page,name);
      assert.deepEqual(errors,[]);
      console.log(width+'px · Created, advanced and reopened the shared calendar'+(fullScope?' with '+expectedFull.selected+' selections, linked domestic seasons and all three UEFA paths.':'.')+' Standalone clubs stayed separate.');
    } finally {await context.close();}
  }
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}

// Exercise the same built worker used by the UI against this isolated profile.
async function checkCombinedWorker(page,name){
  const result=await page.evaluate(async name=>{
    const ask=job=>new Promise((resolve,reject)=>{
      const worker=new Worker(window.combinedWorkerUrl,{type:'module'});
      worker.onerror=event=>{worker.terminate();reject(new Error(event.message))};
      worker.onmessage=({data})=>{
        if(!data.error&&!data.timeline)return;
        worker.terminate();
        resolve(data.error??data.timeline.revision);
      };
      worker.postMessage(job);
    });
    const read=req=>new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    const db=await read(indexedDB.open('chronicle_pitch_clubs'));
    try{
      const list=()=>read(db.transaction('list').objectStore('list').getAll());
      const source=(await list()).find(row=>row.name===name);
      const {id,revision}=source;
      const fork=await ask({kind:'fork',id,revision,name:'Worker branch',destination:crypto.randomUUID()});
      const child=(await list()).find(row=>row.parent?.id===id);
      const job={kind:'change',id:child.id,revision:1,action:{type:'level',competition:'ENG.1',level:'background'}};
      const updated=await ask(job);
      const stale=await ask(job);
      const original=(await list()).find(row=>row.id===id);
      const saved=await read(db.transaction('timelines').objectStore('timelines').get(child.id));
      const compact=saved.snapshot.simulation.state.editions.filter(e=>e.competition==='ENG.1').flatMap(e=>e.fixtures).filter(f=>f.compact);
      return {fork,updated,stale,unchanged:JSON.stringify(original)===JSON.stringify(source),
        parent:child.parent.revision===revision,revision:saved.revision,level:saved.settings['ENG.1'],
        pruned:compact.length>0&&compact.every(f=>f.score&&!f.players&&!f.detail&&!f.kickoff)};
    }finally{db.close()}
  },name);
  assert.match(result.stale,/changed in another tab/);
  assert.deepEqual({...result,stale:true},{fork:1,updated:2,stale:true,unchanged:true,parent:true,revision:2,level:'background',pruned:true});
}
