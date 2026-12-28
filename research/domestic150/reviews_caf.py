"""CAF additions independently reviewed against pre-anchor evidence."""
from reviews_regional import field, JAN, JUL

ANG = 'RSD Guelson FC|Kabuscorp SC|Sagrada Esperança|Desportivo da Lunda-Sul|Bravos do Maquis|Redonda FC|Wiliete SC|Recreativo do Libolo|1º de Agosto|Interclube de Luanda|Luanda City FC|Petro de Luanda|Académica do Lobito|CD São Salvador|1º de Maio Benguela|Desportivo da Huíla'
ANG_NEXT = '|'.join(sorted(set(ANG.split('|'))-{'RSD Guelson FC','Redonda FC','Luanda City FC'}|{'FC Cabinda','FC Luanda','Recreativo da Caíla'}))
ANG_DRAW = 'https://rna.ao/rna.ao/2025/07/18/girabola-versao-2025-2026-vai-a-sorteio-no-dia-8-de-agosto/'
field(JAN,'ang_t1','ANG.1','Girabola','Angola',ANG,'2025-07-17',[ANG_DRAW],'09-20','05-24',note='FAF communiqué 26 lists all sixteen clubs; tier-two regional registration remains held.')
field(JUL,'ang_t1','ANG.1','Girabola','Angola',ANG_NEXT,'2026-06-20',[ANG_DRAW,'https://correiokianda.info/luanda-city-desce-de-divisao-no-encerramento-da-30-a-jornada-do-girabola/','https://www.abola.pt/noticias/fc-de-cabinda-regressa-ao-girabola-14-anos-depois-recreativo-da-caala-regressa-apos-cinco-anos-2026060718280135430','https://opais.ao/desporto/inedito-fc-luanda-garante-apuramento-ao-girabola-2026-2027/'],'09-20','05-24',subgroup='',note='Three sporting changes all confirmed by June 20; future tier-two regional fields and licensing held.')
TAN='Namungo FC|Tanzania Prisons FC|TRA United SC|Simba SC|Azam FC|KMC FC|Coastal Union FC|Mtibwa Sugar FC|Mashujaa FC|Singida Black Stars|Singida Fountain Gate|Dodoma Jiji FC|JKT Tanzania FC|Mbeya City FC|Pamba Jiji FC|Young Africans'
field(JAN,'tan_t1','TAN.1','NBC Premier League','Tanzania',TAN,'2025-08-29',['https://ligikuu.co.tz/ratiba-ya-ligi-kuu-ya-nbc-msimu-wa-2025-2026/'],'09-17','05-23',note='Official league fixture list confirms all sixteen clubs. July field held because the decisive survival tie was not complete by July 1.')
