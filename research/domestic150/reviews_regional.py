"""Cutoff-reviewed CAF, Concacaf and UEFA fields. Source names are normalized
to established database IDs; no new identity or later-known score is inferred."""
JAN, JUL = '2026-01-01', '2026-07-01'
REGIONAL = {}

def field(start, source, code, title, association, names, known, links, opens, closes, *,
          subgroup='-', edition=None, season=None, calendar='winter', legs=2, promotion=None, note='', **rules):
    names=names.split('|')
    rule=dict(calendar=calendar,size=len(names),legs=legs,opens=opens,closes=closes,provisional=True,**rules)
    if promotion:rule['promotion']=promotion
    if edition is None:edition='2025/26' if start==JAN else '2026/27'
    REGIONAL[(start,source,edition,subgroup)]=dict(code=code,title=title,associationName=association,
        expected=len(names),rule=rule,knownBy=known,sources=links,reviewedNames=names,
        note=note+' Exact calendars, incomplete historical results, and future rules remain provisional.')
    if season:REGIONAL[(start,source,edition,subgroup)]['seasonOverride']=season

ALG='MB Rouissat|ES Mostaganem|MC El Bayadh|ES Ben Aknoun|ASO Chlef|MC Oran|JS Kabylie|Olympique Akbou|ES Sétif|USM Alger|Paradou AC|USM Khenchela|MC Alger|CS Constantine|JS Saoura|CR Belouizdad'
ALG_NEXT='MB Rouissat|ES Ben Aknoun|ASO Chlef|MC Oran|CR Témouchent|JS Kabylie|Olympique Akbou|ES Sétif|USM Alger|USM Khenchela|JSM El Biar|MC Alger|CS Constantine|JS Saoura|CR Belouizdad|US Biskra'
ALG_RULE='https://lnfa.dz/fr/article/16693'
ALG_DRAW='https://www.lnfa.dz/ar/article/16797'
field(JAN,'alg_t1','ALG.1','Ligue Professionnelle 1','Algeria',ALG,'2025-08-21',
      ['https://lfp.dz/files/document/the-2025-2026-football-season-fixture-list_688b867740d46.pdf',ALG_RULE],'08-21','06-06',note='Three places when both Ligue 2 groups are loaded.')
field(JUL,'alg_t1','ALG.1','Ligue Professionnelle 1','Algeria',ALG_NEXT,'2026-06-06',
      ['https://www.elkhabar.com.dz/fr/sports/ligue-1-professionnelle-classement-final-de-la-saison-2025-2026-263802','https://www.aps.dz/en/presidency-news/mpf9jgxr-president-tebboune-congratulates-us-biskra-cr-temouchent-js-el-biar-on-ligue-1-promotion',ALG_RULE],'08-21','06-06',subgroup='',note='June final table and May promotion declarations; Ligue 2 placements not ratified before July anchor.')
for group,names in [
    ('CE','US Chaouia|JS Bordj Ménaïel|MSP Batna|MO Béjaïa|JS Djijel|IB Khémis El Khechna|NRB Béni Oulbane|NC Magra|NRB Teleghma|CR Béni Thour|AS Khroub|HB Chelghoum Laïd|MO Constantine|USM Annaba|CA Batna|US Biskra'),
    ('CW','RC Arbaâ|GC Mascara|MC Saïda|NA Hussein Dey|WA Mostaganem|CR Témouchent|ESM Kolèa|RC Kouba|WA Tlemcen|JSM El Biar|IRB Tixeraine|US Béchar Djedid|JSM Tiaret|USM El Harrach|CRB Adrar|ASM Oran')]:
    field(JAN,'alg_t2','ALG.2.'+group.lower(),'Ligue 2 Amateur – '+group,'Algeria',names,'2025-08-31',[ALG_DRAW,ALG_RULE],
          '09-06','05-09',subgroup=group,promotion=dict(to='ALG.1',automatic=1,combined='groupFinal',neutralGroupFinal=True),
          note='Two group champions and one winner of neutral cross-group semifinals and final; 90-minute ties go directly to kicks. Tier 3 feeder hold.')

