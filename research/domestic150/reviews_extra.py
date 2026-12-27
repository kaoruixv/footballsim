"""Independently reviewed field lists. Dates refer to evidence for membership,
not later regulation publication. Future template rules remain provisional."""
JAN, JUL = '2026-01-01', '2026-07-01'
EXTRA = {}

def winter(start, source, code, title, association, names, known, links, opens, closes, promotion=None, subgroup='', note='', order=None):
    names = names.split('|')
    rule = dict(calendar='winter', size=len(names), legs=2, opens=opens, closes=closes, provisional=True)
    if promotion: rule['promotion'] = promotion
    if order: rule['order'] = order
    edition = '2025/26' if start == JAN else '2026/27'
    EXTRA[(start, source, edition, subgroup)] = dict(code=code, title=title, associationName=association, expected=len(names), rule=rule, knownBy=known, sources=links, reviewedNames=names, note=note + ' Opening scores and exact fixture dates unavailable; rules beyond the documented season projected.')

JPN_FIELD = 'https://www.jleague.jp/news/article/32852/?mode=pc'
JPN_DATES = 'https://www.jleague.jp/news/article/32304/?mode=pc'
JPN_RULES = 'https://aboutj.jleague.jp/corporate//about_competitions/season/'
JPN_PLAYOFF = 'https://aboutj.jleague.jp/mediaguide/digitalbrochure/jleague_mediahandbook/pageindices/index9.html'
JPN = [
'FC Machida Zelvia|Nagoya Grampus|Gamba Osaka|JEF United Chiba|Cerezo Osaka|Fagiano Okayama|Kyoto Sanga FC|Mito HollyHock|Vissel Kobe|Kashiwa Reysol|Sanfrecce Hiroshima|Yokohama F. Marinos|FC Tokyo|Tokyo Verdy|Avispa Fukuoka|V-Varen Nagasaki|Shimizu S-Pulse|Kawasaki Frontale|Urawa Red Diamonds|Kashima Antlers',
'Júbilo Iwata|Sagan Tosu|Yokohama FC|Vanraure Hachinohe|Kataller Toyama|Ventforet Kofu|Albirex Niigata|Tegevajaro Miyazaki|Iwaki FC|Tokushima Vortis|Shonan Bellmare|RB Omiya Ardija|Fujieda MYFC|FC Imabari|Vegalta Sendai|Montedio Yamagata|Tochigi City FC|Oita Trinita|Blaublitz Akita|Hokkaido Consadole Sapporo',
'Renofa Yamaguchi|Gainare Tottori|Ryukyu Okinawa|Roasso Kumamoto|Kochi United|Nagano Parceiro|Nara Club|Ehime FC|FC Gifu|Kagoshima United|Zweigen Kanazawa|SC Sagamihara|Thespa Gunma|FC Osaka|Matsumoto Yamaga|Kamatamare Sanuki|Giravanz Kitakyushu|Tochigi SC|Reilac Shiga|Fukushima United']
for tier,names in enumerate(JPN,1):
    winter(JUL,f'jpn_j{tier}',f'JPN.{tier}',f'J{tier} League','Japan',names,'2025-12-19',[JPN_FIELD,JPN_DATES,JPN_RULES,JPN_PLAYOFF],'08-08','06-06' if tier==1 else '05-23',
        dict(to=f'JPN.{tier-1}',automatic=2,playoff=4,semiLegs=1,homeFinal=True,higherSeed='aggregate',rankDraw90=True) if tier>1 else None,
        note='December 2025 official 2026/27 field. Two direct promotions and one four-club playoff; higher seed advances when level after 90 minutes. JFL boundary withheld pending licence and complete feeder review.',
        order=['gd','gf','headPoints','headGd','headGoals'])

