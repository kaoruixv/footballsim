# Club points deductions • 27 December 2026

This is a partial sanctions audit for the January and July 2026 openings. The scope is league points, including combined sanctions that also affect goals. A blank or unresolved case is not clearance. Neither an end-of-season table nor a date of misconduct establishes what was known at an earlier start.

## Current leagues

[Core inventory](core.tsv) covers 240 January and 184 July league packs. Three January clubs already had dated entries. Southampton was already in the July loader. The [opening supplement](../../src/club/openingDeductions.json) includes Southampton and 26 more club-season adjustments (20 January, six July). It records individual decisions and source links. The total across both openings is 30 club-season adjustments, including Edinburgh City in two seasons.

The loader applies the supplement once to matching start, edition, competition and club IDs. For clubs with multiple sanctions the dated deltas add. It updates the preview and feeds the existing simulation ledger. It leaves raw C0.18 packs, older fixture revisions and running simulations unchanged. Do not replay this ledger against saves. A January career does not automatically inherit real-world decisions made later. The separate January and July snapshots can differ.

Ten affected January clubs have membership only. Their sanctions are shown as notices while opening standings remain unknown. No inferred match results or forced relegations. Known-by dates are publication or decision bounds, sometimes later than the original event. Scottish carryovers use the SPFL insolvency rules. The administrative derby result for Hapoel Tel Aviv was already in the fixture data. No second result was added.

## Expansion

[Inputs](inputs.json) identifies the eight regional source files by local HEAD and content hash. Hashes identify the actual files, including in-progress changes. [Regional inventory](regional.tsv) counts 27,536 membership rows across 2,178 competition, edition and group combinations. It includes historical and feeder entries and overlaps with core. Counts are not unique clubs or independent confirmations.

[Expansion ledger](expansion.json) contains 24 decisions for 23 club identities. Twenty are staged for the regional importers. No expansion record has been applied to simulation. Match by region, competition, edition, group and club. Check the actual membership date and the known-by date before admission. Western Europe uses a snapshot key in the edition field. Never apply both a core and an expansion record for the same decision.

- China has 13 affected clubs. Meizhou Hakka has separate January and May decisions totalling −9 for July. Ningbo uses its existing expansion ID.
- Victoria has two preseason adjustments. Exclude the overturned Heidelberg sanction and the suspended portion of Preston’s penalty. The subsequent activation falls after July.
- UTC and Cerro require stage-specific treatment and confirmation of aggregate carry. Kano Pillars requires a coupled three-goal adjustment. Horizon Patho has a reported five-point penalty in the halfway standings, but its decision date remains unverified.
- [Exclusions and timing](holds.json) records selected reversals, later rulings and incomplete cases. It is not a schedule of automatic future sanctions.

## Outstanding research

[Discovery log](screen.tsv) contains 564 unique season and archive URLs including regional source lists and additional searches. Two passes of keyword screening flagged 114 pages. 46 were unavailable. Counts describe candidate lines in bounded search output, including false positives, bonuses, carry rules, past seasons and repeated tables. The scan is not a full reading or a one-to-one source check for every regional group. Direct federation, club and news checks are linked in the ledgers.

Priority checks before further imports include the timing of 07 Vestur II and NSÍ III penalties, Vevey-Sports, Erith Town, Mousehole, Stockton Town, further French lower divisions, Serie D, Turkish lower tiers and Canadian forfeits. Confirm local decisions in AFC West, Central America, Africa and Oceania, including competitions with no dated public table. Resolve appeals, licensing and exclusions separately. Do not convert void matches, ordinary forfeits, suspension threats or split rounding into additional point penalties.

Run `python3 research/deductions/verify.py` offline. Use `--siblings` to verify hashes and stable IDs with all eight worktrees present. Refresh changed inputs and recheck joins before integration. Run `node scripts/clubOpeningFixtures.mjs` for actual opening and preview reconciliation and `node scripts/clubTableInsights.mjs` for date and ranking checks.
