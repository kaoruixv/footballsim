# Testing: choose the smallest sufficient gate

## Impact-based release QA (new default)

Every patch release runs **27 mandatory core gates**, plus checks for the exact net changes versus local `origin/main`. The classifier in `scripts/qaImpact.mjs` understands reviewed UI, worker, artwork and specific regional implementation paths. Movement coverage and table insights are mandatory; the coverage audit checks every catalogue league at both anchor dates, selected destinations, and effective generic rules through 2030. Specialized routes are linked to separate regressions; explicitly sourced admission holds remain visible. Neither movement coverage nor table insights can reuse source-only receipts across changed artifacts. Every gate remains registered in `qaPlan.mjs`; there is no change to the existing national CI season matrix or Pages jobs.

- `node scripts/qaImpact.mjs` — report scope, baseline and required gates without running them.
- `bash scripts/clubIntegratedBrowserQa.sh` — resumable core + automatically selected impact gates; full fallback for a major/minor version change, missing baseline, unclassified/shared paths, changed dependencies/build configuration or new/changed registry.
- `bash scripts/clubIntegratedBrowserQa.sh --full` — all registered checks; use for 1.6.0 and explicit full regressions.
- `bash scripts/clubIntegratedBrowserQa.sh --full --parallel=10` — up to ten concurrent lanes, one locked coordinator and one full release receipt. `--parallel=1` through `--parallel=10` are supported; multi-lane runs require `--full`. Build, localhost/package preflight and timing-sensitive performance/worker/startup benchmarks run exclusively. Remaining gates share immutable production output with isolated logs, screenshots and Vite caches. Approximate memory admission uses 65% of installed RAM and heavier weights for browsers and wide/long simulations; ten is a ceiling, not a guarantee of ten simultaneous heavyweight processes. Resume reuses eligible passes regardless of lane count; no gate is skipped. Add `--deploy` only with explicit approval. If resource limits cause failures, resume with fewer lanes.
- `bash scripts/clubIntegratedBrowserQa.sh --verify` — verify the exact release-scope receipt; add `--full` to require a full receipt.
- `--only=...` and `--club-update` remain partial development runs and cannot deploy. A failed/interrupted out-of-scope check on the same candidate escalates to full; `--fresh` never hides it.
- `--deploy` only with explicit approval: the wrapper verifies current remote ancestry, checks the latest successful published main baseline via GitHub CLI (otherwise requires full), and rechecks the baseline and exact candidate receipt before pushing. Its existing GitHub Pages safety checks stay intact. A divergent preview may calculate a scope but cannot deploy.

Audited source-only checks can reuse a previous successful impact receipt across a rebuilt artifact when the published baseline, complete command registry, host/toolchain, configuration and simulation inputs are identical. The conservative dependency manifest in `qaReceipt.mjs` permits only reviewed presentation, artwork and handoff/policy changes; it compares the exact Git trees, rejects unknown paths, and permits only the crest digest to change in the release manifest. Build, public package, browser, artwork and UI checks must run on changed output. A completed new exact-candidate receipt is still mandatory; `--fresh` disables reuse. The authoritative latest result still controls each gate, including failures.

For a reviewed engine correction, release-scope evidence may transfer **only** for audited unaffected commands with an explicit, exact-tree proof. The V3 projected-round ID repair (`0da5a35f` → `29ada914`) has such a proof: the repair is V3-only, while the listed standalone source/data/legacy-policy commands cannot observe it. A finished full receipt with unrelated failures still supplies its own successful hashed gate logs. Build, changed test inputs, browsers, V3/current-policy gates, package checks, any unknown commands, and any later application/data changes are excluded. The coordinator must build and produce a complete new exact-candidate receipt; verification independently rechecks dependency evidence, and the authoritative latest failure or interruption is never bypassed. This is a specifically reviewed repair transition, not a general exemption for club-engine edits.

QA-orchestration-only descendants can retain exact-artifact passes when the host, toolchain, command registry and configuration match. A completed full pass can transfer after its tested parent becomes the published baseline. The wrapper still reruns receipt/impact policy regressions; altered game/test/dependency inputs cannot use this exception.

For a failed Pages deployment following a complete full local receipt, an isolated correction to the CI-only `auditInputs.mjs` or `nationalUpgrade.mjs` can transfer full local checks to its direct child only with identical app artifact, complete local plan and host/configuration, and no other app or local test changes. The sole allowed changed baseline is the already-tested parent pushed to `origin/main`. CI executes the corrected `test:editions` or `test:upgrade` independently on the repaired commit. All normal log-hash, clean-tree and exact new receipt guards remain; partial or changed-artifact evidence is rejected.

