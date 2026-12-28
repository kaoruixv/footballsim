import {openGroupAFirstFixture} from './fixtureNavigation.mjs'
// Run after npm run build with Playwright installed locally, or set
// PLAYWRIGHT_MODULE and CHROME_BIN for an existing Playwright Core installation.
// Every test uses a temporary browser profile and a loopback production preview.
import {createServer,preview} from 'vite';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');

async function fixtures(){
  const vite=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
  const original=Math.random;
  let seed=202601;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try{
    const {createCustomYearState}=await vite.ssrLoadModule('/src/engine/worldBuilder.ts');
    const {createTournament,runFullTournamentInstant,runFixtures}=await vite.ssrLoadModule('/src/engine/simulator.ts');
    const result={};
    for(const [key,year,qual,done] of [['large',2026,true,true],['small',2022,false,false],['archive',2022,false,true],['qual',2022,true,false]]){
      const state=createCustomYearState(year);
      if(done){
        const {tournament,updatedNations}=runFullTournamentInstant(year,'WORLD_CUP',state.nations,state.settings,undefined,qual,[],'HISTORICAL_DRAW');
        state.tournaments=[tournament];
        state.nations=updatedNations;
      }else state.activeTournament=createTournament(year,'WORLD_CUP',state.nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
      result[key]=JSON.stringify(state);
    }
    for(let i=0;i<50&&!result.early;i++){
      const state=createCustomYearState(1906);
      const cup=createTournament(1906,'WORLD_CUP',state.nations,'AUTO');
      const {updatedTournament,updatedNations}=runFixtures(cup,state.nations,state.settings,{mode:'all'});
      if(updatedTournament.groups.some(g=>g.matches.length===7))
        result.early=JSON.stringify({...state,activeTournament:updatedTournament,nations:updatedNations});
    }
    assert.ok(result.early);
    return result;
  } finally {Math.random=original;await vite.close()}
}
const examples=await fixtures();
const read=n=>examples[n];
const temp=fs.mkdtempSync(join(tmpdir(),'pitch-test-'));
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const url=`http://127.0.0.1:${server.httpServer.address().port}/`,key='chronicle_pitch_state_v6';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
let p
const btn=(name,x=p)=>x.getByRole('button',{name,exact:typeof name==='string'}).first().click()
const importFile=async data=>{await p.locator('input[type=file]').first().setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(data)});await btn('Open timeline');await p.locator('dialog[aria-label="Save and recovery"]').waitFor({state:'hidden'})}
const save=async()=>{if(await p.locator('dialog[open][aria-label$=" format"]').count()) await p.keyboard.press('Escape');await p.getByTitle('Save and recovery').click();let dl=p.waitForEvent('download');await btn('Download timeline JSON');let data=fs.readFileSync(await (await dl).path(),'utf8');await btn('Close save menu');return JSON.parse(data)}
const errors=[]
async function open(w=1440,script){
if(p) await p.context().close()
p=await (await browser.newContext({viewport:{width:w,height:900},isMobile:w<500,hasTouch:w<500})).newPage();p.setDefaultTimeout(20000)
await p.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())
p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)})
// A restored timeline can mount its competition picker after the toolbar.
// Handle the optional UNL notice when it actually blocks the next action.
const unl=p.getByRole('dialog',{name:'UEFA Nations League format',exact:true})
await p.addLocatorHandler(unl,async()=>{
  const formats=p.locator('dialog[open][aria-label$=" format"]')
  assert.equal(await formats.count(),1,'format notices must not stack')
  await p.keyboard.press('Escape')
  await formats.waitFor({state:'hidden'})
})
if(script) await p.addInitScript(script)
await p.goto(url,{waitUntil:'domcontentloaded'})
await p.getByTitle('Save and recovery').waitFor()
}
const launch=async(y,x=p)=>{await x.getByRole('spinbutton',{name:'Launch Year',exact:true}).fill(String(y));await btn('Launch '+y+' Simulation',x)}
const reload=async()=>{await p.reload({waitUntil:'domcontentloaded'});await btn(/Continue Saved Timeline/);await p.keyboard.press('Escape')}
const fields=(data,name='test.json')=>({name,mimeType:'application/json',buffer:Buffer.from(data)})
const alert=async str=>p.getByRole('alert').filter({hasText:str}).first().waitFor()
const durable=async()=>p.evaluate(async()=>{
 const db=await new Promise((resolve,reject)=>{let r=indexedDB.open('chronicle_pitch_timelines');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
 let req=db.transaction('records').objectStore('records').get('journal')
 const j=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result)})
 db.close()
 return j?[j.current.rev,JSON.parse(j.current.body).currentYear,j.current.editions.length,j.previous?.rev??null]:null
})
const upload=async(data)=>p.locator('input[type=file]').first().setInputFiles(fields(data))
const waitCommit=async()=>p.getByText(/^Saved \d/).first().waitFor()

