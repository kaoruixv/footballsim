import { Nation, SimSettings } from '../types';
import { createBaseNations } from './nations';
import eloHistoryCsv from './elo_history.csv?raw';

export function clampElo(elo: number): number {
  return Math.max(800, Math.min(2200, Math.round(elo)));
}

export const EPOCH_YEARS = [
  1904, 1914, 1924, 1930, 1934, 1938, 1950, 1954, 1958, 1962, 1966, 1970, 1974, 1978,
  1982, 1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026,
] as const;

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseEloHistoryCsv(raw: string): Record<string, readonly number[]> {
  const anchors: Record<string, readonly number[]> = {};
  const lines = raw.split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = parseCsvLine(line);
    const id = cols[0]?.trim();
    if (!id) continue;
    // Columns: id, name, confederation, followed by 22 epoch Elo numbers
    const nums = cols.slice(3, 3 + EPOCH_YEARS.length).map((v) => Number(v.trim()));
    if (nums.length === EPOCH_YEARS.length && nums.every((n) => Number.isFinite(n))) {
      anchors[id] = nums;
    }
  }
  return anchors;
}

/**
 * Historical World Football Elo trajectories across 22 World Cup / historical epochs,
 * loaded directly from `src/data/elo_history.csv`:
 * [1904, 1914, 1924, 1930, 1938, 1950, 1954, 1962, 1970, 1974, 1978,
 *  1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026]
 */
export const HISTORICAL_ERA_ANCHORS: Record<string, readonly number[]> =
  parseEloHistoryCsv(eloHistoryCsv);

let cachedBaseElos: Record<string, number> | null = null;
let cachedBaseJoinYears: Record<string, number> | null = null;
function getBaseEloLookup(): Record<string, number> {
  if (!cachedBaseElos) {
    const base = createBaseNations();
    cachedBaseElos = {};
    cachedBaseJoinYears = {};
    const lastEpochIdx = EPOCH_YEARS.length - 1;
    for (const [id, nat] of Object.entries(base)) {
      const sheetRow = HISTORICAL_ERA_ANCHORS[id];
      cachedBaseElos[id] = sheetRow ? sheetRow[lastEpochIdx] : nat.elo;
      cachedBaseJoinYears[id] = nat.fifaJoinYear;
    }
  }
  return cachedBaseElos;
}

/**
 * 1-to-1 name/flag changes and direct national-team continuities share the exact same
 * Elo development line so predecessor and successor tags never diverge.
 */
export const ELO_LINEAGE_MAP: Record<string, string> = {
  zaire: 'dr_congo',
  malaya: 'malaysia',
  tanganyika: 'tanzania',
  netherlands_antilles: 'curacao',
  uar: 'egypt',
  gold_coast: 'ghana',
  dahomey: 'benin',
  upper_volta: 'burkina_faso',
  rhodesia: 'zimbabwe',
  dutch_guiana: 'suriname',
};

export function getHistoricalEraTargetElo(nationId: string, year: number): number | null {
  if (year > 2026) return null;
  const canonicalId = ELO_LINEAGE_MAP[nationId] ?? nationId;
  const arr = HISTORICAL_ERA_ANCHORS[canonicalId];
  if (!arr || arr.length !== EPOCH_YEARS.length) return null;

  if (year <= EPOCH_YEARS[0]) return arr[0];
  const lastIdx = EPOCH_YEARS.length - 1;
  if (year >= EPOCH_YEARS[lastIdx]) return arr[lastIdx];

  for (let i = 0; i < lastIdx; i++) {
    const y0 = EPOCH_YEARS[i];
    const y1 = EPOCH_YEARS[i + 1];
    if (year >= y0 && year <= y1) {
      const t = (year - y0) / (y1 - y0);
      return arr[i] + (arr[i + 1] - arr[i]) * t;
    }
  }
  return null;
}

/**
 * Computes a nation's historically calibrated Elo rating for a specific start/target year
 * using canonical 2026 base Elo (when passed via baseEloOverride) + 22-epoch historical
 * anchors or a smooth developmental/federation-age curve.
 */
export function getCalibratedEloForYear(
  nation: Nation,
  year: number,
  baseEloOverride?: number
): number {
  const baseElos = getBaseEloLookup();
  const canonicalId = ELO_LINEAGE_MAP[nation.id] ?? nation.id;
  const baseElo = baseEloOverride ?? baseElos[canonicalId] ?? baseElos[nation.id] ?? nation.elo;
  if (year >= 2026) {
    return clampElo(baseElo);
  }

  const anchor = getHistoricalEraTargetElo(canonicalId, year);
  if (anchor !== null) {
    return clampElo(anchor);
  }

  // Smooth historical lag model for non-anchored smaller/newer federations
  let adjusted = baseElo;
  const yearsBefore2026 = Math.max(0, 2026 - year);
  const eraFraction = yearsBefore2026 / 122; // 0 at 2026 -> 1 at 1904

  if (nation.confederation === 'UEFA' || nation.confederation === 'CONMEBOL') {
    adjusted -= eraFraction * (baseElo >= 1650 ? 115 : 155);
  } else if (nation.confederation === 'CONCACAF') {
    adjusted -= eraFraction * 205;
  } else {
    // AFC, CAF, OFC experienced major modern catch-up post-1985
    const preModernFactor = year < 1990 ? ((1990 - year) / 86) : 0;
    adjusted -= eraFraction * 95 + preModernFactor * 165;
  }

  // Newly affiliated federations start lower in their initial 12 years
  const canonicalJoinYear = cachedBaseJoinYears?.[canonicalId] ?? nation.fifaJoinYear;
  const activeYears = year - canonicalJoinYear;
  if (activeYears < 12) {
    const rampPenalty = Math.max(0, (12 - Math.max(-4, activeYears)) / 12) * 85;
    adjusted -= rampPenalty;
  }

  return clampElo(adjusted);
}

