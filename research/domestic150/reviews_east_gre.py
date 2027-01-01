"""Greece tier 3 opening evidence, pinned against cf74d881.

Data-only audit; not auto-registered into generic REGIONAL, because the existing
Gamma exchange owns the competition, season transition and old-save contract.
Do not promote these into runtime packs until the Gamma-specific integration
can consume the dated exclusions and avoid double-creating the regional editions.
"""

JAN = '2026-01-01'
JUL = '2026-07-01'
DRAW_2025 = 'https://www.epo.gr/el/arthra/klirosi-g-ethnikis-2025-26'
FIXTURES_2025 = 'https://www.epo.gr/el/arthra/g-ethniki-programma-toy-protathlimatos-2025-26'
RODOS_ORDER = 'https://www.epo.gr/el/arthra/apofaseis-peitharhikis-epitropis-237'
THESPROTOS_ORDER = 'https://www.epo.gr/en/node/32688'
THESPROTOS_WITHDRAWAL = 'https://corfucorner.gr/gethniki/aposyretai-thesprotos-apo-tin-g%CE%84-ethniki/'
GROUPS_2026 = 'https://www.epo.gr/el/arthra/g-ethniki-oi-omiloi-tis-sezon-2026-27'
FIXTURES_2026 = 'https://www.epo.gr/el/arthra/programma-agonon-1is-fasis-g-ethnikis'
RULES_2025 = 'https://www.epsl.gr/cp/08.%CE%A0%CE%A1%CE%9F%CE%9A%CE%97%CE%A1%CE%A5%CE%9E%CE%97%20%CE%93%20%CE%95%CE%98%CE%9D%CE%99%CE%9A%CE%97%CE%A3%20%CE%91%CE%9D%CE%94%CE%A1%CE%A9%CE%9D%202025-2025%20%26%202026-2027.pdf'
RULES_2026_TRANSCRIPTION = 'https://www.athletic.gr/football-league-2/1052273-g-ethniki-ola-osa-problepei-to-parartima-b-tis-prokiruxis-ti-ischuei-gia-ton-probibasmo-kai-ton-upobibasmo/'

