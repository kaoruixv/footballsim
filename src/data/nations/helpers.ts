import { CompetitionType, Confederation, NamePoolId, Nation } from '../../types';

export function getNationDisplayName(
  nation: Pick<Nation, 'id' | 'name'> | undefined | null,
  year?: number
): string {
  if (!nation) return '';
  if (nation.id === 'china' && year !== undefined) return year < 1949 ? 'China' : 'China PR';
  if (nation.id === 'turkey' && year !== undefined) {
    return year >= 2022 ? 'Türkiye' : 'Turkey';
  }
  return nation.name;
}

export function syncEraNationNames(
  nations: Record<string, Nation>,
  year: number
): void {
  if (nations.china) nations.china = {...nations.china, name:getNationDisplayName(nations.china,year)};
  if (nations['turkey']) {
    const targetName = year >= 2022 ? 'Türkiye' : 'Turkey';
    if (nations['turkey'].name !== targetName) {
      nations['turkey'] = { ...nations['turkey'], name: targetName };
    }
  }
}

export const emptyTitles = (): Record<CompetitionType, number> => ({
  WORLD_CUP: 0,
  EUROS: 0,
  COPA_AMERICA: 0,
  GOLD_CUP: 0,
  AFCON: 0,
  ASIAN_CUP: 0,
  OFC_CUP: 0,
  NATIONS_LEAGUE: 0,
  CONFED_CUP: 0,
  FINALISSIMA: 0,
  OLYMPICS: 0,
  BRITISH_HOME: 0,
  ARAB_CUP: 0,
  EAFF_CUP: 0,
  BALTIC_CUP: 0,
  AFF_CUP: 0,
  GULF_CUP: 0,
  COSAFA_CUP: 0,
  CECAFA_CUP: 0,
  CUSTOM: 0,
  // Old saves omit titles for competitions not yet introduced.
} as Record<CompetitionType, number>);

export function mkNation(
  id: string,
  name: string,
  code: string,
  flag: string,
  confederation: Confederation,
  elo: number,
  fifaJoinYear: number,
  namePool: NamePoolId,
  colors: [string, string],
  opts?: Partial<Nation>
): Nation {
  return {
    id,
    name,
    code,
    flag,
    confederation,
    elo,
    fifaJoinYear,
    namePool,
    colors,
    attackBias: opts?.attackBias ?? 0,
    defenseBias: opts?.defenseBias ?? 0,
    active: opts?.active ?? false,
    titles: emptyTitles(),
    isHistorical: opts?.isHistorical ?? false,
    optionalHistorical: opts?.optionalHistorical ?? false,
    constituentIds: opts?.constituentIds,
    foundedYear: opts?.foundedYear,
    dissolvedYear: opts?.dissolvedYear,
    note: opts?.note,
  };
}
