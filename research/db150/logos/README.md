# 1.5.0 logo audit

The eight revisions in [revisions.txt](../revisions.txt) supply the identity and membership
scope. The scan covers every C0.18 crest, both core and reserve snapshots, the original
competition manifest, active and snapshot entries in the R3 audit, and competition codes
represented in 1.5.0 memberships. A generic reserve pool has no competition badge.
The R3 list includes research candidates. Uncoded descriptions of cups do not create
new competitions. The code inventory does not certify every tournament worldwide.

| Start | Mapped clubs | Mapped feeder clubs |
| --- | ---: | ---: |
| January | 3,562 / 16,498 | 161 / 8,448 |
| July | 3,406 / 16,015 | 177 / 7,906 |

Snapshot counts exclude generic pools and playoff rows. The full identity catalogue
includes clubs outside both starts. It has 3,907 mappings including 289 parent fallbacks,
163 mapped records under review and 15,837 missing. No ID was changed. The 71 new
club images and the optimized pack have no runtime dependency.

* [coverage.csv](coverage.csv) counts distinct clubs per host, tier, role and date.
  Flagged mappings are a subset of direct and alias counts. One club may play in
  multiple competitions. [gaps.csv](gaps.csv) lists missing IDs by home association.
* [competitions.csv](competitions.csv) lists host, tier, role and code for both starts
  combined. 575 of 1,196 codes have a mapping. Of 274 additions, 117 use organizer
  artwork and one uses the German finals event mark. Albania's cup has its own mark.
  Its super cup and both Andorran competitions use federation badges. The original
  301 entries include legacy shared and edition-specific branding.
* [review.csv](review.csv) lists potential identity, parent, alias, conflicting artwork
  and cross-ID reuse issues. [duplicates.csv](duplicates.csv) groups physical files
  by encoded content. A shared badge alone cannot establish club continuity.
  The audit checks relationships, file identity, known review holds and sharing.
  Visual selection covered new images. Existing graphics still need individual
  visual and edition checks before sign-off.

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
[additions.json](additions.json) records visually selected web image previews,
source page, original URL, preview hash, normalized PNG hash and intended assignments.
Previews were trimmed where appropriate and quantized at up to 128 px. The file
hashes describe the local representations. Dates of historical logo use and
redistribution rights are unverified. All new marks remain private pending clearance.
Do not publish this branch's public directory or asset pack without rights review.

## Reproduction

Run from repository root with Python 3.10+ and assertions enabled.

    python3 -B research/db150/build.py
    python3 -B research/db150/validate.py
    python3 -B research/db150/logos/validate.py

To refresh assets.json or generate a private download candidate, use Node with
sharp 0.35.6 available and an empty destination outside the checkout. Repeat the
database build and validation after refreshing the inventory.

    node research/db150/logos/pack.cjs ../150-logo-pack
    python3 -B research/db150/build.py
    python3 -B research/db150/logos/validate.py ../150-logo-pack

The packer decodes each image, bounds large SVG viewports, hashes RGBA pixels,
encodes WebP at quality 88 and decodes the result. Inventory columns are original
SHA-256, bytes, rendered pixel digest, WebP SHA-256 and bytes. Use the WebP digest
plus .webp as the filename. Library versions may affect encoding. The local pack
has 3,880 files (24,657,384 bytes) from 4,009 originals (163,235,151 bytes).
Savings apply only to this optional pack. C0.18 release checksums remain intact.
