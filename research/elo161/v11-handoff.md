# V11 cross-snapshot manual review and cohort recalibration

Pinned baseline: `ff87dff2` (`codex/161-integration`). Rebuild with
`python3 research/elo161/build-v11.py`; inputs, per-club source URLs, approved
proposals, cohort memberships, dated table observations and target medians are
in `v11-input.json`. Exact output hashes and per-group before/after ranges and
medians are recorded in `v11-audit.json`.

- 16,049 stable IDs; 410 changed (41 priority clubs, 369 additional peers).
  311/310/299/301 values change at July 2025 / January 2026 / July 2026 /
  January 2027. 752 reviewed cohort IDs across 42 group labels, 75 dated
  cohorts; eight league/tier groups recalibrated as a whole. Other reviewed
  groups have no blanket shift. No new IDs, imputed nulls, memberships, fixture
  changes or generated historical results.
- Seven independently resolved holds, ratings in chronological snapshot order:
  Auckland FC OFC squad 1280/1320/1380/1380; Bratstvo Kozinci
  1020/1080/1130/1150; Trnovica 1020/1090/1140/1160; Rudanka
  1020/1070/1110/1100; Heerjansdam 925/970/1000/1000; MASV
  925/970/990/975; AZSV 910/950/970/1000. Auckland July 2025 is a
  pre-formation prior, not an observed rating. The existing ID exclusively
  represents the OFC squad in runtime; never attach the Australian A-League
  club or reserve to it. Dutch verified clubs remain registry-only. Bosnian
  membership findings inform ratings without changing memberships.
- Cohort translations retain relative order unless a bounded Croatian prior
  normalization or dated table evidence supports differentiation. The Jan/Jul
  2026 medians (before -> after) are BIH.3 1104 -> 1120 / 1160 -> 1150;
  BIH.4 999 -> 1020 / 1088 -> 1060; CRO.2 1170 -> 1240 / 1354 -> 1290;
  CRO.3 1048 -> 1130 / 1254 -> 1179; NED.4 1036 -> 1040 / 1036 -> 1040;
  NED.5 886 -> 940 / 1013 -> 956.5; NED.6 806.5 -> 839.25 / 923 -> 865;
  NZL.1 1316 -> 1270.03 / 1300 -> 1270.03. The median hierarchy is
  checked in the regression test. 64 clubs have table evidence; the
  2026 year-end table only affects January 2027, not earlier anchors.
  NZ 2025 final-table ordering informs 2026 anchors, not July 2025.
- Calibrated model estimates are not independently observed Elo or a
  statistically validated global interleague model. Some tied priors remain
  because no reliable historical ranking evidence is available. July 2025 is
  retrospective (translated later priors, not a point-in-time observation).
  Approved baseline peer estimates may be revised only under the new V11
  policy; older V10/V9/V8 files remain identical, including their anchor locks.
  V11 overrides dated observations only when the anchor itself changes.
  Direct historical January 2027 starts use revised snapshot settlement; normal
  simulations use their own outcomes and keep deterministic seed behavior.
