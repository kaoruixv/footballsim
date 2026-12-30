import {simulationRandom} from './simulationContext';
import {
  CompetitionType,
  HostBidRound,
  HostVoteResult,
  Nation,
} from '../types';
import { getHistoricalHostIds, HISTORICAL_HOSTS } from '../data/historicalHosts';
import { evaluateBidVenueReadiness } from '../data/stadiums';
import { computeNationPrestige, getEligibleNations, getEffectiveConfederation } from './simulator';

export interface BidOption {
  id: string;
  label: string;
  nationIds: string[];
  primaryId: string;
}

const JOINT_BID_TEMPLATES: Partial<Record<CompetitionType, string[][]>> = {
  WORLD_CUP: [
    ['usa', 'canada', 'mexico'],
    ['spain', 'portugal', 'morocco'],
    ['argentina', 'uruguay', 'paraguay', 'chile'],
    ['england', 'scotland', 'wales', 'n_ireland', 'ireland'],
    ['belgium', 'netherlands', 'germany'],
    ['belgium', 'netherlands'],
    ['australia', 'new_zealand'],
    ['south_korea', 'japan'],
    ['indonesia', 'malaysia', 'thailand', 'singapore'],
    ['australia', 'indonesia'],
    ['colombia', 'ecuador', 'peru'],
    ['egypt', 'greece', 'saudi_arabia'],
    ['morocco', 'tunisia'],
    ['denmark', 'sweden', 'norway'],
    ['denmark', 'sweden', 'norway', 'finland'],
  ],
  EUROS: [
    ['england', 'scotland', 'wales', 'n_ireland', 'ireland'],
    ['italy', 'turkey'],
    ['spain', 'portugal'],
    ['belgium', 'netherlands'],
    ['austria', 'switzerland'],
    ['poland', 'ukraine'],
    ['denmark', 'sweden', 'norway'],
    ['denmark', 'sweden', 'norway', 'finland'],
    ['greece', 'bulgaria', 'romania', 'serbia'],
    ['czechia', 'slovakia', 'hungary', 'poland'],
  ],
  AFCON: [
    ['kenya', 'tanzania', 'uganda'],
    ['nigeria', 'ghana'],
    ['nigeria', 'benin'],
    ['cameroon', 'nigeria'],
    ['gabon', 'equatorial_guinea'],
    ['south_africa', 'botswana', 'namibia'],
    ['botswana', 'namibia'],
    ['morocco', 'tunisia'],
    ['senegal', 'ivory_coast'],
    ['senegal', 'gambia'],
    ['zambia', 'zimbabwe', 'malawi'],
  ],
  ASIAN_CUP: [
    ['indonesia', 'malaysia', 'thailand', 'vietnam'],
    ['uzbekistan', 'kazakhstan', 'kyrgyzstan'],
    ['uae', 'oman'],
    ['saudi_arabia', 'bahrain', 'kuwait'],
    ['jordan', 'iraq', 'kuwait'],
    ['south_korea', 'japan'],
  ],
  GOLD_CUP: [
    ['usa', 'canada'],
    ['usa', 'mexico'],
    ['usa', 'canada', 'mexico'],
    ['costa_rica', 'panama'],
    ['jamaica', 'trinidad_tobago'],
    ['honduras', 'guatemala', 'el_salvador'],
  ],
  COPA_AMERICA: [
    ['argentina', 'uruguay'],
    ['argentina', 'colombia'],
    ['argentina', 'chile'],
    ['colombia', 'ecuador'],
    ['colombia', 'ecuador', 'peru'],
    ['chile', 'peru'],
    ['paraguay', 'uruguay'],
  ],
};