THA1 = 'Kanchanaburi Power|Muangthong United|Ratchaburi FC|Bangkok United|Sukhothai|Chonburi|BG Pathum United|PT Prachuap|Chiangrai United|Rayong|Nakhon Ratchasima|Buriram United|Port FC|Uthai Thani|Ayutthaya United|Lamphun Warriors'
THA2 = 'Pattani|Police Tero|Khon Kaen United|Nakhon Pathom United|Sisaket United|Nakhon Si United|Mahasarakham SBT|Songkhla|Nongbua Pitchaya|Chanthaburi|Kasetsart|Chainat Hornbill|Bangkok|Phrae United|Trat|Rasisalai United|Pattaya United|Chiangmai United'
THA1_SRC='https://thaileague.co.th/v1/documents/59/THA_THAI_LEAGUE_1_2025-26_FIXTURES_MD1-3_.pdf'
THA2_SRC='https://thaileague.co.th/v1/announcements-index/ไทยลีก-ประกาศโปรแกรมการแข่งขันฟุตบอลลีกอาชีพ-ไทยลีก-2-ฤดูกาล-202526-ในเดือน-สิงหาคม-2025/'
THA2_RULE='https://en.wikipedia.org/wiki/2025%E2%80%9326_Thai_League_2'
winter(JAN,'tha_t1','THA.1','Thai League 1','Thailand',THA1,'2025-07-18',[THA1_SRC],'08-15','05-10',note='2025/26 registered field; three relegation places when second tier is selected.')
winter(JAN,'tha_t2','THA.2','Thai League 2','Thailand',THA2,'2025-08-15',[THA2_SRC,'https://www.fathailand.org/news-detail/Cp-Ko',THA2_RULE],'08-15','04-26',dict(to='THA.1',automatic=2,playoff=4,semiLegs=2,finalLegs=2),note='Initial fixture list amended by official replacement of Lampang with Pattaya. Two direct plus home/away playoff for third berth; regional third-tier exchange held.')
THA_UP=['Pattani','Sisaket United','Rasisalai United']
THA_DOWN=['Kanchanaburi Power','Muangthong United','Nakhon Ratchasima']
winter(JUL,'tha_t1','THA.1','Thai League 1','Thailand','|'.join(sorted(set(THA1.split('|'))-set(THA_DOWN)|set(THA_UP))),'2026-05-23',[THA1_SRC,THA2_RULE,'https://en.wikipedia.org/wiki/2026%E2%80%9327_Thai_League_1'],'08-14','05-10',note='Promotions decided before July. Second-tier July licence replacement unresolved at cutoff, so no exchange until reviewed field available.')

UAE1='Al Wahda FC|Al Wasl FC|Al-Bataeh|Dibba|Khor Fakkan|Dhafra|Al-Nasr (Dubai)|Al-Jazeera|Ajman|Al Ain FC|Al-Ittihad (Kalba)|Sharjah FC|Shabab Al Ahli|Bani Yas'
UAE2='Masfut|Gulf United|Thaid|Al-Hamriyah|Al-Ittifaq|Al-Urooba|Dubai City|Fujeira|Hatta|Emirates|Al-Majd|Dibba Al-Hisn|Al-Jazira Al-Hamra|Dubai United|Al-Arabi'
UAE1_SRC='https://www.uaeproleague.ae/en/news-and-gallery/adnoc-pro-league-559'
UAE2_SRC='https://www.emaratalyoum.com/sports/local/2025-07-10-1.1958440'
UAE_RESULT='https://www.rsssf.org/tablesu/uae2026.html'
winter(JAN,'uae_t1','UAE.1','UAE Pro League','United Arab Emirates',UAE1,'2025-08-11',[UAE1_SRC],'08-16','05-16',note='Registered top tier, two direct relegations with lower tier active.')
winter(JAN,'uae_t2','UAE.2','UAE First Division','United Arab Emirates',UAE2,'2025-07-10',[UAE2_SRC,UAE_RESULT],'09-19','05-17',dict(to='UAE.1',automatic=2),note='15 teams, two direct promotions. Third-tier exchange not reviewed.')
winter(JUL,'uae_t1','UAE.1','UAE Pro League','United Arab Emirates','|'.join(sorted(set(UAE1.split('|'))-{'Al-Bataeh','Dibba'}|{'Hatta','Dubai United'})),'2026-06-04',[UAE1_SRC,UAE_RESULT,'https://sharjah24.ae/en/articles/2026/06/04/d41'],'08-14','05-16',note='Top-flight promotion results settled before July; lower-tier final licence and membership changes unresolved.')

