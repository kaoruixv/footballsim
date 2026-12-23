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
  // Assert ownership as well as topology: a gap-free map can give land to the wrong team.
  const starts = Object.keys(data.editions).map(Number).filter(Number.isFinite).sort((a,b)=>b-a);
  for (let year=1904; year<=1944; year++) {
    const edition = data.editions[starts.find(start => start <= year)];
    const ownerAt = (xy, expected) => {
      const owners = Object.entries(edition.regions).filter(([,i]) =>
        geoContains({type:'MultiPolygon',coordinates:data.coordinates[i]}, xy)).map(([id])=>id);
      assert.deepEqual(owners,[expected],year+' at '+xy);
    };
    ownerAt([27.60,47.16], 'romania'); // Iași
    ownerAt([23.59,46.77], year < 1918 ? 'hungary' : 'romania'); // Cluj
    ownerAt([28.84,47.00], year < 1918 ? 'rus_emp' : 'romania'); // Chișinău
    ownerAt([19.94,60.15], 'finland'); // Åland
    ownerAt([29.48,46.83], year < 1918 ? 'rus_emp' : 'romania'); // Bender, right bank
    ownerAt([29.64,46.84], year < 1918 ? 'rus_emp' : year < 1923 ? 'ukraine' : 'ussr'); // Tiraspol
    ownerAt([20.48,53.78], 'germany'); // Allenstein
    ownerAt([20.51,54.71], 'germany'); // Königsberg
    ownerAt([20.48,54.96], 'germany'); // Cranz, on the Baltic side of East Prussia
    ownerAt([15.58,54.173], 'germany'); // Kolberg, in Pomerania
    ownerAt([13.40,54.45], 'germany'); // Rügen
    ownerAt([16.373,48.208], year < 1938 ? 'austria' : 'germany'); // Vienna
    ownerAt([27.83,43.57], year >= 1913 && year < 1940 ? 'romania' : 'bulgaria'); // Dobrich
    ownerAt([25.97,43.90], 'romania'); // Giurgiu
    ownerAt([25.97,43.849], 'bulgaria'); // Ruse
    ownerAt([18.52,54.49], year < 1920 ? 'germany' : 'poland'); // Gdynia
    if (year >= 1923) {
      ownerAt([21.01,52.23], 'poland'); // Warsaw
      ownerAt([24.03,49.84], 'poland'); // Lwów
      ownerAt([18.65,54.35], 'danzig'); // Free City on the prewar map
    }
    ownerAt([23.90,54.89], year < 1918 ? 'rus_emp' : 'lithuania'); // Kaunas
    ownerAt([25.28,54.69], year < 1918 ? 'rus_emp' : year === 1918 ? 'lithuania'
      : year === 1920 || year === 1921 ? 'central_lithuania' : 'poland'); // Vilnius
    if (year < 1913) {
      ownerAt([21.43,42.00], 'turkey'); // Skopje
      ownerAt([22.95,40.64], 'turkey'); // Salonika
    } else if (year < 1918) {
      ownerAt([21.43,42.00], 'serbia');
      ownerAt([22.95,40.64], 'greece');
      ownerAt([26.55,41.68], 'turkey'); // Edirne
    }
  }

  for (const year of [1938, 1940]) {
    assert.equal(data.editions[year].regions.poland, data.editions['1935'].regions.poland);
  }

  for (const year of [1949, 1957]) {
    const regions = Object.entries(data.editions[year].regions);
    const ownerAt = xy => regions
      .filter(([, i]) => geoContains({type:'MultiPolygon', coordinates:data.coordinates[i]}, xy))
      .map(([id]) => id);
    for (const xy of [[12.10,54.09], [13.40,54.45], [13.38,54.095]]) {
      assert.deepEqual(ownerAt(xy), ['east_germany']); // Rostock, Rügen, Greifswald
    }
    for (const xy of [[10.687,53.866], [11.16,54.45], [7.10,50.74]]) {
      assert.deepEqual(ownerAt(xy), ['west_germany']); // Lübeck, Fehmarn, Bonn
    }
    assert.deepEqual(ownerAt([7.00,49.24]), [year === 1949 ? 'saarland' : 'west_germany']);
  }
}
