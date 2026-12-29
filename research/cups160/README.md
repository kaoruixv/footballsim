# Domestic cup integration · 1.6.0

[Baseline](audit.md) · [Both-start catalogue and remaining UEFA entries](current.csv) · [Regional intake contract](INTAKE.md)

The audit joins all 98 associations with playable league or cup packs. A row is an opening catalogue record. Some competitions start from a later round, a known past title or a pending draw. The same ID can resume a different season at each start.

| Opening | Associations | National | League | Super | Specialist | Domestic cup IDs | Entire catalogue |
|---|---:|---:|---:|---:|---:|---:|---:|
| January | 92 | 83 | 14 | 46 | 8 | 151 | 520 |
| July | 92 | 79 | 12 | 44 | 7 | 142 | 427 |

49 distinct additions across the two starts. January adds 46 and July adds 41 (three July restorations already existed in January). The July Tunisian Super Cup reuses the January archive ID. The calendar retains January’s historical champion and score. Opening tests simulate each available field to a winner, including fields already decided before the anchor. They require empty fixtures and a reason for each of the 13 January and six July holds. Rollover depends on the competition.

## Evidence pins

- `codex/160-research-uefa@d0a5906c` · `research/160-uefa/cup-handoff.md`
- `codex/160-research-asia-oceania@735c9641` · `research/asia160/cups/coverage.md`
- `codex/160-research-caf@2ffe3672` · `research/caf/160/cups/appearances.csv`
- `codex/160-research-americas@649e5b51` · `research/americas160/CUPS.md`

Use publication dates, explicit carry-over and identity gates within the referenced packets. Earlier rounds are omitted where a verified survivor field is available without a complete result archive. Later dates and draws are flagged as projections. Existing historical rows remain authoritative. The list below groups **new IDs** by first available date.

### January

- National · `RSA.Cup`, `NGA.Cup`, `MAR.Cup`, `TUN.Cup`, `ANG.Cup`, `TAN.Cup`, `HKG.Cup`, `JOR.Cup`, `MAS.Cup`, `QAT.Cup`, `SGP.Cup`, `THA.Cup`, `UAE.Cup`
- League · `ISL.LeagueCupA`, `SCO.ChallengeCup`, `THA.LeagueCup`, `WAL.SecondTierCup`
- Super · `ALB.Supercup`, `AND.Supercup`, `ARM.Supercup`, `BEL.Supercup`, `BRA.Supercup`, `BUL.Supercup`, `CYP.Supercup`, `EST.Supercup`, `GEO.Supercup`, `GIB.PepeReyes`, `GRE.Supercup`, `ISL.Supercup`, `ISR.Supercup`, `KOR.Supercup`, `LTU.Supercup`, `LVA.Supercup`, `MEX.Supercup`, `MLT.Supercup`, `POL.Supercup`, `POR.Supercup`, `ROU.Supercup`, `RUS.Supercup`, `SGP.Supercup`, `SMR.Supercup`, `TUR.Supercup`
- Specialist · `ENG.FATrophy`, `ENG.NationalLeagueCup`, `HKG.SeniorShield`, `ITA.SerieCCup`

### July only

- Restored national-cup archives: `ALG.Cup`, `EGY.Cup`, `GHA.Cup`. Existing January editions preserved.

- National · `BRA.Cup`, `CHN.Cup`
- Super · `CHN.Supercup`

## UEFA review

26 of the original 37 proposals now have builders. The 21 shields use dated participants or prior sporting outcomes. The other five cover the FA Trophy, National League Cup, Scottish Challenge Cup, Icelandic League Cup A and Coppa Italia Serie C. The Welsh second-tier competition sits outside those 37. The National League Cup and Welsh second-tier cup use January evidence only. July Scottish invitations remain unresolved.

[FA Trophy evidence](../west/cups/README.md) joins all 336 accepted clubs to league memberships at each anchor. January resumes from the 16 announced fourth-round ties. July simulates the 335-match field using the approved exemptions. Later draws, regional divisions of the draw and admissions are provisional. A changed field must still pass the Step 1–4 divisional and senior-club checks. The Trophy snapshot excludes FA Vase registrations. No extra playable tier is introduced.

[National League Cup format](https://www.premierleague.com/en/news/4358790/draw-made-for-202526-national-league-cup) and [knockout rules](https://images.gc.nationalleagueservices.co.uk/72e44fe0-97b7-11f0-8272-85e5ec66f27c.pdf#page=8) support seven National League sides and West Ham United U21. The academy has its own reserve identity, linked to the senior parent. The [January 8 announcement](https://www.premierleague.com/en/news/4531274/national-league-cup-quarter-final-draw-announced) corroborates the survivors. The January start projects the draw and dates. Invitations require fresh confirmation.

The remaining eleven entries need dated cup-only admissions and stable identities. Cyprus, Estonia, Finland, Hungary, Malta and Northern Ireland have restricted or amateur fields. Germany requires the state competitions and their individual DFB-Pokal outcomes. Spain needs territorial qualifiers, exclusions and Copa del Rey pass-down. The FA Vase requires a separate acceptance and ID ledger including non-league qualifiers. The [source inventory](audit.csv) retains the association-level IDs.

[Supercup rules](europeanShields.md) · [Scotland and Iceland](europeanLeagueCups.md) · [Italy](italianSerieCCup.md) · [Wales](wales.md)

## Outside UEFA

- [Americas](brazil.md) · [China and title matches](world.md) · [Thailand, Malaysia and Hong Kong](southeast.md) · [Jordan and Singapore](westAsia.md) · [Singapore shield](singapore.md) · [Qatar](qatar.md) · [UAE](emirates.md) · [CAF](africa.md).
- Existing Argentine and Chilean competitions keep their own builders. A dated draw and a later list of surviving clubs do not resolve every earlier result. Mexico’s alternate Supercopa requires an edition-specific trigger. Copa MX is inactive.
- Japan has unresolved prefectural slots and university identities. The Australia Cup still needs five club joins. China’s earlier amateur field and Brazil’s January entry list miss their publication or identity tests. Iraq’s void draw and Iran’s cancellation cannot generate qualification. The separate Malaysia FA Cup and proposed invitational events need their own dated evidence.
- The CAF integration ports the six verified national-cup builders and the three July archives from `d6299e50`; their remaining admission/draw holds stay explicit. Full, cutoff-safe South African and Tunisian fields can nominate CAF Confederation Cup champions subject to existing licence/duplication guards. Morocco, Nigeria, Angola and Tanzania cup qualifications remain deferred (edition timing, incomplete rounds, administrative awards or cutoff constraints); no invented winners or entrant field. The CAF identity follow-up retains 125 unresolved appearance records. Regional entry rights alone cannot identify a national knockout participant. The Thai, Malaysian and English database-only cup records add no playable division.

## Simulation and replay

The registry-v2 policy travels with new cup packs. Earlier registry and pre-registry saves retain their own packs and policy. Competition-specific builders derive future entrants from finished titles, league movement, prior semifinalists or dated fields. Missing titleholders, approvals, draw slots or qualifiers produce an edition warning. An explicit registry field needs a source, a calendar-valid known-by date at or before the snapshot and unique club IDs. A projected round of 16 never reuses the first year’s survivors by default.

Use `node scripts/auditDomestic160.mjs` to check the pinned baseline, `node scripts/auditDomestic160.mjs --csv` to regenerate the inventory and `node scripts/clubDomestic160.mjs` for opening, qualification and replay cases. The multi-season check compares a JSON save/reload and two subsequent advances with a single advance through July 1, 2028 at both starts. Earlier registry save replays are also covered by `scripts/clubR3Registry.mjs`.
