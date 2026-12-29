# Architecture entry points

Quick navigation map, observed on public main `3bb4dd7` (1.3.0). Check actual branch imports before assuming a newer/private branch is identical. This is an index, not a complete architecture specification.

| Area | Start here |
|---|---|
| International UI, orchestration | `src/App.tsx`, `src/components/`, `src/types.ts` |
| Temporal activation and T2/T3 interfaces | [TEMPORAL.md](TEMPORAL.md), `src/engine/temporal.ts` |
| Match/competition engine | `src/engine/simulator.ts`, `src/engine/worldBuilder.ts`, `src/engine/simulationContext.ts`, `src/engine/resultRules.ts`, `src/engine/matchChanges.ts` |
| Timeline commands, calendar, workers | `src/engine/timelineCommands.ts`, `src/engine/calendarAdvance.ts`, `src/engine/timelineClient.ts`, `src/engine/timelineTasks.ts` |
| Club entry and engine contract | `src/club/ClubApp.tsx`, `src/club/contract.ts`, `src/engine/club` (import path) |
| Club data, saves, shared simulation | `src/club/database`, `src/club/saves`, `src/club/combinedSaves`, `src/club/combinedClient` (import paths) |
| Workshop | `src/workshop/Entry.tsx`; deferred Workshop and TimelineRecords |
| Historical data and version | `src/data/`, `src/data/participation.ts`, `src/data/changelog.ts` |
| Club dataset/release | `src/club/release.json`, `club-data/c0-18/`, `vite.config.ts` |
| Tests and release gate | `package.json`, `scripts/`, `.github/workflows/deploy.yml` |

## Reuse before adding code
- International commands use a scoped deterministic simulation context. Keep command boundaries, random/identifier streams and reruns consistent.
- The international timeline worker queues requests; ClubApp uses deferred competition views, database/saves, combined and projection jobs. Preserve worker lifecycle, lazy loading and save compatibility.
- Club contract exposes engine command/score/settings types and the two 2026 catalogue snapshots. Reuse existing contracts rather than copying functions into UI.
- For match editing, qualify/recalculate with existing engine rules rather than maintaining independent UI-only state.
- On season-refactor branches, inspect the branch-specific C6 handoff/contract before relying on the public main calendar model.

Reference the older root handovers and PROJECT_STATE.md only for the specific stage or historical decision being changed.
