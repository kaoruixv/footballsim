import type { CompetitionType } from '../types';

export function wartimeCancellation(type: CompetitionType, year: number, disabled = false): boolean {
  if (disabled) return false;
  return (type === 'WORLD_CUP' && (year === 1942 || year === 1946))
    || (type === 'OLYMPICS' && (year === 1940 || year === 1944))
    || (type === 'BRITISH_HOME' && year >= 1940 && year <= 1945);
}

// Full calendar years without an independent senior side in the wartime model.
const absences: Record<string, [number, number]> = {
  austria: [1939, 1944], czechoslovakia: [1939, 1945], poland: [1940, 1946],
  norway: [1941, 1944], netherlands: [1941, 1945], belgium: [1941, 1943],
  yugoslavia: [1941, 1945], greece: [1941, 1945],
};

export function wartimeAbsence(id: string, year: number, disabled = false): boolean {
  if (id === 'germany' && year >= 1945 && year < 1949) return true;
  if (id === 'east_germany' && year >= 1949 && year < 1952) return true;
  if (['west_germany','saarland'].includes(id) && year === 1949) return true;
  const range = absences[id];
  return !disabled && Boolean(range && year >= range[0] && year <= range[1]);
}
