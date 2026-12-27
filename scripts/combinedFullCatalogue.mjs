import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const {hasFormat,seasonBackground}=await server.ssrLoadModule('/src/club/bridge.ts');
  const {generatedEntries}=await server.ssrLoadModule('/src/club/database.ts');
  const {combinedCompetition}=await server.ssrLoadModule('/src/club/contract.ts');
  for(const [start,expected,playable] of [['2026-01-01',305,305],['2026-07-01',249,249]]){
    const {competitions}=JSON.parse(readFileSync('club-data/c0-18/'+start+'/index.json'));
    const all=[...competitions,...generatedEntries(start)];
    assert.equal(all.length,expected);
    assert.equal(all.filter(combinedCompetition).length,expected);
    const active=all.filter(e=>hasFormat(e.competition,start));
    assert.equal(active.length,playable);
    for(const code of ['ENG.FA','GER.Cup','ESP.Cup','FRA.Cup','ITA.Cup']){
      assert(active.some(e=>e.competition===code),code+' playable');
    }
    for(const code of ['UEFA.cl','UEFA.el','UEFA.co']){
      const chosen={[code]:'detailed'};
      const loaded={...seasonBackground(chosen,start),...chosen};
      assert.equal(Object.keys(loaded).length,playable-3);
      for(const entry of active)if(entry.competition!=='RUS.Cup'&&!entry.competition.startsWith('FIFA.'))assert(loaded[entry.competition],entry.competition);
      assert(!loaded['FIFA.ic']&&!loaded['FIFA.cwc'],'FIFA competitions are opt-in');
      assert(!loaded['RUS.Cup'],'Russian Cup auto-loads only with the opt-in or explicit selection');
      assert.equal(loaded[code],'detailed');
    }
    console.log(start,expected+' catalogue entries, '+playable+' playable; UEFA selection links existing feeders; Russia Cup is explicit or opt-in');
  }
}finally{await server.close()}
