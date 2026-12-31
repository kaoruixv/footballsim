import type { PreMatchPreview } from '../engine/matchAnalytics'

function pct(value: number): string {
  return Math.round(value * 100) + '%'
}

export function MatchPreview({ preview, compact = false }: { preview: PreMatchPreview; compact?: boolean }) {
  const { home, away, drawProbability, neutral, factors } = preview
  const body = (
    <section className="rounded-md border border-line bg-inset p-3 text-xs space-y-3" aria-label="Pre-match xG and tactical preview">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-heading">Pre-match xG & tactical matchup</strong>
        <span className="text-[11px] text-muted">
          {neutral ? 'Neutral venue · ' : ''}Expected xG {home.expectedXg.toFixed(2)} – {away.expectedXg.toFixed(2)}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[11px]">
          <span>{home.name} {pct(home.winProbability)}</span>
          <span className="text-muted">Draw {pct(drawProbability)}</span>
          <span>{away.name} {pct(away.winProbability)}</span>
        </div>
        <div className="flex h-2 overflow-hidden rounded bg-canvas" aria-hidden="true">
          <div className="bg-accent-ink" style={{ width: pct(home.winProbability) }} />
          <div className="bg-muted/40" style={{ width: pct(drawProbability) }} />
          <div className="bg-amber-ink" style={{ width: pct(away.winProbability) }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[home, away].map(side => (
          <div key={side.id} className="space-y-1 rounded border border-line bg-canvas p-2">
            <div className="font-semibold text-heading">{side.name}</div>
            <div className="text-[11px] text-muted">
              {side.formation} · {side.playingStyle} · Elo {side.rating}
            </div>
            <div className="grid grid-cols-2 gap-1 pt-1 text-[11px]">
              <span>Attack <b>{side.attackStrength}</b></span>
              <span>Defence <b>{side.defenceStrength}</b></span>
            </div>
            {side.advantages.length > 0 && (
              <ul className="list-disc pl-4 pt-1 text-[11px] text-ink">
                {side.advantages.slice(0, 2).map((item, idx) => <li key={idx}>{item}</li>)}
              </ul>
            )}
            {side.disadvantages.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] text-muted">
                {side.disadvantages.slice(0, 1).map((item, idx) => <li key={idx}>Risk: {item}</li>)}
              </ul>
            )}
          </div>
        ))}
      </div>

      {factors.length === 0 && (
        <p className="text-[11px] text-muted">Evenly matched setups with no major tactical imbalance.</p>
      )}
    </section>
  )

  if (!compact) return body
  return (
    <details className="fm-disclosure my-2">
      <summary>Pre-match xG & tactical preview ({home.expectedXg.toFixed(2)} – {away.expectedXg.toFixed(2)})</summary>
      <div className="pt-2">{body}</div>
    </details>
  )
}
