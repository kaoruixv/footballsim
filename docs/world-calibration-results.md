# Worldwide calibration results

Classic · records through 2025-12-24 · Node v26.15.0 · darwin arm64 · LCG v1, seed (row index + 7) × 2654435761.

SHA-256 checksums for reproducibility

- scripts/fixtures/calibration-world.jsonl `0f34b699bcc67d9be656e0730e83d43563487ef05c72e3fed28d509dda96e4e7`
- src/data/elo_history.csv `88352666c371ce4ae049d9eac8ef9f3958a62f6876fe9dfeb0d1b808db60d958`
- src/data/player_database.csv `65208bbb4e702132613b4c32832d7aaa006f22097edb7af431a57fd2ce459c9e`
- src/data/historical/worldCupSquadPlayers.csv `a5f8039ae0c9a623e05c4504b28f8cf5f83d2c5907f765703c7f4bb73930612c`
- src/data/historical/extraSquadPlayers.csv `942d98bc23cb86056e6f778776b59463ff83718f94bc44a6cfe069cfc03558bc`
- src/data/historical/playerEvidence.json `f05d4b0fd47b2774595a11badec2931666ff6e3fbc857b8839de3cce8370f68a`
- src/data/modernGrounds.json `a62e3b750d866e95f6e4722ce1b8cecd97f959bc791a0ab958fbf4a61474c777`
- src/data/stadiums.ts `a1ffce454d4f2467ef9b384f311f10e6fad52263017c0692b282e050aac57dad`
- package-lock.json `fdbb90fafdfb5b5bd89ed1cfc06b00308b89e7dea325bb8303d6e8c1ef4cf95e`
- scripts/calibrate-world.mjs `d2319f38013ab3de8ece9662507d2f5782e460ffdf5730b45c979f9db34d7bc4`

6514 test fixtures, 214 teams, 96 runs per fixture and setting (1,250,688 simulations). 3856 fixtures have a host-city stadium match.

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| All | 6514 | 0.552 | 0.549 | 0.545 | 0.229 / 0.212 | 2.897 / 2.839 |
| 1920s | 117 | 0.754 | 0.772 | 0.676 | 0.231 / 0.162 | 3.521 / 3.432 |
| 1930s | 191 | 0.490 | 0.473 | 0.528 | 0.136 / 0.194 | 4.163 / 3.216 |
| 1940s | 155 | 0.570 | 0.578 | 0.546 | 0.168 / 0.176 | 4.284 / 3.294 |
| 1950s | 438 | 0.579 | 0.582 | 0.560 | 0.153 / 0.184 | 3.946 / 3.285 |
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
| CAF | 1098 | 0.590 | 0.585 | 0.572 | 0.257 / 0.219 | 2.713 / 2.753 |
| CONCACAF | 974 | 0.591 | 0.580 | 0.572 | 0.241 / 0.216 | 2.780 / 2.800 |
| CONMEBOL | 995 | 0.517 | 0.512 | 0.522 | 0.218 / 0.211 | 2.777 / 2.857 |
| OFC | 503 | 0.550 | 0.557 | 0.538 | 0.189 / 0.198 | 3.525 / 2.925 |
| UEFA | 1759 | 0.541 | 0.536 | 0.536 | 0.221 / 0.214 | 2.911 / 2.897 |

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| Continental qualifier | 764 | 0.486 | 0.476 | 0.474 | 0.186 / 0.196 | 2.979 / 2.938 |
| Final tournament opener | 599 | 0.528 | 0.533 | 0.534 | 0.242 / 0.224 | 2.788 / 2.728 |
| Friendly | 2844 | 0.603 | 0.601 | 0.584 | 0.239 / 0.214 | 2.871 / 2.817 |
| Regional league | 127 | 0.606 | 0.620 | 0.614 | 0.236 / 0.228 | 2.945 / 2.935 |
| World Cup group | 718 | 0.571 | 0.577 | 0.576 | 0.245 / 0.235 | 2.630 / 2.715 |
| World Cup knockout | 246 | 0.577 | 0.571 | 0.600 | 0.285 / 0.246 | — |
| World qualifier | 1216 | 0.465 | 0.453 | 0.468 | 0.203 / 0.191 | 3.107 / 2.946 |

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
| EUROS | 288 | 0.479 | 0.470 | 0.477 | 0.205 / 0.204 | 2.653 / 2.968 |
| GOLD_CUP | 179 | 0.544 | 0.534 | 0.535 | 0.196 / 0.213 | 3.000 / 2.775 |
| OFC_CUP | 49 | 0.382 | 0.355 | 0.400 | 0.102 / 0.225 | 4.184 / 2.808 |
| WORLD_CUP | 5024 | 0.564 | 0.560 | 0.556 | 0.233 / 0.213 | 2.896 / 2.835 |

| Slice | Matches | Engine Brier | Stronger home Brier | Elo Brier | Draws actual / engine | Goals actual / engine |
|---|---:|---:|---:|---:|---:|---:|
| Host is a participant | 3626 | 0.550 | 0.542 | 0.537 | 0.224 / 0.203 | 2.974 / 2.889 |
| Neutral | 2888 | 0.555 | 0.558 | 0.556 | 0.234 / 0.223 | 2.793 / 2.773 |
| Cross-region | 2162 | 0.572 | 0.575 | 0.568 | 0.246 / 0.218 | 2.758 / 2.773 |
| Same region | 4352 | 0.543 | 0.536 | 0.534 | 0.220 / 0.209 | 2.963 / 2.871 |
| Elo gap 100–299 | 2840 | 0.548 | 0.546 | 0.543 | 0.232 / 0.217 | 2.833 / 2.724 |
| Elo gap 300+ | 1212 | 0.409 | 0.398 | 0.378 | 0.149 / 0.089 | 3.608 / 3.361 |
| Elo gap under 100 | 2462 | 0.627 | 0.627 | 0.631 | 0.264 / 0.268 | 2.601 / 2.703 |

Host win rates (actual / engine / stronger / Elo): 0.518 / 0.465 / 0.521 / 0.509.

stronger minus engine Brier, paired calendar-year bootstrap 95% interval: -0.007 to 0.000.

elo minus engine Brier, paired calendar-year bootstrap 95% interval: -0.013 to -0.001.
