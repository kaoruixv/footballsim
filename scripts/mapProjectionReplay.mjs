import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geoArea, geoContains, geoNaturalEarth1, geoPath } from 'd3-geo';

export function checkMapProjection() {
  const data = JSON.parse(readFileSync(new URL('../src/data/boundaries/historicalPartitions.json', import.meta.url)));
  const project = geoNaturalEarth1().scale(172).translate([480,268]);
  const path = geoPath(project);
  const worldArea = path.area({type:'Sphere'});
  for (const [i, coordinates] of data.coordinates.entries()) {
    const region = {type:'MultiPolygon', coordinates};
    assert(path.area(region) < worldArea / 6, 'Region covers the world in projection: '+i);
    for (const ringSet of coordinates) {
      assert(geoArea({type:'Polygon',coordinates:ringSet}) < Math.PI, 'Inverted polygon: '+i);
      for (const ring of ringSet) for (let j=1; j<ring.length; j++) {
        assert(Math.abs(ring[j][0] - ring[j-1][0]) <= 180, 'Unsplit date-line edge: '+i);
      }
    }
  }
  const early=data.editions['1904'].regions;
  const at = xy => Object.entries(early).filter(([,i]) =>
    geoContains({type:'MultiPolygon',coordinates:data.coordinates[i]}, xy)).map(([id])=>id);
  assert.deepEqual(at([2.35,48.86]),['france']);
  assert.deepEqual(at([37.62,55.75]),['rus_emp']);
  assert.deepEqual(at([24.94,60.17]),['finland']);
  for (const xy of [[-35,0],[-140,10],[-99,39],[151,-33]]) assert.deepEqual(at(xy),[]);
}
