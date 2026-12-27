# FootballSim AFC East research overlay

Private staging package for the 1.4.2 R6 database at 7d6f040e. The two research windows use calendar 2025 and 2026 or split 2025/26 and 2026/27 where sourced. These are historical lists observed on 27 December 2026. They do not certify what was public at either save anchor.

## Import and audit

Run from this directory with Python 3.10+ and the repository present.

- `python3 verify.py` regenerates the expected data in memory, checks the committed version and runs the original R6 importer on temporary copies. It then checks the original IDs, qualification ledger, historical prefix, group counts, transfers and guest affiliations.
- `python3 stage.py --export /tmp/footballsim-east-seed` makes a standalone copy of the combined R6 research seed at a new path after validation. Keep the overlay alongside it. The flat seed cannot encode group, venue or nomination detail. Do not replace the production database with the dry run.
- `python3 build.py` rebuilds region.json and coverage.json after source edits. Review new keys before extending id-lock.json. Preserve the original seed and engine IDs through renames. An alias is association-scoped.

[region.json](region.json) uses the engine's 20-character club_id and retains the seed UUID separately. [coverage.json](coverage.json) records 112 competition editions in 238 source groups, with proposed depth, exceptions and gaps. Coverage means listed participants in the cited table. It is not certification of all licence, promotion or nationality requirements. The first eight associations have source lists through the requested depth for the later window. NPL membership is parallel. For Korea in 2025 only the K5 championship field is included.

| Membership action | Rows | Handling |
|---|---:|---|
| reference | 48 | Exact R6 Japan, China and South Korea 2025 top divisions. Keep original cutoff evidence. |
| stage | 2,006 | Senior candidates or existing R6 clubs. Includes 1,148 new IDs. All additions use the observation date. |
| overlay_only | 87 | Separate reserve and development entries, unresolved names and NMI registry gap. |
| archive | 4 | Annulled, expelled or withdrawn records. |

The initial 1,291 identity records include 80 R6 matches, seven without a nation mapping and twelve on hold across six possible duplicate pairs. A candidate is a local research identity. Review the evidence before public use. No historical result is generated. Names are the observed seasonal labels and may include sponsors. The original label that anchors an ID need not be the latest name.

## Evidence and limits

- [editions.jsonl](editions.jsonl) contains one source group per line. The keys id, e, t, g and n mean competition, edition, tier, group and listed source row count including exclusions. Team arrays contain source name, location, ground, published capacity, local name and exception status. Missing tails are null. Venue evidence is season-specific and may be incomplete for temporary or shared grounds. Zero capacity is treated as unknown. The 855 rows cover 495 identities with 816 capacity observations.
- [identities.tsv](identities.tsv) maps association, observed name and identity anchor. Check the corresponding edition's team changes and [additional references](evidence.json) for Paju, Shanghai Second, Ikoma, Miyajima, Guizhou, Guangdong, Sungai Merab, Mendiola, Sagaing and Perth. Transfers of league slots remain separate. [boundaries.json](boundaries.json) lists holds, movement constraints and missing feeders.
- [nominations.tsv](nominations.tsv) covers 50 domestic or title-holder routes in 2026/27. Columns are target, initial entry, association, observed name and route. The source key in region.json points to evidence.references. The 16 Eastern Elite league-stage clubs link to the existing R6 qualifications. Preliminary entry is distinct from reaching the league stage. Do not add the 50 to the confirmed ledger or duplicate drop-downs. The May AFC allocation extract covers the first 12 East associations before reallocation. Licensing, title holders and byes can change the field. Examples include Gimcheon exclusion and Australian, Malaysian and Singaporean cup pass-downs.
- [evidence.json](evidence.json) contains 23 cup edition records, official and secondary research links and crest directory leads. Vietnam's 26 is the VPF regulation field. A conflicting secondary infobox reports 25. Australia counts the round of 32. Do not assume Indonesian or Philippine cup activity from prior editions alone. No crest files or usage rights are included. Check club permission and sponsor changes before redistribution.
- [results.tsv](results.tsv) stores competition, edition, group, name, played, wins, draws and losses. The 739 performance rows report ordinary three-point form, (3W+D)/played, for internally balanced source tables in the earlier window. These may be regional or regular stages. Ignore deductions and never compare these as cross-league Elo. Observed ratings are null. The Opta reference describes a separate proprietary scale without a verified historical export here. R6's participation priors remain untouched.
- Remaining regional coverage is interpreted as East and Southeast Asia plus South Asia around India. The Northern Marianas remain research-only. Pakistan has no verified current field here. Consult the phase2 notes before planning any additional import. Further historical seasons, lower-tier primary confirmation, individual crest rights, complete venue histories and a licensed dated rating feed remain open.
