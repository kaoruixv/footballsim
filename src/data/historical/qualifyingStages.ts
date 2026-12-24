import type { CompetitionType, QualificationZone, Tournament } from '../../types';

// Each row is a group or a tie. Consecutive semifinals feed one path final.
// The template is matched only against the teams that earned this round.
const recordedStages: Record<string, string[]> = {
  WORLD_CUP_2026_CONCACAF_2: [
    'honduras antigua_barbuda cuba bermuda cayman_islands',
    'costa_rica trinidad_tobago st_kitts grenada bahamas',
    'haiti curacao st_lucia barbados aruba',
    'panama nicaragua guyana montserrat belize',
    'jamaica guatemala dominican_rep dominica british_virgin',
    'el_salvador suriname puerto_rico st_vincent anguilla',
  ],
  WORLD_CUP_2026_CONCACAF_3: [
    'panama el_salvador guatemala suriname',
    'jamaica curacao trinidad_tobago bermuda',
    'costa_rica honduras haiti nicaragua',
  ],
  WORLD_CUP_2026_OFC_3: [
    'solomon_islands fiji new_caledonia papua_new_guinea',
    'new_zealand tahiti vanuatu samoa',
  ],
  WORLD_CUP_2026_UEFA_2: [
    'italy n_ireland', 'wales bosnia', 'ukraine sweden', 'poland albania',
    'turkey romania', 'slovakia kosovo', 'denmark north_macedonia', 'czechia ireland',
  ],
  WORLD_CUP_2022_UEFA_2: [
    'wales austria', 'scotland ukraine', 'russia poland', 'sweden czechia', 'italy north_macedonia', 'portugal turkey',
  ],
  WORLD_CUP_2022_CONCACAF_2: ['st_kitts el_salvador','haiti canada','panama curacao'],
  WORLD_CUP_2018_UEFA_2: ['n_ireland switzerland','croatia greece','denmark ireland','sweden italy'],
  WORLD_CUP_2014_UEFA_2: ['portugal sweden','ukraine france','greece romania','iceland croatia'],
  WORLD_CUP_2010_UEFA_2: ['ireland france','portugal bosnia','greece ukraine','russia slovenia'],
  WORLD_CUP_2006_UEFA_2: ['spain slovakia','switzerland turkey','norway czechia'],
  WORLD_CUP_2002_UEFA_2: ['belgium czechia','ukraine germany','slovenia romania','austria turkey'],
  WORLD_CUP_1998_UEFA_2: ['croatia ukraine','russia italy','ireland belgium','hungary serbia_montenegro'],
  WORLD_CUP_2014_CAF_2: [
    'south_africa botswana central_african_rep ethiopia','tunisia cape_verde sierra_leone equatorial_guinea',
    'ivory_coast morocco tanzania gambia','ghana zambia sudan lesotho','burkina_faso congo gabon niger',
    'nigeria malawi kenya namibia','egypt guinea zimbabwe mozambique','algeria mali benin rwanda',
    'cameroon libya dr_congo togo','senegal uganda angola liberia',
  ],
  WORLD_CUP_2018_CAF_2: [
    'niger cameroon','mauritania tunisia','namibia guinea','ethiopia congo','chad egypt',
    'comoros ghana','swaziland nigeria','botswana mali','burundi dr_congo','liberia ivory_coast',
    'madagascar senegal','kenya cape_verde','tanzania algeria','sudan zambia','libya rwanda',
    'morocco equatorial_guinea','mozambique gabon','benin burkina_faso','togo uganda','angola south_africa',
  ],
  WORLD_CUP_2022_CAF_2: [
    'algeria burkina_faso niger djibouti', 'tunisia zambia mauritania equatorial_guinea',
    'nigeria cape_verde central_african_rep liberia','cameroon ivory_coast mozambique malawi',
    'mali uganda kenya rwanda','egypt gabon libya angola','ghana south_africa zimbabwe ethiopia',
    'senegal congo namibia togo','morocco guinea guinea_bissau sudan','dr_congo benin madagascar tanzania',
  ],
  WORLD_CUP_2022_CAF_3: ['egypt senegal','cameroon algeria','ghana nigeria','dr_congo morocco','mali tunisia'],
  WORLD_CUP_2018_CAF_3: [
    'tunisia dr_congo libya guinea','algeria nigeria cameroon zambia','ivory_coast morocco gabon mali',
    'senegal cape_verde south_africa burkina_faso','ghana egypt congo uganda',
  ],
  WORLD_CUP_2014_CAF_3: ['ivory_coast senegal','ethiopia nigeria','tunisia cameroon','ghana egypt','burkina_faso algeria'],
  WORLD_CUP_2014_AFC_2: [
    'china jordan iraq singapore','south_korea kuwait uae lebanon','japan uzbekistan tajikistan north_korea',
    'australia saudi_arabia oman thailand','iran qatar bahrain indonesia',
  ],
  WORLD_CUP_2014_AFC_3: ['south_korea iran uzbekistan qatar lebanon','australia japan iraq jordan oman'],
  WORLD_CUP_2010_AFC_2: [
    'australia china iraq qatar','japan bahrain oman thailand','south_korea north_korea jordan turkmenistan',
    'saudi_arabia uzbekistan lebanon singapore','iran kuwait uae syria',
  ],
  WORLD_CUP_2010_AFC_3: ['australia japan bahrain qatar uzbekistan','south_korea iran saudi_arabia north_korea uae'],
  WORLD_CUP_2006_AFC_3: ['south_korea saudi_arabia uzbekistan kuwait','japan iran bahrain north_korea'],
  WORLD_CUP_2002_AFC_2: ['saudi_arabia iran iraq bahrain thailand','uae china uzbekistan qatar oman'],
  WORLD_CUP_1998_AFC_2: ['saudi_arabia iran china qatar kuwait','south_korea japan uae uzbekistan kazakhstan'],
  WORLD_CUP_2006_AFC_2: [
    'iran qatar jordan laos','uzbekistan iraq palestine chinese_taipei','japan oman india singapore',
    'china kuwait malaysia hong_kong','uae thailand yemen north_korea','bahrain syria kyrgyzstan tajikistan',
    'south_korea lebanon vietnam maldives','saudi_arabia turkmenistan indonesia sri_lanka',
  ],
  WORLD_CUP_2018_OFC_3: ['new_zealand new_caledonia fiji','tahiti solomon_islands papua_new_guinea'],
  WORLD_CUP_2010_CAF_3: [
    'cameroon morocco gabon togo','nigeria tunisia kenya mozambique','egypt algeria zambia rwanda',
    'ghana mali benin sudan','ivory_coast burkina_faso guinea malawi',
  ],
  WORLD_CUP_1986_CONMEBOL_2: ['chile peru','colombia paraguay'],
  WORLD_CUP_1994_CAF_2: ['nigeria ivory_coast algeria','morocco zambia senegal','cameroon zimbabwe guinea'],
  EUROS_2024_UEFA_2: ['wales finland','poland estonia','bosnia ukraine','israel iceland','georgia luxembourg','greece kazakhstan'],
  EUROS_2020_UEFA_2: ['iceland romania','bulgaria hungary','bosnia n_ireland','slovakia ireland',
    'scotland israel','norway serbia','georgia belarus','north_macedonia kosovo'],
  EUROS_2016_UEFA_2: ['ukraine slovenia','sweden denmark','bosnia ireland','norway hungary'],
  EUROS_2012_UEFA_2: ['turkey croatia','estonia ireland','czechia montenegro','bosnia portugal'],
  EUROS_2004_UEFA_2: ['latvia turkey','scotland netherlands','croatia slovenia','russia wales','spain norway'],
  EUROS_2000_UEFA_2: ['england scotland','israel denmark','slovenia ukraine','ireland turkey'],
  EUROS_1976_UEFA_2: ['czechoslovakia ussr','west_germany spain','yugoslavia wales','netherlands belgium'],
  EUROS_1972_UEFA_2: ['england west_germany','italy belgium','hungary romania','yugoslavia ussr'],
  EUROS_1968_UEFA_2: ['italy bulgaria','england spain','france yugoslavia','hungary ussr'],
  ASIAN_CUP_2023_AFC_2: [
    'jordan kuwait indonesia nepal','palestine philippines yemen mongolia','uzbekistan thailand maldives sri_lanka',
    'india hong_kong afghanistan cambodia','bahrain turkmenistan malaysia bangladesh','kyrgyzstan tajikistan myanmar singapore',
  ],
  ASIAN_CUP_2019_AFC_2: [
    'kyrgyzstan india myanmar macau','north_korea lebanon hong_kong malaysia','jordan vietnam afghanistan cambodia',
    'oman palestine maldives bhutan','bahrain turkmenistan chinese_taipei singapore','philippines tajikistan yemen nepal',
  ],
  GOLD_CUP_2023_CONCACAF_2: ['guadeloupe guyana','martinique puerto_rico','st_kitts french_guiana'],
};

