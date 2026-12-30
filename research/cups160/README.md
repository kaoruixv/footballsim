# Domestic cup integration · 1.6.0

[Ten-entry review and regional updates](review.md) · [Baseline](audit.md) · [Both-start catalogue and remaining UEFA entries](current.csv) · [Regional intake contract](INTAKE.md)

The audit joins all 99 associations with playable league or cup packs. A row is an opening catalogue record. Some competitions start from a later round, a known past title or a pending draw. The same ID can resume a different season at each start.

| Opening | Associations | National | League | Super | Specialist | Domestic cup IDs | Entire catalogue |
|---|---:|---:|---:|---:|---:|---:|---:|
| January | 92 | 84 | 15 | 53 | 21 | 173 | 542 |
| July | 93 | 80 | 12 | 53 | 38 | 183 | 468 |

94 distinct additions across the two starts. January adds 68 and July adds 82 relative to each opening. These counts include completed archives. [Follow-up verification and remaining fields](review.md). The July Tunisian Super Cup reuses the January archive ID. The calendar retains January’s historical champion and score. Opening checks preserve completed fixtures, play eligible fields to a winner and stop at missing admission decisions. Registry tests check the 17 January and ten July interim holds separately from the CAF stage checks. Rollover depends on the competition.

## Evidence pins

- `codex/160-research-uefa@6d57a1d0` · `research/160-uefa/cup-handoff.md`
- `codex/160-research-asia-oceania@735c9641` · `research/asia160/cups/coverage.md`
- `codex/160-research-caf@2ffe3672` · `research/caf/160/cups/appearances.csv`
- `codex/160-research-americas@bb9f2400` · `research/americas160/CUPS.md`

Use publication dates, explicit carry-over and identity gates within the referenced packets. Earlier rounds are omitted where a verified survivor field is available without a complete result archive. Later dates and draws are flagged as projections. Existing historical rows remain authoritative. The list groups new IDs by first available date. July also restores completed `ALG.Cup`, `EGY.Cup` and `GHA.Cup` editions.

### January

- National · `ANG.Cup`, `MAR.Cup`, `NGA.Cup`, `RSA.Cup`, `TAN.Cup`, `TUN.Cup`, `VIE.Cup`, `HKG.Cup`, `JOR.Cup`, `MAS.Cup`, `QAT.Cup`, `SGP.Cup`, `THA.Cup`, `UAE.Cup`
- League · `HKG.LeagueCup`, `ISL.LeagueCupA`, `SCO.ChallengeCup`, `THA.LeagueCup`, `WAL.SecondTierCup`
- Super · `NIR.CharityShield`, `BLR.Supercup`, `KAZ.Supercup`, `BIH.Supercup`, `KOS.Supercup`, `MAS.Supercup`, `ALB.Supercup`, `AND.Supercup`, `ARM.Supercup`, `BEL.Supercup`, `BRA.Supercup`, `BUL.Supercup`, `CYP.Supercup`, `EST.Supercup`, `GEO.Supercup`, `GIB.PepeReyes`, `GRE.Supercup`, `ISL.Supercup`, `ISR.Supercup`, `KOR.Supercup`, `LTU.Supercup`, `LVA.Supercup`, `MEX.Supercup`, `MLT.Supercup`, `POL.Supercup`, `POR.Supercup`, `ROU.Supercup`, `RUS.Supercup`, `SGP.Supercup`, `SMR.Supercup`, `TUR.Supercup`, `VIE.Supercup`
- Specialist · `ENG.FAVase`, `NIR.JuniorCup`, `FIN.RegionsCup`, `FIN.RootsCup`, `GER.StateCups.BER`, `GER.StateCups.BAD`, `GER.StateCups.NDS`, `NIR.IntermediateCup`, `ESP.FederacionCup`, `MLT.NationalCup`, `HUN.AmateurCup`, `QAT.QatarCup`, `CYP.LowerCup`, `ENG.FATrophy`, `ENG.NationalLeagueCup`, `HKG.SeniorShield`, `ITA.SerieCCup`

### July only

- National · `AUS.Cup`, `BRA.Cup`, `CHN.Cup`
- Super · `LUX.Supercup`, `CHN.Supercup`, `FIJ.Supercup`, `VEN.SuperCup`

