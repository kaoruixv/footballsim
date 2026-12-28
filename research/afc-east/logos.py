"""Offline inventory. No file in this overlay authorizes public distribution."""
from pathlib import Path
from collections import Counter, defaultdict
import csv, hashlib, io, json, struct, sys, zlib

here = Path(__file__).resolve().parent
root = here.parents[1]

def read(name):
    return json.loads((here/name).read_text())

def check(condition, detail):
    if not condition:
        raise ValueError(detail)

def emit(name, blob):
    if '--check' in sys.argv:
        check((here/name).read_text()==blob, 'stale '+name)
    else:
        (here/name).write_text(blob)

def png_size(data):
    check(data.startswith(b'\x89PNG\r\n\x1a\n') and data[12:16]==b'IHDR','PNG signature')
    w,h = struct.unpack('>II',data[16:24])
    check(0<w<=4096 and 0<h<=4096,'dimensions')
    pos=8
    stream=bytearray()
    while pos<len(data):
        length,tag=struct.unpack_from('>I4s',data,pos)
        end=pos+8+length
        check(zlib.crc32(data[pos+4:end])==struct.unpack_from('>I',data,end)[0],tag)
        if tag==b'IDAT':
            stream.extend(data[pos+8:end])
        pos=end+4
        if tag==b'IEND':
            break
    check(tag==b'IEND' and pos==len(data) and zlib.decompress(stream),'PNG data')
    return w,h

data=read('region.json')
coverage=read('coverage.json')
evidence=data['evidence']
clubs={c['club_id']:c for c in data['clubs']}
names={(c['association_code'],c['canonical_name']):cid for cid,c in clubs.items()}
# Reviewed relationships only. A parent reference is never an eligibility decision.
parents={}
pairs={
    'JPN': [('Fukushima United FC Second','Fukushima United')],
    'KOR': [('Daegu FC B','Daegu FC'),('Jeonbuk Hyundai Motors N','Jeonbuk Hyundai Motors')],
    'CHN': [(n+' B',n+suffix) for n,suffix in [('Shandong Taishan',''),('Shanghai Port',' FC'),
            ('Chengdu Rongcheng',' FC'),('Wuhan Three Towns',''),('Dalian Yingbo','')]],
    'MAS': [("Johor Darul Ta'zim II",'Johor Darul Ta’zim FC'),('Selangor II','Selangor FC'),
            ('Immigration II','Immigration'),('Negeri Sembilan II','Negeri Sembilan')],
    'VIE': [('Cong An Hanoi B','Cong An Ha Noi FC'),('PVF-CAND B','PVF-CAND'),
            ('Hanoi FC B','Hanoi FC'),('SHB Da Nang B','SHB Da Nang')],
    'AUS': [('Melbourne City Youth','Melbourne City FC'),('Central Coast Mariners Academy','Central Coast Mariners')]
           +[(n+' Youth',n) for n in ('Sydney FC','Western Sydney Wanderers','Brisbane Roar','Adelaide United','Melbourne Victory','Perth Glory')],
    'GUM': [('Guam Shipyard II','Guam Shipyard'),('NAPA Rovers FC II','NAPA Rovers FC')],
    'MNG': [('Deren-2','Deren')],
    'TPE': [('AC Taipei Reserves','Sunny Bank AC Taipei')]
}
for assoc,links in pairs.items():
    for child,parent in links:
        cid,pid=names[assoc,child],names[assoc,parent]
        check(cid!=pid and cid not in parents and clubs[cid]['club_kind'] in ('reserve','development_review'),child)
        parents[cid]=pid
check(not set(parents).intersection(parents.values()),'nested fallback')

competitions={}
tiers=defaultdict(set)
references=defaultdict(set)
index={}
for row in coverage['coverage']:
    key=row['competition_id']
    index[key,row['edition'],row['group']]=row
    for comp in [key]+([key+'.'+row['group']] if key in ('jpn_regional','aus_npl') else []):
        item=competitions.setdefault(comp,dict(host=row['host'],category='field',sources=[]))
        url=data['sources'][row['source_id']]['url']
        if url not in item['sources']:
            item['sources'].append(url)
for row in data['memberships']:
    field=index[row['competition_id'],row['edition'],row['group']]
    cid=row['club_id']
    tiers[field['host'],str(field['tier'] or 'parallel')].add(cid)
    references[cid].update(row['source_ids'])
cup_ids='jpn_emperor jpn_league_cup kor_cup chn_fa_cup tha_fa_cup tha_league_cup mas_fa_cup mas_cup vie_cup aus_cup hkg_fa_cup hkg_senior_shield ind_super_cup ind_durand sgp_cup cam_hun_sen ban_federation bru_fa_cup mac_fa_cup mdv_fa_cup mdv_charity mdv_president mdv_winners'.split()
for cid,cup in zip(cup_ids,evidence['cups'],strict=True):
    check(cid[:3].upper()==cup['association'] and cid not in competitions,cid)
    competitions[cid]=dict(name=cup['name'],host=cup['association'],category='cup',sources=[cup['url']])
