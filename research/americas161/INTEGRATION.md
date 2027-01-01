# 1.6.1 Americas integration handoff

- Source branch: `codex/161-depth-americas`.
- Shared verified release-repair base: `cf74d8813989b223c71d89e1a73ac76f57b13711`.
- Payload commits: `db0a349e` (activation) and `04da2a76` (opening projections); verified source HEAD before this handoff: `c6e7fa98`. Include the entire branch delta from the base; do not cherry-pick only the projection follow-up.
- Leave package/version release bump to the 1.6.1 integration owner. No deployment, push or main merge.

## Merge notes

Dry-run three-way merges (no branch changes) against Eastern `62c9767b` and Western `82518a67` identified shared-file conflicts. Local main `000e8047` is an ancestor and the dry-run against it produced an identical Americas tree. Use the verified shared base and latest approved peer commits at integration time, not an older main checkout.

- Union each branch's additions in domestic expansion/rule and selection registries, especially `src/engine/club/domesticExpansion.ts`, `index.ts`, and shared promotion/phase helpers. Keep Americas-specific opening projection pack marker, existing-save behavior, and each region's eligibility rules. No whole-file ours/theirs for shared registries.
- Reconcile `club-data/profiles/records/*.json` by stable club ID, preserving evidence and unrelated rows from all branches. Resolve `scripts/importRegionalProfiles.py` and `scripts/profileRuntimeIds.mjs` by retaining every regional source. Regenerate coverage and profile shards using `python3 scripts/importRegionalProfiles.py`; repeat with `--check`. Review conflicting evidence rather than overwriting it.
- Union competition artwork mappings/pending entries and cup inventory rows by stable competition code; preserve existing rights advisories and approved identities. Retain both region's test assertions in overlapping artwork, inventory, registry, catalogue, launcher/browser, domestic expansion and movement scripts.
- Keep the `club-americas-161` gate in `scripts/qaPlan.mjs` and the north/south impact groups/classifier, alongside other regional gates. Re-run `node scripts/qaImpactTest.mjs` after registry reconciliation.

## Verified scope and remaining work

Eight newly playable divisions (ARG.2, BRA.3, MEX.2, COL.2, CHI.2, URU.2, ECU.2, PER.2); seven eligible feeder fields, 113 candidates. New July saves use disclosed rating-based opening standings wherever target scores are missing, plus linked BRA.2, without archived synthetic fixtures or changes to unmarked saves. Colombia and Ecuador verified opening data are preserved. Argentina T3 remains two feeder streams; Peru's independent Copa Perú path and withdrawn club are not fabricated. Future licensing and reform decisions remain provisional.

Source QA: build/public package, 16 division–anchor simulations, strict and projected ARG/BRA exchange/rollover, legacy South/Brazil pools, movement coverage, flexible start, temporal calendar and table insights passed after the final payload. Fresh handoff checks: regional profile generation check, profile runtime QA, artwork, domestic inventory, R3, combined catalogue and impact classifier passed. Logs: `/tmp/fs161-projection-final/`, `/tmp/fs161-projection-qa/arg-bra-expanded.log`, `/tmp/fs161-americas-handoff/`. Previous branch browser preview was blocked by loopback EPERM; this is not release QA.

After integrating all approved 1.6.1 workstreams, regenerate shared artefacts, run affected smoke/registry tests, then run the release QA runner on the exact integrated candidate (without deploy flags). The full runner remains authoritative when its impact classifier requires full scope; obtain a clean exact-candidate receipt before any deployment. No branch-local pass implies a combined candidate pass.