The full plan runs nightly in eight independent shards, each with a fresh build. Every non-build gate is assigned exactly once, in addition to the prior legacy nightly and 16 national-history shards. Nightly runs are not local release receipts. Scope receipt identity now includes the baseline and required impact plan; changed baseline, candidate, environment, commands or dist invalidates evidence. No omitted test is represented as passing. For new regional/feature work, expand the classifier deliberately and retain conservative full fallback until its dependencies are reviewed.


Check scripts against the checked-out branch's `package.json`. Commands below are observed on public main 1.3.0, not asserted for every worktree.

| Change | Development checks |
|---|---|
| Markdown only | `git diff --check` and review links/commands; no game tests |
| UI or mobile layout | `npm run build`, relevant browser script(s); narrow viewport if affected |
| International match/qualification/calendar rules | Relevant child scripts from `test:engine` / `test:editions` and deterministic replay; widen for shared dependencies |
| Tactics | Relevant child script or `npm run test:tactics` |
| Save/archive/worker changes | Relevant save, worker, resume and upgrade tests; legacy saves if affected |
| Club / combined changes | Branch-local club/browser/integration scripts; inspect QA runner for exact command names |
| Performance | Build once; `npm run test:performance` or relevant child benchmark plus correctness checks |
| Candidate integration/release | Core + impact for classified patches; full for major/minor, shared or unknown changes; public package checks |

## Known commands
- Build: `npm run build`
- Engine: `npm run test:engine`; editions: `npm run test:editions`
- Browser: `npm run test:international:browser`; mobile smoke: `npm run test:mobile`
- Worker/upgrade: `npm run test:worker`, `npm run test:upgrade`, `npm run test:national:resume`
- Historical timelines/matrix: `npm run test:timelines`, `npm run test:timelines:browser`, `npm run test:national:matrix`
- Public package check: `npm run test:release` after building; not a substitute for full regression. Missing artwork rights-review documentation produces an advisory, not a failing exit; provenance hashes, package contents, required assets, performance budgets and private-build isolation remain hard checks.
- Use browser configuration from existing scripts (e.g. PLAYWRIGHT_MODULE and CHROME_BIN if required).

## Efficient execution
1. Establish exact base and scope. Reproduce failing tests before fixing if feasible.
2. Build once per unchanged code/configuration and reuse artifacts only when valid.
3. Capture lengthy output locally, e.g. `npm run test:engine > /tmp/footballsim-engine.log 2>&1`. Check exit status; summarize counts and inspect bounded failing sections (`tail -n 60` or focused search). Keep complete logs available.
4. Re-run affected tests after each code change; unrelated verified evidence is reusable only if commit/config/dependencies justify it.
5. Follow explicit QA instructions even if they exceed this minimum. Never replace full requested regression with smoke tests, weaken assertions or report unchecked cases as passing.

The Pages workflow always runs its build, release, browser and both-start club advance gates. On main pushes it compares against the last successful main deployment, not just the previous commit. Only allowlisted club/data/QA paths use the designated national audit (10 scenarios starting 2026–27, 48 annual seasons across five shards). National/shared/unclassified changes, missing/non-ancestor baselines, PRs and manual dispatches use the full 170-scenario, 9,379-season, 16-shard audit. Full history also runs nightly. On main, the full sweep may be reused from a successful scheduled run of the exact candidate SHA only when all 16 history shards and their full simulation steps passed; the designated 5-shard gate still runs. Missing or invalid evidence falls back to the full audit. Checkout steps time out after 10 minutes so a stalled runner can be retried without repeating successful jobs. Do not create a PR or push a deployment branch merely to test a small fix. Explicit approval is still required to deploy.

## 1.6.1 Americas depth activation

`node scripts/clubAmericas161.mjs` covers all eight newly playable divisions at both opening dates, through 2028, with save validation, opening-field counts and reciprocal movement checks. `node research/americas161/arg-bra/smoke.mjs` additionally checks the two distinct Argentine affiliation pools, CBF expansion, exact sporting qualifiers and split replay. July opening gaps defer the affected classification and exchanges. Representative feeders are database-only; closed Mexican/Colombian boundaries cannot generate promotion.

## 1.5.0 CONCACAF national competition

`node scripts/concacafNationsLeague.mjs` checks all 41 regional participants, published 2026/27 group fixtures, progression, 2027 and projected 2029 Gold Cup access, both 2026 starts to 2030, and save validation. Registered as `concacaf-nations-league` in the release plan. `node scripts/combinedWorkerProtocol.mjs` also verifies warm national advances and strict stale-revision rejection. Do not substitute these for the full shared/national release gates.

## R1 integrated QA

Use a clean worktree with installed dependencies, Bash, Python 3 (POSIX flock), Node, npm and local Chrome. Set PLAYWRIGHT_MODULE to the Playwright entry file and CHROME_BIN to the executable if the sibling QA installation and macOS defaults do not apply.

