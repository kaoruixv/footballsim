# C1 and C2 integration

For this branch use the [C3A migration guide](CLUB-C3A.md). The C0.2 setup and browser limitations below describe the earlier integration checkpoint.

Local branch `codex/club-integration` combines C1 `7961577` and C2 `55572aa` in merge commit `3e2355c`. Both came from the completed 4B revision `a63ce7f`. This is a local QA build. The private C0.2 files go into the local build output and must stay out of Git and deployment artifacts.

## Try it locally

Run from the integration checkout with the locked dependencies installed. The default preparation path is `../club-c0-2/build`. To use another extracted C0.2 build, pass its path after `npm run clubs:prepare --`.

```sh
npm run clubs:prepare
npm run dev
```

Choose **Enable club mode**, a start date and competitions. Create a timeline to check or edit opening results. **Start simulation** adds the background competitions shown in the selection and preview screens. Play individual fixtures, advance a week, or use **Next season** to advance all competitions to the selected competition's next season boundary. Branch before changing archived results to preserve both histories.

## Integration decisions

- The lazy ClubApp chunk imports the typed C2 engine directly. C1 owns the database, UI and separate club saves. C2 computes results and progression from explicit inputs. See [C1-HANDOFF.md](C1-HANDOFF.md) and [C2-HANDOFF.md](C2-HANDOFF.md) for the contracts and format limits.
- Call `startSimulation(timeline, db)` before committing a preview. It fetches missing dependencies at the original start, migrates edits and returns a new timeline. Failed loads leave the preview intact. Calendar progression and save resume use the snapshot. Detailed player observations remain optional and load on demand from the original start.
- Any UEFA selection adds the missing UEFA competitions in background mode. The League Cup requires the Premier League. An FA Cup selection with no English division defaults to the Premier League. Existing selections keep their levels. Add adjacent divisions for promotion and relegation.
- January uses the supplied FA Cup draw. July has 173 sourced packs and one extra FA Cup option with an explicitly generated draw. Generated fields use available divisions. Unsupported competitions remain editable historical records. New simulations restrict UEFA replacement entrants to the original UEFA fields and same-start reserve. Earlier C2 snapshots without the reserve flag retain their original selection behavior.
- Historical coverage remains incomplete. Generated dates, byes, missing entrants, estimates and pilot UEFA allocations have the limits described in the engine handoff. No result or squad data from July is imported into a January timeline.

## Verification

Run the following after preparing the packs.

```sh
npm run test:clubs
npm run test:clubs:long
npm run test:engine
npm run replay
npm run test:editions
npm run build
node scripts/profile.mjs
```

| Check | Local result |
| --- | --- |
| Foundation, engine, bridge and integration | Passed both starts, 412 source packs, 8,512 historical results, edits, forks, JSON resume, transaction doubles and server-rendered views |
| English cup selection | Passed 32 division subsets per start with both cups, 15 additional subsets per start without the Premier League for the FA Cup, and a partial League Cup field with European byes |
| UEFA and mixed catalogues | Passed standalone selection, dependent rounds, return-leg ordering, aggregate corrections, shootouts and isolation from records-only competitions |
| Through 30 June 2036 | Passed both starts with seeds 0, 42, 405, 729 and 4294967295. Across ten runs, 1,250 archived editions contained 441,935 fixtures. Direct and stepped simulation agreed, with no double bookings or changes to played fixtures |
| National regressions | Passed engine, replay and edition suites including 625 audit scenarios, 273 editions and 100,000 match-law simulations |
| Local build and profiling | Passed TypeScript and production build. Verified club code and storage remain in the deferred chunk. Vite still warns about large existing bundles |

### Outstanding browser checks

`npm run test:clubs:browser` and `npm run test:mobile` could not start here. The sandbox denied preview listeners on 127.0.0.1 ports 8785 and 8764 with EPERM. Run both against the local build with Playwright and Chrome available before release. Actual IndexedDB reloads, browser interactions, network requests and mobile layout remain unverified. No merge to main, push or deployment was performed.
