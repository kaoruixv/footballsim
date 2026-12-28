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

# LNFA announced the complete two 16-club 2026/27 groups on 11 June.
ALG_JUL='https://footalgerien.com/ligue-2-saison-2026-2027-la-lnfa-devoile-la-composante-de-deux-groupes/'
for subgroup,code,names in [
    ('Centre-Est','ce','US Chaouia|IRB Nezla|JSM Skikda|MSP Batna|MO Béjaïa|NRB Béni Oulbane|Paradou AC|NC Magra|JSD Jijel|NRB Teleghma|CR Béni Thour|AS Khroub|JS Azazga|MO Constantine|USM Annaba|CA Batna'),
    ('Centre-Ouest','cw',"USM Blida|RC Arbaâ|GC Mascara|ES Mostaganem|MC El Bayadh|MC Saïda|NA Hussein Dey|WA Mostaganem|IRB Sidi M'hamed B.A.|ESM Kolèa|RC Kouba|WA Tlemcen|JRB Taghit|JSM Tiaret|USM El Harrach|ASM Oran")
]:
    field(JUL,'alg_t2','ALG.2.'+code,'Ligue 2 Amateur – '+subgroup,'Algeria',names,'2026-06-11',[ALG_JUL,'https://lnfa.dz/ar/article/16855'],'09-06','05-09',subgroup=subgroup,
          promotion=dict(to='ALG.1',automatic=1,combined='groupFinal',neutralGroupFinal=True),
          note='June 11 LNFA group announcement; future competition format projected. JSD Jijel reconciled to existing January ID.')
    if code=='ce':
        REGIONAL[(JUL,'alg_t2','2026/27',subgroup)]['membershipRedirects']={'a167e45ce1f13eb2bcf2':'72735e9216c3ecc80e7f'}

algeria=json.loads((HERE/'caf-algeria-feeders.json').read_text())
for group,clubs in algeria['groups'].items():
    field(JAN,'alg_t3','ALG.3.'+group.lower(),'Inter-Régions – '+group,'Algeria','|'.join(c['name'] for c in clubs),algeria['knownBy'],
          ['https://www.lirf.dz/en/article/964','https://www.lirf.dz/en/match/90779','https://www.lirf.dz/en/match/89968','https://www.lirf.dz/en/match/90451','https://www.lirf.dz/en/match/91176','https://www.lirf.dz/en/match/90225','https://lnfa.dz/ar/article/16855'],
          '09-27' if group.startswith('SW') else '09-13','05-17',subgroup=group,feederOnly=True,feederTarget='ALG.2.ce' if group in ('CE','E','SE') else 'ALG.2.cw',
          note='LIRF regional membership, including US Souf in January before its March withdrawal. Feeder-only projection; later licence and allocation decisions not inferred.')
    review=REGIONAL[(JAN,'alg_t3','2025/26',group)]
    review['role']='feeder'
    if group=='SE':review['supplementalClubs']=[algeria['supplementalIdentity']]

# Official competition match archive identifies all sixteen clubs before
# January; use their anchor names, not later licence/name changes.
field(JAN,'tan_t2','TAN.2','NBC Championship','Tanzania',
      'B19|Mbeya Kwanza FC|Barberian FC|Gunners|Transit Camp FC|Bigman|KenGold FC|African Sports FC|Kagera Sugar FC|Mbuni FC|Stand United FC|Geita Gold FC|Songea United|Hausung|Polisi Tanzania FC|TMA Stars FC',
      '2025-12-28',['https://ligikuu.co.tz/championship-league/season-2025-2026/','https://ligikuu.co.tz/event/14000/','https://ligikuu.co.tz/team/kiluvya-fc/','https://www.ligikuu.co.tz/wp-content/uploads/2026/01/KANUNI-CHAMPIONSHIP-20252026.pdf'],
      '09-20','05-24',subgroup='-',feederOnly=True,feederTarget='TAN.1',
      note='January official pre-anchor results confirm field, no historical feeder table inferred. Two direct and one possible playoff transfer; future calendar/eligibility projected.')
REGIONAL[(JAN,'tan_t2','2025/26','-')]['role']='feeder'

