# OFC regional staging data

Base 7d6f040e7082b99aa8d408fa73085753cd652aa0, R6 global-v1. Run
`python3 research/global-clubs/ofc/validate.py` from the repository root with assertions enabled.
The test rebuilds in check mode, verifies the base digest, applies the delta twice in memory and checks references. No runtime or snapshot is written.

- **delta.json** contains additive R6-shaped associations, sources, clubs, aliases and memberships. Match on the keys in validate.py and reject conflicting rows. Use the checked-in seed_id and club_id on subsequent renames. Reconcile the two NZ A-League entries with the AFC workstream before combining deltas. Do not register Australian guest South Melbourne under NZL.
- **context.json** contains prior R6 references, reserve parents, historical feeder outcomes, exceptions, rules, 2027 OFC groups, Vanuatu representatives, profiles and associate records. Resolve source IDs against delta plus the base. Keep both Hekari IDs for history. The club now reports one current identity for PSL and Pro League. Keep the Tuvalu and Kiribati records out of the nation registry pending support.
- **manifest.json** counts each edition and stage independently. Membership order has no ranking meaning. Scopes are limited to the listed editions, including withdrawn teams only in the separate exceptions history for the affected competition. Championship qualification and the following year's national entry are independent.
- **evidence.json** contains transcribed rosters and the source catalogue, including RSSSF author credits. Run build.py to regenerate after review. Names used to mint new IDs are frozen. References include secondary sources. Known-by dates are conservative availability bounds, never permission to backdate a final table. Context is retrospective and must stay out of seeded starts. No fixtures are supplied.

ClubElo observations come from the Oceania sidebar. Preserve displayed provisional markers and exclude ambiguous Hekari. No ratings were assigned to live clubs. Listed grounds are references only. The Pro League teams page identifies eight crest sources. OFC's club directory and Tahiti's federation directory are leads only. See the separate artwork inventory below for licensed and public-domain candidates.

## 1.5.0 supplement

Run `python3 supplement.py` here to regenerate from supplement-input.json. The regional validator checks both layers. Import supplement.json after the base delta. Resolve sources against the union of both layers and R6. Keep the 47 new IDs fixed. Resolve AS Teva i Uta from existing_in_db150 and use integration_ids to reconcile Wellington Phoenix. Preserve original IDs for older references. Match supplemental entries on competition_id, edition and club_id, checking stage and provenance before merging overlaps such as the Port Vila opening cup and Tahiti Phase 2. Preserve the original stage-aware keys for the base.

The supplement adds 90 retrospective entries. Map role and local_tier explicitly during integration. Passing these entries through a default first-tier mapping would misclassify local competitions. Tanauta's next pool is unknown. target_options gives possible destinations. Only three promotions are confirmed here. Null outcomes are unknown. Auki and PNG local results provide club identities only. Tahiti Phase 2 covers four named teams. Cup fields are limited to the stated rounds.

Ground basis distinguishes match hosts from home grounds. Keep 69 additional observations as evidence. Preserve system and date on 50 additional rating observations. Keep FootballDatabase attribution and CC BY-SA 4.0 terms with its selected data. Review KA reuse separately. Do not assign these values as simulation Elo.

## Artwork

logo-manifest.json indexes 343 clubs and 61 competition codes. The audit combines the checkout with a frozen, hash-checked selection from the separate db150 catalogue at ac143c5f. Map its aus_aleague to aus_aleague_men. Keep the ten existing files in place. Four reserves point to existing parent assets. No redistribution grant was documented for those ten files. Other reserve links need badge and rights checks. Directory URLs are research leads only.

The assets directory contains five crest candidates and two archival marks. Keep manifest attribution, licence links, source URLs, changes and restrictions with each file. Commons classifications require local trademark and rights review before publication. Use Fiji's Digicel logo only for its matching sponsorship period. The 2011 Independence Cup image by Dutch Support Tuvalu was reduced for this collection and remains under [CC BY-SA 1.0](https://creativecommons.org/licenses/by-sa/1.0/). Neither archive mark fills a current competition slot.

logo-gaps.csv identifies unresolved IDs including holds. logo-coverage.csv groups them by association and band. Each club counts once per band it appeared in across editions. Do not sum bands for unique totals. Competition counts include historical codes requiring review, excluding the archive-only Tuvalu cup. The inventory covers staged competitions, without assuming every association runs a super cup.

## Remaining research

No verified direct second division for Solomon Islands or Papua New Guinea. Do not promote regional or cup entrants automatically. Vanuatu has the full national field and four Port Vila levels across the two files, with seven other regional representatives only. New Zealand's Nelson list is fixture-derived, and feeder admission under the 2027 transition needs confirmation. American Samoa uses the 2025 domestic table. Unverified eligibility stays unknown. Further cup rounds, venue assignments, crest permissions and ratings remain open.
