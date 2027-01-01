// Explicitly approved American playable depth; other CONMEBOL second tiers
// retain their existing database-only treatment.
export const playableSouthLower = new Set(['ARG.2','COL.2','CHI.2','URU.2','ECU.2','PER.2'])
export const playableAmericas161 = new Set([...playableSouthLower,'BRA.3','MEX.2'])
export const projectedOpeningCode161=new Set([
  'ARG.2','BRA.3','CHI.2','URU.2','PER.2',
  'ARG.3.metro','ARG.3.federal','BRA.4','CHI.3','URU.3','ECU.3','PER.3'
])
