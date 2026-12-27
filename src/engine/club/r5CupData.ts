// Cutoff-safe 2025/26 opening fields. Source URLs and publication dates in
// R5-CUP-INPUTS.md. Future group fixtures retain the published pairs, not scores.
export type CupGame = [home:string,away:string,date:string,hg?:number,ag?:number]
export const croQuarter:CupGame[]=[
 ['GNK Dinamo Zagreb','NK Kurilovec','2026-03-03'],['HNK Rijeka','HNK Hajduk Split','2026-03-03'],
 ['NK Slaven Belupo','NK Lokomotiva Zagreb','2026-03-04'],['NK Varaždin','HNK Gorica','2026-03-04']
]
export const ukrQuarter:CupGame[]=[
 ["Metalist'25",'Lokomotyv Kyiv','2026-03-03'],['Chernihiv','Feniks-Mariupol','2026-03-03'],
 ['LNZ Cherkasy','Bukovyna Chernivtsi','2026-03-04'],['FC Dynamo Kyiv','Inhulets Petrove','2026-03-04']
]
export const sweGroups=[
 ['Mjällby AIF','IFK Värnamo','Kalmar FF','Örgryte Göteborg'],
 ['Hammarby IF','Östers IF','IK Brage','Örebro SK'],
 ['GAIS','IFK Norrköping','Landskrona BoIS','Sandvikens IF'],
 ['IFK Göteborg','Degerfors','Trelleborgs FF','Östersunds FK'],
 ['Djurgårdens IF','IF Brommapojkarna','Falkenberg','IFK Skövde FK'],
 ['Malmö FF','Halmstads BK','Varberg BoIS','IF Karlstad Fotboll'],
 ['AIK','BK Häcken','Västerås SK','Oddevold'],
 ['IF Elfsborg','IK Sirius','GIF Sundsvall','Helsingborgs IF']
]
// TFF groups A, B, C. First-round scores and exact dates precede cutoff.
// Later pairings published Dec 5; dates below are round windows, not exact dates.
export const turGroups:CupGame[][]=[
 [
 ['Fatih Karagümrük','İstanbulspor','2025-12-17',0,0],['Trabzonspor','Alanyaspor','2025-12-17',0,1],
 ['Galatasaray İstanbul','İstanbul Başakşehir','2025-12-18',1,0],['Boluspor','Fethiyespor','2025-12-24',0,0],
 ['Alanyaspor','Fatih Karagümrük','2026-01-13'],['İstanbul Başakşehir','Boluspor','2026-01-13'],['Fethiyespor','Galatasaray İstanbul','2026-01-13'],['İstanbulspor','Trabzonspor','2026-01-13'],
 ['Trabzonspor','Fethiyespor','2026-02-03'],['Boluspor','Alanyaspor','2026-02-03'],['Fatih Karagümrük','İstanbul Başakşehir','2026-02-03'],['Galatasaray İstanbul','İstanbulspor','2026-02-03'],
 ['Fethiyespor','Fatih Karagümrük','2026-03-03'],['İstanbulspor','Boluspor','2026-03-03'],['İstanbul Başakşehir','Trabzonspor','2026-03-03'],['Alanyaspor','Galatasaray İstanbul','2026-03-03']
 ],[
 ['Gençlerbirliği Ankara SK','Bodrum','2025-12-18',3,2],['Konyaspor','Antalyaspor','2025-12-23',1,0],['Iğdır FK','Aliağa FK','2025-12-24',2,2],['Samsunspor','Eyüpspor','2025-12-24',2,1],
 ['Aliağa FK','Samsunspor','2026-01-13'],['Antalyaspor','Gençlerbirliği Ankara SK','2026-01-13'],['Eyüpspor','Iğdır FK','2026-01-13'],['Bodrum','Konyaspor','2026-01-13'],
 ['Iğdır FK','Antalyaspor','2026-02-03'],['Samsunspor','Bodrum','2026-02-03'],['Gençlerbirliği Ankara SK','Eyüpspor','2026-02-03'],['Konyaspor','Aliağa FK','2026-02-03'],
 ['Antalyaspor','Samsunspor','2026-03-03'],['Eyüpspor','Konyaspor','2026-03-03'],['Aliağa FK','Gençlerbirliği Ankara SK','2026-03-03'],['Bodrum','Iğdır FK','2026-03-03']
 ],[
 ['Çaykur Rizespor','Gazişehir Gaziantep FK','2025-12-17',5,2],['Kocaelispor','Erzurumspor','2025-12-23',3,1],['Fenerbahçe İstanbul','Beşiktaş İstanbul','2025-12-23',1,2],['Keçiörengücü','Beyoğlu Yeni Çarşı','2025-12-24',3,1],
 ['Gazişehir Gaziantep FK','Kocaelispor','2026-01-13'],['Beyoğlu Yeni Çarşı','Fenerbahçe İstanbul','2026-01-13'],['Erzurumspor','Çaykur Rizespor','2026-01-13'],['Beşiktaş İstanbul','Keçiörengücü','2026-01-13'],
 ['Çaykur Rizespor','Beyoğlu Yeni Çarşı','2026-02-03'],['Keçiörengücü','Gazişehir Gaziantep FK','2026-02-03'],['Kocaelispor','Beşiktaş İstanbul','2026-02-03'],['Fenerbahçe İstanbul','Erzurumspor','2026-02-03'],
 ['Erzurumspor','Keçiörengücü','2026-03-03'],['Beyoğlu Yeni Çarşı','Kocaelispor','2026-03-03'],['Beşiktaş İstanbul','Çaykur Rizespor','2026-03-03'],['Gazişehir Gaziantep FK','Fenerbahçe İstanbul','2026-03-03']
 ]
]
export const rouGroups:CupGame[][]=[
 [
 ['CSM Slatina','CFR Cluj','2025-10-28',0,4],['FC Metaloglobus București','FC Argeș Pitești','2025-10-29',2,3],['CSC Dumbrăvița','Rapid București','2025-10-30',0,4],
 ['CSC Dumbrăvița','CSM Slatina','2025-12-02',2,1],['FC Argeș Pitești','Rapid București','2025-12-02',2,1],['FC Metaloglobus București','CFR Cluj','2025-12-04',2,2],
 ['CFR Cluj','Rapid București','2026-02-10'],['CSM Slatina','FC Metaloglobus București','2026-02-10'],['CSC Dumbrăvița','FC Argeș Pitești','2026-02-10']
 ],[
 ['Sănătatea Cluj','Universitatea Craiova','2025-10-29',1,4],['CS Gloria 2018 Bistrița','Fotbal Club FCSB','2025-10-29',1,3],['UTA Arad','FC Petrolul Ploiești','2025-10-30',1,1],
 ['Sănătatea Cluj','CS Gloria 2018 Bistrița','2025-12-03',1,2],['UTA Arad','Fotbal Club FCSB','2025-12-03',3,0],['FC Petrolul Ploiești','Universitatea Craiova','2025-12-04',0,4],
 ['Universitatea Craiova','Fotbal Club FCSB','2026-02-10'],['Sănătatea Cluj','FC Petrolul Ploiești','2026-02-10'],['CS Gloria 2018 Bistrița','UTA Arad','2026-02-10']
 ],[
 ['Sporting Liești','Oțelul Galați','2025-10-28',3,3],['Csikszereda M. Ciuc','Sepsi OSK Sfântu Gheorghe','2025-10-28',0,0],['AFC Metalul Buzău','U Cluj','2025-10-29',1,2],
 ['Csikszereda M. Ciuc','Oțelul Galați','2025-12-02',1,2],['Sporting Liești','AFC Metalul Buzău','2025-12-04',4,7],['Sepsi OSK Sfântu Gheorghe','U Cluj','2025-12-04',2,2],
 ['U Cluj','Oțelul Galați','2026-02-10'],['AFC Metalul Buzău','Sepsi OSK Sfântu Gheorghe','2026-02-10'],['Sporting Liești','Csikszereda M. Ciuc','2026-02-10']
 ],[
 ['CS Dinamo București','Dinamo București','2025-10-28',1,3],['Concordia Chiajna','AFC Hermannstadt (Sibiu)','2025-10-30',0,1],['FC Botoșani','FCV Farul Constanța','2025-10-30',1,1],
 ['CS Dinamo București','Concordia Chiajna','2025-12-02',0,3],['FC Botoșani','AFC Hermannstadt (Sibiu)','2025-12-03',1,3],['FCV Farul Constanța','Dinamo București','2025-12-03',0,0],
 ['Dinamo București','AFC Hermannstadt (Sibiu)','2026-02-10'],['CS Dinamo București','FCV Farul Constanța','2026-02-10'],['Concordia Chiajna','FC Botoșani','2026-02-10']
 ]
]
// Canonical catalogue names where present; supplemental real identities only.
export const januaryNames:Record<string,string[]>={
 CRO:[...new Set(croQuarter.flatMap(g=>g.slice(0,2) as string[]))],
 UKR:[...new Set(ukrQuarter.flatMap(g=>g.slice(0,2) as string[]))],
 SWE:sweGroups.flat(),
 TUR:[...new Set(turGroups.flat().flatMap(g=>g.slice(0,2) as string[]))],
 ROU:[...new Set(rouGroups.flat().flatMap(g=>g.slice(0,2) as string[]))]
}

