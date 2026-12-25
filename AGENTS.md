# FootballSim agent instructions

## Safety and scope
- Work on the requested branch or a dedicated worktree. Check Git status and HEAD first; never discard other work.
- Do not deploy, push to `main`, merge, or publish without explicit approval for the current release. This supersedes the earlier automatic publishing instruction. When deployment is requested, publish only the verified release and verify GitHub Pages.
- Preserve saves, seeded simulation outcomes, sourced historical records and release/version discipline. Never fill historical unknowns with invented fixtures or players.

## Efficient development
- Read [STATUS.md](STATUS.md) first. Read only the relevant sections of [ARCHITECTURE.md](ARCHITECTURE.md), [TESTING.md](TESTING.md) or [PERFORMANCE.md](PERFORMANCE.md) as needed. Older handovers and PROJECT_STATE.md are historical references, not mandatory reading.
- Confirm the requested baseline and workstream; inspect locally available branch refs and recent relevant changes before building anything that might already exist. Do not search every branch indiscriminately.
- Use `git diff --stat`, `git ls-files`, `rg -l` and bounded `rg -n`/line-range reads. Avoid dumping full source trees, generated/snapshot data, large logs or unchanged files. Search for specific symbols and inspect callers/contracts before editing.
- Reuse existing engine, UI, save and test helpers; do not rewrite working systems or duplicate another workstream. Batch related fixes when they touch the same code.
- Profile before performance changes; record reproducible before/after results in PERFORMANCE.md. Time, heap/peak memory, and determinism are separate metrics.
- Follow TESTING.md: targeted tests while iterating; full QA at integration/release or whenever explicitly requested/risk requires it. Keep successful output in local logs; read only the failure context or summary. Never weaken tests, skip a required gate, or claim an unrun test passed.
- Reuse prior test evidence only when its exact commit/configuration and unaffected dependencies are known. Re-run impacted checks after fixes; do not repeat identical expensive checks without a reason.
- Keep progress and final reports short: what changed, evidence, commit/branch, remaining blockers. Do not echo whole logs or diffs.
- Before handing off, update STATUS.md (or the appropriate branch handoff linked there) with verified commit, changed scope, test results, next step and outstanding dependencies. Avoid speculative progress claims. Keep documentation concise; archive old details rather than continually appending.
