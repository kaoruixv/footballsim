import overseasParts from '../data/boundaries/overseas.json';
import dividedYemen from '../data/boundaries/yemen.json';
import periodLand from '../data/boundaries/periodLand.json';
import seams from '../data/boundaries/interwarSeams.json';
import preBalkanWars from '../data/boundaries/balkans1900.json';
import postBalkanWars from '../data/boundaries/balkans1914.json';
import { MASTER_HISTORICAL_EVENTS } from '../engine/worldBuilder';
import earlyInterwar from '../data/boundaries/1920.json';
import historicAsia from '../data/boundaries/asia.json';
import { mapPins } from '../data/mapPins';
import homeNations from '../data/boundaries/britain.json';
import imperialEurope from '../data/boundaries/1914.json';
import interwarEurope from '../data/boundaries/1930.json';
import dividedGermany from '../data/boundaries/1960.json';
import { wartimeAbsence } from '../engine/wartime';
import React, { useMemo, useRef, useState } from 'react';
import {
  Compass,
  GitMerge,
  Globe2,
  MousePointerClick,
  PlusCircle,
  RotateCcw,
  Search,
  Trophy,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature, merge } from 'topojson-client';
import worldAtlasRaw from 'world-atlas/countries-50m.json';
import {
  CompetitionType,
  Confederation,
  Nation,
  TimelineState,
  Tournament,
} from '../types';
import { knownNationLocation } from '../data/geography';
import {
  COMPETITION_META, computeGroupStandings, isSingleTableTournament,
  getEffectiveConfederation,
  getTournamentHostIds,
} from '../engine/simulator';
import { NationFlag } from './NationFlag';

export type MapLens = 'CONFEDERATIONS' | 'ELO' | 'TITLES' | 'TOURNAMENT';

interface WorldMapViewProps {
  state: TimelineState;
  initialTournamentId?: string | null;
  onInspectNation: (nationId: string) => void;
  onMergeNations: (
    targetIds: string[],
    name: string,
    code: string,
    colors: [string, string],
    confederation: Confederation
  ) => void;
  onCreateCustomCupWithNations: (nationIds: string[]) => void;
}

const ISO_NUM_TO_NATION: Record<string, string> = {
  '004': 'afghanistan', '008': 'albania', '012': 'algeria', '016': 'american_samoa',
  '020': 'andorra', '024': 'angola', '660': 'anguilla', '028': 'antigua_barbuda',
  '032': 'argentina', '051': 'armenia', '533': 'aruba', '036': 'australia',
  '040': 'austria', '031': 'azerbaijan', '044': 'bahamas', '048': 'bahrain',
  '050': 'bangladesh', '052': 'barbados', '112': 'belarus', '056': 'belgium',
  '084': 'belize', '204': 'benin', '060': 'bermuda', '064': 'bhutan',
  '068': 'bolivia', '070': 'bosnia', '072': 'botswana', '076': 'brazil',
  '092': 'british_virgin', '096': 'brunei', '100': 'bulgaria', '854': 'burkina_faso',
  '108': 'burundi', '132': 'cape_verde', '116': 'cambodia', '120': 'cameroon',
  '124': 'canada', '136': 'cayman_islands', '140': 'central_african_rep', '148': 'chad',
  '152': 'chile', '156': 'china', '170': 'colombia', '174': 'comoros',
  '178': 'congo', '180': 'dr_congo', '184': 'cook_islands', '188': 'costa_rica',
  '384': 'ivory_coast', '191': 'croatia', '192': 'cuba', '531': 'curacao',
  '196': 'cyprus', '203': 'czechia', '208': 'denmark', '262': 'djibouti',
  '212': 'dominica', '214': 'dominican_rep', '218': 'ecuador', '818': 'egypt',
  '222': 'el_salvador', '226': 'equatorial_guinea', '232': 'eritrea', '233': 'estonia',
  '748': 'eswatini', '231': 'ethiopia', '234': 'faroe_islands', '242': 'fiji',
  '246': 'finland', '250': 'france', '258': 'tahiti', '266': 'gabon',
  '270': 'gambia', '268': 'georgia', '276': 'germany', '288': 'ghana',
  '292': 'gibraltar', '300': 'greece', '308': 'grenada', '316': 'guam',
  '320': 'guatemala', '324': 'guinea', '624': 'guinea_bissau', '328': 'guyana',
  '332': 'haiti', '340': 'honduras', '344': 'hong_kong', '348': 'hungary',
  '352': 'iceland', '356': 'india', '360': 'indonesia', '364': 'iran',
  '368': 'iraq', '372': 'ireland', '376': 'israel', '380': 'italy',
  '388': 'jamaica', '392': 'japan', '400': 'jordan', '398': 'kazakhstan',
  '404': 'kenya', '410': 'south_korea', '408': 'north_korea', '414': 'kuwait',
  '417': 'kyrgyzstan', '418': 'laos', '428': 'latvia', '422': 'lebanon',
  '426': 'lesotho', '430': 'liberia', '434': 'libya', '438': 'liechtenstein',
  '440': 'lithuania', '442': 'luxembourg', '446': 'macau', '450': 'madagascar',
  '454': 'malawi', '458': 'malaysia', '462': 'maldives', '466': 'mali',
  '470': 'malta', '478': 'mauritania', '480': 'mauritius', '484': 'mexico',
  '498': 'moldova', '496': 'mongolia', '499': 'montenegro', '500': 'montserrat',
  '504': 'morocco', '508': 'mozambique', '104': 'myanmar', '516': 'namibia',
  '524': 'nepal', '528': 'netherlands', '540': 'new_caledonia', '554': 'new_zealand',
  '558': 'nicaragua', '562': 'niger', '566': 'nigeria', '807': 'north_macedonia',
  '578': 'norway', '512': 'oman', '586': 'pakistan', '275': 'palestine',
  '591': 'panama', '598': 'papua_new_guinea', '600': 'paraguay', '604': 'peru',
  '608': 'philippines', '616': 'poland', '620': 'portugal', '630': 'puerto_rico',
  '634': 'qatar', '642': 'romania', '643': 'russia', '646': 'rwanda',
  '659': 'st_kitts', '662': 'st_lucia', '670': 'st_vincent', '882': 'samoa',
  '674': 'san_marino', '678': 'sao_tome', '682': 'saudi_arabia', '686': 'senegal',
  '688': 'serbia', '690': 'seychelles', '694': 'sierra_leone', '702': 'singapore',
  '703': 'slovakia', '705': 'slovenia', '090': 'solomon_islands', '706': 'somalia',
  '710': 'south_africa', '728': 'south_sudan', '724': 'spain', '144': 'sri_lanka',
  '729': 'sudan', '740': 'suriname', '752': 'sweden', '756': 'switzerland',
  '760': 'syria', '158': 'chinese_taipei', '762': 'tajikistan', '834': 'tanzania',
  '764': 'thailand', '626': 'timor_leste', '768': 'togo', '776': 'tonga',
  '780': 'trinidad_tobago', '788': 'tunisia', '792': 'turkey', '795': 'turkmenistan',
  '796': 'turks_caicos', '800': 'uganda', '804': 'ukraine', '784': 'uae',
  '826': 'england', '840': 'usa', '858': 'uruguay', '850': 'us_virgin',
  '860': 'uzbekistan', '548': 'vanuatu', '862': 'venezuela', '704': 'vietnam',
  '887': 'yemen', '894': 'zambia', '716': 'zimbabwe',
};

