# CONMEBOL domestic integration

Base `codex/150-domestic` at 156836f3. I1 cloud payload 2ec711ae, regional archive 0542114d, I2 d744d489, I5 5a0cecdc. No release bump. Brazil follows the base branch unchanged. Its C/D data stays staged outside playable selection.

## Coverage

| Host | Playable / pool | Annual classification and deciders | Movement |
|---|---:|---|---|
| ARG | 30 / 36 | Two zones, two interzonal opponents, crossed R16 each half, 32-game league title, Trofeo | Worst average then lowest remaining annual |
| COL | 20 / 16 | Apertura knockout, Finalización quadrangulars, two-legged finals, aggregate includes playoffs | Two averages from regular games |
| CHI | 16 / 16 | 30 games, league cup, national cup and Libertadores playoff | Two direct |
| URU | 16 / 14 | Apertura, Intermedio groups and final, Clausura, 37-game annual leader and championship playoff | Three averages |
| ECU | 16 / 12 | 30 games then 6/4/6 with full carry, middle group continental berth | Two from bottom group |
| PAR | 12 / 16 | Two double round robins, 44 games | Two averages |
| PER | 18 / 17 | Two halves, top-eight eligibility, aggregate seed byes and two-legged playoffs | Two direct |
| BOL | 16 / 69 | 30 games, Copa Bolivia | One direct and two-legged challenge |
| VEN | 14 / 17 | Two 13-game stages, quadrangulars in 2026, two-legged knockouts from 2027, absolute final | One direct |

371 stable identities, identical at both anchors. I1 fields are retrospective season memberships. Peru excludes the archive's withdrawn San Marcos. Pool order uses the existing seeded rating model. No second-tier fixtures, historical titles or licence guarantees. Explicit reserve and affiliate exclusions apply. All 158 top-flight clubs have I2 estimates. Of 213 feeders, 126 January and 195 July estimates are usable. The remaining staged rows retain the engine fallback. No estimates promoted to observed Elo.

## Evidence and limits

- `south-opening.json` contains the source index, July carry tables, previous season points and Colombian Apertura playoff scores. Only 337 dated pre-July results enter the July fixture history. January starts without those results. Each tuple in `south-pairs.json` indexes the zero-based Apertura rows for home and away, then goals for each side. The 794 undated scorelines reconcile to the tables and orient reverse fixtures. No dates are inferred. Paraguay already plays both legs in each half.
- `south-cups.json` records group memberships, selected surviving brackets and source links. July restores the four completed super cup winners without individual scores, Argentina's remaining R32, Colombia's second qualifying phase, Peru's last 16 and Chile's league cup semifinals. The first Peruvian super cup awaits the 2026 winners. Other incomplete cup histories, including Copa Chile and Copa Ecuador, use projected draws. Only in-scope entrants can play. Missing lower entrants result in shortened brackets or byes.
- Dates, future memberships, unverified seeding, regional allocations, tie criteria, licensing, sanctions beyond the anchor and future formats remain provisional. Venezuela uses its announced 2027 change. Projected results do not establish real-world eligibility. Additional references include the [FBF format](https://fbf.com.bo/temporada-2026-de-la-division-profesional/) and [Liga FUTVE decision](https://ligafutve.org/clubes-aprueban-el-formato-de-competicion-de-la-temporada-2027-de-la-liga-futve/).

## I5 handoff and checks

The domestic baseline lacks I5's global regional resolver. After combining the workstreams apply `git apply research/domestic150/i5-south.patch` to the I5 sources at debb66d1. This connects the reviewed rolling-field gate to `southQualification.ts`. I5 retains holder priority, pass-down and Libertadores exclusion. Do not treat the scenario as confirmed future licences.

Run from this checkout with the pinned sibling worktrees available.

```sh
python3 research/domestic150/south.py --check
node scripts/clubSouth.mjs --i5
node scripts/clubDomesticExpansion.mjs
node scripts/clubDomesticRegional.mjs
node scripts/clubR3Registry.mjs
npm run build
```

The optional I5 check applies the diff to a disposable copy and invokes I5's actual access resolver with synthetic Brazilian titleholders. It checks 47 and 44 disjoint entrants for 2027–29 at each anchor. It does not simulate full continental tournaments. Domestic QA checks both starts through 2028, pool turnover, stage sizes, dated results and JSON save replay. Browser preview was blocked by local listen EPERM.
