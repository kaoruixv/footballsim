import { openingElo2027 } from './elo2027';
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
    // Columns: id, name, confederation, followed by the epoch Elo numbers
    const nums = cols.slice(3, 3 + EPOCH_YEARS.length).map((v) => Number(v.trim()));
    if (nums.length === EPOCH_YEARS.length && nums.every((n) => Number.isFinite(n))) {
      anchors[id] = nums;
    }
  }
  return anchors;
}

/** Original era estimates, with independently checked corrections documented in docs/historical-elo.md. */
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

// Extra dated anchors preserve short-lived peaks between the regular World Cup epochs.
// Dates and sources are in docs/historical-elo.md; these are era-strength estimates,
// not a day-by-day reconstruction or a strictly pre-match forecasting dataset.
const ADDITIONAL_ERA_ANCHORS: Record<string, readonly (readonly [number, number])[]> = {
  poland: [[1975, 2082], [1977, 1913]],
  chile: [[2015,1975], [2016,2041], [2019,1810]],
  ecuador: [[2016,1884]],
  mexico: [[2016,1906]],
  estonia: [[2012,1533], [2016,1500]],
  latvia: [[2012,1545], [2016,1480]],
  lithuania: [[2012,1510], [2016,1455]],
};

export function getHistoricalEraTargetElo(nationId: string, year: number): number | null {
  if (year > 2026) return null;
  const canonicalId = ELO_LINEAGE_MAP[nationId] ?? nationId;
  const arr = HISTORICAL_ERA_ANCHORS[canonicalId];
  if (!arr || arr.length !== EPOCH_YEARS.length) return null;

  const extra = ADDITIONAL_ERA_ANCHORS[canonicalId] ?? [];
  if (year <= EPOCH_YEARS[0]) return arr[0];
  if (year >= EPOCH_YEARS[EPOCH_YEARS.length - 1]) return arr[arr.length - 1];

  // Find the nearest bracketing anchors, including nation-specific annual anchors.
  let lowerYear: number = EPOCH_YEARS[0], upperYear: number = EPOCH_YEARS[EPOCH_YEARS.length - 1];
  let lowerElo = arr[0], upperElo = arr[arr.length - 1];
  for (let i = 0; i < EPOCH_YEARS.length; i++) {
    const y = EPOCH_YEARS[i];
    if (y <= year && y >= lowerYear) { lowerYear = y; lowerElo = arr[i]; }
    if (y >= year && y <= upperYear) { upperYear = y; upperElo = arr[i]; }
  }
  for (const [y, elo] of extra) {
    if (y <= year && y >= lowerYear) { lowerYear = y; lowerElo = elo; }
    if (y >= year && y <= upperYear) { upperYear = y; upperElo = elo; }
  }
  if (lowerYear === upperYear) return lowerElo;
  return lowerElo + (upperElo - lowerElo) * (year - lowerYear) / (upperYear - lowerYear);
}

/**
 * Computes a nation's historically calibrated Elo rating for a specific start/target year
 * using canonical 2026 base Elo (when passed via baseEloOverride) + historical-era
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
  if (year >= 2027 && Object.hasOwn(openingElo2027, nation.id)) {
    // Preserve the central scale and compress only the tails. A hard clamp
    // would give 18 different associations the same opening strength.
    const raw = openingElo2027[nation.id];
    return clampElo(raw < 1100 ? 1100 + (raw - 1100) * 0.4 :
      raw > 2100 ? 2100 + (raw - 2100) * 0.6 : raw);
  }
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
 * using fixed baselines so changing start year never compounds penalties.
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
 * Applies a small pre-tournament / start-of-save form swing so each new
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
 * Stabilize extreme departures from a nation's era strength without resetting
 * successful alternate timelines to recorded history. The protected band gets
 * wider beyond the historical database rather than forcing exact future ranks.
 */
export function getAnnualEloPullback(elo: number, target: number, year: number, intensity: number): number {
  const strength = Math.max(0, Math.min(1, intensity));
  const buffer = 115 - 50 * strength + Math.min(75, Math.max(0, year - 2026) * 1.5);
  const difference = target - elo;
  const excess = Math.max(0, Math.abs(difference) - buffer);
  // Beyond recorded seasons the same baseline gets progressively less predictive.
  const anchorWeight = Math.max(0.2, 2 ** (-Math.max(0, year - 2026) / 25));
  const pull = anchorWeight * Math.min(35 * strength, strength * (Math.abs(difference) * 0.05 + excess * 0.25));
  return pull === 0 ? 0 : Math.sign(difference) * pull;
}

/** Applies enduring annual strength reversion and mild generational changes.
 * Anti-snowball remains optional, and the drift slider controls its intensity.
 */
export function applyAnnualEloDrift(
  nations: Record<string, Nation>,
  year: number,
  settings: SimSettings,
  _saveStartYear?: number
): { updatedNations: Record<string, Nation>; headlineShifts: string[] } {
  if (settings.eloMeanReversion === false) {
    return { updatedNations: nations, headlineShifts: [] };
  }

  const driftIntensity = Math.max(0, Math.min(1, (settings.strengthDriftRate ?? 60) / 100));
  if (driftIntensity <= 0.01) {
    return { updatedNations: nations, headlineShifts: [] };
  }

  const baseElos = getBaseEloLookup();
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

    // 1. Sustained era-aware pullback outside the protected strength band.
    // Host-election drift is unrelated to team development. Use the dedicated
    // annual strength slider instead, and keep the pullback alive in old saves.
    const eraTarget = getCalibratedEloForYear(nat, year);
    const priorEraTarget = getCalibratedEloForYear(nat, year - 1);
    // Follow a portion of the historical generation trend itself, rather than
    // lagging behind a moving target until the deviation leaves the protected band.
    const trend = Math.max(-35,Math.min(35,(eraTarget-priorEraTarget)*driftIntensity));
    delta += trend + getAnnualEloPullback(elo + trend, eraTarget, year, driftIntensity);

    // 2. Soft boundary damping (prevents runaway top-end inflation or bottom-end collapse)
    if (elo > 2010) {
      delta -= Math.min(5, Math.round(1.5 + (elo - 2010) / 45 + 2 * driftIntensity));
    } else if (elo < 920) {
      delta += Math.min(4, Math.round(1 + (920 - elo) / 55));
    }

    // 3. Mild annual generational cycle wave
    const jitterAmp = 2 + 4.5 * driftIntensity;
    delta += (Math.random() * 2 - 1) * jitterAmp;

    // 4. Occasional Golden Generation surge or Post-Golden Rebuild dip
    const eventRoll = Math.random();
    if (eventRoll < 0.011 * driftIntensity) {
      if (elo >= 1940 || (elo >= 1860 && Math.random() < 0.48)) {
        const dip = 12 + Math.round(Math.random() * 12);
        delta -= dip;
        if (headlineShifts.length < 2) {
          headlineShifts.push(`${nat.name} enter a generational rebuild (-${dip} Elo).`);
        }
      } else if (elo >= 1640 && elo < 1930 && rawBase >= 1640) {
        const boost = 12 + Math.round(Math.random() * 12);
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
