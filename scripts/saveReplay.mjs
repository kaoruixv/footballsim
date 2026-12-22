import assert from 'node:assert/strict';

// Use the actual edition builders to keep legacy optional fields, playoff
// placeholders, byes, withdrawals and historical associations in scope.
export async function checkSaves(server) {
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
  const {validateTimeline,validateTemplate}=await load('save/validate');
  const {createTournament,createInitialState}=await load('engine/simulator');
  const {createCustomYearState}=await load('engine/worldBuilder');
  const {advanceSeason,calendar,simulateCalendarYear}=await load('engine/calendarAdvance');
  const {backup}=await load('save/store');
  const draws=await load('data/historicalDraws');
  const original=Math.random;
  let seed=202612;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try {
    for(const preset of (await load('data/scenarios')).SCENARIO_PRESETS) validateTimeline(createInitialState(preset));
    let total=0;
    for(const qual of [true,false]){
      const specs=qual?draws.getAllCuratedQualifyingDraws():draws.getAllCuratedFinalsDraws();
      for(const {year,competition} of specs){
        const state=createCustomYearState(year);
        const cup=createTournament(year,competition,state.nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
        if(!cup) continue;
        state.activeTournament=cup;
        validateTimeline(JSON.parse(JSON.stringify(state)));
        total++;
      }
    }
    assert.ok(total>=264);
    const s=createCustomYearState(2022);
    s.forward={start:2022,end:2034,seed:7};
    const t=createTournament(2022,'WORLD_CUP',s.nations,'AUTO',undefined,false,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW');
    assert.ok(calendar(s,2022).includes('WORLD_CUP'));
    for(const delta of [{activeTournament:t},{ongoingTournaments:[t]}]){
      const blocked={...s,...delta};
      assert.ok(!calendar(blocked,2022).includes('WORLD_CUP'));
      assert.throws(()=>advanceSeason(blocked));
    }
    const manual=simulateCalendarYear({...s,forward:undefined},true);
    assert.equal(manual.currentYear,2023);
    assert.equal(manual.lastDriftYear,2023);
    assert.equal(manual.tournaments.filter(t=>t.year===2022 && t.type==='WORLD_CUP' && t.status==='FINISHED').length,1);
    const advanced=advanceSeason(s);
    assert.equal(advanced.currentYear,2023);
    assert.equal(advanced.lastDriftYear,2023);
    assert.equal(advanced.tournaments.filter(t=>t.type==='WORLD_CUP').length,1);
    assert.ok(!calendar(advanced,2022).includes('WORLD_CUP'));
    const exported=JSON.parse(await (await backup(advanced,27)).text());
    assert.equal(exported.backupRevision,27);
    delete exported.backupVersion;
    delete exported.backupRevision;
    assert.deepEqual(exported,JSON.parse(JSON.stringify(advanced)));
    validateTimeline(exported);
    for(const delta of [{nations:{}},{currentYear:Infinity},{tournaments:{}},{chronicle:[null]},
      {forward:{...s.forward,end:2088}},{settings:{goalRateMultiplier:-1}},
      {settings:{editionRules:{2022:22}}},{activeTournament:{...t,groups:[]}}]){
      assert.throws(()=>validateTimeline({...s,...delta}));
    }
    const broken=structuredClone(t);
    broken.groups[0].matches[0].awayId='unknown-team';
    assert.throws(()=>validateTimeline({...s,activeTournament:broken}));
    const template={id:'my-cup',name:'Test',shortLabel:'T',teamCount:16,finalsFormat:'STANDARD_GROUPS',groupSize:4,
      eligibilityMode:'ALL_FIFA',hasQualifications:true,hostMode:'AUTO_VOTE',cycleYears:4,firstYear:2022,enabled:true};
    validateTemplate(template,s.nations);
    for(const delta of [{cycleYears:0},{hostMode:'MANUAL'},{groupSize:6},{teamCount:12,finalsFormat:'STRAIGHT_KNOCKOUT'},
      {confederationSlots:{UEFA:16}},{customNationIds:['missing']},{eligibilityMode:'CUSTOM_NATIONS',customNationIds:['england']}]){
      assert.throws(()=>validateTemplate({...template,...delta},s.nations));
    }
    console.log('Save validation, template rules, calendar guards, backup and '+total+' historical starts passed.');
  } finally {Math.random=original}
}
