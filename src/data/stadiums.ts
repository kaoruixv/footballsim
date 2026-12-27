import {simulationRandom,simulationRules} from '../engine/simulationContext';
import {validateVenue,requireNation} from './catalogue';
import modernGrounds from './modernGrounds.json';
import {ALL_NATION_LIST} from './nations';
import { qualifierGroundsByNation } from './qualifierVenues';
import { CompetitionType, Match, Nation, Stadium } from '../types';
import { getNationGeography } from './geography';

let activeCustomStadiums: Stadium[] = [];

export function setActiveCustomStadiums(list: Stadium[]): void {
  activeCustomStadiums = list;
}

export function getActiveCustomStadiums(): Stadium[] {
  return simulationRules()?.venues ?? activeCustomStadiums;
}

type S = Stadium;

function st(
  id: string,
  name: string,
  city: string,
  nationId: string,
  openedYear: number,
  capacity: number,
  lat: number,
  lng: number,
  opts?: {
    demolishedYear?: number;
    observedYears?: number[];
    eraNames?: { untilYear: number; name: string }[];
    altitude?: Stadium['altitude'];
    climate?: Stadium['climate'];
    isFlagship?: boolean;
  }
): S {
  return {
    oceanicGroup: ['argentina','bolivia','brazil','canada','chile','colombia','costa_rica','ecuador','el_salvador','jamaica','mexico','panama','paraguay','peru','uruguay','usa','venezuela'].includes(nationId)
      ? 'AMERICAS' : ['australia','new_zealand'].includes(nationId) ? 'OCEANIA' : 'EURASIA_AFRICA',
    id,
    name,
    city,
    nationId,
    openedYear,
    capacity,
    lat,
    lng,
    altitude: opts?.altitude ?? 'NONE',
    climate: opts?.climate ?? 'COLD_TEMPERATE',
    demolishedYear: opts?.demolishedYear,
    observedYears: opts?.observedYears,
    eraNames: opts?.eraNames,
    isFlagship: opts?.isFlagship,
  };
}

