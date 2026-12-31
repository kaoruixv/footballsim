export type ReplayMode =
  | 'incremental-edit'
  | 'incremental-play'
  | 'incremental-day'
  | 'full-project'
  | 'noop'
  | 'dedup'

export interface ReplayPassRecord {
  replayId: string
  entryPoint: 'project' | 'managedProjection' | 'resolveGames' | 'buildEditions'
  pass: number
  affectedMatches: number
  playMatchCalls: number
  reusedFixtures: number
  progressEvents: number
  elapsedMs: number
}

export interface ReplayTransaction {
  requestId: string
  replayId: string
  triggerSource: string
  mode: ReplayMode
  callStack?: string
  affectedMatches: number
  playMatchCalls: number
  reusedFixtures: number
  buildPasses: number
  resolvePasses: number
  eloPasses: number
  progressEvents: number
  elapsedMs: number
  passes: ReplayPassRecord[]
}

type TelemetryListener = (tx: ReplayTransaction) => void

let enabled = false
let seq = 0
let replaySeq = 0
const history: ReplayTransaction[] = []
const MAX_HISTORY = 200
const listeners = new Set<TelemetryListener>()

interface ActiveContext {
  tx: ReplayTransaction
  startMs: number
  activePass?: {
    record: ReplayPassRecord
    startMs: number
  }
}

const stack: ActiveContext[] = []

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

export function nextRequestId(prefix = 'req'): string {
  return `${prefix}-${++seq}`
}

export function nextReplayId(prefix = 'rep'): string {
  return `${prefix}-${++replaySeq}`
}

export function setReplayTelemetryEnabled(value: boolean): void {
  enabled = value
}

export function isReplayTelemetryEnabled(): boolean {
  return enabled || listeners.size > 0
}

export function onReplayTelemetry(listener: TelemetryListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getReplayTelemetry(): ReplayTransaction[] {
  return history.slice()
}

export function clearReplayTelemetry(): void {
  history.length = 0
}

export function beginReplayTransaction(
  triggerSource: string,
  requestId?: string,
  mode: ReplayMode = 'full-project'
): ActiveContext | undefined {
  if (!isReplayTelemetryEnabled()) return undefined
  const callStack = new Error().stack?.split('\n').slice(2, 8).map(s => s.trim()).join(' <- ')
  const tx: ReplayTransaction = {
    requestId: requestId ?? nextRequestId(),
    replayId: nextReplayId(),
    triggerSource,
    mode,
    callStack,
    affectedMatches: 0,
    playMatchCalls: 0,
    reusedFixtures: 0,
    buildPasses: 0,
    resolvePasses: 0,
    eloPasses: 0,
    progressEvents: 0,
    elapsedMs: 0,
    passes: [],
  }
  const ctx: ActiveContext = { tx, startMs: nowMs() }
  stack.push(ctx)
  return ctx
}

export function currentReplayContext(): ActiveContext | undefined {
  return stack[stack.length - 1]
}

export function setReplayMode(mode: ReplayMode, affectedMatches?: number): void {
  const ctx = currentReplayContext()
  if (!ctx) return
  ctx.tx.mode = mode
  if (affectedMatches !== undefined) ctx.tx.affectedMatches = affectedMatches
}

export function beginReplayPass(
  entryPoint: ReplayPassRecord['entryPoint'],
  pass: number,
  affectedMatches = 0
): (() => void) | undefined {
  const ctx = currentReplayContext()
  if (!ctx) return undefined
  if (entryPoint === 'buildEditions') ctx.tx.buildPasses++
  else if (entryPoint === 'resolveGames') ctx.tx.resolvePasses++
  else if (entryPoint === 'project') ctx.tx.eloPasses++
  const record: ReplayPassRecord = {
    replayId: nextReplayId(entryPoint),
    entryPoint,
    pass,
    affectedMatches,
    playMatchCalls: 0,
    reusedFixtures: 0,
    progressEvents: 0,
    elapsedMs: 0,
  }
  const startMs = nowMs()
  const prevPass = ctx.activePass
  ctx.activePass = { record, startMs }
  return () => {
    record.elapsedMs = Math.round((nowMs() - startMs) * 100) / 100
    ctx.tx.passes.push(record)
    ctx.activePass = prevPass
  }
}

export function recordPlayMatchCall(): void {
  if (!stack.length) return
  const ctx = stack[stack.length - 1]
  ctx.tx.playMatchCalls++
  ctx.tx.affectedMatches++
  if (ctx.activePass) ctx.activePass.record.playMatchCalls++
}

export function recordReusedFixture(): void {
  if (!stack.length) return
  const ctx = stack[stack.length - 1]
  ctx.tx.reusedFixtures++
  if (ctx.activePass) ctx.activePass.record.reusedFixtures++
}

export function recordProgressEvent(): void {
  if (!stack.length) return
  const ctx = stack[stack.length - 1]
  ctx.tx.progressEvents++
  if (ctx.activePass) ctx.activePass.record.progressEvents++
}

export function endReplayTransaction(ctx: ActiveContext | undefined): ReplayTransaction | undefined {
  if (!ctx) return undefined
  const idx = stack.lastIndexOf(ctx)
  if (idx >= 0) stack.splice(idx, 1)
  ctx.tx.elapsedMs = Math.round((nowMs() - ctx.startMs) * 100) / 100
  history.push(ctx.tx)
  if (history.length > MAX_HISTORY) history.shift()
  for (const listener of listeners) listener(ctx.tx)
  return ctx.tx
}

export function recordDedupTransaction(triggerSource: string, requestId: string): void {
  if (!isReplayTelemetryEnabled()) return
  const tx: ReplayTransaction = {
    requestId,
    replayId: nextReplayId('dedup'),
    triggerSource,
    mode: 'dedup',
    affectedMatches: 0,
    playMatchCalls: 0,
    reusedFixtures: 0,
    buildPasses: 0,
    resolvePasses: 0,
    eloPasses: 0,
    progressEvents: 0,
    elapsedMs: 0,
    passes: [],
  }
  history.push(tx)
  if (history.length > MAX_HISTORY) history.shift()
  for (const listener of listeners) listener(tx)
}
