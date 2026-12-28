import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {createServer,preview} from 'vite';

const loader=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
let scenarios;
try {
  const load=name=>loader.ssrLoadModule('/src/engine/'+name+'.ts');
  const [world,ctx,sim,cmd]=await Promise.all(['worldBuilder','simulationContext','simulator','timelineCommands'].map(load));
  const initial=ctx.startTimeline(()=>world.createCustomYearState(2024),124);
  const edition=sim.createEdition({type:'EUROS',year:2024,drawMode:'HISTORICAL_DRAW',withQualifications:false,
    nations:initial.nations,settings:initial.settings,completedTournaments:[]});
  const teams=Object.fromEntries(edition.groups.flatMap(group=>group.nationIds.map(id=>[id,{}])));
  const start=ctx.runCommand(initial,state=>({...state,settings:{...state.settings,management:{enabled:true,teams}},
    activeTournament:edition}));
  const index=edition.groups.findIndex(group=>group.nationIds.includes('france'));
  const group=cmd.applyFixture(start,{mode:'group',group:index}).state;
  const playedGroup=group.activeTournament.groups[index].matches.filter(match=>match.played);
  const groupTarget=playedGroup.find(match=>match.sheets);
  assert(groupTarget);
  Object.assign(groupTarget,{fixtureDate:'2024-06-16',originalFixtureDate:'2024-06-15',projectedFixtureDate:true});
  const groupSides=new Set([groupTarget.homeId,groupTarget.awayId]);
  const groupDependent=playedGroup.find(match=>match.id!==groupTarget.id&&match.effects.order>groupTarget.effects.order&&
    [match.homeId,match.awayId].some(id=>groupSides.has(id)));
  assert(groupDependent?.sheets);

  const knockout=cmd.applyFixture(start,{mode:'instant'}).state;
  const finished=knockout.activeTournament;
  assert.equal(finished.status,'FINISHED');
  const semi=finished.knockoutMatches.find(match=>match.stage==='SF'&&match.played&&match.sheets);
  const final=finished.knockoutMatches.find(match=>match.stage==='FINAL'&&match.played&&match.sheets);
  assert(semi&&final&&[final.homeId,final.awayId].includes(semi.winnerId));
  const replacement=semi.winnerId===semi.homeId?semi.awayId:semi.homeId;
  const knockoutScore=replacement===semi.homeId?[9,0]:[0,9];
  scenarios=[
    {label:'managed group',state:group,target:groupTarget,dependent:groupDependent,
      tag:groupTarget.groupName+' · MD '+groupTarget.matchday,score:[9,0]},
    {label:'managed knockout',state:knockout,target:semi,dependent:final,tag:'Semi-Final',score:knockoutScore,replacement}
  ];
} finally {await loader.close();}

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const origin=`http://127.0.0.1:${server.httpServer.address().port}/`;
let browser;
const fixtures=timeline=>[
  ...timeline.activeTournament.groups.flatMap(group=>group.matches),
  ...timeline.activeTournament.knockoutMatches
];
const matchById=(timeline,id)=>fixtures(timeline).find(match=>match.id===id);
const scores=match=>[match.homeScore,match.awayScore];
const sides=match=>[match.homeId,match.awayId];
const stable=(actual,expected,message)=>assert(isDeepStrictEqual(actual,expected),message);
const snapshot=timeline=>({
  id:timeline.activeTournament.id,
  active:timeline.activeTournament,
  loads:Object.fromEntries(Object.entries(timeline.nations).filter(([,nation])=>nation.workloads?.length)
    .map(([id,nation])=>[id,nation.workloads]))
});

function verifyWorkloads(timeline){
  const expected=new Map();
  for(const match of fixtures(timeline).filter(match=>match.played&&match.sheets)){
    assert(match.workloadKey);
    for(const nation of sides(match)){
      const keys=expected.get(nation)??[];
      keys.push(match.workloadKey);
      expected.set(nation,keys);
    }
  }
  for(const [id,nation] of Object.entries(timeline.nations)){
    const keys=(nation.workloads??[]).map(workload=>workload.key);
    assert.equal(keys.length,new Set(keys).size,'duplicate workload for '+id);
    assert.deepEqual(keys.toSorted(),(expected.get(id)??[]).toSorted(),'wrong workload keys for '+id);
  }
}

