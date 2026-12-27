import { CompetitionType } from '../types';

export type HistoricalHostEntry = string | string[];

// Real historical hosts by (CompetitionType, year), including co-hosted tournaments
export const HISTORICAL_HOSTS: Partial<Record<CompetitionType, Record<number, HistoricalHostEntry>>> = {
  WORLD_CUP: {
    1930: 'uruguay',
    1934: 'italy',
    1938: 'france',
    1950: 'brazil',
    1954: 'switzerland',
    1958: 'sweden',
    1962: 'chile',
    1966: 'england',
    1970: 'mexico',
    1974: 'west_germany',
    1978: 'argentina',
    1982: 'spain',
    1986: 'mexico',
    1990: 'italy',
    1994: 'usa',
    1998: 'france',
    2002: ['south_korea', 'japan'],
    2006: 'germany',
    2010: 'south_africa',
    2014: 'brazil',
    2018: 'russia',
    2022: 'qatar',
    2026: ['usa', 'canada', 'mexico'],
    2030: ['spain', 'portugal', 'morocco'],
    2034: 'saudi_arabia',
  },
  EUROS: {
    1960: 'france',
    1964: 'spain',
    1968: 'italy',
    1972: 'belgium',
    1976: 'yugoslavia',
    1980: 'italy',
    1984: 'france',
    1988: 'west_germany',
    1992: 'sweden',
    1996: 'england',
    2000: ['belgium', 'netherlands'],
    2004: 'portugal',
    2008: ['austria', 'switzerland'],
    2012: ['poland', 'ukraine'],
    2016: 'france',
    2020: 'england',
    2024: 'germany',
    2028: ['england', 'scotland', 'wales', 'ireland'],
    2032: ['italy', 'turkey'],
  },
  COPA_AMERICA: {
    1916: 'argentina',
    1917: 'uruguay',
    1919: 'brazil',
    1920: 'chile',
    1921: 'argentina',
    1922: 'brazil',
    1923: 'uruguay',
    1924: 'uruguay',
    1925: 'argentina',
    1926: 'chile',
    1927: 'peru',
    1929: 'argentina',
    1935: 'peru',
    1937: 'argentina',
    1939: 'peru',
    1941: 'chile',
    1942: 'uruguay',
    1945: 'chile',
    1946: 'argentina',
    1947: 'ecuador',
    1949: 'brazil',
    1953: 'peru',
    1955: 'chile',
    1956: 'uruguay',
    1957: 'peru',
    1959: 'argentina',
    1963: 'bolivia',
    1967: 'uruguay',
    1987: 'argentina',
    1989: 'brazil',
    1991: 'chile',
    1993: 'ecuador',
    1995: 'uruguay',
    1997: 'bolivia',
    1999: 'paraguay',
    2001: 'colombia',
    2004: 'peru',
    2007: 'venezuela',
    2011: 'argentina',
    2015: 'chile',
    2016: 'usa',
    2019: 'brazil',
    2021: 'brazil',
    2024: 'usa',
  },
  AFCON: {
    1957: 'sudan',
    1959: 'uar',
    1962: 'ethiopia',
    1963: 'ghana',
    1965: 'tunisia',
    1968: 'ethiopia',
    1970: 'sudan',
    1972: 'cameroon',
    1974: 'egypt',
    1976: 'ethiopia',
    1978: 'ghana',
    1980: 'nigeria',
    1982: 'libya',
    1984: 'ivory_coast',
    1986: 'egypt',
    1988: 'morocco',
    1990: 'algeria',
    1992: 'senegal',
    1994: 'tunisia',
    1996: 'south_africa',
    1998: 'burkina_faso',
    2000: ['ghana', 'nigeria'],
    2002: 'mali',
    2004: 'tunisia',
    2006: 'egypt',
    2008: 'ghana',
    2010: 'angola',
    2012: ['gabon', 'equatorial_guinea'],
    2013: 'south_africa',
    2015: 'equatorial_guinea',
    2017: 'gabon',
    2019: 'egypt',
    2021: 'cameroon',
    2023: 'ivory_coast',
    2025: 'morocco',
    2027: ['kenya', 'tanzania', 'uganda'],
  },
  ASIAN_CUP: {
    1956: 'hong_kong',
    1960: 'south_korea',
    1964: 'israel',
    1968: 'iran',
    1972: 'thailand',
    1976: 'iran',
    1980: 'kuwait',
    1984: 'singapore',
    1988: 'qatar',
    1992: 'japan',
    1996: 'uae',
    2000: 'lebanon',
    2004: 'china',
    2007: ['indonesia', 'malaysia', 'thailand', 'vietnam'],
    2011: 'qatar',
    2015: 'australia',
    2019: 'uae',
    2023: 'qatar',
    2027: 'saudi_arabia',
  },
  OLYMPICS: {
    1904: 'usa',
    1908: 'great_britain',
    1912: 'sweden',
    1920: 'belgium',
    1924: 'france',
    1928: 'netherlands',
    1936: 'germany',
    1948: 'great_britain',
    1952: 'finland',
    1956: 'australia',
    1960: 'italy',
    1964: 'japan',
    1968: 'mexico',
    1972: 'west_germany',
    1976: 'canada',
    1980: 'ussr',
    1984: 'usa',
    1988: 'south_korea',
    1992: 'spain',
    1996: 'usa',
    2000: 'australia',
    2004: 'greece',
    2008: 'china',
    2012: 'great_britain',
    2016: 'brazil',
    2020: 'japan',
    2024: 'france',
    2028: 'usa',
  },
  GOLD_CUP: {
    1991: 'usa',
    1993: ['usa', 'mexico'],
    1996: 'usa',
    1998: 'usa',
    2000: 'usa',
    2002: 'usa',
    2003: ['usa', 'mexico'],
    2005: 'usa',
    2007: 'usa',
    2009: 'usa',
    2011: 'usa',
    2013: 'usa',
    2015: ['usa', 'canada'],
    2017: 'usa',
    2019: ['usa', 'costa_rica', 'jamaica'],
    2021: 'usa',
    2023: ['usa', 'canada'],
    2025: ['usa', 'canada'],
  },
  OFC_CUP: {
    1973: 'new_zealand',
    1980: 'new_caledonia',
    1998: 'australia',
    2000: 'tahiti',
    2002: 'new_zealand',
    2004: 'australia',
    2008: 'new_zealand',
    2012: 'solomon_islands',
    2016: 'papua_new_guinea',
    2024: ['fiji', 'vanuatu'],
  },
  ARAB_CUP: {
    1963: 'lebanon',
    1964: 'kuwait',
    1966: 'iraq',
    1985: 'saudi_arabia',
    1988: 'jordan',
    1992: 'syria',
    1998: 'qatar',
    2002: 'kuwait',
    2012: 'saudi_arabia',
    2021: 'qatar',
    2025: 'qatar',
  },
  EAFF_CUP: {
    2003: 'japan',
    2005: 'south_korea',
    2008: 'china',
    2010: 'japan',
    2013: 'south_korea',
    2015: 'china',
    2017: 'japan',
    2019: 'south_korea',
    2022: 'japan',
    2025: 'south_korea',
  },
  BALTIC_CUP: {
    1928: 'estonia',
    1929: 'latvia',
    1930: 'lithuania',
    1938: 'estonia',
    1991: 'lithuania',
    2008: 'latvia',
    2012: 'estonia',
    2014: 'latvia',
    2016: 'lithuania',
    2018: 'estonia',
    2020: 'estonia',
    2022: 'latvia',
    2024: 'estonia',
  },
  AFF_CUP: {
    1996: 'singapore',
    1998: 'vietnam',
    2000: 'thailand',
    2002: ['indonesia', 'singapore'],
    2004: ['malaysia', 'vietnam'],
    2007: ['singapore', 'thailand'],
    2008: ['indonesia', 'thailand'],
    2010: ['indonesia', 'vietnam'],
    2012: ['malaysia', 'thailand'],
    2014: ['singapore', 'vietnam'],
    2016: ['myanmar', 'philippines'],
    2020: 'singapore',
  },
  GULF_CUP: {
    1970: 'bahrain',
    1972: 'saudi_arabia',
    1974: 'kuwait',
    1976: 'qatar',
    1979: 'iraq',
    1982: 'uae',
    1984: 'oman',
    1986: 'bahrain',
    1988: 'saudi_arabia',
    1990: 'kuwait',
    1992: 'qatar',
    1994: 'uae',
    1996: 'oman',
    1998: 'bahrain',
    2002: 'saudi_arabia',
    2003: 'kuwait',
    2004: 'qatar',
    2007: 'uae',
    2009: 'oman',
    2010: 'yemen',
    2013: 'bahrain',
    2014: 'saudi_arabia',
    2017: 'kuwait',
    2019: 'qatar',
    2023: 'iraq',
    2024: 'kuwait',
  },
  COSAFA_CUP: {
    2000: 'south_africa',
    2008: 'south_africa',
    2016: 'namibia',
    2021: 'south_africa',
    2023: 'south_africa',
    2024: 'south_africa',
  },
  CECAFA_CUP: {
    1973: 'uganda',
    1985: 'zimbabwe',
    1995: 'uganda',
    2005: 'rwanda',
    2013: 'kenya',
    2015: 'ethiopia',
    2019: 'uganda',
  },
};

