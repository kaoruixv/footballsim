"""Pre-anchor AFC league evidence; later registrations and admissions not inferred."""
from reviews_regional import REGIONAL

JAN, JUL = '2026-01-01', '2026-07-01'

def field(start, source, code, title, country, names, date, sources, opens, closes, *, legs=2, split=None, promotion=None, subgroup='', season=None, note='', order=None):
    names = names.split('|')
    rule = dict(calendar='winter', size=len(names), legs=legs, opens=opens, closes=closes, provisional=True)
    if split: rule['split'] = split
    if promotion: rule['promotion'] = promotion
    if order: rule['order'] = order
    REGIONAL[(start,source,season or ('2025/26' if start==JAN else '2026/27'),subgroup)] = dict(
        code=code,title=title,associationName=country,expected=len(names),knownBy=date,sources=sources,reviewedNames=names,rule=rule,
        note=note+' Opening scores unavailable; future dates and subsequent regulations projected.')

SGP='Albirex Niigata (S)|Balestier Khalsa|Geylang International|Hougang United|Lion City Sailors FC|Tampines Rovers FC|Tanjong Pagar United|Young Lions'
field(JAN,'sgp_spl','SGP.1','Singapore Premier League','Singapore',SGP,'2025-07-02',[
    'https://spl.sg/news/singapore-premier-league-introduces-fine-tuned-enhancements-to-improve-competitiveness-and-development-pathways/',
    'https://spl.sg/news/singapore-premier-league-2025-26-to-kick-off-with-community-shield-on-16-aug/'],
    '08-23','05-15',legs=3,note='Eight teams, triple round robin. SPL2 is developmental and SFL parallel, not automatic promotion.')

HKG='Eastern|Eastern District|HKFC|Kitchee|Kowloon City|Lee Man|North District|Rangers|Southern|Tai Po FC'
field(JAN,'hkg_premier','HKG.1','Hong Kong Premier League','Hong Kong',HKG,'2025-08-29',[
    'https://www.hkfa.com/en/news/latest-news/21938/detail'],'08-29','05-24',
    split=dict(sizes=[5,5],legs=1,carry='full'),note='18 home-away games plus four in title/challenging groups. No inferred automatic admission from First Division.')

JOR='Al Hussein|Al Wehdat|Al-Ahli|Al-Buq\'aa|Al-Faysali|Al-Jazeera|Al-Ramtha|Al-Salt|Sama Al-Sarhan|Shabab Al-Ordon Al-Qadisiya'
field(JAN,'jor_t1','JOR.1','Jordan Pro League','Jordan',JOR,'2025-08-07',[
    'https://jordantimes.com/news/sports/faisali-play-ramtha-in-pro-league-friday',
    'https://jordantimes.com/news/sports/pro-league-kicks-off-thursday'],'07-31','04-30',legs=3,note='Ten clubs play three rounds. Second-tier admission field not verified.')

VIE1='Becamex Ho Chi Minh City|Cong An Ha Noi FC|Cong An Ho Chi Minh City|Dong A Thanh Hoa|Haiphong|Hanoi FC|Hoang Anh Gia Lai|Hong Linh Ha Tinh|Nam Dinh FC|Ninh Binh|PVF-CAND|SHB Da Nang|Song Lam Nghe An|The Cong-Viettel'
VIE2='Bac Ninh|Dong Thap|Gia Dinh|Ho Chi Minh City FC|Ho Chi Minh City Youth|Khatoco Khanh Hoa|Long An|PVF-CAND B|Quang Ninh|Quy Nhon United|Truong Tuoi Dong Nai|Van Hien University'
V1='https://vpf.vn/wp-content/uploads/2025/08/2025-09-24-Dieu-le-Giai-VDQG-LPBank-2025-26-ban-cap-nhat.pdf'
V2='https://vpf.vn/tin-tuc/tin-hang-nhat/thong-cao-bao-chi-le-boc-tham-xep-lich-thi-dau-lan-2-giai-bong-da-hnqg-bia-sao-vang-2025-26/'
field(JAN,'vie_v1','VIE.1','V.League 1','Vietnam',VIE1,'2025-09-24',[V1],
    '08-15','06-07',note='PVF-CAND replaced Quang Nam before season. One automatic relegation and one survival playoff in 2025/26.')
