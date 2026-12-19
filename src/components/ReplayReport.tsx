import {qualifyingReplayReport} from '../engine/replayReport';
import type {Nation,QualificationZone,Tournament} from '../types';

export default function ReplayReport({tournament,zone,nations}:{
  tournament:Tournament;zone:QualificationZone;nations:Record<string,Nation>
}) {
  const report = qualifyingReplayReport(tournament.type,tournament.year,zone,nations);
  const f = report.finding;
  return <section aria-live="polite" className="mt-2 space-y-1">
    <p>{zone.name} · {tournament.year}</p>
    {f ? <><strong>First observed difference · {f.kind}</strong><p>{f.location}</p>
      <p>Historical · {f.historical}</p><p>Replay · {f.replay}</p></>
      : <p>{!report.covered ? 'No historical replay reference for this zone and edition.' :
        report.pending ? 'Recorded checkpoints agree so far. More results are pending.' : 'All recorded checkpoints agree.'}</p>}
    {report.covered && <p className="text-slate-400">{report.checked} matching checkpoints{report.pending ? ' · Pending checkpoints remain' : ''}.
      {' '}Coverage follows the available historical samples. Draws are checked before scores and standings within each round.</p>}
  </section>;
}
