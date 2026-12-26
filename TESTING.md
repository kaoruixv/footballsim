# Testing: choose the smallest sufficient gate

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
| Candidate integration/release | Full applicable desktop/mobile, engine, editions, upgrade and timeline suites; public package checks |

## Known commands
- Build: `npm run build`
- Engine: `npm run test:engine`; editions: `npm run test:editions`
- Browser: `npm run test:international:browser`; mobile smoke: `npm run test:mobile`
- Worker/upgrade: `npm run test:worker`, `npm run test:upgrade`, `npm run test:national:resume`
- Historical timelines/matrix: `npm run test:timelines`, `npm run test:timelines:browser`, `npm run test:national:matrix`
- Public package check: `npm run test:release` after building; not a substitute for full regression.
- Use browser configuration from existing scripts (e.g. PLAYWRIGHT_MODULE and CHROME_BIN if required).

## Efficient execution
1. Establish exact base and scope. Reproduce failing tests before fixing if feasible.
2. Build once per unchanged code/configuration and reuse artifacts only when valid.
3. Capture lengthy output locally, e.g. `npm run test:engine > /tmp/footballsim-engine.log 2>&1`. Check exit status; summarize counts and inspect bounded failing sections (`tail -n 60` or focused search). Keep complete logs available.
4. Re-run affected tests after each code change; unrelated verified evidence is reusable only if commit/config/dependencies justify it.
5. Follow explicit QA instructions even if they exceed this minimum. Never replace full requested regression with smoke tests, weaken assertions or report unchecked cases as passing.

The Pages workflow on main and codex/public-100-verified pushes and main pull requests includes a 16-shard season audit. Do not create a PR or push a deployment branch merely to test a small fix. Run full validation at the planned integration/release gate, with explicit deployment approval.

## Resumable integrated browser QA
- Run `bash scripts/clubIntegratedBrowserQa.sh` (or add `--deploy` only for an authorized release). Resume is automatic; `--resume` is an alias. `--fresh` forces every gate to run.
- A receipt is reusable only for the same commit, worktree, host/toolchain/test configuration and exact production artifact tree. Failed/missing gates run again. A newer failure overrides an older pass. Old receipts without metadata cannot be reused. If the build needs regenerating, prior non-build gates count only when the emitted tree is identical.
- Browser previews bind an OS-assigned port and navigate to the actual listener. The development server falls forward on a busy preferred port. Different worktrees can run independently; the same worktree is locked against concurrent QA. Per-run screenshots and provenance are in the QA logs.
- Receipt regression runs before the release checks; the added qa-ports gate tests concurrent preview bindings and dev-server fallback. An assertion or environment failure still blocks deployment.