// The bracket fixes the two semifinals feeding each path. The separate
// host draw picks which semifinal winner will play the final at home.
const pathHosts: Record<string, number[]> = {
  WORLD_CUP_2026: [2,1,2,2],
  WORLD_CUP_2022: [1,1,2],
  EUROS_2024: [1,2,1],
  EUROS_2020: [2,1,2,1],
};

export function recordedPathHosts(type: CompetitionType, year: number, zone: QualificationZone) {
  if (zone.currentRound !== 2 || !zone.isKnockoutTies || zone.confederation !== 'UEFA') return;
  const hosts = pathHosts[type + '_' + year];
  if (hosts && hosts.length * 2 === zone.groups.length) return hosts;
}

export function recordedStage(type: CompetitionType, year: number, zone: QualificationZone) {
  const round = (zone.currentRound ?? 1) + 1;
  if (round > (zone.totalRounds ?? 1)) return;
  return recordedStages[[type, year, zone.confederation, round].join('_')]?.map(row => row.split(' '));
}

// Slots are routes, not a list of real-world winners. Each row gives the two
// opponents and, where applicable, the team with a bye into that path's final.
const playoffRoutes: Record<number, string[][]> = {
  2026: [['OFC','CONCACAF','CAF'], ['CONMEBOL','CONCACAF','AFC']],
  2022: [['AFC','CONMEBOL'], ['CONCACAF','OFC']],
  2018: [['CONCACAF','AFC'], ['OFC','CONMEBOL']],
  2014: [['AFC','CONMEBOL'], ['CONCACAF','OFC']],
  2010: [['AFC','OFC'], ['CONCACAF','CONMEBOL']],
  2006: [['AFC','CONCACAF'], ['CONMEBOL','OFC']],
  2002: [['AFC','UEFA'], ['OFC','CONMEBOL']],
  1998: [['AFC','OFC']],
  1994: [['CONCACAF','OFC','CONMEBOL']],
  1990: [['CONMEBOL','OFC']],
  1986: [['UEFA','OFC']],
  1978: [['UEFA','CONMEBOL']],
  1974: [['UEFA','CONMEBOL']],
  1962: [['UEFA','CAF'],['UEFA','AFC'],['CONCACAF','CONMEBOL']],
  1958: [['UEFA','AFC']],
};

export function recordedPlayoffRoutes(t: Tournament) {
  if (t.type !== 'WORLD_CUP') return;
  const paths = playoffRoutes[t.year];
  if (!paths || paths.length !== t.playoffSlots) return;
  const slots = (t.qualificationZones ?? []).flatMap(z => Array(z.playoffBerths ?? 0).fill(z.confederation));
  if (slots.sort().join() === paths.flat().sort().join()) return paths;
}
