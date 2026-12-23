# C0.9 career-integrated candidate · independent final QA

Candidate `a80dd0d5e60ae721b05d817a8fc6344bd8e5f9f0` on
`codex/c09-careers-0737`. The clean tip contains `2fb7d87` from `7a5f35e`
and `a80dd0d` from `bdc0ea8`, on top of the verified
`a2dd5c01c6aa9c8e7a6a2c0a8b8d6ca37fbf95d9` base. The two versions were
archived into separate scratch directories and installed from their
lockfiles. The prepared private C0.9 trees matched byte for byte. The
candidate checkout remained read-only.

Node 26.15.0 and headless Chrome 159.0.815.113 with Playwright 1.66.1 on
macOS 26.4. Approved loopback previews ran in isolated browser profiles
with external browser traffic blocked.

All **57 recorded checks passed**, including the prior 49-check matrix,
20 browser runs in total, and the additional career, save-upgrade and
input-identity checks.

## Career evidence

| Classification | Count |
| --- | ---: |
| Verified debut and final cap | 8,251 |
| Debut with open end | 2,821 |
| Uncapped for the association | 151 |
| Estimated window without verified debut | 118 |
| **Total non-placeholder records** | **11,341** |

The candidate and baseline use the same set of 25,770 catalogue IDs
including placeholders. The independent harness checked inclusive debut
and final-cap boundaries for Wales, England, France and Lebanon, including
a one-year career. Mbappé retained an open end and his 2026 appearance.
Cabrera's documented 1983 cap retained unverified career endpoints.
Vladimír Kos remained available for the documented 1962 World Cup squad
and was excluded from ordinary selection and later World Cups. A documented
2014 World Cup squad listing also remained usable outside a closed senior
range.

The checks preserved Yashin's historical Soviet attribution and Savo
Milošević's distinct Yugoslavia and Serbia and Montenegro dates. They
verified corrected association membership for Alwin Komolong, alias
deduplication in Brunei and Brazil, and a suspension that excluded all
Neymar spellings. Chrome at 390 and 1280 CSS px showed Joe Allen in Wales'
2025 roster and absent in 2026, the open-end Mbappé label in 2027, and the
documented 1983 cap alongside unverified dates in El Salvador's roster.

### Save continuation from `a2dd5c0`

The Chrome test created a combined save on the base build at 25 August
2026 and then replaced that build at the same origin while retaining its
IndexedDB profile. The candidate reopened the exact source record and
summary. Advancing to 15 October preserved the timeline ID, engine and
database labels, and all **10 played club fixtures and 316 played national
fixtures**, including their IDs and match payloads. The completed club
projection matched the base continuation. A separate candidate branch
replayed both calendars identically from the source revision, and the
advanced save matched after another reload.

Both versions simulated 196 new national fixtures. Of the 192 with the
same fixture ID and pairing, 184 had different player-ID lists and 173
had different scores. A September Burundi fixture against Chad illustrates
the mechanism. The base used Saido Berahino with an open end; the candidate
recorded his 2025 final cap and selected Bonfils-Caleb Bimenyimana, whose
entry records a 2026 appearance. That fixture went from 1–0 to Chad on the
base to 1–0 to Burundi on the candidate. Subsequent draws and national
scores are therefore compared for reproducibility on the candidate. The
archived pre-upgrade results were verified separately.

The roster comparison also surfaced Ben White as newly available in
England's 2026 selection with a recorded cap. In the ordinary 1962
Czechoslovakia squad, Kos became World Cup-only, Kouba's verified debut
moved to 1963, and Molnár's final cap closed in 1960. The documented 1962
World Cup field stayed the same in the sampled roster comparison. These are
functional checks against the candidate's recorded evidence.

## Regression gates

- All nine C0.5/C0.6/C0.7 pinned club workloads matched the base receipt's
  input, edition and full digests. Both snapshot migrations passed for
  each release from C0.2 through C0.7. The separate archive-engine checks
  restored earlier saves and continued them to 2029.