QAT1='Al Gharafa SC|Al-Rayyan|Al Shamal SC|Qatar SC|Al Duhail SC|Al-Arabi|Al Sadd SC|Al-Siliya|Shahaniya|Umm Salal|Al Ahli SC|Al-Wakra'
QAT2='Al-Waab|Al-Khritiyat|Lusail City|Al-Bidda|Maitheer|Markheya|Mseimeer|Khor'
QAT1_SRC='https://www.qsl.qa/en/qatar-stars-league-20252026'
QAT2_SRC='https://www.qfa.qa/en/news/second-division-al-markhiya-holds-top-spot'
QAT_RESULT='https://www.qfa.qa/en/news/lusail-crowned-second-division-champions-for-first-time'
winter(JAN,'qat_t1','QAT.1','Qatar Stars League','Qatar',QAT1,'2025-06-22',[QAT1_SRC],'08-14','04-27',note='12 registered teams. One direct exchange and one single-leg survival playoff with second tier.')
winter(JAN,'qat_t2','QAT.2','Qatar Second Division','Qatar',QAT2,'2025-11-06',[QAT2_SRC,QAT_RESULT,'https://www.qfa.qa/en/news/al-sailiya-crowned-second-division-champions'],'09-17','04-30',dict(to='QAT.1',automatic=1,challenge=True,challengeLegs=1),note='Eight senior clubs; later QSL2 reform includes reserves and U23 national team, not yet simulated; subsequent years project the senior-only pathway.')
winter(JUL,'qat_t1','QAT.1','Qatar Stars League','Qatar','|'.join(sorted(set(QAT1.split('|'))-{'Umm Salal'}|{'Lusail City'})),'2026-05-01',[QAT1_SRC,QAT_RESULT],'08-14','04-27',note='Known promoted and relegated senior teams. QSL2 July source omits the U23 national team, so tier 2 withheld.')

MAR1='AS FAR|Raja Casablanca|Maghreb Fès|FUS Rabat|RS Berkane|Difaâ El Jadida|COD Meknès|US Yacoub Mansour|Olympique Dcheira|Olympique Safi|Renaissance Zemamra|Union Touarga|Hassania Agadir|Wydad AC|Kawkab Marrakech|Ittihad Tanger'
MAR2='USM Oujda|Raja Béni Mellal|Kénitra AC|CA Khénifra|JS Soualem|Stade Marocain|WS Temara|Racing Casablanca|JS El Massira|MC Oujda|MA Tétouan|US Boujaïd|CJ Benguerir|SCC Mohammédia|WAF Fès|US Amal Tiznit'
winter(JAN,'mar_botola','MAR.1','Botola Pro 1','Morocco',MAR1,'2025-09-12',['https://fr.hespress.com/441093-botola-resultats-et-suite-du-programme-de-la-1ere-journee.html'],'09-12','05-24',subgroup='-',note='Opening matchweek identifies all 16 clubs. July 2026 field not yet settled at the cutoff.')
winter(JAN,'mar_t2','MAR.2','Botola Pro 2','Morocco',MAR2,'2025-09-26',['https://fr.hespress.com/442890-botola-pro-d2-un-coup-denvoi-prometteur-pour-la-saison-2025-2026.html','https://lessentielinfo.com/sport/56933/','https://en.wikipedia.org/wiki/2025%E2%80%9326_Botola_Pro'],'09-27','05-24',dict(to='MAR.1',automatic=2,challenges=2,challengeLegs=2),subgroup='-',note='Two direct places and two survival challenges, observed 2026 rank pairings. Future calendar and third-tier exchange provisional.')

