import {readFileSync,readdirSync,existsSync} from 'node:fs';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
export const profileShard=id=>/^[a-f0-9]{20}$/.test(id)?id.slice(0,2):'other';
export function profileRuntimeIds(){
 const ids=new Set();
 for(const start of ['2026-01-01','2026-07-01']){
  const dir=`club-data/c0-18/${start}/core`;
  for(const file of readdirSync(dir).filter(f=>f.endsWith('.json')))for(const id of Object.keys(read(`${dir}/${file}`).clubs))ids.add(id);
 }
 for(const input of [read('src/engine/club/domesticExpansion.json'),read('src/engine/club/newZealand.json').fields,read('src/engine/club/serbiaThird.json'),read('src/engine/club/greeceThirdJan.json'),
  read('src/engine/club/depthWestFranceSpain.json'),
  read('src/engine/club/depthWestFranceFeeders.json'),
  read('src/engine/club/depthWestItalyAustria.json'),
  read('src/engine/club/depthWestAustria.json'),
  read('src/engine/club/depthWestBeneluxPortugal.json'),
  read('src/engine/club/depthWestBelgium.json'),
  read('src/engine/club/depthWestPortugal.json'),
  read('src/engine/club/depthWestNetherlandsFeeders.json'),read('src/engine/club/depthWestAustriaPools.json'),read('src/engine/club/depthWestSpainFeeders.json'),read('src/engine/club/depthWestPortugalFeeders.json'),read('src/engine/club/depthWestItalyFeeders.json')])
  for(const anchor of Object.values(input))for(const field of Object.values(anchor))for(const c of field.clubs)ids.add(c.id);
 for(const path of ['src/engine/club/americasChlUryPerPools161.json','src/engine/club/americasMexColEcuPools161.json','research/americas161/mex-col-ecu/mexico-fields.json'])
  for(const anchor of Object.values(read(path)))for(const field of Object.values(anchor))for(const c of field.clubs)ids.add(c.id)
 for(const field of [read('src/engine/club/americasBrazilD161.json'),...Object.values(read('src/engine/club/americasArgentinaFeeder161.json').fields)])for(const c of field.clubs)ids.add(c.id)
 for(const anchor of [...Object.values(read('src/engine/club/spainFeederDirectory161.json')),...Object.values(read('src/engine/club/italyFeederDirectory161.json'))])for(const group of Object.values(anchor))for(const c of group)ids.add(c.id);
 for(const anchor of Object.values(read('src/engine/club/turkeyFeederEvidence.json')))
  for(const group of anchor.groups)for(const club of group)ids.add(club.id);
 for(const field of Object.values(read('src/engine/club/south.json')))for(const id of Object.keys(field.clubs))ids.add(id);
 for(const club of read('src/engine/club/global/database.json').clubs)ids.add(club.club_id);
 const handoff='research/stadium152/verified-observation-handoff.json';
 if(existsSync(handoff))for(const id of Object.keys(read(handoff).clubs))ids.add(id);
 const venueIds=new Set(read('research/stadium160/residual/russian-profile-ids.json'));
 for(const anchor of Object.values(read('src/engine/club/russianDivisionB.json')))
  for(const field of Object.values(anchor))for(const club of field.clubs)
   if(venueIds.has(club.id)&&club.association==='RUS')ids.add(club.id);
 // The profile importer checks the manifest against each named competition register.
 for(const keys of Object.values(read('research/stadium160/residual/cup-profile-ids.json')))
  for(const id of keys)ids.add(id);
 return ids;
}
