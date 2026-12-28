# Identity and membership adjudication — 2026-12-28

Shared worktree: codex/150-database-cloud. No runtime changes or deployment.
This handoff supersedes older counts in README; use summary.json and handoff.csv
for current counts. The parallel database workstream's evidence and geography
indexes are included in the regenerated SQLite, with the private artwork
candidate catalogue kept separate from approved crest links.

## Subsequent evidence

The four Greek same-label pairs now carry independent 2025/26 district registrations.
Keep all eight competition keys separate. The association and group supply context for
the label. [Placement sources](greek-placements.json) corroborate Argolida, Arcadia,
Chania, Cyclades, Piraeus and Trikala fields. The 15 November Trikala round-eight report
corroborates the Pyrgos registration before January. A shared abbreviation remains insufficient for
matching a new transfer, logo or parent. The review queue is empty under the current exact-name check.

## Decisions

- All 15 original simultaneous league/feeder overlaps are resolved; raw reports
  remain in observation and the date-specific decision/source is recorded in
  membership_decision. No projected promotion is inferred as a dated fact.
- Seven explicit crosswalk links (Singapore, five Chinese club aliases and the Bhutan academy);
  source and stable raw keys retained. The Chinese 2026 calendar fields are
  retrospective membership, not opening-day proof.
- Four Danish documented reserve teams stay separate from first teams.
- Trostianets (Sumy and Volyn), Mosonmagyaróvár senior/II, and Næsby national/local
  teams are distinct; the latter two reserve eligibility remains under review.
  No additional artwork inheritance is authorized for these distinctions.
- Of 50 previous held raw IDs, 17 released; 33 were then excluded from start
  membership. Of these, 13 retired Portugal placements and 10 association
  registry exclusions (7 NMI, 3 ZAN) are intentional historical/registry
  exclusions, not unresolved duplicate identities.
- The following checkpoint released the last 10 Danish collision keys after matching
  DBU's simultaneous fields, senior assignments and documented squad transitions.
  [Danish evidence](denmark-squads.json) specifies each entry by start, competition
  and original ID. The two Holstebro squads both moved up in June 2026. Their former
  tier-five key changed squad. Use evidence_rows.club_id after squad_assignment
  for these placements. The identity table keeps the original key. Team status
  does not supply an automatic promotion right or permit crest reuse. The 23
  exclusions left in held are historical or registry records.
  The Bhutan academy continuity is established only for the Premier League team entry;
  development eligibility and player cohort continuity remain under review. Keep raw keys and source references; never infer player,
  promotion, rating or crest eligibility from a name match. The Greek pairs remain separate under the above review.

## Validation and downstream coordination

Build and validate before downstream import:
    python3 -B research/db150/build.py
    python3 -B research/db150/validate.py
    python3 -B research/db150/logos/validate.py
    python3 -B research/db150/logos/check_sources.py

Both regional artwork checks passed in disposable archives of exact artwork
revisions de5a97af (UEFA East) and d1458c3c (UEFA West), including the
R3-COMPETITION-AUDIT.csv, original competition catalogue, profiles, reserve
identities and crest files. Do not run those old regional checks against a
changed central public catalogue. The central artwork checks independently
verify assignments, source hashes, exact reviewed artwork and parent isolation.
Rights remain unverified; private candidate files are not runtime assignments.

I3/I5/Elo should read the consolidated SQLite identity and membership_decision,
identity_resolution, dated_membership, club_evidence, and private_candidates
views/tables as applicable. Keep the original stable raw IDs in saved-game
compatibility and retain existing activation/licensing constraints. The other
database workstream can continue adding evidence and private artwork without
reverting these adjudications. No simulation engine edits; no deployment.