export function getHistoricalHostIds(
  competition: CompetitionType,
  year: number,
  nations: Record<string, { active: boolean }>
): string[] {
  const exact = HISTORICAL_HOSTS[competition]?.[year];
  if (!exact) return [];
  const rawList = Array.isArray(exact) ? exact : [exact];
  const resolved: string[] = [];
  for (const id of rawList) {
    if (
      competition === 'OLYMPICS' &&
      (id === 'great_britain' || id === 'england') &&
      (nations['great_britain']?.active ||
        nations['england']?.active ||
        nations['scotland']?.active ||
        nations['wales']?.active ||
        nations['n_ireland']?.active)
    ) {
      resolved.push('great_britain');
      continue;
    }
    // The early South American Championship admitted these hosts before FIFA affiliation,
    // matching the regional eligibility exception in getEligibleNations.
    if (nations[id]?.active || (nations[id] && competition==='COPA_AMERICA' && year<=1922)) {
      resolved.push(id);
      continue;
    }
    if (id === 'west_germany' && !nations['west_germany']?.active && nations['germany']?.active) {
      resolved.push('germany');
      continue;
    }
    if (id === 'uar' && !nations['uar']?.active && nations['egypt']?.active) {
      resolved.push('egypt');
    }
  }
  return [...new Set(resolved)];
}

export function getHistoricalHostId(
  competition: CompetitionType,
  year: number,
  nations: Record<string, { active: boolean }>
): string | undefined {
  return getHistoricalHostIds(competition, year, nations)[0];
}

// Annual timelines begin on January 1. The September 2023 CAF award is
// already part of history in a 2024-or-later start, not a new election.
// https://www.cafonline.com/en/news/tanzania-uganda-kenya-to-host-2027-totalenergies-caf-africa-cup-of-nations/
export function awardedHostIds(competition: CompetitionType, year: number,
  startYear: number | undefined, nations: Record<string, { active: boolean }>): string[] {
  if (competition === 'WORLD_CUP' && year === 2026 && (startYear ?? 2026) >= 2019) {
    const ids = getHistoricalHostIds(competition, year, nations);
    return ids.length === 3 ? ids : [];
  }
  if (competition !== 'AFCON' || year !== 2027 || (startYear ?? 0) < 2024) return [];
  const ids = getHistoricalHostIds(competition, year, nations);
  return ids.length === 3 ? ids : [];
}
