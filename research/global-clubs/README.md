# FootballSim — Global Club Research Seed v0.1
**Data-only delivery · 27 December 2026 · NOT an engine implementation or production-ready import.**

This is the first actual sourcing batch for the five non-UEFA confederations. It contains factual club identities and competition/qualification evidence only, with no domestic fixture generation, no simulation code, no deployment, and no modification of the existing FootballSim repository.

## Coverage
- 354 candidate club identities (128 AFC, 64 CAF, 60 Concacaf, 82 CONMEBOL, 20 OFC), 73 associations.
- 442 competition-membership records; 199 qualification/stage records (some are intermediate group-stage transitions, not unique FIFA entrants).
- 43 champion/status records, including a cancelled 2021 OFC edition and domestic/regional cup winners; 56 source records.
- 11 full domestic roster batches: J1 (20), K League 1 (12), Saudi Pro League (18), Chinese Super League (16), MLS (30), Liga MX (18), Brazilian Série A (20), Argentina LPF (30), South African Premiership (16), Egyptian Premier League (21), Moroccan Botola Pro (16). Editions are 2025 or 2025/26. These are historical membership lists, **not necessarily July 2026 league rosters**. Of these 11, five use official lists and six need official roster corroboration.
- 2025/26 AFC Elite initial entry list (26; 22 direct and four preliminary); ACL Two 33 initially announced clubs, excluding subsequent Elite dropouts; Challenge League group stage (20). Not all preliminary Challenge League entrants are imported.
- 2025/26 CAF CL group-stage field (16); preliminary field and Confederation Cup still pending.
- 2026 Concacaf Champions Cup complete 27-club final field, including five round-of-16 byes, explicit domestic/regional entry routes and duplicate redistribution.
- 2026 Libertadores 47 initial clubs, traced to CONMEBOL announcement via a secondary source, crosschecked with official preliminary circular and March group draw. 32 official March group-stage qualifiers. Individual domestic routes remain incomplete; source-reported initial field rows are not automatically strict-mode admissions.
- OFC Pro League 2026 eight announced participants (including South Melbourne: AFC affiliation, OFC tournament participation); OFC CL 2025 and 2026 eight group-stage clubs each.
- All 20 actual non-UEFA participants in 2025 CWC, including host route and LAFC play-in replacement; removed Club León preserved separately. Five non-UEFA FIFA Intercontinental Cup participants each in 2024, 2025, 2026; UEFA clubs deliberately excluded from this database, to be joined to existing registry at integration.
- Seven explicitly supported 2029 CWC non-UEFA qualification records as of research date. Not a complete 2029 field.
- Historical premier continental champions for the 2021–2026 qualifying window where editions exist. AFC edition labels differ; OFC 2021 was cancelled and from 2026 the Pro League determines FIFA participation. Amateur OFC CL remains an archived title separate from FIFA qualification.

## Files
| File | Meaning |
|---|---|
| clubs.csv | Immutable research-seed IDs, names, affiliations, rating placeholders and evidence references. |
| associations.csv | Association codes and confederation mapping; binding to existing FootballSim registry is pending. |
| competition_memberships.csv | Season-specific roster memberships and continental entry/group stages. Multiple appearances of the same club across competition stages or editions are expected. |
| qualification_records.csv | Actual qualification, pathways, confirmed transitions, FIFA entries and removal events. Source-reported but unresolved pathways are marked separately. |
| champion_history.csv | Historical champion/cancellation records; separate effective date if verified and conservative known-by date. No invented scores. |
| aliases.csv | Association-scoped aliases for review before existing registry merge. |
| identity_review.csv | Explicit critical identity and eligibility exceptions requiring handling. |
| sources.csv | Publisher, URL, publication date if verified, accessed date, evidence type and reuse-review status. |
| coverage.csv | Each coverage batch with row count, expected count and source authority. |
| validation.json | Automated integrity and count checks; not independent external data verification. |

## Import safeguards
- IDs (gc_UUID) are deterministic immutable **candidate** keys allocated by this seed. The initial name+association allocation key is only for minting IDs; after assignment, persist the mapping and never regenerate IDs on rename, relocation, or affiliation change. Existing FootballSim canonical IDs must win during integration; no existing ID was inspected or overwritten. Build a verified two-way crosswalk and preserve redirects for merged candidates. Possible continuity (PNG Hekari FC/Hekari United, Siwelele/SuperSport) remains unresolved.
- Competition IDs are proposed reference keys; map to established FootballSim IDs rather than replace them. Preserve historical editions (e.g. Moroccan 2023/24 Throne Cup was decided in June 2025, not a 2024/25 cup).
- Use `known_by` as a conservative availability bound, not necessarily the exact date a team first qualified. Blank = not cutoff-verified. Dated sources versus retrospective bounds and secondary/discovery records are marked. Do not use retrieval date as an event or announcement date. If a strict historical cutoff cannot be proven, block the record, rather than fabricate a date.
- Qualification evidence is separate from club existence, league membership and current strength. `qualification_records` contains initial entry and later stages; deduplicate per edition **and stage**, not across distinct valid stages. The active FIFA entrant ledger excludes removed rows.
- July is interpreted as 1 July 2026 at date precision; late-November Palmeiras qualification is intentionally excluded from that start. Before the January cutoff, no non-UEFA club is known qualified for the 2026 annual IC in this pack; by July, four are. CWC 2029: four distinct known non-UEFA entrants at January, six by July, seven by 27 December. Qualification through the 2026 OFC Pro League does **not** by itself establish Auckland FC as a confirmed 2029 CWC entrant.
- No strength data has been invented. All strength fields are blank and explicitly marked not_sourced. World Club Ratings is registered as a research candidate only. Obtain reuse permissions and historical as-of snapshots, then calibrate to existing FootballSim Elo. Registration of a source is not permission to scrape or redistribute it. All providers have reuse_review_required for any public release.
- A complete club roster is not a complete domestic cup eligible pool. This pack contains selected cup winners and qualification paths only; remaining cup rosters, lower-tier eligible entrants, cup rules, stage-by-stage historical results, and association-specific access rules must be sourced before background generation.
- This pack does not authorize arbitrary club selection, promotion/relegation, creation of fixtures, or simulation from unknown historical records.

## Next sourcing batches
1. Fill exact Jan/Jul 2026 domestic membership snapshots (especially calendar-year leagues and promoted clubs); AFC Qatar, UAE, Iran, Uzbekistan, Thailand, A-League, plus major East Asian leagues, with official dated club lists.
2. CAF Tunisia, Algeria, DR Congo, Nigeria, Tanzania; complete preliminary entrants and Confederation Cup slots, replace discovery-only Egyptian/Moroccan rows with federation evidence.
3. Concacaf CPL and major Central American/Caribbean top flights and domestic cups; add 2025 continental feeder records and future confirmed 2027 field only after its announcement.
4. CONMEBOL other eight national top flights, explicit per-country 2026 Libertadores and Sudamericana route records, official 47-team corroboration and domestic cups.
5. OFC all member-association top-flight and cup pools, full Pro League eligibility/franchise crosswalk, 2027 official entrants as a later-dated archive.
6. Backfill previous CWC editions, ranking pathway point totals, title/qualifying dates, source licenses and lawful strength-rating dataset. Keep research data separate from simulation implementation.

The included validation script was used internally to check IDs, references, expected batch sizes, five 2026 Concacaf byes, 2025 CWC non-UEFA count, IC totals, and cutoff separation. This is only integrity verification of this sourced research batch, not a claim that every identity, exact qualification date or route has been independently audited. No existing repository was available in this workspace for comparison.
