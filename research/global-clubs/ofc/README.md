# OFC regional staging data

Base 7d6f040e7082b99aa8d408fa73085753cd652aa0, R6 global-v1. Run
`python3 research/global-clubs/ofc/validate.py` from the repository root with assertions enabled.
The test rebuilds in check mode, verifies the base digest, applies the delta twice in memory and checks references. No runtime or snapshot is written.

- **delta.json** contains additive R6-shaped associations, sources, clubs, aliases and memberships. Match on the keys in validate.py and reject conflicting rows. Use the checked-in seed_id and club_id on subsequent renames. Reconcile the two NZ A-League entries with the AFC workstream before combining deltas. Do not register Australian guest South Melbourne under NZL.
- **context.json** contains prior R6 references, reserve parents, historical feeder outcomes, exceptions, rules, 2027 OFC groups, Vanuatu representatives, profiles and associate records. Resolve source IDs against delta plus the base. Keep both Hekari IDs for history. The club now reports one current identity for PSL and Pro League. Keep the Tuvalu and Kiribati records out of the nation registry pending support.
- **manifest.json** counts each edition and stage independently. Membership order has no ranking meaning. Scopes are limited to the listed editions, including withdrawn teams only in the separate exceptions history for the affected competition. Championship qualification and the following year's national entry are independent.
- **evidence.json** contains transcribed rosters and the source catalogue, including RSSSF author credits. Run build.py to regenerate after review. Names used to mint new IDs are frozen. References include secondary sources. Known-by dates are conservative availability bounds, never permission to backdate a final table. Context is retrospective and must stay out of seeded starts. No fixtures are supplied.

ClubElo observations come from the Oceania sidebar. Preserve displayed provisional markers and exclude ambiguous Hekari. No ratings were assigned to live clubs. Listed grounds are references only. The Pro League teams page identifies eight crest sources. OFC's club directory and Tahiti's federation directory are leads only. No image rights or asset copies are included.

## Remaining research

No verified direct second division for Solomon Islands or Papua New Guinea. Do not promote regional or cup entrants automatically. Vanuatu has the full national field and both Port Vila levels, with seven other regional representatives only. New Zealand's Nelson list is fixture-derived, and feeder admission under the 2027 transition needs confirmation. American Samoa uses the 2025 domestic table. Unverified eligibility stays unknown. Further cup rounds, venue assignments, crest permissions and ratings remain open.
