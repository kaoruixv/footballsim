# Combined full modes
Base: 90eb2e8e (private Elo v5 release, club strength hidden). Branch: codex/combined-full-modes.
- Both club catalogues share all entries; any UEFA selection starts all three European competitions and every supported domestic league/cup in background (explicit detailed choices preserved). New saves only: existing deterministic packs and seeds remain unchanged.
- Reused national App and its existing controls with a shared revisioned session. National competitions opens the full interface; National calendar retains chronological fixtures. National edits commit through combined worker, never standalone timeline storage. Year/fast-forward commands advance the shared clock; scenarios and independent rewind/import are intentionally not exposed in shared saves. Shared clock parks active tournaments before progressing.
- Existing domestic award logic handles eligible cup winners (including below top flight); Play all UEFA competitions uses a common finish selector across all three. Domestic feeders finish automatically on shared season progression; historical unknowns remain unresolved.
- Evidence will be recorded in STATUS.md after QA. No deployment approved.
