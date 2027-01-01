import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const {hasFormat,seasonBackground,resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts');
  const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts');
  const {combinedCompetition}=await server.ssrLoadModule('/src/club/contract.ts');
  const {isGlobal}=await server.ssrLoadModule('/src/engine/club/global/qualification.ts');
  const {cups}=await server.ssrLoadModule('/src/engine/club/global/catalogue.ts');
  const {isExpansionLeague}=await server.ssrLoadModule('/src/engine/club/domesticExpansion.ts');
  for(const [start,legacyCount] of [['2026-01-01',303],['2026-07-01',247]]){
    const {competitions}=JSON.parse(readFileSync('club-data/c0-18/'+start+'/index.json'));
    const baseline=[...competitions,...generatedEntries(start)];
    assert.equal(baseline.filter(e=>!isGlobal(e.competition)).length,legacyCount);
    const all=[...competitions,...generatedEntries(start,true)];
    assert.equal(new Set(all.map(e=>e.competition)).size,all.length,'Unique catalogue IDs');
    assert.deepEqual(all.filter(e=>isGlobal(e.competition)).map(e=>e.competition).sort(),[...Object.keys(cups),'FIFA.ic','FIFA.cwc'].sort());
    assert.equal(all.filter(e=>isExpansionLeague(e.competition,start)).length,start==='2026-01-01'?254:238);
    assert.equal(all.filter(combinedCompetition).length,all.length);
    const active=all.filter(e=>hasFormat(e.competition,start));
    assert.equal(active.length,all.length);
    const selected=Object.fromEntries(active.map(e=>[e.competition,'background']));
    const resolved=resolveSelection(selected,start);
    assert.deepEqual(resolveSelection(resolved,start),resolved,'All playable selection is idempotent');
    for(const code of ['ARG.2','BRA.3','MEX.2','COL.2','CHI.2','URU.2','ECU.2','PER.2'])assert.equal(resolved[code],'background',code);
    for(const code of ['ARG.3.metro','ARG.3.federal','BRA.4','CHI.3','URU.3','ECU.3','PER.3'])assert.equal(resolved[code],'database-only',code);
    const westernCap={FRA:4,ESP:4,ITA:4,AUT:3,POR:4,NED:4,BEL:3};
    const western=entry=>Object.hasOwn(westernCap,entry.competition.split('.')[0])&&entry.tier!==null;
    for(const entry of active.filter(western)){
      const expected=entry.tier>westernCap[entry.competition.split('.')[0]]?'database-only':'background';
      assert.equal(resolved[entry.competition],expected,entry.competition+' Western pyramid maximum playable depth');
    }
    for(const code of ['ENG.FA','GER.Cup','ESP.Cup','FRA.Cup','ITA.Cup']){
      assert(active.some(e=>e.competition===code),code+' playable');
    }
    for(const code of ['UEFA.cl','UEFA.el','UEFA.co']){
      const chosen={[code]:'detailed'};
      const loaded={...seasonBackground(chosen,start),...chosen};
      assert.deepEqual(resolveSelection(loaded,start),loaded,'UEFA selection is idempotent');
      for(const entry of baseline)if(entry.competition!=='RUS.Cup'&&!isGlobal(entry.competition))assert(loaded[entry.competition],entry.competition);
      for(const code of Object.keys(cups))assert(!loaded[code],code+' must be opt-in');
      for(const field of active.filter(e=>/^RUS\.[345]\./.test(e.competition)))assert.equal(loaded[field.competition],'database-only',field.competition)
      if(start==='2026-07-01')for(const code of ['SUI.3','SUI.4.1','SUI.4.2','SUI.4.3','CRO.3','NIR.3','CZE.3.a','CZE.3.b','CZE.3.msfl','CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f','MDA.3','SVK.3.zapad','SVK.3.stred','SVK.3.vychod'])assert.equal(loaded[code],'database-only',code);
      for(const code of ['TUR.3.red','TUR.3.white'])assert.equal(loaded[code],'database-only',code)
      for(const code of ['UKR.3.a','UKR.3.b'])assert.equal(loaded[code],'database-only',code)
      // Western reviewed expansions belong to the underlying UEFA pyramids.
      // The Netherlands' mandatory regional links require T4 tables; other
      // additional divisions remain database-only on a UEFA-only launch.
      for(const entry of active.filter(e=>western(e)&&isExpansionLeague(e.competition,start)))
        assert.equal(loaded[entry.competition],entry.competition.startsWith('NED.4.')?'background':'database-only',entry.competition+' UEFA linked level');
      for(const entry of active.filter(e=>isExpansionLeague(e.competition,start)&&!western(e)&&!/^(TUR|UKR)\.3\./.test(e.competition)&&!e.competition.startsWith('SRB.3.')&&!e.competition.startsWith('GRE.3.')&&!e.competition.startsWith('SUI.')&&!e.competition.startsWith('RUS.')&&!['CRO.3','NIR.3','CZE.3.a','CZE.3.b','CZE.3.msfl','CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f','MDA.3','SVK.3.zapad','SVK.3.stred','SVK.3.vychod'].includes(e.competition)))assert(!loaded[entry.competition],entry.competition+' must be opt-in');
      assert(!loaded['FIFA.ic']&&!loaded['FIFA.cwc'],'FIFA competitions are opt-in');
      assert(!loaded['RUS.Cup'],'Russian Cup auto-loads only with the opt-in or explicit selection');
      assert.equal(loaded[code],'detailed');
    }
    console.log(start,all.length+' catalogue entries, '+active.length+' playable; UEFA selection links European feeders; global cups and Russia Cup are opt-in');
  }
}finally{await server.close()}
