# Worldwide calibration results

Game revision `21ad5ee5deb3e2d9b3d8f83a853ce0154d70578f` · benchmark 2.

The forecast covers 90 minutes. World Cup extra-time flags establish a regulation draw. Other ledgers supply recorded scores that may include extra time. Goal comparisons exclude known extra-time scores, knockouts and 1954 World Cup groups.

Each decade uses earlier training dates only. Repeated runs on these same test decades are regression checks. Reserve new dates or competitions for independent tuning decisions.

Classic · records through 2025-12-24 · Node v26.15.0 · darwin arm64 · LCG v1, seed (row index + 7) × 2654435761.

SHA-256 checksums for reproducibility

- scripts/fixtures/calibration-world.jsonl `dc9376d3e680481efe275dd61cfaca9372443c3229c3217a2b9c132a45a9a8a5`
- src/data/elo_history.csv `05a6b1920ca000616fa2685ebe29d09416d4ba79fbf9388e2714cbf8147974d5`
- src/data/player_database.csv `65208bbb4e702132613b4c32832d7aaa006f22097edb7af431a57fd2ce459c9e`
- src/data/historical/worldCupSquadPlayers.csv `a5f8039ae0c9a623e05c4504b28f8cf5f83d2c5907f765703c7f4bb73930612c`
- src/data/historical/extraSquadPlayers.csv `942d98bc23cb86056e6f778776b59463ff83718f94bc44a6cfe069cfc03558bc`
- src/data/historical/playerEvidence.json `f05d4b0fd47b2774595a11badec2931666ff6e3fbc857b8839de3cce8370f68a`
- src/data/modernGrounds.json `a62e3b750d866e95f6e4722ce1b8cecd97f959bc791a0ab958fbf4a61474c777`
- src/data/stadiums.ts `a1ffce454d4f2467ef9b384f311f10e6fad52263017c0692b282e050aac57dad`
- src/engine/simulator.ts `0f7bd9a42fe44285ceba4aa32cfac7645f121cec536a3f2360bd8b6a78ccf747`
- src/engine/squads.ts `1fd95cc3654bd796ad10f8907a317bf2961b3b1d2878333effd034dee61d97e8`
- scripts/prepare-world-calibration.py `3d7ded67e6149529603eaa933c3ea32715a5bacf16b9c0363ac96fc974759526`
- package-lock.json `fdbb90fafdfb5b5bd89ed1cfc06b00308b89e7dea325bb8303d6e8c1ef4cf95e`
- scripts/calibrate-world.mjs `f4712fdf61610e886e82ec4fe7778d07522fef40b3c8ab0ddbe1d61d874b63fc`

6514 test fixtures, 214 teams, 96 runs per fixture and setting (1,250,688 simulations). 3856 fixtures have a host-city stadium match.

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| All | 6514 | 0.552 | 0.549 | 0.545 | 0.229 / 0.212 | 2.897 / 2.839 |
| 1920s | 117 | 0.754 | 0.772 | 0.676 | 0.231 / 0.162 | 3.521 / 3.432 |
| 1930s | 191 | 0.490 | 0.473 | 0.528 | 0.136 / 0.194 | 4.163 / 3.216 |
| 1940s | 155 | 0.570 | 0.578 | 0.546 | 0.168 / 0.176 | 4.284 / 3.294 |
| 1950s | 438 | 0.579 | 0.582 | 0.560 | 0.153 / 0.184 | 3.948 / 3.277 |
| 1960s | 551 | 0.563 | 0.553 | 0.556 | 0.223 / 0.212 | 3.236 / 2.865 |
| 1970s | 652 | 0.571 | 0.560 | 0.550 | 0.236 / 0.207 | 2.734 / 2.881 |
| 1980s | 733 | 0.586 | 0.576 | 0.570 | 0.271 / 0.209 | 2.525 / 2.808 |
| 1990s | 894 | 0.548 | 0.547 | 0.542 | 0.252 / 0.220 | 2.694 / 2.768 |
| 2000s | 980 | 0.541 | 0.537 | 0.535 | 0.233 / 0.219 | 2.784 / 2.763 |
| 2010s | 981 | 0.557 | 0.556 | 0.556 | 0.245 / 0.227 | 2.594 / 2.675 |
| 2020s | 822 | 0.479 | 0.483 | 0.492 | 0.213 / 0.219 | 2.702 / 2.703 |

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| AFC | 1185 | 0.533 | 0.536 | 0.535 | 0.230 / 0.207 | 2.969 / 2.823 |
| CAF | 1098 | 0.590 | 0.585 | 0.572 | 0.257 / 0.219 | 2.713 / 2.752 |
| CONCACAF | 974 | 0.591 | 0.580 | 0.572 | 0.241 / 0.216 | 2.780 / 2.799 |
| CONMEBOL | 995 | 0.517 | 0.512 | 0.522 | 0.218 / 0.211 | 2.777 / 2.856 |
| OFC | 503 | 0.550 | 0.557 | 0.538 | 0.189 / 0.198 | 3.525 / 2.925 |
| UEFA | 1759 | 0.541 | 0.536 | 0.536 | 0.221 / 0.214 | 2.911 / 2.896 |