// Last declared pre-cutoff candidate pools, NOT declarations for 2026/27.
// Current simulated membership takes precedence; earlier qualifiers are
// eligible candidates for a future projection, not historical winners.
export const croSeeds=['GNK Dinamo Zagreb','HNK Hajduk Split','HNK Rijeka','NK Slaven Belupo','NK Istra 1961','NK Osijek','HNK Gorica','HNK Šibenik','NK Lokomotiva Zagreb','Rudes Zagreb','NK Varaždin','Oriolik Oriovac','BSK Bijelo Brdo','Mladost Zdralovi','Cibalia Vinkovci','Belišće']
export const croCounty=['Radnički Dalj','Jedinstvo Donji Miholjac','Dugo Selo','NK Kurilovec','Marsonia','Zadrugar Oprisavci','Graničar Kotoriba','BSK Belica','HNK Vukovar 1991','Bedem Ivankovo','Radnik Križevci','Koprivnica','Uljanik Pula','Jadran Poreč','Moslavina','Libertas Novska','Dinamo Predavac','Bjelovar','NK Varteks (2011)','Bednja Beletinec','Maksimir','Špansko','Pitomača','Solin','Opatija','Slavonija Požega','Zemunik','Karlovac 1919','Neretva Metković','Gaj Mače','DOŠK Drniš','Nehaj']
export const ukrRegional=['IRON Zaporizhzhia','Novoukrainka','Lehiia Kyiv','Polissya Stavky','Hirnyk Novoiavorivsk','Naftovyk Dolyna','Karbon Cherkasy','Palmira Odesa','Olimpiia Savyntsi','NIKA SMK Bohodukhiv','Korosten Ahro-Nyva','Lutsksantekhmontazh 536','Fazenda Chernivtsi','Medeia Nevytskyi Zamok','Kolos Polonne','Ahron']
export const ukrAmateur=['Ahrotekh Tyshkivka','Denhoff Denykhivka','Kormil Yavoriv','Maiak Sarny']
export const ukrLower=['Lokomotyv Kyiv','Skala 1911 Stryi','Uzhhorod','Nyva Vinnytsia','Vilkhivtsi','Avanhard Lozova','Chaika Petropavlivska Borshchahivka','Lisne','Dinaz Kyiv','Penuel Kryvyi Rih','Atlet Kyiv','Rebel Kyiv','Hirnyk-Sport Horishni Plavni','Trostianets','Kulykiv-Bilka','Real Pharma Odesa','Ruch','Podillya Khmelnytskyi','Metalurh Zaporizhzhia','FC Vorskla Poltava']
export const projectedNames:Record<string,string[]>={CRO:[...croSeeds,...croCounty],UKR:[...ukrRegional,...ukrAmateur,...ukrLower]}

const aliases:Record<string,string>={
 'Rudes':'Rudes Zagreb','HNK Cibalia':'Cibalia Vinkovci','Vukovar':'HNK Vukovar 1991',
 'Bijelo Brdo':'BSK Bijelo Brdo','NK Karlovac':'Karlovac 1919',
 'Bukovyna':'Bukovyna Chernivtsi','Ch. Odesa':'FC Chornomorets Odesa','FC Olexandriya':'Olexandrija'
}
export const cupIdentity=(name:string)=>aliases[name]??name