# Both sporting relegations and promotions were decided by June 13.
# Leicesterford purchased JDR's status before the 2025/26 season; the
# retrospective I1 JDR row must not restore a defunct registration.
field(JUL,'rsa_t2','RSA.2','Motsepe Foundation Championship','South Africa',
      'The Bees|Hope FC|Gomora United|Orbit College FC|Hungry Lions|Highbury FC|Upington City|Midlands Wanderers|Casric Stars|Venda FC|Cape Town City|NWU Students|Magesi FC|Lerumo Lions|JDR Stars|University of Pretoria',
      '2026-06-13',['https://www.timeslive.co.za/sport/soccer/2026-05-17-cape-town-city-reach-playoffs-with-win-on-final-day-of-motsepe-championship/','https://www.psl.co.za/news/article/5615184-milford-earn-betway-premiership-statu','https://farpost.co.za/2026/06/06/nwu-and-hope-fc-secure-mfc-promotion/','https://leicesterfordcity.co.za/six-new-names-as-psl-release-first-division-draft-fixtures/'],
      '08-22','05-10',subgroup='',promotion=dict(to='RSA.1',automatic=1,challenge=True,survivalPool=True),
      note='June sporting field. Leicesterford status purchase predates both anchors; JDR not a club identity merge. Later July transactions not backdated.')
REGIONAL[(JUL,'rsa_t2','2026/27','')]['membershipRedirects']={'fbd89ec7b68486880d01':'af1dac03cb2eb815d6c3'}

# Complete independently dated streams; the national exchange requires all sixteen.
RSA_STREAMS=[
 ('EC-coast','2025-11-17','Buffalo City Relatives|Komani United|Camdeboo Football Academy|Gqeberha United|Amavarara|Makana Rhini United|Emi|Sundays River Valley Academy|Seven Stars|Old Grey',['https://farpost.co.za/2025/11/17/ct-spurs-begin-life-in-abc-motsepe-league-in-style/']),
 ('EC-inland','2025-11-17','SA Spear of the Nation|FC Battalion|Bush Bucks|Amaxesibe|FC Ravens|Buzana Pondo City|Sinenkani|Matta Milan|Mighty Eagles|Fast Eleven',['https://farpost.co.za/2025/11/17/ct-spurs-begin-life-in-abc-motsepe-league-in-style/']),
 ('LP-A','2025-12-01','Lebash Football Academy|Phalaborwa United|Baduzah Celtics|Vondwe XI Bullets|Mukondeni Young Chiefs|White Vultures|Mpheni Home Defenders|Nkowankowa Continental|Tshakhuma Tsha Madzivhandila|Musina United|The Dolphins|Tzaneen United',['https://farpost.co.za/2025/12/01/abc-motsepe-league-wrap-the-fight-for-psl-promotion-continues/']),
 ('LP-B','2025-12-01','Mighty|Tubatse United|Mokopane PJ Stars United|City Motors|Ramatlahohle Mohalakwena United|Gosebe United|University of Limpopo Academy|Mohlabile United|Makotoponmg Bahumi|Eleven Fast Tigers|Royal Pirates|Ditlou FC',['https://limsportszone.co.za/limpopo-abc-motsepe-league-kicks-off-this-weekend/','https://farpost.co.za/2025/12/01/abc-motsepe-league-wrap-the-fight-for-psl-promotion-continues/','https://farpost.co.za/2025/11/10/ex-baroka-coach-lands-new-job-in-abc-motsepe-league/']),
 ('MP-B','2025-12-01','Zebras|Junior Callies|Sibange Young Bucks|Acornhoek United|KaMhlushwa Real Madrid|Liver Brothers|Luthuli Brigades|Fernie Battalion|Makhonjwa All Stars|Dankie Son',['https://farpost.co.za/2025/12/01/abc-motsepe-league-wrap-the-fight-for-psl-promotion-continues/']),
 ('NW-A','2025-09-30','Lethabong United|Spain FC|Bokone NW FC|NWU Tawana FC|Jack All Stars|Cheeky Boys|NW Signal|Platinum City Rovers|Thaba Tshwane|Kgositile FC|Army Rockets FC',['https://www.thegotoguy.co.za/post/north-west-abc-motsepe-league-2025-26-streams-announced']),
 ('WC-A','2025-12-03','Hope FC/Sea Point Swifts|Santos|Junction Rovers|Ubuntu|Young Bafana|FN Rangers|Inter City|Hanover Park|Seaside Spurs|Hout Bay United|Vasco da Gama|Cape Town Spurs|Zizwe United/Ikapa Sporting',['https://farpost.co.za/2025/12/01/abc-motsepe-league-wrap-the-fight-for-psl-promotion-continues/','https://farpost.co.za/2025/12/03/santos-win-appeal-after-expulsion-from-abc-league/']),
]
for group,known,names,sources in RSA_STREAMS:
    field(JAN,'rsa_t3','RSA.3.'+group.lower(),'ABC Motsepe League – '+group,'South Africa',names,known,sources,'11-15','05-17',subgroup=group,feederOnly=True,feederTarget='RSA.2',
          note='Pre-anchor stream registration; database-only. National exchange requires all provincial champions and applicable licences.')
    REGIONAL[(JAN,'rsa_t3','2025/26',group)]['role']='feeder'

