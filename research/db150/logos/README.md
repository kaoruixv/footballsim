# 1.5.0 logo audit

The eight revisions in [revisions.txt](../revisions.txt) supply the identity and membership
scope. The scan covers every C0.18 crest, both core and reserve snapshots, the original
competition manifest, active and snapshot entries in the R3 audit, and competition codes
represented in 1.5.0 memberships. A generic reserve pool has no competition badge.
The R3 list includes research candidates. Uncoded descriptions of cups do not create
new competitions. The code inventory does not certify every tournament worldwide.

| Start | Mapped clubs | Mapped feeder clubs |
| --- | ---: | ---: |
| January | 4,458 / 17,049 | 476 / 8,883 |
| July | 4,307 / 16,789 | 504 / 8,570 |

Snapshot figures exclude reserve pools and playoffs. The catalogue maps 4,790 of
20,351 identities including 358 parent links and two aliases. 15,561 are missing.
639 of 11,260 distinct feeder IDs have a mapping. [Private regional leads](../private-art.csv)
are indexed separately by digest and entity. Source labels and licence claims remain subject
to rights and edition review. See the [handoff](../HANDOFF.md) for preview reproduction.
Read the baseline assignment history below against its original artwork pins.

* [associations.csv](associations.csv) counts distinct clubs by host and start.
  Its competition totals cover both starts combined. The largest remaining feeder
  gaps include Romania, Greece, Germany and Spain.
* [coverage.csv](coverage.csv) counts distinct clubs per host, tier, role and date.
  Flagged mappings are a subset of direct and alias counts. One club may play in
  multiple competitions. [gaps.csv](gaps.csv) lists missing IDs by home association.
* [competitions.csv](competitions.csv) lists host, tier, role and code for both starts
  combined. 808 of 1,252 codes have a mapping. Of 507 additions, 231 use organizer
  artwork and one uses the German finals event mark. Albania's cup has its own mark.
  Its super cup and both Andorran competitions use federation badges. The original
  301 entries include legacy shared and edition-specific branding.
* [review.csv](review.csv) contains 43 unresolved identity or parent holds without
  an assigned crest. [resolved.csv](resolved.csv) covers the 163 prior assignments
  and four newly sourced ones. Inspected 125 shared mappings across 62 designs,
  21 variant pairs, five ambiguous aliases and 16 linked ID cases. The decisions
  apply only to the selected artwork. They do not authorize identity merges.
  Candidate hashes, peers, names, labels and flag sets must match on rebuild.
  Identity and alias holds still block inheritance. A confirmed variant choice
  can supply a reserve through an independently recorded parent link.
* [duplicates.csv](duplicates.csv) groups physical files by encoded content.
  Exact hash checks cannot detect every near-duplicate or visually incorrect mark.
  New regional files were matched by ID and source checksum. Additional repository
  matches used association and normalized club names, with ambiguous cases excluded.
  Bulk matches still need individual visual and edition review.

## Provenance and permission

In SQLite, join membership to crest by club_id and crest to artwork by path.
The owner column identifies the canonical source club. crest_family records
regional parent evidence. An unambiguous same-association relationship and a
clear direct or alias mapping are required for parent reuse. crest_lead stores
discovery pages separately. Join logo_scope to competition_logo by code.
Source terms remain attached to each file even when multiple paths share bytes.

[baseline.json](baseline.json) is the checksum-matched C0 source projection.
Its columns are SHA-256, URL, permission indicator, source layer and provider label.
[project.py](project.py) regenerates it only with the original sibling C0 workspace.
The separate [artwork revisions](revisions.txt) pin all eight regional handoffs.
The source check compares 411 images and the eastern parent links to Git objects.
[additions.json](additions.json) records regional evidence, repository paths or web previews,
source page, original URL, preview hash, normalized PNG hash and intended assignments.
Credit football-logos.cc via JoseArroyave/football-logos. Preserve
[LICENSE-JoseArroyave.txt](LICENSE-JoseArroyave.txt) and individual credits.
Restrict use to noncommercial research pending clearance. Source licence labels
remain as reported and do not imply trademark permission. Previews were trimmed where appropriate and quantized at up to 128 px. The file
hashes describe the local representations. Dates of historical logo use and
redistribution rights are unverified. All new marks remain private pending clearance.
Do not publish this branch's public directory or asset pack without rights review.

## Reproduction

Run from repository root with Python 3.10+ and assertions enabled.

    python3 -B research/db150/build.py
    python3 -B research/db150/validate.py
    python3 -B research/db150/logos/validate.py

With the pinned regional Git objects available, also run

    python3 -B research/db150/logos/check_sources.py

To refresh assets.json or generate a private download candidate, use Node with
sharp 0.35.6 available and an empty destination outside the checkout. Repeat the
database build and validation after refreshing the inventory.

    node research/db150/logos/pack.cjs ../150-logo-pack-final
    python3 -B research/db150/build.py
    python3 -B research/db150/logos/validate.py ../150-logo-pack-final

The packer decodes each image, bounds large SVG viewports, hashes RGBA pixels,
encodes WebP at quality 88 and decodes the result. Inventory columns are original
SHA-256, bytes, rendered pixel digest, WebP SHA-256 and bytes. Use the WebP digest
plus .webp as the filename. Library versions may affect encoding. The local pack
has 4,931 files (30,979,056 bytes) from 5,060 originals (170,194,614 bytes).
Savings apply only to this optional pack. C0.18 release checksums remain intact.
