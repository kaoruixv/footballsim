# Russian and feeder club crests — 1.6.0 research handoff

Audited 1.5.2 baseline `3d1d42d3` before Russian expansion. This is a read-only identity/artwork audit, not a crest import or redistribution grant. Run `python3 research/russia160/crestAudit.py` against the pinned baseline input files. Actual nonempty bundled paths are checked through the equivalent direct/alias/reserve fallback order; generated expansion members have no direct profile crest. Held files are separated by exact filename in the local-preview manifest. `bundled existing` means resolvable and not in that manifest, **not** a newly verified permission. I1 counts are candidate research coverage, not published league admissions.

| Club scope | Jan 2026 bundled / total | July 2026 bundled / total | Holds included |
|---|---:|---:|---|
| Existing explicit runtime feeder divisions | 0/551 | 9/128 | none |
| Broader I1 feeder/pool/amateur research | 882/9,787 | 918/9,476 | 20 Jan, 25 July |
| Russia prospective tier 3 | 5/20 | 3/17 | none |
| Russia prospective tier 4 | 3/58 | 3/58 | none |
| Russia prospective tier 5 | 0/111 | 0/111 | none |
| Russian Cup full opening pack | 34/101 | 36/103 | none |
| Russian Cup lower/independent pool | 2/69 | 2/69 | none |

Runtime feeder counts independently match the existing `research/artwork152/competition-crest-coverage.csv` exactly (43 fields Jan and 8 July, with no overlapping IDs in those fields). I1 Russia T3–5 membership observations remain undated in the pinned DB: no new playable/admissible field inference is made here.

## Exact-byte opportunities and holds

- **No new safe bundled checksum-backed assignments** found (`crestReuseCandidates.csv` is header-only). Earlier aliases already cover such eligible matches. Do not copy similarly named crests, unrelated successor or generic artwork.
- Seven currently unmapped January feeder IDs have exact local, but publication-unverified private bytes: three Ghana (Debibi United, AshantiGold '04, Port City), one South Africa (Leruma United) and three Tanzania (Geita Gold, Kagera Sugar, Polisi Tanzania). The bytes remain out of public/runtime assets.
- Russia prospective T3/T4: four local but unlicensed redistribution leads (Astrakhan, Dynamo Bryansk, Khimik Dzerzhinsk, Spartak Nalchik), plus unchanged existing assignments. Their exact source file, checksum and source terms are in `crestQueue.csv`. None of the 111 prospective Tier 5 identities has an exact artwork source.
- Global broader feeder/cup candidate queue includes 31 distinct license-tagged local missing IDs (57 club-anchor rows). All still require edition, identity and rights/trademark compliance review. Discovery-only, including Brazilian leads and other Americas, Norway, NZ and Morocco; exact rows in queue.
- Prioritize Russian T3/T4, current runtime feeder clubs with credible promotion routes, and independent cup participants before unactivated I1 feeder pools. No feeder league logo work.

## Cup ID mismatch — integration blocker

The existing Russian Cup uses a 69-club lower/independent pool. Only two exact IDs exist in I1; the 67 others are separate older IDs. `crestCupIdentityLeads.csv` contains 40 unique same-association normalized-name candidates, 27 unresolved names and the two exact I1 IDs. **Do not automatically merge on these names.** Reconcile each proven identity with source dates and membership, preserve old-save replay (existing cup fixture IDs), and map new cup draws to verified league IDs exactly once. Three of the candidate joins have private source crest bytes but no reuse grant. These leads are also available to the Russia membership agent and engine lead. `crestCupTransliterationLeads.csv` additionally records 20 manual alternate-name/geography candidates among the 27 not matched by normalization (especially check Football School Chita versus Чита for legal continuity); seven remain without such a candidate. Neither CSV is an alias import file.

Validation: exact counts reproduced twice and the current baseline feeder totals independently checked against the real-renderer audit CSV; checksum validation via SHA-256 for each sourced file. No runtime, art, release version, Git state or deployment changed by this audit.
