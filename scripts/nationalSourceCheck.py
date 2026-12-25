"""Offline CI guard for reviewed national inputs. No automatic updates."""
from pathlib import Path
import hashlib,csv,json,re
manifest=Path('scripts/fixtures/national-sources.json')
sources=json.loads(manifest.read_text())
history=Path('src/data/historical')
catalogues=['src/data/player_database.csv',*[str(history/f) for f in ('worldCupSquadPlayers.csv','extraSquadPlayers.csv','nationalSelections.csv')]]
assert set(catalogues)<=sources.keys()
for filename,digest in sources.items():
    if hashlib.sha256(Path(filename).read_bytes()).hexdigest()!=digest:
        raise ValueError(f'{filename} differs from reviewed evidence. Reconcile sources before updating the manifest.')
records={}
for filename in catalogues:
    for row in csv.DictReader(open(filename)):
        i=row['id']
        if i.startswith('db_'):
            assert filename==catalogues[0]
            continue
        assert i not in records and not re.search(r'^(gen_|amateur_|olpro_|u23(?:oa)?_)|/cover/',i)
        records[i]=row
uncapped={r['playerId'] for r in csv.DictReader(open('docs/uncapped-players.csv'))}
evidence=json.loads((history/'playerEvidence.json').read_text())
careers=json.loads((history/'internationalPlayerCareers.json').read_text())
other=json.loads((history/'otherInternationalEvidence.json').read_text())
assert uncapped==set(other['uncapped'])
for i,row in records.items():
    if 'years' in row:
        years=list(map(int,row['years'].split('|')))
        assert years==sorted(set(years)) and years[-1]<=2026
        assert not re.search(r'^(unknown|player |reserve |tbd|vacant|unidentified|unnamed)',row['name'],re.I)
    else:
        assert i in evidence or i in careers or i in other['recordedCaps'] or i in uncapped,i
    assert row['position'] in ['GK','DF','MF','FW'] and row['name'].strip()
assert len(records)==98541
print(len(records),'catalogue records with reviewed input hashes, including',len(uncapped),'marked uncapped')
import datetime
births=json.loads((history/'nationalBirths.json').read_text())
links=list(csv.DictReader(open('docs/national-birth-evidence.csv')))
assert len(links)==len(births) and {r['id']:r['birth'] for r in links}==births
for link in links:
    i=link['id']
    row=records[i]
    assert row['name']==link['name'] and row['position']==link['position']
    assert row.get('nation',row.get('nationId'))==link['association']
    assert row.get('birth','-')=='-' and not evidence.get(i,[None,None])[1] and not careers.get(i,{}).get('birthDate')
    assert datetime.date.fromisoformat(link['birth']).isoformat()==link['birth']
    assert 'https://' in link['references']
print(len(links),'additional birth dates linked to the original player and sources')

# Join supplemental rows to the public association/year source register.
register=Path('public/national-rosters.txt').read_text().split('nation,year,url\n',1)[1]
references={(r[0],r[1]) for r in csv.reader(register.splitlines()) if len(r)==3 and r[2].startswith('https://')}
supplement={}
for row in csv.DictReader(open('docs/national-supplement.csv')):
    i=row['id']
    assert i not in supplement and records[i]['nation']==row['association'],i
    supplement[i]=row
    assert row['observations'] or row['birthReference']
    if row['birthReference']:
        assert row['birthReference'].startswith('https://') and records[i]['birth']!='-',i
    if row['observations']:
        for year in row['observations'].split('|'):
            assert year in records[i]['years'].split('|') and (row['association'],year) in references,i
for i in records:
    if re.match(r'^(ns\d+_|rg_|pr_|rs_|cs_|eaXI_)',i):
        assert i in supplement,i
print(len(supplement),'supplemental records linked to annual sources or birth references')