- National Workshop copies produced **30, 112 and 16** fixtures with the
  correct hosts and medal games. Suspension and host eligibility, JSON
  import/export, seed replay and source preservation passed. An additional
  browser harness compared every record in the source national IndexedDB
  store before and after all three copies.
- The **125- and 135-fixture** Gibraltar archive formats passed complete
  replay, compatibility, import/export and source-save isolation. The
  cross-reader catalogue check covered all 433 packs.
- The browser `+1Y` flow completed the parked 1906 World Cup once and
  preserved its four played results. The **70-competition** combined
  browser run reopened the 1 April 2027 save at 320 and 1280 CSS px.
- Both production builds passed. The public package contains zero club
  files. The private build exactly matches the staged C0.9 tree, with
  11,660 club files and nested legacy data. Eleven current and legacy
  HTTP samples were private-only, and neither preview exposed the
  redundant C0.7 asset root.

The full-catalogue sweep completed 9,884 editions and 2,484,460
fixtures through June 2036 across four runs. No sampled scheduling delay
exceeded 14 days. The historical calendar sweep finished 272 editions
and preserved all 2,799 previously played results in its test saves.
The public build contained 401 files and 22,388,429 bytes of output.

Browser coverage is desktop Chrome and mobile emulation. Native Safari,
physical mobile devices, screen readers and independent re-sourcing of
each player record remain outside this acceptance run. Vite retained its
large-chunk warnings.


## Commands and logs

All candidate commands ran from the clean scratch archive. Historical engine
comparators used `55572aa`, `49d5727`, `7d76f57`, `0939534` and `352a5bf`.
The browser upgrade test used a separate private build of `a2dd5c0` at the
same origin. The raw logs, exit receipts and QA scripts are in
`node_modules/.cache/footballsim-qa/a80dd0d5/` within the C5A QA worktree.
The baseline receipt and its logs are linked from
[C09-WORKSHOP-FINAL-QA.md](C09-WORKSHOP-FINAL-QA.md).

Two initial supplemental harness attempts are retained separately. The
historical roster check initially used the successor player ID for the
USSR squad, and the first save-upgrade setup used the opening date before
any club fixture was played. The corrected checks exercised the historical
entry and a save with played fixtures in both calendars.

