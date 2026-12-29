// T2/T3 public contract. Dates are canonical ISO calendar days. A score can
// exist on/after the cursor without contributing to the current world.
export type ResultPhase = 'scheduled' | 'predetermined' | 'realised'

export function isRealised(date: string, firstUnplayed: string): boolean {
  return date < firstUnplayed
}

export function resultPhase(hasResult: boolean, date: string, firstUnplayed: string): ResultPhase {
  return !hasResult ? 'scheduled' : isRealised(date, firstUnplayed) ? 'realised' : 'predetermined'
}

export function nationalResultPhase(match: { played: boolean; predetermined?: unknown }): ResultPhase {
  return match.played ? 'realised' : match.predetermined ? 'predetermined' : 'scheduled'
}

export function clubResultPhase(fixture: { date: string; score?: unknown }, firstUnplayed: string): ResultPhase {
  return resultPhase(!!fixture.score, fixture.date, firstUnplayed)
}

export function compareResults(dateA:string, keyA:string, dateB:string, keyB:string):number {
  return dateA < dateB ? -1 : dateA > dateB ? 1 : keyA < keyB ? -1 : keyA > keyB ? 1 : 0
}

// Use an edition-qualified key. Reuse the ledger when extending a projection.
// Corrections rebuild from the unaffected baseline with a fresh ledger.
export function activateResult(key: string, applied: Set<string>, apply: () => void): boolean {
  if (applied.has(key)) return false
  applied.add(key)
  try {
    apply()
  } catch (error) {
    applied.delete(key)
    throw error
  }
  return true
}

export function activateResults<T>(
  results: Iterable<T>, firstUnplayed: string, dateOf: (result: T) => string,
  keyOf: (result: T) => string, apply: (result: T) => void, applied = new Set<string>()
): Set<string> {
  const due: { date: string; key: string; result: T }[] = []
  for (const result of results) {
    const date = dateOf(result)
    if (isRealised(date, firstUnplayed)) due.push({ date, key: keyOf(result), result })
  }
  due.sort((a,b) => compareResults(a.date,a.key,b.date,b.key))
  for (const {key, result} of due) activateResult(key, applied, () => apply(result))
  return applied
}
