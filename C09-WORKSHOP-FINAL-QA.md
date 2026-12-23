# C0.9 Workshop integration · final independent regression

Candidate `a2dd5c01c6aa9c8e7a6a2c0a8b8d6ca37fbf95d9` on
`codex/c07-stage-5c-integration`, with parent `d00a715`. Verified the full
SHA and clean status before archiving the checkout. Tests ran from that
archive with the prepared private C0.9 inputs and a fresh lockfile install.
Historical source engines were loaded from separate archives. The candidate
checkout remained read-only.

Node 26.15.0, Chrome 159.0.815.113 and Playwright 1.66.1 ran on macOS 26.4.
Browser tests used authorized loopback previews and isolated profiles, with
external browser traffic blocked.

All **49 recorded checks passed**, including **18 browser runs**, plus the offline lockfile install.

## Required acceptance evidence

| Check | Observed result |
| --- | --- |
| National Workshop copies | Eight-team groups produced 28 group games and two medal fixtures, for **30** total. The 32-team Swiss format produced 96 league games and 16 knockout and medal fixtures, for **112** total. Straight knockout produced **16** fixtures for 16 teams, including bronze. Each count agreed with the original played national format and the Workshop preview, simulation, JSON round trip and seeded replay. |
| Hosts and bronze | Spain remained the manual host for the group and Swiss formats; Anguilla remained the host for straight knockout. The host stayed in each copied field. The third-place fixture was preserved, with the title awarded by the championship final. Additional engine checks covered co-hosts and host eligibility. |
| Eligibility and source preservation | Engine tests verified suspension filtering before expiry, inclusion after expiry, explicit historical-ban override, host eligibility, and custom field restrictions. Browser tests exported the copied fields, imported them into an empty draft, simulated and replayed them. Complete source national IndexedDB keys and values matched before and after all three copies. |
| Gibraltar Workshop archives | Both v1 archive forms passed complete replay. The older `clubCopy` form retained **125** fixtures and the `copiedFrom` form retained **135**, including the 10 extra playoff and cup fixtures. Chrome verified import, export, saved templates, reload and source club save immutability. The cross-reader catalogue check round-tripped all **433** packs. |
| +1 Year | The engine covered active and parked tournaments and preserved previously played results. In Chrome the parked 1906 World Cup completed once on `+1Y`, retained all four saved results and the original edition ID, and produced one title increment and one chronicle entry after reload. |
| Combined calendar | The 1 January 2027 save used seed 19, 67 domestic leagues and three UEFA competitions. Engine tests verified 118 published qualifying ties, direct versus split replay and C0.7 save continuation. Chrome opened all three UEFA views, advanced and reloaded the 70-competition timeline at 1 April 2027 at 320 and 1280 CSS px. Standalone club saves stayed separate. |
| Legacy migration | Both snapshots passed for each database from C0.2 through C0.7. Ten original-engine save comparisons covered C0.2 through C0.6; the combined-calendar suite covered C0.7 with the original database and replay inputs. |
| Release assets | Both production builds and the release package check passed. With C0.7 and C0.9 staged locally, the default public package contained zero club files. The private build matched the prepared C0.9 runtime byte for byte and included its legacy C0.7 subset. HTTP checks verified 11 current and legacy asset paths plus exclusion of the redundant top-level C0.7 asset root. The public Workshop simulated and replayed without requesting club data. |

The long catalogue run covered 9,884 completed editions and 2,484,460
fixtures across four projections through June 2036. No sampled scheduling
delay exceeded 14 days. The historical calendar sweep completed 272
editions, preserved 2,798 previously played results and honored one
cancellation. The public package contained 401 files and 21,921,443 bytes;
the private build included 11,660 club files and 168,644,853 bytes of
club data.

The browser acceptance covers desktop Chrome and mobile emulation.
Native Safari, physical mobile devices and screen readers remain outside this
run. Vite retained its large-chunk warnings.


## Commands and logs

The scratch copy was created with `git archive` for the full candidate SHA.
Dependencies were installed with `npm ci --offline --no-audit --no-fund`.
The commands below ran from the scratch root with both C0.9 and C0.7
input directories present. The legacy-engine command used archived sources
at `55572aa`, `49d5727`, `7d76f57`, `0939534`, and `352a5bf`.
`GIT_DIR` gave the archive tests read-only access to the local history.
Browser commands used `PLAYWRIGHT_MODULE` for the loopback-only launcher and
`CHROME_BIN` for the installed Chrome executable.

Raw output, exit receipts and the supplemental harnesses are in
`node_modules/.cache/footballsim-qa/a2dd5c01/` within the C5A QA worktree.
Durations are per command from the shared host.

