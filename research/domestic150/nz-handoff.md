# New Zealand 1.5.0 domestic handoff

Baseline: I3 156836f3, I1 88cf9287; exact NZ league membership ID/name/association tuples at both anchors were compared against I1 cloud 2365b0e7 (payload 2ec711ae), all equal. Regional research: OFC 629c9421. The A-League and OFC professional licence datasets are unchanged.

## Runtime coverage

| Competition | 2026 field | Status |
|---|---:|---|
| NZL.1 National League Championship | 11 from 32 candidates | Four Northern, three Central, two Southern senior clubs, two protected A-League reserve squads; single round and eligible top-two final |
| NZL.2.north / central / south | 12 / 10 / 10 | Background or detailed; 208 pre-July recorded scores (89/59/60) |
| NZL.3.north / central | 12 / 10 | Dated feeder pools |
| NZL.3.canterbury / otago / nelson | 10 / 9 / 6 | Dated feeder pools |
| NZL.Cup Chatham Cup | 72 candidate clubs / July 16 | July fourth-round published pairings; projected January/future draws |
| NZL.Transition | 3 | September weighted playoff for 2027 national place |

The 79 unique league IDs retain I1 identities. South Auckland Rangers is one additional cup-only identity using the existing OFC stable seed namespace; see newZealand.json for its seed and ID. Transfer its crosswalk to I1 at integration. No parent-club or senior A-League ID was rekeyed. Existing logo assets were not replaced; new aliases/ratings still need I1/I2 mapping and review.

Sources are embedded per field and per match in the generated JSON and TSV. Regenerate with `python3 research/domestic150/build_nz.py`; validate with `--check` and optionally `--compare path/to/latest/FootballSim-1.5.0.sqlite`. January registered fields are retrospective membership projections (announced after the start), not historical results. July scores derive from weekly reports. June table summaries disagree by one Auckland City goal scored and one Birkenhead goal conceded with the individual match records; individual scores are retained rather than inventing an adjustment. Match dates not supplied by source remain simulated.

## Transition and future rules

[2026 registration](https://www.nzfootball.co.nz/newsarticle/162811), [2027 announcement](https://www.nzfootball.co.nz/newsarticle/168426), [FAQ](https://www.nzfootball.co.nz/newsarticle/168440). The 2027 twelve-team double-round field requires weighted 2022–26 regional performance (10/15/20/25/30), protected reserves and three-team qualification playoff. Future outcomes are simulated from both anchors; the actual results published later in 2026 are not backdated. The actual 2027 membership is documented in [this December review](https://www.friendsoffootballnz.com/2026/12/16/new-look-mens-national-league-the-clubs-the-format-and-whats-next/). Full finals format and precise subsequent exchanges/licences are not verified. Pending final rules, the simulation uses top-two title final, one same-region national exchange, one Northern/Central feeder exchange, and a projected [2025 southern playoff pathway](https://www.friendsoffootballnz.com/2025/09/12/promotion-play-offs-to-decide-wholl-go-up-to-next-seasons-southern-league/) with eligible Mainland, Nelson and Otago contenders and geographic protection. Hold geography- or licensing-dependent placements rather than infer approvals. No 2026 feeder swap is invented amid the reform.

**1.5.0 release policy:** Keep the latest sourced competition format, carrying its confirmed components forward until superseded by dated evidence. For the genuinely new post-reform boundaries, retain the explicitly provisional, tested exchanges above rather than disabling future domestic seasons. Missing future regulations are not a release blocker; review and update them when published. Professional licensing and historical membership evidence remain separate requirements.

The [Chatham Cup](https://www.nzfootball.co.nz/COMPETITIONS/Football/delivereasy-chatham-cup) accepts over 120 entrants; only the available 72 candidates are simulated at the January start and future seasons. July uses the published [June draw](https://www.nzfootball.co.nz/newsarticle/166980), omitting unsourced earlier rounds and projecting dates within the round windows. No current reinstatement of the men's national Charity Cup was verified, so no super cup was invented. Regional minor cups and women's competitions are outside this implementation.

## I5 integration

The domestic champion's movement ledger targets OFC.cl, never OFC.pro. Integration branch `codex/150-domestic-ofc-i5` contains the I5 runtime overlay from verified debb66d1 (d0347f42), NZ dynamic championship access patch/test (cffd016d) and final feeder port (aaf39753). Cherry-pick cffd016d into the combined I3/I5 integration; it validates the played national title, annual cutoff, movement, stable registration, association and reserve exclusion instead of requiring the candidate pack and national edition to have identical membership counts. Professional roster/access remains independently licensed. No future professional licences are inferred. The standalone I5 branch is unchanged.

PASS: both anchors through 2028 incl. transition, feeder exchanges, cup, historical matches and save replay (`node scripts/clubDomesticNZ.mjs`); existing expansion/regional/table QA; TypeScript and production build (existing chunk advisory). Overlay `node scripts/clubDomesticNZI5.mjs` PASS both anchors through 2029 with three annual amateur qualification slots from actual simulated titles and 2027 professional 8-team field, JSON save/replay; 2028+ professional fields remain deferred. Browser expectations updated but browser/full release QA not executed. No deployment.
