import records from './reserveIdentities.json'

// Frozen C0.18 and R3 feeder IDs. The snapshot still determines whether
// the parent participates. A federation academy has no parent club.
type Identity = {association:string;kind:string;level:number;parent:string|null;crest?:string}
const identities:Readonly<Record<string,Identity>>={...records,
  // Reviewed July 2026 expansion identity; keep the frozen C0.18 generator intact.
  'west-FRA-e6e78931e04000940ab6':{association:'FRA',kind:'B',level:2,parent:'6455a41308b88989fe9a'}
}
export function reserveIdentity(id:string) {
  return Object.hasOwn(identities,id)?identities[id]:undefined
}
