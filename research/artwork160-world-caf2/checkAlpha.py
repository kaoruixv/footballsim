"""Decode exact 8-bit RGB/RGBA/indexed PNGs without external libraries."""
import sys,struct,zlib,collections,pathlib
for p in sorted(pathlib.Path(__file__).resolve().parent.joinpath('world').glob('*.png')):
 b=p.read_bytes(); w,h,bd,ct,_,_,it=struct.unpack('>IIBBBBB',b[16:29])
 if bd!=8 or ct not in (2,3,6) or it: print(p.stem,w,h,bd,ct,it,'not supported');continue
 channels={2:3,3:1,6:4}[ct];raw=b'';pos=8;trns=b''
 while pos<len(b):
  n=struct.unpack('>I',b[pos:pos+4])[0];tag=b[pos+4:pos+8];d=b[pos+8:pos+8+n];pos+=12+n
  if tag==b'IDAT':raw+=d
  if tag==b'tRNS':trns=d
 data=zlib.decompress(raw);a=[];prev=[0]*(w*channels);edges=[]
 for y in range(h):
  stride=w*channels+1;row=list(data[y*stride+1:(y+1)*stride]);f=data[y*stride]
  for i in range(len(row)):
   x=row[i-channels] if i>=channels else 0;z=prev[i];c=prev[i-channels] if i>=channels else 0
   def paeth(a,b,c):
    p=a+b-c;pa,pb,pc=abs(p-a),abs(p-b),abs(p-c);return a if pa<=pb and pa<=pc else b if pb<=pc else c
   row[i]=(row[i]+(0 if f==0 else x if f==1 else z if f==2 else (x+z)//2 if f==3 else paeth(x,z,c)))%256
  aa=row[3::4] if ct==6 else [trns[i] if i<len(trns) else 255 for i in row] if ct==3 else [255]*w
  a+=aa;edges+=aa if y in (0,h-1) else [aa[0],aa[-1]];prev=row
 c=collections.Counter(a);e=collections.Counter(edges);print(p.stem,w,h,'clear',c[0],'opaque',c[255],'partial',len(a)-c[0]-c[255], 'edge clear',e[0],'edge opaque',e[255], 'edge total',len(edges))