GHA='Berekum Chelsea FC|Swedru All Blacks United FC|Vision FC|Wenchi Young Apostles FC|Kpando Heart of Lions|Aduana FC|Karela United FC|Medeama SC|FC Samartex|Asante Kotoko FC|Bechem United FC|Techiman Eleven Wonders FC|Nations FC|Accra Hearts of Oak SC|Bibiani Gold Stars|Hohoe United FC|Dreams FC|Basake Holy Stars FC'
GHA_NEXT="FC AshantiGold '04|Berekum Chelsea FC|Swedru All Blacks United FC|Vision FC|Wenchi Young Apostles FC|Kpando Heart of Lions|Aduana FC|Karela United FC|Port City FC|Medeama SC|FC Samartex|Debibi United FC|Asante Kotoko FC|Bechem United FC|Accra Hearts of Oak SC|Bibiani Gold Stars|Dreams FC|Basake Holy Stars FC"
GHA_FIX='https://www.ghanafa.org/fa-releases-2025-26-premier-league-fixtures-gold-stars-begin-title-defence-volta-derby-returns-regional-clashes-highlight-season'
field(JAN,'gha_t1','GHA.1','Ghana Premier League','Ghana',GHA,'2025-09-12',[GHA_FIX],'09-12','05-24',note='34 matches; zone-specific Division One promotion rules pending.')
field(JUL,'gha_t1','GHA.1','Ghana Premier League','Ghana',GHA_NEXT,'2026-06-30',[GHA_FIX,
      'https://www.ghanafa.org/official-ghana-premier-league-table-after-the-end-of-the-2025-26-season',
      'https://www.ghanafa.org/index.php/three-debutants-qualify-for-2026-27-ghana-premier-league'],'09-04','05-31',subgroup='',note='Three relegated clubs replaced with three confirmed promoted clubs; Division One zone pools pending.')

NGA='Warri Wolves FC|Abia Warriors FC (Umuahia)|Rangers International FC (Enugu)|Remo Stars FC (Sagamu)|3SC Shooting Stars (Ibadan)|Plateau United FC (Jos)|Barau FC (Kano)|El-Kanemi Warriors FC (Maiduguri)|Bendel Insurance FC (Benin City)|Katsina United FC|Kano Pillars FC|Niger Tornadoes FC (Minna)|Nasarawa United FC (Lafia)|Kwara United FC (Ilorin)|Ikorodu City FC (Lagos)|Enyimba FC (Aba)|Rivers United|Bayelsa United FC (Yenagoa)|Kun Khalifat FC (Owerri)|Wikki Tourists FC (Bauchi)'
NGA_NEXT='Warri Wolves FC|Inter Lagos FC|Abia Warriors FC (Umuahia)|Rangers International FC (Enugu)|3SC Shooting Stars (Ibadan)|Ranchers Bees (Kaduna)|Plateau United FC (Jos)|Barau FC (Kano)|Bendel Insurance FC (Benin City)|Katsina United FC|Kano Pillars FC|Niger Tornadoes FC (Minna)|Nasarawa United FC (Lafia)|Kwara United FC (Ilorin)|Sporting Lagos|Ikorodu City FC (Lagos)|Enyimba FC (Aba)|Rivers United|Kun Khalifat FC (Owerri)|Doma United FC (Gombe)'
NGA_FIX='https://punchng.com/full-list-20-teams-compete-as-2025-26-npfl-season-begins-friday/'
field(JAN,'nga_t1','NGA.1','Nigeria Premier Football League','Nigeria',NGA,'2025-08-18',[NGA_FIX],'08-22','05-24',note='38 matches; four-conference National League pools pending.')
field(JUL,'nga_t1','NGA.1','Nigeria Premier Football League','Nigeria',NGA_NEXT,'2026-06-27',[NGA_FIX,
      'https://npfl.com.ng/2026/05/25/elegbeleye-congratulates-npfl-clubs-charges-winners-to-represent-nigeria-well/',
      'https://npfl.com.ng/2026/06/27/npfl-admits-newly-promoted-clubs-at-induction-workshop/'],'08-22','05-24',subgroup='',note='Four promotions and relegations confirmed by NPFL; National League pool hold.')