# Historical season registrations as reconciled in R3-GAMMA.md and DB150.
# Two already-established professional club IDs are not regenerated from names.
REGISTERED = {'GRE.3.1': [('ΑΟ Ξάνθης', 'r3-GRE.3-%CE%91%CE%9F%20%CE%9E%CE%AC%CE%BD%CE%B8%CE%B7%CF%82'),
             ('ΑΠΟΛΛΩΝ 1960', 'r3-GRE.3-%CE%91%CE%A0%CE%9F%CE%9B%CE%9B%CE%A9%CE%9D%201960'),
             ('Αετός Οφρυνίου Α.Σ.',
              'r3-GRE.3-%CE%91%CE%B5%CF%84%CF%8C%CF%82%20%CE%9F%CF%86%CF%81%CF%85%CE%BD%CE%AF%CE%BF%CF%85%20%CE%91.%CE%A3.'),
             ('Δόξα Δράμας Γ.Σ.', 'r3-GRE.3-%CE%94%CF%8C%CE%BE%CE%B1%20%CE%94%CF%81%CE%AC%CE%BC%CE%B1%CF%82%20%CE%93.%CE%A3.'),
             ('Ηρακλής Θερμαϊκού Α.Ο.',
              'r3-GRE.3-%CE%97%CF%81%CE%B1%CE%BA%CE%BB%CE%AE%CF%82%20%CE%98%CE%B5%CF%81%CE%BC%CE%B1%CF%8A%CE%BA%CE%BF%CF%8D%20%CE%91.%CE%9F.'),
             ('ΘΕΡΜΑΪΚΟΣ ΘΕΡΜΗΣ', 'r3-GRE.3-%CE%98%CE%95%CE%A1%CE%9C%CE%91%CE%AA%CE%9A%CE%9F%CE%A3%20%CE%98%CE%95%CE%A1%CE%9C%CE%97%CE%A3'),
             ('Κιλκισιακός Α.Ο.', 'r3-GRE.3-%CE%9A%CE%B9%CE%BB%CE%BA%CE%B9%CF%83%CE%B9%CE%B1%CE%BA%CF%8C%CF%82%20%CE%91.%CE%9F.'),
             ('ΟΡΕΣΤΗΣ ΟΡΕΣΤΙΑΔΑΣ',
              'r3-GRE.3-%CE%9F%CE%A1%CE%95%CE%A3%CE%A4%CE%97%CE%A3%20%CE%9F%CE%A1%CE%95%CE%A3%CE%A4%CE%99%CE%91%CE%94%CE%91%CE%A3'),
             ('Π.Α.Ο.Κ. ΔΥΤΙΚΟΥ', 'r3-GRE.3-%CE%A0.%CE%91.%CE%9F.%CE%9A.%20%CE%94%CE%A5%CE%A4%CE%99%CE%9A%CE%9F%CE%A5'),
             ('ΠΑΝΘΡΑΚΙΚΟΣ', 'r3-GRE.3-%CE%A0%CE%91%CE%9D%CE%98%CE%A1%CE%91%CE%9A%CE%99%CE%9A%CE%9F%CE%A3'),
             ('ΠΑΟΚ Κρηστώνης', 'r3-GRE.3-%CE%A0%CE%91%CE%9F%CE%9A%20%CE%9A%CF%81%CE%B7%CF%83%CF%84%CF%8E%CE%BD%CE%B7%CF%82'),
             ('Ποσειδών Νέας Μηχανιώνας',
              'r3-GRE.3-%CE%A0%CE%BF%CF%83%CE%B5%CE%B9%CE%B4%CF%8E%CE%BD%20%CE%9D%CE%AD%CE%B1%CF%82%20%CE%9C%CE%B7%CF%87%CE%B1%CE%BD%CE%B9%CF%8E%CE%BD%CE%B1%CF%82')],
 'GRE.3.2': [('Α.Ε. ΑΛΕΞΑΝΔΡΕΙΑΣ', 'r3-GRE.3-%CE%91.%CE%95.%20%CE%91%CE%9B%CE%95%CE%9E%CE%91%CE%9D%CE%94%CE%A1%CE%95%CE%99%CE%91%CE%A3'),
             ('Α.Ε. ΕΥΟΣΜΟΥ', 'r3-GRE.3-%CE%91.%CE%95.%20%CE%95%CE%A5%CE%9F%CE%A3%CE%9C%CE%9F%CE%A5'),
             ('ΑΠΟΛΛΩΝ ΚΑΛ.', 'r3-GRE.3-%CE%91%CE%A0%CE%9F%CE%9B%CE%9B%CE%A9%CE%9D%20%CE%9A%CE%91%CE%9B.'),
             ('ΑΣΤΕΡΑΣ ΚΑΡΔΙΤΣΑΣ',
              'r3-GRE.3-%CE%91%CE%A3%CE%A4%CE%95%CE%A1%CE%91%CE%A3%20%CE%9A%CE%91%CE%A1%CE%94%CE%99%CE%A4%CE%A3%CE%91%CE%A3'),
             ('Βέροια 1960', 'r3-GRE.3-%CE%92%CE%AD%CF%81%CE%BF%CE%B9%CE%B1%201960'),
             ('Εθνικός Νέου Κεραμιδίου',
              'r3-GRE.3-%CE%95%CE%B8%CE%BD%CE%B9%CE%BA%CF%8C%CF%82%20%CE%9D%CE%AD%CE%BF%CF%85%20%CE%9A%CE%B5%CF%81%CE%B1%CE%BC%CE%B9%CE%B4%CE%AF%CE%BF%CF%85'),
             ('Εορδαϊκός Πτολεμαΐδας Φ.Σ.',
              'r3-GRE.3-%CE%95%CE%BF%CF%81%CE%B4%CE%B1%CF%8A%CE%BA%CF%8C%CF%82%20%CE%A0%CF%84%CE%BF%CE%BB%CE%B5%CE%BC%CE%B1%CE%90%CE%B4%CE%B1%CF%82%20%CE%A6.%CE%A3.'),
             ('Ερμής Εξοχής Γ.Α.Μ.Σ.',
              'r3-GRE.3-%CE%95%CF%81%CE%BC%CE%AE%CF%82%20%CE%95%CE%BE%CE%BF%CF%87%CE%AE%CF%82%20%CE%93.%CE%91.%CE%9C.%CE%A3.'),
             ('ΚΟΖΑΝΗ', 'r3-GRE.3-%CE%9A%CE%9F%CE%96%CE%91%CE%9D%CE%97'),
             ('Π.Α.Ε. Ακρίτες Συκεών',
              'r3-GRE.3-%CE%A0.%CE%91.%CE%95.%20%CE%91%CE%BA%CF%81%CE%AF%CF%84%CE%B5%CF%82%20%CE%A3%CF%85%CE%BA%CE%B5%CF%8E%CE%BD'),
             ('Πιερικός Σ.Φ.Κ.', 'r3-GRE.3-%CE%A0%CE%B9%CE%B5%CF%81%CE%B9%CE%BA%CF%8C%CF%82%20%CE%A3.%CE%A6.%CE%9A.'),
             ('Σαρακηνός Βόλου Α.Σ.',
              'r3-GRE.3-%CE%A3%CE%B1%CF%81%CE%B1%CE%BA%CE%B7%CE%BD%CF%8C%CF%82%20%CE%92%CF%8C%CE%BB%CE%BF%CF%85%20%CE%91.%CE%A3.')],
 'GRE.3.3': [('Thesprotos', '49fc94d8838ec9b50d06'),
             ('Άρης Φιλιατών Α.Ο.',
              'r3-GRE.3-%CE%86%CF%81%CE%B7%CF%82%20%CE%A6%CE%B9%CE%BB%CE%B9%CE%B1%CF%84%CF%8E%CE%BD%20%CE%91.%CE%9F.'),
             ('ΑΕ Λευκίμμης', 'r3-GRE.3-%CE%91%CE%95%20%CE%9B%CE%B5%CF%85%CE%BA%CE%AF%CE%BC%CE%BC%CE%B7%CF%82'),
             ('ΑΕ ΝΕΑΣ ΣΕΛΕΥΚΕΙΑΣ',
              'r3-GRE.3-%CE%91%CE%95%20%CE%9D%CE%95%CE%91%CE%A3%20%CE%A3%CE%95%CE%9B%CE%95%CE%A5%CE%9A%CE%95%CE%99%CE%91%CE%A3'),
             ('ΑΟ Ανθούπολης Λάρισας',
              'r3-GRE.3-%CE%91%CE%9F%20%CE%91%CE%BD%CE%B8%CE%BF%CF%8D%CF%80%CE%BF%CE%BB%CE%B7%CF%82%20%CE%9B%CE%AC%CF%81%CE%B9%CF%83%CE%B1%CF%82'),
             ('ΑΟ Τρίκαλα.', 'r3-GRE.3-%CE%91%CE%9F%20%CE%A4%CF%81%CE%AF%CE%BA%CE%B1%CE%BB%CE%B1.'),
             ('Αναγέννηση Άρτας Γ.Α.Σ.',
              'r3-GRE.3-%CE%91%CE%BD%CE%B1%CE%B3%CE%AD%CE%BD%CE%BD%CE%B7%CF%83%CE%B7%20%CE%86%CF%81%CF%84%CE%B1%CF%82%20%CE%93.%CE%91.%CE%A3.'),
             ('Αναγέννηση Σχηματαρίου Α.Ε.',
              'r3-GRE.3-%CE%91%CE%BD%CE%B1%CE%B3%CE%AD%CE%BD%CE%BD%CE%B7%CF%83%CE%B7%20%CE%A3%CF%87%CE%B7%CE%BC%CE%B1%CF%84%CE%B1%CF%81%CE%AF%CE%BF%CF%85%20%CE%91.%CE%95.'),
             ('Αστήρ Σταυρού Α.Σ.',
              'r3-GRE.3-%CE%91%CF%83%CF%84%CE%AE%CF%81%20%CE%A3%CF%84%CE%B1%CF%85%CF%81%CE%BF%CF%8D%20%CE%91.%CE%A3.'),
             ('Π.Α.Σ. Λαμία 1964', 'r3-GRE.3-%CE%A0.%CE%91.%CE%A3.%20%CE%9B%CE%B1%CE%BC%CE%AF%CE%B1%201964'),
             ('Π.Ο. Ελασσόνας', 'r3-GRE.3-%CE%A0.%CE%9F.%20%CE%95%CE%BB%CE%B1%CF%83%CF%83%CF%8C%CE%BD%CE%B1%CF%82'),
             ('ΠΡΟΟΔΟΣ ΡΩΓΩΝ 1966', 'r3-GRE.3-%CE%A0%CE%A1%CE%9F%CE%9F%CE%94%CE%9F%CE%A3%20%CE%A1%CE%A9%CE%93%CE%A9%CE%9D%201966'),
             ('Τηλυκράτης Λευκάδας Α.Ο.',
              'r3-GRE.3-%CE%A4%CE%B7%CE%BB%CF%85%CE%BA%CF%81%CE%AC%CF%84%CE%B7%CF%82%20%CE%9B%CE%B5%CF%85%CE%BA%CE%AC%CE%B4%CE%B1%CF%82%20%CE%91.%CE%9F.')],
 'GRE.3.4': [('ΑΟ Λουτρακίου', 'r3-GRE.3-%CE%91%CE%9F%20%CE%9B%CE%BF%CF%85%CF%84%CF%81%CE%B1%CE%BA%CE%AF%CE%BF%CF%85'),
             ('ΑΟ Μιλτιάδης', 'r3-GRE.3-%CE%91%CE%9F%20%CE%9C%CE%B9%CE%BB%CF%84%CE%B9%CE%AC%CE%B4%CE%B7%CF%82'),
             ('ΕΡΜΗΣ ΜΕΛΙΓΟΥΣ', 'r3-GRE.3-%CE%95%CE%A1%CE%9C%CE%97%CE%A3%20%CE%9C%CE%95%CE%9B%CE%99%CE%93%CE%9F%CE%A5%CE%A3'),
             ('ΖΑΚΥΝΘΟΣ 1961', 'r3-GRE.3-%CE%96%CE%91%CE%9A%CE%A5%CE%9D%CE%98%CE%9F%CE%A3%201961'),
             ('ΘΥΕΛΛΑ ΠΑΤΡΩΝ', 'r3-GRE.3-%CE%98%CE%A5%CE%95%CE%9B%CE%9B%CE%91%20%CE%A0%CE%91%CE%A4%CE%A1%CE%A9%CE%9D'),
             ('ΠΑΝΓΥΘΕΑΤΙΚΟΣ', 'r3-GRE.3-%CE%A0%CE%91%CE%9D%CE%93%CE%A5%CE%98%CE%95%CE%91%CE%A4%CE%99%CE%9A%CE%9F%CE%A3'),
             ('ΠΑΣ Κόρινθος', 'r3-GRE.3-%CE%A0%CE%91%CE%A3%20%CE%9A%CF%8C%CF%81%CE%B9%CE%BD%CE%B8%CE%BF%CF%82'),
             ('ΠΑΣ ΠΥΡΓΟΣ', 'r3-GRE.3-%CE%A0%CE%91%CE%A3%20%CE%A0%CE%A5%CE%A1%CE%93%CE%9F%CE%A3'),
             ('Πέλοψ Κιάτου Γ.Π.Σ.',
              'r3-GRE.3-%CE%A0%CE%AD%CE%BB%CE%BF%CF%88%20%CE%9A%CE%B9%CE%AC%CF%84%CE%BF%CF%85%20%CE%93.%CE%A0.%CE%A3.'),
             ('Παναιγιάλειος Γ.Σ.',
              'r3-GRE.3-%CE%A0%CE%B1%CE%BD%CE%B1%CE%B9%CE%B3%CE%B9%CE%AC%CE%BB%CE%B5%CE%B9%CE%BF%CF%82%20%CE%93.%CE%A3.'),
             ('Παναχαϊκή Γ.Ε.', 'r3-GRE.3-%CE%A0%CE%B1%CE%BD%CE%B1%CF%87%CE%B1%CF%8A%CE%BA%CE%AE%20%CE%93.%CE%95.'),
             ('Πανθουριακός Α.Σ.', 'r3-GRE.3-%CE%A0%CE%B1%CE%BD%CE%B8%CE%BF%CF%85%CF%81%CE%B9%CE%B1%CE%BA%CF%8C%CF%82%20%CE%91.%CE%A3.')],
 'GRE.3.5': [('Rodos', 'd02f68672094bbf1ce62'),
             ('Α.Ε.Ρ. Αφάντου', 'r3-GRE.3-%CE%91.%CE%95.%CE%A1.%20%CE%91%CF%86%CE%AC%CE%BD%CF%84%CE%BF%CF%85'),
             ('ΑΜΑΡΥΝΘΙΑΚΟΣ', 'r3-GRE.3-%CE%91%CE%9C%CE%91%CE%A1%CE%A5%CE%9D%CE%98%CE%99%CE%91%CE%9A%CE%9F%CE%A3'),
             ('ΑΟ Καρύστου', 'r3-GRE.3-%CE%91%CE%9F%20%CE%9A%CE%B1%CF%81%CF%8D%CF%83%CF%84%CE%BF%CF%85'),
             ('ΑΟ Μικρασιατικός Αστέρας Καισαριανής',
              'r3-GRE.3-%CE%91%CE%9F%20%CE%9C%CE%B9%CE%BA%CF%81%CE%B1%CF%83%CE%B9%CE%B1%CF%84%CE%B9%CE%BA%CF%8C%CF%82%20%CE%91%CF%83%CF%84%CE%AD%CF%81%CE%B1%CF%82%20%CE%9A%CE%B1%CE%B9%CF%83%CE%B1%CF%81%CE%B9%CE%B1%CE%BD%CE%AE%CF%82'),
             ('ΑΟ Νέας Αρτάκης', 'r3-GRE.3-%CE%91%CE%9F%20%CE%9D%CE%AD%CE%B1%CF%82%20%CE%91%CF%81%CF%84%CE%AC%CE%BA%CE%B7%CF%82'),
             ('ΑΟ Νέας Ιωνίας', 'r3-GRE.3-%CE%91%CE%9F%20%CE%9D%CE%AD%CE%B1%CF%82%20%CE%99%CF%89%CE%BD%CE%AF%CE%B1%CF%82'),
             ('ΑΡΗΣ ΠΕΤΡΟΥΠΟΛΗΣ', 'r3-GRE.3-%CE%91%CE%A1%CE%97%CE%A3%20%CE%A0%CE%95%CE%A4%CE%A1%CE%9F%CE%A5%CE%A0%CE%9F%CE%9B%CE%97%CE%A3'),
             ('Απόλλων Καλυθιών Α.Ο.',
              'r3-GRE.3-%CE%91%CF%80%CF%8C%CE%BB%CE%BB%CF%89%CE%BD%20%CE%9A%CE%B1%CE%BB%CF%85%CE%B8%CE%B9%CF%8E%CE%BD%20%CE%91.%CE%9F.'),
             ('Γ.Σ. Διαγόρας', 'r3-GRE.3-%CE%93.%CE%A3.%20%CE%94%CE%B9%CE%B1%CE%B3%CF%8C%CF%81%CE%B1%CF%82'),
             ('Π.Α.Ο. Δόξα Βύρωνα', 'r3-GRE.3-%CE%A0.%CE%91.%CE%9F.%20%CE%94%CF%8C%CE%BE%CE%B1%20%CE%92%CF%8D%CF%81%CF%89%CE%BD%CE%B1'),
             ('ΠΑΟ ΚΕΝΤΑΥΡΟΣ ΒΡΙΛ.',
              'r3-GRE.3-%CE%A0%CE%91%CE%9F%20%CE%9A%CE%95%CE%9D%CE%A4%CE%91%CE%A5%CE%A1%CE%9F%CE%A3%20%CE%92%CE%A1%CE%99%CE%9B.')],
 'GRE.3.6': [('Α.Ε. Μυκόνου', 'r3-GRE.3-%CE%91.%CE%95.%20%CE%9C%CF%85%CE%BA%CF%8C%CE%BD%CE%BF%CF%85'),
             ('ΑΙΑΣ ΣΑΛΑΜΙΝΑΣ', 'r3-GRE.3-%CE%91%CE%99%CE%91%CE%A3%20%CE%A3%CE%91%CE%9B%CE%91%CE%9C%CE%99%CE%9D%CE%91%CE%A3'),
             ('ΑΟ ΧΑΪΔΑΡΙΟΥ', 'r3-GRE.3-%CE%91%CE%9F%20%CE%A7%CE%91%CE%AA%CE%94%CE%91%CE%A1%CE%99%CE%9F%CE%A5'),
             ('ΓΡΑΝΙΤΗΣ ΑΓ.ΜΑΡΙΝ.',
              'r3-GRE.3-%CE%93%CE%A1%CE%91%CE%9D%CE%99%CE%A4%CE%97%CE%A3%20%CE%91%CE%93.%CE%9C%CE%91%CE%A1%CE%99%CE%9D.'),
             ('Γιούχτας Αρχανών Α.Ο.',
              'r3-GRE.3-%CE%93%CE%B9%CE%BF%CF%8D%CF%87%CF%84%CE%B1%CF%82%20%CE%91%CF%81%CF%87%CE%B1%CE%BD%CF%8E%CE%BD%20%CE%91.%CE%9F.'),
             ('Εθνικός Πειραιώς', 'r3-GRE.3-%CE%95%CE%B8%CE%BD%CE%B9%CE%BA%CF%8C%CF%82%20%CE%A0%CE%B5%CE%B9%CF%81%CE%B1%CE%B9%CF%8E%CF%82'),
             ('Ηλυσιακός Α.Ο.', 'r3-GRE.3-%CE%97%CE%BB%CF%85%CF%83%CE%B9%CE%B1%CE%BA%CF%8C%CF%82%20%CE%91.%CE%9F.'),
             ('Θύελλα Ραφήνας Π.Α.Σ.',
              'r3-GRE.3-%CE%98%CF%8D%CE%B5%CE%BB%CE%BB%CE%B1%20%CE%A1%CE%B1%CF%86%CE%AE%CE%BD%CE%B1%CF%82%20%CE%A0.%CE%91.%CE%A3.'),
             ('Ιωνικός Α.Ο.', 'r3-GRE.3-%CE%99%CF%89%CE%BD%CE%B9%CE%BA%CF%8C%CF%82%20%CE%91.%CE%9F.'),
             ('Κυανούς Αστέρας Βάρης Α.Ο.',
              'r3-GRE.3-%CE%9A%CF%85%CE%B1%CE%BD%CE%BF%CF%8D%CF%82%20%CE%91%CF%83%CF%84%CE%AD%CF%81%CE%B1%CF%82%20%CE%92%CE%AC%CF%81%CE%B7%CF%82%20%CE%91.%CE%9F.'),
             ('Π.Ο. Ατσαλένιου', 'r3-GRE.3-%CE%A0.%CE%9F.%20%CE%91%CF%84%CF%83%CE%B1%CE%BB%CE%AD%CE%BD%CE%B9%CE%BF%CF%85'),
             ('Σαρωνικός Αναβύσσου Α.Ο.',
              'r3-GRE.3-%CE%A3%CE%B1%CF%81%CF%89%CE%BD%CE%B9%CE%BA%CF%8C%CF%82%20%CE%91%CE%BD%CE%B1%CE%B2%CF%8D%CF%83%CF%83%CE%BF%CF%85%20%CE%91.%CE%9F.')]}

