// Run after the production build with the same browser variables as test:mobile.
import assert from 'node:assert/strict';
import {preview} from 'vite';
import logos from '../src/data/competitionLogos.json' with {type:'json'};
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  for(const width of [360,1280]){
    const context=await browser.newContext({viewport:{width,height:820},hasTouch:width<500,isMobile:width<500});
    let failedCrest=false;
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=='127.0.0.1')return route.abort();
      if(!failedCrest && url.pathname.includes('/crests/')){
        failedCrest=true;
        return route.abort();
      }
      return route.continue();
    });
    const p=await context.newPage();
    p.setDefaultTimeout(12000);
    const requests=[],errors=[];
    p.on('pageerror',err=>{errors.push(err.message);console.error(width,err.message)});
    p.on('request',req=>{if(/ClubApp-|\/clubs\//.test(req.url())) requests.push(req.url())});
    const click=(name,page=p)=>page.getByRole('button',{name,exact:typeof name==='string'}).first().click();
    const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow at '+width);
    await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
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
    await click('Clubs');
    await p.getByText(/574 of 574/).waitFor();
    await fits();
    assert(!requests.some(r=>r.includes('/core/')));
    if(width===360){
      // Pin exact catalogue and artwork totals to the integrated I1 logo registry.
      // Every rendered competition has either reviewed artwork or a labelled fallback.
      const expanded=['NIR.LeagueCup','POR.LeagueCup','FIN.LeagueCup','NED.Supercup','IRL.PresidentsCup','FRA.Supercup','ITA.Supercup','ENG.EFLTrophy','FIFA.ic','FIFA.cwc','AFC.elite','AFC.two','AFC.challenge','CAF.cl','CAF.cc','CCAF.cc','CCAF.central','CCAF.caribbean','CONM.lib','CONM.sud','CONM.rec','OFC.pro','OFC.cl'];
      const collapsed=p.locator('.country-heading[aria-expanded=false]');
      for(const [start,count] of [['2026-07-01',500],['2026-01-01',574]]){
        await p.getByLabel('Start date').fill(start);
        await p.getByText(new RegExp('^'+count+' of '+count+' competitions')).waitFor();
        await collapsed.evaluateAll(rows=>rows.forEach(row=>row.click()));
        await p.locator('[data-competition]').nth(count-1).waitFor({state:'attached'});
        // July has these cup entries without a domestic league pack.
        for(const [code,name] of [['TAN','Tanzania'],['MAR','Morocco']]){
          assert.equal(await p.locator('[aria-controls="competitions-'+code+'"] strong').textContent(),name);
          assert.equal(await p.locator('#competitions-'+code+' [data-competition="'+code+'.Cup"]').count(),1);
        }
        const rows=p.locator('.competition-pick .competition-logo');
        const catalogue=await p.locator('[data-competition]').evaluateAll(els=>els.map(el=>el.dataset.competition));
        assert.equal(catalogue.length,count);
        for(const code of ['MAR.Cup','TAN.Cup','VIE.Supercup','HUN.AmateurCup','MLT.NationalCup','QAT.QatarCup','ESP.FederacionCup','BIH.Supercup','KOS.Supercup',...(start==='2026-01-01'?['HKG.LeagueCup','MAS.Supercup']:[])])assert(catalogue.includes(code),code);
        if(start==='2026-07-01')assert(!catalogue.includes('MAR.1')&&!catalogue.includes('TAN.1'));
        for(const code of ['ENG.FAVase','NIR.JuniorCup','GER.StateCups.BER','FIN.RegionsCup','FIN.RootsCup'])assert(catalogue.includes(code),code)
        assert.equal(catalogue.filter(c=>c.startsWith('GER.StateCups.')).length,start==='2026-07-01'?21:3)
        assert.equal(catalogue.includes('AUS.Cup'),start==='2026-07-01');
        assert(!catalogue.some(code=>code.startsWith('ENG.10')));
        assert.equal(new Set(catalogue).size,count,'Competitive catalogue must not duplicate stable IDs');
        for(const code of [...expanded,'KSA.1','KSA.2','KSA.Supercup','KSA.Cup','KSA.3.1','KSA.3.2','BRA.1','BRA.2','BRA.3','UAE.1','QAT.1','THA.1','ALG.1','CAN.1','GHA.1','NGA.1','RSA.1','EGY.1','EGY.2','KOR.1','KOR.2','TUN.1','MEX.1','USA.1','USA.2','USA.3','USA.3.nextpro','USA.Cup','CAN.Cup','USA.USLCup','ARG.1','COL.1','CHI.1','URU.1','ECU.1','PAR.1','PER.1','BOL.1','VEN.1','NZL.1','NZL.Cup','ANG.1','RSA.LeagueCup','UAE.LeagueCup',...(start==='2026-07-01'?['NIR.3','CRO.3','CHN.1','CHN.2','CHN.3','KOR.3','KOR.4','KOR.K34Championship','JPN.4','JPN.LeagueCup','KOR.Cup','IRQ.1','IRQ.2','MDA.3','CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f','SVK.3.zapad','SVK.3.stred','SVK.3.vychod','PNG.1','JPN.1','JPN.2','JPN.3','FIJ.1','SOL.1','NCL.1','SUI.3','SUI.4.1','SUI.4.2','SUI.4.3']:['UAE.2','QAT.2','THA.2','MAR.1','MAR.2','TUN.1','TUN.2.a','TUN.2.b','ALG.2.ce','ALG.2.cw','RSA.2','JAM.1','TAN.1','IRN.1','IRN.2','IRQ.1','IRQ.2','EGY.LeagueCup','ALG.Cup'])])assert(catalogue.includes(code),'Missing expanded competition '+code);
        assert.equal(await rows.count(),catalogue.filter(code=>Object.hasOwn(logos,code)).length);
        const rendered=await p.locator('[data-competition]').evaluateAll(els=>els.map(el=>[el.dataset.competition,el.querySelector('.competition-logo')?.getAttribute('src')??null]));
        for(const [code,src] of rendered){
          if(Object.hasOwn(logos,code))assert(src?.endsWith('/competition-logos/'+logos[code]),'Incorrect or missing logo '+code);
          else assert.equal(src,null,'Unexpected artwork for '+code);
        }
        assert.equal(await p.locator('[data-competition] .competition-logo-placeholder').count(),catalogue.filter(code=>!Object.hasOwn(logos,code)).length);
        await rows.evaluateAll(images=>Promise.all(images.map(img=>{
          img.loading='eager';
          return img.decode();
        })));
      }
    }
    for(const [query,code] of [['UCL','UEFA.cl'],['FA Cup','ENG.FA'],['Premier League','ENG.1']]){
      await p.getByLabel('Search competitions').fill(query);
      const row=p.locator('[data-competition="'+code+'"]');
      const logo=row.locator('.competition-logo');
      await logo.scrollIntoViewIfNeeded();
      await logo.evaluate(img=>img.decode());
      assert((await logo.getAttribute('src')).endsWith('/competition-logos/'+logos[code]));
    }
    await p.getByLabel('Search competitions').fill('Arsenal');
    const premier=p.getByRole('button',{name:/^Add ENG\.1 .*Arsenal/});
    await premier.waitFor();
    await p.waitForFunction(()=>[...document.querySelectorAll('.competition-profile-row .club-crest img')].some(img=>img.naturalWidth>0));
    const profileOpener=premier.locator("..").getByRole("button",{name:"View profile for Arsenal FC",exact:true});
    await profileOpener.click();
    const clubProfile=p.getByRole("dialog",{name:"Club profile: Arsenal FC"});
    await clubProfile.getByText("Founded 1886").waitFor();
    await clubProfile.getByRole("button",{name:"Close club profile"}).click();
    await clubProfile.waitFor({state:"hidden"});
    assert(!requests.some(r=>r.includes("/core/")),"opening an identity profile loaded core packs");
    assert.equal(await premier.getAttribute('aria-pressed'),'false','profile changed the selection');
    assert(await profileOpener.evaluate(button=>button===document.activeElement),'profile focus did not return to the crest');
    await premier.click();
    await p.getByLabel('Search competitions').clear();
    await click(/^Add ENG\.2 /);
    assert.equal(await p.getByLabel('Simulation seed').count(),0);
    await p.locator('.selection-row').filter({hasText:'ENG.1'}).locator('select').selectOption('background');
    await p.getByLabel('Timeline name').fill('Winter');
    await click('Create club timeline');
    await p.getByText('Saved · Revision 1').waitFor();
    await fits();
    assert.equal(requests.filter(r=>r.includes('/core/')).length,2);
    await p.locator('table .club-crest img').first().waitFor();
    await p.locator('h2 .competition-logo').first().waitFor();
    await click('Matches');
    // Opening packs list published fixtures before the recorded results.
    await p.locator('.club-fixture-tile').getByText('Published fixture',{exact:true}).first().waitFor();
    await p.getByLabel('Match filter').selectOption('played');
    await p.locator('.club-side img').first().waitFor();
    await click('Edit result');
    const editCentre=p.getByRole('dialog',{name:'Club match centre'});
    await editCentre.getByLabel('Home goals').fill('12');
    await click('Save score');
    await p.getByText('Saved · Revision 2').waitFor();
    await editCentre.getByRole('button',{name:'Close match centre'}).click();
    await click('Clubs',p.getByRole('navigation',{name:'Competition views'}));
    assert(!requests.some(r=>r.includes('/detail/')));
    await p.waitForFunction(()=>[...document.querySelectorAll('img[src*="/crests/"]')].some(img=>img.naturalWidth>0));
    await p.getByLabel('Premier League simulation level').selectOption('detailed');
    assert(!requests.some(r=>r.includes('/squad/')));
    await click('Squad');
    await p.getByText(/Premier League senior list · 2025-09-12/).waitFor();
    await p.getByLabel('Search squad lists').fill('zzz');
    await p.getByText('No matching players.',{exact:true}).waitFor();
    await p.getByLabel('Search squad lists').fill('');
    await fits();
    await click('Squad');
    await click('Squad');
    await p.getByText(/Premier League senior list · 2025-09-12/).waitFor();
    assert.equal(requests.filter(r=>r.includes('/squad/')).length,1);
    assert(requests.some(r=>r.includes('/crests/')));
    await click('Player observations');
    await p.locator('main li').first().waitFor();
    assert.equal(requests.filter(r=>r.includes('/detail/')).length,1);
    await p.waitForFunction(()=>[...document.querySelectorAll('img[src*="/crests/"]')].some(img=>img.naturalWidth>0));
    await p.getByLabel('Premier League simulation level').selectOption('background');
    await p.getByText('Saved · Revision 4').waitFor();
    await p.reload();
    await click('Clubs');
    await p.getByText(/^Continue a timeline/).click();
    // Simulate a module worker startup failure for a read-only reopen.
    await p.evaluate(()=>{
      window.smokeNativeWorker=window.Worker;
      window.Worker=class extends Worker{
        postMessage(job,...args){if(job?.id){queueMicrotask(()=>this.dispatchEvent(new Event('error')));return}super.postMessage(job,...args)}
      };
    });
    await click(/^Winter/);
    await p.getByText('Saved · Revision 4').waitFor();
    await p.evaluate(()=>{window.Worker=window.smokeNativeWorker;delete window.smokeNativeWorker});
    await click('Matches');
    await p.getByLabel('Match filter').selectOption('edits');
    await p.getByText(/^12 – /).first().waitFor();
    await p.getByText('Branch timeline',{exact:true}).click();
    await p.getByLabel('Branch name').fill('Alternative');
    await click('Save as new timeline');
    await p.locator('.club-command').getByText('Alternative · Club football',{exact:true}).waitFor();
    await p.getByText('Started 1 January 2026 · Branched at save 4',{exact:true}).waitFor();
    const startTime=Date.now();
    const rosterRequests=()=>requests.filter(url=>url.includes('/slices/')||url.includes('/real-rosters/'))
    assert.deepEqual(rosterRequests(),[],'Preview and branching must not fetch player packs')
    await click('Start simulation');
    // Cold pack downloads and IndexedDB transactions need a bounded but
    // realistic budget. Fail immediately on an application error; do not just
    // accept any completed spinner or silently suppress a save failure.
    const saved=p.getByText('Saved · Revision 2',{exact:true});
    const error=p.locator('main > [role="alert"]');
    try {
      await saved.or(error).first().waitFor({timeout:45000});
      if(await error.isVisible())assert.fail('Start simulation failed: '+await error.innerText());
      await saved.waitFor({timeout:1000});
      console.log(width+'px · branched simulation initialized in '+(Date.now()-startTime)+'ms');
    } catch (e) {
      const status=await p.getByRole('status').allTextContents();
      throw new Error('Branched simulation start did not save revision 2; alerts='+JSON.stringify(await error.allTextContents())+'; status='+JSON.stringify(status)+'; page errors='+JSON.stringify(errors),{cause:e});
    }
    await click('Matches');
    await p.getByLabel('Competition',{exact:true}).selectOption('ENG.1');
    await click('Matches');
    await click('Sim Match');
    await p.getByText('Saved · Revision 3').waitFor();
    await click('Play round');
    await p.getByText('Saved · Revision 4').waitFor();
    await click('Play competition');
    await p.getByText('Saved · Revision 5').waitFor();
    await p.getByText('Competition complete',{exact:true}).waitFor();
    await p.getByText('2026-01-01 · Club football',{exact:true}).waitFor();
    await click('Table');
    const standings=p.getByRole('group',{name:'Standings view'});
    const current=standings.getByRole('button',{name:'Current',exact:true});
    const projected=standings.getByRole('button',{name:'Projected',exact:true});
    await current.waitFor();
    assert.equal(await current.getAttribute('aria-pressed'),'true');
    const appearances=()=>p.locator('.club-table-panel .club-standings tbody tr td:nth-child(4)').allTextContents();
    const beforeProjection=await appearances();
    assert.equal(beforeProjection.length,20);
    assert(beforeProjection.every(n=>Number(n)<38));
    await projected.click();
    assert.equal(await projected.getAttribute('aria-pressed'),'true');
    assert.deepEqual(await appearances(),Array(20).fill('38'));
    await fits();
    await current.click();
    assert.deepEqual(await appearances(),beforeProjection);
    await p.getByText('2026-01-01 · Club football',{exact:true}).waitFor();
    await p.getByText('Saved · Revision 5',{exact:true}).waitFor();
    await p.getByLabel('Competition',{exact:true}).selectOption('ENG.2');
    await click('Matches');
    await p.getByRole('button',{name:'Sim Match',exact:true}).first().waitFor();
    await fits();
    await p.getByLabel('Competition',{exact:true}).selectOption('ENG.1');
    // Drop the completed projection before the UI can commit it. A reload
    // must recover revision 5 with the same date and explicit results.
    await p.evaluate(()=>{
      window.Worker=class extends Worker{
        constructor(...args){
          super(...args);
          this.addEventListener('message',event=>{
            if(event.data?.timeline?.date==='2026-07-01'){
              event.stopImmediatePropagation();
              window.pendingSeason=true;
            }
          });
        }
      };
    });
    await click('+1 Season');
    await p.waitForFunction(()=>window.pendingSeason);
    await p.reload();
    await click('Clubs');
    await p.getByText(/^Continue a timeline/).click();
    await click(/^Alternative/);
    // Lightweight needs real scorers for explicitly chosen leagues only.
    const openingRosters=rosterRequests()
    assert.deepEqual(openingRosters.map(url=>new URL(url).pathname.split('/').slice(-3).join('/')).sort(),
      ['slices/2026-01-01/ENG.1.json','slices/2026-01-01/ENG.2.json'])
    await p.getByText('Saved · Revision 5').waitFor();
    await p.getByText('2026-01-01 · Club football',{exact:true}).waitFor();
    await p.getByLabel('Competition',{exact:true}).selectOption('ENG.1');
    await click('Matches');
    await p.getByText('Competition complete',{exact:true}).waitFor();
    await click('+1 Season');
    await p.getByText('Saved · Revision 6').waitFor();
    await p.getByText('2026-07-01 · Club football',{exact:true}).waitFor();
    await click('History');
    await click(/^2025-26/);
    // Only ENG.1 and ENG.2 were picked. The linked third division
    // already has a full season, including simulated results, on first open.
    await p.getByLabel('Competition',{exact:true}).selectOption('ENG.3');
    await click('History');
    await click(/^2025-26/);
    await p.getByLabel('Match filter').waitFor();
    await p.locator('.club-fixture-tile').getByText('simulated result · generated fixture',{exact:true}).first().waitFor();
    await p.getByRole('button',{name:'Edit result',exact:true}).first().waitFor();
    assert.deepEqual(rosterRequests(),openingRosters,'Linked ENG.3 and season rollover must not request more rosters');
    await p.getByText('Saved · Revision 6').waitFor();
    await click('Club timelines');
    await p.getByLabel('Start date').fill('2026-07-01');
    await p.getByText(/500 of 500/).waitFor();
    await p.getByLabel('Search competitions').fill('SWE.1');
    await click(/^Add SWE\.1 /);
    await click('Create club timeline');
    await p.getByRole('heading',{name:/Allsvenskan/}).waitFor();
    await fits();
    await click('Club timelines');
    await p.getByLabel('Start date').fill('2026-07-01');
    await p.getByText(/500 of 500/).waitFor();
    await click('Filters');
    await p.getByLabel('Association',{exact:true}).selectOption('GER');
    await click(/^Add GER\.Cup /);
    await p.getByText(/Starting simulation adds GER\.1/).waitFor();
    await click('Create club timeline');
    await click('Start simulation');
    await p.getByText('Saved · Revision 2',{exact:true}).waitFor();
    // Linked major leagues can now be the default. Exercise the explicitly
    // requested cup and keep the original rollover/history assertions.
    await p.getByLabel('Competition',{exact:true}).selectOption('GER.Cup');
    await click('Table');
    await p.getByRole('heading',{name:/DFB-Pokal/}).waitFor();
    await click('+1 Season');
    await p.getByRole('heading',{name:/DFB-Pokal · 2027-28/}).waitFor();
    await click('History');
    await click(/^2026-27/);
    await fits();
    await p.getByText('Switch mode',{exact:true}).click();

    requests.length=0;
    await p.reload();
    const mode=p.getByRole('navigation',{name:'Game mode'});
    await p.getByRole('heading',{name:'Club timelines',exact:true}).waitFor();
    assert.equal(await mode.getByRole('button',{name:'Clubs',exact:true}).getAttribute('aria-pressed'),'true');
    await p.getByText(/^574 of 574 competitions/).waitFor();
    assert(!requests.some(r=>/\/(core|detail|squad|slices|real-rosters)\//.test(r)),'Reopening the club launcher must not fetch competition or roster packs');
    await mode.getByRole('button',{name:'National teams',exact:true}).click();
    await p.getByTitle('Save and recovery').waitFor();
    requests.length=0;
    await p.reload();
    await p.getByTitle('Save and recovery').waitFor();
    assert.equal(await p.getByRole('button',{name:'National teams',exact:true}).getAttribute('aria-pressed'),'true');
    assert.deepEqual(requests,[]);
    assert.equal(await journal(),national);
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(width,'px · lazy loading, club saves, isolation and navigation passed');
  }
} finally {await browser?.close();server.httpServer.close()}
