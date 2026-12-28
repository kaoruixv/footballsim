# West and Central Asia logo review · 27 December 2026

Use with [regional.json](../regional.json) for private 1.5.0 staging. Match its SHA-256 against [manifest.json](manifest.json). The regional payload matches the pinned integration revision. No game pack changes are required.

## Inventory

The baseline scan matched regional IDs against 3,570 C0.18 crest filenames, 301 competition mappings and the competition asset directory. No direct matches were found. This does not rule out unlinked artwork under other names.

| Entity | Total | Local candidates | Existing integration candidates | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| Clubs | 686 | 10 | 5 | 671 |
| Competitions | 86 | 2 | 2 | 82 |

The 13th PNG is a historical Arab Club Champions Cup wordmark. It and the UAE organizer emblem remain unresolved for current competition use. None of the 13 identified parents has an available crest for reuse. Do not infer parentage from a suffix. Keep the Qatar guest outside club identities.

- [coverage.csv](coverage.csv) counts distinct IDs within each tier across the sampled editions. Clubs that move count once per tier. The three draw-only exceptions have no tier. Qatar F3 has no confirmed pathway. Turkmenistan F2 covers documented entrants only.
- [gaps.csv](gaps.csv) lists IDs without a direct candidate. All 772 entries also require publication review. Candidate availability does not establish currency, licence or release readiness.
- The 39 division IDs are from the regional groups. The 32 domestic cup and super cup keys and 15 additional competition keys are stable research identifiers. Crosswalk them to the competition registry before use. The inventory includes historical and suspended competitions. Context links are research leads, not proof that an edition took place.
- [catalogue.json](catalogue.json) records the competition index, official directories, QSL download leads and AFC rights guidance. [profiles.json](profiles.json) maps club IDs to listing names, team pages and regional source keys. Seven of 212 pages failed or returned differing names. Keep these on hold.
- [venue-evidence.json](venue-evidence.json) contains 190 listed venues and capacities from matching profile pages, including 153 clubs without prior ground rows. Join by club ID and retain observations separately. Never overwrite a sourced fixture venue or infer a match location. The source date is the review date, not an effective date.

## Asset handling

Read the entity state before accessing an image. Local and historical paths are relative to this directory. External and mismatch paths refer to the pinned Git revision in [integration.json](integration.json). Preserve those files. Exclude mismatches and historical marks from current use. Commons alternatives do not grant rights to the external copies.

[commons.json](commons.json) records file-page declarations, credits, rejected leads and preview provenance. The preview hash covers the retrieved rendition. The asset hash covers the resized PNG. [terms.json](terms.json) applies to the entire manifest. Keep release disabled until original rights, edition and rendering have been checked. Some opaque previews lose contrast on dark backgrounds. Retrieve the authorized original before replacing these. Do not generate missing crests or use a federation fallback as an official competition logo.

## Verification

Run `python3 -B audit.py` here for deterministic regeneration comparison, PNG checks, ID and source joins, baseline collision and duplicate digest checks. Add `--integration` with the pinned Git objects available to verify the other eight files and regional payload. Use `--write` to regenerate the manifest and CSVs after input changes. The offline checks cannot certify logo identity or permission.