EXCEPTIONS = {
    'd02f68672094bbf1ce62': {
        'name': 'Rodos', 'code': 'GRE.3.5', 'effective': '2025-11-10',
        'knownBy': '2025-11-10', 'kind': 'expelled-relegated',
        'sources': [RODOS_ORDER],
        'note': 'Not an active January opening entrant; preserve historical registration only.'
    },
    '49fc94d8838ec9b50d06': {
        'name': 'Thesprotos', 'code': 'GRE.3.3', 'withdrawal': '2026-01-05',
        'effective': '2026-01-28', 'knownBy': '2026-01-28', 'kind': 'expelled-relegated',
        'sources': [THESPROTOS_ORDER, THESPROTOS_WITHDRAWAL],
        'note': 'A January 1 member; board withdrawal Jan 5 and formal EPO expulsion Jan 28. Never backdate the administrative outcome at the opening; exclude from subsequent playoffs on its effective date.'
    },
}

# The raw DB row includes Rodos in Group 5, so its reviewedNames intentionally
# differ by one from the raw staged row. Its withdrawal must be handled in a
# targeted adapter and not by loosening the global exact-field assertions.
GRE = {}
for code, registered in REGISTERED.items():
    active = [(n, i) for n, i in registered if i != 'd02f68672094bbf1ce62']
    sources = [DRAW_2025, FIXTURES_2025, RULES_2025]
    excluded = [i for _, i in registered if i == 'd02f68672094bbf1ce62']
    if excluded:
        sources.append(RODOS_ORDER)
    GRE[(JAN, code, JAN, '')] = dict(
        code=code, title='Gamma Ethniki – Group '+code.split('.')[-1],
        associationName='Greece', expected=len(active),
        registeredCount=len(registered), reviewedNames=[n for n, _ in active],
        canonicalIds=[i for _, i in active], excludedIds=excluded,
        knownBy='2025-11-10' if excluded else '2025-08-04', sources=sources,
        seasonOverride='2025-26',
        # No generic promotion rule: Gamma has a third-stage 2x4 playoff.
        rule=dict(calendar='winter', size=len(active), legs=2, provisional=True,
                  split=dict(sizes=[6, len(active)-6], legs=1, carry='full')),
        note='Roster verified separately from scores and runtime; historical opening table unavailable. Use dedicated Gamma exchange and keep the 2025/26 two groups of four promotion playoff with top two each. '+
             ('Requires time-scoped Thesprotos withdrawal/expulsion support. ' if code=='GRE.3.3' else '')+
             ('Already-expelled Rodos excluded. ' if excluded else '')+
             'Do not invent January pre-anchor fixtures, points or results.')

