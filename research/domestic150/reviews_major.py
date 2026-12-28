"""Dated Egyptian fields and confirmed Tunisian promotion outcomes."""
from reviews_regional import field, REGIONAL, JAN, JUL
from reviews_extra import TUN1

EGY1='Ghazl El Mahalla|Modern Sport|Ismaily|Ceramica Cleopatra|ENPPI|Wadi Degla|Kahrabaa Ismailia|ZED FC|El Gouna|Al Ahly SC|Al Ittihad Alexandria|Petrojet|Al Masry|Tala’ea El Gaish|National Bank of Egypt|Pharco|Pyramids FC|Zamalek|Al Mokawloon Al Arab|Haras El Hodoud|Smouha'
EGY2='Dayrot|Aswan|El-Entag El-Harby|Abo Qir Semad|FC Masar|El-Qanah Club|Maleyat Kafr El-Zayat|Al-Dakhleya|Baladeyet Al-Mahalla|Asyut Petroleum|Raya|Proxy|El-Sekka El-Hadid|La Viena|Telecom Egypt|Tanta|El-Mansoura|Tersana'
DOWN={'Ismaily','Kahrabaa Ismailia','Pharco','Haras El Hodoud'}
UP={'Abo Qir Semad','El-Qanah Club','Asyut Petroleum'}
EGY1_JUL='|'.join(sorted(set(EGY1.split('|'))-DOWN|UP))
EGY2_JUL='|'.join(sorted(set(EGY2.split('|'))-UP-{'Aswan','Raya'}|DOWN|{'ميجا سبورت','تيم إف سي','النصر'}))
DRAW='https://www.cairo.gov.eg/en/news/news-eng/2025/88af6d7c208e4e85a913fb799857684f'
T2_DRAW='https://www.cairo24.com/2241606'
RESULT='https://www.rsssf.org/tablese/egy2026.html'
JUNE='https://www.filgoal.com/articles/532144'
RELEG='https://english.ahram.org.eg/NewsContentP/6/569538/Sports/Kahrabaa-Ismailia%2C-Haras-ElHodoud-and-Pharco-FC-re.aspx'
RULE27='https://english.ahram.org.eg/UI/Front/Inner.aspx?NewsContentID=573720'
for start,top,lower,known,group,titlecount,op in [(JAN,EGY1,EGY2,'2025-08-08','-',7,'08-08'),(JUL,EGY1_JUL,EGY2_JUL,'2026-06-29','',6,'08-21')]:
    field(start,'egy_premier','EGY.1','Egyptian Premier League','Egypt',top,known,[DRAW,RESULT] if start==JAN else [JUNE,RELEG,RULE27],op,'05-28',subgroup=group,legs=1,split=dict(sizes=[titlecount,14],legs=1,carry='full'),splitOn='02-20',note='Single round then championship and relegation groups carrying points. July format announced after cutoff, used only prospectively. Four down, three up until projected 19-team stabilisation. Later 19-team double round robin and balanced three-place exchange are projections; opening January scores unavailable.')
    field(start,'egy_t2','EGY.2','Egyptian Second Division A','Egypt',lower,'2025-07-08' if start==JAN else known,[T2_DRAW,RESULT] if start==JAN else [JUNE,RESULT], '08-22','05-12',subgroup=group,promotion=dict(to='EGY.1',automatic=3,expansion=-1),note='Three direct places. Third-tier regional feeder/playoff pathways and individual licences not activated. July registered list matches the June 29 invitation; article has a conflicting prose alias for Mega Sport, use its explicit entrant list.')

field(JUL,'tun_t1','TUN.1','Ligue Professionnelle 1','Tunisia',
      '|'.join(sorted(set(TUN1.split('|'))-{'JS Kairouanaise','AS Solimane','AS Gabès'}|{'ES Hammam-Sousse','CS Hammam-Lif','PS Sakiet Eddaier'})),
      '2026-05-30',['https://fr.allafrica.com/stories/202605150551.html','https://www.mosaiquefm.net/amp/fr/football/1516398/pour-la-premiere-fois-sakiet-eddaier-en-ligue-1','https://www.lapresse.tn/2026/05/30/officiel-le-cs-hammam-lif-valide-sa-montee-en-ligue-professionnelle-1/'],'08-09','05-16',subgroup='',note='Three confirmed relegations and three confirmed promotions. Second-tier group draw not confirmed before cutoff.')

