import type { HistoricalFinalsSpec, HistoricalQualifyingSpec, HistoricalQualZoneSpec } from './types';

const home = ['england', 'scotland', 'wales', 'ireland_united'];
const editions: [number, string, string[][]][] = [
  [1910, 'switzerland', [
    ['switzerland','austria','wales','hungary'], ['england','france','denmark','italy'],
    ['scotland','uruguay','netherlands','belgium'], ['ireland_united','sweden','argentina','germany'],
  ]],
  [1914, 'argentina', [
    ['ireland_united','argentina','sweden','france'], ['wales','netherlands','germany','brazil'],
    ['denmark','chile','belgium','england'], ['scotland','uruguay','austria','hungary'],
  ]],
  [1922, 'netherlands', [
    ['netherlands','italy','paraguay','wales'], ['spain','argentina','england','usa'],
    ['scotland','uruguay','czechoslovakia','egypt'], ['n_ireland','norway','brazil','denmark'],
  ]],
  [1926, 'uruguay', [
    ['uruguay','n_ireland','egypt','denmark'], ['argentina','paraguay','austria','wales'],
    ['spain','sweden','chile','china'], ['scotland','brazil','romania','usa'],
  ]],
];
export const earlyFinals: HistoricalFinalsSpec[] = editions.map(([year, host, groups]) => ({
  mode: 'FINALS', competition: 'WORLD_CUP', year, hostIds: [host], teamCount: 16,
  label: year + ' alternate World Cup', description: 'Alternate timeline draw · four groups of four.',
  finalsFormat: year === 1910 ? 'WINNERS_ONLY_SF' : 'STANDARD_GROUPS',
  procedureNote: year === 1910 ? 'Invitation only · four group winners to semifinals' : 'Top two in each group to quarterfinals',
  groups: groups.map((nationIds,i) => ({name: 'Group ' + 'ABCD'[i], nationIds})),
}));

function zone(name: string, slots: number, pools: string[][]): HistoricalQualZoneSpec {
  const places = slots / pools.length;
  return { id: 'early_' + name, key: name, name, directSlots: slots, playoffBerths: 0,
    formatLabel: 'Regional single round robin', roundLabel: name, zoneStageType: 'STANDARD',
    isDoubleLeg: false, isKnockoutTies: false, currentRound: 1, totalRounds: 1,
    groups: pools.map((nationIds,i) => ({name: name + ' ' + (i+1), nationIds, directSlots: places})) };
}
const europeanPools = [
  ['denmark','sweden','finland'], ['netherlands','belgium','luxembourg'],
  ['hungary','austria','italy'], ['germany','france','switzerland'],
];
export const earlyQualifiers: HistoricalQualifyingSpec[] = [
  {year:1914, host:'argentina', invitations:[...home,'uruguay','brazil','chile'], zones:[zone('Continental Europe',8,europeanPools)]},
  {year:1922, host:'netherlands', invitations:['england','scotland','wales','n_ireland','usa','egypt'], zones:[
    zone('South America',4,[['argentina','uruguay','brazil','paraguay','chile']]),
    zone('Continental Europe',5,[['spain','denmark','italy','norway','czechoslovakia','sweden','belgium','france']])]},
  {year:1926, host:'uruguay', invitations:['argentina','brazil','chile','paraguay','usa','egypt','china'], zones:[
    zone('British Home Championship',3,[['england','scotland','wales','n_ireland']]),
    zone('Continental Europe',5,[['romania','denmark','sweden','spain','austria','germany','italy','france','netherlands']])]},
].map(({year,host,invitations,zones}) => ({ mode:'QUALIFYING',competition:'WORLD_CUP',year,
  label: year + ' regional qualification', description:'Direct invitations and regional qualifying places in the early World Cup timeline.',
  hostIds:[host],autoQualifiedIds:invitations,teamCount:16,playoffSlots:0,zones }));
