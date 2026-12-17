import { NamePoolId } from '../types';

export interface NamePool {
  first: string[];
  last: string[];
}

const SPECIFIC_POOLS: Record<string, NamePool> = {
  ALBANIAN: {
    first: ['Armando', 'Arben', 'Taulant', 'Bekim', 'Erjon', 'Endri', 'Besart', 'Lirim', 'Klodian', 'Sokol', 'Ledian', 'Altin', 'Ergys', 'Alban', 'Ilir', 'Valon'],
    last: ['Hoxha', 'Krasniqi', 'Berisha', 'Gashi', 'Shala', 'Shehu', 'Duka', 'Basha', 'Kola', 'Leka', 'Rama', 'Cana', 'Muriqi', 'Çela', 'Kastrati', 'Bytyqi'],
  },
  GREEK: {
    first: ['Nikos', 'Kostas', 'Giorgos', 'Dimitris', 'Giannis', 'Vasilis', 'Christos', 'Tasos', 'Petros', 'Panagiotis', 'Andreas', 'Manolis', 'Spyros', 'Michalis', 'Angelos', 'Fotis'],
    last: ['Papadopoulos', 'Georgiou', 'Nikolaou', 'Pappas', 'Ioannidis', 'Vlahos', 'Karagounis', 'Katsouranis', 'Oikonomou', 'Dimitriou', 'Christodoulou', 'Antoniou', 'Makris', 'Papadakis', 'Tzolis', 'Mantalos'],
  },
  ROMANIAN: {
    first: ['Mihai', 'Alexandru', 'Andrei', 'Vlad', 'Florin', 'Răzvan', 'Ionuț', 'Cristian', 'Bogdan', 'Marius', 'Dragoș', 'Ștefan', 'Ciprian', 'Denis', 'Valentin', 'Nicolae'],
    last: ['Popescu', 'Ionescu', 'Dumitru', 'Stan', 'Stoica', 'Gheorghe', 'Marin', 'Popa', 'Munteanu', 'Rusu', 'Radu', 'Matei', 'Ciobanu', 'Barbu', 'Drăgușin', 'Stanciu'],
  },
  BULGARIAN: {
    first: ['Georgi', 'Dimitar', 'Kiril', 'Hristo', 'Ivaylo', 'Nikolay', 'Martin', 'Petar', 'Todor', 'Krasimir', 'Emil', 'Iliya', 'Spas', 'Valentin', 'Aleksandar', 'Filip'],
    last: ['Georgiev', 'Dimitrov', 'Petrov', 'Ivanov', 'Todorov', 'Stoyanov', 'Nikolov', 'Hristov', 'Kolev', 'Iliev', 'Angelov', 'Vasilev', 'Popov', 'Atanasov', 'Kostadinov', 'Despodov'],
  },
  SERBIAN: {
    first: ['Marko', 'Nikola', 'Stefan', 'Aleksandar', 'Milan', 'Dušan', 'Nemanja', 'Miloš', 'Filip', 'Luka', 'Dragan', 'Dejan', 'Uroš', 'Lazar', 'Strahinja', 'Saša'],
    last: ['Petrović', 'Jovanović', 'Nikolić', 'Marković', 'Đorđević', 'Stojanović', 'Ilić', 'Stanković', 'Pavlović', 'Popović', 'Kostić', 'Mitrović', 'Tadić', 'Vuković', 'Lukić', 'Milenković'],
  },
  CROATIAN: {
    first: ['Luka', 'Ivan', 'Josip', 'Mateo', 'Ante', 'Domagoj', 'Mario', 'Marko', 'Bruno', 'Nikola', 'Tin', 'Lovro', 'Marin', 'Dario', 'Borna', 'Andrej'],
    last: ['Horvat', 'Kovačić', 'Babić', 'Marić', 'Jurić', 'Novak', 'Kovačević', 'Knežević', 'Vuković', 'Božić', 'Blažević', 'Radić', 'Perković', 'Tomić', 'Kramarić', 'Juranović'],
  },
  BOSNIAN: {
    first: ['Edin', 'Miralem', 'Amar', 'Haris', 'Tarik', 'Kenan', 'Emir', 'Admir', 'Armin', 'Senad', 'Mirza', 'Vedad', 'Sead', 'Ermin', 'Anel', 'Jusuf'],
    last: ['Hadžić', 'Hodžić', 'Begović', 'Delić', 'Kovačević', 'Imamović', 'Mujkić', 'Bašić', 'Čolić', 'Šehić', 'Halilović', 'Demirović', 'Ahmetović', 'Spahić', 'Kolašinac', 'Dedić'],
  },
  SLOVENIAN: {
    first: ['Jan', 'Miha', 'Luka', 'Žan', 'Timi', 'Benjamin', 'Jaka', 'Andraž', 'Petar', 'Matej', 'Rok', 'Nejc', 'David', 'Vid', 'Sandi', 'Jon'],
    last: ['Novak', 'Horvat', 'Kovačič', 'Krajnc', 'Zupančič', 'Potočnik', 'Kovač', 'Mlakar', 'Vidmar', 'Golob', 'Oblak', 'Šporar', 'Šeško', 'Bijol', 'Karničnik', 'Elšnik'],
  },
  MACEDONIAN: {
    first: ['Goran', 'Darko', 'Bojan', 'Stefan', 'Aleksandar', 'Filip', 'Milan', 'Boban', 'Nikola', 'Ivan', 'Gjoko', 'Kristijan', 'Mario', 'Tihomir', 'Elif', 'Ezgan'],
    last: ['Stojanovski', 'Nikolovski', 'Petrovski', 'Trajkovski', 'Ristovski', 'Georgievski', 'Atanasovski', 'Ilievski', 'Kostovski', 'Angelovski', 'Dimitrovski', 'Jovanovski', 'Velkovski', 'Miovski', 'Nestorovski', 'Bardi'],
  },
  TURKISH: {
    first: ['Emre', 'Kerem', 'Hakan', 'Burak', 'Arda', 'Can', 'Yusuf', 'Mert', 'Orkun', 'Kaan', 'Ferdi', 'Barış', 'Semih', 'İrfan', 'Kenan', 'Uğurcan'],
    last: ['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Koç', 'Kökçü', 'Kahveci'],
  },
  PERSIAN: {
    first: ['Reza', 'Ali', 'Mehdi', 'Saeed', 'Mohammad', 'Hossein', 'Amir', 'Kaveh', 'Sardar', 'Alireza', 'Omid', 'Milad', 'Majid', 'Farhad', 'Ramin', 'Vahid'],
    last: ['Hosseini', 'Rahimi', 'Karimi', 'Ahmadi', 'Mohammadi', 'Jafari', 'Rezaei', 'Sadeghi', 'Heydari', 'Gholami', 'Azmoun', 'Taremi', 'Pouraliganji', 'Moradi', 'Jahanbakhsh', 'Beiranvand'],
  },
  ISRAELI: {
    first: ['Yossi', 'Eran', 'Avi', 'Tal', 'Dor', 'Omer', 'Idan', 'Lior', 'Manor', 'Eli', 'Shon', 'Sagiv', 'Gadi', 'Omri', 'Mohammad', 'Dan'],
    last: ['Cohen', 'Levi', 'Mizrahi', 'Peretz', 'Biton', 'Dahan', 'Avraham', 'Friedman', 'Azoulay', 'Katz', 'Ben-Haim', 'Zahavi', 'Solomon', 'Gloukh', 'Revivo', 'Turgeman'],
  },
  ARABIC_PURE: {
    first: ['Ahmed', 'Mohamed', 'Omar', 'Ali', 'Youssef', 'Karim', 'Hassan', 'Tariq', 'Ibrahim', 'Ziad', 'Salman', 'Faisal', 'Nasser', 'Amine', 'Saad', 'Walid'],
    last: ['Mansour', 'El-Sayed', 'Hassan', 'Ibrahim', 'Al-Qahtani', 'Al-Harbi', 'Benali', 'Haddad', 'Farouk', 'Khoury', 'Nassar', 'Al-Dosari', 'Al-Dawsari', 'Mahmoud', 'Abdelrahman', 'Al-Shahrani'],
  },
  JAPANESE: {
    first: ['Kenji', 'Takumi', 'Haruto', 'Ren', 'Daiki', 'Ryota', 'Koji', 'Takefusa', 'Kaoru', 'Ao', 'Wataru', 'Shogo', 'Ayase', 'Ritsu', 'Kento', 'Yuto'],
    last: ['Tanaka', 'Suzuki', 'Takahashi', 'Watanabe', 'Sato', 'Nakamura', 'Kobayashi', 'Yamamoto', 'Kato', 'Ito', 'Yoshida', 'Endo', 'Tomiyasu', 'Maeda', 'Sakai', 'Hashimoto'],
  },
  KOREAN: {
    first: ['Min-jun', 'Ji-hoon', 'Seo-jun', 'Hyun-woo', 'Hee-chan', 'Kang-in', 'Min-jae', 'In-beom', 'Jae-sung', 'Seung-ho', 'Young-gwon', 'Tae-hwan', 'Jin-su', 'Sung-yueng', 'Joo-ho', 'Dong-won'],
    last: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim', 'Han', 'Shin', 'Song', 'Kwon', 'Hwang', 'Son'],
  },
  CHINESE: {
    first: ['Wei', 'Jun', 'Hao', 'Yu', 'Lei', 'Peng', 'Lin', 'Qiang', 'Tao', 'Zhi', 'Yuning', 'Shihao', 'Xie', 'Tsz-Hin', 'Chun-Ming', 'Po-Liang'],
    last: ['Zhang', 'Wang', 'Li', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Xu', 'Sun', 'Hu', 'Zhu', 'Gao', 'Chan'],
  },
  MONGOLIAN: {
    first: ['Batbayar', 'Ganzorig', 'Tuguldur', 'Munkhbat', 'Temuulen', 'Davaajav', 'Enkhbold', 'Naranbold', 'Orgil', 'Bilguun', 'Oyunbaatar', 'Khash-Erdene', 'Gerelt-Od', 'Bayarjargal'],
    last: ['Bat-Erdene', 'Tsedenbal', 'Nyam-Osor', 'Daginaa', 'Purevdorj', 'Turbat', 'Amaraa', 'Gantogtokh', 'Munkh-Orgil', 'Tumenjargal', 'Bold', 'Erdenechimeg', 'Byambaa', 'Sukhbaatar'],
  },
  POLISH: {
    first: ['Piotr', 'Krzysztof', 'Michał', 'Jakub', 'Mateusz', 'Tomasz', 'Kamil', 'Wojciech', 'Przemysław', 'Bartosz', 'Szymon', 'Dawid', 'Kacper', 'Karol', 'Jan', 'Maciej'],
    last: ['Kowalski', 'Wiśniewski', 'Wójcik', 'Kamiński', 'Zieliński', 'Szymański', 'Woźniak', 'Dąbrowski', 'Kozłowski', 'Jankowski', 'Mazur', 'Kwiatkowski', 'Krawczyk', 'Piotrowski', 'Nowak', 'Błaszczykowski'],
  },
  HUNGARIAN: {
    first: ['László', 'Zoltán', 'István', 'Ádám', 'Bence', 'Dániel', 'Dominik', 'Attila', 'Roland', 'Márk', 'Csaba', 'Gábor', 'Balázs', 'Péter', 'Barnabás', 'Tamás'],
    last: ['Nagy', 'Kovács', 'Tóth', 'Szabó', 'Horváth', 'Varga', 'Kiss', 'Molnár', 'Németh', 'Farkas', 'Balogh', 'Papp', 'Takács', 'Juhász', 'Gulácsi', 'Sallai'],
  },
  CZECH_SLOVAK: {
    first: ['Jan', 'Tomáš', 'Lukáš', 'Jakub', 'Marek', 'Ondřej', 'Matěj', 'Patrik', 'Pavel', 'Vladimír', 'Adam', 'Martin', 'Petr', 'David', 'Milan', 'Stanislav'],
    last: ['Novák', 'Svoboda', 'Dvořák', 'Černý', 'Procházka', 'Kučera', 'Veselý', 'Krejčí', 'Beneš', 'Fiala', 'Horák', 'Hrubý', 'Škriniar', 'Lobotka', 'Coufal', 'Kucka'],
  },
  LATVIAN: {
    first: ['Jānis', 'Roberts', 'Andrejs', 'Kristers', 'Vladislavs', 'Rihards', 'Māris', 'Alvis', 'Raivis', 'Aleksejs', 'Eduards', 'Dāvis', 'Kaspars', 'Raimonds', 'Vitālijs', 'Artūrs'],
    last: ['Bērziņš', 'Kalniņš', 'Ozoliņš', 'Jansons', 'Ozols', 'Liepiņš', 'Krūmiņš', 'Balodis', 'Eglītis', 'Pētersons', 'Tobers', 'Savaļnieks', 'Ikaunieks', 'Gutkovskis', 'Uldriķis', 'Cigaņiks'],
  },
  LITHUANIAN: {
    first: ['Gvidas', 'Edvinas', 'Justas', 'Paulius', 'Fedor', 'Arvydas', 'Modestas', 'Pijus', 'Armandas', 'Linas', 'Vykintas', 'Mantas', 'Titas', 'Rokas', 'Kipras', 'Edgaras'],
    last: ['Kazlauskas', 'Jankauskas', 'Petrauskas', 'Stankevičius', 'Vasiliauskas', 'Žukauskas', 'Butkus', 'Paulauskas', 'Kavaliauskas', 'Urbonas', 'Gineitis', 'Lasickas', 'Černych', 'Novikovas', 'Slivka', 'Gertmonas'],
  },
  ESTONIAN: {
    first: ['Karl', 'Karol', 'Markus', 'Henri', 'Mattias', 'Rocco', 'Martin', 'Joonas', 'Rasmus', 'Maksim', 'Märten', 'Vlasiy', 'Georgi', 'Kevor', 'Konstantin', 'Sergei'],
    last: ['Tamm', 'Saar', 'Sepp', 'Mägi', 'Kask', 'Kukk', 'Rebane', 'Ilves', 'Lepik', 'Kallas', 'Mets', 'Käit', 'Anier', 'Sorga', 'Poom', 'Vassiljev'],
  },
  FINNISH: {
    first: ['Teemu', 'Lukas', 'Joel', 'Glen', 'Rasmus', 'Oliver', 'Robin', 'Fredrik', 'Robert', 'Miro', 'Arttu', 'Leo', 'Kaan', 'Ilmari', 'Jere', 'Mikko'],
    last: ['Korhonen', 'Virtanen', 'Mäkinen', 'Nieminen', 'Mäkelä', 'Hämäläinen', 'Laine', 'Heikkinen', 'Koskinen', 'Järvinen', 'Pukki', 'Hradecký', 'Pohjanpalo', 'Kamara', 'Uronen', 'Schüller'],
  },
  ICELANDIC: {
    first: ['Gylfi', 'Jóhann', 'Aron', 'Sverrir', 'Hákon', 'Orri', 'Albert', 'Ísak', 'Victor', 'Arnór', 'Birkir', 'Hörður', 'Guðlaugur', 'Kolbeinn', 'Mikael', 'Andri'],
    last: ['Jónsson', 'Sigurðsson', 'Guðmundsson', 'Magnússon', 'Gunnarsson', 'Einarsson', 'Bjarnason', 'Þórsson', 'Kristjánsson', 'Halldórsson', 'Ingason', 'Haraldsson', 'Óskarsson', 'Jóhannesson', 'Pálsson', 'Valdimarsson'],
  },
  SCANDINAVIAN: {
    first: ['Erik', 'Lars', 'Sven', 'Mikkel', 'Kasper', 'Anders', 'Henrik', 'Frederik', 'Oskar', 'Jonas', 'Emil', 'Magnus', 'Kristian', 'Sander', 'Viktor', 'Aksel'],
    last: ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Olsen', 'Solberg', 'Berg', 'Lindqvist', 'Eklund', 'Holm', 'Rasmussen', 'Larsen'],
  },
  GEORGIAN: {
    first: ['Khvicha', 'Giorgi', 'Georges', 'Guram', 'Otar', 'Nika', 'Zuriko', 'Lasha', 'Luka', 'Sandro', 'Irakli', 'Anzor', 'Budu', 'Tornike', 'Jaba', 'Levan'],
    last: ['Kvaratskhelia', 'Mamardashvili', 'Mikautadze', 'Kashia', 'Kiteishvili', 'Kakabadze', 'Chakvetadze', 'Davitashvili', 'Zivzivadze', 'Kochorashvili', 'Dvali', 'Lochoshvili', 'Mekvabishvili', 'Tsitaishvili', 'Beridze', 'Gvelesiani'],
  },
  ARMENIAN: {
    first: ['Henrikh', 'Eduard', 'Tigran', 'Lucas', 'Varazdat', 'Nair', 'Vahan', 'Artak', 'Ognjen', 'Ugochukwu', 'Georgi', 'Kamo', 'Arsen', 'Sergey', 'Edgar', 'Grant-Leon'],
    last: ['Mkhitaryan', 'Spertsyan', 'Barseghyan', 'Haroyan', 'Tiknizyan', 'Bichakhchyan', 'Dashyan', 'Hovhannisyan', 'Grigoryan', 'Sargsyan', 'Muradyan', 'Ranos', 'Iwu', 'Beglaryan', 'Chancharevich', 'Sevikyan'],
  },
  TURKIC_CA: {
    first: ['Eldor', 'Abdukodir', 'Abbosbek', 'Otabek', 'Jaloliddin', 'Baktiyar', 'Nuraly', 'Ramazan', 'Askhat', 'Abat', 'Emin', 'Toral', 'Mahir', 'Ramil', 'Alimardon', 'Valeriy'],
    last: ['Shomurodov', 'Khusanov', 'Fayzullaev', 'Shukurov', 'Masharipov', 'Zaynutdinov', 'Alip', 'Orazov', 'Tagybergen', 'Aymbetov', 'Mahmudov', 'Bayramov', 'Emreli', 'Sheydaev', 'Aliev', 'Karimov'],
  },
  EAST_SLAVIC_PURE: {
    first: ['Ivan', 'Dmitry', 'Sergey', 'Alexey', 'Andrey', 'Nikolay', 'Artem', 'Maksim', 'Vladislav', 'Taras', 'Roman', 'Ruslan', 'Viktor', 'Oleg', 'Igor', 'Georgiy'],
    last: ['Ivanov', 'Smirnov', 'Petrov', 'Volkov', 'Sokolov', 'Kovalenko', 'Bondarenko', 'Shevchuk', 'Melnyk', 'Kravchenko', 'Morozov', 'Novikov', 'Kuznetsov', 'Popov', 'Golovin', 'Zinchenko'],
  },
  VIETNAMESE: {
    first: ['Quang Hải', 'Hoàng Đức', 'Tiến Linh', 'Tuấn Hải', 'Văn Toàn', 'Công Phượng', 'Văn Hậu', 'Ngọc Hải', 'Duy Mạnh', 'Thành Chung', 'Hùng Dũng', 'Văn Lâm', 'Filip', 'Xuân Son', 'Vĩ Hào', 'Thái Sơn'],
    last: ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Quế'],
  },
  THAI_LAO: {
    first: ['Chanathip', 'Supachok', 'Suphanat', 'Supachai', 'Theerathon', 'Sarach', 'Peeradon', 'Pansa', 'Nicholas', 'Ekanit', 'Bordin', 'Teerasil', 'Chatchai', 'Soukaphone', 'Bounphachan', 'Phathana'],
    last: ['Songkrasin', 'Sarachat', 'Mueanta', 'Chaided', 'Bunmathan', 'Yooyen', 'Chamratsamee', 'Hemviboon', 'Mickelson', 'Panya', 'Phala', 'Dangda', 'Vongchiengkham', 'Bounkong', 'Phommathep', 'Srisai'],
  },
  INDONESIAN_MALAY: {
    first: ['Pratama', 'Asnawi', 'Marselino', 'Rizky', 'Witan', 'Egy', 'Rafael', 'Ivar', 'Thom', 'Jay', 'Calvin', 'Arif', 'Faisal', 'Syafiq', 'Hariss', 'Ikhsan'],
    last: ['Arhan', 'Mangkualam', 'Ferdinan', 'Ridho', 'Sulaeman', 'Maulana', 'Struick', 'Jenner', 'Haye', 'Idzes', 'Verdonk', 'Hanapi', 'Halim', 'Ahmad', 'Harun', 'Fandi'],
  },
  FILIPINO: {
    first: ['Neil', 'Kevin', 'Amani', 'Santiago', 'Sandro', 'Dylan', 'Patrick', 'Jesper', 'Bjørn', 'Javier', 'Christian', 'Michael', 'Paul', 'Adrian', 'Zico', 'Scott'],
    last: ['Etheridge', 'Ingreso', 'Aguinaldo', 'Rublico', 'Reyes', 'Demuynck', 'Reichelt', 'Nyholm', 'Kristensen', 'Gayoso', 'Rontini', 'Baldisimo', 'Tabinas', 'Ugelvik', 'Bailey', 'Woods'],
  },
  MYANMAR_CAMBODIAN: {
    first: ['Maung Maung', 'Kyaw', 'Hein Htet', 'Aung', 'Win Naing', 'Suon', 'Chan', 'Sieng', 'Lim', 'Yudai', 'Soe Moe', 'Thiha', 'Nanda', 'Nick'],
    last: ['Lwin', 'Ko Ko', 'Aung', 'Thu', 'Tun', 'Vathanaka', 'Chanthea', 'Pisoth', 'Kyaw', 'Zaw', 'Sovann', 'Nyein', 'Sokumpheak', 'Taylor'],
  },
  CARIBBEAN: {
    first: ['Leon', 'Andre', 'Kemar', 'Shamar', 'Michail', 'Demarai', 'Bobby', 'Ethan', 'Levi', 'Kevin', 'Ryan', 'Liam', 'Jamar', 'Kieron', 'Dwayne', 'Tyrone'],
    last: ['Bailey', 'Blake', 'Lawrence', 'Nicholson', 'Antonio', 'Gray', 'Decordova-Reid', 'Pinnock', 'Garcia', 'Molino', 'Telfer', 'Bateau', 'Jones', 'Williams', 'Charles', 'Joseph'],
  },
  PACIFIC: {
    first: ['Roy', 'Tui', 'Semi', 'Jone', 'Tevita', 'Alo', 'Kelepi', 'Ratu', 'Setareki', 'Brian', 'Micah', 'Raphael', 'Kaltfer', 'Atkin', 'Raymond', 'Tommy'],
    last: ['Krishna', 'Tamanisau', 'Kautoga', 'Waqa', 'Matanisiga', 'Vea', 'Talagi', 'Hughes', 'Kaltack', 'Lea’alafa', 'Gunemba', 'Komolong', 'Faitalia', 'Pritchard', 'Rarawa', 'Raheem'],
  },
  HORN_AFRICA: {
    first: ['Abubeker', 'Shimelis', 'Amanuel', 'Dawa', 'Gatouch', 'Aschalew', 'Suleman', 'Ali', 'Mohamed', 'Hassan', 'Abdirahman', 'Ismail', 'Robel', 'Yonas', 'Dawit', 'Gabriel'],
    last: ['Nassir', 'Bekele', 'Gebremichael', 'Hotessa', 'Panom', 'Tamene', 'Hamid', 'Sulieman', 'Farah', 'Abdi', 'Warsame', 'Ibrahim', 'Tadesse', 'Tesfaye', 'Yohannes', 'Ghebre'],
  },
  SOUTHERN_AFRICA: {
    first: ['Percy', 'Ronwen', 'Themba', 'Teboho', 'Khuliso', 'Aubrey', 'Lyle', 'Evidence', 'Patson', 'Fashion', 'Marshall', 'Knowledge', 'Tino', 'Peter', 'Deon', 'Gabadinho'],
    last: ['Tau', 'Williams', 'Zwane', 'Mokoena', 'Mudau', 'Modiba', 'Foster', 'Makgopa', 'Daka', 'Sakala', 'Munetsi', 'Musona', 'Kadewere', 'Shalulile', 'Hotto', 'Mhango'],
  },
  HAITIAN: {
    first: ['Duckens', 'Frantzdy', 'Jean', 'Carnejy', 'Ricardo', 'Johny', 'Leverton', 'Derrick', 'Fafà', 'Bryan', 'Alex', 'Carl', 'Danley', 'Duke', 'Wilde-Donald', 'Marc'],
    last: ['Nazon', 'Pierrot', 'Etienne', 'Jean-Jacques', 'Adé', 'Placide', 'Arcus', 'Alceus', 'Picault', 'Christian', 'Sainte', 'Pierre', 'Jean-Baptiste', 'Lacroix', 'Guerrier', 'Charles'],
  },
};

const NATION_TO_SPECIFIC: Record<string, string> = {
  albania: 'ALBANIAN',
  kosovo: 'ALBANIAN',
  greece: 'GREEK',
  cyprus: 'GREEK',
  romania: 'ROMANIAN',
  moldova: 'ROMANIAN',
  bulgaria: 'BULGARIAN',
  serbia: 'SERBIAN',
  montenegro: 'SERBIAN',
  serbia_montenegro: 'SERBIAN',
  yugoslavia: 'SERBIAN',
  croatia: 'CROATIAN',
  bosnia: 'BOSNIAN',
  slovenia: 'SLOVENIAN',
  north_macedonia: 'MACEDONIAN',
  turkey: 'TURKISH',
  iran: 'PERSIAN',
  afghanistan: 'PERSIAN',
  tajikistan: 'PERSIAN',
  israel: 'ISRAELI',
  mandatory_palestine: 'ISRAELI',
  saudi_arabia: 'ARABIC_PURE',
  egypt: 'ARABIC_PURE',
  morocco: 'ARABIC_PURE',
  algeria: 'ARABIC_PURE',
  tunisia: 'ARABIC_PURE',
  iraq: 'ARABIC_PURE',
  qatar: 'ARABIC_PURE',
  jordan: 'ARABIC_PURE',
  uae: 'ARABIC_PURE',
  oman: 'ARABIC_PURE',
  bahrain: 'ARABIC_PURE',
  syria: 'ARABIC_PURE',
  palestine: 'ARABIC_PURE',
  lebanon: 'ARABIC_PURE',
  kuwait: 'ARABIC_PURE',
  yemen: 'ARABIC_PURE',
  north_yemen: 'ARABIC_PURE',
  south_yemen: 'ARABIC_PURE',
  libya: 'ARABIC_PURE',
  sudan: 'ARABIC_PURE',
  mauritania: 'ARABIC_PURE',
  uar: 'ARABIC_PURE',
  japan: 'JAPANESE',
  south_korea: 'KOREAN',
  north_korea: 'KOREAN',
  china: 'CHINESE',
  hong_kong: 'CHINESE',
  chinese_taipei: 'CHINESE',
  macau: 'CHINESE',
  mongolia: 'MONGOLIAN',
  poland: 'POLISH',
  hungary: 'HUNGARIAN',
  czechia: 'CZECH_SLOVAK',
  slovakia: 'CZECH_SLOVAK',
  bohemia: 'CZECH_SLOVAK',
  czechoslovakia: 'CZECH_SLOVAK',
  latvia: 'LATVIAN',
  lithuania: 'LITHUANIAN',
  estonia: 'ESTONIAN',
  finland: 'FINNISH',
  iceland: 'ICELANDIC',
  sweden: 'SCANDINAVIAN',
  norway: 'SCANDINAVIAN',
  denmark: 'SCANDINAVIAN',
  faroe_islands: 'SCANDINAVIAN',
  georgia: 'GEORGIAN',
  armenia: 'ARMENIAN',
  azerbaijan: 'TURKIC_CA',
  kazakhstan: 'TURKIC_CA',
  uzbekistan: 'TURKIC_CA',
  kyrgyzstan: 'TURKIC_CA',
  turkmenistan: 'TURKIC_CA',
  russia: 'EAST_SLAVIC_PURE',
  ukraine: 'EAST_SLAVIC_PURE',
  belarus: 'EAST_SLAVIC_PURE',
  ussr: 'EAST_SLAVIC_PURE',
  rus_emp: 'EAST_SLAVIC_PURE',
  cis: 'EAST_SLAVIC_PURE',
  vietnam: 'VIETNAMESE',
  south_vietnam: 'VIETNAMESE',
  north_vietnam: 'VIETNAMESE',
  thailand: 'THAI_LAO',
  laos: 'THAI_LAO',
  indonesia: 'INDONESIAN_MALAY',
  malaysia: 'INDONESIAN_MALAY',
  brunei: 'INDONESIAN_MALAY',
  singapore: 'INDONESIAN_MALAY',
  dutch_east_indies: 'INDONESIAN_MALAY',
  malaya: 'INDONESIAN_MALAY',
  philippines: 'FILIPINO',
  myanmar: 'MYANMAR_CAMBODIAN',
  cambodia: 'MYANMAR_CAMBODIAN',
  jamaica: 'CARIBBEAN',
  trinidad_tobago: 'CARIBBEAN',
  guyana: 'CARIBBEAN',
  st_kitts: 'CARIBBEAN',
  antigua_barbuda: 'CARIBBEAN',
  bermuda: 'CARIBBEAN',
  st_lucia: 'CARIBBEAN',
  grenada: 'CARIBBEAN',
  st_vincent: 'CARIBBEAN',
  montserrat: 'CARIBBEAN',
  barbados: 'CARIBBEAN',
  dominica: 'CARIBBEAN',
  cayman_islands: 'CARIBBEAN',
  bahamas: 'CARIBBEAN',
  turks_caicos: 'CARIBBEAN',
  british_virgin: 'CARIBBEAN',
  us_virgin: 'CARIBBEAN',
  anguilla: 'CARIBBEAN',
  fiji: 'PACIFIC',
  solomon_islands: 'PACIFIC',
  vanuatu: 'PACIFIC',
  papua_new_guinea: 'PACIFIC',
  samoa: 'PACIFIC',
  american_samoa: 'PACIFIC',
  cook_islands: 'PACIFIC',
  tonga: 'PACIFIC',
  guam: 'PACIFIC',
  ethiopia: 'HORN_AFRICA',
  eritrea: 'HORN_AFRICA',
  somalia: 'HORN_AFRICA',
  djibouti: 'HORN_AFRICA',
  south_africa: 'SOUTHERN_AFRICA',
  zimbabwe: 'SOUTHERN_AFRICA',
  zambia: 'SOUTHERN_AFRICA',
  botswana: 'SOUTHERN_AFRICA',
  namibia: 'SOUTHERN_AFRICA',
  lesotho: 'SOUTHERN_AFRICA',
  eswatini: 'SOUTHERN_AFRICA',
  malawi: 'SOUTHERN_AFRICA',
  rhodesia: 'SOUTHERN_AFRICA',
  haiti: 'HAITIAN',
};

const FALLBACK_POOLS: Record<NamePoolId, NamePool> = {
  BRITISH: {
    first: ['Arthur', 'George', 'Harry', 'Jack', 'Oliver', 'Liam', 'Callum', 'Charlie', 'Thomas', 'Edward', 'James', 'William', 'Owen', 'Mason', 'Declan', 'Connor'],
    last: ['Smith', 'Taylor', 'Walker', 'Robinson', 'Wright', 'Evans', 'Davies', 'MacLeod', 'Campbell', 'Stewart', 'Murphy', 'Byrne', 'O’Connor', 'Henderson', 'Gallagher', 'Shaw'],
  },
  FRENCH: {
    first: ['Jean', 'Pierre', 'Henri', 'Luc', 'Antoine', 'Théo', 'Julien', 'Hugo', 'Maxime', 'Romain', 'Nicolas', 'Olivier', 'Adrien', 'Benoît', 'Kévin', 'Mathieu'],
    last: ['Moreau', 'Laurent', 'Lefèvre', 'Dubois', 'Mercier', 'Girard', 'Bonnet', 'Dupont', 'Lambert', 'Fontaine', 'Chevalier', 'Robin', 'Gauthier', 'Fournier', 'Lemaire', 'Rousseau'],
  },
  GERMAN: {
    first: ['Hans', 'Fritz', 'Karl', 'Lukas', 'Jonas', 'Felix', 'Leon', 'Maximilian', 'Tobias', 'Stefan', 'Bastian', 'Julian', 'Niklas', 'Moritz', 'Fabian', 'Florian'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Neumann'],
  },
  SPANISH: {
    first: ['Carlos', 'Mateo', 'Diego', 'Javier', 'Luis', 'Alejandro', 'Pablo', 'Adrián', 'Nicolás', 'Gabriel', 'Sebastián', 'Lucas', 'Tomás', 'Ignacio', 'Rodrigo', 'Martín'],
    last: ['García', 'Martínez', 'Rodríguez', 'López', 'González', 'Hernández', 'Pérez', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivera', 'Gómez', 'Díaz', 'Morales', 'Vargas'],
  },
  LUSOPHONE: {
    first: ['João', 'Pedro', 'Lucas', 'Matheus', 'Rafael', 'Bruno', 'Tiago', 'Diogo', 'André', 'Gonçalo', 'Vítor', 'Henrique', 'Danilo', 'Fábio', 'Rodrigo', 'Bernardo'],
    last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Ferreira', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Teixeira', 'Mendes'],
  },
  ITALIAN: {
    first: ['Marco', 'Luca', 'Matteo', 'Lorenzo', 'Alessandro', 'Federico', 'Andrea', 'Davide', 'Simone', 'Giacomo', 'Stefano', 'Riccardo', 'Tommaso', 'Enrico', 'Filippo', 'Niccolò'],
    last: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Giordano'],
  },
  DUTCH: {
    first: ['Jan', 'Piet', 'Daan', 'Sem', 'Bram', 'Luuk', 'Timo', 'Sander', 'Jeroen', 'Niels', 'Bas', 'Koen', 'Wouter', 'Mees', 'Stijn', 'Thijs'],
    last: ['de Jong', 'Jansen', 'de Vries', 'van den Berg', 'van Dijk', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'de Groot', 'Bos', 'Vos', 'Peters', 'Hendriks'],
  },
  NORDIC: SPECIFIC_POOLS.SCANDINAVIAN,
  EAST_SLAVIC: SPECIFIC_POOLS.EAST_SLAVIC_PURE,
  BALKAN: SPECIFIC_POOLS.SERBIAN,
  CENTRAL_EURO: SPECIFIC_POOLS.CZECH_SLOVAK,
  ARABIC: SPECIFIC_POOLS.ARABIC_PURE,
  WEST_AFRICAN: {
    first: ['Mamadou', 'Ibrahima', 'Cheikh', 'Kofi', 'Kwame', 'Samuel', 'Emmanuel', 'Chinedu', 'Tunde', 'Sékou', 'Ousmane', 'Jean-Luc', 'Aristide', 'Wilfried', 'Pape', 'Moussa'],
    last: ['Diallo', 'Ndiaye', 'Traoré', 'Touré', 'Konaté', 'Mensah', 'Appiah', 'Okafor', 'Balogun', 'Eze', 'Bamba', 'Cissé', 'Diop', 'Sarr', 'Kamara', 'Keita'],
  },
  EAST_AFRICAN: {
    first: ['Joseph', 'David', 'Peter', 'Samuel', 'Brian', 'Denis', 'Patrick', 'Emmanuel', 'Michael', 'Daniel', 'Kelvin', 'Hassan', 'Kennedy', 'Allan', 'Jean-Claude', 'Innocent'],
    last: ['Ochieng', 'Kamau', 'Wanyama', 'Mwangi', 'Mwanza', 'Banda', 'Phiri', 'Okello', 'Kagame', 'Niyonzima', 'Tembo', 'Zulu', 'Samatta', 'Musa', 'Okoth', 'Otieno'],
  },
  EAST_ASIAN: SPECIFIC_POOLS.CHINESE,
  SOUTH_ASIAN: {
    first: ['Arjun', 'Rohan', 'Vikram', 'Rahul', 'Sunil', 'Anirudh', 'Tariq', 'Bilal', 'Hassan', 'Kamal', 'Rashed', 'Jamal', 'Kiran', 'Bikash', 'Ali', 'Imran'],
    last: ['Sharma', 'Patel', 'Singh', 'Chhetri', 'Gurung', 'Rahman', 'Islam', 'Hossain', 'Khan', 'Ahmed', 'Perera', 'Thapa', 'Tamang', 'Ashfaq', 'Dorji', 'Raza'],
  },
  SOUTHEAST_ASIAN: SPECIFIC_POOLS.INDONESIAN_MALAY,
  PACIFIC_CARIBBEAN: SPECIFIC_POOLS.CARIBBEAN,
};

export function getNationNamePool(nationId: string, fallbackPoolId: NamePoolId): NamePool {
  const key = NATION_TO_SPECIFIC[nationId];
  if (key && SPECIFIC_POOLS[key]) {
    return SPECIFIC_POOLS[key];
  }
  return FALLBACK_POOLS[fallbackPoolId] ?? FALLBACK_POOLS.BRITISH;
}