field(JAN,'vie_v2','VIE.2','V.League 2','Vietnam',VIE2,'2025-09-11',[V2,V1],
    '09-19','05-30',promotion=dict(to='VIE.1',automatic=1,challenge=True,challengeLegs=1),note='Revised twelve-team field, preserve registration IDs. Reserve and youth promotion barred.')
field(JUL,'vie_v1','VIE.1','V.League 1','Vietnam','|'.join(sorted(set(VIE1.split('|'))-{'Becamex Ho Chi Minh City','PVF-CAND'}|{'Bac Ninh','Truong Tuoi Dong Nai'})),
    '2026-06-12',['https://thanhnien.vn/clb-becamex-tphcm-chia-tay-v-league-185260607212923.htm','https://vietnamnews.vn/sports/1783372/ba-c-ninh-win-playoff-promoted-to-v-league-1.html'],
    '09-04','05-22',note='Sporting promotion and relegation settled by June. Lower tier admissions await evidence.')

IDN1='Arema|Bali United|Bhayangkara Presisi|Borneo Samarinda|Dewa United FC|Madura United|Malut United|PSBS|PSIM|PSM|Persebaya|Persib Bandung|Persija|Persijap|Persik|Persis|Persita|Semen Padang'
I1='https://assets.ligaindonesiabaru.com/uploads/files/eng-_-competition-regulation-super-league-2025-26.pdf'
I2='https://assets.ligaindonesiabaru.com/uploads/files/regulasi-pegadaian-championship-2025-26.pdf'
field(JAN,'idn_super','IDN.1','Indonesia Super League','Indonesia',IDN1,'2025-09-01',[I1,'https://www.ligaindonesiabaru.com/news/detail/-jadwal-lengkap-pekan-1-bri-super-league-2025-26--tiga-tim-promosi-buka-musim-baru'],
    '08-08','05-23',note='18 registered clubs, three relegations when Championship active.')
for g,names in [('1','Adhyaksa Banten|Bekasi City|Garudayaksa|PSMS|PSPS|Persekat|Persikad|Persiraja|Sriwijaya|Sumsel United'),('2','Barito Putera|Deltras|Kendal Tornado|PSIS|PSS|Persela|Persiba|Persiku|Persipal|Persipura')]:
    field(JAN,'idn_championship','IDN.2.'+g,'Championship — Group '+g,'Indonesia',names,'2025-09-01',[I2],
        '09-13','05-02',legs=3,subgroup=g,promotion=dict(to='IDN.1',automatic=1,combined='afcGroupRunners'),
        note='Two groups, winners directly up, runners-up compete for third place; final between group winners. Third-pass home allocation based on second-pass ranking. Lower regional admission held.')
    REGIONAL[(JAN,'idn_championship','2025/26',g)]['rule']['championship']='indonesiaTriple'
field(JUL,'idn_super','IDN.1','Indonesia Super League','Indonesia','|'.join(sorted(set(IDN1.split('|'))-{'PSBS','Persis','Semen Padang'}|{'Adhyaksa Banten','Garudayaksa','PSS'})),
    '2026-05-23',['https://mediaindonesia.com/sepak-bola/888667/usai-laga-final-pss-sleman-dan-garudayaksa-bersiap-naik-kelas',I1],
    '08-14','05-23',note='Three sporting entrants confirmed in May. Use stable promoted identity, do not import post-cutoff franchise names or second-tier draw.')

MAS='DPMM|Immigration|Johor Darul Ta’zim FC|Kelantan The Real Warriors|Kuala Lumpur City|Kuching City|Melaka|Negeri Sembilan|PDRM F.C.|Penang|Sabah|Selangor FC|Terengganu'
field(JAN,'mas_super','MAS.1','Malaysia Super League','Malaysia',MAS,'2025-06-20',[
    'https://www.malaysianfootballleague.com/Content/Post/Watch/3738','https://www.bernama.com/en/news.php?id=2436287'],
    '08-08','05-23',note='Thirteen licensed clubs including invited Brunei DPMM; preserve BRU affiliation, no automatic A1 promotion.')

