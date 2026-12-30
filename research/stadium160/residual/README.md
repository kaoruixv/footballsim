# 1.6.0 playable stadium evidence

Branch `codex/160-research-venue-next` from `3a7566fb` through data commit `e0f913b1`. The two-start priority export at `e83b369b` supplies the playable ID scope. Removing already covered IDs at the baseline leaves 2,147 unique gaps including 40 tier-one IDs. The older core top-flight KPI in coverage.json has a different scope.

| Evidence | All | Tier one | Destination |
| --- | ---: | ---: | --- |
| Home listing | 758 | 4 | regionalGrounds |
| Historical reference | 1,276 | 21 | regionalGrounds |
| Shared or competition site | 44 | 11 | reportedGrounds |
| Isolated fixture | 29 | 0 | reportedGrounds |
| Held | 40 | 4 | Research only |

The 2,034 references include undated directories, season tables, temporary homes and repeated host records. A listing does not establish exclusive use, continuing tenancy or an opening-date assignment. Isolated reports include scheduled and away matches. The 73 site-only cases stay outside coverage. Follow-up rows add evidence to earlier reports without changing the sites of past fixtures. The Čadca U17 report was excluded from the senior profile. Each imported observation retains a CSV row locator, URL, edition and scope. Empty dates remain undated. Capacities apply to their source configuration. Coordinates include approximate directory map points. Association, league and club records are supplemented by secondary sources including Wikipedia, Map11 and Transfermarkt. The offline checks verify the data mapping, not live page contents.

| Global profile metric | Before | After | Change |
| --- | ---: | ---: | ---: |
| Stadium evidence | 4,198 | 6,232 | +2,034 |
| Capacity | 3,460 | 4,322 | +862 |
| Location | 3,021 | 4,813 | +1,792 |
| Coordinates | 182 | 670 | +488 |

The two manifests admit 348 additional profile records using 74 existing Russian division IDs and 274 cup or continental IDs. No game IDs were minted. The importer checks roster identities and source fields, including literal team records in four TypeScript registers. Regenerate profiles after reconciling upstream roster or profile changes. Preserve previously integrated records and recheck all affected IDs.

## Integration handoff

The final batch on top of `d1ba3655` consists of `5c4bf456` and `e0f913b1`. It adds 40 home listings and 111 historical references across 151 existing IDs, including historical records for Rànger's and Lusail City. Capacity coverage rose by 21, location by 143 and coordinates by eight. No engine, save, membership, rating or opening assignment changes.

- The combined data stage at `1c1aaadf` is an ancestor. Include the two earlier venue commits `65c06285` and `3a7566fb` when integrating from there. Port only the venue changes if the target has diverged.
- Live integration at `44fe44be` lacks the initial `4f3deb67` venue import and two cup registers, `amateurFinals160.ts` and `spanishFederation160.json`, required for 23 profile IDs. Reconcile those dependencies with the newer calendar work first. Preserve the target's reputation data. Regenerate profiles with `python3 -B scripts/importRegionalProfiles.py` instead of overwriting newer shards. The branch replay checks the original roster files against the pinned baseline. Reconcile any source differences explicitly before revalidating the integrated build.
- Neither integration branch was changed. Run affected integration checks after porting.
- Release reconciliation: verified cup payload `112b43a6` uses the existing senior ID `e7bbc266db85500b600b` (Soweto Super United M-17), not provisional `933271493f340eeafaa9` (SSU M17 FC). The original South Africa source row remains unchanged; only its fixture-only observation is attached to the canonical ID, validated against the exact revised CAF register. This removes one otherwise duplicate new profile without changing stadium coverage or the 113 unresolved IDs. The unresolved queue uses the canonical ID.

## Deferred to 1.6.1

[Outstanding queue](../remaining-161.csv) has 113 IDs. Of the 15 tier-one cases, five Andorran entries, five PNG entries and San Marino Academy U-22 have only competition sites. Bylis and Flamurtari require identity decisions. FC Kharkiv is disputed and FC Luanda needs stronger pre-July evidence.

Across all tiers there are 44 shared or competition-only sites, 29 isolated fixtures, 16 core identity reviews, 19 other evidence holds and five missing profiles. The original source rows and `unprofiled.json` retain the reasons. Historical home evidence does not establish a current home.

Replay from this branch with both pinned Git objects available. The final command verifies the exact outstanding queue.

```sh
python3 -B scripts/importRegionalProfiles.py --check
python3 -B research/stadium160/residual/verify.py
python3 -B research/stadium160/residual/verify.py --remaining | cmp - research/stadium160/remaining-161.csv
```

## Verification

PASS on the final data payload for the deterministic import, 6,972-profile replay, comparison against the prior 151 affected IDs, both stadium source audits, db150 validation (882 coverage rows), club profile provenance and SSR, global clubs and global integration including annual tournament and save replay. Production build and packaged profile comparison passed. Vite reported its large-chunk advisory. Full browser and release gates remain for integration. No deployment.
