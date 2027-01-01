"""Pre-anchor TFF group draws and stable identity reconciliation for tier 3.

Tier 4 remains staged; the July 2026 draw postdates the opening cutoff.
No pre-anchor results or licence outcomes are inferred from these fields.
"""
JAN, JUL = '2026-01-01', '2026-07-01'
EAST_TUR = {}
JAN_DRAW = 'https://www.tff.org/Default.aspx?ftxtId=47863&pageId=200'
JAN_GROUPS = 'https://beinsports.com.tr/haber/nesine-2-ligde-2025-2026-sezonu-grup-kura-cekimi-yapildi'
JAN_RULE = 'https://www.tff.org/Resources/TFF/Auto/0e62f2c51fba4782817f544c9e8289d2.pdf'
JAN_FIXTURES = 'https://www.tff.org/Default.aspx?grupID=2781&hafta=17&pageID=1769'
JUL_DRAW = 'https://www.tff.org/default.aspx?ftxtID=50787&pageID=338'
JUL_GROUPS = 'https://www.beinsports.com.tr/haber/nesine-2-ligde-yeni-sezonun-gruplari-belli-oldu'
JUL_RULE = 'https://www.tff.org/Resources/TFF/Auto/e79a33b63cb348ae8033d7d1d9e6e49e.pdf'
TFF_REPORT = 'https://www.tff.org/Resources/TFF/Documents/FaaliyetRaporu/2026TFFFaaliyetRaporu.pdf'
# The 2025 draw used Belediye Derincespor; its renamed Güzide Gebzespor
# appears under that name in actual TFF August and December 2025 fixtures.
# TFF's annual report also records that rename and Belediye Kütahyaspor's.
FIELDS = {
    (JAN, 'red'): '1461 Trabzon|68 Aksaray Belediyespor|Adanaspor|Aliağa|Ankara Demirspor|Arnavutköy Belediyespor|Bursaspor|Fethiyespor|Güzide Gebzespor|Isparta 32|Kahramanmaraş İstiklalspor|Kırklarelispor|Mardin 1969|Menemen|Muşspor|Somaspor|Yeni Mersin İdmanyurdu',
    (JAN, 'white'): '24 Erzincanspor|Adana 01|Altınordu|Ankaraspor|Batman Petrolspor|Beykoz Anadoluspor|Beyoğlu Yeni Çarşı|Bucaspor 1928|Elazığspor|Erbaaspor|Karacabey Belediyespor|Karaman|Kastamonuspor|Kepezspor|MKE Ankaragücü|Muğlaspor|İnegölspor|İskenderunspor|Şanlıurfaspor',
    (JUL, 'red'): '12 Bingölspor|1461 Trabzon|52 Orduspor|Adana 01|Altınordu|Ankara Demirspor|Ankaragücü|Beyoğlu Yeni Çarşı|Erzincanspor|Fethiyespor|Kahramanmaraş İstiklalspor|Karacabey Belediyespor|Kütahyaspor|Kırklarelispor|Sakaryaspor|Serikspor|İnegölspor|İskenderunspor',
    (JUL, 'white'): '68 Aksaray Belediyespor|Adana Demirspor|Aliağa|Ankaraspor|Arnavutköy Belediyespor|Elazığspor|Erbaaspor|Güzide Gebzespor|Hatayspor|Isparta 32|Kastamonuspor|Menemen|Muşspor|Sebatspor|Somaspor|Çorluspor 1947|İnegöl Kafkasspor|Şanlıurfaspor',
}
# Shortened labels in the July intake must not establish new clubs.
REDIRECTS = {
    '5c5c67a35aed1ef2abd4': 'a73c5c2f4fc143e9f2a6',  # 24 Erzincanspor
    '6f139be1ba6346f4faee': '2644faa10d47a4755e9d',  # MKE Ankaragücü
    '8b5e17eef6480b49eda1': 'f04e8299b689bef052e7',  # Sakaryaspor
    'e351d01f95bcf8eb5ceb': '9fa65cc73247d6d9ab50',  # Serikspor
    'b14c5958eafdf8f7f5ac': 'fe1551555cb765c5b714',  # Kütahyaspor
    '32674b9ade479e2939ad': '4e2b3df0d640e5d717cc',  # Sebat Gençlikspor
    'fef3c940eb9e8875775f': '4ee292dfb7a067152283',  # İnegöl Kafkas Gençlikspor
}
for (start, group), raw_names in FIELDS.items():
    code = 'TUR.3.' + group
    names = raw_names.split('|')
    january = start == JAN
    date = '2025-12-21' if january else '2026-06-07'
    sources = [JAN_DRAW, JAN_GROUPS, JAN_RULE, JAN_FIXTURES] if january else [JUL_DRAW, JUL_GROUPS, JUL_RULE, TFF_REPORT]
    down = (2 if group == 'red' else 4) if january else 3
    EAST_TUR[(start, code, start, '')] = dict(
        code=code, title='Nesine 2. Lig – ' + ('Kırmızı Grup' if group == 'red' else 'Beyaz Grup'),
        associationName='Turkey', expected=len(names), knownBy=date, sources=sources,
        reviewedNames=names, seasonOverride='2025-26' if january else '2026-27',
        rule=dict(calendar='winter', size=len(names), legs=2, provisional=True,
                  opens='08-23' if january else '09-05',
                  closes='04-25' if january else '04-24',
                  order=['headPoints','headGd','gd','gf'],
                  promotion=dict(to='TUR.2', automatic=1, playoff=4, semiLegs=2, finalLegs=1)),
        note=f'TFF dated allocation; each champion plus the winner of a ranks 2–5 playoff (two-leg semis, single neutral final) advances. Bottom {down} relegated under published statute; T4 admissions use the capped, dated candidate pool; future allocation and admission are provisional. Licence, registration and stadium requirements apply. No historical results inferred.',
    )
    if january and group=='red':
        EAST_TUR[(start,code,start,'')]['membershipExclusions']=['7700c934a0cb5f77ba09']
        EAST_TUR[(start,code,start,'')]['sources'].append('https://www.tff.org/default.aspx?ftxtID=49314&pageID=246')
        EAST_TUR[(start,code,start,'')]['note']+=' TFF decision 22 of 18 December 2025 administratively relegated Yeni Malatyaspor; its historical registration remains in I1 but is excluded from the active January field. Administrative score ledger not imported; no fictitious results.'
    if not january:
        # Only apply redirects actually required by the reviewed group.
        EAST_TUR[(start, code, start, '')]['membershipRedirects'] = {
            raw: canonical for raw, canonical in REDIRECTS.items()
            if (group == 'red') == (raw not in ('32674b9ade479e2939ad', 'fef3c940eb9e8875775f'))
        }

