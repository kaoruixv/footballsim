"""Verify exact original and runtime-candidate bytes and transparent PNG canvas. Run with /usr/bin/python3 (Pillow)."""
import hashlib,json,pathlib
from PIL import Image
P=pathlib.Path(__file__).resolve().parent
ROOT=P.parents[1]
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
for category,file in [('fresh',P/'world/manifest.json'),('parent',P/'reserve-aliases.json'),('held',P/'holds.json')]:
 for x in json.load(open(file)):
  p=ROOT/(x.get('path') or x['localSource']); assert sha(p)==x['sha256']; im=Image.open(p).convert('RGBA'); a=im.getchannel('A'); c=a.histogram(); edges=[a.getpixel((u,v)) for u in range(im.width) for v in (0,im.height-1)]+[a.getpixel((u,v)) for v in range(1,im.height-1) for u in (0,im.width-1)]
  print(category,x['id'],im.size,'clear',c[0],'opaque',c[255],'partial',sum(c[1:255]),'edge clear',edges.count(0),'edge opaque',edges.count(255),'edge total',len(edges))
  if category=='fresh':
   source=ROOT/x['sourcePath']; assert sha(source)==x['sourceSha256'] and source.stat().st_size==x['sourceBytes']; assert list(im.size)==x['dimensions'] and p.stat().st_size==x['bytes']; assert 48<=min(im.size)<=max(im.size)<=2000; assert c[0] and c[255] and all(a.getpixel(t)==0 for t in ((0,0),(0,im.height-1),(im.width-1,0),(im.width-1,im.height-1)))
   orig=Image.open(source).convert('RGBA'); assert list(orig.size)==x['sourceDimensions']; hist=orig.getchannel('A').histogram(); assert hist[0] and hist[255]
   if 'supersedesSha256' in x:assert x['supersedesSha256'] not in (x['sourceSha256'],x['sha256'])
  elif category=='held':assert c[255]==im.width*im.height