CAN='Pacific FC|Forge FC|HFX Wanderers FC|FC Supra du Québec|Vancouver FC|Atlético Ottawa|Cavalry FC|Inter Toronto FC'
for start in (JAN,JUL):
    field(start,'cpl','CAN.1','Canadian Premier League','Canada',CAN,'2025-11-21',
          ['https://www.cplsoccer.com/valourfc/index','https://www.cplsoccer.com/competition-guidelines','https://www.cplsoccer.com/about-us','https://www.oursportscentral.com/services/schedule/canadian-premier-league/l-253'],
          '04-04','10-25',subgroup='',edition='2026',calendar='summer',legs=4,championship='seededFour',
          order=['won','headPoints','headGd','gd','gf','awayGoals','discipline'],
          note='Closed professional league; no artificial promotion from provincial League1. Regular shield and four-team home/away semifinal playoff, higher seed hosts final. July retains 40 pre-anchor results; future calendar projected. Away/home differential, discipline and U21 minute tie evidence is incomplete.')

SWISS='https://www.fupa.net/news/das-sind-die-neuen-gruppen-in-der-1-liga-3191897'
for tier,group,names in [
    (3,'','FC Zürich U-21|FC Lugano U-21|FC Breitenrain|FC Grand-Saconnex|FC Bulle|FC Luzern U-21|FC Biel-Bienne 1896|FC Schaffhausen|SC YF Juventus ZH|FC Paradiso|BSC Young Boys U-21|FC Bavois|FC Basel 1893 U-21|FC Amical Saint-Prex|SC Brühl St.Gallen|AC Bellinzona|SC Cham|FC Kreuzlingen'),
    (4,'1','FC Lausanne-Sport M-21|Meyrin FC|Servette FC M-21|Lancy FC|FC Prishtina Bern|FC Sion M-21|CS Chenois|FC Echallens Région|FC Stade-Payerne|FC La Chaux-de-Fonds|FC Monthey|Vevey-Sports|FC Portalban/Gletterens|FC Naters Oberwallis|FC Coffrane|USI Azzurri'),
    (4,'2','FC Concordia Basel|SC Buochs|SR Delémont|Zug 94|FC Wohlen|FC Black Stars Basel|Grasshopper Club ZH U-21|FC Solothurn|FC Courtételle|FC Münsingen|SV Muttenz|FC Langenthal|FC Bassecourt|FC Schötz|FC Muri-Gümligen|FC Thun Berner Oberland U-21'),
    (4,'3',"FC Widnau|FC Tuggen|FC Wettswil-Bonstetten|FC St. Gallen 1879 U-21|FC Baden 1897|FC Freienbach|FC Collina d'Oro|FC Winterthur U-21|AC Taverne|FC Kosova (Zürich)|FC Dietikon|FC USV Eschen/Mauren|FC Mendrisio|FC Gossau|FC Locarno|FC Thalwil")]:
    code='SUI.'+str(tier)+('.'+group if group else '')
    field(JUL,code,code,'Promotion League' if tier==3 else '1. Liga Classic – '+group,'Switzerland',names,
          '2026-06-16',[SWISS],'08-08','05-23',subgroup='',edition=JUL,season='2026-27',
          promotion=dict(to='SUI.2',automatic=1) if tier==3 else dict(to='SUI.3',automatic=0,combined='swiss'),
          note='Complete pre-cutoff regional draw, reviewed against all entrants. Reuse existing Swiss national playoff and reserve rules; next group allocation provisional.')

RSA_TOP='Stellenbosch FC|Orbit College FC|TS Galaxy|Mamelodi Sundowns|AmaZulu|Siwelele FC|Kaizer Chiefs|Durban City|Polokwane City|Golden Arrows|Sekhukhune United|Magesi FC|Orlando Pirates|Chippa United|Richards Bay FC|Marumo Gallants'
RSA_NEXT='Kruger United|Stellenbosch FC|TS Galaxy|Milford FC|Mamelodi Sundowns|AmaZulu|Siwelele FC|Kaizer Chiefs|Durban City|Polokwane City|Golden Arrows|Sekhukhune United|Orlando Pirates|Chippa United|Richards Bay FC|Marumo Gallants'
RSA_LOWER='The Bees|Gomora United|Kruger United|Hungry Lions|Milford FC|Highbury FC|Upington City|Black Leopards|Midlands Wanderers|Casric Stars|Venda FC|Cape Town City|Leicesterford City|Baroka FC|Lerumo Lions|University of Pretoria'
RSA_RULE='https://psl.co.za/content/125534'
RSA_FIX='https://www.idiskitimes.co.za/betway-premiership/the-2025-26-psl-season-fixtures-revealed/'
field(JAN,'rsa_premiership','RSA.1','Betway Premiership','South Africa',RSA_TOP,'2025-08-09',[RSA_FIX,RSA_RULE],'08-09','05-23',
      note='One direct relegation and three-club survival mini-league when tier 2 loaded.')
