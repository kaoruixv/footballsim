"""Check staged badges and reproduce the per-association gap ledger offline."""
from collections import defaultdict
from pathlib import Path
import hashlib
import json
import struct
import zlib

ROOT = Path(__file__).resolve().parent


def check_png(data, sizes=(160,)):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('PNG signature')
    pos, chunks, pixels = 8, [], bytearray()
    while pos < len(data):
        size, tag = struct.unpack_from('>I4s', data, pos)
        end = pos + 8 + size
        if zlib.crc32(data[pos+4:end]) != struct.unpack_from('>I', data, end)[0]:
            raise ValueError('PNG checksum')
        if tag == b'IDAT':
            pixels.extend(data[pos+8:end])
        chunks.append(tag)
        pos = end + 4
    w, h = struct.unpack_from('>II', data, 16)
    if (chunks[0] != b'IHDR' or chunks[-1] != b'IEND' or min(w,h) < 1 or
            max(w,h) not in sizes or data[24:29] != bytes([8,6,0,0,0]) or
            len(zlib.decompress(pixels)) != h*(1+4*w)):
        raise ValueError('PNG dimensions or encoding')


def audit():
    def load(name):
        return json.loads((ROOT / name).read_text(encoding='utf8'))

    clubs = {r['club_id']:r for r in map(json.loads, (ROOT/'clubs.jsonl').read_text().splitlines())}
    rows = list(map(json.loads, (ROOT/'memberships.jsonl').read_text().splitlines()))
    rules = load('competitions.json')
    art = load('logo-manifest.json')
    systems = {**rules['systems'], **art['additional_competition_keys']}
    existing = {p.stem for p in (ROOT/'../../club-data/c0-18/crests').iterdir()}
    if existing & clubs.keys() or systems.keys() & load('../../src/data/competitionLogos.json').keys():
        raise ValueError('review existing badge before reuse')
    ids, hashes = set(), set()
    for asset in art['assets']:
        i, digest = asset['id'], asset['sha256']
        club = i in clubs
        if (asset['name'] != (clubs[i]['canonical_name'] if club else systems[i])
                or asset['kind'] != ('club' if club else 'competition')
                or i in ids or digest in hashes or asset['path'] != f'logos/{digest}.png'
                or not asset['page'].startswith('https://commons.wikimedia.org/')
                or not asset['url'].startswith(('https://upload.wikimedia.org/', 'https://thumb.wikimedia.org/'))
                or not asset['credit'] or asset['license'] not in ('PD-textlogo','CC BY-SA 4.0')
                or (asset['license']=='CC BY-SA 4.0' and not asset.get('license_url'))):
            raise ValueError(asset)
        data = (ROOT/asset['path']).read_bytes()
        if hashlib.sha256(data).hexdigest() != digest or len(data) != asset['bytes']:
            raise ValueError(asset['path'])
        check_png(data)
        hashes.add(digest)
        ids.add(i)
    if hashes != {p.stem for p in (ROOT/'logos').glob('*.png')}:
        raise ValueError('untracked badge')
    fallback = art['optional_parent_fallback']
    external = set()
    for ref in load('integration-artwork.json')['references']:
        i = ref['id']
        if (i in external or i in ids or i in fallback or not ref['rights']
                or not ref['url'].startswith('https://') or len(ref['sha256']) != 64
                or (i not in systems if ref['method']=='league' else i not in clubs)
                or (ref['method']=='parent' and ref['owner'] not in clubs)):
            raise ValueError(ref)
        external.add(i)
    groups, participants = defaultdict(set), set()
    for comp, season, _, cid, name, src, status, ground, parent in rows:
        if status in ('cup','superseded'):
            continue
        groups[clubs[cid]['association_code'],comp].add(cid)
        participants.add(cid)
    for cid in clubs.keys()-participants:
        groups[clubs[cid]['association_code'],'cup_only'].add(cid)
    mls = {r[4]:r[3] for r in rows if r[0]=='mls'}
    for child, parent in fallback.items():
        if (child in ids or parent not in ids or child == parent
                or clubs[child]['association_code'] != clubs[parent]['association_code']
                or not any(r[3]==child and (mls.get(r[8])==parent if r[0]=='mlsnp' else r[8]==clubs[parent]['canonical_name'])
                           and r[6] in ('affiliate','reserve_no_promotion') for r in rows)):
            raise ValueError(child)
    def level(key):
        if key in ('ab','pr','bc','qc','qc2','qc3','on1','on2','on3'):
            return 'provincial'
        if key == 'cup_only':
            return 'cup_only'
        levels = dict(mls='T1', cpl='T1', usl_c='T2', usl_1='T3', mlsnp='T3',
                      mex_ligamx='T1', mx_exp='T2', mx_pp='T3', mx_a='T3', mx_b='T3',
                      tdp='F4', slv_asc='T2', jam2='F2', tri2='F2', dom2='F2')
        return levels.get(key, ('F' if key.endswith('3') else 'T') + key[-1])

    leads, urls = set(), set()
    entries = {(r[3],r[0]) for r in rows}
    for i, system, label, page, url in map(json.loads, (ROOT/'crest-sources.jsonl').read_text().splitlines()):
        if ((i,system) not in entries or i in leads or i in ids or i in external or i in fallback
                or not label.strip() or url in urls or not page.startswith('https://')
                or not url.startswith(('https://images.mlssoccer.com/', 'https://cdn.resfu.com/img_data/equipos/'))):
            raise ValueError((i,system,url))
        leads.add(i)
        urls.add(url)
    for system, label, page, url in load('association-index.json')['competition_leads']:
        if (system not in systems or system in ids | external | leads or url in urls
                or not url.startswith('https://cdn.resfu.com/') or not page.startswith('https://')):
            raise ValueError(system)
        leads.add(system)
        urls.add(url)

    private = load('review-artwork.json')
    previews, preview_urls = set(), set()
    hashes.update(x['sha256'] for x in load('integration-artwork.json')['references'])
    for x in private['assets']:
        i, digest = x['id'], x['sha256']
        club = i in clubs
        if (i in ids | external | previews | fallback.keys() or digest in hashes
                or x['path'] != f'review-artwork/{digest}.png'
                or x['name'] != (clubs[i]['canonical_name'] if club else systems[i])
                or x['kind'] != ('club' if club else 'competition')
                or (x['system'] != i if not club else
                    (i,x['system']) not in entries and not (x['system']=='cup_only' and i not in participants))
                or x['release_allowed'] is not False or x['rights']!='unverified'
                or not x['page'].startswith('https://') or not x['url'].startswith('https://')
                or not x['label'] or x['url'] in preview_urls or len(x['download_sha256'])!=64):
            raise ValueError(x)
        data = (ROOT/x['path']).read_bytes()
        if hashlib.sha256(data).hexdigest()!=digest or len(data)!=x['bytes']:
            raise ValueError(x['path'])
        check_png(data, (60,120))
        previews.add(i)
        preview_urls.add(x['url'])
        hashes.add(digest)
    if {p.stem for p in (ROOT/'review-artwork').glob('*.png')} != {x['sha256'] for x in private['assets']}:
        raise ValueError('untracked review file')
    options = private['optional_parent_fallback']
    for child, parent in options.items():
        if (child in ids | external | previews | fallback.keys() or parent not in previews
                or clubs[child]['association_code']!=clubs[parent]['association_code']):
            raise ValueError((child,parent))
    mapped = ids | external | previews | fallback.keys() | options.keys()
    pending = leads - mapped

    def summary(group):
        return dict(total=len(group), direct=len(group & ids), optional_parent=len(group & fallback.keys()),
                    unresolved=len(group - ids - fallback.keys()),
                    external_review=len(group & external), source_only=len(group & pending),
                    private_downloads=len(group & previews), private_parent_options=len(group & options.keys()),
                    no_mapping=len(group - mapped))
    archive_gaps = defaultdict(list)
    for row in load('cup-history.json')['clubs'] + load('island-history.json')['clubs']:
        archive_gaps[row['association_code']].append(row['club_id'])
    return dict(clubs=summary(set(clubs)), competitions=summary(set(systems)),
                archive_only_missing_by_association=dict(sorted(archive_gaps.items())),
                competition_gaps=sorted(systems.keys()-ids),
                competition_no_mapping=sorted(systems.keys()-mapped),
                by_association_and_system=[
                    dict(association=code, system=key, tier=level(key), **summary(group),
                         external_review_ids=sorted(group & external),
                         source_only_ids=sorted(group & pending),
                         no_mapping_ids=sorted(group-mapped),
                         missing_ids=sorted(group-ids-fallback.keys()))
                    for (code,key),group in sorted(groups.items())])


if __name__ == '__main__':
    print(json.dumps(audit(), indent=2))
