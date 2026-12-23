# C0.7 independent browser verification

Candidate `b87259e6a19b1a02fa417e4fb844ea011aff179a` on `codex/c07-latest-integration`. The tests used an archive of that commit, the staged C0.7 runtime data, and a fresh lockfile install in a disposable directory inside `codex/club-c5a`. The integration checkout was read-only and clean at the end of verification.

Both production builds and the release package check passed. The browser suites ran on macOS 26.4 with Node 26.15.0, Playwright 1.66.1 and headless Chrome 159.0.815.113. Approved loopback previews ran in isolated browser profiles with outbound browser traffic blocked. The 13 candidate browser suites exited successfully.

## Gibraltar and mobile saves

The committed Workshop browser suite copied the 11-team Gibraltar format from both `club-c4.1` and `club-c45.1` at 320, 390 and 1280 CSS px. C4 produced 125 fixtures across two stages. C4.5 produced 135 across three stages, including the Rock Cup dependency. Both variants passed JSON export and import, simulation, exact seed replay, saved template reload and source timeline equality checks. A separate run changed only the test fixture version from `club-c45.1` to C0.7's default `club-c45.3`. It produced the same 135-fixture breakdown and passed the same checks at all three widths.

The mobile smoke test matched national replay after JSON import and reload. The full save suite restored a 36-edition save on mobile and passed navigation and playback at 320, 390, 768 and 1440 px. Real IndexedDB tests covered club revision conflicts, twelve branches, six seasons of archived history, stale tabs, worker retry and injected quota rollback. National tests also recovered a separate timeline after corrupting the active archive in an isolated profile.

## Public and private builds

| Build | Files | Bytes on disk | Club files |
| --- | ---: | ---: | ---: |
| Public `dist` | 398 | 17,557,107 | 0 |
| Private `dist-private` | 8,184 | 158,471,396 | 7,786 |

The public release check passed with the private inputs present in the source tree. A separate Chrome HTTP check requested a C0.7 catalogue, Gibraltar core pack, squad, observations, crest, and legacy C0.6 Gibraltar core pack from both previews. All six private responses matched the prepared files byte for byte. The public preview returned none of those payloads and showed the missing private data message when the club picker was opened. Cold national startup requested no club data in either build. Opening the private picker requested only the January catalogue. The private HTML omitted the analytics script.

## Browser results

| Suite | Result |
| --- | --- |
| Workshop `stage5cBrowser.mjs` | Passed lazy loading, editing, division rollover, Gibraltar source copy, JSON round trip and IndexedDB at 320, 390 and 1280 px. |
| Club `clubBrowser.mjs` | Passed lazy club loading, scoped data requests, missing crest fallback, results, reload and mode isolation at 360 and 1280 px. |
| C5A `c5aBrowser.mjs` | Passed lifecycle, long names, touch and keyboard, overflow, contrast and storage error recovery at 320, 390, 768 and 1440 px. |
| Squad management `stage5bBrowser.mjs` | Passed national and club squads, tactics, bench, touch and keyboard at 360 and 1280 px. |
| Mobile `saveBrowser.mjs --smoke` | Passed mobile import, reload, export and exact replay. |
| Full `saveBrowser.mjs` | Passed import, quarantine, rollback, quota retry, losing-tab export, mobile reload and navigation. |
| `timelinesBrowser.mjs` | Passed IndexedDB journals, checkpoints, isolation, stale tabs, corrupt archive recovery and quota rollback. |
| `accessBrowser.mjs` | Passed keyboard and touch navigation, map selection, redraw and branch access. |
| `editionBrowser.mjs` | Passed independent 1959 editions, park and resume, and export. |
| `lawsBrowser.mjs` | Passed 2026 and 2027 Portugal roster, provenance and neutral export checks. |
| `playbackBrowser.mjs` | Passed match playback, palette, keyboard and mobile touch checks. |
| `tablesBrowser.mjs` | Passed group, career, ranking and metrics layouts at 320–1440 px and 200% CSS zoom. |
| `performanceBrowser.mjs` | Passed lazy view error, retry and offline backup access. Gzipped initial JavaScript was 1,089,549 bytes and cold starts measured 160, 152 and 148 ms. |

The loopback EPERM reported in the candidate handoff was resolved for this run using the approved local runner. Vite still issued its existing size warnings for the application entry, national references, national advancement worker and world map. The browser coverage was Chrome desktop and mobile emulation.
