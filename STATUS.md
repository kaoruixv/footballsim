# Current project status (short handoff)

## Public repository baseline
- Observed 2026-12-25: `main` at `3bb4dd7f1ee28022b2ba7aac6e848c81e01f4f11`, package/changelog version 1.3.0 (competition logos).
- Club data manifest: C0.18; Jan/Jul 2026 snapshots.
- This snapshot is not a claim of fresh QA, deployment verification or the status of unpushed worktrees. Confirm local HEAD and the user-designated baseline before starting.

## Workstreams
| Area | Handoff / source of truth |
|---|---|
| International / historical fixes | Current branch, relevant history and QA logs |
| Club season architecture and GUI | Current C6 worktrees and stage handoff; local changes must be explicitly confirmed |
| Shared performance | PERFORMANCE.md and benchmark evidence |
| Integration/release | TESTING.md, verified release candidate and its QA logs |

## Update on each completed task
Keep one current entry per workstream; replace stale entries instead of growing this file. Concurrent branches should maintain their own concise handoff if editing STATUS.md would conflict.

- Workstream / task:
- Base -> candidate commit and branch:
- Scope / reused components:
- Tests actually run (commands, results, relevant log location):
- Remaining blockers / next action:
- Deployment: not authorized unless explicitly requested; record actual state.

Older detailed material: PROJECT_STATE.md and existing stage handovers. Do not infer current branch status from old documentation.

## C6 browser QA · 2026-12-25

- codex/c66-browser-qa, b9d9a473 → 786b78e6. Guidelines 514dd999 already applied as 0aa2b817 (identical patch). Separate from the 67479be7 memory branch.
- Both shared-calendar checks now verify the unique current navigation page. Deferred national selection data and release checks documented in PERFORMANCE.md.
- Production build, test:release, profile, clubSeason, clubUi, test:timelines, nationalImports (2,580) and realRosters2030 (171) passed. Cold preview and concurrent loading smoke passed. Logs in work/qa-c66.
- Previous browser run browser-cqIo4u passed 8/11 suites. Candidate reruns blocked by loopback EPERM. Run bash work/qa-c66/run-browser.sh from the parent workspace to verify all suites. No publication.