## Match category

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| Continental qualifier | 764 | 0.486 | 0.476 | 0.474 | 0.186 / 0.196 | 2.979 / 2.938 |
| Final tournament opener | 599 | 0.528 | 0.533 | 0.534 | 0.242 / 0.224 | 2.788 / 2.728 |
| Friendly | 2844 | 0.603 | 0.601 | 0.584 | 0.239 / 0.214 | 2.871 / 2.816 |
| Regional league | 127 | 0.606 | 0.620 | 0.614 | 0.236 / 0.228 | 2.945 / 2.935 |
| World Cup group | 718 | 0.571 | 0.577 | 0.576 | 0.245 / 0.235 | 2.629 / 2.714 |
| World Cup knockout | 246 | 0.577 | 0.571 | 0.600 | 0.285 / 0.246 | — |
| World qualifier | 1216 | 0.465 | 0.453 | 0.468 | 0.203 / 0.191 | 3.107 / 2.946 |

## Competition identity

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| AFCON | 306 | 0.565 | 0.562 | 0.544 | 0.245 / 0.215 | 2.493 / 2.738 |
| AFF_CUP | 13 | 0.458 | 0.437 | 0.436 | 0.231 / 0.240 | 3.154 / 2.860 |
| ARAB_CUP | 24 | 0.396 | 0.422 | 0.428 | 0.208 / 0.203 | 3.167 / 2.804 |
| ASIAN_CUP | 295 | 0.479 | 0.485 | 0.481 | 0.210 / 0.196 | 3.017 / 2.889 |
| BRITISH_HOME | 127 | 0.606 | 0.620 | 0.614 | 0.236 / 0.228 | 2.945 / 2.935 |
| CONFED_CUP | 32 | 0.354 | 0.361 | 0.413 | 0.125 / 0.216 | 3.469 / 2.696 |
| COPA_AMERICA | 164 | 0.510 | 0.510 | 0.508 | 0.213 / 0.213 | 3.226 / 2.883 |
| COSAFA_CUP | 12 | 0.686 | 0.707 | 0.658 | 0.333 / 0.237 | 2.167 / 2.764 |
| EAFF_CUP | 1 | 0.286 | 0.389 | 0.262 | 0.000 / 0.272 | 4.000 / 2.469 |
| EUROS | 288 | 0.479 | 0.470 | 0.477 | 0.205 / 0.204 | 2.653 / 2.969 |
| FRIENDLY | 2844 | 0.603 | 0.601 | 0.584 | 0.239 / 0.214 | 2.871 / 2.816 |
| GOLD_CUP | 179 | 0.544 | 0.534 | 0.535 | 0.196 / 0.213 | 3.000 / 2.775 |
| OFC_CUP | 49 | 0.382 | 0.355 | 0.400 | 0.102 / 0.225 | 4.184 / 2.808 |
| WORLD_CUP | 2180 | 0.513 | 0.507 | 0.519 | 0.226 / 0.212 | 2.933 / 2.862 |