# The May 2026 draw English text omits Jerash and mistransliterates Baish;
# SAFF's 32-team Arabic registry confirms both, and the other group is complete.
SAUDIGROUPS={
    JAN:[
        'Afif SC|Al Ain Saudi Club|Al Entsar Saudi Club|Al Jeel Saudi Club|Al Nujoom Saudi Club|Al Rawdah SC|Al Sadd Saudi Club|Al Sahel SC|Al Sharq Saudi Club|Al Shoalah Saudi Club|Al Taraji Saudi Club|Al Washim Saudi Club|Jerash Saudi Club|Jubbah Saudi Club|Najran SC|Taweek Saudi Club',
        'Al Gottah Saudi Club|Al Kawkab Saudi Club|Al Leewa Saudi Club|Al Nairiyah SC|Al Qalah Saudi Club|Al Qous SC|Al Rayyan Saudi Club|Al Safa Saudi Club|Al Saqer Saudi Club|Arar Saudi Club|Bisha Saudi Club|Hajer Saudi Club|Hetten Saudi Club|Mudhar Saudi Club|Ohod Saudi Club|Wej Saudi Club'],
    JUL:[
        'Afif SC|Al Ain Saudi Club|Al Gottah Saudi Club|Al Nairiyah SC|Al Qalah Saudi Club|Al Qwarah|Al Rayyan Saudi Club|Al Safa Saudi Club|Al Sahel SC|Al Taraji Saudi Club|Al-Batin|Arar Saudi Club|Baish|Hetten Saudi Club|Mudhar Saudi Club|Wej Saudi Club',
        'Al Entsar Saudi Club|Al Hada|Al Kawkab Saudi Club|Al Leewa Saudi Club|Al Nujoom Saudi Club|Al Qous SC|Al Rawdah SC|Al Sharq Saudi Club|Al Shoalah Saudi Club|Al Washim Saudi Club|Al-Arabi|Al-Jubail|Jerash Saudi Club|Jubbah Saudi Club|Najran SC|Qilwah']
}
for start,groups in SAUDIGROUPS.items():
    for i,names in enumerate(groups):
        field(start,'ksa_t3','KSA.3.'+str(i+1),'Saudi Second Division — Group '+str(i+1),'Saudi Arabia',names,
            '2025-10-03' if start==JAN else '2026-05-20',
            ['https://saff.com.sa/news.php?id=3664','https://www.saff.com.sa/en/championship.php?id=335','https://www.saff.com.sa/uploadcenter/saffFiles6Enjw1759670146.pdf'] if start==JAN else
            ['https://saff.com.sa/news.php?id=4192','https://www.saff.com.sa/teams.php?id=3&season=26'],
            '10-03','04-10',subgroup='AB'[i] if start==JAN else str(i+1),promotion=dict(to='KSA.2',automatic=1 if start==JAN else 0,combined='afcSaudi'),
            note='Two 16-club groups. 2025/26 group winners promoted plus two-leg runners-up playoff; from 2026/27 four-team semifinal format and three promoted. Later knockout dates/legs projected. Tier 4 unverified admissions held.')

# Iran: 2025/26 registrations before January; July admissions held because
# the interrupted 2025/26 season and lower promotion were not settled by July 1.
IRN1='Esteghlal Khuzestan (Ahvaz)|Zob-Ahan (Isfahan)|Tractor FC|Malavan (Bandar-e Anzali)|Kheybar (Khorramabad)|Perspolis (Tehran)|Sepahan SC|Foolad Khuzestan (Ahvaz)|Aluminium (Arak)|Mes (Rafsanjan)|Gol Gohar (Sirjan)|Chadormalou (Ardakan)|Esteghlal FC|Fajr-Sepasi (Shiraz)|Peykan (Tehran)|Shamsazar (Qazvin)'
IRN2="Nassaji (Mazandaran)|Ario Eslamshahr|Fard Alborz|Sanat-Naft (Abadan)|Nirooye Zamini Tehran|Pars Jonoubi (Jam)|Mes (Kerman)|Damash Gilan|Naft va Gaz Gachsaran|Mes Sungun Azerbaijan|Shenavar-Sazi Qeshm|Palayesh Naft (Bandar Abbas)|Mes Shahr-e Babak|Havadar (Eslamshahr)|Be'sat Kermanshah|Navad Urmia|Shahrdari Noshahr|Saipa (Karadj)"
field(JAN,'irn_t1','IRN.1','Persian Gulf Pro League','Iran',IRN1,'2025-08-19',[
    'https://www.persianleague.com/iranian-leagues/iran-pro-league?filtersvar%5Bmday%5D=2076&option=com_joomsport&sid=74&task=calendar'],
    '08-18','05-23',note='16 clubs, standard two relegations when tier 2 active. Future simulation uses last normal competition structure, not wartime administrative decisions.')