async function advanceParkedCup(){
  await open()
  await launch(1906)
  await btn('Start 1906 WC')
  await btn('Sim Matchday')
  await btn('Pause and return to timeline')
  await p.getByRole('button',{name:'Resume Campaign'}).waitFor()
  await p.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).waitFor()
  await reload()
  const before=await save()
  const [parked]=before.ongoingTournaments
  const played=parked.groups.flatMap(g=>g.matches).filter(m=>m.played)
  assert.equal(played.length,4)
  await btn('Play 1 year')
  await p.getByTitle('Jump to year').filter({hasText:'1907'}).waitFor()
  await p.getByTitle('Save and recovery').filter({hasText:/Saved \d/}).waitFor()
  await reload()
  const after=await save()
  assert.equal(after.currentYear,1907)
  assert.equal(after.activeTournament,null)
  assert.equal(after.ongoingTournaments.length,0)
  const cups=after.tournaments.filter(t=>t.type==='WORLD_CUP'&&t.year===1906)
  assert.equal(cups.length,1)
  const [cup]=cups
  assert.equal(cup.id,parked.id)
  assert.equal(cup.status,'FINISHED')
  assert.equal(after.nations[cup.championId].titles.WORLD_CUP,(before.nations[cup.championId].titles.WORLD_CUP??0)+1)
  assert.equal(after.chronicle.filter(e=>e.tournamentId===cup.id).length,1)
  const games=cup.groups.flatMap(g=>g.matches)
  for(const match of played)assert.deepEqual(games.filter(m=>m.id===match.id),[match])
  assert.equal(await p.getByRole('button',{name:'Resume Campaign'}).count(),0)
  console.log('Parked World Cup completed once with saved results after +1Y and reload')
}

