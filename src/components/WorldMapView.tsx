import historicalPartitions from '../data/boundaries/historicalPartitions.json';
import overseasParts from '../data/boundaries/overseas.json';
import dividedYemen from '../data/boundaries/yemen.json';
import { MASTER_HISTORICAL_EVENTS } from '../engine/worldBuilder';
import { mapPins } from '../data/mapPins';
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
import { qualificationStatus, type QualificationStatus } from '../engine/qualificationStatus';
import { NationFlag } from './NationFlag';

export type MapLens = 'CONFEDERATIONS' | 'ELO' | 'TITLES' | 'TOURNAMENT';

type WorldMapViewProps = {
  state: TimelineState;
  initialTournamentId?: string | null;
  onInspectNation: (nationId: string) => void;
} & ({
  qualificationOnly: true;
  onMergeNations?: never;
  onCreateCustomCupWithNations?: never;
} | {
  qualificationOnly?: false;
  onMergeNations: (
    targetIds: string[],
    name: string,
    code: string,
    colors: [string, string],
    confederation: Confederation
  ) => void;
  onCreateCustomCupWithNations: (nationIds: string[]) => void;
});

function historicalPartition(year: number, ignoreWw2 = false) {
  if (year < 1904 || (year >= 1945 && year < 1947) || year >= 1990) return undefined;
  // The no-WWII timeline keeps the peacetime edition until the postwar reset.
  const editionYear = ignoreWw2 && year >= 1938 && year < 1945 ? 1935 : year;
  const editions: Record<string, {replace: string[]; regions: Record<string, number>}> = historicalPartitions.editions;
  const start = Object.keys(editions).map(Number).filter(Number.isFinite).reverse().find(start => start <= editionYear);
  return start === undefined ? undefined : editions[start];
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
  '246': 'finland', '248': 'finland', '250': 'france', '258': 'tahiti', '266': 'gabon',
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

// Equal Elo intervals between viridis anchor colors, using sRGB interpolation.
const ELO_PALETTE = ['#440154','#46327e','#365c8d','#277f8e','#1fa187','#4ac16d','#a0da39','#fde725'];
function getEloHeatColor(elo: number): string {
  const position = Math.max(0, Math.min(7, (elo - 800) / 200));
  const i = Math.min(6, Math.floor(position));
  const channels = [1,3,5].map(offset => {
    const start = parseInt(ELO_PALETTE[i].slice(offset, offset+2), 16);
    const end = parseInt(ELO_PALETTE[i+1].slice(offset, offset+2), 16);
    return start + (end-start)*(position-i);
  });
  return `rgb(${channels.join(' ')})`;
}

const QUAL_LABELS = {
  QUALIFIED: 'Qualified',
  CONTENDING: 'In contention',
  ELIMINATED: 'Eliminated',
  DNE: 'Not entered',
} as const;

type TournamentOutcome =
  | QualificationStatus
  | 'CHAMPION'
  | 'RUNNER_UP'
  | 'THIRD_PLACE' | 'FOURTH_PLACE' | 'SEMI_FINAL'
  | 'R128' | 'R64' | 'R32' | 'R16' | 'QF' | 'FINAL'
  | 'GROUP_STAGE'
  | 'DNQ'
  | 'DNE';

const OUTCOME_COLORS: Record<TournamentOutcome, string> = {
  QUALIFIED: '#22c590', CONTENDING: '#f4bd49', ELIMINATED: '#e46b78',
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

// Retain just the last projected geography across tab changes. Never cache
// nation records, tournament results, colours or selection state.
type GeometryCache = {
  key:string;
  shapes:{key:string; nationId:string; d:string; centroid:[number,number]|null}[];
  pins:{nationId:string; x:number; y:number}[];
  territoryLabels:Map<string,string>;
  landPath:string;
};
let recentGeometry:GeometryCache|undefined;

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  state,
  initialTournamentId,
  qualificationOnly,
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
  const [focusId, setFocusId] = useState('');
  const regionId = qualificationOnly && state.activeTournament && COMP_TO_REGION[state.activeTournament.type];
  const region = REGION_VIEWS.find(r => r.id === regionId);
  const [zoom, setZoom] = useState(region?.zoom ?? 1);
  const [pan, setPan] = useState({ x: region?.panX ?? 0, y: region?.panY ?? 0 });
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
    const list = [...state.tournaments, ...(state.ongoingTournaments ?? [])];
    if (state.activeTournament) list.push(state.activeTournament);
    return list.reverse();
  }, [state.tournaments, state.activeTournament, state.ongoingTournaments]);

  const activeMapTournament = useMemo(
    () => allTournaments.find((t) => t.id === selectedTournId) ?? allTournaments[0] ?? null,
    [allTournaments, selectedTournId]
  );

  const qualifying = lens === 'TOURNAMENT' && (qualificationOnly || activeMapTournament?.status === 'QUALIFYING');
  const tournamentOutcomes = useMemo<Map<string, TournamentOutcome>>(() => {
    if (!activeMapTournament || lens !== 'TOURNAMENT') return new Map();
    return qualifying ? qualificationStatus(activeMapTournament, state.nations)
      : computeTournamentOutcomes(activeMapTournament, state.nations);
  }, [qualifying, lens, activeMapTournament, state.nations]);
  const statusLabel = (id: string) => QUAL_LABELS[(tournamentOutcomes.get(id) ?? 'DNE') as keyof typeof QUAL_LABELS];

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

  // Ratings, standings and hover state change colours, never borders. Preserve
  // entry order because overlapping historical unions consume regions in order.
  const geography = useMemo(() => JSON.stringify(Object.values(mapNations).map(n =>
    [n.id, n.active, n.isHistorical, n.constituentIds]
  )), [mapNations]);

  // Build dynamic GeoJSON paths for current borders (merging active unions/historical empires & splitting UK/Germany/Yemen)
  const mapShapes = useMemo(() => {
    const key=mapYear+'/'+Boolean(state.settings.ignoreWw2Pause)+'/'+geography;
    if(recentGeometry?.key===key) return recentGeometry;
    const topo = worldAtlasRaw as unknown as {
      type: 'Topology';
      objects: { countries: { type: 'GeometryCollection'; geometries: Array<{ type: string; arcs: number[][][]; id?: string; properties?: { name?: string } }> } };
    };
    const geoms = topo.objects.countries.geometries;
    const fc = feature(topo as never, topo.objects.countries as never) as unknown as GeoJSON.FeatureCollection;

    const geomByIso = new Map<string, (typeof geoms)[number]>();
    const featByIso = new Map<string, GeoJSON.Feature>();
    const territoryLabels = new Map<string, string>([
      ['memel_territory', 'Memel Territory'], ['central_lithuania', 'Republic of Central Lithuania'], ['danzig', 'Free City of Danzig'], ['saar_territory', 'Saar Basin Territory'], ['crete', 'Cretan State'],
    ]);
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

    const wholeIreland = mapYear < 1922 || Boolean(mapNations.ireland_united?.active);
    const editions = historicalPartitions.editions;
    const partitions = [
      editions[wholeIreland ? 'homeUnited' : 'homeSplit'],
      historicalPartition(mapYear, state.settings.ignoreWw2Pause),
      mapYear >= 1923 && mapYear < 1948 ? editions.mandate : undefined,
      (mapYear >= 1954 && mapYear < 1975) || mapNations.south_vietnam?.active || mapNations.north_vietnam?.active
        ? editions.vietnam : undefined,
    ].filter(p => p !== undefined);
    // Reserve each footprint before a union or modern polygon can claim it.
    for (const partition of partitions) {
      for (const id of partition.replace) {
        for (const iso of isosByNation.get(id) ?? []) consumedIsos.add(iso);
      }
    }

    // 1. Render active unions / superstates / historical empires first via topojson.merge
    const activeSuperstates = Object.values(mapNations).filter(
      (n) => n.active && n.constituentIds && n.constituentIds.length > 0
    );
    for (const sup of activeSuperstates) {
      if (['uar','bohemia','mandatory_palestine','dutch_east_indies','north_vietnam','north_yemen','south_yemen'].includes(sup.id) || sup.id === 'ireland_united' || (sup.id === 'west_germany' && mapYear >= 1949 && mapYear < 1990)
        || (sup.id === 'rus_emp' && mapYear < 1918)) continue;
      const members = expandConstituents(sup.id);
      const supGeoms: (typeof geoms)[number][] = [];
      const supIsos = new Set<string>();
      for (const mId of members) {
        for (const iso of isosByNation.get(mId) ?? []) {
          // A historical association and its constituent can share an atlas feature.
          if (consumedIsos.has(iso) || supIsos.has(iso)) continue;
          const g = geomByIso.get(iso);
          if (g) {
            supGeoms.push(g);
            supIsos.add(iso);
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
    // Year-level borders for independence and partition in Asia and Africa.
    const regionalUnions: [string, string[], boolean][] = [
      ['dutch_east_indies', ['360'], year < 1945 || Boolean(mapNations.dutch_east_indies?.active)],
      ['uar',year < 1961 ? ['818','760'] : ['818'],year >= 1958 && year < 1971],
      ['cyprus', ['196', 'NCY'], true],
      ['finland', ['246', '248'], true],
      ['pakistan', ['586', '050'], year >= 1947 && year < 1971],
      ['sudan', ['729', '728'], year < 2011],
      ['ethiopia', ['231', '232'], year >= 1952 && year < 1993],
    ];
    if (year === 1945 && mapNations.ussr && !mapNations.ussr.active) {
      // The postwar footprint predates the Soviet association's FIFA debut.
      const sovietIsos = expandConstituents('ussr').flatMap(id => isosByNation.get(id) ?? []);
      regionalUnions.push(['ussr', sovietIsos, sovietIsos.length > 0]);
    }
    for (const [id, codes, applies] of regionalUnions) {
      if (!applies || codes.some(code => consumedIsos.has(code) || !geomByIso.has(code))) continue;
      const region = merge(topo as never, codes.map(code => geomByIso.get(code)) as never);
      codes.forEach(code => consumedIsos.add(code));
      addBoundary('region_' + id, id, region);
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

    for (const partition of partitions) {
      for (const [id, index] of Object.entries(partition.regions)) {
        addBoundary('period_' + id, id, {
          type: 'MultiPolygon', coordinates: historicalPartitions.coordinates[index],
        });
      }
    }
    // Custom unions retain selection and colour on their members' actual outlines.
    for (const sup of activeSuperstates.filter(n => !n.isHistorical)) {
      const members = new Set(expandConstituents(sup.id));
      for (const shape of shapes) if (members.has(shape.nationId)) shape.nationId = sup.id;
    }

    // 4. Explicit small-territory pins and fallback pins for unmapped historical teams.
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
    return recentGeometry={ key, shapes, pins, territoryLabels, landPath };
  }, [geography, mapYear, state.settings.ignoreWw2Pause, pathGen, projection]);

  const getFillColor = (nationId: string): string => {
    if(mapShapes.territoryLabels.has(nationId)) return qualifying ? '#435168' : '#465269';
    const nat = mapNations[nationId];
    if (lens === 'TOURNAMENT' && activeMapTournament) {
      const outcome = tournamentOutcomes.get(nationId) ?? 'DNE';
      if (outcomeFilter && outcome !== outcomeFilter) return '#252d40';
      if (qualifying && outcome === 'DNE') return '#435168';
      return OUTCOME_COLORS[outcome];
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
    if (qualificationOnly) {
      if (outcomeFilter && tournamentOutcomes.get(nationId) !== outcomeFilter) setOutcomeFilter(null);
      setFocusId(nationId);
      return;
    }
    if (selectMode) {
      if (!nat.active) return;
      setSelectedIds((prev) =>
        prev.includes(nationId) ? prev.filter((id) => id !== nationId) : [...prev, nationId]
      );
      return;
    }
    onInspectNation(nationId);
  };

  const [browse,setBrowse]=useState(false);
  const [cursor,setCursor]=useState('');
  const searchMatches=useMemo(()=>{
    const ids=new Set([...mapShapes.shapes,...mapShapes.pins].map(s=>s.nationId));
    for(const n of Object.values(mapNations)) if(n.active) ids.add(n.id);
    if (qualifying) for (const id of tournamentOutcomes.keys()) ids.add(id);
    const q=search.trim().toLowerCase();
    const seen=new Set<string>();
    return [...ids].map(id=>{
      const territory=mapShapes.territoryLabels.get(id);
      const n=territory?undefined:mapNations[id];
      const name=territory??n?.name??id;
      const available=!!n && !!state.nations[id]?.active;
      const rating=archived?activeMapTournament?.strengthSnapshot?.[id]:n?.elo;
      const detail=!n?'Map only':qualifying?statusLabel(id):!n.active?'Inactive':rating==null?n.code:n.code+' · '+Math.round(rating);
      return {id,name,detail,available,inspect:!!n,code:n?.code??''};
    }).sort((a,b)=>Number(b.inspect)-Number(a.inspect)||a.name.localeCompare(b.name))
      .filter(row=>{
        if(seen.has(row.name)) return false;
        seen.add(row.name);
        return (row.name+' '+row.code+' '+row.id).toLowerCase().includes(q);
      });
  },[search,mapShapes,mapNations,state.nations,archived,activeMapTournament,qualifying,tournamentOutcomes]);
  const current=searchMatches.find(n=>n.id===cursor)??searchMatches[0];
  const canAct=current && (selectMode?current.available:current.inspect);
  function actOnChoice(){
    if(canAct) handleNationClick(current.id);
  }
  React.useEffect(()=>{
    setSelectedIds(ids=>ids.filter(id=>state.nations[id]?.active));
  },[state.nations]);

  const hostSet = useMemo(
    () => new Set(activeMapTournament ? getTournamentHostIds(activeMapTournament) : []),
    [activeMapTournament]
  );

  const hoveredNation = hovered ? mapNations[hovered.nationId] : null;
  const selectedSet = useMemo(() => new Set(qualificationOnly ? [focusId] : selectedIds), [qualificationOnly, focusId, selectedIds]);
  const counts = {QUALIFIED: 0, CONTENDING: 0, ELIMINATED: 0};
  if (qualifying) for (const outcome of tournamentOutcomes.values()) counts[outcome as QualificationStatus]++;
  const pinRadius = Math.max(1.4, 4.5 / Math.sqrt(zoom));
  const macaoPin = mapShapes.pins.find(pin => pin.nationId === 'macau');
  const hongKongPin = mapShapes.pins.find(pin => pin.nationId === 'hong_kong');
  // Keep both Pearl River Delta markers clickable at every zoom level.
  const deltaPinOffset = macaoPin && hongKongPin
    ? Math.max(0, (2 * pinRadius + 2 / Math.sqrt(zoom) - (hongKongPin.x - macaoPin.x)) / 2)
    : 0;

  return (
    <div className={qualificationOnly ? "space-y-2" : "space-y-3 p-3.5 lg:p-4"}>
      {!qualificationOnly && <>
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
            <select aria-label="Map tournament"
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
              aria-label="Find nation" aria-controls="map-countries"
              onChange={e=>{setSearch(e.target.value);setCursor('');setBrowse(true)}}
              onKeyDown={e=>{
                if(e.key==='Escape'){setSearch('');setBrowse(false)}
                if(e.key==='Enter'&&browse) actOnChoice();
                if(e.key==='ArrowDown'&&browse){e.preventDefault();document.getElementById('map-countries')?.focus()}
              }}
              placeholder="Find nation..."
              className="w-36 rounded border border-line bg-canvas py-1 pl-7 pr-2 text-xs text-heading"
            />
          </div>
          <button className="fm-btn" aria-expanded={browse} aria-controls="map-directory"
            onClick={()=>setBrowse(!browse)}>Country list</button>
          <button
            type="button"
            aria-pressed={selectMode}
            onClick={() => {
              setSelectMode((v) => !v);
              setBrowse(!selectMode);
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

      <section id="map-directory" hidden={!browse} aria-label="Map directory" className="rounded-lg border border-line bg-surface p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select id="map-countries" size={Math.max(2,Math.min(5,searchMatches.length))} aria-label="Map countries and territories"
            className="min-w-0 flex-auto rounded border border-line bg-inset p-1 text-heading"
            value={current?.id??''} onChange={e=>setCursor(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();actOnChoice()}}}>
            {browse&&searchMatches.map(n=><option className="p-1" key={n.id} value={n.id}>
              {selectedSet.has(n.id)?'✓ ':''}{n.name} · {n.detail}
            </option>)}
          </select>
          <div className="flex flex-wrap items-center gap-2 sm:grid">
            <span role="status">{searchMatches.length} result{searchMatches.length===1?'':'s'} · {current?.name??'No match'}
              {current && (selectMode?!current.available:!current.inspect)?' · Unavailable':current&&selectedSet.has(current.id)?' · Selected':''}</span>
            <button disabled={!canAct} className="fm-btn fm-btn-primary" onClick={actOnChoice}>
              {selectMode?(current&&selectedSet.has(current.id)?'Remove country':'Add country'):'View nation'}
            </button>
            {search&&<button className="fm-btn" onClick={()=>{setSearch('');setCursor('')}}>Clear search</button>}
          </div>
        </div>
      </section>
      </>}
      {qualifying && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div role="group" aria-label="Highlight qualification status" className="flex flex-wrap gap-1.5">
            {(Object.keys(counts) as QualificationStatus[]).map(status => (
              <button type="button" key={status} aria-pressed={outcomeFilter === status}
                onClick={() => { setOutcomeFilter(prev => prev === status ? null : status); setFocusId(''); }}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-2 font-medium text-heading hover:border-accent aria-pressed:ring-2 aria-pressed:ring-accent">
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: OUTCOME_COLORS[status] }} />
                {QUAL_LABELS[status]} <strong className="font-mono-num">{counts[status]}</strong>
              </button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 text-muted"><span className="h-3 w-3 rounded-sm bg-[#435168]" />Not entered</span>
          <span className="text-amber-ink">★ Host</span>
          {qualificationOnly && <select aria-label="Find team by qualification status" value={focusId}
            className="min-w-0 max-w-full rounded-md border border-line bg-surface px-2 py-2 text-heading sm:ml-auto"
            onChange={e => setFocusId(e.target.value)}>
            <option value="">Find a team…</option>
            {searchMatches.filter(row => row.inspect && (!outcomeFilter || row.id === focusId || tournamentOutcomes.get(row.id) === outcomeFilter))
              .map(row => <option key={row.id} value={row.id}>{row.name} · {row.detail}</option>)}
          </select>}
        </div>
      )}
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
            aria-label="Zoom Out" title="Zoom Out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-12 text-center font-mono-num text-[11px] font-bold text-muted">
            <span role="status" aria-label="Map zoom">{zoom.toFixed(1)}x</span>
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(10, Number((z * 1.25).toFixed(2))))}
            className="rounded border border-line bg-surface p-1.5 text-ink hover:text-heading"
            aria-label="Zoom In" title="Zoom In"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyRegionZoom('WORLD')}
            className="rounded border border-line bg-surface p-1.5 text-ink hover:text-heading"
            aria-label="Reset View" title="Reset View"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-Select Action Bar */}
      {!qualificationOnly && selectMode && (
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.07] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-cyan-ink">
                <span role="status">Selected ({selectedIds.length})</span>
                {selectedIds.length>0&&<button className="fm-btn ml-2" onClick={()=>setSelectedIds([])}>Clear selection</button>}
              </span>
              {selectedIds.length === 0 ? (
                <span className="text-muted">Choose active countries on the map or in the country list.</span>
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
                  aria-label="Superstate Name" placeholder="Superstate Name"
                  value={mergeName}
                  onChange={(e) => setMergeName(e.target.value)}
                  className="w-36 rounded border border-line bg-canvas px-2 py-1 text-[11px] text-heading"
                />
                <input
                  type="text"
                  aria-label="Code" placeholder="Code"
                  maxLength={3}
                  value={mergeCode}
                  onChange={(e) => setMergeCode(e.target.value)}
                  className="w-14 rounded border border-line bg-canvas px-2 py-1 text-[11px] uppercase text-heading"
                />
                <select aria-label="Union confederation"
                  value={mergeConf}
                  onChange={(e) => setMergeConf(e.target.value as Confederation)}
                  className="rounded border border-line bg-canvas px-2 py-1 text-[11px] text-heading"
                >
                  {(['UEFA', 'CONMEBOL', 'CONCACAF', 'CAF', 'AFC', 'OFC'] as Confederation[]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input aria-label="Primary union flag color" type="color" value={mergeColor1} onChange={(e) => setMergeColor1(e.target.value)} className="h-6 w-6 rounded bg-transparent" />
                <input aria-label="Secondary union flag color" type="color" value={mergeColor2} onChange={(e) => setMergeColor2(e.target.value)} className="h-6 w-6 rounded bg-transparent" />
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
      <div className="relative overflow-hidden rounded-lg border border-line bg-[#0b0e18]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          aria-label={qualifying ? 'Qualification status by country' : 'World map'}
          className={qualificationOnly
            ? "block min-h-48 max-h-[55vh] w-full cursor-grab touch-none select-none active:cursor-grabbing"
            : "h-[58vh] min-h-[400px] w-full cursor-grab select-none active:cursor-grabbing"}
          onWheel={(e) => {
            if (qualificationOnly) return;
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
            const scale = e.currentTarget.getScreenCTM()?.a || 1;
            setPan((p) => ({
              x: p.x + dx / (zoom * scale),
              y: p.y + dy / (zoom * scale),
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

            <path d={mapShapes.landPath} fill={qualifying ? "#435168" : "#465269"} pointerEvents="none" />
            {mapShapes.shapes.map((s) => {
              const isSel = selectedSet.has(s.nationId);
              const mapOnly = mapShapes.territoryLabels.has(s.nationId);
              const isHov = !mapOnly && hovered?.nationId === s.nationId;
              return (
                <path
                  key={s.key}
                  data-territory={s.nationId}
                  onMouseLeave={()=>setHovered(null)}
                  d={s.d}
                  fill={getFillColor(s.nationId)}
                  stroke={isSel ? '#22d3ee' : isHov ? '#ffffff' : '#0f1320'}
                  strokeWidth={(isSel || isHov ? 1.4 : 0.45) / Math.sqrt(zoom)}
                  strokeLinejoin="round"
                  className={mapOnly ? undefined : "transition-colors duration-100 hover:brightness-110"}
                  onMouseMove={(e) => setHovered({ nationId: s.nationId, x: e.clientX, y: e.clientY })}
                  onClick={() => {
                    if (dragRef.current.moved) return;
                    if (!mapOnly) handleNationClick(s.nationId);
                  }}
                />
              );
            })}

            {mapShapes.pins.map((p) => {
              const isSel = selectedSet.has(p.nationId);
              const x = p === macaoPin ? p.x - deltaPinOffset : p === hongKongPin ? p.x + deltaPinOffset : p.x;
              return (
                <g key={`pin_${p.nationId}`}>
                  {x !== p.x && (
                    <line x1={p.x} x2={x} y1={p.y} y2={p.y} stroke="#ffffff"
                      strokeWidth={0.8 / Math.sqrt(zoom)} pointerEvents="none" />
                  )}
                  <circle
                    data-map-pin={p.nationId}
                    cx={x}
                    cy={p.y}
                    r={pinRadius}
                    fill={getFillColor(p.nationId)}
                    stroke={isSel ? '#22d3ee' : '#ffffff'}
                    strokeWidth={0.8 / Math.sqrt(zoom)}
                    onMouseMove={(e) => setHovered({ nationId: p.nationId, x: e.clientX, y: e.clientY })}
                    onClick={() => {
                      if (dragRef.current.moved) return;
                      handleNationClick(p.nationId);
                    }}
                  />
                </g>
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
                {activeMapTournament.year}: {qualifying ? statusLabel(hoveredNation.id) : (tournamentOutcomes.get(hoveredNation.id) ?? 'DNE').replace('DNE','DNE · Did not participate').replace('_', ' ')}
                {hostSet.has(hoveredNation.id) ? ' · HOST ★' : ''}
              </div>
            )}
          </div>
        )}
      </div>

      {qualificationOnly && focusId && mapNations[focusId] && (
        <div role="status" className="flex flex-wrap items-center gap-2 text-xs text-heading">
          <NationFlag nation={mapNations[focusId]} year={mapYear} size="xs" />
          <strong>{mapNations[focusId].name}</strong> · {statusLabel(focusId)}
          <button type="button" className="font-semibold text-accent-ink" onClick={() => onInspectNation(focusId)}>View nation</button>
        </div>
      )}
      {/* Legend Bar */}
      {!qualifying && <div className="fm-panel flex flex-wrap items-center gap-3 rounded-lg px-4 py-2 text-[11px]">
        {lens === 'CONFEDERATIONS' &&
          (Object.entries(CONF_COLORS) as [Confederation, string][]).map(([c, col]) => (
            <span key={c} className="inline-flex items-center gap-1.5 text-ink">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: col }} />
              {c}
            </span>
          ))}
        {lens === 'ELO' && (
          <div className="w-64 max-w-full" aria-label="Continuous Elo scale from 800 to 2200">
            <div className="h-2 rounded-full" style={{background: `linear-gradient(to right in srgb, ${ELO_PALETTE.join(',')})`}} />
            <div className="mt-1 flex justify-between font-mono-num text-ink"><span>800</span><span>1500</span><span>2200</span></div>
          </div>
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
      </div>}
      <p className="text-[10px] text-muted">{mapYear} football associations · European frontiers use regional period snapshots.
        {' '}<a className="underline" href="./boundaries/SOURCES.txt" target="_blank" rel="noreferrer">Map sources and dates</a>
        {mapYear >= 1949 && mapYear < 1990 && (
          <> · German borders © <a className="underline" href="https://www.bkg.bund.de" target="_blank" rel="noreferrer">BKG</a> 2026,
            {' '}<a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>,
            simplified and fitted to the atlas.</>
        )}
      </p>
    </div>
  );
};