# Additional dated match archives. The Free State schedule still contains
# Mathaithai, whose withdrawal only took effect in March 2026.
import uuid, hashlib
for group,known,names,sources in [
    ('WC-B','2025-12-13','Ammar Soccer Academy|Mbekweni Cosmos|Ubuntu Spartans|Bayhill United|Diadora|Nanini Na All Stars|Maties FC|Batalions FC|Hillside|Grassy Park United|Royal Blues|Barceloma',['https://diskizone.com/leagues/abc-motsepe-western-cape-stream-b-11?seasonID=17']),
    ('KZN-A','2025-11-29','Asande|Summerfield Dynamos|Tornado|Umvoti|Umlazi Young Lions|Umzinto United|Njampela|Hellenic|University of KwaZuluNatal|Ulundi United|Durban Pioneers|Good Fellas',['https://diskizone.com/leagues/abc-motsepe-kwazulu-natal-stream-a-20?seasonID=17',*['https://diskizone.com/MatchDetails/MatchDetails?matchId='+str(id) for id in [2759546,2759547,2759549,2759551,2759553,2759554,2759555,2759557]]]),
    ('FS','2025-11-12','Brave Eleven|African Warriors|Motsomotle|Bloemfontein Young Tigers|Sibanye Stillwater|Super Eagles|Kovsies|Mangaung United|Remember Elite Soccer Academy|Free State United|Mountain Eagles|Kamele FC|Tower United|Welkom Real Stars|Mangaung City|Central University of Free State|Sasolburg United|Mathaithai FC',['https://www.scribd.com/document/1029696190/ABC-Motsepe-League-Fixture-2026','https://inqaku.com/match/view?match_no=47&s=l&stream_id=23902','https://mathaithaifc.co.za/mathaithai-fc-withdraw-from-2025-26-free-state-abc-motsepe-league/']),
]:
    field(JAN,'rsa_t3','RSA.3.'+group.lower(),'ABC Motsepe League – '+group,'South Africa',names,known,sources,'10-11','05-17',subgroup=group,feederOnly=True,feederTarget='RSA.2',
          note='Pre-anchor fixture archive; feeder-only. National exchange gated on all provincial fields.')
    entry=REGIONAL[(JAN,'rsa_t3','2025/26',group)]
    entry['role']='feeder'
    if group=='FS':
        seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),'RSA:Mathaithai FC'))
        entry['supplementalClubs']=[dict(id=hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20],name='Mathaithai FC',association='RSA',seed=seed,source=sources[0],reason='Opening 18-club fixtures; SAFA withdrawal approval March 2026. Missing I1 identity; deterministic research ID pending I1 import.')]