field(JAN,'irn_t2','IRN.2','Azadegan League','Iran',IRN2,'2025-08-05',[
    'https://7sobh.com/بخش-ورزش-ها-1007/60023490-مراسم-قرعه-کشی-لیگ-آزادگان-فصل',
    'https://mail.persianleague.com/iranian-leagues'],
    '08-28','05-25',promotion=dict(to='IRN.1',automatic=2),note='18 registered clubs, two sporting promotions. July field not known at cutoff.')

IRQ1="Al-Qasim (Al-Qasim)|Al Shorta|Al-Talaba (Baghdad)|Newroz SC (Sulimaniya)|Nafit Maysan (Amara)|Al-Nafit (Baghdad)|Al-Najaf (Najaf)|Air Force SC|Nadi Baghdad Al-Riyadhi|Kahrabaa (Baghdad)|Duhok (Duhok)|Zakho (Zakho)|Mosul|Al-Gharraf (Dhi Qar)|Arbil (Arbil)|Al Zawraa SC|Al-Mina'a (Basra)|Diyala (Baquba)|Al-Karkh (Baghdad)|Al-Karmah"
IRQ2='Al-Bahri|Peshmerga Sulaymaniya|Naft Al-Wasat|Al-Kadhimiya|Masafi Al-Wasat|Al-Jaish|Karbala|Al-Etisalat|Al-Hashd Al-Shaabi|Al-Jolan|Al-Hussein|Masafi Al-Junoob|Al-Fahad|Ghaz Al-Shamal|Al-Ramadi|Al-Nasiriya|Al-Hudood|Naft Al-Basra|Afak|Maysan'
IRQ_ROUTE=dict(to='IRQ.1',automatic=2,ladder=2,ladderLegs=1,ladderNeutral=True,higherSeed='after-extra-time',challenge=True,challengeLegs=2,incumbentFirst=True)
IRQ_RESULTS='https://www.rsssf.org/tablesi/iraq2026.html'
field(JAN,'irq_t1','IRQ.1','Iraq Stars League','Iraq',IRQ1,'2025-09-15',[
    'https://www.365scores.com/ar/news/magazine/جدول-ترتيب-الدوري-العراقي-بعد-الجولة-1/',IRQ_RESULTS],
    '09-15','05-25',note='20 clubs, two direct relegations and eighteenth-place survival playoff.')
field(JAN,'irq_t2','IRQ.2','Iraqi Premier Division League','Iraq',IRQ2,'2025-10-02',[
    'https://en.wikipedia.org/wiki/2025%E2%80%9326_Iraqi_Premier_Division_League',IRQ_RESULTS,'https://almadapaper.net/437097/'],
    '10-02','05-25',promotion=IRQ_ROUTE.copy(),
    note='20 clubs; third vs fourth winner challenges top-flight eighteenth over two legs. Third-place advances on a tie after extra time; neutral play-out. Future specific hosting and tie dates projected.')
field(JUL,'irq_t1','IRQ.1','Iraq Stars League','Iraq','|'.join(sorted(set(IRQ1.split('|'))-{'Al-Qasim (Al-Qasim)','Al-Najaf (Najaf)','Nadi Baghdad Al-Riyadhi'}|{'Karbala','Al-Jolan','Ghaz Al-Shamal'})),
    '2026-06-13',[IRQ_RESULTS,'https://en.wikipedia.org/wiki/2026%E2%80%9327_Iraq_Stars_League'],
    '09-15','05-25',note='Three entrants settled by June 13 promotion playoff. Sporting lower field independently checked below.')

field(JUL,'irq_t2','IRQ.2','Iraqi Premier Division League','Iraq','|'.join(sorted(set(IRQ2.split('|'))-{'Karbala','Al-Jolan','Ghaz Al-Shamal','Al-Bahri','Afak'}|{'Al-Qasim (Al-Qasim)','Al-Najaf (Najaf)','Nadi Baghdad Al-Riyadhi','الشطرة','مصافي الشمال'})),
    '2026-06-13',['https://ninanews.com/website/News/Details?Key=1296099','https://en.wikipedia.org/wiki/2026%E2%80%9327_Iraqi_Premier_Division_League',IRQ_RESULTS,'https://almadapaper.net/437097/'],
    '10-02','05-25',promotion=IRQ_ROUTE.copy(),note='Two third-tier newcomers and three top-tier relegations known before cutoff. Preserve Arabic I1 names and IDs. No playable third tier; future competition format uses 2025/26 template.')
