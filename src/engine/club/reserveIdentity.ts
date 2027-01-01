import records from './reserveIdentities.json'
import expansion from './reserveExpansionIdentities.json'

// Frozen C0.18 and R3 feeder IDs. The snapshot still determines whether
// the parent participates. A federation academy has no parent club.
type Identity = {association:string;kind:string;level:number;parent:string|null;crest?:string}
const identities:Readonly<Record<string,Identity>>={...records,...expansion,
  // Reviewed July 2026 expansion identity; keep the frozen C0.18 generator intact.
  'west-FRA-e6e78931e04000940ab6':{association:'FRA',kind:'B',level:2,parent:'6455a41308b88989fe9a'},
  'west-POR-a7954d384f3e8a3b1bf5':{association:'POR',kind:'B',level:2,parent:'1e85127d4ff407e2d0cf'},
  'west-POR-50ae3ee6a636d7ae9df5':{association:'POR',kind:'B',level:2,parent:'787240797be8bd4ba54c'},
  'west-POR-917311e15221df85fdcd':{association:'POR',kind:'B',level:2,parent:'3a7b706b603d03fbc616'},
  'west-POR-91ac5167101b7830a357':{association:'POR',kind:'B',level:2,parent:'18c6cd9e0c1d6e7efb4f'},
  'west-BEL-6606b0a0bf5f6d742425':{association:'BEL',kind:'youth',level:2,parent:'e6387e79ccb4f43f501f'},
  'west-BEL-93e914a87d4bc59777b1':{association:'BEL',kind:'youth',level:2,parent:'1a14ae36b2e13d104732'},
  'west-BEL-8b239271c69804096802':{association:'BEL',kind:'youth',level:2,parent:'01748ee0d43a0ad1446b'},
  'west-BEL-fc5d038f25b8f08d434b':{association:'BEL',kind:'youth',level:2,parent:'fd358cae8f585a591b88'},
  'west-BEL-d51d8b0d32cce11e5e4c':{association:'BEL',kind:'youth',level:2,parent:'8a0ec7b1faa99e33a517'},
  'west-AUT-104b9b153a157483a45e':{association:'AUT',kind:'B',level:2,parent:'4c667e10f47ba721e187'},
  'west-AUT-849d06f67af06493101f':{association:'AUT',kind:'B',level:2,parent:'16b35f10ba19c23061f4'},
  'west-AUT-48e59afb59c5c0676ff7':{association:'AUT',kind:'B',level:2,parent:'126916c85b839362777e'},
  'west-AUT-a325d57afdeeb5615d71':{association:'AUT',kind:'B',level:2,parent:'d0b9aae83963f8aac4bb'},
  'west-AUT-f43b8fe90265e5862fa1':{association:'AUT',kind:'B',level:2,parent:'ed6667a945e7e6f58427'},
  'west-AUT-b440e80386d7179cdf07':{association:'AUT',kind:'B',level:2,parent:'f8cbea1c6254fa518780'},
  'west-AUT-94d530a30d6af4f05f9c':{association:'AUT',kind:'B',level:2,parent:'c886fde0ea4c572ea3ec'},
  'west-AUT-1348e9e4d73374ef8b80':{association:'AUT',kind:'B',level:2,parent:'b227aece347e2a705096'},
  'west-AUT-c4b1b3f2f916dad7d109':{association:'AUT',kind:'B',level:2,parent:'a7abfe0a794c2e6c3a52'}
}
export function reserveIdentity(id:string) {
  return Object.hasOwn(identities,id)?identities[id]:undefined
}
