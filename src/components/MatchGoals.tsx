import {RecordedPlayerLink} from './RecordedPlayerLink';
import type {Match} from '../types';

export function MatchGoals({match,names={}}:{match:Match;names?:Record<string,{name:string}>}){
  if(!match.played)return null;
  return (<div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-line bg-inset p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                    Goals &amp; Assists
                  </div>
                  {match.goals && match.goals.length > 0 ? (
                    match.goals.map((g, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center gap-1.5 text-xs ${
                          g.teamId === match.homeId
                            ? 'justify-start text-emerald-ink'
                            : 'justify-end text-sky-ink'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] text-muted">
                          {g.minute}&apos;
                        </span>
                        <span className="font-semibold">{g.teamOnly?'Team goal':<RecordedPlayerLink id={g.scorerId} name={g.scorerName} team={names[g.responsibleTeamId??g.teamId]?.name} record={(g.isOwnGoal?'Own goal':g.isPenalty?'Penalty goal':'Goal')+' · '+g.minute+'′'}/>}{g.isOwnGoal?' (OG)':''}</span>
                        {g.isPenalty && <span className="text-[10px] text-amber-ink">(P)</span>}
                        {g.assistName && (
                          <span className="text-[10px] text-muted">
                            (ast. <RecordedPlayerLink id={g.assistId} name={g.assistName} team={names[g.teamId]?.name} record={'Assist · '+g.minute+'′'}/>)
                          </span>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-xs text-muted">{match.homeScore===0&&match.awayScore===0?'0 - 0 Goalless Draw':'Goal details unavailable'}</div>
                  )}
                </div>);
}
