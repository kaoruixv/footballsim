import { Nation } from '../types';
import { HISTORICAL_NATIONS } from './nations/historical';
import { UEFA_NATIONS } from './nations/uefa';
import { CAF_NATIONS } from './nations/caf';
import { AFC_NATIONS } from './nations/afc';
import { CONCACAF_NATIONS } from './nations/concacaf';
import { CONMEBOL_NATIONS, OFC_NATIONS } from './nations/conmebol_ofc';

export { emptyTitles, getNationDisplayName, syncEraNationNames } from './nations/helpers';

export const ALL_NATION_LIST: Nation[] = [
  ...HISTORICAL_NATIONS,
  ...UEFA_NATIONS,
  ...CAF_NATIONS,
  ...AFC_NATIONS,
  ...CONCACAF_NATIONS,
  ...CONMEBOL_NATIONS,
  ...OFC_NATIONS,
];

// Club catalogues use present-day association codes, which historical teams can reuse.
const modernAssociations = new Map(ALL_NATION_LIST.filter(n => !n.isHistorical).map(n => [n.code, n]));
export function modernAssociation(code: string | undefined): Nation | undefined {
  return code ? modernAssociations.get(code) : undefined;
}

// Preserve valid catalogue aliases, but never let a stale club catalogue or
// link label choose a defunct national team sharing the modern code.
export function modernAssociationLabel(code: string | undefined, label?: string): string {
  const modern = modernAssociation(code);
  if (modern && (!label || HISTORICAL_NATIONS.some(n => n.code === code && n.name === label))) return modern.name;
  return label ?? modern?.name ?? code ?? 'Unknown';
}

export function createBaseNations(): Record<string, Nation> {
  const map: Record<string, Nation> = {};
  for (const nation of ALL_NATION_LIST) {
    map[nation.id] = {
      ...nation,
      titles: { ...nation.titles },
      constituentIds: nation.constituentIds ? [...nation.constituentIds] : undefined,
    };
  }
  return map;
}