const CONF_COLORS: Record<Confederation, string> = {
  UEFA: '#3b82f6',
  CONMEBOL: '#10b981',
  CONCACAF: '#f59e0b',
  CAF: '#f97316',
  AFC: '#f43f5e',
  OFC: '#14b8a6',
};

const REGION_VIEWS: {
  id: string;
  label: string;
  zoom: number;
  panX: number;
  panY: number;
}[] = [
  { id: 'WORLD', label: 'World', zoom: 1, panX: 0, panY: 0 },
  { id: 'EUROPE', label: 'Europe', zoom: 4.1, panX: -40, panY: 139 },
  { id: 'SA', label: 'S. America', zoom: 2.6, panX: 115, panY: -95 },
  { id: 'NA', label: 'N. America', zoom: 2.2, panX: 195, panY: 65 },
  { id: 'AFRICA', label: 'Africa', zoom: 2.3, panX: -65, panY: -20 },
  { id: 'ASIA', label: 'Asia', zoom: 2.2, panX: -245, panY: 50 },
  { id: 'OCEANIA', label: 'Oceania', zoom: 2.8, panX: -340, panY: -115 },
];

const COMP_TO_REGION: Partial<Record<CompetitionType, string>> = {
  EUROS: 'EUROPE',
  NATIONS_LEAGUE: 'EUROPE',
  BRITISH_HOME: 'EUROPE',
  BALTIC_CUP: 'EUROPE',
  COPA_AMERICA: 'SA',
  GOLD_CUP: 'NA',
  AFCON: 'AFRICA',
  COSAFA_CUP: 'AFRICA',
  CECAFA_CUP: 'AFRICA',
  ASIAN_CUP: 'ASIA',
  EAFF_CUP: 'ASIA',
  AFF_CUP: 'ASIA',
  GULF_CUP: 'ASIA',
  OFC_CUP: 'OCEANIA',
};

function getEloHeatColor(elo: number): string {
  if (elo >= 2000) return '#fbbf24';
  if (elo >= 1900) return '#10b981';
  if (elo >= 1800) return '#06b6d4';
  if (elo >= 1680) return '#3b82f6';
  if (elo >= 1520) return '#6366f1';
  if (elo >= 1380) return '#475569';
  return '#2a3247';
}

type TournamentOutcome =
  | 'CHAMPION'
  | 'RUNNER_UP'
  | 'THIRD_PLACE' | 'FOURTH_PLACE' | 'SEMI_FINAL'
  | 'R128' | 'R64' | 'R32' | 'R16' | 'QF' | 'FINAL'
  | 'GROUP_STAGE'
  | 'DNQ'
  | 'DNE';

const OUTCOME_COLORS: Record<TournamentOutcome, string> = {
  CHAMPION: '#8edcff',
  RUNNER_UP: '#b68aff',
  THIRD_PLACE: '#c18451', FOURTH_PLACE: '#377fab', SEMI_FINAL: '#16b8a0',
  R128: '#975576', R64: '#d77fa0', R32: '#ff963c', R16: '#f5d448', QF: '#79bc51', FINAL: '#e69ce0',
  GROUP_STAGE: '#e35353',
  DNQ: '#64748b',
  DNE: '#1c2336',
};

function computeTournamentOutcomes(t: Tournament, nations: TimelineState['nations']): Map<string, TournamentOutcome> {
  const map = new Map<string, TournamentOutcome>();
  const qualParticipants = new Set<string>();
  for (const z of t.qualificationZones ?? []) {
    for (const r of z.completedRounds ?? []) {
      r.groups.forEach((g) => g.nationIds.forEach((id) => qualParticipants.add(id)));
    }
    z.groups.forEach((g) => g.nationIds.forEach((id) => qualParticipants.add(id)));
    (z.byeTeamIds ?? []).forEach((id) => qualParticipants.add(id));
  }
  for (const id of qualParticipants) map.set(id, 'DNQ');
  for (const id of t.participantIds) map.set(id, 'GROUP_STAGE');
  for (const stage of ['R128','R64','R32','R16','QF','SF','THIRD','FINAL'] as const) {
    const outcome = stage === 'SF' || stage === 'THIRD' ? 'SEMI_FINAL' : stage;
    for (const m of t.knockoutMatches.filter(m => m.stage === stage)) {
      if (m.homeId) map.set(m.homeId,outcome);
      if (m.awayId) map.set(m.awayId,outcome);
    }
  }
  if (t.thirdPlaceId) {
    map.set(t.thirdPlaceId,'THIRD_PLACE');
    const match=t.knockoutMatches.find(m=>m.stage==='THIRD' && m.played && m.winnerId===t.thirdPlaceId);
    const fourth=match ? (match.homeId===t.thirdPlaceId ? match.awayId : match.homeId)
      : isSingleTableTournament(t) ? computeGroupStandings(t.groups[0],nations,t.year,t.type)[3]?.nationId : undefined;
    if(fourth) map.set(fourth,'FOURTH_PLACE');
  }
  if (t.runnerUpId) map.set(t.runnerUpId, 'RUNNER_UP');
  if (t.championId) map.set(t.championId, 'CHAMPION');
  return map;
}

