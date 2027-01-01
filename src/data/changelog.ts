export type UpdateLogTag = 'ENGINE' | 'SEEDING' | 'DATA' | 'UI' | 'FIX';

export interface UpdateLogItem {
  tag: UpdateLogTag;
  text: string;
}

export interface UpdateLogEntry {
  version: string;
  date: string;
  title: string;
  highlights: UpdateLogItem[];
}

export const CURRENT_APP_VERSION = '1.6.1';
export const UPDATE_LOG_STORAGE_KEY = 'chronicle_pitch_last_seen_version';

export function formatVersionBadge(version: string): string {
  return version.startsWith('Alpha') || version.startsWith('Beta') ? version : `v${version}`;
}

export const UPDATE_LOGS: UpdateLogEntry[] = [
  {version:CURRENT_APP_VERSION,date:'Jan 2027',title:'Deeper leagues, match analytics and calendar fixes',highlights:[
    {tag:'ENGINE',text:'Expanded reviewed Western and Eastern European and American leagues, regional feeder pathways, and dated promotion and survival playoff rules.'},
    {tag:'DATA',text:'Four dated club Elo snapshots under the V12 opening policy; previous save policies remain pinned.'},
    {tag:'ENGINE',text:'Pre-simulate national qualifying, group and knockout rounds without advancing the live calendar.'},
    {tag:'ENGINE',text:'Match xG and tactical analytics, geographic rivalry dynamics and late-season survival incentives.'},
    {tag:'FIX',text:'Better relegation and promotion indicators, verified fixture coverage, and dependency-aware result correction.'},
  ]},
  {version:'1.6.0',date:'Dec 2026',title:'Unified calendars, flexible starts and expanded competitions',highlights:[
    {tag:'ENGINE',text:'National, club and combined timelines advance on dated calendars. Pre-simulated future results stay editable and do not affect live form or standings before their matchday.'},
    {tag:'ENGINE',text:'Choose a daily starting date between July 2025 and January 2027 for club or club + national timelines. Known scores before the starting day replay; unresolved scores remain unknown.'},
    {tag:'ENGINE',text:'Expanded Russian third and fourth tiers, database-only regional feeders, domestic cups and linked promotion paths.'},
    {tag:'DATA',text:'Dated global club reputation reference estimates, with confidence labels and no changes to simulation Elo.'},
    {tag:'DATA',text:'Expanded sourced club crest and stadium records, distinguishing home grounds, historical references and reported match sites.'},
    {tag:'FIX',text:'Reduced bulk startup and calendar projection work, and improved worker-side match updates and league movement displays.'},
  ]},
  {version:'1.5.3',date:'Dec 2026',title:'Pinned matchdays and timeline updates',highlights:[
    {tag:'ENGINE',text:'Warm shared-calendar updates transfer only changed data and reuse unchanged national calendar views. Preparation labels now identify the actual loading or worker stage.'},
    {tag:'UI',text:'Pin favourite club and national competitions, filter the calendar, and advance to the next scheduled pinned matchday.'},
    {tag:'UI',text:'Major competitions are now pinned and selected by default; existing custom pins remain unchanged.'},
  ]},
  {version:'1.5.2',date:'Dec 2026',title:'Club artwork, grounds and match navigation',highlights:[
    {tag:'DATA',text:'Expanded club and competition artwork mappings, sourced stadium references and club profiles.'},
    {tag:'FIX',text:'Club association screens use modern names, including Russia, without changing historical national identities.'},
    {tag:'FIX',text:'Preserve match list position when editing club results and restore the active competition context on reload.'},
  ]},
  {version:'1.5.1',date:'Dec 2026',title:'Lightweight club simulation and league browsing',highlights:[
    {tag:'ENGINE',text:'Choose Lightweight or Detailed by competition. Both calculate tactics; lightweight saves scores and available scorers, while old detailed match reports are automatically compacted.'},
    {tag:'UI',text:'Browse competitions by confederation, expand countries with their flags and add parallel divisions such as Serie C together or individually.'},
    {tag:'FIX',text:'Return from Watch Match to the fixture you just watched in the club schedule.'},
    {tag:'ENGINE',text:'Season advances reuse unchanged match reports and show fixture progress during replay.'},
    {tag:'FIX',text:'All playable loads published squads without requesting missing roster files. New Russian Cup draws use opening league membership to keep earlier rounds stable.'},
  ]},
  {version:'1.5.0',date:'Dec 2026',title:'Expanded global club competitions and navigation',highlights:[
    {tag:'ENGINE',text:'More domestic leagues, cups and feeder pathways across Europe, the Americas, Africa, Asia and Oceania, with reviewed starting memberships and eligibility holds.'},
    {tag:'ENGINE',text:'Global continental competitions use domestic sporting results where available and provisional future formats where regulations are not yet confirmed.'},
    {tag:'ENGINE',text:'New club opening strength calibration preserves existing approved ratings and prior save policies.'},
    {tag:'ENGINE',text:'Optional international and club match dynamics, CONCACAF Nations League and regional continental coefficient rules.'},
    {tag:'UI',text:'Navigate linked clubs, competitions, players, associations, venues and national teams from fixture and profile views.'},
    {tag:'FIX',text:'Preserve edited scores through rollover and reload, improve table sorting and playback controls, and keep provisional results distinct from historical evidence.'},
  ]},
  {version:'1.4.3',date:'Dec 2026',title:'World Cup qualification and international venues',highlights:[
    {tag:'FIX',text:'Random 2026 qualifying draws retain the already awarded co-hosts and their confederation allocations.'},
    {tag:'ENGINE',text:'2030 uses the approved six automatic qualifiers, direct berths and eight-team inter-confederation playoff. Regional pathways remain provisional.'},
    {tag:'DATA',text:'Published national fixture venues take priority; unconfirmed home fixtures use local grounds where available.'},
  ]},
  {version:'1.4.2',date:'Dec 2026',title:'Integrated club simulation and interface updates',highlights:[
    {tag:'UI',text:'Open the full match centre directly from club results and score editing. Watch Match and Sim Match are available on upcoming fixtures.'},
    {tag:'UI',text:'Club mode uses the national-mode navigation and tournament styling, a compact shared calendar, and customizable pinned competitions saved per timeline.'},
    {tag:'UI',text:'Sort data tables by columns in either direction without changing official standings. Club knockout draws are grouped by stage, with a round selector and linked legs.'},
    {tag:'UI',text:'Travel maps automatically frame the match region and team journeys.'},
    {tag:'DATA',text:'Additional sourced club stadium and capacity observations, kept separate from confirmed match venues.'},
    {tag:'ENGINE',text:'Play individual club fixtures and league rounds faster in Club and Club + National timelines.'},
    {tag:'ENGINE',text:'Added sourced domestic competition formats, reserve-team eligibility and optional global club competitions.'},
    {tag:'DATA',text:'Expanded club and player profiles, with dated match venue evidence and reference squad records.'},
  ]},
  {version:'1.4.1',date:'Dec 2026',title:'Russian Cup, European rankings and save recovery',highlights:[
    {tag:'UI',text:'Club and shared national match reports support result and statistics regeneration for simulated fixtures, with inline club score editing.'},
    {tag:'ENGINE',text:'Play the linked RPL and Regions paths of the Russian Cup, including group standings, playoff transfers and the final.'},
    {tag:'UI',text:'UEFA association rankings include flags, five seasons of coefficients, current gains and access ranks.'},
    {tag:'ENGINE',text:'Choose alternate-history Russian club reinstatement from 2027/28 while preserving the original European draws.'},
    {tag:'FIX',text:'Improve shared national navigation and read-only timeline recovery.'},
  ]},
  {version:'1.4.0',date:'Dec 2026',title:'Club leagues, fixtures and profiles',highlights:[
    {tag:'UI',text:'Choose competitions by country and see which higher divisions and European tournaments are linked to your selection.'},
    {tag:'ENGINE',text:'Run leagues in the background or keep lower divisions in the database as a pool of clubs.'},
    {tag:'DATA',text:'Start with published fixtures and cup draws where available. Match cards identify generated pairings and provisional dates.'},
    {tag:'UI',text:'Open club profiles, explore stadium details and follow teams through league phases and knockout brackets.'},
    {tag:'ENGINE',text:'New club timelines use updated scoring rates and home advantage across competitions.'},
    {tag:'FIX',text:'Corrected Nations League promotion and relegation, qualifying play-offs and domestic league rules.'},
  ]},
  {version:'1.3.1',date:'Dec 2026',title:'Club + National integration',highlights:[
    {tag:'UI',text:'Club + National now uses the full national football interface, including rankings and maps.'},
    {tag:'ENGINE',text:'European competitions progress together with domestic leagues and cups supplying eligible qualifiers.'},
    {tag:'UI',text:'Club football navigation now opens UEFA club and association coefficients. Internal club simulation ratings are not shown in the public interface.'},
    {tag:'UI',text:'Club settings now group appearance, competition simulation levels and timeline management in one place.'},
  ]},
  {version:'1.3.0',date:'Dec 2026',title:'Competition logos',highlights:[
    {tag:'UI',text:'Find leagues and cups by their logos in setup, the season calendar and competition views. Search UCL, UEL or UECL to jump to a European competition.'},
    {tag:'UI',text:'International tournament badges appear in setup, live tournaments and archives.'},
  ]},
  {version:'1.2.1',date:'Dec 2026',title:'Verified historical fixtures',highlights:[
    {tag:'DATA',text:'New shared timelines replay only sourced pre-start results across national and club competitions.'},
    {tag:'FIX',text:'Unsourced historical matches remain unknown. Incomplete qualifying rounds pause rather than inventing outcomes.'},
    {tag:'UI',text:'Published fixtures are distinguished from projected dates and simulated pairings.'},
  ]},
  {version:'1.2.0',date:'Dec 2026',title:'Build a timeline around your clubs',highlights:[
    {tag:'UI',text:'Search by club, country or league. Add competitions in one tap and review your selection before starting.'},
    {tag:'UI',text:'Club crests now appear in setup, tables, match results and the shared calendar.'},
  ]},
  {version:'1.1.1',date:'Dec 2026',title:'New club timelines',highlights:[
    {tag:'ENGINE',text:'Start a new Clubs or Club + National timeline with the same settings to simulate a different season. Team strength and competition rules still shape the results.'},
  ]},
  {version:'1.1.0',date:'Dec 2026',title:'Club timelines',highlights:[
    {tag:'UI',text:'Choose Clubs for a separate career or Club + National to play both on a shared calendar.'},
    {tag:'ENGINE',text:'Select competitions, set their simulation detail and save a new timeline from January or July 2026.'},
  ]},
  {version:'1.0.0',date:'Dec 2026',title:'Real national squads through 2030',highlights:[
    {tag:'ENGINE',text:'Senior teams use the 2026 player pool through 2030. Injuries, suspensions and recorded career endings still affect selection.'},
    {tag:'FIX',text:'Qualifiers and Workshop fixtures use their match year. Older saves retain scores when individual reports cannot be verified.'},
  ]},
  {version:'0.9.7',date:'Dec 2026',title:'Restored regional qualifying rounds',highlights:[
    {tag:'ENGINE',text:'Play the preliminary ties, allocation matches and regional playoffs in 21 qualifying paths across the World Cup, Euro, AFCON and Asian Cup.'},
    {tag:'UI',text:'Draws start fresh. Select the historical draw beside Advance to use the recorded pairings with your simulated qualifiers.'},
  ]},
  {version:'0.9.6',date:'Dec 2026',title:'More historical starting lineups',highlights:[
    {tag:'DATA',text:'Annual national squads, international match sheets and regional tournament lists bring more real players into historical scenarios. Early starts can use documented players from the domestic game before senior internationals began.'},
    {tag:'FIX',text:'When only one team can field an XI, its lineup, substitutions and goals now appear in the report. The side with a short squad keeps its score without fictional player credits.'},
  ]},
  {version:'0.9.5',date:'Dec 2026',title:'CONCACAF World Cup qualifying, 1998–2018',highlights:[
    {tag:'ENGINE',text:'All six editions now follow their preliminary rounds, three semifinal groups and the Hexagonal. The 2002 campaign includes separate regional paths and interzonal playoffs.'},
    {tag:'UI',text:'Choose a historical draw before each eligible round. Each box starts unchecked. The winners in your campaign inherit the recorded places.'},
  ]},
  {version:'0.9.4',date:'Dec 2026',title:'More historical qualifying draws',highlights:[
    {tag:'DATA',text:'Added optional groups and knockout ties for African, Asian, North American and Oceanian World Cup qualifying, early European Championships and the 1986 Africa Cup of Nations.'},
    {tag:'FIX',text:'Restored missing byes in Africa in 1974 and 1982. Simulated winners inherit their qualifying slots when the historical draw is selected.'},
  ]},
  {version:'0.9.3',date:'Dec 2026',title:'Club timelines',highlights:[
    {tag:'UI',text:'Choose Clubs for a separate career or Club + National to play both on a shared calendar.'},
    {tag:'ENGINE',text:'Select competitions, set their simulation detail and save a new timeline from January or July 2026.'},
  ]},
  {version:'1.0.0',date:'Dec 2026',title:'Real national squads through 2030',highlights:[
    {tag:'FIX',text:'Only real players can start or come off the bench through 2030. Short squads keep a smaller bench. When an XI is unavailable, the match records the team result without individual credits.'},
    {tag:'DATA',text:'Additional national team sheets and tournament squads expand selection across eras. Future selections through 2030 project known internationals.'},
  ]},
  {version:'0.9.2',date:'Dec 2026',title:'Optional historical draws',highlights:[
    {tag:'UI',text:'Choose a recorded draw before advancing a qualifying round or drawing intercontinental playoffs. Each draw starts unchecked and uses the teams in your campaign.'},
  ]},
  {version:'0.9.1',date:'Dec 2026',title:'2026 Asian qualifying draws',highlights:[
    {tag:'UI',text:'Choose a historical draw beside Advance for AFC Rounds 2, 3 and 4. Each round defaults to fresh seeding and uses the teams that advanced in your campaign.'},
  ]},
  {version:'0.9.0',date:'Dec 2026',title:'International football · Formations and match reports',highlights:[
    {tag:'ENGINE',text:'National teams choose formations that fit their era and available players. Move outfield positions on the pitch grid, choose a penalty taker and review the starting shape in match reports.'},
    {tag:'FIX',text:'Automatic penalty takers are outfield players. You can still designate a goalkeeper. Shootouts use the players who finished the match.'},
    {tag:'DATA',text:'Corrected international careers and squad records keep selection within documented playing years.'},
    {tag:'SEEDING',text:'Follow qualification on the map, then seed the finals from actual qualifiers or choose a historical draw where available.'},
    {tag:'UI',text:'Regenerate goals, assists, cards, penalties, shootout kicks and match statistics while keeping the score and shootout result. Review national records and navigate tournament sections from the timeline.'},
    {tag:'ENGINE',text:'Simulation and autosave preparation run in the background on supported browsers.'},
  ]},
  {version:'Beta 0.8.3',date:'Dec 2026',title:'Choose the draw before each stage',highlights:[
    {tag:'UI',text:'Choose a historical draw beside Start, Advance or Draw Finals when a recorded draw is available. Finals default to fresh seeding. Turn on the historical draw to keep returning teams in their original places and fill vacancies with new qualifiers.'},
  ]},
  {version:'Beta 0.8.2',date:'Dec 2026',title:'Live qualification map',highlights:[
    {tag:'UI',text:'Open Qualification map beside Qualified teams to see who has qualified, who is still in contention and who is out. Select a status to highlight teams or pick a country to check its progress.'},
  ]},
  {version:'Beta 0.8.1',date:'Dec 2026',title:'Qualifying and the finals draw',highlights:[
    {tag:'FIX',text:'After qualifying, finals draws and redraws seed the teams that earned a place. Skipping qualifying still lets you play the historical draw.'},
    {tag:'UI',text:'Open Qualified teams to see who has secured a place in the finals and how they qualified.'},
  ]},
  {version:'Beta 0.8.0',date:'Dec 2026',title:'International football and alternate histories',highlights:[
    {tag:'FIX',text:'Score changes recalculate dependent fixtures, standings, ratings and discipline without discarding unrelated scores. Annual advancement completes saved competitions without replaying completed matches.'},
    {tag:'UI',text:'Fork and compare independent national timelines, optionally manage squads and tactics, and build competitions in the Workshop.'},
  ]},
  {version:'Beta 0.7.40',date:'Dec 2026',title:'Historical caps and World Cup reserves',highlights:[
    {tag:'DATA',text:'Added seven senior debuts and identified five uncapped players. World Cup reserves remain eligible for their recorded tournament.'},
    {tag:'FIX',text:'Four Egypt players now remain eligible through 1936. Mongolia captain Norjmoogiin Tsedenbal plays his last international in 2021.'},
  ]},
  {version:'Beta 0.7.39',date:'Dec 2026',title:'More precise national team careers',highlights:[
    {tag:'DATA',text:'Added 20 senior debuts and 13 final caps. Francisco Cámera played for Uruguay in 1964 and was also selected for the 1970 World Cup.'},
    {tag:'FIX',text:'A recorded appearance can now put a player in the squad before his estimated debut. Jean-Pierre Tokoto is available to Cameroon in 1972.'},
  ]},
  {version:'Beta 0.7.38',date:'Dec 2026',title:'National team appearances and retirements',highlights:[
    {tag:'DATA',text:'More national squads follow recorded senior careers. Matteo Zavoli debuts for San Marino in 2024, and Naïm Sliti plays his last match for Tunisia in 2025.'},
    {tag:'FIX',text:'Jamal Al-Khorabi now represents North Yemen in 1989 and unified Yemen from 1990 through 1997.'},
  ]},
  {version:'Beta 0.7.37',date:'Dec 2026',title:'Senior debuts and final caps',highlights:[
    {tag:'DATA',text:'More squads use the first and last senior appearances on record. Joe Allen stays eligible for Wales through 2025 after returning from international retirement.'},
    {tag:'FIX',text:'Corrected the national teams for Houboulang Mendes, Alwin Komolong and Karel Koželuh. Linked duplicate player records in Brunei and Papua New Guinea.'},
  ]},
  {version:'Beta 0.7.36',date:'Dec 2026',title:'More accurate international careers',highlights:[
    {tag:'DATA',text:'More historical squads use sourced senior debuts and final appearances. Players can still appear in a documented World Cup squad even if they never earned a cap for that team.'},
    {tag:'FIX',text:'Linked alternate names for players including Neymar so they can only take one squad place.'},
  ]},
  {version:'Beta 0.7.35',date:'Dec 2026',title:'International career coverage for every national team',highlights:[
    {tag:'DATA',text:'All 211 current national teams now have sourced senior debuts and later appearances. Verified final caps guide squad eligibility.'},
    {tag:'UI',text:'Player cards show the most recent recorded cap when the end of an international career is still unverified.'},
  ]},
  {version:'Beta 0.7.34',date:'Dec 2026',title:'Senior international player careers',highlights:[
    {tag:'DATA',text:'Verified senior international debut and final-cap years guide national squad eligibility. Russia’s 2004 player pool includes all 32 players capped that year.'},
    {tag:'UI',text:'Nation profiles group the squad by position and show career years, records for the selected year and simulation fillers.'},
  ]},
  {version:'Beta 0.7.33',date:'Dec 2026',title:'Edit a score and keep playing',highlights:[
    {tag:'FIX',text:'Editing a match now updates standings, ratings and suspensions automatically. Later group results stay in place.'},
    {tag:'ENGINE',text:'Return legs keep their regulation scores. If an edit changes who qualifies, completed matches with new opponents are simulated automatically.'},
  ]},
  {version:'Beta 0.7.32',date:'Dec 2026',title:'Quicker starts and consistent hosting',highlights:[
    {tag:'UI',text:'The map, editor, archive and guide load when opened. You can retry a failed download without leaving your timeline.'},
    {tag:'FIX',text:'Instant tournaments keep the ballot and build host stadiums before kick-off. A tied ballot records the draw of lots.'},
    {tag:'ENGINE',text:'Squads are selected once per fixture. Fast-forward shows ongoing activity and pauses at a saved checkpoint.'},
  ]},
  {version:'Beta 0.7.31',date:'Dec 2026',title:'Repeatable timelines',highlights:[
    {tag:'ENGINE',text:'Saves remember the next random draw. Repeating the same actions from a backup reproduces the same simulation.'},
    {tag:'FIX',text:'Switch timelines without carrying over player ratings, stadiums or tiebreakers.'},
    {tag:'DATA',text:'Squads use one player catalogue. Checks flag invalid players, venues and historical entrants before release.'},
  ]},
  {version:'Beta 0.7.30',date:'Dec 2026',title:'Match laws and player eligibility',highlights:[
    {tag:'ENGINE',text:'Substitutions share legal windows. Dismissals affect the remaining minutes, short-handed sides can use an emergency goalkeeper and shootouts use equal pools.'},
    {tag:'DATA',text:'Check squad sources, Olympic eligibility and recorded tournament positions. Cristiano Ronaldo leaves Portugal after 2026.'},
    {tag:'UI',text:'Inspect match strength and shootout order in the report. Compare Classic, experimental and roster-neutral scoring in settings.'},
  ]},
  {version:'Beta 0.7.29',date:'Dec 2026',title:'Edition rules and historical calendars',highlights:[
    {tag:'ENGINE',text:'Group positions now feed edition-specific knockout paths. Two-leg ties advance on aggregate and new replays have their own match reports.'},
    {tag:'DATA',text:'Play both South American championships in 1959. See regional entrants, cancelled events and finals that cross into January.'},
    {tag:'UI',text:'Preview major competitions or the full calendar, including recurring custom tournaments and background archives.'},
  ]},
  {version:'Beta 0.7.28',date:'Dec 2026',title:'Keyboard controls, draw details and 2027 ratings',highlights:[
    {tag:'UI',text:'Choose countries from a searchable map list, inspect draw pots and jump to a replay discrepancy.'},
    {tag:'FIX',text:'Dialogs return keyboard focus, score edits are protected and the latest branch selection takes priority.'},
    {tag:'DATA',text:'New 2027 starts use a December 2026 Elo snapshot for 211 teams. Saved ratings are retained.'},
  ]},
  {version:'Beta 0.7.27',date:'Dec 2026',title:'Eastern European borders and historical flags',highlights:[
    {tag:'DATA',text:'Updated the Carpathian and Dniester borders, East Prussia and the Vilnius region across the postwar transition.'},
    {tag:'UI',text:'Map-only territories use neutral land colors and retain their place-name tooltips.'},
    {tag:'DATA',text:'Added historical flag designs for Benin, Sudan, Ethiopia and Portugal.'},
  ]},
  {version:'Beta 0.7.26',date:'Dec 2026',title:'Tables, career statistics and stadiums',highlights:[
    {tag:'FIX',text:'Career totals include parked results once. Awarded scores count in records and stay out of performance averages. Penalty goals retain player identity.'},
    {tag:'UI',text:'Browse full scorer and team lists on phones. The score editor can remember whether to ask before resetting dependent results.'},
    {tag:'DATA',text:'Named stadium pools for all 211 active associations from 2026. City estimates are marked.'},
    {tag:'SEEDING',text:'Select historical draws at setup, including the six preliminary ties and twelve qualifying groups for AFCON 2027.'},
  ]},
  {version:'Beta 0.7.25',date:'Dec 2026',title:'Historical world map and host eligibility',highlights:[
    {tag:'FIX',text:'Repaired historical map polygons crossing the Pacific date line that could obscure the world.'},
    {tag:'UI',text:'The World Elo map and legend now use a continuous color gradient.'},
    {tag:'ENGINE',text:'Host bids must meet the venue requirements for their edition. World Cup bids from 1930 also need hosting prestige.'},
  ]},
  {version:'Beta 0.7.24',date:'Dec 2026',title:'Historical map borders and the Ulster Banner',highlights:[
    {tag:'FIX',text:'European historical territories share a coastline and adjoining borders, including the Baltic, Adriatic and Black Sea.'},
    {tag:'DATA',text:'The 1914 Balkans reflect the 1913 settlements. Northern Ireland displays the detailed Ulster Banner.'},
  ]},
  {version:'Beta 0.7.23',date:'Dec 2026',title:'Divided Yemen, overseas territories and historical flags',highlights:[
    {tag:'ENGINE',text:'Timelines continue beyond 2100. The influence of the final historical Elo baseline fades in future decades.'},
    {tag:'FIX',text:'North and South Yemen have separate map outlines before unification. French Guiana and other overseas territories can be hovered separately.'},
    {tag:'DATA',text:'Nation flags follow dated designs, including the Egyptian kingdom, United Arab Republic and East German tricolour and emblem.'},
  ]},
  {version:'Beta 0.7.22',date:'Dec 2026',title:'Season simulation and tournament placings',highlights:[
    {tag:'FIX',text:'Next Year simulates scheduled competitions before advancing the calendar.'},
    {tag:'UI',text:'Click a tournament result in the map legend to highlight it. Podium places and fourth place have separate colors.'},
    {tag:'DATA',text:'Continuous land beneath historical frontiers, with additional Saar, Istrian and Cretan geography.'},
    {tag:'ENGINE',text:'Large Elo departures return toward their historical targets in smaller annual steps.'},
  ]},
  {version:'Beta 0.7.21',date:'Dec 2026',title:'Archived tournament maps and World Cup expansion',highlights:[
    {tag:'UI',text:'Tournament maps use the selected edition’s year, with red group-stage exits and light-blue champions.'},
    {tag:'FIX',text:'Automatic historical sizing now expands later World Cups in invitation-start timelines. Explicit format selections still take priority.'},
  ]},
  {version:'Beta 0.7.20',date:'Dec 2026',title:'Historical Nations League and EURO 2028 qualifying',highlights:[
    {tag:'DATA',text:'Start the 2027 Nations League at the official knockout draw after 156 recorded results. EURO 2028 uses the Belfast groups and host qualification rules.'},
    {tag:'UI',text:'Nation profiles chart the timeline’s worldwide FIFA-points ranking, saving annual snapshots and identifying missing years.'},
    {tag:'DATA',text:'Thousands of recorded men’s World Cup squad entries (1930–2022), plus Kazakhstan historical players and additional real stadiums in undercovered associations.'},
    {tag:'ENGINE',text:'Annual strength drift follows historical generation trends. Chile’s 2015–16 peak and revised Mexico, Ecuador and Baltic-era curves are represented.'},
  ]},
  {version:'Beta 0.7.19',date:'Dec 2026',title:'Qualification routes and historical tables',highlights:[
    {tag:'FIX',text:'Restored early Home Championships and Copa América starts. Finals places now have explicit routes, with checks for missing and duplicate entrants.'},
    {tag:'ENGINE',text:'Tied teams use mini-tables and saved decisions. Fixed leagues now schedule equal numbers of legal games.'},
    {tag:'UI',text:'Use Sim Group beside Fixtures to finish just one qualifying or finals group.'},
    {tag:'UI',text:'Watch fixtures with smoother motion and a faster clock. The previous 4× speed is now 1×.'},
    {tag:'UI',text:'Explore new fictional starts, Gilded and Floodlights palettes, contextual explanations and corrected interwar map layers.'},
  ]},
  {version:'Beta 0.7.18',date:'Dec 2026',title:'Long-term Elo stability',highlights:[
    {tag:'ENGINE',text:'Strong departures from historical era strength now face gradual annual pullback even after decades, with a protected band for alternate golden generations.'},
    {tag:'FIX',text:'Elo updates account for accumulated live rating changes during tournaments instead of repeatedly rewarding wins against the original frozen expectation.'},
    {tag:'UI',text:'Annual strength drift defaults to 60% (up from 45%); existing saves retain their chosen settings. Historical host voting is independent.'},
  ]},
  {version:'Beta 0.7.17',date:'Dec 2026',title:'Historical strength and Elo corrections',highlights:[
    {tag:'DATA',text:'Rechecked 143 historically active team ratings against January 1974 records; added Poland’s mid-1970s peak and corrected Denmark’s 2014 rating.'},
    {tag:'ENGINE',text:'Team Elo remains the primary match strength. Real-player coverage controls a small squad adjustment; estimated roster fillers no longer count as real players.'},
    {tag:'FIX',text:'Elite-team anti-snowball damping now conserves the match Elo transfer between both teams, rather than draining the global rating pool.'},
  ]},
  {version:'Beta 0.7.16',date:'Dec 2026',title:'Interface colors and safer match edits',highlights:[
    {tag:'ENGINE',text:'Early invitation World Cups draw an eligible host and pick guests by willingness and travel. You can also choose a host. Existing invitation fields stay unchanged.'},
    {tag:'FIX',text:'Standings show single fixtures in both directions, with separate playoff scores and links.'},
    {tag:'UI',text:'Choose one of six palettes or customize the background, panels, accent and away team. Preview changes before applying them.'},
    {tag:'FIX',text:'Review affected results before changing a knockout fixture or rolling back a tournament. Enter aggregate deciders, replay scores and shootouts explicitly.'},
    {tag:'ENGINE',text:'Matchdays, calendar simulation and instant play share fixture rules for ratings, suspensions and advancement. Review eligibility before the 2022 UEFA playoffs.'},
  ]},
  {version:'Beta 0.7.15',date:'Dec 2026',title:'Optional historical fixture cancellations',highlights:[
    {tag:'FIX',text:'Historically cancelled Euro qualifiers now play by default, including Albania–Spain in 1992. Elect historical cancellations individually before starting, or restore a missing fixture while qualifying is still open.'},
  ]},
  {version:'Beta 0.7.14',date:'Dec 2026',title:'Recoverable timelines and a new match centre',highlights:[
    {tag:'FIX',text:'Save keeps the full archive and one previous revision in this browser. Review imports, download backups on mobile and recover the original v6 copy.'},
    {tag:'ENGINE',text:'Preview the next 12 years, pause and resume from a saved season. Finish active and parked competitions before advancing.'},
    {tag:'UI',text:'Explore the redesigned timeline, navigation, tournament tables and match centre. Switch between key moments, every event and live comparisons.'},
  ]},
  {version:'Beta 0.7.13',date:'Dec 2026',title:'Matchday lineups and live statistics',highlights:[
    {tag:'ENGINE',text:'Players come off the bench, leave through injury and can be dismissed for a second yellow. Shots and corners have named players.'},
    {tag:'UI',text:'Follow live shot, corner and card counts during playback and inspect the event log in the match report.'},
  ]},
  {version:'Beta 0.7.12',date:'Dec 2026',title:'Watch from kickoff',highlights:[
    {tag:'UI',text:'Open an upcoming fixture to watch from kickoff. Match playback shows each side’s highlights in a popup.'},
    {tag:'ENGINE',text:'New match reports record saved shots. Goalkeeper award scoring accounts for goals conceded.'},
  ]},
  {version:'Beta 0.7.11',date:'Dec 2026',title:'Fixed edition pots and softer light mode',highlights:[
    {tag:'DATA',text:'European qualifying for 2014 and 2018 uses the recorded draw pots, even when teams perform differently in your save.'},
    {tag:'UI',text:'Pot cards show flags and team codes. Light mode uses muted grey surfaces.'},
  ]},
  {version:'Beta 0.7.10',date:'Dec 2026',title:'Historical draw pots',highlights:[
    {tag:'FIX',text:'Historical redraws reuse recorded pots, including the five UEFA pots for 2026 World Cup qualifying.'},
    {tag:'UI',text:'Pot cards show the draw-date FIFA rank where recorded and the simulated world rank elsewhere.'},
  ]},
  {version:'Beta 0.7.9',date:'Dec 2026',title:'Light mode and match report controls',highlights:[
    {tag:'UI',text:'Switch between light and dark on the start page or tournament toolbar. Your browser remembers your choice.'},
    {tag:'UI',text:'Match playback, penalties, discipline and historical draw tools now share the tournament interface styling.'},
  ]},
  {version:'Beta 0.7.8',date:'Dec 2026',title:'Competition formats across editions',highlights:[
    {tag:'UI',text:'Review finals fields and structures in the calendar. Keep a format for later editions or adopt the edition proposal.'},
    {tag:'ENGINE',text:'Custom Cups now have an optional national ratings and titles setting. Exhibition results stay in the tournament archive.'},
  ]},
  {version:'Beta 0.7.7',date:'Dec 2026',title:'World Cup format choices',highlights:[
    {tag:'UI',text:'Compare your field with the proposed expansion in 1982, 1998 and 2026. Apply the historical rules, keep your field size or choose another size for the edition.'},
    {tag:'ENGINE',text:'Timelines started before 1930 and Classic Divergence default to alternate invitations in 1930. Other 1930 starts default to historical Uruguay. You can switch either way before launch.'}
  ]},
  {version:'Beta 0.7.6',date:'Dec 2026',title:'Matchday playback, invitations and player discipline',highlights:[
    {tag:'UI',text:'Watch a fixture, skip to highlights or simulate the remaining matchday. Player & Team Stats ranks cards and shows active bans.'},
    {tag:'ENGINE',text:'Both teams can earn Man of the Match. Player abilities influence play and individual penalty kicks appear in the report.'},
    {tag:'DATA',text:'Inspect the early World Cup invitation cutoff and travel costs. Supported historical qualifying stages offer direct entry and optional recorded draws.'}
  ]},
  {version:'Beta 0.7.5',date:'Dec 2026',title:'World Cup invitations and interwar finals',highlights:[
    {tag:'ENGINE',text:'Fictional World Cups before 1930 invite up to eight or twelve teams and draw groups openly. Disable World War I to play the 1918 edition.'},
    {tag:'UI',text:'Classic Divergence opens with alternate invitations in 1930. Choose historical Uruguay to play the real thirteen-team field, with group winners advancing directly to the semifinals.'},
    {tag:'FIX',text:'Qualifying begins in 1934, when hosts Italy must earn their place. European fixtures, North American round dates and quarterfinal paths follow the historical schedule.'},
    {tag:'DATA',text:'Sweden advances by walkover in the historical 1938 finals. Reverse Austria’s withdrawal to play the match.'}
  ]},
  {version:'Beta 0.7.4',date:'Dec 2026',title:'Asian World Cup qualifying standings',highlights:[
    {tag:'FIX',text:'Final qualifying groups distinguish direct World Cup places from teams advancing to the next AFC round, including the third-place playoff in 2022.'}
  ]},
  {version:'Beta 0.7.3',date:'Dec 2026',title:'2006 World Cup qualifying tiebreaker',highlights:[
    {tag:'FIX',text:'Historical African qualifying uses the recorded final-round group berths. With the real results, Angola qualifies ahead of Nigeria on head-to-head points.'}
  ]},
  {version:'Beta 0.7.2',date:'Dec 2026',title:'Historical replay report',highlights:[
    {tag:'UI',text:'Open the report in a qualifying zone to see the first recorded draw, score or standings position that differs from your timeline.'}
  ]},
  {version:'Beta 0.7.1',date:'Dec 2026',title:'Historical qualifying decisions',highlights:[
    {tag:'ENGINE',text:'Reverse individual African withdrawals in 1966 or play Kuwait’s three awarded qualifiers. The historical route preserves the scores and standings from before the suspension.'}
  ]},
  {version:'Beta 0.7.0',date:'Dec 2026',title:'Historical qualification and decision branches',highlights:[{tag:'UI',text:'Export the other Russia eligibility outcome after the 2022 playoff draw. Read sourced qualification notes beside teams in standings.'}]},
  {version:'Beta 0.6.9',date:'Dec 2026',title:'Playoff decisions',highlights:[{tag:'ENGINE',text:'Russia plays its 2022 qualifying group before the suspension decision. Playoff paths, walkovers and zero-game rows appear in qualifying.'}]},
  {version:'Beta 0.6.8',date:'Dec 2026',title:'Historical draws and borders',highlights:[{tag:'DATA',text:'Expanded qualifying withdrawals and replacements, corrected Balkan and Caucasus boundaries, and refreshed historical flags.'}]},
  {version:'Beta 0.6.7',date:'Dec 2026',title:'Tournament eligibility and venue records',highlights:[{tag:'ENGINE',text:'Track qualifier withdrawals separately from suspensions and override historical entry decisions before the draw.'}]},
  {version:'Beta 0.6.6',date:'Dec 2026',title:'Match travel',highlights:[{tag:'ENGINE',text:'Long overseas journeys weigh more heavily in early editions. Inspect each fixture for its route and venue effects.'}]},
  {version:'Beta 0.6.5',date:'Dec 2026',title:'Continuing the World Cup timeline', highlights:[
    {tag:'ENGINE',text:'Choose regional qualifying and a 16-team finals, or historical rules for each played World Cup. Revised German eligibility and the no-war settlement.'},
    {tag:'UI',text:'Australia is selectable on the map and knockout results show the round reached.'},
    {tag:'ENGINE',text:'Reduced the default host boost and linked the qualifying home advantage to the same setting.'}
  ]},
  {version:'Beta 0.6.4',date:'Dec 2026',title:'Early World Cups',highlights:[{tag:'ENGINE',text:'Play the 1910–1926 alternate editions and choose a historical or continued 1930 World Cup.'},{tag:'UI',text:'Reduced island pins and updated Finland’s pre-1918 flag.'}] },
  { version: 'Beta 0.6.3', date: 'Dec 2026', title: 'Historical territories and island pins',
    highlights: [{ tag: 'UI', text: 'Split imperial Austria and Hungary, revised interwar borders, placed historical Asian teams on their territories, reunited Cyprus on the map and added small-island pins.' }] },
  { version: 'Beta 0.6.2', date: 'Dec 2026', title: 'Historical map boundaries',
    highlights: [{ tag: 'UI', text: 'Rebuilt British and Irish football territories and added period boundaries for imperial Europe, interwar Central Europe and divided Germany.' }] },
  { version: 'Beta 0.6.1', date: 'Dec 2026', title: 'Early World Cups and wartime participation',
    highlights: [{ tag: 'ENGINE', text: 'Revised early qualification places and the 1954 finals format.' },
      { tag: 'UI', text: 'Added bracket deciders, wartime availability and European microstate pins.' }] },
  {
    version: 'Beta 0.6.0',
    date: 'Dec 2026',
    title: 'Interactive Historical World Map & Stadiums / Host Infrastructure System',
    highlights: [
      {
        tag: 'UI',
        text: 'Added Interactive Historical World Map (World Map tab): pan, zoom, search, click any country to inspect its Nation Profile, switch across 4 live map lenses (Confederations, World Elo Heatmap, Trophy Titles, and Wikipedia-style Tournament Results), or multi-select countries on the map to Merge into a Superstate or launch a Custom Cup.',
      },
      {
        tag: 'DATA',
        text: 'Added 200+ Historical & Modern Stadiums Database with opening years, historical renames, capacities, city coordinates, altitude/climate profiles, and true historical demolition dates (active stadiums never vanish unless demolished IRL).',
      },
      {
        tag: 'ENGINE',
        text: 'Stadium-driven match venues & travel/climate: matches are assigned real stadiums (e.g. Western Russia venues for Russia hosts, Manaus vs Porto Alegre climate differences in Brazil, Azteca/Siles altitude) driving exact venue travel distance, climate/altitude, and capacity-anchored attendance.',
      },
      {
        tag: 'ENGINE',
        text: 'FIFA Congress Host Venue Thresholds & Auto-Expansion: solo host bids require era- and tournament-size-qualified stadium counts (channeling smaller nations into Joint Co-Host Bids), and winning emerging hosts automatically construct permanent new World Cup Expansion Stadiums.',
      },
    ],
  },
  {
    version: 'Beta 0.5.0',
    date: 'Dec 2026',
    title: 'Custom Tournament Builder (Up to 128 Teams), Dynamic Travel/Climate Advantage & Era Card Rules',
    highlights: [
      {
        tag: 'UI',
        text: 'Added Custom Tournament & Template Builder supporting 4 to 128 teams (R128/R64), custom group/Swiss/knockout structures, confederation or invited pools, optional qualifiers, recurring calendar cycles, and JSON template import/export.',
      },
      {
        tag: 'ENGINE',
        text: 'Added Dynamic Home, Transoceanic Travel & Climate/Altitude Advantage (steamship ocean-voyage penalties in 1904–1938, prop/jet era decay, altitude & tropical heat acclimatization, and distance-weighted pre-1934 FIFA invitation acceptance).',
      },
      {
        tag: 'ENGINE',
        text: 'Implemented Era- & Region-Accurate Disciplinary Suspensions (verbal expulsions only pre-1970, 2- vs 3-yellow qualifier thresholds by confederation/era, single-yellow wipes after Group Stage in 1986–2007 and after Quarter-Finals in 2008+/WC 2010+, and bans enforced across Qualifiers, Playoffs, and Finals).',
      },
      {
        tag: 'FIX',
        text: 'Enabled optional Qualification Campaigns in pre-1930 alternate World Cups (e.g. 1922) and automatic 4-year pre-1930 WC cycles in early custom-year saves, while preserving 1930 Historical Invitation mode.',
      },
      {
        tag: 'UI',
        text: 'Added Competition Calendar Filter (e.g. "World Cup Only", toggleable mid-save) with silent background simulation of disabled cups directly into Archive Games, plus Progressive World Cup Expansion modes.',
      },
      {
        tag: 'DATA',
        text: 'Legal Peacetime Borders Policy: WWII Axis wartime occupation/puppet border changes are excluded so pre-war FIFA associations (Czechoslovakia, Yugoslavia, Austria) retain continuous legal peacetime borders.',
      },
    ],
  },
  {
    version: 'Alpha 0.4.0',
    date: 'Dec 2026',
    title: 'Match Simulation Balance, Career Age Curves & Update Logs',
    highlights: [
      {
        tag: 'ENGINE',
        text: 'Refined historical Elo ratings and match simulation balance.',
      },
      {
        tag: 'ENGINE',
        text: 'Positional player ratings now shape match outcomes — stronger goalkeepers and defenders reduce goals conceded, while stronger attackers boost scoring.',
      },
      {
        tag: 'DATA',
        text: 'Added player career age curves and refreshed squad ratings across eras.',
      },
      {
        tag: 'FIX',
        text: 'Fixed Final headline score order when the away team wins the trophy.',
      },
      {
        tag: 'UI',
        text: 'Added Update Logs panel with version acknowledgement.',
      },
    ],
  },
  {
    version: 'Alpha 0.3.0',
    date: 'Dec 2026',
    title: 'Authentic Confederation & Era Pot Seeding Overhaul',
    highlights: [
      {
        tag: 'SEEDING',
        text: 'Implemented UEFA National Team Coefficient (40% current cycle + 40% prior WC + 20% prior Euro) for Euro 2012/2016 qualifiers, play-offs, and finals.',
      },
      {
        tag: 'SEEDING',
        text: 'Added FIFA World Ranking, Geographical World Cup Pots (1962–2014), CAF 3-Edition AFCON Points, CONCACAF Ranking Index, UNL Ranking, and Euro Qualifying Overall Ranking pots.',
      },
      {
        tag: 'FIX',
        text: 'Randomized home/away leg order for two-legged play-off ties and normalized 2nd/3rd-place rankings across unequal group sizes.',
      },
      {
        tag: 'UI',
        text: 'Surfaced seeding scores inside Draw Pot cards and added FIFA Pts & UEFA Coeff tabs in World Rankings.',
      },
    ],
  },
  {
    version: 'Alpha 0.2.0',
    date: 'Dec 2026',
    title: '10-Team H2H Matrix & Clickable Fixture Editor',
    highlights: [
      {
        tag: 'UI',
        text: 'Expanded H2H results matrix up to 12 teams (including 10-team CONMEBOL Qualifiers).',
      },
      {
        tag: 'UI',
        text: 'Made every H2H fixture cell clickable to open the Match Report, Score Editor, and Rematch modal.',
      },
    ],
  },
  {
    version: 'Alpha 0.1.0',
    date: 'Dec 2026',
    title: 'Historical Elo v6, Archive Games & Starting Page',
    highlights: [
      {
        tag: 'DATA',
        text: 'Refined historical Elo ratings, national team era names, and expanded historical squads.',
      },
      {
        tag: 'UI',
        text: 'Added Starting Page configurator, Archive Games viewer, and compact non-scrolling group tables.',
      },
    ],
  },
];
