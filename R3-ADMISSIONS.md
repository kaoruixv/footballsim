# R3 · Feeder membership and promotion review

Engine and tests `c0098c990d55ad33afdadebc35467288a5301876` use selective-v7 for new saves. The [membership lists](src/engine/club/feederMembers.json) supply simulated entries only. No results, player records, historical licences for future seasons or new selectable packs were imported. [Contracts](R3-CONTRACTS.md) describe the R7/R8 fields.

## Romania

The FRF [2025/26 draw](https://www.frf.ro/competitii/a-fost-tras-la-sorti-programul-ligii-3-sezon-2025-2026/) and [2026/27 draw](https://www.frf.ro/recomandate/s-a-tras-la-sorti-programul-seriilor-din-superscore-liga-3-editia-2026-2027/) each link eight series PDFs. The first page of each supplies 12 names. January uses the first draw, July the second. Exclude the eight second teams in each list from senior admissions, plus [FCU 1948 Craiova](https://www.frf.ro/wp-content/uploads/2025/12/lista-de-sedinta-din-15.12.2025.pdf#page=4) and [Hidro Mecanica Șugag](https://www.frf.ro/wp-content/uploads/2026/03/04.03.2026-TABEL-SENIORI.pdf#page=2) for the 2025/26 cycle. These leave 86 and 88 candidates respectively. This is a conservative pool, not a certification that all senior clubs hold licences.

The adjacent pairs 1–2, 3–4, 5–6 and 7–8 each supply one place. The fifth comes from the four runners-up. Use seeded weighted selection to approximate the groups and a separate draw for the runners-up tournament. No Liga 3 games or tables are claimed. The losing Liga 2 survival finalist and the last two from each playout group leave. Recycle them into the vacated pool slots for future seasons. Geographic reassignment and licence changes remain provisional. An explicit admission batch takes precedence. Incomplete admission leaves the upper field intact. January has no Liga 2 opening results, so no exchange until the first completed simulation.

## Northern Ireland

The [operator’s inaugural list](https://www.thenafl.co.uk/ncl/) has 12 clubs. July uses all 12 when the Championship is played. January retains the ten clubs left after simulated expansion and adds Rosario YC and St James Swifts. That avoids imposing real-world promotions on a simulated table.

[NCL Bye-Laws C §§5.3, 6.1–6.9](https://www.thenafl.co.uk/docs/NAFL%20Bye%20Laws%20C%20-%20Season%2026%2027.pdf) specify 22 matches, a six/six split, full carry, ten more games and ranking by goal difference, goals, head-to-head points and head-to-head goal difference before lots. Highest eligible goes up. Second eligible plays Championship 15th. The [transition chart, p. 8](https://www.thenafl.co.uk/documents/ncl/1794587575330-f7935146-ncl-info-pack.pdf#page=8) agrees. These are more specific than the [earlier NIFL notice](https://www.nifootballleague.com/news/2026/may/championship-format-confirmed-for-202627-season/) naming 14th. The hosting order and two legs remain projected pending the NIFL match regulation. Apply eligibility exclusions. Record last place in 2026/27 without inventing a League One replacement. The operator schedules confirmation of the new divisions for March 2027. Future transition diagrams are guidance under §6.3, so subsequent years repeat the opening boundary provisionally.

## Wales

The [FAW pyramid decision](https://faw.cymru/news/faw-pyramid-regulations-confirmed-for-2025-26/) requires one departure and three Ardal arrivals per region during the January expansion. [Tier 2 decisions](https://faw.cymru/news/club-licensing-faw-mens-womens-tier-2-decisions-2026-27/) and [appeals](https://faw.cymru/?p=37098) identify nine northern and seventeen southern Tier 3 licensees. Use these as regional pools, with a seeded departure from the original membership. The six places represent four winners and two playoff places. No Ardal standings or individual playoff winners are asserted. This applies to the standard transition where 14 remain per region. Unbalanced geographic declarations, subsequent Ardal fields and licences require additional data.

## Promotion evidence for v7

See [v8 projections and German sources](R3-OBERLIGA.md) for the current implementation.

- **Armenia.** The [FFA winter classification](https://t.me/FootballFederationofArmenia/4112) and [round 16](https://t.me/FootballFederationofArmenia/4078) establish participation. The indexed professional regulations still cover 2025/26. The federation site restricted direct access. The 2026/27 licence pass-down, automatic promotion and playoff provisions remain unverified. July ARM.2 retains projected home and away R1 with no exchange.
- **Greece.** The [2 July board notice](https://www.sl2.gr/eidiseis/apofaseis-dioikitikoy-symboylioy-super-league-2-02072026-0) defers the proclamation to 15 July. The [decision](https://www.sl2.gr/eidiseis/apofaseis-synedriasis-dioikitikoy-symboylioy-15-7-2026-0) and [Panthrakikos announcement](https://panthrakikosfc.gr/apofaseis-dioikitikou-symvouliou-superbet-league-2/) confirm removal of playoff groups. Neither specifies the number promoted. [EPO’s earlier two-group decision](https://www.epo.gr/el/arthra/apofaseis-ektelestikis-epitropis-2i-synedriasi-2207) does not cover this single division. [ERT reports two](https://www.ertsports.gr/podosfairo/super-league-2/xoris-playoffs-kai-playouts-i-nea-sezon-sti-super-league-2-anevainoun-dyo-ypovivazontai-tesseris-omades/). Retain eligible champion only until the competition-specific quota, tie and B-team provisions are confirmed.
- **Germany.** The [DFB reform](https://www.dfb.de/news/faq-das-bedeutet-das-kompassmodell/) specifies 16 replacements. The [proposal, p. 21](https://assets.dfb.de/uploads/000/342/010/original_2026-12-04_Antragspaket_AO_DFB-Bundestag_18.12.2026.pdf#page=21) describes regional quotas. Neither provides a dated 2028/29 Oberliga field or approved geographic assignments. Retain the external batch contract. Four admissions per destination is an engine balancing requirement, not a quota per source region.

## Reproduction

Use the [branch handoff](STATUS.md) and [test commands](R3-CONTRACTS.md). Local evidence is in `../qa-r3/admissions/`. The 16 FRF PDFs, NAFL rules and chart, league list, and accessible Greek notices are research inputs only.