field(JAN,'rsa_t2','RSA.2','Motsepe Foundation Championship','South Africa',RSA_LOWER,'2025-08-20',
      ['https://www.idiskitimes.co.za/mf-championship/2025-26-opening-mfc-fixtures-released/',RSA_RULE,'https://www.psl.co.za/news/article/5615184-milford-earn-betway-premiership-statu'],
      '08-22','05-10',promotion=dict(to='RSA.1',automatic=1,challenge=True,survivalPool=True),note='First direct; second and third join tier 1 runner from bottom in double round-robin survival pool. Provincial feeder and licensing review pending.')
field(JUL,'rsa_premiership','RSA.1','Betway Premiership','South Africa',RSA_NEXT,'2026-06-13',
      [RSA_FIX,'https://www.psl.co.za/news/article/5614974-city-milford-secure-psl-promotion-pla','https://www.psl.co.za/news/article/5614994-pirates-crowned-betway-premiership-ch','https://www.psl.co.za/news/article/5615184-milford-earn-betway-premiership-statu'],
      '08-09','05-23',subgroup='',note='Kruger and Milford promoted, Orbit and Magesi relegated. July second tier awaits status purchases and feeder confirmation.')

field(JAN,'jam1','JAM.1','Jamaica Premier League','Jamaica',
      'Racing United|Montego Bay United|Chapelton Maroons|Dunbeholden|Tivoli Gardens|Cavalier|Waterhouse|Spanish Town Police F.C.|Harbour View|Arnett Gardens|Mount Pleasant FA|Portmore United FC|Molynes United|Treasure Beach F.C.',
      '2025-08-24',['https://iriefm.net/cavalier-harbour-view-to-headline-jpl-opening-day-as-2025-26-season-kicks-off-august-24/','https://www.rsssf.org/tablesj/jam2026.html','https://www.jamaicaobserver.com/2026/05/10/fireworks-jpl-play-offs-kick-off-today/'],
      '08-24','05-09',subgroup='',edition='2025-26',legs=3,championship='neutralSix',
      note='39-match regular phase, six-team championship playoff (first two bye, two-legged QF/SF and neutral final/third place). January membership includes both promoted clubs. July field lacks two verified promoted clubs; feeder hold.')

# The inaugural field was officially announced on 11 June, not copied from
# the January PIL. Keep the existing Conference rule and exact I1 identities.
REGIONAL[(JUL,'NIR.3',JUL,'')]=dict(
    code='NIR.3',title='National Conference Premier',associationName='Northern Ireland',
    expected=12,knownBy='2026-06-11',seasonOverride='2026-27',sourceRole='feeder',
    sources=['https://www.thenafl.co.uk/ncl/',
        'https://www.newsletter.co.uk/sport/football/northern-ireland/nafl-confirm-the-12-clubs-set-to-compete-in-inaugural-conference-league-premier-division-8672554'],
    reviewedNames='Ballyclare Comrades|Ballymacash Rangers|Banbridge Town|Coagh United|Dergview|Dollingstown|Knockbreda|Lisburn Distillery|Oxford Sunnyside|Portstewart|Rosario YC|St James Swifts'.split('|'),
    rule=dict(calendar='winter',size=12,legs=2,provisional=True,
        order=['gd','gf','headPoints','headGd'],split=dict(sizes=[6,6],legs=2,carry='full'),
        promotion=dict(to='NIR.2',automatic=1,challenge=True)),
    note='First Conference Premier field confirmed June 11. Reuses existing promotion and split rules. Exact fixtures, future licensing and League One admissions remain provisional.')