export const HISTORICAL_STADIUMS: Stadium[] = [
  // National Archives of Malaysia, Puspawangsa 3/2015 p.20; https://rsssf.org/tablesm/merdeka57.html
  st('mas_merdeka','Stadium Merdeka','Kuala Lumpur','malaysia',1957,0,3.141,101.667,{observedYears:[1957,1981,1985,1993]}),
  // Match-specific attestations. Opening dates and ground coordinates are unknown.
  // https://rsssf.org/tablesu/ussr-intres1135.html
  {...st('rus_sokolniki','Sokolnicheskiy Sport Club ground','Moscow','rus_emp',0,0,55.75,37.62,{observedYears:[1912]}),estimatedCoordinates:true},
  // https://en.wikipedia.org/wiki/1967_South_Vietnam_Independence_Cup
  {...st('svn_cong_hoa','Cộng Hòa Stadium','Saigon','south_vietnam',0,0,10.78,106.70,{observedYears:[1967]}),estimatedCoordinates:true},
  // https://www.11v11.com/matches/somalia-v-niger%2A-27-july-1980-236010/
  {...st('som_city','City Stadium','Mogadishu','somalia',0,0,2.04,45.34,{observedYears:[1980]}),estimatedCoordinates:true},
  // https://en.wikipedia.org/wiki/South_Yemen_national_football_team
  {...st('sye_mortayer','Mortayer Yard','Aden','south_yemen',0,0,12.80,45.03,{observedYears:[1985]}),estimatedCoordinates:true},
  // https://www.oceaniafootball.com/cook-islands-make-history-with-landmark-truimph-over-tahiti/
  {...st('cok_cifa', 'CIFA Complex', 'Rarotonga', 'cook_islands', 0, 0, -21.21, -159.78, {observedYears:[2026]}),estimatedCoordinates:true},
  // https://www.magyarfutball.hu/en/merkozesek/1906-10-07/cseh-_es_morvaorszag-magyarorszag
  {...st('boh_slavia', 'Hřiště Slavie na Letné', 'Prague', 'bohemia', 0, 0, 50.09, 14.42, {observedYears:[1906]}),estimatedCoordinates:true},
  // https://saar-fv.de/service/die-geschichte-des-saarfussballs/
  st('ger_old_ludwigspark', 'Ludwigsparkstadion', 'Saarbrücken', 'germany', 1953, 0, 49.249, 6.985, {demolishedYear:2016}),
  // Both 1965 Australia–DPR Korea legs: https://socceroos.com.au/news/story-behind-1965-socceroos
  st('cam_olympic', 'Olympic Stadium', 'Phnom Penh', 'cambodia', 1964, 50000, 11.558, 104.912),
  // Postwar reopening and 1982 renaming: https://stadiumdb.com/stadiums/pkr/kim_il_sung_stadium
  // Senior fixtures here and at May Day: https://world.kbs.co.kr/service/contents_view.htm?board_seq=372780&lang=e
  st('prk_moranbong', 'Kim Il Sung Stadium', 'Pyongyang', 'north_korea', 1969, 50000, 39.041, 125.753, { eraNames: [{ untilYear: 1981, name: 'Moranbong Stadium' }], isFlagship: true }),
  st('prk_may_day', 'Rungrado May Day Stadium', 'Pyongyang', 'north_korea', 1989, 114000, 39.050, 125.775),
  // https://national-football-teams.com/stadium/2517/Yanggakdo_Stadium.html
  // Pitch removed during renovation: https://en.wikipedia.org/wiki/Yanggakdo_Stadium
  st('prk_yanggakdo', 'Yanggakdo Stadium', 'Pyongyang', 'north_korea', 1989, 30000, 38.992, 125.744, { demolishedYear: 2017 }),
  // Expanded catalogue (sources/coordinate and capacity caveats in docs/database-coverage.md).
  {...st("fifa_400118938","Astana Arena","Astana","kazakhstan",2009,30000,51.128,71.43,{isFlagship:true}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400119013","Almaty Central Stadium","Almaty","kazakhstan",1958,23804,43.238,76.945,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("kaz_shymkent","Kazhymukan Munaitpasov Stadium","Shymkent","kazakhstan",1969,20000,42.316,69.59,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("kaz_shakhtyor","Shakhtyor Stadium","Karagandy","kazakhstan",1958,19500,49.806,73.085,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("kaz_aktobe","Koblandy Batyr Stadium","Aktobe","kazakhstan",1975,12800,50.283,57.167,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("kaz_pavlodar","Pavlodar Central Stadium","Pavlodar","kazakhstan",1947,11828,52.276,76.95,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("kaz_kostanay","Kostanay Central Stadium","Kostanay","kazakhstan",1964,8323,53.214,63.624,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("kaz_zhetysu","Zhetysu Stadium","Taldykorgan","kazakhstan",1982,5500,45.015,78.373,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400118951","Bilino Polje","Zenica","bosnia",1972,13700,44.203,17.907,{isFlagship:true}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400119035","Grbavica Stadium","Sarajevo","bosnia",1953,13057,43.856,18.413,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400254704","Koševo Stadium","Sarajevo","bosnia",1947,34700,43.856,18.413,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("bih_banja_luka","Banja Luka City Stadium","Banja Luka","bosnia",1937,10030,44.772,17.191,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("bih_mostar","Stadion pod Bijelim Brijegom","Mostar","bosnia",1971,9000,43.343,17.807,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400245057","Stade Mustapha Ben Jannet","Monastir","tunisia",1958,20000,35.777,10.826,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400245185","Stade Taïeb Mhiri","Sfax","tunisia",1938,11000,34.74,10.76,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400245196","Stade Olympique de Sousse","Sousse","tunisia",1973,28000,35.825,10.637,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400245227","Stade Chedly Zouiten","Tunis","tunisia",1942,18000,36.806,10.182,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("tun_bizerte","15 October Stadium","Bizerte","tunisia",1990,20000,37.274,9.873,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("tun_kairouan","Stade Ali Zouaoui","Kairouan","tunisia",1999,15000,35.678,10.101,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400118953","GSP Stadium","Strovolos","cyprus",1999,22859,35.107,33.363,{isFlagship:true}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400255769","Makario Stadium","Egkomi","cyprus",1978,16440,35.153,33.313,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400254990","Tsirio Stadium","Limassol","cyprus",1975,13261,34.707,33.02,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400248649","Antonis Papadopoulos Stadium","Larnaca","cyprus",1986,9319,34.922,33.625,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400159063","AEK Arena","Larnaca","cyprus",2016,8058,34.922,33.625,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400020857","Alphamega Stadium","Kolossi","cyprus",2022,10300,34.675,32.934,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400254725","Tasos Markou Stadium","Paralimni","cyprus",1996,5800,35.039,33.982,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("cyp_paphos","Stelios Kyriakides Stadium","Paphos","cyprus",1985,9394,34.776,32.424,{}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400118973","A. Le Coq Arena","Tallinn","estonia",2001,14336,59.437,24.754,{isFlagship:true}), estimatedCoordinates:true, coordinateBasis:"city"},
  {...st("fifa_400245228","Stade Olympique El Menzah","Tunis","tunisia",1967,39858,36.806,10.182,{demolishedYear:2024}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400198440","Estadio Campeón del Siglo","Montevideo","uruguay",2016,40005,-34.85,-56.05,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("uru_franzini","Estadio Luis Franzini","Montevideo","uruguay",1963,16000,-34.91,-56.16,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("uru_olimpico","Estadio Olímpico","Montevideo","uruguay",1923,6000,-34.89,-56.22,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("chi_sausalito","Estadio Sausalito","Viña del Mar","chile",1929,23423,-33.02,-71.55,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("chi_el_teniente","Estadio El Teniente","Rancagua","chile",1945,14450,-34.17,-70.74,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("chi_la_portada","Estadio La Portada","La Serena","chile",1952,18500,-29.9,-71.25,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("chi_santa_laura","Estadio Santa Laura","Santiago","chile",1922,19000,-33.4,-70.65,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("chi_german_becker","Estadio Germán Becker","Temuco","chile",1965,18936,-38.74,-72.6,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("chi_calvo","Estadio Calvo y Bascuñán","Antofagasta","chile",1964,21178,-23.65,-70.4,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400176928","Estadio San Carlos de Apoquindo","Santiago","chile",1988,20000,-33.4,-70.5,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400242035","Commonwealth Stadium","Edmonton","canada",1978,56136,53.56,-113.48,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400217397","Saputo Stadium","Montreal","canada",2008,19619,45.56,-73.55,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400218490","Tim Hortons Field","Hamilton","canada",2014,24000,43.25,-79.83,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("den_brondby","Brøndby Stadion","Brøndby","denmark",1965,29000,55.65,12.42,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("den_esbjerg","Blue Water Arena","Esbjerg","denmark",1955,18000,55.48,8.45,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("den_odense","Odense Stadion","Odense","denmark",1941,15633,55.4,10.35,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("den_aalborg","Aalborg Stadion","Aalborg","denmark",1960,10500,57.05,9.9,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400118981","Estádio Municipal de Aveiro","Aveiro","portugal",2003,30970,40.64,-8.6,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400248650","Estádio Municipal de Braga","Braga","portugal",2003,30286,41.56,-8.43,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400118961","Estádio Algarve","Faro","portugal",2004,30002,37.09,-7.97,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400249362","Estádio Dom Afonso Henriques","Guimarães","portugal",1965,30452,41.44,-8.3,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400216605","Estádio Cidade de Coimbra","Coimbra","portugal",2003,30210,40.2,-8.41,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400254972","Estádio Dr. Magalhães Pessoa","Leiria","portugal",1966,29313,39.75,-8.81,{climate:'MEDITERRANEAN'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400245871","Euroborg","Groningen","netherlands",2006,22550,53.21,6.59,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400255001","GelreDome","Arnhem","netherlands",1998,25000,51.96,5.89,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400249093","Goffertstadion","Nijmegen","netherlands",1939,12650,51.82,5.84,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400249129","Stadion Galgenwaard","Utrecht","netherlands",1936,23750,52.08,5.15,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400246004","Estadio Olímpico Pascual Guerrero","Cali","colombia",1937,33130,3.43,-76.54,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("col_palogrande","Estadio Palogrande","Manizales","colombia",1994,31611,5.06,-75.49,{altitude:'MODERATE',climate:'TROPICAL_HUMID'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("col_pereira","Estadio Hernán Ramírez Villegas","Pereira","colombia",1971,30297,4.8,-75.75,{altitude:'MODERATE',climate:'TROPICAL_HUMID'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400020089","Opus Arena","Osijek","croatia",2023,13005,45.56,18.69,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400119034","Stadion Gradski vrt","Osijek","croatia",1980,18856,45.56,18.69,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400249075","Stadion Varteks","Varaždin","croatia",1931,10800,46.31,16.34,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("cro_kantrida","Stadion Kantrida","Rijeka","croatia",1913,10600,45.34,14.41,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("cro_aldo_drosina","Stadion Aldo Drosina","Pula","croatia",1994,9800,44.87,13.85,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("ksa_faisal","Prince Faisal bin Fahd Stadium","Riyadh","saudi_arabia",1969,22000,24.67,46.72,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("ksa_dammam","Prince Mohammed bin Fahd Stadium","Dammam","saudi_arabia",1973,22042,26.43,50.1,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("ksa_abha","Prince Sultan bin Abdulaziz Stadium","Abha","saudi_arabia",1984,20000,18.23,42.51,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("egy_suez","Egyptian Army Stadium","Suez","egypt",2009,45000,29.97,32.55,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("egy_contractors","Arab Contractors Stadium","Cairo","egypt",1979,35000,30.05,31.27,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("egy_30june","30 June Stadium","Cairo","egypt",2009,30000,30.05,31.27,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("egy_salam","Al-Salam Stadium","Cairo","egypt",2009,30000,30.13,31.41,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("egy_misr","Misr Stadium","New Administrative Capital","egypt",2024,93940,30.02,31.78,{climate:'ARID_HOT'}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400254996","Kadriorg Stadium","Tallinn","estonia",1926,5000,59.44,24.78,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("est_narva","Narva Kreenholm Stadium","Narva","estonia",1969,1065,59.364,28.185,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("est_parnu","Pärnu Rannastaadion","Pärnu","estonia",1929,1500,58.37,24.5,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400118982","Skonto Stadium","Riga","latvia",2000,8087,56.96,24.12,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400243393","Daugava Stadium","Riga","latvia",1958,10461,56.95,24.15,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400248660","Darius and Girėnas Stadium","Kaunas","lithuania",1925,15026,54.9,23.94,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400248657","ARVI Football Arena","Marijampolė","lithuania",2008,6250,54.56,23.35,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  {...st("fifa_400118939","LFF Stadium","Vilnius","lithuania",2004,5067,54.67,25.29,{}),estimatedCoordinates:true,coordinateBasis:"city"},
  // ================= ENGLAND =================
  st('eng_old_wembley', 'Wembley Stadium (Empire Stadium)', 'London', 'england', 1923, 82000, 51.556, -0.279, { demolishedYear: 2000, eraNames: [{ untilYear: 1948, name: 'Empire Stadium' }], isFlagship: true }),
  st('eng_new_wembley', 'Wembley Stadium', 'London', 'england', 2007, 90000, 51.556, -0.279, { isFlagship: true }),
  st('eng_white_city', 'White City Stadium', 'London', 'england', 1908, 68000, 51.512, -0.227, { demolishedYear: 1985 }),
  st('eng_stamford_bridge', 'Stamford Bridge', 'London', 'england', 1877, 40341, 51.481, -0.191),
  st('eng_old_trafford', 'Old Trafford', 'Manchester', 'england', 1910, 74310, 53.463, -2.291),
  st('eng_anfield', 'Anfield', 'Liverpool', 'england', 1884, 61276, 53.431, -2.961),
  st('eng_st_james', "St James' Park", 'Newcastle', 'england', 1892, 52305, 54.975, -1.622),
  st('eng_villa_park', 'Villa Park', 'Birmingham', 'england', 1897, 42657, 52.509, -1.885),
  st('eng_hillsborough', 'Hillsborough Stadium', 'Sheffield', 'england', 1899, 39732, 53.411, -1.501),
  st('eng_emirates', 'Emirates Stadium', 'London', 'england', 2006, 60704, 51.555, -0.108),
  st('eng_etihad', 'City of Manchester Stadium', 'Manchester', 'england', 2002, 53400, 53.483, -2.200),
  st('eng_tottenham', 'Tottenham Hotspur Stadium', 'London', 'england', 2019, 62850, 51.604, -0.066),
  st('eng_elland_road', 'Elland Road', 'Leeds', 'england', 1897, 37608, 53.778, -1.572),
  st('eng_london_stad', 'London Stadium', 'London', 'england', 2012, 62500, 51.539, -0.017),

  // ================= SCOTLAND / WALES / IRELAND =================
  st('sco_hampden', 'Hampden Park', 'Glasgow', 'scotland', 1903, 51866, 55.826, -4.252, { isFlagship: true }),
  st('sco_ibrox', 'Ibrox Stadium', 'Glasgow', 'scotland', 1899, 50987, 55.853, -4.309),
  st('sco_celtic_park', 'Celtic Park', 'Glasgow', 'scotland', 1892, 60411, 55.850, -4.206),
  st('sco_murrayfield', 'Murrayfield Stadium', 'Edinburgh', 'scotland', 1925, 67144, 55.942, -3.241),
  st('wal_millennium', 'Principality Stadium', 'Cardiff', 'wales', 1999, 73931, 51.478, -3.183, { isFlagship: true }),
  st('wal_cardiff_arms', 'Cardiff Arms Park', 'Cardiff', 'wales', 1881, 53000, 51.479, -3.183, { demolishedYear: 1997 }),
  st('wal_cardiff_city', 'Cardiff City Stadium', 'Cardiff', 'wales', 2009, 33280, 51.473, -3.203),
  st('irl_lansdowne', 'Lansdowne Road', 'Dublin', 'ireland', 1872, 36000, 53.335, -6.228, { demolishedYear: 2007 }),
  st('irl_aviva', 'Aviva Stadium', 'Dublin', 'ireland', 2010, 51711, 53.335, -6.228, { isFlagship: true }),
  st('irl_croke', 'Croke Park', 'Dublin', 'ireland', 1913, 82300, 53.361, -6.251),
  st('nir_windsor', 'Windsor Park', 'Belfast', 'n_ireland', 1905, 18500, 54.583, -5.955, { isFlagship: true }),

  // ================= FRANCE =================
  st('fra_colombes', 'Stade Yves-du-Manoir (Colombes)', 'Paris', 'france', 1907, 45000, 48.929, 2.248, { isFlagship: true }),
  st('fra_parc_princes', 'Parc des Princes', 'Paris', 'france', 1897, 47929, 48.841, 2.253),
  st('fra_stade_france', 'Stade de France', 'Saint-Denis', 'france', 1998, 80698, 48.924, 2.360, { isFlagship: true }),
  st('fra_velodrome', 'Stade Vélodrome', 'Marseille', 'france', 1937, 67394, 43.270, 5.396, { climate: 'MEDITERRANEAN' }),
  st('fra_groupama', 'Parc Olympique Lyonnais', 'Lyon', 'france', 2016, 59186, 45.765, 4.982),
  st('fra_pierre_mauroy', 'Stade Pierre-Mauroy', 'Lille', 'france', 2012, 50186, 50.612, 3.130),
  st('fra_chaban', 'Stade Chaban-Delmas', 'Bordeaux', 'france', 1938, 34462, 44.829, -0.598),
  st('fra_matmut', 'Matmut Atlantique', 'Bordeaux', 'france', 2015, 42115, 44.897, -0.562),
  st('fra_beaujoire', 'Stade de la Beaujoire', 'Nantes', 'france', 1984, 35322, 47.256, -1.525),
  st('fra_geoffroy', 'Stade Geoffroy-Guichard', 'Saint-Étienne', 'france', 1931, 41965, 45.461, 4.390),
  st('fra_toulouse', 'Stadium de Toulouse', 'Toulouse', 'france', 1937, 33150, 43.583, 1.434, { climate: 'MEDITERRANEAN' }),
  st('fra_allianz', 'Allianz Riviera', 'Nice', 'france', 2013, 36178, 43.705, 7.193, { climate: 'MEDITERRANEAN' }),

  // ================= ITALY =================
  st('ita_pnf', 'Stadio Nazionale PNF', 'Rome', 'italy', 1911, 47300, 41.927, 12.473, { demolishedYear: 1953, climate: 'MEDITERRANEAN', isFlagship: true }),
  st('ita_olimpico', 'Stadio Olimpico', 'Rome', 'italy', 1953, 70634, 41.934, 12.455, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('ita_san_siro', 'Stadio Giuseppe Meazza (San Siro)', 'Milan', 'italy', 1926, 75817, 45.478, 9.124, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('ita_maradona', 'Stadio Diego Armando Maradona', 'Naples', 'italy', 1959, 54726, 40.828, 14.193, { eraNames: [{ untilYear: 2020, name: 'Stadio San Paolo' }], climate: 'MEDITERRANEAN' }),
  st('ita_juventus', 'Juventus Stadium', 'Turin', 'italy', 2011, 41507, 45.110, 7.641),
  st('ita_comunale', 'Stadio Olimpico Grande Torino', 'Turin', 'italy', 1933, 28177, 45.042, 7.650, { eraNames: [{ untilYear: 2005, name: 'Stadio Comunale' }] }),
  st('ita_franchi', 'Stadio Artemio Franchi', 'Florence', 'italy', 1931, 43147, 43.781, 11.282, { climate: 'MEDITERRANEAN' }),
  st('ita_dallara', "Stadio Renato Dall'Ara", 'Bologna', 'italy', 1927, 36462, 44.492, 11.310, { climate: 'MEDITERRANEAN' }),
  st('ita_san_nicola', 'Stadio San Nicola', 'Bari', 'italy', 1990, 58270, 41.085, 16.840, { climate: 'MEDITERRANEAN' }),
  st('ita_ferraris', 'Stadio Luigi Ferraris', 'Genoa', 'italy', 1911, 36599, 44.416, 8.953, { climate: 'MEDITERRANEAN' }),

  // ================= SPAIN =================
  st('esp_chamartin', 'Estadio de Chamartín', 'Madrid', 'spain', 1924, 22500, 40.453, -3.688, { demolishedYear: 1947, climate: 'MEDITERRANEAN' }),
  st('esp_bernabeu', 'Estadio Santiago Bernabéu', 'Madrid', 'spain', 1947, 81044, 40.453, -3.688, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('esp_metropolitano', 'Estadio Metropolitano', 'Madrid', 'spain', 2017, 70460, 40.436, -3.599, { climate: 'MEDITERRANEAN' }),
  st('esp_les_corts', 'Camp de Les Corts', 'Barcelona', 'spain', 1922, 60000, 41.385, 2.134, { demolishedYear: 1966, climate: 'MEDITERRANEAN' }),
  st('esp_camp_nou', 'Camp Nou', 'Barcelona', 'spain', 1957, 99354, 41.381, 2.123, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('esp_cartuja', 'Estadio de La Cartuja', 'Seville', 'spain', 1999, 57619, 37.417, -6.005, { climate: 'MEDITERRANEAN' }),
  st('esp_pizjuan', 'Estadio Ramón Sánchez Pizjuán', 'Seville', 'spain', 1958, 43883, 37.384, -5.971, { climate: 'MEDITERRANEAN' }),
  st('esp_mestalla', 'Estadio Mestalla', 'Valencia', 'spain', 1923, 49430, 39.475, -0.358, { climate: 'MEDITERRANEAN' }),
  st('esp_old_san_mames', 'San Mamés (1913)', 'Bilbao', 'spain', 1913, 39750, 43.264, -2.949, { demolishedYear: 2013 }),
  st('esp_san_mames', 'Estadio San Mamés', 'Bilbao', 'spain', 2013, 53331, 43.264, -2.949),
  st('esp_anoeta', 'Estadio Anoeta', 'San Sebastián', 'spain', 1993, 39313, 43.301, -1.974),
  st('esp_riazor', 'Estadio Riazor', 'A Coruña', 'spain', 1944, 32660, 43.369, -8.417),

  // ================= PORTUGAL =================
  st('por_nacional', 'Estádio Nacional do Jamor', 'Lisbon', 'portugal', 1944, 37593, 38.709, -9.261, { climate: 'MEDITERRANEAN' }),
  st('por_luz_old', 'Estádio da Luz (1954)', 'Lisbon', 'portugal', 1954, 120000, 38.753, -9.185, { demolishedYear: 2003, climate: 'MEDITERRANEAN', isFlagship: true }),
  st('por_luz', 'Estádio da Luz', 'Lisbon', 'portugal', 2003, 64642, 38.753, -9.185, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('por_dragao', 'Estádio do Dragão', 'Porto', 'portugal', 2003, 50033, 41.162, -8.584, { climate: 'MEDITERRANEAN' }),
  st('por_alvalade', 'Estádio José Alvalade', 'Lisbon', 'portugal', 2003, 50095, 38.761, -9.161, { climate: 'MEDITERRANEAN' }),

  // ================= GERMANY / WEST & EAST GERMANY =================
  st('ger_olympiastadion', 'Olympiastadion', 'Berlin', 'germany', 1936, 74475, 52.515, 13.240, { isFlagship: true }),
  st('ger_munich_oly', 'Olympiastadion München', 'Munich', 'germany', 1972, 69250, 48.173, 11.547),
  st('ger_allianz', 'Allianz Arena', 'Munich', 'germany', 2005, 75024, 48.219, 11.625, { isFlagship: true }),
  st('ger_westfalen', 'Signal Iduna Park (Westfalenstadion)', 'Dortmund', 'germany', 1974, 81365, 51.493, 7.452),
  st('ger_waldstadion', 'Waldstadion (Deutsche Bank Park)', 'Frankfurt', 'germany', 1925, 58000, 50.069, 8.645),
  st('ger_volkspark', 'Volksparkstadion', 'Hamburg', 'germany', 1953, 57000, 53.587, 9.899),
  st('ger_neckar', 'MHPArena (Neckarstadion)', 'Stuttgart', 'germany', 1933, 60058, 48.792, 9.232),
  st('ger_cologne', 'RheinEnergieStadion (Müngersdorfer)', 'Cologne', 'germany', 1923, 50000, 50.933, 6.875),
  st('ger_schalke', 'Arena AufSchalke', 'Gelsenkirchen', 'germany', 2001, 62271, 51.555, 7.068),
  st('ger_old_dusseldorf', 'Rheinstadion', 'Düsseldorf', 'germany', 1926, 0, 51.262, 6.733, {demolishedYear:2002}),
  st('ger_dusseldorf', 'Merkur Spiel-Arena', 'Düsseldorf', 'germany', 2004, 54600, 51.262, 6.733, {eraNames:[{untilYear:2008,name:'LTU Arena'},{untilYear:2017,name:'Esprit Arena'}]}),
  st('ger_old_leipzig', 'Zentralstadion', 'Leipzig', 'germany', 1956, 0, 51.346, 12.348, { demolishedYear: 1995 }),
  st('ger_leipzig', 'Red Bull Arena', 'Leipzig', 'germany', 2004, 47069, 51.346, 12.348, { eraNames: [{ untilYear: 2009, name: 'Zentralstadion' }] }),
  st('ger_hannover', 'Niedersachsenstadion', 'Hanover', 'germany', 1954, 49200, 52.360, 9.731),

  // ================= NETHERLANDS / BELGIUM / SWITZERLAND / AUSTRIA =================
  st('ned_oly', 'Olympisch Stadion', 'Amsterdam', 'netherlands', 1928, 34000, 52.343, 4.854),
  st('ned_jca', 'Johan Cruyff Arena', 'Amsterdam', 'netherlands', 1996, 55865, 52.314, 4.942, { isFlagship: true }),
  st('ned_kuip', 'De Kuip (Stadion Feijenoord)', 'Rotterdam', 'netherlands', 1937, 51117, 51.894, 4.523),
  st('ned_philips', 'Philips Stadion', 'Eindhoven', 'netherlands', 1913, 35119, 51.442, 5.467),
  st('bel_king_baudouin', 'King Baudouin Stadium', 'Brussels', 'belgium', 1930, 50093, 50.896, 4.334, { eraNames: [{ untilYear: 1995, name: 'Heysel Stadium' }], isFlagship: true }),
  st('bel_antwerp', 'Bosuilstadion', 'Antwerp', 'belgium', 1923, 21000, 51.232, 4.472),
  st('bel_bruges', 'Jan Breydel Stadium', 'Bruges', 'belgium', 1975, 29062, 51.193, 3.181),
  st('bel_sclessin', 'Stade Maurice Dufrasne', 'Liège', 'belgium', 1909, 27670, 50.610, 5.543),
  st('sui_old_wankdorf', 'Wankdorf Stadium (1925)', 'Bern', 'switzerland', 1925, 64000, 46.963, 7.465, { demolishedYear: 2001, isFlagship: true }),
  st('sui_wankdorf', 'Stadion Wankdorf', 'Bern', 'switzerland', 2005, 31500, 46.963, 7.465),
  st('sui_st_jakob', 'St. Jakob-Park', 'Basel', 'switzerland', 1954, 38512, 47.541, 7.620, { isFlagship: true }),
  st('sui_charmilles', 'Stade des Charmilles', 'Geneva', 'switzerland', 1930, 25000, 46.209, 6.118, { demolishedYear: 2002 }),
  st('sui_geneve', 'Stade de Genève', 'Geneva', 'switzerland', 2003, 30084, 46.178, 6.127),
  st('sui_letzigrund', 'Letzigrund', 'Zurich', 'switzerland', 1925, 26104, 47.383, 8.504),
  st('aut_happel', 'Ernst-Happel-Stadion', 'Vienna', 'austria', 1931, 50865, 48.207, 16.421, { eraNames: [{ untilYear: 1992, name: 'Praterstadion' }], isFlagship: true }),
  st('aut_wals', 'Red Bull Arena', 'Salzburg', 'austria', 2003, 30188, 47.816, 12.998),

  // ================= CENTRAL / NORTHERN / EASTERN EUROPE =================
  st('hun_nepstadion', 'Népstadion (Puskás Ferenc)', 'Budapest', 'hungary', 1953, 70000, 47.503, 19.098, { demolishedYear: 2016, isFlagship: true }),
  st('hun_puskas', 'Puskás Aréna', 'Budapest', 'hungary', 2019, 67215, 47.503, 19.098, { isFlagship: true }),
  st('hun_ulloi', 'Groupama Aréna (Üllői út)', 'Budapest', 'hungary', 1911, 22000, 47.476, 19.095),
  st('cze_strahov', 'Great Strahov Stadium', 'Prague', 'czechia', 1926, 56000, 50.081, 14.388),
  st('cze_letna', 'Stadion Letná', 'Prague', 'czechia', 1917, 18887, 50.100, 14.416),
  st('cze_eden', 'Fortuna Arena (Eden)', 'Prague', 'czechia', 2008, 19370, 50.068, 14.472, { isFlagship: true }),
  st('svk_old_tehelne', 'Tehelné pole', 'Bratislava', 'slovakia', 1940, 0, 48.164, 17.136, {demolishedYear:2010}),
  st('svk_tehelne', 'Národný futbalový štadión', 'Bratislava', 'slovakia', 2019, 22500, 48.164, 17.136, { isFlagship: true }),
  st('pol_warsaw_nat', 'PGE Narodowy', 'Warsaw', 'poland', 2012, 58580, 52.239, 21.046, { isFlagship: true }),
  st('pol_silesian', 'Stadion Śląski', 'Chorzów', 'poland', 1956, 54378, 50.288, 18.973),
  st('pol_gdansk', 'Polsat Plus Arena', 'Gdańsk', 'poland', 2011, 41620, 54.390, 18.640),
  st('pol_wroclaw', 'Tarczyński Arena', 'Wrocław', 'poland', 2011, 45105, 51.141, 16.944),
  st('pol_poznan', 'Stadion Poznań', 'Poznań', 'poland', 1980, 42837, 52.398, 16.858),
  st('swe_rasunda', 'Råsunda Stadium', 'Stockholm', 'sweden', 1937, 36608, 59.363, 17.996, { demolishedYear: 2012, isFlagship: true }),
  st('swe_friends', 'Strawberry Arena (Friends Arena)', 'Stockholm', 'sweden', 2012, 50000, 59.373, 18.000, { isFlagship: true }),
  st('swe_ullevi', 'Ullevi', 'Gothenburg', 'sweden', 1958, 43000, 57.706, 11.987),
  st('den_parken', 'Parken Stadium', 'Copenhagen', 'denmark', 1992, 38065, 55.703, 12.572, { isFlagship: true }),
  st('den_idraet', 'Idrætsparken', 'Copenhagen', 'denmark', 1911, 45000, 55.703, 12.572, { demolishedYear: 1990 }),
  st('nor_ullevaal', 'Ullevaal Stadion', 'Oslo', 'norway', 1926, 28000, 59.949, 10.734, { isFlagship: true }),
  st('fin_oly', 'Helsinki Olympic Stadium', 'Helsinki', 'finland', 1938, 36200, 60.187, 24.927, { isFlagship: true }),
  st('gre_oaka', 'Athens Olympic Stadium', 'Athens', 'greece', 1982, 69618, 38.036, 23.788, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('gre_karaiskakis', 'Karaiskakis Stadium', 'Piraeus', 'greece', 1895, 33334, 37.946, 23.664, { climate: 'MEDITERRANEAN' }),
  st('tur_ataturk', 'Atatürk Olympic Stadium', 'Istanbul', 'turkey', 2002, 74753, 41.074, 28.766, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('tur_rams', 'Rams Park', 'Istanbul', 'turkey', 2011, 52280, 41.103, 28.991, { climate: 'MEDITERRANEAN' }),
  st('tur_fener', 'Şükrü Saracoğlu Stadium', 'Istanbul', 'turkey', 1908, 47834, 40.988, 29.037, { climate: 'MEDITERRANEAN' }),
  st('rou_national', 'Arena Națională', 'Bucharest', 'romania', 2011, 55634, 44.437, 26.153, { isFlagship: true }),
  st('rou_23aug', 'Stadionul Național (23 August)', 'Bucharest', 'romania', 1953, 60120, 44.437, 26.153, { demolishedYear: 2007 }),
  st('bul_levski', 'Vasil Levski National Stadium', 'Sofia', 'bulgaria', 1953, 43230, 42.688, 23.335, { isFlagship: true }),
  st('srb_marakana', 'Rajko Mitić Stadium', 'Belgrade', 'serbia', 1963, 51755, 44.783, 20.465, { eraNames: [{ untilYear: 2014, name: 'Stadion Crvena Zvezda' }], isFlagship: true }),
  st('cro_maksimir', 'Stadion Maksimir', 'Zagreb', 'croatia', 1912, 35123, 45.819, 16.018, { isFlagship: true }),
  st('cro_poljud', 'Stadion Poljud', 'Split', 'croatia', 1979, 33987, 43.519, 16.432, { climate: 'MEDITERRANEAN' }),
  st('ukr_oly', 'NSC Olimpiyskiy', 'Kyiv', 'ukraine', 1923, 70050, 50.433, 30.522, { eraNames: [{ untilYear: 1996, name: 'Republican Stadium' }], isFlagship: true }),
  st('ukr_donbass', 'Donbass Arena', 'Donetsk', 'ukraine', 2009, 52667, 48.021, 37.810),
  st('ukr_lviv', 'Arena Lviv', 'Lviv', 'ukraine', 2011, 34915, 49.775, 24.028),

  // ================= RUSSIA (All Western / European Russia Venues) =================
  st('rus_luzhniki', 'Luzhniki Stadium', 'Moscow', 'russia', 1956, 81000, 55.716, 37.554, { eraNames: [{ untilYear: 1991, name: 'Central Lenin Stadium' }], isFlagship: true }),
  st('rus_dinamo', 'VTB Arena (Dinamo Stadium)', 'Moscow', 'russia', 1928, 36540, 55.792, 37.560),
  st('rus_spartak', 'Lukoil Arena (Otkritie)', 'Moscow', 'russia', 2014, 45360, 55.818, 37.440),
  st('rus_kirov', 'Kirov Stadium', 'Saint Petersburg', 'russia', 1950, 72000, 59.973, 30.221, { demolishedYear: 2006 }),
  st('rus_krestovsky', 'Krestovsky Stadium (Gazprom Arena)', 'Saint Petersburg', 'russia', 2017, 68134, 59.973, 30.221, { isFlagship: true }),
  st('rus_fisht', 'Fisht Olympic Stadium', 'Sochi', 'russia', 2013, 47659, 43.402, 39.956, { climate: 'MEDITERRANEAN' }),
  st('rus_kazan', 'Ak Bars Arena (Kazan Arena)', 'Kazan', 'russia', 2013, 45379, 55.821, 49.161),
  st('rus_rostov', 'Rostov Arena', 'Rostov-on-Don', 'russia', 2018, 45000, 47.210, 39.738),
  st('rus_volgograd', 'Volgograd Arena', 'Volgograd', 'russia', 2018, 45568, 48.734, 44.548),
  st('rus_samara', 'Solidarnost Samara Arena', 'Samara', 'russia', 2018, 44918, 53.278, 50.237),
  st('rus_nizhny', 'Nizhny Novgorod Stadium', 'Nizhny Novgorod', 'russia', 2018, 44899, 56.337, 43.963),
  st('rus_yekat', 'Central Stadium (Ekaterinburg Arena)', 'Yekaterinburg', 'russia', 1957, 35696, 56.832, 60.574),

  // ================= SOUTH AMERICA =================
  st('uru_centenario', 'Estadio Centenario', 'Montevideo', 'uruguay', 1930, 60235, -34.894, -56.153, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('uru_parque_central', 'Estadio Gran Parque Central', 'Montevideo', 'uruguay', 1900, 34000, -34.884, -56.159, { climate: 'MEDITERRANEAN' }),
  st('uru_pocitos', 'Estadio Pocitos', 'Montevideo', 'uruguay', 1921, 12000, -34.906, -56.151, { demolishedYear: 1940, climate: 'MEDITERRANEAN' }),
  st('arg_monumental', 'Estadio Monumental', 'Buenos Aires', 'argentina', 1938, 84567, -34.545, -58.450, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('arg_bombonera', 'La Bombonera', 'Buenos Aires', 'argentina', 1940, 54000, -34.636, -58.365, { climate: 'MEDITERRANEAN' }),
  st('arg_kempes', 'Estadio Mario Alberto Kempes', 'Córdoba', 'argentina', 1978, 57000, -31.369, -64.246, { climate: 'MEDITERRANEAN' }),
  st('arg_rosario', 'Estadio Gigante de Arroyito', 'Rosario', 'argentina', 1929, 46955, -32.914, -60.675, { climate: 'MEDITERRANEAN' }),
  st('arg_la_plata', 'Estadio Único Diego Armando Maradona', 'La Plata', 'argentina', 2003, 53000, -34.914, -57.989, { climate: 'MEDITERRANEAN' }),
  st('arg_mendoza', 'Estadio Malvinas Argentinas', 'Mendoza', 'argentina', 1978, 42000, -32.890, -68.880, { altitude: 'MODERATE', climate: 'ARID_HOT' }),
  st('arg_gasometro', 'Estadio Gasómetro', 'Buenos Aires', 'argentina', 1916, 75000, -34.626, -58.426, { demolishedYear: 1979, climate: 'MEDITERRANEAN' }),
  st('bra_maracana', 'Estádio do Maracanã', 'Rio de Janeiro', 'brazil', 1950, 78838, -22.912, -43.230, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('bra_morumbi', 'Estádio do Morumbi', 'São Paulo', 'brazil', 1960, 66795, -23.600, -46.720, { climate: 'MEDITERRANEAN' }),
  st('bra_arena_sp', 'Arena Corinthians', 'São Paulo', 'brazil', 2014, 49205, -23.545, -46.474, { climate: 'MEDITERRANEAN' }),
  // Fluminense's ground served both championships. Restrict these records to those editions.
  st('bra_laranjeiras_1919','Estádio das Laranjeiras','Rio de Janeiro','brazil',1919,18000,-22.937,-43.185,{observedYears:[1919],climate:'TROPICAL_HUMID'}),
  st('bra_laranjeiras_1922','Estádio das Laranjeiras','Rio de Janeiro','brazil',1919,25000,-22.937,-43.185,{observedYears:[1922],climate:'TROPICAL_HUMID'}),
  st('bra_mineirao', 'Mineirão', 'Belo Horizonte', 'brazil', 1965, 61927, -19.866, -43.971, { altitude: 'MODERATE', climate: 'TROPICAL_HUMID' }),
  st('bra_mane_garrincha', 'Estádio Nacional Mané Garrincha', 'Brasília', 'brazil', 1974, 72788, -15.783, -47.899, { altitude: 'MODERATE', climate: 'TROPICAL_HUMID' }),
  st('bra_castelao', 'Arena Castelão', 'Fortaleza', 'brazil', 1973, 63903, -3.807, -38.522, { climate: 'TROPICAL_HUMID' }),
  st('bra_beira_rio', 'Estádio Beira-Rio', 'Porto Alegre', 'brazil', 1969, 50848, -30.066, -51.236, { climate: 'MEDITERRANEAN' }),
  st('bra_old_fonte_nova', 'Estádio Octávio Mangabeira', 'Salvador', 'brazil', 1951, 0, -12.979, -38.504, { demolishedYear:2007, climate:'TROPICAL_HUMID' }),
  st('bra_fonte_nova', 'Arena Fonte Nova', 'Salvador', 'brazil', 2013, 47907, -12.979, -38.504, { climate: 'TROPICAL_HUMID' }),
  st('bra_manaus', 'Arena da Amazônia', 'Manaus', 'brazil', 2014, 44300, -3.083, -60.028, { climate: 'TROPICAL_HUMID' }),
  st('bra_pacaembu', 'Estádio do Pacaembu', 'São Paulo', 'brazil', 1940, 40199, -23.548, -46.665, { climate: 'MEDITERRANEAN' }),
  st('chi_nacional', 'Estadio Nacional Julio Martínez Prádanos', 'Santiago', 'chile', 1938, 48665, -33.465, -70.611, { altitude: 'MODERATE', climate: 'MEDITERRANEAN', isFlagship: true }),
  st('chi_monumental', 'Estadio Monumental David Arellano', 'Santiago', 'chile', 1975, 47347, -33.506, -70.606, { altitude: 'MODERATE', climate: 'MEDITERRANEAN' }),
  st('per_nacional', 'Estadio Nacional del Perú', 'Lima', 'peru', 1952, 43086, -12.067, -77.034, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('per_monumental', 'Estadio Monumental "U"', 'Lima', 'peru', 2000, 80093, -12.056, -76.936, { climate: 'MEDITERRANEAN' }),
  st('col_metropolitano', 'Estadio Metropolitano Roberto Meléndez', 'Barranquilla', 'colombia', 1986, 46692, 10.927, -74.800, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('col_campin', 'Estadio El Campín', 'Bogotá', 'colombia', 1938, 39512, 4.646, -74.078, { altitude: 'HIGH', climate: 'COLD_TEMPERATE' }),
  st('col_atanasio', 'Estadio Atanasio Girardot', 'Medellín', 'colombia', 1953, 40943, 6.257, -75.590, { altitude: 'MODERATE', climate: 'TROPICAL_HUMID' }),
  st('ecu_casa_blanca', 'Estadio Rodrigo Paz Delgado', 'Quito', 'ecuador', 1997, 41575, -0.108, -78.489, { altitude: 'HIGH', climate: 'COLD_TEMPERATE', isFlagship: true }),
  st('ecu_atahulpa', 'Estadio Olímpico Atahualpa', 'Quito', 'ecuador', 1951, 35742, -0.177, -78.477, { altitude: 'HIGH', climate: 'COLD_TEMPERATE' }),
  st('ecu_monumental', 'Estadio Monumental Isidro Romero Carbo', 'Guayaquil', 'ecuador', 1987, 59283, -2.186, -79.925, { climate: 'TROPICAL_HUMID' }),
  st('bol_siles', 'Estadio Hernando Siles', 'La Paz', 'bolivia', 1930, 41143, -16.499, -68.123, { altitude: 'EXTREME', climate: 'COLD_TEMPERATE', isFlagship: true }),
  st('par_defensores', 'Estadio Defensores del Chaco', 'Asunción', 'paraguay', 1917, 42354, -25.292, -57.657, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('ven_monumental', 'Estadio Monumental de Maturín', 'Maturín', 'venezuela', 2007, 51796, 9.719, -63.225, { climate: 'TROPICAL_HUMID', isFlagship: true }),

  // ================= NORTH & CENTRAL AMERICA =================
  st('mex_azteca', 'Estadio Azteca', 'Mexico City', 'mexico', 1966, 87523, 19.303, -99.151, { altitude: 'HIGH', climate: 'MEDITERRANEAN', isFlagship: true }),
  st('mex_olimpico', 'Estadio Olímpico Universitario', 'Mexico City', 'mexico', 1952, 72000, 19.332, -99.192, { altitude: 'HIGH', climate: 'MEDITERRANEAN' }),
  st('mex_jalisco', 'Estadio Jalisco', 'Guadalajara', 'mexico', 1960, 55020, 20.705, -103.328, { altitude: 'MODERATE', climate: 'MEDITERRANEAN' }),
  st('mex_akron', 'Estadio Akron', 'Guadalajara', 'mexico', 2010, 46232, 20.682, -103.463, { altitude: 'MODERATE', climate: 'MEDITERRANEAN' }),
  st('mex_bbva', 'Estadio BBVA', 'Monterrey', 'mexico', 2015, 53500, 25.669, -100.244, { climate: 'ARID_HOT' }),
  st('mex_cuauhtemoc', 'Estadio Cuauhtémoc', 'Puebla', 'mexico', 1968, 51726, 19.078, -98.164, { altitude: 'HIGH', climate: 'MEDITERRANEAN' }),
  st('usa_rose_bowl', 'Rose Bowl', 'Pasadena', 'usa', 1922, 89702, 34.161, -118.168, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('usa_metlife', 'MetLife Stadium', 'East Rutherford', 'usa', 2010, 82500, 40.814, -74.074, { isFlagship: true }),
  st('usa_giants', 'Giants Stadium', 'East Rutherford', 'usa', 1976, 80242, 40.813, -74.075, { demolishedYear: 2010 }),
  st('usa_att', 'AT&T Stadium', 'Dallas', 'usa', 2009, 80000, 32.748, -97.093, { climate: 'ARID_HOT' }),
  st('usa_sofi', 'SoFi Stadium', 'Los Angeles', 'usa', 2020, 70240, 33.953, -118.339, { climate: 'MEDITERRANEAN' }),
  st('usa_mercedes', 'Mercedes-Benz Stadium', 'Atlanta', 'usa', 2017, 71000, 33.755, -84.401, { climate: 'TROPICAL_HUMID' }),
  st('usa_hard_rock', 'Hard Rock Stadium', 'Miami', 'usa', 1987, 64767, 25.958, -80.239, { climate: 'TROPICAL_HUMID' }),
  st('usa_lumen', 'Lumen Field', 'Seattle', 'usa', 2002, 68740, 47.595, -122.332),
  st('usa_soldier', 'Soldier Field', 'Chicago', 'usa', 1924, 61500, 41.862, -87.617),
  st('usa_rfk', 'RFK Memorial Stadium', 'Washington, D.C.', 'usa', 1961, 56692, 38.890, -76.972, { demolishedYear: 2019 }),
  st('usa_arrowhead', 'Arrowhead Stadium', 'Kansas City', 'usa', 1972, 76416, 39.049, -94.484),
  st('usa_lincoln', 'Lincoln Financial Field', 'Philadelphia', 'usa', 2003, 67594, 39.901, -75.168),
  st('usa_gillette', 'Gillette Stadium', 'Foxborough', 'usa', 2002, 65878, 42.091, -71.264),
  st('usa_nrg', 'NRG Stadium', 'Houston', 'usa', 2002, 72220, 29.685, -95.411, { climate: 'TROPICAL_HUMID' }),
  st('usa_levis', "Levi's Stadium", 'Santa Clara', 'usa', 2014, 68500, 37.403, -121.970, { climate: 'MEDITERRANEAN' }),
  st('can_bmo', 'BMO Field', 'Toronto', 'canada', 2007, 45736, 43.633, -79.419, { isFlagship: true }),
  st('can_bc_place', 'BC Place', 'Vancouver', 'canada', 1983, 54500, 49.277, -123.112, { isFlagship: true }),
  st('can_olympic', 'Olympic Stadium', 'Montreal', 'canada', 1976, 56040, 45.558, -73.552),
  st('crc_nacional', 'Estadio Nacional de Costa Rica', 'San José', 'costa_rica', 2011, 35175, 9.936, -84.108, { altitude: 'MODERATE', climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('slv_cuscatlan', 'Estadio Cuscatlán', 'San Salvador', 'el_salvador', 1976, 44836, 13.681, -89.222, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('jam_national', 'Independence Park', 'Kingston', 'jamaica', 1962, 35000, 18.001, -76.772, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('pan_rommel', 'Estadio Rommel Fernández', 'Panama City', 'panama', 1970, 32000, 9.036, -79.470, { climate: 'TROPICAL_HUMID', isFlagship: true }),

  // ================= AFRICA =================
  st('egy_cairo', 'Cairo International Stadium', 'Cairo', 'egypt', 1960, 75000, 30.069, 31.312, { climate: 'ARID_HOT', isFlagship: true }),
  st('egy_borg', 'Borg El Arab Stadium', 'Alexandria', 'egypt', 2007, 86000, 30.999, 29.730, { climate: 'MEDITERRANEAN' }),
  st('mar_mohammed_v', 'Stade Mohammed V', 'Casablanca', 'morocco', 1955, 45891, 33.583, -7.647, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('mar_moulay_abdellah', 'Prince Moulay Abdellah Stadium', 'Rabat', 'morocco', 1983, 68700, 33.960, -6.889, { climate: 'MEDITERRANEAN' }),
  st('mar_tangier', 'Ibn Batouta Stadium', 'Tangier', 'morocco', 2011, 65000, 35.741, -5.858, { climate: 'MEDITERRANEAN' }),
  st('mar_marrakesh', 'Stade de Marrakech', 'Marrakesh', 'morocco', 2011, 45240, 31.706, -7.981, { climate: 'ARID_HOT' }),
  st('mar_agadir', 'Adrar Stadium', 'Agadir', 'morocco', 2013, 45480, 30.427, -9.540, { climate: 'ARID_HOT' }),
  st('alg_5juillet', 'Stade du 5 Juillet 1962', 'Algiers', 'algeria', 1972, 64000, 36.760, 2.995, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('alg_oran', 'Miloud Hadefi Stadium', 'Oran', 'algeria', 2021, 40143, 35.729, -0.550, { climate: 'MEDITERRANEAN' }),
  st('tun_rades', 'Hammadi Agrebi Stadium (Radès)', 'Tunis', 'tunisia', 2001, 60000, 36.748, 10.273, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('rsa_fnb', 'FNB Stadium (Soccer City)', 'Johannesburg', 'south_africa', 1989, 94736, -26.235, 27.982, { altitude: 'HIGH', climate: 'MEDITERRANEAN', isFlagship: true }),
  st('rsa_ellis', 'Ellis Park Stadium', 'Johannesburg', 'south_africa', 1928, 62567, -26.198, 28.061, { altitude: 'HIGH', climate: 'MEDITERRANEAN' }),
  st('rsa_cape_town', 'Cape Town Stadium', 'Cape Town', 'south_africa', 2009, 55000, -33.903, 18.411, { climate: 'MEDITERRANEAN' }),
  st('rsa_moses', 'Moses Mabhida Stadium', 'Durban', 'south_africa', 2009, 55500, -29.829, 31.030, { climate: 'TROPICAL_HUMID' }),
  st('rsa_loftus', 'Loftus Versfeld Stadium', 'Pretoria', 'south_africa', 1923, 51762, -25.753, 28.223, { altitude: 'MODERATE', climate: 'MEDITERRANEAN' }),
  st('rsa_mbombela', 'Mbombela Stadium', 'Nelspruit', 'south_africa', 2009, 43500, -25.462, 30.930, { climate: 'TROPICAL_HUMID' }),
  st('rsa_nelson_mandela', 'Nelson Mandela Bay Stadium', 'Gqeberha', 'south_africa', 2009, 46000, -33.938, 25.599, { climate: 'MEDITERRANEAN' }),
  st('rsa_free_state', 'Free State Stadium', 'Bloemfontein', 'south_africa', 1952, 46000, -29.117, 26.209, { altitude: 'MODERATE', climate: 'ARID_HOT' }),
  st('nga_moshood', 'Moshood Abiola National Stadium', 'Abuja', 'nigeria', 2003, 60491, 9.038, 7.454, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('nga_uyo', 'Godswill Akpabio International Stadium', 'Uyo', 'nigeria', 2014, 30000, 5.007, 7.886, { climate: 'TROPICAL_HUMID' }),
  st('nga_surulere', 'Lagos National Stadium', 'Lagos', 'nigeria', 1972, 45000, 6.497, 3.365, { climate: 'TROPICAL_HUMID' }),
  st('gha_accra', 'Accra Sports Stadium', 'Accra', 'ghana', 1962, 40000, 5.551, -0.192, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('civ_ebimpe', 'Alassane Ouattara Stadium', 'Abidjan', 'ivory_coast', 2020, 60000, 5.479, -4.075, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('civ_felix', 'Stade Félix Houphouët-Boigny', 'Abidjan', 'ivory_coast', 1952, 33000, 5.328, -4.019, { climate: 'TROPICAL_HUMID' }),
  st('sen_diamniadio', 'Diamniadio Olympic Stadium', 'Dakar', 'senegal', 2022, 50000, 14.725, -17.202, { climate: 'ARID_HOT', isFlagship: true }),
  st('sen_senghor', 'Stade Léopold Sédar Senghor', 'Dakar', 'senegal', 1985, 60000, 14.747, -17.452, { climate: 'ARID_HOT' }),
  st('cmr_olembe', 'Olembe Stadium', 'Yaoundé', 'cameroon', 2021, 60000, 3.952, 11.540, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('cmr_ahmadou', 'Stade Ahmadou Ahidjo', 'Yaoundé', 'cameroon', 1972, 42500, 3.886, 11.541, { climate: 'TROPICAL_HUMID' }),
  st('cod_martyrs', 'Stade des Martyrs', 'Kinshasa', 'dr_congo', 1994, 80000, -4.331, 15.310, { eraNames: [{untilYear:1996,name:'Stade Kamanyola'}], climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('eth_addis', 'Addis Ababa Stadium', 'Addis Ababa', 'ethiopia', 1940, 35000, 9.013, 38.757, { altitude: 'HIGH', climate: 'MEDITERRANEAN', isFlagship: true }),
  st('ken_kasarani', 'Moi International Sports Centre', 'Nairobi', 'kenya', 1987, 60000, -1.229, 36.890, { altitude: 'HIGH', climate: 'MEDITERRANEAN', isFlagship: true }),
  st('tan_benjamin', 'Benjamin Mkapa National Stadium', 'Dar es Salaam', 'tanzania', 2007, 60000, -6.854, 39.274, { climate: 'TROPICAL_HUMID', isFlagship: true }),

  // ================= ASIA & MIDDLE EAST =================
  st('jpn_old_national', 'National Stadium (1958)', 'Tokyo', 'japan', 1958, 57363, 35.678, 139.715, { demolishedYear: 2015, isFlagship: true }),
  st('jpn_national', 'Japan National Stadium', 'Tokyo', 'japan', 2019, 68000, 35.678, 139.715, { isFlagship: true }),
  st('jpn_yokohama', 'International Stadium Yokohama (Nissan)', 'Yokohama', 'japan', 1998, 72327, 35.510, 139.606, { isFlagship: true }),
  st('jpn_saitama', 'Saitama Stadium 2002', 'Saitama', 'japan', 2001, 63700, 35.903, 139.717),
  st('jpn_nagai', 'Yanmar Stadium Nagai', 'Osaka', 'japan', 1964, 47816, 34.614, 135.519),
  st('jpn_shizuoka', 'Shizuoka Stadium ECOPA', 'Fukuroi', 'japan', 2001, 50889, 34.743, 137.970),
  st('jpn_sapporo', 'Sapporo Dome', 'Sapporo', 'japan', 2001, 41484, 43.015, 141.410),
  st('kor_seoul_wc', 'Seoul World Cup Stadium', 'Seoul', 'south_korea', 2001, 66704, 37.568, 126.897, { isFlagship: true }),
  st('kor_jamsil', 'Seoul Olympic Stadium (Jamsil)', 'Seoul', 'south_korea', 1984, 69950, 37.516, 127.073),
  st('kor_daegu', 'Daegu Stadium', 'Daegu', 'south_korea', 2001, 66422, 35.830, 128.690),
  st('kor_busan', 'Busan Asiad Main Stadium', 'Busan', 'south_korea', 2001, 53769, 35.190, 129.058),
  st('kor_incheon', 'Incheon Munhak Stadium', 'Incheon', 'south_korea', 2002, 49084, 37.435, 126.691),
  st('qat_lusail', 'Lusail Stadium', 'Lusail', 'qatar', 2022, 88966, 25.421, 51.490, { climate: 'ARID_HOT', isFlagship: true }),
  st('qat_al_bayt', 'Al Bayt Stadium', 'Al Khor', 'qatar', 2021, 68895, 25.652, 51.488, { climate: 'ARID_HOT' }),
  st('qat_khalifa', 'Khalifa International Stadium', 'Doha', 'qatar', 1976, 45857, 25.264, 51.448, { climate: 'ARID_HOT' }),
  st('qat_974', 'Stadium 974', 'Doha', 'qatar', 2021, 44089, 25.289, 51.566, { climate: 'ARID_HOT' }),
  st('qat_education', 'Education City Stadium', 'Al Rayyan', 'qatar', 2020, 44667, 25.311, 51.424, { climate: 'ARID_HOT' }),
  st('qat_al_janoub', 'Al Janoub Stadium', 'Al Wakrah', 'qatar', 2019, 44325, 25.160, 51.574, { climate: 'ARID_HOT' }),
  st('qat_ahmad_bin_ali', 'Ahmad bin Ali Stadium', 'Al Rayyan', 'qatar', 2020, 45032, 25.330, 51.342, { climate: 'ARID_HOT' }),
  st('qat_al_thumama', 'Al Thumama Stadium', 'Doha', 'qatar', 2021, 44400, 25.235, 51.532, { climate: 'ARID_HOT' }),
  st('ksa_king_fahd', 'King Fahd Sports City Stadium', 'Riyadh', 'saudi_arabia', 1987, 68752, 24.789, 46.839, { climate: 'ARID_HOT', isFlagship: true }),
  st('ksa_king_abdullah', 'King Abdullah Sports City', 'Jeddah', 'saudi_arabia', 2014, 62345, 21.763, 39.164, { climate: 'ARID_HOT' }),
  st('irn_azadi', 'Azadi Stadium', 'Tehran', 'iran', 1971, 78116, 35.724, 51.276, { altitude: 'MODERATE', climate: 'ARID_HOT', isFlagship: true }),
  st('uae_zayed', 'Zayed Sports City Stadium', 'Abu Dhabi', 'uae', 1980, 43206, 24.415, 54.458, { climate: 'ARID_HOT', isFlagship: true }),
  st('irq_basra', 'Basra International Stadium', 'Basra', 'iraq', 2013, 65227, 30.439, 47.781, { climate: 'ARID_HOT', isFlagship: true }),
  st('chn_workers', "Workers' Stadium", 'Beijing', 'china', 1959, 68000, 39.930, 116.447, { isFlagship: true }),
  st('chn_birds_nest', 'Beijing National Stadium', 'Beijing', 'china', 2008, 80000, 39.993, 116.396, { isFlagship: true }),
  st('chn_shanghai', 'Shanghai Stadium', 'Shanghai', 'china', 1997, 72000, 31.183, 121.442),
  st('idn_gbk', 'Gelora Bung Karno Stadium', 'Jakarta', 'indonesia', 1962, 77193, -6.219, 106.802, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('mas_bukit_jalil', 'Bukit Jalil National Stadium', 'Kuala Lumpur', 'malaysia', 1998, 87411, 3.054, 101.691, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('tha_rajamangala', 'Rajamangala Stadium', 'Bangkok', 'thailand', 1998, 51552, 13.755, 100.622, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('vie_my_dinh', 'Mỹ Đình National Stadium', 'Hanoi', 'vietnam', 2003, 40192, 21.020, 105.764, { climate: 'TROPICAL_HUMID', isFlagship: true }),
  st('ind_salt_lake', 'Salt Lake Stadium', 'Kolkata', 'india', 1984, 85000, 22.569, 88.409, { climate: 'TROPICAL_HUMID', isFlagship: true }),

  // ================= OCEANIA =================
  st('aus_mcg', 'Melbourne Cricket Ground', 'Melbourne', 'australia', 1853, 100024, -37.820, 144.983, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('aus_accor', 'Stadium Australia (Accor Stadium)', 'Sydney', 'australia', 1999, 82500, -33.847, 151.063, { climate: 'MEDITERRANEAN', isFlagship: true }),
  st('aus_suncorp', 'Suncorp Stadium', 'Brisbane', 'australia', 1914, 52500, -27.465, 153.010, { climate: 'TROPICAL_HUMID' }),
  st('aus_optus', 'Optus Stadium', 'Perth', 'australia', 2018, 61266, -31.951, 115.889, { climate: 'MEDITERRANEAN' }),
  st('aus_adelaide', 'Adelaide Oval', 'Adelaide', 'australia', 1871, 53500, -34.916, 138.596, { climate: 'MEDITERRANEAN' }),
  st('nzl_eden', 'Eden Park', 'Auckland', 'new_zealand', 1900, 50000, -36.875, 174.745, { isFlagship: true }),
  st('nzl_sky', 'Sky Stadium', 'Wellington', 'new_zealand', 2000, 34500, -41.273, 174.786),
];

// The pool begins in 2026. This is a simulation availability date, not a construction date.
const nationIndex=new Map(ALL_NATION_LIST.map(n=>[n.id,n]));
const originalCount=HISTORICAL_STADIUMS.length;
for(const [row,{exact,...ground}] of modernGrounds.entries()){
  requireNation(ground.nationId,'modernGrounds.json:'+(row+1));
  const nation=nationIndex.get(ground.nationId);
  if(nation) HISTORICAL_STADIUMS.push({...getNationGeography(nation),...ground,openedYear:2026,
    estimatedCoordinates:!exact,coordinateBasis:exact?undefined:'city'});
}
const stadiumIndex=new Map<string,Stadium[]>();
const byId=new Map(HISTORICAL_STADIUMS.map(s=>[s.id,s]));
const venueIds=new Set<string>();
for(const [row,ground] of HISTORICAL_STADIUMS.entries()){
  validateVenue(ground,row<originalCount?'stadiums.ts:'+(row+1):'modernGrounds.json:'+(row-originalCount+1),venueIds);
  const group=stadiumIndex.get(ground.nationId)??[];
  group.push(ground);
  stadiumIndex.set(ground.nationId,group);
}
const NATION_STADIUM_ALIASES: Record<string, string[]> = {
  malaya:['mas_merdeka'],
  saarland:['ger_old_ludwigspark'],
  west_germany: ['ger_old_ludwigspark','ger_munich_oly', 'ger_westfalen', 'ger_waldstadion', 'ger_volkspark', 'ger_neckar', 'ger_cologne', 'ger_hannover', 'ger_old_dusseldorf', 'ger_olympiastadion'],
  east_germany: ['ger_old_leipzig'],
  germany: ['west_germany', 'east_germany'],
  zaire: ['dr_congo'],
  uar: ['egypt'],
  serbia_montenegro: ['serbia'],
  dutch_east_indies: ['indonesia'],
  cis: ['russia', 'ukraine'],
};

export function getStadiumDisplayName(s: Stadium, year: number): string {
  if (s.eraNames && s.eraNames.length > 0) {
    const sorted = [...s.eraNames].sort((a, b) => a.untilYear - b.untilYear);
    for (const en of sorted) {
      if (year <= en.untilYear) return en.name;
    }
  }
  return s.name;
}

export function venueLabel(id?: string, name?: string, city?: string): string {
  if (id?.startsWith('city_')) return city + ' · Stadium unconfirmed';
  if (id?.startsWith('nat_ground_')) {
    return (id === 'nat_ground_north_korea' ? 'Pyongyang' : city || 'Venue') + ' · Stadium unconfirmed';
  }
  return [name, city].filter(Boolean).join(' · ');
}

/** Past match observations provide useful evidence without pretending a stadium is
 * available in the selected simulation season. */
export function getPreviouslyRecordedGrounds(nation: Nation, year: number, active: Stadium[]): Stadium[] {
  const names = new Set(active.map(s=>s.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')));
  const ids = new Set(active.map(s=>s.id));
  const observations = qualifierGroundsByNation.get(nation.id) ?? [];
  return observations.filter(s=>!s.id.startsWith('city_')&&!ids.has(s.id)&&
    !names.has(s.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')) &&
    s.observedYears?.some(y=>y<year))
    .map(s=>({...s,observedYears:s.observedYears!.filter(y=>y<year)}))
    .sort((a,b)=>Math.max(...b.observedYears!)-Math.max(...a.observedYears!));
}

export function getActiveStadiumsForNation(
  nation: Nation,
  year: number,
  allNations?: Record<string, Nation>,
  extraStadiums: Stadium[] = getActiveCustomStadiums()
): Stadium[] {
  const targetNationIds = new Set<string>([nation.id]);
  const directIds = new Set<string>();

  const collectRecursive = (n: Nation, visited = new Set<string>()) => {
    if (visited.has(n.id)) return;
    visited.add(n.id);
    targetNationIds.add(n.id);
    for (const alias of NATION_STADIUM_ALIASES[n.id] ?? []) {
      if (alias.includes('_') && byId.has(alias)) {
        directIds.add(alias);
      } else {
        targetNationIds.add(alias);
        if (allNations?.[alias]) collectRecursive(allNations[alias], visited);
      }
    }
    for (const cid of n.constituentIds ?? []) {
      targetNationIds.add(cid);
      if (allNations?.[cid]) collectRecursive(allNations[cid], visited);
    }
  };
  collectRecursive(nation);

  const combined = [...targetNationIds].flatMap(id=>stadiumIndex.get(id)??[]);
  for(const id of directIds){
    const stadium=byId.get(id);
    if(stadium && !targetNationIds.has(stadium.nationId)) combined.push(stadium);
  }
  combined.push(...extraStadiums);
  const active = combined.filter((s) => {
    const matchesNation = targetNationIds.has(s.nationId) || directIds.has(s.id);
    if (!matchesNation) return false;
    if (s.observedYears && !s.observedYears.includes(year)) return false;
    if (s.openedYear > year) return false;
    if (s.demolishedYear !== undefined && year >= s.demolishedYear) return false;
    return true;
  });

  const observed = [...targetNationIds].flatMap(id => qualifierGroundsByNation.get(id) ?? [])
    .filter(s => s.observedYears?.includes(year));
  // Prefer named grounds. A city observation does not add another stadium to a bid.
  const knownIds = new Set(active.map(s=>s.id));
  const aliases: Record<string,string> = {
    fifa_400238450:'mex_bbva', fifa_400252150:'mex_akron', fifa_400118941:'cze_letna', fifa_400118997:'cze_eden',
    fifa_400118990:'pol_warsaw_nat', fifa_400118955:'swe_friends',
    fifa_400243394:'pool_local_turkey_be_ikta_stadium', fifa_400098294:'pool_local_kosovo_fadil_vokrri_stadium',
    fifa_400254971:'fifa_400254704', fifa_400241924:'tun_rades',
    fifa_400241847:'chi_monumental', fifa_400241848:'uru_parque_central',
    fifa_400118937:'den_parken', fifa_400248370:'can_bc_place', fifa_400248577:'can_bmo',
    fifa_400119005:'por_luz', fifa_400243376:'por_alvalade', fifa_400255896:'por_nacional', fifa_400256456:'por_nacional',
    fifa_400118958:'ned_kuip', fifa_400255806:'ned_oly',
    fifa_400241837:'col_metropolitano', fifa_400249552:'col_campin', fifa_400249555:'col_atanasio',
  };
  active.push(...observed.filter(s => !s.id.startsWith('city_') && !knownIds.has(s.id) && !knownIds.has(aliases[s.id])));
  if (!active.length && observed.length) return [observed[0]];
  if (active.length > 0) {
    return active.sort((a, b) => {
      const fDiff = (b.isFlagship ? 1 : 0) - (a.isFlagship ? 1 : 0);
      if (fDiff !== 0) return fDiff;
      return b.capacity - a.capacity;
    });
  }

  return [unconfirmedGround(nation)];
}

export function unconfirmedGround(nation: Nation): Stadium {
  return {
    ...getNationGeography(nation),
    id: `nat_ground_${nation.id}`,
    name: 'Stadium unconfirmed',
    estimatedCoordinates: true,
    coordinateBasis: nation.id === 'north_korea' ? 'city' : 'association',
    city: nation.id === 'north_korea' ? 'Pyongyang' : nation.name,
    nationId: nation.id,
    openedYear: 0,
    capacity: 0,
  };
}

export function getHostVenueRequirements(
  competition: CompetitionType,
  year: number,
  teamCount?: number
): { minVenues: number; minCapacity: number; minFinalCapacity: number } {
  // All 1904 Olympic games shared one field. Use the early tournament capacity model.
  if (competition==='OLYMPICS' && year===1904) return {minVenues:1,minCapacity:15000,minFinalCapacity:25000};
  if (competition === 'WORLD_CUP') {
    if (year < 1930) return { minVenues: 1, minCapacity: 15000, minFinalCapacity: 25000 };
    if (year <= 1938) return { minVenues: 2, minCapacity: 18000, minFinalCapacity: 35000 };
    if (year <= 1978) return { minVenues: 4, minCapacity: 25000, minFinalCapacity: 45000 };
    if (year <= 1994) return { minVenues: 6, minCapacity: 30000, minFinalCapacity: 52000 };
    if ((teamCount ?? (year >= 2026 ? 48 : 32)) >= 48 || year >= 2026) {
      return { minVenues: 12, minCapacity: 38000, minFinalCapacity: 68000 };
    }
    return { minVenues: 8, minCapacity: 35000, minFinalCapacity: 60000 };
  }

  if (
    competition === 'EUROS' ||
    competition === 'COPA_AMERICA' ||
    competition === 'AFCON' ||
    competition === 'ASIAN_CUP' ||
    competition === 'GOLD_CUP' ||
    competition === 'OLYMPICS' ||
    competition === 'CUSTOM'
  ) {
    const tc = teamCount ?? (competition === 'EUROS' || competition === 'AFCON' || competition === 'ASIAN_CUP' ? 24 : 16);
    if (tc >= 48) return { minVenues: 10, minCapacity: 32000, minFinalCapacity: 55000 };
    if (tc >= 24) return { minVenues: 6, minCapacity: 25000, minFinalCapacity: 45000 };
    if (tc >= 12) return { minVenues: 4, minCapacity: 20000, minFinalCapacity: 35000 };
    return { minVenues: 2, minCapacity: 15000, minFinalCapacity: 25000 };
  }

  return { minVenues: 1, minCapacity: 10000, minFinalCapacity: 15000 };
}

export function evaluateBidVenueReadiness(
  nationIds: string[],
  competition: CompetitionType,
  year: number,
  nations: Record<string, Nation>,
  teamCount?: number,
  extraStadiums: Stadium[] = getActiveCustomStadiums()
): {
  qualifiedVenues: number;
  requiredVenues: number;
  minCapacity: number;
  minFinalCapacity: number;
  maxCapacity: number;
  shortfall: number;
  needsFlagship: boolean;
} {
  const req = getHostVenueRequirements(competition, year, teamCount);
  const seen = new Set<string>();
  const allVenues: Stadium[] = [];
  for (const nid of nationIds) {
    const nat = nations[nid];
    if (!nat) continue;
    for (const s of getActiveStadiumsForNation(nat, year, nations, extraStadiums)) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        allVenues.push(s);
      }
    }
  }
  const qualifiedVenues = allVenues.filter((s) => s.capacity >= req.minCapacity).length;
  const maxCapacity = allVenues.reduce((mx, s) => Math.max(mx, s.capacity), 0);
  const shortfall = Math.max(0, req.minVenues - qualifiedVenues);
  const needsFlagship = maxCapacity < req.minFinalCapacity;
  return {
    qualifiedVenues,
    requiredVenues: req.minVenues,
    minCapacity: req.minCapacity,
    minFinalCapacity: req.minFinalCapacity,
    maxCapacity,
    shortfall,
    needsFlagship,
  };
}

const EXPANSION_CITY_SUFFIXES = ['Central', 'North', 'Harbour', 'Metro', 'Olympic', 'East', 'South', 'Port', 'Royal', 'Unity'];

export function ensureHostExpansionStadiums(
  hostIds: string[],
  competition: CompetitionType,
  year: number,
  teamCount: number,
  nations: Record<string, Nation>,
  existingCustom: Stadium[]
): { newStadiums: Stadium[]; allCustomStadiums: Stadium[] } {
  const readiness = evaluateBidVenueReadiness(hostIds, competition, year, nations, teamCount, existingCustom);
  const countToBuild = Math.max(readiness.shortfall, readiness.needsFlagship ? 1 : 0);
  if (countToBuild === 0 || hostIds.length === 0) {
    return { newStadiums: [], allCustomStadiums: existingCustom };
  }

  const validHosts = hostIds.map((id) => nations[id]).filter(Boolean);
  if (validHosts.length === 0) {
    return { newStadiums: [], allCustomStadiums: existingCustom };
  }

  const newStadiums: Stadium[] = [];
  for (let i = 0; i < countToBuild; i++) {
    const hostNat = validHosts[i % validHosts.length];
    const existingForHost = getActiveStadiumsForNation(hostNat, year, nations, existingCustom);
    const anchor = existingForHost[0];
    const geo = getNationGeography(hostNat);
    const isFlagshipBuild = i === 0 && readiness.needsFlagship;
    const citySuffix = i === 0 ? hostNat.name : `${hostNat.name} ${EXPANSION_CITY_SUFFIXES[i % EXPANSION_CITY_SUFFIXES.length]}`;
    const latOffset = ((i * 7) % 5 - 2) * 0.45;
    const lngOffset = ((i * 11) % 5 - 2) * 0.55;
    newStadiums.push({
      id: `exp_${hostNat.id}_${year}_${i}_${simulationRandom().toString(36).slice(2, 6)}`,
      name: isFlagshipBuild
        ? `${hostNat.name} ${year} National Arena`
        : `${citySuffix} ${year} Stadium`,
      city: citySuffix,
      nationId: hostNat.id,
      openedYear: year,
      capacity: isFlagshipBuild ? readiness.minFinalCapacity + 4000 : readiness.minCapacity + 4000,
      lat: (anchor?.lat ?? geo.lat) + latOffset,
      lng: (anchor?.lng ?? geo.lng) + lngOffset,
      altitude: anchor?.altitude ?? geo.altitude,
      oceanicGroup: anchor?.oceanicGroup ?? geo.oceanicGroup,
      climate: anchor?.climate ?? geo.climate,
      isFlagship: isFlagshipBuild,
      isGeneratedExpansion: true,
    });
  }

  const allCustomStadiums = [...existingCustom, ...newStadiums];
  if(!simulationRules()) setActiveCustomStadiums(allCustomStadiums);
  return { newStadiums, allCustomStadiums };
}

export function pickStadiumForMatch(
  venueNation: Nation,
  hostIds: string[],
  nations: Record<string, Nation>,
  year: number,
  stage: Match['stage'],
  matchKeySeed: string,
  isQual: boolean
): Stadium {
  if (isQual) {
    const pool = getActiveStadiumsForNation(venueNation, year, nations).slice(0, 3);
    // Modern unannounced home games use the primary active national ground.
    if(year>=2026)return pool[0];
    let h = 0;
    for (let i = 0; i < matchKeySeed.length; i++) h = (h * 31 + matchKeySeed.charCodeAt(i)) >>> 0;
    return pool[h % pool.length] ?? pool[0];
  }

  const hostPoolIds = hostIds.length > 0 ? hostIds : [venueNation.id];
  const seen = new Set<string>();
  const allHostVenues: Stadium[] = [];
  for (const hid of hostPoolIds) {
    const hn = nations[hid];
    if (!hn) continue;
    for (const s of getActiveStadiumsForNation(hn, year, nations)) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        allHostVenues.push(s);
      }
    }
  }
  allHostVenues.sort((a, b) => {
    const fDiff = (b.isFlagship ? 1 : 0) - (a.isFlagship ? 1 : 0);
    if (fDiff !== 0) return fDiff;
    return b.capacity - a.capacity;
  });

  if (stage === 'FINAL') {
    return allHostVenues[0];
  }
  if (stage === 'SF' || stage === 'THIRD') {
    const top = allHostVenues.slice(0, Math.min(3, allHostVenues.length));
    let h = 0;
    for (let i = 0; i < matchKeySeed.length; i++) h = (h * 31 + matchKeySeed.charCodeAt(i)) >>> 0;
    return top[h % top.length] ?? allHostVenues[0];
  }
  if (stage === 'QF' || stage === 'R16') {
    const top = allHostVenues.slice(0, Math.min(6, allHostVenues.length));
    let h = 0;
    for (let i = 0; i < matchKeySeed.length; i++) h = (h * 31 + matchKeySeed.charCodeAt(i)) >>> 0;
    return top[h % top.length] ?? allHostVenues[0];
  }

  const qualified = allHostVenues.filter((s) => s.capacity >= 25000);
  const pool = (qualified.length > 0 ? qualified : allHostVenues).slice(0, 12);
  let h = 0;
  for (let i = 0; i < matchKeySeed.length; i++) h = (h * 31 + matchKeySeed.charCodeAt(i)) >>> 0;
  return pool[h % pool.length] ?? allHostVenues[0];
}
