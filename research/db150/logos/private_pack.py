"""Build a deduplicated local preview directory outside version control on macOS."""
import csv
import hashlib
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile

out=Path(sys.argv[1]).resolve()
base=Path(__file__).resolve().parents[1]
root=base.parent
if out.is_relative_to(root.parent) or out.exists():
    raise SystemExit('Give a fresh private directory outside the checkout')
db=sqlite3.connect((base/'FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True)
out.mkdir(parents=True)
with tempfile.TemporaryDirectory(dir=out) as tmp, (out/'manifest.csv').open('w') as f:
    writer=csv.writer(f)
    writer.writerow(['source_sha256','preview','bytes','action'])
    for sha,path,size,webp in db.execute('SELECT * FROM private_art ORDER BY sha256'):
        if webp:
            writer.writerow([sha,webp+'.webp',0,'existing pack'])
            continue
        src=root/path
        b=src.read_bytes()
        assert hashlib.sha256(b).hexdigest()==sha
        action='original'
        suffix=src.suffix
        if suffix.lower() in ('.png','.jpg','.jpeg'):
            dest=Path(tmp)/src.name
            subprocess.run(['sips','-Z','128',str(src),'--out',str(dest)],check=True,stdout=subprocess.DEVNULL)
            if dest.stat().st_size<size:
                b=dest.read_bytes()
                action='thumbnail'
        key=hashlib.sha256(b).hexdigest()+suffix
        if not (out/key).exists():
            (out/key).write_bytes(b)
        assert hashlib.sha256((out/key).read_bytes()).hexdigest()==Path(key).stem
        writer.writerow([sha,key,len(b),action])
print('Private pack',sum(p.stat().st_size for p in out.iterdir() if p.suffix!='.csv'),'bytes')
