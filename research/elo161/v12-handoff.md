# V12 global league-strength prior review

Approved input: the separate candidate CSV with 16,049 original club IDs, exported
from V11 baseline `32e5a0ce`. The pinned compact `v12-reviewed-input.json`
records each accepted old/new four-date rating, club, association, group,
reason and target; source CSV SHA-256 values are included. The exact
`v12-league-review.csv` records the submitted group comparison and evidence
references. Rebuild with `python3 research/elo161/build-v12.py`; the generated
overlay and audit must reproduce byte-for-byte.

- 1,301 changed stable IDs, 56 associations, 105 league groups; 524 / 524 /
  1,277 / 1,277 changed values in July 2025, Jan 2026, July 2026, Jan 2027.
  No IDs, memberships, fixtures or formerly missing ratings are created.
- V9's original global projected priors used common regional fallbacks: most
  OFC associations inherited Malta, and many other associations inherited the
  median of Slovakia/Romania/Bulgaria. These were not independently calibrated
  global observations. The review replaces selected inflated domestic groups
  with provisional comparative priors. American Samoa archive IDs, for
  example, have median 690 rather than 1248; domestic membership remains
  unresolved and is not asserted. Preserve professional OFC identities,
  current V8 locks, V11's 41 manual approvals, and dated observations.
- Structural shifts apply one negative offset per club across all existing
  dates, preserving its observed trajectory; only the separately identified
  OFC continental representatives have individually differentiated prior
  values. Some strong continental clubs are deliberately held for individual
  review, not automatically discounted. All numeric proposals are game-scale
  estimates, not an empirical global Elo fit. Earlier snapshots remain
  retrospective; no new fixture evidence or historical membership is inferred.
- `half-year-v12` is a new-save-only policy. V11 and older lookup paths, saved
  settlements, and ordinary simulation scoring rules remain pinned. The
  historical Jan 2027 opening uses the revised snapshot; ordinary timelines
  continue to settle their own results. An actual dated observation overrides
  the new provisional discount. No new performance-weighting model is
  introduced by this reviewed overlay.
- Next stage: fit hierarchical association/league/tier priors and small
  opponent-adjusted, sample-shrunk performance residuals from verified dated
  fixtures, with out-of-time holdouts and cross-league calibration checks.
  Avoid national FIFA Elo proxies and do not import unsupported exact values.
