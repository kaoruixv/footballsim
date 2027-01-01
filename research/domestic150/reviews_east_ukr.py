"""Cutoff-reviewed Ukrainian PFL Second League fields, using existing DB IDs.

June declarations differ from the later July calendar. Keep the latter out
of the July 1 opening membership; no amateur admission is inferred.
"""
JAN, JUL = '2026-01-01', '2026-07-01'
RULES = 'https://www.pfl.ua/upload/docs/2025/688358c6efa21_Reglament_2025-26.pdf#page=32'
DRAW = 'https://pfl.ua/news/1233'
CONFERENCE = 'https://pfl.ua/news/1699'
JAN_A = ('Atlet Kyiv|Bukovyna-2 Chernivtsi|Kulykiv-Bilka|Nyva Vinnytsia|'
         'Polissya-2 Zhytomyr|Real Pharma Odesa|Sambir-Nyva-2 Ternopil|'
         'Skala 1911 Stryi|Uzhhorod|Vilkhivtsi')
JAN_B = ('Chaika Petropavlivska Borshchahivka|Chornomorets-2 Odesa|Dinaz Vyshhorod|'
         'Hirnyk-Sport Horishni Plavni|Kolos-2 Kovalivka|Livyi Bereh-2 Kyiv|'
         'Lokomotyv Kyiv|Oleksandriya-2|Penuel Kryvyi Rih|Rebel Kyiv|Trostianets')
JUL_A = ('Bratslav Vinnytsia|Dinaz Vyshhorod|Dnister Zalishchyky|Podillya Khmelnytskyi|'
         'Rukh Lviv|Sambir-Nyva-2 Ternopil|Skala 1911 Stryi|Uzhhorod|Vilkhivtsi')
JUL_B = ('Atlet Kyiv|Avanhard Lozova|Carbon Cherkasy|Hirnyk-Sport Horishni Plavni|'
         'Metalurh Zaporizhzhia|Nyva Vinnytsia|Oleksandriya-2|Penuel Kryvyi Rih|'
         'Poltava-2|Trostianets')
UKRAINE = {}

def field(start, group, names, known, sources, note, *, additions=(), exclusions=()):
    names = names.split('|')
    code = 'UKR.3.' + group.lower()
    item = dict(code=code, title='Ukrainian Second League – Group ' + group,
                associationName='Ukraine', expected=len(names), knownBy=known,
                seasonOverride='2025-26' if start == JAN else '2026-27',
                rule=dict(calendar='winter',size=len(names),legs=3,
                          opens='07-26' if start == JAN else '08-01',
                          closes='05-24',provisional=True,
                          promotion=dict(to='UKR.2',automatic=1,challenge=True,
                                         combined='ukraine',challengeLegs=2)),
                reviewedNames=names, sources=sources,
                note=note+' Group winners ascend; two neutral medal fixtures determine the overall champion and bronze winner. Bronze winner challenges First League 14th, other runner-up challenges 13th, two legs each. Licences and reserve separation required; no automatic amateur access. Exact opening results, third-round home allocation, and later calendar remain provisional.')
    if additions:
        item['membershipAdditions'] = list(additions)
    if exclusions:
        item['membershipExclusions'] = list(exclusions)
    UKRAINE[(start,code,start,'')] = item

field(JAN,'A',JAN_A,'2025-11-21',[DRAW,'https://old.pfl.ua/draw-calendar/2',
      'https://pfl.ua/news/1455',RULES],
      'July 2025 draw followed by UAF 21 November 2025 exclusion of Lisne; it is not an active opening entrant. Preserve any independently recorded prior scores and administrative results; do not reconstruct missing fixture data.',
      exclusions=('b560e30d02d36b5a1b36',))
field(JAN,'B',JAN_B,'2025-07-26',[DRAW,'https://old.pfl.ua/draw-calendar/2',
      'https://pfl.ua/calendar/1349','https://sport.ua/uk/news/780924-minay-znyavsya-z-usih-turniriv-pid-egidoyu-pfl',RULES],
      'July calendar draw adjusted before opening when Metalurh replaced withdrawn Minai in the First League (PFL president confirmation), leaving eleven members.')
field(JUL,'A',JUL_A,'2026-06-19',[CONFERENCE,RULES],
      'Official 18 June approved group, published 19 June. Uzhhorod retained, Dinaz in A, Nyva Vinnytsia in B. Later 14 July changes are outside the opening cutoff.',
      additions=('0c275343466486db960b',),exclusions=('f543ab4af0ee915a35f0',))
field(JUL,'B',JUL_B,'2026-06-19',[CONFERENCE,RULES],
      'Official 18 June approved group, published 19 June. Hirnyk-Sport and Nyva Vinnytsia included; Rebel absent. Later 14 July changes are outside the opening cutoff.',
      additions=('231098299e03f14c4801','f543ab4af0ee915a35f0'),exclusions=('117ae7eea3d95fb1342e',))

# Reuse the frozen staged Elo reopening ledger instead of the generic
# 1450 fallback. These are prior-only estimates, not invented observed
# ratings. June-declared Uzhhorod and Hirnyk-Sport do not have July rows
# in the later-field ledger; retain their earlier January prior. V8
# observations remain authoritative and never get replaced by a prior.
def opening_priors():
    import csv
    import json
    import sqlite3
    from pathlib import Path
    root = Path(__file__).resolve().parents[2]
    with (root / 'research/elo150/openings.csv').open() as f:
        ledger = {(r['start'],r['id']):r for r in csv.DictReader(f)}
    v8 = json.loads((root / 'src/engine/club/eloRatingsV8.json').read_text())
    fallback = {'0c275343466486db960b','231098299e03f14c4801'}
    used_fallback = set()
    conn = sqlite3.connect((root / 'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True)
    try:
        for key, field in UKRAINE.items():
            start = key[0]
            members = dict(conn.execute('SELECT c.id,c.name FROM uncontested m JOIN club c ON c.id=m.club_id WHERE m.start=? AND m.competition=? AND m.edition=? AND m.subgroup=?',key))
            for id in field.get('membershipExclusions',[]):del members[id]
            for id in field.get('membershipAdditions',[]):
                name = conn.execute("SELECT name FROM club WHERE id=? AND association='UKR'",(id,)).fetchone()
                assert name and id not in members,id
                members[id]=name[0]
            assert sorted(members.values())==sorted(field['reviewedNames'])
            priors = {}
            for id in sorted(members):
                row = ledger.get((start,id))
                if row is None:
                    assert start==JUL and id in fallback,(start,id)
                    row = ledger[(JAN,id)]
                    used_fallback.add(id)
                assert row['host']=='UKR' and row['start']<=start and row['estimate'],(start,id)
                prior = int(row['estimate'])
                lock = v8.get(id,[None,None])[int(start==JUL)]
                if lock is not None:
                    assert prior==lock,(start,id,prior,lock)
                priors[id]=prior
            assert len(priors)==field['expected']
            field['priors']=priors
        assert used_fallback==fallback,used_fallback
    finally:
        conn.close()
opening_priors()