| Command | Result | Log |
| --- | --- | --- |
| `node scripts/accessBrowser.mjs` | Pass · 28s | `access-browser.log` |
| `env GIT_DIR=/Users/kaoru/Documents/Codex/2026-12-19/https-kaoruixv-github-io-footballsim-https-2/work/release/.git npm run test:5c:metadata -- --browser` | Pass · 24s | `archive-browser.log` |
| `npm ci --offline --no-audit --no-fund && npm run build:private (base archive)` | Pass | `base-private.log` |
| `npm run test:clubs:c4` | Pass · 2s | `c4.log` |
| `npm run test:clubs:c45` | Pass · 2s | `c45.log` |
| `npm run test:c5a:browser` | Pass · 26s | `c5a-browser.log` |
| `node scripts/careerAudit.mjs` | Pass | `career-audit.log` |
| `node qa-career-browser.mjs` | Pass · 12s | `career-browser.log` |
| `node qa-career-evidence.mjs` | Pass | `career-evidence.log` |
| `node qa-career-upgrade.mjs` | Pass | `career-upgrade.log` |
| `npm run test:clubs:catalogue-long` | Pass · 204s | `catalogue-long.log` |
| `npm run test:clubs:browser` | Pass · 17s | `club-browser.log` |
| `npm run test:clubs` | Pass · 76s | `clubs.log` |
| `npm run test:clubs:expansion` | Pass · 102s | `clubs-expansion.log` |
| `npm run test:clubs:long` | Pass · 60s | `clubs-long.log` |
| `npm run test:combined` | Pass · 25s | `combined.log` |
| `npm run test:combined:browser -- --full-scope` | Pass · 35s | `combined-browser.log` |
| `npm run test:5c:compat` | Pass · 52s | `compatibility-browser.log` |
| `node scripts/editionBrowser.mjs` | Pass · 6s | `edition-browser.log` |
| `npm run test:editions` | Pass · 289s | `editions.log` |
| `npm run test:engine` | Pass · 36s | `engine.log` |
| `node scripts/calendarAdvance.mjs --historical` | Pass · 51s | `historical-calendar.log` |
| `node qa-asset-boundary.mjs` | Pass · 1s | `http-assets.log` |
| `npm ci --offline --no-audit --no-fund` | Pass | `install.log` |
| `node scripts/lawsBrowser.mjs` | Pass · 8s | `laws-browser.log` |
| `node scripts/clubMigration.mjs ../../../club-integration/public/clubs/c0-2` | Pass · 2s | `migrate-c02.log` |
| `node scripts/clubMigration.mjs ../../../club-c3a/public/clubs/c0-3` | Pass · 3s | `migrate-c03.log` |
| `node scripts/clubMigration.mjs ../../../combined-qa/public/clubs/c0-4` | Pass · 2s | `migrate-c04.log` |
| `node scripts/clubMigration.mjs ../../../verified-c05/public/clubs/c0-5` | Pass · 2s | `migrate-c05.log` |
| `node scripts/clubMigration.mjs ../../../qa-cycle6/public/clubs/c0-6` | Pass · 2s | `migrate-c06.log` |
| `node scripts/clubMigration.mjs public/clubs/c0-7` | Pass · 3s | `migrate-c07.log` |
| `npm run test:mobile` | Pass · 16s | `mobile-browser.log` |
| `npm run test:5c:public` | Pass · 13s | `national-public.log` |
| `node scripts/qaNationalSourceBrowser.mjs` | Pass · 17s | `national-source-browser.log` |
| `npm run test:performance` | Pass · 14s | `performance.log` |
| `python3 qa-reference-digests.py` | Pass | `pin-comparison.log` |
| `npm run test:c5a:determinism` | Pass · 106s | `pinned.log` |
| `node scripts/playbackBrowser.mjs` | Pass · 24s | `playback-browser.log` |
| `npm run test:c5a:legacy -- references/c2 references/c3b references/c4 references/c05 references/c06` | Pass · 7s | `prior-engines.log` |
| `npm run build:private` | Pass · 25s | `private-build.log` |
| `diff -qr public/clubs/c0-9 dist-private/clubs/c0-9` | Pass · 4s | `private-exact-runtime.log` |
| `test ! -e dist-private/clubs/c0-7` | Pass · 0s | `private-no-duplicate-c07.log` |
| `npm run build` | Pass · 18s | `public-build.log` |
| `test ! -e dist/clubs` | Pass · 0s | `public-no-private.log` |
| `npm run test:c5a:release` | Pass · 1s | `release-package.log` |
| `npm run replay` | Pass · 26s | `replay.log` |
| `node scripts/saveBrowser.mjs` | Pass · 131s | `save-browser.log` |
| `diff -qr ../base/public/clubs/c0-9 public/clubs/c0-9` | Pass | `shared-private-inputs.log` |
| `npm run test:5b` | Pass · 5s | `squad.log` |
| `npm run test:5b:browser` | Pass · 20s | `squad-browser.log` |
| `node scripts/tablesBrowser.mjs` | Pass · 11s | `tables-browser.log` |
| `npm run test:timelines` | Pass · 11s | `timelines.log` |
| `npm run test:timelines:browser` | Pass · 19s | `timelines-browser.log` |
| `npm run test:5c` | Pass · 18s | `workshop.log` |
| `npm run test:5c:browser` | Pass · 40s | `workshop-browser.log` |
| `env GIT_DIR=/Users/kaoru/Documents/Codex/2026-12-19/https-kaoruixv-github-io-footballsim-https-2/work/release/.git npm run test:5c:metadata -- --catalogue` | Pass · 15s | `workshop-catalogue.log` |
| `npm run test:5c:compat -- --engine-only` | Pass · 3s | `workshop-compat-engine.log` |
