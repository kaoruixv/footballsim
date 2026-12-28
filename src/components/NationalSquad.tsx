import {PlayerProfile,PlayerSearch,matchesPlayer} from './PlayerProfile';
import {useState} from 'react';
import { Users } from 'lucide-react';
import type { ActivePlayer, Nation, PlayerPosition } from '../types';
import {NationEntityLink} from './NationEntityLink';
import { NationFlag } from './NationFlag';

const positions = [
  ['GK', 'Goalkeepers', 'border-amber-500/30 bg-amber-500/15 text-amber-ink'],
  ['DF', 'Defenders', 'border-sky-500/30 bg-sky-500/15 text-sky-ink'],
  ['MF', 'Midfielders', 'border-emerald-500/30 bg-emerald-500/15 text-emerald-ink'],
  ['FW', 'Forwards', 'border-rose-500/30 bg-rose-500/15 text-rose-ink'],
] satisfies [PlayerPosition, string, string][];

function careerLabel(player: ActivePlayer): string {
  if(/^y(17|20)_/.test(player.id))return 'U-'+player.id.slice(1,3)+' World Cup squad · '+player.id.slice(4,8)
  if(player.id.startsWith('cs_'))return 'Canada Soccer · international starting XI'
  if(player.id.startsWith('eaXI_'))return 'Asian or Far Eastern Games team sheet'
  if(player.id.startsWith('pr_'))return 'Early club or representative selection · scenario squad'
  if(/^ns\d+_/.test(player.id))return 'Annual international squad'
  if(player.id.startsWith('rs_'))return 'International starting lineup'
  if(player.id.startsWith('rg_'))return 'Regional tournament squad'
  if(player.id.startsWith('nft'))return 'International match sheets · 2024'
  if(player.id.startsWith('bh_'))return 'Early international team sheets'
  if(/^ol\d{4}_/.test(player.id))return 'Olympic squad · '+player.id.slice(2,6)
  if(/^[a-z]{2}\d{4}_/.test(player.id))return 'Tournament squad · '+player.id.slice(2,6)
  if(/^nt\d+$/.test(player.id))return 'International match records'
  if (player.worldCupOnly) return 'World Cup squad · Caps unverified';
  if (player.uncapped) return 'No senior caps for this team';
  const career = player.internationalCareer;
  const latest = player.lastRecordedCapYear;
  if (career?.debutYear === undefined) {
    const years = player.recordedYearsWithoutDebut?.join(', ') ?? latest;
    const status = career ? `Final cap ${career.finalCapYear} · Debut unverified` : 'Career dates unverified';
    return years ? `Caps in ${years} · ${status}` : status;
  }
  if (career.finalCapYear === undefined) {
    return latest && latest > career.debutYear
      ? `Debut ${career.debutYear} · Last recorded cap ${latest}`
      : `Debut ${career.debutYear}`;
  }
  if (career.debutYear === career.finalCapYear) return String(career.debutYear);
  return `${career.debutYear}–${career.finalCapYear}`;
}