TUN1='Club Africain|JS Kairouanaise|CS Sfaxien|AS Solimane|ES Métlaoui|Espérance de Tunis|US Monastirienne|Etoile du Sahel|JS Omrane|Stade Tunisien|AS Marsa|Olympique Béja|ES Zarzis|US Ben Guerdane|CA Bizertin|AS Gabès'
TUN2A="CS Chebba|EM Mahdia|SC Ben Arous|CS M'saken|ES Hammam-Sousse|AS Agareb|OC Kerkennah|Baath Bouhajla|SA Menzel Bourguiba|CS Hammam-Lif|US Tataouine|Sfax Railways Sports|Mégrine Sport|US Bousalem"
TUN2B='US Ksour Essef|CS Redaief|Jendouba Sport|Kalaa Sport|CS Korba|ES Bouchama|EO Sidi Bouzid|Stade Gabèsien|AS Kasserine|EGS Gafsa|AS Jelma|PS Sakiet Eddaier|SC Moknine|AS Ariana'
TUN_RULE='https://www.ftf.org.tn/fr/wp-content/uploads/2025/08/REGLEMENTS-GENERAUX-Juillet2025-1.pdf'
TUN_GROUP='https://news.gnet.tn/ligue-2-saison-25-26-voici-la-composition-des-deux-groupes/'
winter(JAN,'tun_t1','TUN.1','Ligue Professionnelle 1','Tunisia',TUN1,'2025-07-19',['https://www.kawarji.com/actu-93253-ligue-1-programme-de-la-premiere-journee-de-la-saison-2025-2026.html',TUN_RULE],'08-09','05-16',subgroup='-',note='Three relegation places when both tier-two groups loaded.')
for group,names in [('A',TUN2A),('B',TUN2B)]:
    winter(JAN,'tun_t2','TUN.2.'+group.lower(),'Ligue Professionnelle 2 – '+group,'Tunisia',names,'2025-08-21',[TUN_GROUP,TUN_RULE],'09-20','05-09',dict(to='TUN.1',automatic=1,combined='groupFinal'),subgroup=group,note='Group winners directly promoted; runners-up host the third-place clubs, winners play one neutral final for third berth. Fourth-tier route pending; balanced membership maintained.')

# Dated OFC fields independently checked against their 2026 competition rules.
for source,code,title,country,size,opens,closes,links,note in [
    ('fij_premier','FIJ.1','Fiji Premier League','Fiji',10,'02-21','08-29',['https://www.rsssf.org/tablesf/fiji2026.html'],'55 pre-July results restored; senior playoff feeder and future fixture dates pending.'),
    ('sol_s','SOL.1','SIFF Super League','Solomon Islands',10,'06-01','12-01',['https://www.siff.com.sb/siff-s-league-2026-season-set-to-kick-off-in-june.htm'],'Ten registered clubs and double round robin; two excluded clubs not added as a promotion pool. Opening scores missing.'),
    ('ncl_super','NCL.1','Super Ligue','New Caledonia',10,'03-07','11-30',['https://www.lnc.nc/article/sports/football/football-la-super-ligue-reprend-le-7-mars-dans-un-format-classique','https://www.rrb.nc/article/football-le-retour-de-la-super-ligue-le-7-mars'],'Double round robin confirmed; federation still consulting on relegation. Opening scores missing.')
]:
    EXTRA[(JUL,source,'2026','')]=dict(code=code,title=title,associationName=country,expected=size,rule=dict(calendar='summer',size=size,legs=2,opens=opens,closes=closes,provisional=True),sources=links,note=note)