// A recorded appointment demonstrates that the exact bid hosted this edition,
// even where the historical stadium register is incomplete.
export function qualifiesHostBid(ids: string[], competition: CompetitionType, year: number,
  nations: Record<string, Nation>, teamCount?: number, venues?:import("../types").Stadium[]): boolean {
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !nations[id])) return false;
  const recorded = getHistoricalHostIds(competition, year, nations);
  const entry = HISTORICAL_HOSTS[competition]?.[year];
  const recordedSize = Array.isArray(entry) ? entry.length : entry ? 1 : 0;
  if (recordedSize === recorded.length && recorded.length === ids.length && recorded.every(id => ids.includes(id))) return true;
  const ready = evaluateBidVenueReadiness(ids, competition, year, nations, teamCount, venues);
  if (ready.shortfall || ready.needsFlagship) return false;
  if (ids.length > 1 && ids.some(id => !evaluateBidVenueReadiness([id], competition, year, nations, teamCount, venues).qualifiedVenues)) return false;
  return competition !== 'WORLD_CUP' || year < 1930 || ids.some(id => computeNationPrestige(nations[id], year) >= 8);
}

function makeBidOption(
  nationIds: string[],
  nations: Record<string, Nation>,
  eligibleSet?: Set<string>
): BidOption | null {
  const valid = nationIds.filter((id) => (eligibleSet ? eligibleSet.has(id) : nations[id]?.active));
  if (valid.length === 0) return null;
  const unique = [...new Set(valid)];
  return {
    id: unique.join('+'),
    label: unique.map((id) => nations[id]?.name ?? id).join(' / '),
    nationIds: unique,
    primaryId: unique[0],
  };
}

export function pickBidOptions(
  year: number,
  competition: CompetitionType,
  nations: Record<string, Nation>,
  recentHostIds: string[],
  customBidGroups?: string[][],
  disableWw2 = false,
  teamCount?: number
): BidOption[] {
  const eligible = getEligibleNations(nations, competition, year, [], false, disableWw2);
  if (eligible.length === 0) return [];
  const eligibleSet = new Set(eligible.map((n) => n.id));

  const qualifies = (ids: string[]) => ids.every(id => eligibleSet.has(id)) &&
    qualifiesHostBid(ids, competition, year, nations, teamCount);
  if (customBidGroups?.length) {
    return customBidGroups.filter(qualifies).map(ids => makeBidOption(ids, nations)!).slice(0,5);
  }

  const options: BidOption[] = [];
  const usedKeys = new Set<string>();
  const usedNations = new Set<string>();

  const pushOption = (opt: BidOption | null) => {
    if (!opt || !qualifies(opt.nationIds)) return;
    if (usedKeys.has(opt.id)) return;
    usedKeys.add(opt.id);
    opt.nationIds.forEach((id) => usedNations.add(id));
    options.push(opt);
  };

  const histIds = getHistoricalHostIds(competition, year, nations).filter((id) =>
    eligibleSet.has(id)
  );
  if (histIds.length > 0) {
    pushOption(makeBidOption(histIds, nations, eligibleSet));
  }

  // FIFA World Cup confederation rotation rule (2010+): confederations of the last 2 WC hosts cannot bid
  const blockedWcConfs = new Set<string>();
  if (competition === 'WORLD_CUP' && year >= 2010) {
    for (const hid of recentHostIds.slice(-2)) {
      const hn = nations[hid];
      if (hn) blockedWcConfs.add(getEffectiveConfederation(hn, year));
    }
  }
  const isTplAllowedByRotation = (ids: string[]): boolean => {
    if (blockedWcConfs.size === 0) return true;
    return ids.every((id) => !nations[id] || !blockedWcConfs.has(getEffectiveConfederation(nations[id], year)));
  };

  // Joint bids: surface 1-3 realistic joint bids (even pre-1998 if stadium pool is tight, and always >= 1998)
  const templates = JOINT_BID_TEMPLATES[competition] ?? [];
  const allowJointNow = year >= 1998 || competition === 'WORLD_CUP';
  if (allowJointNow && templates.length > 0) {
    const validJoints = templates
      .filter(qualifies)
      .filter((tpl) => isTplAllowedByRotation(tpl))
      .filter((tpl) => !tpl.some((id) => recentHostIds.slice(-2).includes(id)))
      .sort((a, b) => {
        const ra = evaluateBidVenueReadiness(a, competition, year, nations);
        const rb = evaluateBidVenueReadiness(b, competition, year, nations);
        return ra.shortfall - rb.shortfall;
      });

    const maxJointToAdd = year >= 2030 ? 3 : year >= 2022 ? 2 : 1;
    for (let i = 0; i < Math.min(maxJointToAdd, validJoints.length) && options.length < 4; i++) {
      pushOption(makeBidOption(validJoints[i], nations, eligibleSet));
    }
  }

  const lastHostConf =
    recentHostIds.length > 0 && nations[recentHostIds[recentHostIds.length - 1]]
      ? getEffectiveConfederation(nations[recentHostIds[recentHostIds.length - 1]], year)
      : undefined;

  const pool = eligible
    .filter((n) => !usedKeys.has(n.id))
    .filter((n) => isTplAllowedByRotation([n.id]))
    .filter(n => qualifies([n.id]))
    .map((n) => {
      const recentlyHostedPenalty = recentHostIds.slice(-3).includes(n.id) ? -220 : 0;
      const candConf = getEffectiveConfederation(n, year);
      const rotationBonus =
        competition === 'WORLD_CUP' && lastHostConf && candConf !== lastHostConf
          ? 120
          : 0;
      const r = evaluateBidVenueReadiness([n.id], competition, year, nations);
      const venueBonus = r.shortfall === 0 ? 110 : -r.shortfall * 35;
      const repScore = computeNationPrestige(n, year) * 4;
      return {
        nation: n,
        score: n.elo + repScore + recentlyHostedPenalty + rotationBonus + venueBonus + simulationRandom() * 140,
      };
    })
    .sort((a, b) => b.score - a.score);

  for (const item of pool) {
    if (options.length >= 4) break;
    const itemConf = getEffectiveConfederation(item.nation, year);
    if (
      competition === 'WORLD_CUP' &&
      options.length < 3 &&
      options.some((o) =>
        o.nationIds.some((nid) => nations[nid] && getEffectiveConfederation(nations[nid], year) === itemConf)
      )
    ) {
      continue;
    }
    pushOption(makeBidOption([item.nation.id], nations, eligibleSet));
  }

  // Fallback if rotation rule left fewer than 4 candidates
  for (const item of pool) {
    if (options.length >= Math.min(4, eligible.length)) break;
    if (!usedKeys.has(item.nation.id)) {
      pushOption(makeBidOption([item.nation.id], nations, eligibleSet));
    }
  }
  return options;
}

