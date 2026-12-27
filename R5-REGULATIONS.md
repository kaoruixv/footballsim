# R5 — local sporting nomination follow-up (2026-12-27)

The 36 non-explicit rows in the original annex were reviewed against federation and league publications. See `src/engine/club/qualification-local-rules.json` for the per-association evidence, source URLs, effective entry season, remaining gaps and selector type. UEFA entry rules govern redistribution; domestic eligibility, actual licensing decisions, titleholder access and access-list rebalancing remain distinct.

**Scope:** evidence for projected sporting selection; not retrospective admission decisions or blanket certification of all national competition rules. `rule` means a relevant federation regulation was found; `official-explanation` means an official statement substantiates the route, with the general UEFA entry regulation. `partial` / `unresolved` remain blocked. Apply the dated selectors prospectively with the stated continuation assumption; do not import later announcements into the opening editions. The 2024–27 access cycle is projected after 2026/27 until superseded.

- 12 regulator-rule selectors and 9 official-explanation selectors now have a dated projection path. 11 partial and 4 unresolved remain. LTU is effective from 2027 entry, SRB only through 2027 pending verification of the 2027/28 domestic reform. That makes 20 newly supported selectors for 2026 entry and 21 for 2027.
- Nine official-explanation rows are evidence for ordinary sporting routes, not proof that all licensing and unusual admission clauses are covered. Do not infer an exceptional licence, club refusal, relocation decision or extraordinary admission. CZE's Karviná decision (2 July 2026) is intentionally not imported into the 1 July starting snapshot.
- NOR: the 2026 transition between cup calendars has a possible decider involving two cup editions. Require an explicit sourced transition outcome.
- NIR: 2025/26 NIFL §§6–7 ([rules](https://www.nifootballleague.com/media/18636/nifl-premiership-rules-regulations-2025-26.pdf#page=9)); separate [League Cup rules](https://www.nifootballleague.com/media/18639/betmclean-cup-rules-regulations-2025-26.pdf#page=4). League Cup holder joins the European playoff, not a UEFA competition directly. Ordinary non-overlapping §7(a,b) fields supported. Overlaps, licences, changed quota and committee cases require a sourced decision. This contract does not add the missing R3 competition.

## Integration contract

New option `qualificationPolicy: 'annex-v2'` (linked UEFA only). The absence of a policy and `annex-v1` retain their respective old semantics and save-version identifiers. No default switch pending the readiness gate.

R3 should expose complete national cup editions under existing stable IDs and Northern Ireland's League Cup as `NIR.LeagueCup` with the same relevant source season, settled champion and existing club ID. Results must be cutoff-safe. If the League Cup edition is absent, R3 can provide the dated `leagueCupWinner` regulation field. An unfinished edition is not a confirmed result. Other scenarios use `qualificationNomination: {source, cup?, lastRoute?}` including explicit pass-down for authorised no-playoff cases. Final league table must reflect association's final championship phase; `continentalWinner` supplies completed playoff results. Do not report the provisional slot used to plan a bracket as a nomination.

R3 research registry specifies the missing League Cup; this branch aligns with that ID and the previous R3 implementation available in the base. The newer R3 implementation branch is not available for an actual merge or cross-workstream test here. R3 must check the contract, then rerun the integration gate. Do not generate an unknown historical cup from strength or unrelated competition.

## Targeted QA

- `node scripts/clubR5Regulations.mjs`: 36 registry rows, policy versioning, date bounds and blocked unknowns, ordinary league/cup cases, Bulgaria fifth/sixth, NIR missing/incomplete/complete cup, bracket and committee ruling, historical replay.
- `node scripts/clubR5Qualification.mjs`: earlier 110 UEFA rows and sporting/UEFA access/coefficients tests.
- `node scripts/clubTableInsights.mjs` and `node scripts/clubEuropeanPlayoffs.mjs`: legacy mathematical and R3 regression.
- `node scripts/clubR5DefaultReadiness.mjs`: strict release-candidate gate with missing selector checklist and actual saved timeline season advance at both opening anchors. Must exit zero, with full association coverage, real settled entrants and no synthetic approval, before the default may be changed. A failed gate is an intentional release blocker, not permission to turn on legacy fallback under v2.

### Readiness result

The prior league/cup and UEFA access assertions, date-anchor replay, table insight, and existing European playoff regressions pass. The actual new-policy saved timelines can be created for both anchors, but `advanceSeason` rejects the incoming access in both. January lacks completed calendar-year feeder outcomes (as well as local nominations); July still has unverified selectors and unsettled domestic admission/qualification dependencies. These are real input gaps, not synthetic fixtures to be filled. Do not enable the policy for all new saves. No deployment.
