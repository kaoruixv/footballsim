import type {Tournament,Nation} from '../types';

export function QualificationRoutes({t,nations}:{t:Pick<Tournament,'qualificationRoutes'|'teamCount'> & {
  qualificationZones?:Pick<NonNullable<Tournament['qualificationZones']>[number],'id'|'name'>[]
};nations:Record<string,Pick<Nation,'name'>>}){
  if(!t.qualificationRoutes?.length) return null;
  return <details className="fm-panel rounded-lg p-3 text-xs text-ink">
    <summary className="cursor-pointer font-semibold text-heading">How the {t.teamCount} finalists qualified</summary>
    <ul className="mt-2 grid gap-x-5 sm:grid-cols-2 lg:grid-cols-3">
      {t.qualificationRoutes.map(r=><li className="flex justify-between gap-2 border-t border-line py-2" key={r.nationId}>
        <strong>{nations[r.nationId]?.name??r.nationId}</strong>
        <span className="text-right text-muted">{r.kind}
          {r.zoneId && ' · '+(t.qualificationZones?.find(z=>z.id===r.zoneId)?.name??r.zoneId)}
          {r.matchId && ' · final '+(Number(r.matchId.slice(3))+1)}
          {r.vacated && ' · withdrew'}</span>
      </li>)}
    </ul>
  </details>;
}
