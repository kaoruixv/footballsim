# FA Trophy and UEFA cup inventory

Private research for 1.5.0. Run `python3 research/west/cups/build.py --check` from the repository root. Omit the flag to rebuild both outputs.

## ENG.FATrophy

Use trophy.json with fa.json for evidence and scheduled dates. The accepted fields cover Steps 1–4 (English tiers 5–8) only. The FA Vase is excluded. Acceptance does not establish an appearance or prove future licensing. Reassess league movements and ground standards each year.

- January 1, 2026 — 336 accepted sides. Use the 16 published R4 pairs in draw order, home first. January 10 is the nominal round date. Do not infer played dates, results or earlier ties. Apply the default tie procedure below unless the FA confirms the final exception.
- July 1, 2026 — 336 accepted sides. The FA announced lists June 26. Tier 5 enters R3, tier 6 R2 and tier 7 Q3. Leave all 176 tier 8 assignments pending between preliminary and Q1. The draw announcement is dated July 3 despite the URL. Do not backfill it. The derived fieldSizes assume no withdrawals. Of 176 tier 8 entrants, 32 play the preliminary round and 144 enter Q1 directly. No team is assigned before the draw.

### Both editions

Follow the linked rulebooks in fa.json. Rules 4–5 exclude reserves and leave regionalization, exemptions and acceptance to the board. Offshore applications require annual review. Rules 8–10 and 28–29 provide single matches with the first named club hosting through the semi-finals unless a venue change is authorized. The FA selects the final venue. At 90 minutes a draw goes to penalties. Only the final can use two extra 15-minute periods, with both clubs agreeing, the FA notified within 48 hours after both semis finish and FA approval. Penalties follow if still level. Rule 15 limits players to one club per edition. Five bench places rise to seven in R3. Five players can come on, plus one in final extra time.

### Dated identity review

identities.json records the two FA allocation sources and the divisions checked against each dated West membership. The May allocations corroborate the accepted lists, subject to later changes. For AFC Whyteleafe the original allocation was conditional, so use the linked Isthmian playoff report. The Stanway report confirms promotion under the shorter name. Hartpury's two FA labels share one existing ID.

- 68 pairs have separate raw IDs for the same FA entrant. Keep membershipId for dated records and clubId for continuity, including the R4 draw. Use the January ID for joins. The four pre-existing redirects remain in ../continuity.json.
- King's Lynn Town and North Ferriby keep their current pack IDs with dated display corrections. Nuneaton Town uses its existing January membership ID for July continuity only. Its January feeder record provides identity evidence only and receives no Trophy entry. Do not attach defunct clubs' records, rights or artwork. No new feeder rows are introduced.
- The local aliases.json only matches labels within a dated field. Never use it as a global crosswalk. The importer should consume west.json continuityId and respect identityNote. Keep conflicting direct crests pending edition review.

## Other competitions

inventory.json indexes 55 associations by competition code. It combines baseline cup catalogue dates, the eight registry builders in registryRules.ts, and the research registry's proposal statuses and rule contracts. Look up proposalId and code in ../../FootballSim-UEFA-Competition-Registry.json for sources and unresolved rules. Catalogue presence alone does not establish sourced fixtures. Active-confirmed describes real-world status in that registry. Archive, suspended and conditional editions need separate checks. westLogoKind points to ../logos/manifest.json where available. Organizer marks are proxies.

regional.json adds targeted sources, including later evidence for discovery only. New codes are proposals. Germany's 21 regions under GER.StateCups require separate draws. Check boundaries, entry lists, reserve rules and national qualification before activation. The inventory is not an exhaustive register of local cups. No engine or artwork changes.
