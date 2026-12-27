import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createServer} from 'vite';

export async function checkVenues(server) {
  const {createBaseNations} = await server.ssrLoadModule('/src/data/nations.ts');
  const {getActiveStadiumsForNation,getStadiumDisplayName,venueLabel} = await server.ssrLoadModule('/src/data/stadiums.ts');
  const {matchVenue} = await server.ssrLoadModule('/src/engine/matchVenue.ts');
  const {recordedFixture} = await server.ssrLoadModule('/src/data/recordedVenues.ts');
  const {fitTravelMap}=await server.ssrLoadModule('/src/components/MatchTravel.tsx');
  const local=fitTravelMap([0,51.5],[[2.35,48.86],[0,51.5]]);
  const worldwide=fitTravelMap([0,51.5],[[151.21,-33.87],[-58.38,-34.6]]);
  assert(local.scale()>worldwide.scale()*2,'Regional journeys zoom in more than intercontinental journeys');
  for(const [destination,origins] of [[[0,51.5],[[0,51.5],[0,51.5]]],[[179,65],[[-179,64],[175,60]]],[[0,51.5],[[151.21,-33.87],[-58.38,-34.6]]]]){
    const projection=fitTravelMap(destination,origins);
    for(const point of [destination,...origins]){
      const [x,y]=projection(point);
      assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=30&&x<=470&&y>=30&&y<=220,'Travel pins fit the padded viewport');
    }
  }
  const nations = createBaseNations();
  const grounds = (id,year) => getActiveStadiumsForNation(nations[id],year,nations);
  const early = grounds('north_korea',1966)[0];
  assert.equal(venueLabel(early.id,early.name,early.city),'Pyongyang · Stadium unconfirmed');
  assert.equal(early.capacity,0);
  assert.equal(getStadiumDisplayName(grounds('north_korea',1981)[0],1981),'Moranbong Stadium');
  assert.equal(getStadiumDisplayName(grounds('north_korea',1982)[0],1982),'Kim Il Sung Stadium');
  assert.equal(grounds('north_korea',2005).length,3);
  assert.ok(grounds('american_samoa',2022)[0].id.startsWith('nat_ground_'));
  const home = {id:'test',stage:'QUAL',homeId:'north_korea',awayId:'australia'};
  const venue = (m,year,hosts=[]) => matchVenue(m,nations,hosts,year,48);
  assert.equal(venue(home,2005).stadium.nationId,'north_korea');
  assert.equal(venue({...home,homeId:'australia',awayId:'north_korea'},2005).stadium.nationId,'australia');
  assert.equal(venue({...home,venueId:'cam_olympic'},1965).home.crowd,0);
  const {stampZoneMatchYears} = await server.ssrLoadModule('/src/engine/simulator.ts');
  const legs = stampZoneMatchYears({useRecordedVenues:true,groups:[{nationIds:['australia','north_korea'],
    matches:[home,{...home,homeId:'australia',awayId:'north_korea'}]}]},'WORLD_CUP',1966).groups[0].matches;
  for (const leg of legs) {
    assert.equal(leg.matchYear,1965);
    assert.equal(leg.venueId,'cam_olympic');
    assert.equal(venue(leg,leg.matchYear).away.crowd,0);
  }
  assert.ok(!grounds('brazil',2009).some(s => s.id === 'bra_fonte_nova'));
  assert.equal(grounds('brazil',2013).find(s => s.id === 'bra_fonte_nova').openedYear,2013);
  const stale = venue({...home,venueId:'prk_may_day'},1966).stadium;
  assert.equal(stale.id,'nat_ground_north_korea');
  const hosts = ['south_korea','japan'];
  const final = recordedFixture({type:'WORLD_CUP',year:2002,drawMode:'HISTORICAL_DRAW',hostIds:hosts},
    {id:'final',stage:'FINAL',homeId:'brazil',awayId:'germany'});
  assert.equal(final.recordedGround,'S-127');
  assert.equal(venue(final,2002,hosts).stadium.city,'Yokohama');
  for(const mode of ['classic','calibrated','neutral']){
    const fixture={...final,homeId:'south_korea',awayId:'japan',matchModel:mode};
    const normal=matchVenue(fixture,nations,hosts,2002,48);
    assert.equal(normal.home.crowd,0);
    assert.equal(normal.away.crowd,mode==='calibrated'?94:48);
    const zero=matchVenue(fixture,nations,hosts,2002,0);
    assert.equal(zero.home.net,0);
    assert.equal(zero.away.net,0);
  }
  const {publishedNationalVenue}=await server.ssrLoadModule('/src/data/publishedNationalVenues.ts');
  const {unl2027Scores}=await server.ssrLoadModule('/src/data/historical/unl2027.ts');
  const {publishedFixtureDate}=await server.ssrLoadModule('/src/data/historical/combinedFixtureRecords.ts');
  const {worldCup2026Pairing,worldCup2026Date}=await server.ssrLoadModule('/src/data/historical/worldCup2026Results.ts');
  const {displayMatchVenue}=await server.ssrLoadModule('/src/engine/matchVenue.ts');
  const unl=JSON.parse(readFileSync(new URL('../src/data/historical/unlFixtureVenues.json',import.meta.url)));
  const wc=JSON.parse(readFileSync(new URL('../src/data/historical/worldCup2026FixtureVenues.json',import.meta.url)));
  const actualPairs=new Set(unl2027Scores.map(([, ,h,a])=>h+'|'+a));
  const foundPairs=new Set();
  for(const r of unl){
    const y=Number(r.date.slice(0,4)),stage=y===2026?'GROUP':'QF';
    const m={id:'fixture',homeId:r.home,awayId:r.away,stage,fixtureDate:r.date};
    assert.ok(nations[r.home]&&nations[r.away]&&nations[r.nationId],JSON.stringify(r));
    if(y===2026)foundPairs.add(r.home+'|'+r.away);
    assert.equal(publishedFixtureDate({type:'NATIONS_LEAGUE',year:2027},m),r.date);
    const official=publishedNationalVenue(m,'NATIONS_LEAGUE',y,nations);
    const result=matchVenue(m,nations,['germany'],y,48,undefined,'NATIONS_LEAGUE',true);
    assert.ok(official,JSON.stringify(r));
    assert.equal(result.stadium.nationId,r.nationId);
    assert.equal(result.stadium.id,official.stadium.id);
    assert.notEqual(result.stadium.coordinateBasis,'association',r.name);
    assert.ok(Number.isFinite(result.stadium.lat)&&Number.isFinite(result.stadium.lng));
    assert.equal(result.venueSource,'Published fixture venue');
    if(r.nationId!==r.home&&r.nationId!==r.away)assert.equal(result.home.crowd+result.away.crowd,0);
    assert.equal(publishedNationalVenue({...m,fixtureDate:'2030-01-01'},'NATIONS_LEAGUE',y,nations),undefined);
  }
  assert.deepEqual(foundPairs,actualPairs);
  assert.equal(unl.length,158);
  assert.equal(wc.length,104);
  const wcHosts=['usa','canada','mexico'];
  const wcKeys=new Set();
  for(const r of wc){
    const m={id:'fixture',homeId:r.home,awayId:r.away,stage:r.stage,fixtureDate:r.date};
    assert.ok(nations[r.home]&&nations[r.away]);
    const t={type:'WORLD_CUP',year:2026,teamCount:48};
    const slot=r.stage==='GROUP'?undefined:Array.from({length:16},(_,i)=>i).find(slotIndex=>worldCup2026Pairing(t,{...m,slotIndex}));
    assert.ok(worldCup2026Pairing(t,{...m,slotIndex:slot}),JSON.stringify(r));
    assert.equal(worldCup2026Date(t,{...m,slotIndex:slot}),r.date);
    const key=[r.stage,...[r.home,r.away].sort()].join('|');assert.ok(!wcKeys.has(key));wcKeys.add(key);
    assert.equal(matchVenue(m,nations,wcHosts,2026,48,undefined,'WORLD_CUP').stadium.id,r.venueId);
    assert.equal(publishedNationalVenue({...m,homeId:r.away,awayId:r.home},'WORLD_CUP',2026,nations,wcHosts).stadium.id,r.venueId);
    assert.equal(publishedNationalVenue(m,'WORLD_CUP',2026,nations,['germany']),undefined);
  }
  const england={id:'unl2027_england_spain',stage:'GROUP',homeId:'england',awayId:'spain',fixtureDate:'2026-09-26'};
  const belgium={...england,id:'unl2027_belgium_france',homeId:'belgium',awayId:'france',fixtureDate:'2026-09-28'};
  const resolve=(m,y=2026,report=false)=>matchVenue(m,nations,['germany'],y,48,undefined,'NATIONS_LEAGUE',report);
  assert.equal(resolve(england).stadium.id,'eng_new_wembley');
  assert.equal(resolve(belgium).stadium.id,'bel_king_baudouin');
  const wrong={...england,played:true,venueId:'ger_waldstadion',homeScore:3,awayScore:1};
  const before=JSON.stringify(wrong);
  assert.equal(resolve(wrong).stadium.id,'ger_waldstadion','Saved simulation context remains unchanged');
  assert.equal(resolve(wrong,2026,true).stadium.id,'eng_new_wembley');
  assert.equal(resolve(wrong,2026,true).correctedSavedVenue,true);
  assert.equal(displayMatchVenue(wrong,{type:'NATIONS_LEAGUE',year:2027,hostIds:['germany']},nations).venueId,'eng_new_wembley');
  assert.equal(JSON.stringify(wrong),before);
  const future={...england,id:'generated',fixtureDate:'2028-09-23'};
  assert.equal(resolve(future,2028).stadium.id,'eng_new_wembley');
  assert.ok(resolve(future,2028).home.crowd>0);
  assert.equal(resolve({...future,stage:'FINAL'},2029).stadium.nationId,'germany');
  assert.equal(resolve({...future,stage:'QF',centralVenue:true},2029).stadium.nationId,'germany');
  assert.equal(matchVenue({...future,stage:'QUAL'},nations,['germany'],2028,48).stadium.id,'eng_new_wembley');
  console.log('PASS historical venue and travel regressions; 158 UNL and 104 World Cup 2026 fixtures; neutral exceptions and legacy reports.');

}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true,include:[]},appType:'custom'});
  try{await checkVenues(server);}finally{await server.close();}
}
