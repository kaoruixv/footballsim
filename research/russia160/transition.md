# Russian pyramid • integration from 80d46316

The regional port 469a1468 carries the engine, fixed Cup inputs and tests onto the UEFA worktree. The 1.5.2 profile import has a different baseline and remains separate. [Opening evidence](membership-notes.md), [dated summer fields](membership-next-notes.md) and [January construction](opening.py) distinguish sporting decisions from registrations.

| Opening | A Gold + Silver | B groups | Amateur pool IDs | Dated regional participants |
|---|---|---|---:|---:|
| 1 Jan | 10 + 10 spring | 11 / 15 / 14 / 11 | 110 | 0 |
| 1 Jul | 10 + 8 autumn | 15 / 15 / 16 / 12 | 111 | 30 |

January projects the 16 incumbents and four sporting winners conditional on licences. [RFU 3.7–3.9](https://www.rfs.ru/subject/1/documents/preview?documentId=1520#page=16) and the [18 November field review](https://www.championat.ru/football/article-6247784-vtoraya-liga-a-sezon-2025-2026-itogi-pervogo-etapa-zolota-veles-volgar-tekstilschik-mashuk-tyumen-alaniya-kto-chempion.html) inform this path. Preserve the observed 18-club autumn order, including for the First League challenger. No autumn fixtures are replayed. Division B uses 49 identified 2025 participants including seven conditional renewals and the prior Legion name, plus Murom and Avangard Kursk. These two regional assignments are projected. [Five identities](membership-next-2025-fields.csv) remain outside, including the Kazan withdrawal. Kolomna cannot occupy two levels. January status is provisional throughout. No backfill from February licences, March entries or played spring matches.

July retains the original six professional fields and 393 score observations. Three amateur pools have dated evidence. Remaining I1 records form database-only directories. Unconfirmed candidates get no sporting admissions and no fixtures. The seeded order for confirmed pools represents projected professional applications only. It never establishes an observed league champion. See [RFU account of accepted applicants](https://www.rfs.ru/news/223969).

In linked simulations the four eligible group champions or runner-up replacements fill Silver vacancies first. Relegations go to the corresponding group to maintain balanced rosters. The previous Silver ninth triggers a two-leg survival tie in the prior eight-team case under article 3.7. Project the later ten-team format with four exchanges subject to eligibility. T2 licensing, B redistribution and professional applications use simulations. Realignment, later regulations and actual licence outcomes remain unconfirmed. Keep T5 database-only. [RFU Division B article 3](https://www.rfs.ru/subject/1/documents/preview?documentId=2034#page=14) provides professional sporting routes.

[Super Cup evidence](supercup.csv) records the completed 2025 final separately. The [17 June draw](https://www.rfs.ru/news/224543) fixes both July entrants. Use the [RFU regulations, article 17](https://www.rfs.ru/subject/1/documents/preview?documentId=1458#page=11) and [double precedent](https://www.rfs.ru/cup/news/220537). One match with direct penalties. If a simulated league champion wins the Cup, the runner-up qualifies. Later dates are calendar projections. Preserve both Russian Cup historical draws, and never reconstruct unknown results.

Run `python3 -B research/russia160/buildDivisionB.py --check` and `node scripts/clubRussianPyramid.mjs`. These cover roster uniqueness, rating presence, admission gating, T2 to T5 movements, the two opening Cup draws, Super Cup qualification, full versus stepped replay and the fourth group's split.
