# Dated fixtures V3 — January 2027 opening

Extends immutable V2 and keeps V1/V2/unpinned replay policies intact. The opening-fallback and shootout-form workstream is integrated at 6d5324dc. Newly created V13 saves pin V3 and the deterministic opening-gap policy. An uncovered match played before the selected start is a labeled simulation, never a verified result; the fixture's actual date decides whether it is due. At Jan 1 the real Jan 1 scores are not imported; at Jan 2 they are.

## Research intake

- V2: 4,818 occurrences through 36 leagues; 36 supplemental verified scores, unchanged.
- V3 winter delta: 2,194 independently sourced occurrences across 27 new editions. All accepted rows have stable home/away IDs and source links in `dated-fixtures-2027-v3-audit.json`. Four Italian third-tier rows conflict with existing historical pairing quotas; five Slovenian rows conflict on same-day bookings; held rather than overwriting.
- V3 complete stage schedules: 2,591 independently sourced occurrences across eight editions, in `dated-stage-fixtures-2027-v3-audit.json`: SWE.1, SWE.2, NOR.1, BRA.1, CHI.1, ARG.1, ARG.2 (2027), and MEX.1 Clausura (2026-27). Actual dates and nominal round dates are distinguished. ARG.1 uses the published 15+15-round two-period structure and top-16 playoffs; ARG.2 uses verified zones. Playoffs cannot start before the final dated regular fixture. Source schedules are preserved even if simulated 2026 movement changes the 2027 field: substitute missing club slots deterministically and label those fixtures projected, preserving unaffected pairs and all sporting membership outcomes. Do not assert a complete real schedule for a counterfactual field. The unsupported ARG.3 cohort remains research-only; missing team identity, unavailable published fixtures and other unverified leagues remain projections.
- Combined dataset: 9,603 dated occurrences, 71 editions; 9,586 Jan 1 onward (3,066 confirmed dates, 6,520 provisional dates). No additional historical scores are invented or relabeled by V3.

## Validation

V3 winter source cohort regression runs both result policies and opening dates. Complete phase templates validate source/policy guards, actual versus projected slot mappings, and full Argentina and Mexico season advancement with playoff-date checks. Public/private all-playable opening audit: 209 winter leagues, no historicalUnknown or future score leakage; public Jan 1 retains 1,763 real stage pairings plus 828 projected slots, private retains 1,989 plus 602. Public Jan 2 check confirms Belarus 2027 has 240 projected fixtures and zero future scores. Build and typecheck pass. Full release QA and Pages verification are separate required release gates.