## Regulation evidence

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| Draw inferred, goals unavailable | 73 | 0.881 | 0.903 | 0.888 | 1.000 / 0.264 | — |
| Recorded score, regulation unverified | 5550 | 0.549 | 0.544 | 0.539 | 0.224 / 0.208 | 2.930 / 2.854 |
| Score available | 891 | 0.547 | 0.549 | 0.557 | 0.194 / 0.235 | 2.629 / 2.714 |

## Model preset by match category and stage

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| Continental qualifier · AFCON / QUAL | 169 | 0.559 | 0.547 | 0.521 | 0.219 / 0.209 | 2.503 / 2.784 |
| Continental qualifier · AFF_CUP / QUAL | 13 | 0.458 | 0.437 | 0.436 | 0.231 / 0.240 | 3.154 / 2.860 |
| Continental qualifier · ARAB_CUP / QUAL | 24 | 0.396 | 0.422 | 0.428 | 0.208 / 0.203 | 3.167 / 2.804 |
| Continental qualifier · ASIAN_CUP / QUAL | 218 | 0.441 | 0.440 | 0.441 | 0.170 / 0.184 | 3.170 / 2.978 |
| Continental qualifier · COPA_AMERICA / QUAL | 8 | 0.415 | 0.375 | 0.453 | 0.250 / 0.227 | 3.250 / 2.760 |
| Continental qualifier · COSAFA_CUP / QUAL | 12 | 0.686 | 0.707 | 0.658 | 0.333 / 0.237 | 2.167 / 2.764 |
| Continental qualifier · EAFF_CUP / QUAL | 1 | 0.286 | 0.389 | 0.262 | 0.000 / 0.272 | 4.000 / 2.469 |
| Continental qualifier · EUROS / QUAL | 197 | 0.425 | 0.411 | 0.415 | 0.162 / 0.179 | 2.904 / 3.144 |
| Continental qualifier · GOLD_CUP / QUAL | 97 | 0.598 | 0.580 | 0.585 | 0.216 / 0.206 | 3.000 / 2.849 |
| Continental qualifier · OFC_CUP / QUAL | 25 | 0.457 | 0.423 | 0.474 | 0.040 / 0.251 | 5.040 / 2.666 |
| Final tournament opener · AFCON / GROUP | 137 | 0.574 | 0.581 | 0.573 | 0.277 / 0.222 | 2.482 / 2.681 |
| Final tournament opener · ASIAN_CUP / GROUP | 77 | 0.589 | 0.613 | 0.593 | 0.325 / 0.228 | 2.584 / 2.636 |
| Final tournament opener · CONFED_CUP / GROUP | 32 | 0.354 | 0.361 | 0.413 | 0.125 / 0.216 | 3.469 / 2.696 |
| Final tournament opener · COPA_AMERICA / GROUP | 156 | 0.515 | 0.517 | 0.511 | 0.212 / 0.212 | 3.224 / 2.889 |
| Final tournament opener · EUROS / GROUP | 91 | 0.595 | 0.598 | 0.611 | 0.297 / 0.257 | 2.110 / 2.590 |
| Final tournament opener · GOLD_CUP / GROUP | 82 | 0.479 | 0.479 | 0.477 | 0.171 / 0.220 | 3.000 / 2.688 |
| Final tournament opener · OFC_CUP / GROUP | 24 | 0.303 | 0.284 | 0.323 | 0.167 / 0.198 | 3.292 / 2.957 |
| Friendly · WORLD_CUP / GROUP | 2844 | 0.603 | 0.601 | 0.584 | 0.239 / 0.214 | 2.871 / 2.816 |
| Regional league · BRITISH_HOME / GROUP | 127 | 0.606 | 0.620 | 0.614 | 0.236 / 0.228 | 2.945 / 2.935 |
| World Cup group · WORLD_CUP / GROUP | 718 | 0.571 | 0.577 | 0.576 | 0.245 / 0.235 | 2.629 / 2.714 |
| World Cup knockout · WORLD_CUP / FINAL | 21 | 0.658 | 0.628 | 0.660 | 0.381 / 0.268 | — |
| World Cup knockout · WORLD_CUP / QF | 70 | 0.595 | 0.604 | 0.608 | 0.286 / 0.250 | — |
| World Cup knockout · WORLD_CUP / R16 | 97 | 0.558 | 0.551 | 0.593 | 0.330 / 0.233 | — |
| World Cup knockout · WORLD_CUP / SF | 38 | 0.472 | 0.478 | 0.550 | 0.237 / 0.254 | — |
| World Cup knockout · WORLD_CUP / THIRD | 20 | 0.718 | 0.674 | 0.639 | 0.050 / 0.255 | — |
| World qualifier · WORLD_CUP / QUAL | 1216 | 0.465 | 0.453 | 0.468 | 0.203 / 0.191 | 3.107 / 2.946 |

