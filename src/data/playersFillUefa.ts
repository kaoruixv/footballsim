import { HistoricalPlayer, PlayerPosition } from '../types';

function p(
  id: string,
  name: string,
  nationId: string,
  position: PlayerPosition,
  eraStart: number,
  eraEnd: number,
  rating: number,
  isLegend = false
): HistoricalPlayer {
  return { id, name, nationId, position, eraStart, eraEnd, rating, isLegend };
}

// Real capped international players bringing all 55 UEFA nations to >= 11 active players in 2026
export const FILL_UEFA_PLAYERS: HistoricalPlayer[] = [
  // === AUSTRIA (existing: Alaba, Sabitzer, Laimer, Baumgartner, Pentz, Posch, Danso, Seiwald, Arnautović, Gregoritsch) ===
  p('fu_aut_1', 'Philipp Lienhart', 'austria', 'DF', 2017, 2031, 80),
  p('fu_aut_2', 'Maximilian Wöber', 'austria', 'DF', 2017, 2030, 79),
  p('fu_aut_3', 'Xaver Schlager', 'austria', 'MF', 2018, 2031, 81),
  p('fu_aut_4', 'Romano Schmid', 'austria', 'MF', 2022, 2033, 79),
  p('fu_aut_5', 'Patrick Wimmer', 'austria', 'FW', 2022, 2034, 79),

  // === HUNGARY (existing: Szoboszlai, Sallai, Kerkez, Orbán, Gulácsi, Dibusz, A. Szalai, Schäfer, Zs. Nagy, Varga) ===
  p('fu_hun_1', 'Botond Balogh', 'hungary', 'DF', 2021, 2034, 76),
  p('fu_hun_2', 'Bendegúz Bolla', 'hungary', 'DF', 2021, 2032, 76),
  p('fu_hun_3', 'Ádám Nagy', 'hungary', 'MF', 2015, 2029, 77),
  p('fu_hun_4', 'Márton Dárdai', 'hungary', 'DF', 2024, 2035, 76),

  // === SWITZERLAND (existing: Xhaka, Akanji, Kobel, Embolo, Freuler, Vargas, Ndoye, Aebischer, Elvedi, Rodríguez) ===
  p('fu_sui_1', 'Yann Sommer', 'switzerland', 'GK', 2012, 2026, 83),
  p('fu_sui_2', 'Denis Zakaria', 'switzerland', 'MF', 2016, 2030, 81),
  p('fu_sui_3', 'Fabian Rieder', 'switzerland', 'MF', 2022, 2034, 79),
  p('fu_sui_4', 'Zeki Amdouni', 'switzerland', 'FW', 2022, 2034, 79),

  // === SWEDEN (existing: Isak, Gyökeres, Kulusevski, Elanga, Johansson, Lindelöf, Hien, Bergvall, Larsson, Ayari) ===
  p('fu_swe_1', 'Robin Olsen', 'sweden', 'GK', 2015, 2028, 77),
  p('fu_swe_2', 'Gabriel Gudmundsson', 'sweden', 'DF', 2022, 2032, 78),
  p('fu_swe_3', 'Carl Starfelt', 'sweden', 'DF', 2020, 2030, 78),
  p('fu_swe_4', 'Sebastian Nanasi', 'sweden', 'MF', 2023, 2035, 78),

  // === NORWAY (existing: Haaland, Ødegaard, Sørloth, Nusa, Nyland, Ryerson, Østigård, Ajer, Berge, Bobb) ===
  p('fu_nor_2', 'David Møller Wolfe', 'norway', 'DF', 2023, 2034, 77),
  p('fu_nor_3', 'Andreas Hanche-Olsen', 'norway', 'DF', 2020, 2031, 77),
  p('fu_nor_4', 'Jørgen Strand Larsen', 'norway', 'FW', 2020, 2033, 80),
  p('fu_nor_5', 'Patrick Berg', 'norway', 'MF', 2021, 2032, 78),

  // === POLAND (existing: Lewandowski, Zieliński, Kiwior, Skorupski, Bednarek, Cash, Zalewski, Szymański, Piątek, Świderski) ===
  p('fu_pol_1', 'Marcin Bułka', 'poland', 'GK', 2023, 2033, 80),
  p('fu_pol_2', 'Jakub Moder', 'poland', 'MF', 2020, 2032, 78),
  p('fu_pol_3', 'Przemysław Frankowski', 'poland', 'DF', 2018, 2029, 78),
  p('fu_pol_4', 'Kacper Urbański', 'poland', 'MF', 2024, 2036, 77),

  // === UKRAINE (existing: Zinchenko, Dovbyk, Sudakov, Zabarnyi, Trubin, Matviyenko, Mykolenko, Shaparenko, Tsygankov, Mudryk) ===
  p('fu_ukr_1', 'Andriy Lunin', 'ukraine', 'GK', 2018, 2032, 82),
  p('fu_ukr_2', 'Yukhym Konoplya', 'ukraine', 'DF', 2020, 2032, 78),
  p('fu_ukr_3', 'Volodymyr Brazhko', 'ukraine', 'MF', 2024, 2035, 78),
  p('fu_ukr_4', 'Roman Yaremchuk', 'ukraine', 'FW', 2018, 2029, 78),

  // === TURKEY (existing: Güler, Yıldız, Kadıoğlu, Kökçü, Çalhanoğlu, Çakır, Demiral, Bardakcı, Yılmaz, Aktürkoğlu) ===
  p('fu_tur_1', 'Mert Günok', 'turkey', 'GK', 2013, 2027, 79),
  p('fu_tur_2', 'Mert Müldür', 'turkey', 'DF', 2018, 2032, 78),
  p('fu_tur_3', 'İsmail Yüksek', 'turkey', 'MF', 2022, 2033, 79),
  p('fu_tur_4', 'Yunus Akgün', 'turkey', 'FW', 2022, 2033, 79),

  // === CZECHIA (existing: Schick, Souček, Coufal, Hložek, Staněk, Krejčí, Holeš, Šulc, Provod, Chorý) ===
  p('fu_cze_1', 'Matěj Kovář', 'czechia', 'GK', 2024, 2034, 78),
  p('fu_cze_2', 'David Jurásek', 'czechia', 'DF', 2023, 2033, 77),
  p('fu_cze_3', 'Martin Vitík', 'czechia', 'DF', 2023, 2036, 78),
  p('fu_cze_4', 'Václav Černý', 'czechia', 'FW', 2020, 2030, 78),

  // === ROMANIA (existing: Drăgușin, Stanciu, Man, R. Marin, Niță, Rațiu, Burcă, M. Marin, Drăguș, Bîrligea) ===
  p('fu_rou_1', 'Horațiu Moldovan', 'romania', 'GK', 2022, 2031, 76),
  p('fu_rou_2', 'Nicușor Bancu', 'romania', 'DF', 2017, 2028, 76),
  p('fu_rou_3', 'Valentin Mihăilă', 'romania', 'FW', 2021, 2032, 77),
  p('fu_rou_4', 'Ianis Hagi', 'romania', 'MF', 2018, 2031, 77),

  // === RUSSIA (existing: Golovin, Safonov, Miranchuk, Diveyev, Osipenko, Batrakov, Tyukavin, Glushenkov) ===
  p('fu_rus_1', 'Aleksandr Maksimenko', 'russia', 'GK', 2024, 2032, 77),
  p('fu_rus_2', 'Vyacheslav Karavayev', 'russia', 'DF', 2019, 2029, 77),
  p('fu_rus_3', 'Danil Krugovoy', 'russia', 'DF', 2022, 2031, 76),
  p('fu_rus_4', 'Daler Kuzyayev', 'russia', 'MF', 2017, 2028, 78),
  p('fu_rus_5', 'Dmitri Barinov', 'russia', 'MF', 2019, 2030, 77),
  p('fu_rus_6', 'Ivan Oblyakov', 'russia', 'MF', 2020, 2031, 77),

  // === SLOVAKIA (existing: Škriniar, Lobotka, Hancko, Dúbravka) ===
  p('fu_svk_1', 'Marek Rodák', 'slovakia', 'GK', 2020, 2030, 76),
  p('fu_svk_2', 'Denis Vavro', 'slovakia', 'DF', 2017, 2030, 77),
  p('fu_svk_3', 'Peter Pekarík', 'slovakia', 'DF', 2006, 2026, 74),
  p('fu_svk_4', 'Norbert Gyömbér', 'slovakia', 'DF', 2014, 2027, 74),
  p('fu_svk_5', 'Ondrej Duda', 'slovakia', 'MF', 2014, 2029, 77),
  p('fu_svk_6', 'Juraj Kucka', 'slovakia', 'MF', 2008, 2026, 76),
  p('fu_svk_7', 'Lukáš Haraslín', 'slovakia', 'FW', 2019, 2030, 78),
  p('fu_svk_8', 'Ivan Schranz', 'slovakia', 'FW', 2020, 2029, 76),
  p('fu_svk_9', 'Dávid Strelec', 'slovakia', 'FW', 2021, 2034, 77),

  // === SLOVENIA (existing: Oblak, Šeško, Bijol, Karničnik) ===
  p('fu_svn_1', 'Vid Belec', 'slovenia', 'GK', 2014, 2027, 74),
  p('fu_svn_2', 'Vanja Drkušić', 'slovenia', 'DF', 2023, 2033, 76),
  p('fu_svn_3', 'Erik Janža', 'slovenia', 'DF', 2014, 2028, 75),
  p('fu_svn_4', 'Petar Stojanović', 'slovenia', 'DF', 2014, 2029, 75),
  p('fu_svn_5', 'Adam Gnezda Čerin', 'slovenia', 'MF', 2020, 2033, 77),
  p('fu_svn_6', 'Timi Max Elšnik', 'slovenia', 'MF', 2021, 2032, 76),
  p('fu_svn_7', 'Sandi Lovrić', 'slovenia', 'MF', 2020, 2031, 76),
  p('fu_svn_8', 'Jan Mlakar', 'slovenia', 'FW', 2021, 2032, 75),
  p('fu_svn_9', 'Andraž Šporar', 'slovenia', 'FW', 2016, 2028, 76),

  // === WALES (existing: Brennan Johnson, Daniel James, Joe Rodon) ===
  p('fu_wal_1', 'Danny Ward', 'wales', 'GK', 2016, 2028, 75),
  p('fu_wal_2', 'Karl Darlow', 'wales', 'GK', 2024, 2029, 74),
  p('fu_wal_3', 'Ben Davies', 'wales', 'DF', 2012, 2028, 78),
  p('fu_wal_4', 'Neco Williams', 'wales', 'DF', 2020, 2033, 78),
  p('fu_wal_5', 'Connor Roberts', 'wales', 'DF', 2018, 2029, 75),
  p('fu_wal_6', 'Chris Mepham', 'wales', 'DF', 2018, 2030, 75),
  p('fu_wal_7', 'Ethan Ampadu', 'wales', 'MF', 2017, 2033, 78),
  p('fu_wal_8', 'Jordan James', 'wales', 'MF', 2023, 2036, 76),
  p('fu_wal_9', 'Harry Wilson', 'wales', 'MF', 2013, 2030, 79),
  p('fu_wal_11', 'Kieffer Moore', 'wales', 'FW', 2019, 2027, 75),

  // === GEORGIA (existing: Kvaratskhelia, Mamardashvili, Mikautadze, Chakvetadze) ===
  p('fu_geo_1', 'Guram Kashia', 'georgia', 'DF', 2009, 2026, 75),
  p('fu_geo_2', 'Lasha Dvali', 'georgia', 'DF', 2015, 2029, 74),
  p('fu_geo_3', 'Luka Lochoshvili', 'georgia', 'DF', 2021, 2031, 74),
  p('fu_geo_4', 'Otar Kakabadze', 'georgia', 'DF', 2015, 2029, 75),
  p('fu_geo_5', 'Saba Sazonov', 'georgia', 'DF', 2022, 2035, 74),
  p('fu_geo_6', 'Giorgi Kochorashvili', 'georgia', 'MF', 2023, 2033, 77),
  p('fu_geo_7', 'Otar Kiteishvili', 'georgia', 'MF', 2017, 2030, 76),
  p('fu_geo_8', 'Zuriko Davitashvili', 'georgia', 'FW', 2019, 2033, 77),
  p('fu_geo_9', 'Budu Zivzivadze', 'georgia', 'FW', 2017, 2028, 75),

  // === REPUBLIC OF IRELAND (existing: Kelleher, Collins, Ferguson, Cullen, Parrott) ===
  p('fu_irl_1', 'Gavin Bazunu', 'ireland', 'GK', 2021, 2035, 77),
  p('fu_irl_2', 'Dara O\'Shea', 'ireland', 'DF', 2020, 2032, 76),
  p('fu_irl_3', 'Andrew Omobamidele', 'ireland', 'DF', 2021, 2034, 75),
  p('fu_irl_4', 'Séamus Coleman', 'ireland', 'DF', 2011, 2026, 75),
  p('fu_irl_5', 'Robbie Brady', 'ireland', 'MF', 2012, 2027, 74),
  p('fu_irl_6', 'Jason Knight', 'ireland', 'MF', 2020, 2033, 76),
  p('fu_irl_7', 'Sammie Szmodics', 'ireland', 'MF', 2024, 2030, 76),
  p('fu_irl_8', 'Chiedozie Ogbene', 'ireland', 'FW', 2021, 2031, 76),
  p('fu_irl_9', 'Adam Idah', 'ireland', 'FW', 2020, 2033, 75),

  // === BOSNIA & HERZEGOVINA (existing: Džeko, Demirović, Dedić, Kolašinac) ===
  p('fu_bih_1', 'Nikola Vasilj', 'bosnia', 'GK', 2021, 2030, 75),
  p('fu_bih_2', 'Nikola Katić', 'bosnia', 'DF', 2024, 2031, 74),
  p('fu_bih_3', 'Adrian Leon Barišić', 'bosnia', 'DF', 2023, 2034, 74),
  p('fu_bih_4', 'Jusuf Gazibegović', 'bosnia', 'DF', 2021, 2032, 75),
  p('fu_bih_5', 'Armin Gigović', 'bosnia', 'MF', 2024, 2035, 75),
  p('fu_bih_6', 'Benjamin Tahirović', 'bosnia', 'MF', 2023, 2036, 75),
  p('fu_bih_7', 'Dženis Burnić', 'bosnia', 'MF', 2024, 2032, 73),
  p('fu_bih_8', 'Haris Hajradinović', 'bosnia', 'MF', 2019, 2028, 74),
  p('fu_bih_9', 'Haris Tabaković', 'bosnia', 'FW', 2023, 2029, 75),

  // === ICELAND (existing: Guðmundsson, Óskarsson, Haraldsson, Ingason, Valdimarsson) ===
  p('fu_isl_1', 'Elías Rafn Ólafsson', 'iceland', 'GK', 2021, 2032, 73),
  p('fu_isl_2', 'Victor Pálsson', 'iceland', 'DF', 2014, 2027, 73),
  p('fu_isl_3', 'Daníel Grétarsson', 'iceland', 'DF', 2020, 2029, 72),
  p('fu_isl_4', 'Logi Tómasson', 'iceland', 'DF', 2022, 2033, 73),
  p('fu_isl_5', 'Ísak Bergmann Jóhannesson', 'iceland', 'MF', 2020, 2035, 76),
  p('fu_isl_6', 'Jóhann Berg Guðmundsson', 'iceland', 'MF', 2008, 2026, 75),
  p('fu_isl_7', 'Arnór Ingvi Traustason', 'iceland', 'MF', 2015, 2027, 73),
  p('fu_isl_8', 'Jón Dagur Þorsteinsson', 'iceland', 'FW', 2018, 2031, 74),
  p('fu_isl_9', 'Andri Guðjohnsen', 'iceland', 'FW', 2021, 2035, 74),

  // === BULGARIA (existing: Despodov, Gruev, Antov, Mitov) ===
  p('fu_bul_1', 'Ivan Dyulgerov', 'bulgaria', 'GK', 2023, 2032, 71),
  p('fu_bul_2', 'Alex Petkov', 'bulgaria', 'DF', 2022, 2032, 72),
  p('fu_bul_3', 'Simeon Petrov', 'bulgaria', 'DF', 2023, 2034, 71),
  p('fu_bul_4', 'Viktor Popov', 'bulgaria', 'DF', 2019, 2032, 72),
  p('fu_bul_5', 'Fabian Nürnberger', 'bulgaria', 'DF', 2024, 2033, 72),
  p('fu_bul_6', 'Filip Krastev', 'bulgaria', 'MF', 2020, 2034, 74),
  p('fu_bul_7', 'Georgi Kostadinov', 'bulgaria', 'MF', 2016, 2027, 72),
  p('fu_bul_8', 'Marin Petkov', 'bulgaria', 'FW', 2022, 2036, 73),
  p('fu_bul_9', 'Aleksandar Kolev', 'bulgaria', 'FW', 2023, 2029, 72),

  // === NORTH MACEDONIA (existing: Elmas, Miovski, Bardhi, Dimitrievski) ===
  p('fu_mkd_1', 'Damjan Shishkovski', 'north_macedonia', 'GK', 2020, 2029, 71),
  p('fu_mkd_2', 'Visar Musliu', 'north_macedonia', 'DF', 2017, 2029, 73),
  p('fu_mkd_3', 'Gjoko Zajkov', 'north_macedonia', 'DF', 2016, 2028, 72),
  p('fu_mkd_4', 'Ezgjan Alioski', 'north_macedonia', 'DF', 2013, 2027, 74),
  p('fu_mkd_5', 'Stefan Ashkovski', 'north_macedonia', 'DF', 2015, 2027, 71),
  p('fu_mkd_6', 'Jani Atanasov', 'north_macedonia', 'MF', 2021, 2032, 73),
  p('fu_mkd_7', 'Isnik Alimi', 'north_macedonia', 'MF', 2023, 2030, 72),
  p('fu_mkd_8', 'Darko Churlinov', 'north_macedonia', 'FW', 2017, 2032, 73),
  p('fu_mkd_9', 'Aleksandar Trajkovski', 'north_macedonia', 'FW', 2011, 2027, 73),

  // === FINLAND (existing: Hrádecký, Pohjanpalo, Kamara, Antman) ===
  p('fu_fin_1', 'Jesse Joronen', 'finland', 'GK', 2013, 2028, 74),
  p('fu_fin_2', 'Robert Ivanov', 'finland', 'DF', 2019, 2029, 73),
  p('fu_fin_3', 'Arttu Hoskonen', 'finland', 'DF', 2022, 2031, 72),
  p('fu_fin_4', 'Jere Uronen', 'finland', 'DF', 2012, 2028, 74),
  p('fu_fin_5', 'Nikolai Alho', 'finland', 'DF', 2014, 2028, 72),
  p('fu_fin_6', 'Kaan Kairinen', 'finland', 'MF', 2019, 2032, 75),
  p('fu_fin_7', 'Rasmus Schüller', 'finland', 'MF', 2013, 2027, 73),
  p('fu_fin_8', 'Fredrik Jensen', 'finland', 'MF', 2017, 2029, 74),
  p('fu_fin_9', 'Teemu Pukki', 'finland', 'FW', 2009, 2026, 75),

  // === ISRAEL (existing: Gloukh, Solomon, Peretz, Khalaili) ===
  p('fu_isr_1', 'Omri Glazer', 'israel', 'GK', 2022, 2031, 76),
  p('fu_isr_2', 'Raz Shlomo', 'israel', 'DF', 2022, 2032, 74),
  p('fu_isr_3', 'Idan Nachmias', 'israel', 'DF', 2021, 2030, 73),
  p('fu_isr_4', 'Eli Dasa', 'israel', 'DF', 2015, 2028, 74),
  p('fu_isr_5', 'Dor Peretz', 'israel', 'MF', 2015, 2029, 75),
  p('fu_isr_6', 'Mohammad Abu Fani', 'israel', 'MF', 2020, 2031, 76),
  p('fu_isr_7', 'Neta Lavi', 'israel', 'MF', 2016, 2029, 74),
  p('fu_isr_8', 'Liel Abada', 'israel', 'FW', 2021, 2034, 76),
  p('fu_isr_9', 'Tai Baribo', 'israel', 'FW', 2022, 2031, 75),

  // === NORTHERN IRELAND (existing: Bradley, Ballard, S. Charles, D. Charles, Peacock-Farrell) ===
  p('fu_nir_1', 'Pierce Charles', 'n_ireland', 'GK', 2024, 2038, 74),
  p('fu_nir_2', 'Paddy McNair', 'n_ireland', 'DF', 2015, 2029, 75),
  p('fu_nir_3', 'Trai Hume', 'n_ireland', 'DF', 2022, 2035, 75),
  p('fu_nir_4', 'Ciaron Brown', 'n_ireland', 'DF', 2019, 2030, 73),
  p('fu_nir_5', 'George Saville', 'n_ireland', 'MF', 2017, 2028, 73),
  p('fu_nir_6', 'Isaac Price', 'n_ireland', 'MF', 2023, 2036, 75),
  p('fu_nir_7', 'Ali McCann', 'n_ireland', 'MF', 2020, 2033, 74),
  p('fu_nir_8', 'Paul Smyth', 'n_ireland', 'FW', 2018, 2029, 73),
  p('fu_nir_9', 'Josh Magennis', 'n_ireland', 'FW', 2010, 2026, 72),

  // === MONTENEGRO (existing: Jovetić, Krstović, Marušić, Savić) ===
  p('fu_mne_1', 'Milan Mijatović', 'montenegro', 'GK', 2015, 2026, 72),
  p('fu_mne_2', 'Igor Nikić', 'montenegro', 'GK', 2024, 2034, 71),
  p('fu_mne_3', 'Igor Vujačić', 'montenegro', 'DF', 2019, 2029, 73),
  p('fu_mne_4', 'Risto Radunović', 'montenegro', 'DF', 2018, 2028, 73),
  p('fu_mne_5', 'Marko Vešović', 'montenegro', 'DF', 2013, 2027, 73),
  p('fu_mne_6', 'Marko Janković', 'montenegro', 'MF', 2016, 2029, 73),
  p('fu_mne_7', 'Driton Camaj', 'montenegro', 'MF', 2022, 2031, 72),
  p('fu_mne_8', 'Vasilije Adžić', 'montenegro', 'MF', 2024, 2038, 74),
  p('fu_mne_9', 'Stefan Mugoša', 'montenegro', 'FW', 2015, 2028, 73),

  // === ARMENIA (existing: Spertsyan, Tiknizyan, Zelarayán) ===
  p('fu_arm_1', 'Ognjen Čančarević', 'armenia', 'GK', 2023, 2028, 72),
  p('fu_arm_2', 'Varazdat Haroyan', 'armenia', 'DF', 2011, 2027, 72),
  p('fu_arm_3', 'Georgi Harutyunyan', 'armenia', 'DF', 2023, 2036, 73),
  p('fu_arm_4', 'Kamo Hovhannisyan', 'armenia', 'DF', 2012, 2027, 71),
  p('fu_arm_5', 'Sergey Muradyan', 'armenia', 'DF', 2024, 2036, 71),
  p('fu_arm_6', 'Ugochukwu Iwu', 'armenia', 'MF', 2023, 2032, 73),
  p('fu_arm_7', 'Vahan Bichakhchyan', 'armenia', 'MF', 2020, 2032, 74),
  p('fu_arm_8', 'Tigran Barseghyan', 'armenia', 'FW', 2016, 2028, 74),
  p('fu_arm_9', 'Grant-Leon Ranos', 'armenia', 'FW', 2023, 2035, 73),

  // === BELARUS (existing: Lapoukhov, Polyakov, Ebong) ===
  p('fu_blr_1', 'Pavel Pavlyuchenko', 'belarus', 'GK', 2017, 2029, 71),
  p('fu_blr_2', 'Sergey Politevich', 'belarus', 'DF', 2014, 2027, 71),
  p('fu_blr_3', 'Zakhar Volkov', 'belarus', 'DF', 2019, 2029, 71),
  p('fu_blr_4', 'Kirill Pechenin', 'belarus', 'DF', 2019, 2030, 71),
  p('fu_blr_5', 'Sergey Karpovich', 'belarus', 'DF', 2020, 2029, 70),
  p('fu_blr_6', 'Evgeni Yablonski', 'belarus', 'MF', 2019, 2029, 71),
  p('fu_blr_7', 'Valery Gromyko', 'belarus', 'MF', 2019, 2030, 72),
  p('fu_blr_8', 'Nikita Korzun', 'belarus', 'MF', 2016, 2028, 71),
  p('fu_blr_9', 'German Barkovskiy', 'belarus', 'FW', 2024, 2034, 71),

  // === KOSOVO (existing: Muriqi, Zhegrova, Rrahmani, Murić, Vojvoda) ===
  p('fu_kos_1', 'Visar Bekaj', 'kosovo', 'GK', 2015, 2029, 71),
  p('fu_kos_2', 'Fidan Aliti', 'kosovo', 'DF', 2017, 2028, 73),
  p('fu_kos_3', 'Lumbardh Dellova', 'kosovo', 'DF', 2022, 2032, 74),
  p('fu_kos_4', 'Leart Paqarada', 'kosovo', 'DF', 2014, 2028, 74),
  p('fu_kos_5', 'Elvis Rexhbeçaj', 'kosovo', 'MF', 2024, 2031, 76),
  p('fu_kos_6', 'Valon Berisha', 'kosovo', 'MF', 2016, 2027, 74),
  p('fu_kos_7', 'Florent Muslija', 'kosovo', 'MF', 2019, 2031, 75),
  p('fu_kos_8', 'Milot Rashica', 'kosovo', 'FW', 2016, 2029, 77),
  p('fu_kos_9', 'Albion Rrahmani', 'kosovo', 'FW', 2023, 2034, 75),

  // === KAZAKHSTAN (existing: Zaynutdinov, Alip, Samorodov, Shatskiy) ===
  p('fu_kaz_1', 'Stas Pokatilov', 'kazakhstan', 'GK', 2015, 2027, 70),
  p('fu_kaz_2', 'Aleksandr Marochkin', 'kazakhstan', 'DF', 2019, 2028, 70),
  p('fu_kaz_3', 'Yan Vorogovskiy', 'kazakhstan', 'DF', 2017, 2029, 71),
  p('fu_kaz_4', 'Marat Bystrov', 'kazakhstan', 'DF', 2020, 2028, 70),
  p('fu_kaz_5', 'Askhat Tagybergen', 'kazakhstan', 'MF', 2014, 2027, 72),
  p('fu_kaz_6', 'Ramazan Orazov', 'kazakhstan', 'MF', 2021, 2031, 72),
  p('fu_kaz_7', 'Islam Chesnokov', 'kazakhstan', 'MF', 2023, 2033, 72),
  p('fu_kaz_8', 'Abat Aymbetov', 'kazakhstan', 'FW', 2019, 2028, 72),

  // === LUXEMBOURG (existing: Barreiro, G. Rodrigues, Sinani, Moris) ===
  p('fu_lux_1', 'Tiago Pereira Cardoso', 'luxembourg', 'GK', 2023, 2038, 70),
  p('fu_lux_2', 'Maxime Chanot', 'luxembourg', 'DF', 2013, 2026, 72),
  p('fu_lux_3', 'Dirk Carlson', 'luxembourg', 'DF', 2018, 2030, 71),
  p('fu_lux_4', 'Laurent Jans', 'luxembourg', 'DF', 2012, 2027, 72),
  p('fu_lux_5', 'Mica Pinto', 'luxembourg', 'DF', 2020, 2029, 72),
  p('fu_lux_6', 'Christopher Martins', 'luxembourg', 'MF', 2014, 2030, 74),
  p('fu_lux_7', 'Mathias Olesen', 'luxembourg', 'MF', 2021, 2033, 72),
  p('fu_lux_8', 'Sebastien Thill', 'luxembourg', 'MF', 2015, 2028, 72),
  p('fu_lux_9', 'Yvandro Borges Sanches', 'luxembourg', 'FW', 2021, 2036, 72),

  // === AZERBAIJAN (existing: Mahmudov, Emreli, Dadashov, Bayramov) ===
  p('fu_aze_1', 'Shahrudin Mahammadaliyev', 'azerbaijan', 'GK', 2020, 2028, 70),
  p('fu_aze_2', 'Badavi Huseynov', 'azerbaijan', 'DF', 2013, 2027, 70),
  p('fu_aze_3', 'Bahlul Mustafazade', 'azerbaijan', 'DF', 2019, 2030, 71),
  p('fu_aze_4', 'Elvin Cafarquliyev', 'azerbaijan', 'DF', 2021, 2033, 72),
  p('fu_aze_5', 'Abbas Huseynov', 'azerbaijan', 'DF', 2018, 2028, 70),
  p('fu_aze_6', 'Coşqun Diniyev', 'azerbaijan', 'MF', 2015, 2028, 70),
  p('fu_aze_7', 'Aleksey Isayev', 'azerbaijan', 'MF', 2021, 2029, 71),
  p('fu_aze_8', 'Ozan Kökçü', 'azerbaijan', 'MF', 2022, 2031, 71),
  p('fu_aze_9', 'Ramil Sheydayev', 'azerbaijan', 'FW', 2016, 2029, 72),

  // === ESTONIA (existing: Hein, Mets, Käit) ===
  p('fu_est_1', 'Matvei Igonen', 'estonia', 'GK', 2017, 2029, 68),
  p('fu_est_2', 'Joonas Tamm', 'estonia', 'DF', 2011, 2027, 70),
  p('fu_est_3', 'Maksim Paskotši', 'estonia', 'DF', 2021, 2035, 71),
  p('fu_est_4', 'Märten Kuusk', 'estonia', 'DF', 2019, 2029, 69),
  p('fu_est_5', 'Rasmus Peetson', 'estonia', 'DF', 2019, 2028, 68),
  p('fu_est_6', 'Vlasiy Sinyavskiy', 'estonia', 'MF', 2019, 2030, 70),
  p('fu_est_7', 'Markus Poom', 'estonia', 'MF', 2019, 2031, 69),
  p('fu_est_8', 'Rocco Robert Shein', 'estonia', 'MF', 2022, 2035, 70),
  p('fu_est_9', 'Henri Anier', 'estonia', 'FW', 2011, 2027, 70),

  // === CYPRUS (existing: Pittas, Kastanos, Laifis) ===
  p('fu_cyp_1', 'Joel Mall', 'cyprus', 'GK', 2023, 2029, 70),
  p('fu_cyp_2', 'Alex Gogić', 'cyprus', 'DF', 2021, 2029, 71),
  p('fu_cyp_3', 'Nikolas Ioannou', 'cyprus', 'DF', 2017, 2029, 72),
  p('fu_cyp_4', 'Andreas Karo', 'cyprus', 'DF', 2019, 2029, 70),
  p('fu_cyp_5', 'Stelios Andreou', 'cyprus', 'DF', 2021, 2034, 71),
  p('fu_cyp_6', 'Charalampos Charalampous', 'cyprus', 'MF', 2022, 2034, 70),
  p('fu_cyp_7', 'Ioannis Kousoulos', 'cyprus', 'MF', 2018, 2029, 70),
  p('fu_cyp_8', 'Loizos Loizou', 'cyprus', 'FW', 2020, 2035, 72),
  p('fu_cyp_9', 'Andronikos Kakoullis', 'cyprus', 'FW', 2020, 2033, 71),

  // === FAROE ISLANDS (existing: Reynatrøð, Vatnhamar, Joensen, Færø, Olsen, Edmundsson) ===
  p('fu_fro_1', 'Mattias Lamhauge', 'faroe_islands', 'GK', 2022, 2032, 65),
  p('fu_fro_2', 'Gunnar Vatnhamar', 'faroe_islands', 'DF', 2018, 2029, 67),
  p('fu_fro_3', 'Viljormur Davidsen', 'faroe_islands', 'DF', 2013, 2027, 67),
  p('fu_fro_4', 'Andrias Edmundsson', 'faroe_islands', 'DF', 2022, 2033, 66),
  p('fu_fro_5', 'Jóannes Bjartalíð', 'faroe_islands', 'MF', 2019, 2029, 67),
  p('fu_fro_6', 'Adrian Justinussen', 'faroe_islands', 'FW', 2022, 2031, 66),

  // === LITHUANIA (existing: Gineitis, Kučys, Černych) ===
  p('fu_ltu_1', 'Edvinas Gertmonas', 'lithuania', 'GK', 2015, 2029, 70),
  p('fu_ltu_2', 'Edvinas Girdvainis', 'lithuania', 'DF', 2016, 2027, 68),
  p('fu_ltu_3', 'Kipras Kažukolovas', 'lithuania', 'DF', 2023, 2033, 69),
  p('fu_ltu_4', 'Pijus Širvys', 'lithuania', 'DF', 2022, 2031, 69),
  p('fu_ltu_5', 'Artemijus Tutyškinas', 'lithuania', 'DF', 2021, 2035, 69),
  p('fu_ltu_6', 'Justas Lasickas', 'lithuania', 'MF', 2018, 2030, 70),
  p('fu_ltu_7', 'Modestas Vorobjovas', 'lithuania', 'MF', 2018, 2028, 69),
  p('fu_ltu_8', 'Paulius Golubickas', 'lithuania', 'MF', 2019, 2031, 70),
  p('fu_ltu_9', 'Gytis Paulauskas', 'lithuania', 'FW', 2020, 2032, 69),

  // === MOLDOVA (existing: Nicolaescu, Reabciuk, Rață) ===
  p('fu_mda_1', 'Dorian Railean', 'moldova', 'GK', 2019, 2029, 68),
  p('fu_mda_2', 'Veaceslav Posmac', 'moldova', 'DF', 2013, 2026, 68),
  p('fu_mda_3', 'Artur Crăciun', 'moldova', 'DF', 2019, 2030, 69),
  p('fu_mda_4', 'Vladislav Baboglo', 'moldova', 'DF', 2023, 2032, 70),
  p('fu_mda_5', 'Ioan-Călin Revenco', 'moldova', 'DF', 2021, 2033, 68),
  p('fu_mda_6', 'Artur Ioniță', 'moldova', 'MF', 2009, 2026, 70),
  p('fu_mda_7', 'Mihail Caimacov', 'moldova', 'MF', 2020, 2031, 70),
  p('fu_mda_8', 'Nichita Moțpan', 'moldova', 'MF', 2022, 2033, 68),
  p('fu_mda_9', 'Vitalie Damașcan', 'moldova', 'FW', 2018, 2030, 70),

  // === MALTA (existing: Bonello, Borg, Mbong, Guillaumier, Teuma) ===
  p('fu_mlt_1', 'Matthew Grech', 'malta', 'GK', 2024, 2031, 64),
  p('fu_mlt_2', 'Zach Muscat', 'malta', 'DF', 2014, 2027, 67),
  p('fu_mlt_3', 'Enrico Pepe', 'malta', 'DF', 2020, 2027, 66),
  p('fu_mlt_4', 'Ryan Camenzuli', 'malta', 'DF', 2015, 2028, 66),
  p('fu_mlt_5', 'Yannick Yankam', 'malta', 'MF', 2023, 2032, 66),
  p('fu_mlt_6', 'Paul Mbong', 'malta', 'FW', 2020, 2033, 66),
  p('fu_mlt_7', 'Luke Montebello', 'malta', 'FW', 2017, 2028, 65),

  // === ANDORRA (existing: Iker Álvarez, Llovera, Vales, Berto Rosas) ===
  p('fu_and_1', 'Josep Gómes', 'andorra', 'GK', 2006, 2026, 63),
  p('fu_and_2', 'Christian García', 'andorra', 'DF', 2020, 2031, 63),
  p('fu_and_3', 'Joan Cervós', 'andorra', 'DF', 2018, 2030, 64),
  p('fu_and_4', 'Moisés San Nicolás', 'andorra', 'DF', 2012, 2027, 63),
  p('fu_and_5', 'Márcio Vieira', 'andorra', 'MF', 2005, 2026, 63),
  p('fu_and_6', 'Marc Rebés', 'andorra', 'MF', 2015, 2028, 63),
  p('fu_and_8', 'Cucu', 'andorra', 'FW', 2018, 2031, 63),

  // === LIECHTENSTEIN (existing: Büchel, Hasler, Sele, Wolfinger) ===
  p('fu_lie_1', 'Justin Ospelt', 'liechtenstein', 'GK', 2020, 2032, 62),
  p('fu_lie_2', 'Jens Hofer', 'liechtenstein', 'DF', 2018, 2030, 62),
  p('fu_lie_3', 'Maximilian Göppel', 'liechtenstein', 'DF', 2016, 2029, 63),
  p('fu_lie_4', 'Andreas Malin', 'liechtenstein', 'DF', 2016, 2028, 62),
  p('fu_lie_5', 'Lars Traber', 'liechtenstein', 'DF', 2022, 2032, 62),
  p('fu_lie_6', 'Marcel Büchel', 'liechtenstein', 'MF', 2015, 2027, 65),
  p('fu_lie_7', 'Simon Lüchinger', 'liechtenstein', 'MF', 2021, 2034, 62),
  p('fu_lie_8', 'Dennis Salanović', 'liechtenstein', 'FW', 2014, 2028, 65),

  // === GIBRALTAR (existing: Banda, Walker, Annesley, De Barr) ===
  p('fu_gib_1', 'Dayle Coleing', 'gibraltar', 'GK', 2019, 2029, 61),
  p('fu_gib_2', 'Jayce Olivero', 'gibraltar', 'DF', 2016, 2029, 62),
  p('fu_gib_3', 'Bernardo Lopes', 'gibraltar', 'DF', 2022, 2029, 63),
  p('fu_gib_4', 'Ethan Jolley', 'gibraltar', 'DF', 2019, 2029, 61),
  p('fu_gib_5', 'Jack Sergeant', 'gibraltar', 'DF', 2013, 2028, 61),
  p('fu_gib_6', 'Graeme Torrilla', 'gibraltar', 'MF', 2020, 2029, 62),
  p('fu_gib_7', 'Dan Bent', 'gibraltar', 'MF', 2024, 2031, 63),
  p('fu_gib_8', 'James Scanlon', 'gibraltar', 'FW', 2024, 2038, 65),

  // === SAN MARINO (existing: Colombo, Rossi, Golinucci, Berardi, Nanni) ===
  p('fu_smr_1', 'Matteo Zavoli', 'san_marino', 'GK', 2022, 2030, 58),
  p('fu_smr_2', 'Michele Cevoli', 'san_marino', 'DF', 2017, 2029, 59),
  p('fu_smr_3', 'Tommaso Benvenuti', 'san_marino', 'DF', 2024, 2037, 60),
  p('fu_smr_4', 'Alessandro Tosi', 'san_marino', 'DF', 2022, 2033, 59),
  p('fu_smr_5', 'Lorenzo Lazzari', 'san_marino', 'MF', 2022, 2034, 61),
  p('fu_smr_6', 'Matteo Vitaioli', 'san_marino', 'MF', 2007, 2026, 59),
  p('fu_smr_7', 'Nicko Sensoli', 'san_marino', 'FW', 2024, 2037, 61),
];
