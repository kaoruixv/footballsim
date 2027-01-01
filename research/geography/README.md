# Geography v1

Private workstream based on 7d6f040e. The two C0.18 starts retain their own clubs, groups and results. Only new current-policy timelines opt in. An absent flag replays the original exchange. Freeze the area, point and policy tables for v1 when integrating a later database.

## Evidence and scope

- The [profile importer](../../scripts/importClubProfiles.py) accepts dated lower-division membership checks. Run with `--add-observations` to rebuild. [Source rows](../../scripts/clubProfileObservations.json) cover [3. Liga](https://en.wikipedia.org/wiki/2025%E2%80%9326_3._Liga), [Serie C](https://en.wikipedia.org/wiki/2025%E2%80%9326_Serie_C) and [National League](https://en.wikipedia.org/wiki/2025%E2%80%9326_National_League) stadium tables for 2025–26. Capacity and coordinates are reference observations. Stadium articles credited per coordinate. No inferred fixture venues. The separate [Monza](https://www.acmonza.com/en/pagina/stadio-brianteo/) and [Inter U23](https://www.inter.it/en/news/launch-inter-u23) evidence supports a shared Brianteo ID for the 2025–26 season.
- [Area IDs](../../src/engine/club/areaByClub.json) cover both pack vintages including Welsh clubs playing in England. The manually classified travel areas use club localities, profile evidence and opening regional memberships. [Area labels and anchors](../../src/engine/club/geography.ts) are estimates. The Italian labels approximate administrative regions. English labels mix regions and local travel areas. German numeric codes identify projected feeder jurisdictions in the order of [R3](../../R3-OBERLIGA.md), with the original dated pool taking precedence. The [federation crosswalk](federations.json) separates observed competition affiliations from projected catchments. Individual legal affiliations remain unverified where no register is available. [Ground points](../../src/engine/club/groundPoints.json) freeze the travel references independently of profile refreshes.
- [FA NLS regulations](https://www.thefa.com/-/media/files/thefaportal/governance-docs/rules-of-the-association/2025-26/the-fa-handbook-2025-26---october-14-2025-update.ashx#page=441) inform England T6–8. [Lega Pro](https://www.lega-pro.com/com/2526-43L.pdf) and [FIGC](https://www.figc.it/media/272102/304-seconde-squadre-disposizioni-partecipazione-al-campionato-serie-c-2025-2026.pdf) inform Italy. One reserve per Serie C group is a simulation assumption. Serie D is available only at the January start on this base.
- [DFB](https://www.dfb.de/news/faq-das-bedeutet-das-kompassmodell/) supplies the reform framework. Five regional jurisdictions apply until 2027–28 qualification. Local relegation counts absorb incoming drops before the reform. Four 20-club groups then use the continuing save keys with a seven-reserve limit. [Bavaria](https://www.bfv.de/news/bayernliga/2026/einteilung-bayernliga-nord-und-sud-2026-27) and [NOFV](https://2023.nofv-online.de/files/Inhalt/Aktuelles/2026_Q2/260626_Herren_Auf-und%20Abstiegsregelung%202026-27_final.pdf) each have paired feeder pools. Balance each pair within its jurisdiction after exchange. Other pools remain separate. R3 has no full fifth-tier fixtures or T6 replacement mechanism, so feeder counts can change.
- The existing engine decides promotions, exclusions, reserve eligibility, playoffs and forced drops. Unknown future licences remain provisional. Allocation preserves the resulting sizes and honours applicable explicit group pins. Integer minimum-cost flow minimises estimated distance to fixed group centres, with a 65 km equivalent penalty for an incumbent moving and a one-unit preference for the initial exchange. This approximates travel, without claiming an optimal road itinerary. Incomplete groups and manual feeder batches retain existing allocation. Infeasible restrictions keep the prior exchange with a warning.

## Regional handoff

Run `python3 research/geography/audit.py` alongside the eight expansion worktrees to refresh [audit.json](audit.json). Counts are observations per input and can repeat across seasons. File hashes identify the reviewed staging files. None of these private inputs is loaded by the game.

For each dated membership supply the stable club ID, association, division and group, parent ID, location, administrative area, regional federation, allowed groups, effective dates, eligibility decision, evidence URL and confidence. Supply venues separately with venue ID, name, city, capacity, latitude/longitude, coordinate precision, source and dates. Link each tenant by dated use type. Keep unknown fields null. Require a confirmed crosswalk before attaching name-only evidence. Do not derive licensing from a stadium capacity or affiliation from a shared ground.

| Stream | Input and review required |
|---|---|
| UEFA West | Use west.json placements and continuityId. Verify feeder jurisdictions and July Serie D before activation. |
| UEFA East | Join members.jsonl by id, start and code. Resolve groundObservation and jurisdiction separately. |
| AFC East | Resolve editions.jsonl team labels through the identity registry. Retain prefectures and separated systems. |
| AFC West | Join regional.json grounds by club_id. Keep licences and alternative venues separate. |
| CAF | Crosswalk profiles.json association and local ID. Retain source and season for capacities. |
| CONCACAF | Preserve membership group, club_id, affiliate and franchise status. A shared tenant creates no pathway. |
| CONMEBOL | Resolve field.tsv via IDs. Preserve state, group, route and federal or metropolitan affiliation. |
| OFC | Keep context.json listed grounds distinct from professional tournament hosts. Cross-check delta and associate IDs. |

Run `node scripts/clubGeography.mjs` for allocation, both-start membership, reserve limits, exclusion, movement destinations and deterministic replay. The simulator retains the existing regional exchange when geography is absent.

## Geography v2 — UEFA only (1.6.1 Eastern branch)

New current-Elo club saves pin `geography-v2`. Existing saves keep their
original geography flag, areas, ground points and seeded replay. Opening
fields are never redrawn. Non-UEFA regional movements and historical data
remain unchanged.

- `serbia-territories.json`: 305 real staged T1–T4 identities and four FSS
  catchments, including all 46 distinct upper-tier runtime IDs. This is
  geographic evidence, not new membership, licence or promotion eligibility.
  Serbian T3 activation and territorial lower exchange remain separate work.
- `east-travel.json`: 169 Ukrainian and Turkish stable-ID club localities,
  166 approximate travel anchors. Three displaced Ukrainian clubs have no
  verified current travel anchor. PFL groups are flexibly geographic; TFF
  T3 red/white are drawn groups, while T4 is geographically grouped.
- `uefa-regional-affiliations.json`: 412 January / 266 July dated exact-ID
  regional observations for seven associations. 340 upper-tier affiliation
  observations remain unresolved. The runtime index pins known fixed
  jurisdictions in Bosnia (entity and FBiH subgroups), Bulgaria, Slovakia
  and Slovenia by opening anchor. The Austrian reform, Czech A/B flexible
  subgroups and Welsh geographic redraw are not newly modelled by this
  index. An unknown entrant's existing provisional placement is flagged
  rather than asserted to be verified.
- TSV 1860 München (Bayern) regression protects fixed German boundaries
  before the DFB transition; flexible geography after the reform is
  unchanged. Fixed borders can produce uneven group sizes. Ukrainian
  future draws and Turkish feeder replenishment use approximate travel,
  not fabricated stadium coordinates or official future draws.
- `uefa-coverage.json`: 3,428/4,561 UEFA runtime profiles with sourced
  location evidence (club locality, ground location or coordinates),
  1,133 without. This is coverage of profiles, not proof of club
  registration or home venue. Allocation area/point/affiliation coverage
  is separately counted: 1,446 profiles.

Rebuild/check with `python3 research/geography/build_east.py --check`,
`python3 scripts/importRegionalProfiles.py --check`, and
`python3 research/geography/uefa_coverage.py --check`. Run
`node scripts/clubGeography.mjs` and `node scripts/clubEast161.mjs`.

## City derbies and named rivalries

The original city-derby policy (`city-derby-v1`) was pinned alongside geography. The
stable-ID locality index separates club city from venue location,
administrative regions, regional federations and approximate travel areas.
Only reviewed city aliases and district labels are merged. Same-city first
teams in the same UEFA association automatically qualify as local derbies;
a common region alone does not establish rivalry. Reserve/academy sides
and displaced clubs with unresolved current bases are excluded from automatic
inference.

The original six explicit pairs retain their 1.5× post-result morale
response. New saves use 1.2× for inferred city derbies, 1.3× for sourced
regional derbies, and 1.5× for established named rivalries, once per match.
26 additional named pairs are sourced separately, supporting multiple
rivals per club. No base Elo, historical result or legacy-save changes.
See `derby-city-evidence.json` and `derby-rivalry-evidence.json` for sources.
1,575 UEFA club cities and 1,243 region/area records; missing cities stay unknown.

Verify the pinned V1 checksum and the separately reproducible current-source
research candidate using `python3 research/geography/build_localities.py --check`.
Run the same command without `--check` to regenerate only
`localities-current-candidate.json` and `localities-current-audit.json`;
it never rewrites the runtime V1 index. Current source coverage is 2,331
rows (1,704 cities and 1,371 regions) versus the frozen 2,162 rows. That
adds 169 IDs, updates four and removes none; the complete row-by-row delta
is in the audit. It is not active in either rivalry policy: a future
reviewed, versioned index is required before changing match behavior.
Also run `python3 research/geography/build_rivalries.py --check` and
`node scripts/clubMatchDynamics.mjs` (also `--experimental`).


### Rivalry v2 (current)

New current-Elo saves pin `city-derby-v2`. The original V1 index and
weights are frozen for replay. V2 adds 26 sourced pairs across major
UEFA systems (58 total, including the original six), with Arsenal–Chelsea,
Tottenham–Chelsea and TSV 1860–Bayern explicitly established. Ordinary
regional derbies now use 1.2× and automatic city derbies 1.3×; established
rivalries remain 1.5× regardless of distance. Only one modifier applies.
See `derby-rivalry-v2-west.json` and `derby-rivalry-v2-other.json`;
`build_rivalries.py --check` verifies both frozen versions and no duplicate
pair across them or the legacy six.
