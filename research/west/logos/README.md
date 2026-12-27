# Western Europe artwork for private 1.5.0 staging

[Logos from football-logos.cc](https://football-logos.cc/) via [JoseArroyave/football-logos](https://github.com/JoseArroyave/football-logos). Keep this visible credit, the [usage restrictions](https://football-logos.cc/license/) and [mirror licence](LICENSE-JoseArroyave.txt). Artwork belongs to its respective owners. The mirror licence alone cannot clear third-party marks. No public release, promotional, endorsement or commercial use is approved by this audit.

## Import

Load manifest.json after comparing regionalData with the west.json digest in the parent directory's manifest. Join clubs by the exact opaque ID including percent escapes. Join competitions by code, never by its translated name. Resolve asset values through assets by SHA-256. Paths are repository-relative. Retain baseline assets in place. Import new files by content hash, reusing existing 1.5.0 objects. Do not copy this research directory into public. No public rights grant was verified.

The audit uses the local 1.5.0 database worktree's frozen badge provenance, flagged identities and additions. The 252 staged files include 217 club SVGs checked against Git blob IDs, two club PNGs and 33 competition images from that shared worktree. No runtime mapping is changed. The 217 downloads are research candidates pending visual, edition and owner checks. Catalogue labels and file hashes alone cannot prove a current official badge. See rights.json for separate source leads, including historical marks unsuitable for automatic substitution.

Direct files take priority. An unambiguous same-identity asset can follow a club across dates. Only a dated, linked B, C or youth team can use a parent fallback. Do not inherit through conflicting artwork. Nine withheld references retain the original fallback path for manual review. A review flag blocks automatic import. The 96-pixel decode check found matching previews for the parent and reserve sides of Atalanta and FC Zürich. Preserve those original files and deduplicate any generated variants at integration.

## FA Trophy artwork review

For private staging use preferredAsset when present, otherwise asset. Keep asset as the original dated reference. Resolve both through the same assets dictionary and apply the selected file's restrictions. The preference covers 53 clubs with two visually inspected files each. It grants no rights and makes no claim about the exact day a club started using a variant.

The pairReview key joins trophy-pairs.json to ../cups/identities.json. January and July identify the source memberships. The review compared both files side by side on a neutral background at 110 pixels with AppKit. Prefer a clear and compact rendering of the same design. Keep the league raster when SVG rendering loses detail, including FC United of Manchester's shield. Use Whitby's ordinary league badge outside an explicitly commemorative context. Additional references document variants. Recheck the choice if either hash or identity changes. The 53 preferred files total 5,708,180 bytes versus 16,755,102 for all 106 originals. Both sets remain on disk.

## Coverage

coverage.csv counts dated memberships by association and tier. The mapped review count overlaps the mapped columns. gaps.csv lists missing and disputed club assignments. competition-gaps.csv separates missing assets from organizer or event stand-ins. A league-wide image may legitimately serve multiple groups. UEFA.cl, UEFA.el and UEFA.co retain the existing art. No new competition codes have been invented.

Run python3 research/west/logos/audit.py --check from the repository root for offline integrity. With sharp available, node research/west/logos/decode.cjs also rasterizes and compares all referenced files in memory. Rebuild after any membership edit, then rerun the regional validator.
