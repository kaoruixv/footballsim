"""Build the offline membership staging tables. Run with Python 3.10+."""
import csv, hashlib, json, re, unicodedata, subprocess
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ENGINE = ROOT / 'src/engine/club'
DATA = ROOT / 'club-data/c0-18'
DATES = ['2026-01-01','2026-07-01']
DEPTH = {k:3 for k in 'UKR ROU SRB GRE ISL CZE SVK HUN BUL CRO BIH'.split()}
DEPTH.update(dict.fromkeys('RUS TUR POL NOR SWE'.split(),4), DEN=5)

def read(path):
    return json.loads(path.read_text())

def key(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s.casefold().replace('ı','i')) if c.isalnum())

def identifier(s):
    return hashlib.sha256(s.encode()).hexdigest()[:20]

def save(name,rows):
    with (HERE/name).open('w') as f:
        for r in rows:
            f.write(json.dumps(r,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n')

profiles = {i:p for f in (ROOT/'club-data/profiles/records').glob('*.json')
            for i,p in read(f).items() if p['association'] in DEPTH}
crests = read(HERE/'crest-sources.json')
for i,(url,digest,origin) in crests.items():
    asset = DATA/'crests'/(i+'.'+profiles[i]['crest'])
    assert url.startswith('http') and hashlib.sha256(asset.read_bytes()).hexdigest()==digest
ratings = read(ENGINE/'eloRatingsV8.json')
families = read(ENGINE/'reserveIdentities.json')
grounds = read(HERE/'grounds.json')
policy = {(r['start'],r['league']):r for r in csv.DictReader((ROOT/'R3-LEAGUES.csv').open())}
exclusions = read(HERE/'exclusions.json')
groups = read(HERE/'groups.json')
gamma = read(ENGINE/'gammaMembers.json')
for a,doc,lists in [('GRE','R3-GAMMA.md',[gamma['january'],gamma['july']]),
                    ('ROU','R3-ADMISSIONS.md',read(ENGINE/'feederMembers.json')['romania'])]:
    for month,series in zip([1,7],lists):
        for j,names in enumerate(series,1):
            extras=[e for e in exclusions if (e['association'],e['start'],e['group'])==(a,month,str(j))]
            groups.append(dict(association=a,start=month,tier=3,group=str(j),source=doc,
                               clubs=names+[e['name'] for e in extras],excluded=extras))

names = defaultdict(set)
core = {}
pools = {}
for date in DATES:
    packs = {}
    for item in read(DATA/date/'index.json')['competitions']:
        code = item['competition']
        a = code[:3]
        if a not in DEPTH:
            continue
        pack = read(DATA/date/'core'/(code+'.json'))
        assert pack['competition']==code and pack['start']==date and len(pack['clubs'])==item['teams']
        packs[code]=pack
        for i,x in pack['clubs'].items():
            assert x['id']==i and x['association']==a
            names[a,key(x['name'])].add(i)
    core[date]=packs
    pools[date]=read(DATA/date/'reserve.json')['clubs']

aliases = {
    'RUS':{'Zenit-2 Saint Petersburg':'Zenit-2 St. Petersburg','Leningradets':'Leningradets Leningrad Oblast',
           'Tekstilshchik Ivanovo':'FC Tekstilshchik Ivanovo'},
    'UKR':{'Metalurh Zaporizhia':'Metalurh Zaporizhzhia'},
    'SRB':{'FAP Priboj':'FAP (Priboj)','Kabel Novi Sad':'Kabel (Novi Sad)',
           'Tekstilac Odžaci':'FK Tekstilac Odžaci','Ušće Novi Beograd Novi Beograd':'Ušće (Novi Beograd)',
           'Teleoptik Zemun':'Teleoptik','Metalac Gornji Milanovac':'Metalac','Bor 1919 Bor':'Bor'},
    'GRE':gamma['aliases']
}
playoffs=read(HERE/'observed-playoffs.json')
cup_names=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {januaryNames} from './src/engine/club/r5CupData.ts';console.log(JSON.stringify(januaryNames))"],cwd=ROOT))
rows,divisions,manifest=[],[],[]
for ix,date in enumerate(DATES):
    month=int(date[5:7])
    for a,depth in DEPTH.items():
        used={}
        baseline=set()
        def record(code,tier,label,origin,source,ids,blocked=None,**metadata):
            assert ids and source and tier<=depth+1
            divisions.append(dict(start=date,association=a,code=code,tier=tier,label=label,origin=origin,
                                  role='feeder' if tier>depth else 'league',source=source,count=len(ids),**metadata))
            for i,n,kind in ids:
                assert i not in used,(date,a,n,code,used.get(i))
                used[i]=code
                f=families.get(i)
                p=profiles.get(i,{})
                row=dict(start=date,code=code,id=i,name=n,identity=kind,
                         family=f,eligibility='review',promotion=None,cupEntry=None,
                         ratingRef=i if i in ratings and ratings[i][ix] is not None else None,
                         profileRef=i if p else None,crestRef=i if i in crests else None,
                         stadiumEvidence=bool(p.get('providerGrounds') or p.get('grounds') or p.get('groundObservation')))
                if a=='UKR' and tier==3 and (ground:=grounds.get(str(month)+' '+n)):
                    row.update(groundObservation=ground,stadiumEvidence=True)
                if a=='BIH' and tier==3 and ix and (ground:=grounds.get(label+' '+n)):
                    row.update(groundObservation=ground,stadiumEvidence=True)
                if blocked and n in blocked:
                    row.update(eligibility=blocked[n]['reason'],promotion=False,
                               exclusionSource=blocked[n]['source'])
                elif origin=='R3':
                    row.update(eligibility='R3-pool-only')
                elif f or (a=='GRE' and n.endswith(' Β')) or re.search(r'(?:^|[ -])(?:II|III|2|B|U21|U23)(?:[ .-]|$)',n):
                    row.update(eligibility='check-team-level')
                # DBU §7.3. Apply only the exact same-season Herre-DM overlaps.
                if a=='DEN' and tier==5 and n in {'Hvidovre IF','Esbjerg fB','Aarhus Fremad','Hobro IK'}:
                    parent,=names[a,key(n)] & baseline
                    row.update(family=dict(parent=parent,level=2,kind='B'),promotion=False,
                               eligibility='reserve',exclusionSource='https://dbu.dk/turneringer-og-resultater/love-og-regler/landsdaekkende-turneringer/turneringspropositioner/propositioner-for-danmarksserien/')
                if kind=='review-collision':
                    row['identityReview']=True
                if origin=='R3' and not (blocked and n in blocked):
                    row['legacyId']='r3-'+a+'.3-'+quote(n,safe="~()*!.'-_")
                rows.append(row)
        start=len(rows)
        pos=len(divisions)
        for code,p in sorted(core[date].items()):
            if code[:3]!=a:
                continue
            state=policy[date,code]
            assert int(state['clubs'])==len(p['clubs'])
            record(code,p['tier'],p['title'],'C0.18',p['source'],
                   [(i,x['name'],'core') for i,x in p['clubs'].items()],
                   season=p['season'],evidence=p['membershipEvidence'],status=p['status'],
                   format=state['format'],route=state['route'],preset=state['UEFA_only'])
        baseline.update(used)
        pool={x['id'] for x in pools[date] if x['association']==a}
        for g in groups:
            if g['association']!=a or g['start'] not in (0,month):
                continue
            t=g['tier']
            r3=t==3 and a in ('ROU','GRE')
            code=f"{a}.{t}"+('' if g['group']=='national' else '.'+quote(g['group'].lower(),safe=''))
            ids=[]
            for n in sorted(g['clubs']):
                assert len(n)<80 and not re.search(r' [+-]\d+$|XXX|^Team\d+$',n) and n.strip()==n and key(n) and not re.search(r'[|†\[\]{}]',n),n
                k=key(aliases.get(a,{}).get(n,n))
                if a=='GRE' and t==4:
                    k=g['group'].split()[0]+':'+k
                candidates=names[a,k]
                if len(candidates)==1 and not candidates & baseline:
                    i=next(iter(candidates))
                    kind='cross-snapshot'
                elif r3 and n not in {e['name'] for e in g.get('excluded',[])}:
                    i='r3-'+a+'.3-'+quote(n,safe="~()*!.'-_")
                    kind='R3'
                else:
                    # Danish association tables can omit a team number.
                    ambiguous = (a=='HUN' and n=='CREDOBUS MOSONMAGYARÓVÁR') or (a=='DEN' and n in {'ASA, Aarhus','Holstebro B','OKS','Vorup FB','LSF'}) or (a=='UKR' and n=='Trostianets')
                    suffix=':'+str(t) if ambiguous or candidates & baseline else ''
                    i=identifier('east:'+a+':'+k+suffix)
                    kind='review-collision' if candidates or ambiguous else 'provisional'
                ids.append((i,n,kind))
            season='2026' if not g['start'] else ['2025-26','2026-27'][ix]
            blocked={e['name']:e for e in g.get('excluded',[])}
            for n in g.get('withdrawn',[]):
                blocked[n]=dict(reason='withdrawn-or-expelled',source=g['source'])
            assert blocked.keys()<=set(g['clubs'])
            if t==6 and a=='DEN' and g['group'].startswith(('Jylland','Sjælland')):
                season=['2026-spring','2026-autumn'][ix]
            record(code,t,g['group'],'R3' if r3 else 'research',g['source'],ids,blocked,
                   season=season,evidence='retrospective-only',status='hold')
            if g.get('qualification'):
                divisions[-1]['phase']='joint-qualification'
                for row in rows[-len(ids):]:
                    assert row['promotion'] is None
                    row['eligibility']='qualification-only'
            venues=g.get('venues',{})
            assert venues.keys()<=set(g['clubs'])
            for row in rows[-len(ids):] if venues else ():
                if row['name'] in venues:
                    row.update(groundObservation=venues[row['name']],stadiumEvidence=True)
        ds=divisions[pos:]
        rs=rows[start:]
        # Only unique, exact same-association matches can receive retrospective evidence.
        for row in rs:
            n=row['name']
            if sum(x['name']==n for x in rs)!=1:
                continue
            if not ix and a=='ROU' and row['code'].startswith('ROU.4.') and n in playoffs['names']:
                row.update(eligibility='observed-playoff',playoffSource=playoffs['source'])
            if not ix and n in cup_names.get(a,[]):
                row.update(cupEntry='observed',cupSource='R5-CUP-INPUTS.md')
        manifest.append(dict(start=date,association=a,target=depth,feeder=depth+1,
            coreClubs=len(baseline),reserveOverlap=len(pool & baseline),reserveOutside=len(pool-baseline),
            coreGroups=sum(x['origin']=='C0.18' for x in ds),existingR3=sum('legacyId' in x for x in rs),
            targetGroups=sum(x['tier']==depth for x in ds),targetClubs=sum(x['count'] for x in ds if x['tier']==depth),
            feederGroups=sum(x['tier']>depth for x in ds),feederClubs=sum(x['count'] for x in ds if x['tier']>depth),
            total=len(rs),rated=sum(bool(x['ratingRef']) for x in rs),stadiums=sum(x['stadiumEvidence'] for x in rs),
            crests=sum(bool(x['crestRef']) for x in rs),collisions=sum(x['identity']=='review-collision' for x in rs),
            cupObserved=sum(bool(x['cupEntry']) for x in rs),
            playoffObserved=sum(x['eligibility']=='observed-playoff' for x in rs),
            excluded=sum(x['promotion'] is False for x in rs),unresolved=sum(x['promotion'] is None for x in rs),releaseReady=False))
assert sum('legacyId' in x for x in rows)==86+88+71+113
assert len(grounds)+sum(len(g.get('venues',{})) for g in groups)==sum('groundObservation' in x for x in rows)
assert len(manifest)==34 and len({(d['start'],d['code']) for d in divisions})==len(divisions)
assert all(r['targetGroups'] and r['total']==r['coreClubs']+r['feederClubs']+
           sum(x['count'] for x in divisions if x['start']==r['start'] and x['association']==r['association']
               and x['role']=='league' and x['origin']!='C0.18') for r in manifest)
save('divisions.jsonl',divisions)
save('members.jsonl',rows)
with (HERE/'coverage.csv').open('w') as f:
    writer=csv.DictWriter(f,fieldnames=manifest[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(manifest)
print(len(divisions),'division snapshots,',len(rows),'memberships,',len(set(x['id'] for x in rows)),'distinct keys')