for group,known,names,sources in [
    ('NC-A','2025-12-06','Rasta Far Eagles|Kakamas United|Young Ones|Tsantsabane Stars|Kakamas Sundowns|Benfica|Kakamas Juventus|NC Professionals|Postmasburg|Upington Tornado|Amalawus|Olympics',['https://diskizone.com/leagues/abc-motsepe-northern-cape-stream-a-25?seasonID=17','https://diskizone.com/MatchDetails/MatchDetails?matchId=2832410']),
    ('NC-B','2025-12-14','Kimberley Saints|Destiny United|Ocean Swallows|G Stasie|Pearls United|Mighty Reds|Blues FC Development|Mighty Movers|SPU|Gaza United|United Rovers|Jacksa Spears',['https://diskizone.com/leagues/abc-motsepe-northern-cape-stream-b-26?seasonID=17']),
    ('GP','2025-11-10','Leruma United|JBM|Dinoko City|Mike-1 Stars|Orlando Pirates B|Dube Continental|Rrr Rams|Tshwane Univ. of Technology|La Masia|University of Johannesburg|Free Agents|Tembisa Hollywood Thunder|Tshwane South College|Young Pirates|Mabopane JM|Jomo Cosmos|Wits University|Soweto Super United M-17',['https://farpost.co.za/2025/11/03/kzn-side-vent-frustrations-at-match-officials/','https://farpost.co.za/2025/11/10/ex-baroka-coach-lands-new-job-in-abc-motsepe-league/']),
    ('MP-A','2025-12-07','Amsterdam United|Home Defenders|Secunda M Stars|Shimadel|Home Culture Express|Carolina Young Boys|Machidi Lion Brothers|Phezulu|Whitbank City Lads|Middelburg United|KwaNdebele United|Tiger Boys|FC Sivutsa NPC',['https://farpost.co.za/2025/11/03/kzn-side-vent-frustrations-at-match-officials/','https://diskizone.com/leagues/abc-motsepe-mpumalanga-stream-a-50?seasonID=17','https://www.citizen.co.za/witbank-news/uncategorized/2025/12/03/citylads-edge-sivutsa-in-abc-motsepe-league/']),
    ('KZN-B','2025-12-06','Falcons|Newcastle All Stars|Chess|Mkhambathi|KwaMashu Durban Knights|Masinga United|Umshwathi United|Umgungundlovu United|Drakensberg|Ethekwini Coastal|Newcastle Warriors|Ditlou FC (KwaZulu-Natal)',['https://diskizone.com/leagues/abc-motsepe-kwazulu-natal-stream-b-21?seasonID=17','https://isolezwe.co.za/ezemidlalo/ezinye-ezemidlalo/2025-10-15-umpangase-udalula-izinhloso-zoMsinga-ngesicoco-seligi-yeMotsepe/','https://farpost.co.za/2024/07/20/ex-chiefs-midfielder-siphelele-ntshangase-finds-new-club/']),
    ('NW-B','2025-09-30','Indomitable Lions|Real Movers|Montshioa Swallows|Mahika Champions|Nkamodira|Belligerators|Milan|Alabama Leeds FC|North West University|Stilfontein Real Hearts|Homeboys United|Thames',['https://www.thegotoguy.co.za/post/north-west-abc-motsepe-league-2025-26-streams-announced','https://www.thegotoguy.co.za/post/ikageng-stadium-to-host-thrilling-pre-season-friendly-matches-on-august-16']),
]:
    field(JAN,'rsa_t3','RSA.3.'+group.lower(),'ABC Motsepe League – '+group,'South Africa',names,known,sources,'10-11','05-17',subgroup=group,feederOnly=True,feederTarget='RSA.2',
          note='Pre-anchor match archive or dated opening draw; database-only. Future provincial registrations and licensing provisional.')
    entry=REGIONAL[(JAN,'rsa_t3','2025/26',group)]
    entry['role']='feeder'
    if group in ('MP-A','NW-B'):
        name='FC Sivutsa NPC' if group=='MP-A' else 'Alabama Leeds FC'
        seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),'RSA:'+name))
        entry['supplementalClubs']=[dict(id=hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20],name=name,association='RSA',seed=seed,source=sources[0],reason='Verified pre-anchor field, missing I1 identity; deterministic research ID pending I1 import.')]
    if group=='NW-B':
        entry['membershipExclusions']=['81c8a1b63e239c50b817']
        entry['note']='September official stream announcement lists Alabama Leeds, not retrospective I1 GM5 United; no pre-January transfer evidence. Distinct IDs, no identity merge; later administrative registration provisional.'