- Specialist · [`EST.SmallCup`](estonia.md) and 18 further German association final records.

## UEFA review

[Opening evidence for England, Northern Ireland, Germany, Finland, Scotland, Italy and Australia](runIn.md).

36 of the original 37 proposals now have builders. The 21 shields use dated participants or prior sporting outcomes. Fifteen more include the [Northern Ireland Intermediate Cup](niIntermediate.md), the [Estonian Small Cup](estonia.md), the Spanish Federation Cup, Maltese National Cup, Hungarian Amateur Cup, the Cyprus lower-division cup, the FA Trophy, National League Cup, Scottish Challenge Cup, Icelandic League Cup A and Coppa Italia Serie C. The Belarusian, Kazakh, Bosnian, Kosovan, Northern Irish and Luxembourg supercups and the Welsh second-tier competition sit outside those 37. The National League Cup and Welsh second-tier cup use January evidence only. July Scottish invitations remain unresolved.

[FA Trophy evidence](../west/cups/README.md) joins all 336 accepted clubs to league memberships at each anchor. January resumes from the 16 announced fourth-round ties. July simulates the 335-match field using the approved exemptions. Later draws, regional divisions of the draw and admissions are provisional. A changed field must still pass the Step 1–4 divisional and senior-club checks. The Trophy snapshot excludes FA Vase registrations. No extra playable tier is introduced.

[National League Cup format](https://www.premierleague.com/en/news/4358790/draw-made-for-202526-national-league-cup) and [knockout rules](https://images.gc.nationalleagueservices.co.uk/72e44fe0-97b7-11f0-8272-85e5ec66f27c.pdf#page=8) support seven National League sides and West Ham United U21. The academy has its own reserve identity, linked to the senior parent. The [January 8 announcement](https://www.premierleague.com/en/news/4531274/national-league-cup-quarter-final-draw-announced) corroborates the survivors. The January start projects the draw and dates. Invitations require fresh confirmation.

[Germany’s state umbrella](runIn.md) remains under review for earlier stages and replacement places. The [baseline inventory](audit.csv) retains the original association IDs.

[Belarus and Kazakhstan](shieldFollowup.md) · [Supercup rules](europeanShields.md) · [Scotland and Iceland](europeanLeagueCups.md) · [Italy](italianSerieCCup.md) · [Wales](wales.md)

## Outside UEFA

- [Americas](brazil.md) · [China and title matches](world.md) · [Thailand, Malaysia and Hong Kong](southeast.md) · [Jordan and Singapore](westAsia.md) · [Singapore shield](singapore.md) · [Qatar](qatar.md) · [UAE](emirates.md) · [CAF](africa.md).
- Existing Argentine and Chilean competitions keep their own builders. A dated draw and a later list of surviving clubs do not resolve every earlier result. Mexico’s alternate Supercopa requires an edition-specific trigger. Copa MX is inactive.
- Japan has unresolved prefectural slots and university identities. [Australia](runIn.md) opens in July from the full national draw. China’s earlier amateur field and Brazil’s January entry list miss their publication or identity tests. Iraq’s void draw and Iran’s cancellation cannot generate qualification. The separate Malaysia FA Cup and proposed invitational events need their own dated evidence.
- [CAF edition coverage](africa.md) uses later national-stage brackets when earlier registrations remain incomplete. Verified cup-only records add no playable division.

## Simulation and replay

The registry-v2 policy travels with new cup packs. Earlier registry and pre-registry saves retain their own packs and policy. Competition-specific builders derive future entrants from finished titles, league movement, prior semifinalists or dated fields. Missing titleholders, approvals, draw slots or qualifiers produce an edition warning. An explicit registry field needs a source, a calendar-valid known-by date at or before the snapshot and unique club IDs. A projected round of 16 never reuses the first year’s survivors by default.

Use `node scripts/auditDomestic160.mjs` to check the pinned baseline, `node scripts/auditDomestic160.mjs --csv` to regenerate the inventory and `node scripts/clubDomestic160.mjs` for opening, qualification and replay cases. The multi-season check compares a JSON save/reload and two subsequent advances with a single advance through July 1, 2028 at both starts. Earlier registry save replays are also covered by `scripts/clubR3Registry.mjs`.
