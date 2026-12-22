import data from './historical/venueCityCoordinates.json';
const cities: Record<string,number[]> = data;
export function cityCoordinates(nationId:string, city:string) {
  const point = cities[nationId+'|'+city];
  return point && {lat:point[0],lng:point[1]};
}
