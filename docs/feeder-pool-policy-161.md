# FootballSim 1.6.1 feeder pool policy

Apply this policy to new or reviewed national pyramid boundaries. The pool is a **runtime selection** of eligible candidates below the deepest playable level, not a deletion limit for the research database.

| Pyramid | Initial operational pool target (total across regional groups) |
| --- | ---: |
| Small | 6–10 |
| Medium | 10–20 |
| Large or multi-regional | 20–30 |

Exceed the target only where a verified promotion route needs additional candidates or regional slots. Document the route, minimum required count, and reason for the exception. Preserve existing verified records outside the operational subset. Do not research obscure clubs merely to reach a numerical target.

Select eligible clubs in this order:

1. Fallen giants/former top-flight clubs.
2. Historically significant clubs.
3. Recently relegated clubs.
4. Credible candidates with an established fanbase.
5. Required regional representation (mandatory route constraints take precedence over discretionary ranking).

Check dated membership, correct regional destination, senior/reserve status, and licence/admission conditions. A place in a source table is not by itself proof of admission eligibility. Keep ambiguous cases as evidence holds. Do not invent a club, region, licence, promotion path, rating or historical result.

## Runtime contract

- Use existing stable identities, ratings, reputation, artwork and venue records; no duplicate feeder identities or reinitialisation when a club changes division.
- Where a sporting route is supported, use the existing database-only pack and promotion exchange mechanism. This carries the actual relegated IDs into the lower field and removes promoted IDs from it; a pool is not an endlessly sampled static shortlist.
- Do not simulate feeder league fixtures or award titles. Preserve the existing distinction between seeded candidate selection and verified historical results.
- Respect regional and reserve restrictions and keep unresolved routes inactive. Do not force an artificial exchange to meet a pool size.
- Pool sizes are initial targets, not hard removal caps: retain relegated clubs even when a documented format reform alters the number of places.
- Validate both opening dates, membership disjointness, correct movement destinations, next-season identities and deterministic save/reload across at least two rollovers. Preserve existing saves that do not include the new field.

## Western activation

France and Spain must not exceed tier 4; Italy, Austria, Portugal and Netherlands target tier 4; Belgium targets tier 3. Germany remains unchanged by this workstream. Multi-regional lower boundaries use the 20–30 total starting target where feasible, not 20–30 clubs per region. Smaller operational boundaries may use the medium range where their promotion rules allow. No further playable level is created by this policy.
