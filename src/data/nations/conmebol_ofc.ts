import { Nation } from '../../types';
import { mkNation } from './helpers';

// All 10 CONMEBOL FIFA member associations
export const CONMEBOL_NATIONS: Nation[] = [
  mkNation('argentina', 'Argentina', 'ARG', '🇦🇷', 'CONMEBOL', 2045, 1912, 'SPANISH', ['#38bdf8', '#f8fafc'], { attackBias: 11, defenseBias: 8 }),
  mkNation('brazil', 'Brazil', 'BRA', '🇧🇷', 'CONMEBOL', 1995, 1923, 'LUSOPHONE', ['#facc15', '#16a34a'], { attackBias: 12 }),
  mkNation('uruguay', 'Uruguay', 'URU', '🇺🇾', 'CONMEBOL', 1920, 1923, 'SPANISH', ['#38bdf8', '#0f172a'], { defenseBias: 7 }),
  mkNation('colombia', 'Colombia', 'COL', '🇨🇴', 'CONMEBOL', 1915, 1936, 'SPANISH', ['#facc15', '#1d4ed8'], { attackBias: 6 }),
  mkNation('ecuador', 'Ecuador', 'ECU', '🇪🇨', 'CONMEBOL', 1850, 1926, 'SPANISH', ['#facc15', '#1d4ed8'], { defenseBias: 6 }),
  mkNation('paraguay', 'Paraguay', 'PAR', '🇵🇾', 'CONMEBOL', 1780, 1925, 'SPANISH', ['#dc2626', '#f8fafc']),
  mkNation('chile', 'Chile', 'CHI', '🇨🇱', 'CONMEBOL', 1775, 1913, 'SPANISH', ['#dc2626', '#1d4ed8']),
  mkNation('venezuela', 'Venezuela', 'VEN', '🇻🇪', 'CONMEBOL', 1760, 1952, 'SPANISH', ['#7f1d1d', '#facc15']),
  mkNation('peru', 'Peru', 'PER', '🇵🇪', 'CONMEBOL', 1755, 1924, 'SPANISH', ['#f8fafc', '#dc2626']),
  mkNation('bolivia', 'Bolivia', 'BOL', '🇧🇴', 'CONMEBOL', 1675, 1926, 'SPANISH', ['#15803d', '#facc15']),
];

// All 11 OFC FIFA member associations (Kiribati & Tuvalu are OFC non-FIFA)
export const OFC_NATIONS: Nation[] = [
  mkNation('new_zealand', 'New Zealand', 'NZL', '🇳🇿', 'OFC', 1715, 1948, 'BRITISH', ['#f8fafc', '#111827']),
  mkNation('tahiti', 'Tahiti', 'TAH', '🇵🇫', 'OFC', 1510, 1990, 'FRENCH', ['#dc2626', '#f8fafc']),
  mkNation('new_caledonia', 'New Caledonia', 'NCL', '🇳🇨', 'OFC', 1500, 2004, 'FRENCH', ['#1d4ed8', '#dc2626']),
  mkNation('fiji', 'Fiji', 'FIJ', '🇫🇯', 'OFC', 1485, 1964, 'PACIFIC_CARIBBEAN', ['#f8fafc', '#38bdf8']),
  mkNation('solomon_islands', 'Solomon Islands', 'SOL', '🇸🇧', 'OFC', 1480, 1988, 'PACIFIC_CARIBBEAN', ['#15803d', '#facc15']),
  mkNation('vanuatu', 'Vanuatu', 'VAN', '🇻🇺', 'OFC', 1445, 1988, 'PACIFIC_CARIBBEAN', ['#dc2626', '#15803d']),
  mkNation('papua_new_guinea', 'Papua New Guinea', 'PNG', '🇵🇬', 'OFC', 1440, 1966, 'PACIFIC_CARIBBEAN', ['#dc2626', '#facc15']),
  mkNation('samoa', 'Samoa', 'SAM', '🇼🇸', 'OFC', 1320, 1986, 'PACIFIC_CARIBBEAN', ['#1d4ed8', '#dc2626']),
  mkNation('american_samoa', 'American Samoa', 'ASA', '🇦🇸', 'OFC', 1275, 1998, 'PACIFIC_CARIBBEAN', ['#1d4ed8', '#dc2626']),
  mkNation('cook_islands', 'Cook Islands', 'COK', '🇨🇰', 'OFC', 1295, 1994, 'PACIFIC_CARIBBEAN', ['#15803d', '#f8fafc']),
  mkNation('tonga', 'Tonga', 'TGA', '🇹🇴', 'OFC', 1280, 1994, 'PACIFIC_CARIBBEAN', ['#dc2626', '#f8fafc']),
];
