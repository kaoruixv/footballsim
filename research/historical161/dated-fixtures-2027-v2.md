# 2027 dated fixture supplement V2

Research input: the three Gemini CSV files copied into this folder. They contain 10,601 scheduled rows across 108 codes, 54 submitted finals, and 146 coverage audit entries; the raw files are evidence only, not runtime imports.

So far, independent source checks and stable-ID reconciliation permit **4,818 dated occurrences across 36 winter-season leagues**. Of these, 4,801 are dated January 1 onward (2,139 confirmed individual dates; 2,662 provisional dates), including 33 Jan 1 finals that remain unplayed on a Jan 1 opening. The other 17 occurrences predate Jan 1. All 50 submitted finals in playable leagues were checked: 36 supplemental scores (33 Jan 1, 3 Dec 31), 14 already in the historical result archive. Four AUS.1 results cannot be imported because no corresponding July 2026 playable pack exists.

- ENG.1–5, GER.1–3, SCO.1–4
- ESP.1–2, FRA.1–2, ITA.1–2, NED.1–2, POR.1–2
- AUT.1, BEL.1, DEN.1, GRE.1, TUR.1
- EGY.1, GHA.1, JPN.1, KSA.1–2, QAT.1, RSA.1, TUN.1, UAE.1

Source evidence: [normalized acceptance and holds](dated-fixtures-2027-v2-audit.json). Every new accepted row has independent source URL(s), stable IDs and its source CSV line (header = 1), or a separately sourced omitted fixture. The 24 V1 occurrences remain unchanged; their provenance is in the V1 handoff. No source row is automatically trusted based on its label alone.

Eleven submitted postponed rows without confirmed replacements remain held. Three source-backed missing fixtures conflict with existing archive pairings; don't overwrite the immutable historical archive. The incorrect reversed Ligue 1 fixture is independently held. Some claimed confirmed dates actually represent round windows: retain nominal dates as provisional, not confirmed. 1,078 January-onward matches have no independently verified matchday and use the published date as their round-action group, rather than invent a round. Engine clash resolution postpones a conflicting future booking deterministically and marks its new date provisional.

The remainder of the supplied schedule is not imported yet. This includes 3,542 rows for calendar-year 2027 seasons: the July 2026 save's rollover may create a different field, so real pairings must be verified against actual 2027 membership and stage before attaching them. Unsupported packs, unresolved team/phase mappings, incomplete source evidence and all unpublished fixtures remain held. Coverage report's unavailable leagues are evidence holds, not assumed schedules. Prioritize further European top divisions (including POL, CRO, RUS and SUI) and major calendar-year pyramids.

Runtime: V2 is a separate immutable pin for newly created V13 saves, active on Jan 1/2 dynamic starts anchored to July 2026. Persisted V1 and unpinned timelines replay without these changes. Jan 1 uses only scores before Jan 1; Jan 2 uses only scores before Jan 2. The 36 new score rows are separate from the schedule. No score is imported from an opening date onward. In incomplete editions lacking a complete template or sufficient known rounds, keep verified fixtures playable but defer classification and promotion/relegation rather than fabricate missing results or matches. Dated fixtures in an existing full template replace the matching slot.

QA: existing fixture-sync gate now includes V2. It checks all 36 league source cohorts, both opening dates, public and private result policies, exact/provisional flags, no same-day double bookings or future score leakage, date-group simulation, incomplete-history deferral, all 552 Championship pairings, and V1 replay. Full host browser/release-candidate QA remains outstanding; no deployment.
