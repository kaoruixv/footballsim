import { Nation, SimSettings } from '../types';
import { createBaseNations } from './nations';

export function clampElo(elo: number): number {
  return Math.max(1080, Math.min(2150, Math.round(elo)));
}

let cachedBaseElos: Record<string, number> | null = null;
let cachedBaseJoinYears: Record<string, number> | null = null;
function getBaseEloLookup(): Record<string, number> {
  if (!cachedBaseElos) {
    const base = createBaseNations();
    cachedBaseElos = {};
    cachedBaseJoinYears = {};
    for (const [id, nat] of Object.entries(base)) {
      cachedBaseElos[id] = nat.elo;
      cachedBaseJoinYears[id] = nat.fifaJoinYear;
    }
  }
  return cachedBaseElos;
}

export const EPOCH_YEARS = [
  1904, 1914, 1924, 1930, 1938, 1950, 1954, 1962, 1970, 1974, 1978,
  1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026,
] as const;

/**
 * Historical World Football Elo trajectories across 22 World Cup / historical epochs:
 * [1904, 1914, 1924, 1930, 1938, 1950, 1954, 1962, 1970, 1974, 1978,
 *  1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026]
 */
export const HISTORICAL_ERA_ANCHORS: Record<string, readonly number[]> = {
  // === UEFA ===
  england: [2015, 2005, 1975, 1955, 1985, 1945, 1935, 1945, 1995, 1935, 1925, 1930, 1950, 1890, 1945, 1965, 1965, 1945, 1925, 1960, 1985, 1990],
  great_britain: [2025, 2015, 1985, 1965, 1990, 1955, 1945, 1955, 2000, 1945, 1935, 1940, 1960, 1905, 1955, 1970, 1975, 1955, 1935, 1970, 1995, 2000],
  scotland: [1965, 1955, 1920, 1890, 1885, 1845, 1825, 1845, 1840, 1855, 1855, 1835, 1835, 1795, 1805, 1735, 1775, 1760, 1755, 1765, 1785, 1785],
  wales: [1805, 1815, 1810, 1795, 1795, 1795, 1810, 1785, 1735, 1755, 1765, 1760, 1755, 1745, 1705, 1765, 1730, 1715, 1810, 1810, 1775, 1775],
  ireland_united: [1725, 1775, 1735, 1720, 1710, 1700, 1690, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680, 1680],
  n_ireland: [1705, 1745, 1735, 1745, 1740, 1755, 1795, 1805, 1765, 1765, 1785, 1825, 1745, 1725, 1695, 1685, 1725, 1710, 1715, 1755, 1680, 1660],
  ireland: [1665, 1695, 1725, 1740, 1755, 1755, 1760, 1765, 1755, 1765, 1775, 1825, 1885, 1885, 1850, 1865, 1820, 1820, 1795, 1770, 1725, 1710],
  austria: [1885, 1915, 1920, 1925, 1955, 1920, 1930, 1855, 1785, 1795, 1840, 1790, 1780, 1775, 1790, 1735, 1725, 1750, 1795, 1825, 1815, 1855],
  hungary: [1870, 1905, 1910, 1885, 1965, 2005, 2085, 1945, 1875, 1845, 1830, 1795, 1735, 1695, 1685, 1675, 1680, 1720, 1745, 1755, 1805, 1805],
  italy: [1640, 1705, 1835, 1940, 2055, 1925, 1905, 1925, 1990, 1940, 1965, 1935, 1995, 2005, 1975, 1980, 2045, 1915, 1915, 1900, 1945, 1945],
  germany: [1635, 1690, 1785, 1860, 1925, 1920, 1975, 1940, 1985, 2045, 2010, 1985, 2040, 2015, 1965, 1965, 1990, 2015, 2085, 1950, 1945, 1980],
  west_germany: [1635, 1690, 1785, 1860, 1925, 1920, 1975, 1940, 1985, 2045, 2010, 1985, 2040, 2015, 1965, 1965, 1965, 1965, 1965, 1965, 1965, 1965],
  east_germany: [1580, 1620, 1660, 1690, 1715, 1725, 1745, 1780, 1815, 1855, 1835, 1815, 1805, 1780, 1760, 1760, 1760, 1760, 1760, 1760, 1760, 1760],
  saarland: [1480, 1490, 1500, 1510, 1515, 1525, 1545, 1520, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510, 1510],
  france: [1545, 1585, 1710, 1775, 1835, 1845, 1865, 1845, 1755, 1785, 1845, 2005, 1875, 1880, 2045, 2015, 2020, 1835, 1965, 2050, 2045, 2040],
  spain: [1590, 1660, 1855, 1905, 1895, 1885, 1865, 1885, 1850, 1855, 1875, 1905, 1915, 1945, 1950, 1970, 1955, 2095, 1970, 1985, 1985, 2045],
  netherlands: [1765, 1835, 1825, 1755, 1775, 1735, 1765, 1785, 1845, 2025, 2020, 1915, 1965, 1960, 1985, 1955, 1970, 2035, 2010, 1895, 1980, 1970],
  belgium: [1770, 1810, 1835, 1755, 1785, 1795, 1805, 1815, 1845, 1840, 1835, 1905, 1895, 1875, 1840, 1845, 1795, 1780, 1935, 2020, 1950, 1920],
  switzerland: [1615, 1660, 1835, 1785, 1865, 1820, 1825, 1775, 1765, 1760, 1745, 1750, 1765, 1845, 1795, 1805, 1855, 1835, 1865, 1885, 1895, 1875],
  sweden: [1595, 1665, 1825, 1775, 1845, 1915, 1910, 1865, 1850, 1885, 1835, 1820, 1835, 1935, 1865, 1875, 1865, 1825, 1815, 1855, 1820, 1815],
  denmark: [1845, 1880, 1845, 1795, 1785, 1785, 1775, 1785, 1745, 1765, 1775, 1915, 1865, 1905, 1875, 1895, 1875, 1845, 1825, 1875, 1910, 1885],
  norway: [1450, 1485, 1710, 1745, 1830, 1755, 1735, 1720, 1715, 1705, 1725, 1765, 1780, 1875, 1885, 1835, 1810, 1815, 1775, 1795, 1820, 1845],
  bohemia: [1730, 1735, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750, 1750],
  czechoslovakia: [1730, 1760, 1860, 1880, 1915, 1865, 1860, 1950, 1880, 1885, 1905, 1855, 1895, 1875, 1865, 1865, 1865, 1865, 1865, 1865, 1865, 1865],
  czechia: [1700, 1740, 1820, 1845, 1880, 1845, 1845, 1900, 1850, 1855, 1865, 1845, 1875, 1875, 1915, 1895, 1955, 1845, 1835, 1820, 1835, 1825],
  slovakia: [1590, 1620, 1670, 1700, 1725, 1725, 1725, 1745, 1745, 1755, 1760, 1760, 1765, 1765, 1770, 1765, 1790, 1815, 1785, 1790, 1775, 1790],
  rus_emp: [1480, 1510, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520, 1520],
  ussr: [1480, 1540, 1690, 1790, 1835, 1885, 1920, 1965, 1945, 1920, 1895, 1975, 1925, 1880, 1865, 1865, 1865, 1865, 1865, 1865, 1865, 1865],
  cis: [1480, 1540, 1690, 1790, 1835, 1875, 1900, 1935, 1915, 1895, 1875, 1935, 1900, 1865, 1865, 1865, 1865, 1865, 1865, 1865, 1865, 1865],
  russia: [1480, 1525, 1660, 1740, 1785, 1835, 1865, 1910, 1885, 1875, 1865, 1915, 1890, 1855, 1835, 1835, 1845, 1855, 1840, 1845, 1825, 1825],
  yugoslavia: [1520, 1580, 1720, 1835, 1855, 1905, 1930, 1935, 1890, 1895, 1875, 1875, 1905, 1875, 1865, 1865, 1865, 1865, 1865, 1865, 1865, 1865],
  serbia_montenegro: [1520, 1560, 1680, 1765, 1795, 1835, 1845, 1855, 1835, 1845, 1840, 1845, 1875, 1885, 1910, 1845, 1855, 1825, 1810, 1810, 1810, 1810],
  serbia: [1510, 1550, 1660, 1750, 1780, 1820, 1835, 1845, 1830, 1835, 1830, 1835, 1860, 1860, 1885, 1835, 1845, 1825, 1805, 1825, 1845, 1825],
  croatia: [1510, 1550, 1650, 1740, 1775, 1805, 1820, 1830, 1825, 1835, 1830, 1845, 1860, 1875, 1930, 1870, 1885, 1895, 1905, 1975, 1960, 1945],
  portugal: [1530, 1585, 1690, 1745, 1765, 1785, 1805, 1865, 1855, 1825, 1835, 1845, 1855, 1875, 1880, 1930, 1960, 1945, 1935, 1965, 1970, 1985],
  poland: [1520, 1570, 1715, 1760, 1810, 1770, 1775, 1795, 1845, 1965, 1925, 1865, 1805, 1795, 1790, 1805, 1815, 1780, 1825, 1845, 1825, 1835],
  romania: [1500, 1540, 1675, 1755, 1765, 1765, 1770, 1775, 1790, 1785, 1775, 1835, 1860, 1910, 1885, 1845, 1835, 1785, 1805, 1785, 1760, 1775],
  bulgaria: [1480, 1520, 1615, 1665, 1710, 1725, 1745, 1775, 1790, 1785, 1770, 1805, 1795, 1885, 1795, 1765, 1755, 1725, 1710, 1695, 1675, 1675],
  greece: [1470, 1510, 1595, 1645, 1675, 1680, 1690, 1710, 1725, 1735, 1755, 1755, 1760, 1795, 1775, 1815, 1890, 1845, 1855, 1785, 1795, 1805],
  turkey: [1490, 1530, 1625, 1675, 1705, 1755, 1775, 1745, 1725, 1735, 1735, 1735, 1755, 1795, 1835, 1905, 1855, 1835, 1825, 1815, 1825, 1855],
  ukraine: [1480, 1520, 1640, 1710, 1745, 1775, 1790, 1815, 1805, 1805, 1800, 1830, 1825, 1805, 1825, 1820, 1865, 1835, 1845, 1835, 1845, 1845],
  finland: [1405, 1455, 1545, 1590, 1625, 1605, 1605, 1615, 1630, 1635, 1645, 1665, 1665, 1670, 1685, 1705, 1705, 1690, 1675, 1670, 1685, 1670],
  latvia: [1390, 1435, 1525, 1555, 1585, 1525, 1515, 1510, 1505, 1505, 1505, 1515, 1525, 1545, 1575, 1615, 1575, 1530, 1505, 1495, 1505, 1515],
  estonia: [1380, 1420, 1495, 1520, 1530, 1495, 1490, 1485, 1480, 1480, 1480, 1490, 1500, 1510, 1525, 1535, 1540, 1560, 1535, 1515, 1525, 1535],
  lithuania: [1365, 1405, 1470, 1495, 1510, 1480, 1475, 1475, 1475, 1475, 1475, 1485, 1500, 1525, 1545, 1535, 1530, 1520, 1505, 1495, 1500, 1510],
  luxembourg: [1255, 1275, 1300, 1320, 1335, 1350, 1365, 1415, 1370, 1365, 1360, 1355, 1365, 1385, 1380, 1385, 1395, 1420, 1455, 1510, 1575, 1595],
  albania: [1320, 1350, 1410, 1445, 1475, 1510, 1520, 1545, 1555, 1560, 1565, 1580, 1585, 1595, 1615, 1630, 1645, 1660, 1690, 1685, 1690, 1695],

  // === CONMEBOL ===
  uruguay: [1890, 1935, 2005, 2020, 1920, 1995, 1955, 1900, 1915, 1875, 1865, 1865, 1875, 1855, 1845, 1845, 1865, 1960, 1935, 1965, 1945, 1945],
  argentina: [1875, 1920, 1975, 1990, 1960, 1955, 1955, 1915, 1895, 1915, 2025, 2025, 1965, 1965, 1985, 2000, 1995, 1980, 2025, 1950, 2085, 2075],
  brazil: [1565, 1670, 1815, 1845, 1925, 2015, 1995, 2085, 2075, 2015, 2010, 1995, 1985, 2045, 2035, 2055, 2035, 2015, 2005, 2040, 2035, 1995],
  chile: [1425, 1495, 1655, 1755, 1755, 1775, 1775, 1870, 1810, 1815, 1805, 1795, 1795, 1795, 1815, 1775, 1805, 1895, 1930, 1865, 1795, 1795],
  paraguay: [1440, 1525, 1680, 1755, 1765, 1795, 1795, 1785, 1775, 1785, 1795, 1815, 1815, 1815, 1835, 1835, 1825, 1885, 1795, 1795, 1795, 1810],
  colombia: [1410, 1465, 1560, 1640, 1675, 1705, 1715, 1745, 1745, 1765, 1785, 1815, 1865, 1915, 1875, 1845, 1845, 1835, 1975, 1930, 1895, 1925],
  peru: [1460, 1545, 1665, 1725, 1745, 1760, 1765, 1785, 1845, 1835, 1835, 1785, 1765, 1765, 1775, 1765, 1765, 1765, 1795, 1835, 1815, 1780],
  ecuador: [1370, 1420, 1500, 1575, 1615, 1645, 1655, 1675, 1685, 1700, 1710, 1720, 1745, 1765, 1775, 1805, 1835, 1815, 1825, 1815, 1855, 1860],

  // === CONCACAF ===
  mexico: [1430, 1495, 1610, 1705, 1745, 1755, 1765, 1795, 1815, 1810, 1805, 1865, 1855, 1885, 1885, 1895, 1895, 1885, 1885, 1875, 1855, 1855],
  usa: [1440, 1485, 1640, 1755, 1725, 1745, 1700, 1675, 1665, 1675, 1685, 1715, 1755, 1815, 1815, 1855, 1845, 1865, 1865, 1795, 1855, 1845],
  canada: [1410, 1445, 1550, 1625, 1635, 1630, 1630, 1635, 1645, 1665, 1680, 1715, 1695, 1705, 1700, 1705, 1695, 1705, 1715, 1735, 1805, 1825],
  costa_rica: [1410, 1475, 1585, 1645, 1675, 1705, 1715, 1735, 1735, 1740, 1745, 1755, 1795, 1785, 1795, 1805, 1795, 1790, 1845, 1815, 1785, 1760],

  // === AFC / OFC ===
  japan: [1350, 1395, 1475, 1545, 1575, 1595, 1605, 1625, 1655, 1665, 1675, 1705, 1725, 1765, 1795, 1835, 1835, 1855, 1845, 1855, 1875, 1905],
  south_korea: [1340, 1380, 1450, 1515, 1555, 1625, 1655, 1675, 1705, 1725, 1745, 1775, 1785, 1805, 1815, 1860, 1845, 1845, 1825, 1835, 1855, 1860],
  iran: [1340, 1375, 1440, 1495, 1525, 1585, 1615, 1665, 1735, 1765, 1775, 1765, 1775, 1785, 1805, 1805, 1815, 1815, 1825, 1845, 1845, 1845],
  australia: [1420, 1480, 1575, 1630, 1655, 1675, 1685, 1695, 1715, 1745, 1745, 1765, 1775, 1795, 1805, 1815, 1845, 1835, 1815, 1815, 1835, 1840],
  saudi_arabia: [1320, 1345, 1390, 1440, 1475, 1515, 1540, 1575, 1615, 1645, 1675, 1720, 1735, 1785, 1765, 1745, 1745, 1735, 1725, 1735, 1755, 1755],
  dutch_east_indies: [1340, 1375, 1440, 1490, 1510, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495, 1495],

  // === CAF ===
  egypt: [1420, 1495, 1610, 1695, 1720, 1735, 1745, 1765, 1755, 1765, 1775, 1795, 1805, 1795, 1805, 1795, 1835, 1855, 1815, 1815, 1815, 1810],
  nigeria: [1340, 1370, 1430, 1485, 1520, 1565, 1595, 1635, 1695, 1725, 1755, 1785, 1805, 1845, 1835, 1825, 1825, 1805, 1815, 1795, 1795, 1795],
  cameroon: [1330, 1360, 1420, 1475, 1510, 1555, 1580, 1625, 1685, 1720, 1745, 1795, 1835, 1815, 1815, 1845, 1815, 1795, 1775, 1765, 1775, 1765],
  morocco: [1350, 1390, 1460, 1515, 1555, 1595, 1625, 1665, 1725, 1745, 1765, 1805, 1785, 1795, 1815, 1785, 1785, 1770, 1775, 1815, 1905, 1895],
  senegal: [1320, 1350, 1410, 1465, 1505, 1545, 1570, 1605, 1645, 1675, 1705, 1725, 1745, 1755, 1765, 1835, 1805, 1775, 1785, 1835, 1865, 1855],
  algeria: [1360, 1400, 1470, 1530, 1570, 1615, 1645, 1685, 1715, 1745, 1775, 1815, 1805, 1765, 1755, 1745, 1745, 1795, 1825, 1795, 1815, 1805],
  ghana: [1340, 1375, 1445, 1510, 1550, 1605, 1645, 1715, 1745, 1755, 1775, 1775, 1785, 1795, 1785, 1775, 1815, 1835, 1815, 1785, 1765, 1765],
  ivory_coast: [1330, 1365, 1430, 1485, 1525, 1565, 1590, 1630, 1675, 1705, 1735, 1755, 1775, 1795, 1785, 1785, 1825, 1835, 1825, 1795, 1805, 1825],
  dr_congo: [1320, 1350, 1400, 1450, 1490, 1530, 1565, 1615, 1665, 1705, 1675, 1650, 1650, 1645, 1645, 1645, 1650, 1660, 1675, 1690, 1700, 1715],
};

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
 * Applies annual generational Elo mean-reversion, dynasty fatigue above 1950,
 * structural equilibrium + historical era strength gravity (up to 2026),
 * and cyclical golden-generation / post-golden rebuild waves so strong teams
 * never snowball infinitely while realistic footballing hierarchy persists.
 */
export function applyAnnualEloDrift(
  nations: Record<string, Nation>,
  year: number,
  settings: SimSettings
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
  const histPullWeight = histAdherence * (0.35 + 0.65 * driftIntensity);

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

    // 1. Structural & Historical Era Equilibrium Gravity
    const eraTarget = year <= 2026 ? getHistoricalEraTargetElo(id, year) : null;
    if (eraTarget !== null && histPullWeight > 0.01) {
      delta += (eraTarget - elo) * (0.07 + 0.14 * histPullWeight);
    } else {
      delta += (futureEquilibrium - elo) * (0.03 + 0.05 * driftIntensity);
    }

    // 2. Anti-Snowball Dynasty Fatigue above elite threshold (~1950 Elo)
    if (elo > 1950) {
      delta -= (elo - 1950) * (0.065 + 0.095 * driftIntensity);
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
