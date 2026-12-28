import {readFileSync,readdirSync,existsSync} from 'node:fs';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
export const profileShard=id=>/^[a-f0-9]{20}$/.test(id)?id.slice(0,2):'other';
export function profileRuntimeIds(){
 const ids=new Set();
 for(const start of ['2026-01-01','2026-07-01']){
  const dir=`club-data/c0-18/${start}/core`;
  for(const file of readdirSync(dir).filter(f=>f.endsWith('.json')))for(const id of Object.keys(read(`${dir}/${file}`).clubs))ids.add(id);
 }
 for(const input of [read('src/engine/club/domesticExpansion.json'),read('src/engine/club/newZealand.json').fields])
  for(const anchor of Object.values(input))for(const field of Object.values(anchor))for(const c of field.clubs)ids.add(c.id);
 for(const field of Object.values(read('src/engine/club/south.json')))for(const id of Object.keys(field.clubs))ids.add(id);
 for(const club of read('src/engine/club/global/database.json').clubs)ids.add(club.club_id);
 const handoff='research/stadium152/verified-observation-handoff.json';
 if(existsSync(handoff))for(const id of Object.keys(read(handoff).clubs))ids.add(id);
 return ids;
}
