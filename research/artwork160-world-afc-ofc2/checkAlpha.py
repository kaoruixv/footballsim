"""Verify official source and candidate PNG bytes, dimensions and alpha; run with /usr/bin/python3 (Pillow)."""
import hashlib,json,pathlib
from PIL import Image
P=pathlib.Path(__file__).resolve().parent
ROOT=P.parents[1]
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
for row in json.load(open(P/'world/manifest.json')):
 p=ROOT/row['path']; source=ROOT/row['sourcePath']; assert sha(p)==row['sha256'] and sha(source)==row['sourceSha256']; assert p.stat().st_size==row['bytes'] and source.stat().st_size==row['sourceBytes']
 im=Image.open(p).convert('RGBA'); a=im.getchannel('A'); c=a.histogram(); edges=[a.getpixel((u,v)) for u in range(im.width) for v in (0,im.height-1)]+[a.getpixel((u,v)) for v in range(1,im.height-1) for u in (0,im.width-1)]
 assert list(im.size)==row['dimensions'] and 48<=min(im.size)<=max(im.size)<=2000 and c[0] and c[255] and all(a.getpixel(t)==0 for t in ((0,0),(0,im.height-1),(im.width-1,0),(im.width-1,im.height-1)))
 if row.get('sourceDimensions'):
  orig=Image.open(source).convert('RGBA');assert list(orig.size)==row['sourceDimensions']; hist=orig.getchannel('A').histogram(); assert hist[0] and hist[255]
 else: assert source.read_bytes().startswith(b'%PDF')
 if 'supersedesSha256' in row:assert row['supersedesSha256'] not in (row['sourceSha256'],row['sha256'])
 print(row['id'],im.size,'clear',c[0],'opaque',c[255],'partial',sum(c[1:255]),'edge clear',edges.count(0),'edge opaque',edges.count(255),'edge total',len(edges))