export function pickBidCandidates(
  year: number,
  competition: CompetitionType,
  nations: Record<string, Nation>,
  recentHostIds: string[],
  customCandidateIds?: string[]
): Nation[] {
  const customGroups =
    customCandidateIds && customCandidateIds.length > 0
      ? customCandidateIds.map((id) => [id])
      : undefined;
  return pickBidOptions(year, competition, nations, recentHostIds, customGroups)
    .map((o) => nations[o.primaryId])
    .filter(Boolean);
}

export function runHostVote(
  year: number,
  competition: CompetitionType,
  nations: Record<string, Nation>,
  recentHostIds: string[],
  historicalDrift: number,
  customCandidateIds?: string[],
  customBidGroups?: string[][],
  disableWw2 = false,
  teamCount?: number
): HostVoteResult | null {
  const effectiveCustomGroups =
    customBidGroups && customBidGroups.length > 0
      ? customBidGroups
      : customCandidateIds && customCandidateIds.length > 0
        ? customCandidateIds.map((id) => [id])
        : undefined;

  const options = pickBidOptions(
    year,
    competition,
    nations,
    recentHostIds,
    effectiveCustomGroups, disableWw2, teamCount
  );
  if (options.length === 0) return null;

  const historicalHostIds = getHistoricalHostIds(competition, year, nations);
  const historicalHostId = historicalHostIds[0];
  const historicalBidKey =
    historicalHostIds.length > 0 ? [...historicalHostIds].sort().join('+') : '';

  const voters = Object.values(nations).filter(
    (n) => n.active && (!n.bannedUntilYear || n.bannedUntilYear <= year)
  );
  const effectiveVoters =
    voters.length > 0
      ? voters
      : options.map((o) => nations[o.primaryId]).filter(Boolean);

  const driftNorm = Math.max(0, Math.min(100, historicalDrift)) / 100;
  // Soft historical gravity: favors historical host at low drift without causing 100-0-0-0 landslides
  const historicalGravity = (1 - driftNorm) * 1.15;
  const lastHostConf =
    recentHostIds.length > 0 && nations[recentHostIds[recentHostIds.length - 1]]
      ? getEffectiveConfederation(nations[recentHostIds[recentHostIds.length - 1]], year)
      : undefined;

  const campaignMomentum = new Map<string, number>();
  for (const opt of options) {
    campaignMomentum.set(opt.id, (simulationRandom() - 0.5) * (0.4 + driftNorm * 1.4));
  }

  // Bid attributes stay fixed across voters and elimination rounds. Keep the
  // noise draws and the exact floating-point addition order in the ballot.
  function assess(opt: typeof options[number]) {
    const coHosts = opt.nationIds.map((id) => nations[id]).filter(Boolean);
    if (coHosts.length === 0) return;

    const avgElo = coHosts.reduce((s, c) => s + c.elo, 0) / coHosts.length;
    const peakElo = Math.max(...coHosts.map((c) => c.elo));
    const avgRep = coHosts.reduce((s, c) => s + computeNationPrestige(c, year), 0) / coHosts.length;
    const prestige = ((avgElo * 0.5 + peakElo * 0.5) - 1600) / 350 + (avgRep - 40) / 65;
    // Stadium infrastructure readiness: solo hosts without qualified stadiums face construction penalties
    const readiness = evaluateBidVenueReadiness(opt.nationIds, competition, year, nations);
    const infraPenalty =
      readiness.shortfall === 0 && !readiness.needsFlagship
        ? 0.55
        : readiness.shortfall <= 2
          ? -0.25 * readiness.shortfall
          : -0.45 * readiness.shortfall;
    const freshness = coHosts.some((c) => recentHostIds.slice(-3).includes(c.id))
      ? -1.4
      : 0.35;
    const rotation =
      competition === 'WORLD_CUP' &&
      lastHostConf &&
      coHosts.every((c) => getEffectiveConfederation(c, year) !== lastHostConf)
        ? 0.6
        : 0;
    const optKey = [...opt.nationIds].sort().join('+');
    const isHistBid = Boolean(historicalBidKey && optKey === historicalBidKey);
    const histBonus = isHistBid ? historicalGravity : 0;
    const jointAppeal =
      coHosts.length > 1
        ? year >= 2030
          ? 0.65 + driftNorm * 0.45
          : year >= 2022
            ? 0.35 + driftNorm * 0.30
            : 0
        : 0;
    return {confederations:new Set(coHosts.map(c=>getEffectiveConfederation(c,year))),
      prestige, infraPenalty, freshness, rotation, histBonus, jointAppeal};
  }
  const bids = new Map(options.map(opt => [opt, assess(opt)]));

  let remaining = [...options];
  const rounds: HostBidRound[] = [];
  let winnerOpt = remaining[0];
  let roundNum = 1;

  while (remaining.length > 1) {
    const counts = new Map<string, number>();
    remaining.forEach((o) => counts.set(o.id, 0));

    for (const voter of effectiveVoters) {
      let bestId = remaining[0].id;
      let bestUtility = -Infinity;
      const voterConf = getEffectiveConfederation(voter, year);

      for (const opt of remaining) {
        const bid = bids.get(opt);
        if (!bid) continue;
        const {prestige, infraPenalty, freshness, rotation, histBonus, jointAppeal} = bid;
        const sameConf = bid.confederations.has(voterConf) ? 1.15 : 0;
        const lobby = campaignMomentum.get(opt.id) ?? 0;
        const voterNoise = (simulationRandom() - 0.5) * (1.35 + driftNorm * 1.1);

        const utility =
          sameConf +
          prestige +
          infraPenalty +
          freshness +
          rotation +
          histBonus +
          jointAppeal +
          lobby +
          voterNoise;
        if (utility > bestUtility) {
          bestUtility = utility;
          bestId = opt.id;
        }
      }

      counts.set(bestId, (counts.get(bestId) ?? 0) + 1);
    }

    const sorted = [...counts.entries()]
      .map(([bidId, votes]) => {
        const opt = remaining.find((o) => o.id === bidId)!;
        return {
          nationId: opt.primaryId,
          bidId: opt.id,
          nationIds: opt.nationIds,
          label: opt.label,
          votes,
        };
      })
      .sort((a, b) => b.votes - a.votes);

    const totalVotes = sorted.reduce((s, x) => s + x.votes, 0);
    const final=sorted[0].votes > totalVotes / 2 || remaining.length === 2;
    const target=final?0:sorted.length-1;
    const tied=sorted.filter(v=>v.votes===sorted[target].votes);
    let lot:HostBidRound['lot'];
    if(tied.length>1){
      const selected=tied[Math.floor(simulationRandom()*tied.length)];
      lot={purpose:final?'winner':'elimination',tiedBidIds:tied.map(v=>v.bidId),selectedBidId:selected.bidId};
      // Preserve the legacy display convention of winner first and elimination last.
      sorted.splice(sorted.indexOf(selected),1);
      sorted.splice(target,0,selected);
    }
    if (final) {
      winnerOpt = remaining.find((o) => o.id === sorted[0].bidId) ?? remaining[0];
      rounds.push({
        round: roundNum, lot,
        votes: sorted,
      });
      break;
    }

    const eliminatedBidId = sorted[sorted.length - 1].bidId;
    rounds.push({
      round: roundNum, lot,
      votes: sorted.map((v) => ({
        ...v,
        eliminated: v.bidId === eliminatedBidId,
      })),
    });
    remaining = remaining.filter((o) => o.id !== eliminatedBidId);
    roundNum++;
  }

  if (remaining.length === 1 && rounds.length === 0) {
    winnerOpt = remaining[0];
    rounds.push({
      round: 1,
      votes: [
        {
          nationId: winnerOpt.primaryId,
          bidId: winnerOpt.id,
          nationIds: winnerOpt.nationIds,
          label: winnerOpt.label,
          votes: effectiveVoters.length,
        },
      ],
    });
  }

  const winnerKey = [...winnerOpt.nationIds].sort().join('+');
  const wasHistoricalOutcome = Boolean(historicalBidKey && winnerKey === historicalBidKey);
  const lastRound = rounds[rounds.length - 1];
  const winVotes = lastRound?.votes[0]?.votes ?? 0;
  const totalLast = lastRound?.votes.reduce((s, v) => s + v.votes, 0) ?? 1;
  const pct = Math.round((winVotes / Math.max(1, totalLast)) * 100);
  const histNames = historicalHostIds.map((id) => nations[id]?.name).filter(Boolean).join(' / ');

  const summary = wasHistoricalOutcome
    ? `${winnerOpt.label} elected ${year} ${winnerOpt.nationIds.length > 1 ? 'co-hosts' : 'host'} on Round ${rounds.length} (${winVotes}/${totalLast} votes, ${pct}%), matching real history.`
    : historicalHostIds.length > 0
      ? `Congress Upset! ${winnerOpt.label} defeated historical host${historicalHostIds.length > 1 ? 's' : ''} ${histNames} (${winVotes}/${totalLast} votes, ${pct}%).`
      : `${winnerOpt.label} won the ${year} Congress ballot (${winVotes}/${totalLast} votes, ${pct}%).`;

  return {
    year,
    competition,
    historicalHostId,
    historicalHostIds,
    winnerId: winnerOpt.primaryId,
    winnerIds: winnerOpt.nationIds,
    winnerLabel: winnerOpt.label,
    candidates: options.map((o) => o.primaryId),
    bidCandidates: options.map((o) => {
      const r = evaluateBidVenueReadiness(o.nationIds, competition, year, nations);
      return {
        id: o.id,
        label: o.label,
        nationIds: o.nationIds,
        qualifiedVenues: r.qualifiedVenues,
        requiredVenues: r.requiredVenues,
        plannedNewVenues: r.shortfall,
      };
    }),
    rounds,
    wasHistoricalOutcome,
    summary:summary+rounds.filter(r=>r.lot).map(r=>{
      const selected=r.votes.find(v=>v.bidId===r.lot!.selectedBidId)!;
      return ` Round ${r.round} tie decided by lot. ${selected.label} ${r.lot!.purpose==='winner'?'won':'was eliminated'}.`;
    }).join(''),
  };
}
