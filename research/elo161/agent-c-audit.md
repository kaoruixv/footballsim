# Agent C — cross-snapshot Elo integration (2027-01-01)

Pinned integration baseline `9cb6cd12`; independently reconciled V5 supplemental ledger `6f7753a7` with integrated V3/V6/V7 results. The source builders retain hashes and fixture exclusions. Agent A and B proposals are review inputs, not historical observations. Full audit: `agent-c-audit.json`; exact immutable runtime snapshots: `src/engine/club/eloSnapshotsV10.json`.

| Opening | Verified results used | Clubs with match evidence | Rated | Carry-forward priors |
|---|---:|---:|---:|---:|
| 2025-07-01 | 12,998 | 1,612 | 14,129 | 12,517 |
| 2027-01-01 | 10,603 | 1,424 | 13,909 | 12,485 |

- 324 H2 2025 core UEFA results had the domestic kind label; rate by competition identity (UEFA K=15), not that label. Eight V4/V5 date/score conflicts held. Same-day club duplicates, nonfinite scores and dates outside each half-year are rejected. Every used club has a corresponding anchor.
- 16,049 stable IDs; 11,989 rated at all four dates. 79 have absolute first-to-last changes ≥200; largest half-year changes, tier medians, and all source checksums are in the JSON. Neither 2026 anchor is modified. 2025 backsolve converged within 0.05 for every played club.
- Seed-neutral offline estimate uses V9 transfer, elite damping, UEFA bonus, league pull from verified participants and the expected performance-swing amplitude (not the seeded per-save swing). The earlier snapshot is retrospective and depends on the January 2026 anchor; not an observed pre-cutoff rating. No-match carry forwards are estimates rather than new measurements. 779 Agent A imputed/staged priors, 982 A/B subjective revisions (672 no-match), and unresolved IDs remain held. The 145 staged rows are included in the 779, not additional. No missing rating is fabricated.
- Runtime V10 uses the July 2025 snapshot at early catalogue openings and the January 2027 snapshot at that exact direct historical opening. A normal save advanced to 2027 settles its own results; existing V8/V9 policies remain unchanged. Incomplete fixtures and later missing memberships remain source holds; this is not a comprehensive historical result import or a claim of observed Elo.

Reproduction on this project host (inputs are the user-supplied Downloads datasets originally hashed by the prior agents): run `python3 work/161-integration/research/elo161/build-snapshot-metadata.py` from workspace root; then from `work/161-integration`, run `python3 research/elo161/build-fixture-union.py` and `python3 research/elo161/agent-c-replay.py /tmp/fs161-elo-meta.json /tmp/fs161-elo-fixtures.json /tmp/agent-c-repeat.json /tmp/agent-c-audit-repeat.json`. Compare snapshots and audit with tracked files. The fixture and metadata builders require the exact prior source files/refs; they are included for provenance, not a release build dependency.