export function NationalSquad({ squad, year, allNations,onInspectNation }: {
  squad: ActivePlayer[];
  year: number;
  allNations: Record<string, Nation>;
  onInspectNation?:(id:string)=>void;
}) {
  const [query,setQuery]=useState('');
  const [unit,setUnit]=useState('');
  const matches=squad.filter(p=>(!unit||p.position===unit)&&matchesPlayer(p.name,query));
  const realPlayers = matches.filter(player => player.isReal);
  const fillers = matches.filter(player => !player.isReal);
  const recorded = squad.filter(player=>player.isReal).filter(player => player.source === 'documented').length;

  return (
    <section data-section="Squad" tabIndex={-1} aria-label={`${year} national squad`} className="mt-5 border-t border-line pt-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-heading">
            <Users aria-hidden="true" className="h-4 w-4 text-accent-ink" />
            {year} National Squad
          </h3>
          <p className="mt-1 text-xs text-muted">Senior international years · Simulation squad</p>
        </div>
        <p className="text-xs text-muted">
          {year>=2027&&year<=2030&&'Projected selection · '}{squad.length} players · <span className="font-semibold text-heading">{recorded} recorded in {year}</span>
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <PlayerSearch value={query} onChange={setQuery}/>
        <select className="fm-control" aria-label="Squad position" value={unit} onChange={e=>setUnit(e.target.value)}>
          <option value="">All positions</option>
          {positions.map(([code,label])=><option key={code} value={code}>{label}</option>)}
        </select>
      </div>
      {(unit||query)&&<p className="mt-2 text-xs text-muted" role="status">{matches.length} matching players{fillers.length>0&&' · '+fillers.length+' simulation fillers'}</p>}
      {!squad.some(p=>p.isReal) && <p className="mt-2 text-xs text-muted">No historical players available for this year.</p>}
      <div className="mt-3 space-y-3">
        {positions.map(([position, label, badge]) => {
          const players = realPlayers.filter(player => player.position === position);
          if (!players.length) return null;
          return (
            <div key={position}>
              <h4 className="mb-1.5 flex items-center gap-2 text-xs font-bold text-heading">
                <span aria-hidden="true" className={`w-8 rounded border py-0.5 text-center text-[10px] ${badge}`}>
                  {position}
                </span>
                {label} <span className="font-normal text-muted">{players.length}</span>
              </h4>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {players.map(player => {
                  const capNation = player.internationalCareer?.capNationId;
                  const origin = player.originNationId ? allNations[player.originNationId] : undefined;
                  return (
                    <li key={player.id} className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-line bg-inset px-2.5 py-2 text-xs">
                      <PlayerProfile name={player.name} position={position} birthDate={player.birthDate}
                        origin={origin&&<NationFlag nation={origin} year={year} size="xs"/>}>
                        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[11px] text-muted">
                          <span className="font-mono-num">{careerLabel(player)}</span>
                          {capNation&&allNations[capNation]&&<NationEntityLink nation={allNations[capNation]} inspect={onInspectNation}/>}{origin&&origin.id!==capNation&&<NationEntityLink nation={origin} inspect={onInspectNation}>Origin: {origin.name}</NationEntityLink>}
                          {player.source === 'documented' && <span className="font-semibold text-accent-ink">Recorded in {year}</span>}
                        </div>
                      </PlayerProfile>
                      <span aria-label={`Rating ${player.rating}`} className="shrink-0 font-mono-num font-bold text-heading">
                        {player.rating}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      {fillers.length > 0 && (
        <details key={`${year}-${fillers[0].id}`} className="mt-3 rounded-md border border-line bg-inset px-3 py-2 text-xs text-muted">
          <summary className="cursor-pointer font-semibold text-heading">Simulation fillers ({fillers.length})</summary>
          <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {fillers.map(player => (
              <li key={player.id} className="flex items-baseline justify-between gap-2">
                <span><span className="mr-2 font-mono-num">{player.position}</span>{player.name}</span>
                <span aria-label={`Rating ${player.rating}`} className="font-mono-num">{player.rating}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer">How squad records are classified</summary>
        <a className="underline" href={import.meta.env.BASE_URL+'national-rosters.txt'} target="_blank" rel="noreferrer">National roster sources and selection rules</a>
        <p className="mt-1">
          Squad lists record selection, not necessarily a cap. The game prioritizes recorded selections. It can bridge gaps between appearances or draw from up to two years away, extended to four with a verified birth date and age check. Early scenarios may draw on domestic or representative teams before senior fixtures began. Adult Olympic selections through 1988 can fill a short senior squad. From 2027 through 2030 senior selections use the 2026 pool with closed careers excluded. Olympic age limits follow the year of the Games. Career dates run from the first to the final senior international cap. A last recorded cap marks a known appearance while the end of the career remains unverified.
          A World Cup squad listing alone does not confirm a cap. Players with only that evidence are eligible for the recorded tournament. When the debut is unknown, regular selection starts with the first recorded cap. An open career can have a projected end. Olympic selection follows separate rules. Ratings are simulated.
        </p>
      </details>
    </section>
  );
}