const W = 960;
const H = 500;

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  state,
  initialTournamentId,
  onInspectNation,
  onMergeNations,
  onCreateCustomCupWithNations,
}) => {
  const [lens, setLens] = useState<MapLens>(initialTournamentId ? 'TOURNAMENT' : 'CONFEDERATIONS');
  const [selectedTournId, setSelectedTournId] = useState<string>(
    initialTournamentId ??
      state.activeTournament?.id ??
      [...state.tournaments].reverse().find((t) => t.type === 'WORLD_CUP')?.id ??
      state.tournaments[state.tournaments.length - 1]?.id ??
      ''
  );
  const [outcomeFilter,setOutcomeFilter]=useState<TournamentOutcome|null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState<{ nationId: string; x: number; y: number } | null>(null);
  const [search, setSearch] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mergeName, setMergeName] = useState('');
  const [mergeCode, setMergeCode] = useState('');
  const [mergeConf, setMergeConf] = useState<Confederation>('UEFA');
  const [mergeColor1, setMergeColor1] = useState('#7c5cff');
  const [mergeColor2, setMergeColor2] = useState('#141724');
  const dragRef = useRef<{ active: boolean; x: number; y: number; moved: boolean }>({
    active: false,
    x: 0,
    y: 0,
    moved: false,
  });

  const projection = useMemo(
    () => geoNaturalEarth1().scale(172).translate([W / 2, H / 2 + 18]),
    []
  );
  const pathGen = useMemo(() => geoPath(projection), [projection]);

  const allTournaments = useMemo(() => {
    const list = [...state.tournaments];
    if (state.activeTournament) list.push(state.activeTournament);
    return list.reverse();
  }, [state.tournaments, state.activeTournament]);

  const activeMapTournament = useMemo(
    () => allTournaments.find((t) => t.id === selectedTournId) ?? allTournaments[0] ?? null,
    [allTournaments, selectedTournId]
  );

  const tournamentOutcomes = useMemo(
    () =>
      activeMapTournament
        ? computeTournamentOutcomes(activeMapTournament,state.nations)
        : new Map<string, TournamentOutcome>(),
    [activeMapTournament,state.nations]
  );

  const mapYear = lens === 'TOURNAMENT' && activeMapTournament ? activeMapTournament.year : state.currentYear;
  const archived = mapYear !== state.currentYear;
  const mapNations = useMemo(() => {
    if (!archived) return state.nations;
    const ranks = state.rankingHistory?.find(row => row.year === mapYear)?.ranks;
    const members = new Set(Object.keys(ranks ?? {}));
    if (!ranks) {
      // Older saves have no annual membership snapshot. Reconstruct the edition
      // from association lifetimes, then include its recorded entrants below.
      for (const n of Object.values(state.nations)) {
        if (n.fifaJoinYear <= mapYear && (n.foundedYear ?? 0) <= mapYear &&
          (n.dissolvedYear ?? Infinity) > mapYear && !n.optionalHistorical) members.add(n.id);
      }
      for (const n of Object.values(state.nations)) if (members.has(n.id) && n.isHistorical) {
        for (const id of n.constituentIds ?? []) {
          if (n.id==='ussr' && mapYear<(state.settings.ignoreWw2Pause?1945:1940) && ['estonia','latvia','lithuania'].includes(id)) continue;
          if (n.id==='uar' && mapYear>=1961 && id==='syria') continue;
          members.delete(id);
        }
      }
    }
    for (const id of tournamentOutcomes.keys()) members.add(id);
    return Object.fromEntries(Object.values(state.nations).map(n=>[n.id,{...n,active:members.has(n.id)}]));
  }, [archived,mapYear,state.nations,state.rankingHistory,state.settings.ignoreWw2Pause,tournamentOutcomes]);

  // Build dynamic GeoJSON paths for current borders (merging active unions/historical empires & splitting UK/Germany/Yemen)
  const mapShapes = useMemo(() => {
    const topo = worldAtlasRaw as unknown as {
      type: 'Topology';
      objects: { countries: { type: 'GeometryCollection'; geometries: Array<{ type: string; arcs: number[][][]; id?: string; properties?: { name?: string } }> } };
    };
    const geoms = topo.objects.countries.geometries;
    const fc = feature(topo as never, topo.objects.countries as never) as unknown as GeoJSON.FeatureCollection;

    const geomByIso = new Map<string, (typeof geoms)[number]>();
    const featByIso = new Map<string, GeoJSON.Feature>();
    const territoryLabels = new Map<string, string>([['danzig', 'Free City of Danzig']]);
    const overseas = overseasParts as Record<string, Record<string, number[]>>;
    geoms.forEach((g, idx) => {
      const name = g.properties?.name ?? '';
      const iso = g.id ? String(g.id).padStart(3, '0') : name === 'Kosovo' ? 'XKX' : name === 'N. Cyprus' ? 'NCY' : 'land_'+idx;
      const original = fc.features[idx];
      const units = overseas[name];
      if (units && original.geometry.type === 'MultiPolygon') {
        const polygons = original.geometry.coordinates;
        const detached = new Set(Object.values(units).flat());
        for (const [label, indices] of Object.entries(units)) {
          const code = 'overseas_' + label;
          featByIso.set(code, {type:'Feature', properties:{name:label}, geometry:{
            type:'MultiPolygon', coordinates:indices.map(i => polygons[i]),
          }});
        }
        const mainland = {...g, arcs:g.arcs.filter((_,i) => !detached.has(i))};
        if (mainland.arcs.length) {
          geomByIso.set(iso, mainland);
          featByIso.set(iso, {...original, geometry:{type:'MultiPolygon', coordinates:polygons.filter((_,i) => !detached.has(i))}});
        }
        return;
      }
      if (iso === '036' && name !== 'Australia') {
        featByIso.set('land_'+idx, original);
        return;
      }
      geomByIso.set(iso, g);
      featByIso.set(iso, original);
    });

    // Reverse lookup: nationId -> ISO codes
    const isosByNation = new Map<string, string[]>();
    for (const [iso, nid] of Object.entries(ISO_NUM_TO_NATION)) {
      const arr = isosByNation.get(nid) ?? [];
      arr.push(iso);
      isosByNation.set(nid, arr);
    }
    isosByNation.set('kosovo', ['XKX']);
    isosByNation.set('zaire', ['180']);
    isosByNation.set('dutch_east_indies', ['360']);
    isosByNation.set('uar', ['818', '760']);
    isosByNation.set('serbia_montenegro', ['688', '499']);
    isosByNation.set('bohemia', ['203']);
    isosByNation.set('mandatory_palestine', ['376', '275']);

    // Collect constituent nation IDs recursively
    const expandConstituents = (nid: string, visited = new Set<string>()): string[] => {
      if (visited.has(nid)) return [];
      visited.add(nid);
      const nat = mapNations[nid];
      if (!nat?.constituentIds?.length) return [nid];
      const out: string[] = [nid];
      for (const cid of nat.constituentIds) {
        if (nat.id === 'ussr' && mapYear < (state.settings.ignoreWw2Pause ? 1945 : 1940) && ['estonia', 'latvia', 'lithuania'].includes(cid)) continue;
        if (nat.id === 'uar' && mapYear >= 1961 && cid === 'syria') continue;
        out.push(...expandConstituents(cid, visited));
      }
      return out;
    };

    const shapes: Array<{
      key: string;
      nationId: string;
      d: string;
      centroid: [number, number] | null;
    }> = [];
    const consumedIsos = new Set<string>();

    // 1. Render active unions / superstates / historical empires first via topojson.merge
    const activeSuperstates = Object.values(mapNations).filter(
      (n) => n.active && n.constituentIds && n.constituentIds.length > 0
    );
    for (const sup of activeSuperstates) {
      if (['uar','bohemia','mandatory_palestine','dutch_east_indies','north_vietnam','north_yemen','south_yemen'].includes(sup.id) || sup.id === 'ireland_united' || (sup.id === 'west_germany' && mapYear >= 1949 && mapYear < 1990)
        || (sup.id === 'rus_emp' && mapYear < 1918)) continue;
      const members = expandConstituents(sup.id);
      const supGeoms: (typeof geoms)[number][] = [];
      const supIsos: string[] = [];
      for (const mId of members) {
        for (const iso of isosByNation.get(mId) ?? []) {
          if (consumedIsos.has(iso)) continue;
          const g = geomByIso.get(iso);
          if (g) {
            supGeoms.push(g);
            supIsos.push(iso);
          }
        }
      }
      if (supGeoms.length > 0) {
        supIsos.forEach((iso) => consumedIsos.add(iso));
        const mergedGeo = merge(topo as never, supGeoms as never);
        const d = pathGen(mergedGeo as never) ?? '';
        const c = pathGen.centroid(mergedGeo as never);
        if (d) {
          shapes.push({
            key: `sup_${sup.id}`,
            nationId: sup.id,
            d,
            centroid: Number.isFinite(c[0]) ? (c as [number, number]) : null,
          });
        }
      }
    }

    // 2. Render split nations (UK Home Nations, Divided Germany, Divided Yemen) if not consumed
    const addBoundary = (key: string, nationId: string, geometry: unknown) => {
      const d = pathGen(geometry as GeoJSON.Geometry);
      if (d) shapes.push({ key, nationId, d, centroid: pathGen.centroid(geometry as GeoJSON.Geometry) });
    };
    const year = mapYear;
    const historicalTerritories: [keyof typeof historicAsia, string[], boolean][] = [
      ['mandatory_palestine', ['376','275'], year >= 1923 && year < 1948],
      ['dutch_east_indies', ['360'], year < 1945 || Boolean(mapNations.dutch_east_indies?.active)],
      ['south_vietnam', ['704'], year >= 1954 && year < 1975 || Boolean(mapNations.south_vietnam?.active)],
      ['north_vietnam', ['704'], year >= 1954 && year < 1975 || Boolean(mapNations.south_vietnam?.active)],
    ];
    for (const [id, codes, applies] of historicalTerritories) {
      if (!applies) continue;
      codes.forEach(code => consumedIsos.add(code));
      addBoundary('territory_' + id, id, historicAsia[id]);
    }
    // Year-level borders for independence and partition in Asia and Africa.
    const regionalUnions: [string, string[], boolean][] = [
      ['uar',year < 1961 ? ['818','760'] : ['818'],year >= 1958 && year < 1971],
      ['cyprus', ['196', 'NCY'], true],
      ['pakistan', ['586', '050'], year >= 1947 && year < 1971],
      ['sudan', ['729', '728'], year < 2011],
      ['ethiopia', ['231', '232'], year >= 1952 && year < 1993],
    ];
    for (const [id, codes, applies] of regionalUnions) {
      if (!applies || codes.some(code => consumedIsos.has(code) || !geomByIso.has(code))) continue;
      const region = merge(topo as never, codes.map(code => geomByIso.get(code)) as never);
      codes.forEach(code => consumedIsos.add(code));
      addBoundary('region_' + id, id, region);
    }
    const wholeIreland = year < 1922 || Boolean(mapNations.ireland_united?.active);
    consumedIsos.add('826');
    consumedIsos.add('372');
    for (const [id, geometry] of Object.entries(homeNations)) {
      if (wholeIreland ? ['ireland', 'n_ireland'].includes(id) : id === 'ireland_united') continue;
      addBoundary('home_' + id, id, geometry);
    }
    const splitGermany = year >= 1949 && year < 1990;
    if (splitGermany) {
      consumedIsos.add('276');
      for (const [id, geometry] of Object.entries(dividedGermany)) addBoundary('de_' + id, id, geometry);
    }

    const splitYemen = (year >= 1967 && year < 1990) ||
      Boolean(mapNations.north_yemen?.active || mapNations.south_yemen?.active);
    if (splitYemen && !consumedIsos.has('887')) {
      consumedIsos.add('887');
      for (const [side, geometry] of Object.entries(dividedYemen)) {
        const id = side === 'south_yemen' && year < 1967 ? 'aden_territory' : side;
        if (id === 'aden_territory') territoryLabels.set(id, 'Aden and the South Arabian territories');
        addBoundary('yem_' + id, id, geometry);
      }
    }

    // 3. Remaining individual countries
    for (const [iso, feat] of featByIso.entries()) {
      if (consumedIsos.has(iso)) continue;
      let nationId = ISO_NUM_TO_NATION[iso] ?? (iso === 'XKX' ? 'kosovo' : '');
      if (nationId === 'dr_congo' && mapNations['zaire']?.active) nationId = 'zaire';
      if (nationId === 'indonesia' && mapNations['dutch_east_indies']?.active) nationId = 'dutch_east_indies';
      if (nationId === 'israel' && !mapNations['israel']?.active && mapNations['mandatory_palestine']?.active) {
        nationId = 'mandatory_palestine';
      }

      const d = pathGen(feat as never) ?? '';
      if (!d || iso==='010') continue;
      if (!nationId) {
        nationId='territory_'+iso;
        territoryLabels.set(nationId,feat.properties?.name??'Outside active membership');
      }
      const c = pathGen.centroid(feat as never);
      shapes.push({
        key: `iso_${iso}_${nationId}`,
        nationId,
        d,
        centroid: Number.isFinite(c[0]) ? (c as [number, number]) : null,
      });
    }

    // Draw period frontiers above the base atlas. Keep the whole empire independent
    // of FIFA admission dates and give separate associations their own map pins.
    const period = year < 1918 ? {...imperialEurope,...(year < 1914 ? preBalkanWars : postBalkanWars)} : year < 1923 ? earlyInterwar : year < 1939 ? interwarEurope : undefined;
    if (period) {
      const ids = new Set(Object.keys(period));
      if (year < 1918) {
        ids.add('moldova');
        for (const id of ['albania','north_macedonia','kosovo','russia','ukraine','belarus','poland','lithuania','latvia','estonia','georgia','armenia','azerbaijan',
          'kazakhstan','kyrgyzstan','tajikistan','turkmenistan','uzbekistan','austria','hungary','czechia','slovakia','slovenia','croatia','bosnia']) ids.add(id);
      }
      if(year>=1918){
        // These states are already represented by the period polygons. A second
        // clickable coastline would expose today's Russia and Ukraine at zoom.
        for(const id of ['czechia','slovakia','slovenia','croatia','bosnia','serbia','montenegro','north_macedonia','kosovo','moldova']) ids.add(id);
      }
      if(year>=1923){
        for(const id of ['russia','ukraine','belarus','georgia','armenia','azerbaijan',
          'kazakhstan','kyrgyzstan','tajikistan','turkmenistan','uzbekistan']) ids.add(id);
      }
      // Keep France's overseas polygons supplied by the modern atlas.
      ids.delete('france');
      for (let i = shapes.length - 1; i >= 0; i--) {
        if (ids.has(shapes[i].nationId)) shapes.splice(i, 1);
      }
      if(year>=1923) seams.forEach((geometry,i)=>addBoundary('seam_'+i,'ussr',geometry));
      for (const [id, geometry] of Object.entries(period)) if(id!=='danzig') addBoundary('period_' + id, id, geometry);
      if(year>=1920) addBoundary('period_danzig','danzig',interwarEurope.danzig);
    }
    if(year<1918){
      const id=year<1913?'crete':'greece';
      if(id==='crete') territoryLabels.set(id,'Cretan State');
      addBoundary('crete',id,periodLand.crete);
    }
    if(year>=1918 && year<1939) addBoundary('interwar_italy','italy',periodLand.italy);
    if((year>=1920 && year<1939)||(year>=1947 && year<1957)){
      const id=year<1935?'saar_territory':year<1939?'germany':'saarland';
      if(id==='saar_territory') territoryLabels.set(id,'Saar Basin Territory');
      addBoundary('saar_basin',id,periodLand.saar);
    }
    // Custom unions retain selection and colour on their members' actual outlines.
    for (const sup of activeSuperstates.filter(n => !n.isHistorical)) {
      const members = new Set(expandConstituents(sup.id));
      for (const shape of shapes) if (members.has(shape.nationId)) shape.nationId = sup.id;
    }

    // 4. Small island / microstate pins for active FIFA nations without a polygon
    const renderedNationIds = new Set(shapes.map((s) => s.nationId));
    const pins: Array<{ nationId: string; x: number; y: number }> = [];
    for (const nat of Object.values(mapNations)) {
      if (!nat.active) continue;
      if (wholeIreland && ['ireland','n_ireland'].includes(nat.id)) continue;
      const anchor = mapPins[nat.id];
      if (renderedNationIds.has(nat.id) && !anchor) continue;
      // Only place missing territories at a known national location.
      const coords = anchor ?? (nat.isHistorical ? knownNationLocation(nat.id) : undefined);
      if (!coords) continue;
      const pt = projection(coords);
      if (pt) pins.push({ nationId: nat.id, x: pt[0], y: pt[1] });
    }

    // Continuous atlas land under period overlays keeps mismatched edges and
    // omitted islands on land without drawing modern borders through old states.
    const atlasLand=(worldAtlasRaw as unknown as {objects:{land:Parameters<typeof feature>[1]}}).objects.land;
    const landPath=pathGen(feature(topo as never,atlasLand) as never) ?? '';
    return { shapes, pins, territoryLabels, landPath };
  }, [mapNations, mapYear, state.settings.ignoreWw2Pause, pathGen, projection]);

  const getFillColor = (nationId: string): string => {
    if(mapShapes.territoryLabels.has(nationId)) return nationId==='danzig'?'#e0b05c':'#465269';
    const nat = mapNations[nationId];
    if (lens === 'TOURNAMENT' && activeMapTournament) {
      const outcome = tournamentOutcomes.get(nationId) ?? 'DNE';
      return outcomeFilter && outcome!==outcomeFilter ? '#252d40' : OUTCOME_COLORS[outcome];
    }
    if (wartimeAbsence(nationId, mapYear, state.settings.ignoreWw2Pause)) return '#1a2030';
    if (!nat?.active) return '#465269';
    if (!state.settings.ignoreHistoricalBans && nat.bannedUntilYear && nat.bannedUntilYear > mapYear && lens === 'CONFEDERATIONS') {
      return '#7f1d1d';
    }
    if (lens === 'ELO') {
      return getEloHeatColor(nat.elo);
    }
    if (lens === 'TITLES') {
      const wc = nat.titles.WORLD_CUP ?? 0;
      if (wc >= 3) return '#fbbf24';
      if (wc >= 1) return '#f59e0b';
      const total = Object.values(nat.titles).reduce((s, v) => s + v, 0);
      if (total >= 2) return '#10b981';
      if (total === 1) return '#38bdf8';
      return '#263048';
    }
    return CONF_COLORS[getEffectiveConfederation(nat, mapYear)] ?? '#475569';
  };

  const applyRegionZoom = (regionId: string) => {
    const r = REGION_VIEWS.find((x) => x.id === regionId) ?? REGION_VIEWS[0];
    setZoom(r.zoom);
    setPan({ x: r.panX, y: r.panY });
  };

  const handleNationClick = (nationId: string) => {
    const nat = state.nations[nationId];
    if (!nat) return;
    if (selectMode) {
      if (!nat.active) return;
      setSelectedIds((prev) =>
        prev.includes(nationId) ? prev.filter((id) => id !== nationId) : [...prev, nationId]
      );
      return;
    }
    onInspectNation(nationId);
  };

  const searchMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return Object.values(mapNations)
      .filter((n) => n.active && (n.name.toLowerCase().includes(q) || n.code.toLowerCase().includes(q) || n.id.includes(q)))
      .slice(0, 8);
  }, [mapNations, search]);

  const hostSet = useMemo(
    () => new Set(activeMapTournament ? getTournamentHostIds(activeMapTournament) : []),
    [activeMapTournament]
  );

  const hoveredNation = hovered ? mapNations[hovered.nationId] : null;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  return (
    <div className="space-y-3 p-3.5 lg:p-4">
      {/* Controls Bar */}
      <div className="fm-panel flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Globe2 className="h-4 w-4 text-accent-ink" />
          <span className="text-xs font-bold text-heading">Map Lens:</span>
          {(
            [
              ['CONFEDERATIONS', 'Confederations'],
              ['ELO', 'World Elo'],
              ['TITLES', 'Trophies'],
              ['TOURNAMENT', 'Tournament Results'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLens(id)}
              className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                lens === id
                  ? 'bg-accent text-white'
                  : 'border border-line bg-inset text-muted hover:text-heading'
              }`}
            >
              {lbl}
            </button>
          ))}

          {lens === 'TOURNAMENT' && allTournaments.length > 0 && (
            <select
              value={activeMapTournament?.id ?? ''}
              onChange={(e) => {
                const tid = e.target.value;
                setSelectedTournId(tid);
                setOutcomeFilter(null);
                const found = allTournaments.find((x) => x.id === tid);
                if (found && COMP_TO_REGION[found.type]) {
                  applyRegionZoom(COMP_TO_REGION[found.type]!);
                } else {
                  applyRegionZoom('WORLD');
                }
              }}
              className="rounded border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-amber-ink"
            >
              {allTournaments.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.year} {tr.customConfig?.shortLabel ?? COMPETITION_META[tr.type].shortLabel} ({tr.status})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1.5 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find nation..."
              className="w-36 rounded border border-line bg-canvas py-1 pl-7 pr-2 text-[11px] text-heading focus:border-accent focus:outline-none"
            />
            {searchMatches.length > 0 && (
              <div className="absolute right-0 top-8 z-30 w-56 rounded-md border border-line bg-inset p-1 shadow-2xl">
                {searchMatches.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setSearch('');
                      onInspectNation(n.id);
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-heading hover:bg-raised"
                  >
                    <NationFlag nation={n} year={mapYear} size="xs" />
                    <span className="truncate">{n.name}</span>
                    <span className="ml-auto font-mono-num text-[10px] text-emerald-ink">{archived ? activeMapTournament?.strengthSnapshot?.[n.id] : n.elo}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelectedIds([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-bold transition ${
              selectMode
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-ink'
                : 'border-line bg-inset text-ink hover:border-accent hover:text-heading'
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            {selectMode ? `Selecting (${selectedIds.length})` : 'Select Countries'}
          </button>
        </div>
      </div>

      {/* Region Quick-Zoom + Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <Compass className="mr-1 h-3.5 w-3.5 text-muted" />
          {REGION_VIEWS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => applyRegionZoom(r.id)}
              className="rounded border border-line bg-surface px-2.5 py-1 text-[10px] font-semibold text-ink hover:border-accent hover:text-heading"
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z * 0.8).toFixed(2))))}
            className="rounded border border-line bg-surface p-1.5 text-ink hover:text-heading"
            title="Zoom Out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-12 text-center font-mono-num text-[11px] font-bold text-muted">
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(10, Number((z * 1.25).toFixed(2))))}
            className="rounded border border-line bg-surface p-1.5 text-ink hover:text-heading"
            title="Zoom In"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyRegionZoom('WORLD')}
            className="rounded border border-line bg-surface p-1.5 text-ink hover:text-heading"
            title="Reset View"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-Select Action Bar */}
      {selectMode && (
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.07] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-cyan-ink">
                Selected ({selectedIds.length}):
              </span>
              {selectedIds.length === 0 ? (
                <span className="text-muted">Click active countries on the map to select them.</span>
              ) : (
                selectedIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded border border-line bg-inset px-2 py-0.5 text-[11px] text-heading"
                  >
                    <NationFlag nation={state.nations[id]} year={state.currentYear} size="xs" />
                    <span>{state.nations[id]?.name ?? id}</span>
                  </span>
                ))
              )}
            </div>
            {selectedIds.length >= 2 && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Superstate Name"
                  value={mergeName}
                  onChange={(e) => setMergeName(e.target.value)}
                  className="w-36 rounded border border-line bg-canvas px-2 py-1 text-[11px] text-heading"
                />
                <input
                  type="text"
                  placeholder="Code"
                  maxLength={3}
                  value={mergeCode}
                  onChange={(e) => setMergeCode(e.target.value)}
                  className="w-14 rounded border border-line bg-canvas px-2 py-1 text-[11px] uppercase text-heading"
                />
                <select
                  value={mergeConf}
                  onChange={(e) => setMergeConf(e.target.value as Confederation)}
                  className="rounded border border-line bg-canvas px-2 py-1 text-[11px] text-heading"
                >
                  {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input type="color" value={mergeColor1} onChange={(e) => setMergeColor1(e.target.value)} className="h-6 w-6 rounded bg-transparent" />
                <input type="color" value={mergeColor2} onChange={(e) => setMergeColor2(e.target.value)} className="h-6 w-6 rounded bg-transparent" />
                <button
                  type="button"
                  disabled={!mergeName.trim()}
                  onClick={() => {
                    onMergeNations(
                      selectedIds,
                      mergeName.trim(),
                      (mergeCode.trim() || mergeName.slice(0, 3)).toUpperCase(),
                      [mergeColor1, mergeColor2],
                      mergeConf
                    );
                    setSelectedIds([]);
                    setMergeName('');
                    setMergeCode('');
                    setSelectMode(false);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                >
                  <GitMerge className="h-3 w-3" />
                  Merge Superstate
                </button>
                <button
                  type="button"
                  onClick={() => onCreateCustomCupWithNations(selectedIds)}
                  className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <PlusCircle className="h-3 w-3" />
                  Custom Cup ({selectedIds.length}T)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Map Canvas */}
      <div className="relative overflow-hidden rounded-lg border border-line bg-canvas">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[58vh] min-h-[400px] w-full cursor-grab select-none active:cursor-grabbing"
          onWheel={(e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.18 : 0.85;
            setZoom((z) => Math.max(1, Math.min(10, Number((z * factor).toFixed(2)))));
          }}
          onPointerDown={(e) => {
            dragRef.current = { active: true, x: e.clientX, y: e.clientY, moved: false };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.x;
            const dy = e.clientY - dragRef.current.y;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
            dragRef.current.x = e.clientX;
            dragRef.current.y = e.clientY;
            setPan((p) => ({
              x: p.x + dx / zoom,
              y: p.y + dy / zoom,
            }));
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerLeave={() => {
            dragRef.current.active = false;
            setHovered(null);
          }}
        >
          <g
            transform={`translate(${W / 2}, ${H / 2}) scale(${zoom}) translate(${-W / 2 + pan.x}, ${-H / 2 + pan.y})`}
          >
            <rect x={-200} y={-200} width={W + 400} height={H + 400} fill="#0b0e18" />

            <path d={mapShapes.landPath} fill="#465269" pointerEvents="none" />
            {mapShapes.shapes.map((s) => {
              const isSel = selectedSet.has(s.nationId);
              const isHov = hovered?.nationId === s.nationId;
              return (
                <path
                  key={s.key}
                  data-territory={s.nationId}
                  onMouseLeave={()=>setHovered(null)}
                  d={s.d}
                  fill={getFillColor(s.nationId)}
                  stroke={s.key.startsWith('seam_') ? getFillColor(s.nationId) : isSel ? '#22d3ee' : isHov ? '#ffffff' : '#0f1320'}
                  strokeWidth={(isSel || isHov ? 1.4 : 0.45) / Math.sqrt(zoom)}
                  strokeLinejoin="round"
                  className="transition-colors duration-100 hover:brightness-110"
                  onMouseMove={(e) => setHovered({ nationId: s.nationId, x: e.clientX, y: e.clientY })}
                  onClick={() => {
                    if (dragRef.current.moved) return;
                    handleNationClick(s.nationId);
                  }}
                />
              );
            })}

            {mapShapes.pins.map((p) => {
              const isSel = selectedSet.has(p.nationId);
              return (
                <circle
                  key={`pin_${p.nationId}`}
                  cx={p.x}
                  cy={p.y}
                  r={Math.max(1.4, 4.5 / Math.sqrt(zoom))}
                  fill={getFillColor(p.nationId)}
                  stroke={isSel ? '#22d3ee' : '#ffffff'}
                  strokeWidth={0.8 / Math.sqrt(zoom)}
                  onMouseMove={(e) => setHovered({ nationId: p.nationId, x: e.clientX, y: e.clientY })}
                  onClick={() => {
                    if (dragRef.current.moved) return;
                    handleNationClick(p.nationId);
                  }}
                />
              );
            })}

            {/* Host star markers in Tournament Results lens */}
            {lens === 'TOURNAMENT' &&
              activeMapTournament &&
              mapShapes.shapes
                .filter((s) => hostSet.has(s.nationId) && s.centroid)
                .map((s) => (
                  <g
                    key={`host_${s.key}`}
                    transform={`translate(${s.centroid![0]}, ${s.centroid![1]}) scale(${1 / Math.sqrt(zoom)})`}
                    className="pointer-events-none"
                  >
                    <circle r={5} fill="#0f1119" stroke="#fbbf24" strokeWidth={1.3} />
                    <text
                      y={3}
                      textAnchor="middle"
                      fontSize={8}
                      fill="#fbbf24"
                      fontWeight="bold"
                    >
                      ★
                    </text>
                  </g>
                ))}
          </g>
        </svg>

        {hovered && mapShapes.territoryLabels.has(hovered.nationId) && (
          <div className="pointer-events-none fixed z-40 rounded bg-inset px-3 py-2 text-xs text-heading"
            style={{ left: Math.max(6,Math.min(hovered.x+14,window.innerWidth-246)), top: Math.max(6,Math.min(hovered.y+14,window.innerHeight-72)) }}>
            {mapShapes.territoryLabels.get(hovered.nationId)} · Map only
          </div>
        )}
        {/* Hover Tooltip */}
        {hoveredNation && (
          <div
            className="pointer-events-none fixed z-40 rounded-md border border-line bg-inset/95 px-3 py-2 text-xs shadow-2xl backdrop-blur"
            style={{ left: Math.max(6,Math.min(hovered!.x+14,window.innerWidth-246)), top: Math.max(6,Math.min(hovered!.y+14,window.innerHeight-160)), maxWidth:240 }}
          >
            <div className="flex items-center gap-2">
              <NationFlag nation={hoveredNation} year={mapYear} size="sm" />
              <span className="font-bold text-heading">{hoveredNation.name}</span>
              <span className="font-mono-num text-[10px] text-muted">{hoveredNation.code}</span>
            </div>
            <div className="mt-1 flex items-center gap-3 text-[11px] text-ink">
              <span>{wartimeAbsence(hoveredNation.id, mapYear, state.settings.ignoreWw2Pause) ? hoveredNation.id === 'germany' ? state.settings.ignoreWw2Pause ? 'Provisional government · no national team' : 'Occupied Germany · no national team' : 'National team unavailable' : hoveredNation.active ? getEffectiveConfederation(hoveredNation, mapYear) : 'Inactive / Historical'}</span>
              {!archived && hoveredNation.active && (
                <>
                  <span className="font-mono-num text-emerald-ink">Elo {hoveredNation.elo}</span>
                  <span className="font-mono-num text-amber-ink">
                    WC: {hoveredNation.titles.WORLD_CUP}
                  </span>
                </>
              )}
            </div>
            {!archived && !state.settings.ignoreHistoricalBans && (hoveredNation.bannedUntilYear ?? 0)>mapYear &&
              <p className="mt-1 text-xs text-red-ink">{[...state.events,...MASTER_HISTORICAL_EVENTS].find(e=>e.type==='BAN_NATION' && e.targetIds?.includes(hoveredNation.id) && e.year<=mapYear && e.year+(e.banYears ?? 4)>mapYear)?.description.split(' Toggle')[0] ?? 'Suspended from international competition in this timeline.'}</p>}
            {lens === 'TOURNAMENT' && activeMapTournament && (
              <div className="mt-0.5 text-[10px] font-semibold text-sky-ink">
                {activeMapTournament.year}: {(tournamentOutcomes.get(hoveredNation.id) ?? 'DNE').replace('DNE','DNE · Did not participate').replace('_', ' ')}
                {hostSet.has(hoveredNation.id) ? ' · HOST ★' : ''}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legend Bar */}
      <div className="fm-panel flex flex-wrap items-center gap-3 rounded-lg px-4 py-2 text-[11px]">
        {lens === 'CONFEDERATIONS' &&
          (Object.entries(CONF_COLORS) as [Confederation, string][]).map(([c, col]) => (
            <span key={c} className="inline-flex items-center gap-1.5 text-ink">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: col }} />
              {c}
            </span>
          ))}
        {lens === 'ELO' && (
          <>
            {[
              ['#fbbf24', '2000+ Elite'],
              ['#10b981', '1900–1999'],
              ['#06b6d4', '1800–1899'],
              ['#3b82f6', '1680–1799'],
              ['#6366f1', '1520–1679'],
              ['#475569', '<1520'],
            ].map(([col, lbl]) => (
              <span key={lbl} className="inline-flex items-center gap-1.5 text-ink">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: col }} />
                {lbl}
              </span>
            ))}
          </>
        )}
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="h-2.5 w-2.5 rounded-sm bg-raised" /> Outside active football membership
        </span>
        {!state.settings.ignoreWw2Pause && mapYear >= 1939 && mapYear <= 1946 && (
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2.5 w-2.5 rounded-sm border border-line bg-surface" /> Unavailable during WWII
          </span>
        )}
        {lens === 'TITLES' && (
          <>
            {[
              ['#fbbf24', '3+ World Cups'],
              ['#f59e0b', '1–2 World Cups'],
              ['#10b981', '2+ Continental Titles'],
              ['#38bdf8', '1 Major Title'],
              ['#263048', '0 Titles'],
            ].map(([col, lbl]) => (
              <span key={lbl} className="inline-flex items-center gap-1.5 text-ink">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: col }} />
                {lbl}
              </span>
            ))}
          </>
        )}
        {lens === 'TOURNAMENT' && (
          <>
            {(
              [
                ['CHAMPION', '1st · Champion'],
                ['RUNNER_UP', '2nd · Runner-up'],
                ['THIRD_PLACE','3rd place'], ['FOURTH_PLACE','4th place'], ['SEMI_FINAL','Semi-finalist'],
                ['FINAL','Final'], ['QF','Quarterfinals'], ['R16','Round of 16'], ['R32','Round of 32'],
                ...(['R64','R128'] as const).filter(stage=>activeMapTournament?.knockoutMatches.some(m=>m.stage===stage)).map(stage=>[stage,'Round of '+stage.slice(1)]),
                ['GROUP_STAGE', 'Group Stage'],
                ['DNQ', 'Did Not Qualify'],
                ['DNE', 'Did Not Participate'],
              ] as [TournamentOutcome, string][]
            ).map(([out, lbl]) => (
              <button type="button" key={out} aria-pressed={outcomeFilter===out} title={'Highlight '+lbl} onClick={()=>setOutcomeFilter(value=>value===out?null:out)} className={'inline-flex items-center gap-1.5 rounded px-1 text-ink '+(outcomeFilter===out?'ring-1 ring-current':'')}>
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: OUTCOME_COLORS[out] }} />
                {lbl}
              </button>
            ))}
            <span className="ml-auto inline-flex items-center gap-1 text-amber-ink">
              <Trophy className="h-3 w-3" /> ★ = Host
            </span>
          </>
        )}
      </div>
      <p className="text-[10px] text-muted">{mapYear} football associations · European frontiers use regional period snapshots.
        {' '}<a className="underline" href="./boundaries/SOURCES.txt" target="_blank" rel="noreferrer">Map sources and dates</a>
      </p>
    </div>
  );
};
