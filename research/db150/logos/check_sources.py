"""Check the pinned artwork handoffs when their Git objects are available."""
from collections import Counter
from pathlib import Path
import hashlib
import json
import subprocess

d = Path(__file__).resolve().parent
refs = dict(line.split() for line in (d/'revisions.txt').read_text().splitlines())
assert len(refs)==8
assets = json.loads((d/'additions.json').read_text())
counts = Counter()
requests = {}
for path,row in assets.items():
    if row.get('region') not in refs:
        continue
    region = row['region']
    source = row['regional_path']
    assert source.startswith('research/') and '..' not in Path(source).parts
    requests[refs[region]+':'+source] = row['source_sha256']
    counts[region] += 1
assert counts.keys()==refs.keys()
east = refs['uefa-east']+':research/uefa-east/logos/parent-links.json'
requests[east] = None
result = subprocess.check_output(['git','cat-file','--batch'],cwd=d,
                                  input=('\n'.join(requests)+'\n').encode())
offset = 0
for key, expected in requests.items():
    newline = result.index(b'\n',offset)
    header = result[offset:newline].split()
    assert header[1]==b'blob',key
    offset = newline+1
    data = result[offset:offset+int(header[2])]
    offset += len(data)+1
    if key==east:
        assert json.loads(data)==json.loads((d/'east-parents.json').read_text())
    else:
        assert hashlib.sha256(data).hexdigest()==expected,key
assert offset==len(result)
print('PASS regional source files and parent evidence',dict(counts))