field(JUL,'CRO.3','CRO.3','SuperSport Druga NL','Croatia',
      'NK Bjelovar|NK Dugo Selo|NK Grobničan|NK Hrvatski dragovoljac (Z)|NK Inker|NK Jarun|NK Koprivnica|NK Lučko|NK Radnik Križevci|NK Slavonija Požega|NK Solin|NK Trnje (Z)|NK Uljanik (P)|NK Uskok|NK Varteks|NK Zagora',
      '2026-06-15',['https://hns.family/vijesti/31328/odrzani-zdrijebovi-natjecateljskih-brojeva-supersport-prve-nl-i-druge-nl/',
      'https://hns.family/files/documents/32073/Glasnik_48-2025.pdf'],'08-22','05-29',
      subgroup='',edition=JUL,season='2026-27',promotion=dict(to='CRO.2',automatic=1),
      note='June 15 HNS draw confirms all 16 identities. Retain R3 direct exchange in 2026/27 and later survival challenge. Tier 4 licence and admissions remain held.')

# Czech FA draw (June 18) and MSFL's June 8 promotion declaration + final
# 2025/26 table establish all three fields, including the professional
# licensing exception. The exception is not reapplied in simulated seasons.
CFL_DRAW='https://www.fotbal.cz/rkc/document/download/170408'
CFL_LICENCES='https://www.lfafotbal.cz/clanek/950-vysledky-licencniho-rizeni-a-vliv-na-slozeni-chance-narodni-ligy-pro-sezonu-26-27'
CFL_ROUTE='https://www.fotbal.cz/rkc/baraz-se-odehraje-postup-je-jisty-ceska-lipa-a-kladno-miri-do-chance-narodni-ligy/a24216'
for suffix,names in [
    ('a','Dukla Praha B|SK Benešov|Viktoria Plzeň B|Admira Praha|Jiskra Domažlice|Bohemians 1905 B|Dynamo České Budějovice|Loko Praha|Sparta Praha B|FK Příbram B|Slavia Praha C|FC Písek|Aritma Praha|Motorlet Praha|FK Králův Dvůr|Povltavská FA'),
    ('b','MFK Chrudim|FK Čáslav|FK Jablonec B|FK Varnsdorf|Neratovice-Byškovice|FK Teplice B|Sokol Brozany|FK Velké Hamry|Slovan Liberec B|SK Zápy|FK Horní Ředice|SK Benátky nad Jizerou|FK Mladá Boleslav B|FK Pardubice B|FC Hradec Králové B|FK Baník Most - Souš')]:
    code='CZE.3.'+suffix
    field(JUL,code,code,'Česká fotbalová liga – '+suffix.upper(),'Czechia',names,'2026-06-18',
          [CFL_DRAW,CFL_LICENCES,CFL_ROUTE],'08-08','06-06',subgroup='',edition=JUL,season='2026-27',
          promotion=dict(to='CZE.2',automatic=0,combined='regionalTie'),
          note='Full dated draw. Shared two-leg Bohemian promotion tie; 2026 licensing exception is reflected in the opening field only. Future Bohemian group allocation projected; Tier 4 replacements held.')
field(JUL,'CZE.3.msfl','CZE.3.msfl','Moravskoslezská fotbalová liga','Czechia',
      'SK Uničov|MFK Havířov|RSM Hodonín|FC Zlín B|FC Vsetín|MFK Vítkovice|FK Blansko|FK SK Polanka|TJ Unie Hlubina|SK Hranice|1. FC Slovácko B|Sigma Olomouc B|MFK Karviná B|SFK Vrchovina|Zbrojovka Brno B|ČSK Uherský Brod|FK Frýdek-Místek|Artis Brno B',
      '2026-06-18',['https://www.msfl.cz/novinky/1','https://noproxy.eurofotbal.cz/souteze/cesko/msfl/2025-2026/tabulky/',CFL_LICENCES],
      '08-08','06-06',subgroup='',edition=JUL,season='2026-27',promotion=dict(to='CZE.2',automatic=1),
      note='June 8 promotion declaration plus final 2025/26 table: Třinec up, Hlučín and Start Brno down, Artis B/Uherský Brod/Havířov up. No national-tier relegated entrant. Future regional allocation projected; Tier 4 replacements held.')