for entry in read('competition-scope.json'):
    cid=entry['id']
    check(cid not in competitions,cid)
    competitions[cid]=dict(name=entry['name'],host=cid[:3].upper(),category=entry['category'],sources=[entry['url']])

legacy={p.stem:p for p in (root/'club-data/c0-18/crests').iterdir() if p.suffix in ('.png','.svg')}
registry=read('../../src/data/competitionLogos.json')
check(not set(legacy).intersection(clubs),'review existing crest before adding')
check(not any(k.lower().replace('.','_') in competitions for k in registry),'review existing competition logo')
existing=read('integration-references.json')
pinned={}
for path,r in existing.items():
    cid=r['id']
    check(Path(path).stem==cid and r['name']==clubs[cid]['canonical_name'] and cid not in pinned,cid)
    if '--integration' in sys.argv:
        check(hashlib.sha256((root.parent/'150-database'/path).read_bytes()).hexdigest()==r['file_sha256'],path)
    pinned[cid]=path

licenses={
    'Commons PD-textlogo':'Commons simplicity assessment. Verify local threshold and trademark restrictions.',
    'CC-BY-4.0':'https://creativecommons.org/licenses/by/4.0/ Credit creator, link original and licence, identify changes.',
    'CC-BY-SA-4.0':'https://creativecommons.org/licenses/by-sa/4.0/ Credit creator, link original and licence, identify changes, share adaptations alike.'
}
assets={}
digests={r['file_sha256'] for r in existing.values()}
for a in read('asset-sources.json'):
    cid=a['entity_id']
    check(cid not in assets and cid not in pinned and cid in (competitions if a['kind']=='competition' else clubs),cid)
    check(a['file']=='logos/'+cid+'.png' and a['license'] in licenses and a['author'] and
          a['page'].startswith('https://commons.wikimedia.org/wiki/File:') and
          a['url'].startswith(('https://upload.wikimedia.org/','https://thumb.wikimedia.org/')),cid)
    raw=(here/a['file']).read_bytes()
    digest=hashlib.sha256(raw).hexdigest()
    check(digest==a['sha256'] and digest not in digests,cid)
    digests.add(digest)
    assets[cid]=dict(a,size=png_size(raw),bytes=len(raw),format='PNG')
check({p.name for p in (here/'logos').iterdir()}=={cid+'.png' for cid in assets},'untracked images')
check(sum(a['kind']=='crest' for a in assets.values())==coverage['crest_assets'],'count')
audit={}
for cid,c in clubs.items():
    parent=parents.get(cid)
    status=assets[cid]['kind'] if cid in assets else 'external_review' if cid in pinned else 'missing'
    directory=evidence['crest_directory_leads'].get(c['association_code'])
    check(references[cid],cid)
    audit[cid]=dict(name=c['canonical_name'],association=c['association_code'],status=status,
        sources=sorted(references[cid]),directory=evidence['references'].get(directory),
        parent_id=parent,external=pinned.get(cid),
        fallback_asset=parent if status=='missing' and assets.get(parent,{}).get('kind')=='crest' else None)
for cid,lead in read('logo-leads.json').items():
    check(lead['url'].startswith('https://'),cid)
    competitions[cid]['lead']=lead
for cid,item in competitions.items():
    item['status']='competition' if cid in assets else 'missing'
    check(all(s.startswith('https://') for s in item['sources']),cid)

output=io.StringIO()
writer=csv.writer(output,lineterminator='\n')
writer.writerow(['host','tier','entities','crest_or_logo','wordmark_only','external_review','missing','missing_ids'])
def summarize(host,tier,ids,records):
    counts=Counter(records[i]['status'] for i in ids)
    writer.writerow([host,tier,len(ids),counts['crest']+counts['competition'],counts['wordmark'],
                     counts['external_review'],counts['missing'],' '.join(sorted(i for i in ids if records[i]['status']=='missing'))])
for (host,tier),ids in sorted(tiers.items()):
    summarize(host,tier,ids,audit)
for host in sorted({v['host'] for v in competitions.values()}):
    summarize(host,'competitions',[k for k,v in competitions.items() if v['host']==host],competitions)
summary=dict(clubs=Counter(c['status'] for c in audit.values()),competitions=Counter(c['status'] for c in competitions.values()),
             parent_links=len(parents),legacy_club_keys=len(legacy),legacy_competition_keys=len(registry))
manifest=dict(as_of=coverage['as_of'],summary=summary,licenses=licenses,
    usage='Private review only. Retain attribution. Trademark, territorial rights and edition review pending. External references have no licence grant. No runtime activation.',
    provenance='PNG previews as received via web retrieval. Original works linked by page. Club source keys resolve in region.json. Competition sources establish scope only.',
    assets=assets,clubs=audit,competitions=competitions)
emit('logo-manifest.json',json.dumps(manifest,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
emit('logo-gaps.csv',output.getvalue())
print('PASS',summary)
