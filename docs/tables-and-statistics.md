# Milestone 2A

## What the numbers mean

A career includes played results from active, parked, abandoned and finished editions. When two snapshots carry the same tournament ID the current copy takes priority. Title and tournament-based seeding calculations use completed editions. The career player list combines names within each association, so namesakes in old records can be indistinguishable.

Official scores include administrative results. On-field scoring rates exclude those awards. Possession, shots and xG each have a separate count of measured games. Zero and a missing value have different meanings. A match decided by shootout is a draw in the match record if its score is level. Shootout kicks do not count as goals. Existing trophies and older goal events without player identification stay as recorded.

World Cup scoring ties compare assists from 1994 and minutes from 2006. The EURO 2012–2020 rules compare assists and minutes. Missing minutes or an unresolved tie give a shared award. EURO 2024 and editions without dedicated rules share the lead on goals. The first winner retains the original save field. Additional winners are optional. See [FIFA regulations](https://img.fifa.com/image/upload/q28gdktklmbx20lrsgyl.pdf), [World Cup awards history](https://en.wikipedia.org/wiki/FIFA_World_Cup_awards), [EURO 2020](https://www.uefa.com/uefaeuro/history/news/026b-12bba1451d65-5786b2cf1519-1000/) and [EURO 2024](https://www.uefa.com/uefaeuro/history/news/028e-1b2c0d015a5f-e6ac102266dd-1000--euro-2024-alipay-top-scorers-gakpo-kane-mikautadze-musia/).

## Historical draws

Select **Use historical draws** before launching a recorded edition. Existing draws retain their fixtures and host choices. For AFCON 2027 choose **Start in Round 2** before playing the first leg to start with the recorded entrants. Playing the preliminary ties instead assigns each winner to its tie's group slot. Disabling the round's historical draw generates seeded groups. Host groups reserve a place for the co-host. The [September 2023 CAF host award](https://www.cafonline.com/en/news/tanzania-uganda-kenya-to-host-2027-totalenergies-caf-africa-cup-of-nations/) is fixed for timelines beginning in 2024 or later, independently of the fresh or historical draw. Both draw modes retain six preliminary ties and 12 groups. Historical Draw restores the current group draw before any group result is played, preserving actual preliminary winners. Existing campaigns with different hosts or formats are not silently rewritten.

The [CAF preliminary draw](https://www.cafonline.com/afcon2025/news/regional-rivalries-headline-totalenergies-caf-afcon-kenya-uganda-tanzania-2027-preliminary-round-qualifiers/), [Ethiopia result](https://www.cafonline.com/afcon2025/news/burundi-and-ethiopia-seal-afcon-2027-progress-with-commanding-displays/) and [group draw](https://www.cafonline.com/afcon/news/the-road-to-east-africa-mapped-out-the-qualifier-draw-for-the-totalenergies-caf-africa-cup-of-nations-pamoja-2027-concluded/) supply pairings, the replay fixture and group membership. The simulation generates group match order and results.

## Modern grounds

The [historical venue inventory](venue-audit.md) predates this pool. The 605 extra simulation choices in src/data/modernGrounds.json become available in 2026. That year represents catalog coverage. Ground availability, suitability, capacity, naming rights, and exact locations are not individually certified. A domestic or training ground may be selected. Earlier eras keep the dated catalog and observations. Saved match venues take precedence.

- pool_wss IDs reference 213 [WorldSoccerStadiums](https://github.com/sorrentmutie/WorldSoccerStadiums) records from the public-domain data release. The exact flag distinguishes supplied coordinates from city estimates. It does not indicate independent verification.
- pool_fifa IDs reference 108 recent named observations in qualifierVenues.json. Estimated city positions include the project's adapted [GeoNames](https://download.geonames.org/export/dump/) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- pool_local IDs provide 284 manually compiled simulation locations. Coordinates approximate their localities. Capacity zero means unknown. Examples include the [N’Djamena Olympic ground](https://fr.apanews.net/news/tchad-inauguration-du-nouveau-stade-de-ndjamena/) and [Lawson Tama](https://www.oceaniafootball.com/solomon-islands/). The coverage target uses a snapshot of 2026 ratings and past hosts of major international competitions. Smaller associations can have fewer suitable venues.

## Reproduction

Run npm run build and npm run replay, then node scripts/statsReplay.mjs, node scripts/advancementEdges.mjs, node scripts/editionIntegrity.mjs and node scripts/advancement.mjs 2. Pass timeline JSON paths as extra arguments to editionIntegrity to check old saves. Browser checks use scripts/tablesBrowser.mjs, scripts/saveBrowser.mjs and scripts/playbackBrowser.mjs with Playwright and Chrome. Use a disposable profile. The confirmation preference is local to the browser. Switching it off keeps the inline warning and result rollback.

## Early hosts

The 1917, 1919 and 1922 South American championships recognize their recorded hosts before FIFA affiliation, matching the game's regional entry rules. The [Fluminense ground history](https://fluminense.com.br/sobre/estadio-de-laranjeiras) gives the two Laranjeiras capacities. The [1904 Olympic event](https://www.olympedia.org/results/33505?id=33739) used a single ground. The simulator applies its early one-ground bid model to that edition. The simulator's eligible national teams and bidding process still produce an alternate tournament rather than the historical club field.
