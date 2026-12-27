# R5 — local sporting nomination follow-up (2026-12-27)

The 36 non-explicit rows in the original annex were reviewed against federation and league publications. See `src/engine/club/qualification-local-rules.json` for the per-association evidence, source URLs, effective entry season, remaining gaps and selector type. UEFA entry rules govern redistribution; domestic eligibility, actual licensing decisions, titleholder access and access-list rebalancing remain distinct.

**Scope:** evidence for projected sporting selection; not retrospective admission decisions or blanket certification of all national competition rules. `rule` means a relevant federation regulation was found; `official-explanation` means an official statement substantiates the route, with the general UEFA entry regulation. `partial` / `unresolved` remain blocked. Apply the dated selectors prospectively with the stated continuation assumption; do not import later announcements into the opening editions. The 2024–27 access cycle is projected after 2026/27 until superseded.

- 12 regulator-rule selectors and 9 official-explanation selectors now have a dated projection path. 11 partial and 4 unresolved remain. LTU is effective from 2027 entry, SRB only through 2027 pending verification of the 2027/28 domestic reform. That makes 20 newly supported selectors for 2026 entry and 21 for 2027.
- Nine official-explanation rows are evidence for ordinary sporting routes, not proof that all licensing and unusual admission clauses are covered. Do not infer an exceptional licence, club refusal, relocation decision or extraordinary admission. CZE's Karviná decision (2 July 2026) is intentionally not imported into the 1 July starting snapshot.
- NOR: the 2026 transition between cup calendars has a possible decider involving two cup editions. Require an explicit sourced transition outcome.
- NIR: 2025/26 NIFL §§6–7 ([rules](https://www.nifootballleague.com/media/18636/nifl-premiership-rules-regulations-2025-26.pdf#page=9)); separate [League Cup rules](https://www.nifootballleague.com/media/18639/betmclean-cup-rules-regulations-2025-26.pdf#page=4). League Cup holder joins the European playoff, not a UEFA competition directly. Ordinary non-overlapping §7(a,b) fields supported. Overlaps, licences, changed quota and committee cases require a sourced decision. This contract does not add the missing R3 competition.

## Historical v2 integration contract

New option `qualificationPolicy: 'annex-v2'` (linked UEFA only). The absence of a policy and `annex-v1` retain their respective old semantics and save-version identifiers. No default switch pending the readiness gate.

R3 should expose complete national cup editions under existing stable IDs and Northern Ireland's League Cup as `NIR.LeagueCup` with the same relevant source season, settled champion and existing club ID. Results must be cutoff-safe. If the League Cup edition is absent, R3 can provide the dated `leagueCupWinner` regulation field. An unfinished edition is not a confirmed result. Other scenarios use `qualificationNomination: {source, cup?, lastRoute?}` including explicit pass-down for authorised no-playoff cases. Final league table must reflect association's final championship phase; `continentalWinner` supplies completed playoff results. Do not report the provisional slot used to plan a bracket as a nomination.

R3 research registry specifies the missing League Cup; this branch aligns with that ID and the previous R3 implementation available in the base. The newer R3 implementation branch is not available for an actual merge or cross-workstream test here. R3 must check the contract, then rerun the integration gate. Do not generate an unknown historical cup from strength or unrelated competition.

## Targeted QA

- `node scripts/clubR5Regulations.mjs`: 36 registry rows, policy versioning, date bounds and blocked unknowns, ordinary league/cup cases, Bulgaria fifth/sixth, NIR missing/incomplete/complete cup, bracket and committee ruling, historical replay.
- `node scripts/clubR5Qualification.mjs`: earlier 110 UEFA rows and sporting/UEFA access/coefficients tests.
- `node scripts/clubTableInsights.mjs` and `node scripts/clubEuropeanPlayoffs.mjs`: legacy mathematical and R3 regression.
- `node scripts/clubR5DefaultReadiness.mjs`: strict release-candidate gate with missing selector checklist and actual saved timeline season advance at both opening anchors. Must exit zero, with full association coverage, real settled entrants and no synthetic approval, before the default may be changed. A failed gate is an intentional release blocker, not permission to turn on legacy fallback under v2.

### Historical v2 readiness result

The prior league/cup and UEFA access assertions, date-anchor replay, table insight, and existing European playoff regressions pass. The actual new-policy saved timelines can be created for both anchors, but `advanceSeason` rejects the incoming access in both. January lacks completed calendar-year feeder outcomes (as well as local nominations); July still has unverified selectors and unsettled domestic admission/qualification dependencies. These are real input gaps, not synthetic fixtures to be filled. Do not enable the policy for all new saves. No deployment.


## v3 rollover follow-up — 2026-12-27

`annex-v3` is a separately versioned opt-in for linked UEFA saves. All 55 associations now have an ordinary sporting selector for 2026 and 2027 entry (Russia only participates if explicitly reinstated from entry 2027). The supplemental [evidence registry](src/engine/club/qualification-local-rules-v3.json) covers the 15 remaining rows plus LTU's 2026 entry year: 4 regulation-backed (AZE, ARM, KOS, MLT), 8 official-explanation-backed, and 4 observed-route-backed (GRE, ISR, BLR, LTU). These grades apply to the cited sporting clauses/routes, not comprehensive certification of every national admission rule. For the observed routes, applying ordinary UEFA league/cup redistribution is an explicit simulation assumption. Do not label those four as fully regulation verified. Serbia's new 2027/28 domestic playoff requires a dated selector and exact cup-overlap rules before 2028 entry; the existing selector stops after 2027. Later UEFA access cycles remain projected until official data is available.

### Fixed starting-season dependencies

- January 2026: the [opening 2025 standings ledger](src/engine/club/qualification-opening-2025.json) contains 12 calendar-year final rankings, plus eight completed cup winners and Norway's 2025 cup winner. All are stable existing club IDs, with evidence published before the cutoff; no historical match results are fabricated from standings. This ledger is exclusive to January 2026, entry 2026, and v3. Calendar-year competitions themselves still start in 2026.
- Malta: the [opening ledger](src/engine/club/qualification-malta-opening.json) restores 84 pre-cutoff results and 12 already-published future pairings/dates, without importing any post-cutoff results. The competition retains its opening top-six/bottom-six phases and later closing stages.
- Norway: retain the [published round-of-16 pairings](https://www.fotball.no/turneringer/nm-menn/2026/nm-menn-slik-spilles-4.-runde) for the 2025/26 transitional NM. Use the 2025 winner and the simulated 2026 winner to determine the cup nomination. If neither needs the route, pass down; if exactly one does, nominate it; if different eligible winners both need it, settle a separate projected decider. Individual match days/home ordering where not explicitly confirmed, future draw and decider dates are projections. Do not replace the national cup champion with the decider winner.
- Northern Ireland: preserve the [December 2025 fixture announcement](https://www.nifootballleague.com/news/2025/december/fixture-update-19-december-2025/) for the January League Cup semifinals; do not invent the earlier rounds. The winner feeds the European playoff, not UEFA directly. From 2026/27 project the 28-club format with the four European entrants receiving byes. Ordinary overlap cases remove already-qualified clubs before selecting the playoff field; exceptional licensing/committee overlaps use explicit R3 rulings. Future dates/draws are projected.
- Gibraltar: the European playoff begins in 2026/27, not 2025/26. A cup winner outside the two automatic league qualifiers consumes the third berth when the association has three; changed quota/overlap follows the dated playoff rule. Committee-specific exceptions are projected unless a sourced ruling is supplied.

### R3 handoff and default gate

The accessible baseline did not contain the newer R3 implementation branch or patch. The R3 research registry defines `NIR.LeagueCup`; the v3 feeder uses that ID and consumes the same season's complete edition when available. R3 should reconcile its native league/cup implementations rather than duplicate either fallback. For Norway, the existing `NOR.Cup` champion stays independent; the optional `Edition.qualificationCup` is the separate settled sporting nomination (`winner`, `passDown`, or `pending`). Keep source-season `qualificationNomination` rulings ahead of projected dependencies, honour dated `leagueCupWinner`/playoff decisions, and preserve stable IDs and historical cutoffs. Existing v1, v2 and unmarked saves must not migrate on replay.

Local targeted QA passes, but cross-workstream R3 integration, the unresolved binding local texts and the 2028 Serbian transition must be checked before making v3 the default for all new saves. The readiness test demonstrates only the two opening rollovers, not universal multi-year readiness. No deployment.

### v3 QA receipts

| Gate | Result |
| --- | --- |
| `clubR5Qualification.mjs` | PASS — 110 association/season rows, league/cup redistribution, titleholders, EPS, coefficients and legacy replay |
| `clubR5Regulations.mjs` | PASS — 36 previous regulation records, date bounds and replay |
| `clubR5Rollover.mjs` | PASS — 55 selectors for each of 2026/27, cutoff ranks, 96 Malta fixtures, 5 Norway scenarios, 9 NI overlaps, Gibraltar effective date |
| `clubTableInsights.mjs` | PASS — early confirmation, dynamic rank and position snapshots |
| `clubEuropeanPlayoffs.mjs` | PASS — prior playoff implementation and both starts |
| `clubR5DefaultReadiness.mjs` | PASS — real Jan 2026 to 2026/27 (237 unique entries, 54 associations), real Jul 2026 to 2027/28 (238 unique entries, 54 associations) |
| `clubR5DefaultReadiness.mjs --russia 2026-07-01` | PASS — real Jul 2026 to 2027/28 with Russia (241 unique entries, 55 associations) |
| TypeScript and diff checks | PASS |

All three actual rollover assertions require access-stage records, unique existing club IDs and no placeholder entrants. The opening dates are checked against published fixtures and scores. Logs are local to this workspace.