```bash
bash scripts/clubIntegratedBrowserQa.sh --only=qa-ports,public-package,combinedCalendarBrowser
bash scripts/clubIntegratedBrowserQa.sh                  # full plan, resume by default
bash scripts/clubIntegratedBrowserQa.sh --retry-failed   # same as --resume, includes missing checks
bash scripts/clubIntegratedBrowserQa.sh --fresh          # discard reuse for this run
bash scripts/clubIntegratedBrowserQa.sh --verify         # read-only release evidence check
node scripts/qaReceiptTest.mjs
node scripts/qaRunnerTest.mjs                           # isolated two-worktree regression
node scripts/qaParallelTest.mjs                         # isolated three-lane receipt regression
node scripts/qaPortTest.mjs                             # requires localhost
```

- Register checks and exact arguments in [qaPlan.mjs](scripts/qaPlan.mjs). Targeted runs always include build. Full runs require all 56 mandatory checks including national replay, UNL, club scoring, match dynamics and save compatibility, fixture coverage, federation rules, profiles, launcher and competition views. Keep game logic and test assertions in their owning suites.
- Each checkout has a kernel lock and latest-result index under sibling `qa-club-elo-table/`. Separate worktrees can run concurrently. Never remove the lock file. Each `browser-*/receipt.json` records candidate, Git tree (including scripts, source and data), commands, host, toolchain, module and configuration hashes, emitted tree, per-check status, exit, duration, log hash and reuse source. Environment values are hashed. Logs, screenshots and summary.txt stay in the run directory.
- Resume uses only the last attempt per check. A missing, interrupted, invalid or failed check reruns. A changed commit, config, dependency or worktree invalidates reuse, except a direct, single-parent QA-policy-only commit that strictly removes gates while leaving every retained command, game/test sources, configuration, worktree and dist hash unchanged. The new full receipt must verify on the new commit. No failure or interrupted gate can be carried as a pass. A missing or modified dist forces a build. Other passes can be reused if the rebuilt tree matches. Pre-R1 summaries do not qualify.
- Environment errors (e.g. EPERM), assertions and other test failures (including locator timeouts) all block release. Browser previews use bound loopback ports. The Norway dev server and optional COMBINED_QA_PORT fall forward on conflict. Route-only browser tests need no listener.
- Only with explicit release approval, add `--deploy` to a full run. The runner verifies the latest complete receipt, all logs, clean candidate and output again after fetching main, before push. Partial runs and --verify cannot deploy. These are local runner safeguards. GitHub Actions retains its separate checks.

### Optional legacy stress tests

The 11 retired commands are preserved in `optionalLegacyPlan` in `scripts/qaPlan.mjs` for manual targeted stress/debugging. Elo v4/v5 are archive-only; retain archive/export and v6/v7 quick replay, both v8 paths, scoring-save replays across all scoring versions, and current match dynamics. Older standalone scoring parity and long older Elo simulations are not routine release gates. Run their saved commands directly when investigating legacy engine behavior.

### 1.4.2 routine release QA
The 67-gate plan runs `stage5cPublic.mjs` and `timelineWorkerBrowser.mjs` once inside `international-browser`; use `npm run test:5c:public` or `npm run test:worker` for isolated development checks. The current selective-v9 simulation still runs through July 2030. Legacy selective-v4 runs through July 2028 for both starts, preserving the exact August 2026 clash regression, save round-trip and allocation/history checks. Full legacy selective-v4 through 2030 and the v7 24-seed balance suite run nightly (`node scripts/qaNightly.mjs` locally); the v6/v7 save replays remain required. The pre-existing optional stress suite remains manual. Localhost permission denial stops the runner with remaining gates unchecked; resume in the Mac terminal on the same clean checkout, without `--fresh`. Never remove the lock file or treat unchecked gates as passed.

### 1.5.0 club-update iteration

`bash scripts/clubIntegratedBrowserQa.sh --club-update` runs 69 of the current
86 checks using the existing partial-receipt runner. It includes the new
domestic/continental/rating paths, both-start combined and legacy-save coverage,
current V9 long-run checks, club desktop/mobile, shared national history,
worker and performance checks. The 17 deferred baseline/specialist checks
remain in the full plan; rerun one explicitly if its code changed. New gates
are included by default. On the exact same clean candidate and configuration,
the final full run can reuse valid focused pass receipts and run the missing
checks. This profile cannot deploy or produce a full release receipt.

Do not force the CI designated national-season matrix for 1.5.0: the
`combinedFixtureRecords.ts` optimization is used by national fixture dates
and timeline tasks, and the shared national session also changed. The existing
conservative scope classifier must remain in force. A future genuinely
club-only release can use the designated matrix when the last successful
deployment and changed paths qualify.
