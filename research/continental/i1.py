"""Reproduce the current I1 overlay without editing either branch's SQLite file."""
import sqlite3,subprocess
from pathlib import Path
base=Path(__file__).resolve().parents[2]
version='8c999bd4'
def snapshot():
    db=sqlite3.connect(':memory:')
    db.deserialize(subprocess.check_output(['git','show',version+':research/db150/FootballSim-1.5.0.sqlite'],cwd=base))
    assert db.execute('select count(*) from club').fetchone()==(20351,)
    return db