| Command | Result | Log |
| --- | --- | --- |
| `node scripts/accessBrowser.mjs` | Pass · 14s | `access-browser.log` |
| `env GIT_DIR=/Users/kaoru/Documents/Codex/2026-12-19/https-kaoruixv-github-io-footballsim-https-2/work/release/.git npm run test:5c:metadata -- --browser` | Pass · 9s | `archive-browser.log` |
| `npm run test:clubs:c4` | Pass · 1s | `c4.log` |
| `npm run test:clubs:c45` | Pass · 1s | `c45.log` |
| `npm run test:c5a:browser` | Pass · 11s | `c5a-browser.log` |
| `npm run test:clubs:catalogue-long` | Pass · 63s | `catalogue-long.log` |
| `npm run test:clubs:browser` | Pass · 6s | `club-browser.log` |
| `npm run test:clubs` | Pass · 40s | `clubs.log` |
| `npm run test:clubs:expansion` | Pass · 33s | `clubs-expansion.log` |
| `npm run test:clubs:long` | Pass · 34s | `clubs-long.log` |
| `npm run test:combined` | Pass · 15s | `combined.log` |
| `npm run test:combined:browser -- --full-scope` | Pass · 18s | `combined-browser.log` |
| `npm run test:5c:compat` | Pass · 20s | `compatibility-browser.log` |
| `node scripts/editionBrowser.mjs` | Pass · 2s | `edition-browser.log` |
| `npm run test:editions` | Pass · 129s | `editions.log` |
| `npm run test:engine` | Pass · 20s | `engine.log` |
| `node scripts/calendarAdvance.mjs --historical` | Pass · 18s | `historical-calendar.log` |
| `node qa-asset-boundary.mjs` | Pass | `http-assets.log` |
| `node scripts/lawsBrowser.mjs` | Pass · 4s | `laws-browser.log` |
| `node scripts/clubMigration.mjs ../../club-integration/public/clubs/c0-2` | Pass · 1s | `migrate-c02.log` |
| `node scripts/clubMigration.mjs ../../club-c3a/public/clubs/c0-3` | Pass · 1s | `migrate-c03.log` |
| `node scripts/clubMigration.mjs ../../combined-qa/public/clubs/c0-4` | Pass · 1s | `migrate-c04.log` |
| `node scripts/clubMigration.mjs ../../verified-c05/public/clubs/c0-5` | Pass · 1s | `migrate-c05.log` |
| `node scripts/clubMigration.mjs ../../qa-cycle6/public/clubs/c0-6` | Pass · 1s | `migrate-c06.log` |
| `node scripts/clubMigration.mjs public/clubs/c0-7` | Pass · 1s | `migrate-c07.log` |
| `npm run test:mobile` | Pass · 6s | `mobile-browser.log` |
| `npm run test:5c:public` | Pass · 7s | `national-public.log` |
| `node scripts/qaNationalSourceBrowser.mjs` | Pass · 6s | `national-source-browser.log` |
| `npm run test:performance` | Pass · 7s | `performance.log` |
| `npm run test:c5a:determinism` | Pass · 53s | `pinned.log` |
| `node scripts/playbackBrowser.mjs` | Pass · 14s | `playback-browser.log` |
| `npm run test:c5a:legacy -- references/c2 references/c3b references/c4 references/c05 references/c06` | Pass · 2s | `prior-engines.log` |
| `npm run build:private` | Pass · 12s | `private-build.log` |
| `diff -qr public/clubs/c0-9 dist-private/clubs/c0-9` | Pass · 1s | `private-exact-runtime.log` |
| `test ! -e dist-private/clubs/c0-7` | Pass · 0s | `private-no-duplicate-c07.log` |
| `npm run build` | Pass · 10s | `public-build.log` |
| `test ! -e dist/clubs` | Pass · 0s | `public-no-private.log` |
| `npm run test:c5a:release` | Pass · 0s | `release-package.log` |
| `npm run replay` | Pass · 8s | `replay.log` |
| `node scripts/saveBrowser.mjs` | Pass · 51s | `save-browser.log` |
| `npm run test:5b` | Pass · 3s | `squad.log` |
| `npm run test:5b:browser` | Pass · 8s | `squad-browser.log` |
| `node scripts/tablesBrowser.mjs` | Pass · 4s | `tables-browser.log` |
| `npm run test:timelines` | Pass · 4s | `timelines.log` |
| `npm run test:timelines:browser` | Pass · 8s | `timelines-browser.log` |
| `npm run test:5c` | Pass · 10s | `workshop.log` |
| `npm run test:5c:browser` | Pass · 19s | `workshop-browser.log` |
| `env GIT_DIR=/Users/kaoru/Documents/Codex/2026-12-19/https-kaoruixv-github-io-footballsim-https-2/work/release/.git npm run test:5c:metadata -- --catalogue` | Pass · 7s | `workshop-catalogue.log` |
| `npm run test:5c:compat -- --engine-only` | Pass · 2s | `workshop-compat-engine.log` |
