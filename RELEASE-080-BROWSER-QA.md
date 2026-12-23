# Football Simulator 0.8.0 independent browser QA

Candidate `8053b5a0670db57bfb284a1c8b89162858793854` on `codex/release-080`.
The run used a clean Git archive, a fresh offline lockfile install and a
byte-for-byte copy of the prepared private C0.9 data. The integration checkout
stayed clean. The separate 0.7.38 and 0.7.39 changes fall outside this candidate.

Node 26.15.0, Playwright Core 1.66.1 and headless Chrome 159.0.8154.113 ran
on macOS. The default sandbox returned `listen EPERM` on `127.0.0.1:8772`
before the candidate's tables test could launch Chrome. The approved local
runner then started the production previews and Chrome in isolated profiles
with external browser host resolution disabled. The managed correction harness
also blocked page requests outside its loopback origin.

All 27 recorded checks passed, including 19 Chrome runs. No blocker surfaced
in the verified release scope. Firefox, Safari, physical mobile devices and
screen readers remain unverified.

## Score corrections

- The maintained tables test edited one 2027 AFCON qualifier to a home score
  of 17 with no confirmation dialog. All 12 results survived reload. The other
  11 scores stayed the same. The suite also passed table layouts at 320, 390,
  720, 768 and 1440 CSS px and 200% CSS zoom.
- The supplemental browser test imported a deterministic managed Euro 2024
  save and edited a played group fixture to 9–0. A dependent fixture's rating
  context changed while the other five scores and the edited fixture's original
  and projected dates stayed intact. All six managed fixtures had exactly one
  workload entry per participating side.
- In the managed knockout case, a semifinal correction advanced Switzerland
  into the final in place of Croatia against England. The final was played
  with the updated pairing and its winner became champion. The other 49 scores
  stayed the same. All 51 managed fixtures reconciled to unique workload keys,
  including the regenerated final. Both managed cases preserved the tournament
  ID, match payloads and workloads after IndexedDB reload. Reimporting the
  original fixture and repeating each edit in a separate profile reproduced
  those same results.
- The maintained `npm run test:5b` regression passed its managed correction,
  calendar metadata, workload and deterministic replay assertions.

## Acceptance coverage

- The parked 1906 World Cup completed once after `+1 Year`. Reload preserved
  its previously played results. Mobile import, export and replay matched
  after reload, and the full save suite restored 36 editions. IndexedDB checks
  exercised quota rollback, corrupt data, blocked storage and losing-tab export.
- Both Gibraltar archive formats produced their expected 125 and 135 fixtures.
  Their JSON round trips, saved editions and replay passed without changing the
  source saves. The compatibility check also covered all four source engine
  versions. The public Workshop passed all three national copy workflows,
  including eligibility, hosts, import, export and replay.
- At 320 and 1280 CSS px, the 70-competition combined calendar advanced to
  April and reopened after reload. All three UEFA paths were covered. Workshop
  copies and replay from a combined timeline left the club stores unchanged.
- The remaining Chrome checks covered lazy club requests, accessibility and
  keyboard navigation, squad and tactics, edition history, laws and rosters,
  playback, and recovery from a failed lazy view. The performance run measured
  1,114,626 gzipped initial JavaScript bytes and cold starts of 189, 185 and
  187 ms in this environment.

## Production packaging

Both production builds and the public release allowlist passed. The public
build contained 401 files totaling 22,421,488 bytes and zero private club files.
The private build contained 12,061 files totaling 191,066,466 bytes, including
all 11,660 staged C0.9 club files with byte-for-byte equality. The HTTP check
verified 11 current and legacy asset paths on both previews. Only the private
preview served those files. Neither preview exposed the duplicate C0.7 root.
Vite's large-chunk warnings remain. Clearance for public redistribution of the
private database and crests remains an open item from the C0.9 handoff.

## Commands and evidence

The raw logs, per-command exit receipts, screenshots and `archive.path` are in
`node_modules/.cache/footballsim-qa/8053b5a/` within `codex/club-c5a`. The
archive identified by `archive.path` also holds `qa-managed-score-browser.mjs`
and `qa-asset-boundary.mjs`. The candidate's source and test files were used
directly from the archive. The supplemental harnesses ran separately.

| Check | Command | Log |
| --- | --- | --- |
| Managed browser correction | `node qa-managed-score-browser.mjs` | `managed-score-browser.log` |
| Tables and AFCON correction | `node scripts/tablesBrowser.mjs` | `tables-browser.log` |
| Squad and correction engine | `npm run test:5b` | `managed-engine.log` |
| Full saves and `+1 Year` | `node scripts/saveBrowser.mjs` | `save-browser.log` |
| Mobile smoke | `node scripts/saveBrowser.mjs --smoke` | `mobile-browser.log` |
| Timeline recovery and branches | `node scripts/timelinesBrowser.mjs` | `timelines-browser.log` |
| 70-competition combined timeline | `node scripts/combinedCalendarBrowser.mjs --full-scope` | `combined-browser.log` |
| Combined timeline and Workshop isolation | `node scripts/combinedCalendarBrowser.mjs` | `combined-workshop-browser.log` |
| Private Workshop | `node scripts/stage5cBrowser.mjs` | `workshop-browser.log` |
| Public Workshop | `node scripts/stage5cPublic.mjs` | `workshop-public.log` |
| Workshop archives | `node scripts/stage5cMetadata.mjs --browser` with `GIT_DIR` pointing at the local repository | `workshop-archives.log` |
| Four-source Workshop compatibility | `node scripts/stage5cCompatibility.mjs` | `workshop-compatibility.log` |
| Club and lazy data | `node scripts/clubBrowser.mjs` | `club-browser.log` |
| Squad and tactics browser | `node scripts/stage5bBrowser.mjs` | `squad-browser.log` |
| C5A layout and storage | `node scripts/c5aBrowser.mjs` | `c5a-browser.log` |
| Keyboard and touch navigation | `node scripts/accessBrowser.mjs` | `access-browser.log` |
| Edition history | `node scripts/editionBrowser.mjs` | `editions-browser.log` |
| Laws and rosters | `node scripts/lawsBrowser.mjs` | `laws-browser.log` |
| Match playback | `node scripts/playbackBrowser.mjs` | `playback-browser.log` |
| Performance and offline recovery | `node scripts/performanceBrowser.mjs` | `performance-browser.log` |
| Public production build | `npm run build` | `public-build.log` |
| Private production build | `npm run build:private` | `private-build.log` |
| Public release allowlist | `npm run test:c5a:release` | `release-package.log` |
| Public and private HTTP separation | `node qa-asset-boundary.mjs` | `http-assets.log` |