## Legacy model presets

The WORLD_CUP preset includes friendlies, qualifiers and finals. Friendlies use the group match model. Only this table uses simulated final goal totals and includes the 1958 Northern Ireland–Czechoslovakia extra-time score, preserving the original comparison.

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| AFCON | 306 | 0.565 | 0.562 | 0.544 | 0.245 / 0.215 | 2.493 / 2.738 |
| AFF_CUP | 13 | 0.458 | 0.437 | 0.436 | 0.231 / 0.240 | 3.154 / 2.860 |
| ARAB_CUP | 24 | 0.396 | 0.422 | 0.428 | 0.208 / 0.203 | 3.167 / 2.804 |
| ASIAN_CUP | 295 | 0.479 | 0.485 | 0.481 | 0.210 / 0.196 | 3.017 / 2.889 |
| BRITISH_HOME | 127 | 0.606 | 0.620 | 0.614 | 0.236 / 0.228 | 2.945 / 2.935 |
| CONFED_CUP | 32 | 0.354 | 0.361 | 0.413 | 0.125 / 0.216 | 3.469 / 2.696 |
| COPA_AMERICA | 164 | 0.510 | 0.510 | 0.508 | 0.213 / 0.213 | 3.226 / 2.883 |
| COSAFA_CUP | 12 | 0.686 | 0.707 | 0.658 | 0.333 / 0.237 | 2.167 / 2.764 |
| EAFF_CUP | 1 | 0.286 | 0.389 | 0.262 | 0.000 / 0.272 | 4.000 / 2.469 |
| EUROS | 288 | 0.479 | 0.470 | 0.477 | 0.205 / 0.204 | 2.653 / 2.969 |
| GOLD_CUP | 179 | 0.544 | 0.534 | 0.535 | 0.196 / 0.213 | 3.000 / 2.775 |
| OFC_CUP | 49 | 0.382 | 0.355 | 0.400 | 0.102 / 0.225 | 4.184 / 2.808 |
| WORLD_CUP | 5024 | 0.564 | 0.560 | 0.556 | 0.233 / 0.213 | 2.896 / 2.835 |

## Venue and strength

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| Host is a participant | 3626 | 0.550 | 0.542 | 0.537 | 0.224 / 0.203 | 2.974 / 2.888 |
| Neutral | 2888 | 0.555 | 0.558 | 0.556 | 0.234 / 0.223 | 2.793 / 2.773 |
| Cross-region | 2162 | 0.572 | 0.575 | 0.568 | 0.246 / 0.218 | 2.758 / 2.772 |
| Same region | 4352 | 0.542 | 0.536 | 0.534 | 0.220 / 0.209 | 2.963 / 2.871 |
| Elo gap 100–299 | 2840 | 0.548 | 0.546 | 0.543 | 0.232 / 0.217 | 2.833 / 2.724 |
| Elo gap 300+ | 1212 | 0.409 | 0.398 | 0.378 | 0.149 / 0.089 | 3.608 / 3.361 |
| Elo gap under 100 | 2462 | 0.627 | 0.627 | 0.631 | 0.264 / 0.268 | 2.601 / 2.702 |

Host win rates (actual / engine / stronger / Elo) · 0.518 / 0.465 / 0.521 / 0.509.

stronger minus engine Brier, paired calendar-year bootstrap 95% interval of -0.007 to 0.000.

elo minus engine Brier, paired calendar-year bootstrap 95% interval of -0.013 to -0.001.