function verifyCorrection(before,after,scenario){
  const prior=matchById(before,scenario.target.id);
  const target=matchById(after,scenario.target.id);
  const dependentBefore=matchById(before,scenario.dependent.id);
  const dependentAfter=matchById(after,scenario.dependent.id);
  assert(target.played&&target.sheets&&dependentAfter.played&&dependentAfter.sheets);
  assert.deepEqual(scores(target),scenario.score);
  assert(!target.wentToExtraTime,'Regulation-only edit retained extra time');
  assert.equal(after.activeTournament.id,before.activeTournament.id);
  assert.equal(fixtures(after).filter(match=>match.played).length,fixtures(before).filter(match=>match.played).length);
  let preserved=0;
  for(const match of fixtures(before).filter(match=>match.played)){
    if(match.id===target.id||scenario.replacement&&match.id===dependentAfter.id)continue;
    assert.deepEqual(scores(matchById(after,match.id)),scores(match),match.id);
    preserved++;
  }
  if(scenario.replacement){
    assert.equal(target.winnerId,scenario.replacement);
    assert(!sides(dependentBefore).includes(scenario.replacement));
    assert(sides(dependentAfter).includes(scenario.replacement));
    assert(!sides(dependentAfter).includes(prior.winnerId));
    assert.equal(after.activeTournament.championId,dependentAfter.winnerId);
  } else {
    assert.notDeepEqual(dependentBefore.ratingContext,dependentAfter.ratingContext);
    assert.equal(target.fixtureDate,prior.fixtureDate);
    assert.equal(target.originalFixtureDate,prior.originalFixtureDate);
    assert.equal(target.projectedFixtureDate,true);
  }
  verifyWorkloads(after);
  return {preserved,previousPair:sides(dependentBefore),newPair:sides(dependentAfter),
    managed:fixtures(after).filter(match=>match.played&&match.sheets).length};
}

async function edit(scenario,width){
  const context=await browser.newContext({viewport:{width,height:940}});
  try {
    await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    const page=await context.newPage();
    const errors=[];
    const dialogs=[];
    page.setDefaultTimeout(15000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog',dialog=>{dialogs.push(dialog.type());void dialog.dismiss();});
    const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
    const click=name=>button(name).click();
    const saveMenu=page.getByTitle('Save and recovery').first();
    const dismissFormat=async()=>{
      const format=page.locator('dialog[open][aria-label$=" format"]').first();
      if(await format.isVisible())await page.keyboard.press('Escape');
    };
    const download=async()=>{
      await saveMenu.click();
      const event=page.waitForEvent('download');
      await click('Download timeline JSON');
      const timeline=JSON.parse(await readFile(await (await event).path(),'utf8'));
      await click('Close save menu');
      return timeline;
    };
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await saveMenu.click();
    await page.locator('input[type=file]').first().setInputFiles({name:'managed-fixture.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(scenario.state))});
    await click('Open timeline');
    await page.getByRole('dialog',{name:'Save and recovery'}).waitFor({state:'hidden'});
    await dismissFormat();
    const before=await download();
    verifyWorkloads(before);
    await click(/All Fixtures \(/);
    const target=scenario.target;
    const tile=page.locator('.fixture-tile').filter({hasText:scenario.tag})
      .filter({hasText:before.nations[target.homeId].name}).filter({hasText:before.nations[target.awayId].name});
    assert.equal(await tile.count(),1,'unique fixture card for '+scenario.label);
    await tile.getByRole('button',{name:/^Open match:/}).click();
    // The seeded semifinal can go to extra time. The replacement score
    // is a regulation win, so clear the separate 90-minute score first.
    const extra=page.getByLabel('Enter the 90-minute score separately');
    // The editor initializes the regulation fields after the tile click.
    // Wait for that state before editing a result decided in extra time.
    const hadExtra=!!target.wentToExtraTime&&!!target.regulation;
    if(hadExtra){
      await page.getByLabel('At 90 minutes home',{exact:true}).waitFor();
      assert(await extra.isChecked());
    }
    await page.getByLabel('Home Score',{exact:true}).fill(String(scenario.score[0]));
    await page.getByLabel('Away Score',{exact:true}).fill(String(scenario.score[1]));
    if(hadExtra){
      // If the original 90-minute score is now impossible (e.g. 1–1
      // becomes 0–9), saving must remain disabled until explicitly cleared.
      const prior=scenario.target.regulation;
      if(prior?.some((n,i)=>n>scenario.score[i])){
        await page.getByText('The tie must be level at 90 minutes and scores cannot decrease.',{exact:true}).waitFor();
        assert(await button('Save Score & Stats').isDisabled());
      }
      await extra.uncheck();
    }
    await click('Save Score & Stats');
    await page.getByLabel('Home Score',{exact:true}).waitFor({state:'hidden'});
    await saveMenu.filter({hasText:/Saved \d/}).waitFor();
    const after=await download();
    const result=verifyCorrection(before,after,scenario);
    await page.reload({waitUntil:'domcontentloaded'});
    await click(/Continue Saved Timeline/);
    await dismissFormat();
    await button(/All Fixtures \(/).waitFor();
    const loaded=await download();
    stable(snapshot(loaded),snapshot(after),scenario.label+' reload changed results or workload tracking');
    assert.deepEqual(dialogs,[]);
    assert.deepEqual(errors,[]);
    return {snapshot:snapshot(loaded),result};
  } finally {await context.close();}
}

try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN});
  console.log('Chromium',browser.version());
  for(const scenario of scenarios){
    const first=await edit(scenario,1440);
    const replay=await edit(scenario,1280);
    stable(replay.snapshot,first.snapshot,scenario.label+' repeated import and edit produced different results');
    console.log(scenario.label,JSON.stringify(first.result),'reload and repeat edit matched');
  }
}finally{
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
