# Club UI remake — local candidate

Base: bdb9f576 (1.2.1 verified fixtures). No publication or version bump.
The existing club save transactions, simulation worker, season progression,
and combined clock remain authoritative. No historical data or save schema changed.

## Implemented
- Club shell with competition hub, season timeline, rankings, archive, settings
  and Workshop, plus a responsive mobile navigation strip.
- Competition shortcuts, grouped competition selector, compact advance options,
  overview, standings, fixtures, clubs, player stats and season history.
- Crests precede club names in standings, fixture cards, calendar and rankings.
  Existing missing-crest fallback retained. Last-five form uses dated, counting
  results; unknown and annulled fixtures are excluded.
- Shared international fixture scoreline, native modal, event feed and
  playback. Club events use their real committed report, not national IDs or
  invented statistics. Only a complete score-matching goal report can replay.
  Detailed play-and-watch uses the existing simulation transaction.
- Existing next-season and shared date advancement semantics retained. A season
  boundary is an advance target, not a promise that an incomplete historical
  cup can be completed. No independent "stop precisely at cup final" engine
  command is added.

## Executed checks
- npm run build — pass; existing large-chunk notices.
- npm run test:release — pass, checksums and public assets.
- node scripts/clubUi.mjs — pass, real Premier League snapshot, form, actual
  save edit, UI server render, unknown fixture and playback gates.
- npm run test:engine — pass.
- npm run test:editions — pass.
- npm run test:5b — pass.
- npm run test:upgrade -- ../rc-083 — pass (0.8.3 source at dbb5accd).
- npm run test:national:resume — pass (through 2034).
- node scripts/strictHistoricalFixtures.mjs — pass.
- node scripts/allHistoricalClubFixtures.mjs — pass, 245 January and 188 July
  packs, 70 selected competitions per anchor; no invented historical scores.
- node --check scripts/clubUiBrowser.mjs and combinedCalendarBrowser.mjs — pass.

## Browser gate still open
All three browser suites were attempted but local server binding was denied
with EPERM (ports 8785, 8791 and 8812). A direct Chromium launch probe was also
blocked. No desktop/mobile browser pass or visual sign-off is claimed.

From this worktree in a terminal that allows local preview and Chromium:
    export PLAYWRIGHT_MODULE="$PWD/../qa-release-080/playwright/package/index.mjs"
    export CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    npm run build
    node scripts/clubUiBrowser.mjs
    node scripts/clubBrowser.mjs
    node scripts/combinedCalendarBrowser.mjs

The new browser suite covers 320, 390, 1280 and 1440 CSS-pixel viewports,
navigation, form, crests, score editing, detailed simulation, match centre,
playback availability and page overflow. Keep the candidate private until
these complete and the visual layouts are inspected.
