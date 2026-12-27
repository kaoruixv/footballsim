"""Independent import and reproducibility checks on the checked-in research package."""
import collections
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import shutil

if not __debug__:
    sys.exit("Validation requires Python assertions")
root = Path(__file__).resolve().parent
baseline = root.parents[1]
database = Path("src/engine/club/global/database.json")
with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp) / "research/conmebol"
    dest.mkdir(parents=True)
    (Path(tmp) / database).parent.mkdir(parents=True)
    shutil.copyfile(baseline / database, Path(tmp) / database)
    for file in [*root.glob("*.tsv"), root / "build.py", root / "ids.json", root / "sources.json"]:
        shutil.copyfile(file, dest / file.name)
    subprocess.run([sys.executable, str(dest / "build.py")], check=True)
    for name in ("archive.json", "manifest.json", "ids.json"):
        assert (dest / name).read_bytes() == (root / name).read_bytes(), name

data = json.loads((root / "archive.json").read_text())
manifest = json.loads((root / "manifest.json").read_text())
assert data["archive_only"] and not manifest["complete"]
clubs = {x["club_id"]: x for x in data["clubs"]}
assert len(clubs) == len(data["clubs"])
europe = set()
for file in (baseline / "club-data/c0-18").glob("20*/core/*.json"):
    europe.update(json.loads(file.read_text())["clubs"])
for file in (baseline / "club-data/c0-18").glob("20*/reserve.json"):
    europe.update(x["id"] for x in json.loads(file.read_text())["clubs"])
assert europe and europe.isdisjoint(clubs)
catalog = data["competitions"]
assert catalog == manifest["competitions"]
for row in data["memberships"] + data["historical_memberships"]:
    assert row["club_id"] in clubs and row["competition_id"] in catalog
    assert set(row["sources"]) <= data["sources"].keys()
    assert row.get("venue") not in {"No posee", "Sin nombre", "^", "---"}
    assert clubs[row["club_id"]]["association_code"] == catalog[row["competition_id"]]["key"][:3]
for row in data["conmebol_ranking"] + data["qualification_evidence"]:
    assert row["club_id"] in clubs and row["source"] in data["sources"]
for club in clubs.values():
    assert club["strength_rating"] is None
    if club.get("parent_id"):
        parent = clubs[club["parent_id"]]
        assert parent["association_code"] == club["association_code"] and parent["club_kind"] == "senior"
    if club.get("crest_directory"):
        assert club["crest_directory"] in data["sources"]
stages = collections.Counter((e["competition_id"], e["stage"]) for e in data["qualification_evidence"])
assert stages == {("conmebol_lib", "First stage"): 6, ("conmebol_lib", "Second stage"): 13,
                  ("conmebol_lib", "Group stage"): 28, ("conmebol_sud", "First stage"): 32,
                  ("conmebol_sud", "Group stage"): 12}
assert sum(x["scope"] == "state" for x in catalog.values()) == 27
assert not any(x["key"] == "BRA5" for x in catalog.values())
assert all(not x.get("historical_only") for x in (clubs[m["club_id"]] for m in data["memberships"]))
print("PASS reproducible import, references, stages and collision check against", len(europe), "European IDs")
