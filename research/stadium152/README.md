# 1.5.2 stadium additive integration

Base `f6f1375a` (maintenance's verified pass 3), independent source batch `1a4144b5` on `codex/152-stadium-coverage`. Maintenance pass 4 `f6c66667` touched no profile shards, importers or profile-ID tests; this data-only patch can be cherry-picked after that committed handoff. Do not merge the earlier independent branch's generated shards over maintenance.

The source handoff contains the 1,950 individually sourced observations on 1,924 scoped club IDs actually admitted by the independent importer. See source commit's research/stadium152/README.md and full regional source evidence. Rebuilt on the maintenance regional profile importer: add scope-only stable IDs (222), preserve all 6,402 previously present profile records and all other fields, keep capacity/locality/coordinate sources with the venue row rather than combining different venues. For duplicate facts use maintenance first. Scheduled or provisional home sites use the existing separate reportedGrounds stream; they are neither counted as verified home grounds nor used as fixture venues. No membership, engine, rating, save, artwork or release version edits.

Actual both-anchor opening scope (unique IDs; known cup/continental participants included, future entrants not guessed):

| Scope | Maintenance before | Combined after |
|---|---:|---:|
| Playable names (5,716) | 3,618 | 3,770 |
| Playable capacities | 3,132 | 3,247 |
| Playable ground locality | 1,465 | 1,680 |
| Playable reported-site-only | 0 | 5 |
| Exclusive feeder names (631) | 0 | 0 |
| Exclusive feeder reported-site-only | 0 | 60 |
| Global candidate names (705) | 6 | 208 |

The 60 feeder observations are not permanent ground evidence. 1,946 playable and 631 exclusive feeder IDs still lack ordinary stadium name evidence; five/60 have reports only. Full residual attributes and identity-review flags are enumerated in integration-residual.csv. 28 linked club venue histories, 29 linked venues and 19 historical match observations are unchanged. Shared-reference candidates from the independent source batch are not established shared venues.

Reproduce: `python3 scripts/importRegionalProfiles.py && python3 scripts/importRegionalProfiles.py --check`, `python3 research/stadium152/integration-audit.py`, `node scripts/clubProfiles.mjs`, `npm run build`, `node scripts/releaseCheck.mjs --local-artwork-preview`. All passed on this candidate; no full release/browser receipt. Browser retry earlier failed at Chrome launch EPERM/SIGABRT. The pinned maintenance base has 103 held artwork marks; preview package passed but is not publicly releasable. Latest maintenance pass 4 adds more crest holds independently. No deployment.
