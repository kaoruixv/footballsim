# Reputation reference runtime · 1.6.0

- Branch `codex/160-reputation-runtime-stage` from `36060b58`; source: committed numerical research handoff `c12cb4f982f1bacedc21d50ed3820faed50f1214`, `research/reputation160/ratings.csv` (its prior verified payload was `a6b5472a`).
- Offline handoff QA verified 20,351 stable IDs per opening, 62 regional joins, owner controls, date cutoffs, strict replay, promotion continuity, annual limits and byte-identical regeneration. Research still has 258 open changes; confidence and membership uncertainty remain visible.
- The separate sharded assets contain only derived domestic/worldwide estimates (0–10,000), confidence, dated membership status and prior-only flags, plus commit/hash provenance. They do not contain source observations, proprietary ratings, input files or source URLs. UI profile Overview loads only the selected ID shard, using the actual opening date (where available), never a later snapshot. Unknown/missing dates and clubs remain unknown. No engine, save schema, Elo, matching or simulated progression changes.
- Local integration only. The offline research handoff remains private pending publication review; no publication is implied by these derived assets or by passing the public-package structural QA. Publication review remains unresolved. Do not copy the source evidence into runtime or publish without authorization.
- Reproduce the import from the committed research ref:
  `git show c12cb4f9:research/reputation160/ratings.csv | python3 scripts/importClubReputation.py`
  (script enforces the exact input SHA-256).
- QA: `node scripts/clubProfiles.mjs`, `npm run build`, `node scripts/releaseCheck.mjs`; browser regression additionally checks profile load, confidence label, dated snapshot and mobile fit through `scripts/clubUiBrowser.mjs`. Sandbox localhost EPERM prevented browser assertions; rerun on host. No deploy.
