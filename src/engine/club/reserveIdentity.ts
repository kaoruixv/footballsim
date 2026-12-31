import records from './reserveIdentities.json'
import expansion from './reserveExpansionIdentities.json'

// Frozen C0.18 and R3 feeder IDs. The snapshot still determines whether
// the parent participates. A federation academy has no parent club.
type Identity = {association:string;kind:string;level:number;parent:string|null;crest?:string}
const identities:Readonly<Record<string,Identity>>= {...records,...expansion}
export function reserveIdentity(id:string) {
  return Object.hasOwn(identities,id)?identities[id]:undefined
}
