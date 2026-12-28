"""Read the verified private I1 payload without replacing a sibling worktree."""
import sqlite3
from hashlib import sha256
from functools import lru_cache
from subprocess import check_output

revision = 'ee2ea3c7dd117f9b1ca435be1ed3291091c57132'
path = 'research/db150/FootballSim-1.5.0.sqlite'

@lru_cache(None)
def regional(name):
    return check_output(['git','show',revision+':'+name])

def snapshot():
    blob = check_output(['git','show',revision+':'+path])
    db = sqlite3.connect(':memory:')
    db.deserialize(blob)
    db.execute('pragma query_only=on')
    return db,sha256(blob).hexdigest()
