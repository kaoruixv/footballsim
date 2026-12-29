# Domestic competition audit · cb7956da

[Baseline inventory](audit.csv) covers every domestic host with a playable league or cup at the two starts. The 98 hosts include Liechtenstein, whose entrants play in Switzerland. Each row counts playable league packs, including regional divisions, and lists cup IDs. A blank category means no matching playable ID. Associations absent from a start have no row for it. The inventory includes conditional and opening-only editions, so catalogue presence alone does not establish a complete field, playable opening draw or rolling edition.

| 2026 start | Hosts | League packs | National | League cup | Supercup | Other | Domestic cups |
|---|---:|---:|---:|---:|---:|---:|---:|
| January | 92 | 351 | 70 | 10 | 21 | 4 | 105 |
| July | 90 | 267 | 68 | 10 | 18 | 5 | 101 |

The 18 international IDs per start are excluded. ENG.FA is the national cup. PER.Cup is the Copa de la Liga in southData.ts. RSA.MTN8, ARG.Trophy, USA.USLCup, ENG.EFLTrophy and July’s KOR.K34Championship are listed separately. The January-only ALG.Cup, GHA.Cup, EGY.Cup, EGY.LeagueCup, TAN.Supercup, EGY.Supercup and TUN.Supercup require new fields or edition rules to continue. A gap requires regional review before activation. A blank cell alone cannot establish that an event takes place.

## UEFA

The [registry](../FootballSim-UEFA-Competition-Registry.json) has 94 proposals, 45 marked active-confirmed. Both anchors already include ENG.EFLTrophy, FIN.LeagueCup, FRA.Supercup, IRL.PresidentsCup, ITA.Supercup, NED.Supercup, NIR.LeagueCup and POR.LeagueCup. That leaves **37** across 55 associations. The last column names every remaining ID by host. There are 21 supercups, 14 specialist cups, ISL.LeagueCupA and one qualification family, GER.StateCups. The 49 other proposals require separate evidence of activity. The 37 include competition families and lower-tier fields whose entrants and qualification links still require verification.

## Continental route review at baseline

| Region | Implemented route | Gaps and limits |
|---|---|---|
| UEFA | pathways.ts and access.ts consume national results, the English League Cup and Northern Ireland’s playoff route. | Liechtenstein is cup-only. Russia uses the suspension policy. Additional supercups have no generic UEFA slot. Spain’s federation competition and German state cups need upstream national cup entry logic. |
| CONMEBOL | southQualification.ts uses completed domestic cup and league editions for nine associations. | Brazil is outside southTop. The default south.ts scenario projects unavailable slots from league order. A Brazilian cup requires its own access rule, including eligible lower-tier winners. |
| CONCACAF | global/continental.ts validates USA.Cup and CAN.Cup in explicit plans, including settled finalists. | global/north.ts projects the places independently. USA.USLCup has no national cup route. |
| CAF | global/regional.ts and global/continental.ts review ALG, EGY and GHA national winners for CAF.cc. | The explicit plan checks the 2025–26 field. The projected plan uses the prior edition when available. Further national cups require an eligible, settled field before the cutoff. |
| AFC | global/regional.ts grants conditional KSA and KOR priority with league pass-down. | Other projected hosts lack an equivalent national winner check. settledCup requires a single-elimination bracket with exactly one fixture per eliminated club. |
| OFC | global/regional.ts uses the NZL.1 sporting champion for the amateur route. | OFC professional licensing is separate. No domestic knockout entitlement is inferred. |

## Reproduction

Run `node scripts/auditDomestic160.mjs --csv` from the checkout root to emit the current inventory. The script combines the opening index with generatedEntries(start,true) and applies the launcher’s hasFormat filter. Run `node scripts/auditDomestic160.mjs` to check the pinned inventory, league counts, unique IDs and registry reconciliation and print live additions and holds. The baseline uses the same inventory on cb7956da. Competition registration and edition simulation require separate tests.
