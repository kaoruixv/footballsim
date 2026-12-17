import { HistoricalPlayer, PlayerPosition } from '../types';

function p(
  id: string,
  name: string,
  nationId: string,
  position: PlayerPosition,
  eraStart: number,
  eraEnd: number,
  rating: number,
  isLegend = true
): HistoricalPlayer {
  return { id, name, nationId, position, eraStart, eraEnd, rating, isLegend };
}

export const EXTRA_HISTORICAL_PLAYERS: HistoricalPlayer[] = [
  // === ALBANIA ===
  p('alb_strakosha', 'Thomas Strakosha', 'albania', 'GK', 2017, 2031, 79),
  p('alb_berisha_et', 'Etrit Berisha', 'albania', 'GK', 2012, 2025, 76),
  p('alb_djimsiti', 'Berat Djimsiti', 'albania', 'DF', 2015, 2028, 82),
  p('alb_hysaj', 'Elseid Hysaj', 'albania', 'DF', 2013, 2028, 78),
  p('alb_mitaj', 'Mario Mitaj', 'albania', 'DF', 2021, 2034, 78),
  p('alb_ismajli', 'Ardian Ismajli', 'albania', 'DF', 2018, 2030, 79),
  p('alb_kumbulla', 'Marash Kumbulla', 'albania', 'DF', 2019, 2031, 78),
  p('alb_asllani', 'Kristjan Asllani', 'albania', 'MF', 2022, 2034, 81),
  p('alb_ramadani', 'Ylber Ramadani', 'albania', 'MF', 2018, 2029, 78),
  p('alb_bajrami', 'Nedim Bajrami', 'albania', 'MF', 2021, 2031, 79),
  p('alb_laci', 'Qazim Laçi', 'albania', 'MF', 2020, 2030, 77),
  p('alb_broja', 'Armando Broja', 'albania', 'FW', 2020, 2033, 81),
  p('alb_manaj', 'Rey Manaj', 'albania', 'FW', 2015, 2029, 78),
  p('alb_asani', 'Jasir Asani', 'albania', 'FW', 2023, 2030, 77),
  p('alb_seferi', 'Taulant Seferi', 'albania', 'FW', 2019, 2029, 76),
  p('alb_cana', 'Lorik Cana', 'albania', 'DF', 2003, 2016, 84),
  p('alb_tare', 'Igli Tare', 'albania', 'FW', 1997, 2007, 81),

  // === LATVIA ===
  p('lva_matrevics', 'Rihards Matrevics', 'latvia', 'GK', 2022, 2031, 72),
  p('lva_ozols', 'Roberts Ozols', 'latvia', 'GK', 2020, 2027, 71),
  p('lva_tobers', 'Kristers Tobers', 'latvia', 'DF', 2019, 2031, 74),
  p('lva_ciganiks', 'Andrejs Cigaņiks', 'latvia', 'DF', 2018, 2030, 73),
  p('lva_savalnieks', 'Roberts Savaļnieks', 'latvia', 'DF', 2016, 2028, 72),
  p('lva_balodis', 'Daniels Balodis', 'latvia', 'DF', 2022, 2032, 72),
  p('lva_ikaunieks', 'Jānis Ikaunieks', 'latvia', 'MF', 2014, 2028, 75),
  p('lva_saveljevs', 'Aleksejs Saveļjevs', 'latvia', 'MF', 2020, 2030, 72),
  p('lva_zelenkovs', 'Dmitrijs Zelenkovs', 'latvia', 'MF', 2023, 2033, 72),
  p('lva_gutkovskis', 'Vladislavs Gutkovskis', 'latvia', 'FW', 2016, 2029, 75),
  p('lva_uldrikis', 'Roberts Uldriķis', 'latvia', 'FW', 2017, 2030, 74),
  p('lva_sits', 'Dario Šits', 'latvia', 'FW', 2024, 2035, 73),
  p('lva_verpakovskis', 'Māris Verpakovskis', 'latvia', 'FW', 1999, 2014, 83),

  // === MISSING / EXPANDED UEFA ===
  p('cze_schick', 'Patrik Schick', 'czechia', 'FW', 2016, 2030, 86),
  p('cze_soucek', 'Tomáš Souček', 'czechia', 'MF', 2016, 2029, 85),
  p('cze_coufal', 'Vladimír Coufal', 'czechia', 'DF', 2017, 2027, 81),
  p('cze_hlousek_ex', 'Adam Hložek', 'czechia', 'FW', 2020, 2034, 82),
  p('cze_stanek', 'Jindřich Staněk', 'czechia', 'GK', 2021, 2030, 80),

  p('gre_vlachodimos', 'Odysseas Vlachodimos', 'greece', 'GK', 2018, 2029, 81),
  p('gre_tsimikas', 'Kostas Tsimikas', 'greece', 'DF', 2018, 2030, 82),
  p('gre_mavropanos', 'Konstantinos Mavropanos', 'greece', 'DF', 2021, 2031, 82),
  p('gre_pavlidis', 'Vangelis Pavlidis', 'greece', 'FW', 2019, 2031, 84),
  p('gre_tzolis', 'Christos Tzolis', 'greece', 'FW', 2020, 2034, 82),
  p('gre_bakasetas', 'Anastasios Bakasetas', 'greece', 'MF', 2016, 2028, 81),

  p('rou_dragusin', 'Radu Drăgușin', 'romania', 'DF', 2022, 2034, 82),
  p('rou_stanciu', 'Nicolae Stanciu', 'romania', 'MF', 2016, 2028, 81),
  p('rou_man', 'Dennis Man', 'romania', 'FW', 2018, 2030, 82),
  p('rou_marin', 'Răzvan Marin', 'romania', 'MF', 2016, 2029, 80),
  p('rou_nita', 'Florin Niță', 'romania', 'GK', 2017, 2027, 79),

  p('irl_kelleher', 'Caoimhín Kelleher', 'ireland', 'GK', 2021, 2033, 82),
  p('irl_collins', 'Nathan Collins', 'ireland', 'DF', 2021, 2033, 81),
  p('irl_ferguson', 'Evan Ferguson', 'ireland', 'FW', 2022, 2036, 82),
  p('irl_cullen', 'Josh Cullen', 'ireland', 'MF', 2019, 2029, 78),
  p('irl_parrott', 'Troy Parrott', 'ireland', 'FW', 2019, 2033, 79),

  p('nir_bradley', 'Conor Bradley', 'n_ireland', 'DF', 2021, 2035, 81),
  p('nir_ballard', 'Daniel Ballard', 'n_ireland', 'DF', 2020, 2031, 78),
  p('nir_charles_s', 'Shea Charles', 'n_ireland', 'MF', 2022, 2035, 78),
  p('nir_charles_d', 'Dion Charles', 'n_ireland', 'FW', 2021, 2029, 76),
  p('nir_peacock', 'Bailey Peacock-Farrell', 'n_ireland', 'GK', 2018, 2029, 76),

  p('isl_gudmundsson', 'Albert Guðmundsson', 'iceland', 'FW', 2017, 2030, 82),
  p('isl_oskarsson', 'Orri Óskarsson', 'iceland', 'FW', 2023, 2036, 79),
  p('isl_haraldsson', 'Hákon Arnar Haraldsson', 'iceland', 'MF', 2022, 2035, 79),
  p('isl_ingason', 'Sverrir Ingi Ingason', 'iceland', 'DF', 2014, 2027, 78),
  p('isl_valdimarsson', 'Hákon Valdimarsson', 'iceland', 'GK', 2022, 2034, 78),

  p('bul_despodov', 'Kiril Despodov', 'bulgaria', 'FW', 2018, 2029, 79),
  p('bul_gruev', 'Ilia Gruev', 'bulgaria', 'MF', 2022, 2033, 78),
  p('bul_atanasov', 'Valentin Antov', 'bulgaria', 'DF', 2019, 2031, 76),
  p('bul_mitov', 'Dimitar Mitov', 'bulgaria', 'GK', 2023, 2032, 76),

  p('mkd_elmas', 'Elif Elmas', 'north_macedonia', 'MF', 2017, 2031, 82),
  p('mkd_miovski', 'Bojan Miovski', 'north_macedonia', 'FW', 2021, 2031, 79),
  p('mkd_bardhi', 'Enis Bardhi', 'north_macedonia', 'MF', 2015, 2028, 79),
  p('mkd_dimitrievski', 'Stole Dimitrievski', 'north_macedonia', 'GK', 2015, 2028, 79),

  p('fin_hradecky', 'Lukáš Hrádecký', 'finland', 'GK', 2010, 2027, 83),
  p('fin_pohjanpalo', 'Joel Pohjanpalo', 'finland', 'FW', 2012, 2028, 80),
  p('fin_kamara', 'Glen Kamara', 'finland', 'MF', 2017, 2029, 79),
  p('fin_antman', 'Oliver Antman', 'finland', 'FW', 2022, 2034, 78),

  p('isr_gloukh', 'Oscar Gloukh', 'israel', 'MF', 2022, 2036, 82),
  p('isr_solomon', 'Manor Solomon', 'israel', 'FW', 2018, 2031, 81),
  p('isr_peretz_d', 'Daniel Peretz', 'israel', 'GK', 2022, 2033, 80),
  p('isr_khalaili', 'Anan Khalaili', 'israel', 'FW', 2023, 2036, 78),
  p('isr_benayoun', 'Yossi Benayoun', 'israel', 'MF', 1998, 2017, 85),

  p('mne_jovetic', 'Stevan Jovetić', 'montenegro', 'FW', 2007, 2026, 82),
  p('mne_krstovic', 'Nikola Krstović', 'montenegro', 'FW', 2022, 2033, 80),
  p('mne_marusic', 'Adam Marušić', 'montenegro', 'DF', 2015, 2028, 80),
  p('mne_savic', 'Stefan Savić', 'montenegro', 'DF', 2010, 2026, 83),

  p('arm_spertsyan', 'Eduard Spertsyan', 'armenia', 'MF', 2021, 2033, 81),
  p('arm_tiknizyan', 'Nair Tiknizyan', 'armenia', 'DF', 2023, 2032, 78),
  p('arm_zelarayan', 'Lucas Zelarayán', 'armenia', 'MF', 2021, 2028, 79),
  p('arm_mkhitaryan', 'Henrikh Mkhitaryan', 'armenia', 'MF', 2007, 2022, 87),

  p('blr_lapoukhov', 'Fedor Lapoukhov', 'belarus', 'GK', 2024, 2035, 74),
  p('blr_polyakov', 'Denis Polyakov', 'belarus', 'DF', 2010, 2026, 73),
  p('blr_ebong', 'Max Ebong', 'belarus', 'MF', 2019, 2031, 75),
  p('blr_hleb', 'Alexander Hleb', 'belarus', 'MF', 2001, 2019, 86),

  p('kos_muriqi', 'Vedat Muriqi', 'kosovo', 'FW', 2016, 2028, 82),
  p('kos_zhegrova', 'Edon Zhegrova', 'kosovo', 'FW', 2018, 2031, 83),
  p('kos_rrahmani', 'Amir Rrahmani', 'kosovo', 'DF', 2016, 2028, 82),
  p('kos_muric', 'Arijanet Murić', 'kosovo', 'GK', 2018, 2030, 79),
  p('kos_vojvoda', 'Mërgim Vojvoda', 'kosovo', 'DF', 2017, 2029, 78),

  p('kaz_zaynutdinov', 'Baktiyar Zaynutdinov', 'kazakhstan', 'MF', 2018, 2030, 78),
  p('kaz_alip', 'Nuraly Alip', 'kazakhstan', 'DF', 2018, 2031, 77),
  p('kaz_samorodov', 'Maxim Samorodov', 'kazakhstan', 'FW', 2021, 2033, 76),
  p('kaz_shatskiy', 'Igor Shatskiy', 'kazakhstan', 'GK', 2019, 2028, 75),

  p('lux_barreiro', 'Leandro Barreiro', 'luxembourg', 'MF', 2018, 2031, 79),
  p('lux_rodrigues', 'Gerson Rodrigues', 'luxembourg', 'FW', 2017, 2028, 76),
  p('lux_sinani', 'Danel Sinani', 'luxembourg', 'FW', 2017, 2029, 76),
  p('lux_moris', 'Anthony Moris', 'luxembourg', 'GK', 2014, 2027, 76),

  p('aze_mahmudov', 'Emin Mahmudov', 'azerbaijan', 'MF', 2016, 2027, 75),
  p('aze_emreli', 'Mahir Emreli', 'azerbaijan', 'FW', 2017, 2029, 76),
  p('aze_dadashov', 'Renat Dadashov', 'azerbaijan', 'FW', 2017, 2030, 75),
  p('aze_bayramov', 'Toral Bayramov', 'azerbaijan', 'DF', 2021, 2032, 75),

  p('est_hein', 'Karl Hein', 'estonia', 'GK', 2020, 2034, 78),
  p('est_mets', 'Karol Mets', 'estonia', 'DF', 2013, 2027, 76),
  p('est_kait', 'Mattias Käit', 'estonia', 'MF', 2016, 2029, 75),
  p('est_poom', 'Mart Poom', 'estonia', 'GK', 1992, 2009, 82),

  p('cyp_pittas', 'Ioannis Pittas', 'cyprus', 'FW', 2019, 2029, 76),
  p('cyp_kastanos', 'Grigoris Kastanos', 'cyprus', 'MF', 2015, 2029, 76),
  p('cyp_laifis', 'Konstantinos Laifis', 'cyprus', 'DF', 2014, 2027, 75),

  p('ltu_gineitis', 'Gvidas Gineitis', 'lithuania', 'MF', 2022, 2036, 77),
  p('ltu_kucys', 'Armandas Kučys', 'lithuania', 'FW', 2021, 2034, 74),
  p('ltu_cernych', 'Fedor Černych', 'lithuania', 'FW', 2012, 2026, 74),

  p('mda_nicolaescu', 'Ion Nicolaescu', 'moldova', 'FW', 2018, 2030, 76),
  p('mda_reabciuk', 'Oleg Reabciuk', 'moldova', 'DF', 2018, 2030, 77),
  p('mda_rata', 'Vadim Rață', 'moldova', 'MF', 2015, 2027, 74),

  p('bih_demirovic', 'Ermedin Demirović', 'bosnia', 'FW', 2021, 2032, 83),
  p('bih_dedic', 'Amar Dedić', 'bosnia', 'DF', 2022, 2034, 81),
  p('bih_kolasinac', 'Sead Kolašinac', 'bosnia', 'DF', 2013, 2027, 81),

  p('svn_bijol', 'Jaka Bijol', 'slovenia', 'DF', 2018, 2031, 82),
  p('svn_karnicnik', 'Žan Karničnik', 'slovenia', 'DF', 2021, 2029, 78),

  p('svk_lobotka', 'Stanislav Lobotka', 'slovakia', 'MF', 2016, 2028, 85),
  p('svk_hancko', 'Dávid Hancko', 'slovakia', 'DF', 2018, 2030, 84),
  p('svk_dubravka', 'Martin Dúbravka', 'slovakia', 'GK', 2014, 2026, 80),

  p('geo_mamardashvili', 'Giorgi Mamardashvili', 'georgia', 'GK', 2021, 2034, 86),
  p('geo_mikautadze', 'Georges Mikautadze', 'georgia', 'FW', 2021, 2032, 82),
  p('geo_chakvetadze', 'Giorgi Chakvetadze', 'georgia', 'MF', 2018, 2031, 80),

  p('rus_golovin', 'Aleksandr Golovin', 'russia', 'MF', 2015, 2028, 84),
  p('rus_safonov', 'Matvey Safonov', 'russia', 'GK', 2021, 2031, 82),
  p('rus_miranchuk', 'Aleksei Miranchuk', 'russia', 'MF', 2015, 2027, 81),

  p('wal_johnson', 'Brennan Johnson', 'wales', 'FW', 2020, 2033, 82),
  p('wal_james_ex', 'Daniel James', 'wales', 'FW', 2018, 2030, 80),
  p('wal_rodon', 'Joe Rodon', 'wales', 'DF', 2019, 2030, 80),

  p('hun_sallai', 'Roland Sallai', 'hungary', 'FW', 2016, 2029, 81),
  p('hun_kerkez', 'Milos Kerkez', 'hungary', 'DF', 2022, 2035, 82),
  p('hun_orban', 'Willi Orbán', 'hungary', 'DF', 2018, 2027, 82),

  p('tur_yildiz', 'Kenan Yıldız', 'turkey', 'FW', 2023, 2037, 85),
  p('tur_kadioglu', 'Ferdi Kadıoğlu', 'turkey', 'DF', 2022, 2032, 83),
  p('tur_kokcu', 'Orkun Kökçü', 'turkey', 'MF', 2020, 2032, 83),

  p('sui_akanji', 'Manuel Akanji', 'switzerland', 'DF', 2017, 2028, 86),
  p('sui_kobel', 'Gregor Kobel', 'switzerland', 'GK', 2021, 2032, 86),
  p('sui_embolo', 'Breel Embolo', 'switzerland', 'FW', 2015, 2029, 82),

  p('den_hojlund', 'Rasmus Højlund', 'denmark', 'FW', 2022, 2035, 84),
  p('den_christensen', 'Andreas Christensen', 'denmark', 'DF', 2015, 2028, 84),
  p('den_hjulmand', 'Morten Hjulmand', 'denmark', 'MF', 2023, 2032, 83),

  p('aut_sabitzer', 'Marcel Sabitzer', 'austria', 'MF', 2012, 2027, 85),
  p('aut_laimer', 'Konrad Laimer', 'austria', 'MF', 2019, 2029, 84),
  p('aut_baumgartner', 'Christoph Baumgartner', 'austria', 'MF', 2020, 2031, 82),

  p('ukr_dovbyk', 'Artem Dovbyk', 'ukraine', 'FW', 2021, 2031, 84),
  p('ukr_sudakov', 'Heorhiy Sudakov', 'ukraine', 'MF', 2021, 2034, 83),
  p('ukr_zabarnyi', 'Illia Zabarnyi', 'ukraine', 'DF', 2020, 2034, 83),

  p('pol_zielinski', 'Piotr Zieliński', 'poland', 'MF', 2013, 2027, 84),
  p('pol_szczesny', 'Wojciech Szczęsny', 'poland', 'GK', 2009, 2025, 86),
  p('pol_kiwior', 'Jakub Kiwior', 'poland', 'DF', 2022, 2033, 81),

  p('srb_mitrovic', 'Aleksandar Mitrović', 'serbia', 'FW', 2013, 2027, 85),
  p('srb_milenkovic', 'Nikola Milenković', 'serbia', 'DF', 2018, 2030, 82),
  p('srb_pavlovic', 'Strahinja Pavlović', 'serbia', 'DF', 2020, 2033, 82),

  p('swe_gyokeres', 'Viktor Gyökeres', 'sweden', 'FW', 2019, 2031, 87),
  p('swe_kulusevski', 'Dejan Kulusevski', 'sweden', 'MF', 2019, 2032, 85),
  p('swe_elanga', 'Anthony Elanga', 'sweden', 'FW', 2022, 2034, 81),

  p('nor_sorloth', 'Alexander Sørloth', 'norway', 'FW', 2016, 2028, 84),
  p('nor_nusa', 'Antonio Nusa', 'norway', 'FW', 2023, 2037, 82),

  // === CONMEBOL & OFC ===
  p('par_almiron', 'Miguel Almirón', 'paraguay', 'MF', 2015, 2027, 81),
  p('par_gomez_ex', 'Gustavo Gómez', 'paraguay', 'DF', 2013, 2026, 82),
  p('par_enciso', 'Julio Enciso', 'paraguay', 'FW', 2021, 2035, 82),
  p('par_sanabria', 'Antonio Sanabria', 'paraguay', 'FW', 2013, 2027, 80),

  p('ven_rondon', 'Salomón Rondón', 'venezuela', 'FW', 2008, 2026, 82),
  p('ven_soteldo', 'Yeferson Soteldo', 'venezuela', 'FW', 2016, 2028, 80),
  p('ven_herrera', 'Yangel Herrera', 'venezuela', 'MF', 2016, 2029, 82),
  p('ven_aramburu', 'Jon Aramburu', 'venezuela', 'DF', 2023, 2034, 79),

  p('per_lapadula', 'Gianluca Lapadula', 'peru', 'FW', 2020, 2026, 80),
  p('per_carrillo', 'André Carrillo', 'peru', 'FW', 2011, 2026, 80),
  p('per_tapia', 'Renato Tapia', 'peru', 'MF', 2015, 2027, 80),

  p('bol_terceros', 'Miguel Terceros', 'bolivia', 'MF', 2022, 2036, 76),
  p('bol_moreno', 'Marcelo Martins Moreno', 'bolivia', 'FW', 2007, 2024, 80),
  p('bol_viscarra', 'Guillermo Viscarra', 'bolivia', 'GK', 2016, 2027, 76),

  p('ecu_hincapie', 'Piero Hincapié', 'ecuador', 'DF', 2021, 2034, 85),
  p('ecu_pacho', 'Willian Pacho', 'ecuador', 'DF', 2023, 2034, 85),
  p('ecu_plata', 'Gonzalo Plata', 'ecuador', 'FW', 2019, 2032, 80),

  p('nzl_cacace', 'Liberato Cacace', 'new_zealand', 'DF', 2018, 2032, 77),
  p('nzl_singh', 'Sarpreet Singh', 'new_zealand', 'MF', 2018, 2031, 76),
  p('fij_krishna', 'Roy Krishna', 'fiji', 'FW', 2007, 2026, 75),
  p('fij_wasabala', 'Setareki Hughes', 'fiji', 'MF', 2017, 2028, 70),
  p('tah_tehause', 'Teaonui Tehau', 'tahiti', 'FW', 2011, 2026, 72),
  p('ncl_kai', 'Bertrand Kaï', 'new_caledonia', 'FW', 2008, 2024, 71),
  p('sol_lealafa', "Micah Lea'alafa", 'solomon_islands', 'MF', 2016, 2027, 70),

  // === KEY CAF ===
  p('civ_kesie', 'Franck Kessié', 'ivory_coast', 'MF', 2014, 2028, 84),
  p('civ_adingra', 'Simon Adingra', 'ivory_coast', 'FW', 2023, 2034, 82),
  p('civ_haller', 'Sébastien Haller', 'ivory_coast', 'FW', 2020, 2028, 83),
  p('civ_ndicka', 'Evan Ndicka', 'ivory_coast', 'DF', 2023, 2033, 83),

  p('cmr_onana', 'André Onana', 'cameroon', 'GK', 2016, 2029, 85),
  p('cmr_mbeumo', 'Bryan Mbeumo', 'cameroon', 'FW', 2022, 2032, 85),
  p('cmr_baleba', 'Carlos Baleba', 'cameroon', 'MF', 2024, 2036, 83),
  p('cmr_anguissa', 'André-Frank Zambo Anguissa', 'cameroon', 'MF', 2017, 2028, 84),

  p('gha_kudus', 'Mohammed Kudus', 'ghana', 'MF', 2019, 2032, 86),
  p('gha_partey', 'Thomas Partey', 'ghana', 'MF', 2016, 2027, 84),
  p('gha_semenyo', 'Antoine Semenyo', 'ghana', 'FW', 2022, 2033, 82),
  p('gha_salisu', 'Mohammed Salisu', 'ghana', 'DF', 2022, 2031, 80),

  p('tun_skhiri', 'Ellyes Skhiri', 'tunisia', 'MF', 2018, 2028, 82),
  p('tun_talbi', 'Montassar Talbi', 'tunisia', 'DF', 2021, 2030, 80),
  p('tun_msakni', 'Youssef Msakni', 'tunisia', 'FW', 2010, 2026, 80),

  p('mli_bissouma', 'Yves Bissouma', 'mali', 'MF', 2015, 2029, 83),
  p('mli_haidara', 'Amadou Haidara', 'mali', 'MF', 2017, 2030, 82),
  p('mli_toure_ex', 'El Bilal Touré', 'mali', 'FW', 2020, 2033, 80),

  p('rsa_williams', 'Ronwen Williams', 'south_africa', 'GK', 2014, 2027, 80),
  p('rsa_tau', 'Percy Tau', 'south_africa', 'FW', 2015, 2027, 79),
  p('rsa_mokoena', 'Teboho Mokoena', 'south_africa', 'MF', 2017, 2029, 79),
  p('rsa_foster', 'Lyle Foster', 'south_africa', 'FW', 2018, 2032, 79),

  p('cod_wissa', 'Yoane Wissa', 'dr_congo', 'FW', 2020, 2029, 83),
  p('cod_mbemba', 'Chancel Mbemba', 'dr_congo', 'DF', 2012, 2026, 82),
  p('cod_bakambu', 'Cédric Bakambu', 'dr_congo', 'FW', 2015, 2026, 79),

  p('bfa_tapsoba', 'Edmond Tapsoba', 'burkina_faso', 'DF', 2016, 2031, 85),
  p('bfa_ouattara', 'Dango Ouattara', 'burkina_faso', 'FW', 2021, 2034, 81),
  p('gui_guirassy', 'Serhou Guirassy', 'guinea', 'FW', 2022, 2030, 86),
  p('gab_aubameyang', 'Pierre-Emerick Aubameyang', 'gabon', 'FW', 2009, 2026, 87),
  p('zam_daka', 'Patson Daka', 'zambia', 'FW', 2015, 2030, 80),
  p('ang_luvumbo', 'Zito Luvumbo', 'angola', 'FW', 2019, 2034, 79),
  p('cpv_costa', 'Logan Costa', 'cape_verde', 'DF', 2022, 2033, 79),
  p('uga_onyango', 'Denis Onyango', 'uganda', 'GK', 2005, 2022, 79),
  p('ken_olunga', 'Michael Olunga', 'kenya', 'FW', 2015, 2027, 79),

  p('sen_jackson', 'Nicolas Jackson', 'senegal', 'FW', 2022, 2033, 84),
  p('sen_gueye', 'Pape Matar Sarr', 'senegal', 'MF', 2021, 2035, 83),
  p('egy_marmoush', 'Omar Marmoush', 'egypt', 'FW', 2021, 2032, 87),
  p('alg_amoura', 'Mohamed Amoura', 'algeria', 'FW', 2021, 2032, 83),
  p('alg_aitnouri', 'Rayan Aït-Nouri', 'algeria', 'DF', 2023, 2034, 83),
  p('nga_ndidi', 'Wilfred Ndidi', 'nigeria', 'MF', 2015, 2028, 82),

  // === KEY AFC ===
  p('aus_irvine', 'Jackson Irvine', 'australia', 'MF', 2013, 2027, 80),
  p('aus_souttar', 'Harry Souttar', 'australia', 'DF', 2019, 2030, 80),
  p('aus_ryan', 'Mathew Ryan', 'australia', 'GK', 2012, 2027, 81),
  p('aus_irankunda', 'Nestory Irankunda', 'australia', 'FW', 2024, 2037, 79),

  p('qat_afif', 'Akram Afif', 'qatar', 'FW', 2015, 2029, 82),
  p('qat_ali', 'Almoez Ali', 'qatar', 'FW', 2016, 2029, 80),
  p('irq_hussein', 'Aymen Hussein', 'iraq', 'FW', 2015, 2028, 79),
  p('irq_iqbal', 'Zidane Iqbal', 'iraq', 'MF', 2022, 2035, 77),
  p('jor_altamari', 'Musa Al-Taamari', 'jordan', 'FW', 2016, 2029, 81),
  p('jor_alnaimat', 'Yazan Al-Naimat', 'jordan', 'FW', 2021, 2031, 79),
  p('uae_limacaio', 'Fábio Lima', 'uae', 'MF', 2020, 2027, 78),
  p('oma_almuhaini', 'Harib Al-Saadi', 'oman', 'MF', 2016, 2027, 75),
  p('bhr_marhoon', 'Mohamed Marhoon', 'bahrain', 'MF', 2018, 2029, 75),
  p('chn_wulei', 'Wu Lei', 'china', 'FW', 2010, 2026, 78),
  p('chn_zhangyuning', 'Zhang Yuning', 'china', 'FW', 2016, 2028, 76),
  p('tha_chanathip', 'Chanathip Songkrasin', 'thailand', 'MF', 2012, 2026, 77),
  p('tha_supachok', 'Supachok Sarachat', 'thailand', 'MF', 2017, 2029, 76),
  p('vie_quanghai', 'Nguyễn Quang Hải', 'vietnam', 'MF', 2017, 2029, 76),
  p('vie_hoangduc', 'Nguyễn Hoàng Đức', 'vietnam', 'MF', 2019, 2030, 76),
  p('idn_idzes', 'Jay Idzes', 'indonesia', 'DF', 2024, 2033, 78),
  p('idn_ferdinan', 'Marselino Ferdinan', 'indonesia', 'MF', 2022, 2035, 75),
  p('uzb_shomurodov', 'Eldor Shomurodov', 'uzbekistan', 'FW', 2015, 2028, 80),
  p('uzb_fayzullaev', 'Abbosbek Fayzullaev', 'uzbekistan', 'MF', 2023, 2035, 79),
  p('irn_azmoun', 'Sardar Azmoun', 'iran', 'FW', 2014, 2027, 84),
  p('jpn_endo', 'Wataru Endo', 'japan', 'MF', 2015, 2027, 84),
  p('jpn_tomiyasu', 'Takehiro Tomiyasu', 'japan', 'DF', 2018, 2030, 85),
  p('kor_leekangin', 'Lee Kang-in', 'south_korea', 'MF', 2019, 2033, 86),
  p('kor_hwang', 'Hwang Hee-chan', 'south_korea', 'FW', 2016, 2029, 83),

  // === KEY CONCACAF ===
  p('pan_carrasquilla', 'Adalberto Carrasquilla', 'panama', 'MF', 2018, 2030, 79),
  p('pan_fajardo', 'José Fajardo', 'panama', 'FW', 2017, 2027, 76),
  p('jam_bailey', 'Leon Bailey', 'jamaica', 'FW', 2019, 2030, 84),
  p('jam_antonio', 'Michail Antonio', 'jamaica', 'FW', 2021, 2026, 81),
  p('hon_lozano', 'Anthony Lozano', 'honduras', 'FW', 2011, 2026, 77),
  p('slv_zavaleta', 'Eriq Zavaleta', 'el_salvador', 'DF', 2021, 2027, 74),
  p('hai_nazon', 'Duckens Nazon', 'haiti', 'FW', 2014, 2027, 76),
  p('hai_pierrot', 'Frantzdy Pierrot', 'haiti', 'FW', 2018, 2028, 76),
  p('tri_garcia', 'Levi García', 'trinidad_tobago', 'FW', 2016, 2029, 79),
  p('gua_rubin', 'Rubio Rubin', 'guatemala', 'FW', 2022, 2029, 75),
  p('cuw_bacuna', 'Juninho Bacuna', 'curacao', 'MF', 2019, 2029, 77),
  p('sur_becker', 'Sheraldo Becker', 'suriname', 'FW', 2021, 2028, 80),
  p('usa_reyna', 'Gio Reyna', 'usa', 'MF', 2020, 2033, 83),
  p('usa_balogun', 'Folarin Balogun', 'usa', 'FW', 2023, 2034, 83),
  p('mex_alvarez', 'Edson Álvarez', 'mexico', 'MF', 2017, 2029, 84),
  p('mex_lozano', 'Hirving Lozano', 'mexico', 'FW', 2016, 2028, 83),
  p('can_buchanan', 'Tajon Buchanan', 'canada', 'MF', 2021, 2032, 81),
  p('crc_ugalde', 'Manfred Ugalde', 'costa_rica', 'FW', 2020, 2034, 81),
];