# June opening draw, not the retrospective 15-club table. Real Succes submitted
# its withdrawal on July 15; the stable I1 identity exists but July placement
# is missing. Keep this pool database-only until licence/upper exchange review.
field(JUL,'MDA.3','MDA.3','Liga 2 — feeder pool','Moldova',
      'FC Congaz|FC Țarigrad|Real Succes (Chișinău)|Speranța (Drochia)|Constructorul (Leova)|Maiac (Chirsova)|Steaua Nordului (Izvoare)|Locomotiva (Ocnița)|CF Edineț|Atletico (Bălți)|EFA Visoca|FC Chișinău|CMF Cahul|Sheriff-2 (Tiraspol)|Olimp (Comrat)|Atletic (Strășeni)',
      '2026-06-17',['https://fmf.md/noutate/17788/liga-2-a-fost-stabilit-programul-meciurilor-editia-202627?lang=ro'],
      '07-18','06-01',subgroup='',feederOnly=True,note='Confirmed 16 before July 1. Real Succes withdrawal after cutoff not retroactive. No unverified Liga 1 licence or automatic admission.')
# Real Succes is now included directly in the verified I1 opening field.

# FAČR June 18 draw, pages 3–4. A's first row contains club registration
# 3220321 (Okula Nýrsko, verified in the federation club register).
for suffix,names in [
    ('a','Okula Nýrsko|SK Spartak Příbram|Strakonice 1908|FC Rokycany|FK Komárov|Slavoj Český Krumlov|SK Hořovice|Petřín Plzeň|Jiskra Domažlice B|TJ Hluboká nad Vltavou|Spartak Soběslav|FC Táborsko akademie|FC Milevsko|SK Doubravka|Křimice|Dynamo České Budějovice B'),
    ('b','Baník Sokolov 1948|FC Chomutov|Meteor Praha|SK Štětí|SK Slaný|Hvězda Cheb|1. FC Karlovy Vary|FK Ostrov|Tempo Praha|Sokol Hostouň|FK Brandýs nad Labem|SK Újezd Praha|Slovan Velvary|Slavoj Vyšehrad|SK Rapid Psáry|FK Ústí nad Labem B'),
    ('c','FC Hlinsko|Dvůr Králové nad Labem|TJ Svitavy|Čechie Vykáň|Jiskra Ústí nad Orlicí|MFK Trutnov|FK Přepeře|SK Vysoké Mýto|Chlumec nad Cidlinou|SK Kosmonosy|Spartak Police nad Metují|FK Turnov|MFK Chrudim B|FK Letohrad|Slavia Hradec Králové|SK Sparta Kolín')]:
    code='CZE.4.'+suffix
    field(JUL,code,code,'4. ČFL '+suffix.upper()+' — feeder pool','Czechia',names,'2026-06-18',
          ['https://www.fotbal.cz/rkc/document/download/170408','https://www.fotbal.cz/souteze/club/club/d8fe29e3-e9fd-43d7-a2c1-376af76ed5f8'],
          '08-08','06-01',subgroup='',edition=JUL,season='2026-27',feederOnly=True,
          note='Verified Bohemian feeder field. Exchanges withheld until relegation allocation and reserve eligibility review.')
    REGIONAL[(JUL,code,JUL,'')]['sourceRole']='feeder'