# Stable-ID prior replay; date-specific locked V8 observations win. When an
# alias was staged separately, read its same-cutoff evidence, not a new ID.
def opening_priors():
    import csv, json, sqlite3, statistics
    from pathlib import Path
    root=Path(__file__).resolve().parents[2]
    with (root/'research/elo150/openings.csv').open() as f:
        rows=[r for r in csv.DictReader(f) if r['host']=='TUR' and r['estimate']]
    ledger={(r['start'],r['id']):int(r['estimate']) for r in rows}
    locked=json.loads((root/'src/engine/club/eloRatingsV8.json').read_text())
    def prior(start,id,raw,tier):
        v=locked.get(id,[None,None])[int(start==JUL)]
        if v is not None:return v
        for key in ((start,id),(start,raw),(JAN,id),(JAN,raw)):
            if key[0]<=start and key in ledger:return ledger[key]
        peer=[int(r['estimate']) for r in rows if r['start']==start and r['tier']==str(tier)]
        assert peer,(start,id,tier)
        return round(statistics.median(peer))
    with sqlite3.connect((root/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True) as db:
        for key,field in EAST_TUR.items():
            start=key[0]
            names=dict(db.execute('SELECT c.id,c.name FROM uncontested m JOIN club c ON c.id=m.club_id WHERE m.start=? AND m.competition=? AND m.edition=? AND m.subgroup=?',key))
            for id in field.get('membershipExclusions',[]):del names[id]
            assert sorted(names.values())==sorted(field['reviewedNames'])
            canonical=field.get('membershipRedirects',{})
            field['priors']={canonical.get(raw,raw):prior(start,canonical.get(raw,raw),raw,3) for raw in names}
            assert len(field['priors'])==field['expected']
    return prior
prior=opening_priors()

# The separate operational pool is a reviewed subset of existing I1 IDs.
# Rebuild verification must also cover the candidate ratings, not only T3.
def verify_feeder_evidence():
    import json, sqlite3
    from pathlib import Path
    root=Path(__file__).resolve().parents[2]
    data=json.loads((root/'src/engine/club/turkeyFeederEvidence.json').read_text())
    with sqlite3.connect((root/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True) as db:
        for start,field in data.items():
            assert field['knownBy']<=start and field['sources']
            records=[c for group in field['groups'] for c in group]
            assert len(records)==len({c['id'] for c in records})==24
            for c in records:
                assert db.execute('SELECT name,association FROM club WHERE id=?',(c['id'],)).fetchone()==(c['name'],'TUR')
                assert c['estimate']==prior(start,c['id'],c['id'],4)
verify_feeder_evidence()
