"""CAF additions independently reviewed against pre-anchor evidence."""
from reviews_regional import field, JAN, JUL

ANG = 'RSD Guelson FC|Kabuscorp SC|Sagrada Esperança|Desportivo da Lunda-Sul|Bravos do Maquis|Redonda FC|Wiliete SC|Recreativo do Libolo|1º de Agosto|Interclube de Luanda|Luanda City FC|Petro de Luanda|Académica do Lobito|CD São Salvador|1º de Maio Benguela|Desportivo da Huíla'
ANG_NEXT = '|'.join(sorted(set(ANG.split('|'))-{'RSD Guelson FC','Redonda FC','Luanda City FC'}|{'FC Cabinda','FC Luanda','Recreativo da Caíla'}))
ANG_DRAW = 'https://rna.ao/rna.ao/2025/07/18/girabola-versao-2025-2026-vai-a-sorteio-no-dia-8-de-agosto/'
field(JAN,'ang_t1','ANG.1','Girabola','Angola',ANG,'2025-07-17',[ANG_DRAW],'09-20','05-24',note='FAF communiqué 26 lists all sixteen clubs; tier-two regional registration remains held.')
field(JUL,'ang_t1','ANG.1','Girabola','Angola',ANG_NEXT,'2026-06-20',[ANG_DRAW,'https://correiokianda.info/luanda-city-desce-de-divisao-no-encerramento-da-30-a-jornada-do-girabola/','https://www.abola.pt/noticias/fc-de-cabinda-regressa-ao-girabola-14-anos-depois-recreativo-da-caala-regressa-apos-cinco-anos-2026060718280135430','https://opais.ao/desporto/inedito-fc-luanda-garante-apuramento-ao-girabola-2026-2027/'],'09-20','05-24',subgroup='',note='Three sporting changes all confirmed by June 20; future tier-two regional fields and licensing held.')
TAN='Namungo FC|Tanzania Prisons FC|TRA United SC|Simba SC|Azam FC|KMC FC|Coastal Union FC|Mtibwa Sugar FC|Mashujaa FC|Singida Black Stars|Singida Fountain Gate|Dodoma Jiji FC|JKT Tanzania FC|Mbeya City FC|Pamba Jiji FC|Young Africans'
field(JAN,'tan_t1','TAN.1','NBC Premier League','Tanzania',TAN,'2025-08-29',['https://ligikuu.co.tz/ratiba-ya-ligi-kuu-ya-nbc-msimu-wa-2025-2026/'],'09-17','05-23',note='Official league fixture list confirms all sixteen clubs. July field held because the decisive survival tie was not complete by July 1.')

# Only reviewed, full opening regional fields. The July registrations were
# published after the start; do not load them into that historical anchor.
import json
from pathlib import Path
from reviews_regional import REGIONAL
HERE = Path(__file__).resolve().parent
evidence = json.loads((HERE/'caf-feeder-review.json').read_text())
for file,country,host,destination,opens,closes,title in [
    ('caf-reviewed-feeders.json','Ghana','GHA','GHA.1','09-26','05-24','Division One League – Zone '),
    ('caf-tunisia-feeders.json','Tunisia','TUN','TUN.2.a','10-25','05-17','Ligue Amateur 1 – Group '),
    ('caf-nigeria-feeders.json','Nigeria','NGA','NGA.1','11-08','04-30','National League – Conference '),
    ('caf-egypt-feeders.json','Egypt','EGY','EGY.2','09-01','05-24','Second Division B – Group '),
]:
    review=json.loads((HERE/file).read_text())
    for group,clubs in review['groups'].items():
        field(JAN,review['competition'],host+'.'+('3.' if host in ('EGY','TUN') else '2.')+group.lower(),title+group,country,
              '|'.join(c['name'] for c in clubs),review['knownBy'],evidence[country]['sources'],opens,closes,
              subgroup=group,feederOnly=True,feederTarget=destination,
              note='Verified opening membership. Feeder-only seeded projection, not a historical table. Later registration and licence decisions are not inferred.')
        entry=REGIONAL[(JAN,review['competition'],'2025/26',group)]
        entry['role']='feeder'
        if host=='EGY' and group=='3B':
            entry['membershipAdditions']=['27a22ea285ee93d7b7a1']

# June 7 promotion/relegation confirmations establish this one July zone.
# Zone 1 and 3 remain held until all registrations agree with the cutoff.
field(JUL,'gha_t2','GHA.2.2','Division One League – Zone 2','Ghana',
      "Cape Coast Mysterious Dwarfs|Ebiemo FC|Ebony FC|Elmina Sharks FC|Fettehman United|Future Stars FC|Kumasi King Faisal FC|Nations FC|New Edubiase FC|Nsuopun Fidelity FC|PAC Academy FC|Pro Sports Academy|SEFWI All Stars FC|Sekondi Rospak FC|Skyy FC Daboase|Soccer Intellectuals FC",
      '2026-06-07',['https://ghanasportsonline.com/access-bank-division-one-league-zone-two-teams-confirmed-for-2026-27-season/'],
      '09-18','05-24',subgroup='2',feederOnly=True,feederTarget='GHA.1',note='Verified June sporting field. Other July zones held, so no incomplete national exchange.')
REGIONAL[(JUL,'gha_t2','2026/27','2')]['role']='feeder'

# National Amateur: all sixteen opening participants appear in the
# September 28 first-round report, including the postponed eighth match.
field(JAN,'mar_t3','MAR.3','Championnat National Amateur','Morocco',
      'AJ Sportive|AS Mansouria|AS Mouloudia Assa|CAY Berrechid|Chabab Fath Casablanca|Chabab Houara|Fath Riadi Nador|Hassania Lazari Oujda|IZ Khémisset|Mostakbal Almarsaa|OC Khouribga|Olympique Marrakech|Olympique Youssoufia|Rachad Bernoussi|Rapide Oued Zem|Wydad Serghini',
      '2025-09-28',['https://www.golsport.net/2025/09/28/النتائج-الكاملة-للجولة-الأولى-من-بطول/','https://lopinion.ma/fr/sport/newsroom/lnfa--systeme-revise-pour-la-saison-2025-2026_a83595'],
      '09-27','05-24',subgroup='-',feederOnly=True,feederTarget='MAR.2',
      promotion=dict(to='MAR.2',automatic=2,challenges=2,challengeLegs=2),
      note='Two direct and two survival challenge places. Third tier is a database-only pool, not a played table; licensing and deeper replacements remain provisional.')
REGIONAL[(JAN,'mar_t3','2025/26','-')]['role']='feeder'