# Opening pairings (D) and full autumn opponents of Bzenec (E) and Bohumín (F).
# The Group F report explicitly identifies Petřvald's entry as Frýdek-Místek B.
for suffix,known,url,names in [
    ('d','2026-06-24','https://www.humpolak.cz/rozlosovano-vrchovina-zahaji-s-blanskem-ve-4-lize-tahaky-v-brode-a-humpolci/',
     'Sparta Brno|Spartak Velká Bíteš|FŠ Třebíč|Dosta Bystrc|FC Žďár nad Sázavou|FC Kuřim|FC Chotěboř|Sokol Bedřichov|1. SC Znojmo FK|FC Velké Meziříčí|AFC Humpolec|FK Pelhřimov|Slovan Havlíčkův Brod|Ždírec nad Doubravou|Sokol Tasovice|Tatran Brno Bohunice'),
    ('e','2026-06-23','https://www.hodoninsky-fotbal.cz/bzenec-zacne-v-kozlovicich-pote-privita-lanzhot/',
     'Slovan Bzenec|FK Kozlovice|Sokol Lanžhot|Nové Sady Olomouc|FC Slavičín|Tatran Všechovice|Krumvíř|FC Strání|FK Šternberk|Hanácká Slavia Kroměříž B|1. SK Prostějov B|SK Baťov 1930|FC Brumov|SFK Holešov|MSK Břeclav|Spartak Hluk'),
    ('f','2026-06-23','https://www.fotbalbohumin.cz/cz/aktuality/1354-tezky-los-bospor-zacne-v-hlucine.html',
     'FK Bospor Bohumín|FC Hlučín|TJ Kovohutě Břidličná|SSK Bílovec|SC Pustá Polom|TJ Nový Jičín|SK Kravaře|FK Šumperk|FC Vratimov|Jiskra Rýmařov|FK Frýdek-Místek B|TJ Valašské Meziříčí|Stonava|1. BFK Frýdlant nad Ostravicí|SFC Opava B|SK Sulko Zábřeh')]:
    code='CZE.4.'+suffix
    field(JUL,code,code,'4. MSL '+suffix.upper()+' — feeder pool','Czechia',names,known,[url],
          '08-08','06-01',subgroup='',edition=JUL,season='2026-27',feederOnly=True,
          note='Moravian draw. Reciprocal exchange held for relegation allocation and reserve eligibility.')
    REGIONAL[(JUL,code,JUL,'')]['sourceRole']='feeder'

# SFZ's June 26 bulletin confirms publication of the approved draw. Cross-check
# one complete round per group with the June decisions, including Sabinov's
# reprieve and Medzibrod's admission. The season page is a live cross-check.
SFZ_DRAW='https://futbalsfz.sk/uradna-sprava-sfz-c-50-zo-dna-26-6-2026/'
SFZ_GROUPS=[
    SFZ_DRAW,
    'https://futbalsfz.sk/komunike-zo-zasadnutia-vv-sfz-zo-dna-2462026/',
    'https://futbalsfz.sk/uradna-sprava-sfz-c-49-zo-dna-19-6-2026/',
    'https://futbalsfz.sk/uradna-sprava-sfz-c-48-zo-dna-12-6-2026/',
    'https://futbalsfz.sk/uradna-sprava-sfz-c-46-zo-dna-29-5-2026/',
    'https://futbalsfz.sk/3.liga',
]
for region,title,names in [
    ('zapad','Západ','OFK Dunajská Lužná|Spartak Myjava|FK Slovan Duslo Šaľa|AS Trenčín B|FC Baník Prievidza|ŠK 1923 Gabčíkovo|OK Častkovce|MŠK Senec|FC Nitra|MŠK Púchov|FK DAC 1904 Dunajská Streda B|FK Beluša|FK Rača Bratislava|FKM Nové Zámky|KFC Komárno futbal B|TJ Družstevník Veľké Ludince'),
    ('stred','Stred','FK Čadca|Futbalový klub Podkonice|MŠK Rimavská Sobota|MŠK NOVOHRAD Lučenec|MŠK Námestovo|MFK Ružomberok B|MŠK Kysucké Nové Mesto|MŠK FOMAT Martin|MFK Dolný Kubín|TJ Baník Kalinovo|MFK Dukla Banská Bystrica B|FTC Fiľakovo|TJ Sokol Medzibrod|TJ Tatran Oravské Veselé'),
    ('vychod','Východ','Partizán Bardejov BŠK|Slávia TU Košice|MFK Spartak Medzev|OFK - SIM Raslavice|MFK Slovan Sabinov|Stará Ľubovňa Redfox Football Club|FK Poprad|MFK Vranov nad Topľou|1.MFK Kežmarok|ŠK Odeva Lipany|FC Lokomotíva Košice|MŠK Tesla Stropkov|Futbalový klub Spišská Nová Ves|MFK Snina')]:
    code='SVK.3.'+region
    field(JUL,code,code,'III. liga – '+title,'Slovakia',names,'2026-06-26',SFZ_GROUPS,
          '08-08','06-06',subgroup='',edition=JUL,season='2026-27',
          note='June SFZ draw. Regional double round robin. Exchange held pending upper admission, reserve separation and vacancy decisions.')