# July 1 regional allocation cannot be asserted before EPO approval on July 16.
# Official schedule published August 6; final table-derived corrections later.
JULY_HOLDS = {
    f'GRE.3.{g}': dict(start=JUL, count=count, knownBy='2026-07-16',
                       sources=[GROUPS_2026, FIXTURES_2026],
                       reason='Regional allocation approved after cutoff; retain as projected/deferred evidence only.')
    for g, count in enumerate([10,11,11,11,11,12,12,12,11,12], 1)
}

# Existing July projected feeder aliases resolve to the same professional IDs.
# These canonical identities remain reusable without importing the late allocations.
JULY_ALIAS_IDS = {
    'A.O. Καβάλα': 'de05581b687d29cec0c6',
    'Μακεδονικός Α.Σ.': '37bb55097aa1b326c6b4',
    'ΠΑΣ Γιάννινα': 'ee2046165964217cb4a9',
    'Παναργειακός Α.Π.Ο.': '14ed422e33862abfa3dc',
    'Α.Ο. Αιγάλεω': 'eb42f1cd36314252e549',
    'Α.Ο. Ηλιούπολη': '68a90af9303f725aad15',
    'Κισσαμικός - Χανιά': '8f7a1dfda5d70d60aa4e',
}

# Source-backed EPS quotas, not a license to fill missing regional registrations.
# Jan staged EPS: 453 clubs in 38 groups, 67 dated; July: 615 in 53, 0 dated.
# Do not promote a guessed set: the 56 qualifying candidates derive from actual
# 53 association champions and 3 founding association runners-up, not a random pool.
EPS_PATHWAY = {
    '2025-26': dict(intendedRelegations=18, intendedBottomPerRegion=3,
                     note='Unequal sizes and withdrawals can change official quota; verify before exchanges.'),
    '2026-27': dict(relegations=[1,2,2,2,2,3,3,3,2,3], admitted=30,
                     qualifyingCandidates=56, qualifyingGroups=14, legs=2,
                     automaticPerGroup=2, bestThirdPlaces=2,
                     sources=[RULES_2026_TRANSCRIPTION],
                     note='August 19 amendment, post July 1. Hold unverified EPS pool membership and geographic reassignment.')
}

assert sum(v['registeredCount'] for v in GRE.values()) == 73
assert sum(v['expected'] for v in GRE.values()) == 72
assert sum(v['count'] for v in JULY_HOLDS.values()) == 113
assert sum(EPS_PATHWAY['2026-27']['relegations']) == 23
