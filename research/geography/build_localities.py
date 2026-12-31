"""Freeze sourced UEFA club localities for city-derby-v1, independent of venue."""
import json,pathlib,re,sqlite3,sys,unicodedata
root=pathlib.Path(__file__).resolve().parents[2]
def read(p):return json.loads((root/p).read_text())
def key(s):
    return ' '.join(re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s.casefold()).encode('ascii','ignore').decode()).split())
# Only reviewed urban aliases and district qualifiers are collapsed.
aliases={
 'ENG':'London|Manchester|Liverpool|Birmingham|Sheffield|Bristol|Nottingham|Leeds',
 'SCO':'Glasgow|Edinburgh|Dundee','GER':'Berlin|Hamburg|München|Köln|Stuttgart',
 'ESP':'Madrid|Barcelona|Sevilla|Valencia|Bilbao','ITA':'Roma|Milano|Torino|Genova|Napoli',
 'POR':'Lisboa|Porto','FRA':'Paris|Lyon|Marseille','NED':'Amsterdam|Rotterdam|Den Haag',
 'BEL':'Brussels|Antwerpen|Liège','GRE':'Athens|Thessaloniki','TUR':'İstanbul|Ankara|İzmir',
 'SRB':'Belgrade|Niš','UKR':'Kyiv|Odesa|Lviv','AUT':'Wien','CZE':'Praha','ROU':'București','POL':'Warszawa',
 'HUN':'Budapest','RUS':'Moscow|Saint Petersburg'}
alias={a:{key(c):c for c in cities.split('|')} for a,cities in aliases.items()}
for a,old,new in [('SRB','Beograd','Belgrade'),('GER','Munich','München'),('GER','Cologne','Köln'),('ITA','Rome','Roma'),('ITA','Milan','Milano'),('ITA','Turin','Torino'),('ITA','Genoa','Genova'),('ITA','Naples','Napoli'),('ESP','Seville','Sevilla'),('UKR','Kiev','Kyiv'),('UKR','Odessa','Odesa'),('AUT','Vienna','Wien'),('CZE','Prague','Praha'),('POR','Lisbon','Lisboa'),('BEL','Bruxelles','Brussels'),('BEL','Brussel','Brussels'),('BEL','Antwerp','Antwerpen'),('ROU','Bucharest','București'),('POL','Warsaw','Warszawa')]:
    alias[a][key(old)]=new
def city(a,s):
    s=' '.join(s.strip().split())
    return alias.get(a,{}).get(key(s.split(' (',1)[0]),s)
# Reviewed region/area labels, not federation affiliation claims.
area=dict(zip('0 1 2 3 4 5 6 7 8 9 10 11 12 13 lo ve pi tr li fr er to la ma ab um ca cl ba pu mo sa si sm l nw ne wm em y ea ex sw co wa ha sx se ke su je'.split(),
'Niedersachsen|Bremen|Hamburg|Schleswig-Holstein|Westfalen|Niederrhein|Mittelrhein|Hessen|Baden-Württemberg|Rheinland-Pfalz/Saar|NOFV Nord|NOFV Süd|Bayern Nord|Bayern Süd|Lombardia|Veneto|Piemonte|Trentino-Alto Adige|Liguria|Friuli Venezia Giulia|Emilia-Romagna|Toscana|Lazio|Marche|Abruzzo|Umbria|Campania|Calabria|Basilicata|Puglia|Molise|Sardegna|Sicilia|San Marino|Greater London|North West|North East|West Midlands|East Midlands|Yorkshire and the Humber|East of England|Essex|South West|Devon/Cornwall|Wales|Hampshire|Sussex|South East|Kent|Surrey|Jersey'.split('|')))
# Unambiguous city-to-administrative-region crosswalk.
region={'ENG':{'London':'Greater London','Manchester':'Greater Manchester','Liverpool':'Merseyside','Birmingham':'West Midlands','Sheffield':'South Yorkshire','Leeds':'West Yorkshire'},
 'GER':{'München':'Bavaria','Berlin':'Berlin','Hamburg':'Hamburg','Köln':'North Rhine-Westphalia','Stuttgart':'Baden-Württemberg'},
 'ITA':{'Roma':'Lazio','Milano':'Lombardia','Torino':'Piemonte','Genova':'Liguria','Napoli':'Campania'},
 'ESP':{'Madrid':'Community of Madrid','Barcelona':'Catalonia','Sevilla':'Andalusia','Valencia':'Valencian Community','Bilbao':'Basque Country'},
 'FRA':{'Paris':'Île-de-France','Lyon':'Auvergne-Rhône-Alpes','Marseille':'Provence-Alpes-Côte d’Azur'},
 'NED':{'Amsterdam':'North Holland','Rotterdam':'South Holland','Den Haag':'South Holland'},
 'POR':{'Lisboa':'Lisbon District','Porto':'Porto District'},'AUT':{'Wien':'Vienna'}}
with sqlite3.connect((root/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True) as db:
    uefa={r[0] for r in db.execute("select host from association where region like 'UEFA%'")}
profiles={}
for p in sorted((root/'club-data/profiles/records').glob('*.json')):profiles.update(json.loads(p.read_text()))
areas=read('src/engine/club/areaByClub.json')
east=read('research/geography/east-travel.json')['clubs']
serbia=read('research/geography/serbia-territories.json')['clubs']
extra=read('research/geography/derby-city-evidence.json')['clubs']
rows={}
for i,p in sorted(profiles.items()):
    a=p['association']
    if a not in uefa:continue
    e,s,x=east.get(i,{}),serbia.get(i,{}),extra.get(i,{})
    obs={city(a,o['location']) for o in p.get('locationObservations',[]) if o.get('source','').startswith('https://')}
    raw=p.get('city') or e.get('locality') or s.get('locality') or x.get('city') or (next(iter(obs)) if len(obs)==1 else None)
    c=city(a,raw) if raw else None
    r=e.get('region') or x.get('region') or region.get(a,{}).get(c)
    k='administrative' if r else None
    if not r and s.get('territory'):
        r={'beograd':'Belgrade','istok':'Eastern Serbia','zapad':'Western Serbia','vojvodina':'Vojvodina'}[s['territory']];k='federation'
    if not r and i in areas:r=area[areas[i]];k='travel-area'
    if c or r:
        # Geographic derbies require a city, not just a region. Displaced
        # Ukrainian clubs with unresolved travel bases retain display city only.
        derby_key=key(c) if c and not(e and e.get('point') is None) else ''
        rows[i]=[a,derby_key,c,r,k]
path=root/'src/engine/club/localitiesV1.json'
data=json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n'
if sys.argv[1:]==['--check']:assert path.read_text()==data,'Pinned locality index drifted'
else:path.write_text(data)
print(json.dumps(dict(uefaProfiles=sum(p['association'] in uefa for p in profiles.values()),cities=sum(bool(r[2]) for r in rows.values()),regions=sum(bool(r[3]) for r in rows.values()),both=sum(bool(r[2] and r[3]) for r in rows.values()),derbyCities=sum(bool(r[1]) for r in rows.values()))))
