import {nextRequestId, recordDedupTransaction} from '../engine/club/replayTelemetry'

export function canonicalActionKey(action: Record<string, unknown>): string {
  const type = String(action.type ?? '')
  switch (type) {
    case 'edit':
    case 'regenerate':
      return JSON.stringify([
        type,
        action.competition ?? '',
        action.season ?? '',
        action.match ?? '',
        action.score ?? null,
      ])
    case 'simulate':
      return JSON.stringify([type, action.competition ?? '', action.match ?? ''])
    case 'simulateRound':
      return JSON.stringify([type, action.competition ?? '', action.season ?? '', action.group ?? ''])
    case 'advance':
      return JSON.stringify([type, action.through ?? ''])
    default:
      return JSON.stringify(action)
  }
}

export class SingleFlightCoordinator {
  private readonly inFlight = new Map<string, Promise<unknown>>()
  private queue: Promise<void> = Promise.resolve()
  public dedupedCount = 0
  public executedCount = 0

  /**
   * Deduplicates identical in-flight requests (returning the shared promise)
   * while serializing distinct requests in arrival order so rapid consecutive
   * edits never overlap or get silently dropped.
   */
  run<T>(key: string, triggerSource: string, task: (requestId: string) => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key)
    if (existing) {
      this.dedupedCount++
      recordDedupTransaction(triggerSource, nextRequestId('dedup'))
      return existing as Promise<T>
    }
    const requestId = nextRequestId('tx')
    const execution = this.queue.then(() => {
      this.executedCount++
      return task(requestId)
    })
    const wrapped = execution.finally(() => {
      if (this.inFlight.get(key) === wrapped) this.inFlight.delete(key)
    })
    this.inFlight.set(key, wrapped)
    this.queue = wrapped.then(() => undefined, () => undefined)
    return wrapped
  }

  hasInFlight(key?: string): boolean {
    return key ? this.inFlight.has(key) : this.inFlight.size > 0
  }

  reset(): void {
    this.inFlight.clear()
    this.queue = Promise.resolve()
  }
}
