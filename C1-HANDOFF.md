# C1 → C2 · Club Mode Foundation

Local worktree `work/club-c1`, branch `codex/club-c1`, 4B base a63ce7f. No publication or merge into main.

C2 can keep its own modules under `src/engine/club/` or `src/club/engine/`. C1 owns `src/club/contract.ts`, the UI, data pipeline and persistence. C1 will adapt to C2 in `src/club/bridge.ts`. C2 should document its public entry point and any differences in C2-HANDOFF.md. No edits to each other's worktrees needed.

## Boundary

- Input is a list of C0.2 core JSON packs, unchanged C0 competition codes, season labels, club and result IDs. One common start, either 2026-01-01 or 2026-07-01 UTC before kickoff. C1 checks dates before passing packs. Estimates are separate. No historical reload on rollover.
- C2 initializes from packs, a uint32 seed and a map of competition code → 'background' | 'detailed'. Both levels keep identical competition operations. Only detailed leagues can receive optional player evidence.
- C2 owns serializable simulation state, including calendar, deterministic random state, fixtures and results, standings, promotion/relegation, qualification and completed seasons. No DOM, storage, clock or implicit randomness. C1 stores the whole engine snapshot per timeline, versioned separately from national saves.
- Commands cover simulation of a match by stable ID, editing a result (home and away goals), advance to a date and season progression. Return a new snapshot or fail without mutating the committed state. C1 passes current settings each command. A change of detail must never reset scores or random state.
- Read model per competition includes code, title, season, club names, fixtures (stable ID, date if known, home, away, optional score and source), standings (club, played, W/D/L, goals for/against, points, optional rank), and movement/qualification decisions. Missing tables stay unavailable. Use stable IDs independent of score, list ordering and timeline ID. Preserve counts=false.