async function recovery(){
  await open()
  assert.equal(await durable(),null)
  await p.evaluate(([k,data])=>localStorage[k]=data,[key,read('small')])
  await reload()
  assert.equal(await p.evaluate(k=>localStorage[k],key),read('small'))
  assert.deepEqual((await save()).nations,JSON.parse(read('small')).nations)
  console.log('legacy read-only migration / unchanged Elo')
  await open()
  await p.evaluate(k=>localStorage[k]='{bad',key)
  await p.reload({waitUntil:'domcontentloaded'});await alert(/Could not open/)
  await btn('Recovery options')
  let dl=p.waitForEvent('download')
  await btn('Download original')
  assert.equal(fs.readFileSync(await (await dl).path(),'utf8'),'{bad')
  await btn('Dismiss warning');await btn('Close save menu')
  assert.equal(await durable(),null)
  await upload('{"nations":{},"currentYear":2017}')
  await alert(/Invalid scenario/)
  await btn('Dismiss warning');await btn('Close save menu')
  assert.equal(await durable(),null)
  console.log('corrupt and invalid quarantined')
  await open(1440,()=>{Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Blocked storage','SecurityError')}})})
  await launch(1906);await alert(/Blocked storage/)
  assert.equal((await save()).currentYear,1906)
  console.log('denied storage / emergency backup')
  await open()
  const b=await p.context().newPage()
  await b.goto(url,{waitUntil:'domcontentloaded'});await b.getByTitle('Save and recovery').waitFor()
  await Promise.all([launch(1906),launch(1910,b)])
  await Promise.race([p,b].map(page=>page.getByText(/Another tab saved/).first().waitFor()))
  let loaded=await durable()
  assert.equal(loaded[0],1)
  const lost=loaded[1]===1906?b:p
  await lost.getByText(/Another tab saved/).first().waitFor()
  p=lost
  assert.notEqual((await save()).currentYear,loaded[1])
  console.log('CAS conflict / losing tab export')
  await open(1440,()=>{
   const orig=IDBObjectStore.prototype.put
   IDBObjectStore.prototype.put=function(...args){
   if(window.forceQuota)throw new DOMException('full','QuotaExceededError')
   return orig.apply(this,args)
   }
  })
  await launch(1906);await waitCommit()
  await p.evaluate(()=>window.forceQuota=true)
  await btn('Play 1 year');await alert(/Storage is full/)
  assert.deepEqual(await durable(),[1,1906,0,null])
  const advanced=await save()
  assert.equal(advanced.currentYear,1907)
  assert.equal(advanced.tournaments.length,2) // +1Y completes the scheduled 1906 competitions
  await p.evaluate(()=>window.forceQuota=false)
  await btn('Recovery options');await btn('Retry save');await btn('Close save menu')
  assert.deepEqual(await durable(),[2,1907,advanced.tournaments.length,1])
  await btn('Return to Starting Page')
  await p.getByTitle('Save and recovery').click()
  await btn(/Review previous revision/);await btn('Open timeline')
  await p.locator('dialog[aria-label="Save and recovery"]').waitFor({state:'hidden'})
  assert.deepEqual(await durable(),[3,1906,0,2])
  console.log('quota retry, rollback OK')
  await open(1440,()=>{
   const read=File.prototype.text
   File.prototype.text=async function(){
     if(this.name==='slow.json')await new Promise(res=>setTimeout(res,750))
     return read.call(this)
   }
  })
  await p.locator('input[type=file]').first().setInputFiles(fields(read('small'),'slow.json'))
  await p.locator('dialog input[type=file]').setInputFiles(fields(read('archive'),'fast.json'))
  await p.waitForTimeout(1000) // allow the deliberately slower import to complete
  await p.getByText(/fast.json/).waitFor();await btn('Open timeline')
  await p.locator('dialog[aria-label="Save and recovery"]').waitFor({state:'hidden'})
  assert.equal((await durable())[2],1)
  console.log('latest restore wins')
  for(const boundary of ['add','put','get']){
  await open(1440,()=>{
   for(const op of ['add','put','get']){
   const orig=IDBObjectStore.prototype[op]
   IDBObjectStore.prototype[op]=function(...args){
    const req=orig.apply(this,args)
    if(window.abortAt===op && this.transaction.mode==='readwrite' && (op!=='get'||args[0].startsWith('cup/'))){
      window.abortAt=null
      req.addEventListener('success',()=>this.transaction.abort())
    }
    return req
   }
   }
  })
  await launch(1906);await waitCommit()
  await p.evaluate(op=>window.abortAt=op,boundary)
  await btn('Return to Starting Page')
  await upload(read('archive'));await btn('Open timeline')
  await alert(/interrupted|abort/i)
  assert.deepEqual(await durable(),[1,1906,0,null])
  await reload();assert.equal((await save()).currentYear,1906)
  console.log('rollback',boundary)
  }
  await open()
  const parked=JSON.parse(read('qual'));parked.ongoingTournaments=[parked.activeTournament];parked.activeTournament=null
  parked.settings.forcedEntries=['WORLD_CUP/2022/russia']
  await importFile(JSON.stringify(parked))
  await p.keyboard.press('Escape');await btn('Fast-forward 12 years');await p.getByText(/Finish these/).waitFor();await btn('Back to timeline')
  await reload();const restored=await save()
  assert.deepEqual(restored.ongoingTournaments,parked.ongoingTournaments)
  assert.deepEqual(restored.settings.forcedEntries,parked.settings.forcedEntries)
  console.log('parked and pending choice preserved')
  await open();await launch(2022);await p.keyboard.press('Escape')
  await btn('Custom Cups')
  let template={id:'cup_test',name:'Custom test',shortLabel:'CT',teamCount:16,finalsFormat:'STANDARD_GROUPS',groupSize:4,eligibilityMode:'ALL_FIFA',hasQualifications:true,hostMode:'AUTO_VOTE',cycleYears:4,firstYear:2022,enabled:true}
  let file=p.locator('input[accept="application/json"]').first()
  await file.setInputFiles(fields(JSON.stringify([template,{...template,id:'foo',cycleYears:0}])))
  await alert(/0 imported/)
  await file.setInputFiles(fields(JSON.stringify([template])))
  await p.getByText('1 imported · 0 rejected').waitFor()
  await file.setInputFiles(fields(JSON.stringify([template])))
  await alert(/Duplicate ID/)
  await waitCommit()
  await reload()
  assert.deepEqual((await save()).customTemplates,[template])
  console.log('template batch / duplicate / legacy defaults')
}

async function instantBallot(){
  await open()
  await launch(2024)
  const notices=p.locator('dialog[open][aria-label$=" format"]')
  await notices.first().waitFor()
  while(await notices.count()) await notices.last().getByRole('button',{name:'Close',exact:true}).click()
  await btn('UEFA European Championship')
  await btn('Hold Congress Host Vote')
  const host=p.getByLabel('Select host',{exact:true})
  const first=await host.inputValue()
  assert(first)
  await host.selectOption('')
  assert.equal(await host.inputValue(),'')
  await btn('Hold Congress Host Vote')
  const selected=await host.inputValue()
  assert(selected)
  await btn('Instant Sim')
  await waitCommit()
  await reload()
  await p.getByRole('button',{name:'UEFA European Championship',exact:true}).waitFor()
  await notices.first().waitFor({timeout:1500}).catch(()=>{})
  while(await notices.count()) await notices.last().getByRole('button',{name:'Close',exact:true}).click()
  const data=await save()
  const cup=data.tournaments.find(t=>t.year===2024&&t.type==='EUROS')
  assert.equal(cup.hostId,selected)
  assert.equal(cup.hostVote.winnerId,selected)
  assert(cup.hostVote.rounds.length)
  assert.equal(cup.hostVote.summary,data.chronicle.filter(x=>x.kind==='HOST_VOTE').at(-1).summary)
  console.log('Instant EURO retains the selected ballot, rounds and hosts after reload')
}

async function stress(){
  await open(390)
  await importFile(read('large'))
  await reload()
  let a=await save(),before=JSON.parse(read('large'))
  for(const k of Object.keys(before))if(k!=='settings') assert.deepEqual(a[k],before[k])
  console.log('2026 mobile import reload export OK',a.backupRevision)
  if(process.argv.includes('--smoke')){
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
    await btn('Return to Starting Page')
    await importFile(read('small'))
    await btn('Sim Matchday')
    await p.getByText(/^Saved \d/).first().waitFor({state:'attached'})
    const first=await save()
    assert.equal(first.simulation.version,1)
    await reload()
    assert.deepEqual((await save()).simulation,first.simulation)
    await btn('Sim Matchday')
    const second=await save()
    await btn('Return to Starting Page')
    await importFile(JSON.stringify(first))
    await btn('Sim Matchday')
    const branch=await save()
    assert.deepEqual(branch.simulation,second.simulation)
    assert.deepEqual(branch.activeTournament,second.activeTournament)
    assert.deepEqual(branch.nations,second.nations)
    console.log('Mobile replay after reload and JSON import matched exactly')
    return
  }
  await btn('Return to Starting Page')
  await importFile(read('small'))
  await btn('Sim Matchday')
  await btn('Fast-forward 12 years')
  await p.getByText(/Finish these/).waitFor()
  await btn('Back to timeline')
  const m=await save()
  assert.ok(m.activeTournament.groups.flatMap(g=>g.matches).some(m=>m.played))
  await reload()
  assert.deepEqual(await save(),m)
  console.log('active blocked and preserved OK')
  await open()
  await launch(2022)
  await p.evaluate(()=>{window.tasks=[];new PerformanceObserver(list=>window.tasks.push(...list.getEntries().map(o=>o.duration))).observe({type:'longtask'})})
  // Hold the fourth season request (after three committed checkpoints) so
  // even a very fast machine pauses at the same real, durable year.
  // Reload restores the original Worker API before testing actual continuation.
  await p.evaluate(()=>{
    let seasons=0;
    const post=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(data,...rest){
      if(data?.advance===true && ++seasons===4){window.heldSeason=true;return}
      return post.call(this,data,...rest)
    }
  })
  await btn('Fast-forward 12 years')
  await btn('Start fast-forward')
  const forwardDialog=p.getByRole('dialog',{name:'Fast-forward',exact:true})
  const forwardAlert=forwardDialog.getByRole('alert')
  try{
    await p.waitForFunction(()=>window.heldSeason||!!document.querySelector('dialog[aria-label="Fast-forward"] [role="alert"]'),{},{timeout:90000})
    assert.equal(await forwardAlert.count(),0,'Fast-forward error: '+await forwardAlert.allTextContents())
    assert.equal(await p.evaluate(()=>window.heldSeason),true)
  }catch(error){
    throw new Error('Fast-forward did not commit three seasons: '+await forwardDialog.innerText().catch(()=>'(dialog closed)'),{cause:error})
  }
  await btn('Pause at checkpoint')
  let snap=await save()
  assert.equal(snap.currentYear,2025)
  assert.equal(snap.forward?.start,2022)
  assert.equal(snap.forward?.end,2034)
  console.log('paused',snap.currentYear,snap.forward)
  await reload()
  assert.deepEqual(snap,await save())
  await p.evaluate(()=>{window.tasks=[];new PerformanceObserver(list=>window.tasks.push(...list.getEntries().map(o=>o.duration))).observe({type:"longtask"})})
  await btn('Resume fast-forward')
  await p.evaluate(()=>{
    let last=performance.now(),previous='';
    window.progressGaps=[];
    window.observer=new MutationObserver(()=>{
      const text=document.querySelector('[data-forward-activity]')?.textContent;
      if(text && text!==previous){
        const now=performance.now();
        window.progressGaps.push(now-last);
        last=now;previous=text;
      }
    });
    window.observer.observe(document.body,{subtree:true,characterData:true,childList:true});
  })
  await btn('Resume')
  await p.locator('dialog[aria-label="Fast-forward"]').waitFor({state:'hidden',timeout:90000})
  const timing=await p.evaluate(()=>{
    window.observer.disconnect()
    return {tasks:window.tasks,updates:window.progressGaps.length,maxGap:Math.max(...window.progressGaps)}
  })
  console.log('Resume timing in ms',JSON.stringify(timing))
  assert.ok(timing.updates>1)
  if(process.env.CHECK_PERFORMANCE) assert.ok(timing.maxGap<=500&&Math.max(0,...timing.tasks)<=200)
  let finish=await save()
  console.log('finish',finish.currentYear,finish.tournaments.length,JSON.stringify(finish).length)
  assert.equal(finish.currentYear,2034)
  assert.equal(finish.tournaments.length,36)
  await reload()
  assert.deepEqual(await save(),finish)
  console.log('reloaded 36 OK')
  await open(390)
  fs.writeFileSync(join(temp,'stress.json'),JSON.stringify(finish));await p.locator("input[type=file]").first().setInputFiles(join(temp,'stress.json'));await btn("Open timeline");await p.locator('dialog[aria-label="Save and recovery"]').waitFor({state:"hidden",timeout:30000})
  await reload()
  let restored=await save()
  delete restored.backupRevision;delete finish.backupRevision
  assert.deepEqual(restored,finish)
  console.log('Mobile restored 36 editions.')
}

async function layouts(){
  const snap=async name=>{
    const sizes=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
    assert.equal(sizes[0],sizes[1],name+' page overflow');
  };
  for(const width of [1440,390,320,768]){
  await open(width);await snap('launch')
  await launch(1906);await snap('hub')
  await btn('Start 1906 WC');await snap('groups')
  await btn(/All Fixtures \(/);await openGroupAFirstFixture(p);await snap('fixture')
  await btn('Watch fixture');await btn('Pause');await snap('watch')
  await btn('Skip to result');await snap('result')
  assert.equal(await p.getByRole('button',{name:'Pause',exact:true}).count(),0)
  await p.getByText('Full-time',{exact:true}).waitFor()
  if(width<=700){await btn('Stats');await snap('stats')}
  await btn('All events');await snap('events')
  await btn('Match report');await snap('report')
  await btn('Close fixture');await btn('Switch to light mode')
  for(const name of ['Host Bidding','Archive Games','Chronicle & Trophies','World Rankings','World & What-If','World Map','Metrics & Formulas','Tournament Hub']){
  if(width<1024) await btn('Menu')
  await btn(new RegExp(name));await snap(name.replaceAll(" ",""))}
  console.log('Navigation and playback passed at '+width+'px')
  }
}

async function earlyDraw(){
  await open()
  await launch(1906)
  await p.getByRole('combobox',{name:/Invitation host/}).selectOption('france')
  await btn('Start 1906 WC')
  await p.getByText('How the 8 teams were picked').click()
  await p.getByText(/Elo plays no part/).waitFor()
  const manual=await save()
  assert.equal(manual.activeTournament.hostId,'france')
  await waitCommit();await reload()
  assert.deepEqual((await save()).activeTournament,manual.activeTournament)
  await open(1600)
  await importFile(read('early'));await p.keyboard.press('Escape')
  const group=JSON.parse(read('early')).activeTournament.groups.find(g=>g.matches.length===7)
  const table=p.locator('.standings').filter({hasText:group.name}).first()
  await table.waitFor()
  assert.equal(await table.locator('td:has(button[data-fixture])').count(),12)
  assert.equal(await table.locator('button[data-fixture]').count(),14)
  for(const m of group.matches){
    const cells=table.locator('button[data-fixture="'+m.id+'"]')
    const scores=(await cells.allTextContents()).map(s=>s.replace('PO ','')).sort()
    assert.deepEqual(scores,[m.homeScore+'–'+m.awayScore,m.awayScore+'–'+m.homeScore].sort())
  }
  if(process.env.QA_DIR)await table.screenshot({path:join(process.env.QA_DIR,'fixture-grid.png')})
  const playoff=group.matches.find(m=>m.stage==='PLAYOFF')
  await table.locator('button[data-fixture="'+playoff.id+'"]').last().click()
  assert.equal(await p.getByLabel('Home Score',{exact:true}).inputValue(),String(playoff.homeScore))
  assert.equal(await p.getByLabel('Away Score',{exact:true}).inputValue(),String(playoff.awayScore))
  console.log('1906 manual host, saved guest draw, 12 filled fixture cells and two clickable playoff entries passed.')
}

async function editing(){
  for(const width of [320,1440]){
    await open(width)
    await btn('Interface colors')
    for(const name of ['Daylight','Stadium','Midnight','Clay','Monochrome','Forest']){
      await btn(name)
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    }
    await p.getByLabel('Accent',{exact:true}).fill('#abc123')
    if(process.env.QA_DIR) await p.screenshot({path:join(process.env.QA_DIR,'palette-'+width+'.png')})
    await btn('Apply colors')
    await p.reload({waitUntil:'domcontentloaded'})
    await btn('Interface colors')
    assert.equal(await p.getByLabel('Accent',{exact:true}).inputValue(),'#abc123')
    await btn('Clay');await btn('Cancel preview')
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark')
    await btn('Interface colors');await btn('Reset')
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.custom),undefined)
  }
  console.log('Six palettes, custom accent, persistence, cancel and reset')
  await importFile(read('small'));await p.keyboard.press('Escape')
  await btn(/All Fixtures \(/);await openGroupAFirstFixture(p)
  await btn('Enter a score manually')
  const home=p.getByLabel('Home Score',{exact:true})
  for(const value of ['','-2','2.4','100']){
    await home.fill(value)
    assert.ok(await p.getByRole('button',{name:'Save Score & Stats'}).isDisabled())
  }
  if(process.env.QA_DIR) await p.screenshot({path:join(process.env.QA_DIR,'score-editor.png')})
  await home.fill('31')
  const before=(await durable())[0]
  const regen=()=>btn('Regen Stats for Score')
  const goals=p.getByText('Goals & Assists',{exact:true}).locator('..')
  const numbers=p.getByLabel('Live match statistics')
  await regen()
  await p.getByRole('status').filter({hasText:'Stats regenerated for 31–0'}).waitFor()
  const initial=await goals.innerText(),stats=await numbers.innerText()
  await regen()
  await p.getByRole('status').filter({hasText:/Stats regenerated for 31–0.*×2/}).waitFor()
  assert.equal(await home.inputValue(),'31')
  assert.notEqual(await numbers.innerText(),stats)
  const refreshed=await goals.innerText()
  assert.notEqual(refreshed,initial)
  await btn('Save Score & Stats')
  await home.waitFor({state:'hidden'})
  await waitCommit()
  assert.ok((await durable())[0]>before,'score change has its own durable revision')
  await reload()
  const saved=await save()
  const match=saved.activeTournament.groups.flatMap(g=>g.matches).find(m=>m.played)
  assert.equal(match.homeScore,31)
  assert.equal(match.goals.length,31)
  for(const g of match.goals)assert.ok(refreshed.includes(g.scorerName))
  assert.ok(match.synthetic&&match.effects)
  await btn('Cancel')
  if(process.env.QA_DIR) await p.screenshot({path:join(process.env.QA_DIR,'rollback.png')})
  await btn('Keep playing')
  assert.ok((await save()).activeTournament)
  await btn('Cancel');await btn('Roll back tournament')
  const undone=await save()
  assert.equal(undone.activeTournament,null)
  for(const [id,n] of Object.entries(JSON.parse(read('small')).nations)) assert.equal(undone.nations[id].elo,n.elo)
  console.log('Manual validation, 31 goals, reload and cancel reversal')
  const jump=async year=>{
    await p.getByTitle('Jump to year').click()
    await p.getByLabel('Timeline year').fill(String(year))
    p.once('dialog',d=>d.accept())
    await p.getByTitle('Apply year').click()
    await p.getByTitle('Jump to year').filter({hasText:String(year)}).waitFor()
    await waitCommit()
  }
  await jump(2040)
  assert.equal((await save()).startYear,2022)
  await jump(2039)
  assert.equal((await save()).startYear,2039)
  await jump(2100)
  assert.ok(await p.getByRole('button',{name:'Fast-forward 12 years'}).isEnabled())
  assert.ok(await p.getByRole('button',{name:'Play 1 year',exact:true}).isEnabled())
  console.log('Advance, checkpoint rebuild and continuation beyond 2100')
  await open()
  await importFile(read('small'));await p.keyboard.press('Escape')
  await btn('Sim Matchday')
  await btn('Cancel');await btn('Abandon and keep record');await waitCommit();await reload()
  const retained=await save()
  assert.equal(retained.activeTournament,null)
  assert.equal(retained.tournaments.length,0)
  assert.ok(retained.abandonedTournaments[0].groups[0].matches.some(m=>m.played))
  await btn(/Archive Games/)
  await p.getByText('Abandoned',{exact:true}).waitFor()
  console.log('Abandoned campaign survives reload with its record and no title')
}

try {
  if(process.argv.includes('--year')) await advanceParkedCup()
  else if(process.argv.includes('--smoke')) await stress()
  else {
    await instantBallot();
    await earlyDraw();
    await editing();
    await advanceParkedCup();
    await recovery();
    await stress();
    await layouts();
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  server.httpServer.close();
  fs.rmSync(temp,{recursive:true,force:true});
}
