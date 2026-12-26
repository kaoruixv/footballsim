import assert from 'node:assert/strict';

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
}