# The December 2025 expansion decision sets the professional entrants and
# 2026 sporting pathway; January regulations refine it prospectively.
KOR1='Jeonbuk Hyundai Motors|Gwangju FC|Daejeon Hana Citizen|Gangwon FC|Incheon United|Bucheon FC 1995|FC Seoul|Jeju SK FC|Pohang Steelers|Gimcheon Sangmu|Ulsan HD FC|FC Anyang'
KOR2='Daegu FC|Gimhae FC 2008|Yongin FC|Chungnam Asan|Jeonnam Dragons|Suwon Samsung Bluewings|Cheonan City|Hwaseong FC|Busan IPark|Gyeongnam FC|Suwon FC|Chungbuk Cheongju|Seongnam FC|Gimpo FC|Ansan Greeners|Paju Citizen|Seoul E-Land'
KOR_DEC='https://www.kleague.com/news_view.do?category=notice&orderBy=seq&page=1&seq=94022&viewOption=list'
KOR_RULE='https://www.kleague.com/about/competition.do'
KOR_FUTURE='https://en.yna.co.kr/view/AEN20251201011000315'
for start in (JAN,JUL):
    field(start,'kor_kleague1','KOR.1','K League 1','South Korea',KOR1,'2025-12-01',[KOR_DEC,KOR_RULE,KOR_FUTURE], '02-28','11-28',subgroup='',edition='2026',calendar='summer',legs=3,split=dict(sizes=[6,6],legs=1,carry='full'),splitOn='10-24',order=['gf','gd','won','headPoints'],note='12 clubs, 33 regular and five split matches. 14-team triple round robin after transition. July 2026 scores are unavailable; no opening sporting outcome inferred.')
    field(start,'kor_kleague2','KOR.2','K League 2','South Korea',KOR2,'2025-12-01',[KOR_DEC,KOR_RULE,'https://www.kleague.com/news_view.do?orderBy=seq&seq=94181'],'02-28','11-22',subgroup='',edition='2026',calendar='summer',promotion=dict(to='KOR.1',automatic=2,playoff=4,koreanExpansion=True,expansion=2),order=['gf','gd','won','headPoints'],note='17 clubs, 32 regular matches. Conditional playoff and Gimcheon administrative relegation; future 15-team calendar and one direct plus survival playoff are projections. K3 licensing pathway remains held.')

MEX='CF Pachuca|Atlas FC|CD Guadalajara|CF Monterrey|Pumas UNAM|Puebla FC|Club América|Atlético San Luis|Deportivo Toluca FC|Club Tijuana|Santos Laguna|Querétaro FC|Club León|Cruz Azul|Tigres UANL|Mazatlán FC|FC Juárez|Necaxa'
MEX_RULE='https://fmf.mx/docs/reglamentos/458.pdf'
MEX_RESULTS='https://www.rsssf.org/tablesm/mex2026.html'
MEX_CL='https://mexico.as.com/futbol/futbol-mexicano/cambios-en-el-clausura-2026-de-cara-al-mundial-adios-al-play-in-f202512-n/'
MEX_CHANGE='https://www.xeudeportes.mx/liga-mx/1415769/oficial-atlante-regresa-a-la-liga-mx'
MEX_PLAYOFF='https://www.tvazteca.com/aztecadeportes/importante-cambio-que-tendra-liga-bbva-mx-asamblea-duenos-fmf/'
for start,names,known,links in [(JAN,MEX,'2025-12-15',[MEX_RULE,MEX_RESULTS,MEX_CL]),(JUL,MEX.replace('Mazatlán FC','Atlante'),'2026-04-23',[MEX_RULE,MEX_CHANGE,MEX_PLAYOFF])]:
    field(start,'mex_ligamx','MEX.1','Liga MX','Mexico',names,known,links,'07-17','05-24',subgroup='',edition='2025-26' if start==JAN else '2026-27',championship='mexican',order=['gd','gf'],note='Apertura and Clausura each have 17 rounds and separate championships; top eight direct from Clausura 2026. Future dates and tiebreakers beyond points/GD/GF projected. No sporting exchange with Liga de Expansión; July franchise change is anchor-specific. January Apertura 2025 final table and champion restored without inventing fixtures.')
