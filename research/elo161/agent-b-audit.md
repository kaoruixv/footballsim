# Agent B — 2027-01-01 Elo calibration review

Reviewed against integration baseline `2feded17` and the supplied precompute (separate v5 baseline). **Not approved for runtime import.**

Input SHA-256:
- calibrated CSV: `b993c7ca868abaabff75ec929b0bab214180f98faa70bcdac56a1a5d3615288a`
- audit markdown: `ec0666af5f663383e3737693f288e30105c1b2ae108788606be6e1846ce9fa07`
- original precomputed CSV: `c84e7a578536e16dc79172fb60320f883280edb3f7542dded7bf5b5a0ad837aa`

Checks: 16,049 unique stable IDs in exact baseline order; 13,908 rated, 2,141 blank; original and July prior columns, revision/net arithmetic, all 1,354 replay rows' W/D/L and competition counts, and all 23 original outlier flags match. 582 proposed changes (117 match-informed, 465 subjective); mean 1196.77 → 1192.17. Tier aggregates match. No independent external rating evidence was supplied. 30 played clubs retain absolute net H2 change ≥80.

Integration blockers:
- Agent B replayed 9,921 matches from separate v5 baseline. Current V6/V7 has 690 additional H2 rows across 78 clubs (GEO.1 85, SVN.1 90, ARG.1 240, BRA.1 203, CAN.1 72); 70 of those clubs had zero match evidence in the old baseline. Integration also omits 31 old-only league/season keys: reconcile v5 before recomputing exact baseline. All 78 IDs are in B's CSV.
- Current V9 July registry has additional rated ID west-NED-8369350daa1d30f9aa05 (987; blank in B). 145 named JSON queue clubs absent, including 73 playable P2. Explicitly reconcile, not invent ratings for missing rows.
- Audit claims 559 extra flags, CSV has 539 AUDIT_FLAG rows; 20 tail-damping adjustments not flagged.
- Eight no-match changes touch approved/locked priors: Metta, Babrungas, Şahtör, Qayrat-2, Valmiera, Gyirmót, Iskra, Minija. Additional 85 carry prior-only/dated provenance. Hold for approval, particularly locked priors.
- 21 ENG.6 resets (many -150 to -225) and Inverness prior correction must be separated from H2 performance movement; match-informed is not equivalent to independently sourced Elo.

Next: merge/reconcile exact fixture baseline, replay with existing half-year-v9 math, preserve all existing policies and dated priors, separate explicit owner-reviewed calibration adjustments from match deltas, and use a new immutable policy only after Agent A/C and owner review. No Elo dataset, engine, or release policy changes.