/**
 * Idempotently aligns all nations' Elo ratings to the given timeline year
 * using canonical 2026 baselines so changing start year never compounds penalties.
 */
export function calibrateNationsForYear(
  nations: Record<string, Nation>,
  year: number
): void {
  const baseElos = getBaseEloLookup();
  for (const [id, nat] of Object.entries(nations)) {
    nat.elo = getCalibratedEloForYear(nat, year, baseElos[id] ?? nat.elo);
  }
}

/**
 * Applies a small pre-tournament / start-of-save form swing so each new or opened
 * save has natural variation around the start-of-year Elo baseline.
 */
export function applyStartSaveEloSwing(
  nations: Record<string, Nation>,
  maxSwing = 12
): void {
  if (maxSwing <= 0) return;
  for (const nat of Object.values(nations)) {
    // Triangular distribution around 0 (most swings within ±3..±8, max ±maxSwing)
    const swing = Math.round((((Math.random() + Math.random()) / 2) * 2 - 1) * maxSwing);
    nat.elo = clampElo(nat.elo + swing);
  }
}

/**
 * Applies annual generational Elo mean-reversion, dynasty fatigue above 1950,
 * structural equilibrium + historical era strength gravity (up to 2026),
 * and cyclical golden-generation / post-golden rebuild waves so strong teams
 * never snowball infinitely while realistic footballing hierarchy persists.
 */
export function applyAnnualEloDrift(
  nations: Record<string, Nation>,
  year: number,
  settings: SimSettings,
  saveStartYear?: number
): { updatedNations: Record<string, Nation>; headlineShifts: string[] } {
  if (settings.eloMeanReversion === false) {
    return { updatedNations: nations, headlineShifts: [] };
  }

  const driftIntensity = Math.max(0, Math.min(1, (settings.strengthDriftRate ?? 45) / 100));
  if (driftIntensity <= 0.01) {
    return { updatedNations: nations, headlineShifts: [] };
  }

  const baseElos = getBaseEloLookup();
  const histAdherence = 1 - Math.max(0, Math.min(1, (settings.historicalDrift ?? 35) / 100));
  const yearsElapsed = saveStartYear !== undefined ? Math.max(0, year - saveStartYear) : 0;
  // Decay historical CSV gravity over time so long alternate timelines can diverge naturally
  const divergenceFade = saveStartYear !== undefined ? Math.max(0.1, 1 - yearsElapsed / 18) : 1;
  const histPullWeight = histAdherence * (0.35 + 0.65 * driftIntensity) * divergenceFade;

  const updatedNations: Record<string, Nation> = {};
  const headlineShifts: string[] = [];

  for (const [id, nat] of Object.entries(nations)) {
    if (!nat.active) {
      updatedNations[id] = nat;
      continue;
    }

    let delta = 0;
    const elo = nat.elo;
    const rawBase = baseElos[id] ?? 1550;
    const futureEquilibrium = Math.min(1935, rawBase);

    // 1. Linear bounded annual drift toward historical era anchor (up to 2026) or post-2026 equilibrium
    const eraTarget = year <= 2026 ? getHistoricalEraTargetElo(id, year) : null;
    if (eraTarget !== null && histPullWeight > 0.01) {
      const diff = eraTarget - elo;
      const maxStep = 6 + 14 * histPullWeight;
      delta += Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
    } else {
      const diff = futureEquilibrium - elo;
      const maxStep = 3 + 7 * driftIntensity;
      delta += Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
    }

    // 2. Gentle linear dynasty fatigue above 2020 Elo (no exponential decay)
    if (elo > 2020) {
      delta -= Math.min(6, Math.round(2 + 4 * driftIntensity));
    }

    // 3. Smooth annual generational cycle wave
    const jitterAmp = 3 + 7 * driftIntensity;
    delta += (Math.random() * 2 - 1) * jitterAmp;

    // 4. Occasional Golden Generation surge or Post-Golden Rebuild dip
    const eventRoll = Math.random();
    if (eventRoll < 0.014 * driftIntensity) {
      if (elo >= 1940 || (elo >= 1860 && Math.random() < 0.48)) {
        const dip = 16 + Math.round(Math.random() * 20);
        delta -= dip;
        if (headlineShifts.length < 2) {
          headlineShifts.push(`${nat.name} enter a generational rebuild (-${dip} Elo).`);
        }
      } else if (elo >= 1640 && elo < 1930 && rawBase >= 1640) {
        const boost = 16 + Math.round(Math.random() * 20);
        delta += boost;
        if (headlineShifts.length < 2) {
          headlineShifts.push(`${nat.name} spark a new Golden Generation (+${boost} Elo).`);
        }
      }
    }

    const nextTempBoost = Math.max(0, Math.round(((nat.tempPrestigeBoost ?? 0) - 1) * 10) / 10);
    updatedNations[id] = {
      ...nat,
      elo: clampElo(elo + delta),
      tempPrestigeBoost: nextTempBoost > 0 ? nextTempBoost : undefined,
    };
  }

  return { updatedNations, headlineShifts };
}
